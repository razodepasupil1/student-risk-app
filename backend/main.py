"""Student Academic Risk API (FastAPI). Run from this folder:  uvicorn main:app --reload"""
import json
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal, Optional

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from starlette.exceptions import HTTPException as StarletteHTTPException

import db
from explain import Explainer

BASE = Path(__file__).parent
log = logging.getLogger("api")
logging.basicConfig(level=logging.INFO)

DISCLAIMER = ("This tool was trained on synthetic data. Predictions are for educational purposes only and "
              "must not be used for real academic decisions.")
STATE: dict = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    STATE["model"] = joblib.load(BASE / "model" / "model.joblib")
    STATE["metrics"] = json.loads((BASE / "model" / "metrics.json").read_text())
    STATE["schema"] = json.loads((BASE / "model" / "schema.json").read_text())
    background = pd.read_csv(BASE / "data" / "S1_student_academic_risk.csv").drop(columns=["student_id", "at_risk"])
    STATE["explainer"] = Explainer(STATE["model"], background)
    db.init_db()
    yield


app = FastAPI(title="Student Academic Risk API", version="1.0.0", lifespan=lifespan)
origins = [o.strip() for o in os.getenv("FRONTEND_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_origin_regex=os.getenv("FRONTEND_ORIGIN_REGEX"),
                   allow_methods=["*"], allow_headers=["*"])


class StudentInput(BaseModel):
    program: Literal["BSCS", "BSEMC", "BSIS", "BSIT"]
    year_level: int = Field(ge=1, le=4)
    shs_strand: Literal["ABM", "GAS", "HUMSS", "STEM", "TVL"]
    shs_gwa: float = Field(ge=60, le=100)
    attendance_rate: float = Field(ge=0, le=100)
    weekly_study_hours: Optional[float] = Field(default=None, ge=0, le=80)
    works_part_time: int = Field(ge=0, le=1)
    commute_minutes: Optional[float] = Field(default=None, ge=0, le=300)
    internet_access: Optional[Literal["Home WiFi", "Mobile Data"]] = None
    monthly_family_income: Literal["Below 10k", "10k-20k", "20k-40k", "40k-80k", "Above 80k"]
    lms_logins_per_week: float = Field(ge=0, le=60)
    avg_quiz_score: float = Field(ge=0, le=100)
    scholarship: int = Field(ge=0, le=1)


def risk_level(p: float) -> str:
    return "High" if p >= 0.5 else "Moderate" if p >= 0.35 else "Low"


@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    details = [{"field": str(e["loc"][-1]), "message": e["msg"]} for e in exc.errors()]
    return JSONResponse(status_code=422, content={"error": "Some inputs are missing or out of range. Please check the highlighted fields.", "details": details})


@app.exception_handler(StarletteHTTPException)
async def http_handler(request: Request, exc: StarletteHTTPException):
    return JSONResponse(status_code=exc.status_code, content={"error": str(exc.detail)})


@app.exception_handler(Exception)
async def unhandled_handler(request: Request, exc: Exception):
    log.exception("Unhandled error")
    return JSONResponse(status_code=500, content={"error": "Something went wrong on our side. Please try again in a moment."})


@app.get("/")
def root():
    return {"service": "Student Academic Risk API", "docs": "/docs"}


@app.get("/api/health")
def health():
    return {"status": "ok", "model_loaded": "model" in STATE, "database": db.db_ready}


@app.get("/api/schema")
def schema():
    return STATE["schema"]


@app.get("/api/model-info")
def model_info():
    return {**STATE["metrics"], "history_enabled": db.db_ready}


@app.post("/api/predict")
def predict(payload: StudentInput):
    data = payload.model_dump()
    row = pd.DataFrame([data])[STATE["schema"]["feature_order"]]
    row = row.replace({None: np.nan})
    p = float(STATE["model"].predict_proba(row)[0, 1])
    label = int(p >= 0.5)
    level = risk_level(p)
    factors = STATE["explainer"].explain(row)
    pid = db.save_prediction(data, round(p, 4), label, level)
    pct = round(p * 100)
    message = (f"The model estimates a {pct}% chance that this student is academically at risk, so they are flagged for support."
               if label else
               f"The model estimates a {pct}% chance that this student is academically at risk, so they are not flagged right now.")
    return {"prediction_id": pid, "saved": pid is not None, "label": label,
            "label_text": "At risk" if label else "Not at risk", "probability": round(p, 4),
            "risk_level": level, "message": message, "factors": factors, "disclaimer": DISCLAIMER}


@app.get("/api/history")
def history(limit: int = Query(25, ge=1, le=100)):
    if not db.db_ready:
        return JSONResponse(status_code=503, content={"error": "Prediction history is temporarily unavailable."})
    items = db.recent_predictions(limit)
    if items is None:
        return JSONResponse(status_code=503, content={"error": "Prediction history is temporarily unavailable."})
    return {"items": items}
