# AURA Resume Screening Evaluation Report

## 1. Objective

Evaluate the initial rule-based candidate screening prototype for the
Machine Learning Intern role, using four extracted candidate profiles.

## 2. Job Description

- **Job ID:** JOB_ML_001
- **Role:** Machine Learning Intern

### Required skills

python, machine learning, deep learning, model development

### Preferred skills

tensorflow, pytorch, computer vision, data preprocessing, sql

## 3. Methodology

The prototype calculates required-skill coverage and preferred-skill
coverage from each candidate's extracted skill list. Projects,
experience, and certifications currently receive a binary score based
on whether the corresponding extracted field contains evidence.

The total screening score is a weighted sum of these five components.

### Screening weights

| Criterion | Weight |
|---|---:|
| Required Skills | 35% |
| Preferred Skills | 20% |
| Projects | 20% |
| Experience | 15% |
| Certifications | 10% |

## 4. Candidate Results

|   rank | candidate_id   | candidate_name   |   required_skills_score |   preferred_skills_score |   projects_evidence |   experience_evidence |   certifications_evidence |   screening_score |
|-------:|:---------------|:-----------------|------------------------:|-------------------------:|--------------------:|----------------------:|--------------------------:|------------------:|
|      1 | CAND_001       | KHUSHI           |                      75 |                       60 |                 100 |                   100 |                         0 |             73.25 |
|      2 | CAND_002       | ROHIT PARASHAR   |                      75 |                       80 |                 100 |                     0 |                       100 |             72.25 |
|      3 | CAND_004       | Rajat Sharma     |                      25 |                       20 |                 100 |                     0 |                       100 |             42.75 |
|      4 | CAND_003       | [ RESUME ]       |                      50 |                       20 |                   0 |                     0 |                       100 |             31.5  |

## 5. Preliminary Findings

- The highest prototype score is **73.25**,
  for **KHUSHI**.
- The second-ranked candidate is
  **ROHIT PARASHAR**, with a score of
  **72.25**.
- The score difference between the top two candidates is
  **1.00 points**.

These are descriptive results from the current prototype, not evidence
that the ranking accurately predicts candidate suitability.

## 6. Validation

The weighted contributions were checked against the calculated totals.
This verifies arithmetic consistency only; it does not establish
screening accuracy, fairness, or generalizability.

## 7. Limitations

1. The evaluation uses only four resume profiles and one sample job.
2. Project and experience scores measure evidence presence, not relevance,
   depth, quality, or duration.
3. Certification scores measure field presence, not certification
   relevance, validity, or level.
4. Empty extracted fields may reflect missing information or extraction
   limitations; they do not prove that a candidate lacks a qualification.
5. The scoring weights are provisional and have not been experimentally
   validated.
6. No human-labeled candidate-job relevance judgments are available in
   this evaluation.
7. Results should not be used as an automated hiring decision.

## 8. Future Work

- Collect a larger, diverse set of resumes and job descriptions.
- Obtain human judgments of candidate-job relevance.
- Evaluate exact-match, pretrained semantic, and hybrid approaches.
- Measure ranking quality using metrics such as Precision@K, MRR, and
  NDCG@K where the labeled data supports them.
- Test alternative weights and audit for potential unfair outcomes.
- Evaluate project, experience, and certification relevance instead of
  relying on field presence.

## 9. Reproducibility

- **Generated:** 2026-10-18 06:11:00
- **Candidate count:** 4
- **Job ID:** JOB_ML_001
- **Report status:** Preliminary prototype evaluation
