'use strict';
(() => {
  if(location.hostname!=='zabvenye.com'||window.DiagnostikaNativeIntake)return;
  const endpoint='/account/api/intake-';
  let running=false,owner='',profile=null,link='',dialog=null,status=null,forms=[],draft=null,formOwner='',saving=false,newQuestions=[];
  const post=b=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
  async function request(url,opts={}){
    const r=await fetch(url,{credentials:'same-origin',cache:'no-store',...opts,signal:AbortSignal.timeout(20000)});
    const d=await r.json().catch(()=>({}));
    if(!r.ok)throw Error(d.error||'Сервис анкет пока недоступен.');
    return d;
  }
  const inform=t=>{if(status)status.textContent=t;};
  const verified=()=>owner&&String(window.DiagnostikaSpecialistProfile?.getProfile?.()?.accountOwner||'')===owner;
  function accountChanged(p){
    if(!p?.id||p.enabled===false||p.onboarding_required){profile=null;owner='';link='';forms=[];draft=null;formOwner='';newQuestions=[];if(dialog?.open)dialog.close();return;}
    if(owner&&owner!==String(p.id)){link='';forms=[];draft=null;formOwner='';newQuestions=[];if(dialog?.open)dialog.close();}
    owner=String(p.id);profile=p;
  }
  const array=x=>Array.isArray(x)?x:[];
  function existing(api,id){
    const all=[...array(api.list()),...array(api.archiveList?.()),...array(api.trashList?.())];
    const root=window.DiagnostikaPlatform?.store?.state?.();
    return all.some(c=>String(c.id)===id||array(c.questionnaires).some(q=>String(q.externalId||q.id)===id))
      ||array(root?.deletedClientTombstones).map(String).includes(id);
  }
  function importOne(api,sub){
    const id=String(sub?.externalId||'');
    if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id))throw Error('Получена анкета с неверным идентификатором.');
    if(existing(api,id))return true;
    const p=sub.profile||{},q={id,externalId:id,source:'zabvenye',formTitle:sub.formTitle||'',formId:sub.formId||'',formRevision:sub.formRevision||null,receivedAt:sub.receivedAt,profile:p,answers:sub.answers||{},consent:sub.consent||null,raw:null,isPrimary:true,editedAt:null};
    const nameIsDefault=window.DiagnostikaClientNames?.isDefault(p)??(!p.name||p.nameIsDefault===true||(p.nameIsDefault!==false&&p.name==='Новый клиент'));
    const c={id,name:nameIsDefault?(window.DiagnostikaClientNames?.defaultName()||'Новый клиент'):p.name,nameIsDefault,age:p.age||'',city:p.city||'',phone:p.phone||'',vk:p.vk||'',telegram:p.telegram||'',max:p.max||'',preferredContact:p.contactMethod||'',questionnaires:[q],lastQuestionnaireAt:q.receivedAt,lastQuestionnaireSource:'zabvenye'};
    return Boolean(api.create(c,{source:'native-intake-import',select:false,render:true}));
  }
  async function collect(manual=false){
    if(running||!profile||!verified()||profile.limits?.forms!==true||profile.limits?.clients_enabled===false)return;
    const api=window.DiagnostikaClients,vault=window.DiagnostikaFolderVault;
    if(!api?.moduleAware||!vault)return;
    running=true;const expected=owner;
    try{
      const data=await request(endpoint+'inbox');
      if(String(data.owner)!==expected||!verified()||owner!==expected)return;
      const submissions=array(data.submissions);
      if(!submissions.length){if(manual)inform('Новых анкет нет.');return;}
      const root=await vault.savedHandle();
      if(!root||await root.queryPermission({mode:'readwrite'})!=='granted'||!vault.mode()){
        inform('Получено анкет: '+submissions.length+'. Подключите зашифрованное хранилище для импорта.');
        return;
      }
      // Verify the connected encrypted database before making any local changes.
      await vault.sync(root,{ask:false});
      if(owner!==expected||!verified())return;
      const accepted=[];let created=0;
      for(const sub of submissions){
        if(owner!==expected||!verified())break;
        const id=String(sub.externalId||'');
        const existed=existing(api,id);
        if(!existed){
          const limit=profile.limits?.clients;
          if(limit!=null&&api.list().length>=limit)break;
          if(profile.trial&&(profile.trial.used?.clients||0)>=5)break;
        }
        if(!importOne(api,sub))break;
        accepted.push(id);if(!existed)created++;
      }
      if(accepted.length){
        // Keep server copies until the encrypted file has been successfully written.
        await vault.sync(root,{ask:false});
        if(owner!==expected||!verified())return;
        for(const id of accepted)await request(endpoint+'ack',post({id,owner:expected}));
        window.dispatchEvent(new CustomEvent('diagnostika:questionnairesImported',{detail:{imported:accepted.length,newClients:created,attached:0}}));
      }
      inform('Новых клиентов: '+created+'.'+(accepted.length<submissions.length?' Часть анкет ожидает свободного места в лицензии или хранилище.':''));
    }catch(e){if(manual||dialog?.open)inform(e.message||'Анкеты остаются в очереди.');}
    finally{running=false;}
  }
  function sync(manual=false){
    if(navigator.locks?.request)return navigator.locks.request('zabvenye-native-intake',{ifAvailable:true},lock=>lock?collect(manual):undefined);
    // Without a cross-tab lock, allow the explicit refresh only.
    if(manual)return collect(true);
  }
  const make=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;return n};
  const actionButton=(txt,fn,cls)=>{const b=make('button',txt,cls);b.type='button';b.onclick=fn;return b};
  const copy=x=>JSON.parse(JSON.stringify(x));
  const types=[['text','Короткий текст'],['textarea','Развёрнутый ответ'],['number','Число'],['select','Один вариант'],['multi','Несколько вариантов'],['scale','Шкала 1–10']];
  const steps=['Контактные данные','Ваша ситуация','Ваши ожидания','Завершение'];
  const defaultDraft=()=>({title:'Новая анкета',intro:'Пожалуйста, ответьте на несколько вопросов перед нашей встречей.',invite:'Пожалуйста, заполните анкету перед нашей встречей.',questionSchema:2,questions:copy(newQuestions)});
  function guarded(){return dialog?.open&&owner&&formOwner===owner&&!saving}
  function renderForms(){
    const root=dialog.querySelector('#nativeFormsList');root.replaceChildren();
    if(!forms.length)root.append(make('p','Анкет пока нет. Создайте свою первую анкету.','native-intake-hint'));
    for(const f of forms){
      const card=make('article',null,'native-form-card'),head=make('div',null,'native-form-head'),name=make('h3',f.title),meta=make('p',f.questions.filter(q=>!q.hidden).length+' вопросов · '+f.questions.filter(q=>q.hidden).length+' скрыто · персональная ссылка','native-intake-hint');
      head.append(name,meta);card.append(head);
      const actions=make('div',null,'native-intake-actions');
      actions.append(actionButton('Предпросмотр',()=>{if(!guarded())return;const u=new URL(f.url);u.searchParams.set('preview','1');window.open(u.href,'_blank','noopener,noreferrer')}),
        actionButton('Скопировать ссылку',()=>copyForm(f,false)),
        actionButton('Скопировать приглашение',()=>copyForm(f,true),'primary'),
        actionButton('Редактировать',()=>{if(guarded())editForm(f)}),
        actionButton('Дублировать',()=>{if(guarded()){const d=copy(f);delete d.id;delete d.revision;delete d.url;d.title=('Копия — '+d.title).slice(0,120);editForm(d)}}),
        actionButton('Удалить',()=>archiveForm(f),'danger'));
      card.append(actions);root.append(card);
    }
    root.hidden=false;dialog.querySelector('#nativeFormEditor').hidden=true;
    dialog.querySelector('#nativeCreateForm').hidden=false;
  }
  async function copyForm(f,invitation){
    if(!guarded())return;
    const str=invitation?(f.invite?f.invite+'\n\n':'')+f.url:f.url;
    try{await navigator.clipboard.writeText(str);inform(invitation?'Приглашение скопировано.':'Ссылка скопирована.')}
    catch{inform('Не удалось скопировать: '+str)}
  }
  function field(label,value,onChange,{multiline=false,max=300}={}){
    const l=make('label',label,'native-editor-field'),i=make(multiline?'textarea':'input');i.maxLength=max;i.value=value||'';i.oninput=()=>onChange(i.value);l.append(i);return l;
  }
  function editForm(f){
    if(f&&f.questionSchema!==2){inform('Сервер ещё обновляется. Повторите после обновления страницы.');return;}
    draft=copy(f||defaultDraft());renderEditor();inform('Изменения вступят в силу после сохранения.');
  }
  function renderEditor(){
    const scroll=dialog.scrollTop;
    const root=dialog.querySelector('#nativeFormEditor');root.replaceChildren();root.hidden=false;
    dialog.querySelector('#nativeFormsList').hidden=true;dialog.querySelector('#nativeCreateForm').hidden=true;
    root.append(make('h3',draft.id?'Редактирование анкеты':'Создание анкеты'));
    root.append(field('Название анкеты',draft.title,v=>draft.title=v,{max:120}),field('Вступительный текст',draft.intro,v=>draft.intro=v,{multiline:true,max:1500}),field('Текст приглашения',draft.invite,v=>draft.invite=v,{multiline:true,max:1500}));
    root.append(make('p','Все вопросы можно переименовать, перемещать, делать обязательными, скрывать или удалять. Скрытые вопросы остаются в редакторе, но не отображаются клиенту. Если имя не заполнено, карточка создаётся с именем «Новый клиент».','native-intake-hint'));
    const list=make('div',null,'native-editor-questions');
    draft.questions.forEach((q,index)=>{
      const card=make('article',null,'native-question-card'),toolbar=make('div',null,'native-question-toolbar');
      if(q.hidden)card.classList.add('native-question-hidden');
      toolbar.append(make('strong','Вопрос '+(index+1)+(q.hidden?' · Скрыт':'')));
      const move=delta=>{const target=index+delta;if(target<0||target>=draft.questions.length)return;[draft.questions[index],draft.questions[target]]=[draft.questions[target],draft.questions[index]];renderEditor()};
      const up=actionButton('↑',()=>move(-1)),down=actionButton('↓',()=>move(1));up.title='Выше';down.title='Ниже';up.disabled=index===0;down.disabled=index===draft.questions.length-1;
      toolbar.append(up,down,actionButton(q.hidden?'Показать':'Скрыть',()=>{q.hidden=!q.hidden;renderEditor()}),actionButton('Удалить',()=>{if(window.confirm('Удалить вопрос из шаблона? Чтобы временно убрать его из анкеты, используйте «Скрыть».')){draft.questions.splice(index,1);renderEditor()}},'danger'));
      card.append(toolbar,field('Вопрос',q.label,v=>q.label=v));
      const row=make('div',null,'native-editor-grid'),typeLabel=make('label','Тип ответа','native-editor-field'),type=make('select'),stepLabel=make('label','Раздел','native-editor-field'),step=make('select');
      for(const [id,title] of types){const o=make('option',title);o.value=id;type.append(o)}type.value=q.type;type.onchange=()=>{q.type=type.value;renderEditor()};
      steps.forEach((title,i)=>{const o=make('option',title);o.value=String(i);step.append(o)});step.value=String(q.step);step.onchange=()=>q.step=Number(step.value);
      if(['firstName','lastName','age','city','contactMethod','contact'].includes(q.id))type.disabled=true;
      typeLabel.append(type);stepLabel.append(step);row.append(typeLabel,stepLabel);card.append(row);
      if(['select','multi'].includes(q.type))card.append(field('Варианты ответа (каждый с новой строки)',(q.options||[]).join('\n'),v=>q.options=v.split('\n'),{multiline:true,max:3400}));
      const required=make('label',null,'native-required'),check=make('input');check.type='checkbox';check.checked=q.required;check.onchange=()=>q.required=check.checked;required.append(check,document.createTextNode(' Обязательный вопрос'));card.append(required);if(q.hidden)card.append(make('p','Не показывается клиенту и не включается в новые ответы и письма.','native-intake-hint'));if(type.disabled)card.append(make('p','Тип ответа связан с полем карточки клиента.','native-intake-hint'));list.append(card);
    });
    root.append(list);
    const add=actionButton('+ Добавить вопрос',()=>{if(draft.questions.length>=33){inform('Максимум 33 вопроса.');return}draft.questions.push({id:'q_'+crypto.randomUUID().replaceAll('-',''),label:'',type:'text',required:false,step:1,options:[],hidden:false});renderEditor();root.querySelector('.native-question-card:last-child input')?.focus()});
    const save=actionButton('Сохранить анкету',()=>saveForm(),'primary'),cancel=actionButton('Отмена',()=>{if(saving)return;draft=null;renderForms();inform('')});
    root.append(add,make('p','Согласие на обработку персональных данных и проверка безопасности остаются обязательными служебными элементами завершения.','native-intake-hint'));const footer=make('div',null,'native-editor-grid');footer.append(cancel,save);root.append(footer);dialog.scrollTop=scroll;
  }
  async function saveForm(){
    if(!guarded()||!draft)return;
    saving=true;const expected=owner,editing=draft;
    const def={questionSchema:2,title:editing.title,intro:editing.intro,invite:editing.invite,questions:editing.questions.map(q=>({...q,options:['select','multi'].includes(q.type)?(q.options||[]).map(x=>x.trim()).filter(Boolean):[]}))};
    const editor=dialog.querySelector('#nativeFormEditor');
    editor.querySelectorAll('button,input,textarea,select').forEach(x=>x.disabled=true);
    try{
      const data=await request(endpoint+'forms',post({action:editing.id?'save':'create',id:editing.id,revision:editing.revision,definition:def}));
      if(owner!==expected||String(data.owner)!==expected||!dialog.open)return;
      const i=forms.findIndex(f=>f.id===data.form.id);if(i<0)forms.push(data.form);else forms[i]=data.form;draft=null;renderForms();inform('Анкета сохранена. Ссылка готова.');
    }catch(e){if(owner===expected&&dialog.open){renderEditor();inform(e.message)}}
    finally{saving=false}
  }
  async function archiveForm(f){
    if(!guarded()||!window.confirm('Удалить анкету «'+f.title+'»? Её ссылка перестанет принимать ответы. Заполненные ранее анкеты сохранятся.'))return;
    saving=true;const expected=owner;
    try{await request(endpoint+'forms',post({action:'archive',id:f.id,revision:f.revision}));if(owner!==expected||!dialog.open)return;forms=forms.filter(x=>x.id!==f.id);renderForms();inform('Анкета удалена.')}
    catch(e){if(owner===expected)inform(e.message)}finally{saving=false}
  }
  function build(){
    if(dialog)return;
    dialog=document.createElement('dialog');dialog.id='nativeIntakeDialog';dialog.className='native-intake-dialog';
    dialog.innerHTML='<section><header><div><h2>Анкеты</h2><p class="native-intake-hint">Персональные формы для ваших клиентов</p></div><button type="button" id="nativeCloseForm" aria-label="Закрыть">×</button></header><button type="button" id="nativeCreateForm" class="primary" hidden>+ Создать анкету</button><div id="nativeFormsList"></div><div id="nativeFormEditor" hidden></div><footer><p id="nativeIntakeMail"></p><p class="native-intake-hint">Копии ответов приходят на почту регистрации. Клиенты импортируются автоматически при доступном хранилище.</p><button type="button" id="nativeRefreshForms">Проверить новые анкеты</button><p id="nativeIntakeStatus" role="status" aria-live="polite"></p></footer></section>';
    document.body.append(dialog);status=dialog.querySelector('#nativeIntakeStatus');
    dialog.querySelector('#nativeCloseForm').onclick=()=>{if(!saving&&(!draft||window.confirm('Закрыть без сохранения изменений?'))){draft=null;dialog.close()}};
    dialog.addEventListener('cancel',e=>{if(saving||draft&&!window.confirm('Закрыть без сохранения изменений?'))e.preventDefault();else draft=null});
    dialog.querySelector('#nativeCreateForm').onclick=()=>{if(guarded())editForm()};
    dialog.querySelector('#nativeRefreshForms').onclick=async()=>{inform('Проверяем анкеты…');await sync(true)};
    const css=document.createElement('style');css.textContent='.native-intake-dialog{border:0;border-radius:16px;padding:0;width:min(760px,94vw);max-height:90dvh;color:#20382e;background:#fff;overflow:auto}.native-intake-dialog [hidden]{display:none!important}.native-intake-dialog::backdrop{background:#152a24a6}.native-intake-dialog section{padding:24px}.native-intake-dialog header{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:16px}.native-intake-dialog h2,.native-intake-dialog h3{margin:0 0 6px;overflow-wrap:anywhere}.native-intake-dialog article{border:1px solid #d5e0d9;border-radius:12px;padding:16px;margin:12px 0;background:#f5f8f5}.native-intake-dialog p{line-height:1.55}.native-intake-dialog button{border:1px solid #cad7cf;border-radius:8px;padding:10px 12px;color:#23483b;background:#fff;font:600 13px system-ui;cursor:pointer}.native-intake-dialog button.primary{background:#235242;color:#fff}.native-intake-dialog button.danger{color:#a44141}.native-intake-dialog button:disabled{opacity:.5;cursor:default}.native-intake-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.native-intake-hint,#nativeIntakeStatus{font-size:13px;overflow-wrap:anywhere;margin:8px 0;color:#52675f}.native-intake-dialog footer{border-top:1px solid #d5e0d9;margin-top:18px;padding-top:12px}.native-editor-field{display:block;font:600 13px system-ui;margin:12px 0;color:#20382e}.native-editor-field input,.native-editor-field select,.native-editor-field textarea{display:block;width:100%;box-sizing:border-box;padding:10px;margin-top:6px;border:1px solid #cbd9d1;border-radius:8px;background:#fff;color:#20382e;font:400 14px/1.5 system-ui}.native-editor-field textarea{min-height:75px;resize:vertical}.native-editor-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0}.native-question-toolbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.native-intake-dialog article.native-question-hidden{background:#f7f7f7;border-style:dashed}.native-question-hidden .native-question-toolbar strong{color:#69746e}.native-question-toolbar strong{margin-right:auto}.native-required{font:500 13px system-ui}.native-form-head{margin-bottom:12px}#formIntegrationsBtn{display:none!important}@media(max-width:540px){.native-intake-dialog section{padding:16px}.native-intake-actions{grid-template-columns:1fr 1fr}.native-question-toolbar button{padding:8px}}';document.head.append(css);
  }
  async function open(){
    build();if(!dialog.open)dialog.showModal();forms=[];draft=null;formOwner='';newQuestions=[];dialog.querySelector('#nativeFormsList').replaceChildren();dialog.querySelector('#nativeFormEditor').hidden=true;dialog.querySelector('#nativeCreateForm').hidden=true;inform('Загружаем анкеты…');
    try{
      const p=await request('/account/api/me');accountChanged(p);
      const expected=owner,d=await request(endpoint+'forms');
      if(!expected||expected!==owner||String(d.owner)!==expected||!dialog.open)return;
      if(!Array.isArray(d.newQuestions)||array(d.forms).some(f=>f.questionSchema!==2))throw Error('Сервер ещё обновляется. Обновите страницу позднее.');
      forms=array(d.forms);newQuestions=copy(d.newQuestions);formOwner=expected;dialog.querySelector('#nativeIntakeMail').textContent='Почта для копий: '+d.email;
      renderForms();inform('');void sync();
    }catch(e){inform(e.message);}
  }
  function attach(){
    const panel=document.querySelector('#settingsPanel'),after=panel?.querySelector('.settings-interface-content');
    document.querySelectorAll('#formIntegrationsBtn,#formIntegrationsDialog').forEach(el=>el.remove());
    panel?.querySelectorAll('button').forEach(el=>{if(el.textContent.trim()==='Анкеты / формы')el.remove()});
    if(!after||document.getElementById('nativeIntakeBtn'))return;
    const b=document.createElement('button');b.type='button';b.id='nativeIntakeBtn';b.className='settings-section-btn';b.textContent='Анкеты';b.onclick=open;after.insertAdjacentElement('afterend',b);
  }
  window.DiagnostikaNativeIntake=Object.freeze({open,sync});
  window.addEventListener('diagnostika:header-component-ready',attach);
  window.addEventListener('diagnostika:workspace-account-status',e=>{accountChanged(e.detail?.profile);if(profile)void sync();});
  window.addEventListener('focus',()=>void sync());document.addEventListener('visibilitychange',()=>{if(!document.hidden)void sync();});
  attach();setTimeout(attach,500);setTimeout(attach,2000);
  window.addEventListener('diagnostika:settings-visibility',attach);
  // Cached legacy scripts can finish asynchronously after the native menu mounts.
  const panel=document.getElementById('settingsPanel');
  if(panel)new MutationObserver(attach).observe(panel,{childList:true,subtree:true});
  request('/account/api/me').then(p=>{accountChanged(p);void sync();}).catch(()=>{});
  window.addEventListener('online',()=>void sync());
  setInterval(()=>{if(!document.hidden)void sync();},15000);
})();
