"""
evidence_store.py — Authoritative store of retrieved source passages.

Never allow an LLM-generated source ID to become a valid citation unless
it exists in this store.
"""

import re
from typing import Dict, List, Optional
from backend.config import TAVILY_API_KEY
from backend.verification.schemas import SourcePassage


class EvidenceStore:
    """In-memory store of retrieved source passages keyed by source_id (S1, S2, ...)."""

    def __init__(self) -> None:
        self._passages: Dict[str, SourcePassage] = {}
        self._counter: int = 0

    def add_passage(
        self,
        url: str,
        passage: str,
        title: str = "",
        published_date: Optional[str] = None,
        score: Optional[float] = None,
    ) -> SourcePassage:
        """Add a new passage and assign the next sequential S-ID."""
        self._counter += 1
        source_id = f"S{self._counter}"
        item = SourcePassage(
            source_id=source_id,
            url=url.strip(),
            title=title.strip(),
            passage=passage.strip(),
            published_date=published_date,
            score=score,
        )
        self._passages[source_id] = item
        return item

    def get(self, source_id: str) -> Optional[SourcePassage]:
        return self._passages.get(source_id)

    def get_many(self, source_ids: List[str]) -> List[SourcePassage]:
        return [self._passages[sid] for sid in source_ids if sid in self._passages]

    def validate_ids(self, source_ids: List[str]) -> List[str]:
        """Filter out any hallucinated or non-existent source IDs."""
        return [sid for sid in source_ids if sid in self._passages]

    def all_passages(self) -> Dict[str, SourcePassage]:
        return dict(self._passages)

    def format_for_prompt(self, max_chars_per_passage: int = 250, max_passages: int = 8) -> str:
        """Format stored passages with their S-IDs for the Writer/Verifier (bounded for token limits)."""
        if not self._passages:
            return "No retrieved source passages available."
        lines = []
        for sid, p in list(self._passages.items())[:max_passages]:
            snippet = p.passage[:max_chars_per_passage]
            meta = f"Title: {p.title} | URL: {p.url}"
            if p.published_date:
                meta += f" | Published: {p.published_date}"
            lines.append(f"[{sid}] {meta}\nPassage: {snippet}")
        return "\n\n".join(lines)

    @classmethod
    def from_search_output(cls, search_output: str) -> "EvidenceStore":
        """
        Parse the Search Agent's text output into structured SourcePassage items.
        Handles markdown links, bare URLs, and bulleted/numbered source blocks.
        """
        store = cls()
        if not search_output:
            return store

        url_pattern = re.compile(r"https?://[^\s\)\]>\"']+")
        # Split into candidate blocks by double newline or numbered/bulleted headings
        blocks = re.split(r"\n\s*\n+", search_output.strip())

        for block in blocks:
            urls = url_pattern.findall(block)
            if not urls:
                continue
            url = urls[0].rstrip(".,;")
            # Try to extract a title from markdown link [Title](url) or first line
            title = ""
            md_link = re.search(r"\[([^\]]+)\]\(" + re.escape(url), block)
            if md_link:
                title = md_link.group(1)
            else:
                first_line = block.splitlines()[0].strip(" -*#0123456789.")
                if url not in first_line and len(first_line) < 160:
                    title = first_line

            # Clean passage text
            passage = re.sub(r"\s+", " ", block).strip()
            if len(passage) > 20:
                store.add_passage(url=url, passage=passage, title=title)

        return store


def targeted_tavily_search(query: str, store: EvidenceStore, max_results: int = 3) -> List[SourcePassage]:
    """
    Perform a targeted Tavily search for an insufficient claim and add results
    directly to the EvidenceStore. Returns the newly added SourcePassage items.
    """
    if not TAVILY_API_KEY:
        return []

    try:
        from tavily import TavilyClient

        client = TavilyClient(api_key=TAVILY_API_KEY)
        response = client.search(query=query, max_results=max_results, include_raw_content=False)
        added: List[SourcePassage] = []
        for item in response.get("results", []):
            url = item.get("url", "")
            content = item.get("content", "")
            title = item.get("title", "")
            published_date = item.get("published_date")
            score = item.get("score")
            if url and content:
                added.append(
                    store.add_passage(
                        url=url,
                        passage=content,
                        title=title,
                        published_date=published_date,
                        score=score,
                    )
                )
        return added
    except Exception as e:
        print(f"⚠️ Targeted Tavily search failed: {e}")
        return []
