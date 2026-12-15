# AURA — Adaptive Unified Recruitment and Assessment System

Full-stack AI/ML recruitment and technical assessment platform integrating the AURA research datasets, trained Hybrid Random Forest evaluator, PyMuPDF resume extraction, persistent `all-MiniLM-L6-v2` RAG retrieval, adaptive technical interviews, and PDF assessment reporting.

## Directory Structure

- `datasets/` — Original `questions.json` (110 questions), `candidate_answers.json` (990 answers), `annotations.json`, and sample PDF `resumes/`
- `models/hybrid/` — Trained `hybrid_evaluator_tuned.pkl`, `hybrid_evaluator.pkl`, `tfidf_vectorizer.pkl`, and `best_hyperparameters.json`
- `results/` — Original offline research evaluation CSV/JSON/MD outputs & `splits/fixed_question_level_split.json`
- `notebooks/` — Original Google Colab research notebooks
- `backend/` — Modular FastAPI + SQLAlchemy (SQLite / PostgreSQL) + ML/RAG backend
- `frontend/` — Next.js + TypeScript + Tailwind CSS SaaS dashboard
- `render.yaml` — Render Blueprint deploying `aura-backend` (Python) and `aura-frontend` (Node.js)

## Running Locally

### 1. Backend (FastAPI on port 8000)

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 2. Frontend (Next.js on port 3000)

```powershell
cd frontend
npm run dev
```

Open `http://127.0.0.1:3000` in your browser.

---

## Deploying to Render

1. Push this `aura-platform` folder to a GitHub repository (`.gitignore` excludes `.venv`, `node_modules`, `.next`, `aura.db`, `uploads`, and `vector_store`, while keeping `datasets/`, `models/`, and `results/`).
2. In the **Render Dashboard**, click **New + → Blueprint**, connect your repository, and Render will automatically read `render.yaml` and provision:
   - `aura-backend` (Python Web Service using `backend/requirements-render.txt` with CPU-only PyTorch and `build_render.py` model pre-caching)
   - `aura-frontend` (Next.js Web Service wired automatically to `aura-backend` via `NEXT_PUBLIC_API_URL`)
3. **Production Persistence & RAM Notes:**
   - Free Render web instances have **512 MB RAM** and an **ephemeral filesystem** (SQLite `aura.db`, uploaded PDFs, and `vector_store/` reset on redeploy/sleep).
   - For persistent production data on Render, attach a **Render PostgreSQL** database (`DATABASE_URL` is auto-detected) and/or mount a **Render Persistent Disk** and set `AURA_DATA_DIR=/var/data`. If you hit memory limits on Free tier under `torch` + `all-MiniLM-L6-v2`, upgrade `aura-backend` to Render **Standard (2 GB RAM)**.
