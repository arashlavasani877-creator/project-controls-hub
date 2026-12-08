'use strict';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, sendPasswordResetEmail, EmailAuthProvider, reauthenticateWithCredential, updatePassword, updateProfile, reload, setPersistence, browserLocalPersistence, browserSessionPersistence } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getFirestore, doc, collection, getDoc, getDocFromServer, getDocsFromServer, onSnapshot, query, where, setDoc, deleteDoc, writeBatch, runTransaction, updateDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
const firebaseConfig = {apiKey:'AIzaSyB33B6zHMBbQyfvRlo9M_AkuXJV8_votME',authDomain:'project-controls-hub-8bb30.firebaseapp.com',projectId:'project-controls-hub-8bb30',storageBucket:'project-controls-hub-8bb30.firebasestorage.app',messagingSenderId:'867802858246',appId:'1:867802858246:web:5715422679339e5934d487'};
const firebaseApp=initializeApp(firebaseConfig),auth=getAuth(firebaseApp),db=getFirestore(firebaseApp);
const copy=x=>JSON.parse(JSON.stringify(x));
const APP={user:null,profile:null,adminAccess:null,request:null,role:null,approved:false,loading:true,loadingWorkspace:false,authMode:'login',authError:'',syncError:'',status:'loading',readOnlyPreview:false,subscriptions:[],sources:{},remotePaths:{},expectedReads:0,readyReads:0,readyReadSet:new Set(),sourceServerReady:new Set(),readsReady:false,generationStarted:false,authVersion:0,workspaceVersion:0,pendingWrites:0};
const KEY='pch-vosough-clean-workspace-v4';
const PCH_RELEASE='v25.25-approved-weight';
// Optional owner-only HTTPS service; keep empty until securely deployed and verified.
const PCH_BACKUP_ENDPOINT='';
let ownerWorkspace='owner';
function storedWorkspace(){try{return localStorage.getItem('pch-owner-workspace')==='owner'?'owner':'supervisor'}catch{return 'supervisor'}}
function ownerOperational(){return APP.role==='systemOwner'&&ownerWorkspace==='supervisor'&&!APP.readOnlyPreview}
function switchWorkspace(){if(APP.role!=='systemOwner'||!APP.approved||APP.readOnlyPreview)return;if(U.modal||cardHasPendingDraft())return toast('ابتدا فرم یا یادداشت باز را ذخیره یا ببندید.',true);if(APP.pendingWrites||inlineTaskWrites.size||recurrenceReviewBusy||backupRunning||monthlyMutationBusy)return toast('ثبت اطلاعات در سرور در حال انجام است؛ پس از پایان ثبت دوباره پنل را انتخاب کنید.',true);if(outboxReadFailed)return toast('خواندن صف محلی ناموفق بود؛ برای جلوگیری از حذف تغییرات، جابه‌جایی متوقف شد.',true);if(pendingOps.size){if(!persistPendingOps())return toast('ذخیره محلی ناموفق بود؛ برای حفظ تغییرات امکان جابه‌جایی وجود ندارد.',true);if(!confirm(`${num(pendingOps.size)} تغییر هنوز در Firebase ثبت نشده است. تغییرات در همین دستگاه و پنل فعلی محفوظ می‌مانند و با بازگشت به این پنل دوباره ارسال می‌شوند. تا ثبت قطعی، همان موارد را در پنل دیگر تغییر ندهید. جابه‌جا شویم؟`))return;for(const op of pendingOps.values())if(!Object.hasOwn(op,'parkedBase'))op.parkedBase=copy((remoteD[op.key]||[]).find(x=>x.id===op.id)||null);if(!persistPendingOps())return toast('ذخیره امن صف محلی ناموفق بود؛ جابه‌جایی انجام نشد.',true);}if(ownerWorkspace==='owner'){const u=D.users.find(x=>x.id===APP.user.uid);if(u)APP.profile={...u,id:u.id,projects:u.projects||[]}}ownerWorkspace=ownerWorkspace==='owner'?'supervisor':'owner';U.reviewTab='all';U.recurrenceTab='all';resetInboxFilters();try{localStorage.setItem('pch-owner-workspace',ownerWorkspace)}catch{}U.page='dashboard';U.roleTab='home';U.preview=ownerOperational()?'supervisor':null;U.modal=null;U.edit=null;U.filterProject='all';U.taskPerson='all';U.reviewProject='all';U.expandedTasks=[];U.taskDrafts={};U.taskView='team';U.reviewOnly=false;U.homeFilter=null;startWorkspace();render()}
const THEME_KEY='pch-pmo-theme-preference';
function readTheme(){try{return localStorage.getItem(THEME_KEY)==='dark'?'dark':'light'}catch(e){return 'light'}}
function readPalette(){return 'classic'} // Deprecated palette schemes are no longer selectable.
function applyTheme(){const mode=readTheme();document.documentElement.setAttribute('data-theme',mode);document.documentElement.removeAttribute('data-palette');document.querySelector('meta[name="theme-color"]')?.setAttribute('content',mode==='dark'?'#16181c':'#f4f5f7')}
function setThemeMode(value){if(!['dark','light'].includes(value))return;try{localStorage.setItem(THEME_KEY,value)}catch(e){}applyTheme();render()}
applyTheme();
const MANAGER_ID='__manager_private__'; // فقط مقدار داخلی فرم؛ UID واقعی از Firebase می‌آید
const managerTask=t=>!!t&&['manager_private','owner_private'].includes(t.visibility);
const managerRecurring=r=>!!r&&['manager_private','owner_private'].includes(r.visibility);
const teamTasks=()=>D.tasks.filter(t=>!managerTask(t));
const myManagerTasks=()=>D.tasks.filter(t=>managerTask(t)&&t.assignee===APP.user?.uid&&(t.visibility===(isSystemOwner()?'owner_private':'manager_private')));
const creatorOfTask=t=>{if(!t)return null;if(t.seriesId){const source=D.recurrences.find(r=>r.id===t.seriesId);return source?.createdBy||null}return t.createdBy};
const isMyCreatedTask=t=>!!t&&!managerTask(t)&&APP.user?.uid===creatorOfTask(t);
const canEditTask=t=>!!t&&(isAdmin()?canSeeTask(t):canSeeTask(t)&&isMyCreatedTask(t)&&(t.assignee===APP.user?.uid||canAssignStaff(t.assignee,t.projectId)));
const canWriteTaskStatus=t=>!!t&&canSeeTask(t)&&(isAdmin()||t.assignee===APP.user?.uid);
const canDeleteTask=t=>canEditTask(t)&&(isAdmin()||(!isReviewPending(t)&&!isReviewApproved(t)));

const roles={supervisor:'سرپرست',senior:'کارشناس ارشد',expert:'کارشناس',intern:'کارآموز'};
const OWNER_EMAIL='arashlavasani891@gmail.com', MANAGER_EMAIL='behrooz73.vosough@gmail.com';
const isOwnerDirectoryUser=u=>String(u?.email||'').toLowerCase()===OWNER_EMAIL;
const statuses={todo:'شروع نشده',doing:'در حال انجام',blocked:'متوقف',review:'در انتظار تایید یا پاسخ دیگران',done:'خاتمه یافته'};
const statusColor={todo:'gray',doing:'blue',blocked:'red',review:'amber',done:'green'};
const priorities={normal:'عادی',high:'بالا',urgent:'فوری'};
const freqNames={daily:'روزانه',weekly:'هفتگی',monthly:'ماهانه',interval:'هر چند روز یک‌بار'};

// Read-only job descriptions. These are not selectable task templates and do not
// create tasks or change any document in Firestore. All 47 duties are included.
const ROLE_DUTIES={"supervisor":[["مسئولیت‌های عمومی (بدون تکرار خودکار)",["همکاری تخصصی با کارشناسان سایر بلوک‌ها، بدون انتقال مسئولیت اصلی بلوک خود و با مدیریت سرپرست","شناسایی و ارزیابی ریسک‌ها و پیشنهاد اقدامات پاسخ","آموزش، توانمندسازی و ارزیابی عملکرد کارشناسان"]],["روزانه",["بررسی و کنترل کیفیت گزارش روزانه کارفرما","بررسی استقرار (کارگاهی، پیمانکاری، موردی، کلی) و اعلام هشدار در گروه"]],["هر ۳ روز یک‌بار",["کنترل صحت، انسجام و کامل‌بودن دیتابیس کتیبه","بررسی ورود و خروج و گزارشات","دریافت و بررسی گزارشات اجرایی","بازدید از سایت","پیگیری برنامه‌ها"]],["هفتگی",["کنترل، تجمیع و تأیید خروجی واحد گزارش هفتگی","پیگیری صورتجلسات","بررسی، تأیید و تحلیل تجمیعی چک‌لیست‌ها","مدیریت جلسات و کنترل اقدامات اصلاحی پیمانکاری","بررسی دیتابیس","رصد فعالیت‌های بحرانی و هشدار درباره پیش‌نیازهای مهندسی، تدارکات و اجرا","پایش مستندات تأخیرات و نامه‌نگاری درخصوص عوامل تأخیر"]],["هر ۲ هفته",["گزارش انحراف / تأخیر نسبت به برنامه","تجمیع، اولویت‌بندی و پیگیری مدیریتی مشکلات و موانع"]],["ماهانه",["ثبت درس‌آموخته‌ها و پیشنهاد بهبود فرآیندها","همکاری در کنترل بودجه و احجام کارهای باقیمانده","کنترل برنامه‌ها و مدیریت اولویت‌های برنامه کارفرمایی","کنترل، تجمیع و تأیید خروجی واحد گزارش ماهانه","اولویت‌بندی و کنترل تحقق اقدامات Action Plan"]]],"expert":[["مسئولیت‌های عمومی (بدون تکرار خودکار)",["نگهداری منظم سوابق، مکاتبات، صورتجلسات و مستندات کنترلی بلوک","شناسایی ریسک‌ها و اعلام به سرپرست"]],["روزانه",["تهیه و کنترل اولیه اطلاعات و ثبت گزارش روزانه کارفرما","بررسی استقرار (کارگاهی، پیمانکاری، موردی، کلی)","ثبت و به‌روزرسانی اطلاعات دیتابیس کتیبه","بررسی ورود و خروج و گزارشات روزمزدی","دریافت و بررسی گزارشات اجرایی","بازدید از سایت","برگزاری جلسه کوتاه روزانه با سرپرست اجرا"]],["هر ۳ روز یک‌بار",["پیگیری برنامه‌ها"]],["هفتگی",["گزارش هفتگی","پیگیری صورتجلسات","تکمیل و مستندسازی چک‌لیست‌ها","تحلیل چک‌لیست‌ها","پایش عملکرد و پیگیری و جلسات پیمانکاری","بررسی دیتابیس","مستندسازی عوامل تأخیر و نگهداری سوابق قابل استناد"]],["هر ۲ هفته",["گزارش انحراف / تأخیر نسبت به اکشن‌پلن","شناسایی و مستندسازی مشکلات و موانع"]],["ماهانه",["ثبت درس‌آموخته‌ها و پیشنهاد بهبود فرآیندها","گزارش ماهانه","تهیه Action Plan","پایش و اعلام انحراف برنامه کارفرمایی"]]]};
const permLabels={assign:'واگذاری کار به دیگران',review:'تأیید کار دیگران',report:'گزارش‌گیری پروژه‌ها'};
const PERMS=()=>({supervisor:{assign:true,review:true,team:false,report:true},senior:{assign:false,review:false,team:false,report:false},expert:{assign:false,review:false,team:false,report:false},intern:{assign:false,review:false,team:false,report:false}});
const blank=()=>({version:4,projects:[],users:[],requests:[],deletionRequests:[],tasks:[],recurrences:[],evaluations:[],monthlyReviews:[],events:[],permissions:PERMS()});
let remoteD=blank();
function load(){return blank()}
let D=load();
let installPromptEvent=null;
const pwaInstalled=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const U={page:'dashboard',preview:null,actor:null,modal:null,edit:null,filterProject:'all',filterStatus:'all',filterText:'',perfProject:'all',perfRole:'all',selectedPerson:'all',monthShift:0,calendarOffset:0,calendarSelect:null,roleTab:'home',mobileNav:false,projectFilter:'all',taskCreateMode:'team',recurringCreateMode:'team',taskView:'team',dutyRole:'supervisor',showAllOverdue:false,taskFilterOpen:false,taskPerson:'all',taskSort:'default',taskGroup:'none',taskQuick:'all',expandedTasks:[],taskDrafts:{},taskNotice:'',reviewProject:'all',reviewOnly:false,reviewTab:'all',recurrenceTab:'all'};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toFa=s=>String(s??'').replace(/[0-9]/g,c=>'۰۱۲۳۴۵۶۷۸۹'[+c]);
const toEn=s=>String(s??'').replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)));
const num=v=>new Intl.NumberFormat('fa-IR',{maximumFractionDigits:1}).format(v??0);
const pad=n=>String(n).padStart(2,'0');
const tehranDateParts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'});
const tehranHourParts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tehran',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function tehranMoment(value){const d=value instanceof Date?value:new Date(value);if(Number.isNaN(d.getTime()))return null;const parts=tehranDateParts.formatToParts(d),f=k=>parts.find(p=>p.type===k)?.value;return {date:`${f('year')}-${f('month')}-${f('day')}`,time:tehranHourParts.format(d)}}
const isoToday=()=>tehranMoment(new Date()).date;
const addDays=(iso,amount)=>{const d=new Date(iso+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+amount);return d.toISOString().slice(0,10)};
const nthDay=(iso)=>new Date(iso+'T12:00:00Z').getUTCDay();
const jd=new Intl.DateTimeFormat('en-US-u-ca-persian',{timeZone:'UTC',year:'numeric',month:'numeric',day:'numeric'});
const cachedJ=new Map(),cachedISO=new Map();
function jparts(iso){if(!iso)return null;if(cachedJ.has(iso))return cachedJ.get(iso);const z=jd.formatToParts(new Date(iso+'T12:00:00Z'));const f=k=>Number(z.find(x=>x.type===k)?.value);const o={y:f('year'),m:f('month'),d:f('day')};cachedJ.set(iso,o);return o}
function fromJ(y,m,d){y=+y;m=+m;d=+d;if(y<1300||y>1600||m<1||m>12||d<1||d>31)return null;const key=`${y}/${m}/${d}`;if(cachedISO.has(key))return cachedISO.get(key);let lo=Math.floor(Date.UTC(y+620,0,1)/86400000),hi=Math.floor(Date.UTC(y+623,11,31)/86400000),found=null;const tar=y*10000+m*100+d;while(lo<=hi){const mid=Math.floor((lo+hi)/2),iso=new Date(mid*86400000).toISOString().slice(0,10),v=jparts(iso),x=v.y*10000+v.m*100+v.d;if(x===tar){found=iso;break}if(x<tar)lo=mid+1;else hi=mid-1}cachedISO.set(key,found);return found}
const jstr=iso=>{if(!iso)return '—';const p=jparts(iso);return p?toFa(`${p.y}/${pad(p.m)}/${pad(p.d)}`):'—'};
const jparse=v=>{const m=toEn(v).trim().replace(/[-.]/g,'/').match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);return m?fromJ(+m[1],+m[2],+m[3]):null};
const M=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
const DW=['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
const wd=iso=>(nthDay(iso)+1)%7;
const daysInMonth=(y,m)=>{const a=fromJ(y,m,1),b=m===12?fromJ(y+1,1,1):fromJ(y,m+1,1);return a&&b?Math.round((new Date(b+'T12:00:00Z')-new Date(a+'T12:00:00Z'))/86400000):30};
const jyMonth=iso=>{const p=jparts(iso);return `${p.y}/${pad(p.m)}`};
const monthLabel=k=>{const [y,m]=k.split('/').map(Number);return `${M[m-1]} ${toFa(y)}`};
function shiftedJMonth(offset=0){let {y,m}=jparts(isoToday());m+=offset;while(m>12){m-=12;y++}while(m<1){m+=12;y--}return {y,m,key:`${y}/${pad(m)}`}}
const id=p=>`${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,8)}`;
const proj=x=>D.projects.find(p=>p.id===x);
const person=x=>D.users.find(p=>p.id===x);
const reviewerTeamNames=new Map(),reviewerNamePending=new Set();
const userRole=x=>x===APP.user?.uid&&APP.role?(ownerOperational()?'supervisor':APP.role):person(x)?.role||'expert';
const actorName=x=>x===APP.user?.uid?(APP.adminAccess?.name||APP.profile?.name||APP.user?.displayName||(APP.role==='projectControlsManager'?'آقای وثوق':APP.role==='systemOwner'?'مالک سیستم':'کاربر')):person(x)?.name||reviewerTeamNames.get(x)||'نامشخص';
const roleIcon={supervisor:'shield',senior:'medal',expert:'user',intern:'graduation'};
const unassignedText='بدون پروژه';
const projectName=x=>x?proj(x)?.name||'پروژه حذف‌شده':unassignedText;
const roleColor={supervisor:'blue',senior:'purple',expert:'green',intern:'amber'};
const isAdmin=()=>!!APP.approved&&!APP.readOnlyPreview&&['projectControlsManager','systemOwner'].includes(APP.role)&&!ownerOperational();
const isProjectControlsManager=()=>!!APP.approved&&!APP.readOnlyPreview&&APP.role==='projectControlsManager';
const isSystemOwner=()=>!!APP.approved&&!APP.readOnlyPreview&&APP.role==='systemOwner'&&!ownerOperational();
const isStaffSupervisor=()=>APP.approved&&!APP.readOnlyPreview&&(APP.role==='supervisor'||ownerOperational());
const supervisorProjects=()=>isStaffSupervisor()?D.projects.filter(p=>p.reviewSupervisorUid===APP.user?.uid).map(p=>p.id):[];
const canReviewTask=t=>!!t&&!managerTask(t)&&t.visibility==='team'&&(t.assignee!==APP.user?.uid||isSystemOwner())&&(
 isAdmin()||(isStaffSupervisor()&&supervisorProjects().includes(t.projectId)&&t.assignee!==APP.user?.uid));
const isReviewPending=t=>!!t&&!managerTask(t)&&t.status==='done'&&t.reviewState!=='approved'&&!t.evalId;
const isReviewApproved=t=>!!t&&!managerTask(t)&&t.status==='done'&&(t.reviewState==='approved'||!!t.evalId);
function reviewStatusLabel(t){if(isReviewPending(t))return 'منتظر بررسی سرپرست';if(isReviewApproved(t))return 'تأیید و ارزیابی‌شده';if(t.reviewState==='returned')return 'برگشت برای اصلاح';return taskStatus(t)}
function reviewQueue(){return D.tasks.filter(t=>isReviewPending(t)&&canReviewTask(t))}
function recurrenceReviewQueue(){return D.recurrences.filter(canReviewRecurrence)}
function reviewSubmissionDate(t){return String(t.lastSubmittedAt||t.submittedAt||t.firstSubmittedAt||t.updatedAt||t.createdAt||'').slice(0,10)}
function reviewAge(t){const stamp=reviewSubmissionDate(t);return /^\d{4}-\d{2}-\d{2}$/.test(stamp)?Math.max(0,calendarDiff(stamp,isoToday())):null}
function oldestReviewFirst(a,b){return (reviewSubmissionDate(a)||'9999').localeCompare(reviewSubmissionDate(b)||'9999')||String(a.id).localeCompare(String(b.id))}
function reviewTabs(rows){const active=U.reviewTab||'all';const counts={all:rows.length,pending:rows.filter(t=>isReviewPending(t)&&canReviewTask(t)).length,approved:rows.filter(isReviewApproved).length};return inboxTabs('review-tab',active,[['all','همه فعالیت‌ها'],['pending','منتظر بررسی'],['approved','بررسی‌شده']],counts)}
function inboxTabs(action,active,entries,counts){return `<div class="pch-inbox-tabs" role="group" aria-label="دسته‌بندی">${entries.map(([k,label])=>`<button type="button" class="btn pch-inbox-tab ${active===k?'primary selected':''}" data-action="${action}" data-id="${k}" aria-pressed="${active===k}"><span>${label}</span><span class="pch-inbox-count ${k==='pending'&&counts[k]?'pch-inbox-unread':''}">${num(counts[k]||0)}</span></button>`).join('')}</div>`}
function reviewCategoryRows(rows){return U.reviewTab==='pending'?rows.filter(t=>isReviewPending(t)&&canReviewTask(t)):U.reviewTab==='approved'?rows.filter(isReviewApproved):rows}
function resetInboxFilters(){U.filterProject='all';U.filterStatus='all';U.filterText='';U.taskPerson='all';U.taskQuick='all';U.reviewOnly=false;U.homeFilter=null}
function reviewInbox(rows){const all=rows.filter(t=>isReviewPending(t)&&canReviewTask(t));const filtered=all.filter(t=>(U.filterProject==='all'||t.projectId===U.filterProject)&&(U.taskPerson==='all'||t.assignee===U.taskPerson)&&(!U.filterText||[t.title,t.description,actorName(t.assignee),projectName(t.projectId)].join(' ').includes(U.filterText))).sort(oldestReviewFirst);return `<section class="panel pch-review-inbox v23-command"><div class="panel-title"><h2>فعالیت‌های منتظر بررسی من</h2>${pill(num(all.length)+' مورد','purple')}</div><p class="hint">قدیمی‌ترین درخواست در ابتدا · ${num(filtered.length)} مورد نمایش داده می‌شود</p><div class="pch-review-filters"><input id="task-query" class="field" value="${esc(U.filterText)}" placeholder="جستجوی فعالیت" aria-label="جستجوی فعالیت"><label>پروژه<select class="field" data-filter="project"><option value="all">همه پروژه‌ها</option>${[...new Set(all.map(t=>t.projectId||''))].map(pid=>`<option value="${esc(pid)}" ${U.filterProject===pid?'selected':''}>${esc(projectName(pid))}</option>`).join('')}</select></label><label>مسئول<select class="field" data-task-person><option value="all">همه کارکنان</option>${[...new Set(all.map(t=>t.assignee))].map(uid=>`<option value="${esc(uid)}" ${U.taskPerson===uid?'selected':''}>${esc(actorName(uid))}</option>`).join('')}</select></label>${B('پاک‌کردن فیلترها','clear-inbox-filters','sm')}</div><div class="v23-cards">${filtered.length?filtered.map(t=>taskCommandCard(t)).join(''):empty('فعالیتی برای بررسی وجود ندارد','پس از ارسال فعالیت برای بررسی، در این فهرست نمایش داده می‌شود.')}</div></section>`}
function teamReviewContent(rows){const selected=reviewCategoryRows(rows);return reviewTabs(rows)+(U.reviewTab==='pending'?reviewInbox(selected):taskCommandCenter(selected,false))}

const allowedWorkWeight=w=>(typeof w==='number'||typeof w==='string')&&Number.isInteger(Number(w))&&Number(w)>=1&&Number(w)<=10;
const workWeightOptions=()=>[['','انتخاب وزن (۱ تا ۱۰)'],...Array.from({length:10},(_,i)=>[String(i+1),toFa(i+1)+(i===0?' — سبک‌ترین':i===9?' — سنگین‌ترین':'')])];
const currentWorkWeight=w=>allowedWorkWeight(w)?String(Number(w)):'';
const currentRole=()=>isAdmin()?'admin':APP.role||userRole(U.actor);
const permission=k=>isAdmin()||(k==='assign'&&isStaffSupervisor());
const canAssignStaff=(uid,pid)=>uid===APP.user?.uid||(isStaffSupervisor()&&!!pid&&supervisorProjects().includes(pid)&&D.users.some(u=>u.id===uid&&u.active&&['senior','expert','intern'].includes(u.role)&&(u.projects||[]).includes(pid)));
const ownOperationalTasks=()=>D.tasks.filter(t=>!managerTask(t)&&t.assignee===APP.user?.uid);
const subordinateTasks=()=>D.tasks.filter(t=>!managerTask(t)&&t.assignee!==APP.user?.uid&&supervisorProjects().includes(t.projectId));
const actorProjects=()=>isAdmin()?D.projects.map(p=>p.id):(APP.profile?.projects||[]);
const availableProject=id=>!id||isAdmin()||actorProjects().includes(id);
const canSeeTask=t=>!t?false:t.visibility==='manager_private'?(isProjectControlsManager()&&t.assignee===APP.user?.uid):t.visibility==='owner_private'?(isSystemOwner()&&t.assignee===APP.user?.uid):(isAdmin()||(t.assignee===APP.user?.uid||t.createdBy===APP.user?.uid||canReviewTask(t)));
const taskStatus=t=>statuses[t.status]||'نامشخص';
const dueLate=t=>t.status!=='done'&&!!t.due&&taskDelayDays(t,isoToday())>0;
const taskScore=t=>{const e=D.evaluations.find(e=>e.id===t.evalId);return e?.score??null};
const countStatuses=ts=>Object.fromEntries(Object.keys(statuses).map(k=>[k,ts.filter(t=>t.status===k).length]));
const pct=(a,b)=>b?Math.round(100*a/b):0;
const avatar=name=>`<span class="actor-circle">${esc(String(name||'؟').trim().slice(0,1))}</span>`;
const pill=(txt,c='gray')=>`<span class="tag ${c}">${esc(txt)}</span>`;
const icon=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${({grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',tasks:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',users:'<circle cx="9" cy="7" r="4"/><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 3.1a4 4 0 0 1 0 7.8M22 21v-2a4 4 0 0 0-3-3.9"/>',briefcase:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/>',chart:'<path d="M3 3v18h18M7 16l4-4 3 2 6-7"/>',shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',medal:'<circle cx="12" cy="8" r="6"/><path d="m8.2 13.5-1 8 4.8-3 4.8 3-1-8"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',graduation:'<path d="m2 10 10-5 10 5-10 5-10-5ZM6 12v5c4 3 8 3 12 0v-5M22 10v7"/>',plus:'<path d="M12 5v14M5 12h14"/>',edit:'<path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4Z"/>',trash:'<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',check:'<path d="m20 6-11 11-5-5"/>',close:'<path d="M18 6 6 18M6 6l12 12"/>',back:'<path d="M19 12H5m7-7-7 7 7 7"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',download:'<path d="M12 3v12m-4-4 4 4 4-4M4 17v4h16v-4"/>',eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',alert:'<path d="M10.3 3.8 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0ZM12 9v4M12 17h.01"/>',refresh:'<path d="M3 12a9 9 0 1 0 3-7M3 3v6h6"/>',layers:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 9v12"/>',settings:'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',info:'<circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7h.01"/>',file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8"/>',pause:'<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',play:'<path d="m8 5 12 7-12 7z"/>',bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',home:'<path d="M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z"/>',dots:'<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',moon:'<path d="M20.5 14A8.5 8.5 0 0 1 10 3.5 8.5 8.5 0 1 0 20.5 14z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4m11.4-11.4 1.4-1.4"/>',search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'})[name]||'<circle cx="12" cy="12" r="9"/>'}</svg>`;
function makeActivityEvent(kind,text,entity='',target=null){if(!APP.user?.uid)return null;target=target||D.tasks.find(t=>t.id===entity)||D.recurrences.find(r=>r.id===entity);const privateRecord=managerTask(target),eventId=id('evt');return {id:eventId,kind,text,entity:entity||eventId,taskId:entity||eventId,projectId:target?.projectId||'',actorUid:APP.user.uid,createdByUid:target?.createdBy||target?.createdByUid||APP.user.uid,by:actorName(APP.user.uid),visibility:privateRecord?target.visibility:'team',ownerUid:privateRecord?(target.assignee||target.assigneeUid||APP.user.uid):'',assigneeUid:target?.assignee||target?.assigneeUid||APP.user.uid,at:new Date().toISOString()}}
function record(kind,text,entity=''){const e=makeActivityEvent(kind,text,entity);if(!e)return null;D.events.push(e);if(D.events.length>3000)D.events=D.events.slice(-3000);return e}
function rememberCommittedEvent(e){if(!e)return;for(const rows of [D.events,remoteD.events])if(!rows.some(x=>x.id===e.id))rows.push(copy(e))}

function normalizeDocument(key,snap){const x=snap.data()||{},idValue=snap.id,dt=x.createdAt?.toDate?x.createdAt.toDate().toISOString().slice(0,10):String(x.createdAt||'').slice(0,10);if(key==='users')return {...x,id:idValue,projects:x.projectIds||[],active:x.status==='active'};if(key==='requests')return {...x,id:idValue,date:dt||x.date||isoToday()};if(key==='tasks'||key==='instances')return {...x,id:idValue,assignee:x.assigneeUid||x.assignee,createdBy:x.createdByUid||x.createdBy};if(key==='recurrences')return {...x,id:idValue,assignee:x.assigneeUid||x.assignee,createdBy:x.createdByUid||x.createdBy,excluded:x.excluded||[]};if(key==='evaluations')return {...x,id:idValue,assignee:x.assigneeUid||x.assignee};if(key==='events')return {...x,id:idValue,at:x.at?.toDate?x.at.toDate().toISOString():x.at,entity:x.taskId||x.entity};return {...x,id:idValue}}
const KEY_TO_COLLECTION={projects:'projects',users:'users',requests:'membershipRequests',recurrences:'recurrences',evaluations:'evaluations',events:'activityHistory'};
function toast(message,bad=false){const node=document.createElement('div');node.className='toast'+(bad?' error':'');node.textContent=message;$('#toasts').append(node);setTimeout(()=>node.remove(),3800)}
function pushModal(type,edit=''){U.modal=type;U.edit=edit;if($('#date-popup'))$('#date-popup').style.display='none';renderModal()}
function closeModal(){U.modal=null;U.edit=null;if($('#date-popup'))$('#date-popup').style.display='none';renderModal();if(liveViewRefreshPending)refreshFromFirestore()}
const B=(label,action,cls='',extra='')=>`<button type="button" class="btn ${cls}" data-action="${action}" ${extra}>${label}</button>`;
const empty=(title,desc='',action='',actionLabel='')=>`<div class="empty-state"><div class="empty-icon">${icon('file',26)}</div><strong>${title}</strong>${desc?`<p>${desc}</p>`:''}${action?B(icon('plus',15)+actionLabel,action,'primary'):''}</div>`;
// Deletion feedback is local-only until the atomic Firestore archive commits.
const deleteInFlight=new Set(),confirmedDeletes=new Set();
const deleteKey=(kind,id,uid=APP.user?.uid)=>JSON.stringify([uid,kind,id]);
const deleting=(kind,id)=>deleteInFlight.has(deleteKey(kind,id));
const deletedHere=(kind,id)=>confirmedDeletes.has(deleteKey(kind,id));
function beginDelete(kind,id){const token={key:deleteKey(kind,id),uid:APP.user.uid,version:APP.authVersion};if(deleteInFlight.has(token.key))return null;deleteInFlight.add(token.key);APP.pendingWrites++;return token}
function sameDeleteSession(token){return APP.user?.uid===token.uid&&APP.authVersion===token.version}
function endDelete(token){deleteInFlight.delete(token.key);if(sameDeleteSession(token))APP.pendingWrites=Math.max(0,APP.pendingWrites-1)}
function refreshDeleteView(){
 // A server acknowledgment must not erase a different activity's unsaved input or open form.
 if(U.modal||cardHasPendingDraft()){
  for(const card of document.querySelectorAll('[data-task-card]')){
   const pending=deleting('task',card.dataset.taskCard)||deletedHere('task',card.dataset.taskCard);
   if(pending){card.hidden=true;card.dataset.deleteHidden='1'}else if(card.dataset.deleteHidden){card.hidden=false;delete card.dataset.deleteHidden}
  }
  refreshFromFirestore();return;
 }
 const y=window.scrollY;render();window.scrollTo(0,y)
}
const agendaOpenState=new Map();let taskPrefsAccount='';
function preferenceKey(){return APP.user?.uid?'pch-task-view-v1:'+APP.user.uid:''}
function loadTaskViewPrefs(){const key=preferenceKey();if(key===taskPrefsAccount)return;taskPrefsAccount=key;U.taskSort='default';U.taskGroup='none';U.homeFilter=null;U.expandedTasks=[];agendaOpenState.clear();try{const v=JSON.parse(localStorage.getItem(key)||'{}');if(['default','new','due','late'].includes(v.sort))U.taskSort=v.sort;if(['none','project','person','status'].includes(v.group))U.taskGroup=v.group}catch{}}
function saveTaskViewPrefs(){const key=preferenceKey();if(key)try{localStorage.setItem(key,JSON.stringify({sort:U.taskSort,group:U.taskGroup}))}catch{}}
function agendaKey(name){return (APP.user?.uid||'')+'|'+(ownerOperational()?'operational':APP.role||'')+'|'+name}
function agendaIsOpen(name,initial=false){return agendaOpenState.get(agendaKey(name))??initial}
function render(){
 if(!APP.user)taskPrefsAccount='';
 document.querySelectorAll('details[data-agenda-key]').forEach(d=>agendaOpenState.set(d.dataset.agendaKey,d.open));
 const allTasks=D.tasks,allTrash=taskTrashRecords;
 try{D.tasks=allTasks.filter(t=>!deleting('task',t.id)&&!deletedHere('task',t.id));taskTrashRecords=allTrash.filter(t=>!deleting('trash',t.id)&&!deletedHere('trash',t.id));renderView()}
 finally{D.tasks=allTasks;taskTrashRecords=allTrash}
}
function renderView(){if(APP.loading){$('#app').innerHTML='<main class="auth-shell pch-boot-center"><section class="auth-card pch-loading-card"><img class="brand-logo-img" src="./pch-logo.png" alt="Project Controls Hub"><h1>Project Controls Hub</h1><p>در حال اتصال امن به سامانه…</p><div class="progress"><span style="width:72%"></span></div></section></main>';return}if(!APP.user){U.modal=null;U.edit=null;if($('#date-popup'))$('#date-popup').style.display='none';$('#app').innerHTML=renderAuthGate();renderModal();document.title='ورود | Project Controls Hub';return}if(!APP.approved){U.modal=null;U.edit=null;if($('#date-popup'))$('#date-popup').style.display='none';$('#app').innerHTML=['connectionError','authError'].includes(APP.status)?renderConnectionGate():renderPendingGate();renderModal();document.title='حساب کاربری | Project Controls Hub';return}ensureActor();loadTaskViewPrefs();let a=U.preview?roleShell():adminShell();$('#app').innerHTML=a;if(!(U.modal&&$('#modals').querySelector('.modal')&&$('#modals').dataset.modalKey===U.modal+'|'+U.edit))renderModal();$('#app').setAttribute('data-mode',U.preview?'role':'admin');document.title=`${U.preview?'پنل '+(roles[U.preview]||'کاربر'):APP.role==='systemOwner'?'مالک سیستم':'مدیر کنترل پروژه'} | Project Controls Hub`}
function ensureActor(){if(!APP.user)return;U.actor=APP.user.uid;if(!APP.readOnlyPreview)U.preview=isAdmin()?null:ownerOperational()?'supervisor':APP.role}
function renderAuthGate(){const signup=APP.authMode==='signup';return `<main class="auth-shell"><section class="auth-card"><div class="auth-brand"><img class="brand-logo-img" src="./pch-logo.png" alt="Project Controls Hub"><div><b>Project Controls Hub</b><small>مرکز مدیریت کنترل پروژه</small></div></div><h1>${signup?'درخواست عضویت':'ورود به سامانه'}</h1><p class="auth-intro">${signup?'با ایمیل و رمز عبور درخواست عضویت ثبت کن؛ مدیران مجاز پس از ورود به‌صورت خودکار شناسایی می‌شوند.':'با ایمیل و رمز عبور وارد شو.'}</p><form id="auth-form" class="auth-form">${signup?`<label>نام و نام خانوادگی<input class="field" name="name" maxlength="80" required autocomplete="name"></label>`:''}<label>ایمیل<input class="field" name="email" type="email" dir="ltr" autocomplete="username" value="${esc(APP.authMode==='login'?readRememberedEmail():'')}" required></label><label>رمز عبور<input class="field" name="password" type="password" minlength="8" autocomplete="${signup?'new-password':'current-password'}" required></label>${signup?`<label>تکرار رمز عبور<input class="field" name="confirmPassword" type="password" minlength="8" autocomplete="new-password" required></label>`:`<label class="remember-login"><input type="checkbox" name="remember" ${rememberLoginEnabled()?'checked':''}><span>مرا به خاطر بسپار (ورود ماندگار و ذخیره رمز با اجازه مرورگر)</span></label>`}<button class="btn primary full" type="submit">${signup?'ساخت حساب و ثبت درخواست':'ورود'}</button></form>${signup?'':`<button class="btn full google-auth" type="button" data-action="toggle-auth-mode">ساخت حساب کاربری</button><button class="link-button auth-switch" type="button" data-action="auth-reset-password">رمز عبور را فراموش کرده‌ام</button>`}${APP.authError?`<div class="notice warm auth-error" role="alert">${esc(APP.authError)}</div>`:''}<button class="link-button auth-switch" type="button" data-action="toggle-auth-mode">${signup?'حساب داری؟ ورود':'حساب نداری؟ درخواست عضویت'}</button><p class="auth-security">حساب‌های کارکنان تا تأیید مدیر فقط به درخواست عضویت خود دسترسی دارند. دسترسی مدیریت فقط برای دو حساب مشخص‌شده و UID ثبت‌شده در سامانه فعال است.</p></section></main>`}
function renderConnectionGate(){return `<main class="auth-shell"><section class="auth-card"><div class="auth-brand"><img class="brand-logo-img" src="./pch-logo.png" alt="Project Controls Hub"><div><b>Project Controls Hub</b><small>مرکز مدیریت کنترل پروژه</small></div></div><h1>اتصال به سرور برقرار نیست</h1><p class="auth-intro">دسترسی حساب شما لغو نشده است؛ در حال حاضر تأیید آنلاین دسترسی ممکن نیست.</p><div class="notice warm" role="alert">${esc(APP.authError||'اینترنت و دسترسی Firebase را بررسی کنید.')}</div><div class="auth-actions">${B('تلاش مجدد','retry-auth','primary')}${B('خروج از حساب','sign-out','sm')}</div></section></main>`}
function renderPendingGate(){const rejected=APP.request?.status==='rejected',disabled=APP.status==='disabled';return `<main class="auth-shell"><section class="auth-card"><div class="auth-brand"><img class="brand-logo-img" src="./pch-logo.png" alt="Project Controls Hub"><div><b>Project Controls Hub</b><small>مرکز مدیریت کنترل پروژه</small></div></div><h1>${disabled?'دسترسی غیرفعال است':rejected?'درخواست عضویت رد شد':'در انتظار تأیید مدیر'}</h1><p class="auth-intro" dir="ltr">${esc(APP.user?.email||'')}</p><div class="notice">${disabled?(mayReapply()?'این حساب قبلاً از اپ حذف شده است. می‌توانی درخواست عضویت مجدد بفرستی؛ فعال‌سازی فقط پس از تأیید مدیر انجام می‌شود.':'دسترسی این حساب به سامانه توسط مدیر لغو شده است. برای فعال‌سازی دوباره با مدیر سامانه تماس بگیر.'):rejected?'برای پیگیری با مدیر کنترل پروژه تماس بگیر.':'درخواست با شناسهٔ حساب Firebase ثبت شده است. پس از تعیین سمت و پروژه‌های مجاز توسط مدیر، دسترسی فعال می‌شود.'}</div>${APP.authError?`<div class="notice warm" role="alert">${esc(APP.authError)}</div>`:''}<div class="auth-actions">${mayReapply()?B('درخواست عضویت مجدد','reapply-membership','primary'):''}${B('بررسی مجدد وضعیت','retry-auth','sm')}${B('خروج از حساب','sign-out','sm')}</div></section></main>`}
async function createMembershipRequest(user){if(!user?.uid)return;const ref=doc(db,'membershipRequests',user.uid),snap=await getDoc(ref);if(!snap.exists()){await setDoc(ref,{uid:user.uid,email:(user.email||'').toLowerCase(),name:user.displayName||'',status:'pending',createdAt:serverTimestamp()})}return (await getDoc(ref)).data()}
let rejoinBusy=false;
function mayReapply(){return !!APP.user&&!APP.approved&&APP.status==='disabled'&&APP.profile?.status==='disabled'&&APP.profile?.removed===true&&(!APP.request||APP.request.status==='approved');}
async function reapplyMembership(){
 if(!mayReapply()||rejoinBusy)return false;
 const user=APP.user,uid=user.uid,version=APP.authVersion;
 rejoinBusy=true;const btn=document.querySelector('[data-action="reapply-membership"]');if(btn)btn.disabled=true;
 try{await runTransaction(db,async tx=>{const profile=await tx.get(doc(db,'users',uid)),ref=doc(db,'membershipRequests',uid),prior=await tx.get(ref);
 if(!profile.exists()||profile.data().status!=='disabled'||profile.data().removed!==true)throw Error('این حساب مجاز به درخواست مجدد نیست.');
 if(prior.exists()){if(prior.data().status==='pending')return;if(prior.data().status!=='approved')throw Error('درخواست قبلی رد شده است؛ با مدیر تماس بگیر.');tx.update(ref,{status:'pending',createdAt:serverTimestamp()});}
 else tx.set(ref,{uid,email:String(user.email||'').toLowerCase(),name:profile.data().name||user.displayName||'',status:'pending',createdAt:serverTimestamp()});
 });if(APP.user?.uid===uid&&APP.authVersion===version){await handleAuthUser(user,version);if(APP.status==='pending')toast('درخواست عضویت مجدد ثبت شد.');}return true;
 }catch(e){if(APP.user?.uid===uid&&APP.authVersion===version){APP.authError=authMessage(e);render();}return false;}finally{rejoinBusy=false;if(btn)btn.disabled=false;}
}
async function handleAuthUser(user,version){
 APP.user=user||null;APP.profile=null;APP.adminAccess=null;APP.request=null;APP.approved=false;APP.syncError='';APP.readOnlyPreview=false;U.preview=null;
 if(!user){clearSubscriptions();APP.role=null;APP.loading=false;APP.loadingWorkspace=false;APP.status='signedOut';render();return}
 try{
  await reload(user);if(version!==APP.authVersion)return;APP.user=auth.currentUser||user;const uid=APP.user.uid;
  const loginEmail=String(APP.user.email||'').toLowerCase();const specialRole=loginEmail===MANAGER_EMAIL?'projectControlsManager':loginEmail===OWNER_EMAIL?'systemOwner':null;
  const trustedRole=specialRole;
  const [a,u,r]=await Promise.all([getDocFromServer(doc(db,'adminAccess',uid)),getDocFromServer(doc(db,'users',uid)),getDocFromServer(doc(db,'membershipRequests',uid))]);if(version!==APP.authVersion)return;
  if(trustedRole&&!a.exists()){await APP.user.getIdToken(true);await setDoc(doc(db,'adminAccess',uid),{uid,email:APP.user.email.toLowerCase(),name:APP.user.displayName||'',role:trustedRole,active:true,createdAt:serverTimestamp()});return handleAuthUser(auth.currentUser,version)}
  if(a.exists()&&a.data().active===false&&['projectControlsManager','systemOwner'].includes(a.data().role)){
    APP.role=null;APP.approved=false;APP.status='disabled';APP.loading=false;APP.loadingWorkspace=false;clearSubscriptions();render();return;
  }
  if(a.exists()&&a.data().active===true&&['projectControlsManager','systemOwner'].includes(a.data().role)){APP.adminAccess={...a.data(),id:uid};APP.role=a.data().role;APP.approved=true;APP.profile=null;
    if(r.exists()&&r.data().status==='pending'){try{await updateDoc(doc(db,'membershipRequests',uid),{status:'approved',reviewedByUid:uid,reviewedAt:serverTimestamp()})}catch(pendingError){console.warn('Unable to clear obsolete manager membership request',pendingError)}}
    if(APP.role==='systemOwner'){try{const ownerRef=doc(db,'users',uid);if(!u.exists())await setDoc(ownerRef,{uid,email:OWNER_EMAIL,name:APP.user.displayName||'آرش لواسانی',role:'supervisor',status:'active',projectIds:[],createdAt:serverTimestamp()});else if(u.data().role!=='supervisor'||u.data().status!=='active')await updateDoc(ownerRef,{role:'supervisor',status:'active'});APP.profile={...u.data(),id:uid,role:'supervisor',projects:u.exists()?(u.data().projectIds||[]):[]};ownerWorkspace=storedWorkspace();}catch(profileError){console.warn('Unable to create owner supervisor directory profile',profileError)}}
    APP.status='active';APP.loading=false;U.page='dashboard';U.preview=null;U.actor=uid;startWorkspace();return}
  if(u.exists()&&u.data().status==='disabled'){APP.profile={...u.data(),id:uid,projects:u.data().projectIds||[]};APP.request=r.exists()?{...r.data(),id:uid}:null;APP.status=APP.profile.removed===true&&APP.request?.status==='pending'?'pending':'disabled';APP.loading=false;APP.loadingWorkspace=false;clearSubscriptions();render();return}
  if(u.exists()&&u.data().status==='active'&&roles[u.data().role]){APP.profile={...u.data(),id:uid,projects:u.data().projectIds||[]};APP.role= u.data().role;APP.approved=true;APP.status='active';APP.loading=false;U.preview=APP.role;U.actor=uid;U.roleTab='home';startWorkspace();return}
  APP.request=r.exists()?{...r.data(),id:uid}:null;if(!r.exists())APP.request={...await createMembershipRequest(APP.user),id:uid};APP.status=APP.request?.status==='rejected'?'rejected':'pending';APP.loading=false;APP.loadingWorkspace=false;clearSubscriptions();render()
 }catch(err){if(version!==APP.authVersion)return;APP.loading=false;APP.loadingWorkspace=false;APP.authError=authMessage(err);APP.status=/offline|unavailable|network|failed to get document|deadline-exceeded/i.test((err?.code||'')+' '+(err?.message||''))?'connectionError':'authError';console.error('PCH authentication bootstrap failed',err);render()}
}
function authMessage(e){const c=e?.code||'';return ({'auth/invalid-credential':'ایمیل یا رمز عبور درست نیست.','auth/operation-not-allowed':'روش ورود با ایمیل و رمز عبور در Firebase فعال نیست.','auth/email-already-in-use':'برای این ایمیل قبلاً حساب ساخته شده است.','auth/weak-password':'رمز عبور باید حداقل ۸ نویسه باشد.','auth/invalid-email':'نشانی ایمیل معتبر نیست.','auth/too-many-requests':'تلاش‌های ورود زیاد بوده؛ کمی بعد دوباره امتحان کن.','auth/network-request-failed':'اتصال اینترنت برقرار نیست.','permission-denied':'قواعد امنیتی Firebase اجازهٔ این عملیات را نداد.'})[c]||e?.message||'عملیات انجام نشد.'}
const REMEMBER_EMAIL_KEY='pch-saved-login-email';
const REMEMBER_LOGIN_KEY='pch-remember-login';
function rememberLoginEnabled(){try{return localStorage.getItem(REMEMBER_LOGIN_KEY)!=='no'}catch{return true}}
function readRememberedEmail(){try{return rememberLoginEnabled()?localStorage.getItem(REMEMBER_EMAIL_KEY)||'':''}catch{return ''}}
let authSubmitting=false;
// Browser/OS credential manager only; do not write passwords into localStorage, Firestore, or the service worker.
async function offerBrowserPassword(email,password){try{if(typeof window.PasswordCredential==='function'&&navigator.credentials?.store){await navigator.credentials.store(new window.PasswordCredential({id:email,password}));}}catch(e){console.debug('Browser credential storage unavailable');}}
async function authSubmit(form){
 if(authSubmitting)return;
 const signup=APP.authMode==='signup',fd=new FormData(form),email=String(fd.get('email')||'').trim().toLowerCase(),password=String(fd.get('password')||''),remember=fd.has('remember'),name=String(fd.get('name')||'').trim();
 APP.authError='';
 if(signup&&password!==String(fd.get('confirmPassword')||'')){const field=form.elements.confirmPassword;field.setCustomValidity('رمز عبور و تکرار آن یکسان نیستند.');field.reportValidity();return}
 if(signup&&!name){APP.authError='نام و نام خانوادگی را وارد کن.';render();return}
 const submit=form.querySelector('button[type="submit"]');authSubmitting=true;if(submit)submit.disabled=true;
 try{
  if(signup){const cred=await createUserWithEmailAndPassword(auth,email,password);await updateProfile(cred.user,{displayName:name});APP.user=cred.user;APP.status='pending';APP.authError='';toast('حساب ساخته شد؛ درخواست عضویت به فهرست مدیر ارسال می‌شود.');}
  else{await setPersistence(auth,remember?browserLocalPersistence:browserSessionPersistence);await signInWithEmailAndPassword(auth,email,password);try{localStorage.setItem(REMEMBER_LOGIN_KEY,remember?'yes':'no');if(remember)localStorage.setItem(REMEMBER_EMAIL_KEY,email);else localStorage.removeItem(REMEMBER_EMAIL_KEY)}catch{}if(remember)void offerBrowserPassword(email,password);}
 }catch(e){APP.authError=authMessage(e);render()}finally{authSubmitting=false;if(submit)submit.disabled=false}
}
async function resetLoginPassword(){if(APP.user||authSubmitting||APP.authMode!=='login')return;const email=String(document.querySelector('#auth-form [name="email"]')?.value||'').trim().toLowerCase();if(!email||!/^\S+@\S+\.\S+$/.test(email))return toast('ابتدا ایمیل حساب را وارد کن.',true);try{await sendPasswordResetEmail(auth,email);toast('اگر حساب قابل بازیابی باشد، لینک تعیین رمز ارسال می‌شود. پوشه Spam را هم بررسی کن.')}catch(e){toast('ارسال لینک انجام نشد: '+authMessage(e),true)}}
document.addEventListener('input',e=>{if(e.target.form?.id==='auth-form'&&['password','confirmPassword'].includes(e.target.name))e.target.form.elements.confirmPassword?.setCustomValidity('')});

async function startApp(){try{onAuthStateChanged(auth,user=>{APP.authVersion++;const version=APP.authVersion;APP.loading=true;APP.authError='';render();handleAuthUser(user,version)}); }catch(e){APP.loading=false;APP.authError=authMessage(e);render()}}
let writeQueue=Promise.resolve(),pendingOps=new Map(),pendingSeq=0,outboxStorageError='',lastWriteFailures=[];
const legacyPendingStoreKey=()=>`pch-unsynced-v1:${APP.user?.uid||'anonymous'}`;
const pendingStoreKey=(workspace=ownerWorkspace)=>legacyPendingStoreKey()+(APP.role==='systemOwner'?':workspace:'+workspace:'');
let outboxReadFailed=false,monthlyMutationBusy=false;
function otherWorkspacePending(){if(APP.role!=='systemOwner')return 0;try{const raw=localStorage.getItem(pendingStoreKey(ownerWorkspace==='owner'?'supervisor':'owner'));const rows=JSON.parse(raw||'[]');return Array.isArray(rows)?rows.length:0}catch{return 0}}
function parkedWorkspaceNotice(){const count=otherWorkspacePending();return count?`<div class="notice warm" role="status">${num(count)} تغییر ذخیره‌نشده در پنل دیگر همین دستگاه محفوظ است. برای ارسال مجدد، به همان پنل برگردید.</div>`:''}

const pendingOpKey=(collectionName,docId)=>`${collectionName}/${docId}`;
// Never silently discard an edit rejected because its task was deleted elsewhere.
const conflictStoreKey=()=>`pch-conflicts-v15:${APP.user?.uid||'anonymous'}`;
function archiveRejectedTask(op,reason){
 try{
  const saved=JSON.parse(localStorage.getItem(conflictStoreKey())||'[]');
  saved.push({at:new Date().toISOString(),reason,op:copy(op)});
  localStorage.setItem(conflictStoreKey(),JSON.stringify(saved));
  return true;
 }catch(e){console.error('Could not back up a deleted-task conflict',e);return false}
}
function knownTaskPaths(id){
 const paths=new Set();
 for(const [source,entries] of Object.entries(APP.sources.tasks||{})){
  if((entries||[]).some(x=>x.id===id))paths.add(source.startsWith('recurrenceInstances-')?'recurrenceInstances':'tasks');
 }
 return [...paths];
}
function queueExplicitDelete(key,item){
 if(!item?.id)return;
 // A historical bug could put one logical ID in BOTH physical collections.
 // A delete from the manager must remove both, not leave a phantom in another panel.
 const paths=key==='tasks'?knownTaskPaths(item.id):[];
 for(const cname of (paths.length?paths:[collectionFor(key,item,item.id)]))
  stageOperation({type:'delete',key,cname,id:item.id});
}


function persistPendingOps(){if(!APP.user?.uid||outboxReadFailed)return false;try{localStorage.setItem(pendingStoreKey(),JSON.stringify([...pendingOps.values()]));outboxStorageError='';return true}catch(e){console.warn('PCH local outbox storage failed',e);outboxStorageError=`پشتیبان محلی ذخیره نشد (${e?.name||'storage'})`;return false}}
function loadPendingOps(){
 pendingOps=new Map();pendingSeq=0;outboxStorageError='';outboxReadFailed=false;
 try{
  // Old releases shared one queue across the owner's two workspaces. They blocked
  // switching with pending writes, so the stored workspace identifies its origin.
  if(APP.role==='systemOwner'){
   const legacy=localStorage.getItem(legacyPendingStoreKey())||'[]',old=JSON.parse(legacy);
   if(!Array.isArray(old))throw Error('Invalid legacy outbox');
   if(old.length){
    const destination=pendingStoreKey(storedWorkspace()),existing=localStorage.getItem(destination);
    if(existing&&existing!=='[]'&&existing!==legacy)throw Error('Two different outboxes; recovery required');
    localStorage.setItem(legacyPendingStoreKey()+':migration-backup',legacy);
    localStorage.setItem(destination,legacy);
    if(localStorage.getItem(destination)!==legacy)throw Error('Outbox migration verification failed');
    localStorage.setItem(legacyPendingStoreKey(),'[]');
   }
  }
  const raw=localStorage.getItem(pendingStoreKey())||'[]',saved=JSON.parse(raw);
  if(!Array.isArray(saved))throw Error('Invalid outbox');
  if(saved.length&&!localStorage.getItem(`pch-pre-v15-outbox:${APP.user?.uid}`))
   localStorage.setItem(`pch-pre-v15-outbox:${APP.user?.uid}`,raw);
  for(const op of saved){if(!op?.cname||!op.id||!op.key)continue;op.rev=++pendingSeq;pendingOps.set(pendingOpKey(op.cname,op.id),op)}
 }catch(e){console.warn('PCH local outbox could not be read',e);outboxStorageError='خواندن صف ذخیرهٔ محلی ممکن نشد';outboxReadFailed=true}
}
function applyPendingOverlay(key,rows){const map=new Map(rows.map(x=>[x.id,copy(x)]));for(const op of pendingOps.values()){if(op.key!==key)continue;if(op.type==='delete')map.delete(op.id);else map.set(op.id,copy(op.value))}return [...map.values()]}
const collectionFor=(key,value,docId)=>{
 if(key!=='tasks')return KEY_TO_COLLECTION[key];
 const sources=knownTaskPaths(docId);
 if(sources.length===1)return sources[0];
 if(sources.includes('recurrenceInstances')&&value?.seriesId)return 'recurrenceInstances';
 return value?.seriesId?'recurrenceInstances':(sources[0]||APP.remotePaths[docId]||'tasks');
};
function stageOperation(op){
 // One logical task must never be sent to both Firestore collections.
 if(op.key==='tasks')for(const [key,prior] of [...pendingOps]){
  if(prior.key==='tasks'&&prior.id===op.id&&key!==pendingOpKey(op.cname,op.id)){
   if(prior.type==='delete'&&op.type==='delete')continue;
   if(prior.type==='set'){
    // Preserve unsaved work before replacing its path or deleting the task.
    if(!archiveRejectedTask(prior,op.type==='delete'?'Superseded by explicit manager delete':'Duplicate queued path resolved to '+op.cname))continue;
   }
   pendingOps.delete(key);
  }
 }
 const key=pendingOpKey(op.cname,op.id),old=pendingOps.get(key);
 // Re-scheduling an unchanged optimistic operation must not increment its revision:
 // that caused successful in-flight writes to stay in the local queue and retry.
 if(old&&old.type===op.type&&old.createOnly===op.createOnly&&
    JSON.stringify(old.value??null)===JSON.stringify(op.value??null))return;
 if(old&&Object.hasOwn(old,'parkedBase')&&!Object.hasOwn(op,'parkedBase'))op.parkedBase=copy(old.parkedBase);
 if(old&&Object.hasOwn(old,'outboxBase'))op.outboxBase=copy(old.outboxBase);
 else if(!old&&op.key==='tasks'&&op.type==='set'&&!op.createOnly){const base=(remoteD.tasks||[]).find(x=>x.id===op.id);if(base)op.outboxBase=copy(base)}
 op.rev=++pendingSeq;pendingOps.set(key,op)
}
function applyRemoteOperation(op){const list=remoteD[op.key]||[],ix=list.findIndex(x=>x.id===op.id);if(op.type==='delete'){if(ix>=0)list.splice(ix,1)}else if(ix>=0)list[ix]=copy(op.value);else list.push(copy(op.value));remoteD[op.key]=list}
function firestorePayload(op){
 const model=op.cname==='recurrenceInstances'?'instances':({projects:'projects',users:'users',membershipRequests:'requests',activityHistory:'events',recurrences:'recurrences',evaluations:'evaluations'}[op.cname]||'tasks');
 // Normalize old unsent occurrences from the persistent outbox. Their former
 // default weight (3) was not necessarily the template's actual weight (0).
 if(op.cname==='recurrenceInstances'&&op.createOnly&&op.value?.seriesId){
  const source=D.recurrences.find(r=>r.id===op.value.seriesId);
  if(source){
   op.value.weight=managerRecurring(source)?0:(source.weight??0);op.value.createdBy=source.createdBy;op.value.materializedByUid=APP.user.uid;
   // Older clients sometimes queued the wrong assignee / project / visibility.
   // Do not silently reassign a worker's task; reject with a useful diagnostic.
   if(op.value.assignee!==source.assignee || op.value.projectId!==(source.projectId||'') ||
      op.value.visibility!==(managerRecurring(source)?source.visibility:'team')){
      const problem=new Error('اطلاعات مسئول یا پروژهٔ این نوبت نسبت به برنامه تکراری تغییر کرده است؛ بازبینی مدیر لازم است.');
      problem.code='source-changed';throw problem;
   }
  }
 }
 return toFirestore(model,op.value);
}
// Staff only patches their editable fields; replacing the complete document would erase
// the manager-controlled weight and violate Firestore's immutable-weight constraint.
const STAFF_EDITABLE_FIELDS=['title','projectId','due','priority','description','status','blockReason','notes','submittedAt','updatedAt'];
function stableOutboxValue(x){if(Array.isArray(x))return x.map(stableOutboxValue);if(x&&typeof x==='object'){if(typeof x.toJSON==='function')return stableOutboxValue(x.toJSON());return Object.fromEntries(Object.keys(x).sort().map(k=>[k,stableOutboxValue(x[k])]));}return x}
// Compare the complete task content, retaining server-owned fields. updatedAt alone is not a user edit.
function taskConflictContent(model){if(!model)return null;const x=copy(model);delete x.id;delete x.updatedAt;if(x.assignee!==undefined){x.assigneeUid=x.assignee;delete x.assignee}if(x.createdBy!==undefined){x.createdByUid=x.createdBy;delete x.createdBy}if(!x.visibility)x.visibility='team';return x}
function outboxEqual(a,b){return JSON.stringify(stableOutboxValue(a))===JSON.stringify(stableOutboxValue(b))}
function taskConflictFields(a,b){return [...new Set([...Object.keys(a||{}),...Object.keys(b||{})])].filter(k=>!outboxEqual(a?.[k],b?.[k]))}
function parkedConflict(message='این فعالیت روی سرور تغییر کرده است؛ نسخه محلی محفوظ است و باید بازبینی شود.'){const e=new Error(message);e.code='parked-conflict';return e}
function planParkedTask(op,current){
 if(!current)return {kind:'conflict'};
 const local=taskConflictContent(op.value),remote=taskConflictContent(current);
 if(outboxEqual(local,remote))return {kind:'same'};
 // Old releases captured parkedBase at workspace switch, not when editing began.
 // Do not infer the intent of an old edit from that snapshot.
 if(!op.outboxBase||op.createOnly)return {kind:'conflict'};
 const base=taskConflictContent(op.outboxBase),localFields=taskConflictFields(base,local),remoteFields=taskConflictFields(base,remote);
 const needed=localFields.filter(k=>!outboxEqual(local[k],remote[k]));
 if(!needed.length)return {kind:'same'};
 const allowed=isAdmin()?Object.keys(local):STAFF_EDITABLE_FIELDS;
 if(needed.some(k=>!allowed.includes(k)||!Object.hasOwn(local,k)))return {kind:'conflict'};
 // With a changed server version, merge only independent text/priority fields.
 // Never automatically merge status/review/assignment/weight, notes, or arrays.
 const safe=new Set(['title','description','priority']);
 if(remoteFields.length&&(localFields.some(k=>!safe.has(k))||remoteFields.some(k=>!safe.has(k))||needed.some(k=>remoteFields.includes(k))))return {kind:'conflict'};
 const patch=Object.fromEntries(needed.map(k=>[k,local[k]]));
 if(Object.hasOwn(op.value,'updatedAt'))patch.updatedAt=new Date().toISOString();
 return {kind:'patch',patch};
}
async function writeParkedTask(op,ref){
 let result;const viewBefore=copy((remoteD.tasks||[]).find(t=>t.id===op.id)||null);
 await runTransaction(db,async tx=>{
  const dead=await tx.get(doc(db,'deletedTasks',op.id)),snap=await tx.get(ref);
  if(dead.exists())throw parkedConflict('فعالیت روی سرور حذف شده است؛ از ایجاد مجدد جلوگیری شد.');
  if(!snap.exists()){
   if(!op.createOnly||op.parkedBase)throw parkedConflict('فعالیت روی سرور موجود نیست؛ از ایجاد مجدد جلوگیری شد.');
   const desired=firestorePayload(op);tx.set(ref,desired);result={written:true,serverValue:normalizeDocument('tasks',{id:op.id,data:()=>desired}),serverBefore:null,viewBefore};return;
  }
  const current=normalizeDocument('tasks',snap),plan=planParkedTask(op,current);
  if(plan.kind==='conflict')throw parkedConflict();
  if(plan.kind==='same'){result={written:false,alreadyExists:true,serverValue:current,serverBefore:current,viewBefore};return}
  tx.update(ref,plan.patch);
  result={written:true,serverValue:normalizeDocument('tasks',{id:op.id,data:()=>({...snap.data(),...plan.patch})}),serverBefore:current,viewBefore};
 });
 return result;
}
function acceptResolvedTask(op,current,before=current,viewBefore=before){
 const rows=remoteD.tasks||[],at=rows.findIndex(x=>x.id===op.id),known=rows[at];
 // A newer listener snapshot must not be replaced by an older transaction result.
 const chosen=known&&!outboxEqual(known,viewBefore)&&!outboxEqual(known,before)&&!outboxEqual(known,current)?known:current;
 if(chosen){if(at<0)rows.push(copy(chosen));else rows[at]=copy(chosen)}else if(at>=0)rows.splice(at,1);
 remoteD.tasks=rows;
 for(const [source,entries] of Object.entries(APP.sources.tasks||{})){
  const ix=entries.findIndex(t=>t.id===op.id);if(ix<0)continue;
  const physical=source.startsWith('recurrenceInstances-')?'recurrenceInstances':'tasks';
  if(physical!==op.cname)continue;
  if(chosen)entries[ix]=copy(chosen);else entries.splice(ix,1);
 }
 D.tasks=applyPendingOverlay('tasks',rows);
}
async function writeOne(op){
 const ref=doc(db,op.cname,op.id);
 if(op.key==='tasks'&&op.type==='set'&&!(op.cname==='recurrenceInstances'&&op.createOnly)&&Object.hasOwn(op,'parkedBase'))return writeParkedTask(op,ref);
 // A parked edit must not silently replace a document changed in the other panel.
 if(Object.hasOwn(op,'parkedBase')&&op.cname!=='activityHistory'&&!(op.cname==='recurrenceInstances'&&op.createOnly)){
  const snap=await getDocFromServer(ref),current=snap.exists()?normalizeDocument(op.key,snap):null;
  if(JSON.stringify(stableOutboxValue(current))!==JSON.stringify(stableOutboxValue(op.parkedBase))){
   const e=Error('این سند پس از توقف صف تغییر کرده است؛ نسخه محلی محفوظ است و به بازبینی نیاز دارد.');e.code='parked-conflict';throw e;
  }
 }
 if(op.type==='delete'){
  // A deletion is idempotent. Record an immutable tombstone for task IDs so an
  // old queued update on another phone cannot recreate the same task.
  if(op.key==='tasks'){
   const marker=doc(db,'deletedTasks',op.id);
   await runTransaction(db,async tx=>{
    const dead=await tx.get(marker),existing=await tx.get(ref);
    if(!dead.exists()&&(existing.exists()||isAdmin()))tx.set(marker,{deleted:true,deletedAt:serverTimestamp()});
    if(existing.exists())tx.delete(ref);
   });
   return {written:true};
  }
  // Some old outboxes retry a delete after it already succeeded. Do not
  // attempt a second delete against a missing Firestore resource.
  const existing=await getDoc(ref);
  if(existing.exists())await deleteDoc(ref);
  return {written:existing.exists(),alreadyExists:!existing.exists()};
 }
 if(op.key==='tasks'){
  const tombstone=await getDoc(doc(db,'deletedTasks',op.id));
  if(tombstone.exists()){
   const e=new Error('این فعالیت در دستگاه دیگر توسط مدیر حذف شده و نباید دوباره ساخته شود.');
   e.code='deleted-remotely';throw e;
  }
 }
 if(op.cname==='activityHistory'){
  // Immutable audit entries can already have been created before a callback
  // reported an unrelated failure. Retrying setDoc would be an illegal update.
  const existing=await getDoc(ref);
  if(existing.exists())return {written:false,alreadyExists:true};
  await setDoc(ref,firestorePayload(op));
  return {written:true};
 }
 if(op.cname==='recurrenceInstances'&&op.createOnly){
  let created=false,updated=false;
  await runTransaction(db,async tx=>{
   created=false;updated=false;
   const existing=await tx.get(ref),desired=firestorePayload(op);
   if(!existing.exists()){tx.set(ref,desired);created=true;return}
 // Another device already materialized this exact date: NEVER reset its status or notes.
 });
  return {written:created||updated,alreadyExists:!created&&!updated};
 }
 if(op.cname==='tasks'||op.cname==='recurrenceInstances'||op.cname==='recurrences'){
  const prior=op.key==='tasks'?(remoteD.tasks||[]).find(x=>x.id===op.id):
    (remoteD.recurrences||[]).find(x=>x.id===op.id);
  if(op.key==='tasks'&&!prior&&!op.createOnly){
   const e=new Error('سند این فعالیت دیگر در فهرست مجاز سرور وجود ندارد؛ از ایجاد دوباره آن جلوگیری شد.');
   e.code='deleted-remotely';throw e;
  }
  if(prior){
   const model=op.cname==='recurrenceInstances'?'instances':op.cname==='recurrences'?'recurrences':'tasks';
   const oldPayload=toFirestore(model,prior),newPayload=firestorePayload(op),patch={};
   const keys=op.cname==='recurrences'?Object.keys(newPayload):isAdmin()?Object.keys(newPayload):STAFF_EDITABLE_FIELDS;
   for(const field of keys)if(Object.prototype.hasOwnProperty.call(newPayload,field)&&
       JSON.stringify(oldPayload[field])!==JSON.stringify(newPayload[field]))patch[field]=newPayload[field];
   if(Object.keys(patch).length)await updateDoc(ref,patch);
   return {written:!!Object.keys(patch).length};
  }
 }
 await setDoc(ref,firestorePayload(op));
 return {written:true};
}
function syncWritePhase(op){if(op.cname==='recurrenceInstances')return 1;if(op.cname==='evaluations')return 2;if(op.cname==='activityHistory')return 3;return 0}
function syncWriteLabel(op){const names={recurrences:'برنامه تکراری',recurrenceInstances:'نوبت تکراری',evaluations:'ارزیابی',activityHistory:'گزارش فعالیت',tasks:'فعالیت',projects:'پروژه',users:'کاربر',membershipRequests:'درخواست عضویت'};return (names[op.cname]||op.cname)+' · '+String(op.id||'').slice(-6)}
async function flushPendingOps(){
const list=[...pendingOps.values()].sort((a,b)=>syncWritePhase(a)-syncWritePhase(b)),failed=[],failedKeys=new Set();
for(let phase=0;phase<=3;phase++){let cursor=0;const phaseOps=list.filter(op=>syncWritePhase(op)===phase);
const worker=async()=>{while(cursor<phaseOps.length){const op=phaseOps[cursor++],key=pendingOpKey(op.cname,op.id);let pre=null;
if(op.cname==='recurrenceInstances'&&op.type!=='delete'&&op.value?.seriesId)pre=pendingOpKey('recurrences',op.value.seriesId);
if(op.cname==='evaluations'&&op.type!=='delete'&&op.value?.taskId){const linked=list.find(x=>x.id===op.value.taskId&&(x.cname==='tasks'||x.cname==='recurrenceInstances'));if(linked)pre=pendingOpKey(linked.cname,linked.id)}
if(op.cname==='activityHistory'&&op.type!=='delete'){const taskId=op.value?.taskId||op.value?.entity;const linked=list.find(x=>x.key==='tasks'&&x.id===taskId);if(linked)pre=pendingOpKey(linked.cname,linked.id)}
if(pre&&failedKeys.has(pre)){const error=new Error('ذخیره پیش‌نیاز ناموفق بود؛ این مورد برای جلوگیری از ثبت ناسازگار در صف ماند.');error.code='dependency-failed';failed.push({op,error});failedKeys.add(key);continue}
try{const result=await writeOne(op);const current=pendingOps.get(key);if(current&&current.rev===op.rev){pendingOps.delete(key);if(result?.serverValue)acceptResolvedTask(op,result.serverValue,result.serverBefore,result.viewBefore);else if(!result?.alreadyExists)applyRemoteOperation(op);else if(op.key==='tasks')D.tasks=applyPendingOverlay('tasks',remoteD.tasks||[])}}catch(error){
  if(error?.code==='deleted-remotely'&&archiveRejectedTask(op,error.message)){
   const current=pendingOps.get(key);
   if(current&&current.rev===op.rev){pendingOps.delete(key);D.tasks=D.tasks.filter(t=>t.id!==op.id)}
   // The rejected edit is in a separate local recovery archive; do not
   // reinsert a task the manager explicitly deleted.
   continue;
  }
  failed.push({op,error});failedKeys.add(key)
 }}};
await Promise.all(Array.from({length:Math.min(6,phaseOps.length)},worker))}
persistPendingOps();
lastWriteFailures=failed.map(({op,error})=>({collection:op.cname,documentId:op.id,kind:op.type,createOnly:!!op.createOnly,seriesId:op.value?.seriesId||null,status:op.value?.status||null,code:error?.code||error?.name||'unknown',message:String(error?.message||'').slice(0,300)}));
if(failed.length){const first=failed[0].error,code=first.code||first.name||'unknown';const err=new Error(failed.length+' مورد هنوز ذخیره نشده؛ '+syncWriteLabel(failed[0].op)+'. کد: '+code+' — '+(first.message||'علت نامشخص'));err.code=code;err.failures=failed;throw err}
APP.syncError='';return true}
function persist(){
 if(!APP.user||!APP.approved||APP.readOnlyPreview)return Promise.reject(new Error('حساب فعال برای نوشتن لازم است.'));
 if(outboxReadFailed)return Promise.reject(new Error('صف محلی قابل خواندن نیست؛ ذخیره جدید برای حفظ اطلاعات متوقف شد.'));
 const snapshot=copy(D);APP.pendingWrites++;APP.syncError='';
 const arrays=['projects','users','requests','tasks','recurrences','evaluations','events'];
 for(const key of arrays){const before=new Map((remoteD[key]||[]).map(x=>[x.id,x])),after=new Map((snapshot[key]||[]).map(x=>[x.id,x]));
  // A partial query snapshot or reassignment must never be interpreted as a
  // user-requested delete. Task and recurrence deletion is staged explicitly.
  for(const [docId,old] of before)if(!after.has(docId)){
   if(key==='events'||key==='tasks'||key==='recurrences')continue;
   const cname=collectionFor(key,old,docId);stageOperation({type:'delete',key,cname,id:docId})
  }
  for(const [docId,value] of after){const old=before.get(docId);if(old&&JSON.stringify(old)===JSON.stringify(value))continue;const cname=collectionFor(key,value,docId),createOnly=key==='tasks'&&!old;stageOperation({type:'set',key,cname,id:docId,value:copy(value),createOnly:!!createOnly})}
  for(const [opKey,op] of [...pendingOps])if(op.type!=='delete'&&op.key===key&&!after.has(op.id)&&!before.has(op.id))pendingOps.delete(opKey)
 }
 persistPendingOps();render();
 if(APP.sourceServerReady.size<APP.expectedReads||APP.workspaceReadError){APP.pendingWrites=Math.max(0,APP.pendingWrites-1);const e=new Error('در حال حاضر اتصال تأییدشده به Firestore برقرار نیست؛ تغییرات برای ارسال بعدی در این دستگاه نگهداری شدند.');e.code='unavailable';return Promise.reject(e)}
 const job=()=>flushPendingOps();const run=writeQueue.then(job,job);writeQueue=run.catch(()=>{});
 return run.finally(()=>{APP.pendingWrites=Math.max(0,APP.pendingWrites-1);render()})
}
function save(message='تغییرات ذخیره شد.'){render();persist().catch(showSyncFailure)}
function startWorkspace(){taskTrashSources.clear();taskTrashRecords=[];clearSubscriptions();loadPendingOps();APP.loadingWorkspace=true;APP.workspaceReadError=false;APP.syncError='';const admin=isAdmin(),uid=APP.user.uid;APP.readsReady=true;
 if(admin)listenQuery('projects','projects',collection(db,'projects'),'projects');else if(APP.profile.projects.length){for(const pid of APP.profile.projects)listenDocument('projects','project-'+pid,doc(db,'projects',pid),'projects')}else{syncSource('projects','projects',[],'projects')}
 if(admin)listenQuery('users','users',collection(db,'users'),'users');else listenDocument('users','users-self',doc(db,'users',uid),'users');
 if(admin)listenQuery('requests','requests',query(collection(db,'membershipRequests'),where('status','==','pending')),'membershipRequests');else listenDocument('requests','request-self',doc(db,'membershipRequests',uid),'membershipRequests');
 taskQueries('tasks');taskQueries('recurrenceInstances');
 if(admin){listenQuery('recurrences','recurrences-team',query(collection(db,'recurrences'),where('visibility','==','team')),'recurrences');if(isAdmin())listenQuery('recurrences','recurrences-private',query(collection(db,'recurrences'),where('visibility','==',isSystemOwner()?'owner_private':'manager_private'),where('assigneeUid','==',uid)),'recurrences');listenQuery('evaluations','evaluations',collection(db,'evaluations'),'evaluations')}
 else{listenQuery('recurrences','recurrences-assigned',query(collection(db,'recurrences'),where('visibility','==','team'),where('assigneeUid','==',uid)),'recurrences');listenQuery('recurrences','recurrences-created',query(collection(db,'recurrences'),where('visibility','==','team'),where('createdByUid','==',uid)),'recurrences')}
 if(admin)listenQuery('deletionRequests','deletion-requests-all',collection(db,'taskDeletionRequests'),'taskDeletionRequests');
 else listenQuery('deletionRequests','deletion-requests-self',query(collection(db,'taskDeletionRequests'),where('requesterUid','==',uid)),'taskDeletionRequests');
 const hist=collection(db,'activityHistory');if(admin){listenQuery('events','history-team',query(hist,where('visibility','==','team')),'activityHistory');if(isAdmin())listenQuery('events','history-private',query(hist,where('visibility','==',isSystemOwner()?'owner_private':'manager_private'),where('ownerUid','==',uid)),'activityHistory')}
 APP.expectedReads=APP.subscriptions.length;if(!admin)listenOwnActivityHistory();if(isStaffSupervisor())setupSupervisorReviewListeners();if(admin)listenQuery('monthlyReviews','monthly-reviews',collection(db,'monthlyReviews'),'monthlyReviews');if(admin)listenTrash();setupPresence();if(admin)setupManagerDirectory();APP.readsReady=true;if(APP.expectedReads===0){APP.loadingWorkspace=false;render()}}
// Firestore listener callbacks must update the visible dashboard AFTER the first load.
// Coalesce bursts of snapshots and never wipe an active form while the user is typing.
let liveViewRefreshQueued=false,liveViewRefreshPending=false;
function cardHasPendingDraft(){return [...document.querySelectorAll('[data-task-card]')].some(card=>{const id=card.dataset.taskCard,t=D.tasks.find(x=>x.id===id);if(!t)return false;return [...card.querySelectorAll('[data-inline-field]')].some(f=>f.dataset.inlineField==='note'?!!f.value.trim():f.dataset.inlineField==='status'&&f.value!==t.status)})}
function refreshFromFirestore(){
 if(!APP.approved||APP.loadingWorkspace)return;
 if(cardHasPendingDraft()){
  const notice=document.querySelector('.v23-command');
  if(notice&&!notice.querySelector('.v23-remote-notice'))notice.insertAdjacentHTML('afterbegin','<div class="v23-remote-notice" role="status">اطلاعات جدید از Firebase دریافت شد. تغییرات نوشته‌شده تو حفظ می‌شوند؛ قبل از ذخیره، تعارض احتمالی بررسی خواهد شد.</div>');
  liveViewRefreshPending=true;return;
 }
 liveViewRefreshPending=true;
 if(liveViewRefreshQueued)return;
 liveViewRefreshQueued=true;
 requestAnimationFrame(()=>{
  liveViewRefreshQueued=false;
  if(!liveViewRefreshPending||APP.loadingWorkspace||!APP.approved||U.modal)return;
  const focused=document.activeElement;
  if(focused&&focused.matches?.('input,textarea,select,[contenteditable="true"]'))return;
  liveViewRefreshPending=false;
  render();
 });
}
document.addEventListener('focusout',()=>{if(liveViewRefreshPending&&!U.modal){requestAnimationFrame(()=>{if(liveViewRefreshPending&&!U.modal)refreshFromFirestore()})}});
function clearSubscriptions(){APP.workspaceVersion++;lastDailyStatusFailure=null;supervisorReviewUnsubs.length=0;reviewerTeamNames.clear();reviewerNamePending.clear();if(presenceTimer){clearInterval(presenceTimer);presenceTimer=null}if(presenceRetryTimer){clearTimeout(presenceRetryTimer);presenceRetryTimer=null}presenceWritePending=false;presenceErrorNotified='';presenceErrorCode='';for(const stop of APP.subscriptions){try{stop()}catch{}}APP.workspaceReadError=false;APP.reviewWarnings=[];APP.historyStates={};APP.subscriptions=[];APP.sources={};APP.remotePaths={};APP.expectedReads=0;APP.readyReads=0;APP.readyReadSet=new Set();APP.sourceServerReady=new Set();APP.readsReady=false;APP.generationStarted=false;D=blank();remoteD=blank()}
const supervisorReviewUnsubs=[];
function setupSupervisorReviewListeners(){
 const uid=APP.user.uid,workspaceVersion=APP.workspaceVersion;
 for(const pid of APP.profile?.projects||[]){
  // Read authoritative project mapping first: querying unrelated projects must never cause permission errors.
  getDocFromServer(doc(db,'projects',pid)).then(snapshot=>{
   if(APP.workspaceVersion!==workspaceVersion||!APP.approved||APP.user?.uid!==uid||!isStaffSupervisor()||!snapshot.exists()||snapshot.data().reviewSupervisorUid!==uid)return;
   if(!supervisorReviewUnsubs.includes(pid)){
    supervisorReviewUnsubs.push(pid);
    listenQuery('users','users-review-'+pid,query(collection(db,'users'),where('projectIds','array-contains',pid)),'users');
    for(const cname of ['tasks','recurrenceInstances'])listenQuery('tasks',cname+'-review-'+pid,
      query(collection(db,cname),where('visibility','==','team'),where('projectId','==',pid)),cname);
    listenQuery('recurrences','recurrences-review-'+pid,query(collection(db,'recurrences'),where('visibility','==','team'),where('projectId','==',pid)),'recurrences');
    listenQuery('evaluations','evaluation-review-'+pid,query(collection(db,'evaluations'),where('projectId','==',pid)),'evaluations');listenQuery('events','history-review-'+pid,query(collection(db,'activityHistory'),where('visibility','==','team'),where('projectId','==',pid)),'activityHistory');
   }
  }).catch(err=>console.warn('Project reviewer discovery failed',pid,err?.message));
 }
}
function resolveReviewNames(rows){if(!isStaffSupervisor())return;const workspaceVersion=APP.workspaceVersion;for(const t of rows){const uid=t.assignee;if(!uid||uid===APP.user?.uid||reviewerTeamNames.has(uid)||reviewerNamePending.has(uid))continue;reviewerNamePending.add(uid);getDocFromServer(doc(db,'users',uid)).then(snap=>{if(APP.workspaceVersion===workspaceVersion&&snap.exists()){reviewerTeamNames.set(uid,snap.data().name||'کاربر');refreshFromFirestore()}}).catch(err=>console.warn('Review team display name unavailable',err?.code)).finally(()=>{if(APP.workspaceVersion===workspaceVersion)reviewerNamePending.delete(uid)})}}
// Keep personal history optional: a missing index or a failed history read must not disable task saving.
const STAFF_HISTORY_KINDS=['new','edit','note','status','review_approved','review_returned','delete'];
function listenOwnActivityHistory(){const uid=APP.user.uid,version=APP.authVersion,hist=collection(db,'activityHistory');APP.historyStates={};const states=APP.historyStates;
 for(const field of ['assigneeUid','createdByUid']){const source='history-own-'+field;states[source]='loading';const ref=query(hist,where('visibility','==','team'),where(field,'==',uid),where('kind','in',STAFF_HISTORY_KINDS));
  const valid=()=>APP.approved&&APP.user?.uid===uid&&APP.authVersion===version&&APP.historyStates===states;
  try{const stop=onSnapshot(ref,{includeMetadataChanges:true},snap=>{if(!valid())return;states[source]=snap.metadata.fromCache?'loading':'ready';syncSource('events',source,snap.docs.map(d=>normalizeDocument('events',d)),'activityHistory');refreshFromFirestore()},err=>{if(!valid())return;states[source]='error';console.warn('Personal activity history unavailable:',source,err?.code||err?.message);refreshFromFirestore()});APP.subscriptions.push(stop)}catch(err){states[source]='error';console.warn('Personal activity history subscription failed:',err)}
 }
}
function listenQuery(key,source,ref,collectionName){const workspaceVersion=APP.workspaceVersion;APP.expectedReads++;const unsub=onSnapshot(ref,{includeMetadataChanges:true},snap=>{if(APP.workspaceVersion!==workspaceVersion)return;if(!snap.metadata.fromCache)APP.sourceServerReady.add(source);const rows=snap.docs.map(d=>normalizeDocument(key,d));if(source.includes('-review-'))resolveReviewNames(rows);syncSource(key,source,rows,collectionName);noteReadReady(source);if(key==='recurrences'&&!snap.metadata.fromCache)queueLiveOccurrences();refreshFromFirestore()},err=>{if(APP.workspaceVersion!==workspaceVersion)return;if(source.includes('-review-')){console.warn('Review project subscription ended:',source,err?.code||err?.message);APP.reviewWarnings||=[];APP.reviewWarnings.push(source+': '+(err?.code||err?.message));APP.sourceServerReady.add(source);syncSource(key,source,[],collectionName);noteReadReady(source);refreshFromFirestore();return}APP.workspaceReadError=true;APP.syncError=err.message||'خطای همگام‌سازی';noteReadReady(source);render()});APP.subscriptions.push(unsub)}
function listenDocument(key,source,ref,collectionName){const workspaceVersion=APP.workspaceVersion;APP.expectedReads++;const unsub=onSnapshot(ref,{includeMetadataChanges:true},snap=>{if(APP.workspaceVersion!==workspaceVersion)return;if(source==='users-self'&&snap.exists()&&!snap.metadata.fromCache&&APP.profile){APP.profile={...snap.data(),id:snap.id,projects:snap.data().projectIds||[]}}if(source==='users-self'&&!snap.metadata.fromCache&&APP.approved&&APP.profile&&(!snap.exists()||snap.data().status!=='active')){APP.approved=false;APP.status='disabled';APP.loadingWorkspace=false;clearSubscriptions();render();return}if(!snap.metadata.fromCache)APP.sourceServerReady.add(source);syncSource(key,source,snap.exists()?[normalizeDocument(key,snap)]:[],collectionName);if(key==='projects'&&isStaffSupervisor())setupSupervisorReviewListeners();noteReadReady(source);refreshFromFirestore()},err=>{if(APP.workspaceVersion!==workspaceVersion)return;APP.workspaceReadError=true;APP.syncError=err.message||'خطای همگام‌سازی';noteReadReady(source);render()});APP.subscriptions.push(unsub)}
function reconcilePendingTaskPaths(){
 if(!APP.readsReady||APP.readyReads<APP.expectedReads||APP.sourceServerReady.size<APP.expectedReads||APP.workspaceReadError)return;
 let changed=false;
 const byId=new Map();
 for(const op of pendingOps.values())if(op.key==='tasks'){
  if(!byId.has(op.id))byId.set(op.id,[]);
  byId.get(op.id).push(op);
 }
 for(const [id,ops] of byId){
  const sources=knownTaskPaths(id),remote=(remoteD.tasks||[]).find(x=>x.id===id);
  const sets=ops.filter(op=>op.type==='set').sort((a,b)=>a.rev-b.rev);
  const deletes=ops.filter(op=>op.type==='delete');
  if(deletes.length){
   // Explicit manager deletion wins over an older pending local edit.
   for(const op of sets){
    if(archiveRejectedTask(op,'Queued edit superseded by a manager delete')){
     pendingOps.delete(pendingOpKey(op.cname,id));changed=true;
    }
   }
   // Keep one delete for every physical document that still exists.
   for(const path of sources){
    if(!deletes.some(op=>op.cname===path)){
     stageOperation({type:'delete',key:'tasks',cname:path,id});changed=true;
    }
   }
   continue;
  }
  if(!sets.length)continue;
  const newest=sets[sets.length-1];
  // A queued occurrence is not a valid task after its parent series is gone.
  // This was a primary cause of orphaned calendar items after deletion elsewhere.
  if(newest.value?.seriesId&&!sources.length&&!remoteD.recurrences.some(r=>r.id===newest.value.seriesId)&&
     !pendingOps.has(pendingOpKey('recurrences',newest.value.seriesId))){
   for(const op of sets){
    if(archiveRejectedTask(op,'Deleted recurrence: discarded uncommitted orphaned occurrence')){
     pendingOps.delete(pendingOpKey(op.cname,id));changed=true;
    }
   }
   continue;
  }
  for(const op of sets.slice(0,-1)){
   if(op.cname===newest.cname)continue;
   if(archiveRejectedTask(op,'Duplicate queued task path')){
    pendingOps.delete(pendingOpKey(op.cname,id));changed=true;
   }
  }
  if(!sources.length&&!newest.createOnly){
   if(archiveRejectedTask(newest,'Old edit whose task is no longer present on the server')){
    pendingOps.delete(pendingOpKey(newest.cname,id));changed=true;
   }
   continue;
  }
  const canonical=sources.length===1?sources[0]:
   (sources.includes('recurrenceInstances')&&(remote?.seriesId||newest.value?.seriesId)?'recurrenceInstances':sources[0]);
  if(canonical&&newest.cname!==canonical){
   if(archiveRejectedTask(newest,'Corrected stale physical collection from '+newest.cname+' to '+canonical)){
    pendingOps.delete(pendingOpKey(newest.cname,id));
    stageOperation({...newest,cname:canonical,createOnly:false});changed=true;
   }
  }
 }
 if(changed){persistPendingOps();D.tasks=applyPendingOverlay('tasks',remoteD.tasks||[])}
}
function syncSource(key,source,rows,collectionName){
 if(key==='tasks')rows=rows.filter(t=>!deletedHere('task',t.id));
 APP.sources[key]||={};APP.sources[key][source]=rows;
 const all=Object.values(APP.sources[key]).flat(),map=new Map(all.map(x=>[x.id,x]));
 const merged=[...map.values()];
 if(key==='tasks'){
  for(const old of remoteD.tasks||[])delete APP.remotePaths[old.id];
  // Previously this assigned the most recent listener's collection to ALL
  // merged tasks. That caused the same ID to be written to two collections.
  for(const [listener,entries] of Object.entries(APP.sources.tasks)){
   const physical=listener.startsWith('recurrenceInstances-')?'recurrenceInstances':'tasks';
   for(const entry of entries){
    const current=APP.remotePaths[entry.id];
    if(!current||current===physical||physical==='recurrenceInstances'&&entry.seriesId)
     APP.remotePaths[entry.id]=physical;
   }
  }
  remoteD.tasks=copy(merged);
  const resolved=new Set((D.deletionRequests||[]).filter(r=>r.status==='resolved'&&r.requesterUid===APP.user?.uid).map(r=>r.taskId));
  D.tasks=applyPendingOverlay('tasks',merged.filter(t=>!resolved.has(t.id)));
  if(resolved.size)D.tasks=D.tasks.filter(t=>!resolved.has(t.id));
  reconcilePendingTaskPaths();
 }else if(key==='permissions'){
  D.permissions=rows[0]?.permissions||PERMS();remoteD.permissions=copy(D.permissions)
 }else{
  remoteD[key]=copy(merged);D[key]=applyPendingOverlay(key,merged)
 }
 if(key!=='tasks'&&collectionName)for(const x of merged)APP.remotePaths[x.id]=collectionName;
 if(key==='deletionRequests'&&!isAdmin()){
  const resolved=new Set(merged.filter(r=>r.status==='resolved'&&r.requesterUid===APP.user?.uid).map(r=>r.taskId));
  if(resolved.size){
   let changed=false;
   for(const [key,op] of [...pendingOps])if(op.key==='tasks'&&resolved.has(op.id)){
    archiveRejectedTask(op,'Administrator approved permanent removal');
    pendingOps.delete(key);changed=true;
   }
   if(changed)persistPendingOps();
   D.tasks=applyPendingOverlay('tasks',(remoteD.tasks||[]).filter(t=>!resolved.has(t.id))).filter(t=>!resolved.has(t.id));
  }
 }
 if(key==='users'&&!isAdmin()){
  const mine=merged.find(x=>x.id===APP.user?.uid);
  if(mine&&mine.status==='disabled'){
   APP.status='disabled';APP.approved=false;APP.profile=mine;clearSubscriptions();
   APP.loading=false;APP.loadingWorkspace=false;render()
  }
 }
}
let liveOccurrenceQueued=false;
function queueLiveOccurrences(){if(liveOccurrenceQueued||!APP.generationStarted||APP.loadingWorkspace||APP.workspaceReadError||APP.sourceServerReady.size<APP.expectedReads||!APP.approved||APP.readOnlyPreview)return;liveOccurrenceQueued=true;const uid=APP.user?.uid,version=APP.authVersion,workspaceVersion=APP.workspaceVersion;setTimeout(()=>{liveOccurrenceQueued=false;if(APP.workspaceVersion!==workspaceVersion||APP.user?.uid!==uid||APP.authVersion!==version||!APP.approved||APP.loadingWorkspace||APP.workspaceReadError||APP.sourceServerReady.size<APP.expectedReads)return;const n=generateDue();if(n)persist().catch(reportBackgroundSyncFailure);},0)}
function noteReadReady(name){
 APP.readyReadSet||=new Set();
 if(!APP.readyReadSet.has(name)){APP.readyReadSet.add(name);APP.readyReads=APP.readyReadSet.size}
 if(APP.readsReady&&APP.readyReads>=APP.expectedReads){
  const wasLoading=APP.loadingWorkspace;APP.loadingWorkspace=false;
  if(wasLoading&&!APP.workspaceReadError)APP.syncError='';
  if(wasLoading){reconcilePendingTaskPaths();render()}
  if(!APP.generationStarted&&!APP.workspaceReadError&&APP.sourceServerReady.size===APP.expectedReads){
   APP.generationStarted=true;const n=generateDue();
   if(n||pendingOps.size)persist().catch(reportBackgroundSyncFailure)
  }
 }
}
function taskQueries(collectionName){const col=collection(db,collectionName),uid=APP.user.uid;if(isAdmin()){listenQuery('tasks',collectionName+'-team',query(col,where('visibility','==','team')),collectionName);if(isAdmin())listenQuery('tasks',collectionName+'-private',query(col,where('visibility','==',isSystemOwner()?'owner_private':'manager_private'),where('assigneeUid','==',uid)),collectionName)}else{listenQuery('tasks',collectionName+'-assigned',query(col,where('visibility','==','team'),where('assigneeUid','==',uid)),collectionName);listenQuery('tasks',collectionName+'-created',query(col,where('visibility','==','team'),where('createdByUid','==',uid)),collectionName)}}
function toFirestore(key,value){const {id,...x}=value,p={...x};if(key==='users'){p.uid=id;p.projectIds=p.projects||[];delete p.projects;p.status=p.active?'active':'disabled';delete p.active}
 if(key==='requests'){p.uid=id;p.status=p.status||'pending';p.createdAt=p.createdAt||serverTimestamp();delete p.date}
 if(key==='tasks'||key==='instances'){p.assigneeUid=p.assignee||p.assigneeUid;p.createdByUid=p.createdBy||p.createdByUid;delete p.assignee;delete p.createdBy;if(key==='tasks'&&!isProjectControlsManager()&&!isSystemOwner())delete p.weight;if(!p.visibility)p.visibility='team'}
 if(key==='recurrences'){p.assigneeUid=p.assignee||p.assigneeUid;p.createdByUid=p.createdBy||p.createdByUid;delete p.assignee;delete p.createdBy;if(!isProjectControlsManager()&&!isSystemOwner())delete p.weight;if(!p.visibility)p.visibility='team'}
 if(key==='evaluations'){p.assigneeUid=p.assignee||p.assigneeUid;delete p.assignee}
 if(key==='events'){p.actorUid=p.actorUid||APP.user?.uid;p.by=p.by||actorName(APP.user?.uid);p.at=serverTimestamp()}
 return p}
function reportBackgroundSyncFailure(err){
 APP.syncError=err?.message||'ذخیره در Firebase انجام نشد';
 persistPendingOps();
 console.warn('PCH pending writes need attention; Firestore rejected a write',
  err?.failures?.map(f=>({path:`${f.op.cname}/${f.op.id}`,type:f.op.type,code:f.error?.code,message:f.error?.message}))||err);
 render();
}
function showSyncFailure(err){
 reportBackgroundSyncFailure(err);
 const count=pendingOps.size;
 // Do not obscure page content with a wall of internal Firebase errors.
 toast(`ذخیره آنلاین ناموفق: ${lastWriteFailures[0]?.collection||'Firestore'} (${lastWriteFailures[0]?.code||'خطای نامشخص'}). ${num(count)} تغییر محفوظ است؛ گزارش خطا در «بیشتر».`,true);
}

function syncStatusPill(){const text=!navigator.onLine?'بدون اینترنت':APP.syncError?'ذخیره ناموفق · تلاش دوباره':APP.pendingWrites?'در حال ذخیره':APP.loadingWorkspace||APP.sourceServerReady?.size<APP.expectedReads?'در انتظار اتصال سرور':'همگام';const cls=!navigator.onLine||APP.syncError?'sync-bad':APP.pendingWrites||APP.loadingWorkspace||APP.sourceServerReady?.size<APP.expectedReads?'sync-wait':'sync-ok';return `<button type="button" class="sync-status ${cls}" ${APP.syncError?'data-action="retry-sync"':''} role="status" aria-live="polite" title="${esc(APP.syncError||text)}"><i></i><span>${text}</span></button>`}
const adminNav=[['dashboard','grid','نمای کلی'],['mine','lock','کارهای من'],['projects','briefcase','پروژه‌ها'],['tasks','tasks','وظایف تیم'],['recurring','refresh','تعهدات دوره‌ای'],['performance','chart','ارزیابی عملکرد'],['users','users','کاربران و درخواست‌ها'],['panels','layers','پنل‌ها'],['reports','file','گزارش‌گیری'],['more','dots','بیشتر']];
const adminPages={systemLog:'لاگ سیستم',dashboard:'نمای کلی',mine:'کارهای شخصی من',projects:'پروژه‌ها',tasks:'وظایف تیم',recurring:'تعهدات دوره‌ای',performance:'ارزیابی عملکرد',users:'کاربران و درخواست‌ها',panels:'پنل‌ها',reports:'گزارش‌گیری',backup:'پشتیبان‌گیری',more:'بیشتر'};
const roleNav=[['home','grid','خانه'],['tasks','tasks','کارهای من'],['recurring','refresh','کارهای تکراری'],['profile','user','حساب کاربری'],['more','dots','بیشتر']];
function sidebar(){let isRole=!!U.preview,list=isRole?(isStaffSupervisor()?[...roleNav.slice(0,2),['team','users','نیروهای من'],...roleNav.slice(2)]:roleNav):(isSystemOwner()?[...adminNav.slice(0,-1),['backup','download','پشتیبان‌گیری'],adminNav.at(-1)]:adminNav),sel=isRole?U.roleTab:U.page;
 const adminTitle=isSystemOwner()?'ادمین سیستم':'مدیر کنترل پروژه';const displayName=actorName(APP.user?.uid);
 return `<aside class="sidebar ${U.mobileNav?'open':''}"><div class="brand"><img class="brand-logo-img" src="./pch-logo.png" alt="Project Controls Hub"><div><div class="brand-title">Project Controls Hub <small>PCH</small></div><div class="brand-sub">مرکز مدیریت کنترل پروژه</div></div></div><div class="nav-label">${isRole?'پنل کاربری':adminTitle}</div><div class="nav-list">${list.map(([k,ic,txt])=>`<button class="nav-item ${sel===k?'active':''}" data-nav="${k}">${icon(ic,18)}<span>${txt}</span>${!isRole&&k==='users'&&D.requests.length?`<span class="nav-badge">${num(D.requests.length)}</span>`:navBadge(k)}</button>`).join('')}</div><div class="side-bottom"><div class="side-profile">${avatar(isRole?actorName(U.actor):displayName)}<div><strong>${isRole?esc(actorName(U.actor)):esc(displayName)}</strong><small>${isRole?roles[U.preview]:adminTitle}</small></div></div>${B('خروج از حساب','sign-out','sm')}</div></aside>`}

function topbar(){const mode=readPalette()==='classic'?readTheme():'dark',nextMode=mode==='dark'?'light':'dark';return `<header class="topbar"><div class="pch-header-brand"><img class="header-logo" src="./pch-logo.png" alt="Project Controls Hub"><div class="pch-header-copy"><strong>Project Controls Hub</strong><small>مرکز مدیریت کنترل پروژه</small></div></div><div class="top-actions">${APP.role==='systemOwner'&&!APP.readOnlyPreview?B(ownerOperational()?'پنل مالک سیستم':'پنل سرپرست','switch-workspace','sm'):''}<button type="button" class="theme-switch" data-action="toggle-theme-mode" aria-label="تغییر به حالت ${nextMode==='dark'?'تیره':'روشن'}" title="تغییر به حالت ${nextMode==='dark'?'تیره':'روشن'}">${icon(nextMode==='dark'?'moon':'sun',16)}<span>${nextMode==='dark'?'تیره':'روشن'}</span></button>${B('خروج','sign-out','sm')}</div></header>`}
function myActionTask(t){return !managerTask(t)&&t.assignee===APP.user?.uid&&t.status!=='done'&&(t.createdBy!==APP.user.uid||t.reviewState==='returned')}
function routedTaskReview(t){if(!isReviewPending(t)||!canReviewTask(t))return false;if(!isAdmin())return true;const reviewer=proj(t.projectId)?.reviewSupervisorUid;const u=person(reviewer);return !reviewer||reviewer===t.assignee||!u?.active||u.role!=='supervisor'||!(u.projects||[]).includes(t.projectId)}
function routedRecurrenceReview(r){return canReviewRecurrence(r)&&(isStaffSupervisor()||!recurrenceSupervisor(r)||userRole(r.assignee)==='supervisor')}
function navActionCount(key){if(APP.readOnlyPreview||!APP.approved)return 0;if(key==='performance'&&isAdmin())return monthlyReviewReminder().people.length;if(key==='recurring')return recurrenceReviewQueue().length;if(key==='team'&&isStaffSupervisor())return reviewQueue().length;if(key==='tasks')return isAdmin()?reviewQueue().length:D.tasks.filter(myActionTask).length;if(key==='more'&&isAdmin())return D.requests.filter(r=>r.status==='pending'||!r.status).length+(D.deletionRequests||[]).filter(r=>r.status==='pending').length;return 0}
function navBadge(key){const n=navActionCount(key);return n?`<span class="pch-action-badge" aria-label="${num(n)} مورد نیازمند اقدام">${num(n)}</span>`:''}
function mobileBottomNav(){const isRole=!!U.preview,active=isRole?U.roleTab:U.page;
 const entries=isRole?[
 ['home','home','خانه','nav'],['tasks','tasks','کارهای من','nav'],...(isStaffSupervisor()?[['team','users','نیروهای من','nav']]:[]),['recurring','calendar','تعهدات','nav'],['more','dots','بیشتر','nav']]:[
 ['dashboard','home','خانه','nav'],['tasks','tasks','وظایف','nav'],['recurring','calendar','تعهدات دوره‌ای','nav'],['performance','chart','ارزیابی','nav'],['more','dots','بیشتر','nav']];
 return `<nav class="pch-bottom-nav ${isRole&&!isStaffSupervisor()?'pch-bottom-nav-four':'pch-bottom-nav-five'}" aria-label="نوار اصلی برنامه">${entries.map(([key,ic,name,mode])=>`<button type="button" class="pch-bottom-item ${active===key?'active':''} ${mode==='action'?'bottom-create':''}" ${mode==='action'?'data-action="new-task"':`data-nav="${key}"`} aria-label="${name}" ${active===key?'aria-current="page"':''}>${icon(ic,21)}${navBadge(key)}<span>${name}</span></button>`).join('')}</nav>`;
}
function adminShell(){return `<div class="shell">${sidebar()}${U.mobileNav?'<div class="mobile-overlay" data-action="toggle-menu"></div>':''}<div class="main-shell">${topbar()}<main class="content">${parkedWorkspaceNotice()}${renderAdmin()}</main>${mobileBottomNav()}</div></div>`}
function roleShell(){const back=APP.readOnlyPreview&&['projectControlsManager','systemOwner'].includes(APP.role)?`<div class="manager-return-wrap"><button type="button" class="btn manager-return-btn" data-action="back-admin">${icon('back',16)} بازگشت به پنل مدیریت</button><span class="hint">در حال مشاهده پنل ${roles[U.preview]||'کاربری'}</span></div>`:'';return `<div class="shell">${sidebar()}${U.mobileNav?'<div class="mobile-overlay" data-action="toggle-menu"></div>':''}<div class="main-shell">${topbar()}<main class="content">${back}${parkedWorkspaceNotice()}${renderRole()}</main>${mobileBottomNav()}</div></div>`}
const heading=(title,subtitle,actions='')=>`<div class="page-heading"><div><h1>${title}</h1>${subtitle?`<p>${subtitle}</p>`:''}</div><div class="heading-actions">${actions}</div></div>`;
const stat=(label,value,ic,kind,desc='',scope='')=>`<${scope?'button type="button" data-action="home-stat" data-id="'+scope+'" aria-label="'+esc(label)+' · '+num(value)+'"':'div'} class="kpi ${kind}"><div class="ki">${icon(ic,20)}</div><div class="num">${num(value)}</div><div class="kt">${label}</div><div class="subnote">${desc}</div></${scope?'button':'div'}>`;
function themeChooser(){
 const palette=readPalette(),mode=readTheme();
 const options=[
  ['classic','تم فعلی','سبز کلاسیک، با حالت روشن و تیره'],
  ['navy','مشکی ـ سرمه‌ای','تیره با جزئیات آبی سرمه‌ای'],
  ['gold','مشکی ـ طلایی','تیره با جزئیات طلایی']
 ];
 const cards=options.map(([id,title,desc])=>`<button type="button" data-action="set-palette" data-id="${id}" class="theme-option ${palette===id?'selected':''}" aria-pressed="${palette===id}"><span class="theme-swatch theme-swatch-${id}"><i></i><i></i><i></i></span><span class="theme-option-text"><strong>${title}</strong><small>${desc}</small></span><span class="theme-choice-state">${palette===id?icon('check',18):''}</span></button>`).join('');
 return `<section class="panel theme-settings" aria-label="انتخاب ظاهر برنامه"><div class="panel-title"><h2>ظاهر و تم برنامه</h2><small>انتخاب شما در همین مرورگر ذخیره می‌شود</small></div><div class="theme-options">${cards}</div>${palette==='classic'?`<div class="theme-mode-wrap"><span>حالت نمایش تم فعلی</span><div class="theme-mode-buttons"><button type="button" class="btn ${mode==='light'?'mode-selected':''}" data-action="set-theme-mode" data-id="light" aria-pressed="${mode==='light'}">${icon('sun',15)} روشن</button><button type="button" class="btn ${mode==='dark'?'mode-selected':''}" data-action="set-theme-mode" data-id="dark" aria-pressed="${mode==='dark'}">${icon('moon',15)} تیره</button></div></div>`:''}</section>`;
}
function installAppRow(){return pwaInstalled()?'':`<button class="more-menu-row" data-action="install-app"><span class="more-menu-icon">${icon('download',21)}</span><span class="more-menu-copy"><b>نصب اپلیکیشن</b><small>افزودن برنامه به صفحهٔ اصلی گوشی</small></span>${icon('back',18)}</button>`}
let conflictSelection=null;
function taskConflicts(){return [...pendingOps.values()].filter(op=>op.key==='tasks'&&op.type==='set'&&lastWriteFailures.some(f=>f.collection===op.cname&&f.documentId===op.id&&f.code==='parked-conflict'))}
function relatedConflictOps(op){return [...pendingOps.values()].filter(x=>x.key==='tasks'&&x.cname===op.cname&&x.id===op.id||['evaluations','activityHistory'].includes(x.cname)&&(x.value?.taskId||x.value?.entity)===op.id)}
async function openTaskConflict(key){
 const op=pendingOps.get(key);if(!APP.approved||APP.readOnlyPreview||!op||!taskConflicts().includes(op)||APP.pendingWrites||U.modal||cardHasPendingDraft())return toast('ابتدا ذخیره یا فرم باز را کامل کنید.',true);
 const uid=APP.user.uid,w=APP.workspaceVersion,rev=op.rev;APP.pendingWrites++;
 try{const snap=await getDocFromServer(doc(db,op.cname,op.id));if(APP.user?.uid!==uid||APP.workspaceVersion!==w||pendingOps.get(key)?.rev!==rev)return;
  conflictSelection={key,uid,w,rev,current:snap.exists()?normalizeDocument('tasks',snap):null};pushModal('syncConflict',key);
 }catch(e){toast('دریافت نسخه سرور ناموفق بود؛ تغییر محلی محفوظ است. '+(e.code||''),true)}finally{APP.pendingWrites=Math.max(0,APP.pendingWrites-1);render()}
}
function taskConflictModal(){
 const q=conflictSelection,op=q&&pendingOps.get(q.key);if(!q||q.uid!==APP.user?.uid||q.w!==APP.workspaceVersion||!op||op.rev!==q.rev)return frame('رفع تعارض ذخیره','<div class="modal-body">اطلاعات تغییر کرده است؛ دوباره باز کنید.</div>');
 const local=taskConflictContent(op.value),server=taskConflictContent(q.current),fields=taskConflictFields(local,server);
 const names={title:'عنوان',description:'توضیحات',status:'وضعیت',due:'سررسید',priority:'اولویت',notes:'یادداشت‌ها',blockReason:'دلیل توقف',weight:'وزن',reviewState:'وضعیت بررسی',projectId:'پروژه',assigneeUid:'مسئول',createdByUid:'ارجاع‌دهنده',visibility:'نوع دسترسی'};
 const fmt=(k,v)=>v===undefined||v===null?'—':k==='status'?(statuses[v]||v):k==='due'&&typeof v==='string'?jstr(v):typeof v==='object'?JSON.stringify(v,null,2):String(v);
 return frame('رفع تعارض ذخیره',`<div class="modal-body" dir="rtl"><div class="notice warm">نسخه محلی و اطلاعات فعلی سرور متفاوت‌اند. برای جلوگیری از تغییر ناخواسته وضعیت و ارزیابی، برنامه هیچ‌کدام را خودکار جایگزین نمی‌کند.</div><p><b>${esc(q.current?.title||op.value?.title||op.id)}</b></p>${q.current?'':'<p>فعالیت در سرور موجود نیست.</p>'}${fields.length?fields.map(k=>`<div class="record-box"><b>${esc(names[k]||k)}</b><small>نسخه محلی</small><pre style="white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;direction:rtl">${esc(fmt(k,local?.[k]))}</pre><small>نسخه سرور</small><pre style="white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;direction:rtl">${esc(fmt(k,server?.[k]))}</pre></div>`).join(''):'<p>محتوای قابل مقایسه یکسان است؛ تلاش دوباره را امتحان کنید.</p>'}<p class="hint">با حفظ نسخه سرور، تغییر محلی و عملیات مرتبط در آرشیو همین دستگاه ذخیره می‌شوند؛ سپس در صورت نیاز می‌توانید تغییر موردنظر را از مسیر عادی ویرایش یا ثبت وضعیت انجام دهید. هیچ داده‌ای روی سرور بازنویسی نمی‌شود. فایل بازیابی محرمانه است.</p></div>`,B('دانلود نسخه بازیابی','download-task-conflict','btn')+B('حفظ نسخه سرور و بایگانی محلی','resolve-task-conflict','primary')+B('انصراف','close-modal'));
}
function downloadTaskConflict(){const q=conflictSelection,op=q&&pendingOps.get(q.key);if(!op||q.uid!==APP.user?.uid||q.w!==APP.workspaceVersion||op.rev!==q.rev)return;download('PCH-conflict-'+op.id+'.json',JSON.stringify({version:PCH_RELEASE,server:q.current,pending:relatedConflictOps(op)},null,2),'application/json;charset=utf-8')}
async function resolveTaskConflict(){
 const q=conflictSelection,op=q&&pendingOps.get(q.key);if(!op||q.uid!==APP.user?.uid||q.w!==APP.workspaceVersion||op.rev!==q.rev||APP.pendingWrites||APP.readOnlyPreview||!APP.approved)return;
 if(!confirm('نسخه فعلی سرور حفظ شود و تغییرات محلی این فعالیت و سوابق مرتبط برای بازیابی در این دستگاه بایگانی شوند؟ هیچ اطلاعاتی در Firebase تغییر نمی‌کند.'))return;
 APP.pendingWrites++;try{
  const snap=await getDocFromServer(doc(db,op.cname,op.id)),fresh=snap.exists()?normalizeDocument('tasks',snap):null;
  if(APP.user?.uid!==q.uid||APP.workspaceVersion!==q.w||pendingOps.get(q.key)?.rev!==q.rev)return;
  if(!outboxEqual(fresh,q.current)){conflictSelection={...q,current:fresh};renderModal();return toast('اطلاعات سرور تغییر کرده است؛ اختلاف جدید را بررسی کنید.',true)}
  const related=relatedConflictOps(op),archiveKey=conflictStoreKey();const archive=JSON.parse(localStorage.getItem(archiveKey)||'[]');if(!Array.isArray(archive))throw Error('آرشیو محلی قابل خواندن نیست.');
  archive.push({at:new Date().toISOString(),reason:'User retained server version; local edit recoverable',server:copy(fresh),op:copy(op),related:related.map(copy)});
  const archived=JSON.stringify(archive);localStorage.setItem(archiveKey,archived);if(localStorage.getItem(archiveKey)!==archived)throw Error('تأیید آرشیو انجام نشد.');
  const remaining=new Map(pendingOps);for(const item of related)remaining.delete(pendingOpKey(item.cname,item.id));
  // Archive is durable before changing the queue. If queue persistence fails, leave it intact in memory.
  const previous=pendingOps;pendingOps=remaining;if(!persistPendingOps()){pendingOps=previous;throw Error('ذخیره صف محلی ناموفق بود؛ تغییرات در صف باقی ماندند.')}
  for(const item of related)if(item.key!=='tasks')D[item.key]=applyPendingOverlay(item.key,remoteD[item.key]||[]);
  acceptResolvedTask(op,fresh,remoteD.tasks.find(t=>t.id===op.id)||null);
  lastWriteFailures=lastWriteFailures.filter(f=>!related.some(x=>x.cname===f.collection&&x.id===f.documentId));if(!pendingOps.size&&!APP.workspaceReadError)APP.syncError='';
  conflictSelection=null;closeModal();toast('نسخه سرور حفظ شد؛ تغییر محلی بایگانی شد.');
 }catch(e){toast('رفع تعارض انجام نشد؛ اطلاعات محلی محفوظ است. '+(e.code||e.message),true)}finally{APP.pendingWrites=Math.max(0,APP.pendingWrites-1);render()}
}
function recoverySyncRow(){
 let conflicts=0;try{conflicts=JSON.parse(localStorage.getItem(conflictStoreKey())||'[]').length}catch{}
 if(!pendingOps.size&&!APP.syncError&&!conflicts&&!outboxReadFailed&&!lastDailyStatusFailure)return '';
 const text=pendingOps.size?`${num(pendingOps.size)} تغییر در انتظار ذخیره`:'بررسی اتصال به Firebase';
 return `${taskConflicts().map(op=>`<button class="more-menu-row" data-action="open-task-conflict" data-id="${esc(pendingOpKey(op.cname,op.id))}"><span class="more-menu-icon">${icon('file',20)}</span><span class="more-menu-copy"><b>رفع تعارض ذخیره</b><small>${esc(op.value?.title||syncWriteLabel(op))} · مقایسه نسخه محلی و سرور</small></span>${icon('back',18)}</button>`).join('')}${outboxReadFailed?'<div class="notice warm">خواندن صف محلی ناموفق بود. داده مرورگر را پاک نکنید.</div>':''}${pendingOps.size||APP.syncError?`<button class="more-menu-row" data-action="retry-sync"><span class="more-menu-icon">${icon('refresh',20)}</span><span class="more-menu-copy"><b>تلاش دوباره برای ذخیره آنلاین</b><small>${text}؛ اطلاعات حذف نشده‌اند</small></span>${icon('back',18)}</button>
 <button class="more-menu-row" data-action="export-sync-report"><span class="more-menu-icon">${icon('file',20)}</span><span class="more-menu-copy"><b>دریافت گزارش خطای ذخیره</b><small>مسیر، نوع عملیات و کد خطا؛ بدون رمز عبور</small></span>${icon('back',18)}</button>`:''}
 ${lastDailyStatusFailure&&!pendingOps.size&&!APP.syncError?`<button class="more-menu-row" data-action="export-sync-report"><span class="more-menu-icon">${icon('file',20)}</span><span class="more-menu-copy"><b>دریافت گزارش خطای ذخیره</b><small>خطای ثبت وضعیت؛ بدون رمز عبور</small></span>${icon('back',18)}</button>`:''}
 `;
}
function exportSyncReport(){
 const report={app:'PCH',clientVersion:PCH_RELEASE,firebaseProject:firebaseConfig.projectId,
  role:APP.role||'unknown',workspace:ownerOperational()?'supervisor':isAdmin()?'admin':'staff',generatedAt:new Date().toISOString(),online:navigator.onLine,
  pending:[...pendingOps.values()].map(op=>({collection:op.cname,documentId:op.id,kind:op.type,createOnly:!!op.createOnly,seriesId:op.value?.seriesId||null,status:op.value?.status||null,knownCollections:op.key==='tasks'?knownTaskPaths(op.id):[],hasCreatedBy:typeof op.value?.createdBy==='string'||typeof op.value?.createdByUid==='string',hasAssignee:typeof op.value?.assignee==='string'||typeof op.value?.assigneeUid==='string'})),
  archivedConflictCount:(()=>{try{return JSON.parse(localStorage.getItem(conflictStoreKey())||'[]').length}catch{return 0}})(),
  readError:!!APP.workspaceReadError,failures:lastWriteFailures,dailyStatusFailure:lastDailyStatusFailure,syncError:APP.syncError||null};
 download('pch-sync-diagnostics-'+PCH_RELEASE+'.json',JSON.stringify(report,null,2),'application/json;charset=utf-8');
}
function adminMorePage(){const items=[
 ['duties','file','شرح وظایف کنترل پروژه','مشاهده فهرست کامل سرپرست و کارشناس (فقط خواندنی)'],
 ['projects','briefcase','مدیریت پروژه‌ها','ثبت پروژه و تخصیص نیرو'],
 ['users','users','کاربران و دسترسی‌ها','تأیید درخواست عضویت و تعیین سمت'],
 ['panels','layers','پنل‌ها','کارکردن با محیط سرپرست، ارشد، کارشناس و کارآموز'],
 ['trash','trash','سطل زباله','بازیابی و حذف دائمی وظایف'],
 ['reports','file','گزارش‌گیری','گزارش وضعیت کارکنان و پیش‌نمایش PDF'],
 ...(isSystemOwner()?[['backup','download','پشتیبان‌گیری','دریافت فایل ZIP اطلاعات و سورس']]:[]),
 ['systemLog','file','لاگ سیستم','تاریخچه ثبت و تغییر اطلاعات در سامانه']
 ];return `${heading('بیشتر','سایر امکانات و تنظیمات حساب مدیریتی شما')}<div class="panel more-menu">${items.map(([page,ic,name,desc])=>`<button class="more-menu-row" data-nav="${page}"><span class="more-menu-icon">${icon(ic,21)}</span><span class="more-menu-copy"><b>${name}</b><small>${desc}</small></span>${icon('back',18)}</button>`).join('')}${isSystemOwner()?`<button class="more-menu-row" data-action="owner-scope"><span class="more-menu-icon">${icon('briefcase',21)}</span><span class="more-menu-copy"><b>پروژه‌های پنل سرپرستی من</b><small>تخصیص پروژه به فضای کاری سرپرست</small></span>${icon('back',18)}</button>`:''}${(D.deletionRequests||[]).some(r=>r.status==='pending')?`<button class="more-menu-row" data-action="show-team-tasks"><span class="more-menu-icon">${icon('trash',21)}</span><span class="more-menu-copy"><b>درخواست‌های حذف فعالیت</b><small>${num(D.deletionRequests.filter(r=>r.status==='pending').length)} درخواست منتظر بررسی</small></span>${icon('back',18)}</button>`:''}${guideRow()}${installAppRow()}${recoverySyncRow()}</div>`}
function roleMorePage(){const accessToDutyList=['supervisor','expert'].includes(U.preview);
 return `${heading('بیشتر','')}<div class="panel more-menu"><button class="more-menu-row" data-nav="profile"><span class="more-menu-icon">${icon('user',21)}</span><span class="more-menu-copy"><b>حساب کاربری</b><small>سمت و پروژه‌های قابل دسترس</small></span>${icon('back',18)}</button>${accessToDutyList?`<button class="more-menu-row" data-nav="duties"><span class="more-menu-icon">${icon('file',21)}</span><span class="more-menu-copy"><b>شرح وظایف ${roles[U.preview]}</b><small>فهرست کامل مسئولیت‌ها و تناوب‌ها؛ فقط برای مطالعه</small></span>${icon('back',18)}</button>`:''}${guideRow()}${installAppRow()}${recoverySyncRow()}</div>`}
function dutiesPage(){
 const managerial=isAdmin();const activeRole=managerial?U.dutyRole:(U.preview==='supervisor'?'supervisor':'expert');
 const groups=ROLE_DUTIES[activeRole]||[],count=groups.reduce((n,group)=>n+group[1].length,0);
 return `${heading('شرح وظایف کنترل پروژه','فهرست مرجع، فقط قابل مشاهده؛ برای ثبت وظیفه به بخش «وظایف» مراجعه کنید.')}
 ${managerial?`<div class="duty-role-tabs"><button type="button" data-action="duty-show-supervisor" class="btn ${activeRole==='supervisor'?'primary':''}">وظایف سرپرست</button><button type="button" data-action="duty-show-expert" class="btn ${activeRole==='expert'?'primary':''}">وظایف کارشناس</button></div>`:''}
 <div class="panel duty-directory"><div class="panel-title"><h2>وظایف ${activeRole==='supervisor'?'سرپرست':'کارشناس'} کنترل پروژه</h2><small>${num(count)} شرح وظیفه</small></div>
 ${groups.map(([period,items])=>`<section class="duty-group"><h3>${esc(period)} <span>${num(items.length)} مورد</span></h3><ol>${items.map(title=>`<li>${esc(title)}</li>`).join('')}</ol></section>`).join('')}</div>`
}
function renderAdmin(){if(U.page==='settings'||(U.page==='backup'&&!isSystemOwner()))U.page='dashboard';return ({systemLog:systemLogPage,dashboard:dashboardPage,mine:managerTasksPage,projects:projectsPage,tasks:tasksHubPage,recurring:recurringPage,performance:performancePage,users:usersPage,panels:panelsPage,reports:reportsPage,backup:backupPage,trash:trashPage,more:adminMorePage,guide:guidePage,duties:dutiesPage})[U.page]()}
function adminTasks(){return D.tasks}
function actorTasks(){return D.tasks.filter(t=>canSeeTask(t))}
function dashboardPage(){
 const all=teamTasks(),mine=myManagerTasks(),overdue=all.filter(dueLate).sort((a,b)=>a.due.localeCompare(b.due)),cs=countStatuses(all);
 const stoppedOrOverdue=all.filter(t=>t.status==='blocked'||dueLate(t)).length;
 const bars=D.projects.map(p=>({p,t:all.filter(t=>t.projectId===p.id)})).filter(({t})=>t.length>0);
 const lateRows=U.showAllOverdue?overdue:overdue.slice(0,8);
 return `${heading(isSystemOwner()?'داشبورد ادمین سیستم':'داشبورد مدیر کنترل پروژه','')}${monthlyReminderMarkup()}
 <div class="kpi-grid pch-dash-kpis pch-premium-kpis">
 ${stat('وظایف کارکنان',all.length,'tasks','blue','کل وظایف تیم','all')}
 ${stat('کارهای در حال انجام',cs.doing,'refresh','teal','در حال پیگیری','doing')}
 ${stat('فعالیت‌های منتظر بررسی من',reviewQueue().length,'file','purple','نیازمند بررسی','myreview')}
 ${stat('تعهدات منتظر تأیید من',recurrenceReviewQueue().length,'calendar','amber','نیازمند تأیید','myrecReview')}
 ${stat('کارهای خاتمه‌یافته تیم',all.filter(isReviewApproved).length,'check','green','تأییدشده','approved')}
 ${stat('در انتظار پاسخ دیگران',cs.review,'clock','amber','نیازمند پیگیری','review')}
 ${stat('کارهای متوقف',cs.blocked,'alert','red','متوقف','blocked')}
 ${stat('کارهای تأخیردار',overdue.length,'alert','red','دارای موعد گذشته','late')}
 </div>
 <section class="panel overdue-management"><div class="panel-title"><h2>${icon('clock',18)} کارهای عقب‌افتاده</h2>${pill(num(overdue.length)+' مورد','red')}</div>
 ${overdue.length?`<div class="overdue-list">${lateRows.map(t=>`<article class="overdue-item"><div class="overdue-main"><strong>${esc(t.title)}</strong><span>${esc(projectName(t.projectId))} · مسئول: ${esc(actorName(t.assignee))}</span><small>سررسید: ${taskDueText(t)}</small></div><div class="overdue-meta"><b>${num(taskDelayDays(t,isoToday()))} روز تأخیر</b>${B('جزئیات','task-detail','sm',`data-id="${esc(t.id)}"`)}</div></article>`).join('')}</div>${overdue.length>8?`<button class="btn overdue-toggle" data-action="toggle-overdue">${U.showAllOverdue?'نمایش کمتر':`نمایش همه ${num(overdue.length)} مورد`}</button>`:''}`:empty('کار عقب‌افتاده‌ای وجود ندارد','همه وظایف موعدرسیده انجام شده‌اند یا هنوز به سررسید نرسیده‌اند.')}</section>
 <div class="two-col"><section class="panel"><div class="panel-title"><h2>آخرین فعالیت‌های کارکنان</h2><button class="link-button" data-nav="tasks">نمایش همه</button></div>${all.length?all.slice().sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||''))).slice(0,7).map(taskSummary).join(''):empty('فعالیتی از کارکنان ثبت نشده','برای تعریف فعالیت به بخش «وظایف» مراجعه کن.')}</section><div class="stack"><section class="panel"><div class="panel-title"><h2>وضعیت کارهای تیم</h2></div>${donut(cs,all.length)}</section><section class="panel"><div class="panel-title"><h2>پیشرفت وظایف پروژه‌ها</h2></div>${bars.length?bars.map(o=>`<div class="project-list-item"><div class="row-flex between"><b>${esc(o.p.name)}</b><span class="hint">${num(o.t.filter(t=>t.status==='done').length)} از ${num(o.t.length)} فعالیت</span></div><div class="progress" style="margin-top:8px"><span style="width:${pct(o.t.filter(t=>t.status==='done').length,o.t.length)}%"></span></div></div>`).join(''):empty('پروژه‌ای با فعالیت ثبت‌شده وجود ندارد','با ثبت اولین وظیفه در یک پروژه، پیشرفت آن اینجا نمایش داده می‌شود.')}</section></div></div>
 <section class="panel" style="margin-top:18px"><div class="panel-title"><h2>${icon('lock',18)} کارهای شخصی من</h2><button class="link-button" data-action="show-private-tasks">مشاهده در وظایف</button></div><p class="hint">${num(mine.length)} فعالیت خصوصی · ${num(mine.filter(t=>t.status!=='done').length)} باز · خارج از ارزیابی تیم</p>${mine.length?`<div style="margin-top:14px">${mine.slice().sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||''))).slice(0,4).map(t=>`<div class="task-row"><div class="task-icon blue">${icon('lock',16)}</div><div class="grow"><div class="task-title">${esc(t.title)}</div><div class="task-meta">موعد ${taskDueText(t)} · ${esc(projectName(t.projectId))}</div></div>${pill(reviewStatusLabel(t),isReviewPending(t)?'amber':t.reviewState==='returned'?'red':statusColor[t.status])}</div>`).join('')}</div>`:''}</section>`;
}
function donut(cs,total){const parts=[['done','#15a98c'],['doing','#3973e6'],['review','#ecac43'],['blocked','#e96675'],['todo','#afbac9']];let accum=0,segments=[];for(const [key,c] of parts){const x=total?cs[key]/total*100:0;if(x){segments.push(`${c} ${accum}% ${accum+x}%`);accum+=x}}return `<div class="status-summary"><div class="donut" style="background:${total?`conic-gradient(${segments.join(',')})`:'#e9eef5'}"><div class="donut-core"><strong>${num(total)}</strong><span>فعالیت</span></div></div><div class="legend-stack">${parts.map(([k,c])=>`<div><span style="background:${c}" class="legend-swatch"></span>${statuses[k]} <b>${num(cs[k])}</b></div>`).join('')}</div></div>`}
function taskSummary(t){return `<div class="task-row"><div class="task-icon ${t.status==='blocked'?'red':'blue'}">${icon('tasks',16)}</div><div class="grow"><div class="task-title">${esc(t.title)}</div><div class="task-meta">${esc(actorName(t.assignee))} · ${esc(projectName(t.projectId))} · موعد ${taskDueText(t)}</div></div>${pill(reviewStatusLabel(t),isReviewPending(t)?'amber':t.reviewState==='returned'?'red':statusColor[t.status])}</div>`}
function projectsPage(){return `${heading('پروژه‌ها','تعریف پروژه و استفاده از آن هنگام ثبت وظایف',B(icon('plus',15)+' پروژه جدید','new-project','primary'))}${D.projects.length?`<div class="section-tiles compact-project-grid">${D.projects.map(p=>{const people=D.users.filter(u=>u.projects.includes(p.id)),sup=p.reviewSupervisorUid?actorName(p.reviewSupervisorUid):'تعریف نشده';return `<div class="project-card compact-project-card"><div class="project-head compact"><div class="project-main"><div class="project-mini-icon">${icon('briefcase',20)}</div><div><h3>${esc(p.name)}</h3><p>${esc(p.code||'بدون کد')} · ${esc(p.location||'مکان نامشخص')}</p></div></div>${people.length?`<span class="tag gray compact-project-tag">${num(people.length)} کاربر</span>`:''}</div><div class="compact-project-meta"><span class="hint">سرپرست بررسی: ${esc(sup)}</span></div><div class="compact-project-actions"><button class="btn sm" data-action="show-project-tasks" data-id="${p.id}">وظایف پروژه</button><div class="row-flex compact-project-buttons"><button class="btn sm" data-action="edit-project" data-id="${p.id}">${icon('edit',14)} ویرایش</button><button class="btn sm danger" data-action="delete-project" data-id="${p.id}" title="حذف پروژه">${icon('trash',14)}</button></div></div></div>`}).join('')}</div>`:empty('هنوز پروژه‌ای وجود ندارد','ثبت فعالیت بدون پروژه هم امکان‌پذیر است.','new-project','افزودن پروژه')}`}
// V23 task command center: view state is intentionally not persisted.
let taskTrashRecords=[];
const taskDraftKey=t=>String(t?.id||'');
function taskPriorityRank(t){if(dueLate(t))return 0;return ({blocked:1,review:1,doing:2,todo:3,done:4})[t.status]??5}
function taskDefaultSort(a,b){return taskPriorityRank(a)-taskPriorityRank(b)||String(a.due||'').localeCompare(String(b.due||''))||String(a.title||'').localeCompare(String(b.title||''))}
const homeScopeLabels={all:'کل وظایف',review:'در انتظار تأیید یا پاسخ دیگران',done:'خاتمه‌یافته',approved:'تأیید و خاتمه‌یافته',blocked:'کارهای متوقف',blockedlate:'متوقف یا تأخیردار',late:'عقب‌افتاده',doing:'در حال انجام',assigned:'ارجاعی به من',self:'کارهای ثبت‌شده خودم',myreview:'نیازمند بررسی من',action:'نیازمند اقدام من'};
function scopeTasks(rows){const key=U.homeFilter;if(!key||key==='all')return rows;return rows.filter(t=>key==='blockedlate'?t.status==='blocked'||dueLate(t):key==='late'?dueLate(t):key==='assigned'?t.createdBy!==APP.user?.uid:key==='self'?t.createdBy===APP.user?.uid:key==='myreview'?isReviewPending(t)&&canReviewTask(t):key==='approved'?isReviewApproved(t):key==='action'?myActionTask(t):t.status===key)}
function homeScopeNotice(rows){return U.homeFilter?`<div class="notice pch-scope-notice"><b>${esc(homeScopeLabels[U.homeFilter]||'فهرست انتخابی')} · ${num(rows.length)} مورد</b>${B('نمایش همه','clear-home-stat','sm')}</div>`:''}
function taskFilteredList(rows,privateView=false){
 let arr=rows.filter(t=>(!U.reviewOnly||privateView||isReviewPending(t))&&(U.filterProject==='all'||t.projectId===U.filterProject)&&(U.filterStatus==='all'||t.status===U.filterStatus)&&(privateView||U.taskPerson==='all'||t.assignee===U.taskPerson)&&(!U.filterText||[t.title,t.description,actorName(t.assignee),projectName(t.projectId)].join(' ').includes(U.filterText)));
 arr=arr.filter(t=>U.taskQuick==='all'||(U.taskQuick==='late'?dueLate(t):t.status===U.taskQuick));
 if(U.taskSort==='new')arr.sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));
 else if(U.taskSort==='due')arr.sort((a,b)=>String(a.due||'').localeCompare(String(b.due||'')));
 else if(U.taskSort==='late')arr.sort((a,b)=>(dueLate(b)?taskDelayDays(b,isoToday()):0)-(dueLate(a)?taskDelayDays(a,isoToday()):0));
 else arr.sort(taskDefaultSort);return arr;
}
function taskStatsBar(all){const figures=[['all','کل وظایف',all.length],['doing','در حال انجام',all.filter(t=>t.status==='doing').length],['late','عقب‌افتاده',all.filter(dueLate).length],['done','خاتمه‌یافته',all.filter(t=>t.status==='done').length]];return `<div class="v23-statbar">${figures.map(([key,name,n])=>`<button type="button" data-action="task-quick" data-id="${key}" class="v23-stat ${U.taskQuick===key?'selected':''}"><b>${num(n)}</b><span>${name}</span></button>`).join('')}</div>`}
function taskFilterPanel(rows,privateView=false){return `<div class="v23-filter-head"><div class="v23-search-wrap">${icon('search',17)}<input id="task-query" class="field" value="${esc(U.filterText)}" placeholder="جستجوی وظیفه، پروژه یا مسئول..." aria-label="جستجوی وظایف"></div>${B(icon('settings',16)+' فیلترها','toggle-task-filter','v23-filter-btn')}</div>${U.taskFilterOpen?`<div class="v23-filter-body"><label>پروژه<select class="field" data-filter="project"><option value="all">تمام پروژه‌ها</option><option value="">بدون پروژه</option>${D.projects.map(p=>`<option value="${esc(p.id)}" ${U.filterProject===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label><label>وضعیت<select class="field" data-filter="status"><option value="all">تمام وضعیت‌ها</option>${Object.entries(statuses).map(([key,val])=>`<option value="${key}" ${U.filterStatus===key?'selected':''}>${esc(val)}</option>`).join('')}</select></label>${!privateView&&isAdmin()&&!U.preview?`<label>مسئول<select class="field" data-task-person><option value="all">تمام کارکنان</option>${D.users.filter(u=>u.active).map(u=>`<option value="${esc(u.id)}" ${U.taskPerson===u.id?'selected':''}>${esc(u.name)}</option>`).join('')}</select></label>`:''}<label>مرتب‌سازی<select class="field" data-task-sort>${[['default','اولویت خودکار'],['new','جدیدترین'],['due','نزدیک‌ترین موعد'],['late','بیشترین تأخیر']].map(([v,l])=>`<option value="${v}" ${U.taskSort===v?'selected':''}>${l}</option>`).join('')}</select></label><label>گروه‌بندی<select class="field" data-task-group>${[['none','بدون گروه‌بندی'],['project','بر اساس پروژه'],['person','بر اساس مسئول'],['status','بر اساس وضعیت']].filter(([v])=>(!privateView&&isAdmin()&&!U.preview)||v!=='person').map(([v,l])=>`<option value="${v}" ${U.taskGroup===v?'selected':''}>${l}</option>`).join('')}</select></label>${B('پاک‌کردن فیلترها','clear-filter','sm')}</div>`:''}`}
function taskGroupName(t,privateView=false){return U.taskGroup==='project'?projectName(t.projectId):U.taskGroup==='person'&&!privateView?actorName(t.assignee):U.taskGroup==='status'?taskStatus(t):'همه'}
function taskCardsMarkup(rows,privateView=false,cardRenderer=t=>taskCommandCard(t,privateView)){if(!rows.length)return empty('وظیفه‌ای با این شرایط وجود ندارد','فیلترها را بررسی کن یا یک فعالیت جدید ثبت کن.');if(U.taskGroup==='none'||(privateView||!!U.preview)&&U.taskGroup==='person')return `<div class="v23-cards">${rows.map(cardRenderer).join('')}</div>`;const keys=[...new Set(rows.map(t=>taskGroupName(t,privateView)))];return keys.map(name=>{const group=rows.filter(t=>taskGroupName(t,privateView)===name),late=group.filter(dueLate).length;return `<details class="v23-group" open><summary><strong>${esc(name)}</strong><span>${num(group.length)} وظیفه${late?' · '+num(late)+' عقب‌افتاده':''}</span></summary><div class="v23-cards">${group.map(cardRenderer).join('')}</div></details>`}).join('')}
function taskRelatedHistory(t){const ids=[t.id,t.restoredFromId].filter(Boolean);return D.events.filter(e=>(ids.includes(e.entity)||ids.includes(e.taskId))&&(!managerTask(t)||e.visibility===t.visibility)&&(isAdmin()||e.kind!=='grade')).slice().sort((a,b)=>String(b.at||'').localeCompare(String(a.at||'')))}
function taskHistoryMessage(t){const states=Object.values(APP.historyStates||{});if(!isAdmin()&&!managerTask(t)&&(t.assignee===APP.user?.uid||t.createdBy===APP.user?.uid)){if(states.includes('error'))return 'بخشی از تاریخچه از سرور دریافت نشد؛ اتصال یا ایندکس‌های تاریخچه را بررسی کنید.';if(states.includes('loading'))return 'در حال دریافت تاریخچه از سرور…';}return 'سابقه‌ای ثبت نشده است.'}
// V25.17: text-only changes, without touching workflow or evaluation.
function ordinaryTaskNote(n){return !!n&&typeof n.text==='string'&&!!n.text.trim()&&!/^(?:دلیل توقف|در انتظار (?:تأیید|تایید) یا پاسخ|بازگشت برای اصلاح|علت بازگشت|ویرایش فعالیت توسط)/.test(n.text.trim())&&!n.system;}
function canModifyTaskNote(t,n){if(!APP.approved||APP.readOnlyPreview||!canSeeTask(t)||!ordinaryTaskNote(n))return false;if(isAdmin())return true;return t.assignee===APP.user?.uid&&!isReviewApproved(t)&&(n.byUid?n.byUid===APP.user.uid:n.by===actorName(APP.user.uid));}
function canModifyTaskDescription(t){return !!t&&APP.approved&&!APP.readOnlyPreview&&canEditTask(t)&&(isAdmin()||(!isReviewPending(t)&&!isReviewApproved(t)));}
function taskTextActions(t,index){return `<div class="pch-note-actions"><button type="button" class="btn sm" data-action="edit-task-text" data-id="${esc(t.id)}" data-note-index="${index}">${icon('edit',14)} ویرایش</button><button type="button" class="btn sm danger" data-action="delete-task-text" data-id="${esc(t.id)}" data-note-index="${index}">${icon('trash',14)} حذف</button></div>`;}
function taskSavedNotesMarkup(t){const notes=(Array.isArray(t.notes)?t.notes:[]).map((n,i)=>({n,i})).filter(({n})=>n&&typeof n.text==='string'&&n.text.trim());if(!notes.length)return '';return `<section class="pch-saved-notes"><b>یادداشت‌های ثبت‌شده (${num(notes.length)})</b>${notes.reverse().map(({n,i})=>`<div class="pch-saved-note"><p>${esc(n.text)}</p><small>${esc(n.by||'کاربر')}${n.date?' · '+esc(jstr(n.date)):''}${n.editedAt?' · ویرایش‌شده':''}</small>${canModifyTaskNote(t,n)?taskTextActions(t,i):''}</div>`).join('')}</section>`;}
function taskDescriptionMarkup(t){const hasDescription=!!String(t.description||'').trim(),hasNotes=(Array.isArray(t.notes)?t.notes:[]).some(n=>typeof n?.text==='string'&&n.text.trim());return `<b>توضیحات</b>${hasDescription?`<p>${esc(t.description)}</p>${canModifyTaskDescription(t)?taskTextActions(t,-1):''}`:hasNotes?'':`<p>توضیحاتی ثبت نشده است.</p>`}${!hasDescription&&canModifyTaskDescription(t)?`<div class="pch-note-actions"><button type="button" class="btn sm" data-action="edit-task-text" data-id="${esc(t.id)}" data-note-index="-1">${icon('plus',14)} افزودن توضیحات اولیه</button></div>`:''}`;}
let taskTextSelection=null;
function beginTaskTextEdit(taskId,index,remove=false){if(cardHasPendingDraft())return toast('ابتدا تغییرات یا یادداشت در حال ثبت را ذخیره کنید.',true);const t=D.tasks.find(x=>x.id===taskId);if(!t||!Number.isInteger(index)||index< -1)return;if(!(index===-1?canModifyTaskDescription(t):canModifyTaskNote(t,t.notes?.[index])))return toast('مجوز تغییر این متن وجود ندارد.',true);const selection={taskId,index,uid:APP.user.uid,updatedAt:t.updatedAt,original:index===-1?String(t.description||''):copy(t.notes[index])};if(remove){if(!confirm(index===-1?'توضیحات اولیه پاک شود؟':'این یادداشت حذف شود؟'))return;return commitTaskText(selection,'',true);}taskTextSelection=selection;pushModal('taskText',taskId);}
function taskTextModal(){const q=taskTextSelection;if(!q||q.uid!==APP.user?.uid||q.taskId!==U.edit)return '';const title=q.index===-1?'ویرایش توضیحات':'ویرایش یادداشت';return frame(title,`<form id="form-task-text" class="modal-body"><label>متن<textarea name="text" class="field" rows="5" maxlength="1200" required>${esc(q.index===-1?q.original:q.original.text)}</textarea></label><p class="hint">وضعیت، وزن و امتیاز فعالیت تغییر نمی‌کنند.</p></form>`,`<button type="button" class="btn" data-action="close-modal">انصراف</button><button type="submit" form="form-task-text" class="btn primary">ذخیره تغییرات</button>`);}
async function commitTaskText(q,text,remove=false){if(!q)return;const t=D.tasks.find(x=>x.id===q.taskId),uid=q.uid,index=q.index;const allowed=()=>index===-1?canModifyTaskDescription(t):canModifyTaskNote(t,t?.notes?.[index]);if(!t||uid!==APP.user?.uid||!allowed())return toast('مجوز تغییر این متن وجود ندارد.',true);text=String(text||'').trim();if(!remove&&(!text||text.length>1200))return toast('متن معتبر (حداکثر ۱۲۰۰ نویسه) وارد کنید.',true);if(!remove&&index!==-1&&!ordinaryTaskNote({text}))return toast('برای ثبت دلیل وضعیت، از بخش تغییر وضعیت استفاده کنید.',true);if(inlineTaskWrites.has(t.id))return;if(!navigator.onLine)return toast('برای ذخیره به اتصال اینترنت نیاز است.',true);if(String(t.updatedAt||'')!==String(q.updatedAt||''))return toast('فعالیت تغییر کرده است؛ دوباره جزئیات را باز کنید.',true);const ref=doc(db,APP.remotePaths[t.id]||(t.seriesId?'recurrenceInstances':'tasks'),t.id),event=makeActivityEvent(index===-1?'edit':'note',(remove?'حذف ':'ویرایش ')+(index===-1?'توضیحات اولیه':'یادداشت'),t.id,t);const submit=document.querySelector('[form="form-task-text"]');if(submit)submit.disabled=true;inlineTaskWrites.add(t.id);
 try{await writeQueue;if(APP.user?.uid!==uid||!APP.approved||!allowed())throw Error('دسترسی تغییر کرده است.');if([...pendingOps.values()].some(op=>op.key==='tasks'&&op.id===t.id))throw Error('تغییر ذخیره‌نشده قبلی وجود دارد.');let patch;await runTransaction(db,async tx=>{const snap=await tx.get(ref);if(!snap.exists())throw Error('فعالیت حذف شده است.');const current=snap.data();if(String(current.updatedAt||'')!==String(q.updatedAt||'')||current.status!==t.status||current.assigneeUid!==t.assignee)throw Error('فعالیت در دستگاه دیگری تغییر کرده است.');if(index===-1){if(String(current.description||'')!==q.original)throw Error('توضیحات تغییر کرده است.');patch={description:remove?'':text,updatedAt:event.at};}else{const notes=Array.isArray(current.notes)?copy(current.notes):[];const actual=notes[index];if(!actual||actual.text!==q.original.text||actual.by!==q.original.by||actual.date!==q.original.date||actual.byUid!==q.original.byUid||!canModifyTaskNote(t,actual))throw Error('یادداشت تغییر کرده یا قابل ویرایش نیست.');if(remove)notes.splice(index,1);else notes[index]={...actual,text,editedAt:event.at,editedByUid:uid};patch={notes,updatedAt:event.at,...(isReviewPending(t)&&!['systemOwner','projectControlsManager'].includes(APP.role)?{noteEditIndex:index}:{})};}tx.update(ref,patch);tx.set(doc(db,'activityHistory',event.id),toFirestore('events',event));});if(APP.user?.uid!==uid||!APP.approved)return;for(const rows of [D.tasks,remoteD.tasks,...Object.values(APP.sources.tasks||{})]){const row=rows?.find(x=>x.id===t.id);if(row&&(row.updatedAt===q.updatedAt||row.updatedAt===patch.updatedAt))Object.assign(row,copy(patch));}rememberCommittedEvent(event);if(!remove&&U.modal==='taskText'&&U.edit===t.id)closeModal();else if(U.modal==='details'&&U.edit===t.id)renderModal();toast(remove?'متن حذف شد.':'متن ویرایش شد.');render();
 }catch(e){if(APP.user?.uid===uid)toast('ذخیره انجام نشد: '+String(e.message||e),true);}finally{inlineTaskWrites.delete(t.id);if(submit)submit.disabled=false;}}

function taskReasonMarkup(t){const notes=Array.isArray(t.notes)?t.notes:[];const prefix=/^در انتظار (?:تأیید|تایید) یا پاسخ(?: دیگران)?\s*[:：]\s*/;const last=notes.slice().reverse().find(n=>prefix.test(String(n.text||'')));const waiting=last?String(last.text).replace(prefix,''):'';const stop=t.blockReason||String(notes.slice().reverse().find(n=>/^دلیل توقف\s*:/.test(n.text||''))?.text||'').replace(/^دلیل توقف\s*:\s*/,'');return (t.status==='blocked'&&stop?`<div class="v23-stop pch-danger-reason"><b>دلیل توقف:</b> ${esc(stop)}</div>`:'')+(t.status==='review'&&waiting?`<div class="v23-stop pch-danger-reason"><b>دلیل انتظار تأیید یا پاسخ دیگران:</b> ${esc(waiting)}</div>`:'')}
function taskCommandCard(t,privateView=false){const expanded=U.expandedTasks.includes(t.id),late=dueLate(t),delta=late?taskDelayDays(t,isoToday()):0,soon=t.status!=='done'&&taskDeadline(t)>=isoToday()&&projectElapsedDays(t,isoToday(),taskDeadline(t))<=2;const history=taskRelatedHistory(t),last=history[0],canStatus=canWriteTaskStatus(t)&&!isReviewPending(t)&&!isReviewApproved(t),editable=canEditTask(t)&&!isReviewPending(t)&&!isReviewApproved(t),removable=canDeleteTask(t);return `<article class="v23-task ${late?'v23-late':soon?'v23-soon':''}" dir="rtl" data-task-card="${esc(t.id)}"><button class="v23-task-trigger" type="button" data-action="toggle-task-card" data-id="${esc(t.id)}" aria-expanded="${expanded}"><div class="v23-task-main"><strong>${esc(t.title)}</strong><small>${esc(projectName(t.projectId))}${privateView?'':' · '+esc(actorName(t.assignee))}</small></div><div class="v23-task-side">${late?`<span class="v23-delay">${num(delta)} روز تأخیر</span>`:soon?'<span class="v23-near">موعد نزدیک</span>':''}<span class="v23-status ${isReviewPending(t)?'review-pending':t.reviewState==='returned'?'review-returned':esc(t.status)}">${esc(reviewStatusLabel(t))}</span></div></button><button type="button" class="v23-task-bottom pch-task-bottom-toggle" data-action="toggle-task-card" data-id="${esc(t.id)}" aria-expanded="${expanded}"><span>${icon('calendar',14)} ${taskDueText(t)} ${t.seriesId?icon('refresh',13):''}${isReviewPending(t)&&canReviewTask(t)&&reviewAge(t)!==null?` <small class="pch-review-age">· ${num(reviewAge(t))} روز انتظار</small>`:''}</span><span>${expanded?'بستن جزئیات ▲':'جزئیات و عملیات ▼'}</span></button>${expanded?`<div class="v23-expanded"><div class="v23-description">${taskDescriptionMarkup(t)}<small>ارجاع‌دهنده: ${esc(actorName(t.createdBy))} · تاریخ ارجاع: ${jstr(t.createdAt?.slice?.(0,10)||'')} · بررسی‌کننده: ${t.projectId&&proj(t.projectId)?.reviewSupervisorUid&&proj(t.projectId).reviewSupervisorUid!==t.assignee?esc(actorName(proj(t.projectId).reviewSupervisorUid)):'مدیر کنترل پروژه'}</small>${t.seriesId?`<small>نوبت تکراری · ${esc(recurrenceLabel(D.recurrences.find(r=>r.id===t.seriesId)||{frequency:'interval',intervalDays:1}))}</small>`:''}</div>${taskReasonMarkup(t)}${taskSavedNotesMarkup(t)}${isReviewPending(t)?`<p class="hint">این فعالیت برای بررسی و تأیید ارسال شده است.</p>`:''}${t.reviewState==='returned'&&t.returnReason?`<div class="notice warm">علت آخرین بازگشت: ${esc(t.returnReason)}</div>`:''}${t.returnCount?`<p class="hint">تعداد دفعات بازگشت: ${num(t.returnCount)}</p>`:''}${canStatus?`<div class="v23-edit-fields"><label>وضعیت<select class="field" data-inline-field="status" data-id="${esc(t.id)}">${Object.entries(statuses).map(([key,val])=>`<option value="${key}" ${t.status===key?'selected':''}>${val}</option>`).join('')}</select></label><label>یادداشت<textarea class="field" data-inline-field="note" data-id="${esc(t.id)}" rows="2" maxlength="1200" placeholder="یادداشت این نوبت..."></textarea></label></div>${B('ذخیره تغییرات','save-inline-task','primary v23-save',`data-id="${esc(t.id)}"`)}`:''}<details class="v23-history"><summary>تاریخچه فعالیت (${num(history.length)})</summary>${history.length?history.map(e=>`<p><strong>${esc(e.by||'کاربر')}:</strong> ${esc(e.text||'تغییر')} <small>${jstr(tehranMoment(e.at)?.date||'')} · ${esc(tehranMoment(e.at)?.time||'')}</small></p>`).join(''):`<p>${esc(taskHistoryMessage(t))}</p>`}</details><div class="v23-actions">${canReviewTask(t)&&!privateView&&isReviewPending(t)?B(icon('medal',15)+' بررسی و ارزیابی','grade-task','sm primary',`data-id="${esc(t.id)}"`)+B('بازگشت برای اصلاح','return-task','sm danger',`data-id="${esc(t.id)}"`):''}${isAdmin()&&canReviewTask(t)&&!privateView&&isReviewApproved(t)?B('بازنگری ارزیابی','grade-task','sm',`data-id="${esc(t.id)}"`):''}${editable?B(icon('edit',15)+' ویرایش','edit-task','sm',`data-id="${esc(t.id)}"`):''}${removable?B(icon('trash',15)+' حذف','delete-task','sm danger',`data-id="${esc(t.id)}"`):!isAdmin()&&t.assignee===APP.user?.uid?B('درخواست حذف','request-delete-task','sm',`data-id="${esc(t.id)}"`):''}</div></div>`:''}</article>`}
function taskCommandCenter(rows,privateView=false){rows=scopeTasks(rows);const filtered=taskFilteredList(rows,privateView);return `<div class="v23-command" dir="rtl">${homeScopeNotice(rows)}${taskStatsBar(rows)}${taskFilterPanel(rows,privateView)}<div class="v23-count">${num(filtered.length)} ${U.reviewOnly?'وظیفه منتظر بررسی':'وظیفه نمایش داده می‌شود'}</div>${taskCardsMarkup(filtered,privateView)}</div>`}
const inlineTaskWrites=new Set();
async function saveInlineTask(id){
 const t=D.tasks.find(x=>x.id===id);if(!t||!canWriteTaskStatus(t)||isReviewPending(t)||isReviewApproved(t))return toast('تغییر وضعیت یا یادداشت این فعالیت مجاز نیست.',true);
 if(inlineTaskWrites.has(id))return;
 const card=[...document.querySelectorAll('[data-task-card]')].find(el=>el.dataset.taskCard===id);if(!card)return;
 const next=card.querySelector('[data-inline-field="status"]')?.value||t.status,note=card.querySelector('[data-inline-field="note"]')?.value.trim()||'',changed=next!==t.status;
 if(!Object.hasOwn(statuses,next))return toast('وضعیت معتبر نیست.',true);if(!changed&&!note)return toast('تغییری برای ثبت وجود ندارد.');
 let reason='';if(changed&&(next==='blocked'||next==='review')){const answer=prompt(next==='blocked'?'دلیل توقف را وارد کن:':'توضیح بده منتظر تأیید یا پاسخ چه کسی یا چه موضوعی هستی:',next==='blocked'?t.blockReason||'':'');if(answer===null)return;reason=answer.trim();if(!reason)return toast('برای این وضعیت ثبت توضیح الزامی است.',true)}
 const ok=await commitStatusMutation(t,next,{note,reason,kind:'inline-status'});
 if(!ok){const live=[...document.querySelectorAll('[data-task-card]')].find(el=>el.dataset.taskCard===id);if(live){const f=live.querySelector('[data-inline-field="note"]'),st=live.querySelector('[data-inline-field="status"]');if(f)f.value=note;if(st)st.value=next}}
}

function taskRow(t){const e=D.evaluations.find(e=>e.id===t.evalId);return `<tr><td><div class="cell-task"><b>${esc(t.title)}</b>${t.seriesId?pill('دوره‌ای','purple'):''}<small>${esc(t.description||'بدون توضیحات')}</small></div></td><td>${esc(projectName(t.projectId))}</td><td>${esc(actorName(t.assignee))}</td><td>${taskDueText(t)}${dueLate(t)?` ${pill('تأخیر','red')}`:''}</td><td>${pill(reviewStatusLabel(t),isReviewPending(t)?'amber':t.reviewState==='returned'?'red':statusColor[t.status])}</td><td>${e?pill(num(e.score)+' / ۱۰۰','green'):'—'}</td><td><div class="tiny-actions">${B('جزئیات','task-detail','sm',`data-id="${t.id}"`)}${B(icon('edit',14)+' ویرایش','edit-task','sm',`data-id="${t.id}"`)}${B(icon('trash',14)+' حذف','delete-task','sm danger',`data-id="${t.id}"`)}${t.status==='done'?B('ثبت ارزیابی','grade-task','sm primary',`data-id="${t.id}"`):''}</div></td></tr>`}
function deletionRequestsPanel(){
 const pending=(D.deletionRequests||[]).filter(r=>r.status==='pending');
 if(!pending.length)return '';
 return `<section class="panel" style="margin-bottom:18px"><div class="panel-title"><h2>درخواست‌های پاک‌سازی نوبت</h2>${pill(num(pending.length)+' درخواست','amber')}</div>
 <p class="hint">اگر نوبتی در پنل کارمند باقی مانده ولی در فهرست مدیریت دیده نمی‌شود، از اینجا براساس شناسهٔ همان نوبت در سرور بررسی و حذف قطعی می‌شود.</p>
 ${pending.map(r=>`<div class="request-card"><div class="request-details"><div><strong>${esc(r.title||'نوبت بدون عنوان')}</strong><p>${esc(actorName(r.requesterUid))} · ${jstr(r.due)}</p><small class="hint" dir="ltr">${esc(r.taskId)}</small></div></div><div class="row-flex">${B('حذف قطعی نوبت','resolve-deletion-request','sm danger',`data-id="${esc(r.id)}"`)}${B('رد درخواست','reject-deletion-request','sm',`data-id="${esc(r.id)}"`)}</div></div>`).join('')}
 </section>`;
}
async function requestRemovalOfTask(taskId){
 const t=D.tasks.find(x=>x.id===taskId);
 if(!t||!canSeeTask(t)||isAdmin())return toast('درخواست پاک‌سازی این مورد مجاز نیست.',true);
 if(!navigator.onLine)return toast('برای ارسال درخواست حذف به مدیر، اتصال اینترنت لازم است.',true);
 const requestId=`${APP.user.uid}_${t.id}`;
 try{
  const ref=doc(db,'taskDeletionRequests',requestId),prior=await getDocFromServer(ref);
  if(prior.exists())return toast(prior.data().status==='pending'?'درخواست این نوبت قبلاً برای مدیر ارسال شده است.':'این درخواست قبلاً تعیین تکلیف شده است.');
  await setDoc(ref,{taskId:t.id,requesterUid:APP.user.uid,assigneeUid:APP.user.uid,
   title:String(t.title||'').slice(0,130),seriesId:String(t.seriesId||''),occurrenceKey:String(t.occurrenceKey||t.due||''),
   due:String(t.due||''),status:'pending',createdAt:serverTimestamp()});
  toast('درخواست پاک‌سازی به مدیر ارسال شد.');
 }catch(err){toast('درخواست ثبت نشد: '+authMessage(err),true)}
}
async function resolveTaskRemoval(requestId,reject=false){
 if(!isAdmin())return;
 const req=(D.deletionRequests||[]).find(x=>x.id===requestId&&x.status==='pending');
 if(!req)return toast('درخواست دیگر در وضعیت انتظار نیست.',true);
 if(!reject&&!confirm(`نوبت «${req.title}» برای ${actorName(req.requesterUid)} از Firestore حذف قطعی شود؟\nدر صورت وجود دو نسخهٔ قدیمی، هر دو حذف می‌شوند و شناسه مسدود می‌شود.`))return;
 try{
  await runTransaction(db,async tx=>{
   const requestRef=doc(db,'taskDeletionRequests',requestId),taskRef=doc(db,'tasks',req.taskId),instanceRef=doc(db,'recurrenceInstances',req.taskId),deadRef=doc(db,'deletedTasks',req.taskId);
   const recurRef=req.seriesId?doc(db,'recurrences',req.seriesId):null;
   // All reads must precede any transaction writes.
   const requestSnap=await tx.get(requestRef);
   const taskSnap=reject?null:await tx.get(taskRef);
   const instanceSnap=reject?null:await tx.get(instanceRef);
   const deadSnap=reject?null:await tx.get(deadRef);
   const recurSnap=!reject&&recurRef?await tx.get(recurRef):null;
   if(!requestSnap.exists()||requestSnap.data().status!=='pending')return;
   if(!reject){
    for(const snap of [taskSnap,instanceSnap])if(snap?.exists()&&(snap.data().visibility!=='team'||(snap.data().assigneeUid!==req.requesterUid&&snap.data().createdByUid!==req.requesterUid)))throw new Error('مالک یا مسئول این فعالیت با درخواست‌کننده مطابقت ندارد.');
    const existingSource=taskSnap?.exists()?taskSnap:instanceSnap;
    if(existingSource?.exists()){
     const raw=existingSource.data();
     tx.set(doc(db,'taskTrash',req.taskId),{originalId:req.taskId,archivedAt:serverTimestamp(),deletedByUid:APP.user.uid,
      task:raw,collection:taskSnap?.exists()?'tasks':'recurrenceInstances',visibility:raw.visibility,assigneeUid:raw.assigneeUid});
    }
    if(taskSnap?.exists())tx.delete(taskRef);
    if(instanceSnap?.exists())tx.delete(instanceRef);
    if(!deadSnap.exists())tx.set(deadRef,{deleted:true,deletedAt:serverTimestamp()});
    if(recurSnap?.exists()&&recurSnap.data().visibility==='team'&&recurSnap.data().assigneeUid===req.requesterUid&&req.occurrenceKey){
     const excludes=recurSnap.data().excluded||[];
     if(!excludes.includes(req.occurrenceKey))tx.update(recurRef,{excluded:[...excludes,req.occurrenceKey]});
    }
   }
   tx.update(requestRef,{status:reject?'rejected':'resolved',reviewedByUid:APP.user.uid,reviewedAt:serverTimestamp()});
  });
  toast(reject?'درخواست رد شد.':'حذف نوبت روی سرور تأیید شد.');
 }catch(err){toast('پاک‌سازی ناموفق بود: '+authMessage(err),true)}
}
// Firestore-backed recycle bin. Tombstones are immutable, so restored tasks use a fresh ID
// and keep restoredFromId for tracing audit history and existing evaluation references.
const taskTrashSources=new Map();
function refreshTaskTrash(){const byId=new Map();for(const list of taskTrashSources.values())for(const x of list)if(!deletedHere('trash',x.id))byId.set(x.id,x);taskTrashRecords=[...byId.values()].sort((a,b)=>String(b.archivedAt?.seconds||b.archivedAt||'').localeCompare(String(a.archivedAt?.seconds||a.archivedAt||'')));if(isAdmin()&&U.page==='trash')refreshFromFirestore()}
function listenTrash(){if(!isAdmin())return;const roleVisibility=isSystemOwner()?'owner_private':'manager_private';for(const [name,q] of [['team',query(collection(db,'taskTrash'),where('visibility','==','team'))],['private',query(collection(db,'taskTrash'),where('visibility','==',roleVisibility),where('assigneeUid','==',APP.user.uid))]]){const unsub=onSnapshot(q,snap=>{taskTrashSources.set(name,snap.docs.map(d=>({...d.data(),id:d.id})));refreshTaskTrash()},err=>{console.warn('Trash listener failed',err);APP.syncError='خطا در خواندن سطل زباله: '+err.message;render()});APP.subscriptions.push(unsub)}}
async function archiveTask(taskId,quiet=false){
 if(deleting('task',taskId))return false;
 const t=D.tasks.find(v=>v.id===taskId);if(!t||!canDeleteTask(t)){toast('مجوز حذف وجود ندارد.',true);return false}
 if(!navigator.onLine){toast('حذف فقط پس از اتصال و تأیید Firebase انجام می‌شود.',true);return false}
 const token=beginDelete('task',taskId);if(!token)return false;
 const taskRef=doc(db,'tasks',taskId),instanceRef=doc(db,'recurrenceInstances',taskId),marker=doc(db,'deletedTasks',taskId),archive=doc(db,'taskTrash',taskId),recRef=t.seriesId?doc(db,'recurrences',t.seriesId):null;
 if(U.modal&&U.edit===taskId)closeModal();refreshDeleteView();
 if(!quiet)toast('در حال انتقال به سطل زباله؛ منتظر تأیید سرور…');
 try{
  await writeQueue;
  if(!sameDeleteSession(token))throw new Error('نشست کاربری تغییر کرده است.');
  await runTransaction(db,async tx=>{
   if(!sameDeleteSession(token))throw new Error('نشست کاربری تغییر کرده است.');
   // Read independent documents together; archive, marker and deletions still commit atomically.
   const [taskSnap,instanceSnap,dead,recSnap]=await Promise.all([tx.get(taskRef),tx.get(instanceRef),tx.get(marker),recRef?tx.get(recRef):Promise.resolve(null)]);
   const source=taskSnap.exists()?taskSnap:instanceSnap;if(!source.exists())throw new Error('فعالیت روی سرور پیدا نشد.');const raw=source.data();
   tx.set(archive,{originalId:taskId,archivedAt:serverTimestamp(),deletedByUid:token.uid,task:raw,collection:source===taskSnap?'tasks':'recurrenceInstances',visibility:raw.visibility,assigneeUid:raw.assigneeUid});
   if(!dead.exists())tx.set(marker,{deleted:true,deletedAt:serverTimestamp()});if(taskSnap.exists())tx.delete(taskRef);if(instanceSnap.exists())tx.delete(instanceRef);
   if(recSnap?.exists()&&t.occurrenceKey){const excluded=recSnap.data().excluded||[];if(!excluded.includes(t.occurrenceKey))tx.update(recRef,{excluded:[...excluded,t.occurrenceKey]})}
  });
  confirmedDeletes.add(token.key);
  if(sameDeleteSession(token)){
   D.tasks=D.tasks.filter(v=>v.id!==taskId);remoteD.tasks=remoteD.tasks.filter(v=>v.id!==taskId);
   for(const [name,rows] of Object.entries(APP.sources.tasks||{}))APP.sources.tasks[name]=rows.filter(v=>v.id!==taskId);
   for(const [k,op] of [...pendingOps])if(op.id===taskId&&op.key==='tasks')pendingOps.delete(k);persistPendingOps();
   if(!quiet)toast('فعالیت به سطل زباله منتقل شد؛ حذف تأیید شد.');
  }
  return true;
 }catch(err){if(sameDeleteSession(token))toast('حذف تأیید نشد؛ فهرست به‌روزرسانی شد: '+String(err.message||err),true);return false}
 finally{endDelete(token);if(sameDeleteSession(token))refreshDeleteView()}
}
async function restoreTrashItem(itemId){if(!isAdmin()||trashBulkActive()||deleting('trash',itemId)||deletedHere('trash',itemId))return;const entry=taskTrashRecords.find(x=>x.id===itemId);if(!entry||!confirm('این وظیفه از سطل زباله بازیابی شود؟'))return;const newId=id('t');try{await runTransaction(db,async tx=>{const ref=doc(db,'taskTrash',itemId),snap=await tx.get(ref);if(!snap.exists())throw new Error('مورد حذف‌شده یافت نشد.');const raw={...snap.data().task};delete raw.seriesId;delete raw.occurrenceKey;delete raw.materializedByUid;raw.createdByUid=APP.user.uid;raw.restoredFromId=itemId;raw.updatedAt=new Date().toISOString();tx.set(doc(db,'tasks',newId),raw);tx.delete(ref)});toast('فعالیت با شناسه جدید بازیابی شد؛ سوابق قبلی قابل ردیابی هستند.')}catch(err){toast('بازیابی انجام نشد: '+String(err.message||err),true)}}
let trashBulkSession=null;
function trashBulkActive(){return !!trashBulkSession&&sameDeleteSession(trashBulkSession)}
async function purgeTrashToken(itemId,token){
 try{await deleteDoc(doc(db,'taskTrash',itemId));confirmedDeletes.add(token.key);if(sameDeleteSession(token)){taskTrashRecords=taskTrashRecords.filter(x=>x.id!==itemId);for(const [k,rows] of taskTrashSources)taskTrashSources.set(k,rows.filter(x=>x.id!==itemId))}return true}
 catch(err){console.warn('Trash deletion failed',err);return false}
 finally{endDelete(token)}
}
async function purgeTrashItem(id){
 if(!isAdmin()||trashBulkActive()||deleting('trash',id)||deletedHere('trash',id)||!taskTrashRecords.some(x=>x.id===id))return;
 if(!navigator.onLine)return toast('حذف دائمی نیازمند اتصال به Firebase است.',true);
 if(!confirm('این عملیات دائمی است. همه یادداشت‌های ذخیره‌شده در نسخه سطل زباله حذف خواهند شد. ادامه می‌دهی؟'))return;
 const token=beginDelete('trash',id);if(!token)return;refreshDeleteView();toast('در حال تأیید حذف دائمی…');
 const ok=await purgeTrashToken(id,token);if(sameDeleteSession(token)){toast(ok?'حذف دائمی تأیید شد. تاریخچه مدیریتی مستقل حفظ می‌شود.':'حذف دائمی انجام نشد؛ مورد به سطل زباله برگشت.',!ok);refreshDeleteView()}return ok;
}
async function emptyTrash(){
 if(!isAdmin()||trashBulkActive())return false;
 if(!navigator.onLine){toast('برای خالی کردن سطل زباله اتصال اینترنت لازم است.',true);return false}
 const ids=[...new Set(taskTrashRecords.map(x=>x.id))].filter(id=>!deleting('trash',id)&&!deletedHere('trash',id));if(!ids.length)return false;
 if(!confirm(`تمام ${num(ids.length)} مورد موجود در سطل زباله قابل دسترس شما برای همیشه حذف شوند؟ این عملیات قابل بازگشت نیست.`))return false;
 const session={uid:APP.user.uid,version:APP.authVersion};trashBulkSession=session;
 const jobs=ids.map(id=>({id,token:beginDelete('trash',id)})).filter(j=>j.token);let cursor=0,ok=0,failed=0;
 refreshDeleteView();toast('در حال خالی کردن سطل زباله…');
 try{await Promise.all(Array.from({length:Math.min(6,jobs.length)},async()=>{while(cursor<jobs.length){const job=jobs[cursor++];if(!sameDeleteSession(session)||!isAdmin()){endDelete(job.token);failed++;continue}if(await purgeTrashToken(job.id,job.token))ok++;else failed++;}}));}
 finally{if(trashBulkSession===session)trashBulkSession=null;if(sameDeleteSession(session)){toast(`${num(ok)} مورد حذف شد.${failed?' '+num(failed)+' مورد حذف نشد و در سطل زباله باقی ماند.':''}`,failed>0);refreshDeleteView()}}
 return failed===0;
}
function trashPage(){const busy=trashBulkActive(),canEmpty=isAdmin()&&taskTrashRecords.length&&!busy;return `${heading('سطل زباله','بازیابی یا حذف دائمی وظایف حذف‌شده',isAdmin()?B(icon('trash',15)+' خالی کردن سطل زباله','empty-trash','sm danger',canEmpty?'':'disabled'):'')}<div class="panel">${busy?'<div class="notice" role="status">در حال تأیید حذف دائمی موارد در Firebase…</div>':''}${taskTrashRecords.length?taskTrashRecords.map(e=>`<div class="v23-trash-row"><div><strong>${esc(e.task?.title||'فعالیت حذف‌شده')}</strong><p>${esc(projectName(e.task?.projectId||''))} · ${esc(actorName(e.assigneeUid))}</p><small>شناسه قبلی: ${esc(e.id)}</small></div><div class="v23-actions">${B('بازیابی','restore-trash-task','sm primary',`data-id="${esc(e.id)}" ${busy?'disabled':''}`)}${B('حذف دائمی','purge-trash-task','sm danger',`data-id="${esc(e.id)}" ${busy?'disabled':''}`)}</div></div>`).join(''):busy?'':empty('سطل زباله خالی است','پس از حذف فعالیت، نسخه قابل بازیابی آن اینجا نمایش داده می‌شود.')}</div>`}

function taskHubTabs(active){return `<div class="task-hub-tabs" role="group" aria-label="نوع وظایف"><button type="button" data-action="show-team-tasks" class="btn ${active==='team'?'primary':''}" aria-pressed="${active==='team'}">${icon('users',17)} وظایف کارکنان <small>${num(teamTasks().filter(t=>t.status!=='done').length)}</small></button><button type="button" data-action="show-private-tasks" class="btn ${active==='private'?'primary':''}" aria-pressed="${active==='private'}">${icon('lock',17)} وظایف شخصی <small>${num(myManagerTasks().filter(t=>t.status!=='done').length)}</small></button></div>`}
function tasksHubPage(){return U.taskView==='private'?managerTasksPage():tasksPage()}
function tasksPage(){const rows=teamTasks();return `${heading('وظایف','مدیریت و پیگیری کارهای تیم')}${taskHubTabs('team')}<div class="task-view-top"><h2>وظایف کارکنان</h2>${B(icon('plus',15)+' ثبت وظیفه برای کارکنان','new-task','primary')}</div>${U.reviewTab==='all'?deletionRequestsPanel():''}${teamReviewContent(rows)}`}

function managerTasksPage(){const rows=myManagerTasks();return `${heading('وظایف','مدیریت وظایف تیم و کارهای خصوصی خودم')}${taskHubTabs('private')}<div class="task-view-top"><h2>وظایف شخصی من</h2>${B(icon('plus',15)+' ثبت وظیفه شخصی','new-own-task','primary')}</div><p class="v23-private-note">${icon('lock',15)} این وظایف فقط برای حساب خودت قابل مشاهده هستند.</p>${taskCommandCenter(rows,true)}`}
function recurrenceLabel(r){if(r.frequency==='ongoing')return 'ثبت قدیمی (بدون تکرار)';if(r.frequency==='interval')return `هر ${num(r.intervalDays||1)} روز ${r.intervalBasis==='work'?'کاری':'تقویمی'}`;if(r.frequency==='daily')return r.workOnly?'روزانه، به‌جز جمعه':'روزانه، همه روزها';if(r.frequency==='weekly')return `هر ${DW[r.weekday]}`;return r.monthDay==='lastWork'?'آخرین روز کاری هر ماه شمسی':`روز ${toFa(r.monthDay)} هر ماه شمسی`}
function recurrenceSupervisor(r){const uid=proj(r.projectId)?.reviewSupervisorUid;if(!uid||uid===r.assignee||uid===r.createdBy)return '';const u=person(uid);return (uid===APP.user?.uid&&isStaffSupervisor())||(u?.active&&u.role==='supervisor'&&(u.projects||[]).includes(r.projectId))?uid:''}
function canReviewRecurrence(r){return !!r&&r.state==='pending'&&!managerRecurring(r)&&(isSystemOwner()||(r.createdBy!==APP.user?.uid&&r.assignee!==APP.user?.uid))&&(isAdmin()||isStaffSupervisor()&&supervisorProjects().includes(r.projectId)&&recurrenceSupervisor(r)===APP.user?.uid&&canAssignStaff(r.assignee,r.projectId))}
function recurrenceReviewModal(reject=false){const r=D.recurrences.find(x=>x.id===U.edit);if(!canReviewRecurrence(r))return '';return frame(reject?'رد درخواست تعهد':'تأیید درخواست تعهد',`<form id="form-recurrence-review" class="modal-body"><b>${esc(r.title)}</b><p>${esc(projectName(r.projectId))} · ${esc(actorName(r.assignee))}</p><input type="hidden" name="decision" value="${reject?'reject':'approve'}">${reject?field('دلیل رد *',txt('reason','','required maxlength="800"'),true):field('وزن هر نوبت *',sel('weight',workWeightOptions(),'','required'),true)}</form>`,`<button class="btn" data-action="close-modal">انصراف</button><button type="submit" form="form-recurrence-review" class="btn ${reject?'danger':'primary'}">${reject?'رد درخواست':'تأیید و ثبت وزن'}</button>`)}
let recurrenceReviewBusy=false;
async function saveRecurrenceReview(fd){const r=D.recurrences.find(x=>x.id===U.edit),reject=fd.get('decision')==='reject',weight=Number(fd.get('weight')),reason=String(fd.get('reason')||'').trim();if(recurrenceReviewBusy||!canReviewRecurrence(r))return toast('درخواست قابل بررسی نیست.',true);if(reject?!reason||reason.length>800:!allowedWorkWeight(weight))return toast(reject?'دلیل رد الزامی است.':'وزن صحیح از ۱ تا ۱۰ را انتخاب کنید.',true);const uid=APP.user.uid,ref=doc(db,'recurrences',r.id),eventId=id('evt'),patch={state:reject?'rejected':'active',reviewedByUid:uid,reviewedAt:new Date().toISOString(),rejectionReason:reject?reason:'',...(!reject?{weight}:{})};recurrenceReviewBusy=true;const btn=document.querySelector('[form="form-recurrence-review"][type="submit"]');if(btn)btn.disabled=true;try{await writeQueue;if(pendingOps.has(pendingOpKey('recurrences',r.id)))throw Error('تغییر ذخیره‌نشده برای این تعهد وجود دارد.');await runTransaction(db,async tx=>{const snap=await tx.get(ref);if(!snap.exists()||snap.data().state!=='pending')throw Error('درخواست قبلاً تعیین تکلیف شده است.');const current=snap.data();if(current.assigneeUid!==r.assignee||current.createdByUid!==r.createdBy||current.projectId!==r.projectId||!canReviewRecurrence(r))throw Error('اطلاعات درخواست تغییر کرده است.');tx.update(ref,patch);tx.set(doc(db,'activityHistory',eventId),{kind:reject?'review_returned':'review_approved',text:reject?'رد تعهد دوره‌ای: '+reason:'تأیید تعهد دوره‌ای با وزن '+weight,projectId:current.projectId,taskId:r.id,entity:r.id,actorUid:uid,createdByUid:current.createdByUid,assigneeUid:current.assigneeUid,visibility:'team',ownerUid:'',by:actorName(uid),at:patch.reviewedAt})});if(APP.user?.uid!==uid)return;for(const list of [D.recurrences,remoteD.recurrences,...Object.values(APP.sources.recurrences||{})]){const row=list?.find(x=>x.id===r.id);if(row&&row.state==='pending')Object.assign(row,patch)}closeModal();render();if(!reject&&generateDue())persist().catch(showSyncFailure);toast(reject?'درخواست رد شد.':'تعهد با وزن انتخاب‌شده تأیید شد.')}catch(e){if(APP.user?.uid===uid)toast('ثبت نتیجه ناموفق: '+(e.message||e),true)}finally{recurrenceReviewBusy=false;if(btn)btn.disabled=false}}
function visibleRecurrences(){return D.recurrences.filter(r=>isAdmin()||(!managerRecurring(r)&&(r.assignee===U.actor||r.createdBy===U.actor||(isStaffSupervisor()&&supervisorProjects().includes(r.projectId)))))}
function recurringPage(){const rows=visibleRecurrences(),reviewRows=rows.filter(canReviewRecurrence),reviewer=isAdmin()||isStaffSupervisor(),counts={all:rows.length,pending:reviewer?reviewRows.length:rows.filter(r=>r.state==='pending').length,active:rows.filter(r=>r.state==='active').length,paused:rows.filter(r=>r.state==='paused').length};const tab=U.recurrenceTab||'all';let shown=tab==='all'?rows:tab==='pending'?(reviewer?reviewRows:rows.filter(r=>r.state==='pending')):rows.filter(r=>r.state===tab);shown=shown.slice().sort((a,b)=>Number(canReviewRecurrence(b))-Number(canReviewRecurrence(a))||String(a.createdAt||a.start||'').localeCompare(String(b.createdAt||b.start||'')));return `${heading(isAdmin()?'تعهدات دوره‌ای':'کارهای تکراری من','برنامه‌ها و نوبت‌های روزانه، هفتگی و ماهانه؛ با سابقه مستقل هر اجرا',B(icon('plus',15)+(isAdmin()?'تعریف برنامه تکراری':'درخواست برنامه تکراری'),'new-recurring','primary')+(isAdmin()?B(icon('lock',15)+' برنامه خصوصی','new-own-recurring') :''))}<div class="mini-stat-row pch-premium-kpis pch-recurring-kpis">${stat('برنامه فعال',counts.active,'refresh','blue')}${stat(reviewer?'منتظر تأیید من':'در انتظار تأیید',counts.pending,'clock','amber')}${stat('نوبت ثبت‌شده',D.tasks.filter(t=>t.seriesId&&rows.some(r=>r.id===t.seriesId)).length,'tasks','green')}</div>${inboxTabs('recurrence-tab',tab,[['all','همه'],['pending',reviewer?'منتظر تأیید من':'منتظر تأیید'],['active','فعال'],['paused','متوقف']],counts)}${tab!=='pending'?`<div class="panel" style="margin-bottom:18px"><div class="panel-title"><h2>تقویم شمسی تعهدات</h2><div class="month-nav"><button class="btn sm" data-action="calendar-prev">${icon('back',14)} قبل</button><b>${monthLabel(shiftedJMonth(U.calendarOffset).key)}</b><button class="btn sm" data-action="calendar-next">بعد</button><button class="btn sm" data-action="calendar-today">امروز</button></div></div>${renderMonthGrid(rows)}</div>`:''}<div class="panel"><div class="panel-title"><h2>${tab==='pending'&&reviewer?'تعهدات منتظر تأیید من':'برنامه‌های تعریف‌شده'}</h2><small>${num(shown.length)} برنامه</small></div>${shown.length?`<div class="repeat-grid">${shown.map(recurCard).join('')}</div>`:empty('برنامه‌ای در این دسته وجود ندارد')}</div>`}

function calendarAgendaForDay(rows,iso){
 // وظایف عادی و نوبت‌های ایجادشده هر دو در تقویم نشان داده می‌شوند.
 const items=D.tasks.filter(t=>t.due===iso&&canSeeTask(t)).map(t=>({kind:'saved',task:t}));
 for(const r of rows){
  if(!['active','pending'].includes(r.state)||iso<r.start||(r.end&&iso>r.end)||!rShould(r,iso))continue;
  // اگر وثوق یک نوبت را حذف کرده، تقویم آن را دوباره به‌صورت فرضی نمایش ندهد.
  if((r.excluded||[]).includes(iso))continue;
  // اگر برای همین برنامه و تاریخ نوبت ثبت شده، نمایش دوباره ممنوع است.
  if(items.some(a=>a.task?.seriesId===r.id))continue;
  items.push({kind:r.state==='pending'?'pending':'scheduled',recurrence:r});
 }
 return items;
}
function renderMonthGrid(rows){
 const {y,m}=shiftedJMonth(U.calendarOffset),key=`${y}/${pad(m)}`,last=daysInMonth(y,m),today=isoToday(),lead=wd(fromJ(y,m,1));
 const selected=U.calendarSelect&&jyMonth(U.calendarSelect)===key?U.calendarSelect:(jyMonth(today)===key?today:fromJ(y,m,1));
 const ts=Array.from({length:lead},()=>'<div class="month-empty"></div>');
 for(let d=1;d<=last;d++){
  const iso=fromJ(y,m,d),items=calendarAgendaForDay(rows,iso),amount=items.length;
  ts.push(`<button type="button" class="month-cell ${iso===today?'now':''} ${iso===selected?'chosen':''} ${wd(iso)===6?'calendar-holiday':''}" data-action="month-day" data-id="${iso}" aria-label="${jstr(iso)}، ${num(amount)} فعالیت" aria-pressed="${iso===selected}" title="${jstr(iso)} — ${num(amount)} فعالیت"><b>${toFa(d)}</b>${amount?`<div class="month-dot-row">${Array.from({length:Math.min(3,amount)},()=>'<i></i>').join('')}${amount>3?`<small>+${num(amount-3)}</small>`:''}</div>`:''}</button>`)
 }
 const agenda=calendarAgendaForDay(rows,selected);
 const agendaHtml=agenda.map(item=>{
  if(item.kind==='saved'){
   const t=item.task;
   return `<button type="button" class="day-agenda-item day-agenda-link" data-action="task-detail" data-id="${esc(t.id)}"><b>${esc(t.title)}</b><div class="hint">${esc(projectName(t.projectId))} · ${esc(actorName(t.assignee))}</div><div class="calendar-agenda-tags">${pill(taskStatus(t),statusColor[t.status]||'gray')}${pill(t.seriesId?'نوبت تکراری':'فعالیت عادی','blue')}</div></button>`;
  }
  const r=item.recurrence,pending=item.kind==='pending';
  return `<div class="day-agenda-item"><b>${esc(r.title)}</b><div class="hint">${esc(projectName(r.projectId))} · ${esc(actorName(r.assignee))}</div><div class="calendar-agenda-tags">${pill(pending?'در انتظار تأیید برنامه':'برنامه‌ریزی‌شده',pending?'amber':'blue')}${pill(recurrenceLabel(r),'gray')}</div><div class="hint">${pending?'پس از تأیید آقای وثوق، نوبت‌ها طبق برنامه ایجاد می‌شوند.':'این نوبت مربوط به برنامه تکراری است؛ در موعد مقرر به فهرست کارها اضافه می‌شود.'}</div></div>`;
 }).join('');
 return `<div class="month-layout"><div><div class="month-weekdays">${DW.map(x=>`<span>${x}</span>`).join('')}</div><div class="month-days">${ts.join('')}</div></div><div class="day-agenda" aria-live="polite"><div class="calendar-agenda-heading"><b>فعالیت‌های ${jstr(selected)}</b>${pill(num(agenda.length)+' مورد',agenda.length?'blue':'gray')}</div>${agenda.length?agendaHtml:'<div class="hint" style="margin-top:20px">هیچ فعالیت یا نوبت برنامه‌ریزی‌شده‌ای در این تاریخ وجود ندارد.</div>'}</div></div>`
}
function recurCard(r){if(deleting('series',r.id))return `<div class="repeat-card pch-premium-repeat" data-repeat-state="deleting"><h3>${esc(r.title)}</h3><div role="status" class="hint">در حال حذف نوبت‌ها و تأیید سرور…</div></div>`;const count=D.tasks.filter(t=>t.seriesId===r.id).length;return `<div class="repeat-card pch-premium-repeat" data-repeat-state="${esc(r.state)}"><div class="row-flex between pch-repeat-tags">${pill(recurrenceLabel(r),'blue')}${isAdmin()&&managerRecurring(r)?pill('خصوصی مدیر','purple'):''}${pill(r.state==='active'?'فعال':r.state==='pending'?'منتظر تأیید':r.state==='rejected'?'رد شده':'متوقف',r.state==='active'?'green':r.state==='pending'?'amber':r.state==='rejected'?'red':'gray')}</div><div class="pch-repeat-heading"><span class="repeat-card-icon">${icon('refresh',20)}</span><h3>${esc(r.title)}</h3></div><div class="hint">${esc(projectName(r.projectId))} · ${esc(actorName(r.assignee))}</div><div class="hint">شروع ${jstr(r.start)} · ${num(count)} نوبت ثبت‌شده</div>${(isAdmin()||isStaffSupervisor())&&r.state==='active'&&allowedWorkWeight(r.weight)?`<div class="hint">وزن هر نوبت: ${num(r.weight)}</div>`:''}${r.state==='rejected'&&r.rejectionReason?`<div class="pch-danger-reason">دلیل رد: ${esc(r.rejectionReason)}</div>`:''}<div class="repeat-actions">${canReviewRecurrence(r)?B('تأیید','approve-recurring','sm primary',`data-id="${r.id}"`)+B('رد درخواست','reject-recurring','sm danger',`data-id="${r.id}"`):''}${isAdmin()?`${B(icon('edit',13)+' ویرایش','edit-recurring','sm',`data-id="${r.id}"`)}${B('حذف','delete-recurring','sm danger',`data-id="${r.id}"`)}${['active','paused'].includes(r.state)?B(r.state==='active'?'توقف':'فعال‌سازی','toggle-recurring','sm',`data-id="${r.id}"`):''}`:`${r.createdBy===U.actor&&r.state==='pending'?pill('در انتظار بررسی مسئول مربوطه','amber'):''}`}</div></div>`}
const teamFilterOptions={all:'همه',active:'فعال',disabled:'غیرفعال',removed:'حذف‌شده'};
function relativeLastSeen(when){if(!when)return 'هنوز ثبت نشده';const t=Date.parse(when);if(!Number.isFinite(t))return 'هنوز ثبت نشده';const mins=Math.max(0,Math.floor((Date.now()-t)/60000));if(mins<1)return 'لحظاتی پیش';if(mins<60)return `${num(mins)} دقیقه پیش`;const hours=Math.floor(mins/60);if(hours<24)return `${num(hours)} ساعت پیش`;return `${num(Math.floor(hours/24))} روز پیش`}
function memberPresence(u){const item=teamPresence[u.id],stamp=item?.lastSeen;const live=!!u.active&&!u.removed&&item?.online===true&&stamp&&Date.now()-Date.parse(stamp)<125000;return live?'<span class="team-presence team-presence-live"><i></i> آنلاین</span>':`<span class="team-presence"><i></i> آخرین بازدید: ${relativeLastSeen(stamp)}</span>`}
function memberCard(u){const uid=esc(u.id),expanded=U.teamExpanded===u.id,archived=!!u.removed,protectedOwner=isOwnerDirectoryUser(u)||(isSystemOwner()&&u.id===APP.user?.uid),protectedManager=!!u.directoryManager;return `<article class="team-member-card ${archived?'team-member-archived':''}" data-role="${protectedOwner?'systemOwner':esc(u.role)}"><button class="team-member-trigger" type="button" data-action="toggle-member" data-id="${uid}" aria-expanded="${expanded}"><span class="team-member-avatar">${icon('user',21)}</span><span class="team-member-identity"><strong>${esc(u.name||'بدون نام')}</strong><small dir="ltr">${esc(u.email||'')}</small></span><span class="team-member-status">${pill(u.role==='projectControlsManager'?'مدیر کنترل پروژه':roles[u.role]||'نامشخص',roleColor[u.role]||'blue')}<small>${archived?'حذف‌شده':u.active?'فعال':'غیرفعال'}</small></span><span class="team-member-arrow">${icon(expanded?'close':'plus',15)}</span></button><div class="team-member-presence">${memberPresence(u)}</div>${expanded?`<div class="team-member-details"><div class="team-member-projects"><b>پروژه‌های مجاز</b><div>${protectedManager?'<span class="hint">دسترسی مدیریتی به پروژه‌ها</span>':u.projects?.length?u.projects.map(x=>pill(esc(projectName(x)),'gray')).join(' '):'<span class="hint">بدون پروژه</span>'}</div></div>${protectedOwner||protectedManager?`<div class="team-member-actions">
 ${(isSystemOwner()||uid===APP.user?.uid)?B(icon('edit',14)+' ویرایش نام','edit-manager-name','sm',`data-id="${uid}"`):''}
 ${canChangeOwnPassword(u.id)?B(icon('lock',14)+' تغییر رمز عبور','change-own-password','sm primary',`data-id="${uid}"`):''}
 ${protectedManager&&isSystemOwner()&&u.id!==APP.user?.uid?B(icon('lock',14)+' ارسال لینک بازیابی رمز','member-reset-password','sm',`data-id="${uid}"`):''}
 ${protectedManager&&isSystemOwner()?(u.active?B(icon('pause',14)+' لغو دسترسی','revoke-user','sm danger',`data-id="${uid}"`):B(icon('play',14)+' فعال‌سازی مجدد','restore-user','sm primary',`data-id="${uid}"`)):''}
 </div><p class="hint">${protectedManager?'حساب مدیر کنترل پروژه؛ حذف کامل از این بخش مجاز نیست.':'حساب مالک سیستم؛ حذف و لغو دسترسی مجاز نیست.'}</p>`:`<div class="team-member-actions">${!archived?B(icon('edit',14)+' ویرایش','edit-user','sm',`data-id="${uid}"`):''}${!archived?B(icon('lock',14)+' ارسال لینک بازیابی رمز','member-reset-password','sm',`data-id="${uid}"`):''}${archived?B(icon('trash',14)+' حذف از فهرست','purge-removed-user','sm danger',`data-id="${uid}"`)+ '<span class="hint">سوابق فعالیت‌ها حفظ می‌شوند.</span>':u.active?B(icon('pause',14)+' لغو دسترسی','revoke-user','sm',`data-id="${uid}"`):B(icon('play',14)+' فعال‌سازی','restore-user','sm primary',`data-id="${uid}"`)}${!archived?B(icon('trash',14)+' حذف کامل از اپ','remove-user','sm danger',`data-id="${uid}"`):''}</div>`}</div>`:''}</article>`}
let teamPresence={},teamManagerDirectory=[],presenceTimer=null,presenceSubscribed=false;
function setupManagerDirectory(){
 if(!isAdmin())return;
 const unsubscribe=onSnapshot(collection(db,'adminAccess'),snap=>{
   teamManagerDirectory=snap.docs.map(d=>({...d.data(),id:d.id}))
    .filter(a=>a.role==='projectControlsManager'&&String(a.email||'').toLowerCase()===MANAGER_EMAIL);
   if(U.page==='users'&&!U.preview)refreshFromFirestore();
 },err=>console.warn('Manager directory listener unavailable',err?.code||err));
 APP.subscriptions.push(unsubscribe);
}
function directoryMembers(){
 const staff=D.users.slice();
 const existing=new Set(staff.map(x=>x.id));
 for(const manager of teamManagerDirectory){
   if(existing.has(manager.id))continue;
   staff.push({id:manager.id,email:manager.email,name:manager.name||'آقای وثوق',
     role:'projectControlsManager',active:manager.active===true,removed:false,
     projects:[],directoryManager:true});
 }
 if(isAdmin()&&APP.user?.uid){
   const self=staff.find(u=>u.id===APP.user.uid), email=APP.user.email||'';
   if(APP.role==='projectControlsManager'){
     const own={id:APP.user.uid,email,name:self?.name||APP.adminAccess?.name||APP.user.displayName||'آقای وثوق',role:'projectControlsManager',active:true,removed:false,projects:[],directoryManager:true};
     if(self)staff[staff.indexOf(self)]={...self,...own};else staff.push(own);
   }else if(!self)staff.push({id:APP.user.uid,email,name:APP.user.displayName||'مالک سیستم',role:'supervisor',active:true,removed:false,projects:APP.profile?.projects||[]});
 }
 return staff;
}
// Presence writes must be confirmed by Firestore; do not mistake local cache for a successful visit.
let presenceWritePending=false,presenceRetryTimer=null,presenceErrorCode='',presenceErrorNotified='';
function presenceErrorMessage(error){
 const code=String(error?.code||'unknown');
 if(code==='permission-denied')return 'آخرین بازدید ثبت نشد: قوانین دسترسی presence در Firebase را منتشر یا بررسی کن.';
 if(code==='unavailable'||code==='deadline-exceeded')return 'ثبت آخرین بازدید به دلیل قطع ارتباط با Firebase انجام نشد؛ دوباره تلاش می‌شود.';
 return 'خطای ثبت آخرین بازدید در Firebase: '+code;
}
function queuePresenceRetry(){
 if(presenceRetryTimer||!APP.approved)return;
 presenceRetryTimer=setTimeout(()=>{presenceRetryTimer=null;if(APP.approved&&navigator.onLine&&document.visibilityState==='visible')heartbeat(true)},15000);
}
async function heartbeat(online=true){
 if(!APP.approved||!APP.user?.uid||!navigator.onLine||presenceWritePending)return false;
 const uid=APP.user.uid;
 presenceWritePending=true;
 try{
  // Set a server timestamp for each authenticated account. Store no task or profile data here.
  await setDoc(doc(db,'presence',uid),{uid,online:online===true,lastSeen:serverTimestamp()},{merge:true});
  presenceErrorCode='';presenceErrorNotified='';return true;
 }catch(err){
  const code=String(err?.code||'unknown');presenceErrorCode=code;
  console.error('Firebase presence write failed',code,err);
  if(presenceErrorNotified!==code){presenceErrorNotified=code;toast(presenceErrorMessage(err),true)}
  if(online)queuePresenceRetry();
  return false;
 }finally{presenceWritePending=false}
}
function setupPresence(){
 if(presenceTimer){clearInterval(presenceTimer);presenceTimer=null}
 if(presenceRetryTimer){clearTimeout(presenceRetryTimer);presenceRetryTimer=null}
 heartbeat(true);
 presenceTimer=setInterval(()=>{
  if(document.visibilityState==='visible'&&APP.approved)heartbeat(true);
  // Presence age is time-based; update manager directory even without a new snapshot.
  if(isAdmin()&&U.page==='users'&&!U.preview)refreshFromFirestore();
 },45000);
 if(isAdmin()){
  const stop=onSnapshot(collection(db,'presence'),{includeMetadataChanges:true},snap=>{
   // A cache-only read is provisional; do not claim that absence means no server record.
   if(snap.metadata.fromCache)return;
   teamPresence=Object.fromEntries(snap.docs.map(d=>{
    const v=d.data(),stamp=v.lastSeen?.toDate?v.lastSeen.toDate().toISOString():null;
    return[d.id,{online:v.online===true,lastSeen:stamp}];
   }));
   if(U.page==='users'&&!U.preview)refreshFromFirestore();
  },err=>{
   console.error('Firebase presence listener failed',err?.code||err);
   if(presenceErrorNotified!=='listener-'+(err?.code||'')){
    presenceErrorNotified='listener-'+(err?.code||'');toast('خواندن حضور اعضا از Firebase ناموفق بود: '+(err?.code||'خطای اتصال'),true);
   }
  });
  APP.subscriptions.push(stop);
 }
}
function usersPage(){const allMembers=directoryMembers().filter(u=>!(u.removed&&u.directoryHidden===true)),members=allMembers.filter(u=>!u.removed),archived=allMembers.filter(u=>u.removed),filter=U.teamFilter||'all';const shown=allMembers.filter(u=>filter==='all'?!u.removed:filter==='active'?!u.removed&&u.active:filter==='disabled'?!u.removed&&!u.active:!!u.removed);return `${heading('کاربران و درخواست‌ها','مدیریت حساب‌ها، نقش‌ها، پروژه‌ها و وضعیت حضور اعضا')}<div class="panel" style="margin-bottom:18px"><div class="panel-title"><h2>درخواست‌های در انتظار</h2>${pill(num(D.requests.length)+' درخواست','amber')}</div>${D.requests.length?D.requests.map(r=>`<div class="request-card"><div class="request-details">${avatar(r.name)}<div><strong>${esc(r.name)}</strong><p dir="ltr">${esc(r.email)}</p><p>${jstr(r.date)}</p></div></div><div class="row-flex"><button class="btn sm primary" data-action="approve-user" data-id="${r.id}">بررسی و تأیید</button><button class="btn sm danger" data-action="reject-user" data-id="${r.id}">رد</button></div></div>`).join(''):empty('درخواست عضویت جدیدی وجود ندارد')}</div><div class="panel"><div class="panel-title"><h2>افراد تیم</h2>${pill(num(members.length)+' نفر','blue')}</div><div class="team-member-filters">${Object.entries(teamFilterOptions).map(([key,label])=>`<button type="button" class="btn sm ${filter===key?'primary':''}" data-action="filter-team" data-id="${key}">${label}</button>`).join('')}</div><p class="hint" style="margin-bottom:12px">برای مشاهده عملیات، کارت هر نفر را باز کن. آخرین بازدید از زمان فعال‌سازی نسخه جدید ثبت می‌شود.</p>${shown.length?`<div class="team-member-grid">${shown.map(memberCard).join('')}</div>`:empty('عضوی در این دسته وجود ندارد')}</div>`}

function panelsPage(){return `${heading('پنل‌ها','آقای وثوق می‌تواند برای آزمون هر نقش وارد شود. کارکنان فقط فعالیت‌های خودشان را می‌بینند.')}<div class="notice" style="margin-bottom:20px">${icon('lock',17)} شبیه‌ساز پنل‌ها فعال است، ولی هر نقش فقط کارهای ثبت‌شده توسط خودش یا ارجاع‌شده به خودش را می‌بیند؛ نه کار هم‌پروژه‌ای‌ها و نه کارهای خصوصی آقای وثوق.</div><div class="roles-grid">${Object.entries(roles).map(([k,name])=>{const users=D.users.filter(u=>u.active&&u.role===k);return `<div class="role-card"><div class="role-icon">${icon(roleIcon[k],25)}</div><h3>پنل ${name}</h3><p>${k==='supervisor'?'پیگیری فعالیت‌های خود و کارهای ارجاع‌شده':k==='senior'?'انجام کارهای تخصصی و گزارش‌دهی':k==='expert'?'ثبت فعالیت، تغییر وضعیت و ارسال خروجی':'ثبت کارهای آموزشی و گزارش فعالیت'}</p><div class="hint">${num(users.length)} کاربر فعال با این سمت</div><button class="btn primary full" data-action="open-role" data-id="${k}">${icon('eye',15)} ورود و کار با پنل</button></div>`}).join('')}</div>`}
function scoreOf(t){return D.evaluations.find(e=>e.id===t.evalId)||null}
function periodStats(personId,monthKey,projectKey='all'){const all=D.tasks.filter(t=>!managerTask(t)&&personId!==MANAGER_ID&&t.assignee===personId&&t.due&&jyMonth(t.due)===monthKey&&(taskDeadline(t)<=isoToday()||(t.due<=isoToday()&&t.status==='done'))&&(projectKey==='all'||t.projectId===projectKey));const w=t=>{const ev=scoreOf(t);return allowedWorkWeight(ev?.weight)?Number(ev.weight):allowedWorkWeight(t.weight)?Number(t.weight):1};const total=all.filter(t=>!isReviewPending(t)).reduce((a,t)=>a+w(t),0),done=all.filter(t=>isReviewApproved(t)),wDone=done.reduce((a,t)=>a+w(t),0);const graded=done.filter(t=>scoreOf(t));const wg=graded.reduce((a,t)=>a+w(t),0);const quality=wg?graded.reduce((a,t)=>a+scoreOf(t).quality*20*w(t),0)/wg:null;const time=wg?graded.reduce((a,t)=>a+scoreOf(t).timing*w(t),0)/wg:null;const volume=total?pct(wDone,total):null;const activity=quality!==null&&time!==null&&volume!==null?Math.round(quality*.5+time*.3+volume*.2):null;const b=D.monthlyReviews.find(r=>r.id===`${personId}_${monthKey.replace('/','-')}`);const behavior=b?.score??null;const final=activity!==null&&behavior!==null?Math.round(activity*.7+behavior*.3):null;if(b?.locked&&b.snapshot&&projectKey==='all')return {...b.snapshot,locked:true};return {locked:!!b?.locked,count:all.length,done:done.length,total,weightDone:wDone,quality,time,volume,activity,behavior,final}}
function performanceChart(rows,key,title,emptyMessage){const scored=rows.filter(u=>u.stats[key]!=null).slice().sort((a,b)=>b.stats[key]-a.stats[key]||a.name.localeCompare(b.name,'fa'));return `<section class="panel pch-score-chart" data-score-chart="${key}"><div class="panel-title"><h2>${title}</h2></div><div class="v25-axis"><span>۰</span><span>۲۵</span><span>۵۰</span><span>۷۵</span><span>۱۰۰</span></div>${scored.map(u=>`<div class="v25-bar-row"><b dir="auto">${esc(u.name)}</b><div class="v25-track" dir="ltr"><span style="width:${Math.max(0,Math.min(100,u.stats[key]))}%;background:${u.stats[key]>=85?'#299C79':u.stats[key]>=70?'#C9A84E':'#EF786B'}"></span></div><b>${num(u.stats[key])}</b></div>`).join('')||`<p class="hint">${emptyMessage}</p>`}<p class="hint">فقط افراد دارای امتیاز این شاخص نمایش داده می‌شوند.</p></section>`}
function performancePage(){const now=shiftedJMonth(U.monthShift),people=[...D.users].filter(u=>u.active&&u.role in roles&&(U.perfRole==='all'||u.role===U.perfRole));const scoped=people.filter(u=>U.perfProject==='all'||(u.projects||[]).includes(U.perfProject)).map(u=>({...u,stats:periodStats(u.id,now.key,U.perfProject)})).sort((a,b)=>(b.stats.final??b.stats.activity??-1)-(a.stats.final??a.stats.activity??-1)||a.name.localeCompare(b.name,'fa'));return `${heading('ارزیابی عملکرد تیم','ارزیابی فقط کارکنان؛ مدیر کنترل پروژه و کارهای شخصی ایشان مستثنا هستند',B(icon('tasks',15)+' وظایف منتظر بررسی','go-reviews'))}${monthlyReminderMarkup()}<div class="panel" style="margin-bottom:18px"><div class="toolbar"><div class="month-nav">${B('ماه قبل','perf-prev','sm')}<b>${monthLabel(now.key)}</b>${B('ماه بعد','perf-next','sm')}</div><select class="field" data-perf="project"><option value="all">تمام پروژه‌ها</option>${D.projects.map(p=>`<option value="${p.id}" ${U.perfProject===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select><select class="field" data-perf="role"><option value="all">تمام سمت‌ها</option>${Object.entries(roles).map(([k,v])=>`<option value="${k}" ${U.perfRole===k?'selected':''}>${v}</option>`).join('')}</select></div></div><div class="v25-people">${scoped.length===0?empty('کارمند فعالی در این فیلتر نیست'):''}${scoped.map(u=>{const v=u.stats,canManage=u.id!==APP.user.uid||isSystemOwner(),value=x=>x==null?'—':num(x),missing=[v.activity==null?'عملکرد فعالیت‌ها':'',v.behavior==null?'رفتار حرفه‌ای':''].filter(Boolean);return `<article class="panel v25-person pch-score-person" data-score-band="${v.final===null?'none':v.final>=85?'high':v.final>=70?'mid':'low'}"><h2>${esc(u.name)}</h2><p>${esc(roles[u.role]||'')}</p><div class="pch-score-trio">${[['activity','عملکرد فعالیت‌ها'],['behavior','رفتار حرفه‌ای'],['final','امتیاز نهایی']].map(([k,label])=>`<div class="pch-score-cell" data-score-kind="${k}"><strong>${value(v[k])}</strong><small>${label}</small></div>`).join('')}</div><p class="hint">${missing.length?'در انتظار: '+missing.join(' و '):v.locked&&U.perfProject==='all'?'امتیاز نهایی قفل‌شده':'امتیاز نهایی قابل محاسبه'}</p><p>کیفیت: ${value(v.quality==null?null:Math.round(v.quality))} · زمان: ${value(v.time==null?null:Math.round(v.time))} · حجم: ${value(v.volume)}</p><p>تأییدشده: ${num(v.done)} از ${num(v.count)}</p>${B('پرونده عملکرد','person-detail','sm',`data-id="${esc(u.id)}"`)}${canManage?B('رفتار حرفه‌ای ماهانه','monthly-behavior','sm',`data-id="${esc(u.id)}"`):'<p class="hint">ارزیابی توسط مدیر مجاز</p>'}${pill(v.locked?'نهایی':'موقت',v.locked?'green':'amber')}${canManage&&U.perfProject==='all'?(v.locked?B('بازگشایی ماه','month-reopen','sm',`data-id="${esc(u.id)}"`):v.final!==null&&now.key<shiftedJMonth(0).key?B('نهایی‌سازی ماه','month-lock','sm',`data-id="${esc(u.id)}"`):''):''}</article>`}).join('')}</div>${performanceChart(scoped,'activity','مقایسه عملکرد فعالیت‌ها','هنوز عملکرد قابل محاسبه نیست.')}${performanceChart(scoped,'final','مقایسه امتیاز نهایی','هنوز امتیاز نهایی قابل محاسبه نیست.')}`}
function systemLogPage(){if(!isAdmin())return `${heading('لاگ سیستم','')}<div class="panel">${empty('دسترسی مجاز نیست')}</div>`;const rows=D.events.slice().sort((a,b)=>String(b.at||'').localeCompare(String(a.at||''))).slice(0,500);return `${heading('لاگ سیستم','رویدادهای ثبت و تغییر اطلاعات؛ ساعت رسمی ایران (تهران) و به‌روزرسانی زنده',B(icon('refresh',15)+' بروزرسانی','refresh-log','sm'))}<section class="panel"><div class="panel-title"><h2>آخرین رویدادها</h2><small>${num(rows.length)} مورد اخیر</small></div>${rows.length?`<div class="system-log-list">${rows.map(e=>{const moment=tehranMoment(e.at),d=moment?.date||'',tm=moment?.time||'',task=D.tasks.find(t=>t.id===e.entity||t.id===e.taskId),title=task?.title||D.recurrences.find(r=>r.id===e.entity)?.title||'';return `<article class="system-log-row" data-event="${esc(e.kind||'')}"><span class="system-log-icon">${icon(e.kind==='delete'?'trash':e.kind==='new'?'plus':e.kind==='grade'?'chart':'file',17)}</span><div class="system-log-copy"><b>${esc(e.text||'رویداد سامانه')}</b>${title?`<small>${esc(title)}</small>`:''}<small>${esc(e.by||actorName(e.actorUid))} · ${jstr(d)} ${toFa(tm)}</small></div>${pill(e.kind==='new'?'ثبت':e.kind==='edit'?'ویرایش':e.kind==='delete'?'حذف':e.kind==='grade'?'ارزیابی':'رویداد',e.kind==='delete'?'red':e.kind==='new'?'green':'blue')}</article>`}).join('')}</div>`:empty('هنوز رویدادی ثبت نشده','با ثبت یا تغییر فعالیت‌ها، رویدادها اینجا به‌صورت زنده نمایش داده می‌شوند.')}</section>`}
// V25.20: previous-month reminders and managerial reports. Private work never enters staff reports.
// First official evaluation month (Jalali); earlier data are retained but never trigger reminders.
const PCH_REVIEW_START_MONTH='1405/09';
function monthlyReviewReminder(){const current=shiftedJMonth().key,previous=shiftedJMonth(-1).key;if(!isAdmin()||APP.loadingWorkspace||APP.workspaceReadError)return {month:previous,people:[],months:[]};const active=new Map(D.users.filter(u=>u.active&&Object.hasOwn(roles,u.role)&&(u.id!==APP.user?.uid||isSystemOwner())).map(u=>[u.id,u]));const eligible=new Map(),locked=new Set(D.monthlyReviews.filter(r=>r.locked).map(r=>r.assigneeUid+'|'+r.monthKey));function add(uid,month){if(!active.has(uid)||!/^\d{4}\/\d{2}$/.test(month)||month<PCH_REVIEW_START_MONTH||month>=current||locked.has(uid+'|'+month))return;if(!eligible.has(month))eligible.set(month,new Set());eligible.get(month).add(uid)}for(const t of D.tasks)if(!managerTask(t)&&t.due)add(t.assignee,jyMonth(t.due));for(const r of D.monthlyReviews)add(r.assigneeUid,r.monthKey);const months=[...eligible].sort((a,b)=>b[0].localeCompare(a[0])).map(([month,ids])=>({month,people:[...ids].map(id=>active.get(id))}));return {month:months[0]?.month||previous,people:months.flatMap(m=>m.people),months}}
function monthlyReminderMarkup(){const {months}=monthlyReviewReminder();return months.length?`<section class="notice warm pch-month-reminder" role="status"><div><b>ارزیابی ماه‌های گذشته هنوز نهایی نشده است</b>${months.map(({month,people})=>`<div class="pch-reminder-month"><span>${monthLabel(month)} · ${num(people.length)} نفر</span>${B('مشاهده ارزیابی','previous-month-review','sm',`data-id="${month}"`)}</div>`).join('')}</div></section>`:''}
let reportOwner='',reportDraft=null,reportSnapshot=null;
function reportDefaults(){const {y,m}=shiftedJMonth();return {people:['all'],project:'all',kind:'all',status:'all',basis:'due',from:jstr(fromJ(y,m,1)),to:jstr(fromJ(y,m,daysInMonth(y,m))),summary:true,table:true,chart:true,score:true,notes:false,history:false}}
function reportState(){if(reportOwner!==APP.user?.uid||!reportDraft){reportOwner=APP.user?.uid;reportDraft=reportDefaults();reportSnapshot=null}return reportDraft}
const reportStatuses=[['all','همه وضعیت‌ها'],['todo','شروع نشده'],['doing','در حال انجام'],['pending','منتظر بررسی'],['approved','تأیید و خاتمه‌یافته'],['review','در انتظار پاسخ'],['blocked','متوقف'],['returned','برگشت برای اصلاح'],['late','دارای تأخیر']];
const reportFields=[['summary','خلاصه آماری'],['table','ریز فعالیت‌ها'],['chart','نمودار وضعیت'],['score','ارزیابی عملکرد ماهانه'],['notes','توضیحات و یادداشت‌ها / دلایل'],['history','تاریخچه فعالیت‌ها']];
function reportPeople(){return D.users.filter(u=>Object.hasOwn(roles,u.role)&&!u.removed).sort((a,b)=>String(a.name).localeCompare(String(b.name),'fa'))}
function reportSelect(name,options,value){return `<select class="field" name="${name}">${options.map(([k,v])=>`<option value="${esc(k)}" ${value===k?'selected':''}>${esc(v)}</option>`).join('')}</select>`}
function reportsPage(){if(!isAdmin())return '';const f=reportState();return `${heading('گزارش‌گیری مدیریتی','انتخاب کارکنان و وضعیت وظایف؛ خروجی فارسی A4')}
 <section class="panel"><form id="pch-report-form" class="pch-report-form"><div><b>کارکنان (انتخاب یک یا چند نفر)</b><div class="pch-report-people">${[['all','همه کارکنان'],...reportPeople().map(u=>[u.id,u.name+' · '+roles[u.role]])].map(([k,v])=>`<label class="check-option"><input type="checkbox" name="people" value="${esc(k)}" ${f.people.includes(k)?'checked':''}> ${esc(v)}</label>`).join('')}</div></div><div class="form-grid"><label>پروژه${reportSelect('project',[['all','همه پروژه‌ها'],...D.projects.map(p=>[p.id,p.name])],f.project)}</label><label>نوع فعالیت${reportSelect('kind',[['all','همه'],['single','موردی'],['recurring','نوبت تعهد دوره‌ای']],f.kind)}</label><label>وضعیت${reportSelect('status',reportStatuses,f.status)}</label><label>مبنای تاریخ${reportSelect('basis',[['due','سررسید اصلی'],['created','ثبت فعالیت'],['submitted','ارسال برای بررسی'],['all','بدون محدودیت تاریخ']],f.basis)}</label><label>از تاریخ شمسی<input class="field" name="from" value="${esc(f.from)}" placeholder="۱۴۰۵/۰۹/۰۱" inputmode="text"></label><label>تا تاریخ شمسی<input class="field" name="to" value="${esc(f.to)}" placeholder="۱۴۰۵/۰۹/۳۰" inputmode="text"></label></div><div class="pch-report-options"><b>محتویات گزارش</b>${reportFields.map(([k,v])=>`<label class="check-option"><input type="checkbox" name="${k}" ${f[k]?'checked':''}> ${v}</label>`).join('')}</div><p class="hint">وضعیت‌ها در زمان تهیه گزارش هستند؛ تأخیر شاخص جداگانه است. کارهای خصوصی مدیران در گزارش تیم نیستند.</p>${B('پیش‌نمایش گزارش PDF','preview-report','primary full')}</form></section>`}
function captureReportForm(){if(!isAdmin())return;const form=document.querySelector('#pch-report-form');if(!form)return;const f=reportState(),fd=new FormData(form);for(const k of ['project','kind','status','basis','from','to'])f[k]=String(fd.get(k)||'');f.people=fd.getAll('people');for(const [k] of reportFields)f[k]=fd.has(k);}
function reportStatus(t){return isReviewPending(t)?'pending':isReviewApproved(t)?'approved':t.reviewState==='returned'?'returned':t.status}
function reportDate(t,basis){if(basis==='due')return t.due||'';let x=basis==='created'?t.createdAt:t.lastSubmittedAt||t.submittedAt||t.firstSubmittedAt;if(x?.toDate)x=x.toDate().toISOString();if(x?.seconds)x=new Date(x.seconds*1000).toISOString();return typeof x==='string'?x.slice(0,10):''}
function reportRows(f,lo,hi){if(!isAdmin())return [];const ids=new Set(reportPeople().map(u=>u.id));return teamTasks().filter(t=>canSeeTask(t)&&ids.has(t.assignee)&&(f.people.includes('all')||f.people.includes(t.assignee))&&(f.project==='all'||t.projectId===f.project)&&(f.kind==='all'||(f.kind==='recurring'?!!t.seriesId:!t.seriesId))&&(f.status==='all'||(f.status==='late'?dueLate(t):reportStatus(t)===f.status))&&(f.basis==='all'||(reportDate(t,f.basis)>=lo&&reportDate(t,f.basis)<=hi))).sort((a,b)=>actorName(a.assignee).localeCompare(actorName(b.assignee),'fa')||String(a.due||'').localeCompare(String(b.due||'')))}
function reportMonthKeys(lo,hi){const a=jparts(lo),b=jparts(hi),keys=[];let y=a.y,m=a.m;while(y*12+m<=b.y*12+b.m){keys.push(`${y}/${pad(m)}`);if(keys.length>120)break;if(++m===13){m=1;y++}}return keys}
function reportDocument(f,rows,lo,hi){const counts=reportStatuses.filter(([k])=>!['all','late'].includes(k)).map(([k,label])=>({k,label,n:rows.filter(t=>reportStatus(t)===k).length}));const late=rows.filter(dueLate).length,selected=reportPeople().filter(u=>f.people.includes('all')||f.people.includes(u.id)),val=x=>x==null?'—':num(Math.round(x)),text=x=>esc(String(x??'—')),date=x=>x&&/^\d{4}-\d{2}-\d{2}/.test(String(x))?jstr(String(x).slice(0,10)):'—';const tr=(items)=>`<tr>${items.map(x=>`<td>${x}</td>`).join('')}</tr>`;const table=(heads,body)=>`<table><thead><tr>${heads.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`;const range=f.basis==='all'?'بدون محدودیت تاریخ':`${jstr(lo)} تا ${jstr(hi)}`;let html=`<header class="pr-head"><div class="pr-brand">PROJECT CONTROLS HUB</div><h1>گزارش وضعیت فعالیت‌های کارکنان</h1><p>واحد کنترل پروژه · تاریخ تهیه: ${jstr(isoToday())}</p></header><p><b>کارکنان:</b> ${f.people.includes('all')?'همه کارکنان':selected.map(u=>text(u.name)).join('، ')}<br><b>پروژه:</b> ${text(f.project==='all'?'همه پروژه‌ها':projectName(f.project))} · <b>بازه:</b> ${range}<br><b>مبنای تاریخ:</b> ${text(({due:'سررسید',created:'ثبت',submitted:'ارسال بررسی',all:'همه تاریخ‌ها'})[f.basis])} · <b>نوع:</b> ${text(({all:'همه',single:'موردی',recurring:'دوره‌ای'})[f.kind])} · <b>وضعیت:</b> ${text(reportStatuses.find(x=>x[0]===f.status)?.[1])}</p>`;
 if(f.summary)html+=`<div class="pr-kpis">${[['کل فعالیت‌ها',rows.length],...counts.map(c=>[c.label,c.n]),['دارای تأخیر (همپوشان)',late]].map(([k,n])=>`<div><strong>${num(n)}</strong><small>${k}</small></div>`).join('')}</div>`;
 if(f.chart)html+=`<h2>توزیع وضعیت فعالیت‌ها</h2><div class="pr-chart">${counts.map(c=>`<div class="pr-bar"><span>${c.label}</span><i><em style="width:${rows.length?c.n/rows.length*100:0}%"></em></i><b>${num(c.n)}</b></div>`).join('')}</div>`;
 if(f.table)html+=`<h2>ریز فعالیت‌ها (${num(rows.length)} مورد)</h2>`+(rows.length?table(['مسئول / پروژه','عنوان فعالیت','سررسید','وضعیت','وزن / امتیاز'],rows.map(t=>tr([text(actorName(t.assignee))+'<br>'+text(projectName(t.projectId)),text(t.title),date(t.due),text(reviewStatusLabel(t))+(dueLate(t)?' <b class="pr-late">· تأخیر</b>':''),val(t.weight)+' / '+val(taskScore(t))])).join('')):'<p>فعالیتی با این فیلترها یافت نشد.</p>');
 if(f.score){const keys=f.basis==='all'?[shiftedJMonth().key]:reportMonthKeys(lo,hi);html+='<h2>ارزیابی ماهانه</h2><p class="pr-note">امتیازهای ماه کامل بر اساس منطق ارزیابی سامانه‌اند؛ از فیلتر وضعیت/نوع و بازه جزئی تبعیت نمی‌کنند. '+(f.basis==='all'?'فقط ماه جاری نشان داده شده است.':'')+'</p>'+table(['کارمند','ماه','عملکرد','رفتار','نهایی','وضعیت'],selected.flatMap(u=>keys.map(k=>{const v=periodStats(u.id,k,f.project);return tr([text(u.name),monthLabel(k),val(v.activity),val(v.behavior),val(v.final),v.locked?'نهایی':'موقت'])})).join(''));}
 if(f.notes||f.history){html+='<h2>توضیحات و سوابق فعالیت‌ها</h2>';for(const t of rows){const notes=f.notes?[t.description,t.blockReason,t.returnReason,...(t.notes||[]).map(n=>`${n.by||''}: ${n.text||''}`)].filter(Boolean):[];const events=f.history?D.events.filter(e=>(e.taskId||e.entity)===t.id&&e.visibility==='team').map(e=>`${date(e.at)} · ${e.text||e.message||e.kind||''}`):[];if(notes.length||events.length)html+=`<div class="pr-detail"><b>${text(t.title)} · ${text(actorName(t.assignee))}</b>${[...notes,...events].map(n=>`<p>${text(n)}</p>`).join('')}</div>`}}
 return html+'<footer>Project Controls Hub · وضعیت اطلاعات در زمان تهیه گزارش</footer>'}
function previewReport(){captureReportForm();const f=copy(reportState());if(!f.people.length)return toast('حداقل یک نفر را انتخاب کنید.',true);if(!reportFields.some(([k])=>f[k]))return toast('حداقل یک بخش گزارش را انتخاب کنید.',true);const lo=f.basis==='all'?isoToday():jparse(f.from),hi=f.basis==='all'?isoToday():jparse(f.to);if(!lo||!hi||lo>hi)return toast('بازه تاریخ شمسی معتبر نیست.',true);if(f.score&&reportMonthKeys(lo,hi).length>120)return toast('بازه ارزیابی بیش از ۱۲۰ ماه است؛ بازه را کوتاه کنید.',true);if(APP.loadingWorkspace||APP.workspaceReadError)return toast('ابتدا دریافت اطلاعات سرور را کامل کنید.',true);const rows=reportRows(f,lo,hi);const html=reportDocument(f,rows,lo,hi);let pages=[];try{pages=reportPdfPages(html)}catch(e){toast('پیش‌نمایش تصویری آماده نشد؛ از چاپ / PDF متنی استفاده کنید.',true)}reportSnapshot={uid:APP.user.uid,html,count:rows.length,pages};pushModal('reportPreview')}
function reportPreviewModal(){if(!isAdmin()||reportSnapshot?.uid!==APP.user?.uid)return '';const pages=reportSnapshot.pages||[];return frame('پیش‌نمایش گزارش PDF',`<div class="modal-body pch-report-preview"><p class="hint">${num(reportSnapshot.count)} فعالیت · ${pages.length?num(pages.length)+' صفحه A4 · پیش‌نمایش دقیق PDF دانلودی':'پیش‌نمایش محتوای چاپی'}</p>${pages.length?`<div class="pch-pdf-pages">${pages.map((p,i)=>`<img src="${p.url}" alt="صفحه ${num(i+1)} گزارش" loading="lazy">`).join('')}</div>`:`<div class="pch-print-paper" dir="rtl">${reportSnapshot.html}</div>`}</div>`,B('بازگشت','close-modal')+B('چاپ / PDF متنی','print-report','sm')+(pages.length?B('دانلود PDF','download-report-pdf','primary'):''))}
// Offline PDF renderer. Canvas preserves Persian shaping with the device's existing fonts.
// PDF is raster (exactly matches preview). Text-selectable version is available via Print.
function reportPdfPages(html){const body=new DOMParser().parseFromString(html,'text/html').body, W=595,H=842,M=34,R=W-M,B=H-37,scale=2.25,pages=[];let canvas,ctx,y;
 const navy='#173758',ink='#23354b',line='#cbd5e1',muted='#52637a';
 function font(size,bold=false){ctx.font=`${bold?'bold ':''}${size}px Tahoma, Arial, sans-serif`;ctx.direction='rtl';ctx.textBaseline='top'}
 function txt(t,x,yy,size=11,color=ink,bold=false,align='right'){font(size,bold);ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(String(t),x,yy)}
 function rule(x,yy,w,c=line){ctx.fillStyle=c;ctx.fillRect(x,yy,w,.7)}
 function newPage(){if(pages.length>=100)throw Error('گزارش بیش از ۱۰۰ صفحه است؛ فیلتر را محدود کنید.');canvas=document.createElement('canvas');canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale);ctx=canvas.getContext('2d');ctx.scale(canvas.width/W,canvas.height/H);ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);y=30;txt('PROJECT CONTROLS HUB',W/2,y,12,navy,true,'center');rule(M,y+17,R-M,'#b69a58');y+=29;pages.push(canvas)}
 function fit(h){if(y+h>B)newPage()}
 function wrap(text,width,size=11,bold=false){font(size,bold);const res=[];for(const paragraph of String(text??'').split('\n')){let cur='';for(const word of paragraph.split(/\s+/)){if(!word)continue;const next=cur?cur+' '+word:word;if(ctx.measureText(next).width<=width){cur=next;continue}if(cur){res.push(cur);cur=''}if(ctx.measureText(word).width<=width){cur=word;continue}for(const ch of Array.from(word)){if(cur&&ctx.measureText(cur+ch).width>width){res.push(cur);cur=''}cur+=ch}}res.push(cur||'')}return res.length?res:['']}
 function para(text,size=11,bold=false,color=ink,indent=0){const lh=size*1.62;for(const l of wrap(text,R-M-indent,size,bold)){fit(lh);txt(l,R-indent,y,size,color,bold);y+=lh}y+=4}
 function title(text){fit(38);y+=6;txt(text,R,y,13,navy,true);y+=20;rule(M,y,R-M);y+=8}
 function textOf(el){return (el?.innerText||el?.textContent||'').trim()}
 function cellsOf(row){return [...row.children].map(c=>{const clone=c.cloneNode(true);clone.querySelectorAll('br').forEach(b=>b.replaceWith('\n'));return clone.textContent.trim()})}
 function drawTable(el){const heads=cellsOf(el.querySelector('thead tr')),rows=[...el.querySelectorAll('tbody tr')].map(cellsOf);if(!heads.length)return;const widths=heads.length===5?[.23,.28,.14,.2,.15].map(x=>x*(R-M)):heads.map(()=> (R-M)/heads.length);const size=9,lh=14,pad=5;let headerY=-1;
 function rowSlice(lines,from,n,isHead){const height=n*lh+2*pad;let x=R;for(let i=0;i<widths.length;i++){const w=widths[i];x-=w;ctx.fillStyle=isHead?'#e9eef5':'#fff';ctx.fillRect(x,y,w,height);ctx.strokeStyle=line;ctx.lineWidth=.65;ctx.strokeRect(x,y,w,height);for(let j=0;j<n;j++){const v=lines[i][from+j];if(v!==undefined)txt(v,x+w-pad,y+pad+j*lh,size,isHead?navy:ink,isHead)}}y+=height}
 const hlines=heads.map((v,i)=>wrap(v,widths[i]-pad*2,size,true));const hn=Math.max(...hlines.map(l=>l.length));function head(){fit(hn*lh+2*pad+lh+2*pad);rowSlice(hlines,0,hn,true);headerY=pages.length}
 head();for(const row of rows){const lines=widths.map((w,i)=>wrap(row[i]||'',w-pad*2,size));let max=Math.max(...lines.map(x=>x.length)),from=0;while(from<max){if(headerY!==pages.length)head();let n=Math.floor((B-y-2*pad)/lh);if(n<1||(from===0&&max<=Math.floor((B-90)/lh)&&max>n)){newPage();head();n=Math.floor((B-y-2*pad)/lh)}n=Math.min(n,max-from);rowSlice(lines,from,n,false);from+=n;if(from<max){newPage();head()}}}y+=8}
 newPage();for(const el of [...body.children]){const cl=el.classList;
 if(cl.contains('pr-head')){fit(58);txt(textOf(el.querySelector('h1')),W/2,y,17,navy,true,'center');y+=28;txt(textOf(el.querySelector('p')),W/2,y,10,muted,false,'center');y+=22;continue}
 if(cl.contains('pr-kpis')){const items=[...el.children],gap=7,w=(R-M-2*gap)/3,h=54;for(let i=0;i<items.length;i+=3){fit(h+gap);for(let j=0;j<3&&i+j<items.length;j++){let x=R-(j+1)*w-j*gap;ctx.fillStyle='#f5f7fa';ctx.fillRect(x,y,w,h);ctx.strokeStyle=line;ctx.strokeRect(x,y,w,h);txt(textOf(items[i+j].querySelector('strong')),x+w/2,y+6,20,navy,true,'center');const labels=wrap(textOf(items[i+j].querySelector('small')),w-8,9);labels.slice(0,2).forEach((v,k)=>txt(v,x+w/2,y+31+k*12,9,ink,false,'center'))}y+=h+gap}continue}
 if(cl.contains('pr-chart')){const bars=[...el.children];fit(bars.length*20+5);for(const row of bars){fit(20);let label=textOf(row.querySelector('span')),n=textOf(row.querySelector('b')),v=parseFloat(row.querySelector('em')?.style.width)||0;txt(label,R,y,10,ink);const x=M+30,w=R-M-155;ctx.fillStyle='#e5eaf0';ctx.fillRect(x,y+3,w,9);ctx.fillStyle='#315fa7';ctx.fillRect(x+w*(1-v/100),y+3,w*v/100,9);txt(n,M+22,y,10,ink,true);y+=20}continue}
 if(el.tagName==='H2'){title(textOf(el));continue}
 if(el.tagName==='TABLE'){drawTable(el);continue}
 if(cl.contains('pr-detail')){fit(30);para(textOf(el.querySelector('b')),11,true,navy);for(const p of el.querySelectorAll('p'))para(textOf(p),10,false,ink,8);rule(M,y,R-M);y+=7;continue}
 if(el.tagName==='FOOTER')continue;
 const clone=el.cloneNode(true);clone.querySelectorAll('br').forEach(b=>b.replaceWith('\n'));para(clone.textContent.trim(),cl.contains('pr-note')?9:11,false,cl.contains('pr-note')?muted:ink)
 }
 return pages.map((c,i)=>{ctx=c.getContext('2d');txt(`واحد کنترل پروژه  ·  صفحه ${num(i+1)} از ${num(pages.length)}`,W/2,H-25,9,muted,false,'center');rule(M,H-32,R-M,'#b69a58');const url=c.toDataURL('image/jpeg',.9);const bytes=Uint8Array.from(atob(url.split(',')[1]),x=>x.charCodeAt(0));return {url,bytes,width:c.width,height:c.height}})
}
function pchPdfBlob(pages){const enc=new TextEncoder(),parts=[],offsets=[0];let size=0;const add=x=>{let b=typeof x==='string'?enc.encode(x):x;parts.push(b);size+=b.byteLength};const object=(i,items)=>{offsets[i]=size;add(`${i} 0 obj\n`);for(const item of items)add(item);add('\nendobj\n')};add('%PDF-1.4\n');object(1,['<< /Type /Catalog /Pages 2 0 R >>']);object(2,[`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>3+i*3+' 0 R').join(' ')}] >>`]);pages.forEach((p,i)=>{const a=3+i*3,img=a+1,content=a+2;object(a,[`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${img} 0 R >> >> /Contents ${content} 0 R >>`]);object(img,[`<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`,p.bytes,'\nendstream']);const draw='q\n595 0 0 842 0 0 cm\n/Im0 Do\nQ\n';object(content,[`<< /Length ${enc.encode(draw).length} >>\nstream\n${draw}endstream`])});const xref=size;add(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);for(let i=1;i<offsets.length;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');add(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);return new Blob(parts,{type:'application/pdf'})}
function downloadReportPdf(){if(!isAdmin()||reportSnapshot?.uid!==APP.user?.uid||!reportSnapshot.pages?.length)return;const blob=pchPdfBlob(reportSnapshot.pages),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='PCH-report-'+isoToday()+'.pdf';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);toast('فایل PDF دریافت شد.')}

function printReport(){if(!isAdmin()||reportSnapshot?.uid!==APP.user?.uid)return;const w=window.open('','_blank');if(!w)return toast('اجازه باز کردن پنجره چاپ را فعال کنید.',true);const css=document.getElementById('pch-report-print-css')?.textContent||'';w.document.open();w.document.write(`<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>PCH - گزارش وضعیت فعالیت‌ها</title><style>${css}</style></head><body style="margin:0;background:#fff"><div class="pch-print-paper">${reportSnapshot.html}</div><div class="pr-print-controls"><button onclick="window.print()">چاپ / ذخیره به صورت PDF</button></div></body></html>`);w.document.close();w.opener=null;try{w.focus();w.print()}catch{}}
function backupPage(){if(!isSystemOwner())return '';return `${heading('پشتیبان‌گیری سیستم','فقط پنل مالک سیستم')}<section class="panel"><h2>دریافت یک فایل ZIP</h2><p>${PCH_BACKUP_ENDPOINT?'سندهای Firestore، حساب‌های Authentication و سورس برنامه از سرویس مدیریتی تأییدشده.':'اطلاعات مجاز از سرور، سورس نسخه جاری، قوانین و ایندکس‌ها، و تغییرات بازیابی‌نشده این دستگاه.'}</p><div class="notice warm">${PCH_BACKUP_ENDPOINT?'فایل شامل اطلاعات محرمانه و پارامترهای هش است؛ آن را در محل امن نگهداری کنید.':'این فایل پشتیبان قابل دسترسی از اپ است؛ حساب‌های Authentication، نشانگرهای حذف و اطلاعات خصوصی وثوق در آن نیست. برای پشتیبان کامل، ابزار یا سرویس مدیریتی داخل بسته نصب را راه‌اندازی کنید.'}</div>${B(PCH_BACKUP_ENDPOINT?'دریافت پشتیبان کامل ZIP':'دریافت پشتیبان ZIP','backup','primary full')}</section>`}

function settingsPage(){return `${heading('تنظیمات دسترسی','قواعد دسترسی در Firestore Security Rules اعمال می‌شوند و از داخل اپ قابل تغییر نیستند.')}<div class="panel"><div class="notice">${icon('lock',17)} کارمندان فقط داده‌های ایجادشده یا واگذارشده به UID خود را می‌بینند. ارزیابی‌ها فقط برای مدیران مجاز است. کارهای شخصی وثوق فقط برای UID مدیر کنترل پروژه خواندنی‌اند؛ مالک سیستم به آن‌ها دسترسی اپلیکیشنی ندارد.</div><div class="table-wrap"><table class="data-table"><thead><tr><th>قابلیت</th><th>سرپرست</th><th>کارشناس ارشد</th><th>کارشناس</th><th>کارآموز</th><th>مدیران</th></tr></thead><tbody><tr><td>مشاهده کارهای خود/واگذارشده</td><td>بله</td><td>بله</td><td>بله</td><td>بله</td><td>بله</td></tr><tr><td>مشاهده فعالیت‌های همکاران</td><td>خیر</td><td>خیر</td><td>خیر</td><td>خیر</td><td>بله، به‌جز کار شخصی وثوق برای مالک سیستم</td></tr><tr><td>مشاهده امتیاز و ارزیابی</td><td>خیر</td><td>خیر</td><td>خیر</td><td>خیر</td><td>بله</td></tr><tr><td>تغییر سمت و مجوز</td><td>خیر</td><td>خیر</td><td>خیر</td><td>خیر</td><td>بله</td></tr></tbody></table></div><div class="notice">مدیر کنترل پروژه: وزن وظیفه و تأیید عضویت. نقش مدیریتی با ایمیل خودکار فعال نمی‌شود؛ فقط با UID ثبت‌شده در مجموعه adminAccess توسط مالک Firebase.</div></div>`}
function renderRole(){const items=isStaffSupervisor()?ownOperationalTasks():actorTasks();if(U.roleTab==='team'&&isStaffSupervisor())return supervisorTeamPage();if(U.roleTab==='tasks')return roleTaskPage(items);if(U.roleTab==='recurring')return recurringPage();if(U.roleTab==='profile')return roleProfile();if(U.roleTab==='duties')return dutiesPage();if(U.roleTab==='more')return roleMorePage();if(U.roleTab==='guide')return guidePage();const done=items.filter(t=>isReviewApproved(t)).length;return `${heading('سلام، '+actorName(U.actor),'این‌ها فعالیت‌های قابل مشاهده در پنل شما هستند.','')}<div class="kpi-grid pch-premium-kpis">${stat('وظایف من',items.length,'tasks','blue','','all')}${isStaffSupervisor()?stat('ارجاعی به من',items.filter(t=>t.createdBy!==APP.user.uid).length,'briefcase','purple','','assigned')+stat('کارهای ثبت‌شده خودم',items.filter(t=>t.createdBy===APP.user.uid).length,'tasks','teal','','self'):''}${stat('در حال انجام',items.filter(t=>t.status==='doing').length,'clock','amber','','doing')}${stat('در انتظار تایید یا پاسخ دیگران',items.filter(t=>t.status==='review').length,'file','purple','','review')}${stat('متوقف / تأخیردار',items.filter(t=>t.status==='blocked'||dueLate(t)).length,'alert','red','','blockedlate')}${isStaffSupervisor()?stat('فعالیت‌های منتظر بررسی من',reviewQueue().length,'file','purple','','myreview')+stat('تعهدات منتظر تأیید من',recurrenceReviewQueue().length,'calendar','amber','','myrecReview'):''}</div>${isStaffSupervisor()?`<section class="panel pch-supervisor-team-summary"><div class="panel-title"><h2>وظایف نیروهای من</h2>${B('مدیریت نیروها','open-team','sm')}</div><p>${num(subordinateTasks().length)} فعالیت · ${num(reviewQueue().length)} در انتظار بررسی</p></section>`:''}<div class="two-col"><div class="panel"><div class="panel-title"><h2>آخرین فعالیت‌ها</h2><button class="link-button" data-nav="tasks">همه کارها</button></div>${items.length?items.slice().sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,8).map(taskSummary).join(''):empty('هنوز فعالیتی ندارید','برای ثبت به کارهای من مراجعه کنید.')}</div><div class="stack"><div class="panel"><div class="panel-title"><h2>وضعیت کاری من</h2></div>${donut(countStatuses(items),items.length)}</div></div></div>`}
function roleTaskCard(t,compact=false){return taskCommandCard(t,false)}
function isDailyOccurrence(t){return !!t.seriesId&&D.recurrences.some(r=>r.id===t.seriesId&&r.frequency==='daily')}
function supervisorQueueSection(){if(!isStaffSupervisor())return '';
 const rows=reviewQueue().filter(t=>U.reviewProject==='all'||t.projectId===U.reviewProject);
 const projects=supervisorProjects();
 return `<section class="panel supervisor-review-queue" style="margin-bottom:18px"><div class="panel-title"><h2>کارهای منتظر بررسی سرپرست</h2>${pill(num(rows.length)+' مورد','amber')}</div>
 <p class="hint">اعلام خاتمه کارمند، تأیید نهایی نیست. پس از بررسی می‌توانی کار را ارزیابی یا با ثبت توضیح برگردانی.</p>
 <select class="field" data-review-project style="max-width:300px;margin-bottom:12px"><option value="all">تمام پروژه‌های تحت سرپرستی</option>${projects.map(pid=>`<option value="${esc(pid)}" ${U.reviewProject===pid?'selected':''}>${esc(projectName(pid))}</option>`).join('')}</select>
 <div class="v23-cards">${rows.length?rows.map(t=>taskCommandCard(t)).join(''):empty('فعلاً فعالیتی برای بررسی وجود ندارد')}</div></section>`;
}
function roleTaskPage(items){
 if(U.homeFilter)return heading('کارهای من','فهرست فعالیت‌های انتخاب‌شده از خانه',B(icon('plus',15)+' فعالیت جدید','new-task','primary'))+taskCommandCenter(items);
 const today=isoToday();
 const filtered=taskFilteredList(items);
 const actionable=t=>t.due&&t.due<=today&&(t.due===today||(t.status!=='done'&&!dueLate(t))||(t.status==='done'&&taskDeadline(t)>=today));
 const daily=filtered.filter(t=>actionable(t)&&isDailyOccurrence(t));
 const todayOther=filtered.filter(t=>actionable(t)&&!isDailyOccurrence(t));
 const overdue=filtered.filter(t=>dueLate(t));
 const future=filtered.filter(t=>t.due>today);
 const pastDone=filtered.filter(t=>t.due<today&&t.status==='done'&&!actionable(t));
 const done=daily.filter(t=>t.status==='done').length;
 const check=daily.length?`<section class="panel checklist-panel"><div class="panel-title"><h2>چک‌لیست روزانه</h2><small>${num(done)} از ${num(daily.length)} خاتمه‌یافته</small></div><div class="progress" style="margin-bottom:12px"><span style="width:${pct(done,daily.length)}%"></span></div><div class="daily-card-list">${taskCardsMarkup(daily,false,t=>`<div class="daily-card-item"><div class="daily-check-row"><label><input type="checkbox" data-daily-check="${esc(t.id)}" ${t.status==='done'?'checked':''} ${APP.readOnlyPreview||!canWriteTaskStatus(t)||inlineTaskWrites.has(t.id)||isReviewPending(t)||isReviewApproved(t)?'disabled':''}><span class="daily-check-title">${esc(t.title)}</span></label><span class="daily-state">${pill(reviewStatusLabel(t),isReviewPending(t)?'amber':t.reviewState==='returned'?'red':statusColor[t.status])}</span></div>${taskCommandCard(t)}</div>`)}</div><p class="hint">تیک یعنی خاتمه‌یافته؛ برای در حال انجام، توقف یا انتظار، جزئیات همین نوبت را باز کنید. نوبت هر روز جداگانه ذخیره می‌شود. در روز تعطیل، مهلت نوبت به نخستین روز کاری بعد منتقل می‌شود و تاریخ نوبت تغییر نمی‌کند.</p></section>`:'';
 const section=(name,arr,tag,open=false)=>arr.length?`<details class="panel task-accordion" data-agenda-key="${esc(agendaKey(name))}" ${agendaIsOpen(name,open)?'open':''}><summary><span>${name}</span><span class="tag ${tag}">${num(arr.length)} مورد</span></summary><div class="accordion-content">${taskCardsMarkup(arr)}</div></details>`:'';
 return `${heading('کارهای من','جستجو و پیگیری وضعیت هر نوبت با کارت‌های یکسان با پنل مدیریت',B(icon('plus',15)+' فعالیت جدید','new-task','primary'))}
 <div class="v23-command" dir="rtl">${taskStatsBar(items)}${taskFilterPanel(items)}<div class="v23-count">${num(filtered.length)} وظیفه نمایش داده می‌شود</div></div>
 <div class="role-agenda-stack">${items.some(myActionTask)?`<div class="notice pch-scope-notice"><b>${num(items.filter(myActionTask).length)} فعالیت ارجاعی یا برگشتی نیازمند اقدام</b>${B('مشاهده','home-stat','sm',`data-id="action"`)}</div>`:''}${check}
 ${todayOther.length?`<section class="panel"><div class="panel-title"><h2>سایر کارهای امروز</h2><small>${num(todayOther.length)} فعالیت</small></div>${taskCardsMarkup(todayOther)}</section>`:''}
 ${section('کارهای عقب‌افتاده',overdue,'red',true)}
 ${section('کارهای موعد آینده',future,'blue')}
 ${section('سوابق انجام‌شده روزهای قبل',pastDone,'green')}
 ${!filtered.length?`<section class="panel">${empty('هیچ وظیفه‌ای با این فیلتر پیدا نشد','فیلترها را تغییر دهید یا یک فعالیت جدید ثبت کنید.')}</section>`:''}
 </div>`;
}

function roleProfile(){return `${heading('پروفایل '+roles[U.preview],'هویت و سطح دسترسی فعلی در این پیش‌نمایش')}<div class="panel profile-card"><div class="row-flex">${avatar(actorName(U.actor))}<div><h2>${esc(actorName(U.actor))}</h2><p>${esc(APP.user?.email||'')}</p></div></div><div class="divider"></div><b>سمت: ${roles[U.preview]}</b><p>پروژه‌های قابل دسترس: ${actorProjects().length?actorProjects().map(projectName).join('، '):'بدون پروژه'}</p><div class="notice">سمت و دسترسی‌های واقعی فقط توسط آقای وثوق تعیین می‌شوند.</div></div>`}
function field(name,body,full=false){return `<div class="form-group ${full?'span2':''}"><label>${name}</label>${body}</div>`}
const inp=(name,value='',attrs='')=>`<input class="field" name="${name}" value="${esc(value)}" ${attrs}>`;
const txt=(name,value='',attrs='')=>`<textarea class="field" name="${name}" rows="3" ${attrs}>${esc(value)}</textarea>`;
const sel=(name,options,chosen='',attrs='')=>`<select class="field" name="${name}" ${attrs}>${options.map(([v,l])=>`<option value="${esc(v)}" ${v===chosen?'selected':''}>${esc(l)}</option>`).join('')}</select>`;
const dateField=(name,iso,required=false)=>`<div class="jalali-date">${inp(name,jstr(iso),'dir="ltr" inputmode="numeric" placeholder="۱۴۰۵/۰۹/۰۱" '+(required?'required':''))}<button class="calendar-trigger" type="button" data-datepicker="${name}" aria-label="تقویم هجری شمسی">${icon('calendar',16)}</button></div>`;
function projectOpts(includeBlank=true){return [...includeBlank?[['','بدون پروژه']]:[],...D.projects.filter(p=>isAdmin()||availableProject(p.id)).map(p=>[p.id,p.name])]}
function userOpts(projectId='',selected='',legacy=false){
 if(!isAdmin())return [...(isStaffSupervisor()&&U.roleTab==='team'&&U.modal==='task'&&!legacy?[]:[[APP.user.uid,actorName(APP.user.uid)+' — خودم']]),...(isStaffSupervisor()&&(U.roleTab==='team'||U.modal!=='task'||legacy)?D.users.filter(u=>u.id!==APP.user.uid&&u.active&&['senior','expert','intern'].includes(u.role)&&(u.projects||[]).some(pid=>supervisorProjects().includes(pid)&&(!projectId||pid===projectId))).map(u=>[u.id,u.name+' — '+roles[u.role]]):[])];
 const staff=D.users.filter(u=>u.active&&(!projectId||(u.projects||[]).includes(projectId)||isOwnerDirectoryUser(u)))
  .map(u=>[u.id,u.name+' — '+(roles[u.role]||'کارمند')]);
 // Never offer the administrator's UID as a new team assignment. Existing
 // historical admin-to-self team tasks retain their assignee during edits.
 if(legacy&&selected===APP.user.uid)staff.unshift([APP.user.uid,'فعالیت تیمی قدیمی — حساب خودم']);
 if(selected&&!staff.some(u=>u[0]===selected)&&selected!==MANAGER_ID){
  const u=person(selected);
  if(u)staff.unshift([selected,(u.name||'کارمند')+' — '+(roles[u.role]||'حساب غیرفعال')]);
 }
 return staff.length?staff:[['','ابتدا یک کارمند فعال با دسترسی به این پروژه انتخاب کنید']];
}

function taskModal(){
 const old=D.tasks.find(t=>t.id===U.edit),edit=!!old;
 if(edit&&(!canEditTask(old)||(!isAdmin()&&(isReviewPending(old)||isReviewApproved(old)))))return '';
 const pid=old?.projectId||(isStaffSupervisor()&&U.roleTab==='team'&&supervisorProjects().length===1?supervisorProjects()[0]:''),privateMode=isAdmin()&&(edit?managerTask(old):U.taskCreateMode==='private');
 const available=userOpts(pid,old?.assignee||'',edit&&!managerTask(old));
 const teamCreate=!edit&&isStaffSupervisor()&&U.roleTab==='team';const who=privateMode?MANAGER_ID:(old?.assignee||(isAdmin()||teamCreate?available[0]?.[0]||'':APP.user.uid));
 const assigneeField=!edit&&isStaffSupervisor()&&U.roleTab==='tasks'?`<div class="form-group"><label>مسئول فعالیت</label><div class="notice">${esc(actorName(APP.user.uid))} — خودم</div><input type="hidden" name="assignee" value="${esc(APP.user.uid)}"></div>`:privateMode?
  `<div class="form-group"><label>مسئول فعالیت</label><div class="notice">کار شخصی و خصوصی — فقط برای همین حساب مدیریتی</div><input type="hidden" name="assignee" value="${MANAGER_ID}"></div>`:
  field('مسئول فعالیت',sel('assignee',available,who,isAdmin()||permission('assign')?'':'disabled')+(isAdmin()||permission('assign')?'':`<input type="hidden" name="assignee" value="${esc(who)}">`));
 return frame(edit?'ویرایش فعالیت':privateMode?'ثبت کار شخصی و خصوصی':'ثبت فعالیت جدید',`<form id="form-task" class="modal-body"><div class="form-grid">${field('عنوان فعالیت *',inp('title',old?.title,'required maxlength="130" placeholder="مثلاً بررسی انحرافات برنامه زمان‌بندی"'),true)}${field('پروژه',sel('projectId',teamCreate?[['','انتخاب پروژه'],...projectOpts(false).filter(([v])=>supervisorProjects().includes(v))]:projectOpts(),pid,teamCreate?'required':''))}${assigneeField}${field('تاریخ سررسید (شمسی) *',dateField('dueJ',old?.due||isoToday(),true))}${field('اولویت',sel('priority',Object.entries(priorities),old?.priority||'normal'))}${isAdmin()&&!privateMode?`<div class="form-group" data-staff-weight><label>وزن کاری کارکنان</label>${sel('weight',workWeightOptions(),currentWorkWeight(old?.weight),edit?'':'required')}</div>`:''}${edit&&isAdmin()?field('وضعیت',sel('status',Object.entries(statuses),old.status,'data-task-status-selector')):''}${edit&&isAdmin()?`<div id="admin-stop-reason" class="form-group span2" style="${old.status==='blocked'?'':'display:none'}"><label>دلیل توقف *</label><textarea class="field" name="blockReason" rows="2" maxlength="800" ${old.status==='blocked'?'required':''} placeholder="علت توقف فعالیت را بنویسید">${esc(old.blockReason||'')}</textarea></div>`:''}${edit&&isAdmin()?`<div id="admin-review-reason" class="form-group span2" style="${old.status==='review'?'':'display:none'}"><label>توضیح در انتظار تأیید یا پاسخ دیگران *</label><textarea class="field" name="reviewReason" rows="2" maxlength="800" placeholder="منتظر پاسخ چه کسی هستید و بابت چه موضوعی؟"></textarea></div>`:''}${field('توضیحات',txt('description',old?.description,'maxlength="1400"'),true)}${edit&&isAdmin()?field('علت اصلاح (اختیاری)',inp('editReason','','placeholder="تغییر مهلت یا مسئول و ..."'),true):''}</div><div class="feedback">تاریخ‌ها شمسی هستند. ${privateMode?'این فعالیت فقط برای حساب خودتان قابل مشاهده است و ارزیابی ندارد.':isAdmin()?'ثبت تیمی فقط برای کارکنان فعال است.':'فعالیت و وضعیت آن در پنل مدیریتی قابل پیگیری است.'} ${edit?'ویرایش در تاریخچه ثبت می‌شود.':''}</div></form>`,`<button class="btn" data-action="close-modal">انصراف</button><button class="btn primary" type="submit" form="form-task">${edit?'ذخیره تغییرات':'ثبت فعالیت'}</button>`);
}

function projectModal(){const p=D.projects.find(x=>x.id===U.edit);return frame(p?'ویرایش پروژه':'افزودن پروژه',`<form id="form-project" class="modal-body"><div class="form-grid">${field('نام پروژه *',inp('name',p?.name,'required maxlength="90"'),true)}${field('کد پروژه',inp('code',p?.code,'maxlength="30"'))}${field('محل پروژه',inp('location',p?.location,'maxlength="65"'))}${field('سرپرست بررسی‌کننده فعالیت‌ها',sel('reviewSupervisorUid',[['','بدون سرپرست؛ بررسی توسط مدیر'],...D.users.filter(u=>u.active&&u.role==='supervisor'&&(p?(u.projects||[]).includes(p.id):false)).map(u=>[u.id,u.name])],p?.reviewSupervisorUid||''))}<div class="form-group span2"><label>روزهای تعطیل هفتگی پروژه (برای تناوب روز کاری)</label><div class="check-grid">${DW.map((name,i)=>`<label><input type="checkbox" name="offdays" value="${i}" ${(p?.workOffDays||[6]).includes(i)?'checked':''}> ${name}</label>`).join('')}</div></div>${field('تعطیلات خاص پروژه (تاریخ شمسی، جدا با ویرگول)',inp('holidaysJ',(p?.holidays||[]).map(jstr).join('، '),'placeholder="۱۴۰۵/۰۹/۱۰، ۱۴۰۵/۰۹/۲۰"'),true)}</div></form>`,`<button class="btn" data-action="close-modal">انصراف</button><button class="btn primary" type="submit" form="form-project">ذخیره پروژه</button>`)}
function requestModal(){return frame('درخواست عضویت آزمایشی',`<form id="form-request" class="modal-body"><div class="form-grid">${field('نام و نام خانوادگی *',inp('name','','required maxlength="80"'),true)}${field('ایمیل *',inp('email','','type="email" dir="ltr" required maxlength="100"'),true)}</div><div class="feedback">این درخواست، صرفاً شبیه‌سازی ثبت‌نام ایمیلی است. هیچ ایمیلی ارسال نمی‌شود.</div></form>`,`<button class="btn" data-action="close-modal">انصراف</button><button class="btn primary" type="submit" form="form-request">ارسال درخواست</button>`)}
function managerNameModal(){
 const uid=U.edit,member=directoryMembers().find(x=>x.id===uid);
 if(!member||!(isOwnerDirectoryUser(member)||member.directoryManager))return '';
 if(member.directoryManager&&!isSystemOwner()&&uid!==APP.user?.uid)return '';
 return frame('ویرایش نام نمایشی',`<form id="form-manager-name" class="modal-body">
   <div class="form-group"><label>نام و نام خانوادگی</label>
    <input name="name" class="field" maxlength="80" required value="${esc(member.name||'')}">
   </div><p class="hint">ایمیل و نقش مدیریتی تغییر نمی‌کند.</p></form>`,
   `<button type="button" class="btn" data-action="close-modal">انصراف</button><button type="submit" form="form-manager-name" class="btn primary">ذخیره نام</button>`);
}
async function saveManagerName(fd){
 const uid=U.edit,member=directoryMembers().find(x=>x.id===uid),name=String(fd.get('name')||'').trim();
 if(!member||!(isOwnerDirectoryUser(member)||member.directoryManager)||name.length<2||name.length>80)return toast('نام معتبر وارد کن.',true);
 if(member.directoryManager&&!isSystemOwner()&&uid!==APP.user?.uid)return toast('دسترسی کافی نیست.',true);
 try{
  if(member.directoryManager){await updateDoc(doc(db,'adminAccess',uid),{name});teamManagerDirectory=teamManagerDirectory.map(x=>x.id===uid?{...x,name}:x)}
  else{await updateDoc(doc(db,'users',uid),{name});const local=person(uid);if(local)local.name=name}
  if(uid===APP.user.uid){if(APP.adminAccess)APP.adminAccess.name=name;if(APP.profile)APP.profile.name=name;await updateProfile(auth.currentUser,{displayName:name})}
  closeModal();render();toast('نام با موفقیت ذخیره شد.');
 }catch(err){toast('ذخیره نام انجام نشد: '+(err?.message||'خطای سرور'),true)}
}
function userModal(){const existing=person(U.edit),request=D.requests.find(r=>r.id===U.edit);if(isOwnerDirectoryUser(existing))return '';if(!existing&&!request)return '';const u=existing||request,create=!existing,rejoin=!!(existing?.removed&&request?.status==='pending');return frame(rejoin?'تأیید عضویت مجدد':request?'تأیید درخواست عضویت':'ویرایش کاربر',`<form id="form-user" class="modal-body"><div class="form-grid">${field('نام و نام خانوادگی *',inp('name',u?.name,'required maxlength="80"'),true)}${field('ایمیل *',inp('email',u?.email,'required type="email" dir="ltr" maxlength="100" '+(request?'readonly':'')),true)}${field('سمت',sel('role',Object.entries(roles),existing?.role||'expert'))}${field('وضعیت حساب',sel('active',[['yes','فعال'],['no','غیرفعال']],existing?.active===false&&!rejoin?'no':'yes'))}<div class="form-group span2"><label>پروژه‌های مجاز</label><div class="check-grid">${D.projects.map(p=>`<label><input type="checkbox" name="projects" value="${p.id}" ${existing?.projects?.includes(p.id)?'checked':''}> ${esc(p.name)}</label>`).join('')||'<span class="hint">پروژه‌ای تعریف نشده؛ کاربر همچنان می‌تواند فعالیت بدون پروژه ثبت کند.</span>'}</div></div></div><div class="feedback">تأیید به UID ثبت‌نام Firebase متصل است؛ ایمیل به‌تنهایی هیچ نقشی ایجاد نمی‌کند.</div></form>`,`<button class="btn" data-action="close-modal">انصراف</button><button class="btn primary" type="submit" form="form-user">${rejoin?'تأیید عضویت مجدد':create?'تأیید حساب و تخصیص دسترسی':'ذخیره تغییرات'}</button>`)}
function repeatField(type,label,control,initial,full=false){return `<div class="form-group ${full?'span2':''} recurring-conditional" data-repeat-only="${type}" ${initial!==type?'hidden':''}><label>${label}</label>${control}</div>`}
function recurringModal(){
 const isPreview=APP.readOnlyPreview;
 const r=D.recurrences.find(x=>x.id===U.edit);
 const privateMode=isAdmin()&&(r?managerRecurring(r):U.recurringCreateMode==='private');
 const available=userOpts(r?.projectId||'',r?.assignee||'',!!r&&!managerRecurring(r));
 const who=privateMode?MANAGER_ID:(r?.assignee||(isAdmin()?available[0]?.[0]:APP.user.uid));
 const frequency=(r?.frequency==='ongoing'?'weekly':r?.frequency)||'weekly',check=r?.workOnly!==false?'checked':'';
 const fixedMonth=frequency==='monthly'&&r?.monthDay!=='lastWork';
 const body=`<form id="form-recurring" class="modal-body"><div class="form-grid">
 
 ${field('عنوان وظیفه *',inp('title',r?.title,'required maxlength="120"'),true)}
 ${field('پروژه',sel('projectId',projectOpts(),r?.projectId||''))}
 ${privateMode?`<div class="form-group"><label>مسئول</label><div class="notice">برنامه تکراری خصوصی همین حساب مدیریتی</div><input name="assignee" type="hidden" value="${MANAGER_ID}"></div>`:field('مسئول',sel('assignee',available,who,isAdmin()||permission('assign')?'':'disabled')+(isAdmin()||permission('assign')?'':`<input name="assignee" type="hidden" value="${esc(who)}">`))}
 ${field('نوع تکرار',sel('frequency',Object.entries(freqNames),frequency,'data-recurring-frequency'))}
 ${repeatField('daily','روزهای اجرای روزانه',`<label class="check-option"><input type="checkbox" name="dailyWorkOnly" ${check}> فقط روزهای کاری (به‌جز جمعه)</label>`,frequency)}
 ${repeatField('interval','فاصله تکرار (روز)',`<div class="repeat-interval-options"><label>هر <input class="field" type="number" name="intervalDays" min="1" max="365" step="1" value="${Number(r?.intervalDays||3)}" inputmode="numeric"> روز یک‌بار</label><label>مبنای شمارش ${sel('intervalBasis', [['calendar','روز تقویمی'],['work','روز کاری پروژه']], r?.intervalBasis||'calendar')}</label></div>`,frequency,true)}
 ${repeatField('weekly','روز اجرای هفتگی',sel('weekday',DW.map((v,i)=>[String(i),v]),String(r?.weekday??4)),frequency)}
 ${repeatField('monthly','روز اجرای ماهانه',sel('monthDay',[['lastWork','آخرین روز کاری ماه شمسی'],...Array.from({length:31},(_,i)=>[String(i+1),`روز ${toFa(i+1)}`])],String(r?.monthDay||'lastWork'),'data-recurring-monthday'),frequency)}
 <div class="form-group recurring-conditional" data-repeat-only="monthly-fixed" ${fixedMonth?'':'hidden'}><label>اگر روز تعیین‌شده جمعه بود</label><label class="check-option"><input type="checkbox" name="monthlyWorkOnly" ${check}> به پنجشنبه منتقل شود</label></div>
 ${field('شروع برنامه (شمسی) *',dateField('startJ',r?.start||isoToday(),true))}
 ${field('پایان برنامه (اختیاری)',dateField('endJ',r?.end||''))}
 ${isAdmin()&&!privateMode&&(!r||['active','paused'].includes(r.state))?`<div class="form-group" data-staff-weight><label>وزن هر نوبت برای کارکنان</label>${sel('weight',workWeightOptions(),currentWorkWeight(r?.weight),r?'':'required')}</div>`:''}
 ${field('توضیحات',txt('description',r?.description),true)}
 </div><div class="feedback">${isPreview?'درخواست پس از ثبت برای بررسی سرپرست پروژه یا مدیر ارسال می‌شود.':'هر نوبت تکراری سابقه مستقل خواهد داشت.'} تنظیمات غیرمرتبط با نوع تکرار نمایش داده نمی‌شوند. ویرایش برنامه، نوبت‌های ثبت‌شده قبلی را تغییر نمی‌دهد.</div></form>`;
 return frame(r?'ویرایش برنامه تکراری':isPreview?'درخواست وظیفه تکرارشونده':'تعریف وظیفه تکرارشونده',body,`<button class="btn" data-action="close-modal">انصراف</button><button class="btn primary" type="submit" form="form-recurring">${r?'ثبت تغییرات':isPreview?'ارسال درخواست':'ایجاد برنامه'}</button>`)
}
function syncRecurringFields(){
 const form=$('#form-recurring');if(!form)return;
 const frequency=form.elements.frequency?.value||'weekly';
 const monthDay=form.elements.monthDay?.value||'lastWork';
 form.querySelectorAll('[data-repeat-only]').forEach(group=>{
  const target=group.dataset.repeatOnly;
  const show=target===frequency||(target==='monthly-fixed'&&frequency==='monthly'&&monthDay!=='lastWork');
  group.hidden=!show;
  group.querySelectorAll('input,select,textarea,button').forEach(el=>{el.disabled=!show});
 });
}
function taskDetailsModal(){const t=D.tasks.find(x=>x.id===U.edit);if(!t||!(canSeeTask(t)||canReviewTask(t)))return '';const ev=D.evaluations.filter(e=>e.taskId===t.id||e.taskId===t.restoredFromId).sort((a,b)=>b.at.localeCompare(a.at));const notes=t.notes||[];return frame('جزئیات و سوابق فعالیت',`<div class="modal-body"><h2 class="detail-h2">${esc(t.title)}</h2><div class="detail-meta">${pill(reviewStatusLabel(t),isReviewPending(t)?'amber':t.reviewState==='returned'?'red':statusColor[t.status])}${pill(esc(projectName(t.projectId)),'gray')}<span>مسئول: ${esc(actorName(t.assignee))}</span><span>موعد: ${taskDueText(t)}</span></div><div class="v23-description">${taskDescriptionMarkup(t)}</div>${taskReasonMarkup(t)}${taskSavedNotesMarkup(t)}${(canWriteTaskStatus(t)||canEditTask(t))&&!isReviewPending(t)&&!isReviewApproved(t)?`<form id="form-note"><textarea class="field" name="note" rows="2" maxlength="1200" placeholder="توضیح یا لینک فایل (هر دو اختیاری)"></textarea><button class="btn sm primary" style="margin-top:8px" type="submit">ثبت یادداشت</button></form>`:''}${(isAdmin()||canReviewTask(t))&&!managerTask(t)?`<h3>ارزیابی‌های ثبت‌شده</h3>${ev.length?ev.map(e=>`<div class="note-item"><strong>${num(e.score)} از ۱۰۰</strong> · کیفیت ${num(e.quality)} از ۵ · کامل بودن ${num(e.complete)} از ۵ <div class="hint">${jstr(e.date)} · ${esc(e.feedback||'بدون بازخورد')}${e.revisionReason?' · دلیل بازنگری: '+esc(e.revisionReason):''}</div></div>`).join(''):'<p class="hint">هنوز امتیازی ثبت نشده است.</p>'}`:''}<h3>تاریخچه تغییرات</h3>${D.events.filter(e=>e.entity===t.id&&(isAdmin()||e.kind!=='grade')).slice(-12).reverse().map(e=>`<div class="hint history-entry">${esc(e.by)}: ${esc(e.text)}</div>`).join('')||'<p class="hint">موردی ثبت نشده است.</p>'}</div>`,`<button class="btn" data-action="close-modal">بستن</button>${canEditTask(t)?`<button class="btn" data-action="edit-task" data-id="${t.id}">${icon('edit',14)} ویرایش</button>`:''}${canDeleteTask(t)?`<button class="btn danger" data-action="delete-task" data-id="${t.id}">${icon('trash',14)} حذف</button>`:''}${!isAdmin()&&t.assignee===APP.user?.uid&&!canDeleteTask(t)?`<button class="btn danger" data-action="request-delete-task" data-id="${t.id}">درخواست حذف از مدیر</button>`:''}${canReviewTask(t)&&isReviewPending(t)?B('بررسی و ارزیابی','grade-task','sm primary',`data-id="${esc(t.id)}"`)+B('بازگشت برای اصلاح','return-task','sm danger',`data-id="${esc(t.id)}"`):''}${isAdmin()&&canReviewTask(t)&&isReviewApproved(t)?B('بازنگری ارزیابی','grade-task','sm',`data-id="${esc(t.id)}"`):''}`)}
// A valid stored occurrence/assignment weight is a snapshot, not a new grading choice.
function gradeWeightPolicy(t,source=null){
 if(allowedWorkWeight(t?.weight))return {locked:true,weight:Number(t.weight)};
 if(!t?.seriesId)return {locked:false,weight:null};
 const r=source||D.recurrences.find(x=>x.id===t.seriesId);
 const matching=r&&r.id===t.seriesId&&r.visibility==='team'&&['active','paused'].includes(r.state)&&r.projectId===t.projectId&&(r.assigneeUid||r.assignee)===(t.assigneeUid||t.assignee);
 return {locked:true,weight:matching&&allowedWorkWeight(r.weight)?Number(r.weight):null};
}
function gradeModal(){const t=D.tasks.find(x=>x.id===U.edit);
 if(!canReviewTask(t)||!t||t.status!=='done'||(!isReviewPending(t)&&!isAdmin()))return '';
 const ev=scoreOf(t),policy=gradeWeightPolicy(t);
 return frame(isReviewPending(t)?'تأیید و ارزیابی فعالیت':'بازنگری مدیریتی ارزیابی',`<form id="form-grade" class="modal-body">
 <div class="record-box"><b>${esc(t.title)}</b><div class="hint">${esc(actorName(t.assignee))} · ${esc(projectName(t.projectId))} · موعد: ${taskDueText(t)}</div></div>
 ${t.assignee===APP.user.uid?'<div class="notice warm">خودارزیابی مالک سیستم؛ نام شما به‌عنوان تأییدکننده ثبت می‌شود.</div>':''}<div class="form-grid" style="margin-top:14px">
 ${field(policy.locked?'وزن مصوب فعالیت (قفل)':'وزن واقعی فعالیت *',policy.locked?(policy.weight!==null?`<div class="notice" data-grade-weight-locked="${policy.weight}">${icon('lock',14)} ${num(policy.weight)} از ۱۰ · وزن مصوب، غیرقابل تغییر در ارزیابی</div>`:`<div class="notice warm" data-grade-weight-missing>وزن مصوب تعهد یافت نشد. ابتدا تعهد اصلی را بررسی کنید؛ تأیید بدون وزن مصوب ممکن نیست.</div>`):sel('weight',workWeightOptions(),'','required'))}
 ${field('کیفیت خروجی (۱ تا ۵)',sel('quality',[['','انتخاب کیفیت (۱ تا ۵)'],...Array.from({length:5},(_,i)=>[String(i+1),`${toFa(i+1)} از ۵`])],ev?.quality?String(ev.quality):'','required'))}
 ${field('تاریخ اعلام خاتمه کارمند (شمسی)',`<input type="hidden" name="deliveredJ" value="${esc(jstr(ev?.deliveredAt||t.lastSubmittedAt||t.submittedAt||isoToday()))}"><div class="notice">${jstr(ev?.deliveredAt||t.lastSubmittedAt||t.submittedAt||isoToday())} · تاریخ تأیید سرپرست جداگانه ثبت می‌شود.</div>`,true)}
 ${field('تأخیر موجه',`<label class="check-option"><input type="checkbox" name="excused" ${ev?.excused?'checked':''}> تأخیر خارج از اختیار نیرو بوده است</label>`,true)}
 ${field('بازخورد سرپرست / مدیر',txt('feedback',ev?.feedback||'','maxlength="700"'),true)}${isAdmin()&&isReviewApproved(t)?field('دلیل بازنگری امتیاز *',txt('revisionReason','','required maxlength="900"'),true):''}${isAdmin()&&isReviewPending(t)&&proj(t.projectId)?.reviewSupervisorUid&&proj(t.projectId).reviewSupervisorUid!==t.assignee?field('دلیل تأیید مستقیم مدیر به‌جای سرپرست *',txt('overrideReason','','required maxlength="900"'),true):''}</div>
 <div class="feedback">ارزیابی فعالیت بر اساس کیفیت (۶۰٪) و زمان (۴۰٪) محاسبه می‌شود؛ سهم حجم کار در امتیاز ماهانه از وزن تأییدشده فعالیت‌های تکمیل‌شده محاسبه می‌شود. تأخیر دوره بررسی خودکار از امتیاز کارمند کسر نمی‌شود.</div>
 </form>`,`<button class="btn" data-action="close-modal">انصراف</button><button type="submit" form="form-grade" class="btn primary" ${policy.locked&&policy.weight===null?'disabled':''} data-visual-action="${isReviewPending(t)?'approve':'evaluate'}">${isReviewPending(t)?'تأیید نهایی و ثبت ارزیابی':'ثبت بازنگری با حفظ سابقه'}</button>`)}
function returnTaskModal(){const t=D.tasks.find(x=>x.id===U.edit);if(!t||!canReviewTask(t)||!isReviewPending(t))return '';
 return frame('بازگشت فعالیت برای اصلاح',`<form id="form-return-task" class="modal-body"><b>${esc(t.title)}</b><p class="hint">مسئول: ${esc(actorName(t.assignee))}</p><div class="form-group"><label>توضیح اصلاحات موردنیاز *</label><textarea class="field" name="reason" rows="4" required maxlength="1200" placeholder="مشخص کن چه مواردی باید اصلاح شوند"></textarea></div><p class="hint">کار به مسئول برمی‌گردد؛ روزهای انتظار بررسی به‌طور خودکار تأخیر کارمند محسوب نمی‌شوند.</p></form>`, `<button class="btn" data-action="close-modal">انصراف</button><button type="submit" form="form-return-task" class="btn danger">تأیید بازگشت</button>`)}

const behaviorCategories=[['responsibility','مسئولیت‌پذیری و پیگیری',2],['collaboration','همکاری و تعامل با تیم',1],['discipline','نظم و تعهد کاری',1],['initiative','حل مسئله و ابتکار عمل',1],['learning','یادگیری و توسعه مهارت',1]];
function behaviorScore(d){const w=behaviorCategories.reduce((a,x)=>a+x[2],0);return Math.round(behaviorCategories.reduce((a,[k,n,v])=>a+Math.max(1,Math.min(5,+d[k]||1))*20*v,0)/w)}
function monthlyBehaviorModal(){if(!isAdmin())return '';
 const member=person(U.edit),month=shiftedJMonth(U.monthShift).key,prev=D.monthlyReviews.find(r=>r.id===`${U.edit}_${month.replace('/','-')}`);
 if(!member||!member.active||(member.id===APP.user.uid&&!isSystemOwner())||!roles[member.role])return '';
 if(prev?.locked)return frame('ارزیابی نهایی‌شده',`<div class="modal-body"><p>این ماه قفل شده است. برای تغییر، از کارت فرد گزینه بازگشایی را انتخاب کنید.</p>${behaviorHistory(prev)}</div>`);
 return frame('ارزیابی رفتار حرفه‌ای ماهانه',`<form id="form-monthly-behavior" class="modal-body"><div class="record-box"><b>${esc(member.name)}</b><p>${monthLabel(month)} · امتیاز از ۱۰۰</p></div>${member.id===APP.user.uid?'<div class="notice warm">خودارزیابی مالک سیستم؛ ثبت‌کننده در سوابق مشخص است.</div>':''}<div class="form-grid">${behaviorCategories.map(([key,label])=>field(label,sel(key,Array.from({length:5},(_,i)=>[String(i+1),`${toFa(i+1)} از ۵`]),String(prev?.[key]||3)))).join('')}${field('توضیح / شواهد',txt('note',prev?.note||'','maxlength="1200"'),true)}</div><p class="hint">ارزیابی موقت است؛ آخرین ثبت ملاک است. تغییرات پیشین در سابقه می‌ماند.</p>${behaviorHistory(prev)}</form>`,`<button class="btn" data-action="close-modal">انصراف</button><button type="submit" form="form-monthly-behavior" class="btn primary">ثبت ارزیابی ماهانه</button>`);
}
async function saveMonthlyBehavior(fd){if(!isAdmin()||monthlyMutationBusy)return;
 const member=person(U.edit),month=shiftedJMonth(U.monthShift).key,id=`${U.edit}_${month.replace('/','-')}`;
 if(!member||!member.active||(member.id===APP.user.uid&&!isSystemOwner())||!roles[member.role])return toast('کارمند فعال یافت نشد.',true);
 const values={};for(const [key] of behaviorCategories){const v=Number(fd.get(key));if(!Number.isInteger(v)||v<1||v>5)return toast('امتیاز معتبر بین ۱ تا ۵ وارد کن.',true);values[key]=v}
 const score=behaviorScore(values),note=String(fd.get('note')||'').trim();monthlyMutationBusy=true;
 try{await runTransaction(db,async tx=>{const ref=doc(db,'monthlyReviews',id),snap=await tx.get(ref),old=snap.exists()?snap.data():null;
 if(old?.locked)throw new Error('ماه قفل شده است.');
 const history=old?[...(old.history||[]),{action:'edit',score:old.score,note:old.note||'',byUid:old.byUid||'',at:old.at||'',values:Object.fromEntries(behaviorCategories.map(([k])=>[k,old[k]??null]))}]:[];
 tx.set(ref,{id,assigneeUid:member.id,monthKey:month,...values,score,note,byUid:APP.user.uid,at:new Date().toISOString(),locked:false,history});});
 closeModal();toast('رفتار حرفه‌ای این ماه در سرور ذخیره شد.');
 }catch(err){toast('ذخیره ارزیابی ماهانه ناموفق بود: '+authMessage(err),true)}finally{monthlyMutationBusy=false}
}
function personModal(){if(!isAdmin()||U.edit===MANAGER_ID)return '';const key=U.edit,ts=D.tasks.filter(t=>t.assignee===key),all=ts.filter(t=>scoreOf(t));const months=Array.from({length:6},(_,i)=>shiftedMonthKey(-5+i));const points=months.map(k=>periodStats(key,k).final);return frame('پرونده عملکرد '+actorName(key),`<div class="modal-body"><div class="row-flex">${avatar(actorName(key))}<div><h3 style="margin:0">${esc(actorName(key))}</h3><span class="hint">${roles[userRole(key)]} · ${num(ts.length)} فعالیت</span></div></div><div class="mini-stat-row" style="margin:16px 0">${stat('امتیازهای ثبت‌شده',all.length,'medal','green')}${stat('کار تأییدشده',ts.filter(isReviewApproved).length,'check','blue')}</div><h3>روند شش ماه شمسی</h3>${trendSVG(months,points)}<h3>سوابق مستقل وظایف</h3>${all.length?all.map(t=>`<div class="history-row"><div><b>${esc(t.title)}</b><div class="hint">${taskDueText(t)}</div></div>${pill(num(taskScore(t))+' / ۱۰۰','green')}</div>`).join(''):'<p class="hint">هنوز امتیازی ثبت نشده است.</p>'}</div>`,`<button class="btn" data-action="close-modal">بستن</button>`)}
function shiftedMonthKey(o){let {y,m}=jparts(isoToday());m+=o;while(m<=0){m+=12;y--}while(m>12){m-=12;y++}return `${y}/${pad(m)}`}
function trendSVG(months,points){const ps=points.map((p,i)=>p==null?null:[35+i*70,145-(p*1.1)]),segments=[],labels=ps.map((p,i)=>p?`<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#356fea"/><text x="${p[0]}" y="${p[1]-12}" font-size="10" text-anchor="middle" fill="#23549d">${toFa(points[i])}</text>`:'').join('');let line='';for(let i=0;i<ps.length;i++){if(!ps[i])continue;line+=(line?' ':'')+`${ps[i][0]},${ps[i][1]}`}return `<svg viewBox="0 0 420 180" style="width:100%;max-width:550px" role="img" aria-label="روند شش‌ماهه"><line x1="20" x2="410" y1="145" y2="145" stroke="#c5d0df"/>${ps.filter(Boolean).length>1?`<polyline points="${line}" fill="none" stroke="#3978e9" stroke-width="3"/>`:''}${labels}${months.map((k,i)=>`<text x="${35+i*70}" y="170" font-size="9" text-anchor="middle" fill="#64738e">${M[+k.split('/')[1]-1]}</text>`).join('')}</svg>`}
function frame(title,body,footer=''){return `<div class="modal-backdrop" data-action="close-outside"><section class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="modal-top"><h2>${title}</h2><button class="icon-button" data-action="close-modal" aria-label="بستن">${icon('close')}</button></div>${body}<div class="modal-footer">${footer||B('بستن','close-modal')}</div></section></div>`}
function deleteChoiceModal(){const t=D.tasks.find(x=>x.id===U.edit);if(!t||!canDeleteTask(t))return '';const r=D.recurrences.find(x=>x.id===t.seriesId);return frame('انتخاب نوع حذف',`<div class="modal-body"><b>${esc(t.title)}</b><p class="hint">${taskDueText(t)} · ${esc(projectName(t.projectId))}</p><p>برای حذف این نوبت یا کل برنامه تکراری یکی از گزینه‌ها را انتخاب کن.</p></div>`,`<button class="btn" data-action="close-modal">انصراف</button><button class="btn danger" data-action="delete-single-occurrence" data-id="${esc(t.id)}">فقط همین نوبت</button>${r&&isAdmin()?`<button class="btn danger" data-action="delete-all-occurrences" data-id="${esc(r.id)}">کل برنامه و نوبت‌ها</button>`:''}`)}
let passwordChanging=false;
function canChangeOwnPassword(uid){return isAdmin()&&!U.preview&&!!uid&&uid===APP.user?.uid;}
function changePasswordModal(){
 if(!canChangeOwnPassword(U.edit)||auth.currentUser?.uid!==U.edit)return '';
 return frame('تغییر رمز عبور',`<form id="form-change-password" class="modal-body" autocomplete="on"><p class="hint">برای تغییر رمز همین حساب، ابتدا رمز فعلی را وارد کنید. رمز در اطلاعات اپلیکیشن یا Firestore ذخیره نمی‌شود.</p><div class="form-grid"><input type="text" name="username" autocomplete="username" value="${esc(auth.currentUser.email||'')}" readonly hidden><label class="form-group span2">رمز عبور فعلی<input class="field" type="password" name="currentPassword" autocomplete="current-password" required dir="ltr"></label><label class="form-group span2">رمز عبور جدید<input class="field" type="password" name="newPassword" minlength="8" autocomplete="new-password" required dir="ltr"></label><label class="form-group span2">تکرار رمز عبور جدید<input class="field" type="password" name="confirmNewPassword" minlength="8" autocomplete="new-password" required dir="ltr"></label></div><p class="hint">حداقل ۸ نویسه. اگر رمز فعلی را فراموش کرده‌اید یا قبلاً فقط با گوگل وارد می‌شدید، از بازیابی رمز استفاده کنید.</p><div data-password-error role="alert" class="notice warm" hidden></div></form>`,`<button type="button" class="btn" data-action="close-modal">انصراف</button><button type="submit" form="form-change-password" class="btn primary">تغییر رمز عبور</button>`);
}
async function saveOwnPassword(form){
 if(passwordChanging)return false;
 const user=auth.currentUser,uid=U.edit,version=APP.authVersion;
 if(U.modal!=='changePassword'||!canChangeOwnPassword(uid)||!user?.email||user.uid!==uid)return toast('تغییر رمز فقط برای حساب خودتان مجاز است.',true),false;
 const fd=new FormData(form),current=String(fd.get('currentPassword')||''),next=String(fd.get('newPassword')||''),repeat=String(fd.get('confirmNewPassword')||'');
 const errBox=form.querySelector('[data-password-error]');const error=msg=>{if(form.isConnected&&errBox){errBox.textContent=msg;errBox.hidden=false;}else toast(msg,true);return false;};
 if(!current)return error('رمز فعلی را وارد کنید.');
 if(next.length<8)return error('رمز جدید باید حداقل ۸ نویسه باشد.');
 if(next!==repeat)return error('رمز جدید و تکرار آن یکسان نیستند.');
 if(current===next)return error('رمز جدید باید با رمز فعلی متفاوت باشد.');
 const submit=document.querySelector('[type="submit"][form="form-change-password"]');
 passwordChanging=true;if(submit){submit.disabled=true;submit.textContent='در حال بررسی…';}if(errBox)errBox.hidden=true;
 try{
  await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,current));
  if(APP.authVersion!==version||auth.currentUser?.uid!==uid||!canChangeOwnPassword(uid)||U.modal!=='changePassword'||U.edit!==uid)return false;
  if(submit)submit.textContent='در حال تغییر رمز…';
  await updatePassword(user,next);
  if(form.isConnected)form.reset();
  if(auth.currentUser?.uid===uid&&APP.user?.uid===uid){if(U.modal==='changePassword'&&U.edit===uid)closeModal();toast('رمز عبور حساب شما با موفقیت تغییر کرد.');if(rememberLoginEnabled()&&readRememberedEmail().toLowerCase()===user.email.toLowerCase())void offerBrowserPassword(user.email,next);}
  return true;
 }catch(e){const messages={'auth/wrong-password':'رمز عبور فعلی اشتباه است.','auth/invalid-credential':'رمز عبور فعلی اشتباه است یا این حساب هنوز رمز ایمیلی ندارد.','auth/invalid-login-credentials':'رمز عبور فعلی اشتباه است.','auth/user-mismatch':'حساب کاربری تغییر کرده است.','auth/requires-recent-login':'برای تغییر رمز دوباره وارد حساب شوید.','auth/password-does-not-meet-requirements':'رمز جدید با شرایط امنیتی Firebase مطابقت ندارد.'};return error(messages[e?.code]||authMessage(e));}
 finally{passwordChanging=false;if(form.isConnected){form.elements.currentPassword.value='';if(submit){submit.disabled=false;submit.textContent='تغییر رمز عبور';}}}
}
function renderModal(){$('#modals').dataset.modalKey=U.modal+'|'+U.edit;if(U.modal==='changePassword'&&canChangeOwnPassword(U.edit)&&auth.currentUser?.uid===U.edit&&document.querySelector('#form-change-password'))return;if(!U.modal){$('#modals').innerHTML='';return}const fn={syncConflict:taskConflictModal,taskText:taskTextModal,approveRecurrence:()=>recurrenceReviewModal(false),rejectRecurrence:()=>recurrenceReviewModal(true),changePassword:changePasswordModal,ownerScope:ownerScopeModal,managerName:managerNameModal,task:taskModal,deleteChoice:deleteChoiceModal,project:projectModal,request:requestModal,user:userModal,recurring:recurringModal,details:taskDetailsModal,grade:gradeModal,returnTask:returnTaskModal,monthlyBehavior:monthlyBehaviorModal,person:personModal,reportPreview:reportPreviewModal}[U.modal];$('#modals').innerHTML=fn?fn():'';if(U.modal==='recurring')syncRecurringFields();syncManagerAssignmentFields()}
function syncManagerAssignmentFields(){const f=$('#form-task')||$('#form-recurring');if(!f||!isAdmin())return;const self=f.elements.assignee?.value===MANAGER_ID;f.querySelectorAll('[data-staff-weight]').forEach(box=>{box.hidden=self;box.querySelectorAll('input,select').forEach(el=>el.disabled=self)})}
function isProjectWorkingDay(r,iso){const project=proj(r.projectId);const off=Array.isArray(project?.workOffDays)?project.workOffDays:[6];return !off.includes(wd(iso))&&!(project?.holidays||[]).includes(iso)}
function intervalAnchor(r){return r.scheduleAnchor||r.start}
function calendarDiff(a,b){return Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000)}
// The original due date and recurrence key remain immutable for existing records.
// A holiday deadline is displayed/calculated as the next project working day.
function taskDeadline(t){const due=t?.due;if(!due||!proj(t.projectId))return due||'';let day=due;for(let i=0;i<366;i++){if(isProjectWorkingDay(t,day))return day;day=addDays(day,1)}return due;}
function projectElapsedDays(t,a,b){if(!a||!b||b<=a)return 0;const span=calendarDiff(a,b);if(!Number.isFinite(span)||span<=0)return 0;if(!proj(t.projectId))return span;let days=0;for(let day=addDays(a,1);day<=b;day=addDays(day,1))if(isProjectWorkingDay(t,day))days++;return days;}
function taskDelayDays(t,asOf){return projectElapsedDays(t,taskDeadline(t),asOf);}
function taskDueText(t){const effective=taskDeadline(t);return effective&&effective!==t.due?`${jstr(t.due)} (${t.seriesId?'تاریخ نوبت':'موعد اولیه'}) · مهلت: ${jstr(effective)}`:jstr(t.due);}
function reviewWaitDays(t,start,end){const due=taskDeadline(t);return projectElapsedDays(t,start>due?start:due,end);}
function effectiveReviewDelay(t,delivered){return Math.max(0,taskDelayDays(t,delivered)-Math.max(0,Number(t.reviewWaitingDays)||0));}

function rShould(r,iso){
 if(iso<(r.scheduleFrom||r.start))return false;
 if(r.frequency==='ongoing')return false; // legacy records remain visible, but no new automatic occurrence
 if(r.frequency==='interval'){
  const n=Number(r.intervalDays)||1,anchor=intervalAnchor(r);
  if(!Number.isInteger(n)||n<1||n>365||iso<anchor)return false;
  if(r.intervalBasis!=='work')return calendarDiff(anchor,iso)%n===0;
  if(!isProjectWorkingDay(r,iso))return false;
  let workingIndex=0;for(let day=anchor;day<=iso;day=addDays(day,1))if(isProjectWorkingDay(r,day))workingIndex++;
  return workingIndex>0&&(workingIndex-1)%n===0;
 }

 const j=jparts(iso);if(!j)return false;const weekday=wd(iso);
 if(r.frequency==='daily')return !r.workOnly||weekday!==6;
 if(r.frequency==='weekly')return weekday===Number(r.weekday); // روز انتخابی دقیقاً رعایت می‌شود
 if(r.frequency==='monthly'){
  let dt=r.monthDay==='lastWork'?daysInMonth(j.y,j.m):Math.min(daysInMonth(j.y,j.m),Number(r.monthDay)||1);
  if(r.workOnly||r.monthDay==='lastWork')while(dt>1&&wd(fromJ(j.y,j.m,dt))===6)dt--;
  return j.d===dt;
 }
 return false
}
function createInstance(r,iso,manual=false){const k=manual?'manual:'+id('x'):iso;if(D.tasks.some(t=>t.seriesId===r.id&&t.occurrenceKey===k)||(r.excluded||[]).includes(k))return null;const t={id:manual?id('t'):`occ_${r.id}_${iso}`,title:r.title,projectId:r.projectId||'',assignee:r.assignee,createdBy:r.createdBy,materializedByUid:APP.user.uid,createdAt:isoToday(),updatedAt:new Date().toISOString(),due:iso,priority:'normal',weight:managerRecurring(r)?0:(r.weight??0),visibility:managerRecurring(r)?r.visibility:'team',status:'todo',description:r.description||'',notes:[],seriesId:r.id,occurrenceKey:k,submittedAt:null,evalId:null};D.tasks.push(t);record('new','ایجاد نوبت تکراری: '+t.title,t.id);return t}
function generateDue(){let created=0,today=isoToday();for(const r of D.recurrences){if(r.state!=='active'||(!isAdmin()&&r.assignee!==APP.user?.uid)||(managerRecurring(r)&&!((r.visibility==='manager_private'&&isProjectControlsManager())||(r.visibility==='owner_private'&&isSystemOwner()))))continue;let cur=r.scheduleFrom||r.start,finish=r.end&&r.end<today?r.end:today;let checked=0;while(cur<=finish&&checked++<5000){if(rShould(r,cur)){const res=createInstance(r,cur);if(res)created++}cur=addDays(cur,1)}}return created}
function setPage(page,scope=null){if(!isAdmin()||page==='settings'||(page==='backup'&&!isSystemOwner()))return;U.homeFilter=scope;U.recReviewOnly=false;U.reviewTab=scope==='myreview'?'pending':scope==='approved'?'approved':'all';U.recurrenceTab=scope==='myrecReview'?'pending':'all';if(page==='tasks'){U.reviewOnly=false;if(navActionCount('tasks'))U.taskView='team';}if(page==='mine'){page='tasks';U.taskView='private'}U.preview=null;U.actor=APP.user?.uid||null;APP.readOnlyPreview=false;U.page=page;U.mobileNav=false;U.modal=null;U.edit=null;render();window.scrollTo(0,0)}
function openRole(role){if(!isAdmin()||!roles[role])return;U.preview=role;U.actor=APP.user.uid;U.roleTab='home';U.modal=null;U.mobileNav=false;APP.readOnlyPreview=true;render();window.scrollTo(0,0)}
function setRoleTab(tab,scope=null){if(tab!==U.roleTab&&['tasks','team'].includes(tab))resetInboxFilters();if(tab==='team'&&isStaffSupervisor())U.reviewProject='all';U.homeFilter=scope;U.recReviewOnly=false;U.reviewTab=scope==='myreview'?'pending':'all';U.recurrenceTab=scope==='myrecReview'?'pending':'all';U.roleTab=tab;U.mobileNav=false;U.modal=null;render();window.scrollTo(0,0)}

const privateStatusWrites=new Set();
async function changePrivateTaskStatus(taskId,newStatus){
 const t=D.tasks.find(x=>x.id===taskId);
 if(!t||!isAdmin()||!managerTask(t)||!canSeeTask(t)||!Object.hasOwn(statuses,newStatus)||newStatus===t.status)return;
 if(inlineTaskWrites.has(taskId))return;
 let reason='';if(newStatus==='blocked'||newStatus==='review'){
  const value=prompt(newStatus==='blocked'?'دلیل توقف کار شخصی را وارد کنید:':'توضیح انتظار برای تأیید یا پاسخ را بنویسید:',newStatus==='blocked'?t.blockReason||'':'');
  if(value===null){render();return}reason=value.trim();if(!reason){toast('ثبت دلیل الزامی است.',true);render();return}
 }
 await commitStatusMutation(t,newStatus,{reason,kind:'private-status'});
}
// Shared, server-confirmed status and ordinary note mutation for every role.
let lastDailyStatusFailure=null;
function transientDailyError(e){const code=String(e?.code||'').replace(/^firestore\//,'');return ['unavailable','deadline-exceeded','aborted'].includes(code)||/connection failed|client is offline|network error/i.test(String(e?.message||''))&&(!code||code==='unknown'||code==='internal');}
function dailyStatusPatchToLocal(id,prev,patch){
 for(const rows of [D.tasks,remoteD.tasks,...Object.values(APP.sources.tasks||{})]){
  const row=rows?.find(x=>x.id===id);if(row&&(String(row.updatedAt||'')===String(prev.updatedAt||'')||String(row.updatedAt||'')===String(patch.updatedAt||'')))Object.assign(row,copy(patch));
 }
}
async function commitStatusMutation(t,next,{note='',reason='',kind='inline-status'}={}){
 if(!t||!APP.approved||APP.readOnlyPreview||!canWriteTaskStatus(t)||isReviewPending(t)||isReviewApproved(t)||!Object.hasOwn(statuses,next)||inlineTaskWrites.has(t.id))return false;
 const changed=next!==t.status;if(!changed&&!note)return false;
 if(changed&&['blocked','review'].includes(next)&&!reason)return false;
 if(!navigator.onLine){render();toast('برای ثبت قطعی به اینترنت نیاز است.',true);return false}
 const id=t.id,uid=APP.user.uid,version=APP.workspaceVersion,cname=APP.remotePaths[id]||(t.seriesId?'recurrenceInstances':'tasks'),ref=doc(db,cname,id),prev=copy(t);
 const event=makeActivityEvent(changed?'status':'note',(kind==='daily-status'?'چک‌لیست روزانه '+taskDueText(t)+': ':'')+(changed?`تغییر وضعیت ${statuses[t.status]} ← ${statuses[next]}`:'ثبت یادداشت')+(reason?'؛ '+(next==='review'?'علت انتظار: ':'علت توقف: ')+reason:'')+(changed&&note?'؛ یادداشت ثبت شد':''),id,t),eventRef=doc(db,'activityHistory',event.id);
 const valid=()=>APP.user?.uid===uid&&APP.approved&&!APP.readOnlyPreview&&APP.workspaceVersion===version;
 inlineTaskWrites.add(id);render();
 let committedPatch=null,attempt=0,stage='queue',serverShape=null;
 try{
  await writeQueue;if(!valid())throw Error('حساب یا پنل تغییر کرده است.');
  if([...pendingOps.values()].some(op=>op.key==='tasks'&&op.id===id))throw Error('این فعالیت هنوز تغییر ذخیره‌نشده دارد؛ ابتدا آن را همگام کنید.');
  for(attempt=0;attempt<2;attempt++){
   try{
    await runTransaction(db,async tx=>{
     if(!valid())throw Error('حساب یا پنل تغییر کرده است.');
     stage='read-task';const snap=await tx.get(ref);if(!snap.exists())throw Error('این فعالیت در سرور وجود ندارد.');const current=snap.data();
     serverShape={visibility:current.visibility||null,status:current.status||null,reviewState:current.reviewState||null,assigneeIsActor:current.assigneeUid===uid,hasAssigneeUid:typeof current.assigneeUid==='string',hasCreatedByUid:typeof current.createdByUid==='string',hasEvaluation:!!current.evalId,hasWeight:Object.hasOwn(current,'weight')};
     if(attempt>0){stage='read-audit';const priorEvent=await tx.get(eventRef);if(priorEvent.exists()){
      if(priorEvent.data().actorUid!==uid||priorEvent.data().taskId!==id)throw Error('شناسه ثبت با عملیات فعلی مطابقت ندارد.');
      committedPatch=Object.fromEntries(['status','submittedAt','reviewState','firstSubmittedAt','lastSubmittedAt','updatedAt','notes','blockReason'].filter(k=>Object.hasOwn(current,k)).map(k=>[k,current[k]]));return;
     }}
     if(current.status!==prev.status||String(current.updatedAt||'')!==String(prev.updatedAt||'')||current.assigneeUid!==prev.assignee||current.visibility!==prev.visibility)throw Error('این فعالیت در دستگاه دیگری تغییر کرده است؛ دوباره بررسی کنید.');
     // Construct audit identity from the authoritative document, not a stale local copy.
     const privateRecord=managerTask(current);event.visibility=privateRecord?current.visibility:'team';event.ownerUid=privateRecord?current.assigneeUid:'';event.assigneeUid=current.assigneeUid;event.createdByUid=current.createdByUid||current.createdBy||uid;event.projectId=current.projectId||'';
     const today=isoToday(),nextNotes=Array.isArray(current.notes)?[...current.notes]:[];
     if(note)nextNotes.push({text:note,by:actorName(uid),byUid:uid,date:today});if(reason)nextNotes.push({text:(next==='blocked'?'دلیل توقف: ':'در انتظار تأیید یا پاسخ: ')+reason,by:actorName(uid),byUid:uid,system:true,date:today});
     committedPatch={updatedAt:event.at,...(changed?{status:next,submittedAt:['done','review'].includes(next)?today:null}:{}),...(changed&&next==='done'&&!privateRecord?{reviewState:'pending',firstSubmittedAt:current.firstSubmittedAt||today,lastSubmittedAt:today}:{}),...(next==='blocked'&&reason?{blockReason:reason}:{}),...(note||reason?{notes:nextNotes}:{})};
     stage='commit-task-and-history';tx.update(ref,committedPatch);tx.set(eventRef,toFirestore('events',event));
    });break;
   }catch(e){if(attempt!==0||!transientDailyError(e)||!valid()||!navigator.onLine)throw e;await new Promise(resolve=>setTimeout(resolve,350));}
  }
  if(!valid())return false;
  dailyStatusPatchToLocal(id,prev,committedPatch);rememberCommittedEvent(event);if(lastDailyStatusFailure?.documentId===id)lastDailyStatusFailure=null;toast(committedPatch.status===next||!changed?'تغییرات و تاریخچه روی Firebase ثبت شد.':'ثبت قبلی تأیید شد؛ وضعیت جدیدتر سرور حفظ شد.');return true;
 }catch(e){if(valid()){
  lastDailyStatusFailure={collection:cname,documentId:id,kind,status:next,stage,role:APP.role,workspace:ownerOperational()?'supervisor':isAdmin()?'admin':'staff',serverShape,code:e?.code||'unknown',message:String(e?.message||e).slice(0,300),at:new Date().toISOString()};console.warn('PCH status mutation failed',lastDailyStatusFailure);
  const code=String(e?.code||'').replace(/^firestore\//,'');toast(code==='permission-denied'?'Firebase مجوز ثبت وضعیت یا تاریخچه را رد کرد؛ اطلاعات تغییر نکرد. گزارش خطا را از بخش بیشتر دریافت کنید.':transientDailyError(e)?'ارتباط با Firebase قطع شد؛ ثبت قطعی تأیید نشد. پس از اتصال، دوباره بررسی کنید.':'ثبت وضعیت انجام نشد: '+String(e?.message||e),true);
 }return false;}
 finally{inlineTaskWrites.delete(id);if(valid())render();}
}
async function changeDailyCheck(id,checked){
 const t=D.tasks.find(x=>x.id===id);
 if(!t||!isDailyOccurrence(t)||t.due!==isoToday()||!canWriteTaskStatus(t)||APP.readOnlyPreview||!APP.approved||isReviewPending(t)||isReviewApproved(t)){render();return toast('امکان تغییر این نوبت وجود ندارد.',true)}
 return commitStatusMutation(t,checked?'done':'todo',{kind:'daily-status'});
}

function changeTaskStatus(task,newStatus){
 // Legacy entry point must use the same validated, server-confirmed workflow as the cards.
 const t=D.tasks.find(x=>x.id===task);if(!t||!canSeeTask(t)||isReviewPending(t)||isReviewApproved(t))return toast('این فعالیت در وضعیت بررسی یا تأیید قابل ویرایش نیست.',true);
 const el=[...document.querySelectorAll('[data-task-card]')].find(x=>x.dataset.taskCard===task);
 if(!el)return toast('فعالیت را در بخش وظایف باز کن و تغییر وضعیت را ثبت کن.',true);
 const selector=el.querySelector('[data-inline-field="status"]');if(!selector)return;
 selector.value=newStatus;saveInlineTask(task);
}

function updateTask(fd){const old=D.tasks.find(t=>t.id===U.edit),edit=!!old,title=String(fd.get('title')||'').trim(),due=jparse(fd.get('dueJ'));if(!title||!due)return toast('عنوان و تاریخ شمسی معتبر وارد کنید.',true);const projectId=String(fd.get('projectId')||''),requested=String(fd.get('assignee')||(isAdmin()?'':APP.user.uid)),managerPrivate=isAdmin()&&(requested===MANAGER_ID||(edit&&managerTask(old)&&requested===APP.user.uid)),assignee=managerPrivate?APP.user.uid:requested;if(!edit&&isStaffSupervisor()&&U.roleTab==='tasks'&&assignee!==APP.user.uid)return toast('برای ارجاع به کارکنان از نیروهای من استفاده کنید.',true);if(!edit&&isStaffSupervisor()&&U.roleTab==='team'&&assignee===APP.user.uid)return toast('برای ثبت فعالیت شخصی از کارهای من استفاده کنید.',true);if(projectId&&!proj(projectId))return toast('پروژه انتخاب‌شده معتبر نیست.',true);if(isAdmin()&&!managerPrivate&&(!assignee||assignee===MANAGER_ID))return toast('برای فعالیت تیمی ابتدا یک کارمند فعال انتخاب کن.',true);if(!isAdmin()&&(managerPrivate||!canAssignStaff(assignee,projectId)||!availableProject(projectId)))return toast('شما مجوز انتخاب این مسئول یا پروژه را ندارید.',true);if(assignee!==APP.user.uid&&!person(assignee)?.active)return toast('مسئول باید یک حساب تأییدشده باشد.',true);if(projectId&&assignee!==APP.user.uid&&!isOwnerDirectoryUser(person(assignee))&&!person(assignee)?.projects.includes(projectId))return toast('این مسئول به پروژه انتخاب‌شده دسترسی ندارد.',true);if(edit&&!isAdmin()&&assignee!==old.assignee)return toast('تغییر مسئول فعالیت ثبت‌شده فقط توسط مدیر امکان دارد.',true);if(edit&&(!canEditTask(old)||(!isAdmin()&&(isReviewPending(old)||isReviewApproved(old)))))return toast('امکان ویرایش این فعالیت در وضعیت بررسی یا تأیید وجود ندارد.',true);const desired=String(fd.get('status')||old?.status||'todo');if(!Object.hasOwn(statuses,desired))return toast('وضعیت نامعتبر است.',true);if(edit&&isReviewApproved(old)&&isAdmin()&&desired!==old.status&&!String(fd.get('editReason')||'').trim())return toast('برای تغییر وضعیت فعالیت تأییدشده باید دلیل وارد شود.',true);if(desired==='blocked'&&edit&&isAdmin()&&!String(fd.get('blockReason')||'').trim())return toast('برای وضعیت متوقف، دلیل توقف ضروری است.',true);if(desired==='review'&&edit&&isAdmin()&&old.status!=='review'&&!String(fd.get('reviewReason')||'').trim())return toast('برای وضعیت در انتظار تأیید یا پاسخ دیگران، توضیح الزامی است.',true);const taskWeight=fd.get('weight');const keepTaskWeight=edit&&!managerTask(old)&&String(taskWeight??'')===''&&!allowedWorkWeight(old.weight);if(isAdmin()&&!managerPrivate&&!allowedWorkWeight(taskWeight)&&!keepTaskWeight)return toast('وزن صحیح از ۱ تا ۱۰ را انتخاب کنید.',true);if(edit){if(isAdmin()&&managerTask(old)&&!managerPrivate&&!confirm('این فعالیت خصوصی با واگذاری به کارمند، برای مسئول جدید قابل مشاهده می‌شود. ادامه می‌دهید؟'))return;Object.assign(old,{title,projectId,assignee,due,priority:String(fd.get('priority')||'normal'),weight:managerPrivate?0:isAdmin()?(keepTaskWeight?(old.weight??0):Number(taskWeight)):(old.weight??0),visibility:managerPrivate?(isSystemOwner()?'owner_private':'manager_private'):'team',description:String(fd.get('description')||'').trim(),updatedAt:new Date().toISOString()});if(isAdmin()){if(desired==='blocked'){const reason=String(fd.get('blockReason')||'').trim();old.blockReason=reason;(old.notes||=[]).push({text:'دلیل توقف: '+reason,by:actorName(APP.user.uid),date:isoToday()})}if(desired==='review'&&old.status!=='review'){const reason=String(fd.get('reviewReason')||'').trim();(old.notes||=[]).push({text:'در انتظار تأیید یا پاسخ: '+reason,by:actorName(APP.user.uid),date:isoToday()})}old.status=desired;if(desired==='done'&&old.visibility==='team'&&!old.evalId){old.reviewState='pending';old.firstSubmittedAt=old.firstSubmittedAt||isoToday();old.lastSubmittedAt=isoToday()}}if(!isAdmin())(old.notes||=[]).push({text:'ویرایش فعالیت توسط '+actorName(APP.user.uid),by:actorName(APP.user.uid),date:isoToday()});record('edit','ویرایش فعالیت'+(fd.get('editReason')?'؛ علت: '+fd.get('editReason'):''),old.id)}else{const t={id:id('t'),title,projectId,assignee,due,priority:String(fd.get('priority')||'normal'),weight:managerPrivate?0:isAdmin()?Number(taskWeight):0,visibility:managerPrivate?(isSystemOwner()?'owner_private':'manager_private'):'team',description:String(fd.get('description')||'').trim(),status:'todo',createdBy:APP.user.uid,createdAt:isoToday(),updatedAt:new Date().toISOString(),notes:[],submittedAt:null,evalId:null};D.tasks.push(t);record('new','فعالیت جدید ثبت شد',t.id)}closeModal();save(edit?'فعالیت ویرایش شد.':'فعالیت ثبت شد.')}
function updateProject(fd){const p=proj(U.edit),name=String(fd.get('name')||'').trim();if(!name)return toast('نام پروژه ضروری است.',true);const reviewSupervisorUid=String(fd.get('reviewSupervisorUid')||'');if(reviewSupervisorUid&&!D.users.some(u=>u.id===reviewSupervisorUid&&u.role==='supervisor'&&u.active&&(!p||(u.projects||[]).includes(p.id))))return toast('سرپرست معتبر انتخاب کن.',true);const workOffDays=fd.getAll('offdays').map(Number).filter(x=>Number.isInteger(x)&&x>=0&&x<=6),holidayLabels=String(fd.get('holidaysJ')||'').split(/[،,;\n]+/).map(x=>x.trim()).filter(Boolean),holidays=holidayLabels.map(jparse);if(holidays.some(x=>!x))return toast('تاریخ یکی از تعطیلات پروژه معتبر نیست.',true);if(p){Object.assign(p,{name,code:String(fd.get('code')||''),location:String(fd.get('location')||''),reviewSupervisorUid,workOffDays,holidays});record('edit','ویرایش پروژه '+name,p.id)}else{const x={id:id('p'),name,code:String(fd.get('code')||''),location:String(fd.get('location')||''),reviewSupervisorUid,workOffDays,holidays};D.projects.push(x);record('new','ایجاد پروژه '+name,x.id)}closeModal();save('پروژه ذخیره شد.')}
let rejoinApproving=false;
async function approveRejoiningMember(uid,values){
 if(!isAdmin()||rejoinApproving||uid===APP.user?.uid||isOwnerDirectoryUser(person(uid)))return false;
 const adminUid=APP.user.uid;rejoinApproving=true;
 try{await runTransaction(db,async tx=>{const uref=doc(db,'users',uid),rref=doc(db,'membershipRequests',uid),u=await tx.get(uref),r=await tx.get(rref);
 if(!u.exists()||u.data().status!=='disabled'||u.data().removed!==true||!r.exists()||r.data().status!=='pending'||r.data().uid!==uid||r.data().email!==u.data().email)throw Error('درخواست عضویت مجدد معتبر نیست یا قبلاً بررسی شده است.');
 tx.update(uref,{name:values.name,role:values.role,projectIds:values.projects,status:'active',removed:false,directoryHidden:false,reactivatedAt:serverTimestamp(),reactivatedByUid:adminUid});
 tx.update(rref,{status:'approved',reviewedByUid:adminUid,reviewedAt:serverTimestamp()});
 });if(APP.user?.uid===adminUid){closeModal();toast('عضویت مجدد تأیید شد؛ سوابق قبلی محفوظ است.');render();}return true;
 }catch(e){toast('تأیید عضویت مجدد ناموفق: '+authMessage(e),true);return false;}finally{rejoinApproving=false;}
}
function updateUser(fd){if(!isAdmin())return;const existing=person(U.edit),req=D.requests.find(x=>x.id===U.edit),name=String(fd.get('name')||'').trim(),email=String(fd.get('email')||'').trim().toLowerCase(),role=String(fd.get('role'));if(!name||!email.includes('@')||!roles[role])return toast('نام، ایمیل و سمت معتبر وارد کنید.',true);if(!existing&&!req)return toast('درخواست ثبت‌نام معتبر پیدا نشد.',true);const projects=fd.getAll('projects').map(String).filter(x=>!!proj(x));if(existing?.removed&&req?.status==='pending'){if(fd.get('active')!=='yes')return toast('برای تأیید عضویت مجدد وضعیت فعال را انتخاب کن؛ در غیر این صورت درخواست را رد کن.',true);return approveRejoiningMember(existing.id,{name,role,projects});}if(existing)Object.assign(existing,{name,role,projects,active:!existing.removed&&fd.get('active')==='yes'});else{D.users.push({id:req.id,uid:req.id,name,email,role,projects,active:fd.get('active')==='yes',status:fd.get('active')==='yes'?'active':'disabled'});req.status='approved';req.reviewedByUid=APP.user.uid;req.reviewedAt=new Date().toISOString()}record('user',(existing?'ویرایش':'تأیید')+' کاربر '+name,existing?.id||'');closeModal();save(existing?'اطلاعات کاربر ذخیره شد.':'حساب بر اساس UID ثبت‌نام‌شده تأیید شد.')}
async function resetMemberPassword(uid){if(!isAdmin())return;const u=directoryMembers().find(x=>x.id===uid);if(!u||u.removed||isOwnerDirectoryUser(u)||(u.directoryManager&&!isSystemOwner()))return toast('این حساب قابل تغییر نیست.',true);if(!confirm(`لینک تعیین رمز جدید به ${u.email} ارسال شود؟\nرمز فعلی قابل مشاهده یا ارسال نیست.`))return;try{await sendPasswordResetEmail(auth,u.email);toast('درخواست بازیابی رمز ارسال شد؛ کاربر پوشه Spam را هم بررسی کند.')}catch(err){toast('ارسال لینک ناموفق بود: '+authMessage(err),true)}}
async function manageManagerAccess(action,uid){
 if(!isSystemOwner())return toast('فقط مالک سیستم می‌تواند دسترسی مدیر کنترل پروژه را تغییر دهد.',true);
 const m=teamManagerDirectory.find(x=>x.id===uid);
 if(!m||String(m.email||'').toLowerCase()!==MANAGER_EMAIL)return toast('حساب مدیریتی معتبر نیست.',true);
 const active=action==='restore';
 if(!['revoke','restore'].includes(action)||m.active===active)return;
 if(!confirm(`آیا ${active?'دسترسی آقای وثوق دوباره فعال شود؟':'دسترسی آقای وثوق لغو شود؟'}\nسوابق وظایف و ارزیابی‌ها باقی می‌مانند.`))return;
 try{await updateDoc(doc(db,'adminAccess',uid),{active});teamManagerDirectory=teamManagerDirectory.map(x=>x.id===uid?{...x,active}:x);render();toast(active?'دسترسی مدیر کنترل پروژه فعال شد.':'دسترسی مدیر کنترل پروژه لغو شد.')}
 catch(err){toast('تغییر دسترسی ثبت نشد: '+(err?.message||'خطای سرور'),true)}
}
const purgingMembers=new Set();
function canPurgeRemovedMember(u){return !!(isAdmin()&&u&&u.removed===true&&!u.active&&u.directoryHidden!==true&&u.id!==APP.user?.uid&&!isOwnerDirectoryUser(u)&&!u.directoryManager&&String(u.email||'').toLowerCase()!==MANAGER_EMAIL&&!teamManagerDirectory.some(m=>m.id===u.id));}
async function purgeRemovedMember(uid){
 const u=person(uid);if(!canPurgeRemovedMember(u)||purgingMembers.has(uid))return false;
 if(!confirm(`«${u.name}» از فهرست حذف‌شده‌ها نیز پاک شود؟\nسوابق، شناسه و حساب ورود حفظ می‌شوند؛ عضویت مجدد نیاز به تأیید مدیر دارد.`))return false;
 if(!navigator.onLine){toast('برای حذف از فهرست به اینترنت نیاز است.',true);return false;}
 const actor=APP.user.uid;purgingMembers.add(uid);
 try{await writeQueue;if(!canPurgeRemovedMember(person(uid))||APP.user?.uid!==actor)throw Error('دسترسی یا وضعیت حساب تغییر کرده است.');
 await runTransaction(db,async tx=>{const ref=doc(db,'users',uid),snap=await tx.get(ref);if(!snap.exists())throw Error('حساب یافت نشد.');const data=snap.data();if(data.removed!==true||data.status!=='disabled'||[OWNER_EMAIL,MANAGER_EMAIL].includes(String(data.email||'').toLowerCase()))throw Error('حذف این حساب مجاز نیست.');if(data.directoryHidden===true)return;tx.update(ref,{directoryHidden:true,directoryHiddenAt:serverTimestamp(),directoryHiddenByUid:actor});});
 if(APP.user?.uid===actor){const current=person(uid);if(current&&current.removed&&!current.active)current.directoryHidden=true;U.teamExpanded=null;render();toast('حساب از فهرست حذف‌شده‌ها پاک شد؛ سوابق محفوظ است.');}return true;
 }catch(e){if(APP.user?.uid===actor)toast('حذف از فهرست ناموفق: '+authMessage(e),true);return false;}finally{purgingMembers.delete(uid);}
}
function manageMember(action,uid){if(!isAdmin())return;
 if(teamManagerDirectory.some(m=>m.id===uid)){if(action==='revoke'||action==='restore')return manageManagerAccess(action,uid);return toast('حذف کامل مدیر کنترل پروژه از این بخش مجاز نیست.',true);}
const u=person(uid);if(!u||uid===APP.user?.uid||isOwnerDirectoryUser(u))return toast('این حساب قابل تغییر نیست.',true);if(action==='revoke'){if(!u.active||!confirm(`دسترسی ${u.name} لغو شود؟ وظایف و تاریخچه باقی می‌مانند.`))return;u.active=false;u.revokedAt=new Date().toISOString();u.revokedByUid=APP.user.uid;record('user','لغو دسترسی '+u.email,uid);save('درخواست لغو دسترسی برای Firebase ثبت شد.')}else if(action==='remove'){if(u.removed)return;const answer=prompt(`حذف کامل «${u.name}» از فهرست فعال اپ؟\nدسترسی لغو می‌شود و سوابق وظایف محفوظ می‌مانند.\nبرای تأیید عبارت «حذف» را وارد کنید:`);if(answer!=='حذف')return toast('حذف لغو شد.');u.active=false;u.removed=true;u.removedAt=new Date().toISOString();u.removedByUid=APP.user.uid;record('user','حذف حساب از فهرست اپ و لغو دسترسی '+u.email,uid);save('حساب از فهرست فعال خارج شد؛ سوابق حفظ شده‌اند. توجه: حذف از Firebase Authentication نیازمند سرویس مدیریتی امن است.')}else if(action==='restore'){if(u.active||u.removed)return;if(!confirm(`دسترسی ${u.name} دوباره فعال شود؟`))return;u.active=true;delete u.revokedAt;delete u.revokedByUid;record('user','فعال‌سازی دسترسی '+u.email,uid);save('درخواست فعال‌سازی در Firebase ثبت شد.')}}

function updateRecurring(fd){
 const r=D.recurrences.find(x=>x.id===U.edit),title=String(fd.get('title')||'').trim(),start=jparse(fd.get('startJ')),
 end=fd.get('endJ')&&String(fd.get('endJ')).trim()!=='—'?jparse(fd.get('endJ')):null,
 who=String(fd.get('assignee')||(isAdmin()?'':APP.user.uid));
 if(!title||!start)return toast('عنوان و تاریخ شروع شمسی معتبر وارد کنید.',true);
 if(fd.get('endJ')&&String(fd.get('endJ')).trim()!=='—'&&!end)return toast('تاریخ پایان شمسی معتبر نیست.',true);
 if(end&&end<start)return toast('پایان برنامه نباید قبل از شروع باشد.',true);
 const pid=String(fd.get('projectId')||'');
 if(pid&&!proj(pid))return toast('پروژه نامعتبر است.',true);
 if(!isAdmin()&&(who===MANAGER_ID||!canAssignStaff(who,pid)||!availableProject(pid)))return toast('دسترسی کافی برای این مورد ندارید.',true);
 const managerPrivate=isAdmin()&&(who===MANAGER_ID||(r&&managerRecurring(r)&&who===APP.user.uid));const assigned=managerPrivate?APP.user.uid:who;if(isAdmin()&&!managerPrivate&&(!assigned||assigned===MANAGER_ID))return toast('برای برنامه تیمی ابتدا یک کارمند فعال انتخاب کن.',true);if(pid&&assigned!==APP.user.uid&&!isOwnerDirectoryUser(person(assigned))&&!person(assigned)?.projects.includes(pid))return toast('این مسئول به پروژه انتخاب‌شده دسترسی ندارد.',true);
 const frequency=String(fd.get('frequency')||'weekly');
 if(!Object.hasOwn(freqNames,frequency))return toast('نوع تکرار نامعتبر است.',true);
 const intervalDays=frequency==='interval'?Number(fd.get('intervalDays')):1;
 if(frequency==='interval'&&(!Number.isInteger(intervalDays)||intervalDays<1||intervalDays>365))return toast('فاصله تکرار باید عدد صحیح بین ۱ تا ۳۶۵ روز باشد.',true);
 const intervalBasis=frequency==='interval'?String(fd.get('intervalBasis')||'calendar'):'calendar';
 if(!['calendar','work'].includes(intervalBasis))return toast('مبنای روزها نامعتبر است.',true);
 const weekday=frequency==='weekly'?Number(fd.get('weekday')):0;
 if(frequency==='weekly'&&(!Number.isInteger(weekday)||weekday<0||weekday>6))return toast('روز هفتگی نامعتبر است.',true);
 const monthDay=frequency==='monthly'?String(fd.get('monthDay')||'lastWork'):'lastWork';
 if(frequency==='monthly'&&monthDay!=='lastWork'&&(!/^\d+$/.test(monthDay)||+monthDay<1||+monthDay>31))return toast('روز ماهانه نامعتبر است.',true);
 // هر نوع تکرار فقط از کنترل‌های فعال همان نوع اطلاعات می‌گیرد.
 const workOnly=frequency==='daily'?fd.has('dailyWorkOnly'):frequency==='monthly'?(monthDay==='lastWork'||fd.has('monthlyWorkOnly')):false;
 const chooseWeight=isAdmin()&&!managerPrivate&&(!r||['active','paused'].includes(r.state)),rawWeight=fd.get('weight'),keepSeriesWeight=!!r&&String(rawWeight??'')===''&&!allowedWorkWeight(r.weight);
 if(chooseWeight&&!allowedWorkWeight(rawWeight)&&!keepSeriesWeight)return toast('وزن صحیح از ۱ تا ۱۰ را انتخاب کنید.',true);
 const v={title,start,end,projectId:pid,assignee:assigned,frequency,weekday,monthDay,intervalDays,intervalBasis,
  weight:managerPrivate?0:chooseWeight&&!keepSeriesWeight?Number(rawWeight):(r?.weight??0),visibility:managerPrivate?(isSystemOwner()?'owner_private':'manager_private'):'team',workOnly,description:String(fd.get('description')||'').trim()};
 if(!r&&isAdmin()&&!managerPrivate&&!allowedWorkWeight(v.weight))return toast('وزن هر نوبت را انتخاب کنید.',true);if(r){if(!isAdmin())return toast('ویرایش برنامه تکراری فقط توسط مدیر انجام می‌شود.',true);
  const changed=['start','frequency','weekday','monthDay','workOnly','intervalDays','intervalBasis'].some(k=>String(r[k]??'')!==String(v[k]??''));
  Object.assign(r,v);
  if(changed){const newStart=start>isoToday()?start:isoToday();r.scheduleFrom=newStart;r.scheduleAnchor=newStart}
  record('edit','ویرایش برنامه تکراری '+title,r.id)}
 else{const obj={id:id('rr'),...v,state:isAdmin()?'active':'pending',createdBy:APP.user.uid,excluded:[]};D.recurrences.push(obj);record('new','ثبت برنامه تکراری '+title,obj.id)}
 closeModal();if(!isAdmin())U.roleTab='recurring';generateDue();save(r?'برنامه ویرایش شد.':isAdmin()?'برنامه تکراری ایجاد شد.':'درخواست برنامه برای بررسی مسئول مربوطه ارسال شد.')
}
async function updateGrade(fd){const t=D.tasks.find(x=>x.id===U.edit);
 if(!canReviewTask(t)||!t||t.status!=='done'||(!isReviewPending(t)&&!isAdmin()))return toast('مجوز بررسی فعالیت وجود ندارد.',true);
 const delivered=jparse(fd.get('deliveredJ')),quality=Number(fd.get('quality')),chosenWeight=Number(fd.get('weight')),localPolicy=gradeWeightPolicy(t);
 if(!delivered||!Number.isInteger(quality)||quality<1||quality>5||(!localPolicy.locked&&!allowedWorkWeight(chosenWeight)))return toast('تاریخ، کیفیت یا وزن نامعتبر است.',true);
 if(localPolicy.locked&&localPolicy.weight===null)return toast('وزن مصوب تعهد یافت نشد؛ ابتدا تعهد اصلی را بررسی کنید.',true);
 const excused=fd.has('excused'),feedback=String(fd.get('feedback')||'').trim(),revisionReason=String(fd.get('revisionReason')||'').trim(),overrideReason=String(fd.get('overrideReason')||'').trim();if(isAdmin()&&isReviewApproved(t)&&!revisionReason)return toast('دلیل بازنگری ارزیابی ضروری است.',true);if(isAdmin()&&isReviewPending(t)&&proj(t.projectId)?.reviewSupervisorUid&&proj(t.projectId).reviewSupervisorUid!==t.assignee&&!overrideReason)return toast('برای تأیید مستقیم به‌جای سرپرست دلیل لازم است.',true);
 const ref=doc(db,APP.remotePaths[t.id]||(t.seriesId?'recurrenceInstances':'tasks'),t.id),eid=id('ev'),stamp=new Date().toISOString();
 try{await runTransaction(db,async tx=>{const snap=await tx.get(ref);if(!snap.exists())throw new Error('فعالیت حذف شده است.');const current=snap.data();
 if(current.assigneeUid===APP.user.uid&&!isSystemOwner())throw new Error('ارزیابی خود فقط در پنل مالک سیستم مجاز است.');
 if(current.visibility!=='team'||current.assigneeUid!==t.assignee||current.projectId!==t.projectId)throw new Error('اطلاعات فعالیت تغییر کرده است.');
 if(current.status!=='done'||(!isAdmin()&&(current.reviewState==='approved'||current.evalId)))throw new Error('این کار دیگر در انتظار بررسی نیست.');
 if(current.updatedAt!==t.updatedAt)throw new Error('فعالیت توسط کاربر دیگری تغییر کرده؛ دوباره بررسی کن.');
 let source=null;
 if(current.seriesId&&!allowedWorkWeight(current.weight)){
  const parent=await tx.get(doc(db,'recurrences',current.seriesId));
  if(!parent.exists())throw new Error('تعهد اصلی یافت نشد؛ وزن مصوب قابل بازیابی نیست.');
  source={...parent.data(),id:current.seriesId};
 }
 const serverPolicy=gradeWeightPolicy(current,source);
 if(serverPolicy.locked!==localPolicy.locked||(serverPolicy.locked&&serverPolicy.weight!==localPolicy.weight))throw new Error('وزن مصوب تغییر کرده است؛ فرم را دوباره باز کنید.');
 const weight=serverPolicy.locked?serverPolicy.weight:chosenWeight;
 if(!allowedWorkWeight(weight))throw new Error('وزن مصوب یا انتخاب‌شده معتبر نیست.');
 const first=String(current.firstSubmittedAt||current.submittedAt||delivered),previous=String(current.lastSubmittedAt||current.submittedAt||delivered);
 const late=effectiveReviewDelay(current,delivered);
 const timing=excused?100:Math.max(0,100-late*15),score=Math.round(quality*20*.6+timing*.4);
 const evaluation={id:eid,taskId:t.id,assigneeUid:current.assigneeUid,assignee:current.assigneeUid,projectId:current.projectId,quality,weight,timing,score,excused,deliveredAt:delivered,firstSubmittedAt:first,at:stamp,date:isoToday(),byUid:APP.user.uid,feedback,revisionReason,overrideReason,previousId:current.evalId||null};
 tx.set(doc(db,'evaluations',eid),evaluation);
 tx.update(ref,{reviewState:'approved',reviewedAt:stamp,reviewedByUid:APP.user.uid,evalId:eid,weight,updatedAt:stamp});
 const evtId=id('evt');tx.set(doc(db,'activityHistory',evtId),{kind:'review_approved',text:(current.assigneeUid===APP.user.uid?'خودارزیابی توسط مالک سیستم؛ ':'')+(revisionReason?'بازنگری ارزیابی با دلیل: '+revisionReason:overrideReason?'تأیید مستقیم مدیر؛ دلیل: '+overrideReason:'تأیید فعالیت و ثبت ارزیابی'),projectId:current.projectId,taskId:t.id,entity:t.id,actorUid:APP.user.uid,createdByUid:current.createdByUid||APP.user.uid,assigneeUid:current.assigneeUid,visibility:'team',ownerUid:'',by:actorName(APP.user.uid),at:stamp});
 });closeModal();toast('تأیید و ارزیابی با موفقیت در Firebase ثبت شد.');render();
 }catch(err){toast('ثبت تأیید ناموفق بود: '+authMessage(err),true)}
}
async function returnForCorrection(fd){const t=D.tasks.find(x=>x.id===U.edit),reason=String(fd.get('reason')||'').trim();
 if(!t||!canReviewTask(t)||!isReviewPending(t)||!reason)return toast('فعالیت یا دلیل بازگشت معتبر نیست.',true);
 if(reason.length>1200)return toast('توضیح طولانی است.',true);
 const ref=doc(db,APP.remotePaths[t.id]||(t.seriesId?'recurrenceInstances':'tasks'),t.id),stamp=new Date().toISOString();
 try{await runTransaction(db,async tx=>{const snap=await tx.get(ref);if(!snap.exists())throw new Error('فعالیت یافت نشد.');const current=snap.data();
 if(current.status!=='done'||current.reviewState==='approved'||current.evalId)throw new Error('این فعالیت دیگر منتظر بررسی نیست.');
 if(current.updatedAt!==t.updatedAt)throw new Error('فعالیت اخیراً تغییر کرده است.');
 const notes=[...(current.notes||[]),{text:'بازگشت برای اصلاح: '+reason,by:actorName(APP.user.uid),date:isoToday()}];
 tx.update(ref,{status:'doing',reviewState:'returned',returnReason:reason,returnCount:(Number(current.returnCount)||0)+1,returnedAt:stamp,returnedByUid:APP.user.uid,reviewWaitingDays:(Number(current.reviewWaitingDays)||0)+reviewWaitDays(current,current.lastSubmittedAt||current.submittedAt||isoToday(),isoToday()),notes,updatedAt:stamp});
 const evt=id('evt');tx.set(doc(db,'activityHistory',evt),{kind:'review_returned',text:'بازگشت برای اصلاح: '+reason,projectId:current.projectId,taskId:t.id,entity:t.id,actorUid:APP.user.uid,createdByUid:current.createdByUid||APP.user.uid,assigneeUid:current.assigneeUid,visibility:'team',ownerUid:'',by:actorName(APP.user.uid),at:stamp});
 });closeModal();toast('فعالیت برای اصلاح به مسئول بازگردانده شد.');render();
 }catch(err){toast('بازگشت ثبت نشد: '+authMessage(err),true)}
}

function download(name,data,mime){const u=URL.createObjectURL(new Blob([data],{type:mime}));const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
const csv=rows=>'\ufeff'+rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
// Standard uncompressed ZIP, no external CDN or dependency.
function pchZip(files){const enc=new TextEncoder(),parts=[],central=[];let offset=0;const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});const crc=b=>{let c=0xffffffff;for(const v of b)c=crcTable[(c^v)&255]^(c>>>8);return (c^0xffffffff)>>>0};function buf(n){const a=new Uint8Array(n),v=new DataView(a.buffer);return {a,u16:(i,x)=>v.setUint16(i,x,true),u32:(i,x)=>v.setUint32(i,x,true)}}for(const [name,data] of files){const n=enc.encode(name),b=typeof data==='string'?enc.encode(data):new Uint8Array(data),c=crc(b);if(offset+b.length>0xffffffff)throw Error('حجم ZIP بیش از حد است.');const h=buf(30);h.u32(0,0x04034b50);h.u16(4,20);h.u16(6,0x800);h.u16(12,33);h.u32(14,c);h.u32(18,b.length);h.u32(22,b.length);h.u16(26,n.length);parts.push(h.a,n,b);const d=buf(46);d.u32(0,0x02014b50);d.u16(4,20);d.u16(6,20);d.u16(8,0x800);d.u16(14,33);d.u32(16,c);d.u32(20,b.length);d.u32(24,b.length);d.u16(28,n.length);d.u32(42,offset);central.push(d.a,n);offset+=30+n.length+b.length}const size=central.reduce((a,b)=>a+b.length,0),end=buf(22);end.u32(0,0x06054b50);end.u16(8,files.length);end.u16(10,files.length);end.u32(12,size);end.u32(16,offset);return new Blob([...parts,...central,end.a],{type:'application/zip'})}
const backupRules="rules_version = '2';\nservice cloud.firestore {\n match /databases/{database}/documents {\n  function signed(){return request.auth!=null;}\n  function accessPath(){return /databases/$(database)/documents/adminAccess/$(request.auth.uid);}\n  function hasAccess(){return signed()&&exists(accessPath());}\n  function role(){return hasAccess()?get(accessPath()).data.role:'';}\n  function active(){return hasAccess()&&get(accessPath()).data.active==true;}\n  function pm(){return active()&&role()=='projectControlsManager';}\n  function owner(){return active()&&role()=='systemOwner';}\n  function admin(){return pm()||owner();}\n  function profilePath(){return /databases/$(database)/documents/users/$(request.auth.uid);}\n  function hasProfile(){return signed()&&exists(profilePath());}\n  function profile(){return get(profilePath()).data;}\n  function staff(r){return r in ['supervisor','senior','expert','intern'];}\n  function activeStaff(){return hasProfile()&&profile().status=='active'&&staff(profile().role);}\n  function supervisor(){return activeStaff()&&profile().role=='supervisor';}\n  function isReviewerFor(pid){return supervisor()&&pid is string&&pid!=''&&pid in profile().projectIds&&exists(/databases/$(database)/documents/projects/$(pid))&&get(/databases/$(database)/documents/projects/$(pid)).data.get('reviewSupervisorUid','')==request.auth.uid;}\n  function assignSubordinate(uid,pid){return isReviewerFor(pid)&&uid is string&&uid!=request.auth.uid&&exists(/databases/$(database)/documents/users/$(uid))&&get(/databases/$(database)/documents/users/$(uid)).data.status=='active'&&get(/databases/$(database)/documents/users/$(uid)).data.role in ['senior','expert','intern']&&pid in get(/databases/$(database)/documents/users/$(uid)).data.get('projectIds',[]);}\n  function canReview(d){return d.visibility=='team'&&d.projectId is string&&(admin()||isReviewerFor(d.projectId))&&(d.assigneeUid!=request.auth.uid||owner());}\n  function reviewTaskTransition(d){return canReview(d)&&d.status=='done'&&d.get('reviewState','pending')!='approved'&&d.get('evalId',null)==null&&request.resource.data.createdByUid==d.createdByUid&&request.resource.data.assigneeUid==d.assigneeUid&&request.resource.data.projectId==d.projectId;\n  }\n  function validReviewWeight(w){return w is int && w>=1 && w<=10;}\n  // Zero remains valid for unweighted/private legacy data. Review always requires 1–10.\n  function validStoredWeight(d){return d.get('weight',0)==0||validReviewWeight(d.get('weight',0));}\n  function validWeightUpdate(d){return request.resource.data.get('weight',0)==d.get('weight',0)||validStoredWeight(request.resource.data);}\n  // V25.25: grade weight is immutable once assigned. For legacy occurrences\n  // without a snapshot, accept only the verified original recurrence weight.\n  function gradeWeightMatches(d,w){\n    let sid=d.get('seriesId','');\n    return validReviewWeight(d.get('weight',0)) ? w==d.weight :\n      (sid==null||sid=='' ? validReviewWeight(w) :\n        (sid is string&&exists(recurrencePath(sid))&&\n          get(recurrencePath(sid)).data.visibility=='team'&&\n          get(recurrencePath(sid)).data.state in ['active','paused']&&\n          get(recurrencePath(sid)).data.assigneeUid==d.assigneeUid&&\n          get(recurrencePath(sid)).data.projectId==d.projectId&&\n          validReviewWeight(get(recurrencePath(sid)).data.get('weight',0))&&\n          w==get(recurrencePath(sid)).data.weight));\n  }\n  function evaluationWeightMatches(e){\n    return (exists(taskPath(e.taskId))&&gradeWeightMatches(get(taskPath(e.taskId)).data,e.weight))||\n      (!exists(taskPath(e.taskId))&&exists(instancePath(e.taskId))&&gradeWeightMatches(get(instancePath(e.taskId)).data,e.weight));\n  }\n  function approvedAfterForEvaluation(e,id){\n    return (existsAfter(/databases/$(database)/documents/tasks/$(e.taskId))\n      &&getAfter(/databases/$(database)/documents/tasks/$(e.taskId)).data.evalId==id\n      &&getAfter(/databases/$(database)/documents/tasks/$(e.taskId)).data.reviewState=='approved'\n      &&getAfter(/databases/$(database)/documents/tasks/$(e.taskId)).data.assigneeUid==e.assigneeUid&&getAfter(/databases/$(database)/documents/tasks/$(e.taskId)).data.projectId==e.projectId\n      &&getAfter(/databases/$(database)/documents/tasks/$(e.taskId)).data.reviewedByUid==request.auth.uid&&getAfter(/databases/$(database)/documents/tasks/$(e.taskId)).data.weight==e.weight)\n    ||(existsAfter(/databases/$(database)/documents/recurrenceInstances/$(e.taskId))\n      &&getAfter(/databases/$(database)/documents/recurrenceInstances/$(e.taskId)).data.evalId==id\n      &&getAfter(/databases/$(database)/documents/recurrenceInstances/$(e.taskId)).data.reviewState=='approved'\n      &&getAfter(/databases/$(database)/documents/recurrenceInstances/$(e.taskId)).data.assigneeUid==e.assigneeUid&&getAfter(/databases/$(database)/documents/recurrenceInstances/$(e.taskId)).data.projectId==e.projectId\n      &&getAfter(/databases/$(database)/documents/recurrenceInstances/$(e.taskId)).data.reviewedByUid==request.auth.uid&&getAfter(/databases/$(database)/documents/recurrenceInstances/$(e.taskId)).data.weight==e.weight);\n  }\n  function approveTaskUpdate(d,id){return reviewTaskTransition(d)&&request.resource.data.status=='done'&&request.resource.data.reviewState=='approved'&&request.resource.data.reviewedByUid==request.auth.uid&&request.resource.data.reviewedAt is string&&request.resource.data.evalId is string&&request.resource.data.evalId.size()>2&&validReviewWeight(request.resource.data.weight)&&request.resource.data.diff(d).affectedKeys().hasOnly(['reviewState','reviewedAt','reviewedByUid','evalId','weight','updatedAt'])&&existsAfter(/databases/$(database)/documents/evaluations/$(request.resource.data.evalId))&&getAfter(/databases/$(database)/documents/evaluations/$(request.resource.data.evalId)).data.taskId==id&&getAfter(/databases/$(database)/documents/evaluations/$(request.resource.data.evalId)).data.byUid==request.auth.uid;}\n  // V25.19: a manager revision keeps previous evaluations immutable.\n  function reviseTaskGrade(d,id){return admin()&&canReview(d)&&d.status=='done'&&d.get('reviewState','')=='approved'&&d.get('evalId',null) is string&&request.resource.data.status=='done'&&request.resource.data.reviewState=='approved'&&request.resource.data.reviewedByUid==request.auth.uid&&request.resource.data.reviewedAt is string&&request.resource.data.evalId is string&&request.resource.data.evalId!=d.evalId&&validReviewWeight(request.resource.data.weight)&&request.resource.data.diff(d).affectedKeys().hasOnly(['reviewState','reviewedAt','reviewedByUid','evalId','weight','updatedAt'])&&existsAfter(/databases/$(database)/documents/evaluations/$(request.resource.data.evalId))&&getAfter(/databases/$(database)/documents/evaluations/$(request.resource.data.evalId)).data.taskId==id&&getAfter(/databases/$(database)/documents/evaluations/$(request.resource.data.evalId)).data.byUid==request.auth.uid&&getAfter(/databases/$(database)/documents/evaluations/$(request.resource.data.evalId)).data.previousId==d.evalId&&getAfter(/databases/$(database)/documents/evaluations/$(request.resource.data.evalId)).data.revisionReason is string&&getAfter(/databases/$(database)/documents/evaluations/$(request.resource.data.evalId)).data.revisionReason.size()>0;}\n  function returnTaskUpdate(d){return reviewTaskTransition(d)&&request.resource.data.status=='doing'&&request.resource.data.reviewState=='returned'&&request.resource.data.returnReason is string&&request.resource.data.returnReason.size()>0&&request.resource.data.returnReason.size()<=1200&&request.resource.data.returnCount==d.get('returnCount',0)+1&&request.resource.data.returnedByUid==request.auth.uid&&request.resource.data.reviewWaitingDays is number&&request.resource.data.reviewWaitingDays>=d.get('reviewWaitingDays',0)&&request.resource.data.reviewWaitingDays<=d.get('reviewWaitingDays',0)+366&&request.resource.data.notes is list&&request.resource.data.notes.size()==d.get('notes',[]).size()+1&&request.resource.data.diff(d).affectedKeys().hasOnly(['status','reviewState','returnReason','returnCount','returnedAt','returnedByUid','notes','updatedAt','reviewWaitingDays']);}\n\n  // Main owner may be listed as an operational supervisor, but another admin\n  // must not revoke or overwrite that directory identity.\n  function isProtectedOwnerDirectory(uid){return exists(/databases/$(database)/documents/adminAccess/$(uid))&&get(/databases/$(database)/documents/adminAccess/$(uid)).data.role=='systemOwner';}\n  function validStatus(d){return d.status in ['todo','doing','blocked','review','done']&&(d.status!='blocked'||(d.blockReason is string&&d.blockReason.size()>0));}\n  function teamRead(d){return admin()||(activeStaff()&&(d.createdByUid==request.auth.uid||d.assigneeUid==request.auth.uid||isReviewerFor(d.projectId)));}\n  function readTask(d){return d.visibility=='manager_private'?(pm()&&d.assigneeUid==request.auth.uid):d.visibility=='owner_private'?(owner()&&d.assigneeUid==request.auth.uid):teamRead(d);}\n  function projectOk(p){return p==''||admin()||(activeStaff()&&p in profile().projectIds);}\n  function recurrencePath(s){return /databases/$(database)/documents/recurrences/$(s);}\n  function taskPath(id){return /databases/$(database)/documents/tasks/$(id);}\n  function instancePath(id){return /databases/$(database)/documents/recurrenceInstances/$(id);}\n  function eventPath(id){return /databases/$(database)/documents/activityHistory/$(id);}\n  // Effective origin is the recurrence author, not the device that created the occurrence.\n  function ownOrigin(d){return activeStaff()&&(d.visibility=='team')&&(d.assigneeUid==request.auth.uid||assignSubordinate(d.assigneeUid,d.projectId))&&\n    (d.get('seriesId','')==''?d.createdByUid==request.auth.uid:\n      (exists(recurrencePath(d.seriesId))&&get(recurrencePath(d.seriesId)).data.createdByUid==request.auth.uid));}\n  function canStaffDelete(d){return ownOrigin(d)&&d.status!='done';}\n  function staffTaskFields(d){return ownOrigin(d)?\n    ['title','projectId','due','priority','description','status','blockReason','notes','submittedAt','updatedAt','reviewState','firstSubmittedAt','lastSubmittedAt']:\n    ['status','blockReason','notes','submittedAt','updatedAt','reviewState','firstSubmittedAt','lastSubmittedAt'];}\n  function canCreateDeletionMarker(id){return admin()||(activeStaff()&&\n    ((exists(taskPath(id))&&canStaffDelete(get(taskPath(id)).data))||\n     (exists(instancePath(id))&&canStaffDelete(get(instancePath(id)).data))));}\n\n  function deletionPath(id){return /databases/$(database)/documents/deletedTasks/$(id);}\n  // Any role may materialize an existing approved occurrence, but cannot invent\n  // the assignee, visibility, project, or manager-assigned weight.\n  function createOccurrence(d){\n    return (admin()||activeStaff())&&(d.assigneeUid!=request.auth.uid||(d.get('evalId',null)==null&&d.get('reviewState','')!='approved'))&&d.seriesId is string&&exists(recurrencePath(d.seriesId))\n      &&get(recurrencePath(d.seriesId)).data.state=='active'\n      &&d.createdByUid==get(recurrencePath(d.seriesId)).data.createdByUid&&d.get('materializedByUid',request.auth.uid)==request.auth.uid&&validStatus(d)\n      &&d.assigneeUid==get(recurrencePath(d.seriesId)).data.assigneeUid\n      &&d.visibility==get(recurrencePath(d.seriesId)).data.visibility\n      &&d.projectId==get(recurrencePath(d.seriesId)).data.projectId\n      &&d.get('weight',0)==get(recurrencePath(d.seriesId)).data.get('weight',0)\n      // Existing approved series plus exact assignee/project match authorizes this occurrence.\n      // Do not reject an assigned recurrence solely because the profile project list is stale.\n      &&(d.visibility=='team'?(admin()||d.assigneeUid==request.auth.uid):d.visibility=='manager_private'?(pm()&&d.assigneeUid==request.auth.uid):(owner()&&d.visibility=='owner_private'&&d.assigneeUid==request.auth.uid));\n  }\n  function createTask(d){return validStoredWeight(d)&&(admin()||activeStaff())&&(d.assigneeUid!=request.auth.uid||(d.get('evalId',null)==null&&d.get('reviewState','')!='approved'))&&d.createdByUid==request.auth.uid&&d.assigneeUid is string&&d.assigneeUid!=''&&d.visibility in ['team','manager_private','owner_private']&&validStatus(d)&&(admin()||!('weight' in request.resource.data)||request.resource.data.weight==0)&&projectOk(d.projectId)&&(d.visibility=='team'?(d.assigneeUid==request.auth.uid||admin()||assignSubordinate(d.assigneeUid,d.projectId)):d.visibility=='manager_private'?(pm()&&d.assigneeUid==request.auth.uid):(owner()&&d.assigneeUid==request.auth.uid));}\n  function createRec(d){return validStoredWeight(d)&&(admin()||activeStaff())&&d.createdByUid==request.auth.uid&&d.assigneeUid is string&&d.visibility in ['team','manager_private','owner_private']&&d.frequency in ['daily','weekly','monthly','interval']&&(admin()||!('weight' in request.resource.data)||request.resource.data.weight==0)&&projectOk(d.projectId)&&(d.visibility=='team'?(d.assigneeUid==request.auth.uid||admin()||assignSubordinate(d.assigneeUid,d.projectId)):d.visibility=='manager_private'?(pm()&&d.assigneeUid==request.auth.uid):(owner()&&d.assigneeUid==request.auth.uid));}\n  function staffUpdate(d){return activeStaff()&&d.visibility=='team'&&d.get('reviewState','')!='approved'&&!(d.status=='done'&&d.get('reviewState','pending')=='pending')&&\n    (ownOrigin(d)||d.assigneeUid==request.auth.uid)&&\n    request.resource.data.diff(resource.data).affectedKeys().hasOnly(staffTaskFields(d))&&\n    validStatus(request.resource.data)&&\n    (request.resource.data.projectId==resource.data.projectId||(projectOk(request.resource.data.projectId)&&(d.assigneeUid==request.auth.uid||assignSubordinate(d.assigneeUid,request.resource.data.projectId))))&&\n    request.resource.data.createdByUid==resource.data.createdByUid&&\n    request.resource.data.assigneeUid==resource.data.assigneeUid&&\n    request.resource.data.visibility==resource.data.visibility&&\n    request.resource.data.get('weight',0)==resource.data.get('weight',0)&&\n    // Only the assignee may submit an occurrence for review.\n    (request.resource.data.diff(resource.data).affectedKeys().hasAny(['reviewState','firstSubmittedAt','lastSubmittedAt'])==false||\n      (resource.data.assigneeUid==request.auth.uid&&request.resource.data.status=='done'&&request.resource.data.reviewState=='pending'&&request.resource.data.lastSubmittedAt is string&&request.resource.data.firstSubmittedAt is string))\n    &&request.resource.data.get('evalId',null)==resource.data.get('evalId',null);}\n\n\n  // Correct exactly one ordinary note of the assigned user during review.\n  // Index-based comparison also handles identical legacy notes safely.\n  function ownEditableNote(n){return n is map&&n.get('text','') is string&&n.get('text','').size()>0&&n.get('system',false)==false&&\n    (n.get('byUid','')==request.auth.uid||(!('byUid' in n)&&n.get('by','')==profile().get('name','')&&n.get('by','')!=''))&&\n    !n.text.matches('(?s)^\\\\s*(دلیل توقف|در انتظار (تأیید|تایید) یا پاسخ|بازگشت برای اصلاح|علت بازگشت|ویرایش فعالیت توسط).*');}\n  function singleNoteCorrection(old,next,i){return ownEditableNote(old[i])&&(\n    (next.size()==old.size()-1&&next==old[0:i].concat(old[i+1:old.size()]))||\n    (next.size()==old.size()&&old[0:i]==next[0:i]&&old[i+1:old.size()]==next[i+1:next.size()]&&\n      next[i] is map&&next[i].diff(old[i]).affectedKeys().hasOnly(['text','editedAt','editedByUid'])&&ownEditableNote(next[i])&&next[i].text.size()<=1200&&next[i].editedByUid==request.auth.uid&&next[i].editedAt is string));}\n  function pendingNoteCorrection(d){let i=request.resource.data.get('noteEditIndex',-1);return activeStaff()&&d.visibility=='team'&&d.assigneeUid==request.auth.uid&&d.status=='done'&&d.get('reviewState','pending')!='approved'&&d.get('evalId',null)==null&&request.resource.data.diff(d).affectedKeys().hasOnly(['notes','updatedAt','noteEditIndex'])&&request.resource.data.notes is list&&d.get('notes',[]) is list&&i is int&&i>=0&&i<d.get('notes',[]).size()&&request.resource.data.updatedAt is string&&singleNoteCorrection(d.notes,request.resource.data.notes,i);}\n\n  // V25.23: status and ordinary notes, with the same rules for tasks and occurrences.\n  // This path never changes assignment, privacy, weight, review decision, or evaluation.\n  function statusActor(d){\n    return d.get('visibility','')=='team'?(admin()||(activeStaff()&&d.get('assigneeUid','')==request.auth.uid)):\n      d.get('visibility','')=='manager_private'?(pm()&&d.get('assigneeUid','')==request.auth.uid):\n      d.get('visibility','')=='owner_private'&&(owner()&&d.get('assigneeUid','')==request.auth.uid);\n  }\n  function statusMutation(d){\n    let n=request.resource.data;\n    let changed=n.diff(d).affectedKeys();\n    let team=d.get('visibility','')=='team';\n    let submit=team&&n.get('status','')=='done'&&d.get('status','')!='done';\n    return changed.hasOnly(['status','submittedAt','updatedAt','reviewState','firstSubmittedAt','lastSubmittedAt','blockReason','notes'])\n      &&n.get('updatedAt',null) is string&&validStatus(n)&&statusActor(d)\n      &&(!team||(d.get('status','')!='done'&&d.get('reviewState','')!='approved'&&d.get('evalId',null)==null))\n      &&(!changed.hasAny(['notes'])||n.get('notes',null) is list)\n      &&(!changed.hasAny(['submittedAt'])||n.get('submittedAt',null)==null||n.get('submittedAt',null) is string)\n      &&(submit?(n.get('reviewState','')=='pending'&&n.get('submittedAt',null) is string&&n.get('lastSubmittedAt',null) is string&&n.get('firstSubmittedAt',null) is string\n        &&(d.get('firstSubmittedAt','')==''||d.get('firstSubmittedAt',null)==null||n.firstSubmittedAt==d.firstSubmittedAt)):\n        !changed.hasAny(['reviewState','firstSubmittedAt','lastSubmittedAt']));\n  }\n  function noSelfGrade(d,id){return d.assigneeUid!=request.auth.uid||(!request.resource.data.diff(d).affectedKeys().hasAny(['evalId','reviewedAt','reviewedByUid'])&&(request.resource.data.get('reviewState','')!='approved'||d.get('reviewState','')=='approved'))||(owner()&&d.visibility=='team'&&(approveTaskUpdate(d,id)||reviseTaskGrade(d,id)));}\n  function ownerTaskUpdate(){return owner()&&resource.data.visibility=='team'&&request.resource.data.visibility=='team'&&request.resource.data.diff(resource.data).affectedKeys().hasOnly(['title','projectId','due','priority','description','status','blockReason','notes','submittedAt','updatedAt','assigneeUid','createdByUid','visibility','weight','evalId','reviewState','firstSubmittedAt','lastSubmittedAt']);}\n  match /adminAccess/{uid}{allow get:if signed()&&request.auth.uid==uid;allow list:if admin();allow create:if signed()&&request.auth.uid==uid&&request.resource.data.uid==uid&&request.resource.data.email==request.auth.token.email&&request.resource.data.active==true&&request.resource.data.role==(request.auth.token.email=='behrooz73.vosough@gmail.com'?'projectControlsManager':request.auth.token.email=='arashlavasani891@gmail.com'?'systemOwner':'')&&request.resource.data.keys().hasOnly(['uid','email','name','role','active','createdAt']);allow update:if signed()&&request.resource.data.diff(resource.data).affectedKeys().hasOnly(['name','active'])\n    &&request.resource.data.uid==resource.data.uid\n    &&request.resource.data.email==resource.data.email\n    &&request.resource.data.role==resource.data.role\n    &&request.resource.data.active is bool\n    &&request.resource.data.name is string\n    &&request.resource.data.name.size()>=2\n    &&request.resource.data.name.size()<=80\n    &&(\n      (owner()&&uid==request.auth.uid&&resource.data.role=='systemOwner'&&request.resource.data.active==resource.data.active)\n      ||(owner()&&resource.data.role=='projectControlsManager'&&resource.data.email=='behrooz73.vosough@gmail.com')\n      ||(pm()&&uid==request.auth.uid&&resource.data.role=='projectControlsManager'&&request.resource.data.active==resource.data.active)\n    );allow delete:if false;}\n  match /membershipRequests/{uid}{allow get:if(signed()&&request.auth.uid==uid)||admin();allow list:if admin();allow create:if signed()&&request.auth.uid==uid&&request.resource.data.uid==uid&&request.resource.data.email==request.auth.token.email&&request.resource.data.status=='pending'&&request.resource.data.keys().hasOnly(['uid','email','name','status','createdAt']);allow update:if (admin()&&request.resource.data.uid==uid&&request.resource.data.email==resource.data.email&&request.resource.data.status in ['pending','approved','rejected'])||(signed()&&request.auth.uid==uid&&hasProfile()&&profile().status=='disabled'&&profile().get('removed',false)==true&&resource.data.uid==uid&&resource.data.email==request.auth.token.email&&resource.data.status=='approved'&&request.resource.data.status=='pending'&&request.resource.data.createdAt==request.time&&request.resource.data.diff(resource.data).affectedKeys().hasOnly(['status','createdAt']));allow delete:if false;}\n  // App presence is self-reported at server time. Only managers read team presence.\n  // A stale heartbeat (>125 seconds) is displayed offline by the UI.\n  match /presence/{uid}{\n    allow get,list: if admin() || (signed() && request.auth.uid == uid);\n    allow create,update: if signed() && request.auth.uid == uid\n      && (admin() || activeStaff())\n      && request.resource.data.keys().hasOnly(['uid','online','lastSeen'])\n      && request.resource.data.uid == uid\n      && request.resource.data.online is bool\n      && request.resource.data.lastSeen == request.time;\n    allow delete: if false;\n  }\n  match /users/{uid}{allow get:if(signed()&&request.auth.uid==uid)||admin()||(supervisor()&&resource.data.get('projectIds',[]).hasAny(profile().projectIds));allow list:if admin()||(supervisor()&&resource.data.projectIds.hasAny(profile().projectIds));allow create:if admin()&&request.resource.data.uid==uid&&request.resource.data.email is string&&(request.resource.data.status=='disabled'||staff(request.resource.data.role))&&(owner()||(!isProtectedOwnerDirectory(uid)&&request.resource.data.email!='arashlavasani891@gmail.com'));allow update:if admin()&&request.resource.data.uid==uid&&request.resource.data.email is string&&(request.resource.data.status=='disabled'||staff(request.resource.data.role))&&(owner()||(!isProtectedOwnerDirectory(uid)&&resource.data.email!='arashlavasani891@gmail.com'&&request.resource.data.email!='arashlavasani891@gmail.com'));allow delete:if pm()&&uid!=request.auth.uid&&!isProtectedOwnerDirectory(uid);}\n  match /projects/{id}{allow get:if admin()||(activeStaff()&&id in profile().projectIds);allow list:if admin();allow create,update,delete:if admin();}\n  match /tasks/{id}{allow get:if ((admin()||activeStaff())&&!exists(taskPath(id)))||readTask(resource.data);allow list:if readTask(resource.data);allow create:if !exists(deletionPath(id))&&createTask(request.resource.data);allow update:if statusMutation(resource.data)||(validWeightUpdate(resource.data)&&validStatus(request.resource.data)&&noSelfGrade(resource.data,id)&&request.resource.data.createdByUid==resource.data.createdByUid&&((pm()&&(resource.data.visibility=='team'||(resource.data.visibility=='manager_private'&&resource.data.assigneeUid==request.auth.uid)))||(owner()&&resource.data.visibility=='owner_private'&&resource.data.assigneeUid==request.auth.uid)||ownerTaskUpdate()||staffUpdate(resource.data)||pendingNoteCorrection(resource.data)||approveTaskUpdate(resource.data,id)||reviseTaskGrade(resource.data,id)||returnTaskUpdate(resource.data)));allow delete:if (pm()&&(resource.data.visibility=='team'||(resource.data.visibility=='manager_private'&&resource.data.assigneeUid==request.auth.uid)))||(owner()&&(resource.data.visibility=='team'||(resource.data.visibility=='owner_private'&&resource.data.assigneeUid==request.auth.uid)))||canStaffDelete(resource.data);}\n  // V25.14: a submitted team recurrence has an explicit, atomic decision.\n  // Only an administrator or the assigned project's eligible supervisor can decide.\n  // Only the authenticated system owner may decide their own team request.\n  function recurrenceDecision(d){\n    let next=request.resource.data;\n    return d.visibility=='team'&&d.state=='pending'\n      &&(owner()||(d.createdByUid!=request.auth.uid&&d.assigneeUid!=request.auth.uid))\n      &&(admin()||assignSubordinate(d.assigneeUid,d.projectId))\n      &&next.diff(d).affectedKeys().hasOnly(['state','weight','reviewedByUid','reviewedAt','rejectionReason'])\n      &&next.reviewedByUid==request.auth.uid&&next.reviewedAt is string&&next.reviewedAt.size()<=40\n      &&next.rejectionReason is string&&next.rejectionReason.size()<=800\n      &&((next.state=='active'&&validReviewWeight(next.weight)&&next.rejectionReason=='')\n        ||(next.state=='rejected'&&next.rejectionReason.size()>0&&next.get('weight',0)==d.get('weight',0)));\n  }\n  match /recurrences/{id}{allow get:if (admin()&&!exists(recurrencePath(id)))||readTask(resource.data);allow list:if readTask(resource.data);allow create:if createRec(request.resource.data)&&((admin()&&request.resource.data.state in ['pending','active'])||(!admin()&&request.resource.data.state=='pending'));allow update:if validWeightUpdate(resource.data)&&((resource.data.state=='pending'&&request.resource.data.state!=resource.data.state)?recurrenceDecision(resource.data):((pm()&&(resource.data.visibility=='team'||(resource.data.visibility=='manager_private'&&resource.data.assigneeUid==request.auth.uid)))||(owner()&&resource.data.visibility=='owner_private'&&resource.data.assigneeUid==request.auth.uid)||(owner()&&resource.data.visibility=='team'&&request.resource.data.visibility=='team'&&request.resource.data.diff(resource.data).affectedKeys().hasOnly(['title','projectId','start','end','frequency','weekday','monthDay','workOnly','intervalDays','intervalBasis','scheduleFrom','scheduleAnchor','description','state','updatedAt','assigneeUid','createdByUid','visibility','weight','excluded'])&&(request.resource.data.get('weight',0)==resource.data.get('weight',0)||(resource.data.state in ['active','paused']&&validReviewWeight(request.resource.data.weight))))||(activeStaff()&&resource.data.visibility=='team'&&resource.data.createdByUid==request.auth.uid&&request.resource.data.diff(resource.data).affectedKeys().hasOnly(['excluded']))));allow delete:if(pm()&&(resource.data.visibility=='team'||(resource.data.visibility=='manager_private'&&resource.data.assigneeUid==request.auth.uid)))||(owner()&&(resource.data.visibility=='team'||(resource.data.visibility=='owner_private'&&resource.data.assigneeUid==request.auth.uid)))||(activeStaff()&&resource.data.visibility=='team'&&resource.data.createdByUid==request.auth.uid);}\n  match /recurrenceInstances/{id}{allow get:if(signed()&&!exists(/databases/$(database)/documents/recurrenceInstances/$(id))&&(activeStaff()||pm()||owner()))||readTask(resource.data);allow list:if readTask(resource.data);allow create:if !exists(deletionPath(id))&&createOccurrence(request.resource.data);allow update:if statusMutation(resource.data)||(validWeightUpdate(resource.data)&&validStatus(request.resource.data)&&noSelfGrade(resource.data,id)&&request.resource.data.createdByUid==resource.data.createdByUid&&((pm()&&(resource.data.visibility=='team'||(resource.data.visibility=='manager_private'&&resource.data.assigneeUid==request.auth.uid)))||(owner()&&resource.data.visibility=='owner_private'&&resource.data.assigneeUid==request.auth.uid)||ownerTaskUpdate()||staffUpdate(resource.data)||pendingNoteCorrection(resource.data)||approveTaskUpdate(resource.data,id)||reviseTaskGrade(resource.data,id)||returnTaskUpdate(resource.data)));allow delete:if (pm()&&(resource.data.visibility=='team'||(resource.data.visibility=='manager_private'&&resource.data.assigneeUid==request.auth.uid)))||(owner()&&(resource.data.visibility=='team'||(resource.data.visibility=='owner_private'&&resource.data.assigneeUid==request.auth.uid)))||canStaffDelete(resource.data);}\n  match /evaluations/{id}{allow get,list:if admin()||isReviewerFor(resource.data.projectId);allow create:if (admin()||(isReviewerFor(request.resource.data.projectId)&&approvedAfterForEvaluation(request.resource.data,id)))&&request.resource.data.byUid==request.auth.uid&&(request.resource.data.assigneeUid!=request.auth.uid||owner())&&approvedAfterForEvaluation(request.resource.data,id)&&validReviewWeight(request.resource.data.weight)&&evaluationWeightMatches(request.resource.data)&&request.resource.data.score is number&&request.resource.data.score>=0&&request.resource.data.score<=100&&((exists(/databases/$(database)/documents/tasks/$(request.resource.data.taskId))&&get(/databases/$(database)/documents/tasks/$(request.resource.data.taskId)).data.visibility=='team')||(exists(/databases/$(database)/documents/recurrenceInstances/$(request.resource.data.taskId))&&get(/databases/$(database)/documents/recurrenceInstances/$(request.resource.data.taskId)).data.visibility=='team'));allow update:if false;allow delete:if false;}\n  match /activityHistory/{id}{allow get:if ((admin()||activeStaff())&&!exists(eventPath(id)))||(resource.data.visibility=='manager_private'?(pm()&&resource.data.ownerUid==request.auth.uid):resource.data.visibility=='owner_private'?(owner()&&resource.data.ownerUid==request.auth.uid):(resource.data.visibility=='team'&&(admin()||isReviewerFor(resource.data.get('projectId',''))||(activeStaff()&&resource.data.get('kind','')!='grade'&&(resource.data.actorUid==request.auth.uid||resource.data.assigneeUid==request.auth.uid||resource.data.createdByUid==request.auth.uid)))));allow list:if resource.data.visibility=='manager_private'?(pm()&&resource.data.ownerUid==request.auth.uid):resource.data.visibility=='owner_private'?(owner()&&resource.data.ownerUid==request.auth.uid):(resource.data.visibility=='team'&&(admin()||isReviewerFor(resource.data.get('projectId',''))||(activeStaff()&&resource.data.get('kind','')!='grade'&&(resource.data.actorUid==request.auth.uid||resource.data.assigneeUid==request.auth.uid||resource.data.createdByUid==request.auth.uid))));allow create:if (admin()||activeStaff())&&request.resource.data.actorUid==request.auth.uid&&request.resource.data.taskId is string&&request.resource.data.createdByUid is string&&((request.resource.data.visibility=='team'&&(request.resource.data.assigneeUid==request.auth.uid||request.resource.data.createdByUid==request.auth.uid||admin()||(request.resource.data.kind in ['review_approved','review_returned']&&isReviewerFor(request.resource.data.get('projectId','')))))||(((request.resource.data.visibility=='manager_private'&&pm())||(request.resource.data.visibility=='owner_private'&&owner()))&&request.resource.data.ownerUid==request.auth.uid&&request.resource.data.assigneeUid==request.auth.uid));allow update,delete:if false;}\n  // Immutable deletion markers prevent old offline clients resurrecting deleted task IDs.\n  // Staff can request cleanup of a task assigned to their UID; managers resolve it.\n  // A request does not itself remove or change any task.\n  match /taskDeletionRequests/{id}{\n    allow get:if admin()||(activeStaff()&&(!exists(/databases/$(database)/documents/taskDeletionRequests/$(id))||resource.data.requesterUid==request.auth.uid));\n    allow list:if admin()||(activeStaff()&&resource.data.requesterUid==request.auth.uid);\n    allow create:if activeStaff()\n      && id==request.auth.uid+'_'+request.resource.data.taskId\n      && request.resource.data.requesterUid==request.auth.uid\n      && request.resource.data.assigneeUid==request.auth.uid\n      && request.resource.data.status=='pending'\n      && request.resource.data.taskId is string\n      && request.resource.data.taskId.size()>0\n      && request.resource.data.title is string\n      && request.resource.data.title.size()<=130\n      && request.resource.data.seriesId is string\n      && request.resource.data.occurrenceKey is string\n      && request.resource.data.due is string\n      && request.resource.data.keys().hasOnly(['taskId','requesterUid','assigneeUid','title','seriesId','occurrenceKey','due','status','createdAt']);\n    allow update:if admin()&&resource.data.status=='pending'\n      && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['status','reviewedByUid','reviewedAt'])\n      && request.resource.data.status in ['resolved','rejected']\n      && request.resource.data.reviewedByUid==request.auth.uid;\n    allow delete:if false;\n  }\n  match /deletedTasks/{id}{\n    allow get:if signed();\n    allow list:if false;\n    allow create:if canCreateDeletionMarker(id)&&request.resource.data.deleted==true\n      &&request.resource.data.keys().hasOnly(['deleted','deletedAt']);\n    allow update,delete:if false;\n  }\n  // V23: server-backed recycle bin. The archive is not visible to staff.\n  // Read follows the same visibility as the original task so that one manager\n  // cannot inspect the other manager's private tasks.\n  match /taskTrash/{id}{\n    allow get:if admin()&&readTask(resource.data.task);\n    // Queries are scoped using the root visibility/assignee fields.\n    allow list:if admin()&&(resource.data.visibility=='team'||\n      (resource.data.visibility=='owner_private'&&owner()&&resource.data.assigneeUid==request.auth.uid)||\n      (resource.data.visibility=='manager_private'&&pm()&&resource.data.assigneeUid==request.auth.uid));\n    allow create:if (admin()||(activeStaff()&&(\n      (exists(taskPath(id))&&canStaffDelete(get(taskPath(id)).data))||\n      (exists(instancePath(id))&&canStaffDelete(get(instancePath(id)).data)))))\n      &&request.resource.data.originalId==id\n      &&request.resource.data.deletedByUid==request.auth.uid\n      &&request.resource.data.task is map\n      &&request.resource.data.visibility==request.resource.data.task.visibility\n      &&request.resource.data.assigneeUid==request.resource.data.task.assigneeUid\n      &&request.resource.data.collection in ['tasks','recurrenceInstances']\n      &&request.resource.data.keys().hasOnly(['originalId','archivedAt','deletedByUid','task','collection','visibility','assigneeUid'])\n      &&(request.resource.data.visibility=='team'||readTask(request.resource.data.task));\n    allow update:if false;\n    allow delete:if admin()&&readTask(resource.data.task);\n  }\n  match /monthlyReviews/{id}{\n    allow get,list:if admin();\n    function validReviewData(d){return admin()&&d.id==id&&d.assigneeUid is string&&(d.assigneeUid!=request.auth.uid||owner())&&exists(/databases/$(database)/documents/users/$(d.assigneeUid))&&get(/databases/$(database)/documents/users/$(d.assigneeUid)).data.status=='active'&&staff(get(/databases/$(database)/documents/users/$(d.assigneeUid)).data.role)&&d.monthKey is string&&d.monthKey.matches('^[0-9]{4}/(0[1-9]|1[0-2])$')&&id==d.assigneeUid+'_'+d.monthKey.split('/')[0]+'-'+d.monthKey.split('/')[1]&&d.score is number&&d.score>=20&&d.score<=100&&d.responsibility is int&&d.responsibility in [1,2,3,4,5]&&d.collaboration is int&&d.collaboration in [1,2,3,4,5]&&d.discipline is int&&d.discipline in [1,2,3,4,5]&&d.initiative is int&&d.initiative in [1,2,3,4,5]&&d.learning is int&&d.learning in [1,2,3,4,5]&&d.history is list;}\n    function validBehaviorScore(d){let points=(d.responsibility*2+d.collaboration+d.discipline+d.initiative+d.learning)*20;return d.score is int&&d.score*6<=points+3&&d.score*6>points-3;}\n    function sameReviewIdentity(d){return d.assigneeUid==resource.data.assigneeUid&&d.monthKey==resource.data.monthKey;}\n    function addedHistory(d){return d.history.size()==resource.data.get('history',[]).size()+1&&d.history.hasAll(resource.data.get('history',[]));}\n    function lockTransition(d){return d.diff(resource.data).affectedKeys().hasOnly(['locked','snapshot','lockReason','lockByUid','lockAt','history'])&&d.lockByUid==request.auth.uid&&d.lockAt is string&&addedHistory(d)&&((!resource.data.get('locked',false)&&d.locked==true&&d.snapshot is map&&d.snapshot.final is number&&d.snapshot.final>=0&&d.snapshot.final<=100&&d.snapshot.behavior==resource.data.score&&d.snapshot.activity is number&&d.snapshot.activity>=0&&d.snapshot.activity<=100&&d.snapshot.final*10<=d.snapshot.activity*7+d.snapshot.behavior*3+5&&d.snapshot.final*10>d.snapshot.activity*7+d.snapshot.behavior*3-5)||(resource.data.get('locked',false)&&d.locked==false&&d.snapshot==null&&d.lockReason is string&&d.lockReason.size()>0&&d.lockReason.size()<=1200));}\n    allow create:if validReviewData(request.resource.data)&&validBehaviorScore(request.resource.data)&&request.resource.data.byUid==request.auth.uid&&request.resource.data.get('locked',false)==false&&request.resource.data.history.size()==0;\n    allow update:if validReviewData(request.resource.data)&&sameReviewIdentity(request.resource.data)&&((!resource.data.get('locked',false)&&request.resource.data.get('locked',false)==false&&validBehaviorScore(request.resource.data)&&request.resource.data.byUid==request.auth.uid&&addedHistory(request.resource.data))||lockTransition(request.resource.data));\n    allow delete:if false;\n  }\n  match /settings/{id}{allow get,list:if admin();allow create,update,delete:if owner();}\n  match /{doc=**}{allow read,write:if false;}\n }\n}\n",backupIndexes="{\n  \"indexes\": [\n    {\n      \"collectionGroup\": \"tasks\",\n      \"queryScope\": \"COLLECTION\",\n      \"fields\": [\n        {\n          \"fieldPath\": \"visibility\",\n          \"order\": \"ASCENDING\"\n        },\n        {\n          \"fieldPath\": \"projectId\",\n          \"order\": \"ASCENDING\"\n        }\n      ]\n    },\n    {\n      \"collectionGroup\": \"recurrenceInstances\",\n      \"queryScope\": \"COLLECTION\",\n      \"fields\": [\n        {\n          \"fieldPath\": \"visibility\",\n          \"order\": \"ASCENDING\"\n        },\n        {\n          \"fieldPath\": \"projectId\",\n          \"order\": \"ASCENDING\"\n        }\n      ]\n    },\n    {\n      \"collectionGroup\": \"activityHistory\",\n      \"queryScope\": \"COLLECTION\",\n      \"fields\": [\n        {\n          \"fieldPath\": \"visibility\",\n          \"order\": \"ASCENDING\"\n        },\n        {\n          \"fieldPath\": \"projectId\",\n          \"order\": \"ASCENDING\"\n        }\n      ]\n    },\n    {\n      \"collectionGroup\": \"recurrences\",\n      \"queryScope\": \"COLLECTION\",\n      \"fields\": [\n        {\n          \"fieldPath\": \"visibility\",\n          \"order\": \"ASCENDING\"\n        },\n        {\n          \"fieldPath\": \"projectId\",\n          \"order\": \"ASCENDING\"\n        }\n      ]\n    },\n    {\n      \"collectionGroup\": \"activityHistory\",\n      \"queryScope\": \"COLLECTION\",\n      \"fields\": [\n        {\n          \"fieldPath\": \"visibility\",\n          \"order\": \"ASCENDING\"\n        },\n        {\n          \"fieldPath\": \"assigneeUid\",\n          \"order\": \"ASCENDING\"\n        },\n        {\n          \"fieldPath\": \"kind\",\n          \"order\": \"ASCENDING\"\n        }\n      ]\n    },\n    {\n      \"collectionGroup\": \"activityHistory\",\n      \"queryScope\": \"COLLECTION\",\n      \"fields\": [\n        {\n          \"fieldPath\": \"visibility\",\n          \"order\": \"ASCENDING\"\n        },\n        {\n          \"fieldPath\": \"createdByUid\",\n          \"order\": \"ASCENDING\"\n        },\n        {\n          \"fieldPath\": \"kind\",\n          \"order\": \"ASCENDING\"\n        }\n      ]\n    }\n  ],\n  \"fieldOverrides\": []\n}\n";
let backupRunning=false;
async function privilegedBackup(){const uid=APP.user.uid,version=APP.authVersion;const url=new URL(PCH_BACKUP_ENDPOINT);if(url.protocol!=='https:'||url.username||url.password)throw Error('نشانی سرویس پشتیبان امن نیست.');const token=await auth.currentUser.getIdToken();const response=await fetch(url.href,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({release:PCH_RELEASE}),cache:'no-store',credentials:'omit',redirect:'error'});if(!response.ok)throw Error('سرویس پشتیبان کامل پاسخ نداد: '+response.status);const blob=await response.blob();if(blob.size<100||!(await blob.slice(0,4).arrayBuffer()).byteLength)throw Error('فایل دریافت نشد.');const magic=new Uint8Array(await blob.slice(0,4).arrayBuffer());if(magic[0]!==80||magic[1]!==75||magic[2]!==3||magic[3]!==4)throw Error('فایل ZIP معتبر نیست.');if(!isSystemOwner()||APP.user.uid!==uid||APP.authVersion!==version)throw Error('نشست کاربری تغییر کرده است.');const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='PCH-full-'+isoToday()+'.zip';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);toast('فایل پشتیبان مدیریتی دریافت شد.')}
async function backup(){if(!isSystemOwner()||backupRunning)return;if(APP.pendingWrites||pendingOps.size||otherWorkspacePending()||outboxReadFailed||APP.loadingWorkspace||APP.workspaceReadError||!navigator.onLine)return toast('ابتدا اتصال و ذخیره تغییرات هر دو پنل را کامل کنید.',true);backupRunning=true;const uid=APP.user.uid,version=APP.authVersion,started=new Date().toISOString(),files=[],counts={},errors=[];const ensure=()=>{if(!isSystemOwner()||APP.user?.uid!==uid||APP.authVersion!==version)throw Error('نشست کاربری تغییر کرده است.')};try{toast('در حال دریافت اطلاعات از سرور…');if(PCH_BACKUP_ENDPOINT){await privilegedBackup();return}const direct=['projects','users','membershipRequests','evaluations','monthlyReviews','taskDeletionRequests','settings','adminAccess','presence'];const scoped=['tasks','recurrenceInstances','recurrences','activityHistory','taskTrash'];for(const c of [...direct,...scoped]){ensure();try{const refs=direct.includes(c)?[collection(db,c)]:[query(collection(db,c),where('visibility','==','team')),query(collection(db,c),where('visibility','==','owner_private'),where(c==='activityHistory'?'ownerUid':'assigneeUid','==',uid))];const snaps=await Promise.all(refs.map(r=>getDocsFromServer(r)));const docs=snaps.flatMap(s=>s.docs.map(d=>({id:d.id,data:d.data()})));counts[c]=docs.length;files.push([`data/${c}.json`,JSON.stringify(docs,null,2)])}catch(e){errors.push(`${c}: ${e.code||e.message}`)}}for(const name of ['index.html','app.js','sw.js','manifest.webmanifest','pch-logo.png','pch-icon-192.png','pch-icon-180.png']){ensure();try{const r=await fetch('./'+name,{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);const b=await r.arrayBuffer();if(!b.byteLength)throw Error('empty');if(['app.js','index.html','sw.js'].includes(name)&&!new TextDecoder().decode(b).includes(PCH_RELEASE))throw Error('version mismatch');files.push(['source/'+name,b])}catch(e){errors.push(`${name}: ${e.message}`)}}ensure();files.push(['firebase/firestore.rules',backupRules],['firebase/firestore.indexes.json',backupIndexes],['local-recovery.json',JSON.stringify({pending:[...pendingOps.values()],conflicts:JSON.parse(localStorage.getItem(conflictStoreKey())||'[]')},null,2)],['manifest.json',JSON.stringify({version:PCH_RELEASE,project:firebaseConfig.projectId,started,finished:new Date().toISOString(),scope:'owner-readable only; not a complete disaster recovery backup',counts,errors,excluded:['Firebase Authentication','deletedTasks','manager_private documents','other inaccessible or unknown collections'],consistentSnapshot:false},null,2)],['README-fa.txt','پشتیبان قابل دسترس ادمین. فایل‌ها از سرور خوانده شده‌اند ولی snapshot تراکنشی نیستند. برای پشتیبان کامل از ابزار Admin-Backup بسته نصب استفاده کنید. از بازیابی مستقیم به پروژه زنده خودداری کنید. فایل‌ها محرمانه‌اند.']);const blob=pchZip(files),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=`PCH-owner-readable-${started.slice(0,10)}${errors.length?'-PARTIAL':''}.zip`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);toast(errors.length?`پشتیبان ناقص دریافت شد؛ ${num(errors.length)} خطا در manifest.json.`:'پشتیبان اطلاعات قابل دسترس ادمین دریافت شد.',!!errors.length)}catch(e){toast('پشتیبان‌گیری ناموفق: '+e.message,true)}finally{backupRunning=false}}

function backupSyncRecovery(){
 const output={version:'v18',date:new Date().toISOString(),firebaseProject:firebaseConfig.projectId,
  pending:[...pendingOps.values()],conflicts:JSON.parse(localStorage.getItem(conflictStoreKey())||'[]'),
  originalPending:JSON.parse(localStorage.getItem(`pch-pre-v15-outbox:${APP.user?.uid}`)||'[]')};
 download('pch-sync-recovery-'+Date.now()+'.json',JSON.stringify(output,null,2),'application/json;charset=utf-8');
}
function exportCsv(kind){let rows;if(kind==='csv-tasks')rows=[['عنوان','مسئول','پروژه','موعد شمسی','وضعیت','وزن','امتیاز'],...D.tasks.map(t=>[t.title,actorName(t.assignee),projectName(t.projectId),jstr(t.due),taskStatus(t),t.weight,taskScore(t)??''])];else if(kind==='csv-users')rows=[['نام','ایمیل','سمت','پروژه‌های مجاز','فعال'],...D.users.map(u=>[u.name,u.email,roles[u.role],u.projects.map(projectName).join('؛ '),u.active?'بله':'خیر'])];else rows=[['عنوان کار','نام نیرو','امتیاز','کیفیت','کامل بودن','زمان','تاریخ شمسی'],...D.evaluations.filter(e=>e.assignee!==MANAGER_ID&&!managerTask(D.tasks.find(t=>t.id===e.taskId))).map(e=>[D.tasks.find(t=>t.id===e.taskId)?.title||'فعالیت حذف‌شده',actorName(e.assignee),e.score,e.quality,e.complete,e.timing,jstr(e.date)])];download(kind+'-'+toEn(jstr(isoToday())).replaceAll('/','-')+'.csv',csv(rows),'text/csv;charset=utf-8')}
function handleAction(act,el){const x=el?.dataset.id||'';switch(act){case'open-task-conflict':openTaskConflict(x);break;case'download-task-conflict':downloadTaskConflict();break;case'resolve-task-conflict':resolveTaskConflict();break;case'edit-task-text':beginTaskTextEdit(x,Number(el.dataset.noteIndex));break;case'delete-task-text':beginTaskTextEdit(x,Number(el.dataset.noteIndex),true);break;case'review-tab':if(!(isAdmin()||isStaffSupervisor())||!['all','pending','approved'].includes(x))return;resetInboxFilters();U.reviewTab=x;render();break;case'recurrence-tab':if(!['all','pending','active','paused'].includes(x))return;U.recurrenceTab=x;U.homeFilter=null;render();break;case'clear-inbox-filters':resetInboxFilters();render();break;case'home-stat':{resetInboxFilters();if(x==='myrecReview'&&(isAdmin()||isStaffSupervisor())){if(U.preview)setRoleTab('recurring',x);else setPage('recurring',x)}else if(x==='myreview'&&isStaffSupervisor())setRoleTab('team',x);else if(U.preview)setRoleTab('tasks',x);else{U.taskView='team';setPage('tasks',x)}break}case'clear-home-stat':U.reviewTab='all';U.homeFilter=null;U.taskQuick='all';U.filterStatus='all';U.filterProject='all';U.filterText='';U.taskPerson='all';render();break;case'change-own-password':if(canChangeOwnPassword(x)&&auth.currentUser?.uid===x)pushModal('changePassword',x);break;case'owner-scope':if(isSystemOwner())pushModal('ownerScope');break;case'open-team':if(isStaffSupervisor())setRoleTab('team');break;case'switch-workspace':switchWorkspace();break;case'month-lock':changeMonthLock(x,true);break;case'month-reopen':changeMonthLock(x,false);break;case'delete-single-occurrence':{closeModal();archiveTask(x);break}case'delete-all-occurrences':{closeModal();handleAction('delete-recurring',{dataset:{id:x}});break}case'restore-trash-task':restoreTrashItem(x);break;case'purge-trash-task':purgeTrashItem(x);break;case'empty-trash':emptyTrash();break;case'toggle-task-card':{if(U.expandedTasks.includes(x)){const el=document.querySelector(`[data-task-card="${CSS.escape(x)}"]`);if(el&&([...el.querySelectorAll('[data-inline-field]')].some(f=>f.dataset.inlineField==='note'&&f.value.trim()||f.dataset.inlineField==='status'&&f.value!==D.tasks.find(t=>t.id===x)?.status))&&!confirm('تغییرات ذخیره‌نشده از بین بروند؟'))return;U.expandedTasks=U.expandedTasks.filter(id=>id!==x)}else U.expandedTasks.push(x);const y=window.scrollY;render();window.scrollTo(0,y);break}case'toggle-task-filter':U.taskFilterOpen=!U.taskFilterOpen;render();break;case'task-quick':U.taskQuick=x;U.reviewOnly=false;render();break;case'save-inline-task':saveInlineTask(x);break;case'toggle-auth-mode':if(authSubmitting)return;APP.authMode=APP.authMode==='signup'?'login':'signup';APP.authError='';render();break;case'auth-reset-password':resetLoginPassword();break;case'sign-out':if(confirm('آیا مطمئن هستید که می‌خواهید از حساب کاربری خارج شوید؟')){heartbeat(false).finally(()=>signOut(auth).catch(e=>toast('خروج انجام نشد: '+(e?.message||'خطای اتصال'),true)))}break;case'set-theme-mode':setThemeMode(x);break;case'toggle-theme-mode':{const next=readTheme()==='dark'?'light':'dark';setThemeMode(next);break}case'toggle-menu':U.mobileNav=!U.mobileNav;render();break;case'close-modal':closeModal();break;case'new-project':pushModal('project');break;case'edit-project':pushModal('project',x);break;case'show-team-tasks':if(!isAdmin())return;resetInboxFilters();U.reviewTab='all';U.page='tasks';U.taskView='team';render();window.scrollTo(0,0);break;case'show-private-tasks':if(!isAdmin())return;resetInboxFilters();U.reviewTab='all';U.page='tasks';U.taskView='private';render();window.scrollTo(0,0);break;case'duty-show-supervisor':if(!isAdmin())return;U.dutyRole='supervisor';render();break;case'duty-show-expert':if(!isAdmin())return;U.dutyRole='expert';render();break;case'toggle-overdue':U.showAllOverdue=!U.showAllOverdue;render();break;case'new-task':U.taskCreateMode='team';U.taskView='team';pushModal('task');break;case'new-own-task':if(!isAdmin())return;U.taskCreateMode='private';U.page='tasks';U.taskView='private';pushModal('task');break;case'edit-task':if(!canEditTask(D.tasks.find(t=>t.id===x)))return;U.taskCreateMode=managerTask(D.tasks.find(t=>t.id===x))?'private':'team';pushModal('task',x);break;case'task-detail':if(!isAdmin()&&!canSeeTask(D.tasks.find(t=>t.id===x)))return;pushModal('details',x);break;case'new-request':case'new-user':return toast('عضویت فقط از فرم ثبت‌نام Firebase انجام می‌شود.',true);case'approve-user':pushModal('user',x);break;case'edit-user':pushModal('user',x);break;case'edit-manager-name':pushModal('managerName',x);break;case'toggle-member':U.teamExpanded=U.teamExpanded===x?'':x;render();break;case'filter-team':if(Object.hasOwn(teamFilterOptions,x)){U.teamFilter=x;U.teamExpanded='';render()}break;case'member-reset-password':resetMemberPassword(x);break;case'revoke-user':manageMember('revoke',x);break;case'remove-user':manageMember('remove',x);break;case'purge-removed-user':purgeRemovedMember(x);break;case'restore-user':manageMember('restore',x);break;case'export-sync-report':exportSyncReport();break;case'reapply-membership':reapplyMembership();break;case'retry-auth':{if(!APP.user)return;const version=++APP.authVersion;APP.loading=true;APP.authError='';render();handleAuthUser(APP.user,version);break}case'retry-sync':if(!APP.user||!APP.approved)return toast('برای همگام‌سازی باید با حساب فعال وارد شوی.',true);persist().then(()=>{if(!pendingOps.size)toast('تغییرات با Firebase ثبت شد.');}).catch(showSyncFailure);break;case'new-recurring':if(APP.readOnlyPreview)return toast('این پنل فقط برای مشاهده است؛ برای ثبت برنامه از حساب فعال همان سمت وارد شوید.',true);U.recurringCreateMode='team';pushModal('recurring');break;case'new-own-recurring':if(!isAdmin())return;U.recurringCreateMode='private';pushModal('recurring');break;case'edit-recurring':if(APP.readOnlyPreview)return toast('این پنل فقط برای مشاهده است.',true);U.recurringCreateMode=managerRecurring(D.recurrences.find(r=>r.id===x))?'private':'team';pushModal('recurring',x);break;case'request-delete-task':requestRemovalOfTask(x);break;case'resolve-deletion-request':resolveTaskRemoval(x);break;case'reject-deletion-request':resolveTaskRemoval(x,true);break;case'grade-task':if(canReviewTask(D.tasks.find(t=>t.id===x)))pushModal('grade',x);break;case'return-task':if(canReviewTask(D.tasks.find(t=>t.id===x)))pushModal('returnTask',x);break;case'monthly-behavior':if(isAdmin())pushModal('monthlyBehavior',x);break;case'person-detail':if(isAdmin())pushModal('person',x);break;case'back-admin':if(APP.readOnlyPreview&&APP.approved&&['projectControlsManager','systemOwner'].includes(APP.role)){APP.readOnlyPreview=false;U.preview=null;U.actor=APP.user?.uid||null;U.page='panels';U.mobileNav=false;U.modal=null;U.edit=null;render();window.scrollTo(0,0)}break;case'install-app':installApplication();break;case'to-panels':setPage('panels');break;case'go-reviews':if(!isAdmin())break;U.taskView='team';U.filterStatus='done';U.filterProject='all';U.filterText='';U.taskPerson='all';U.taskQuick='all';U.taskSort='default';U.taskGroup='none';U.taskFilterOpen=true;setPage('tasks');U.reviewOnly=true;render();break;case'show-project-tasks':U.filterProject=x;setPage('tasks');break;case'clear-filter':U.reviewOnly=false;U.filterProject='all';U.filterStatus='all';U.filterText='';U.taskPerson='all';U.taskSort='default';U.taskGroup='none';U.taskQuick='all';U.homeFilter=null;saveTaskViewPrefs();render();break;case'open-role':openRole(x);break;case'refresh-log':render();break;case'calendar-prev':U.calendarOffset--;U.calendarSelect=null;render();break;case'calendar-next':U.calendarOffset++;U.calendarSelect=null;render();break;case'calendar-today':U.calendarOffset=0;U.calendarSelect=null;render();break;case'month-day':U.calendarSelect=x;render();break;case'perf-prev':U.monthShift--;render();break;case'perf-next':U.monthShift++;render();break;case'backup':if(isSystemOwner())backup();break;case'backup-sync-recovery':if(isSystemOwner())backup();break;case'previous-month-review':if(isAdmin()){const [y,m]=String(x||shiftedJMonth(-1).key).split('/').map(Number),now=shiftedJMonth();const offset=(y-now.y)*12+m-now.m;if(!Number.isInteger(offset)||offset>=0)return;U.monthShift=offset;U.perfProject='all';U.perfRole='all';setPage('performance')}break;case'preview-report':if(isAdmin())previewReport();break;case'print-report':if(isAdmin())printReport();break;case'download-report-pdf':if(isAdmin())downloadReportPdf();break;case'restore':return toast('بازیابی فایل محلی به Firebase برای جلوگیری از انتقال ناخواسته داده غیرفعال است.',true);case'print':window.print();break;case'csv-tasks':case'csv-users':case'csv-scores':if(isSystemOwner())return toast('خروجی اطلاعات از بخش پشتیبان‌گیری دریافت می‌شود.',true);break;
case'delete-task':{const t=D.tasks.find(t=>t.id===x);if(!t||!canDeleteTask(t))return toast('مجوز حذف فعالیت وجود ندارد.',true);if(t.seriesId){pushModal('deleteChoice',x);return}if(!confirm(`فعالیت «${t.title}» به سطل زباله منتقل شود؟`))return;archiveTask(x);break}
case'delete-project':{if(!isAdmin())return;const p=proj(x);if(!p)return;const attached=D.tasks.filter(t=>t.projectId===x).length;if(!confirm(`پروژه «${p.name}» حذف شود؟\n${num(attached)} وظیفه موجود به «بدون پروژه» منتقل می‌شوند و خود وظایف حذف نخواهند شد.`))return;D.projects=D.projects.filter(q=>q.id!==x);D.tasks.forEach(t=>{if(t.projectId===x)t.projectId=''});D.recurrences.forEach(r=>{if(r.projectId===x)r.projectId=''});D.users.forEach(u=>u.projects=u.projects.filter(k=>k!==x));record('delete','حذف پروژه '+p.name,x);save('پروژه حذف شد؛ وظایف حفظ شدند.');break}
case'reject-user':{if(!isAdmin())return;const r=D.requests.find(q=>q.id===x);if(r&&confirm(`درخواست ${r.name} رد شود؟`)){r.status='rejected';r.reviewedByUid=APP.user.uid;r.reviewedAt=new Date().toISOString();record('user','رد درخواست '+r.email);save('درخواست رد شد.')}break}
case'approve-recurring':case'reject-recurring':{const r=D.recurrences.find(z=>z.id===x);if(!canReviewRecurrence(r))return toast('مجوز بررسی درخواست وجود ندارد.',true);pushModal(act==='approve-recurring'?'approveRecurrence':'rejectRecurrence',x);break}
case'toggle-recurring':{if(!isAdmin())return;const r=D.recurrences.find(z=>z.id===x);if(!r||!['active','paused'].includes(r.state))return;r.state=r.state==='active'?'paused':'active';record('edit',r.state==='paused'?'توقف برنامه':'فعال‌سازی برنامه',r.id);if(r.state==='active')generateDue();save('وضعیت تکرار تغییر کرد.');break}
case'delete-recurring':{if(!isAdmin()||deleting('series',x))return;const r=D.recurrences.find(z=>z.id===x);if(!r)return;const related=D.tasks.filter(t=>t.seriesId===r.id);if(!confirm(`حذف کل برنامه «${r.title}»؟\n${num(related.length)} نوبت موجود به سطل زباله منتقل می‌شوند و نوبت آینده ساخته نخواهد شد.`))return;const token=beginDelete('series',x);if(!token)return;refreshDeleteView();toast('در حال حذف برنامه و نوبت‌های مرتبط…');(async()=>{try{for(const t of related){if(!sameDeleteSession(token))return;const okay=await archiveTask(t.id,true);if(!okay)return toast('برخی نوبت‌ها حذف نشدند؛ برنامه مادر فعلاً حفظ شد.',true)}if(!sameDeleteSession(token))return;queueExplicitDelete('recurrences',r);D.recurrences=D.recurrences.filter(z=>z.id!==x);await persist();toast('حذف برنامه و نوبت‌های مرتبط تأیید شد.')}catch(err){if(sameDeleteSession(token))showSyncFailure(err)}finally{endDelete(token);if(sameDeleteSession(token))refreshDeleteView()}})();break}
case'reset-all':return toast('پاک‌سازی گروهی داده‌های Firebase از داخل اپ غیرفعال است.',true);}}
const modalForms=new Set(['form-task-text','form-recurrence-review','form-change-password','form-owner-scope','form-return-task','form-monthly-behavior','form-task','form-project','form-request','form-user','form-manager-name','form-recurring','form-grade','form-note']);
document.addEventListener('click',e=>{const cal=e.target.closest('[data-datepicker]');if(cal){openCalendar(cal.dataset.datepicker);return}if(e.target.closest('#date-popup')||e.composedPath().includes($('#date-popup')))return;const b=e.target.closest('[data-action],[data-nav]');if(!b){if($('#date-popup')?.style.display==='block')$('#date-popup').style.display='none';return}if(b.dataset.nav){if(U.preview)setRoleTab(b.dataset.nav);else setPage(b.dataset.nav);return}if(b.dataset.action==='close-outside'){if(e.target===b)closeModal();return}handleAction(b.dataset.action,b)});
document.addEventListener('change',e=>{
 const b=e.target;
 if(b.closest('#pch-report-form')){if(b.name==='people'&&b.checked){const form=b.closest('form');if(b.value==='all'){for(const el of form.querySelectorAll('[name=people]'))if(el!==b)el.checked=false}else{const all=form.querySelector('[name=people][value=all]');if(all)all.checked=false}}captureReportForm();return}
 if(b.matches('#form-recurring [data-recurring-frequency],#form-recurring [data-recurring-monthday]')){syncRecurringFields();return}
 if(b.matches('#form-task [name="projectId"],#form-recurring [name="projectId"]')&&isStaffSupervisor()){const f=b.closest('form'),who=f.elements.assignee;if(who?.tagName==='SELECT'){const old=who.value;who.innerHTML=userOpts(b.value).map(([v,n])=>`<option value="${esc(v)}">${esc(n)}</option>`).join('');if([...who.options].some(o=>o.value===old))who.value=old}return}if(b.matches('#form-task [name="assignee"],#form-recurring [name="assignee"]')){syncManagerAssignmentFields();return}
 if(b.hasAttribute('data-actor')){U.actor=b.value;render();return}
 if(b.dataset.dailyCheck){changeDailyCheck(b.dataset.dailyCheck,b.checked);return}
 if(b.dataset.myStatus){changePrivateTaskStatus(b.dataset.myStatus,b.value);return}
 if(b.hasAttribute('data-task-status-selector')){const box=$('#admin-stop-reason'),ta=box?.querySelector('textarea');if(box){box.style.display=b.value==='blocked'?'':'none';if(ta)ta.required=b.value==='blocked'}const reviewBox=$('#admin-review-reason'),reviewInput=reviewBox?.querySelector('textarea');if(reviewBox){reviewBox.style.display=b.value==='review'?'':'none';if(reviewInput)reviewInput.required=b.value==='review'&&D.tasks.find(t=>t.id===U.edit)?.status!=='review'}return}
 if(b.hasAttribute('data-task-person')){U.taskPerson=b.value;render();return}if(b.hasAttribute('data-task-sort')){U.taskSort=b.value;saveTaskViewPrefs();render();return}if(b.hasAttribute('data-task-group')){U.taskGroup=b.value;saveTaskViewPrefs();render();return}if(b.dataset.filter){if(b.dataset.filter==='project')U.filterProject=b.value;else U.filterStatus=b.value;render();return}
 if(b.hasAttribute('data-review-project')){U.reviewProject=b.value;render();return}
 if(b.dataset.perf){if(b.dataset.perf==='project')U.perfProject=b.value;else U.perfRole=b.value;render();return}
 if(b.dataset.permission){if(!isSystemOwner())return;const [r,k]=b.dataset.permission.split(':');D.permissions[r][k]=b.checked;save('مجوز تغییر کرد.');return}
});
document.addEventListener('focusout',()=>{if(liveViewRefreshPending)setTimeout(()=>refreshFromFirestore(),0)});
document.addEventListener('input',e=>{if(e.target.id==='task-query'){let text=e.target.value,pos=e.target.selectionStart;U.filterText=text;render();const target=$('#task-query');if(target){target.focus();target.setSelectionRange(pos,pos)}}});
document.addEventListener('submit',e=>{const f=e.target;if(f.id==='auth-form'){e.preventDefault();authSubmit(f);return}if(!modalForms.has(f.id))return;e.preventDefault();if(f.id==='form-change-password')return saveOwnPassword(f);const fd=new FormData(f);if(f.id==='form-task-text')return commitTaskText(taskTextSelection,fd.get('text'));if(f.id==='form-recurrence-review')return saveRecurrenceReview(fd);if(f.id==='form-owner-scope')return saveOwnerScope(fd);if(f.id==='form-task')return updateTask(fd);if(f.id==='form-project')return updateProject(fd);if(f.id==='form-manager-name')return saveManagerName(fd);if(f.id==='form-user')return updateUser(fd);if(f.id==='form-recurring')return updateRecurring(fd);if(f.id==='form-grade')return updateGrade(fd);if(f.id==='form-return-task')return returnForCorrection(fd);if(f.id==='form-monthly-behavior')return saveMonthlyBehavior(fd);if(f.id==='form-request'){const name=String(fd.get('name')||'').trim(),email=String(fd.get('email')||'').trim().toLowerCase();if(!name||!email.includes('@'))return toast('نام و ایمیل معتبر ضروری است.',true);if([...D.users,...D.requests].some(u=>u.email===email))return toast('ایمیل تکراری است.',true);D.requests.push({id:id('req'),name,email,date:isoToday()});record('user','درخواست عضویت '+email);closeModal();save('درخواست ثبت شد و در بخش کاربران وثوق قابل مشاهده است.');return}if(f.id==='form-note'){const t=D.tasks.find(x=>x.id===U.edit),note=String(fd.get('note')||'').trim();if(!t||!note||isReviewPending(t)||isReviewApproved(t))return;if(!canWriteTaskStatus(t)&&!canEditTask(t))return;if(!t.notes)t.notes=[];t.notes.push({text:note,by:actorName(APP.user.uid),byUid:APP.user.uid,date:isoToday()});record('note','افزودن یادداشت',t.id);persist().then(()=>{renderModal();toast('یادداشت ثبت شد.')}).catch(showSyncFailure);renderModal();return}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('#date-popup')?.style.display==='block')$('#date-popup').style.display='none';else if(U.modal)closeModal()}});
let dpTarget=null,dpMonth=null;
function openCalendar(name){dpTarget=$('#modals')?.querySelector(`[name="${name}"]`)||$(`[name="${name}"]`);if(!dpTarget)return;const selected=jparse(dpTarget.value)||isoToday();dpMonth=jparts(selected);paintDateCalendar();const box=$('#date-popup'),r=dpTarget.getBoundingClientRect(),left=Math.min(window.innerWidth-310,Math.max(8,r.left));box.style.left=left+'px';box.style.top=Math.min(window.innerHeight-365,Math.max(8,r.bottom+5))+'px';box.style.display='block'}
function paintDateCalendar(){const y=dpMonth.y,m=dpMonth.m,len=daysInMonth(y,m),start=wd(fromJ(y,m,1)),c=['<div class="datecal-week">'+DW.map(x=>`<span>${x.slice(0,1)}</span>`).join('')+'</div>','<div class="datecal-grid">'];for(let i=0;i<start;i++)c.push('<i></i>');for(let n=1;n<=len;n++){const iso=fromJ(y,m,n);c.push(`<button type="button" class="${!isProjectWorkingDay({projectId:dpTarget?.closest('form')?.querySelector('[name=projectId]')?.value||''},iso)?'calendar-holiday':''} ${iso===isoToday()?'calendar-now':''} ${iso===jparse(dpTarget?.value||'')?'calendar-selected':''}" data-pick="${iso}">${toFa(n)}</button>`);}c.push('</div>');$('#date-popup').innerHTML=`<div class="datecal-head"><button type="button" data-shift="-1" aria-label="ماه قبل">‹</button><b>${M[m-1]} ${toFa(y)}</b><button type="button" data-shift="1" aria-label="ماه بعد">›</button></div>${c.join('')}<button type="button" class="datecal-today" data-pick="${isoToday()}">امروز · ${jstr(isoToday())}</button>`}
$('#date-popup').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;e.preventDefault();e.stopPropagation();if(b.dataset.shift){let m=dpMonth.m+(+b.dataset.shift);if(m<1){dpMonth.y--;m=12}if(m>12){dpMonth.y++;m=1}dpMonth.m=m;paintDateCalendar()}if(b.dataset.pick){if(dpTarget?.isConnected){dpTarget.value=jstr(b.dataset.pick);dpTarget.dispatchEvent(new Event('input',{bubbles:true}))};$('#date-popup').style.display='none'}});
async function installApplication(){if(pwaInstalled()){render();return}if(installPromptEvent){const promptEvent=installPromptEvent;installPromptEvent=null;try{await promptEvent.prompt();const choice=await promptEvent.userChoice;if(choice?.outcome==='accepted')toast('اپلیکیشن به صفحهٔ اصلی اضافه شد.');else toast('درخواست نصب لغو شد.');}catch(e){toast('نصب از این مرورگر در دسترس نیست.',true)}render();return}toast('از منوی مرورگر، «افزودن به صفحهٔ اصلی» یا «نصب برنامه» را انتخاب کن.')}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPromptEvent=e;if(U.page==='more'||U.roleTab==='more')render()});
window.addEventListener('appinstalled',()=>{installPromptEvent=null;render()});
window.addEventListener('online',()=>{if(APP.user&&!APP.approved){const version=++APP.authVersion;APP.loading=true;handleAuthUser(APP.user,version)}else if(APP.approved&&pendingOps.size)persist().catch(reportBackgroundSyncFailure);else{APP.syncError='';render()}});
window.addEventListener('visibilitychange',()=>{if(APP.approved)heartbeat(document.visibilityState==='visible');if(document.visibilityState==='visible'&&APP.approved&&pendingOps.size&&!APP.pendingWrites)persist().catch(reportBackgroundSyncFailure)});
window.addEventListener('offline',()=>render());window.addEventListener('online',()=>{if(APP.approved)heartbeat(true)});
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('PCH service worker registration failed',e)));
function ownerScopeModal(){if(!isSystemOwner())return '';const self=person(APP.user.uid),ids=self?.projects||APP.profile?.projects||[];return frame('پروژه‌های پنل سرپرستی من',`<form id="form-owner-scope" class="modal-body"><p>پروژه‌های عملیاتی خود را انتخاب کنید. سپس در ویرایش پروژه، خود را سرپرست بررسی‌کننده تعیین کنید تا امکان ارجاع به نیروهای همان پروژه فعال شود.</p><div class="check-grid">${D.projects.map(p=>`<label><input type="checkbox" name="projects" value="${esc(p.id)}" ${ids.includes(p.id)?'checked':''}> ${esc(p.name)}</label>`).join('')||'ابتدا پروژه تعریف کنید.'}</div></form>`,`<button class="btn" data-action="close-modal">انصراف</button><button type="submit" form="form-owner-scope" class="btn primary">ذخیره پروژه‌ها</button>`)}
async function saveOwnerScope(fd){if(!isSystemOwner())return;const ids=[...new Set(fd.getAll('projects').map(String).filter(pid=>!!proj(pid)))];try{await updateDoc(doc(db,'users',APP.user.uid),{projectIds:ids});APP.profile={...APP.profile,projects:ids};const u=person(APP.user.uid);if(u)u.projects=ids;closeModal();render();toast('پروژه‌های فضای سرپرستی ذخیره شد.')}catch(e){toast('ذخیره پروژه‌ها ناموفق: '+authMessage(e),true)}}
function supervisorTeamPage(){const rows=subordinateTasks();return heading('وظایف نیروهای من','فقط پروژه‌هایی که سرپرست بررسی‌کننده آن هستید',B(icon('plus',15)+' ارجاع فعالیت','new-task','primary','data-visual-action="assign"'))+`${APP.reviewWarnings?.length?'<div class="notice warm">بخشی از اطلاعات پروژه یا اعضا از سرور دریافت نشد؛ اتصال و دسترسی را بررسی کنید.</div>':''}${teamReviewContent(rows)}`}

function behaviorHistory(r){return `<details class="panel"><summary>سابقه تغییرات (${num((r?.history||[]).length)})</summary>${(r?.history||[]).slice().reverse().map(h=>`<div class="history-row"><div><b>${esc(h.action==='lock'?'نهایی‌سازی':h.action==='reopen'?'بازگشایی':'بازنگری')}</b><p>${esc(h.note||h.reason||'')}</p><small>${esc(h.at?jstr(tehranMoment(h.at)?.date):'—')} · ${esc(actorName(h.byUid))}</small></div><b>${h.score==null?'—':num(h.score)}</b></div>`).join('')||'بدون سابقه'}</details>`}
async function changeMonthLock(uid,lock){if(monthlyMutationBusy||!isAdmin()||(uid===APP.user.uid&&!isSystemOwner())||!person(uid)?.active||U.perfProject!=='all')return;const month=shiftedJMonth(U.monthShift).key,id=uid+'_'+month.replace('/','-'),snapshot=periodStats(uid,month);if(lock&&month>=shiftedJMonth(0).key)return toast('نهایی‌سازی فقط پس از پایان ماه ممکن است.',true);if(lock&&(snapshot.final===null||!confirm('امتیاز کل این ماه نهایی و ثابت شود؟')))return;const reason=lock?'':String(prompt('دلیل بازگشایی ارزیابی ماهانه:')||'').trim();if(!lock&&(!reason||reason.length>1200))return toast('دلیل بازگشایی بین ۱ تا ۱۲۰۰ نویسه لازم است.',true);monthlyMutationBusy=true;try{await runTransaction(db,async tx=>{const ref=doc(db,'monthlyReviews',id),snap=await tx.get(ref);if(!snap.exists())throw new Error('ابتدا رفتار حرفه‌ای ثبت شود.');const old=snap.data();if(!!old.locked===lock)throw new Error('وضعیت ماه تغییر کرده است.');if(lock&&old.score!==snapshot.behavior)throw new Error('نمره تغییر کرده است؛ دوباره تلاش کنید.');const at=new Date().toISOString();tx.update(ref,{locked:lock,snapshot:lock?{...snapshot,locked:true}:null,lockReason:reason,lockByUid:APP.user.uid,lockAt:at,history:[...(old.history||[]),{action:lock?'lock':'reopen',reason,score:old.score,byUid:APP.user.uid,at}]});});toast(lock?'ارزیابی نهایی شد.':'ارزیابی بازگشایی شد.');}catch(e){toast('عملیات ناموفق: '+authMessage(e),true)}finally{monthlyMutationBusy=false}}
startApp();

function guideRow(){return `<button class="more-menu-row" data-nav="guide"><span class="more-menu-icon">${icon('file',21)}</span><span class="more-menu-copy"><b>راهنمای کار با اپلیکیشن</b><small>آموزش امکانات پنل</small></span>${icon('back',18)}</button>`}
function guidePage(){const sections=[['ورود، عضویت و بازیابی رمز','با ایمیل و رمز ثبت‌نام کنید. برای حساب جدید، مدیر سمت و پروژه‌های مجاز را فعال می‌کند. در صورت فراموشی رمز، از بازیابی رمز در صفحه ورود استفاده کنید. در دستگاه مشترک پس از اتمام کار از حساب خارج شوید.'],['خانه','کارت‌ها تعداد کارهای باز، در حال انجام، منتظر پاسخ و متوقف یا تأخیردار را نشان می‌دهند. نمودار وضعیت صرفاً برای مرور سریع است. ثبت فعالیت در خانه وجود ندارد؛ از کارهای من استفاده کنید.'],['کارهای من','فعالیت جدید را انتخاب کنید؛ عنوان، پروژه، مسئول مجاز، سررسید شمسی، اولویت و شرح خروجی را ثبت کنید. کارت را باز کنید؛ وضعیت و یادداشت را به‌روز کنید. یادداشت عادی خودتان را تا پیش از تأیید نهایی با دکمه ویرایش یا حذف اصلاح کنید؛ توضیحات اولیه طبق مجوز ویرایش فعالیت قابل تغییر است. فعالیت متوقف به دلیل نیاز دارد. فعالیت منتظر پاسخ را با توضیح ثبت کنید. اعلام خاتمه برای بررسی ارسال می‌شود. پس از بازگشت، توضیح را بخوانید، اصلاح و دوباره اعلام خاتمه کنید. کار ارجاعی قابل حذف یا تغییر مسئول توسط دریافت‌کننده نیست.'],['تعهدات دوره‌ای','در بخش تعهدات عنوان، پروژه، مسئول مجاز، تاریخ شروع، نوع تکرار روزانه، هفتگی، ماهانه یا فاصله چندروزه و پایان اختیاری را انتخاب کنید. درخواست کارکنان پس از بررسی سرپرست پروژه یا مدیر فعال می‌شود. در صورت رد شدن، علت در کارت تعهد قابل مشاهده است. هر نوبت مستقل است؛ انجام یک نوبت به معنای پایان کل تعهد نیست. وزن مصوب در تأیید اولیه تعهد تعیین می‌شود و در ارزیابی هر نوبت قفل است. فعالیت عادی بدون وزن مصوب هنگام بررسی وزن می‌گیرد؛ فعالیت دارای وزن مصوب فقط کیفیت می‌گیرد. برای گزارش همه روزها، نوبت جمعه حذف نمی‌شود؛ اگر جمعه تعطیل پروژه باشد، مهلت تحویل آن نخستین روز کاری بعد است. تاریخ نوبت و مهلت هر دو در کارت دیده می‌شوند.'],['جستجو، فیلتر و تاریخ','از فیلتر پروژه، وضعیت، مسئول (در صورت دسترسی) و جستجو استفاده کنید؛ مرتب‌سازی و گروه‌بندی در همین دستگاه برای حساب شما حفظ می‌شوند. کارت‌های خانه فهرست همان فعالیت‌ها را باز می‌کنند. اعداد قرمز منو تعداد موارد نیازمند اقدام را نشان می‌دهند؛ صرف مشاهده، آن‌ها را صفر نمی‌کند.  تاریخ‌ها بر اساس تقویم شمسی و زمان تهران هستند. موعد را با تقویم انتخاب کنید.'],['حساب، ظاهر و نصب','در بیشتر، اطلاعات حساب و سمت را مشاهده کنید. با کلید روشن/تیره ظاهر تغییر می‌کند. برای نصب از گزینه نصب برنامه یا منوی مرورگر در HTTPS استفاده کنید. در iOS از افزودن به صفحه اصلی استفاده کنید.'],['اتصال و ذخیره','برای ثبت قطعی اتصال اینترنت لازم است. اگر خطای ذخیره ظاهر شد، متن خطا را بررسی و گزینه تلاش دوباره را بزنید؛ تا تأیید ذخیره از پاک‌کردن داده مرورگر یا خروج خودداری کنید. پس از ثبت موفق، اطلاعات از Firebase همگام می‌شود.']];if(isStaffSupervisor())sections.push(['وظایف نیروهای من','در این بخش فقط پروژه‌هایی که به‌عنوان سرپرست بررسی‌کننده تعیین شده‌اید نمایش داده می‌شوند. از ارجاع فعالیت، پروژه و نیروی فعال همان پروژه را انتخاب کنید. کارهای نیروها جدا از کارهای من است؛ ثبت برای خود فقط در کارهای من و ارجاع فقط در نیروهای من انجام می‌شود. کارت خانه «فعالیت‌های منتظر بررسی من» تب بررسی را باز می‌کند؛ تب همه و بررسی‌شده نیز مستقل‌اند. کارت «تعهدات منتظر تأیید من» فهرست درخواست‌های قابل بررسی را باز می‌کند. انتخاب وزن ۱ تا ۱۰ هنگام تأیید تعهد الزامی است. فعالیت خاتمه‌یافته را بررسی، تأیید یا با توضیح الزامی برای اصلاح برگردانید. کار خودتان را نمی‌توانید تأیید کنید.']);if(isAdmin()&&!U.preview)sections.push(['مدیریت پروژه و کارکنان','در کاربران، عضویت را تأیید و سمت، پروژه‌های مجاز و وضعیت حساب را تعیین کنید. در پروژه‌ها، سرپرست بررسی‌کننده و تعطیلات را تنظیم کنید. برای مالک سیستم، در بیشتر ابتدا پروژه‌های پنل سرپرستی من را تعیین کنید و در ویرایش پروژه سرپرست بررسی‌کننده را مشخص کنید؛ سپس از سربرگ بین فضای مالک و سرپرست جابه‌جا شوید. کارهای خصوصی مالک و مدیر وارد امتیاز تیم نمی‌شوند.'],['مدیریت وظایف و تعهدات','از وظایف، فعالیت تیمی یا خصوصی ایجاد کنید. تب منتظر بررسی، تمام درخواست‌هایی را که مجوز بررسی دارید به ترتیب قدیمی‌ترین نشان می‌دهد؛ تب بررسی‌شده فقط فعالیت‌های تأییدشده است. کارت‌های خانه و عدد منوی پایین از همان فهرست شمرده می‌شوند. تعهدات به همه، منتظر تأیید من، فعال و متوقف تقسیم شده‌اند. مسئول باید فعال باشد. تعهدات کارکنان را بررسی کنید؛ برای تأیید انتخاب وزن صحیح از ۱ تا ۱۰ اجباری است و برای رد باید دلیل ثبت شود. در بررسی خروجی، وزن صحیح از ۱ تا ۱۰ و کیفیت ۱ تا ۵ را ثبت کنید. برای بازگشت، علت را توضیح دهید. بازنگری امتیاز تأییدشده نیازمند علت است. مالک سیستم در فضای ادمین می‌تواند فعالیت‌ها و تعهدات تیمی خودش را نیز بررسی کند؛ کارهای خصوصی مدیر همچنان مستثنا هستند.'],['فرمول امتیاز یک فعالیت','کیفیت ۱ تا ۵ ضربدر ۲۰ است. زمان = حداکثر صفر و ۱۰۰ منهای ۱۵ ضربدر روزهای تأخیر مؤثر؛ تأخیر موجه ۱۰۰ می‌شود. تأخیر بر مبنای روزهای کاری پروژه و مهلت مؤثر محاسبه می‌شود؛ مهلت تعطیل به نخستین روز کاری بعد منتقل می‌شود. انتظار بررسی پیش از بازگشت برای اصلاح از تأخیر مؤثر کسر می‌شود. امتیاز فعالیت = گرد کردن (۶۰٪ کیفیت + ۴۰٪ زمان). وزن صحیح ۱ تا ۱۰؛ هر عدد سطح مستقلی دارد، ۱ سبک‌ترین و ۱۰ سنگین‌ترین است. وزن‌های قبلی بدون تبدیل باقی می‌مانند. وزن ۱۰ در میانگین وزنی ده برابر وزن ۱ اثر دارد. کیفیت همچنان ۱ تا ۵ است.'],['فرمول عملکرد ماهانه','فعالیت‌های تیمی با سررسید در ماه انتخابی تا امروز وارد محاسبه می‌شوند. کارهای منتظر بررسی از مخرج حجم حذف می‌شوند. کیفیت و زمان میانگین وزنی مقادیر فعالیت‌های تأیید و ارزیابی‌شده است: مجموع (نمره × وزن) تقسیم بر مجموع وزن. حجم = گرد کردن (۱۰۰ × وزن کارهای تأییدشده ÷ وزن کارهای موعدرسیده غیرمنتظر بررسی). وزن ثبت‌نشده ۱ فرض می‌شود. عملکرد ماهانه = گرد کردن (۵۰٪ کیفیت + ۳۰٪ زمان + ۲۰٪ حجم). مثال: کیفیت ۸۰، زمان ۹۰، حجم ۷۰ → عملکرد ۸۱.'],['رفتار حرفه‌ای و امتیاز نهایی','پنج شاخص از ۱ تا ۵: مسئولیت‌پذیری ضریب ۲؛ همکاری، نظم، ابتکار و یادگیری هرکدام ضریب ۱. نمره = گرد کردن (۲۰ × مجموع وزنی ÷ ۶). برای نمره‌های ۴، ۵، ۴، ۳، ۵ نتیجه ۸۳ است. آخرین ثبت ماه ملاک است؛ امتیاز نهایی = گرد کردن (۷۰٪ عملکرد + ۳۰٪ رفتار). اگر عملکرد ۸۱ و رفتار ۸۳ باشد، نتیجه ۸۲ است. نبود هر بخش یعنی نمره نهایی ناموجود، نه صفر. خودارزیابی فقط برای مالک سیستم در فضای ادمین مجاز است؛ نام ثبت‌کننده در سوابق حفظ می‌شود. نمرات موجود جداگانه نمایش داده می‌شوند و نمودار عملکرد فعالیت‌ها مستقل از نمودار امتیاز نهایی است.'],['نهایی‌سازی ماه','در کارت فرد نمرات موقت را بررسی کنید. در فیلتر تمام پروژه‌ها، نهایی‌سازی تصویر ثابتی از امتیاز کل ماه ثبت می‌کند. پس از قفل، رفتار قابل ویرایش نیست و امتیاز کل از تصویر ثبت‌شده خوانده می‌شود. فیلتر یک پروژه همچنان محاسبه زنده است. بازگشایی با دلیل اجباری، امتیاز جاری را دوباره فعال می‌کند. سابقه ثبت‌ها در فرم رفتار حرفه‌ای در دسترس است.'],['گزارش‌ها و پشتیبان','از بیشتر گزارش، پشتیبان و لاگ را دریافت کنید. سطل زباله برای بازیابی فعالیت‌های قابل بازیابی است. قبل از تغییرات مهم خروجی بگیرید؛ فایل مرورگر جایگزین پشتیبان سرور نیست.']);return heading('راهنمای کار با اپلیکیشن','راهنمای اختصاصی نسخه ۲۵.۱۹')+`<div class="panel"><input type="search" class="field" placeholder="جستجو در راهنما" aria-label="جستجو در راهنما" data-guide-search></div><div class="v25-guide">${sections.map(([t,d])=>`<details class="panel" style="margin-bottom:12px"><summary><b>${esc(t)}</b></summary><p>${esc(d)}</p></details>`).join('')}</div>`}
document.addEventListener('input',e=>{if(e.target.matches('[data-guide-search]')){const q=e.target.value.trim();document.querySelectorAll('.v25-guide details').forEach(el=>{el.hidden=!el.textContent.includes(q)})}});
