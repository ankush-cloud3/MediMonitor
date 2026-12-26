import {api,params} from './api.js';
import {bindPatientPreviews} from './patient-preview.js';
import {head,panel,table,fmt,escape,input,select,btn,bindForm,action,message,exportCsv,empty,patientOptions,dataButton,confirmDelete,dateTime} from './ui.js';

const genders=['Male','Female','Other'].map(x=>[x,x]);
const bloodGroups=[['','Not specified'],...['A+','A-','B+','B-','O+','O-','AB+','AB-'].map(x=>[x,x])];
function patientForm(p={},id='patient-form') {
    return '<form id="'+id+'"><div class="form-grid">'+input('Name *','name',p.name??'','text','required maxlength="100"',true)+
        input('Age *','age',p.age??30,'number','min="0" max="130" required')+select('Gender','gender',genders,p.gender??'Male')+
        input('Phone','phone',p.phone??'','tel','maxlength="20"')+select('Blood group','bloodGroup',bloodGroups,p.blood_group??'')+
        input('Address','address',p.address??'','text','maxlength="255"',true)+'</div><div class="form-end">'+btn(p.patient_id?'Update patient':'Register patient','','submit')+'</div></form>';
}
function values(f){return {...f,age:Number(f.age)};}
export async function patientsPage(el,ctx) {
    let list=[],selectedId=Number(ctx.query.get('id'))||0;
    el.innerHTML=head('Patients','Register and manage patient records.')+
        '<div class="tabbar"><button id="all-tab" class="active">All patients</button><button id="add-tab">Register patient</button></div><div id="patient-content"></div>';
    const body=el.querySelector('#patient-content');
    const tab=(add)=>{el.querySelector('#all-tab').classList.toggle('active',!add);el.querySelector('#add-tab').classList.toggle('active',add);};
    async function listPage(keyword=''){
        tab(false);
        list=await api('/patients'+params({search:keyword}));
        if(!ctx.active())return;
        body.innerHTML=panel('Patient directory','<form class="filter" id="patient-search">'+input('Search name, phone or blood group','search',keyword)+'<button class="btn" type="submit">Search</button><button class="btn secondary" id="csv" type="button">Export CSV</button></form>'+
            table(['ID','Name','Age','Gender','Phone','Blood','Address','Action'],list.map(p=>[fmt(p.patient_id),fmt(p.name),fmt(p.age),fmt(p.gender),fmt(p.phone),fmt(p.blood_group),fmt(p.address),'<div class="actions">'+dataButton('Preview','preview-patient',p.patient_id)+dataButton('Edit','patient',p.patient_id)+'</div>'])))+
            '<div id="patient-detail" style="margin-top:16px"></div>';
        bindForm(body.querySelector('#patient-search'),f=>listPage(f.search));
        body.querySelector('#csv').onclick=()=>exportCsv(list,'patients.csv');
        bindPatientPreviews(body);
        action(body,'[data-patient]',b=>openPatient(Number(b.dataset.patient)));
        if(list.length){if(!list.some(p=>Number(p.patient_id)===selectedId))selectedId=Number(list[0].patient_id);await openPatient(selectedId);}
    }
    async function openPatient(id){
        selectedId=id;
        const [p,v,h]=await Promise.all([api('/patients/'+id),api('/patients/'+id+'/vitals/latest'),api('/patients/'+id+'/checkups')]);
        if(!ctx.active())return;
        const detail=body.querySelector('#patient-detail');if(!detail)return;
        detail.innerHTML='<div class="patient-banner"><h2>'+fmt(p.name)+'</h2><p>ID '+fmt(p.patient_id)+' · '+fmt(p.age)+' years · '+fmt(p.gender)+' · '+fmt(p.blood_group)+'</p></div><div class="split">'+
            panel('Edit details',patientForm(p,'edit-patient')+'<div class="form-end"><button class="btn danger" id="delete-patient">Delete patient</button></div>')+
            panel('Latest recorded vitals',(v.checkup_id?'<p>'+dateTime(v.visit_datetime)+'</p><div class="vital-grid">'+[['Temperature',v.temperature+' °C'],['BP',v.bp_systolic+'/'+v.bp_diastolic],['Heart rate',v.heart_rate+' bpm'],['SpO₂',v.oxygen_saturation+' %']].map(([a,b])=>'<div><small>'+a+'</small><strong>'+escape(b)+'</strong></div>').join('')+'</div><p>'+h.length+' checkup(s) on record</p>':empty('No checkups recorded.'))+
            '<div class="actions"><a class="btn secondary" href="#history?id='+id+'">History</a><a class="btn" href="#checkup?id='+id+'">New checkup</a></div>')+'</div>';
        bindForm(detail.querySelector('#edit-patient'),async f=>{await api('/patients/'+id,'PUT',values(f));await listPage(keywordValue());message('Patient updated.');});
        detail.querySelector('#delete-patient').onclick=async ()=>{
            if(!confirmDelete('Permanently delete this patient, their checkups, vitals, alerts and any other linked records?'))return;
            try{await api('/patients/'+id,'DELETE');selectedId=0;await listPage();message('Patient deleted.');}catch(e){message(e.message,'error');}
        };
    }
    function keywordValue(){return body.querySelector('[name="search"]')?.value||'';}
    el.querySelector('#all-tab').onclick=()=>listPage().catch(e=>message(e.message,'error'));
    el.querySelector('#add-tab').onclick=()=>{
        tab(true);body.innerHTML=panel('New patient record',patientForm());
        bindForm(body.querySelector('#patient-form'),async f=>{const p=await api('/patients','POST',values(f));selectedId=Number(p.patient_id);await listPage();message('Patient registered.');});
    };
    await listPage();
}
