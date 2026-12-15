from typing import Any

from app.ml.embedder import get_embedder


# Explicit skill equivalences from 10_resume_job_matching.ipynb
SKILL_EQUIVALENCES: dict[str, set[str]] = {
    "sql": {"sql", "mysql", "postgresql"},
    "tensorflow": {"tensorflow"},
    "pytorch": {"pytorch"},
    "python": {"python"},
    "machine learning": {"machine learning"},
    "deep learning": {"deep learning"},
    "computer vision": {"computer vision", "opencv"},
    "model development": {"model development", "scikit-learn"},
    "data preprocessing": {"data preprocessing", "pandas", "numpy"},
    "natural language processing": {"natural language processing", "nlp"},
    "nlp": {"nlp", "natural language processing"},
}

# Screening weights from 11_resume_screening_model.ipynb
SCREENING_WEIGHTS = {
    "required_skills": 0.35,
    "preferred_skills": 0.20,
    "projects": 0.20,
    "experience": 0.15,
    "certifications": 0.10,
}

SEMANTIC_THRESHOLD = 0.60


class JobMatcher:
    def _get_embedder(self):
        return get_embedder()

    @staticmethod
    def _normalize(value: str) -> str:
        return value.strip().lower() if isinstance(value, str) else ""

    def validate_skill_match(self, job_skill: str, candidate_skills: list[str]) -> bool:
        norm_cand = {self._normalize(s) for s in candidate_skills if self._normalize(s)}
        norm_job = self._normalize(job_skill)
        accepted = SKILL_EQUIVALENCES.get(norm_job, {norm_job})
        return bool(norm_cand & accepted)

    def semantic_skill_matching(
        self, candidate_skills: list[str], job_skills: list[str]
    ) -> list[dict[str, Any]]:
        if not job_skills:
            return []
        if not candidate_skills:
            return [
                {
                    "job_skill": s,
                    "best_candidate_skill": None,
                    "similarity": 0.0,
                    "semantic_match": False,
                }
                for s in job_skills
            ]

        embedder = self._get_embedder()
        cand_emb = embedder.encode(candidate_skills, convert_to_numpy=True, normalize_embeddings=True)
        job_emb = embedder.encode(job_skills, convert_to_numpy=True, normalize_embeddings=True)
        # Both matrices are L2-normalized; dot product is cosine similarity.
        sim_matrix = job_emb @ cand_emb.T

        results = []
        for idx, job_skill in enumerate(job_skills):
            best_idx = int(sim_matrix[idx].argmax())
            best_score = float(sim_matrix[idx, best_idx])
            results.append(
                {
                    "job_skill": job_skill,
                    "best_candidate_skill": candidate_skills[best_idx],
                    "similarity": round(best_score, 4),
                    "semantic_match": best_score >= SEMANTIC_THRESHOLD,
                }
            )
        return results

    def score_candidate(self, candidate: dict[str, Any], job: dict[str, Any]) -> dict[str, Any]:
        skills = candidate.get("skills", []) or []
        req_skills = job.get("required_skills", []) or []
        pref_skills = job.get("preferred_skills", []) or []

        req_matched = [s for s in req_skills if self.validate_skill_match(s, skills)]
        req_missing = [s for s in req_skills if s not in req_matched]
        pref_matched = [s for s in pref_skills if self.validate_skill_match(s, skills)]
        pref_missing = [s for s in pref_skills if s not in pref_matched]

        req_cov = len(req_matched) / len(req_skills) if req_skills else 0.0
        pref_cov = len(pref_matched) / len(pref_skills) if pref_skills else 0.0

        has_projects = bool(candidate.get("projects"))
        has_experience = bool(candidate.get("experience"))
        has_certs = bool(candidate.get("certifications"))

        proj_score = 1.0 if has_projects else 0.0
        exp_score = 1.0 if has_experience else 0.0
        cert_score = 1.0 if has_certs else 0.0

        total_score = (
            req_cov * SCREENING_WEIGHTS["required_skills"]
            + pref_cov * SCREENING_WEIGHTS["preferred_skills"]
            + proj_score * SCREENING_WEIGHTS["projects"]
            + exp_score * SCREENING_WEIGHTS["experience"]
            + cert_score * SCREENING_WEIGHTS["certifications"]
        )

        semantic_details = self.semantic_skill_matching(skills, req_skills + pref_skills)

        return {
            "candidate_id": candidate["id"],
            "candidate_code": candidate.get("candidate_code"),
            "candidate_name": candidate.get("name"),
            "required_skills_score": round(req_cov * 100, 2),
            "preferred_skills_score": round(pref_cov * 100, 2),
            "projects_evidence": round(proj_score * 100, 2),
            "experience_evidence": round(exp_score * 100, 2),
            "certifications_evidence": round(cert_score * 100, 2),
            "screening_score": round(total_score * 100, 2),
            "matched_required_skills": req_matched,
            "missing_required_skills": req_missing,
            "matched_preferred_skills": pref_matched,
            "missing_preferred_skills": pref_missing,
            "semantic_skill_matches": semantic_details,
            "extraction_warnings": candidate.get("extraction_warnings", []),
        }


job_matcher = JobMatcher()
