"""
writer_agent.py — The Research Report Writer Agent
===================================================
WHY THIS AGENT EXISTS:
This is the final agent in the pipeline. It takes the structured analysis
from the Analyzer and transforms it into a polished, readable research
report in Markdown format.

WHY MARKDOWN OUTPUT:
- Universal: renders beautifully in browsers, GitHub, docs, etc.
- Structured: headers, bullet points, links are all native
- Exportable: easily converted to PDF, HTML, docx
- Copyable: users can paste it anywhere and it still looks good

The Writer doesn't add new information — it STRUCTURES and COMMUNICATES
the analysis in the most effective way possible. It's like having a
professional technical writer on your research team.
"""

import json
import re
from crewai import Agent, Task
from backend.config import get_llm
from backend.verification.schemas import ClaimItem, WriterStructuredOutput
from backend.verification.evidence_store import EvidenceStore


def create_writer_agent():
    """
    Creates and returns the Writer Agent.

    WHY these specific parameters:
    - The writer's backstory emphasizes communication skills (not research skills)
    - This helps the LLM focus on clarity, structure, and readability
    - No tools needed — the writer works with the Analyzer's output
    """
    return Agent(
        role="Research Report Writer",
        goal=(
            "Transform the research analysis into a polished, well-structured "
            "Markdown research report that is clear, comprehensive, and engaging. "
            "The report should be suitable for both technical and non-technical "
            "audiences."
        ),
        backstory=(
            "You are an award-winning research writer and science communicator. "
            "You specialize in making complex topics accessible without losing "
            "depth or accuracy. Your reports are known for their clear structure, "
            "engaging prose, and thorough citations. You follow best practices "
            "in technical writing and always include proper source attribution."
        ),
        verbose=True,
        allow_delegation=False,
        llm=get_llm(),
    )


def create_writer_task(agent, research_query, analysis_output, evidence_context=""):
    """
    Creates the writing task based on the analysis and retrieved evidence passages.
    """
    evidence_section = (
        f"\nRetrieved Source Passages (use ONLY these S-IDs in evidence_ids):\n"
        f"{evidence_context}\n"
        if evidence_context
        else ""
    )
    return Task(
        description=(
            f"Write a comprehensive research report based on the following analysis:\n\n"
            f"Original Research Question: {research_query}\n\n"
            f"Analysis:\n{analysis_output}\n"
            f"{evidence_section}\n"
            f"Your report should follow this structure:\n"
            f"1. **Title**: A compelling, descriptive title\n"
            f"2. **Executive Summary**: A 2-3 paragraph overview of the key findings\n"
            f"3. **Introduction**: Context and importance of the research topic\n"
            f"4. **Detailed Findings**: Separate sections for each major finding/theme, "
            f"   with supporting evidence and analysis. Add inline citation numbers like [1], [2] next to claims.\n"
            f"5. **Key Takeaways**: Bullet points of the most important conclusions\n"
            f"6. **References**: A numbered list matching your inline citations, e.g. `[1] Source Title — Source URL`\n\n"
            f"Use proper Markdown formatting: headers (##), bullet points, bold text, "
            f"and blockquotes for important quotes. Make the report engaging and "
            f"accessible to a general audience while maintaining academic rigor. "
            f"Crucially, YOU MUST INCLUDE INLINE CITATION NUMBERS e.g. [1] THROUGHOUT THE TEXT.\n\n"
            f"AFTER the Markdown report, append a fenced JSON block labeled `claims_json` containing "
            f"every factual claim made in the report and the exact `evidence_ids` (from the S-IDs above) "
            f"that support it:\n"
            f"```claims_json\n"
            f'{{\n  "claims": [\n    {{"claim_id": "C1", "text": "Example factual claim", "evidence_ids": ["S1"]}}\n  ]\n}}\n'
            f"```\n"
            f"Every evidence_id MUST be an S-ID from the Retrieved Source Passages above. Never invent IDs."
        ),
        expected_output=(
            "A complete Markdown research report followed by a ```claims_json ... ``` block "
            "listing each factual claim with its claim_id, text, and valid evidence_ids."
        ),
        agent=agent,
    )


def parse_writer_output(raw_output: str, evidence_store: EvidenceStore) -> WriterStructuredOutput:
    """
    Separate the Markdown report from the ```claims_json``` block and validate
    all claims and evidence_ids against the authoritative EvidenceStore.
    """
    claims_pattern = re.compile(r"```claims_json\s*(.*?)\s*```", re.DOTALL)
    match = claims_pattern.search(raw_output)

    report_md = claims_pattern.sub("", raw_output).strip()
    validated_claims = []

    if match:
        try:
            payload = json.loads(match.group(1))
            for idx, raw_claim in enumerate(payload.get("claims", []), start=1):
                cid = str(raw_claim.get("claim_id") or f"C{idx}")
                text = str(raw_claim.get("text") or "").strip()
                raw_ids = raw_claim.get("evidence_ids") or []
                valid_ids = evidence_store.validate_ids([str(x) for x in raw_ids])
                if text:
                    validated_claims.append(
                        ClaimItem(claim_id=cid, text=text, evidence_ids=valid_ids)
                    )
        except Exception as e:
            print(f"⚠️ Failed to parse writer claims_json: {e}")

    # Fallback: if the Writer omitted claims_json, extract cited sentences/bullets from Markdown
    if not validated_claims and report_md:
        cite_re = re.compile(r"\[(\d+)\]")
        idx = 1
        for line in report_md.splitlines():
            clean = line.strip().lstrip("-*• ").strip()
            if not clean or clean.startswith("#") or len(clean) < 25:
                continue
            cites = cite_re.findall(clean)
            if cites:
                ev_ids = evidence_store.validate_ids([f"S{c}" for c in cites])
                validated_claims.append(
                    ClaimItem(claim_id=f"C{idx}", text=clean, evidence_ids=ev_ids)
                )
                idx += 1
                if idx > 15:
                    break

    return WriterStructuredOutput(report_markdown=report_md, claims=validated_claims)
