import {escape,fmt,date,dateTime,empty,table} from './ui.js';
import {vitalFields} from './vital-panel.js';

// The existing history response contains all measurements by visit ID. Using it keeps
// systolic and diastolic paired even when two visits share exactly the same time.
const measurements=[
 ['temperature','Temperature','°C',['temperature']],
 ['blood_pressure','Blood pressure','mmHg',['bp_systolic','bp_diastolic']],
 ['heart_rate','Heart rate','bpm',['heart_rate']],
 ['respiratory_rate','Respiratory rate','/min',['respiratory_rate']],
 ['oxygen_saturation','Oxygen saturation','%',['oxygen_saturation']],
 ['weight_kg','Weight','kg',['weight_kg']],
 ['height_cm','Height','cm',['height_cm']]
];
const colors=['#176aa5','#567d84'];
const has=(r,k)=>r[k]!==null&&r[k]!==undefined&&r[k]!==''&&Number.isFinite(Number(r[k]));
const label=k=>k==='bp_systolic'?'Systolic':k==='bp_diastolic'?'Diastolic':vitalFields.find(f=>f[2]===k)?.[0]||k;
function difference(current,previous,k,unit){
 if(!current||!previous||!has(current,k)||!has(previous,k))return 'No previous comparable reading';
 const change=Number(current[k])-Number(previous[k]);
 return (change>0?'+':'')+Number(change.toFixed(2))+' '+unit+' vs previous';
}
export function mountTrends(host,history){
 host.innerHTML='<div class="trend-controls"><div class="field"><label for="trend">Measurement</label><select id="trend">'+measurements.map(([k,t])=>'<option value="'+k+'">'+t+'</option>').join('')+'</select></div><div class="field"><label for="trend-from">From</label><input type="date" id="trend-from"></div><div class="field"><label for="trend-to">To</label><input type="date" id="trend-to"></div><button class="btn secondary small" id="trend-clear">All dates</button></div><div id="trend-results" aria-live="polite"></div>';
 const result=host.querySelector('#trend-results'), selector=host.querySelector('#trend'), from=host.querySelector('#trend-from'), to=host.querySelector('#trend-to');
 const ordered=[...history].sort((a,b)=>String(a.visit_datetime).localeCompare(String(b.visit_datetime))||Number(a.checkup_id)-Number(b.checkup_id));
 function render(){
  const [,title,unit,keys]=measurements.find(x=>x[0]===selector.value);
  if(from.value&&to.value&&from.value>to.value){result.innerHTML=empty('From date must be on or before To date.');return;}
  const rows=ordered.filter(r=>(!from.value||String(r.visit_datetime).slice(0,10)>=from.value)&&(!to.value||String(r.visit_datetime).slice(0,10)<=to.value));
  const points=rows.map((r,i)=>({r,i})).filter(({r})=>keys.some(k=>has(r,k)));
  if(!points.length){result.innerHTML=empty('No recorded '+title.toLowerCase()+' measurements in this range.');return;}
  const recent=points.at(-1).r, prior=points.at(-2)?.r;
  const vals=points.flatMap(({r})=>keys.filter(k=>has(r,k)).map(k=>Number(r[k])));
  let min=Math.min(...vals),max=Math.max(...vals);
  const padding=Math.max((max-min)*0.12, Math.abs(max)*0.015,0.1);
  // Round the tick scale for legibility; selected values always remain exact.
  const rough=(max-min+2*padding)/4, power=10**Math.floor(Math.log10(rough));
  const step=([1,2,2.5,5,10].find(n=>n*power>=rough)||10)*power;
  min=Math.floor((min-padding)/step)*step;max=Math.ceil((max+padding)/step)*step;
  if(max===min)max+=step;
  const left=58,right=718,top=22,bottom=182, times=rows.map(r=>new Date(String(r.visit_datetime).replace(' ','T')).getTime()),t0=times[0],t1=times.at(-1);
  const xp=i=>t1===t0?(left+right)/2:left+(times[i]-t0)/(t1-t0)*(right-left);
  const yp=v=>bottom-(Number(v)-min)/(max-min)*(bottom-top);
  let grid='';
  for(let n=0;n<=Math.round((max-min)/step);n++){const value=min+n*step,y=yp(value);grid+='<line x1="'+left+'" x2="'+right+'" y1="'+y+'" y2="'+y+'" class="chart-gridline"/><text x="'+(left-9)+'" y="'+(y+4)+'" text-anchor="end">'+Number(value.toFixed(2))+'</text>';}
  // Split strokes at missing readings; do not fill a null with zero or an estimated value.
  const series=keys.map((k,s)=>{
   let segment=[],paths=[];
   function flush(){if(segment.length>1)paths.push('<polyline points="'+segment.join(' ')+'" fill="none" stroke="'+colors[s]+'" stroke-width="2.5" stroke-linejoin="round"/>');segment=[];}
   rows.forEach((r,i)=>{if(has(r,k))segment.push(xp(i)+','+yp(r[k]));else flush();});flush();return paths.join('');
  }).join('');
  const dots=points.map(({r,i},index)=>keys.map((k,s)=>has(r,k)?'<circle data-point="'+index+'" cx="'+xp(i)+'" cy="'+yp(r[k])+'" r="4.5" fill="'+colors[s]+'" stroke="white" stroke-width="1.5" class="trend-dot"><title>'+escape(label(k)+': '+r[k]+' '+unit+' · '+r.visit_datetime)+'</title></circle>':'').join('')).join('');
  const legend=keys.map((k,i)=>'<span><i style="background:'+colors[i]+'"></i>'+label(k)+'</span>').join('');
  result.innerHTML='<div class="trend-comparison">'+keys.map(k=>'<div><small>Latest '+label(k).toLowerCase()+'</small><strong>'+fmt(recent[k])+' <span>'+unit+'</span></strong><small>'+escape(difference(recent,prior,k,unit))+'</small></div>').join('')+'<div class="comparison-date"><small>Latest recorded visit</small><strong>'+date(recent.visit_datetime)+'</strong><small>'+points.length+' recorded visit'+(points.length!==1?'s':'')+' in range</small></div></div>'+
   '<div class="chart-toolbar"><div class="chart-legend">'+legend+'</div><span>'+unit+' · recorded values only</span></div><div class="interactive-chart"><svg viewBox="0 0 740 221" role="img" aria-label="'+escape(title)+' recorded trend. Use the visit selector or arrow buttons to examine points.">'+grid+series+'<line id="trend-guide" x1="0" x2="0" y1="'+top+'" y2="'+bottom+'" stroke="#7894ad" stroke-dasharray="4 4"/>'+dots+'<text x="'+left+'" y="208">'+date(rows[0].visit_datetime)+'</text><text x="'+right+'" y="208" text-anchor="end">'+date(rows.at(-1).visit_datetime)+'</text></svg></div>'+
   '<div class="scrub-controls"><button type="button" class="btn secondary small" id="trend-prev" aria-label="Previous reading">←</button><label for="trend-point" class="sr-only">Recorded visit</label><select id="trend-point">'+points.map(({r},i)=>'<option value="'+i+'">'+dateTime(r.visit_datetime)+' · #'+Number(r.checkup_id)+'</option>').join('')+'</select><button type="button" class="btn secondary small" id="trend-next" aria-label="Next reading">→</button></div><div id="trend-readout" class="trend-readout" role="status"></div>'+
   '<details class="trend-data"><summary>View recorded values ('+rows.length+' visits)</summary>'+table(['Visit',...keys.map(k=>label(k)+' ('+unit+')')],rows.map(r=>[dateTime(r.visit_datetime)+' · #'+Number(r.checkup_id),...keys.map(k=>fmt(r[k]))]))+'</details>';
  const svg=result.querySelector('svg'), guide=result.querySelector('#trend-guide'), pointSelect=result.querySelector('#trend-point');
  let active=points.length-1;
  function choose(index){
   active=Math.max(0,Math.min(points.length-1,index));const {r,i}=points[active];pointSelect.value=String(active);
   guide.setAttribute('x1',xp(i));guide.setAttribute('x2',xp(i));svg.querySelectorAll('.trend-dot').forEach(d=>{const selected=Number(d.dataset.point)===active;d.setAttribute('r',selected?'7':'4.5');d.classList.toggle('active',selected);});
   result.querySelector('#trend-prev').disabled=active===0;result.querySelector('#trend-next').disabled=active===points.length-1;
   result.querySelector('#trend-readout').innerHTML='<div><b>'+dateTime(r.visit_datetime)+'</b><small>Visit #'+Number(r.checkup_id)+'</small></div><div>'+keys.map(k=>'<span>'+label(k)+' <strong>'+fmt(r[k])+' '+unit+'</strong></span>').join('')+'</div><a class="link" href="#history?id='+Number(r.patient_id)+'&visit='+Number(r.checkup_id)+'">Open visit</a>';
  }
  pointSelect.onchange=()=>choose(Number(pointSelect.value));result.querySelector('#trend-prev').onclick=()=>choose(active-1);result.querySelector('#trend-next').onclick=()=>choose(active+1);
  function scrub(e){
   if(e.target.dataset.point!==undefined){choose(Number(e.target.dataset.point));return;}
   const rect=svg.getBoundingClientRect(), x=(e.clientX-rect.left)/rect.width*740;
   let closest=active,dist=Infinity;points.forEach(({i},index)=>{const dx=Math.abs(xp(i)-x);if(dx<dist){closest=index;dist=dx;}});if(closest!==active)choose(closest);
  }
  svg.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')scrub(e);});svg.addEventListener('click',scrub);choose(active);
 }
 selector.onchange=render;from.onchange=render;to.onchange=render;host.querySelector('#trend-clear').onclick=()=>{from.value='';to.value='';render();};render();
}
