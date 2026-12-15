# AURA — RAG Resume Screening Report

## 1. Experiment scope

- Job: Machine Learning Intern
- Candidates included: 3
- Candidate excluded: CAND_003 (resume extraction issue)
- Evidence chunks used: 52
- Embedding model: sentence-transformers/all-MiniLM-L6-v2

## 2. Batch comparison

| Candidate | Required coverage | Preferred coverage | Baseline score | Baseline rank |
|---|---:|---:|---:|---:|
| KHUSHI | 75.0% | 80.0% | 73.25 | 1 |
| ROHIT PARASHAR | 75.0% | 80.0% | 72.25 | 2 |
| Rajat Sharma | 25.0% | 20.0% | 42.75 | 3 |

## 3. Practical-evidence retrieval

| Candidate | ML project | Computer vision | Model/framework | Data work |
|---|---:|---:|---:|---:|
| KHUSHI | 0.3412 | 0.3505 | 0.4319 | 0.2061 |
| ROHIT PARASHAR | 0.4561 | 0.3360 | 0.2414 | 0.2436 |
| Rajat Sharma | 0.2350 | 0.1077 | 0.1497 | 0.2299 |

## 4. Interpretation

- Khushi and Rohit have equal explicit required and preferred skill coverage.
- Khushi has the highest retrieved similarity for the model/framework query.
- Rohit has the highest retrieved similarity for the ML-project query.
- Rajat has lower explicit skill coverage and lower similarity for the ML-project, computer-vision, and model/framework queries.
- Semantic similarity is a retrieval signal, not a probability, percentage match, or proof that a candidate possesses a skill.
- A missing resume section or missing project detail must not be treated as proof that the candidate lacks that experience.

## 5. Limitations

- Only three candidates are included in this comparison.
- No independent human-labelled relevance ground truth has been used to validate the retrieval scores.
- The current results do not establish that RAG improves screening accuracy over the baseline.
- Project and experience descriptions may differ in detail and extraction quality.

## 6. Next research step

Evaluate retrieved evidence against human relevance labels, then compare the baseline and RAG-assisted methods using the same candidates, job requirements, and evaluation criteria.