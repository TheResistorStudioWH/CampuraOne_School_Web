const paths = {
  person: <><circle cx="12" cy="8" r="4" /><path d="M4.5 21a7.5 6.5 0 0 1 15 0" /></>,
  lock: <><rect x="4.5" y="10" width="15" height="11" rx="2.5" /><path d="M7.5 10V7a4.5 4.5 0 1 1 9 0v3M12 14.5v2" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <path d="m3 3 18 18M9.6 5.3A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.6 3.5M6 7A18 18 0 0 0 2 12s3.5 7 10 7c2.1 0 3.9-.7 5.5-1.6M10 10a3 3 0 0 0 4 4"/>,
  globe: <><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M2.5 12h19" /></>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 16v-5h-1m1-3.5v.2" /></>,
  right: <path d="m9 6 6 6-6 6"/>,
  left: <path d="m15 6-6 6 6 6"/>,
  down: <path d="m6 9 6 6 6-6"/>,
  arrow: <path d="M4 12h16m-6-6 6 6-6 6"/>,
  plus: <path d="M5 12h14M12 5v14"/>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  menu: <path d="M3 6h18M3 12h18M3 18h18"/>,
  more: <path strokeWidth="3" d="M5 12h.01M12 12h.01M19 12h.01"/>,
  sidebar: <><rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M9 4v16"/></>,
  dashboard: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
  notice: <path d="M5.5 10a6.5 6.5 0 1 1 13 0c0 3 1 4.5 2 6 0 .6-.5 1.2-1.3 1.2H4.8c-.8 0-1.3-.6-1.3-1.2 1-1.5 2-3 2-6ZM10 20a2.5 2.5 0 0 0 4 0M12 2v1.5"/>,
  ads: <path d="M4 8h5l10-4v15l-10-4H4a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2ZM9 8v7m-4 0 1.5 6H10l-1-6m13-5v3"/>,
  map: <path d="m2.5 5 6.3-2 6.4 2 6.3-2v16l-6.3 2-6.4-2-6.3 2Zm6.3-2v16m6.4-14v16"/>,
  timetable: <><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18M3 14.5h18M9 9v11m6-11v11"/></>,
  calendar: <><rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M7.5 2.5v4M16.5 2.5v4M3 10h18M8 14h.1m3.9 0h.1m3.9 0h.1M8 17h.1m3.9 0h.1"/></>,
  setup: <><circle cx="9" cy="8.5" r="3.5"/><path d="M2 20a7 6 0 0 1 14 0M16 5a3.5 3.5 0 0 1 0 7m2 3a6 6 0 0 1 4 5"/></>,
  school: <path d="m2 8 10-5 10 5-10 5L2 8Zm4 2v6q6 5 12 0v-6m4-2v8"/>,
  refresh: <path d="M20 4v5h-5M4 20v-5h5M4 9a8.4 8.4 0 0 1 14-3l2 3M4 15l2 3a8.4 8.4 0 0 0 14-3"/>,
  enter: <path d="M20 5v9H5m5-5-5 5 5 5" />,
  search: <><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></>,
}

export default function CampusIcon({ name, size = 20 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}
