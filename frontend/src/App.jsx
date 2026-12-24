/**
 * App.jsx — Main Application Component
 * ======================================
 * WHY THIS ARCHITECTURE:
 * The App manages the overall application state and layout.
 * It uses a simple state machine pattern (screen: 'input' | 'progress' | 'report')
 * instead of a router because we only have 3 views and they flow linearly.
 *
 * State Flow:
 *   'input' → user types query → 'progress' → agents run → 'report'
 *       ↑                                                       |
 *       └───── user clicks "New Research" ──────────────────────┘
 */

import { useState, useEffect, useCallback } from 'react'
import HeroSection from './components/HeroSection'
import ResearchInput from './components/ResearchInput'
import AgentProgress from './components/AgentProgress'
import ReportViewer from './components/ReportViewer'
import HistorySidebar from './components/HistorySidebar'
import AuthScreen from './components/AuthScreen'
import ResetPassword from './components/ResetPassword'
import { supabase } from './lib/supabase'

// Back-end URL pointer (Uses environment variable in production, falls back to localhost)
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'

function App() {
    // ─── Auth State ───────────────────────────────────────
    const [session, setSession] = useState(null)
    const [authLoading, setAuthLoading] = useState(true)
    // An emailed reset link signs the user in; this flag keeps them on the "new password" screen.
    const [recovering, setRecovering] = useState(
        () => /type=recovery/.test(window.location.hash)
    )

    // ─── Application State ────────────────────────────────
    const [screen, setScreen] = useState('input')
    const [query, setQuery] = useState('')
    const [report, setReport] = useState('')
    const [chartData, setChartData] = useState(null)
    const [verification, setVerification] = useState(null)
    const [history, setHistory] = useState([])
    const [selectedTaskId, setSelectedTaskId] = useState(null)
    const [error, setError] = useState(null)
    const [copyToast, setCopyToast] = useState(false)

    const [agentStates, setAgentStates] = useState({
        planner: { status: 'waiting', message: '' },
        search: { status: 'waiting', message: '' },
        analyzer: { status: 'waiting', message: '' },
        writer: { status: 'waiting', message: '' },
        verifier: { status: 'waiting', message: '' },
    })

    // ─── Auth Initialization ──────────────────────────────
    useEffect(() => {
        // Get initial session
        supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session)
            setAuthLoading(false)
        })

        // Listen for auth changes (login, logout)
        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((event, session) => {
            if (event === 'PASSWORD_RECOVERY') setRecovering(true)
            setSession(session)
            // If user logs out, clear their data from screen
            if (!session) {
                setHistory([])
                setScreen('input')
                setReport('')
                setSelectedTaskId(null)
            }
        })

        return () => subscription.unsubscribe()
    }, [])

    // ─── Fetch History ────────────────────────────────────
    const fetchHistory = useCallback(async () => {
        // Don't fetch if not logged in
        if (!session) return;

        try {
            const res = await fetch(`${API_BASE}/api/history`, {
                headers: {
                    'Authorization': `Bearer ${session.access_token}`
                }
            })
            if (res.ok) {
                const data = await res.json()
                setHistory(data.history || [])
            }
        } catch (e) {
            console.log('History fetch failed:', e)
        }
    }, [session])

    // Fetch history whenever the session changes (e.g. user logs in)
    useEffect(() => {
        if (session) {
            fetchHistory()
        }
    }, [session, fetchHistory])

    // ─── Start Research ───────────────────────────────────
    const startResearch = async (researchQuery, taskId = null) => {
        if (!session) return;

        const isRetry = Boolean(taskId)
        setQuery(researchQuery)
        setScreen('progress')
        setError(null)
        if (!isRetry) {
            setReport('')
            setChartData(null)
        }

        setAgentStates({
            planner: { status: 'waiting', message: '' },
            search: { status: 'waiting', message: '' },
            analyzer: { status: 'waiting', message: '' },
            writer: { status: 'waiting', message: '' },
        })

        try {
            const response = await fetch(
                isRetry
                    ? `${API_BASE}/api/research/${taskId}/retry`
                    : `${API_BASE}/api/research`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${session.access_token}`
                    },
                    body: isRetry ? undefined : JSON.stringify({ query: researchQuery }),
                }
            )

            if (response.status === 401) {
                await supabase.auth.signOut()
                return
            }
            if (!response.ok) {
                throw new Error(`The server answered with an error (${response.status}). Try again in a moment.`)
            }

            // Fetch history immediately so the user sees the 'in_progress' task in the sidebar
            fetchHistory()

            const reader = response.body.getReader()
            const decoder = new TextDecoder()
            let buffer = ''

            while (true) {
                const { done, value } = await reader.read()
                if (done) break

                buffer += decoder.decode(value, { stream: true })
                const lines = buffer.split('\n')
                buffer = lines.pop() || ''

                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        try {
                            const eventData = JSON.parse(line.slice(6))
                            handleSSEEvent(eventData, isRetry)
                        } catch (e) {
                            // Skip malformed JSON lines
                        }
                    }
                }
            }
        } catch (e) {
            const offline = /failed to fetch|networkerror|load failed/i.test(e.message || '')
            setError(offline
                ? 'Could not reach the research server. It may still be waking up; wait a minute and try again.'
                : e.message)
            setScreen(isRetry ? 'report' : 'input')
        }
    }

    const handleSSEEvent = (event, isRetry = false) => {
        const { agent, status, data, report: eventReport, chart_data: eventChartData, task_id } = event

        if (agent === 'complete' && status === 'done') {
            setReport(eventReport || '')
            setVerification(data?.verification || null)
            setChartData(eventChartData || null)
            setSelectedTaskId(task_id)
            setScreen('report')
            fetchHistory()
            return
        }

        if (agent === 'error') {
            setError(data || 'An unknown error occurred')
            setScreen(isRetry ? 'report' : 'input')
            return
        }

        setAgentStates(prev => ({
            ...prev,
            [agent]: { status, message: data || '' },
        }))
    }

    const loadHistoryItem = async (taskId) => {
        if (!session) return;

        try {
            const res = await fetch(`${API_BASE}/api/research/${taskId}`, {
                headers: {
                    'Authorization': `Bearer ${session.access_token}`
                }
            })
            if (res.ok) {
                const data = await res.json()
                setError(null)
                setQuery(data.query || '')
                setReport(data.report || '')

                // Extract chartData from analysis text if it exists
                let extractedChartData = null;
                if (data.analysis) {
                    const match = data.analysis.match(/```json\s+([\s\S]*?)\s+```/);
                    if (match) {
                        try {
                            const parsed = JSON.parse(match[1]);
                            if (Array.isArray(parsed) && parsed.length > 0) {
                                extractedChartData = parsed;
                            }
                        } catch (err) {
                            console.log("Failed to parse chart data from history", err);
                        }
                    }
                }
                setChartData(extractedChartData);

                setSelectedTaskId(taskId)
                setScreen('report')
            }
        } catch (e) {
            console.error('Failed to load history item:', e)
        }
    }

    const startNew = () => {
        setScreen('input')
        setQuery('')
        setReport('')
        setChartData(null)
        setError(null)
        setSelectedTaskId(null)
    }

    const retryResearch = () => {
        if (selectedTaskId) {
            startResearch(query, selectedTaskId)
        }
    }

    const copyReport = () => {
        navigator.clipboard.writeText(report)
        setCopyToast(true)
        setTimeout(() => setCopyToast(false), 2000)
    }

    const handleLogout = async () => {
        await supabase.auth.signOut()
    }

    // ─── Render ───────────────────────────────────────────
    if (authLoading) {
        return (
            <div className="boot" role="status" aria-label="Loading">
                <span className="pulse" />
            </div>
        )
    }

    if (!session) {
        return <AuthScreen />
    }

    if (recovering) {
        return (
            <ResetPassword
                onDone={() => {
                    setRecovering(false)
                    history.replaceState(null, '', window.location.pathname + window.location.search)
                }}
            />
        )
    }

    return (
        <div className="shell">
            <HistorySidebar
                history={history}
                activeId={selectedTaskId}
                onSelect={loadHistoryItem}
                onNewResearch={startNew}
                userEmail={session.user?.email}
                onLogout={handleLogout}
            />

            <main className="stage" id="main">
                {screen === 'input' && (
                    <>
                        <HeroSection />
                        <ResearchInput onSubmit={startResearch} error={error} />
                    </>
                )}

                {screen === 'progress' && (
                    <AgentProgress query={query} agentStates={agentStates} />
                )}

                {screen === 'report' && (
                    <ReportViewer
                        report={report}
                        query={query}
                        chartData={chartData}
                        verification={verification}
                        onNewResearch={startNew}
                        onCopy={copyReport}
                        onRetry={selectedTaskId ? retryResearch : null}
                        error={error}
                    />
                )}
            </main>

            {copyToast && (
                <div className="toast" role="status">Report copied to clipboard</div>
            )}
        </div>
    )
}

export default App
