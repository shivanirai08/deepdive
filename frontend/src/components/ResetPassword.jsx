import { useState } from 'react'
import { supabase } from '../lib/supabase'
import ThemeToggle from './ThemeToggle'
import { IconMark, IconEye, IconEyeOff, IconAlert, IconArrow } from './Icons'

function ResetPassword({ onDone }) {
    const [password, setPassword] = useState('')
    const [confirm, setConfirm] = useState('')
    const [showPw, setShowPw] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    const submit = async (e) => {
        e.preventDefault()
        if (busy) return
        setError('')
        if (password.length < 8) return setError('Use at least 8 characters.')
        if (password !== confirm) return setError('The two passwords do not match.')

        setBusy(true)
        const { error: err } = await supabase.auth.updateUser({ password })
        setBusy(false)
        if (err) {
            const m = (err.message || '').toLowerCase()
            setError(
                m.includes('different')
                    ? 'Choose a password you have not used on this account before.'
                    : m.includes('session')
                        ? 'This reset link has expired. Go back and request a new one.'
                        : err.message || 'Could not update the password. Try again.'
            )
            return
        }
        onDone()
    }

    const cancel = async () => {
        await supabase.auth.signOut()
        onDone()
    }

    return (
        <div className="reset-page">
            <header className="auth-brand">
                <div className="brand">
                    <IconMark width={22} height={22} />
                    <span>DeepDive</span>
                </div>
                <ThemeToggle />
            </header>

            <main className="reset-panel">
                <h1>Choose a new <span className="marker">password</span></h1>
                <p className="auth-lede">You are signed in through the email link. Set a new password and you are done.</p>

                <form onSubmit={submit} className="auth-form">
                    {error && (
                        <div className="auth-note error" role="alert">
                            <IconAlert width={16} height={16} />
                            <span>{error}</span>
                        </div>
                    )}

                    <label className="field">
                        <span>New password</span>
                        <div className="field-pw">
                            <input
                                type={showPw ? 'text' : 'password'}
                                autoComplete="new-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="At least 8 characters"
                                required
                                minLength={8}
                            />
                            <button type="button" className="pw-toggle" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Hide password' : 'Show password'} aria-pressed={showPw}>
                                {showPw ? <IconEyeOff /> : <IconEye />}
                            </button>
                        </div>
                    </label>

                    <label className="field">
                        <span>Repeat new password</span>
                        <input
                            type={showPw ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={confirm}
                            onChange={(e) => setConfirm(e.target.value)}
                            required
                            minLength={8}
                        />
                    </label>

                    <button type="submit" className="btn-primary" disabled={busy}>
                        <span>{busy ? 'Saving…' : 'Save new password'}</span>
                        {!busy && <IconArrow />}
                    </button>

                    <button type="button" className="btn-link" onClick={cancel}>Cancel and log out</button>
                </form>
            </main>
        </div>
    )
}

export default ResetPassword
