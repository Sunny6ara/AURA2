from io import BytesIO
from typing import Any

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy.orm import Session

from app.models import (
    AssessmentResponse,
    AssessmentSession,
    CandidateProfile,
    InterviewSession,
    Job,
    Question,
)
from app.ml.job_matcher import job_matcher


def build_candidate_report(db: Session, candidate: CandidateProfile) -> dict[str, Any]:
    assessments = (
        db.query(AssessmentSession)
        .filter(AssessmentSession.candidate_id == candidate.id)
        .order_by(AssessmentSession.created_at.desc())
        .all()
    )
    interviews = (
        db.query(InterviewSession)
        .filter(InterviewSession.candidate_id == candidate.id)
        .order_by(InterviewSession.created_at.desc())
        .all()
    )
    questions = {q.question_id: q for q in db.query(Question).all()}

    evaluation_history: list[dict[str, Any]] = []
    domain_scores: dict[str, list[float]] = {}
    missing_concept_counts: dict[str, int] = {}

    for sess in assessments:
        for resp in sess.responses:
            q = questions.get(resp.question_id)
            domain = q.domain if q else "Technical"
            domain_scores.setdefault(domain, []).append(resp.predicted_score)
            for mc in resp.missing_concepts or []:
                missing_concept_counts[mc] = missing_concept_counts.get(mc, 0) + 1
            evaluation_history.append(
                {
                    "source": "assessment",
                    "session_id": sess.id,
                    "question_id": resp.question_id,
                    "question_text": q.question_text if q else resp.question_id,
                    "domain": domain,
                    "difficulty": q.difficulty if q else "medium",
                    "candidate_answer": resp.candidate_answer,
                    "predicted_score": resp.predicted_score,
                    "concept_coverage": resp.concept_coverage,
                    "semantic_similarity": resp.semantic_similarity,
                    "tfidf_similarity": resp.tfidf_similarity,
                    "evaluator_model": resp.evaluator_model,
                    "matched_concepts": resp.matched_concepts,
                    "missing_concepts": resp.missing_concepts,
                    "feedback": resp.feedback,
                    "timestamp": resp.created_at.isoformat(),
                }
            )

    interview_scores: list[float] = []
    for iv in interviews:
        for t in iv.turns:
            if t.predicted_score is not None:
                interview_scores.append(t.predicted_score)
                domain_scores.setdefault(t.domain, []).append(t.predicted_score)
                for mc in t.missing_concepts or []:
                    missing_concept_counts[mc] = missing_concept_counts.get(mc, 0) + 1
                evaluation_history.append(
                    {
                        "source": "adaptive_interview",
                        "session_id": iv.id,
                        "question_id": t.question_id,
                        "question_text": t.question_text,
                        "domain": t.domain,
                        "difficulty": t.difficulty,
                        "candidate_answer": t.candidate_answer,
                        "predicted_score": t.predicted_score,
                        "concept_coverage": t.concept_coverage,
                        "semantic_similarity": t.semantic_similarity,
                        "tfidf_similarity": t.tfidf_similarity,
                        "evaluator_model": t.evaluator_model,
                        "matched_concepts": t.matched_concepts,
                        "missing_concepts": t.missing_concepts,
                        "feedback": t.feedback,
                        "timestamp": t.answered_at.isoformat() if t.answered_at else iv.created_at.isoformat(),
                    }
                )

    skill_breakdown = []
    for domain, scores in sorted(domain_scores.items()):
        avg = sum(scores) / len(scores)
        skill_breakdown.append(
            {
                "skill": domain,
                "average_score_5": round(avg, 2),
                "percentage": round((avg / 5.0) * 100, 1),
                "questions_evaluated": len(scores),
            }
        )

    all_scores = [e["predicted_score"] for e in evaluation_history if e["predicted_score"] is not None]
    overall_score_5 = round(sum(all_scores) / len(all_scores), 2) if all_scores else None
    overall_pct = round((overall_score_5 / 5.0) * 100, 1) if overall_score_5 is not None else None

    strengths = [s["skill"] for s in skill_breakdown if s["percentage"] >= 70.0]
    weaknesses = [s["skill"] for s in skill_breakdown if s["percentage"] < 60.0]

    # Job skill gaps against open jobs
    open_jobs = db.query(Job).filter(Job.status == "open").all()
    job_matches = []
    cand_dict = {
        "id": candidate.id,
        "candidate_code": candidate.candidate_code,
        "name": candidate.name,
        "skills": candidate.skills,
        "projects": candidate.projects,
        "experience": candidate.experience,
        "certifications": candidate.certifications,
        "extraction_warnings": candidate.extraction_warnings,
    }
    skill_gaps: set[str] = set()
    for job in open_jobs:
        match = job_matcher.score_candidate(
            cand_dict,
            {
                "required_skills": job.required_skills,
                "preferred_skills": job.preferred_skills,
            },
        )
        job_matches.append(
            {
                "job_id": job.id,
                "job_code": job.job_code,
                "title": job.title,
                "screening_score": match["screening_score"],
                "missing_required_skills": match["missing_required_skills"],
                "missing_preferred_skills": match["missing_preferred_skills"],
            }
        )
        skill_gaps.update(match["missing_required_skills"])

    concept_gaps = [
        k for k, _ in sorted(missing_concept_counts.items(), key=lambda kv: kv[1], reverse=True)[:8]
    ]

    if overall_score_5 is None:
        summary = (
            f"{candidate.name} has an extracted resume profile ({len(candidate.skills)} skills) "
            "but has not yet completed evaluated technical assessment or adaptive interview questions."
        )
    else:
        summary = (
            f"{candidate.name} completed {len(all_scores)} evaluated technical responses with an overall "
            f"ML-predicted score of {overall_score_5:.2f}/5.0 ({overall_pct:.1f}%). "
            + (f"Demonstrated strengths in {', '.join(strengths)}. " if strengths else "")
            + (f"Needs improvement in {', '.join(weaknesses)}. " if weaknesses else "")
            + (f"Key missing technical concepts observed: {', '.join(concept_gaps[:4])}." if concept_gaps else "")
        )

    return {
        "candidate": {
            "id": candidate.id,
            "candidate_code": candidate.candidate_code,
            "name": candidate.name,
            "email": candidate.email,
            "phone": candidate.phone,
            "source_resume": candidate.source_resume,
            "skills": candidate.skills,
            "expertise_areas": candidate.expertise_areas,
            "extraction_warnings": candidate.extraction_warnings,
        },
        "overall_score_5": overall_score_5,
        "overall_percentage": overall_pct,
        "total_evaluated_responses": len(all_scores),
        "assessments_count": len(assessments),
        "interviews_count": len(interviews),
        "interview_average_5": round(sum(interview_scores) / len(interview_scores), 2) if interview_scores else None,
        "skill_breakdown": skill_breakdown,
        "strengths": strengths,
        "weaknesses": weaknesses,
        "job_skill_gaps": sorted(skill_gaps),
        "concept_gaps": concept_gaps,
        "job_matches": job_matches,
        "evaluation_history": evaluation_history,
        "summary": summary,
    }


def render_report_pdf(report: dict[str, Any]) -> bytes:
    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=letter, title="AURA Candidate Assessment Report")
    styles = getSampleStyleSheet()
    navy = colors.HexColor("#0B1120")
    accent = colors.HexColor("#2563EB")

    title_style = ParagraphStyle("AuraTitle", parent=styles["Heading1"], textColor=navy, fontSize=18, spaceAfter=6)
    sub_style = ParagraphStyle("AuraSub", parent=styles["Heading2"], textColor=accent, fontSize=12, spaceBefore=12, spaceAfter=6)
    body = styles["BodyText"]

    cand = report["candidate"]
    story = [
        Paragraph("AURA — Candidate Technical Assessment Report", title_style),
        Paragraph(
            f"Candidate: <b>{cand['name']}</b> ({cand['candidate_code']}) | "
            f"Email: {cand.get('email') or 'N/A'} | Resume: {cand.get('source_resume') or 'N/A'}",
            body,
        ),
        Spacer(1, 10),
        Paragraph("Executive Summary", sub_style),
        Paragraph(report["summary"], body),
        Spacer(1, 8),
    ]

    score_str = f"{report['overall_score_5']}/5.0 ({report['overall_percentage']}%)" if report["overall_score_5"] is not None else "Pending evaluation"
    metrics_table = Table(
        [
            ["Overall Score", "Evaluated Answers", "Assessments", "Adaptive Interviews"],
            [
                score_str,
                str(report["total_evaluated_responses"]),
                str(report["assessments_count"]),
                str(report["interviews_count"]),
            ],
        ],
        colWidths=[140, 120, 100, 120],
    )
    metrics_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), navy),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(metrics_table)

    if report["skill_breakdown"]:
        story.append(Paragraph("Technical Skill Breakdown", sub_style))
        rows = [["Domain / Skill", "Avg Score (/5)", "Percentage", "Questions"]]
        for s in report["skill_breakdown"]:
            rows.append([s["skill"], str(s["average_score_5"]), f"{s['percentage']}%", str(s["questions_evaluated"])])
        tbl = Table(rows, colWidths=[180, 100, 100, 100])
        tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), accent),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                    ("PADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        story.append(tbl)

    story.append(Paragraph("Strengths, Weaknesses & Skill Gaps", sub_style))
    story.append(Paragraph(f"<b>Strengths:</b> {', '.join(report['strengths']) or 'None identified yet'}", body))
    story.append(Paragraph(f"<b>Weaknesses:</b> {', '.join(report['weaknesses']) or 'None identified yet'}", body))
    story.append(Paragraph(f"<b>Job Skill Gaps:</b> {', '.join(report['job_skill_gaps']) or 'None'}", body))
    story.append(Paragraph(f"<b>Missed Technical Concepts:</b> {', '.join(report['concept_gaps']) or 'None'}", body))

    if report["evaluation_history"]:
        story.append(Paragraph("Answer Evaluation History (Latest 12)", sub_style))
        for item in report["evaluation_history"][:12]:
            story.append(
                Paragraph(
                    f"<b>[{item['source']}] {item['question_id']} ({item['domain']} · {item['difficulty']})</b> "
                    f"— Score: {item['predicted_score']}/5.0 | Concept Coverage: {round((item['concept_coverage'] or 0)*100)}%<br/>"
                    f"<i>Q:</i> {item['question_text']}<br/>"
                    f"<i>Feedback:</i> {item.get('feedback') or ''}",
                    body,
                )
            )
            story.append(Spacer(1, 5))

    doc.build(story)
    return buf.getvalue()
