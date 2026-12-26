import {api} from './api.js';
import {vitalFields,vitalInputs,bindVitals,snapshot} from './vital-panel.js';
import {showCheckupSlip} from './checkup-slip.js';
import {mountTrends} from './vital-trends.js';
import {head,panel,fmt,escape,input,select,textarea,btn,bindForm,action,message,exportCsv,empty,patientOptions,doctorOptions,dateTime,date,localDate,localTime,confirmDelete,tag} from './ui.js';

function formData(f){
    const v={};vitalFields.forEach(([,name])=>v[name]=Number(f[name]));
    return {patientId:f.patientId?Number(f.patientId):null,doctorId:f.doctorId?Number(f.doctorId):null,
        visitDatetime:f.visitDate?f.visitDate+'T'+f.visitTime:null,symptoms:f.symptoms,diagnosis:f.diagnosis,
        notes:f.notes,followUpDate:f.followUpDate||null,vitals:v};
}
function findings(row={}){
    return textarea('Symptoms','symptoms',row.symptoms??'')+
        textarea('Doctor notes','notes',row.notes??'')+input('Diagnosis','diagnosis',row.diagnosis??'','text','maxlength="255"',true)+
        input('Follow-up date (optional)','followUpDate',String(row.follow_up_date??'').slice(0,10),'date','',true);
}
function section(label,description,content){
    return '<section class="form-section"><div><h2>'+label+'</h2><p>'+description+'</p></div><div class="form-grid">'+content+'</div></section>';
}
function alertsMarkup(alerts){
    return alerts?.length?'<div class="alert-list">'+alerts.map(a=>'<p>'+tag(a.severity)+' '+fmt(a.message)+' · '+fmt(a.value_str)+'</p>').join('')+'</div>':'<p class="fineprint">No stored alerts.</p>';
}
export async function checkupPage(el,ctx){
    const [patients,doctors]=await Promise.all([api('/patients'),api('/auth/doctors')]);
    if(!ctx.active())return;
    if(!patients.length){el.innerHTML=head('New checkup','Record a routine consultation.')+empty('Register a patient first.')+'<a href="#patients" class="btn">Patients</a>';return;}
    const selected=ctx.query.get('id')||patients[0].patient_id;
    el.innerHTML=head('New checkup','Record a consultation and its measurements.','<a href="#dashboard" class="btn secondary">Back to dashboard</a>')+
        '<form id="checkup-form" class="records">'+section('Patient & visit','Select the patient and recording physician.',
        select('Patient','patientId',patientOptions(patients),selected,true)+select('Attending doctor','doctorId',doctorOptions(doctors),ctx.doctor.doctor_id,true)+
        input('Visit date','visitDate',localDate(),'date','required',true)+input('Visit time','visitTime',localTime(),'time','required',true))+
        section('Clinical findings','Record symptoms, diagnosis and any follow-up date.',
        '<div class="actions"><button type="button" class="btn secondary" id="clear-text">Clear text</button></div>'+findings())+
        section('Vital measurements','Enter recorded values using the displayed units.',vitalInputs())+
        '<div class="form-end"><small>The checkup and vitals are stored in one database operation.</small>'+btn('Save checkup','','submit')+'</div><div class="form-feedback" role="status" hidden></div></form><div id="saved-checkup"></div>';
    const form=el.querySelector('#checkup-form');
    el.querySelector('#clear-text').onclick=()=>{
        for(const field of ['symptoms','diagnosis','notes'])form.elements[field].value='';
    };
    bindVitals(form);
    bindForm(form,async f=>{
        const row=await api('/checkups','POST',formData(f));
        if(!ctx.active())return;
        message('Checkup #'+row.checkup_id+' saved.');
        form.hidden=true;
        showCheckupSlip(el.querySelector('#saved-checkup'),row,()=>{
            form.reset();form.elements.visitDate.value=localDate();form.elements.visitTime.value=localTime();form.querySelector('.form-feedback').hidden=true;form.dispatchEvent(new Event('input',{bubbles:true}));
            form.hidden=false;el.querySelector('#saved-checkup').replaceChildren();
            document.getElementById('message').hidden=true;
            form.elements.patientId.focus();form.scrollIntoView({block:'start'});
        });
    },{feedback:true});
}

// Each timeline entry represents a recorded consultation.
function visitMarkup(row,index){
    const id=Number(row.checkup_id), day=String(row.visit_datetime).slice(0,10);
    return '<article class="timeline-entry" data-day="'+escape(day)+'" data-followup="'+(row.follow_up_date?'yes':'no')+'"><div class="timeline-date"><strong>'+escape(day)+'</strong><small>'+escape(String(row.visit_datetime).replace('T',' ').slice(11,16))+'</small></div><div class="timeline-node" aria-hidden="true"></div><details class="details visit-details" data-checkup="'+id+'"><summary><div class="visit-heading"><span class="visit-type">Consultation · #'+id+(index===0?' · Latest visit':'')+'</span><strong>'+fmt(row.diagnosis)+'</strong><small>'+fmt(row.doctor_name)+'</small></div><div class="visit-meta">'+(row.follow_up_date?'<span>Follow-up '+date(row.follow_up_date)+'</span>':'<span>No follow-up set</span>')+'<span class="visit-chevron" aria-hidden="true">⌄</span></div></summary><div class="detail-content"><div class="visit-notes"><p><b>Symptoms</b><br>'+fmt(row.symptoms)+'</p><p><b>Doctor notes</b><br>'+fmt(row.notes)+'</p><p><b>Follow-up date</b><br>'+date(row.follow_up_date)+'</p></div>'+snapshot(row)+'<div class="record-alerts"><p class="fineprint">Loading stored alerts…</p></div><div class="actions"><button class="btn secondary small" data-edit="'+id+'">Edit checkup</button><button class="btn danger small" data-delete="'+id+'">Delete checkup</button></div><div class="edit-area"></div></div></details></article>';
}
export async function historyPage(el,ctx){
    const patients=await api('/patients');
    if(!ctx.active())return;
    if(!patients.length){el.innerHTML=head('Patient history','Review earlier checkups.')+empty('No registered patients.');return;}
    el.innerHTML=head('Patient history','Recorded vitals, trends and previous consultations.')+
        '<div class="history-patient-select">'+select('Patient','patient',patientOptions(patients),ctx.query.get('id')||patients[0].patient_id)+'</div><div id="history-content"></div>';
    const body=el.querySelector('#history-content');
    let loadVersion=0;
    async function load(focusVisit=null){
        const version=++loadVersion,id=Number(el.querySelector('#patient').value);
        body.innerHTML='<div class="panel history-loading" role="status">Loading patient records…</div>';
        const [latest,rows]=await Promise.all([api('/patients/'+id+'/vitals/latest'),api('/patients/'+id+'/checkups')]);
        if(!ctx.active()||version!==loadVersion)return;
        const p=patients.find(x=>Number(x.patient_id)===id);
        body.innerHTML='<div class="patient-banner history-banner"><div><h2>'+fmt(p.name)+'</h2><p>Patient #'+id+' · '+fmt(p.age)+' years · '+fmt(p.gender)+' · '+fmt(p.blood_group)+'</p></div><a class="btn" href="#checkup?id='+id+'">+ New checkup</a></div>'+
            panel('Latest recorded measurements',latest.checkup_id?'<p class="recorded-date">Visit recorded '+dateTime(latest.visit_datetime)+'</p>'+snapshot(latest):empty('No recorded vitals.'))+
            panel('Vital trends','<div id="trend-workspace"></div>','<small>Historical records · demo data</small>')+
            panel('Checkup timeline',rows.length?'<div class="timeline-tools"><div class="timeline-filters"><div class="field"><label for="history-from">From</label><input type="date" id="history-from"></div><div class="field"><label for="history-to">To</label><input type="date" id="history-to"></div>'+select('Visit filter','history-kind',[['all','All consultations'],['followup','Follow-up date recorded']],'all')+'</div><div class="actions"><button class="btn secondary small" id="latest-visit">Latest visit</button><button class="btn secondary small" id="export-history">Export all CSV</button></div></div><p id="timeline-status" role="status" class="fineprint"></p><div class="clinical-timeline">'+rows.map(visitMarkup).join('')+'</div>':empty('No checkups on record.'),'<small>'+rows.length+' consultation'+(rows.length!==1?'s':'')+'</small>');
        mountTrends(body.querySelector('#trend-workspace'),rows);
        if(!rows.length)return;
        const from=body.querySelector('#history-from'),to=body.querySelector('#history-to'),kind=body.querySelector('#history-kind');
        function filterVisits(){
            const bad=from.value&&to.value&&from.value>to.value;let count=0;
            body.querySelectorAll('.timeline-entry').forEach(entry=>{
                const show=!bad&&(!from.value||entry.dataset.day>=from.value)&&(!to.value||entry.dataset.day<=to.value)&&(kind.value==='all'||entry.dataset.followup==='yes');
                entry.hidden=!show;if(show)count++;
            });
            body.querySelector('#timeline-status').textContent=bad?'From date must be on or before To date.':count+' of '+rows.length+' consultations shown'+(count?'':' — no matching visits.');
        }
        from.onchange=filterVisits;to.onchange=filterVisits;kind.onchange=filterVisits;filterVisits();
        function openVisit(id,scroll=false){
            const detail=body.querySelector('.visit-details[data-checkup="'+Number(id)+'"]');
            if(!detail)return;
            if(detail.closest('.timeline-entry').hidden){from.value='';to.value='';kind.value='all';filterVisits();}
            detail.open=true;
            if(scroll){detail.querySelector('summary').focus({preventScroll:true});detail.scrollIntoView({block:'start',behavior:'instant'});}
        }
        body.querySelector('#latest-visit').onclick=()=>openVisit(rows[0].checkup_id,true);
        body.querySelector('#trend-workspace').addEventListener('click',event=>{const link=event.target.closest('#trend-readout a');if(link){event.preventDefault();openVisit(new URLSearchParams(link.hash.split('?')[1]).get('visit'),true);}});
        body.querySelector('#export-history').onclick=()=>exportCsv(rows,'patient_'+id+'_history.csv');
        body.querySelectorAll('.visit-details').forEach(d=>d.addEventListener('toggle',async ()=>{
            if(!d.open||d.dataset.loaded||d.dataset.loading)return;
            d.dataset.loading='true';
            try{const row=await api('/checkups/'+d.dataset.checkup);if(d.isConnected){d.querySelector('.record-alerts').innerHTML=alertsMarkup(row.alerts);d.dataset.loaded='true';}}
            catch(e){if(d.isConnected)d.querySelector('.record-alerts').textContent=e.message;}
            finally{delete d.dataset.loading;}
        }));
        action(body,'[data-delete]',async b=>{if(confirmDelete('Permanently delete this checkup and its vitals and alerts?')){await api('/checkups/'+b.dataset.delete,'DELETE');await load();message('Checkup deleted.');}});
        action(body,'[data-edit]',async b=>{
            const row=rows.find(r=>String(r.checkup_id)===b.dataset.edit);
            const area=b.closest('details').querySelector('.edit-area');
            if(area.querySelector('form')){area.replaceChildren();b.textContent='Edit checkup';return;}
            b.textContent='Close editor';
            area.innerHTML='<form class="edit-form"><div class="form-grid">'+findings(row)+vitalInputs(row)+'</div><div class="form-end">'+btn('Save changes','','submit')+'</div><div class="form-feedback" role="status" hidden></div></form>';
            const form=area.querySelector('form');bindVitals(form);
            bindForm(form,async f=>{await api('/checkups/'+row.checkup_id,'PUT',formData(f));await load(row.checkup_id);message('Checkup updated.');},{feedback:true});
        });
        // Open the specific visit when arriving from a saved slip, search or a chart.
        if(focusVisit)openVisit(focusVisit,true);
    }
    el.querySelector('#patient').onchange=()=>load().catch(e=>message(e.message,'error'));
    await load(ctx.query.get('visit'));
}
