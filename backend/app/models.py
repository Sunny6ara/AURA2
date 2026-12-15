from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    full_name = Column(String(255), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(32), nullable=False, default="candidate")  # admin | recruiter | candidate
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    candidate_profile = relationship("CandidateProfile", back_populates="user", uselist=False)


class CandidateProfile(Base):
    __tablename__ = "candidate_profiles"

    id = Column(Integer, primary_key=True, index=True)
    candidate_code = Column(String(64), unique=True, index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, unique=True)
    name = Column(String(255), nullable=False)
    email = Column(String(255), nullable=True)
    phone = Column(String(64), nullable=True)
    source_resume = Column(String(255), nullable=True)
    resume_path = Column(String(512), nullable=True)
    raw_text = Column(Text, nullable=True)
    cleaned_text = Column(Text, nullable=True)
    education = Column(JSON, default=list, nullable=False)
    skills = Column(JSON, default=list, nullable=False)
    programming_languages = Column(JSON, default=list, nullable=False)
    experience = Column(JSON, default=list, nullable=False)
    projects = Column(JSON, default=list, nullable=False)
    certifications = Column(JSON, default=list, nullable=False)
    expertise_areas = Column(JSON, default=list, nullable=False)
    extraction_warnings = Column(JSON, default=list, nullable=False)
    data_origin = Column(String(64), default="uploaded", nullable=False)  # seed_research | uploaded
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="candidate_profile")
    assessments = relationship("AssessmentSession", back_populates="candidate", cascade="all, delete-orphan")
    interviews = relationship("InterviewSession", back_populates="candidate", cascade="all, delete-orphan")


class Job(Base):
    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, index=True)
    job_code = Column(String(64), unique=True, index=True, nullable=False)
    title = Column(String(255), nullable=False)
    department = Column(String(128), default="Engineering", nullable=False)
    description = Column(Text, nullable=False)
    required_skills = Column(JSON, default=list, nullable=False)
    preferred_skills = Column(JSON, default=list, nullable=False)
    experience_level = Column(String(64), default="Intern / Entry-Level", nullable=False)
    status = Column(String(32), default="open", nullable=False)  # open | paused | closed
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class Question(Base):
    __tablename__ = "questions"

    id = Column(Integer, primary_key=True, index=True)
    question_id = Column(String(64), unique=True, index=True, nullable=False)
    question_text = Column(Text, nullable=False)
    question_type = Column(String(64), default="technical", nullable=False)
    domain = Column(String(64), index=True, nullable=False)
    topic = Column(String(128), nullable=False)
    difficulty = Column(String(32), index=True, nullable=False)  # easy | medium | hard
    concepts = Column(JSON, default=list, nullable=False)
    required_concepts = Column(JSON, default=list, nullable=False)
    optional_concepts = Column(JSON, default=list, nullable=False)
    expected_answer_summary = Column(Text, nullable=False)
    expected_key_points = Column(JSON, default=list, nullable=False)
    evaluation_criteria = Column(JSON, default=dict, nullable=False)
    follow_up_questions = Column(JSON, default=list, nullable=False)
    difficulty_transition = Column(JSON, default=dict, nullable=False)
    skills = Column(JSON, default=list, nullable=False)
    rag_tags = Column(JSON, default=list, nullable=False)
    split_tag = Column(String(32), nullable=True)  # train | test (from fixed_question_level_split.json)


class AssessmentSession(Base):
    __tablename__ = "assessment_sessions"

    id = Column(Integer, primary_key=True, index=True)
    candidate_id = Column(Integer, ForeignKey("candidate_profiles.id"), nullable=False)
    job_id = Column(Integer, ForeignKey("jobs.id"), nullable=True)
    title = Column(String(255), nullable=False)
    domains = Column(JSON, default=list, nullable=False)
    difficulty = Column(String(32), default="mixed", nullable=False)
    question_ids = Column(JSON, default=list, nullable=False)
    status = Column(String(32), default="in_progress", nullable=False)  # in_progress | completed
    overall_score = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    candidate = relationship("CandidateProfile", back_populates="assessments")
    responses = relationship("AssessmentResponse", back_populates="session", cascade="all, delete-orphan")


class AssessmentResponse(Base):
    __tablename__ = "assessment_responses"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("assessment_sessions.id"), nullable=False)
    question_id = Column(String(64), ForeignKey("questions.question_id"), nullable=False)
    candidate_answer = Column(Text, nullable=False)
    evaluator_model = Column(String(128), nullable=False)
    predicted_score = Column(Float, nullable=False)  # 0.0 - 5.0
    tfidf_similarity = Column(Float, nullable=False)
    semantic_similarity = Column(Float, nullable=False)
    concept_coverage = Column(Float, nullable=False)
    answer_length = Column(Integer, nullable=False)
    matched_concepts = Column(JSON, default=list, nullable=False)
    missing_concepts = Column(JSON, default=list, nullable=False)
    dimension_scores = Column(JSON, default=dict, nullable=False)  # optional Qwen3 or derived diagnostic signals
    feedback = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    session = relationship("AssessmentSession", back_populates="responses")


class InterviewSession(Base):
    __tablename__ = "interview_sessions"

    id = Column(Integer, primary_key=True, index=True)
    candidate_id = Column(Integer, ForeignKey("candidate_profiles.id"), nullable=False)
    job_id = Column(Integer, ForeignKey("jobs.id"), nullable=True)
    status = Column(String(32), default="active", nullable=False)  # active | completed
    current_difficulty = Column(String(32), default="easy", nullable=False)
    max_turns = Column(Integer, default=6, nullable=False)
    target_domains = Column(JSON, default=list, nullable=False)
    skill_mastery = Column(JSON, default=dict, nullable=False)  # domain/skill -> avg score & count
    overall_score = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    candidate = relationship("CandidateProfile", back_populates="interviews")
    turns = relationship("InterviewTurn", back_populates="session", cascade="all, delete-orphan", order_by="InterviewTurn.turn_index")


class InterviewTurn(Base):
    __tablename__ = "interview_turns"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("interview_sessions.id"), nullable=False)
    turn_index = Column(Integer, nullable=False)
    question_id = Column(String(64), nullable=False)
    question_text = Column(Text, nullable=False)
    domain = Column(String(64), nullable=False)
    difficulty = Column(String(32), nullable=False)
    is_follow_up = Column(Boolean, default=False, nullable=False)
    adaptation_reason = Column(Text, nullable=False)
    rag_context = Column(JSON, default=list, nullable=False)
    candidate_answer = Column(Text, nullable=True)
    evaluator_model = Column(String(128), nullable=True)
    predicted_score = Column(Float, nullable=True)
    tfidf_similarity = Column(Float, nullable=True)
    semantic_similarity = Column(Float, nullable=True)
    concept_coverage = Column(Float, nullable=True)
    matched_concepts = Column(JSON, default=list, nullable=False)
    missing_concepts = Column(JSON, default=list, nullable=False)
    feedback = Column(Text, nullable=True)
    answered_at = Column(DateTime(timezone=True), nullable=True)

    session = relationship("InterviewSession", back_populates="turns")
