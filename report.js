/* V6 monthly attendance report — fingerprint-card style (per employee) + summary + daily list.
 * Pure function: builds sheet definitions for xlsx-export.js. No network access.
 *
 * Rules (based on the admin's report settings, saved per device):
 *  - Working day  = weekday in settings.workdays (e.g. Mon–Sat).
 *  - Late         = Clock In later than settings.start  → shown red with "*".
 *  - Early        = Clock Out earlier than settings.end → shown red with "*".
 *  - Overtime     = time worked after settings.end (only when Clock Out exists).
 *  - Absent       = past working day (before today, after account creation) with no record, active staff only.
 *  Public holidays and leave are not stored in the system, so they are not deducted.
 */
const TZ='Asia/Kuala_Lumpur';
export const WORKDAY_PRESETS={
 'mon-fri':{days:[1,2,3,4,5],bm:'Isnin – Jumaat',en:'Mon – Fri'},
 'mon-sat':{days:[1,2,3,4,5,6],bm:'Isnin – Sabtu',en:'Mon – Sat'},
 'sun-thu':{days:[0,1,2,3,4],bm:'Ahad – Khamis',en:'Sun – Thu'},
 'all':{days:[0,1,2,3,4,5,6],bm:'Setiap hari',en:'Every day'},
};
export const DEFAULT_REPORT_SETTINGS={workdays:'mon-sat',start:'09:00',end:'18:00'};
const WEEK={en:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],bm:['Ahd','Isn','Sel','Rab','Kha','Jum','Sab']};
const pad2=n=>String(n).padStart(2,'0');
const toMin=s=>{const m=/^(\d{1,2}):(\d{2})$/.exec(String(s||''));return m?Number(m[1])*60+Number(m[2]):null;};
const hm=mins=>{const t=Math.max(0,Math.round(mins));return `${pad2(Math.floor(t/60))}:${pad2(t%60)}`;};
function mytParts(t){const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(new Date(t)).map(x=>[x.type,x.value]));const h=Number(p.hour)%24;return {ymd:`${p.year}-${p.month}-${p.day}`,min:h*60+Number(p.minute),hhmm:`${pad2(h%12||12)}:${p.minute} ${h<12?'AM':'PM'}`};}
// 12-hour display for a 'HH:MM' setting, e.g. '18:00' -> '6:00 PM'
const t12=s=>{const m=toMin(s);if(m==null)return s;const h=Math.floor(m/60);return `${h%12||12}:${pad2(m%60)} ${h<12?'AM':'PM'}`;};

export function buildAttendanceReport({month,rows,roster,siteName,today,settings,lang='en',filterLabel,siteNames=new Map()}){
 const L=(bm,en)=>lang==='bm'?bm:en;
 const cfg={...DEFAULT_REPORT_SETTINGS,...(settings||{})};
 const preset=WORKDAY_PRESETS[cfg.workdays]||WORKDAY_PRESETS['mon-sat'];
 const startMin=toMin(cfg.start)??540,endMin=toMin(cfg.end)??1080;
 const [Y,M]=month.split('-').map(Number);const nDays=new Date(Date.UTC(Y,M,0)).getUTCDate();
 const days=Array.from({length:nDays},(_,i)=>{const d=i+1,ymd=`${month}-${pad2(d)}`,dow=new Date(Date.UTC(Y,M-1,d)).getUTCDay();return {d,ymd,dow,work:preset.days.includes(dow)};});
 const workingDays=days.filter(x=>x.work).length;
 const lastDay=`${month}-${pad2(nDays)}`;

 // One entry per staff per day (earliest Clock In, latest Clock Out).
 const byUser=new Map();
 for(const r of rows){if(!r.clock_in_at)continue;const u=byUser.get(r.user_id)||new Map();byUser.set(r.user_id,u);
  const cur=u.get(r.work_date);const inP=mytParts(r.clock_in_at),outP=r.clock_out_at?mytParts(r.clock_out_at):null;
  if(!cur)u.set(r.work_date,{in:inP,out:outP,inAt:r.clock_in_at,outAt:r.clock_out_at,site:r.site_id,selfieIn:!!r.clock_in_selfie_path,selfieOut:!!r.clock_out_selfie_path});
  else{if(new Date(r.clock_in_at)<new Date(cur.inAt)){cur.in=inP;cur.inAt=r.clock_in_at;}if(r.clock_out_at&&(!cur.outAt||new Date(r.clock_out_at)>new Date(cur.outAt))){cur.out=outP;cur.outAt=r.clock_out_at;}}}

 const people=[...roster].filter(p=>p.active||byUser.has(p.id)).sort((a,b)=>(a.staff_no??999999)-(b.staff_no??999999));
 const stats=people.map(p=>{const recs=byUser.get(p.id)||new Map();const created=p.created_at?mytParts(p.created_at).ymd:null;
  let attend=0,late=0,early=0,absent=0,ot=0,worked=0,open=0;
  for(const day of days){const rec=recs.get(day.ymd);
   if(rec){attend++;if(rec.in.min>startMin)late++;
    if(rec.out){if(rec.out.min<endMin)early++;const mins=Math.max(0,(new Date(rec.outAt)-new Date(rec.inAt))/60000);worked+=mins;
     // overtime: minutes after end time on the clock-out day (clock-out past midnight counts fully)
     const outMin=rec.out.ymd>day.ymd?rec.out.min+1440:rec.out.min;ot+=Math.max(0,outMin-Math.max(endMin,rec.in.min));}
    else open++;}
   else if(p.active&&day.work&&day.ymd<today&&(!created||day.ymd>=created))absent++;}
  return {p,recs,attend,late,early,absent,ot,worked,open};});

 const dateRange=`${month}-01 ~ ${lastDay}`;
 const schedule=`${L(preset.bm,preset.en)} · ${t12(cfg.start)}–${t12(cfg.end)}`;

 // ---------------- Sheet 1: Summary ----------------
 const sHead=[L('No','No'),L('Staff ID','Staff ID'),L('Nama Pekerja','Employee Name'),L('Tapak','Site'),L('Hari Bekerja','Working Days'),L('Hadir','Attend'),L('Lewat','Late Num'),L('Balik Awal','Early Num'),L('Tidak Hadir','Absences Days'),L('Belum Clock Out','No Clock Out'),L('Lebih Masa','Overtime'),L('Jumlah Jam','Total Hours')];
 const summary=[[{v:L('RINGKASAN KEHADIRAN BULANAN','MONTHLY ATTENDANCE SUMMARY'),s:'title'}],
  [{v:`${L('Tempoh','Date')}: ${dateRange}   ·   ${L('Tapak','Site')}: ${filterLabel||siteName}   ·   ${L('Jadual','Scheduling')}: ${schedule}`,s:'meta'}],[],
  sHead.map(v=>({v,s:'head'}))];
 stats.forEach((x,i)=>{const z=i%2?'textAlt':'text';summary.push([{v:i+1,s:'center'},{v:x.p.staff_no!=null?String(x.p.staff_no).padStart(3,'0'):'—',s:'center'},{v:x.p.full_name+(x.p.active?'':L(' (tidak aktif)',' (inactive)')),s:z},{v:x.p.siteName||'—',s:z},{v:workingDays,s:'center'},{v:x.attend,s:'present'},{v:x.late,s:x.late?'late':'center'},{v:x.early,s:x.early?'late':'center'},{v:x.absent,s:x.absent?'absent':'center'},{v:x.open,s:'center'},{v:hm(x.ot),s:'center'},{v:hm(x.worked),s:'center'}]);});
 const sum=k=>stats.reduce((a,x)=>a+x[k],0);
 summary.push([{v:'',s:'total'},{v:'',s:'total'},{v:L('JUMLAH','TOTAL'),s:'totalLabel'},{v:'',s:'total'},{v:'',s:'total'},{v:sum('attend'),s:'total'},{v:sum('late'),s:'total'},{v:sum('early'),s:'total'},{v:sum('absent'),s:'total'},{v:sum('open'),s:'total'},{v:hm(sum('ot')),s:'total'},{v:hm(sum('worked')),s:'total'}]);
 summary.push([],[{v:L(`Nota: Lewat = Clock In selepas ${t12(cfg.start)}. Balik awal = Clock Out sebelum ${t12(cfg.end)}. Lebih masa = masa selepas ${t12(cfg.end)}. Tidak hadir = hari bekerja yang telah lepas tanpa rekod (staff aktif sahaja). Cuti umum dan cuti pekerja tidak direkodkan dalam sistem.`,`Note: Late = Clock In after ${t12(cfg.start)}. Early = Clock Out before ${t12(cfg.end)}. Overtime = time after ${t12(cfg.end)}. Absences = past working days with no record (active staff only). Public holidays and leave are not recorded in the system.`),s:'note'}]);

 // ---------------- Sheet 2: Attendance cards (like the fingerprint machine report) ----------------
 const card=[],merges=[],breaks=[],heights={};
 const C='ABCDEFGHIJKLMNOP';const mg=(r,a,b)=>merges.push(`${C[a]}${r}:${C[b]}${r}`);
 stats.forEach((x,idx)=>{const top=card.length+1;const p=x.p;
  const H=(v)=>({v,s:'cardHead'}),HC=(v)=>({v,s:'cardHeadC'}),e=()=>({v:'',s:'cardHead'}),ec=()=>({v:'',s:'cardHeadC'});
  card.push([H(`ID:${p.staff_no!=null?String(p.staff_no).padStart(3,'0'):'—'}`),e(),H(`${L('Nama','Name')}:${p.full_name}`),e(),e(),e(),H(`${L('Tapak','Department')}:${p.siteName||'—'}`),e(),e(),H(`${L('Jadual','Scheduling')}:${schedule}`),e(),e(),e(),H(`${L('Tarikh','Date')}:${dateRange}`),e(),e()]);
  mg(top,0,1);mg(top,2,5);mg(top,6,8);mg(top,9,12);mg(top,13,15);
  card.push([H(`${L('Hari Bekerja','Working Days')}:${workingDays}`),e(),H(`${L('Hadir','Attend')}:${x.attend}`),e(),H(`${L('Lewat','Late Num')}:${x.late}`),e(),H(`${L('Balik Awal','Early Num')}:${x.early}`),e(),H(`${L('Tidak Hadir','Absences Days')}:${x.absent}`),e(),H(`${L('Lebih Masa','Overtime')}:${hm(x.ot)}`),e(),H(`${L('Jumlah Jam','Total Hours')}:${hm(x.worked)}`),e(),H(`${L('Belum Clock Out','No Clock Out')}:${x.open}`),e()]);
  for(let a=0;a<16;a+=2)mg(top+1,a,a+1);
  card.push([H(`${L('Gaji Harian','Daily Salary')}:`),e(),e(),H(`${L('Bayaran OT','Overtime Pay')}:`),e(),e(),H(`${L('Elaun','Allowances')}:`),e(),e(),H(`${L('Potongan','Charges')}:`),e(),e(),H(`${L('Gaji Bersih','Real Pay')}:`),e(),e(),e()]);
  mg(top+2,0,2);mg(top+2,3,5);mg(top+2,6,8);mg(top+2,9,11);mg(top+2,12,15);
  card.push([H(`${L('Peranti','Device')}:Web GPS`),e(),HC('Time1'),ec(),HC('Time2'),ec(),HC(L('Lebih Masa','Overtime')),ec(),ec(),ec(),HC('Time1'),ec(),HC('Time2'),ec(),HC(L('Lebih Masa','Overtime')),ec()]);
  mg(top+3,0,1);mg(top+3,2,3);mg(top+3,4,5);mg(top+3,6,7);mg(top+3,8,9);mg(top+3,10,11);mg(top+3,12,13);mg(top+3,14,15);
  const sub=[L('Tarikh','Date'),L('Hari','Week'),L('Masuk','In'),L('Keluar','Out'),L('Masuk','In'),L('Keluar','Out'),L('Masuk','In'),L('Keluar','Out')];
  card.push([...sub,...sub].map(HC));
  const half=16;
  const dayCells=(day)=>{if(!day)return Array.from({length:8},()=>({v:'',s:'cardCell'}));const rec=x.recs.get(day.ymd);
   const cells=[{v:day.ymd.slice(5),s:'cardCell'},{v:WEEK[lang==='bm'?'bm':'en'][day.dow],s:'cardCell'}];
   const inLate=rec&&rec.in.min>startMin,outEarly=rec?.out&&rec.out.min<endMin;
   // Same placement as the fingerprint report: morning punch in Time1 In, final punch in Time2 Out.
   cells.push({v:rec?rec.in.hhmm+(inLate?'*':''):'',s:inLate?'cardLate':'cardCell'},{v:'',s:'cardCell'},{v:'',s:'cardCell'},{v:rec?.out?rec.out.hhmm+(outEarly?'*':''):'',s:outEarly?'cardLate':'cardCell'});
   const otMin=rec?.out?Math.max(0,(rec.out.ymd>day.ymd?rec.out.min+1440:rec.out.min)-Math.max(endMin,rec.in.min)):0;
   cells.push({v:otMin?pad2(Math.floor(endMin/60)%12||12)+':'+pad2(endMin%60)+(endMin<720?' AM':' PM'):'',s:'cardCell'},{v:otMin?rec.out.hhmm:'',s:'cardCell'});
   return cells;};
  for(let i=0;i<half;i++)card.push([...dayCells(days[i]),...dayCells(days[i+half])]);
  card.push([...Array.from({length:12},()=>({v:''})),{v:`${L('Tandatangan Pekerja','Employee Sig')}:`,s:'cardSig'},{v:'',s:'cardSig'},{v:'',s:'cardSig'},{v:'',s:'cardSig'}]);
  mg(card.length,12,15);
  for(let r=top;r<=card.length;r++)heights[r-1]=20;
  card.push([],[]);
  if(idx<stats.length-1)breaks.push(card.length);
 });
 if(!stats.length)card.push([{v:L('Tiada pekerja untuk penapis ini.','No employees for this filter.'),s:'note'}]);
 card.push([{v:L(`* merah = lewat (Clock In selepas ${t12(cfg.start)}) atau balik awal (Clock Out sebelum ${t12(cfg.end)}).`,`* red = late (Clock In after ${t12(cfg.start)}) or early (Clock Out before ${t12(cfg.end)}).`),s:'note'}]);

 // ---------------- Sheet 3: Daily records ----------------
 const dHead=[L('Tarikh','Date'),L('Hari','Day'),L('Staff ID','Staff ID'),L('Nama Pekerja','Employee Name'),L('Tapak','Site'),'Clock In','Clock Out',L('Status','Status'),L('Lewat (minit)','Late (min)'),L('Jumlah Jam','Hours'),L('Selfie In / Out','Selfie In / Out')];
 const daily=[dHead.map(v=>({v,s:'head'}))];
 const list=[];for(const x of stats)for(const [ymd,rec] of x.recs)list.push({ymd,rec,p:x.p});
 list.sort((a,b)=>a.ymd.localeCompare(b.ymd)||(a.p.staff_no??0)-(b.p.staff_no??0));
 list.forEach(({ymd,rec,p},i)=>{const z=i%2?'textAlt':'text';const late=Math.max(0,rec.in.min-startMin);const hrs=rec.outAt?Math.round(Math.max(0,(new Date(rec.outAt)-new Date(rec.inAt))/36e5)*100)/100:'';
  const dow=new Date(ymd+'T12:00:00Z').getUTCDay();
  daily.push([{v:ymd,s:'center'},{v:WEEK[lang==='bm'?'bm':'en'][dow],s:'center'},{v:p.staff_no!=null?String(p.staff_no).padStart(3,'0'):'—',s:'center'},{v:p.full_name,s:z},{v:siteNames.get(rec.site)||p.siteName||'—',s:z},{v:rec.in.hhmm,s:late?'late':'center'},{v:rec.out?rec.out.hhmm:'',s:'center'},{v:!rec.out?L('Belum Clock Out','No Clock Out'):late?L('Lewat','Late'):L('Hadir','Present'),s:!rec.out?'off':late?'late':'present'},{v:late||'',s:'center'},{v:hrs,s:'hours'},{v:`${rec.selfieIn?L('Ada','Yes'):L('Tiada','No')} / ${rec.selfieOut?L('Ada','Yes'):L('Tiada','No')}`,s:'center'}]);});

 return {records:list.length,sheets:[
  {name:L('Ringkasan','Summary'),rows:summary,widths:[6,10,30,22,13,10,11,12,14,15,12,12],merges:['A1:L1','A2:L2','A'+(summary.length)+':L'+(summary.length)],freeze:{row:4},heights:{0:28,3:30},landscape:true,printTitles:'$4:$4'},
  {name:L('Kad Kehadiran','Attendance Cards'),rows:card,widths:[8,7,10.5,10.5,10.5,10.5,10.5,10.5,8,7,10.5,10.5,10.5,10.5,10.5,10.5],merges,breaks,heights,landscape:true},
  {name:L('Rekod Harian','Daily Records'),rows:daily,widths:[12,8,10,30,22,12,12,16,13,11,16],freeze:{row:1},filter:`A1:K${Math.max(1,daily.length)}`,heights:{0:26},landscape:true,printTitles:'$1:$1'},
 ]};
}
