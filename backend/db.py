"""Prediction-history storage. TiDB Cloud (MySQL-compatible) in production, SQLite fallback for local dev."""
import datetime as dt
import logging
import os

import certifi
from sqlalchemy import JSON, Column, DateTime, Float, Integer, String, create_engine, desc, select
from sqlalchemy.orm import declarative_base, sessionmaker
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))

log = logging.getLogger("db")
Base = declarative_base()


class Prediction(Base):
    __tablename__ = "predictions"
    id = Column(Integer, primary_key=True, autoincrement=True)
    created_at = Column(DateTime, default=lambda: dt.datetime.now(dt.timezone.utc).replace(tzinfo=None), nullable=False)
    inputs = Column(JSON, nullable=False)
    probability = Column(Float, nullable=False)
    label = Column(Integer, nullable=False)
    risk_level = Column(String(20), nullable=False)


def _make_engine():
    url = os.getenv("DATABASE_URL", "sqlite:///./local.db")
    kwargs = {"pool_pre_ping": True}
    if url.startswith("mysql"):
        if url.startswith("mysql://"):
            url = url.replace("mysql://", "mysql+pymysql://", 1)
        # TiDB Cloud requires TLS
        kwargs.update(pool_recycle=300, connect_args={"ssl": {"ca": os.getenv("DB_SSL_CA", certifi.where())}})
    return create_engine(url, **kwargs)


engine = _make_engine()
Session = sessionmaker(bind=engine, expire_on_commit=False)
db_ready = False


def init_db() -> bool:
    global db_ready
    try:
        Base.metadata.create_all(engine)
        db_ready = True
    except Exception:  # never crash the app because history storage is down
        try:
            with Session() as s:
                s.execute(select(Prediction).limit(1))
            db_ready = True
        except Exception:
            log.exception("Database unavailable - predictions will still work, history is disabled")
            db_ready = False
    return db_ready


def save_prediction(inputs: dict, probability: float, label: int, risk_level: str):
    try:
        with Session() as s:
            row = Prediction(inputs=inputs, probability=probability, label=label, risk_level=risk_level)
            s.add(row)
            s.commit()
            return row.id
    except Exception:
        log.exception("Could not save prediction")
        return None


def recent_predictions(limit: int = 25):
    try:
        with Session() as s:
            rows = s.execute(select(Prediction).order_by(desc(Prediction.id)).limit(limit)).scalars().all()
            return [
                {"id": r.id, "created_at": r.created_at.isoformat() + "Z", "inputs": r.inputs,
                 "probability": r.probability, "label": r.label, "risk_level": r.risk_level}
                for r in rows
            ]
    except Exception:
        log.exception("Could not read prediction history")
        return None
