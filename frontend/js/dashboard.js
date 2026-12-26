import {api} from './api.js';
import {mountAlertExplorer} from './alert-explorer.js';
import {bindPatientPreviews} from './patient-preview.js';
import {escape,fmt,date,dateTime,head,panel,table,tag,empty,localDate} from './ui.js';

export async function dashboardPage(el,ctx) {
    const [data,storedAlerts]=await Promise.all([api('/dashboard'),api('/alerts?limit=100')]);
    if(!ctx.active())return;
    const s=data.stats;
    const metrics=[['Registered patients',s.patients,'Total clinic roster'],
        ['Checkups today',s.today_checkups,'Recorded visits'],['Follow-ups due',s.due_followups,'Overdue or next 7 days'],['Alerts today',s.alerts_today,'Recorded readings']];
    const stats='<div class="metrics">'+metrics.map(([label,val,desc])=>'<div class="metric"><span>'+label+'</span><div class="value">'+fmt(val)+'</div><small>'+desc+'</small></div>').join('')+'</div>';
    const overview='<div class="overview"><div class="overview-text"><h2>Welcome, '+escape(ctx.doctor.name)+'.</h2><p>Your clinic at a glance. Review scheduled follow-ups and recent records.</p></div><img src="/assets/hospital-interior.png" alt="Modern hospital reception"></div>';
    const upcoming=table(['Patient','Due date','Status','Diagnosis'],data.followups.map(r=>[
        '<a class="link" href="#history?id='+Number(r.patient_id)+'&amp;visit='+Number(r.checkup_id)+'">'+fmt(r.patient_name)+'</a>',
        date(r.follow_up_date),tag(r.status),fmt(r.diagnosis)]));
    const alerts='<div id="dashboard-alerts"></div>';
    const day=table(['Time','Patient','Diagnosis'],data.today.map(r=>[dateTime(r.visit_datetime),'<button class="text-action" data-preview-patient="'+Number(r.patient_id)+'">'+fmt(r.patient_name)+'</button>',fmt(r.diagnosis)]));
    const counts=new Map(data.daily.map(r=>[String(r.visit_date).slice(0,10),Number(r.count)]));
    const days=[];
    for(let i=13;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const key=localDate(d);days.push({key,count:counts.get(key)||0});}
    const max=Math.max(1,...days.map(d=>d.count));
    const graph='<div class="trend">'+days.map(d=>'<div title="'+escape(d.key+': '+d.count)+'" style="height:'+Math.max(0,d.count/max*100)+'%"></div>').join('')+'</div><div class="graph-label"><span>'+days[0].key+'</span><span>'+days.at(-1).key+'</span></div>';
    const maxDiag=Math.max(1,...data.diagnoses.map(d=>Number(d.count)));
    const diagnoses=data.diagnoses.length?'<div class="chart-bars">'+data.diagnoses.map(d=>'<div class="chart-bar"><span>'+fmt(d.diagnosis)+'</span><span class="bar"><i style="width:'+Number(d.count)/maxDiag*100+'%"></i></span><b>'+fmt(d.count)+'</b></div>').join('')+'</div>':empty('No diagnoses recorded.');
    const home=ctx.current==='home'?'<div class="home-links">'+[
        ['patients','Patients','Register, search and update patients.'],['checkup','New checkup','Record a visit and its vital measurements.'],
        ['history','History','Review earlier visits and measurement trends.'],['search','Search','Find clinical records by keyword.'],
        ['dashboard','Dashboard','Track activity and upcoming follow-ups.'],['alerts','Clinical alerts','Review flagged measurements and visits.']
    ].map(([k,t,d])=>'<a href="#'+k+'"><b>'+t+'</b><p>'+d+'</p></a>').join('')+'</div>':'';
    el.innerHTML=head(ctx.current==='home'?'Clinic overview':'Dashboard','Today’s clinic activity and records requiring attention.','<a class="btn" href="#checkup">+ New checkup</a>')+
        overview+stats+home+'<div class="dashboard-grid"><div class="dashboard-primary">'+panel('Follow-ups due',upcoming,'<small>Select a patient to open the visit</small>')+
        panel('Checkup activity',graph,'<small>Last 14 days</small>')+panel('Today’s checkups',day)+panel('Most frequent diagnoses',diagnoses)+'</div><div class="dashboard-secondary">'+panel('Clinical alerts',alerts,'<a class="link" href="#alerts">View all</a>')+'</div></div>';
    mountAlertExplorer(el.querySelector('#dashboard-alerts'),storedAlerts,{compact:true});bindPatientPreviews(el);
}
