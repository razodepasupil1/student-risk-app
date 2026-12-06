# Student Academic Risk Predictor

React (pnpm) + FastAPI + TiDB (MySQL-compatible). Model: Logistic Regression on the synthetic S1 dataset.
**Educational use only. Not for real academic decisions.**

```
student-risk-app/
├── backend/   FastAPI API, saved model (model/), transformers.py, db.py, explain.py
└── frontend/  React + TypeScript (Vite), managed with pnpm
```

## Run locally

**Backend** (Python 3.10+)
```bash
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000                  # docs at http://localhost:8000/docs
```
Without `DATABASE_URL`, history uses a local SQLite file (`local.db`) so everything works offline.

**Frontend**
```bash
cd frontend
pnpm install
cp .env.example .env        # VITE_API_URL=http://localhost:8000
pnpm dev                    # http://localhost:5173
```

## TiDB Cloud (history database)
1. Create a free **TiDB Cloud Serverless** cluster, then *Connect* → generic (SQLAlchemy / PyMySQL) and copy host, user, password.
2. In `backend/.env` (or the host's environment variables) set:
   `DATABASE_URL=mysql+pymysql://<user>:<url-encoded-password>@<host>:4000/<database>`
3. Start the API. The `predictions` table is created automatically; TLS is enabled automatically for `mysql://` URLs.

If the database is unreachable the app still predicts; only the History page shows a friendly "unavailable" message.

## Deploy
- **Backend → Render** (Web Service, root `backend`):
  build `pip install -r requirements.txt`, start `uvicorn main:app --host 0.0.0.0 --port $PORT`.
  Env vars: `DATABASE_URL`, `FRONTEND_ORIGINS=https://<your-app>.vercel.app`.
- **Frontend → Vercel** (root `frontend`, framework Vite, install `pnpm install`, build `pnpm build`, output `dist`).
  Env var: `VITE_API_URL=https://<your-api>.onrender.com`. `vercel.json` already handles page refreshes.
- Free tiers sleep when idle: open both URLs a few minutes before the demo.

## API
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | model + database status |
| GET | `/api/schema` | field ranges and categories |
| GET | `/api/model-info` | algorithm, dataset, test metrics (About page) |
| POST | `/api/predict` | validated prediction + probability + top factors |
| GET | `/api/history` | recent predictions |

## Retraining
Run the notebook (`ML_Final_Project.ipynb`), then copy `model/model.joblib`, `metrics.json`, `schema.json` into `backend/model/`.
The same `transformers.py` must be used by both.
