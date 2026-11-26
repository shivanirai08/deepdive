import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import ThemeToggle from './ThemeToggle'
import { IconMark, IconEye, IconEyeOff, IconAlert, IconArrow } from './Icons'

const RESEND_SECONDS = 60
const RATE_LIMIT_SECONDS = 60

/** Turn Supabase's raw errors into something a stranger can act on. */
function explain(err, mode) {
    const msg = (err?.message || '').toLowerCase()
    const code = err?.code || ''
    if (code === 'over_email_send_rate_limit' || msg.includes('rate limit') || err?.status === 429) {
        return {
            text: 'We cannot send more sign-up emails right now. Try again in a minute, or log in if you already have an account.',
            cooldown: true,
        }
    }
    if (msg.includes('invalid login credentials')) {
        return { text: 'That email and password do not match. Check both, or sign up if you are new.' }
    }
    if (msg.includes('email not confirmed')) {
        return { text: 'This email has not been confirmed yet. Open the confirmation link we sent, or request a new one.', needsConfirm: true }
    }
    if (msg.includes('already registered') || code === 'user_already_exists') {
        return { text: 'An account with this email already exists. Log in instead.', switchTo: 'login' }
    }
    if (msg.includes('password') && (msg.includes('weak') || msg.includes('at least') || code === 'weak_password')) {
        return { text: 'Use a longer password: at least 8 characters, ideally with a number.' }
    }
    if (msg.includes('valid email') || code === 'email_address_invalid') {
        return { text: 'That email address does not look right.' }
    }
    if (msg.includes('failed to fetch') || msg.includes('network')) {
        return { text: 'Could not reach the sign-in service. Check your connection and try again.' }
    }
    return { text: err?.message || (mode === 'login' ? 'Could not log in. Try again.' : 'Could not sign up. Try again.') }
}

function useCountdown() {
    const [left, setLeft] = useState(0)
    useEffect(() => {
        if (left <= 0) return
        const t = setTimeout(() => setLeft((n) => n - 1), 1000)
        return () => clearTimeout(t)
    }, [left])
    return [left, setLeft]
}

function AuthScreen() {
    const [mode, setMode] = useState('login') // 'login' | 'signup'
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPw, setShowPw] = useState(false)
    const [busy, setBusy] = useState(false)
    const [notice, setNotice] = useState(null) // { kind: 'error'|'info', text, needsConfirm? }
    const [awaitingConfirm, setAwaitingConfirm] = useState(false)
    const [resetSent, setResetSent] = useState(false)
    const [coolLeft, setCoolLeft] = useCountdown()
    const [resendLeft, setResendLeft] = useCountdown()

    // Expired or reused email links come back as #error_description=... in the URL.
    useEffect(() => {
        const params = new URLSearchParams(window.location.hash.replace(/^#/, ''))
        const code = params.get('error_code')
        if (!code) return
        const expired = code === 'otp_expired'
        setNotice({
            kind: 'error',
            text: expired
                ? 'That email link has expired or was already used. Request a new one below.'
                : (params.get('error_description') || 'That email link did not work.').replace(/\+/g, ' '),
        })
        history.replaceState(null, '', window.location.pathname + window.location.search)
    }, [])

    const isLogin = mode === 'login'
    const isForgot = mode === 'forgot'
    const cooling = !isLogin && coolLeft > 0 // the sign-up email limit must never block logging in

    const switchMode = (next) => {
        setMode(next)
        setNotice(null)
        setAwaitingConfirm(false)
        setResetSent(false)
    }

    const submit = async (e) => {
        e.preventDefault()
        if (busy || cooling) return
        setNotice(null)
        setBusy(true)
        const cleanEmail = email.trim().toLowerCase()

        try {
            if (isForgot) {
                const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
                    redirectTo: window.location.origin,
                })
                if (error) throw error
                setResetSent(true)
                setResendLeft(RESEND_SECONDS)
                return
            }

            if (isLogin) {
                const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password })
                if (error) throw error
                return // App's auth listener swaps the screen
            }

            const { data, error } = await supabase.auth.signUp({
                email: cleanEmail,
                password,
                options: { emailRedirectTo: window.location.origin },
            })
            if (error) throw error

            // Supabase hides duplicates when "confirm email" is on: user comes back with no identities.
            if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
                setNotice({ kind: 'error', text: 'An account with this email already exists. Log in instead.' })
                setMode('login')
                return
            }
            // Confirmation off: a session exists and the app moves on by itself.
            if (data.session) return
            // Confirmation on: nothing happens until they click the emailed link. Say so.
            setAwaitingConfirm(true)
            setResendLeft(RESEND_SECONDS)
        } catch (err) {
            const info = explain(err, mode)
            setNotice({ kind: 'error', text: info.text, needsConfirm: info.needsConfirm })
            if (info.cooldown) setCoolLeft(RATE_LIMIT_SECONDS)
            if (info.switchTo) setMode(info.switchTo)
        } finally {
            setBusy(false)
        }
    }

    const resend = async () => {
        if (resendLeft > 0) return
        setBusy(true)
        try {
            const { error } = await supabase.auth.resend({
                type: 'signup',
                email: email.trim().toLowerCase(),
                options: { emailRedirectTo: window.location.origin },
            })
            if (error) throw error
            setNotice({ kind: 'info', text: 'Sent again. It can take a minute to arrive; check spam too.' })
            setResendLeft(RESEND_SECONDS)
            setAwaitingConfirm(true)
        } catch (err) {
            const info = explain(err, 'signup')
            setNotice({ kind: 'error', text: info.text })
            if (info.cooldown) setResendLeft(RATE_LIMIT_SECONDS)
        } finally {
            setBusy(false)
        }
    }

    return (
        <div className="auth-page">
            <header className="auth-brand">
                <div className="brand">
                    <IconMark width={22} height={22} />
                    <span>DeepDive</span>
                </div>
                <ThemeToggle />
            </header>

            <section className="auth-specimen" aria-label="Sample report">
                <p className="specimen-tag">Sample report, illustrative content</p>
                <article className="specimen-sheet">
                    <h2>How well do heat pumps hold up in a hard freeze?</h2>
                    <p>
                        Modern cold-climate units keep most of their rated capacity down to around
                        −15&nbsp;°C<mark className="cite">1</mark>, but efficiency drops as the outdoor
                        coil frosts and the defrost cycle runs more often<mark className="cite">2</mark>.
                    </p>
                    <p>
                        Two studies disagree on running cost in the coldest weeks, mostly because they
                        assume different electricity tariffs<mark className="cite">3</mark>
                        <mark className="cite">4</mark>. The planner flagged this as an open question.
                    </p>
                    <ol className="specimen-sources">
                        <li>Field-trial summary, cold-climate units <span>example</span></li>
                        <li>Manufacturer capacity tables <span>example</span></li>
                        <li>Utility cost comparison <span>example</span></li>
                        <li>Independent efficiency review <span>example</span></li>
                    </ol>
                </article>
            </section>

            <main className="auth-panel">
                <h1>
                    Ask a big question.<br />
                    Get a <span className="marker">sourced</span> report.
                </h1>
                <p className="auth-lede">
                    Four agents plan the work, search the web, cross-check what they find and write it up
                    with numbered citations. You watch each step as it happens.
                </p>

                {awaitingConfirm ? (
                    <div className="auth-confirm" role="status">
                        <h2>Check your inbox</h2>
                        <p>
                            We sent a confirmation link to <strong>{email.trim()}</strong>. Open it and
                            you will be signed in.
                        </p>
                        {notice && (
                            <p className={`auth-note ${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
                                {notice.text}
                            </p>
                        )}
                        <div className="auth-row">
                            <button type="button" className="btn-quiet" onClick={resend} disabled={busy || resendLeft > 0}>
                                {resendLeft > 0 ? `Send again in ${resendLeft}s` : 'Send the email again'}
                            </button>
                            <button type="button" className="btn-link" onClick={() => switchMode('login')}>
                                Back to log in
                            </button>
                        </div>
                    </div>
                ) : resetSent ? (
                    <div className="auth-confirm" role="status">
                        <h2>Check your inbox</h2>
                        <p>
                            If an account exists for <strong>{email.trim()}</strong>, a link to choose a
                            new password is on its way. It can take a minute; check spam too.
                        </p>
                        <div className="auth-row">
                            <button type="button" className="btn-quiet" onClick={submit} disabled={busy || resendLeft > 0 || cooling}>
                                {resendLeft > 0 ? `Send again in ${resendLeft}s` : 'Send the email again'}
                            </button>
                            <button type="button" className="btn-link" onClick={() => switchMode('login')}>
                                Back to log in
                            </button>
                        </div>
                    </div>
                ) : (
                    <form onSubmit={submit} className="auth-form" noValidate={false}>
                        {isForgot ? (
                            <div className="auth-forgot-head">
                                <h2>Reset your password</h2>
                                <p>Enter the email you signed up with and we will send a link to choose a new password.</p>
                            </div>
                        ) : (
                        <div className="auth-tabs" role="tablist" aria-label="Account">
                            <button type="button" role="tab" aria-selected={isLogin} className={isLogin ? 'on' : ''} onClick={() => switchMode('login')}>
                                Log in
                            </button>
                            <button type="button" role="tab" aria-selected={!isLogin} className={!isLogin ? 'on' : ''} onClick={() => switchMode('signup')}>
                                Create account
                            </button>
                        </div>
                        )}

                        {notice && (
                            <div className={`auth-note ${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
                                {notice.kind === 'error' && <IconAlert width={16} height={16} />}
                                <span>{notice.text}</span>
                            </div>
                        )}

                        <label className="field">
                            <span>Email</span>
                            <input
                                type="email"
                                name="email"
                                autoComplete="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="you@example.com"
                                required
                            />
                        </label>

                        {!isForgot && (
                        <label className="field">
                            <span>Password</span>
                            <div className="field-pw">
                                <input
                                    type={showPw ? 'text' : 'password'}
                                    name="password"
                                    autoComplete={isLogin ? 'current-password' : 'new-password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder={isLogin ? 'Your password' : 'At least 8 characters'}
                                    required
                                    minLength={isLogin ? undefined : 8}
                                />
                                <button
                                    type="button"
                                    className="pw-toggle"
                                    onClick={() => setShowPw((v) => !v)}
                                    aria-label={showPw ? 'Hide password' : 'Show password'}
                                    aria-pressed={showPw}
                                >
                                    {showPw ? <IconEyeOff /> : <IconEye />}
                                </button>
                            </div>
                        </label>
                        )}

                        {isLogin && (
                            <button type="button" className="btn-link auth-forgot" onClick={() => switchMode('forgot')}>
                                Forgot password?
                            </button>
                        )}

                        <button type="submit" className="btn-primary" disabled={busy || cooling}>
                            <span>
                                {busy
                                    ? 'One moment…'
                                    : cooling
                                        ? `Try again in ${coolLeft}s`
                                        : isForgot ? 'Send reset link' : isLogin ? 'Log in' : 'Create account'}
                            </span>
                            {!busy && !cooling && <IconArrow />}
                        </button>

                        {isForgot && (
                            <button type="button" className="btn-link" onClick={() => switchMode('login')}>
                                Back to log in
                            </button>
                        )}

                        {notice?.needsConfirm && (
                            <button type="button" className="btn-link" onClick={resend} disabled={busy || resendLeft > 0}>
                                {resendLeft > 0 ? `Send again in ${resendLeft}s` : 'Send a new confirmation email'}
                            </button>
                        )}
                    </form>
                )}
            </main>
        </div>
    )
}

export default AuthScreen
