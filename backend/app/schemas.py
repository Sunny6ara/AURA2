from datetime import datetime
from typing import Any, Optional
from pydantic import BaseModel, ConfigDict, Field


class RegisterRequest(BaseModel):
    email: str = Field(..., min_length=3)
    full_name: str = Field(..., min_length=2)
    password: str = Field(..., min_length=6)
    role: str = Field(default="candidate", pattern="^(candidate|recruiter)$")


class LoginRequest(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    candidate_id: Optional[int] = None

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class CandidateProfileOut(BaseModel):
    id: int
    candidate_code: str
    user_id: Optional[int] = None
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    source_resume: Optional[str] = None
    education: list[str]
    skills: list[str]
    programming_languages: list[str]
    experience: list[str]
    projects: list[str]
    certifications: list[str]
    expertise_areas: list[str]
    extraction_warnings: list[str]
    data_origin: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class JobCreate(BaseModel):
    title: str = Field(..., min_length=2)
    department: str = "Engineering"
    description: str = Field(..., min_length=10)
    required_skills: list[str] = Field(default_factory=list)
    preferred_skills: list[str] = Field(default_factory=list)
    experience_level: str = "Intern / Entry-Level"


class JobUpdate(BaseModel):
    title: Optional[str] = None
    department: Optional[str] = None
    description: Optional[str] = None
    required_skills: Optional[list[str]] = None
    preferred_skills: Optional[list[str]] = None
    experience_level: Optional[str] = None
    status: Optional[str] = None


class JobOut(BaseModel):
    id: int
    job_code: str
    title: str
    department: str
    description: str
    required_skills: list[str]
    preferred_skills: list[str]
    experience_level: str
    status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AssessmentCreate(BaseModel):
    candidate_id: Optional[int] = None
    job_id: Optional[int] = None
    title: str = "Technical Skills Assessment"
    domains: list[str] = Field(default_factory=list)
    difficulty: str = "mixed"  # easy | medium | hard | mixed
    question_count: int = Field(default=5, ge=1, le=20)


class AnswerSubmitRequest(BaseModel):
    question_id: str
    candidate_answer: str = Field(..., min_length=1)
    use_qwen_if_configured: bool = False


class InterviewStartRequest(BaseModel):
    candidate_id: Optional[int] = None
    job_id: Optional[int] = None
    target_domains: list[str] = Field(default_factory=list)
    starting_difficulty: str = "easy"
    max_turns: int = Field(default=6, ge=2, le=12)


class InterviewAnswerRequest(BaseModel):
    answer: str = Field(..., min_length=1)


class RagQueryRequest(BaseModel):
    query: str = Field(..., min_length=2)
    candidate_id: Optional[int] = None
    source_type: str = "all"  # all | resume | knowledge
    top_k: int = Field(default=5, ge=1, le=20)
