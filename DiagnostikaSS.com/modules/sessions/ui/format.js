'use strict';
(()=>{
 const OPTIONS=[['','Не указано','·','#64748b'],['google-meet','Google Meet','meet','#168342'],['yandex-telemost','Яндекс Телемост','telemost','#2563eb'],['zoom','Zoom','zoom','#2879ff'],['telegram','Telegram','telegram','#229ed9'],['vk','ВКонтакте','vk','#0077ff'],['whatsapp','WhatsApp','whatsapp','#168c49'],['max','MAX','max','#6554df'],['in-person','Лично','person','#64748b'],['other','Другое','other','#64748b']];
 const normalize=v=>v==='other-video'?'other':String(v||'');
 const valid=v=>OPTIONS.some(o=>o[0]===v);
 const icon=(key,color)=>{
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','19');svg.setAttribute('height','19');svg.setAttribute('aria-hidden','true');
  const shapes={
   meet:'<path fill="#00832d" d="M3 5h12v14H3z"/><path fill="#0066da" d="M3 5h5v5H3z"/><path fill="#ffba00" d="M3 14h5v5H3z"/><path fill="#00ac47" d="M15 9l6-4v14l-6-4z"/><path fill="white" d="M8 9h6v6H8z"/>',
   telemost:'<rect x="2" y="2" width="20" height="20" rx="6" fill="#2879ff"/><path fill="white" d="M5 8h9v8H5zM15 10l4-3v10l-4-3z"/>',
   zoom:'<circle cx="12" cy="12" r="11" fill="#2879ff"/><rect x="5" y="8" width="9" height="8" rx="2" fill="white"/><path fill="white" d="M15 10l4-3v10l-4-3z"/>',
   telegram:'<circle cx="12" cy="12" r="11" fill="#229ed9"/><path fill="white" d="M5 11l14-6-3 14-5-4-3 3 1-5 7-6-9 5z"/>',
   vk:'<rect x="1" y="1" width="22" height="22" rx="6" fill="#0077ff"/><path fill="white" d="M4 8h3c.4 4 2 6 3.5 7V8h3v4c1.5-.2 3-2.5 3.5-4h3c-.6 2-2 4-3.5 5 1.7 1 3.1 3 3.7 4h-3.2c-.7-1.6-2-2.8-3.5-3v3h-1C7 17 4.4 13 4 8z"/>',
   whatsapp:'<circle cx="12" cy="11.5" r="10" fill="#25d366"/><path fill="#25d366" d="M4 16l-2 6 6-2z"/><path fill="white" d="M8 5l3 4-2 2c1 2 2 3 4 4l2-2 4 2c-1 5-6 4-10 0S4 7 8 5z"/>',
   max:'<rect x="1" y="1" width="22" height="22" rx="8" fill="#6554df"/><path fill="none" stroke="white" stroke-width="2.5" d="M6 17l1-10 5 7 5-7 1 10"/>',
   person:'<circle cx="12" cy="7" r="4" fill="currentColor"/><path fill="currentColor" d="M4 22v-4a8 8 0 0 1 16 0v4z"/>',
   other:'<circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/>'
  };svg.style.color=color;svg.innerHTML=shapes[key]||'<circle cx="12" cy="12" r="3" fill="currentColor"/>';return svg;
 };
 function defaultFormat(c,s){
  if(s.sessionFormat!==undefined&&s.sessionFormat!==null&&s.sessionFormat!==''){const v=normalize(s.sessionFormat);return {value:valid(v)?v:'other',other:s.sessionFormatOther||(!valid(v)?v:'')};}
  const date=x=>String(x.date||x.createdAt||x.updatedAt||'');
  const history=[...(c?.sessions||[]).filter(x=>String(x.id)!==String(s.id)&&!x.planned&&!['planned','cancelled','canceled'].includes(x.status)&&(!s.date||!x.date||x.date<=s.date)),...(c?.freeConsultationArchive||[]),c?.freeConsultation].filter(x=>x&&x.sessionFormat&&(!s.date||!x.date||x.date<=s.date)).sort((a,b)=>date(b).localeCompare(date(a)));
  const last=history[0];if(last){const v=normalize(last.sessionFormat);return {value:valid(v)?v:'other',other:last.sessionFormatOther||(!valid(v)?v:'')};}
  return {value:'vk',other:''};
 }
 function enhance(event){
  const {client:c,session:s,dialog:dlg}=event.detail||{};if(!s||!dlg||dlg.querySelector('.session-format-field'))return;
  const grid=dlg.querySelector('.session-edit-grid');if(!grid)return;
  const field=document.createElement('div');field.className='session-format-field session-format-compact';
  const label=document.createElement('span');label.className='session-format-label';label.textContent='Формат:';
  const select=document.createElement('select');select.className='session-format-select';select.hidden=true;select.tabIndex=-1;select.setAttribute('aria-label','Формат проведения');
  for(const [v,t] of OPTIONS){const o=document.createElement('option');o.value=v;o.textContent=t;select.append(o);}
  const initial=defaultFormat(c,s);select.value=initial.value;
  const other=document.createElement('input');other.className='session-format-other';other.type='text';other.placeholder='Указать формат';other.value=initial.other;
  const details=document.createElement('details');details.className='session-format-picker';const trigger=document.createElement('summary');trigger.className='session-format-trigger';const list=document.createElement('div');list.className='session-format-options';details.append(trigger,list);
  const buttons=[];
  const sync=()=>{const row=OPTIONS.find(x=>x[0]===select.value)||OPTIONS[0];trigger.replaceChildren(icon(row[2],row[3]),document.createTextNode(row[1]),document.createTextNode(' ▾'));other.hidden=select.value!=='other';other.classList.toggle('hidden',other.hidden);for(const [v,b] of buttons)b.setAttribute('aria-pressed',String(v===select.value));};
  for(const [v,t,key,color] of OPTIONS){const b=document.createElement('button');b.type='button';b.className='session-format-option';b.append(icon(key,color),document.createTextNode(t));b.onclick=()=>{select.value=v;sync();select.dispatchEvent(new Event('change',{bubbles:true}));details.open=false;trigger.focus();};buttons.push([v,b]);list.append(b);}
  select.addEventListener('change',sync);sync();
  field.append(label,select,details,other);grid.append(field);
  const place=()=>{const payment=dlg.querySelector('.session-date-payment-wrap');if(payment)payment.append(field);};
  place();queueMicrotask(place);
 }
 document.addEventListener('diagnostika:session-editor-opened',enhance);
})();
