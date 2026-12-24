import { useState } from 'react'

const STATUS_META = {
    supported: { label: 'Supported', color: '#16a34a', bg: 'rgba(22, 163, 74, 0.12)' },
    contradicted: { label: 'Contradicted', color: '#dc2626', bg: 'rgba(220, 38, 38, 0.12)' },
    insufficient: { label: 'Insufficient evidence', color: '#d97706', bg: 'rgba(217, 119, 6, 0.12)' },
    unverified: { label: 'Unverified', color: '#6b7280', bg: 'rgba(107, 114, 128, 0.12)' },
}

export default function ClaimVerificationPanel({ verification }) {
    const [selectedClaim, setSelectedClaim] = useState(null)

    if (!verification || !Array.isArray(verification.claims) || verification.claims.length === 0) {
        return null
    }

    return (
        <section className="verification-panel" aria-label="Claim-Level Evidence Verification" style={{
            marginTop: '2rem',
            padding: '1.25rem',
            borderRadius: '12px',
            border: '1px solid var(--border, #e5e7eb)',
            background: 'var(--surface, transparent)',
        }}>
            <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Claim-Level Evidence Verification</h2>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.85rem' }}>
                    <span style={{ color: STATUS_META.supported.color }}>Supported: {verification.supported ?? 0}</span>
                    <span>·</span>
                    <span style={{ color: STATUS_META.insufficient.color }}>Insufficient: {verification.insufficient ?? 0}</span>
                    <span>·</span>
                    <span style={{ color: STATUS_META.contradicted.color }}>Contradicted: {verification.contradicted ?? 0}</span>
                    <span>·</span>
                    <span style={{ color: STATUS_META.unverified.color }}>Unverified: {verification.unverified ?? 0}</span>
                </div>
            </header>

            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.6rem' }}>
                {verification.claims.map((claim) => {
                    const meta = STATUS_META[claim.status] || STATUS_META.unverified
                    const isSelected = selectedClaim?.claim_id === claim.claim_id
                    return (
                        <li key={claim.claim_id}>
                            <button
                                type="button"
                                onClick={() => setSelectedClaim(isSelected ? null : claim)}
                                style={{
                                    width: '100%',
                                    textAlign: 'left',
                                    padding: '0.75rem 0.9rem',
                                    borderRadius: '8px',
                                    border: `1px solid ${isSelected ? meta.color : 'var(--border, #e5e7eb)'}`,
                                    background: 'transparent',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'flex-start',
                                    gap: '0.75rem',
                                    color: 'inherit',
                                }}
                            >
                                <span>
                                    <strong style={{ marginRight: '0.4rem', opacity: 0.7 }}>{claim.claim_id}</strong>
                                    {claim.text}
                                </span>
                                <span style={{
                                    flexShrink: 0,
                                    fontSize: '0.75rem',
                                    fontWeight: 600,
                                    padding: '0.2rem 0.55rem',
                                    borderRadius: '999px',
                                    color: meta.color,
                                    background: meta.bg,
                                }}>
                                    {meta.label}
                                </span>
                            </button>

                            {isSelected && (
                                <div style={{
                                    marginTop: '0.4rem',
                                    padding: '0.85rem 1rem',
                                    borderRadius: '8px',
                                    background: 'rgba(128, 128, 128, 0.06)',
                                    fontSize: '0.9rem',
                                }}>
                                    <p style={{ margin: '0 0 0.6rem 0' }}>
                                        <strong>Verifier note:</strong> {claim.explanation}
                                    </p>
                                    {claim.passages && claim.passages.length > 0 ? (
                                        <div style={{ display: 'grid', gap: '0.5rem' }}>
                                            {claim.passages.map((p) => (
                                                <blockquote key={p.source_id} style={{
                                                    margin: 0,
                                                    padding: '0.6rem 0.8rem',
                                                    borderLeft: `3px solid ${meta.color}`,
                                                    background: 'rgba(128, 128, 128, 0.05)',
                                                }}>
                                                    <div style={{ fontSize: '0.8rem', marginBottom: '0.25rem', opacity: 0.85 }}>
                                                        <strong>[{p.source_id}]</strong> {p.title || 'Source'}{' '}
                                                        {p.published_date ? `(${p.published_date}) ` : ''}
                                                        — <a href={p.url} target="_blank" rel="noreferrer">{p.url}</a>
                                                    </div>
                                                    <div>{p.passage}</div>
                                                </blockquote>
                                            ))}
                                        </div>
                                    ) : (
                                        <p style={{ margin: 0, opacity: 0.75 }}>No supporting source passages attached.</p>
                                    )}
                                </div>
                            )}
                        </li>
                    )
                })}
            </ul>
        </section>
    )
}
