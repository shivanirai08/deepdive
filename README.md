# 🔍 DeepDive : Research Assistant

An AI-powered, production-ready multi agent research platform that orchestrates multiple specialized agents using **CrewAI**, **FastAPI**, and **React**. The system accepts complex research topics, breaks them down into sub-tasks, conducts real-time web searches, analyzes the findings, generates a professional Markdown report, and formats quantitative key metrics into visual charts.

---

## 🚀 Key Features

- **Specialized Multi-Agent Crew:** Powered by CrewAI and Groq's high-speed LPU inference (`openai/gpt-oss-120b`, configurable via `GROQ_MODEL`), coordinating 4 unique agents:
  - 📝 **Planner Agent:** Decomposes broad research topics into a structured, execution-ready outline of sub-tasks.
  - 🔍 **Search Agent:** Conducts live, targeted web searches using Tavily Search API.
  - 📊 **Analyzer Agent:** Synthesizes findings, resolves contradictions, extracts statistics, and outputs chart data.
  - ✍️ **Writer Agent:** Assembles the synthesized insights into a comprehensive, publication-grade report.
- **Server-Sent Events (SSE):** Streaming progress updates from the backend to the frontend in real time, so users can watch the agents think, search, analyze, and write.
- **Dynamic Visualizations:** Automatically extracts structured JSON data from agent analyses and renders interactive charts (Bar & Doughnut) using Chart.js.
- **Secure Authentication & Session History:** Email/password sign-up and login via **Supabase Auth**, with a Postgres database and Row Level Security (RLS) so each user only sees their own research history.
- **Retry Saved Research:** Rerun a report from its report page and update the same history entry instead of creating a duplicate.
- **Rich User Interface:** Modern React frontend featuring a dark-themed glassmorphic design, subtle micro-animations, glowing background gradients, and PDF/Markdown export.

---

## 📐 Architecture & Workflow

The research assistant coordinates sequentially across components to build high-quality research output:

```mermaid
graph TD
    A[User Query] -->|POST /api/research| B[FastAPI Server]
    B -->|Initialize| C[CrewAI Sequencer]
    C -->|1. Plan Tasks| D[Planner Agent]
    D -->|Sub-Tasks| E[Search Agent]
    E -->|Web Searches via Tavily| G[Analyzer Agent]
    G -->|Extracted Insights & JSON| H[Writer Agent]
    H -->|Final Markdown Report| I[FastAPI Server]
    I -->|Save State| J[(Supabase PostgreSQL)]
    I -->|Real-Time SSE Stream| K[React Web App]
    K -->|Render Report & Charts| L[Interactive User Dashboard]
```

1. **Planner Agent:** Receives the broad topic (e.g., *"Ethical Implications of AI"*) and splits it into 3 to 5 targeted research tasks.
2. **Search Agent:** Loops through the sub-tasks, generating queries to crawl the web using Tavily Search. Results are passed on as structured sources.
3. **Analyzer Agent:** Analyzes the search corpus, highlights debates or contradictions, and builds a strict JSON payload under a `## Visualization Data` section.
4. **Writer Agent:** Compiles everything into a clean Markdown document complete with inline citation numbers (e.g., `[1]`, `[2]`) referencing a compiled bibliography.

---

## 🛠️ Prerequisites

Before you start, make sure you have:
- **Python 3.11** (see `.python-version`) installed on your machine.
- **Node.js (v18+)** and `npm` installed.
- A **Groq Cloud API Key** (register free at [console.groq.com](https://console.groq.com)).
- A **Tavily Search API Key** (register free at [tavily.com](https://tavily.com)).
- A **Supabase Project** (register free at [supabase.com](https://supabase.com)).

---

## ⚡ Quick Start

### 1. Database Setup (Supabase)

1. Create a new project in your Supabase dashboard.
2. Navigate to the **SQL Editor** on the left menu.
3. Copy the contents of [backend/supabase_schema.sql](backend/supabase_schema.sql) and paste it into the query box.
4. Click **Run** to set up the `research_tasks` table, indexes, and Row Level Security (RLS) policies.

---

### 2. Backend Installation & Start

1. Open a terminal and navigate to the project root directory.
2. Create and activate a Python virtual environment:
   ```bash
   python -m venv venv
   # On Windows:
   .\venv\Scripts\activate
   # On macOS/Linux:
   source venv/bin/activate
   ```
3. Install the required Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Create a `.env` file in the project root and fill in your API keys and Supabase credentials:
   ```env
   GROQ_API_KEY=your-groq-key
   # Optional completion budget per model request (default: 3072)
   GROQ_MAX_TOKENS=3072
   TAVILY_API_KEY=your-tavily-key
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_KEY=your-supabase-anon-key
   ```
5. Start the FastAPI backend server using Uvicorn:
   ```bash
   uvicorn backend.main:app --reload
   ```
   *The backend will be running on [http://localhost:8000](http://localhost:8000). You can explore the interactive API docs at [http://localhost:8000/docs](http://localhost:8000/docs).*

---

### 3. Frontend Installation & Start

1. In a separate terminal tab/window, navigate to the `frontend` directory:
   ```bash
   cd frontend
   ```
2. Install the frontend Node.js packages:
   ```bash
   npm install
   ```
3. Create `frontend/.env` with your Supabase configuration:
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   # Optional locally (defaults to http://localhost:8000); required in production
   VITE_API_URL=https://your-backend.onrender.com
   ```
4. Launch the local Vite development server:
   ```bash
   npm run dev
   ```
   *The client web app will start running on [http://localhost:5173](http://localhost:5173).*

---

## 📂 Project Directory Structure

```
deepdive/
├── backend/
│   ├── agents/                   # Definitions and prompt templates for agents
│   │   ├── planner_agent.py
│   │   ├── search_agent.py
│   │   ├── analyzer_agent.py
│   │   └── writer_agent.py
│   ├── config.py                 # LLM and Supabase clients config initialization
│   ├── crew.py                   # Orchestration layer managing sequential flow
│   ├── main.py                   # FastAPI application backend with SSE streaming
│   ├── supabase_client.py        # Database logging, updates, and RLS auth handlers
│   └── supabase_schema.sql       # Database schema initialization script
│
├── frontend/
│   ├── src/
│   │   ├── components/           # UI components (Viewer, Sidebar, Progress etc.)
│   │   │   ├── AgentProgress.jsx
│   │   │   ├── AuthModal.jsx
│   │   │   ├── ChartVisualizations.jsx
│   │   │   ├── HeroSection.jsx
│   │   │   ├── HistorySidebar.jsx
│   │   │   ├── ReportViewer.jsx
│   │   │   └── ResearchInput.jsx
│   │   ├── lib/
│   │   │   └── supabase.js       # Client side Supabase initialization
│   │   ├── App.jsx               # Main screen layout and API handlers
│   │   ├── index.css             # Vanilla CSS UI and glassmorphism styling
│   │   └── main.jsx
│   ├── .env                      # Frontend config (git-ignored)
│   ├── package.json
│   └── vite.config.js
│
├── .env                          # Backend secrets (git-ignored)
├── requirements.txt              # Backend dependencies
└── README.md                     # Documentation
```

---

## 🤖 Meet the Agents

- **Senior Research Planner (`planner_agent.py`)**  
  Decomposes broad topics into 3-5 structured research sub-tasks. It helps target search queries precisely so subsequent search results are focused and high quality.
  
- **Research Search Specialist (`search_agent.py`)**  
  Uses the Tavily Search Tool to scrape and gather relevant resources (academic papers, reputable news, reports) for each individual sub-task.
  
- **Senior Research Analyst (`analyzer_agent.py`)**  
  Synthesizes information from sources, checks for consensus/disagreements, highlights key statistics, and outputs a clean JSON array representing quantitative metrics for the frontend charts.
  
- **Research Report Writer (`writer_agent.py`)**  
  Consolidates all parsed and analyzed insights into a comprehensive Markdown research document with inline citation tags linked to a compiled references bibliography.

---

## 🔒 Row Level Security (RLS)

All research reports and history items are guarded by Supabase Row Level Security. Authenticated user tokens are validated in the backend, ensuring users can only create, view, or update their own reports.

---

## 🌐 Deployment

- **Backend:** Deploy to Render (or similar) with the start command `uvicorn backend.main:app --host 0.0.0.0 --port $PORT` the four backend env vars from `.env`, plus `ALLOWED_ORIGINS` set to your frontend URL (comma-separated, no trailing slash).
- **Frontend:** Build with `npm run build` and host `frontend/dist` (Vercel/Netlify/Render Static). Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `VITE_API_URL` in the host's environment settings.

## 🛣️ Roadmap

- Add a vector store (e.g. ChromaDB) for semantic recall of past sources.
- Persist chart data with each saved report.
