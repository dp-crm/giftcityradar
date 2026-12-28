// One-page preview of the whole site, for places where separate pages cannot be opened. Links switch pages inside it.
const fs = require('fs');
module.exports = ({ pages, header, footer, bottom, early, inner, hcss, assets, brand }, out) => {
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true }); assets(out);
  const slug = p => p.replace(/\/$/, '').replace(/[^a-z0-9]+/g, '-') || 'home', known = new Set(pages.map(p => p.path));
  const link = s => s.replace(/href="@\/([^"]*)"/g, (m, x) => { const u = x.split('#')[0]; return known.has(u) ? `href="#p-${slug(u)}"` : `href="${x}"`; }).replace(/="@\//g, '="');
  const home = pages.find(p => p.path == ''), rest = Object.fromEntries(pages.filter(p => p.path && p.path != '404').map(p => [slug(p.path), [brand(p.title), link(inner(p))]]));
  fs.writeFileSync(out + '/pages.js', 'window.PAGES=' + JSON.stringify(rest).replace(/<\/script/g, '<\\/script') + ';');
  fs.writeFileSync(out + '/index.html', link(`<!DOCTYPE html>
<html lang="en-IN"><head><meta charset="utf-8"><title>GIFT City Radar website preview</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#10243a">
<link rel="icon" href="assets/logo.svg"><script>${early}</script><link rel="stylesheet" href="assets/css/site.css"><style>${hcss}[hidden]{display:none!important}</style></head><body>
<a class="skip" href="#main">Skip to content</a><div class="wrap">${header(home)}<main id="main"><div id="home">${inner(home)}</div><div id="page" hidden></div></main>${footer(home)}</div>${bottom(home)}
<script src="pages.js"></script><script>window.pageLink=u=>'#p-'+(u.replace(/\\/$/,'').replace(/[^a-z0-9]+/g,'-')||'home')</script><script src="assets/js/site.js"></script><script src="assets/zoom/zoom.js"></script>
<script>{const h=document.getElementById('home'),g=document.getElementById('page'),t=document.title,m=document.getElementById('main');
const go=k=>{const p=PAGES[k];if(k!='home'&&!p)return;const at=!p;g.hidden=at;if(at){g.innerHTML='';document.title=t;m.prepend(h)}else{h.remove();g.innerHTML=p[1];document.title=p[0];startPage()}
for(const a of document.querySelectorAll('#tabs a'))a.hash=='#p-'+k?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');
for(const x of document.querySelectorAll('#tabs .ng'))x.classList.toggle('on',!!x.querySelector('[aria-current]')||(k.startsWith('fund-')&&x.textContent.includes('Fund screener')));
for(const a of document.querySelectorAll('.bnav a')){const s=a.hash.slice(3);k==s||k.startsWith(s+'-')||(s=='funds'&&k.startsWith('fund-'))||(s=='lab'&&k.startsWith('tools-'))?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')}scrollTo({top:0,behavior:'instant'})};
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;const k=a.getAttribute('href').slice(1);if(k.startsWith('p-')){e.preventDefault();try{history.pushState(null,'','#'+k)}catch{}go(k.slice(2))}});
addEventListener('popstate',()=>{const k=location.hash.slice(1);if(!k||k.startsWith('p-'))go(k.slice(2)||'home')});if(location.hash.startsWith('#p-'))go(location.hash.slice(3))}</script></body></html>`));
  console.log('Preview written to ' + out);
};
