// Small pictures for the GIFT Lab tools (96 x 96). Colours follow the theme through CSS classes a (line), g (gold), w (light)
const A = {
  rupee: '<circle class="a" cx="50" cy="50" r="30"/><path class="a" d="M50 32v19l12 8M22 24l-4 14 14-2"/><path class="a" d="M19 37A33 33 0 0 1 80 38"/><ellipse class="g" cx="78" cy="78" rx="13" ry="5"/><ellipse class="g" cx="78" cy="71" rx="13" ry="5"/><ellipse class="g" cx="78" cy="64" rx="13" ry="5"/>',
  ladder: '<path class="a" d="M32 84L40 12M62 84L54 12M36 66h24M37.500 50h20M39 34h16"/><circle class="g" cx="74" cy="66" r="9"/><circle class="g" cx="70" cy="46" r="7"/><circle class="g" cx="66" cy="28" r="5.500"/>',
  scales: '<path class="a" d="M48 14v62M30 80h36M20 26h56M20 26L9 54h22zM76 26L65 54h22z"/><path class="g" d="M8 54h24a12 9 0 0 1-24 0zM64 54h24a12 9 0 0 1-24 0z"/><circle class="g" cx="48" cy="15" r="5"/>',
  find: '<circle class="a" cx="42" cy="42" r="26"/><path class="a" d="M61 61l21 21"/><path class="gl2" d="M30 36h24M30 48h14"/><circle class="g" cx="54" cy="48" r="4.500"/>',
  talk: '<path class="a" d="M14 18h50v34H36L24 62V52H14z"/><path class="gl2" d="M24 30h30M24 40h18"/><path class="g" d="M46 60h36v20h-8v8l-10-8H46z"/>',
  compare: '<rect class="a" x="14" y="16" width="28" height="64" rx="5"/><rect class="a" x="54" y="16" width="28" height="64" rx="5"/><path class="gl2" d="M22 30h12M22 42h12M22 54h8M62 30h12M62 42h8M62 54h12"/><circle class="g" cx="28" cy="68" r="4.500"/><circle class="g" cx="68" cy="68" r="4.500"/>'
};
module.exports = (n, cls = '') => `<svg class="art1 ${cls}" viewBox="0 0 96 96" aria-hidden="true">${A[n]}</svg>`;
