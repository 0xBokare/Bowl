import type {ReactNode} from 'react';
const paths:Record<string,ReactNode>={
 folder:<path d="M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18"/>,
 run:<path d="M6 4v16l13-8z" fill="currentColor"/>,
 workflow:<><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/><path d="M6 10v5q0 3 3 3h5"/></>,
 data:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M10 9v11"/></>,
 user:<><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 5 0 0 1 16 0v2"/></>,
 shield:<path d="M12 3 4 6v5q0 7 8 10 8-3 8-10V6zM9 12l2 2 4-4"/>,
 gauge:<path d="M3 18a10 10 0 1 1 18 0H3zm9-4 4-5"/>,
 theme:<><circle cx="12" cy="12" r="9"/><path fill="currentColor" d="M12 3a9 9 0 0 0 0 18z"/></>,
 access:<><circle cx="12" cy="4" r="2"/><path d="M3 8l9 2 9-2m-9 2v4l-5 7m5-7 5 7"/></>,
 code:<path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/>,
 sliders:<path d="M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z"/>,

 home:<path d="M3 11l9-8 9 8v10h-6v-7H9v7H3z"/>,
 search:<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
 volume:<><path d="M3 9h4l5-4v14l-5-4H3zM16 9q4 3 0 6"/></>,mute:<><path d="M3 9h4l5-4v14l-5-4H3zM16 9l5 6m0-6-5 6"/></>,download:<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>,back:<path d="m12 5-7 7 7 7M5 12h14"/>,forward:<path d="m12 5 7 7-7 7M19 12H5"/>,reload:<><path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/></>,stop:<rect x="7" y="7" width="10" height="10" rx="1"/>,plus:<path d="M12 5v14M5 12h14"/>,close:<path d="m6 6 12 12M18 6 6 18"/>,star:<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>,workspace:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/></>,terminal:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 8 4 4-4 4m7 0h3"/></>,menu:<><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></>,extension:<path d="M4 4h6V2h4v2h6v6h-2v4h2v6h-6v-2h-4v2H4v-6H2v-4h2z"/>,lock:<><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,info:<><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/></>,globe:<><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></>,dock:<><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 14h18"/></>,float:<><rect x="7" y="3" width="14" height="14" rx="2"/><path d="M17 21H5a2 2 0 0 1-2-2V7"/></>,expand:<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>,left:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></>,right:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/></>,private:<><path d="M4 8h16l-2-5H6zM3 11h18"/><circle cx="8" cy="16" r="3"/><circle cx="16" cy="16" r="3"/><path d="M11 16h2"/></>};
export function Icon({name,size=18}:{name:string;size?:number}){return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]||paths.info}</svg>}
