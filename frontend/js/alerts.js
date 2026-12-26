import {api} from './api.js';
import {head,panel} from './ui.js';
import {mountAlertExplorer} from './alert-explorer.js';

export async function alertsPage(el,ctx) {
    const alerts=await api('/alerts?limit=100');
    if(!ctx.active())return;
    el.innerHTML=head('Clinical alerts','Review recent flags and open the related consultation.')+
        panel('Stored alerts','<div id="all-alerts"></div>');
    mountAlertExplorer(el.querySelector('#all-alerts'),alerts,{allowDismiss:true});
}
