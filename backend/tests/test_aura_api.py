import uuid
from pathlib import Path
from fastapi.testclient import TestClient

from app.main import app


def test_end_to_end_aura_pipeline():
    with TestClient(app) as client:
        # 1. Health check & CORS preflight across local ports
        r = client.get("/api/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"

        for origin in ["http://localhost:3000", "http://localhost:3001", "http://127.0.0.1:3000"]:
            opt = client.options(
                "/api/auth/login",
                headers={
                    "Origin": origin,
                    "Access-Control-Request-Method": "POST",
                    "Access-Control-Request-Headers": "content-type,authorization",
                },
            )
            assert opt.status_code == 200
            assert opt.headers.get("access-control-allow-origin") == origin

        # 2. Login as seeded recruiter
        login = client.post(
            "/api/auth/login",
            json={"email": "recruiter@aura.ai", "password": "AuraRecruiter123!"},
        )
        assert login.status_code == 200
        token = login.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # 3. Dashboard overview (recruiter role) & 110 seeded questions
        ov = client.get("/api/dashboard/overview", headers=headers)
        assert ov.status_code == 200
        ov_data = ov.json()
        assert ov_data["user_role"] == "recruiter"
        assert ov_data["kpis"]["question_bank_size"] == 110
        assert ov_data["rag_index"]["knowledge_chunks"] == 110

        # 4. Resume PDF upload using real sample PDF from datasets/resumes
        sample_pdf = Path(__file__).resolve().parents[2] / "datasets" / "resumes" / "Resume_Khushi (1).pdf"
        with sample_pdf.open("rb") as f:
            up = client.post(
                "/api/candidates/upload-resume",
                files={"file": ("Resume_Khushi.pdf", f, "application/pdf")},
                headers=headers,
            )
        assert up.status_code == 200
        cand_id = up.json()["id"]
        assert "python" in up.json()["skills"]

        # 5. Job matching + RAG evidence
        jobs = client.get("/api/jobs", headers=headers).json()
        assert len(jobs) >= 1
        match = client.get(f"/api/jobs/{jobs[0]['id']}/match-candidates", headers=headers)
        assert match.status_code == 200
        assert len(match.json()["candidates"]) >= 1

        # 6. Create assessment & evaluate live answer with Hybrid Random Forest
        assess = client.post(
            "/api/assessments",
            json={
                "candidate_id": cand_id,
                "title": "Pytest ML Verification",
                "domains": ["Python"],
                "difficulty": "easy",
                "question_count": 2,
            },
            headers=headers,
        )
        assert assess.status_code == 201
        sess_data = assess.json()
        qid = sess_data["questions"][0]["question_id"]

        sub = client.post(
            f"/api/assessments/{sess_data['id']}/submit",
            json={
                "question_id": qid,
                "candidate_answer": "A list is mutable and uses square brackets whereas a tuple is immutable and uses parentheses.",
            },
            headers=headers,
        )
        assert sub.status_code == 200
        score = sub.json()["evaluation"]["predicted_score"]
        assert 0.0 <= score <= 5.0

        # 7. Adaptive interview start & turn progression
        iv = client.post(
            "/api/interviews/start",
            json={
                "candidate_id": cand_id,
                "target_domains": ["Python", "Machine Learning"],
                "starting_difficulty": "easy",
                "max_turns": 3,
            },
            headers=headers,
        )
        assert iv.status_code == 201
        iv_id = iv.json()["id"]

        iv_ans = client.post(
            f"/api/interviews/{iv_id}/answer",
            json={"answer": "Overfitting happens when a model memorizes training noise and fails to generalize, mitigated by regularization and cross-validation."},
            headers=headers,
        )
        assert iv_ans.status_code == 200
        assert len(iv_ans.json()["turns"]) == 2

        # 8. Research benchmarks & PDF report export
        bench = client.get("/api/research/benchmarks", headers=headers)
        assert bench.status_code == 200
        assert bench.json()["dataset_split"]["total_questions"] == 110

        pdf_resp = client.get(f"/api/reports/candidate/{cand_id}/pdf", headers=headers)
        assert pdf_resp.status_code == 200
        assert pdf_resp.headers["content-type"] == "application/pdf"
        assert pdf_resp.content.startswith(b"%PDF")

        # 9. Admin dashboard & user directory
        admin_login = client.post(
            "/api/auth/login",
            json={"email": "admin@aura.ai", "password": "AuraAdmin123!"},
        )
        assert admin_login.status_code == 200
        admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}
        admin_ov = client.get("/api/dashboard/overview", headers=admin_headers)
        assert admin_ov.status_code == 200
        assert admin_ov.json()["user_role"] == "admin"
        assert len(admin_ov.json()["users"]) >= 3


def test_new_student_isolation():
    """
    Verifies that a newly registered student/candidate sees ONLY their own
    fresh profile and NEVER sees seeded or previous candidates' data.
    """
    with TestClient(app) as client:
        unique_email = f"student_{uuid.uuid4().hex[:8]}@test.edu"
        reg = client.post(
            "/api/auth/register",
            json={
                "email": unique_email,
                "full_name": "Fresh Student",
                "password": "StudentPass123!",
                "role": "candidate",
            },
        )
        assert reg.status_code == 201
        user_data = reg.json()["user"]
        assert user_data["role"] == "candidate"
        my_cand_id = user_data["candidate_id"]
        assert my_cand_id is not None

        headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

        # Dashboard must be strictly scoped to the new student
        ov = client.get("/api/dashboard/overview", headers=headers)
        assert ov.status_code == 200
        body = ov.json()
        assert body["user_role"] == "candidate"
        assert body["profile"]["id"] == my_cand_id
        assert body["kpis"]["skills_count"] == 0
        assert body["kpis"]["assessments_count"] == 0
        assert body["kpis"]["interviews_count"] == 0
        assert body["kpis"]["evaluated_answers_count"] == 0
        assert body["kpis"]["average_ml_score_5"] is None
        assert body["recent_assessments"] == []
        assert body["recent_interviews"] == []
        assert body["rag_index"]["resume_chunks"] == 0

        # Candidate list only returns their own profile
        cands = client.get("/api/candidates", headers=headers)
        assert cands.status_code == 200
        assert len(cands.json()) == 1
        assert cands.json()[0]["id"] == my_cand_id

        # Cannot access another candidate's profile or report
        other_id = 1 if my_cand_id != 1 else 2
        assert client.get(f"/api/candidates/{other_id}", headers=headers).status_code == 403
        assert client.get(f"/api/reports/candidate/{other_id}", headers=headers).status_code == 403

        # Assessments & interviews start empty
        assert client.get("/api/assessments", headers=headers).json() == []
        assert client.get("/api/interviews", headers=headers).json() == []

        # RAG resume query cannot leak another candidate's resume chunks
        rag = client.post(
            "/api/rag/query",
            json={"query": "python machine learning", "candidate_id": other_id, "source_type": "resume", "top_k": 5},
            headers=headers,
        )
        assert rag.status_code == 200
        assert rag.json()["results"] == []

        # Cannot access admin endpoints or raw question bank dump
        assert client.get("/api/admin/users", headers=headers).status_code == 403
        assert client.get("/api/questions", headers=headers).status_code == 403

        # Can read domain summary counts (no question texts exposed) and start dynamic assessment
        summary = client.get("/api/questions/summary", headers=headers)
        assert summary.status_code == 200
        assert summary.json()["total_questions"] == 110
        assert "question_text" not in summary.text

        dyn = client.post(
            "/api/assessments",
            json={
                "title": "Dynamic Student Quiz",
                "domains": ["Python"],
                "difficulty": "mixed",
                "question_count": 3,
            },
            headers=headers,
        )
        assert dyn.status_code == 201
        assert len(dyn.json()["questions"]) == 3
