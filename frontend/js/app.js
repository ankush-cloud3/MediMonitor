import {api,setCsrf} from './api.js';
import {escape,head,select,bindForm,message,dateTime} from './ui.js';
import {dashboardPage} from './dashboard.js';
import {patientsPage} from './patients.js';
import {checkupPage,historyPage} from './checkups.js';
import {searchPage} from './search.js';
import {alertsPage} from './alerts.js';
import {quickSearch} from './quick-search.js';

const root=document.querySelector('#app');
let doctor=null;
let navigationVersion=0;
const brand='<div class="brand"><span class="mark" aria-hidden="true"></span><span>MediMonitor<small>Clinical workspace</small></span></div>';
const pages=[
 ['home','⌂','Home'],['dashboard','▥','Dashboard'],['patients','♙','Patients'],
 ['checkup','✚','New Checkup'],['history','◷','History'],['search','⌕','Search'],
 ['alerts','⚑','Clinical Alerts']
];
const pageFunctions={home:dashboardPage,dashboard:dashboardPage,patients:patientsPage,checkup:checkupPage,
    history:historyPage,search:searchPage,alerts:alertsPage};

async function loginPage(reason='') {
    const version=++navigationVersion;
    doctor=null;setCsrf(null);
    root.innerHTML='<div class="signin"><div class="login-left">'+brand+'<div class="login-content">'+
        '<div class="eyebrow">Hospital staff portal</div><h1 class="display">Care starts with a clear record.</h1>'+
        '<p>Sign in to manage patients, routine checkups and follow-up visits.</p><div id="message" class="message" hidden></div>'+
        '<div id="login-form"><p class="screen-message">Loading doctor profiles…</p></div><div class="fineprint">MediMonitor · Educational demonstration only</div></div></div>'+
        '<div class="login-photo"><img src="/assets/doctor-workstation.png" alt="Doctor at a hospital workstation"><div class="photo-caption"><h2>Every consultation, thoughtfully documented.</h2><p>A focused workspace for routine clinical records.</p></div></div></div>';
    if(reason)message(reason,'error');
    try{
        const doctors=await api('/auth/doctors');
        if(version!==navigationVersion)return;
        document.querySelector('#login-form').innerHTML=doctors.length?'<form id="login">'+
            select('Doctor','doctorId',doctors.map(d=>[d.doctor_id,d.name+' — '+d.specialization]),doctors[0].doctor_id)+
            '<div class="field"><label for="password">Password</label><input id="password" name="password" type="password" required autocomplete="current-password"></div>'+
            '<button type="submit" class="btn">Sign in →</button></form>':
            '<p>No doctors are configured. Import the sample database or connect to your existing database.</p>';
        if(doctors.length)bindForm(document.querySelector('#login'),async form=>{
            const result=await api('/auth/login','POST',{doctorId:Number(form.doctorId),password:form.password});
            doctor=result.doctor;setCsrf(result.csrfToken);location.hash='#home';await render();
        });
    }catch(e){if(version===navigationVersion){message(e.message,'error');document.querySelector('#login-form').innerHTML='<button class="btn" id="retry">Try again</button>';document.querySelector('#retry').onclick=()=>loginPage();}}
}
function layout(current){
    const name=pages.find(p=>p[0]===current)?.[2]||'Home';
    const initials=doctor.name.replace(/^Dr\.\s*/,'').split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();
    root.innerHTML='<div class="shell"><aside class="sidebar">'+brand+'<div class="nav-group">Clinic</div><nav class="navigation">'+
        pages.map(([key,icon,label])=>'<a class="nav-item '+(current===key?'active':'')+'" href="#'+key+'"'+(current===key?' aria-current="page"':'')+'><span>'+icon+'</span>'+label+'</a>').join('')+
        '</nav><div class="sidebar-foot"><div class="avatar">'+escape(initials)+'</div><div><b>'+escape(doctor.name)+'</b><small>'+escape(doctor.specialization)+'</small></div><button class="logout" id="logout">Sign out</button></div></aside>'+
        '<main class="content"><div class="crumb"><span>Clinical workspace / '+name+'</span><div class="workspace-tools"><button type="button" id="global-search" class="global-search-button" aria-label="Search workspace (Ctrl+K)"><span aria-hidden="true">⌕</span> Search <kbd>Ctrl K</kbd></button><span class="top-date">'+new Date().toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'})+'</span></div></div>'+
        '<div id="message" class="message" hidden></div><div id="page"><p class="screen-message">Loading '+name+'…</p></div></main></div>';
    document.querySelector('#global-search').onclick=quickSearch;
    document.querySelector('#logout').onclick=async ()=>{
        try{await api('/auth/logout','POST');history.replaceState(null,'',location.pathname);await loginPage();}
        catch(e){message(e.message,'error');}
    };
}
async function render(){
    if(!doctor)return;
    const version=++navigationVersion;
    let raw=location.hash.slice(1)||'home';
    const [key,search]=raw.split('?');
    const current=pageFunctions[key]?key:'home';
    layout(current);
    const page=document.querySelector('#page');
    try{await pageFunctions[current](page,{doctor,current,query:new URLSearchParams(search),active:()=>version===navigationVersion});}
    catch(e){if(version===navigationVersion){page.innerHTML=head('Unable to load page','Try again or check your database connection.');message(e.message,'error');}}
}
window.addEventListener('keydown',event=>{if(doctor&&(event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();if(!document.querySelector('dialog[open]'))quickSearch();}});
window.addEventListener('hashchange',()=>{if(doctor){document.querySelector('dialog[open]')?.close();render();}});
window.addEventListener('session-expired',()=>loginPage('Your session expired. Please sign in again.'));
try{
    const result=await api('/auth/me');
    doctor=result.doctor;setCsrf(result.csrfToken);await render();
}catch(e){await loginPage(e.status===401?'':'Could not connect to the server.');}
