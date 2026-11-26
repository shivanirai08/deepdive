import { useEffect, useState } from 'react'

const KEY = 'deepdive-theme'

export function getTheme() {
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

/** Apply a theme. `persist: false` is for temporary switches (e.g. PDF export). */
export function applyTheme(theme, persist = true) {
    document.documentElement.dataset.theme = theme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#12161d' : '#f3f4f0')
    if (persist) {
        try { localStorage.setItem(KEY, theme) } catch { /* storage blocked: still works for this visit */ }
    }
    window.dispatchEvent(new Event('themechange'))
}

export function useTheme() {
    const [theme, setTheme] = useState(getTheme)
    useEffect(() => {
        const sync = () => setTheme(getTheme())
        window.addEventListener('themechange', sync)
        return () => window.removeEventListener('themechange', sync)
    }, [])
    return theme
}
