import {api,params} from './api.js';
import {bindPatientPreviews} from './patient-preview.js';
import {loading,dialogError} from './dialog.js';
import {head,panel,input,btn,table,fmt,date,dateTime,bindForm,exportCsv} from './ui.js';

export async function searchPage(el,ctx){
    el.innerHTML=head('Search records','Use keywords and dates to find past checkups.')+
        panel('Search filters','<form id="search"><div class="form-grid">'+input('Symptoms, diagnosis or notes','keyword',ctx.query.get('keyword')||'')+
            input('Patient name','patient')+input('From date','from','','date')+input('To date','to','','date')+
            '</div><div class="form-end">'+btn('Search','','submit')+'</div></form>')+
        '<div id="search-results" style="margin-top:16px"></div>';
    let request=0;
    async function load(f){
        const version=++request;const results=el.querySelector('#search-results');results.innerHTML=loading('Searching stored records…');
        let rows;
        try{rows=await api('/search'+params(f));}
        catch(error){if(ctx.active()&&version===request)dialogError(results,error);throw error;}
        if(!ctx.active()||version!==request)return;
        results.innerHTML=panel(rows.length+' matching record(s)',table(['Visit','Patient','Doctor','Symptoms','Diagnosis','Follow-up','Record'],
            rows.map(r=>[dateTime(r.visit_datetime),'<button class="text-action" data-preview-patient="'+Number(r.patient_id)+'">'+fmt(r.patient_name)+'</button>',fmt(r.doctor_name),fmt(r.symptoms),fmt(r.diagnosis),date(r.follow_up_date),
                '<a class="link" href="#history?id='+Number(r.patient_id)+'&visit='+Number(r.checkup_id)+'">Open visit</a>'])),rows.length?'<button class="btn secondary small" id="export-search">Export CSV</button>':'');
        bindPatientPreviews(results);
        if(rows.length)results.querySelector('#export-search').onclick=()=>exportCsv(rows,'search_results.csv');
    }
    bindForm(el.querySelector('#search'),load);await load({keyword:ctx.query.get('keyword')||''});
}
