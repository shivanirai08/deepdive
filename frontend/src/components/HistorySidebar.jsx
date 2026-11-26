import { useState } from 'react'
import ThemeToggle from './ThemeToggle'
import { IconMark, IconPlus, IconLogout, IconMenu, IconClose } from './Icons'

function formatDate(dateStr) {
    try {
        const date = new Date(dateStr)
        const diff = Date.now() - date
        const m = Math.floor(diff / 60000)
        const h = Math.floor(diff / 3600000)
        const d = Math.floor(diff / 86400000)
        if (m < 1) return 'Just now'
        if (m < 60) return `${m} min ago`
        if (h < 24) return `${h} h ago`
        if (d < 7) return `${d} d ago`
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    } catch {
        return ''
    }
}

const STATUS_LABEL = { in_progress: 'Running', pending: 'Queued', failed: 'Failed' }

function HistorySidebar({ history, activeId, onSelect, onNewResearch, userEmail, onLogout }) {
    const [open, setOpen] = useState(false)
    const close = () => setOpen(false)

    return (
        <aside className={`side ${open ? 'is-open' : ''}`} id="history-sidebar">
            <div className="side-top">
                <div className="brand">
                    <IconMark width={22} height={22} />
                    <span>DeepDive</span>
                </div>
                <div className="side-actions">
                <ThemeToggle />
                <button
                    className="side-toggle"
                    onClick={() => setOpen((v) => !v)}
                    aria-expanded={open}
                    aria-controls="side-panel"
                    aria-label={open ? 'Close archive' : 'Open archive'}
                >
                    {open ? <IconClose /> : <IconMenu />}
                </button>
                </div>
            </div>

            <div className="side-panel" id="side-panel">
                <button className="btn-new" onClick={() => { onNewResearch(); close() }}>
                    <IconPlus />
                    <span>New research</span>
                </button>

                <nav aria-label="Past research" className="archive">
                    <h2>Archive</h2>
                    {history.length === 0 ? (
                        <p className="archive-empty">Nothing here yet. Your finished reports will be kept here.</p>
                    ) : (
                        <ul>
                            {history.map((item) => {
                                const label = STATUS_LABEL[item.status]
                                return (
                                    <li key={item.id}>
                                        <button
                                            className={`archive-item ${item.id === activeId ? 'on' : ''}`}
                                            onClick={() => { onSelect(item.id); close() }}
                                            aria-current={item.id === activeId ? 'true' : undefined}
                                        >
                                            <span className="archive-q">{item.query}</span>
                                            <span className="archive-meta">
                                                {formatDate(item.created_at)}
                                                {label && <em className={item.status}>{label}</em>}
                                            </span>
                                        </button>
                                    </li>
                                )
                            })}
                        </ul>
                    )}
                </nav>

                {userEmail && (
                    <div className="side-user">
                        <span className="side-email" title={userEmail}>{userEmail}</span>
                        <button className="btn-link" onClick={onLogout}>
                            <IconLogout width={16} height={16} />
                            <span>Log out</span>
                        </button>
                    </div>
                )}
            </div>
        </aside>
    )
}

export default HistorySidebar
