import {api} from './api.js';
import {openDialog,dialogError,loading} from './dialog.js';
import {escape,fmt,date,dateTime,tag,empty,confirmDelete,message} from './ui.js';

function alertDetails(alert,onDismiss){
    const view=openDialog('Recorded alert','Stored measurement rule · Educational demo');
    const a=alert;
    view.body.innerHTML='<div class="alert-detail-reading '+(a.severity==='critical'?'alert-critical':'')+'">'+tag(a.severity)+'<h3>'+fmt(a.patient_name)+'</h3><strong>'+fmt(a.value_str)+'</strong><p>'+fmt(a.vital_name?.replaceAll('_',' '))+'</p></div>'+
        '<dl class="detail-list"><div><dt>Rule recorded by the database</dt><dd>'+fmt(a.message)+'</dd></div><div><dt>Alert recorded at</dt><dd>'+dateTime(a.created_at)+'</dd></div><div><dt>Consultation date</dt><dd>'+dateTime(a.visit_datetime)+'</dd></div><div><dt>Reference</dt><dd>Alert #'+Number(a.alert_id)+' · Visit #'+Number(a.checkup_id)+'</dd></div></dl><p class="fineprint">This is an existing stored rule flag, not a live reading or diagnosis.</p><div class="drawer-actions" id="alert-record-link">'+loading('Loading consultation link…')+'</div>'+
        (onDismiss?'<section class="drawer-section"><h3>Dismiss stored alert</h3><p class="fineprint">Removes this alert only. The consultation and measurements remain stored.</p><button type="button" class="btn danger" id="dismiss-alert">Dismiss alert</button><p role="alert" class="inline-error" hidden></p></section>':'');
    api('/checkups/'+Number(a.checkup_id)).then(row=>{
        if(!view.active())return;const area=view.body.querySelector('#alert-record-link');area.innerHTML='<a class="btn" href="#history?id='+Number(row.patient_id)+'&visit='+Number(row.checkup_id)+'">Open consultation →</a><a class="btn secondary" href="#patients?id='+Number(row.patient_id)+'">Patient record</a>';area.querySelectorAll('a').forEach(link=>link.onclick=()=>view.close());
    }).catch(e=>{if(view.active())dialogError(view.body.querySelector('#alert-record-link'),e);});
    const dismiss=view.body.querySelector('#dismiss-alert');
    if(dismiss)dismiss.onclick=async()=>{
        if(dismiss.disabled||!confirmDelete('Dismiss this stored '+a.severity+' alert? The consultation and measurements will remain.'))return;
        dismiss.disabled=true;dismiss.textContent='Dismissing…';
        try{await api('/alerts/'+Number(a.alert_id),'DELETE');view.close();onDismiss(a.alert_id);message('Alert dismissed.');}
        catch(e){if(view.active()){const notice=view.body.querySelector('.inline-error');notice.hidden=false;notice.textContent=e.message;dismiss.disabled=false;dismiss.textContent='Dismiss alert';}}
    };
}

// The endpoint returns the most recent, at most 100 alert rows. No status history is available.
export function mountAlertExplorer(host,initial,{compact=false,allowDismiss=false}={}){
    let rows=initial,expanded=!compact;
    host.innerHTML='<div class="alert-summary" aria-live="polite"></div><div class="alert-filters"><label>Severity<select data-alert-severity><option value="">All severities</option><option value="critical">Critical</option><option value="warning">Warning</option></select></label><label>Recorded date<input data-alert-date type="date"></label><label>Sort<select data-alert-sort><option value="priority">Critical first</option><option value="recent">Newest first</option><option value="oldest">Oldest first</option></select></label></div><div class="alert-results" aria-live="polite"></div><div class="alert-footer"></div>';
    const filter=host.querySelector('[data-alert-severity]'),dateFilter=host.querySelector('[data-alert-date]'),sort=host.querySelector('[data-alert-sort]'),results=host.querySelector('.alert-results'),footer=host.querySelector('.alert-footer');
    function draw(){
        const critical=rows.filter(a=>a.severity==='critical').length;
        host.querySelector('.alert-summary').innerHTML='<span class="alert-summary-count '+(critical?'has-critical':'')+'">'+critical+' critical</span><span>'+rows.length+' stored alert'+(rows.length===1?'':'s')+' loaded'+(rows.length===100?' (latest 100)':'')+'</span>';
        const matching=rows.filter(a=>(!filter.value||filter.value===a.severity)&&(!dateFilter.value||String(a.created_at).slice(0,10)===dateFilter.value));
        const chronology=(a,b)=>String(b.created_at).localeCompare(String(a.created_at))||Number(b.alert_id)-Number(a.alert_id);
        matching.sort((a,b)=>sort.value==='oldest'?-chronology(a,b):sort.value==='recent'?chronology(a,b):(a.severity==='critical'?0:1)-(b.severity==='critical'?0:1)||chronology(a,b));
        const hiddenCritical=critical-matching.filter(a=>a.severity==='critical').length;
        const shown=expanded?matching:matching.filter((a,index)=>index<8||a.severity==='critical');
        // Keep critical records visible in the default priority view. Any intentional filter is labeled.
        results.innerHTML=(filter.value||dateFilter.value?'<p class="fineprint filter-notice">Filtered view · '+matching.length+' of '+rows.length+' loaded alerts'+(hiddenCritical?' · '+hiddenCritical+' critical hidden by filter':'')+'</p>':'')+(shown.length?shown.map(a=>'<button type="button" class="alert-result '+(a.severity==='critical'?'critical':'')+'" data-alert-id="'+Number(a.alert_id)+'"><span class="alert-indicator" aria-hidden="true">'+(a.severity==='critical'?'!':'•')+'</span><span class="alert-result-main"><b>'+fmt(a.patient_name)+'</b><small>'+fmt(a.message)+'</small><span class="alert-readout">'+fmt(a.value_str)+' <span>· '+dateTime(a.created_at)+'</span></span></span><span class="alert-result-end">'+tag(a.severity)+'<span aria-hidden="true">›</span></span></button>').join(''):empty('No recorded alerts match these filters.'));
        results.querySelectorAll('[data-alert-id]').forEach(b=>b.onclick=()=>alertDetails(rows.find(a=>Number(a.alert_id)===Number(b.dataset.alertId)),allowDismiss?id=>{rows=rows.filter(a=>Number(a.alert_id)!==Number(id));draw();}:null));
        footer.innerHTML=(matching.length>shown.length?'<button type="button" class="btn secondary small" data-expand-alerts>Show all '+matching.length+' matching alerts</button>':compact&&expanded&&matching.length>8?'<button type="button" class="btn secondary small" data-expand-alerts>Show fewer</button>':'')+(filter.value||dateFilter.value?'<button class="btn secondary small" type="button" data-reset-alerts>Clear filters</button>':'');
        footer.querySelector('[data-expand-alerts]')?.addEventListener('click',()=>{expanded=!expanded;draw();});
        footer.querySelector('[data-reset-alerts]')?.addEventListener('click',()=>{filter.value='';dateFilter.value='';draw();});
    }
    [filter,dateFilter,sort].forEach(n=>n.addEventListener('change',draw));draw();
}
