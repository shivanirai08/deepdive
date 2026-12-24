"""
verifier_agent.py — Claim-Level Evidence Verification Agent
===========================================================
Checks each factual claim produced by the Writer against the actual
retrieved source passages in the EvidenceStore, classifying each claim as:
  - supported
  - contradicted
  - insufficient (triggers targeted Tavily search retry)
  - unverified (fallback if retry still fails)
"""

import json
import re
from typing import List
from crewai import Agent, Crew, Process, Task

from backend.config import get_llm
from backend.verification.schemas import (
    ClaimItem,
    SourcePassage,
    VerificationResult,
    VerificationSummary,
    VerifiedClaim,
)
from backend.verification.evidence_store import EvidenceStore, targeted_tavily_search


def create_verifier_agent() -> Agent:
    """Create the Verifier Agent responsible for claim-level fact checking."""
    return Agent(
        role="Evidence Verification Specialist",
        goal=(
            "Rigorously verify each factual claim against the exact retrieved source "
            "passages. Distinguish clearly between supported, contradicted, and "
            "insufficient evidence without guessing or extrapolating."
        ),
        backstory=(
            "You are an exacting fact-checker and scientific editor. You never accept "
            "a claim at face value. You compare every detail—numbers, dates, entities, "
            "and causal claims—directly against the provided source passages."
        ),
        verbose=True,
        allow_delegation=False,
        llm=get_llm(),
    )


def _format_passages_for_verifier(passages: List[SourcePassage]) -> str:
    if not passages:
        return "No source passages attached."
    blocks = []
    for p in passages:
        meta = f"[{p.source_id}] Title: {p.title or 'Untitled'} | URL: {p.url}"
        if p.published_date:
            meta += f" | Published: {p.published_date}"
        blocks.append(f"{meta}\nPassage: {p.passage}")
    return "\n\n".join(blocks)


def _parse_verification_json(raw: str, claim_id: str, store: EvidenceStore) -> VerificationResult:
    """Parse Verifier LLM output into a strict VerificationResult, filtering invalid IDs."""
    json_match = re.search(r"\{.*\}", raw, re.DOTALL)
    if json_match:
        try:
            data = json.loads(json_match.group(0))
            data["claim_id"] = claim_id
            data["supporting_evidence"] = store.validate_ids(
                [str(x) for x in (data.get("supporting_evidence") or [])]
            )
            data["contradicting_evidence"] = store.validate_ids(
                [str(x) for x in (data.get("contradicting_evidence") or [])]
            )
            status = str(data.get("status", "insufficient")).lower().strip()
            if status not in ("supported", "contradicted", "insufficient", "unverified"):
                status = "insufficient"
            data["status"] = status
            data["explanation"] = str(data.get("explanation") or "No explanation provided.")
            return VerificationResult(**data)
        except Exception as e:
            print(f"⚠️ Failed to parse verifier JSON for {claim_id}: {e}")

    return VerificationResult(
        claim_id=claim_id,
        status="insufficient",
        supporting_evidence=[],
        contradicting_evidence=[],
        explanation="Could not parse structured verification response.",
    )


def verify_single_claim(
    claim: ClaimItem,
    passages: List[SourcePassage],
    verifier_agent: Agent,
    store: EvidenceStore,
) -> VerificationResult:
    """Run the Verifier Agent on a single claim + its attached passages."""
    if not passages:
        return VerificationResult(
            claim_id=claim.claim_id,
            status="insufficient",
            supporting_evidence=[],
            contradicting_evidence=[],
            explanation="No retrieved source passages were attached to this claim.",
        )

    passages_text = _format_passages_for_verifier(passages)
    task = Task(
        description=(
            f"Verify the following factual claim against the provided source passages.\n\n"
            f"Claim ID: {claim.claim_id}\n"
            f"Claim: {claim.text}\n\n"
            f"Source Passages:\n{passages_text}\n\n"
            f"Instructions:\n"
            f"- 'supported': The source passages directly and unambiguously support the claim.\n"
            f"- 'contradicted': The source passages directly contradict the claim.\n"
            f"- 'insufficient': The passages do not contain enough information to confirm or deny.\n\n"
            f"Return ONLY a valid JSON object matching this exact schema:\n"
            f'{{\n'
            f'  "claim_id": "{claim.claim_id}",\n'
            f'  "status": "supported" | "contradicted" | "insufficient",\n'
            f'  "supporting_evidence": ["S1"],\n'
            f'  "contradicting_evidence": [],\n'
            f'  "explanation": "Concise explanation referencing the S-IDs."\n'
            f'}}'
        ),
        expected_output="A single valid JSON object with claim_id, status, supporting_evidence, contradicting_evidence, and explanation.",
        agent=verifier_agent,
    )

    crew = Crew(
        agents=[verifier_agent],
        tasks=[task],
        process=Process.sequential,
        verbose=False,
        manager_llm=get_llm(),
    )
    raw = str(crew.kickoff())
    return _parse_verification_json(raw, claim.claim_id, store)


def verify_claims_with_retries(
    claims: List[ClaimItem],
    store: EvidenceStore,
) -> VerificationSummary:
    """
    Verify all claims with targeted Tavily retries for 'insufficient' claims.
    If verification still fails after retry, mark as 'unverified'.
    """
    verifier_agent = create_verifier_agent()
    verified_claims: List[VerifiedClaim] = []
    extra_searches = 0

    for claim in claims:
        attached_ids = store.validate_ids(claim.evidence_ids)
        passages = store.get_many(attached_ids)
        result = verify_single_claim(claim, passages, verifier_agent, store)
        did_extra_search = False

        if result.status == "insufficient":
            did_extra_search = True
            extra_searches += 1
            new_passages = targeted_tavily_search(claim.text, store, max_results=3)
            if new_passages:
                combined = passages + new_passages
                result = verify_single_claim(claim, combined, verifier_agent, store)
                passages = combined

            if result.status == "insufficient":
                result = VerificationResult(
                    claim_id=claim.claim_id,
                    status="unverified",
                    supporting_evidence=result.supporting_evidence,
                    contradicting_evidence=result.contradicting_evidence,
                    explanation=result.explanation + " (Marked unverified after targeted search.)",
                )

        all_used_ids = list(
            dict.fromkeys(
                attached_ids + result.supporting_evidence + result.contradicting_evidence
            )
        )
        resolved_passages = store.get_many(all_used_ids) or passages

        verified_claims.append(
            VerifiedClaim(
                claim_id=claim.claim_id,
                text=claim.text,
                status=result.status,
                supporting_evidence=result.supporting_evidence,
                contradicting_evidence=result.contradicting_evidence,
                explanation=result.explanation,
                passages=resolved_passages,
                extra_search_performed=did_extra_search,
            )
        )

    return VerificationSummary(
        total_claims=len(verified_claims),
        supported=sum(1 for c in verified_claims if c.status == "supported"),
        contradicted=sum(1 for c in verified_claims if c.status == "contradicted"),
        insufficient=sum(1 for c in verified_claims if c.status == "insufficient"),
        unverified=sum(1 for c in verified_claims if c.status == "unverified"),
        extra_searches=extra_searches,
        claims=verified_claims,
        evidence_store=store.all_passages(),
    )
