import {api} from './api.js';
import {openDialog,dialogError,loading} from './dialog.js';
import {fmt,dateTime,date,empty} from './ui.js';
import {snapshot} from './vital-panel.js';

export async function previewPatient(id){
    const view=openDialog('Patient overview','Registered patient record');
    view.body.innerHTML=loading('Loading patient details…');
    try{
        const [p,latest,visits]=await Promise.all([api('/patients/'+id),api('/patients/'+id+'/vitals/latest'),api('/patients/'+id+'/checkups')]);
        if(!view.active())return;
        view.body.innerHTML='<div class="drawer-identity"><span class="patient-initials" aria-hidden="true">'+fmt(String(p.name).trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase())+'</span><div><h3>'+fmt(p.name)+'</h3><p>Patient #'+Number(p.patient_id)+' · '+fmt(p.age)+' years · '+fmt(p.gender)+'</p></div></div>'+
            '<dl class="detail-list"><div><dt>Blood group</dt><dd>'+fmt(p.blood_group)+'</dd></div><div><dt>Phone</dt><dd>'+fmt(p.phone)+'</dd></div><div><dt>Address</dt><dd>'+fmt(p.address)+'</dd></div></dl>'+
            '<div class="drawer-actions"><a class="btn" href="#checkup?id='+Number(id)+'">New checkup</a><a class="btn secondary" href="#history?id='+Number(id)+'">View history</a><a class="link" href="#patients?id='+Number(id)+'">Edit patient details →</a></div>'+
            '<section class="drawer-section"><h3>Latest recorded measurements</h3>'+(latest.checkup_id?'<p class="fineprint">'+dateTime(latest.visit_datetime)+'</p>'+snapshot(latest):empty('No checkup measurements yet.'))+'</section>'+
            '<section class="drawer-section"><h3>Recent consultations <span class="subtle-count">'+visits.length+' total</span></h3>'+(visits.length?'<div class="preview-visits">'+visits.slice(0,5).map(v=>'<a href="#history?id='+Number(id)+'&visit='+Number(v.checkup_id)+'"><div><b>'+fmt(v.diagnosis||'Consultation')+'</b><small>'+dateTime(v.visit_datetime)+' · '+fmt(v.doctor_name)+'</small></div><span aria-hidden="true">›</span></a>').join('')+'</div>':empty('No consultations recorded.'))+'</section>';
        // Close when an in-app link goes to the currently displayed route too.
        view.body.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>view.close()));
    }catch(error){if(view.active())dialogError(view.body,error);}
}
export function bindPatientPreviews(container){
    container.querySelectorAll('[data-preview-patient]').forEach(b=>b.onclick=()=>previewPatient(Number(b.dataset.previewPatient)));
}
