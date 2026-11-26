import { useState } from 'react'
import { IconArrow, IconAlert } from './Icons'

const STARTING_POINTS = [
    'How are hospitals using AI for diagnosis, and what does the evidence say?',
    'What are the leading approaches to grid-scale energy storage?',
    'Does a four-day work week improve productivity? Compare the trials.',
    'Where is quantum computing actually useful today?',
]

function ResearchInput({ onSubmit, error }) {
    const [value, setValue] = useState('')
    const [busy, setBusy] = useState(false)

    const submit = async () => {
        const text = value.trim()
        if (!text || busy) return
        setBusy(true)
        await onSubmit(text)
        setBusy(false)
    }

    const onKeyDown = (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            submit()
        }
    }

    return (
        <section className="ask">
            {error && (
                <div className="notice-error" role="alert">
                    <IconAlert width={18} height={18} />
                    <div>
                        <strong>That run did not finish.</strong>
                        <p>{error}</p>
                    </div>
                </div>
            )}

            <label className="ask-field" htmlFor="research-query">
                <span className="sr-only">Research question</span>
                <textarea
                    id="research-query"
                    rows={4}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    onKeyDown={onKeyDown}
                    placeholder="e.g. How effective are heat pumps in cold climates?"
                    maxLength={600}
                />
            </label>

            <div className="ask-bar">
                <span className="ask-hint">Ctrl + Enter to start · usually takes 1 to 3 minutes</span>
                <button className="btn-primary" onClick={submit} disabled={!value.trim() || busy}>
                    <span>{busy ? 'Starting…' : 'Start research'}</span>
                    {!busy && <IconArrow />}
                </button>
            </div>

            <div className="starts">
                <h2>Or begin from one of these</h2>
                <ul>
                    {STARTING_POINTS.map((t) => (
                        <li key={t}>
                            <button type="button" onClick={() => setValue(t)}>{t}</button>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    )
}

export default ResearchInput
