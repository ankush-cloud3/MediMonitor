// Shared UI helpers escape database text before placing it in the HTML.
export const escape = value => String(value ?? '').replace(/[&<>"']/g, ch =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
export const fmt = value => value == null || value === '' ? '—' : escape(value);
export const date = value => value ? escape(String(value).slice(0,10)) : '—';
export const dateTime = value => value ? escape(String(value).replace('T',' ').slice(0,16)) : '—';
export const localDate = (d = new Date()) => {
    const pad = n => String(n).padStart(2,'0');
    return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate());
};
export const localTime = () => new Date().toTimeString().slice(0,5);
export function plusDays(n) { const d=new Date();d.setDate(d.getDate()+n);return localDate(d); }
export const selected = (a,b) => String(a)===String(b) ? ' selected' : '';
export const empty = text => '<div class="empty">'+escape(text)+'</div>';
export const btn = (text, css='', type='button') => '<button type="'+type+'" class="btn '+css+'">'+escape(text)+'</button>';
export const head = (title,description,action='') =>
    '<div class="head"><div><h1>'+escape(title)+'</h1><p>'+escape(description)+'</p></div><div class="header-tools">'+action+'</div></div>';
export const panel = (title,content,aside='') =>
    '<section class="panel"><div class="panel-header"><h2>'+escape(title)+'</h2>'+aside+'</div>'+content+'</section>';
export const field = (label,name,content,wide=false) =>
    '<div class="field '+(wide?'span2':'')+'"><label for="'+name+'">'+escape(label)+'</label>'+content+'</div>';
export function input(label,name,value='',type='text',extra='',wide=false) {
    return field(label,name,'<input id="'+name+'" name="'+name+'" type="'+type+'" value="'+escape(value)+'" '+extra+'>',wide);
}
export function select(label,name,values,value,wide=false) {
    return field(label,name,'<select id="'+name+'" name="'+name+'">'+values.map(([v,l])=>
        '<option value="'+escape(v)+'"'+selected(v,value)+'>'+escape(l)+'</option>').join('')+'</select>',wide);
}
export function textarea(label,name,value='',wide=true) {
    return field(label,name,'<textarea id="'+name+'" name="'+name+'">'+escape(value)+'</textarea>',wide);
}
export function table(headers,rows) {
    if (!rows.length) return empty('No matching records.');
    return '<div class="table-wrap"><table><thead><tr>'+headers.map(x=>'<th>'+escape(x)+'</th>').join('')+
        '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
export function message(text,kind='success') {
    const el=document.getElementById('message');
    if (el) {el.textContent=text;el.className='message '+kind;el.hidden=false;el.setAttribute('role',kind==='error'?'alert':'status');}
}
let formSequence = 0;
export function bindForm(form,handler,options={}) {
    // Repeated record forms use unique label/input IDs so labels always focus the right control.
    const prefix = 'form' + (++formSequence) + '-';
    form.querySelectorAll('input[id], select[id], textarea[id]').forEach(control => {
        const label = [...form.querySelectorAll('label')].find(l => l.htmlFor === control.id);
        control.id = prefix + control.id;
        if (label) label.htmlFor = control.id;
    });
    let pending=false;
    const mutation=options.feedback||!form.matches('.filter,#search,#login,#patient-search');
    let feedback=mutation?form.querySelector('.form-feedback'):null;
    if(mutation&&!feedback){feedback=document.createElement('div');feedback.className='form-feedback';feedback.hidden=true;feedback.setAttribute('role','status');form.append(feedback);}
    function status(text,kind){
        if(!feedback)return;
        feedback.hidden=!text;feedback.textContent=text;feedback.dataset.state=kind;
        feedback.setAttribute('role',kind==='error'?'alert':'status');
    }
    if(feedback){
        form.addEventListener('invalid',()=>status('Check the highlighted required fields and measurement limits.','error'),true);
        form.addEventListener('input',()=>{if(!pending&&feedback.dataset.state==='error'&&[...form.elements].every(c=>!c.willValidate||c.validity.valid))status('','idle');});
    }
    form.addEventListener('submit',async event=>{
        event.preventDefault();
        if(pending)return;
        pending=true;
        const button=form.querySelector('button[type="submit"]'), original=button?.textContent;
        if(button){button.disabled=true;if(feedback)button.textContent='Saving…';}
        status('Saving changes…','saving');
        try {await handler(Object.fromEntries(new FormData(form)));status('Saved successfully.','success');}
        catch(e){message(e.message,'error');status(e.message,'error');}
        finally {pending=false;if(button){button.disabled=false;button.textContent=original;}}
    });
}
export function action(container,selector,handler) {
    container.querySelectorAll(selector).forEach(el=>el.addEventListener('click',async ()=>{
        if(el.disabled)return;el.disabled=true;el.setAttribute('aria-busy','true');
        try{await handler(el);}catch(e){message(e.message,'error');}
        finally{el.disabled=false;el.removeAttribute('aria-busy');}
    }));
}
export function exportCsv(rows,filename,columns) {
    // Prevent formula execution if a spreadsheet opens a user-entered value.
    const cell=v=>{let s=String(v??'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
    const keys=columns??Object.keys(rows[0]??{});
    const csv=[keys.map(cell).join(','),...rows.map(row=>keys.map(k=>cell(row[k])).join(','))].join('\r\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
export function tag(value) {
    const cls = ['overdue','critical','cancelled'].includes(value)?'over':['today','warning'].includes(value)?'warn':'';
    return '<span class="tag '+cls+'"><span class="dot"></span>'+escape(value)+'</span>';
}
export const patientOptions = list => list.map(p=>[p.patient_id,p.name+' (ID '+p.patient_id+')']);
export const doctorOptions = list => list.map(d=>[d.doctor_id,d.name+' — '+d.specialization]);
export const dataButton = (text,action,id,style='secondary small') =>
    '<button type="button" class="btn '+style+'" data-'+action+'="'+Number(id)+'">'+escape(text)+'</button>';
export const confirmDelete = text => window.confirm(text);
