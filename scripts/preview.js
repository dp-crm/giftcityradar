// One-page preview of the whole site, for places where separate pages cannot be opened. Links switch pages inside it.
const fs = require('fs');
module.exports = ({ pages, header, footer, inner, css, hcss, js, assets, brand, esc }, out) => {
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true }); assets(out);
  const slug = p => p.replace(/\/$/, '').replace(/[^a-z0-9]+/g, '-') || 'home', known = new Set(pages.map(p => p.path));
  const link = s => s.replace(/href="@\/([^"]*)"/g, (m, x) => known.has(x) ? `href="#p-${slug(x)}"` : `href="${x}"`).replace(/="@\//g, '="');
  const home = pages.find(p => p.path == ''), rest = Object.fromEntries(pages.filter(p => p.path && p.path != '404').map(p => [slug(p.path), [brand(p.title), link(inner(p))]]));
  fs.writeFileSync(out + '/pages.js', 'window.PAGES=' + JSON.stringify(rest).replace(/<\/script/g, '<\\/script') + ';');
  fs.writeFileSync(out + '/index.html', link(`<!DOCTYPE html>
<html lang="en-IN"><head><meta charset="utf-8"><title>GIFT City Radar website preview</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#f7f5ef">
<link rel="icon" href="assets/logo.svg"><link rel="stylesheet" href="assets/css/site.css"><style>${hcss}[hidden]{display:none!important}</style></head><body>
<a class="skip" href="#main">Skip to content</a>${header(home)}<main id="main"><div id="home">${inner(home)}</div><div id="page" class="inner" hidden></div></main>${footer(home)}
<script src="pages.js"></script><script src="assets/js/site.js"></script><script src="assets/zoom/zoom.js"></script>
<script>{const h=document.getElementById('home'),g=document.getElementById('page'),t=document.title,m=document.getElementById('main');
const go=k=>{const p=PAGES[k];if(k!='home'&&!p)return;const at=!p;g.hidden=at;if(at){g.innerHTML='';document.title=t;m.prepend(h)}else{h.remove();g.innerHTML=p[1];document.title=p[0];startPage()}
for(const a of document.querySelectorAll('header nav a,.menu a')){const s=a.hash.slice(3);a.toggleAttribute('aria-current',k==s||k.startsWith(s+'-')||(s=='funds'&&k.startsWith('fund-'))||(s=='fd-rates'&&k.startsWith('tools-')))}scrollTo({top:0,behavior:'instant'})};
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;const k=a.getAttribute('href').slice(1);if(k.startsWith('p-')){e.preventDefault();try{history.pushState(null,'','#'+k)}catch{}go(k.slice(2))}});
addEventListener('popstate',()=>{const k=location.hash.slice(1);if(!k||k.startsWith('p-'))go(k.slice(2)||'home')});if(location.hash.startsWith('#p-'))go(location.hash.slice(3))}</script></body></html>`));
  console.log('Preview written to ' + out);
};
