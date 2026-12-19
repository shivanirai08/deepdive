"""
search_agent.py — The Research Search Agent
============================================
WHY THIS AGENT EXISTS:
After the Planner breaks the question into sub-tasks, we need to actually
FIND information. This agent takes those sub-tasks and performs web searches
using the Tavily API.

WHY TAVILY (not Google or Bing):
Regular search APIs return just links and titles. Tavily is built specifically
for AI agents — it returns:
  - Clean text content (not raw HTML)
  - Relevance scores
  - Content snippets ready for LLM consumption
This saves us from having to scrape websites and clean HTML ourselves.

The agent has the Tavily search tool attached, so it can:
1. Read each sub-task from the Planner
2. Craft optimal search queries
3. Execute searches and collect results
4. Return a structured list of sources with content
"""

from crewai import Agent, Task
from crewai_tools import TavilySearchTool
from backend.config import get_llm, TAVILY_API_KEY

def _get_search_tools():
    """
    Returns the list of tools available to the Search Agent.

    If no Tavily API key is configured, the search agent runs without tools
    and its task explicitly avoids claiming live research.
    """
    tools = []
    if TAVILY_API_KEY:
        tools.append(
            TavilySearchTool(
                max_results=3,
                max_content_length_per_result=500,
            )
        )
    return tools


def create_search_agent():
    """
    Creates and returns the Search Agent.

    WHY these parameters:
    - tools: Tavily search tool gives this agent the ability to search the web
    - max_iter: Limit iterations to prevent runaway searches (cost control)
    """
    return Agent(
        role="Research Search Specialist",
        goal=(
            "Find the most relevant, credible, and recent sources for each "
            "research sub-task provided by the Planner, using the available "
            "search tool when one is provided. If no search tool is available, "
            "do not attempt external tool calls or fabricate sources."
        ),
        backstory=(
            "You are a skilled research librarian and information specialist. "
            "You know how to craft precise search queries that surface the most "
            "relevant and authoritative sources. You can quickly evaluate source "
            "credibility and relevance."
        ),
        verbose=True,
        allow_delegation=False,
        llm=get_llm(),
        tools=_get_search_tools(),
        max_iter=15,  # WHY 15: Enough for 3-5 sub-tasks × 2-3 searches each
    )


def create_search_task(agent, planner_output):
    """
    Creates the search task based on the Planner's output.

    WHY we pass planner_output as context:
    The Search Agent needs to know what sub-tasks to search for. By including
    the Planner's output directly in the task description, the Search Agent
    can parse the sub-tasks and craft appropriate queries.
    """
    if agent.tools:
        search_instructions = (
            "Use the attached search tool for each sub-task and collect 2-3 "
            "diverse, credible sources, preferring recent publications. "
            "Include each source's title, URL, and a content summary."
        )
    else:
        search_instructions = (
            "No search tool is available for this agent. Do not attempt to "
            "call external tools or invent sources. Clearly state that live "
            "research could not be performed and provide only relevant "
            "background knowledge."
        )

    return Task(
        description=(
            f"Based on the research plan below, find relevant, high-quality "
            f"sources for each sub-task.\n\n"
            f"Research Plan:\n{planner_output}\n\n"
            f"{search_instructions}"
        ),
        expected_output=(
            "A structured list of sources organized by sub-task:\n\n"
            "## Sub-task 1: [title]\n"
            "- Source 1: [title] | [url] | [key content summary]\n"
            "- Source 2: [title] | [url] | [key content summary]\n\n"
            "## Sub-task 2: [title]\n"
            "- Source 1: ...\n"
            "(continue for all sub-tasks)"
        ),
        agent=agent,
    )
