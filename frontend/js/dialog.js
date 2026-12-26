// Native modal dialogs provide keyboard focus containment, Escape, and an inert background.
import {escape} from './ui.js';
let dialogSequence=0;
export function openDialog(title,subtitle='',kind='drawer'){
    const previous=document.activeElement;
    const existing=document.querySelector('dialog.workspace-dialog[open]');
    if(existing)existing.close();
    const dialog=document.createElement('dialog'), id='dialog-title-'+(++dialogSequence);
    dialog.className='workspace-dialog '+kind;
    dialog.setAttribute('aria-labelledby',id);
    dialog.innerHTML='<div class="dialog-header"><div><h2 id="'+id+'">'+escape(title)+'</h2>'+(subtitle?'<p>'+escape(subtitle)+'</p>':'')+'</div><button type="button" class="dialog-close" aria-label="Close dialog" autofocus>×</button></div><div class="dialog-body"></div>';
    document.querySelector('#app').append(dialog);
    dialog.querySelector('.dialog-close').onclick=()=>dialog.close();
    // Search inputs can consume Escape natively; always let the modal close.
    dialog.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();dialog.close();}});
    dialog.addEventListener('click',event=>{
        if(event.target!==dialog)return;
        const rect=dialog.getBoundingClientRect();
        if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();
    });
    dialog.addEventListener('close',()=>{dialog.remove();if(previous?.isConnected)previous.focus({preventScroll:true});},{once:true});
    dialog.showModal();
    return {dialog,body:dialog.querySelector('.dialog-body'),active:()=>dialog.isConnected&&dialog.open,close:()=>dialog.close()};
}
export const dialogError=(body,error)=>{body.innerHTML='<p class="inline-error" role="alert">'+escape(error.message||String(error))+'</p>';};
export const loading=(label='Loading records…')=>'<div class="loading-block" role="status"><span class="loading-mark" aria-hidden="true"></span>'+escape(label)+'</div>';
