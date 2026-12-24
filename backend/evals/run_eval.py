"""
run_eval.py — Evaluation Benchmark for Claim-Level Evidence Verification.

Computes the 5 core metrics:
1. Citation precision: fraction of cited evidence IDs that genuinely support their claims.
2. Claim coverage: fraction of factual claims that have at least one valid evidence ID.
3. Unsupported claim rate: fraction of claims marked insufficient or unverified.
4. Verification accuracy: fraction of claims whose predicted status matches ground truth.
5. Extra search rate: fraction of claims that triggered a targeted Tavily search.
"""

import json
from pathlib import Path
from typing import Dict, List


BENCHMARK_PATH = Path(__file__).parent / "benchmark_dataset.json"


def compute_metrics(predictions: List[Dict], ground_truth: List[Dict]) -> Dict[str, float]:
    """Compute the 5 verification benchmark metrics."""
    gt_by_id = {item["claim_id"]: item for item in ground_truth}

    total_claims = len(predictions)
    if total_claims == 0:
        return {
            "citation_precision": 0.0,
            "claim_coverage": 0.0,
            "unsupported_claim_rate": 0.0,
            "verification_accuracy": 0.0,
            "extra_search_rate": 0.0,
        }

    total_citations = 0
    valid_supporting_citations = 0
    covered_claims = 0
    unsupported_claims = 0
    accurate_verifications = 0
    extra_searches = 0

    for pred in predictions:
        cid = pred["claim_id"]
        gt = gt_by_id.get(cid, {})
        expected_sources = set(gt.get("expected_sources", []))
        expected_status = gt.get("expected_status")

        cited = pred.get("supporting_evidence", [])
        total_citations += len(cited)
        if cited:
            covered_claims += 1
        valid_supporting_citations += sum(1 for s in cited if s in expected_sources)

        if pred.get("status") in ("insufficient", "unverified"):
            unsupported_claims += 1

        if expected_status and pred.get("status") == expected_status:
            accurate_verifications += 1

        if pred.get("extra_search_performed"):
            extra_searches += 1

    return {
        "citation_precision": round(valid_supporting_citations / total_citations, 4) if total_citations else 0.0,
        "claim_coverage": round(covered_claims / total_claims, 4),
        "unsupported_claim_rate": round(unsupported_claims / total_claims, 4),
        "verification_accuracy": round(accurate_verifications / total_claims, 4),
        "extra_search_rate": round(extra_searches / total_claims, 4),
    }


def main() -> None:
    if not BENCHMARK_PATH.exists():
        raise FileNotFoundError(f"Benchmark dataset not found at {BENCHMARK_PATH}")
    dataset = json.loads(BENCHMARK_PATH.read_text(encoding="utf-8"))
    print(f"Loaded {len(dataset)} annotated benchmark items from {BENCHMARK_PATH.name}.")


if __name__ == "__main__":
    main()
