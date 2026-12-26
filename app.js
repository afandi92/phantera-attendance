/* Phantera Services Sdn Bhd — static frontend, Supabase backend.
   Deliberately no service_role key, no user-managed OTP, no gallery upload. */
import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import {getCountries,getCountryCallingCode,parsePhoneNumberFromString} from 'https://cdn.jsdelivr.net/npm/libphonenumber-js@1.12.24/min/+esm';
import {SUPABASE_URL,SUPABASE_ANON_KEY} from './config.js';
import {language, setLanguage, tr, translateTree} from './i18n.js?phantera';
import {buildAttendanceReport,WORKDAY_PRESETS,DEFAULT_REPORT_SETTINGS} from './report.js';

const root=document.getElementById('app');
const toastEl=document.getElementById('toast');
const modal=document.getElementById('modal');
const modalContent=document.getElementById('modalContent');
const db=SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.includes('YOUR_PROJECT')
  ? createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true}}) : null;
const TIMEZONE='Asia/Kuala_Lumpur';
const defaultRadius=200;
const siteRadius=()=>Math.min(5000,Math.max(50,Number(state.site?.radius_m)||defaultRadius));
const maximumAccuracy=100;
const validLocationForMs=90_000;
const state={user:null,profile:null,view:'home',mode:'staff',sites:[],staff:[],records:[],site:null,loading:false,lastUser:null,fetchId:0,formBusy:false,geo:null,selfie:null,stream:null,previewUrl:null,clockTimer:null,gpsBusy:false,gpsRequest:0,gpsMessage:'',cameraMessage:''};
const makeMonthView=()=>({month:null,page:0,pageSize:20,rows:[],total:0,loading:false,loadedKey:'',requestId:0,error:'',photos:new Map(),photoError:''});
const monthViews={records:makeMonthView(),history:makeMonthView()};
const esc=(value)=>String(value??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const pad=(v)=>String(v??0).padStart(3,'0');
const nameOf=(id)=>state.staff.find(s=>s.id===id)?.full_name||tr('Pekerja');
const siteOf=(id)=>state.sites.find(s=>s.id===id)?.name||tr('Tapak');
const friendlyTime=(t)=>t?new Date(t).toLocaleTimeString('en-MY',{timeZone:TIMEZONE,hour:'2-digit',minute:'2-digit',hour12:true}):'--:--';
const dateText=()=>new Date().toLocaleDateString(language()==='bm'?'ms-MY':'en-MY',{timeZone:TIMEZONE,weekday:'long',year:'numeric',month:'long',day:'numeric'});
function localDate(){const pieces=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:TIMEZONE,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return `${pieces.year}-${pieces.month}-${pieces.day}`;}
const number=(v)=>Number.isFinite(Number(v))?Number(v):0;
function svg(name){const paths={
 eye:'<path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>',
 eyeOff:'<path d="M3 3 21 21M2 12Q5 7 7 7M10 5Q17 4 22 12L19 16M16 18Q9 22 2 12"/>',
 next:'<path d="m9 6 6 6-6 6"/>',
 enter:'<path d="M13 4h7v16h-7M3 12h13m-5-5 5 5-5 5"/>',
 house:'<path d="M3 10l9-8 9 8v10h-6v-7H9v7H3z"/>',
 helmet:'<path d="M4 16v-3a8 8 0 0 1 5-7M15 6a8 8 0 0 1 5 7v3M9 12V4h6v8M2 16h20v4H2z"/>',
 profile:'<circle cx="12" cy="7" r="4"/><path d="M4 21a8 8 0 0 1 16 0z"/>',
 home:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M7 3v4M17 3v4"/>',
 history:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 people:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v1"/>',
 pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="2.5"/>',
 camera:'<path d="M4 7h4l2-2h4l2 2h4v12H4z"/><circle cx="12" cy="13" r="3.5"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 close:'<path d="M5 5l14 14M19 5 5 19"/>',
 refresh:'<path d="M20 7V3l-3 3a8 8 0 1 0 2.5 8M20 7h-7"/>',
 edit:'<path d="m4 17-.5 4 4-.5L19 9a2 2 0 0 0-4-4z"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
 trash:'<path d="M4 7h16M9 7V4h6v3m3 0-1 14H7L6 7M10 11v6m4-6v6"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 back:'<path d="M20 12H4m7-7-7 7 7 7"/>',
 arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
 logout:'<path d="M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4m4-4 4-4-4-4m-8 4h12"/>',
 search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
 shield:'<path d="m12 2 8 4v5c0 6-4 9-8 11-4-2-8-5-8-11V6z"/><path d="m9 12 2 2 4-4"/>',
 overview:'<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>',
 done:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
 users:'<circle cx="8" cy="8" r="3"/><path d="M2 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 1 1 0 6m2 3a5 5 0 0 1 4 5"/>'};
return `<span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24">${paths[name]||paths.info}</svg></span>`;}
let toastTimeout;
function notify(message,isError=false){toastEl.textContent=tr(message);toastEl.className='toast'+(isError?' error':'');toastEl.hidden=false;clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>{toastEl.hidden=true;},isError?8500:4500);}
function errorText(err){if(!err)return 'Ralat tidak diketahui';return err.message||String(err);}
function requireDb(){if(!db)throw Error('Supabase belum disediakan. Semak config.js.');}
function stopCamera(){if(state.stream){for(const t of state.stream.getTracks())t.stop();state.stream=null;}if(state.previewUrl){URL.revokeObjectURL(state.previewUrl);state.previewUrl=null;}}
function resetCapture(){stopCamera();state.geo=null;state.selfie=null;state.gpsMessage='';state.cameraMessage='';state.gpsBusy=false;state.gpsRequest++;}
function stopClock(){if(state.clockTimer){clearInterval(state.clockTimer);state.clockTimer=null;}}
function cleanup(){stopClock();stopCamera();state.gpsRequest++;state.gpsBusy=false;}
function roleIsAdmin(){return state.profile?.role==='admin'&&state.profile?.active===true;}
const navStaff=[['home','Hari ini','house'],['history','Sejarah','history'],['profile','Profil','profile']];
const navAdmin=[['overview','Dashboard','overview'],['staff','Pekerja','users'],['sites','Tapak','pin'],['records','Kehadiran','home']];
const L=(bm,en)=>language()==='bm'?bm:en;
const brand=`<div class="identity" data-no-tr><img src="./phantera-putih.svg" alt=""><span>Phantera<small>SERVICES SDN BHD</small></span></div>`;
const initials=p=>esc(String(p?.full_name||'').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'•');
const sitePanel=document.getElementById('sitePanel');
function frame(inner,{guest=false}={}){
 cleanup();
 const profile=state.profile;
 const items=roleIsAdmin()?navAdmin:navStaff;
 const nav=(type)=>items.map(([v,label,ic])=>`<button class="${type==='side'?'side-link':'bottom-item'} ${state.view===v?'active':''}" data-view="${v}" aria-current="${state.view===v?'page':'false'}">${svg(ic)}<span>${label}</span></button>`).join('');
 const langSwitch=`<div class="locale" role="group" aria-label="Bahasa / Language">${['bm','en'].map(k=>`<button type="button" data-lang="${k}" aria-pressed="${language()===k}">${k.toUpperCase()}</button>`).join('')}</div>`;
 if(guest)root.innerHTML=`<div class="entry"><div class="access"><div class="entry-tools">${langSwitch}</div>${brand}${inner}</div></div>`;
 else {
 const overview=roleIsAdmin()&&state.view==='overview';
 const account=`<span class="monogram" data-no-tr>${initials(profile)}</span>`;
 const logout=`<button class="top-signout" data-logout aria-label="Log keluar" title="Log keluar">${svg('logout')}</button>`;
 root.innerHTML=`<div class="shell app-shell ${overview?'overview':''}">
 <aside class="sidebar">${brand}<nav class="side-nav">${nav('side')}</nav>
 <div class="account">${account}<strong data-no-tr>${esc(profile?.full_name)}</strong>${logout}</div></aside>
 <div class="main-col"><header class="topbar"><div class="mobile-brand">${brand}</div>
 <div class="desktop-tools">${langSwitch}</div>
 <details class="user-menu"><summary aria-label="${L('Menu akaun','Account menu')}">${account}</summary>
 <div class="account-menu"><strong data-no-tr>${esc(profile?.full_name)}</strong>${langSwitch}<button class="btn" data-logout>${svg('logout')} Log keluar</button></div></details></header>
 <main class="page"><div class="page-inner">${inner}</div></main></div><nav class="bottom-nav" aria-label="Navigasi">${nav('bottom')}</nav></div>`;
 const menu=root.querySelector('.user-menu');
 menu.addEventListener('keydown',e=>{if(e.key==='Escape')menu.open=false});
 root.querySelector('.app-shell').addEventListener('click',e=>{if(!menu.contains(e.target))menu.open=false});
 if(overview)root.querySelector('.dash-title').insertBefore(root.querySelector('.desktop-tools'),root.querySelector('#refreshOverview'));
 }
 translateTree(root);
 root.querySelectorAll('[data-change-site]').forEach(button=>button.onclick=()=>selectScope(null));
 root.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',()=>{if(state.formBusy||language()===b.dataset.lang)return;setLanguage(b.dataset.lang);toastEl.hidden=true;modal.close();if(state.profile)render();else showLogin();}));
 root.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>goto(b.dataset.view)));
 root.querySelectorAll('[data-logout]').forEach(btn=>btn.addEventListener('click',async()=>{if(state.formBusy)return;cleanup();try{await db.auth.signOut();}catch(e){notify(errorText(e),true);}}));
}
// Site choice lives only inside the current admin menu.
const UNASSIGNED=':none', NEW_SITE=':new';
function currentScope(){
 if(!roleIsAdmin()||!state.pick)return null;
 if(state.pick===UNASSIGNED&&state.view==='staff')return {id:UNASSIGNED,name:L('Tanpa tapak','Unassigned')};
 if(state.pick===NEW_SITE&&state.view==='sites')return {id:NEW_SITE,name:L('Tapak baharu','New site')};
 return state.sites.find(s=>s.id===state.pick)||null;
}
function recordScope(){
 const current=currentScope();
 return state.view==='records'&&current&&current.id===reportFilters.site?current:null;
}
function invalidateMonth(v){
 v.requestId++;v.page=0;v.rows=[];v.photos.clear();v.loading=false;v.loadedKey='';v.error='';v.photoError='';v.total=0;
}
function clearScope(){
 state.pick=null;
 reportFilters.site='';reportFilters.staff='';
 invalidateMonth(monthViews.records);monthViews.records.people=null;
}
function selectScope(key){
 if(!roleIsAdmin()||state.view==='overview')return;
 clearScope();
 state.pick=key;
 const site=currentScope();
 if(!site)state.pick=null;
 if(site&&state.view==='records')reportFilters.site=site.id;
 render();window.scrollTo({top:0,behavior:'instant'});
}
function goto(next){
 if(!state.profile||state.formBusy)return;
 if(roleIsAdmin()){
  if(!navAdmin.some(x=>x[0]===next))return;
  clearScope();
 }else if(state.view===next||!navStaff.some(x=>x[0]===next))return;
 state.view=next;resetCapture();render();
 if(next==='overview')refresh().catch(e=>notify(errorText(e),true));
 window.scrollTo({top:0,behavior:'instant'});
}
function scopeBar(){
 const s=currentScope();
 if(!s)return '';
 return `<div class="scope-bar" data-no-tr><button class="site-back" type="button" data-change-site aria-label="${L('Kembali ke senarai tapak','Back to site list')}">${svg('back')}</button><strong>${esc(s.name)}</strong></div>`;
}
function chooseFirst(){
 const names={staff:'Senarai Pekerja',sites:'Pengurusan Tapak',records:'Rekod Kehadiran'};
 const sites=state.sites.slice(),counts=new Map(sites.map(s=>[s.id,0]));
 const people=state.staff.filter(p=>p.role==='staff');
 for(const p of people){
  const key=counts.has(p.site_id)?p.site_id:UNASSIGNED;
  counts.set(key,(counts.get(key)||0)+1);
 }
 if(state.view==='staff'&&(counts.has(UNASSIGNED)||!sites.length))sites.push({id:UNASSIGNED,name:L('Tanpa tapak','Unassigned')});
 const add=state.view==='sites'?`<button type="button" class="btn primary" data-choose="${NEW_SITE}">${svg('plus')}${L('Tambah tapak','Add site')}</button>`:'';
 const count=state.view==='staff'?directoryCount(people.length,people.length):'';
 const rows=sites.map(s=>`<button type="button" class="choose-row" data-choose="${esc(s.id)}">${svg('pin')}<span>${esc(s.name)}</span>${state.view==='staff'?`<b class="directory-count">${counts.get(s.id)||0}</b>`:''}${svg('next')}</button>`).join('');
 frame(`<div class="directory" data-no-tr><div class="directory-title"><div><h1>${tr(names[state.view])}</h1>${count}</div>${add}</div>
 <div class="pick-title"><strong>${L('Pilih tapak','Choose a site')}</strong><button class="btn" id="pickRefresh" title="${L('Muat semula','Refresh')}" aria-label="${L('Muat semula','Refresh')}">${svg('refresh')}</button></div>
 ${sites.length?`<div class="pick-search">${svg('search')}<input id="pickSearch" type="search" aria-label="${L('Cari tapak','Find a site')}" placeholder="${L('Cari tapak','Find a site')}"></div>`:''}
 <div class="pick-rows">${rows||empty(tr('Tiada tapak didaftarkan'),'pin')}</div>
 <p class="muted" id="siteMissing" hidden>${L('Tiada tapak sepadan.','No matching site.')}</p></div>`);
 const buttons=root.querySelectorAll('.choose-row');
 root.querySelectorAll('[data-choose]').forEach(b=>b.onclick=()=>selectScope(b.dataset.choose));
 document.getElementById('pickRefresh').onclick=()=>refresh();
 const search=document.getElementById('pickSearch');
 if(search)search.oninput=()=>{
  const q=search.value.toLowerCase().trim();let n=0;
  buttons.forEach((b,i)=>{b.hidden=!sites[i].name.toLowerCase().includes(q);if(!b.hidden)n++;});
  document.getElementById('siteMissing').hidden=Boolean(n);
 };
}
function render(){
 if(!state.profile)return showLogin();
 if(roleIsAdmin()){
  if(!navAdmin.some(x=>x[0]===state.view))state.view='overview';
  if(!currentScope()&&state.pick)clearScope();
  if(state.view!=='overview'&&!currentScope())return chooseFirst();
  return ({overview:adminOverview,staff:adminStaff,sites:adminSites,records:adminRecords})[state.view]();
 }
 if(!navStaff.some(x=>x[0]===state.view))state.view='home';
 return ({home:staffHome,history:staffHistory,profile:staffProfile})[state.view]();
}

const countryNames={en:new Intl.DisplayNames(['en'],{type:'region'}),bm:new Intl.DisplayNames(['ms'],{type:'region'})};
const countries=getCountries().map(code=>({code,dial:getCountryCallingCode(code),name:countryNames[language()].of(code)||code})).sort((a,b)=>a.name.localeCompare(b.name));
const phoneInputs=(namePrefix='')=>`<div class="form-grid"><label class="field"><span class="label">Negara / kod</span><select name="${namePrefix}country" required>${countries.map(c=>`<option value="${c.code}" ${c.code==='MY'?'selected':''}>${esc(countryNames[language()].of(c.code)||c.name)} (+${c.dial})</option>`).join('')}</select></label><label class="field"><span class="label">Nombor telefon</span><input name="${namePrefix}phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="0123456789" required></label></div>`;
function phoneValue(phone,country){const parsed=parsePhoneNumberFromString(String(phone||''),String(country||'MY'));if(!parsed?.isValid())throw Error('Nombor telefon tidak sah. Semak negara dan nombor.');return parsed.number;}
async function staffEmail(phone){const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('attendance-v3:'+phone));return 'staff-'+[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('')+'@attendance-v3.invalid';}
function showLogin(){
 state.profile=null;state.view='home';
 const worker=state.mode==='staff';
 frame(`<h1>Log masuk</h1>
 <div class="switch-login"><button type="button" id="staffTab" aria-pressed="${worker}" data-no-tr>${L('Pekerja','Employee')}</button><button type="button" id="adminTab" aria-pressed="${!worker}">Admin</button></div>
 <form id="loginForm">
 ${worker?`<label class="field" for="cell">Nombor telefon</label>
 <div class="control"><div class="dial"><span id="dialCode">+60</span><select name="country" aria-label="Negara / kod" required>${countries.map(c=>`<option data-no-tr value="${c.code}" ${c.code==='MY'?'selected':''}>${esc(countryNames[language()].of(c.code)||c.name)} (+${c.dial})</option>`).join('')}</select></div>
 <input name="phone" id="cell" type="tel" inputmode="tel" autocomplete="tel" placeholder="12 345 6789" required></div>`:
 `<label class="field" for="email">Emel Admin</label><div class="control"><input id="email" name="email" type="email" autocomplete="username" required></div>`}
 <label class="field" for="pass">Kata laluan</label><div class="control">${svg('lock')}<input id="pass" name="password" type="password" placeholder="••••••••" autocomplete="current-password" required>
 <button id="seePass" type="button" aria-label="${L('Tunjuk kata laluan','Show password')}" aria-pressed="false">${svg('eye')}</button></div>
 <button type="submit" class="btn primary lg full" ${!db?'disabled':''}><span>Log masuk</span>${svg('arrow')}</button></form>`,{guest:true});
 const country=root.querySelector('[name=country]');
 if(country)country.onchange=()=>{root.querySelector('#dialCode').textContent='+'+getCountryCallingCode(country.value);};
 root.querySelector('#seePass').onclick=e=>{
  const pass=root.querySelector('#pass'),show=pass.type==='password';
  pass.type=show?'text':'password';e.currentTarget.setAttribute('aria-pressed',String(show));
  e.currentTarget.innerHTML=svg(show?'eyeOff':'eye');
 };

 document.getElementById('staffTab').onclick=()=>{state.mode='staff';showLogin()};
 document.getElementById('adminTab').onclick=()=>{state.mode='admin';showLogin()};
 document.getElementById('loginForm').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget;const button=form.querySelector('button[type="submit"]');button.disabled=true;button.textContent=tr('Sedang log masuk…');
  try{requireDb();const f=new FormData(form);const email=state.mode==='staff'?await staffEmail(phoneValue(f.get('phone'),f.get('country'))):String(f.get('email')||'').trim();
   const {data,error}=await db.auth.signInWithPassword({email,password:String(f.get('password')||'')});
   if(error)throw error;
   const {data:access,error:pe}=await db.from('att_v3_profiles').select('role,active').eq('id',data.user.id).single();
   if(pe||!access){await db.auth.signOut();throw Error('Profil tiada atau tidak boleh dibaca: '+(pe?.message||''));}
   if(!access.active||access.role!==(state.mode==='staff'?'staff':'admin')){await db.auth.signOut();throw Error('Akaun tidak aktif atau jenis login tidak sepadan.');}
  }catch(e){notify(errorText(e),true);if(button.isConnected){button.disabled=false;button.innerHTML=tr('Log masuk')+' '+svg('arrow');}}
 };
}
async function readAll(makeQuery){
 const rows=[];
 for(;;){
  const page=await makeQuery().range(rows.length,rows.length+499);
  if(page.error)return page;
  rows.push(...page.data);
  if(!page.data.length||rows.length>=page.count&&page.count!=null||page.count==null&&page.data.length<500)return {data:rows};
 }
}
let activeRefresh=null;
async function refresh(){if(!state.user||!db)return;const uid=state.user.id;
 if(activeRefresh?.uid===uid)return activeRefresh.promise;
 const fetchId=++state.fetchId;
 const work=(async()=>{
  const p=await db.from('att_v3_profiles').select('*').eq('id',uid).maybeSingle();
  if(uid!==state.user?.id||fetchId!==state.fetchId)return;
  if(p.error||!p.data){state.profile=null;frame(`<section class="card"><h2>Akaun belum didaftarkan</h2><p class="error-inline">${esc(p.error?.message||'Profil tidak ditemui.')}</p><button class="btn" id="backLogin">Log keluar</button></section>`);document.getElementById('backLogin').onclick=()=>db.auth.signOut();return;}
  state.profile=p.data;
  if(!p.data.active){await db.auth.signOut();notify('Akaun telah dinyahaktifkan.',true);return;}
  if(state.lastUser!==uid){state.view=p.data.role==='admin'?'overview':'home';state.lastUser=uid;}
  const isAdmin=roleIsAdmin();
  const day=localDate();
  const [sites,records,staff]=await Promise.all([
   readAll(()=>db.from('att_v3_sites').select('*',{count:'exact'}).order('name').order('id')),
   readAll(()=>db.from('att_v3_attendance').select('*',{count:'exact'}).eq('work_date',day).order('clock_in_at',{ascending:false}).order('id')),
   isAdmin?readAll(()=>db.from('att_v3_profiles').select('*',{count:'exact'}).order('staff_no',{ascending:true,nullsFirst:true}).order('id')):Promise.resolve({data:[]})
  ]);
  if(uid!==state.user?.id||fetchId!==state.fetchId)return;
  for(const [what,item] of [['Tapak',sites],['Kehadiran',records],['Pekerja',staff]])if(item.error){notify(what+': '+item.error.message,true);}
  state.todayError=Boolean(records.error||sites.error||staff.error);state.loadedDay=day;
  state.sites=sites.data||[];state.records=records.data||[];state.staff=staff.data||[];
  state.site=state.sites.find(s=>s.id===state.profile.site_id)||null;
  render();
 })();activeRefresh={uid,promise:work};try{await work;}finally{if(activeRefresh?.promise===work)activeRefresh=null;}
}
async function invokeAdmin(action,payload={}){requireDb();const {data,error}=await db.functions.invoke('attendance-v3-manage-staff',{body:{action,...payload}});if(error){let extra='';try{const response=error.context;if(response?.json){const body=await response.json();extra=body?.error||'';}}catch{}throw Error(extra||error.message||'Edge Function gagal.');}if(data?.error)throw Error(data.error);return data;}

function dateHead(title,desc){return `<div class="page-head"><div><h1>${esc(title)}</h1><p>${esc(desc)}</p></div><div class="right-head"><span class="today-chip">${svg('clock')} ${esc(dateText())}</span></div></div>`;}
function currentRecord(){return state.records.find(x=>x.user_id===state.user?.id&&x.work_date===localDate());}
function haversine(lat,lng,sLat,sLng){const rad=x=>x*Math.PI/180;const dLat=rad(Number(sLat)-lat),dLng=rad(Number(sLng)-lng);const a=Math.sin(dLat/2)**2+Math.cos(rad(lat))*Math.cos(rad(Number(sLat)))*Math.sin(dLng/2)**2;return 6371000*2*Math.atan2(Math.sqrt(a),Math.sqrt(Math.max(0,1-a)));}
function geoGood(){return state.geo&&state.site&&state.geo.distance<=siteRadius()&&state.geo.accuracy<=maximumAccuracy&&(Date.now()-state.geo.receivedAt)<validLocationForMs;}
function recordStatus(a){return tr(a?.clock_out_at?'Selesai':a?.clock_in_at?'Sudah Clock In':'Belum Clock In');}
function punchLabel(){
 const a=currentRecord();
 return svg(a?.clock_out_at?'done':a?.clock_in_at?'logout':'enter')+' <span>'+ (a?.clock_out_at?L('Selesai','Completed'):a?.clock_in_at?L('Rekod keluar','Clock out'):L('Rekod masuk','Clock in'))+'</span>';
}
function startStaffClock(){
 stopClock();
 const pointer=document.getElementById('secPointer');
 if(!pointer||document.hidden)return;
 const locale=language()==='bm'?'ms-MY':'en-MY';
 const time=new Intl.DateTimeFormat('en-US',{timeZone:TIMEZONE,hour:'2-digit',minute:'2-digit',hour12:true});
 const day=new Intl.DateTimeFormat(locale,{timeZone:TIMEZONE,weekday:'long'});
 const date=new Intl.DateTimeFormat(locale,{timeZone:TIMEZONE,day:'numeric',month:'short',year:'numeric'});
 const field=key=>document.getElementById('dial-'+key);
 const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 let previousSecond=-1,previousMinute=-1,lastGpsCheck=Date.now();
 function draw(){
  const now=Date.now(),stamp=Math.floor(now/1000),minute=Math.floor(stamp/60);
  if(stamp===previousSecond&&motion?.matches)return;
  const angle=(motion?.matches?stamp%60:(now%60000)/1000)*6;
  pointer.setAttribute('transform','rotate('+angle+' 180 180)');
  if(stamp===previousSecond)return;
  previousSecond=stamp;
  field('seconds').textContent=String(stamp%60).padStart(2,'0');
  if(minute!==previousMinute){
   previousMinute=minute;
   const parts=time.formatToParts(now);
   const at=k=>parts.find(part=>part.type===k)?.value||'';
   const digits=at('hour')+':'+at('minute'),period=at('dayPeriod'),dateText=date.format(now);
   field('hour').textContent=digits;
   field('period').textContent=period;
   field('day').textContent=day.format(now).toUpperCase();
   field('date').textContent=dateText;
   field('date').setAttribute('font-size',dateText.length>16?'16':'18');
   field('wrap').setAttribute('aria-label',digits+' '+period+', '+dateText);
  }
  if(now-lastGpsCheck>=15000||now<lastGpsCheck){lastGpsCheck=now;updateGpsDisplay();}
 }
 draw();
 state.clockTimer=setInterval(draw,motion?.matches?250:40);
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){stopClock();return;}
 if(state.profile?.role==='staff'&&state.view==='home'&&document.getElementById('secPointer')){
  startStaffClock();
  updateGpsDisplay();
 }
});


function staffHome(){
 const p=state.profile,s=state.site,a=currentRecord(),complete=!!a?.clock_out_at,hasClockedIn=!!a?.clock_in_at;
 const action=hasClockedIn?'out':'in';
 frame(`<div class="worker">
 <header><h1 data-no-tr>${esc(p.full_name)}</h1><div class="worksite">${svg('pin')}<span data-no-tr>${s?esc(s.name):tr('Tapak belum ditetapkan')}</span><small>#${pad(p.staff_no)}</small></div></header>
 <section class="watch" data-no-tr>
 <div id="dial-wrap" role="timer"><svg xmlns="http://www.w3.org/2000/svg" class="watch-face" viewBox="0 0 360 360" font-family="Inter, Arial, sans-serif" fill="#fff" text-anchor="middle" aria-hidden="true">
<defs>
<linearGradient id="rim" x1="10%" y1="0%" x2="90%" y2="100%"><stop stop-color="#bbb1ac"/><stop offset=".14" stop-color="#fff"/><stop offset=".28" stop-color="#e6deda"/><stop offset=".53" stop-color="#b49f98"/><stop offset=".78" stop-color="#fff9f6"/><stop offset="1" stop-color="#bdaba6"/></linearGradient>
<radialGradient id="dial" cx=".38" cy=".18" r=".85"><stop stop-color="#a82140"/><stop offset=".46" stop-color="#85112c"/><stop offset=".82" stop-color="#62081f"/><stop offset="1" stop-color="#45071b"/></radialGradient>
<linearGradient id="trace"><stop stop-color="#ffd5a8" stop-opacity="0"/><stop offset="1" stop-color="#ffe3ba"/></linearGradient>
</defs>
<circle cx="180" cy="180" r="171" fill="url(#rim)" stroke="#e8deda"/>
<circle cx="180" cy="180" r="165.5" fill="url(#dial)" stroke="#fff7ed" stroke-width="2.6"/>
<circle cx="180" cy="180" r="160" fill="none" stroke="#ffd1d5" stroke-opacity=".14"/>
<circle cx="180" cy="180" r="154" fill="none" stroke="#fcbca5" stroke-opacity=".22" stroke-width="2"/>
<g stroke-linecap="round"><path transform="rotate(0 180 180)" d="M180 34v11" stroke="#ffe0bd" stroke-width="2.5" opacity="1"/><path transform="rotate(6 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(12 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(18 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(24 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(30 180 180)" d="M180 34v11" stroke="#ffe0bd" stroke-width="2.5" opacity="1"/><path transform="rotate(36 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(42 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(48 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(54 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(60 180 180)" d="M180 34v11" stroke="#ffe0bd" stroke-width="2.5" opacity="1"/><path transform="rotate(66 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(72 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(78 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(84 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(90 180 180)" d="M180 34v11" stroke="#ffe0bd" stroke-width="2.5" opacity="1"/><path transform="rotate(96 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(102 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(108 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(114 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(120 180 180)" d="M180 34v11" stroke="#ffe0bd" stroke-width="2.5" opacity="1"/><path transform="rotate(126 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(132 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(138 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(144 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(150 180 180)" d="M180 34v11" stroke="#ffe0bd" stroke-width="2.5" opacity="1"/><path transform="rotate(156 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(162 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(168 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(174 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(180 180 180)" d="M180 34v11" stroke="#ffe0bd" stroke-width="2.5" opacity="1"/><path transform="rotate(186 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(192 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(198 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(204 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(210 180 180)" d="M180 34v11" stroke="#ffe0bd" stroke-width="2.5" opacity="1"/><path transform="rotate(216 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(222 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(228 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(234 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(240 180 180)" d="M180 34v11" stroke="#ffe0bd" stroke-width="2.5" opacity="1"/><path transform="rotate(246 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(252 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(258 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(264 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(270 180 180)" d="M180 34v11" stroke="#ffe0bd" stroke-width="2.5" opacity="1"/><path transform="rotate(276 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(282 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(288 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(294 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(300 180 180)" d="M180 34v11" stroke="#ffe0bd" stroke-width="2.5" opacity="1"/><path transform="rotate(306 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(312 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(318 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(324 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(330 180 180)" d="M180 34v11" stroke="#ffe0bd" stroke-width="2.5" opacity="1"/><path transform="rotate(336 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(342 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(348 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/><path transform="rotate(354 180 180)" d="M180 34v5" stroke="#e4b3bc" stroke-width="1.4" opacity="0.64"/></g>
<circle cx="180" cy="180" r="128" stroke="#ffc8ba" stroke-opacity=".17" stroke-width=".85" fill="none"/>
<g transform="translate(150 78) scale(.17)" fill="#fff"><path d="M122 24 Q145 18 182 17 C187 15 176 0 182 1 C203 7 218 15 250 18 C278 20 312 37 326 60 C333 70 323 77 326 84 C334 99 353 131 347 139 Q342 147 327 158 C324 160 325 165 320 169 Q311 180 301 181 C284 180 272 164 267 164 Q257 164 254 181 Q253 184 247 182 C207 174 201 135 183 98 C169 66 153 46 122 26Z"/><path d="M65 29 C121 33 149 67 171 118 C187 157 199 180 247 193 C222 198 193 190 177 175 C141 141 152 59 65 29Z"/><path d="M1 55 C81 48 104 87 132 146 C154 191 184 211 252 206 C234 216 187 219 164 212 C119 199 116 164 94 117 C74 75 41 61 1 55Z"/></g>
<text id="dial-hour" x="161" y="196" font-size="68" font-weight="600" letter-spacing="-3.4"></text>
<text id="dial-period" x="279" y="164" font-size="14" letter-spacing="1.4" font-weight="600" fill="#ffe2ca"></text>
<text id="dial-seconds" x="279" y="195" font-size="27" font-weight="500" fill="#ffe2ca"></text>
<path d="M131 216H171M189 216H229" stroke="#f9c9aa" stroke-opacity=".56"/>
<path d="M180 213l3 3-3 3-3-3z" fill="#ffdab2"/>
<text id="dial-day" x="180" y="243" font-size="13.5" font-weight="600" letter-spacing="2.5" fill="#ffdec7"></text>
<text id="dial-date" x="180" y="269" font-size="18" font-weight="500"></text>
<g id="secPointer">
<path d="M46.632 103 A154 154 0 0 1 180 26" stroke="url(#trace)" stroke-width="3.6" fill="none" stroke-linecap="round"/>
<circle cx="180" cy="26" r="10" fill="#ffdbab" opacity=".2"/>
<circle cx="180" cy="26" r="5" fill="#ffe2b7" stroke="#fff" stroke-width="1.8"/>
<path d="M180 31V58" stroke="#ffc98b" stroke-width="2.4" stroke-linecap="round"/>
</g></svg></div>
 <div class="punches"><div>${svg('enter')}<span>${L('Masuk','Clock in')}<b>${friendlyTime(a?.clock_in_at)}</b></span></div><div>${svg('logout')}<span>${L('Keluar','Clock out')}<b>${friendlyTime(a?.clock_out_at)}</b></span></div></div>
 </section>
 <section class="checks" ${complete?'hidden':''}>
 <details id="locationDetails"><summary id="stepGps">${svg('pin')}<span>Lokasi GPS</span><span id="gpsBadge" class="badge" aria-live="polite"></span></summary>
 <div class="where"><div class="location-pairs"><div><small>Jarak ke tapak</small><strong id="distance">—</strong></div><div><small>Radius dibenarkan</small><strong>${siteRadius()} m</strong></div><div><small>Ketepatan GPS</small><strong id="accuracy">—</strong></div><div><small>Status</small><strong id="distanceStatus">Menunggu GPS</strong></div></div>
 <p class="coord">Koordinat tapak: ${s?`${Number(s.latitude).toFixed(6)}, ${Number(s.longitude).toFixed(6)}`:'—'}</p>
 <p class="coord" id="ownCoord"></p><div id="gpsStatus"></div><button id="gpsRetry" class="btn small" ${!s?'disabled':''}>${svg('refresh')} Semak semula GPS</button></div></details>
 <div class="camera-row"><div id="stepSelfie">${svg('camera')} <span>Swafoto</span></div>
 <div id="cameraArea"><button id="openCamera" class="btn small snap" ${!s||complete?'disabled':''}>${svg('camera')}<span>Ambil foto</span></button></div></div>
 <p id="cameraHint" class="camera-note" aria-live="polite"></p></section>
 <div class="send-area" id="stepSend"><button class="btn primary lg full" id="clockSubmit" disabled>${punchLabel()}</button>
 <p class="hint" id="clockHint">${complete?'Kehadiran hari ini telah lengkap.':''}</p></div></div>`);
 startStaffClock();
 document.getElementById('locationDetails').open=!s;

 document.getElementById('gpsRetry').addEventListener('click',()=>checkGps());
 document.getElementById('openCamera').addEventListener('click',()=>openCamera());
 document.getElementById('clockSubmit').addEventListener('click',()=>submitAttendance(action));
 if(state.selfie&&!complete)showCapture();
 updateGpsDisplay();updateSubmitButton();
 if(s&&!complete&&!state.todayError)queueMicrotask(()=>{if(state.view==='home'&&state.user&&document.getElementById('gpsRetry'))checkGps();});
}
function updateGpsDisplay(){const s=state.site,loc=state.geo;const badge=document.getElementById('gpsBadge');if(!badge)return;
 const status=document.getElementById('gpsStatus');
 const good=geoGood();
 if(!state.gpsBusy&&!good&&(state.gpsMessage||!s||loc)&&!currentRecord()?.clock_out_at)document.getElementById('locationDetails').open=true;
 
 badge.textContent=loc&&Date.now()-loc.receivedAt>=validLocationForMs?L('Semak semula GPS','Retry GPS'):state.gpsBusy?'Mencari…':good?L('Dalam radius','Within radius'):loc?.distance>siteRadius()?'Di luar radius':loc?'GPS kurang tepat':'GPS belum tersedia';
 document.getElementById('stepGps').querySelector('.icon').outerHTML=svg(good?'done':'pin');
 badge.className='badge '+(state.gpsBusy?'warn':good?'':loc?'bad':'neutral');
 document.getElementById('distance').textContent=loc?`${Math.round(loc.distance)} m`:'—';
 document.getElementById('accuracy').textContent=loc?`±${Math.round(loc.accuracy)} m`:'—';
 document.getElementById('ownCoord').textContent=loc?`Koordinat anda: ${loc.latitude.toFixed(6)}, ${loc.longitude.toFixed(6)}`:'Koordinat anda: —';
 document.getElementById('distanceStatus').textContent=good?'Dibenarkan':state.gpsBusy?'Sedang semak':loc?'Ditolak':'Belum disemak';
 status.textContent=loc&&Date.now()-loc.receivedAt>=validLocationForMs?L('Bacaan GPS telah luput.','GPS reading expired.'):state.gpsMessage||(state.gpsBusy?'Mendapatkan lokasi peranti…':!s?'Tiada site ditetapkan.':good?'GPS sah. Sila ambil selfie untuk meneruskan.':'Tekan Semak semula GPS apabila peranti sudah bersedia.');
 status.className='gps-state '+(good?'good':loc||state.gpsMessage.startsWith('GPS gagal')?'bad':'');
 const button=document.getElementById('gpsRetry');if(button)button.disabled=state.gpsBusy||!s||state.formBusy;
 updateSubmitButton();
 ['gpsBadge','gpsStatus','ownCoord','distanceStatus'].forEach(id=>translateTree(document.getElementById(id)));
}
function geolocate(options){return new Promise((resolve,reject)=>{if(!navigator.geolocation)return reject(new Error('Browser tidak menyokong GPS.'));navigator.geolocation.getCurrentPosition(resolve,reject,options);});}
async function checkGps(){if(state.gpsBusy||!state.site)return false;state.gpsBusy=true;state.geo=null;state.gpsMessage='Memeriksa GPS…';let id=++state.gpsRequest;updateGpsDisplay();
 try{
  let fix;try{fix=await geolocate({enableHighAccuracy:true,timeout:14000,maximumAge:0});}catch(first){if(first?.code===1)throw first;state.gpsMessage='GPS tepat tidak tersedia. Cuba mod alternatif…';updateGpsDisplay();fix=await geolocate({enableHighAccuracy:false,timeout:12000,maximumAge:0});}
  if(id!==state.gpsRequest||state.view!=='home')return false;
  const {latitude,longitude,accuracy}=fix.coords;
  if(![latitude,longitude,accuracy].every(Number.isFinite))throw Error('Bacaan GPS tidak sah.');
  const distance=haversine(latitude,longitude,state.site.latitude,state.site.longitude);
  state.geo={latitude,longitude,accuracy,distance,receivedAt:Date.now()};
  state.gpsMessage=distance>siteRadius()?`Lokasi ${Math.round(distance)}m dari tapak. Had ${siteRadius()}m.`:accuracy>maximumAccuracy?`GPS terlalu kurang tepat (±${Math.round(accuracy)}m). Cuba semula di kawasan terbuka.`:'Lokasi disahkan. Jarak dan ketepatan GPS memenuhi syarat.';
  return Boolean(geoGood());
 }catch(err){if(id!==state.gpsRequest)return false;
  const explanation=err?.code===1?'Kebenaran lokasi ditolak. Benarkan GPS dalam tetapan browser.':err?.code===2?'Lokasi tidak tersedia. Hidupkan Location Services/Wi-Fi.':err?.code===3?'GPS timeout. Cuba semula atau gunakan telefon dengan HTTPS.':errorText(err);
  state.gpsMessage='GPS gagal: '+explanation;state.geo=null;return false;
 }finally{if(id===state.gpsRequest){state.gpsBusy=false;updateGpsDisplay();if(geoGood()&&document.getElementById('locationDetails'))document.getElementById('locationDetails').open=false;}}
}
function updateSteps(complete,ready){const set=(id,cls)=>{const el=document.getElementById(id);if(el)el.className=(id==='stepSend'?'send-area ':'')+cls;};
 if(complete){['stepGps','stepSelfie','stepSend'].forEach(id=>set(id,'done'));return;}
 const gps=Boolean(geoGood()),selfie=Boolean(state.selfie);
 set('stepGps',gps?'done':'active');set('stepSelfie',selfie?'done':gps?'active':'');set('stepSend',ready?'active':'');}
function updateSubmitButton(){const b=document.getElementById('clockSubmit');if(!b)return;const again=document.getElementById('retake');if(again)again.disabled=state.formBusy;const record=currentRecord();const complete=!!record?.clock_out_at;const ready=Boolean(!state.todayError&&!state.formBusy&&!complete&&geoGood()&&state.selfie&&state.site&&state.profile?.role==='staff');b.disabled=!ready;b.hidden=!!state.site&&!state.selfie&&!complete&&!state.todayError;b.classList.toggle('ready',ready);updateSteps(complete,ready);const hint=document.getElementById('clockHint');if(hint&&!complete){hint.textContent=ready?'GPS dan selfie lengkap. Kehadiran sedia dihantar.':!state.geo?'Benarkan akses GPS dahulu.':!geoGood()?'Lokasi tidak memenuhi radius / ketepatan atau telah luput.':'Ambil selfie menggunakan kamera hadapan.';}if(hint){if(state.todayError)hint.textContent=L('Gagal memuatkan data. Muat semula halaman.','Could not load data. Reload the page.');else if(!state.site)hint.textContent=tr('Admin perlu menetapkan tapak untuk akaun ini.');else if(geoGood()&&!complete)hint.textContent='';translateTree(hint);}}
async function openCamera(){const area=document.getElementById('cameraArea');if(!area||state.stream)return;
 if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){state.cameraMessage='Kamera memerlukan HTTPS atau localhost dan browser yang menyokong getUserMedia.';document.getElementById('cameraHint').textContent=tr(state.cameraMessage);notify(state.cameraMessage,true);return;}
 area.innerHTML='<div class="camera-box" style="display:grid;place-items:center;min-height:180px">Membuka kamera…</div>';translateTree(area);
 try{const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'user'},width:{ideal:1280},height:{ideal:960}}});
  if(state.view!=='home'||!area.isConnected){stream.getTracks().forEach(t=>t.stop());return;}
  state.stream=stream;state.selfie=null;area.innerHTML=`<div class="camera-box"><video id="cameraPreview" playsinline muted autoplay aria-label="Pratonton kamera hadapan"></video><div class="camera-actions"><button class="btn small" id="snapPhoto" disabled>${svg('camera')} Capture Selfie</button><button class="btn small" id="cancelCamera">Tutup</button></div></div>`;translateTree(area);
  const video=document.getElementById('cameraPreview');video.srcObject=stream;await video.play().catch(()=>{});
  if(!area.isConnected)return;area.scrollIntoView({block:'center'});
  const snap=document.getElementById('snapPhoto');snap.onclick=takeSelfie;snap.disabled=false;
  document.getElementById('cancelCamera').onclick=()=>{stopCamera();state.selfie=null;resetCameraArea();updateSubmitButton();};
  document.getElementById('cameraHint').textContent=tr('Pastikan wajah jelas sebelum tekan Capture Selfie.');
 }catch(err){if(!area.isConnected)return;stopCamera();resetCameraArea();const code=err.name==='NotAllowedError'?'Akses kamera tidak dibenarkan. Sila benarkan kamera pada browser.':err.name==='NotFoundError'?'Kamera tidak ditemui pada peranti ini.':errorText(err);document.getElementById('cameraHint').textContent=tr(code);notify(code,true);}
}
function resetCameraArea(){const area=document.getElementById('cameraArea');if(!area)return;document.getElementById('cameraHint').textContent='';area.innerHTML=`<button id="openCamera" class="btn small snap">${svg('camera')}<span>Ambil foto</span></button>`;translateTree(area);document.getElementById('openCamera').onclick=openCamera;}
function takeSelfie(){const video=document.getElementById('cameraPreview');if(!video||!video.videoWidth||!video.videoHeight){notify('Kamera belum bersedia. Cuba lagi.',true);return;}
 const targetW=Math.min(1100,video.videoWidth),targetH=Math.round(video.videoHeight*targetW/video.videoWidth);
 const canvas=document.createElement('canvas');canvas.width=targetW;canvas.height=targetH;
 const ctx=canvas.getContext('2d');ctx.translate(targetW,0);ctx.scale(-1,1);ctx.drawImage(video,0,0,targetW,targetH);
 canvas.toBlob(blob=>{if(!blob){notify('Gagal mengambil selfie. Sila cuba lagi.',true);return;}if(!video.isConnected)return;stopCamera();state.selfie=blob;showCapture();
 },'image/jpeg',.82);
}
function showCapture(){
 state.previewUrl=URL.createObjectURL(state.selfie);document.getElementById('cameraArea').innerHTML=`<div class="camera-box"><img id="selfiePhoto" src="${state.previewUrl}" alt="Selfie yang baru diambil" style="transform:none"><div class="camera-actions"><button id="retake" class="btn small">${svg('refresh')} Retake</button><span class="badge">${svg('check')} Selfie diambil</span></div></div>`;translateTree(document.getElementById('cameraArea'));
 document.getElementById('cameraHint').textContent=tr('Selfie diambil terus daripada kamera. Gambar akan dihantar bersama kehadiran.');
 document.getElementById('retake').onclick=()=>{state.selfie=null;if(state.previewUrl){URL.revokeObjectURL(state.previewUrl);state.previewUrl=null;}resetCameraArea();updateSubmitButton();openCamera();};updateSubmitButton();
 const submit=document.getElementById('stepSend');
 const photo=document.getElementById('selfiePhoto');
 const reveal=()=>{if(submit.isConnected)submit.scrollIntoView({block:'nearest'})};
 if(photo.complete)reveal();else photo.addEventListener('load',reveal,{once:true});
}
async function submitAttendance(kind){if(state.formBusy||state.todayError||!state.user||state.profile?.role!=='staff')return;
 if(state.loadedDay!==localDate()){rollDay();return;}
 const record=currentRecord();
 if(record?.clock_out_at||kind!==(record?.clock_in_at?'out':'in'))return;
 if(!state.selfie){notify('Sila ambil selfie terlebih dahulu.',true);return;}
 if(!geoGood()){notify('GPS perlu disahkan semula.',true);await checkGps();return;}
 state.formBusy=true;updateSubmitButton();const button=document.getElementById('clockSubmit');if(button){button.disabled=true;button.innerHTML='<span class="loading-spinner"></span> '+tr('Memastikan lokasi…');}
 let pendingPath=null;
 try{
  // Fresh GPS check stops users submitting an old cached location after moving away.
  state.geo=null;const valid=await checkGps();if(!valid)throw Error('GPS semasa tidak memenuhi syarat. Kehadiran belum dihantar.');
  button.innerHTML='<span class="loading-spinner"></span> '+tr('Menyimpan kehadiran…');
  const bytes=new Uint8Array(16);crypto.getRandomValues(bytes);const randomName=[...bytes].map(x=>x.toString(16).padStart(2,'0')).join('');
  const path=`${state.user.id}/${randomName}.jpg`;
  const upload=await db.storage.from('att-v3-selfies').upload(path,state.selfie,{contentType:'image/jpeg',cacheControl:'3600',upsert:false});
  if(upload.error)throw upload.error;pendingPath=path;
  const lat=state.geo.latitude,lng=state.geo.longitude,accuracy=state.geo.accuracy;
  const {error}=await db.rpc('att_v3_record_attendance',{p_site_id:state.site.id,p_kind:kind,p_lat:lat,p_lng:lng,p_accuracy:accuracy,p_selfie_path:path});
  if(error)throw error;pendingPath=null;
  for(const v of Object.values(monthViews)){v.requestId++;v.loadedKey='';v.loading=false;v.rows=[];v.photos.clear();}
  resetCapture();await refresh();notify(kind==='in'?'Clock In berjaya direkodkan.':'Clock Out berjaya direkodkan.');
 }catch(err){if(pendingPath){try{await db.storage.from('att-v3-selfies').remove([pendingPath]);}catch{}}notify(errorText(err),true);}finally{state.formBusy=false;if(button?.isConnected)button.innerHTML=punchLabel();updateGpsDisplay();}
}
function staffHistory(){
 const v=getMonthView('history');
 const cards=v.rows.map(a=>`<div class="activity-row history-row"><div><strong>${esc(a.work_date)}</strong><small><span data-no-tr>${esc(siteOf(a.site_id))}</span></small><div class="inline-photos">${photoCell(a.clock_in_selfie_path,'IN')}${photoCell(a.clock_out_selfie_path,'OUT')}</div></div><div class="activity-times"><strong>${friendlyTime(a.clock_in_at)} – ${friendlyTime(a.clock_out_at)}</strong><small>${a.clock_out_at?'Selesai':'Belum Clock Out'}</small></div></div>`).join('');
 frame(`${dateHead('Sejarah Kehadiran','Semak kehadiran anda mengikut bulan dan lihat selfie yang direkodkan.')}<section class="card"><div class="card-header"><h2>Rekod Anda</h2><span class="badge neutral">${v.total} rekod bulan ini</span></div>${monthToolbar('history')}${v.loading?loadingRecords():v.error?recordsError(v.error):v.rows.length?cards:empty('Tiada rekod kehadiran pada bulan ini.','history')}${pagination('history')}<p class="muted" style="margin-top:16px"></p></section>`);
 wireMonth('history');
}

function staffProfile(){const p=state.profile;frame(`${dateHead('Profil Pekerja','Maklumat akaun kehadiran anda.')}<section class="card"><div class="staff-primary"><div class="avatar">${esc(p.full_name?.charAt(0)||'S')}</div><div class="info"><h2 style="margin:0"><span data-no-tr>${esc(p.full_name)}</span></h2><small>Staff ID #${pad(p.staff_no)}</small></div></div><div class="divider"></div><div class="location-pairs"><div><small>Nombor telefon</small><strong style="font-size:13px">${esc(p.phone||'—')}</strong></div><div><small>Site</small><strong style="font-size:13px" data-no-tr>${esc(state.site?.name||'Belum ditetapkan')}</strong></div><div><small>Status</small><strong style="font-size:13px">${p.active?'Aktif':'Tidak aktif'}</strong></div><div><small>Radius GPS</small><strong>${siteRadius()} m</strong></div></div><p class="muted">Untuk menukar profil atau kata laluan, sila hubungi Admin.</p></section>`);}
function empty(message,ic='info'){return `<div class="empty-state">${svg(ic)}<strong>${esc(message)}</strong><small>Maklumat akan muncul apabila tersedia.</small></div>`;}
// Assign each active employee once. Today's check-in takes precedence after a transfer.
function rosterToday(){
 const today=localDate(),workers=state.staff.filter(p=>p.role==='staff'&&p.active);
 const records=new Map();
 for(const r of state.records){
  if(r.work_date===today&&r.clock_in_at&&!records.has(r.user_id))records.set(r.user_id,r);
 }
 const buckets=new Map(state.sites.map(s=>[s.id,{id:s.id,name:s.name,people:[],count:0}]));
 const spare={id:UNASSIGNED,name:L('Tanpa tapak','Unassigned'),people:[],count:0};
 const tod=[];
 for(const p of workers){
  const r=records.get(p.id),group=buckets.get(r?.site_id??p.site_id)||spare;
  group.people.push({p,r});
  if(r){tod.push(r);group.count++;}
 }
 const groups=[...buckets.values()];
 if(spare.people.length)groups.push(spare);
 tod.sort((a,b)=>Date.parse(b.clock_in_at)-Date.parse(a.clock_in_at));
 return {today,workers,tod,groups,present:tod.filter(r=>!r.clock_out_at).length,done:tod.filter(r=>r.clock_out_at).length};
}
function siteList(x){
 const row=(label,count,total,index)=>`<div class="site-stats"><span>${index!=null?svg('pin'):''}<span>${esc(label)}</span></span><b>${count}</b><b>${total-count}</b><b>${total}</b>${index!=null?svg('next'):''}</div>`;
 return `<section class="site-summary panel" data-no-tr><h2>${L('Senarai tapak','Sites')}</h2>
 <div class="site-stats labels"><span>${L('Tapak','Site')}</span><span>${L('Hadir','Present')}</span><span>${L('Belum hadir','Not in')}</span><span>${L('Jumlah','Total')}</span></div>
 ${x.groups.map((g,i)=>`<button class="site-link" data-group="${i}" aria-haspopup="dialog">${row(g.name,g.count,g.people.length,i)}</button>`).join('')||`<p class="muted">${L('Tiada tapak didaftarkan','No sites registered')}</p>`}
 <div class="site-total">${row(L('Jumlah','Total'),x.tod.length,x.workers.length)}</div></section>`;
}
function siteDetails(g){
 if(!roleIsAdmin()||!g)return;
 if(state.loadedDay!==localDate()){rollDay();return;}
 const roster=[...g.people].sort((a,b)=>Number(!!a.r)-Number(!!b.r));
 const stamp=(r,k,i)=>{
  const prefix='clock_'+k+'_',time=r[prefix+'at'];
  const lat=r[prefix+'lat'],lng=r[prefix+'lng'],accuracy=r[prefix+'accuracy'];
  const valid=v=>v!=null&&v!==''&&Number.isFinite(Number(v));
  const gps=valid(lat)&&valid(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180;
  return `<div class="stamp"><small>${k==='in'?L('Masuk','Clock in'):L('Keluar','Clock out')}</small><strong>${friendlyTime(time)}</strong>
  ${time&&r[prefix+'selfie_path']?`<button type="button" data-photo="${i}" data-kind="${k}">${svg('camera')}${L('Swafoto','Selfie')}</button>`:''}
  ${time?(gps?`<details><summary>${svg('pin')}GPS</summary><span>${Number(lat).toFixed(6)},<br>${Number(lng).toFixed(6)}${valid(accuracy)?`<br>±${Math.round(accuracy)} m`:''}</span></details>`:'<small>GPS —</small>'):''}</div>`;
 };
 sitePanel.innerHTML=`<div data-no-tr><header><div><h2 id="groupTitle">${esc(g.name)}</h2><small>${esc(dateText())} · ${g.count}/${g.people.length} ${L('hadir','present')}</small></div>
 <button class="btn small" autofocus aria-label="${L('Tutup','Close')}">${svg('close')}</button></header>
 <div class="group-body">${roster.map(({p,r},i)=>`<article><div class="person"><div><strong>${esc(p.full_name)}</strong><small>#${pad(p.staff_no)}</small></div>
 <span class="badge ${r?'':'warn'}">${!r?L('Belum hadir','Not in'):r.clock_out_at?L('Selesai','Completed'):L('Di tapak','On site')}</span></div>
 ${r?`<div class="stamps">${stamp(r,'in',i)}${stamp(r,'out',i)}</div>`:''}</article>`).join('')||`<p class="muted">${L('Tiada pekerja aktif di tapak ini.','No active employees at this site.')}</p>`}</div></div>`;
 sitePanel.querySelector('header button').onclick=()=>sitePanel.close();
 sitePanel.querySelectorAll('[data-photo]').forEach(b=>b.onclick=()=>{
  const {p,r}=roster[Number(b.dataset.photo)],k=b.dataset.kind;
  if(roleIsAdmin())openSelfie(r['clock_'+k+'_selfie_path'],(k==='in'?L('masuk','in'):L('keluar','out'))+' · '+p.full_name);
 });
 sitePanel.showModal();sitePanel.scrollTop=0;
}
sitePanel.onclose=()=>{if(!sitePanel.open)sitePanel.replaceChildren();};

function adminOverview(){
 const x=rosterToday();
 const heading=`<header class="dash-title"><div><h1>Dashboard</h1><div>${esc(dateText())}</div></div><button class="btn" id="refreshOverview" aria-label="Refresh" title="Refresh">${svg('refresh')}</button></header>`;
 const sum=`<div class="day-summary" data-no-tr>
 <div class="totals"><div>${svg('users')}<div>${L('Pekerja aktif','Active staff')}<strong>${x.workers.length}</strong></div></div><div>${svg('helmet')}<div>${L('Di tapak','On site')}<strong>${x.present}</strong></div></div></div></div>`;

 frame(`${heading}${state.todayError?`<p class="error-inline">${L('Data hari ini tidak dapat dimuatkan. Tekan muat semula.','Could not load today’s data. Tap refresh.')}</p>`:
 `<div class="dash-scope">${sum}${siteList(x)}</div>`}`);
 // Keep the full list in place, including its scroll position, behind the dialog.
 root.querySelectorAll('[data-group]').forEach(button=>{
  button.onclick=()=>siteDetails(x.groups[Number(button.dataset.group)]);
 });
 document.getElementById('refreshOverview').onclick=async()=>{notify('Mengemas kini…');await refresh();};
}

// The directory reflects current assignments, including inactive accounts.
function directoryGroups(staff,sites){
 const groups=new Map(sites.map(s=>[s.id,{key:String(s.id),name:s.name,people:[]}]));
 const unassigned={key:'',name:L('Tanpa tapak','Unassigned'),people:[]};
 for(const person of staff)(groups.get(person.site_id)||unassigned).people.push(person);
 return [...groups.values(),unassigned].filter(g=>g.people.length);
}
function phoneDigits(phone){
 return String(phone||'').replace(/\D/g,'').replace(/^60(?=1\d{8,9}$)/,'0');
}
function maskedPhone(phone){
 const d=phoneDigits(phone);
 if(!d)return '—';
 return d.length<8?'••••':d.slice(0,3)+'-'+'•'.repeat(d.length-7)+' '+d.slice(-4);
}
function directoryMatch(person,site,term){
 if(!term)return true;
 const q=term.toLowerCase();
 if(site.toLowerCase().includes(q)||String(person.full_name||'').toLowerCase().includes(q))return true;
 const id=pad(person.staff_no);
 if(q.startsWith('#'))return id.includes(q.slice(1));
 if(id.includes(q))return true;
 if(!/^[+\d()\s-]+$/.test(q))return false;
 const digits=q.replace(/\D/g,'');
 return Boolean(digits)&&(phoneDigits(person.phone).includes(digits)||String(person.phone||'').replace(/\D/g,'').includes(digits));
}
function directoryCount(count,total){
 const noun=L('pekerja',total===1?'employee':'employees');
 return (count===total?total:L(`${count} daripada ${total}`,`${count} of ${total}`))+' '+noun;
}
function staffLine(p){
 const initials=String(p.full_name||'').trim().split(/\s+/).slice(0,2).map(w=>Array.from(w)[0]).join('').toUpperCase()||'—';
 const id=esc(p.id),name=esc(p.full_name);
 return `<div class="staff-line" data-staff-row="${id}">
  <div class="staff-primary"><span class="person-initials" aria-hidden="true">${esc(initials)}</span>
   <div class="info"><strong>${name}</strong><small>#${esc(pad(p.staff_no))} · ${maskedPhone(p.phone)}</small>
   <span class="account-state ${p.active?'enabled':''}">${p.active?L('Aktif','Active'):L('Tidak aktif','Inactive')}</span></div>
  </div>
  <button class="btn small manage-worker" type="button" data-worker-actions="${id}" aria-expanded="false" aria-controls="actions-${id}" aria-label="${L('Urus','Manage')} ${name}">${L('Urus','Manage')}</button>
  <div class="actions worker-actions" id="actions-${id}" hidden data-worker-panel="${id}">
   <span class="directory-phone">${L('Telefon','Phone')} · ${esc(p.phone||'—')}</span>
   <button class="btn small" data-edit="${id}">${svg('edit')} Edit</button>
   <button class="btn small" data-password="${id}">${svg('lock')} ${L('Kata laluan','Password')}</button>
   <button class="btn small" data-toggle="${id}">${p.active?L('Nyahaktif','Deactivate'):L('Aktifkan','Activate')}</button>
  </div>
 </div>`;
}
function directoryList(groups){
 return groups.map(g=>`<details class="directory-site" data-site-key="${esc(g.key)}" open>
  <summary>${svg('pin')}<span class="directory-name">${esc(g.name)}</span><span class="directory-count">${g.people.length}</span>${svg('next')}</summary>
  <div class="directory-people">${g.people.map(staffLine).join('')}</div>
 </details>`).join('');
}
function installDirectory(groups,total){
 const input=document.getElementById('staffSearch'),add=document.getElementById('addStaffToggle');
 const panel=document.getElementById('addStaffPanel');
 add.onclick=()=>{
  panel.hidden=!panel.hidden;
  add.setAttribute('aria-expanded',String(!panel.hidden));
  add.innerHTML=panel.hidden?svg('plus')+L('Tambah','Add'):svg('close')+L('Tutup','Close');
  if(!panel.hidden)panel.querySelector('[name="name"]').focus();
 };
 const sections=Array.from(document.querySelectorAll('.directory-site'),(section,i)=>({
  section,group:groups[i],rows:section.querySelectorAll('[data-staff-row]'),count:section.querySelector('.directory-count'),wasOpen:section.open
 }));
 let filtering=false;
 input.oninput=()=>{
  const term=input.value.trim();
  let matches=0;
  for(const part of sections){
   const {section,group,rows,count}=part;
   if(!filtering)part.wasOpen=section.open;
   let found=0;
   rows.forEach((row,i)=>{
    row.hidden=!directoryMatch(group.people[i],group.name,term);
    if(!row.hidden)found++;
    else {
     row.querySelector('[data-worker-panel]').hidden=true;
     row.querySelector('[data-worker-actions]').setAttribute('aria-expanded','false');
    }
   });
   count.textContent=found===rows.length?String(found):found+' / '+rows.length;
   section.hidden=found===0;
   section.open=term?found>0:part.wasOpen;
   matches+=found;
  }
  filtering=Boolean(term);
  document.getElementById('staffTotal').textContent=directoryCount(matches,total);
  document.getElementById('noStaffMatch').hidden=matches!==0||total===0;
 };
}
function adminStaff(){
 const site=currentScope();if(!site)return chooseFirst();
 const ids=new Set(state.sites.map(s=>s.id));
 const staff=state.staff.filter(p=>p.role==='staff'&&(site.id===UNASSIGNED?!ids.has(p.site_id):p.site_id===site.id));
 const draft='add-staff-'+site.id;
 const groups=directoryGroups(staff,state.sites);
 frame(`<div class="directory">
 <header class="directory-title"><div><h1>Senarai Pekerja</h1>
 <span id="staffTotal" aria-live="polite" data-no-tr>${directoryCount(staff.length,staff.length)}</span></div>
 <button id="addStaffToggle" class="btn primary" type="button" aria-expanded="false" aria-controls="addStaffPanel" data-no-tr>${svg('plus')}${L('Tambah','Add')}</button></header>
 ${scopeBar()}<section id="addStaffPanel" class="card" hidden><div class="card-header"><h2>Tambah Pekerja</h2><span class="badge">Staff ID automatik</span></div>
 <form id="addStaff"><label class="field"><span class="label">Nama penuh pekerja</span><input name="name" placeholder="Nama seperti di dokumen" required maxlength="120"></label>${phoneInputs()}<div class="form-grid"><label class="field"><span class="label">Kata laluan awal (min. 8 aksara)</span><input name="password" type="password" minlength="8" autocomplete="new-password" required></label><div class="field"><span class="label">Tapak</span><div class="readonly-site" data-no-tr>${esc(site.name)}</div></div>
</div><p class="draft-status" data-draft-note>Draf akan disimpan semasa menaip, kecuali password.</p><div class="form-actions"><button type="submit" class="btn primary">${svg('plus')} Tambah Staff</button></div></form></section>
 <div class="directory-tools"><label>${svg('search')}<input type="search" id="staffSearch" aria-label="Cari pekerja" placeholder="${L('Cari nama, ID atau nombor…','Search name, ID or phone…')}"></label>
 <button id="refreshStaff" type="button" class="btn" aria-label="Refresh" title="Refresh">${svg('refresh')}</button></div>
 <div class="staff-card-list" id="staffList" data-no-tr>${staff.length?directoryList(groups):empty(tr('Tiada pekerja didaftarkan'),'people')}</div>
 <p id="noStaffMatch" role="status" data-no-tr hidden>${L('Tiada pekerja sepadan dengan carian.','No matching employees.')}</p>
 </div>`);
 installDirectory(groups,staff.length);

 attachDraft(document.getElementById('addStaff'),draft);
 document.getElementById('addStaff').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget),form=e.currentTarget,button=form.querySelector('button[type=submit]');button.disabled=true;try{const phone=phoneValue(f.get('phone'),f.get('country'));
 const result=await invokeAdmin('create',{name:String(f.get('name')).trim(),phone,password:String(f.get('password')),site_id:site.id===UNASSIGNED?null:site.id});clearDraft(draft);await refresh();notify('Staff #'+pad(result.staff_no)+' berjaya ditambah.');}catch(err){notify(errorText(err),true);if(button.isConnected)button.disabled=false;}};
 document.getElementById('refreshStaff').onclick=()=>refresh();
 for(const b of document.querySelectorAll('[data-edit]'))b.onclick=()=>showStaffEdit(b.dataset.edit);
 for(const b of document.querySelectorAll('[data-password]'))b.onclick=()=>showPasswordDialog(b.dataset.password);
 for(const b of document.querySelectorAll('[data-toggle]'))b.onclick=()=>showToggleDialog(b.dataset.toggle);
 for(const b of document.querySelectorAll('[data-worker-actions]'))b.onclick=()=>{const p=document.querySelector(`[data-worker-panel="${b.dataset.workerActions}"]`);if(!p)return;const expanded=b.getAttribute('aria-expanded')==='true';p.hidden=expanded;b.setAttribute('aria-expanded',String(!expanded));};
}
function openDialog(content,handler,draftKind=null){modalContent.innerHTML=content;translateTree(modalContent);modal.showModal();const draftForm=modalContent.querySelector('form');if(draftKind)attachDraft(draftForm,draftKind);const f=modalContent.querySelector('form');f?.addEventListener('submit',async e=>{e.preventDefault();const btn=f.querySelector('button[type=submit]');if(btn)btn.disabled=true;try{await handler(new FormData(f));if(draftKind)clearDraft(draftKind);modal.close();await refresh();}catch(err){notify(errorText(err),true);if(btn)btn.disabled=false;}});modalContent.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>modal.close());}
// Draf borang disimpan pada peranti pengguna sahaja (7 hari), bukan password.
const DRAFT_TTL=7*86400000;
function draftKey(kind){return `att-v3-draft:${state.user?.id||'guest'}:${kind}`;}
function readDraft(kind){try{const raw=localStorage.getItem(draftKey(kind));if(!raw)return null;const parsed=JSON.parse(raw);if(!parsed?.at||Date.now()-parsed.at>DRAFT_TTL){localStorage.removeItem(draftKey(kind));return null;}return parsed.values||null;}catch{return null;}}
function clearDraft(kind){try{localStorage.removeItem(draftKey(kind));}catch{}}
function draftFields(form){return [...form.elements].filter(el=>el.name&&!el.disabled&&!['password','file','hidden'].includes(el.type)&&el.type!=='submit'&&el.type!=='button');}
function attachDraft(form,kind){if(!form)return;
 const old=readDraft(kind);if(old){for(const el of draftFields(form)){if(Object.prototype.hasOwnProperty.call(old,el.name)){
  if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===old[el.name]))continue;
  el.value=old[el.name];
 }}const label=form.querySelector('[data-draft-note]');if(label)label.textContent='Draf sebelumnya dipulihkan daripada peranti ini.';}
 const save=()=>{const values={};for(const el of draftFields(form))values[el.name]=el.value;
  try{localStorage.setItem(draftKey(kind),JSON.stringify({at:Date.now(),values}));const label=form.querySelector('[data-draft-note]');if(label)label.textContent='Draf disimpan secara automatik di peranti ini.';}catch{const label=form.querySelector('[data-draft-note]');if(label)label.textContent='Draf tidak dapat disimpan (storan browser terhad).';}};
 let timer;const queue=()=>{clearTimeout(timer);timer=setTimeout(save,250);};
 form.addEventListener('input',queue);form.addEventListener('change',queue);
}

function showStaffEdit(id){const p=state.staff.find(s=>s.id===id);if(!p)return;
 openDialog(`<h2>Edit Pekerja #${pad(p.staff_no)}</h2><p>Kemas kini nama dan penempatan tapak.</p><form><label class="field"><span class="label">Nama penuh</span><input name="name" required maxlength="120" value="${esc(p.full_name)}"></label><label class="field"><span class="label">Tapak</span><select name="site"><option value="">Belum ditetapkan</option>${state.sites.map(s=>`<option data-no-tr value="${s.id}" ${p.site_id===s.id?'selected':''}><span data-no-tr>${esc(s.name)}</span></option>`).join('')}</select></label><p class="muted">Nombor telefon tidak ditukar di sini untuk mengelakkan login terputus. Penukaran telefon memerlukan kemas kini akaun Auth sekali.</p><div class="form-actions"><button type="button" class="btn" data-close>Batal</button><button class="btn primary" type="submit">Simpan</button></div></form>`,async f=>{await invokeAdmin('update',{id,name:String(f.get('name')).trim(),site_id:f.get('site')||null});notify('Maklumat pekerja dikemas kini.');},'edit-staff-'+id);
}
function showPasswordDialog(id){const p=state.staff.find(s=>s.id===id);if(!p)return;openDialog(`<h2>Reset Kata Laluan</h2><p><span data-no-tr>${esc(p.full_name)}</span> · Staff #${pad(p.staff_no)}</p><form><label class="field"><span class="label">Kata laluan baharu</span><input name="password" type="password" required minlength="8" autocomplete="new-password"></label><div class="form-actions"><button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn primary">Tetapkan Password</button></div></form>`,async f=>{await invokeAdmin('password',{id,password:String(f.get('password'))});notify('Password pekerja berjaya ditukar.');});}
function showToggleDialog(id){const p=state.staff.find(s=>s.id===id);if(!p)return;const activating=!p.active;openDialog(`<h2>${activating?'Aktifkan':'Nyahaktifkan'} Staff?</h2><p><span data-no-tr>${esc(p.full_name)}</span></p><p>${activating?'Pekerja boleh login semula selepas diaktifkan.':'Akses akaun Attendance akan dinyahaktifkan.'}</p><form><div class="form-actions"><button type="button" class="btn" data-close>Batal</button><button class="btn ${activating?'teal':'danger'}" type="submit">Sahkan</button></div></form>`,async()=>{await invokeAdmin('active',{id,active:activating});notify('Status pekerja dikemas kini.');});}
function adminSites(){
 const s=currentScope();if(!s)return chooseFirst();
 if(s.id===NEW_SITE){
  frame(`${scopeBar()}<section class="card"><div class="card-header"><h2>Tambah Tapak Baharu</h2><span class="badge neutral">50 – 5,000 m / tapak</span></div><form id="siteForm"><label class="field"><span class="label">Nama tapak</span><input name="name" required maxlength="120" placeholder="Contoh: OFFICE 9"></label><div class="form-grid"><label class="field"><span class="label">Latitude</span><input name="lat" type="number" step="any" min="-90" max="90" required placeholder="2.941855"></label><label class="field"><span class="label">Longitude</span><input name="lng" type="number" step="any" min="-180" max="180" required placeholder="101.675017"></label></div><label class="field"><span class="label">Radius dibenarkan (meter)</span><input name="radius_m" type="number" inputmode="numeric" min="50" max="5000" step="1" value="200" required></label><p class="draft-status" data-draft-note>Draf disimpan automatik pada peranti ini.</p><div class="form-actions"><button class="btn primary" type="submit">${svg('plus')} Tambah Tapak</button></div></form></section>`);
 attachDraft(document.getElementById('siteForm'),'add-site');
 document.getElementById('siteForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,f=new FormData(form),button=form.querySelector('button[type=submit]'),lat=Number(f.get('lat')),lng=Number(f.get('lng'));if(!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lng)||Math.abs(lng)>180)return notify('Koordinat tidak sah.',true);const radius=Number(f.get('radius_m'));if(!Number.isInteger(radius)||radius<50||radius>5000)return notify('Radius mesti antara 50 dan 5000m.',true);button.disabled=true;try{const {error}=await db.from('att_v3_sites').insert({name:String(f.get('name')).trim(),latitude:lat,longitude:lng,radius_m:radius});if(error)throw error;clearDraft('add-site');if(state.view==='sites'&&state.pick===NEW_SITE)clearScope();await refresh();notify('Tapak baharu berjaya ditambah.');}catch(err){notify(errorText(err),true);if(button.isConnected)button.disabled=false;}};

  return;
 }
 frame(`<div class="directory"><h1>Pengurusan Tapak</h1>${scopeBar()}
 <section class="card"><div class="card-header"><h2 data-no-tr>${esc(s.name)}</h2>
 <button class="btn small" data-site-edit="${esc(s.id)}">${svg('edit')} Edit</button></div>
 <div class="location-pairs" data-no-tr><div><small>Latitude</small><strong>${Number(s.latitude).toFixed(6)}</strong></div>
 <div><small>Longitude</small><strong>${Number(s.longitude).toFixed(6)}</strong></div></div>
 <span class="label">Radius GPS</span><strong>${Math.round(Number(s.radius_m)||200)} m</strong></section></div>`);
 for(const btn of document.querySelectorAll('[data-site-edit]'))btn.onclick=()=>{const s=state.sites.find(x=>x.id===btn.dataset.siteEdit);if(!s)return;openDialog(`<h2>Edit Tapak</h2><p>Ubah koordinat dan radius GPS untuk tapak ini.</p><form><label class="field"><span class="label">Nama tapak</span><input name="name" required maxlength="120" value="${esc(s.name)}"></label><label class="field"><span class="label">Latitude</span><input name="lat" type="number" min="-90" max="90" step="any" required value="${s.latitude}"></label><label class="field"><span class="label">Longitude</span><input name="lng" type="number" min="-180" max="180" step="any" required value="${s.longitude}"></label><label class="field"><span class="label">Radius GPS (meter)</span><input name="radius_m" type="number" min="50" max="5000" required value="${s.radius_m||200}"></label><p class="draft-status" data-draft-note>Draf disimpan automatik tanpa perlu tekan Save.</p><div class="form-actions"><button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn primary">Simpan Tapak</button></div></form>`,async f=>{const lat=Number(f.get('lat')),lng=Number(f.get('lng'));if(!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lng)||Math.abs(lng)>180)throw Error('Koordinat tidak sah.');const radius=Number(f.get('radius_m'));if(!Number.isInteger(radius)||radius<50||radius>5000)throw Error('Radius mesti 50 hingga 5,000m.');const {error}=await db.from('att_v3_sites').update({name:String(f.get('name')).trim(),latitude:lat,longitude:lng,radius_m:radius}).eq('id',s.id);if(error)throw error;notify('Tapak berjaya dikemas kini.');},'edit-site-'+s.id);};
}
// Eksport .xlsx V6: Ringkasan + Kad Kehadiran (format mesin cap jari) + Rekod Harian, semua halaman bulan terpilih.
const reportFilters={site:'',staff:''};
const REPORT_SETTINGS_KEY='att-v6-report-settings';
function reportSettings(){try{const v=JSON.parse(localStorage.getItem(REPORT_SETTINGS_KEY)||'{}');return {workdays:WORKDAY_PRESETS[v.workdays]?v.workdays:DEFAULT_REPORT_SETTINGS.workdays,start:/^\d{2}:\d{2}$/.test(v.start||'')?v.start:DEFAULT_REPORT_SETTINGS.start,end:/^\d{2}:\d{2}$/.test(v.end||'')?v.end:DEFAULT_REPORT_SETTINGS.end};}catch{return {...DEFAULT_REPORT_SETTINGS};}}
function saveReportSettings(v){try{localStorage.setItem(REPORT_SETTINGS_KEY,JSON.stringify(v));}catch{}}
function recordsReportControls(){
 const rs=reportSettings();
 return `<div class="report-controls">
<div class="filter-select"><label class="label" for="reportStaff">Pekerja</label><select id="reportStaff"><option value="">Semua pekerja</option>${state.staff.filter(s=>s.role==='staff'&&(s.site_id===reportFilters.site||monthViews.records.people?.has(s.id)||monthViews.records.rows.some(r=>r.user_id===s.id)||s.id===reportFilters.staff)).map(x=>`<option data-no-tr value="${esc(x.id)}" ${reportFilters.staff===x.id?'selected':''}>#${pad(x.staff_no)} ${esc(x.full_name)}</option>`).join('')}</select></div><button type="button" id="exportExcel" class="btn teal">${svg('arrow')} Download Excel (.xlsx)</button></div><details class="report-settings"><summary>${svg('clock')} Tetapan laporan Excel</summary><div class="report-settings-grid"><label class="field"><span class="label">Hari bekerja</span><select id="rsWorkdays">${Object.entries(WORKDAY_PRESETS).map(([k,p])=>`<option value="${k}" ${rs.workdays===k?'selected':''}>${language()==='bm'?p.bm:p.en}</option>`).join('')}</select></label><label class="field"><span class="label">Waktu masuk</span><input id="rsStart" type="time" value="${rs.start}"></label><label class="field"><span class="label">Waktu balik</span><input id="rsEnd" type="time" value="${rs.end}"></label></div><p class="muted">Digunakan untuk kira Lewat, Balik Awal, Lebih Masa dan Tidak Hadir. Disimpan pada peranti ini.</p></details><p class="muted report-help">Excel mengandungi 3 sheet: Ringkasan, Kad Kehadiran (satu kad setiap pekerja, sedia untuk dicetak) dan Rekod Harian.</p>`;}
function installReportControls(){
 const input=document.getElementById('reportStaff');
 input.onchange=()=>{if(!recordScope())return;reportFilters.staff=input.value;invalidateMonth(monthViews.records);render();};
 const save=()=>{const v={workdays:document.getElementById('rsWorkdays')?.value,start:document.getElementById('rsStart')?.value,end:document.getElementById('rsEnd')?.value};if(!/^\d{2}:\d{2}$/.test(v.start||'')||!/^\d{2}:\d{2}$/.test(v.end||''))return notify('Masukkan waktu yang sah.',true);if(v.start>=v.end)return notify('Waktu balik mesti selepas waktu masuk.',true);saveReportSettings(v);notify('Tetapan laporan disimpan.');};
 for(const id of ['rsWorkdays','rsStart','rsEnd']){const el=document.getElementById(id);if(el)el.onchange=save;}
 const btn=document.getElementById('exportExcel');if(btn)btn.onclick=()=>downloadMonthlyExcel(btn);}
async function downloadMonthlyExcel(button){if(!recordScope()||!state.user)return;
 const filter={...reportFilters},request=monthViews.records.requestId;
 const sameSelection=()=>uid===state.user?.id&&recordScope()?.id===filter.site&&request===monthViews.records.requestId;
 const month=getMonthView('records').month,start=month+'-01',end=monthNext(month),uid=state.user.id;
 button.disabled=true;const old=button.innerHTML;button.innerHTML='<span class="loading-spinner"></span> '+tr('Menjana Excel…');
 try{
  const rows=[];let offset=0;const batch=500;
  for(;;){let query=db.from('att_v3_attendance').select('*').gte('work_date',start).lt('work_date',end).order('work_date',{ascending:true}).order('clock_in_at',{ascending:true});
   query=query.eq('site_id',filter.site);
   if(filter.staff)query=query.eq('user_id',filter.staff);
   const {data,error}=await query.range(offset,offset+batch-1);if(error)throw error;
   if(!sameSelection())return;
   if(!Array.isArray(data))throw Error('Respons laporan tidak sah.');rows.push(...data);offset+=data.length;
   if(data.length<batch)break;
   if(rows.length>=50000)throw Error('Terlalu banyak rekod untuk satu fail. Pilih tapak atau bulan yang lebih kecil.');
  }
  const siteNames=new Map(state.sites.map(s=>[s.id,s.name]));
  const inRoster=x=>x.role==='staff'&&(!filter.staff||x.id===filter.staff)&&(!filter.site||x.site_id===filter.site);
  const ids=new Set(rows.map(r=>r.user_id));
  const roster=state.staff.filter(x=>x.role==='staff'&&(inRoster(x)||ids.has(x.id))).map(x=>({...x,siteName:siteNames.get(filter.site)||''}));
  for(const id of ids)if(!roster.some(x=>x.id===id))roster.push({id,full_name:tr('Pekerja tidak aktif'),staff_no:null,active:false,siteName:''});
  const lang=language()==='bm'?'bm':'en';
  const siteLabel=filter.site?(siteNames.get(filter.site)||'—'):(lang==='bm'?'Semua tapak':'All sites');
  const staffLabel=filter.staff?' · '+(state.staff.find(x=>x.id===filter.staff)?.full_name||''):'';
  const {sheets,records}=buildAttendanceReport({month,rows,roster,siteName:siteLabel,filterLabel:siteLabel+staffLabel,today:localDate(),settings:reportSettings(),lang,siteNames});
  const {downloadWorkbook}=await import('./xlsx-export.js');
  if(!sameSelection())return;
  await downloadWorkbook({fileName:`ATTENDANCE_SUMMARY_${month}.xlsx`,sheets,linkText:lang==='bm'?'↧ Tekan sini jika muat turun belum bermula':'↧ Download not started? Tap here'});
  notify(`Excel ${month} berjaya dimuat turun: ${records} rekod.`);
 }catch(err){notify('Eksport gagal: '+errorText(err),true);}finally{if(button.isConnected){button.disabled=false;button.innerHTML=old;}}
}

// Admin-only manual deletion: never deletes current/future month, and server repeats all checks.
function monthDeleteControls(){
 const chosen=getMonthView('records').month;const previous=chosen<localDate().slice(0,7);
 return `<details class="delete-zone" id="manualDeleteZone"><summary>${svg('trash')} Delete old attendance records</summary><div class="delete-zone-inner"><p>Delete attendance and IN/OUT selfies permanently for a completed month. Employee accounts and other months remain unchanged.</p><div class="delete-form-row"><div class="field"><span class="label">Month</span>${monthFields('deleteMonth',previous?chosen:monthPrevious(),monthPrevious())}</div>
 <div class="field"><span class="label">Site</span><div class="readonly-site" data-no-tr>${esc(recordScope().name)}</div></div>
<button type="button" id="deleteMonthBtn" class="btn danger">${svg('trash')} Delete Records</button></div><p class="danger-sub">Only past months can be deleted. This action cannot be undone.</p><div id="deleteRetry" class="cleanup-retry"><button type="button" class="btn small" id="retryPhotoCleanup">Retry unfinished selfie cleanup</button></div></div></details>`;
}
function monthPrevious(){const [y,m]=localDate().slice(0,7).split('-').map(Number);return new Date(Date.UTC(y,m-2,1)).toISOString().slice(0,7);}
function installDeleteControls(){
 const del=document.getElementById('deleteMonthBtn');if(!del)return;
 const read=bindMonth('deleteMonth',null,monthPrevious());
 del.onclick=()=>{
  const month=read(),siteId=recordScope()?.id;
  if(!siteId)return;
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month>=localDate().slice(0,7))return notify('Only completed months can be deleted.',true);
  const site=recordScope().name;
  openDialog(`<div class="destructive-modal"><span class="danger-icon">${svg('trash')}</span><h2>Delete attendance permanently?</h2><p><strong>${esc(monthLabel(month))}</strong> · <span data-no-tr>${esc(site)}</span></p><p>Attendance records, GPS and related selfies will be deleted. This cannot be undone.</p><form><div class="form-actions"><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn danger">Confirm Delete</button></div></form></div>`,async()=>{
   if(recordScope()?.id!==siteId||month>=localDate().slice(0,7))return;
   const result=await invokeDeleteMonth('delete-month',{month,site_id:siteId});
   const v=getMonthView('records');v.people=null;invalidateMonth(v);
   if(result.photos_pending){notify('Records deleted, but some selfies still need cleanup. Select Retry selfie cleanup.',true);}
   else notify('Selected attendance records and selfies have been deleted.');
  });
 };
 document.getElementById('retryPhotoCleanup').onclick=async e=>{
  if(!recordScope()||!window.confirm(L('Cuba semula pemadaman swafoto yang tertangguh untuk semua tapak?', 'Retry pending selfie cleanup across all sites?')))return;
  const b=e.currentTarget;b.disabled=true;try{const result=await invokeDeleteMonth('retry-photos');notify(result.photos_pending?'Some selfie cleanup remains. Retry again.':'Selfie cleanup completed.',!!result.photos_pending);}catch(err){notify(errorText(err),true);}finally{b.disabled=false;}};
}
async function invokeDeleteMonth(action,params={}){
 if(!recordScope()||(action==='delete-month'&&params.site_id!==recordScope().id))throw Error(L('Pilih tapak dahulu.','Select a site first.'));
 requireDb();const {data,error}=await db.functions.invoke('attendance-v3-delete-month',{body:{action,...params}});
 if(error){let msg=error.message;try{const context=error.context;if(context?.json){const j=await context.json();msg=j?.error||msg;}}catch{}throw Error(msg||'Deletion service unavailable.');}
 if(data?.error)throw Error(data.error);return data;
}

function adminRecords(){
 if(!recordScope())return chooseFirst();
 const v=getMonthView('records');
 const tableRows=v.rows.map(r=>`<tr><td><strong><span data-no-tr>${esc(nameOf(r.user_id))}</span></strong><small>Staff #${pad(state.staff.find(p=>p.id===r.user_id)?.staff_no)}</small></td><td>${esc(r.work_date)}<small><span data-no-tr>${esc(siteOf(r.site_id))}</span></small></td><td>${friendlyTime(r.clock_in_at)}</td><td>${friendlyTime(r.clock_out_at)}</td><td><div class="inline-photos">${photoCell(r.clock_in_selfie_path,'IN')}${photoCell(r.clock_out_selfie_path,'OUT')}</div></td></tr>`).join('');
 const cards=v.rows.map(r=>`<div class="record-card"><div class="record-card-head"><div><strong><span data-no-tr>${esc(nameOf(r.user_id))}</span></strong><small>#${pad(state.staff.find(p=>p.id===r.user_id)?.staff_no)} · <span data-no-tr>${esc(siteOf(r.site_id))}</span></small></div><span class="badge neutral">${esc(r.work_date)}</span></div><div class="record-card-times"><span>Clock In<strong>${friendlyTime(r.clock_in_at)}</strong></span><span>Clock Out<strong>${friendlyTime(r.clock_out_at)}</strong></span></div><div class="record-card-photos"><span>Selfie</span><div class="inline-photos">${photoCell(r.clock_in_selfie_path,'IN')}${photoCell(r.clock_out_selfie_path,'OUT')}</div></div></div>`).join('');
 const content=v.loading?loadingRecords():v.error?recordsError(v.error):v.rows.length?`<div class="table-wrap record-desktop"><table class="table"><thead><tr><th>Pekerja</th><th>Tarikh / Tapak</th><th>Clock In</th><th>Clock Out</th><th>Selfie In / Out</th></tr></thead><tbody>${tableRows}</tbody></table></div><div class="record-mobile">${cards}</div>`:empty('Tiada kehadiran direkodkan pada bulan ini.','history');
 frame(`<h1>Rekod Kehadiran</h1>${scopeBar()}<section class="card"><div class="card-header"><h2>Rekod Bulanan</h2><span class="badge neutral">${v.total} rekod</span></div>${monthToolbar('records')}${recordsReportControls()}${content}${pagination('records')}${monthDeleteControls()}<p class="muted" style="margin-top:17px"><span class="photo-error" id="selfieHelp"></span></p></section>`);
 wireMonth('records');installReportControls();installDeleteControls();
}

// Rekod bulanan: query server berhalaman, bukan hanya filter 500 rekod terakhir.
function getMonthView(which){const v=monthViews[which];if(!v.month)v.month=localDate().slice(0,7);return v;}
function monthNext(month){const [year,m]=month.split('-').map(Number);return new Date(Date.UTC(year,m,1)).toISOString().slice(0,10);}
function monthLabel(month){return new Date(month+'-01T12:00:00Z').toLocaleDateString(language()==='bm'?'ms-MY':'en-MY',{timeZone:'UTC',month:'long',year:'numeric'});}
function monthSignature(which,v){return `${state.user?.id||''}:${which}:${v.month}:${v.page}:${which==='records'?reportFilters.site+'|'+reportFilters.staff:''}`;}
function photoCell(path,label){return path?`<button type="button" class="photo-thumb" data-selfie-path="${esc(path)}" data-photo-label="${label}" title="Lihat selfie ${label}" aria-label="Lihat selfie ${label}"><span class="photo-placeholder">${svg('camera')}<b>${label}</b></span></button>`:`<span class="no-photo" title="Tiada selfie ${label}">${label}: —</span>`;}
// Two bounded selects prevent native iOS date controls widening their cards.
function monthFields(key,selected,limit='2100-12'){
 const [year,month]=selected.split('-').map(Number);
 const first=Math.min(2020,year),last=Number(limit.slice(0,4));
 const lang=language()==='bm'?'ms-MY':'en-MY';
 const names=new Intl.DateTimeFormat(lang,{month:'long',timeZone:'UTC'});
 const months=Array.from({length:12},(_,i)=>{
  const n=i+1,value=String(n).padStart(2,'0');
  return `<option value="${value}" ${n===month?'selected':''} ${year===last&&value>limit.slice(5)?'disabled':''}>${names.format(new Date(Date.UTC(2024,i,1)))}</option>`;
 }).join('');
 const years=Array.from({length:last-first+1},(_,i)=>`<option value="${first+i}" ${year===first+i?'selected':''}>${first+i}</option>`).join('');
 return `<div class="month-pair" data-no-tr><select id="${key}-month" aria-label="${L('Bulan','Month')}">${months}</select><select id="${key}-year" aria-label="${L('Tahun','Year')}">${years}</select></div>`;
}
function bindMonth(key,onChange,limit='2100-12'){
 const month=document.getElementById(key+'-month'),year=document.getElementById(key+'-year');
 const read=()=>year.value+'-'+month.value;
 year.onchange=month.onchange=()=>{
  for(const option of month.options)option.disabled=year.value+'-'+option.value>limit;
  if(read()>limit)month.value=limit.slice(5);
  if(onChange)onChange(read());
 };
 return read;
}
function monthToolbar(which){
 const v=getMonthView(which);
 return `<div class="month-toolbar"><div class="month-field"><span class="label">Bulan Kehadiran</span>${monthFields('monthFilter-'+which,v.month)}</div>
 <button type="button" class="btn small" id="monthReload-${which}" aria-label="Muat semula rekod">${svg('refresh')}<span>Refresh</span></button></div>`;
}

function loadingRecords(){return `<div class="records-loading"><span class="record-spinner"></span><span>Memuatkan rekod daripada Supabase…</span></div>`;}
function recordsError(msg){return `<div class="error-inline records-error">Gagal mendapatkan rekod: ${esc(msg)}</div>`;}
function pagination(which){const v=getMonthView(which);if(v.loading||v.error||v.total<=v.pageSize)return '';const start=v.page*v.pageSize+1,end=Math.min(v.total,(v.page+1)*v.pageSize);return `<div class="month-pages"><small>Rekod ${start}–${end} daripada ${v.total}</small><div><button class="btn small" id="monthPrev-${which}" ${v.page===0?'disabled':''}>Sebelumnya</button><span>Halaman ${v.page+1} / ${Math.ceil(v.total/v.pageSize)}</span><button class="btn small" id="monthNext-${which}" ${(v.page+1)*v.pageSize>=v.total?'disabled':''}>Seterusnya</button></div></div>`;}
function wireMonth(which){
 const v=getMonthView(which),sig=monthSignature(which,v);
 bindMonth('monthFilter-'+which,next=>{if(which==='records'){reportFilters.staff='';v.people=null;}v.month=next;invalidateMonth(v);render();});
 document.getElementById('monthReload-'+which).onclick=()=>{if(which==='records')v.people=null;v.loadedKey='';v.photos.clear();render();};
 const prev=document.getElementById('monthPrev-'+which),next=document.getElementById('monthNext-'+which);
 if(prev)prev.onclick=()=>{if(v.page>0){v.page--;v.loadedKey='';v.photos.clear();render();}};
 if(next)next.onclick=()=>{if((v.page+1)*v.pageSize<v.total){v.page++;v.loadedKey='';v.photos.clear();render();}};
 document.querySelectorAll('[data-selfie-path]').forEach(button=>button.onclick=()=>openSelfie(button.dataset.selfiePath,button.dataset.photoLabel));
 applyMonthPhotos(which);
 if(v.loadedKey!==sig&&!v.loading)void fetchMonth(which);
}
async function fetchMonth(which){
 const v=getMonthView(which),sig=monthSignature(which,v),id=state.user?.id;
 if(!db||!id||v.loading||(which==='records'&&!recordScope()))return;
 v.loading=true;v.error='';v.rows=[];v.photos.clear();v.photoError='';const req=++v.requestId;
 const start=v.month+'-01',end=monthNext(v.month),first=v.page*v.pageSize,last=first+v.pageSize-1;
 try{
  let q=db.from('att_v3_attendance').select('*',{count:'exact'}).gte('work_date',start).lt('work_date',end).order('work_date',{ascending:false}).order('clock_in_at',{ascending:false});
  if(which==='history')q=q.eq('user_id',id);else{q=q.eq('site_id',reportFilters.site);if(reportFilters.staff)q=q.eq('user_id',reportFilters.staff);}
  const {data,error,count}=await q.range(first,last);
  if(req!==v.requestId||id!==state.user?.id||sig!==monthSignature(which,v))return;
  if(error)throw error;
  // Include transfers recorded on other pages, without fetching their photos.
  if(which==='records'&&!v.people){
   let people=data||[];
   if(count>people.length||reportFilters.staff){
    const siteId=reportFilters.site;
    const all=await readAll(()=>db.from('att_v3_attendance').select('user_id',{count:'exact'}).eq('site_id',siteId).gte('work_date',start).lt('work_date',end).order('id'));
    if(req!==v.requestId||id!==state.user?.id||sig!==monthSignature(which,v))return;
    if(!all.error)people=all.data;
   }
   v.people=new Set(people.map(r=>r.user_id));
  }
  v.rows=data||[];v.total=count??v.rows.length;v.loadedKey=sig;
 }catch(error){if(req!==v.requestId||id!==state.user?.id||sig!==monthSignature(which,v))return;v.error=error.message||String(error);v.loadedKey=sig;}
 finally{
  if(req===v.requestId&&id===state.user?.id&&sig===monthSignature(which,v)){
   v.loading=false;
   if(state.view===which)render();
   if(!v.error&&v.rows.length)void fetchMonthPhotos(which,sig,req);
  }
 }
}
async function fetchMonthPhotos(which,sig,req){
 const v=getMonthView(which);
 const paths=[...new Set(v.rows.flatMap(row=>[row.clock_in_selfie_path,row.clock_out_selfie_path].filter(Boolean)))];
 if(!paths.length||!db)return;
 try{
  const {data,error}=await db.storage.from('att-v3-selfies').createSignedUrls(paths,600);
  if(error)throw error;
  if(req!==v.requestId||sig!==monthSignature(which,v)||state.view!==which)return;
  for(const item of data||[])if(item.signedUrl&&item.path)v.photos.set(item.path,item.signedUrl);
  v.photoError=(data||[]).some(x=>x.error)?tr('Sesetengah selfie tidak dapat dibaca.'):' ';
  applyMonthPhotos(which);
 }catch(error){if(req!==v.requestId||sig!==monthSignature(which,v))return;v.photoError=tr('Selfie tidak dapat dipaparkan: ')+(error.message||String(error));const help=document.getElementById('selfieHelp');if(help)help.textContent=' '+v.photoError;}
}
function applyMonthPhotos(which){
 const v=getMonthView(which);
 if(state.view!==which)return;
 const help=document.getElementById('selfieHelp');if(help&&v.photoError.trim())help.textContent=' '+v.photoError;
 for(const button of document.querySelectorAll('[data-selfie-path]')){
  const url=v.photos.get(button.dataset.selfiePath);if(!url||button.querySelector('img'))continue;
  const image=document.createElement('img');image.src=url;image.alt='Selfie '+button.dataset.photoLabel;image.loading='lazy';image.decoding='async';
  image.onerror=()=>{image.remove();button.classList.add('photo-unavailable');};
  button.prepend(image);button.classList.add('photo-loaded');
 }
}
async function openSelfie(path,label){
 if(!path||!db)return;
 const current=Symbol();modal.photoRequest=current;
 modalContent.innerHTML=`<div class="selfie-viewer"><div class="selfie-modal-head"><div><div class="eyebrow">REKOD KEHADIRAN</div><h2 data-no-tr>Selfie ${esc(label||'')}</h2></div><button class="btn small" type="button" id="closeSelfie">Tutup</button></div><div id="selfieViewerBody" class="selfie-viewer-body"><span class="record-spinner"></span> Memuatkan gambar…</div><p class="muted" style="margin:12px 0 0"></p></div>`;
 translateTree(modalContent);modalContent.querySelector('#closeSelfie').onclick=()=>modal.close();modal.showModal();
 try{
  const {data,error}=await db.storage.from('att-v3-selfies').createSignedUrl(path,300);
  if(error)throw error;
  if(!modal.open||current!==modal.photoRequest)return;
  const body=modalContent.querySelector('#selfieViewerBody');if(!body)return;
  body.innerHTML='';const image=document.createElement('img');image.src=data.signedUrl;image.alt='Selfie '+(label||'');image.decoding='async';image.onerror=()=>{body.textContent=tr('Gambar gagal dimuatkan. Semak Storage dan kebenaran akses.');};body.appendChild(image);
 }catch(err){if(current!==modal.photoRequest)return;const body=modalContent.querySelector('#selfieViewerBody');if(body)body.textContent=tr('Gagal membuka selfie: ')+(err.message||String(err));}
}
function onUserChanged(next){const old=state.user?.id;state.user=next;
 if(!next||next.id!==old){clearScope();modal.close();sitePanel.close();modalContent.replaceChildren();}
 if(!next){for(const v of Object.values(monthViews)){v.requestId++;v.loading=false;v.loadedKey='';v.rows=[];v.total=0;v.photos.clear();v.error='';}reportFilters.site='';reportFilters.staff='';state.fetchId++;state.profile=null;state.lastUser=null;state.sites=[];state.records=[];state.staff=[];state.site=null;state.view='home';resetCapture();showLogin();return;}
 if(old!==next.id){for(const v of Object.values(monthViews)){v.requestId++;v.loading=false;v.loadedKey='';v.rows=[];v.total=0;v.photos.clear();v.error='';}state.lastUser=null;resetCapture();}
 // Avoid duplicate refresh caused by INITIAL_SESSION and SIGNED_IN event.
 if(activeRefresh?.uid===next.id)return;
 if(old===next.id&&state.profile&&state.loadedDay===localDate()&&(state.view!=='overview'||sitePanel.open))return;
 refresh().catch(e=>{notify(errorText(e),true);});
}
if(db){db.auth.onAuthStateChange((evt,session)=>{if(evt==='TOKEN_REFRESHED')return;setTimeout(()=>onUserChanged(session?.user||null),0);});
 db.auth.getSession().then(({data,error})=>{if(error)notify(error.message,true);if(!state.profile&&!activeRefresh)onUserChanged(data?.session?.user||null);}).catch(e=>{showLogin();notify(errorText(e),true);});
}else{showLogin();}

// Localise dynamic GPS/camera elements explicitly; no MutationObserver for smoother UI.

function rollDay(){
 if(!state.user||!state.profile||state.formBusy||document.hidden||!['home','overview'].includes(state.view))return;
 if(state.loadedDay&&state.loadedDay!==localDate()){
  sitePanel.close();modal.close();resetCapture();refresh().catch(e=>notify(errorText(e),true));
 }
}
document.addEventListener('visibilitychange',rollDay);
setInterval(rollDay,30000);
