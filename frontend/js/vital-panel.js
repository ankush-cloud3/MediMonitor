// The values and alert boundaries are the existing Java Vitals validation / SQL trigger rules.
// This is an educational data-entry aid, not an assessment of a patient's health.
import {escape,fmt} from './ui.js';
export const vitalFields=[
 ['Temperature','temperature','temperature','°C',25,45,'0.1'],
 ['Systolic','bpSystolic','bp_systolic','mmHg',50,250,'1'],
 ['Diastolic','bpDiastolic','bp_diastolic','mmHg',30,150,'1'],
 ['Heart rate','heartRate','heart_rate','bpm',20,250,'1'],
 ['Respiratory rate','respiratoryRate','respiratory_rate','/min',5,60,'1'],
 ['Oxygen saturation','oxygenSaturation','oxygen_saturation','%',50,100,'1'],
 ['Weight','weightKg','weight_kg','kg',1,300,'0.01'],
 ['Height','heightCm','height_cm','cm',30,250,'0.1']
];
const fieldByName=Object.fromEntries(vitalFields.map(f=>[f[1],f]));
const icons={
 temperature:'<path d="M10 13V5a2 2 0 0 1 4 0v8a4 4 0 1 1-4 0Z"/><path d="M12 9v7"/>',
 pressure:'<circle cx="12" cy="12" r="8"/><path d="m12 12 4-4M8 17h8M12 5v2"/>',
 heart:'<path d="M20 8c0 5-8 10-8 10S4 13 4 8a4 4 0 0 1 8-1 4 4 0 0 1 8 1Z"/>',
 breath:'<path d="M12 3v8M10 8 7 5C4 4 2 10 2 15c0 4 5 4 8 1V8m4 0 3-3c3-1 5 5 5 10 0 4-5 4-8 1V8"/>',
 oxygen:'<path d="M12 3C9 8 5 12 5 16a7 7 0 0 0 14 0c0-4-4-8-7-13Z"/><path d="M8 16a4 4 0 0 0 4 4"/>',
 weight:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 10a4 4 0 0 1 8 0m-4 0 2-3"/>',
 height:'<path d="M8 3h8v18H8zM8 7h4m-4 4h3m-3 4h4m-4 4h3"/>'
};
function icon(key){return '<svg class="measurement-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[key]+'</svg>';}
const groups=[
 ['temperature','Temperature',['temperature'],[35,38], '35–38 °C'],
 ['pressure','Blood pressure',['bpSystolic','bpDiastolic'],null,'90–140 / 60–90 mmHg'],
 ['heart','Heart rate',['heartRate'],[60,100],'60–100 bpm'],
 ['breath','Respiratory rate',['respiratoryRate'],[12,20],'Form band 12–20 /min; stored rule >20'],
 ['oxygen','Oxygen saturation',['oxygenSaturation'],[94,100],'94–100%'],
 ['weight','Weight',['weightKg'],null,''],
 ['height','Height',['heightCm'],null,'']
];
function meter(name){return '<div class="range-meter" data-meter="'+name+'" aria-hidden="true"><div class="range-band"></div><i class="range-marker" hidden></i></div>'; }
function control(name,row,paired){
 const [label,,key,unit,min,max,step]=fieldByName[name];
 return '<div class="measure-control"><label for="'+name+'">'+(paired?label+' <span class="sr-only">('+unit+')</span>':'<span class="sr-only">'+label+' ('+unit+')</span>')+'</label><div class="measure-input"><input id="'+name+'" name="'+name+'" type="number" inputmode="decimal" required min="'+min+'" max="'+max+'" step="'+step+'" placeholder="—" value="'+escape(row[key]??'')+'"><span>'+unit+'</span></div>'+(paired?meter(name):'')+'</div>';
}
export function vitalInputs(row={}){
 return '<div class="vital-instruments full">'+groups.map(([key,title,names,band,range])=>
  '<section class="instrument '+(names.length>1?'instrument-paired':'')+'" data-instrument="'+key+'"><div class="instrument-heading">'+icon(key)+'<h3>'+title+'</h3></div><div class="measurement-controls">'+names.map(n=>control(n,row,names.length>1)).join('')+'</div>'+
  (band?meter(names[0]):'')+
  (range?'<small class="range-caption">Demo rule: '+range+'</small>':'<small class="range-caption">Recorded measurement</small>')+
  '<p class="measurement-feedback" aria-live="polite">Enter a value.</p></section>').join('')+
  '<div class="instrument bmi-instrument"><div class="instrument-heading"><h3>BMI preview</h3></div><strong class="bmi-value">—</strong><span>kg/m²</span><p class="measurement-feedback">Calculated from weight and height.</p></div></div>'+
  '<p class="demo-rule-note full">Educational entry rules only. Flags preview the existing stored alert rules. The original form’s low respiratory flag does not create a stored alert. These are not diagnoses. Measurements are not live readings.</p>';
}
// Display the same rule precedence as the database trigger; distinguish the original form-only respiratory note.
function feedback(key,v){
 const warning=(text,critical=false)=>({state:critical?'critical':'warning',text:(critical?'Critical demo flag: ':'Demo flag: ')+text});
 switch(key){
  case 'temperature': if(v.temperature>38)return warning('Above 38 °C.');if(v.temperature<35)return warning('Below 35 °C.');break;
  case 'pressure': if(v.bpSystolic>=180||v.bpDiastolic>=120)return warning('Systolic ≥180 or diastolic ≥120 mmHg.',true);if(v.bpSystolic>140||v.bpDiastolic>90)return warning('Systolic >140 or diastolic >90 mmHg.');if(v.bpSystolic<90||v.bpDiastolic<60)return warning('Below systolic 90 or diastolic 60 mmHg.');break;
  case 'heart': if(v.heartRate>100||v.heartRate<60)return warning('Outside 60–100 bpm.');break;
  case 'breath': if(v.respiratoryRate>20)return warning('Above 20 /min.');if(v.respiratoryRate<12)return {state:'notice',text:'Original form flag: below 12 /min. No stored alert.'};break;
  case 'oxygen': if(v.oxygenSaturation<90)return warning('Below 90%.',true);if(v.oxygenSaturation<94)return warning('Below 94%.');break;
  case 'weight': case 'height': return {state:'recorded',text:'Value entered.'};
 }
 return {state:'recorded',text:'No stored rule flag.'};
}
export function bindVitals(form){
 const read=name=>{const input=form.elements[name];return input.value!==''&&input.validity.valid?input.valueAsNumber:null;};
 function update(){
  const v=Object.fromEntries(vitalFields.map(([,name])=>[name,read(name)]));
  for(const [key,,names,band] of groups){
   const box=form.querySelector('[data-instrument="'+key+'"]');
   const invalid=names.some(n=>form.elements[n].value!==''&&!form.elements[n].validity.valid);
   const ready=names.every(n=>v[n]!==null);
   const result=invalid?{state:'warning',text:'Check the allowed input range and precision.'}:ready?feedback(key,v):{state:'empty',text:names.length>1?'Enter both readings.':'Enter a value.'};
   box.dataset.state=result.state;box.querySelector('.measurement-feedback').textContent=result.text;
   const bands=key==='pressure'?[[90,140],[60,90]]:band?[band]:[];
   bands.forEach((bounds,index)=>{
    const name=names[index], [, , , ,min,max]=fieldByName[name], meter=box.querySelector('[data-meter="'+name+'"]'), fill=meter.querySelector('.range-band'), marker=meter.querySelector('.range-marker');
    const pos=n=>Math.max(0,Math.min(100,(n-min)/(max-min)*100));
    fill.style.left=pos(bounds[0])+'%';fill.style.width=(pos(bounds[1])-pos(bounds[0]))+'%';marker.hidden=v[name]===null;
    if(v[name]!==null)marker.style.left=pos(v[name])+'%';
   });
  }
  const bmi=v.weightKg!==null&&v.heightCm!==null?(v.weightKg/(v.heightCm/100)**2).toFixed(1):'—';
  form.querySelector('.bmi-value').textContent=bmi;
 }
 form.addEventListener('input',update);update();
}
export function snapshot(row){
 return '<div class="vital-grid clinical-snapshot">'+vitalFields.map(([label,,key,unit])=>'<div><small>'+label+'</small><strong>'+fmt(row[key])+' <span>'+unit+'</span></strong></div>').join('')+'</div>';
}
