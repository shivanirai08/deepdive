import { useEffect, useState } from 'react'
import { IconCheck } from './Icons'

const AGENTS = [
    { key: 'planner', name: 'Planner', role: 'Splits the question into sub-questions worth answering' },
    { key: 'search', name: 'Searcher', role: 'Finds sources on the web for each sub-question' },
    { key: 'analyzer', name: 'Analyst', role: 'Cross-checks the sources and pulls out the numbers' },
    { key: 'writer', name: 'Writer', role: 'Writes the report with numbered citations' },
    { key: 'verifier', name: 'Verifier', role: 'Checks every factual claim against source passages' },
]

function useElapsed() {
    const [s, setS] = useState(0)
    useEffect(() => {
        const t = setInterval(() => setS((n) => n + 1), 1000)
        return () => clearInterval(t)
    }, [])
    return s
}

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

function AgentProgress({ query, agentStates }) {
    const elapsed = useElapsed()
    const started = AGENTS.some((a) => agentStates[a.key]?.status !== 'waiting')
    const slowStart = !started && elapsed >= 12

    return (
        <section className="run">
            <header className="run-head">
                <h1>{query}</h1>
                <p className="run-clock" aria-live="off">
                    <span>{clock(elapsed)}</span> elapsed
                </p>
            </header>

            {slowStart && (
                <p className="run-wait" role="status">
                    Still connecting. The server sleeps when nobody is using it and can take up to a
                    minute to wake. Nothing is wrong; keep this tab open.
                </p>
            )}

            <ol className="ledger">
                {AGENTS.map((agent) => {
                    const state = agentStates[agent.key] || { status: 'waiting', message: '' }
                    const text = state.message && state.message.length > 220
                        ? state.message.slice(0, 220) + '…'
                        : state.message
                    return (
                        <li key={agent.key} className={`ledger-row ${state.status}`} aria-current={state.status === 'active' ? 'step' : undefined}>
                            <span className="ledger-state" aria-hidden="true">
                                {state.status === 'done' && <IconCheck width={16} height={16} />}
                                {state.status === 'active' && <span className="spin" />}
                            </span>
                            <div className="ledger-body">
                                <h2><span className="ledger-name">{agent.name}</span></h2>
                                <p className="ledger-role">{agent.role}</p>
                                {state.status !== 'waiting' && text && <p className="ledger-msg">{text}</p>}
                            </div>
                            <span className="ledger-tag">
                                {state.status === 'waiting' && 'Waiting'}
                                {state.status === 'active' && 'Working'}
                                {state.status === 'done' && 'Done'}
                            </span>
                        </li>
                    )
                })}
            </ol>
        </section>
    )
}

export default AgentProgress
