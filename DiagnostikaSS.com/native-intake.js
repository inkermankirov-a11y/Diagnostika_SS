'use strict';
(() => {
  if(location.hostname!=='zabvenye.com'||window.DiagnostikaNativeIntake)return;
  const endpoint='/account/api/intake-';
  let running=false,owner='',profile=null,link='',dialog=null,status=null;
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
    if(!p?.id||p.enabled===false||p.onboarding_required){profile=null;owner='';link='';return;}
    if(owner&&owner!==String(p.id)){link='';if(dialog?.open)dialog.close();}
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
    const p=sub.profile||{},q={id,externalId:id,source:'zabvenye',receivedAt:sub.receivedAt,profile:p,answers:sub.answers||{},consent:sub.consent||null,raw:null,isPrimary:true,editedAt:null};
    const c={id,name:p.name||'Новый клиент',age:p.age||'',city:p.city||'',phone:p.phone||'',vk:p.vk||'',telegram:p.telegram||'',max:p.max||'',preferredContact:p.contactMethod||'',questionnaires:[q],lastQuestionnaireAt:q.receivedAt,lastQuestionnaireSource:'zabvenye'};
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
  function build(){
    if(dialog)return;
    dialog=document.createElement('dialog');dialog.id='nativeIntakeDialog';dialog.className='native-intake-dialog';
    dialog.innerHTML='<section><header><h2>Анкеты</h2><button type="button" data-action="close" aria-label="Закрыть">×</button></header><article><h3>Анкета перед консультацией</h3><p>Заполненная анкета автоматически создаёт карточку клиента в вашем рабочем пространстве при доступном хранилище.</p><div class="native-intake-actions"><button type="button" data-action="preview">Предпросмотр</button><button type="button" data-action="link">Скопировать ссылку</button><button type="button" data-action="invite">Скопировать приглашение</button></div></article><p id="nativeIntakeMail"></p><p class="native-intake-hint">Полная копия каждой отправленной анкеты автоматически поступает на почту регистрации.</p><button type="button" data-action="refresh">Проверить новые анкеты</button><p id="nativeIntakeStatus" role="status" aria-live="polite"></p></section>';
    document.body.append(dialog);status=dialog.querySelector('#nativeIntakeStatus');
    dialog.addEventListener('click',async e=>{
      const action=e.target.closest('button')?.dataset.action;if(!action)return;
      if(action==='close'){dialog.close();return;}
      if(action==='refresh'){inform('Проверяем анкеты…');await sync(true);return;}
      if(!link){inform('Персональная ссылка ещё не получена. Откройте раздел повторно.');return;}
      if(action==='preview'){const url=new URL(link);url.searchParams.set('preview','1');window.open(url.href,'_blank','noopener,noreferrer');return;}
      try{
        await navigator.clipboard.writeText(action==='invite'?'Перед нашей встречей предлагаю заполнить небольшую анкету перед консультацией. Ваши ответы помогут мне заранее понять вашу ситуацию и подготовиться к нашей встрече.\n\n'+link:link);
        inform(action==='invite'?'Приглашение скопировано.':'Ссылка скопирована.');
      }catch{inform('Не удалось скопировать. Ссылка: '+link);}
    });
    const css=document.createElement('style');css.textContent='.native-intake-dialog{border:0;border-radius:16px;padding:0;width:min(540px,94vw);color:#20382e;background:#fff}.native-intake-dialog::backdrop{background:#152a24a6}.native-intake-dialog section{padding:24px}.native-intake-dialog header{display:flex;align-items:center;justify-content:space-between}.native-intake-dialog h2,.native-intake-dialog h3{margin:0 0 10px}.native-intake-dialog article{border:1px solid #d5e0d9;border-radius:12px;padding:18px;margin:12px 0;background:#f5f8f5}.native-intake-dialog p{line-height:1.55}.native-intake-dialog button{border:1px solid #cad7cf;border-radius:8px;padding:10px 12px;color:#23483b;background:#fff;font:600 14px system-ui;cursor:pointer}.native-intake-dialog button[data-action=invite]{background:#235242;color:#fff}.native-intake-actions{display:grid;gap:8px}.native-intake-hint,#nativeIntakeStatus{font-size:13px;overflow-wrap:anywhere}#formIntegrationsBtn{display:none!important}';document.head.append(css);
  }
  async function open(){
    build();if(!dialog.open)dialog.showModal();link='';inform('Получаем персональную ссылку…');
    try{
      const p=await request('/account/api/me');accountChanged(p);
      const expected=owner,d=await request(endpoint+'link',post({}));
      if(expected!==owner||!expected)return;
      link=d.url;dialog.querySelector('#nativeIntakeMail').textContent='Почта для копий: '+d.email;
      inform('Ссылка готова.');void sync(true);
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
