import {escape,fmt,date,dateTime,tag} from './ui.js';

// Only called with the record returned by the successful POST /checkups.
export function showCheckupSlip(host,row,onNew){
 const id=Number(row.checkup_id),patient=Number(row.patient_id);
 const alerts=row.alerts||[];
 host.innerHTML='<section class="save-confirmation panel" aria-labelledby="saved-title"><div class="confirmation-heading"><span class="check-circle" aria-hidden="true">✓</span><div><h2 id="saved-title" tabindex="-1">Checkup saved</h2><p>Visit #'+id+' is stored in the patient record.</p></div><button type="button" class="btn secondary small" id="new-visit">Record another checkup</button></div>'+
 '<div class="confirmation-layout"><div class="printer" data-detached="false"><div class="printer-slot"><span>Consultation slip</span><i></i></div><div class="paper-cradle"><article class="consultation-slip" aria-label="Saved consultation slip"><header><span class="slip-mark">+</span><div><strong>MediMonitor</strong><small>Consultation record · Educational demo</small></div></header><div class="slip-number"><small>VISIT ID</small><strong>#'+id+'</strong><span>Saved</span></div><dl><div><dt>Visit date & time</dt><dd>'+dateTime(row.visit_datetime)+'</dd></div><div><dt>Patient</dt><dd>'+fmt(row.patient_name)+'</dd></div><div><dt>Attending doctor</dt><dd>'+fmt(row.doctor_name)+'</dd></div><div><dt>Next follow-up</dt><dd>'+date(row.follow_up_date)+'</dd></div></dl><div class="slip-perforation"></div><button type="button" class="slip-grip" aria-label="Detach consultation slip">Drag down to detach <span aria-hidden="true">↓</span></button></article></div><p class="detach-feedback" role="status">Your record is saved. Detaching is optional.</p></div>'+
 '<div class="confirmation-side"><h3>Record details</h3><p>The consultation and its measurements are now available in patient history.</p><div class="confirmation-actions"><button type="button" class="btn secondary" id="detach-slip">Detach slip</button><button type="button" class="btn secondary" id="print-slip">Print slip</button><a class="btn" href="#history?id='+patient+'&visit='+id+'">View patient history →</a></div><h3>Stored alerts</h3>'+(alerts.length?'<div class="saved-alerts">'+alerts.map(a=>'<div>'+tag(a.severity)+'<p>'+fmt(a.message)+' · '+fmt(a.value_str)+'</p></div>').join('')+'</div>':'<p class="fineprint">No stored alerts for this visit.</p>')+'</div></div></section>';
 const printer=host.querySelector('.printer'),paper=host.querySelector('.consultation-slip'),grip=host.querySelector('.slip-grip'),button=host.querySelector('#detach-slip');
 let start=null,moved=false;
 function detach(){
  if(printer.dataset.detached==='true')return;
  printer.dataset.detached='true';paper.style.removeProperty('--drag-y');button.textContent='Slip detached';button.disabled=true;grip.textContent='Consultation slip detached';grip.disabled=true;host.querySelector('.detach-feedback').textContent='Slip detached. You can print it or open the saved history.';
 }
 button.onclick=detach;grip.onclick=()=>{if(!moved)detach();};
 grip.addEventListener('pointerdown',e=>{if(printer.dataset.detached==='true'||e.button!==0)return;start=e.clientY;moved=false;grip.setPointerCapture(e.pointerId);paper.classList.add('dragging');});
 grip.addEventListener('pointermove',e=>{if(start===null)return;const dy=Math.max(0,Math.min(72,e.clientY-start));if(dy>4)moved=true;paper.style.setProperty('--drag-y',dy+'px');if(dy>=56)detach();});
 function end(){start=null;paper.classList.remove('dragging');paper.style.removeProperty('--drag-y');}
 grip.addEventListener('pointerup',end);grip.addEventListener('pointercancel',end);grip.addEventListener('lostpointercapture',end);
 host.querySelector('#print-slip').onclick=()=>window.print();host.querySelector('#new-visit').onclick=onNew;
 host.querySelector('#saved-title').focus({preventScroll:true});host.scrollIntoView({block:'start',behavior:'instant'});
}
