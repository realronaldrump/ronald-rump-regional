const paths={
 film:'<rect x="2" y="5" width="13" height="14" rx="2.5"/><path d="m15 10 6-4v12l-6-4z"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>',
 moon:'<path d="M20 14.6A9 9 0 0 1 9.4 4 8.6 8.6 0 1 0 20 14.6Z"/><path d="M17 3v5m-2.5-2.5h5"/>',
 sun:'<circle cx="12" cy="12" r="4.3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
 speaker:'<path d="M3 9h4l5-4v14l-5-4H3zm12 0a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/>',
 scope:'<circle cx="12" cy="12" r="9"/><path d="m12 12 6-6m-6 6 2 1"/><circle cx="9" cy="14" r="1"/>',
 board:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h3m3 0h4M7 14h3m3 0h4"/>',
 expand:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
 shrink:'<path d="M4 9h5V4m6 0v5h5M9 20v-5H4m16 0h-5v5"/>',
 pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2.3"/>',
 twilight:'<path d="M2 16h20M5 20h14M6 16a6 6 0 0 1 12 0M12 3v3M3.3 8l2.1 2m13.2 0 2.1-2"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 orbit:'<ellipse cx="12" cy="13" rx="10" ry="5" transform="rotate(-18 12 13)"/><path d="m14 5 3 1.5-1 3"/><circle cx="12" cy="13" r="1"/>',
 mountains:'<path d="M2 19 10 5l6 9 2-4 5 9H2Z"/><path d="m7.2 10 2.6 2 2-2.4"/>',
 runway:'<path d="m7.5 3-4 18m13-18 4 18m-9-18v3m0 3v4m0 4v4"/>',
 terminal:'<path d="M2 20h20M4 20V8l8-4 8 4v12M7.5 10v2m4.5-2v2m4.5-2v2M7.5 15v2m9-2v2M11 20v-4h2v4"/>',
 tower:'<path d="m4 7 2.1 6h11.8L20 7l-8-3-8 3Zm0 0h16M9.5 7l.6 6m4.4-6-.6 6M9 13l-1 8m7-8 1 8M6 21h12M12 4V1"/>',
 drag:'<path d="m8 12-1.2-7a1.4 1.4 0 0 1 2.7-.6l1.3 6-.8-7a1.3 1.3 0 0 1 2.6-.3l.9 7-.2-5.5a1.3 1.3 0 0 1 2.6 0l.4 6.1.5-3.7a1.2 1.2 0 0 1 2.4.2l-.3 7.9c-.1 4.4-2.4 7.4-6.5 7.4-2.5 0-4.1-1.2-6.1-3.8l-3.9-5.1c-.9-1.4.6-2.8 1.9-1.9l3.3 2.9"/>',
 pause:'<path d="M8 5v14m8-14v14" stroke-width="3.5"/>',play:'<path d="m7 4 12 8-12 8z" fill="currentColor" stroke="none"/>',
 plane:'<path d="m2 15 8-2V5c0-1 1-3 2-3s2 2 2 3v8l8 2v2l-8-1v3l2 2v1l-4-1-4 1v-1l2-2v-3l-8 1z"/>'
};
export function icon(key,size=16){return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">'+paths[key]+'</svg>';}
