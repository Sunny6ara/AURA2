import json
from sqlalchemy.orm import Session

from app.auth import hash_password
from app.config import settings
from app.models import CandidateProfile, Job, Question, User
from app.ml.rag_engine import rag_engine
from app.ml.resume_parser import PROGRAMMING_LANGUAGES, infer_expertise_areas


def _as_list(val) -> list[str]:
    if val is None:
        return []
    if isinstance(val, list):
        return [str(v).strip() for v in val if str(v).strip()]
    if isinstance(val, str):
        return [line.strip() for line in val.splitlines() if line.strip()]
    return [str(val)]


def seed_database(db: Session) -> None:
    # 1. Seed Questions from datasets/questions.json + fixed_question_level_split.json
    if db.query(Question).count() == 0:
        split_path = settings.results_dir / "splits" / "fixed_question_level_split.json"
        train_ids: set[str] = set()
        test_ids: set[str] = set()
        if split_path.exists():
            with split_path.open("r", encoding="utf-8") as f:
                sp = json.load(f)
            train_ids = set(sp.get("train_question_ids", []))
            test_ids = set(sp.get("test_question_ids", []))

        q_path = settings.datasets_dir / "questions.json"
        with q_path.open("r", encoding="utf-8") as f:
            questions = json.load(f)["questions"]

        for q in questions:
            qid = q["question_id"]
            split_tag = "train" if qid in train_ids else ("test" if qid in test_ids else None)
            db.add(
                Question(
                    question_id=qid,
                    question_text=q["question_text"],
                    question_type=q.get("question_type", "technical"),
                    domain=q["domain"],
                    topic=q["topic"],
                    difficulty=q["difficulty"],
                    concepts=q.get("concepts", []),
                    required_concepts=q.get("required_concepts", []),
                    optional_concepts=q.get("optional_concepts", []),
                    expected_answer_summary=q["expected_answer"]["summary"],
                    expected_key_points=q["expected_answer"].get("key_points", []),
                    evaluation_criteria=q.get("evaluation_criteria", {}),
                    follow_up_questions=q.get("follow_up_questions", []),
                    difficulty_transition=q.get("difficulty_transition", {}),
                    skills=q.get("skills", []),
                    rag_tags=q.get("rag_tags", []),
                    split_tag=split_tag,
                )
            )
        db.commit()

    # 2. Seed Default Users (Admin, Recruiter, Candidate) for role-based login
    if db.query(User).count() == 0:
        demo_users = [
            User(
                email="admin@aura.ai",
                full_name="AURA Administrator",
                hashed_password=hash_password("AuraAdmin123!"),
                role="admin",
            ),
            User(
                email="recruiter@aura.ai",
                full_name="AURA Technical Recruiter",
                hashed_password=hash_password("AuraRecruiter123!"),
                role="recruiter",
            ),
            User(
                email="candidate@aura.ai",
                full_name="Khushi (Demo Candidate)",
                hashed_password=hash_password("AuraCandidate123!"),
                role="candidate",
            ),
        ]
        db.add_all(demo_users)
        db.commit()

    # 3. Seed Default Job from 10_resume_job_matching.ipynb / 11_resume_screening_model.ipynb
    if db.query(Job).count() == 0:
        admin_user = db.query(User).filter(User.role == "admin").first()
        db.add(
            Job(
                job_code="JOB_ML_001",
                title="Machine Learning Intern",
                department="AI & Data Science",
                description=(
                    "We are looking for a Machine Learning Intern with experience in Python, "
                    "machine learning, deep learning, and model development. Experience with "
                    "TensorFlow or PyTorch, computer vision, data preprocessing, and SQL is "
                    "desirable. Candidates who have built practical AI/ML projects are preferred."
                ),
                required_skills=["python", "machine learning", "deep learning", "model development"],
                preferred_skills=["tensorflow", "pytorch", "computer vision", "data preprocessing", "sql"],
                experience_level="Intern / Entry-Level",
                status="open",
                created_by_id=admin_user.id if admin_user else None,
            )
        )
        db.commit()

    # 4. Seed the 4 extracted candidate profiles from results/resume/candidate_profiles.json
    if db.query(CandidateProfile).count() == 0:
        cp_path = settings.results_dir / "resume" / "candidate_profiles.json"
        demo_cand_user = db.query(User).filter(User.email == "candidate@aura.ai").first()
        if cp_path.exists():
            with cp_path.open("r", encoding="utf-8") as f:
                profiles = json.load(f)
            for idx, p in enumerate(profiles):
                info = p.get("personal_information", {})
                skills = _as_list(p.get("skills"))
                langs = [s for s in skills if s.lower() in PROGRAMMING_LANGUAGES]
                warnings = []
                if p.get("candidate_id") == "CAND_003":
                    warnings.append(
                        "Research note: CAND_003 (resume_final.pdf) had sparse/malformed text extraction in the original notebook pipeline."
                    )
                cand = CandidateProfile(
                    candidate_code=p["candidate_id"],
                    user_id=demo_cand_user.id if idx == 0 and demo_cand_user else None,
                    name=info.get("name") or p["candidate_id"],
                    email=info.get("email"),
                    phone=info.get("phone"),
                    source_resume=p.get("source_resume"),
                    education=_as_list(p.get("education")),
                    skills=skills,
                    programming_languages=langs,
                    experience=_as_list(p.get("experience")),
                    projects=_as_list(p.get("projects")),
                    certifications=_as_list(p.get("certifications")),
                    expertise_areas=infer_expertise_areas(skills),
                    extraction_warnings=warnings,
                    data_origin="seed_research",
                )
                db.add(cand)
            db.commit()

    # 5. Ensure persistent vector index has knowledge docs + candidate resume chunks
    all_questions = [
        {
            "question_id": q.question_id,
            "question_text": q.question_text,
            "domain": q.domain,
            "topic": q.topic,
            "difficulty": q.difficulty,
            "concepts": q.concepts,
            "expected_answer_summary": q.expected_answer_summary,
            "expected_key_points": q.expected_key_points,
        }
        for q in db.query(Question).all()
    ]
    rag_engine.ensure_knowledge_index(all_questions)

    stats = rag_engine.stats()
    if stats["resume_chunks"] == 0:
        for cand in db.query(CandidateProfile).all():
            rag_engine.index_candidate_chunks(
                {
                    "id": cand.id,
                    "name": cand.name,
                    "education": cand.education,
                    "skills": cand.skills,
                    "experience": cand.experience,
                    "projects": cand.projects,
                    "certifications": cand.certifications,
                }
            )
