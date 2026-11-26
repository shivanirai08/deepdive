import { applyTheme, useTheme } from '../lib/theme'

const base = {
    width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
}

function ThemeToggle() {
    const theme = useTheme()
    const next = theme === 'dark' ? 'light' : 'dark'
    return (
        <button
            type="button"
            className="theme-toggle"
            onClick={() => applyTheme(next)}
            aria-label={`Switch to ${next} theme`}
            title={`Switch to ${next} theme`}
        >
            {theme === 'dark' ? (
                <svg {...base}><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" /></svg>
            ) : (
                <svg {...base}><path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" /></svg>
            )}
        </button>
    )
}

export default ThemeToggle
