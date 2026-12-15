import re
from pathlib import Path
from typing import Any

import pymupdf


SECTION_PATTERNS = {
    "education": [
        "education",
        "academic background",
        "academic qualifications",
        "qualifications",
        "educational qualifications",
    ],
    "experience": [
        "experience",
        "work experience",
        "professional experience",
        "employment",
        "work history",
        "internships",
    ],
    "skills": [
        "skills",
        "technical skills",
        "technical skill",
        "core skills",
        "key skills",
    ],
    "projects": [
        "projects",
        "academic projects",
        "personal projects",
        "key projects",
        "project experience",
    ],
    "certifications": [
        "certifications",
        "certificates",
        "licenses",
        "certification",
    ],
}

PROGRAMMING_LANGUAGES = {
    "python",
    "java",
    "c++",
    "c#",
    "javascript",
    "typescript",
    "sql",
}

SKILL_VOCABULARY = [
    "python",
    "java",
    "c++",
    "c#",
    "javascript",
    "typescript",
    "sql",
    "mongodb",
    "mysql",
    "postgresql",
    "machine learning",
    "deep learning",
    "natural language processing",
    "nlp",
    "computer vision",
    "tensorflow",
    "pytorch",
    "scikit-learn",
    "pandas",
    "numpy",
    "opencv",
    "aws",
    "docker",
    "kubernetes",
    "git",
    "github",
    "react",
    "node.js",
    "fastapi",
    "flask",
    "power bi",
    "tableau",
    "data preprocessing",
    "model development",
]


def extract_pdf_text(pdf_path: Path) -> str:
    doc = pymupdf.open(str(pdf_path))
    pages = [page.get_text("text") for page in doc]
    doc.close()
    return "\n".join(pages)


def clean_resume_text(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines()]
    cleaned_lines = [line for line in lines if line]
    return "\n".join(cleaned_lines)


def _normalize_heading(text: str) -> str:
    text = text.strip().lower()
    text = re.sub(r"[:\-|]+$", "", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def _detect_section_heading(line: str) -> str | None:
    normalized = _normalize_heading(line)
    for section, headings in SECTION_PATTERNS.items():
        if normalized in headings:
            return section
    return None


def extract_sections(text: str) -> dict[str, list[str]]:
    sections: dict[str, list[str]] = {}
    current_section: str | None = None
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        detected = _detect_section_heading(line)
        if detected:
            current_section = detected
            sections.setdefault(current_section, [])
            continue
        if current_section:
            sections[current_section].append(line)
    return sections


def extract_email(text: str) -> str | None:
    match = re.search(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b", text)
    return match.group(0) if match else None


def extract_phone(text: str) -> str | None:
    match = re.search(r"(?:\+?\d{1,3}[\s-]?)?(?:[6-9]\d{9}|\d{3}[\s-]?\d{3}[\s-]?\d{4})", text)
    return match.group(0) if match else None


def extract_name(text: str) -> str | None:
    excluded = {
        "resume",
        "curriculum vitae",
        "cv",
        "profile",
        "education",
        "skills",
        "experience",
        "projects",
    }
    for raw_line in text.splitlines()[:10]:
        line = raw_line.strip()
        if not line:
            continue
        norm = re.sub(r"[\[\]\s]+", " ", line).strip().lower()
        if norm in excluded or line.lower() in excluded:
            continue
        if "@" in line or re.fullmatch(r"[\d\s+\-()]+", line):
            continue
        if len(line) > 60:
            continue
        return line
    return None


def extract_skills(text: str) -> list[str]:
    text_lower = text.lower()
    found = []
    for skill in SKILL_VOCABULARY:
        pattern = r"(?<!\w)" + re.escape(skill) + r"(?!\w)"
        if re.search(pattern, text_lower):
            found.append(skill)
    return sorted(set(found))


def infer_expertise_areas(skills: list[str]) -> list[str]:
    skill_set = set(skills)
    areas = []
    if skill_set & {"machine learning", "scikit-learn", "model development", "data preprocessing"}:
        areas.append("Machine Learning")
    if skill_set & {"deep learning", "tensorflow", "pytorch", "computer vision", "opencv"}:
        areas.append("Deep Learning & Computer Vision")
    if skill_set & {"natural language processing", "nlp"}:
        areas.append("Natural Language Processing")
    if skill_set & {"python", "fastapi", "flask", "django", "react", "node.js", "typescript"}:
        areas.append("Software & Web Engineering")
    if skill_set & {"sql", "mysql", "postgresql", "mongodb", "power bi", "tableau"}:
        areas.append("Data & Databases")
    return areas


def parse_resume_pdf(pdf_path: Path, fallback_name: str | None = None) -> dict[str, Any]:
    raw_text = extract_pdf_text(pdf_path)
    cleaned_text = clean_resume_text(raw_text)
    sections = extract_sections(cleaned_text)
    skills = extract_skills(cleaned_text)
    name = extract_name(cleaned_text) or fallback_name or pdf_path.stem
    email = extract_email(cleaned_text)
    phone = extract_phone(cleaned_text)

    warnings: list[str] = []
    if len(cleaned_text) < 120:
        warnings.append("Extracted PDF text is unusually short; the PDF may be scanned or image-based.")
    if not sections:
        warnings.append("No standard section headings (Education, Skills, Projects, Experience) were detected.")
    if not skills:
        warnings.append("No known technical skills from the AURA vocabulary were matched.")

    languages = [s for s in skills if s in PROGRAMMING_LANGUAGES]

    return {
        "name": name,
        "email": email,
        "phone": phone,
        "raw_text": raw_text,
        "cleaned_text": cleaned_text,
        "education": sections.get("education", []),
        "skills": skills,
        "programming_languages": languages,
        "experience": sections.get("experience", []),
        "projects": sections.get("projects", []),
        "certifications": sections.get("certifications", []),
        "expertise_areas": infer_expertise_areas(skills),
        "extraction_warnings": warnings,
    }
