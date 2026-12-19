/* One consistent set of drawn icons: 24px grid, 1.6 stroke, round caps. */
const base = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
}

/* Brand mark: ink tile, three rules, one highlighted. Not an icon-set glyph, so it uses its own colors. */
export const IconMark = ({ width = 22, height = 22, ...p }) => (
    <svg width={width} height={height} viewBox="0 0 32 32" aria-hidden="true" {...p}>
        <rect width="32" height="32" rx="4" fill="#1b2330" />
        <rect x="7" y="12.4" width="13" height="6" rx="1" fill="#f5d84a" />
        <path d="M8 9h16M8 15.5h10M8 22h16" stroke="#f3f4f0" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M8 15.5h10" stroke="#1b2330" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
)
export const IconPlus = (p) => (<svg {...base} {...p}><path d="M12 5v14M5 12h14" /></svg>)
export const IconDownload = (p) => (<svg {...base} {...p}><path d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14" /></svg>)
export const IconCopy = (p) => (<svg {...base} {...p}><rect x="9" y="9" width="11" height="11" rx="1.5" /><path d="M5 15V6a1.5 1.5 0 011.5-1.5H15" /></svg>)
export const IconFile = (p) => (<svg {...base} {...p}><path d="M7 3.5h7l4 4V20.5H7z" /><path d="M14 3.5v4h4" /></svg>)
export const IconCheck = (p) => (<svg {...base} {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>)
export const IconAlert = (p) => (<svg {...base} {...p}><path d="M12 4l9 16H3z" /><path d="M12 10v4.5M12 17.5v.01" /></svg>)
export const IconEye = (p) => (<svg {...base} {...p}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" /></svg>)
export const IconEyeOff = (p) => (<svg {...base} {...p}><path d="M4 4l16 16M9.9 5.8A9.7 9.7 0 0112 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 01-3.2 3.8M6.4 7.7A16 16 0 002.5 12S6 18.5 12 18.5a9.6 9.6 0 003.8-.8" /></svg>)
export const IconMenu = (p) => (<svg {...base} {...p}><path d="M4 7h16M4 12h16M4 17h16" /></svg>)
export const IconClose = (p) => (<svg {...base} {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>)
export const IconLogout = (p) => (<svg {...base} {...p}><path d="M14 4.5H6.5V19.5H14M10 12h10m0 0l-3-3m3 3l-3 3" /></svg>)
export const IconArrow = (p) => (<svg {...base} {...p}><path d="M5 12h14m0 0l-5-5m5 5l-5 5" /></svg>)
export const IconRefresh = (p) => (<svg {...base} {...p}><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.5 9A7 7 0 0118 7l2 5M4 12l2 5a7 7 0 0012.5-2" /></svg>)
