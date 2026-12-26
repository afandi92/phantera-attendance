/* Attendance V6 — lightweight SVG charts (no chart library).
 * Colours validated for colour-blind separation: teal = completed, amber = still on site,
 * grey = not clocked in (context). Every chart ships a hover/tap tooltip (data-tip)
 * and a table view (<details>) so meaning never depends on colour alone.
 */
export const COLORS={done:'#800e25',open:'#d97e1f',none:'#cbd5e1',single:'#800e25',track:'#eef2f6'};
const esc=(v)=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const niceMax=(n)=>{if(n<=4)return 4;const p=10**Math.floor(Math.log10(n));for(const m of [1,2,2.5,5,10])if(m*p>=n)return m*p;return 10*p;};

/** Rounded-top bar path anchored to the baseline (4px data-end radius). */
function barPath(x,y,w,h,r=4){if(h<=0)return '';r=Math.min(r,w/2,h);return `M${x},${y+h}V${y+r}Q${x},${y} ${x+r},${y}H${x+w-r}Q${x+w},${y} ${x+w},${y+r}V${y+h}Z`;}

export function legend(items){return `<div class="chart-legend">${items.map(i=>`<span><i style="background:${i.color}"></i>${esc(i.label)}</span>`).join('')}</div>`;}

export function tableView(head,rows,label='Lihat jadual'){return `<details class="chart-table"><summary>${esc(label)}</summary><div class="table-wrap"><table class="table"><thead><tr>${head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;}

/** Donut for today's status. parts: [{label,value,color}] */
export function donut(parts,{centerValue,centerLabel}={}){
 const total=parts.reduce((a,p)=>a+p.value,0);const R=70,r=50,cx=90,cy=90;
 let angle=-Math.PI/2;const gap=total>0&&parts.filter(p=>p.value>0).length>1?0.035:0;
 const arcs=parts.map(p=>{if(!total||!p.value)return '';const sweep=p.value/total*Math.PI*2;
  if(sweep>=Math.PI*2-0.0001){return `<g data-tip="${esc(p.label)}: ${p.value}"><circle cx="${cx}" cy="${cy}" r="${(R+r)/2}" fill="none" stroke="${p.color}" stroke-width="${R-r}"/></g>`;}
  const a0=angle+gap/2,a1=angle+sweep-gap/2;angle+=sweep;const large=a1-a0>Math.PI?1:0;
  const pt=(rad,a)=>`${(cx+rad*Math.cos(a)).toFixed(2)},${(cy+rad*Math.sin(a)).toFixed(2)}`;
  return `<path data-tip="${esc(p.label)}: ${p.value} (${Math.round(p.value/total*100)}%)" fill="${p.color}" d="M${pt(R,a0)}A${R},${R} 0 ${large} 1 ${pt(R,a1)}L${pt(r,a1)}A${r},${r} 0 ${large} 0 ${pt(r,a0)}Z"/>`;}).join('');
 const empty=!total?`<circle cx="${cx}" cy="${cy}" r="${(R+r)/2}" fill="none" stroke="${COLORS.track}" stroke-width="${R-r}"/>`:'';
 return `<div class="donut-wrap"><svg viewBox="0 0 180 180" class="donut" role="img" aria-label="${esc(parts.map(p=>p.label+' '+p.value).join(', '))}">${empty}${arcs}<text x="90" y="88" text-anchor="middle" class="donut-num">${esc(centerValue??total)}</text><text x="90" y="110" text-anchor="middle" class="donut-cap">${esc(centerLabel||'')}</text></svg><ul class="donut-legend">${parts.map(p=>`<li><i style="background:${p.color}"></i><span>${esc(p.label)}</span><strong>${p.value}</strong></li>`).join('')}</ul></div>`;
}

/** Stacked daily bars. days: [{label, tip, a, b}] — a bottom (done), b top (open). */
export function stackedBars(days,{aLabel,bLabel,height=220}={}){
 const W=640,H=height,padL=34,padR=8,padT=12,padB=26;const plotW=W-padL-padR,plotH=H-padT-padB;
 const max=niceMax(Math.max(1,...days.map(d=>d.a+d.b)));const n=days.length;const slot=plotW/n;const bw=Math.max(4,Math.min(28,slot*0.62));
 const y=(v)=>padT+plotH-(v/max)*plotH;
 const ticks=[0,max/2,max].map(v=>`<line x1="${padL}" x2="${W-padR}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${padL-8}" y="${y(v)+4}" text-anchor="end" class="axis">${Math.round(v)}</text>`).join('');
 const every=n>20?5:n>10?2:1;
 const bars=days.map((d,i)=>{const x=padL+i*slot+(slot-bw)/2;const ha=(d.a/max)*plotH,hb=(d.b/max)*plotH;const g=d.a&&d.b?2:0;
  const aPath=d.b?`<rect x="${x}" y="${padT+plotH-ha}" width="${bw}" height="${ha}" fill="${COLORS.done}"/>`:`<path d="${barPath(x,padT+plotH-ha,bw,ha)}" fill="${COLORS.done}"/>`;
  const bPath=hb?`<path d="${barPath(x,padT+plotH-ha-hb-g,bw,hb)}" fill="${COLORS.open}"/>`:'';
  const label=(i%every===0||i===n-1)?`<text x="${x+bw/2}" y="${H-8}" text-anchor="middle" class="axis">${esc(d.label)}</text>`:'';
  return `<g class="bar-col" data-tip="${esc(d.tip)}&#10;${esc(aLabel)}: ${d.a}&#10;${esc(bLabel)}: ${d.b}"><rect x="${padL+i*slot}" y="${padT}" width="${slot}" height="${plotH}" class="hit"/>${d.a?aPath:''}${bPath}</g>${label}`;}).join('');
 return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg wide-chart" role="img" aria-label="${esc(aLabel)} / ${esc(bLabel)}">${ticks}<line x1="${padL}" x2="${W-padR}" y1="${padT+plotH}" y2="${padT+plotH}" class="baseline"/>${bars}</svg>`;
}

/** Single-series histogram (e.g. clock-in hour). bins: [{label, tip, value}] */
export function histogram(bins,{height=200,unit=''}={}){
 const W=480,H=height,padL=30,padR=6,padT=12,padB=26;const plotW=W-padL-padR,plotH=H-padT-padB;
 const max=niceMax(Math.max(1,...bins.map(b=>b.value)));const n=bins.length;const slot=plotW/n;const bw=Math.max(6,slot-2);
 const y=(v)=>padT+plotH-(v/max)*plotH;
 const ticks=[0,max/2,max].map(v=>`<line x1="${padL}" x2="${W-padR}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${padL-7}" y="${y(v)+4}" text-anchor="end" class="axis">${Math.round(v)}</text>`).join('');
 const every=n>14?3:n>8?2:1;
 const bars=bins.map((b,i)=>{const x=padL+i*slot+(slot-bw)/2,h=(b.value/max)*plotH;
  return `<g class="bar-col" data-tip="${esc(b.tip)}: ${b.value}${esc(unit)}"><rect x="${padL+i*slot}" y="${padT}" width="${slot}" height="${plotH}" class="hit"/><path d="${barPath(x,padT+plotH-h,bw,h)}" fill="${COLORS.single}"/></g>${i%every===0?`<text x="${padL+i*slot+slot/2}" y="${H-8}" text-anchor="middle" class="axis">${esc(b.label)}</text>`:''}`;}).join('');
 return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img">${ticks}<line x1="${padL}" x2="${W-padR}" y1="${padT+plotH}" y2="${padT+plotH}" class="baseline"/>${bars}</svg>`;
}

/** Horizontal progress rows: [{name, value, total}] */
export function progressRows(rows){
 return `<div class="progress-rows">${rows.map(r=>{const pct=r.total?Math.min(100,Math.round(r.value/r.total*100)):0;
  return `<div class="progress-row" data-tip="${esc(r.name)}: ${r.value} / ${r.total} (${pct}%)"><div class="progress-meta"><span data-no-tr>${esc(r.name)}</span><strong>${r.value}<small> / ${r.total}</small></strong></div><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div></div>`;}).join('')}</div>`;
}

/** One floating tooltip for every [data-tip] element under root (mouse + tap). */
export function installTooltips(root){
 if(root.dataset.tipsInstalled)return;root.dataset.tipsInstalled='1';
 let tip=document.getElementById('chartTip');
 if(!tip){tip=document.createElement('div');tip.id='chartTip';tip.className='chart-tip';tip.hidden=true;tip.setAttribute('role','tooltip');document.body.appendChild(tip);}
 const show=(el,x,y)=>{tip.textContent=el.dataset.tip;tip.hidden=false;const r=tip.getBoundingClientRect();
  let left=x+14,top=y-r.height-12;if(left+r.width>innerWidth-8)left=x-r.width-14;if(left<8)left=8;if(top<8)top=y+18;tip.style.left=left+'px';tip.style.top=top+'px';
  root.querySelectorAll('.is-hover').forEach(n=>n.classList.remove('is-hover'));el.classList.add('is-hover');};
 const hide=()=>{tip.hidden=true;root.querySelectorAll('.is-hover').forEach(n=>n.classList.remove('is-hover'));};
 root.addEventListener('pointermove',e=>{const el=e.target.closest?.('[data-tip]');if(!el||!root.contains(el)){if(e.pointerType==='mouse')hide();return;}show(el,e.clientX,e.clientY);});
 root.addEventListener('pointerleave',hide);
 root.addEventListener('click',e=>{const el=e.target.closest?.('[data-tip]');if(el)show(el,e.clientX,e.clientY);else hide();});
 addEventListener('scroll',hide,{passive:true});
}
