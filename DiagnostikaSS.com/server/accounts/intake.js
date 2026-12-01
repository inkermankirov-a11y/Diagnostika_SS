(()=>{'use strict';
const $=s=>document.querySelector(s),form=$('#intake'),back=$('#back'),next=$('#next'),status=$('#status');
const preview=new URLSearchParams(location.search).get('preview')==='1',token=location.hash.slice(1),submissionId=crypto.randomUUID();
let definition,steps=[],current=0,widget=null,captchaToken='',sitekey='',busy=false,adminPreview=false;
const headings=['Контактные данные','Ваша ситуация','Ваши ожидания','Завершение'];
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
const say=t=>{status.hidden=!t;status.textContent=t};
async function api(b){const r=await fetch('/account/api/intake-public',{method:'POST',headers:{'Content-Type':'application/json'},credentials:preview&&b.action==='info'?'same-origin':'omit',body:JSON.stringify({token,...b})});const d=await r.json();if(!r.ok)throw Error(d.error||'Не удалось отправить анкету');return d}
function question(q){
 const labelText=q.label+(q.required?' *':'');
 if(q.type==='multi'||q.type==='scale'){
  const group=el('div',null,'question-group'),label=el('div',labelText,'question-label');label.id='label-'+q.id;
  const choices=el('div',null,q.type==='scale'?'scale':'choices');choices.setAttribute('role','group');choices.setAttribute('aria-labelledby',label.id);
  const options=q.type==='scale'?Array.from({length:10},(_,i)=>String(i+1)):q.options;
  for(const opt of options){const l=el('label',null,q.type==='multi'?'choice':''),i=el('input');i.type=q.type==='multi'?'checkbox':'radio';i.name=q.id;i.value=opt;if(q.type==='scale')i.required=q.required;l.append(i,document.createTextNode(' '+opt));choices.append(l)}
  group.append(label,choices);return group;
 }
 const l=el('label',labelText,'field');let i;
 if(q.type==='textarea'){i=el('textarea');i.maxLength=5000}
 else if(q.type==='select'){i=el('select');const empty=el('option','Выберите вариант');empty.value='';i.append(empty);for(const opt of q.options){const o=el('option',opt);o.value=opt;i.append(o)}}
 else{i=el('input');i.type=q.type==='number'?'number':'text';i.maxLength=({firstName:80,lastName:80,city:120,contact:180})[q.id]||500;if(q.type==='number')i.step='any';if(q.id==='age'){i.min='1';i.max='120';i.step='1'}}
 i.name=q.id;i.required=q.required;l.append(i);return l;
}
function build(){
 const root=$('#questionSteps');root.replaceChildren();steps=[];
 for(let n=0;n<4;n++){
  const questions=definition.questions.filter(q=>q.step===n);
  if(!questions.length&&n!==3)continue;
  const f=el('fieldset');f.dataset.step=String(n);f.append(el('h2',headings[n]));
  for(const q of questions)f.append(question(q));
  if(n===3){const c=el('label',null,'choice consent'),i=el('input');i.type='checkbox';i.name='consent';i.required=true;c.append(i,document.createTextNode(' Я согласен(на) на обработку моих персональных данных для подготовки консультации и связи со мной, включая передачу ответов специалисту через ZABVENYE и отправку копии на его электронную почту.'));const cap=el('div');cap.id='captcha';f.append(c,cap)}
  root.append(f);steps.push(f);
 }
 $('progress').max=steps.length;show();
}
function renderCaptcha(){if(preview||widget!==null||!window.turnstile||!sitekey)return;widget=window.turnstile.render('#captcha',{sitekey,action:'intake',callback:t=>captchaToken=t,'expired-callback':()=>captchaToken='','error-callback':()=>captchaToken=''})}
function show(){steps.forEach((s,i)=>{s.hidden=i!==current;s.disabled=i!==current});$('progress').value=current+1;$('#step').textContent='Шаг '+(current+1)+' из '+steps.length+' · '+headings[Number(steps[current].dataset.step)];back.hidden=current===0;next.textContent=current===steps.length-1?(preview?'Завершить предпросмотр':'Отправить анкету'):'Продолжить';say('');if(current===steps.length-1)renderCaptcha()}
function valid(){
 if(!form.reportValidity())return false;
 for(const q of definition.questions.filter(q=>q.step===Number(steps[current].dataset.step)&&q.required)){
  const fields=[...steps[current].querySelectorAll('input,textarea,select')].filter(i=>i.name===q.id);
  if(q.type==='multi'&&!fields.some(i=>i.checked)){say('Выберите ответ: '+q.label);fields[0]?.focus();return false}
  if((q.type==='text'||q.type==='textarea')&&!fields[0]?.value.trim()){say('Заполните поле: '+q.label);fields[0]?.focus();return false}
 }
 return true;
}
back.onclick=()=>{if(!busy&&current>0){current--;show();window.scrollTo(0,0)}};
next.onclick=async()=>{if(busy||!definition||(!adminPreview&&!valid()))return;if(current<steps.length-1){current++;show();window.scrollTo(0,0);return}if(preview){say('Предпросмотр завершён. Данные не отправлены.');return}if(!captchaToken){say('Подтвердите проверку безопасности.');return}
 busy=true;next.disabled=true;back.disabled=true;
 try{steps.forEach(s=>s.disabled=false);const fd=new FormData(form),values=Object.create(null);for(const q of definition.questions)values[q.id]=q.type==='multi'?fd.getAll(q.id):String(fd.get(q.id)||'');await api({revision:definition.revision,values,consent:fd.has('consent'),consentVersion:'intake-v2',captcha:captchaToken,submissionId});form.replaceChildren();const done=el('section',null,'intake-success');done.append(el('h2','Благодарю за ваши ответы!'),el('p','Ваша анкета успешно отправлена. Я ознакомлюсь с вашими ответами и свяжусь с вами в ближайшее время.'));form.append(done);window.scrollTo(0,0)}catch(e){steps.forEach((s,i)=>s.disabled=i!==current);say(e.message);captchaToken='';if(widget!==null)window.turnstile?.reset(widget);next.disabled=false;back.disabled=false}finally{busy=false}
};
form.addEventListener('submit',e=>{e.preventDefault();next.click()});
api({action:'info',preview}).then(d=>{
 if(!d.form||(!d.sitekey&&!preview))throw Error('Анкета временно недоступна.');
 definition=d.form;sitekey=d.sitekey;adminPreview=preview&&d.adminPreview===true;$('#previewNotice').hidden=!preview;if(adminPreview)$('#previewNotice').textContent='Предпросмотр администратора · можно пропускать обязательные поля · ответы не отправляются';$('#specialist').textContent=d.name;$('#specialistInitials').textContent=String(d.name||'').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase();$('#specialistTitle').textContent=d.title||'';$('#specialistTitle').hidden=!d.title;$('#formTitle').textContent=definition.title;$('#formIntro').textContent=definition.intro;document.title=definition.title+' — ZABVENYE';build();$('#loading').hidden=true;form.hidden=false;
 if(!preview){const script=el('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.onload=()=>{if(current===steps.length-1)renderCaptcha()};script.onerror=()=>say('Не удалось загрузить проверку безопасности.');document.head.append(script)}
}).catch(e=>$('#loading').textContent=e.message);
})();