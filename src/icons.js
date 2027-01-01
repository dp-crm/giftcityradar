// Line icons, same drawing style everywhere (24 x 24, 1.8 stroke)
const P = {
  news: '<path d="M4 4h13v14a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2zM17 9h4v9a2 2 0 0 1-4 0M7.500 8h6M7.500 12h6M7.500 16h4"/>',
  home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>', find: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M20 20l-4.8-4.8"/>',
  lab: '<path d="M9 3h6M10 3v6l-5.200 9A2 2 0 0 0 6.500 21h11a2 2 0 0 0 1.700-3L14 9V3M7.500 14h9"/>', book: '<path d="M12 6c-2-1.500-5-2-9-2v14c4 0 7 .5 9 2 2-1.500 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14"/>',
  bars: '<path d="M4 20v-6M10 20V9M16 20v-9M22 20V4"/>', bank: '<path d="M3 9l9-5 9 5zM5 9v8M9.500 9v8M14.500 9v8M19 9v8M3 20h18"/>', filter: '<path d="M3 5h18M6 12h12M10 19h4"/>',
  two: '<rect x="3" y="4" width="7" height="16" rx="1.500"/><rect x="14" y="4" width="7" height="16" rx="1.500"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>',
  ladder: '<path d="M7 3v18M17 3v18M7 7h10M7 12h10M7 17h10"/>', calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.500 7.500h7M8.500 12h.1M12 12h.1M15.500 12h.1M8.500 16h.1M12 16h.1M15.500 16h.1"/>',
  house: '<path d="M4 21V6l8-3 8 3v15M9 21v-4h6v4M8.500 9h.1M12 9h.1M15.500 9h.1M8.500 13h.1M12 13h.1M15.500 13h.1"/>', person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.500 3.500-7 8-7s8 2.500 8 7"/>',
  coins: '<ellipse cx="9" cy="6" rx="6" ry="2.500"/><path d="M3 6v9c0 1.400 2.700 2.500 6 2.500M15 6v4M3 10.500C3 11.900 5.700 13 9 13"/><ellipse cx="16" cy="13" rx="5" ry="2.200"/><path d="M11 13v5.500c0 1.200 2.200 2.200 5 2.200s5-1 5-2.200V13"/>',
  risk: '<path d="M12 4L2.500 20h19zM12 10v5M12 17.500v.1"/>', shield: '<path d="M12 3l8 3v6c0 5-3.500 8-8 9.500C7.500 20 4 17 4 12V6z"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', share: '<circle cx="18" cy="5" r="2.800"/><circle cx="6" cy="12" r="2.800"/><circle cx="18" cy="19" r="2.800"/><path d="M8.500 10.700l7-4.200M8.500 13.300l7 4.200"/>',
  pic: '<rect x="3" y="4" width="18" height="16" rx="2.500"/><circle cx="8.500" cy="9.500" r="1.800"/><path d="M4 18l5.500-5 3.500 3 3-2.500 4.500 4"/>',
  wa: '<path d="M3 21l1.600-4.600A8.500 8.500 0 1 1 8 19.600z"/><path d="M9 8.500c0 3.500 3 6.500 6.500 6.500l1-1.600-2.200-1.100-.9.900c-1.100-.5-2-1.400-2.500-2.500l.9-.9L10.700 7.500z"/>', pdf: '<path d="M12 4v11M7.500 10.500L12 15l4.500-4.500M5 20h14"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  heart: '<path d="M12 20.500C5 15.500 3 12 3 8.700 3 6 5 4 7.500 4 9.500 4 11.200 5.200 12 7c.8-1.800 2.500-3 4.500-3C19 4 21 6 21 8.700c0 3.300-2 6.800-9 11.800z"/>', talk: '<path d="M4 5h16v11h-8l-5 4v-4H4zM8 9h8M8 12h5"/>', tag: '<path d="M4 4h8l8 8-8 8-8-8zM8 8h.1"/>', cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>', layers: '<path d="M12 3l9 5-9 5-9-5zM3 12.500l9 5 9-5M3 16.500l9 5 9-5"/>'
};
module.exports = (n, s = 22) => `<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
