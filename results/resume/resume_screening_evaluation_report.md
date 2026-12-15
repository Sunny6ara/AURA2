# AURA Resume Screening Evaluation

## Objective
Compare exact skill matching, semantic matching, rule-based validated matching, and weighted resume screening on the available sample resumes.

## Evaluation scope
- Candidates evaluated: 4
- Methods compared: 4
- Evaluation is exploratory; no independent human-labelled ground truth is available.

## Method summary
| method             |   top_rank | top_candidates         |   mean_score |
|:-------------------|-----------:|:-----------------------|-------------:|
| Exact matching     |          1 | ROHIT PARASHAR         |        50    |
| Semantic matching  |          1 | KHUSHI, ROHIT PARASHAR |        58.34 |
| Validated matching |          1 | KHUSHI, ROHIT PARASHAR |        55.56 |
| Weighted screening |          1 | KHUSHI                 |        54.94 |

## Rank agreement
| method_1           | method_2           |   spearman_correlation |   kendall_correlation |
|:-------------------|:-------------------|-----------------------:|----------------------:|
| Exact matching     | Semantic matching  |                 0.9487 |                0.9129 |
| Exact matching     | Validated matching |                 0.9487 |                0.9129 |
| Exact matching     | Weighted screening |                 0.6    |                0.3333 |
| Semantic matching  | Validated matching |                 1      |                1      |
| Semantic matching  | Weighted screening |                 0.7379 |                0.5477 |
| Validated matching | Weighted screening |                 0.7379 |                0.5477 |

## Rank-change analysis
| candidate_id   | candidate_name   |   exact_rank |   semantic_rank |   validated_rank |   weighted_screening_rank |   semantic_rank_change |   validated_rank_change |   weighted_screening_rank_change |
|:---------------|:-----------------|-------------:|----------------:|-----------------:|--------------------------:|-----------------------:|------------------------:|---------------------------------:|
| CAND_001       | KHUSHI           |            2 |               1 |                1 |                         1 |                     -1 |                      -1 |                               -1 |
| CAND_002       | ROHIT PARASHAR   |            1 |               1 |                1 |                         2 |                      0 |                       0 |                                1 |
| CAND_004       | Rajat Sharma     |            4 |               4 |                4 |                         3 |                      0 |                       0 |                               -1 |
| CAND_003       | [ RESUME ]       |            3 |               3 |                3 |                         4 |                      0 |                       0 |                                1 |

## Interpretation
- Exact matching measures exact skill coverage.
- Semantic matching uses embedding similarity and a similarity threshold.
- Validated matching applies a predefined skill-equivalence dictionary; it is not human-validated ground truth.
- Weighted screening combines skill coverage with project, experience, and certification evidence-presence indicators.
- Semantic and validated matching produced identical ranks in this sample.
- Weighted screening changed the order because it includes additional evidence categories.

## Limitations
- Only four resumes were evaluated.
- Resume extraction errors can affect downstream scores.
- Project, experience, and certification components currently measure evidence presence rather than relevance or quality.
- Weights and matching thresholds are provisional.
- Rank agreement measures consistency between methods, not screening accuracy.
- No independent human-labelled relevance judgments or ground-truth candidate ranking is available.

## Next steps
- Expand the resume dataset.
- Create human-labelled job-resume relevance judgments.
- Evaluate precision@k, recall@k, and ranking metrics such as NDCG when suitable relevance labels are available.
- Validate skill equivalences, thresholds, and weights.
- Evaluate extraction quality before relying on screening results.
- Consider fine-tuning only after a sufficiently labelled dataset is prepared.

## Responsible-use note
These experimental scores are not validated hiring recommendations and should not be used as the sole basis for real recruitment decisions.