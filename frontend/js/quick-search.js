import {api,params} from './api.js';
import {openDialog,loading} from './dialog.js';
import {escape,fmt,dateTime} from './ui.js';
import {previewPatient} from './patient-preview.js';

export function quickSearch(){
    const view=openDialog('Search clinical workspace','Find registered patients or recorded consultations.','search-dialog');
    view.body.innerHTML='<div class="global-search-field"><label for="workspace-query">Search patients or records</label><input id="workspace-query" type="search" placeholder="Name, phone, symptoms, diagnosis…" autocomplete="off"><span class="keyboard-hint">Esc to close</span></div><div class="search-result-region" aria-live="polite"></div>';
    const input=view.body.querySelector('input'),result=view.body.querySelector('.search-result-region');
    let sequence=0,timer;
    function renderEmpty(){result.innerHTML='<p class="fineprint">Enter a name, phone number or clinical keyword.</p><a class="link" href="#search">Open advanced record search →</a>';result.querySelector('a').onclick=()=>view.close();}
    renderEmpty();
    async function run(query,version){
        if(!query){renderEmpty();return;}
        result.innerHTML=loading('Searching stored records…');
        try{
            const [patients,keyword,name]=await Promise.all([api('/patients'+params({search:query})),api('/search'+params({keyword:query})),api('/search'+params({patient:query}))]);
            if(!view.active()||version!==sequence)return;
            const records=[...new Map([...keyword,...name].map(r=>[r.checkup_id,r])).values()].sort((a,b)=>String(b.visit_datetime).localeCompare(String(a.visit_datetime)));
            result.innerHTML='<section class="search-group"><h3>Patients <span>'+patients.length+'</span></h3>'+(patients.length?patients.slice(0,8).map(p=>'<button type="button" class="search-option" data-preview-patient="'+Number(p.patient_id)+'"><span class="search-result-icon" aria-hidden="true">P</span><span><b>'+fmt(p.name)+'</b><small>Patient #'+Number(p.patient_id)+' · '+fmt(p.age)+' years · '+fmt(p.phone)+'</small></span><span aria-hidden="true">›</span></button>').join(''):'<p class="fineprint">No matching patients.</p>')+'</section>'+
                '<section class="search-group"><h3>Consultations <span>'+records.length+'</span></h3>'+(records.length?records.slice(0,8).map(r=>'<a class="search-option" href="#history?id='+Number(r.patient_id)+'&visit='+Number(r.checkup_id)+'"><span class="search-result-icon" aria-hidden="true">C</span><span><b>'+fmt(r.patient_name)+' · '+fmt(r.diagnosis||'Consultation')+'</b><small>'+dateTime(r.visit_datetime)+' · '+fmt(r.doctor_name)+'</small></span><span aria-hidden="true">›</span></a>').join(''):'<p class="fineprint">No matching consultations.</p>')+'</section>'+(patients.length>8||records.length>8?'<p class="fineprint">Showing up to 8 results per group. Refine the query to narrow results.</p>':'')+'<a class="link" href="#search?keyword='+encodeURIComponent(query)+'">Advanced record search →</a>';
            result.querySelectorAll('[data-preview-patient]').forEach(b=>b.onclick=()=>{view.close();previewPatient(Number(b.dataset.previewPatient));});
            result.querySelectorAll('a').forEach(a=>a.onclick=()=>view.close());
        }catch(e){if(view.active()&&version===sequence)result.innerHTML='<p class="inline-error" role="alert">'+escape(e.message)+'</p>';}
    }
    input.addEventListener('input',()=>{clearTimeout(timer);const version=++sequence;const query=input.value.trim();if(!query){renderEmpty();return;}result.innerHTML=loading('Searching stored records…');timer=setTimeout(()=>run(query,version),220);});
    view.dialog.addEventListener('close',()=>{clearTimeout(timer);sequence++;});
    view.dialog.addEventListener('keydown',e=>{
        if(!['ArrowDown','ArrowUp'].includes(e.key))return;
        const choices=[...result.querySelectorAll('.search-option')];if(!choices.length)return;
        const current=choices.indexOf(document.activeElement);
        if(document.activeElement!==input&&current<0)return;
        e.preventDefault();
        const next=current<0?(e.key==='ArrowDown'?0:choices.length-1):current+(e.key==='ArrowDown'?1:-1);
        if(next<0||next>=choices.length)input.focus();else choices[next].focus();
    });
    input.focus();
}
