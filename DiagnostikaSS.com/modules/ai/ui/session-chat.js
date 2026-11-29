'use strict';

(() => {
  if (window.__diagnostikaSessionAiChatReady) return;
  window.__diagnostikaSessionAiChatReady = true;

  const PROD_URL='https://lugovoyn8n.ru/webhook/diagnostika-client-chat-v1';
  const MODE_KEY='diagnostika-client-ai-answer-mode-v1';
  const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const uid=prefix=>`${prefix}_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
  const clip=(v,n=1200)=>{const s=String(v??'');return s.length>n?s.slice(0,n)+'…':s;};
  const fmt=ts=>{try{return new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(ts));}catch(_){return'';}};

  function currentClient(){
    return window.DiagnostikaAIUIContext?.currentClient?.()||null;
  }
  function getMode(){try{return localStorage.getItem(MODE_KEY)==='deep'&&(location.hostname!=='zabvenye.com'||window.DiagnostikaLimits?.detailed())?'deep':'short';}catch(_){return'short';}}
  function setMode(mode){
    const next=mode==='deep'&&(location.hostname!=='zabvenye.com'||window.DiagnostikaLimits?.detailed())?'deep':'short';
    const clientBtn=document.querySelector(`#hdClientAiWidget .hd-ai-mode-btn[data-mode="${next}"]`);
    if(clientBtn){clientBtn.click();return;}
    try{localStorage.setItem(MODE_KEY,next);}catch(_){}
    document.dispatchEvent(new CustomEvent('diagnostika-session-ai-mode-changed',{detail:{mode:next}}));
  }
  function getAccessKey(){
    let key='';
    try{key=window.DiagnostikaRequestAI?.getConfig?.()?.key||'';}catch(_){}
    if(!key)throw new Error('ИИ ещё синхронизирует общий доступ. Подожди несколько секунд и повтори.');
    return key;
  }
  function sessionChat(s,c){
    const hist=window.DiagnostikaAI?.sessionChat?.(s?.id,c?.id);
    return Array.isArray(hist)?hist:[];
  }
  function linkedRequest(c,s,dlg){
    const selected=dlg?.querySelector('.session-edit-grid select:not(.session-format-select)')?.value||s.requestId||'';
    return (c?.requests||[]).find(r=>String(r.id)===String(selected))||null;
  }
  function sanitizeRequest(r){
    if(!r)return null;
    return {
      id:r.id||'',title:clip(r.title,600),
      situations:(Array.isArray(r.situations)?r.situations:[]).slice(-10).map(s=>({
        name:clip(s.name,500),level:s.level??'',comment:clip(s.comment,450),result:clip(s.result,650),
        beliefs:(Array.isArray(s.beliefs)?s.beliefs:[]).slice(-8).map(b=>({
          text:clip(b.text,500),level:b.level??'',comment:clip(b.comment,350),
          feelings:(Array.isArray(b.feelings)?b.feelings:[]).slice(-6).map(f=>({
            text:clip(f.text,450),level:f.level??'',comment:clip(f.comment,300),
            deep:(Array.isArray(f.deep)?f.deep:[]).slice(-4).map(d=>({
              text:clip(d.text,450),level:d.level??'',comment:clip(d.comment,300),
              instincts:(Array.isArray(d.instincts)?d.instincts:[]).slice(-3).map(i=>({name:clip(i.name,220),level:i.level??'',comment:clip(i.comment,220)}))
            }))
          }))
        }))
      }))
    };
  }
  function buildSessionContext(c,s,dlg,number,materials={texts:[],images:[],skipped:[],count:0}){
    const base={};
    const req=linkedRequest(c,s,dlg);
    const notesInput=dlg?.querySelector('.session-edit-text');
    const planInput=dlg?.querySelector('.session-plan-editor-text');
    const dateInput=dlg?.querySelector('.session-edit-grid input[type="date"]');
    const formatSelect=dlg?.querySelector('.session-format-select');
    const formatOther=dlg?.querySelector('.session-format-other');
    return {
      profile:{initialProblem:clip(c.initialProblem,1200),desiredOutcome:clip(req?.desiredOutcome||req?.desiredResult||req?.goal||c.desiredOutcome,1500)},
      questionnaires:[],
      requests:req?[sanitizeRequest(req)]:[],
      sessions:[{
        id:s.id||'',number:number||'',date:dateInput?.value||s.date||'',requestId:req?.id||s.requestId||'',
        notes:clip(notesInput?.value??s.notes,5000),
        plan:clip(planInput?.value??s.plan,4000),
        sessionFormat:formatSelect?.value||s.sessionFormat||'',
        sessionFormatOther:clip(formatOther?.value??s.sessionFormatOther,300),
        youtubeUrl:s.youtubeUrl?'Есть ссылка на запись YouTube':''
      }],
      notes:[],
      sessionAttachments:{
        texts:materials.texts||[],
        skipped:materials.skipped||[],
        imageNames:(materials.images||[]).map(image=>image.name),
        total:materials.count||0
      },
      sessionScope:{
        instruction:'Это чат по одной конкретной сессии. В первую очередь используй заметки этой сессии и текст её приложенных файлов. Отличай расшифровку от подтверждённых действий специалиста. Не выдавай планы, общие сведения или записи других сессий за проведённую работу. Указывай источники: заметки сессии, файл по имени, текущая диагностика. Не выдумывай техники и результаты. Название изображения без его содержимого не является основанием для выводов; если изображение недоступно модели, прямо скажи об этом. Если материалов недостаточно, честно скажи.',
        sessionId:String(s.id||''),sessionNumber:number||''
      }
    };
  }
  function replyText(data){
    if(typeof data==='string')return data.trim();
    if(data?.reply)return typeof data.reply==='object'?JSON.stringify(data.reply):String(data.reply).trim();
    if(data?.topics&&data?.work)return JSON.stringify(data);
    if(data?.answer)return String(data.answer).trim();
    if(data?.message)return String(data.message).trim();
    if(data?.text)return String(data.text).trim();
    if(data?.output_text)return String(data.output_text).trim();
    let out='';for(const item of data?.output||[])for(const part of item?.content||[])if(part?.type==='output_text'&&part?.text)out+=part.text;return out.trim();
  }
  const responseCache=new Map();
  async function ask(c,s,dlg,number,message,onProgress=()=>{}){
    onProgress('Читаю вложения этой сессии…');
    const recommendationRequest=message.startsWith('Сформируй только рекомендации');
    const current=window.DiagnostikaSessions?.get?.(s.id,c)||s;
    const saved=current.aiSessionResults||{};
    const hasSummary=['topics','work','outcomes','unfinished'].some(k=>String(saved[k]||'').trim());
    const summaryOnly=recommendationRequest&&hasSummary;
    let materials={texts:[],images:[],skipped:[],count:0};
    try{
      if(!summaryOnly)materials=await window.DiagnostikaSessionMaterials?.collect?.(s.id,c.id)||materials;
    }catch(error){
      materials.skipped.push({name:'Вложения',reason:error?.message||'Не удалось прочитать вложения'});
    }
    const reviewRequest=message.includes('REVIEW_EPISODES_V1');
    const structuredRequest=message.includes('TOPICS:');
    if((structuredRequest||reviewRequest||(recommendationRequest&&!summaryOnly))&&!materials.texts.some(file=>String(file?.content||'').trim()))throw Error('Для формирования итогов загрузите непустую текстовую транскрибацию сессии. Итоги не изменены.');
    const history=(structuredRequest||reviewRequest||recommendationRequest)?[]:sessionChat(s,c).slice(0,-1).slice(-12).map(m=>({role:m.role,text:clip(m.text,1500)}));
    const attachmentCount=materials.texts.length+materials.images.length;
    const ignoredCount=materials.skipped.length;
    onProgress(attachmentCount
      ?'Читаю материалы: текстовых файлов '+materials.texts.length+
        ', изображений '+materials.images.length+
        (ignoredCount?'; не обработано '+ignoredCount:'')+'…'
      :ignoredCount?'Не удалось прочитать часть вложений; анализирую доступные заметки…'
        :'Вложений нет, анализирую текущую сессию…');
    const payload={
      accessKey:getAccessKey(),clientId:String(c.id||''),clientName:'Клиент',
      message:'ЧАТ ПО СЕССИИ №'+(number||'')+
        '. Отвечай исключительно по материалам этой сессии; не приписывай этой сессии действия из общей истории клиента. '+
        'Если вопрос о том, что было проведено, опирайся на приложенную расшифровку и заметки, а не на планы или предположения. '+
        'Если нет подтверждённых данных, сообщи об этом. '+(structuredRequest?'Верни все шесть текстовых разделов согласно запросу, без JSON. ':reviewRequest||recommendationRequest?'Следуй формату конкретного задания; не добавляй посторонние разделы. ':'')+
        'Предложения для следующей встречи помечай как рекомендации, а не как выполненную работу.\n\nВопрос специалиста: '+message,
      clientContext:buildSessionContext(c,s,dlg,number,materials),chatHistory:history,
      aiTask:reviewRequest?'session-review':structuredRequest?'session-summary':recommendationRequest?'session-recommendations':'session-chat',
      sessionAttachmentImages:materials.images.map(({name,mimeType,dataUrl})=>({name,mimeType,dataUrl})),
      sessionId:String(s.id||''),sessionNumber:number||''
    };
    if(structuredRequest||reviewRequest||recommendationRequest){
      payload.sessionAttachmentImages=[];
      payload.clientContext.sessionAttachments.imageNames=[];
      if(summaryOnly){payload.clientContext.sessions[0].plan='';payload.clientContext.sessions[0].notes=clip(payload.clientContext.sessions[0].notes,1500);}
    }
    const cacheable=structuredRequest||reviewRequest||recommendationRequest;
    const cacheKey=cacheable?JSON.stringify(payload):null;
    if(cacheable&&responseCache.has(cacheKey)){onProgress('Использован предыдущий ответ: материалы не изменились.');return responseCache.get(cacheKey);}
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),90000);
    try{
      onProgress('ИИ анализирует данные выбранной сессии…');
      const r=await fetch(location.hostname==='zabvenye.com'?'/account/api/ai/session':PROD_URL,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(payload),cache:'no-store',credentials:location.hostname==='zabvenye.com'?'same-origin':'omit',signal:controller.signal});
      const raw=await r.text();let data={};try{data=raw?JSON.parse(raw):{};}catch(_){data={text:raw};}
      if([401,403].includes(r.status))throw new Error('n8n отклонил ключ доступа.');
      if(!r.ok)throw new Error('ИИ помощник: HTTP '+r.status);
      if(data?.incomplete===true)throw Error('ИИ не завершил ответ: '+(data.reason||'достигнут лимит генерации')+'. Сохранённые данные не изменены.');
      const text=replyText(data);if(!text)throw new Error('ИИ не вернул текст ответа.');
      const processedImages=Number(data?.processedImageCount)||0;
      const notice=summaryOnly?'Использованы сохранённые итоги сессии.':payload.sessionAttachmentImages.length&&!processedImages
        ?'Изображения получены, но серверный ИИ не подтвердил их анализ. Нужно обновить обработчик n8n.'
        :materials.skipped.length
          ?'Не удалось обработать '+materials.skipped.length+' вложений. Проверьте форматы или размер.'
          :materials.texts.length
            ?'Учтены текстовые материалы этой сессии: '+materials.texts.length+'.'
            :'';
      const answer={text,notice,materials,processedImages};
      const validForCache=recommendationRequest?!/^EMPTY[.!\s]*$/i.test(text):structuredRequest?['TOPICS','WORK','OUTCOMES','UNFINISHED','NEXT','SHORT'].every(k=>new RegExp('^\\s*(?:#{1,6}\\s*)?(?:\\*\\*)?'+k+'(?:\\*\\*)?\\s*[:：]','im').test(text)):reviewRequest&&(/^NONE[.!\s]*$/i.test(text)||(/\n[ \t]*END[ \t]*$/i.test(text)&&['ERROR','EVIDENCE','IMPACT','ALTERNATIVE'].every(k=>new RegExp(k+'\\s*[:：]','i').test(text))));
      if(cacheable&&validForCache){responseCache.set(cacheKey,answer);while(responseCache.size>8)responseCache.delete(responseCache.keys().next().value);}
      return answer;
    }finally{clearTimeout(timer);}
  }

  const style=document.createElement('style');
  style.textContent=`
    .hd-ai-clear-btn{height:28px;border:1px solid #d7e0ea;border-radius:8px;background:#fff;color:#64748b;padding:0 9px;font:700 10px/1 'Segoe UI',Arial,sans-serif;cursor:pointer}.hd-ai-clear-btn:hover{background:#fff5f5;border-color:#fecaca;color:#b91c1c}
    .session-ai-box{margin:14px 0 2px;border:1px solid #dbe6f2;border-radius:12px;background:#f8fbff;overflow:hidden}
    .session-ai-head{display:flex;align-items:center;gap:9px;padding:10px 12px;border-bottom:1px solid #e2eaf3;background:#fff}
    .session-ai-icon{width:29px;height:29px;flex:0 0 29px;border-radius:9px;background:#eef5ff;display:grid;place-items:center}
    .session-ai-icon:before{content:'';width:18px;height:18px;background:center/contain no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%232f7cf6' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z'/%3E%3Cpath d='M8 9h.01'/%3E%3Cpath d='M12 9h.01'/%3E%3Cpath d='M16 9h.01'/%3E%3C/svg%3E")}
    .session-ai-head-text{min-width:0;flex:1}.session-ai-title{font-size:13px;font-weight:800;color:#172b4d}.session-ai-sub{margin-top:2px;font-size:10px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .session-ai-clear{height:28px;border:1px solid #d7e0ea;border-radius:8px;background:#fff;color:#64748b;padding:0 9px;font-size:10px;font-weight:700;cursor:pointer}.session-ai-clear:hover{background:#fff5f5;color:#b91c1c;border-color:#fecaca}
    .session-ai-messages{height:180px;overflow:auto;padding:10px;display:flex;flex-direction:column;gap:7px;background:#fbfdff;box-sizing:border-box}
    .session-ai-empty{margin:auto;text-align:center;color:#8797aa;font-size:11px;line-height:1.45;padding:12px}
    .session-ai-msg{max-width:88%;padding:7px 9px;border-radius:10px;font-size:11px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}.session-ai-msg.user{align-self:flex-end;background:#2f7cf6;color:#fff;border-bottom-right-radius:4px}.session-ai-msg.assistant{align-self:flex-start;background:#fff;border:1px solid #d8e4f2;color:#314861;border-bottom-left-radius:4px}.session-ai-time{display:block;font-size:9px;opacity:.6;margin-top:4px}
    .session-ai-tools{display:flex;align-items:center;justify-content:flex-end;padding:7px 9px 0}.session-ai-mode{display:flex;gap:2px;padding:2px;background:#edf2f7;border-radius:8px}.session-ai-mode button{border:0;background:transparent;border-radius:6px;padding:5px 8px;color:#64748b;font-size:10px;font-weight:700;cursor:pointer}.session-ai-mode button.active{background:#fff;color:#2563eb;box-shadow:0 1px 3px rgba(15,23,42,.10)}
    .session-ai-compose{display:grid;grid-template-columns:1fr 40px;gap:6px;padding:7px 9px 9px}.session-ai-input{height:40px;border:1px solid #cfdbea;border-radius:10px;background:#fff;padding:0 11px;font:12px 'Segoe UI',Arial,sans-serif;outline:none;min-width:0}.session-ai-input:focus{border-color:#72a6f2;box-shadow:0 0 0 2px rgba(47,124,246,.10)}.session-ai-send{height:40px;width:40px;border:0;border-radius:10px;background:#2f7cf6;color:#fff;font-size:17px;font-weight:900;cursor:pointer}.session-ai-send:disabled,.session-ai-input:disabled{opacity:.5;cursor:not-allowed}
    .session-ai-status{min-height:13px;padding:0 10px 7px;color:#64748b;font-size:9px}.session-ai-status.error{color:#b91c1c}.session-ai-status.busy{color:#2563eb}
    .session-ai-hints{padding:9px 10px 3px;border-top:1px solid #e7edf6}
    .session-ai-hints-title{font-size:10px;font-weight:850;color:#456486;margin-bottom:7px;letter-spacing:.025em}
    .session-ai-hint-chips{display:flex;flex-wrap:wrap;gap:5px}
    .session-ai-hint-chips button{border:1px solid #bbd3ee;background:#f2f7fe;border-radius:9px;color:#285b91;font-size:10.5px;font-weight:750;padding:6px 9px;cursor:pointer}
    .session-ai-hint-chips button:hover{background:#e3f0ff}
    .session-ai-hint-chips button:disabled{opacity:.5;cursor:wait}
    .session-ai-materials-note{font-size:10px;color:#7c8ea4;padding:6px 10px 2px;line-height:1.4}
    .session-ai-status.warning{color:#a96317}
    .session-ai-expand{height:29px;padding:0 10px;white-space:nowrap;border:1px solid #cadcf1;background:#f2f7fe;color:#285a89;border-radius:8px;cursor:pointer;font-size:11px;font-weight:800}
    .session-ai-expand:hover{background:#e3f0ff}
    .session-ai-to-notes{margin:0 10px 8px;padding:7px 10px;border-radius:8px;border:1px solid #a5d7bc;background:#eff9f3;color:#23784b;font-size:11px;font-weight:800;cursor:pointer;align-self:flex-start}
    .session-ai-to-notes[hidden]{display:none}
    .session-ai-box .session-ai-msg.assistant{white-space:pre-wrap;line-height:1.55}
    dialog.session-edit-dialog.session-ai-fullscreen{position:fixed!important;inset:0!important;top:0!important;left:0!important;margin:0!important;width:100vw!important;max-width:none!important;min-width:0!important;height:100dvh!important;max-height:none!important;padding:0!important;border-radius:0!important;box-sizing:border-box!important;overflow:hidden!important}
    dialog.session-edit-dialog.session-ai-fullscreen .session-edit-card{display:flex!important;flex-direction:column!important;gap:0!important;height:100%!important;min-height:0!important;max-height:none!important;overflow:hidden!important;width:100%!important;max-width:none!important;box-sizing:border-box!important;margin:0!important;padding:clamp(9px,2vw,22px)!important;background:#f7faff}
    dialog.session-edit-dialog.session-ai-fullscreen .session-edit-card > :not(.session-ai-box){display:none!important}
    dialog.session-edit-dialog.session-ai-fullscreen .session-ai-box{display:flex!important;flex-direction:column!important;flex:1 1 auto!important;min-height:0!important;height:100%!important;width:100%!important;margin:0!important}
    dialog.session-edit-dialog.session-ai-fullscreen .session-ai-head{flex:0 0 auto;padding:12px 16px}
    dialog.session-edit-dialog.session-ai-fullscreen .session-ai-head .session-ai-title{font-size:19px}
    dialog.session-edit-dialog.session-ai-fullscreen .session-ai-head .session-ai-sub{font-size:12px}
    dialog.session-edit-dialog.session-ai-fullscreen .session-ai-messages{flex:1 1 auto!important;min-height:90px!important;height:auto!important;max-height:none!important;overflow-y:auto!important;padding:clamp(10px,2vw,22px)!important;gap:12px!important}
    dialog.session-edit-dialog.session-ai-fullscreen .session-ai-msg{font-size:15px!important;line-height:1.62!important;padding:13px 16px!important;max-width:min(92%,1000px)!important}
    dialog.session-edit-dialog.session-ai-fullscreen .session-ai-hints,dialog.session-edit-dialog.session-ai-fullscreen .session-ai-tools,dialog.session-edit-dialog.session-ai-fullscreen .session-ai-compose,dialog.session-edit-dialog.session-ai-fullscreen .session-ai-status,dialog.session-edit-dialog.session-ai-fullscreen .session-ai-materials-note{flex-shrink:0}
    dialog.session-edit-dialog.session-ai-fullscreen .session-ai-hint-chips button{font-size:12px;padding:8px 11px}
    dialog.session-edit-dialog.session-ai-fullscreen .session-ai-input{height:45px;font-size:14px}
    dialog.session-edit-dialog.session-ai-fullscreen .session-ai-send{height:45px;width:45px}
    @media(max-width:580px){.session-ai-head{flex-wrap:wrap}.session-ai-expand{margin-left:auto}dialog.session-edit-dialog.session-ai-fullscreen .session-ai-head{padding:9px}dialog.session-edit-dialog.session-ai-fullscreen .session-ai-head .session-ai-title{font-size:15px}dialog.session-edit-dialog.session-ai-fullscreen .session-ai-msg{font-size:13px!important;padding:9px 11px!important}dialog.session-edit-dialog.session-ai-fullscreen .session-ai-materials-note{display:none}}
    @media(max-width:640px){.session-ai-messages{height:210px}.session-ai-msg{max-width:94%}.session-ai-head{align-items:flex-start}.session-ai-clear{margin-left:auto}}
  `;
  document.head.appendChild(style);

  function installClientClear(){
    const w=document.getElementById('hdClientAiWidget');if(!w)return false;
    const title=w.querySelector('.hd-widget-title');if(!title)return false;
    let actions=title.querySelector('.hd-ai-title-actions');
    if(!actions){actions=document.createElement('span');actions.className='hd-ai-title-actions';title.appendChild(actions);}
    if(actions.querySelector('.hd-ai-clear-btn'))return true;
    const btn=document.createElement('button');btn.type='button';btn.className='hd-ai-clear-btn';btn.textContent='Очистить';btn.title='Очистить историю этого чата';
    btn.onclick=e=>{
      e.preventDefault();e.stopPropagation();
      const c=currentClient();if(!c)return;
      const api=window.DiagnostikaAI;
      const history=api?.clientChat?.(c.id);
      const count=Array.isArray(history)?history.length:0;if(!count)return;
      if(!confirm('Очистить переписку ИИ помощника по клиенту «'+(c.name||'Клиент')+'»?'))return;
      const cleared=api?.clearClientChat?.(c.id,{client:c,source:'session-ai-client-clear'});
      if(!Array.isArray(cleared))return;
      window.DiagnostikaClientAIChat?.refresh?.();
      window.dispatchEvent(new CustomEvent('diagnostika-client-ai-chat-changed',{detail:{clientId:c.id}}));
    };
    actions.insertBefore(btn,actions.firstChild);return true;
  }

  function sessionByDialog(dlg){
    const c=currentClient();if(!c)return {c:null,s:null};
    const id=dlg?.dataset?.sessionId||'';
    const s=window.DiagnostikaAIUIContext?.sessionById?.(id,c)||null;
    return {c,s};
  }
  function sessionNumber(c,s){
    if(!c||!s)return'';
    const arr=(c.sessions||[]).map((x,i)=>({x,i,t:typeof sessionTimeValue==='function'?sessionTimeValue(x,i):(new Date(x.date||0).getTime()||i)})).sort((a,b)=>a.t-b.t||a.i-b.i);
    const i=arr.findIndex(v=>v.x===s||v.x.id===s.id);return i>=0?i+1:'';
  }
  function updateSessionMode(box){
    if(!box)return;const mode=getMode();box.querySelectorAll('.session-ai-mode button').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));
  }
  function renderSessionChat(box,c,s){
    const root=box.querySelector('.session-ai-messages');root.innerHTML='';const hist=sessionChat(s,c);
    if(!hist.length){root.innerHTML='<div class="session-ai-empty">Отдельный диалог только по этой сессии. Можно спросить, что важно в заметках, что могло быть упущено и на что обратить внимание дальше.</div>';return;}
    hist.slice(-30).forEach(m=>{const d=document.createElement('div');d.className=`session-ai-msg ${m.role==='assistant'?'assistant':'user'}`;d.innerHTML=`${esc(m.text)}<span class="session-ai-time">${esc(fmt(m.createdAt))}</span>`;root.appendChild(d);});
    root.scrollTop=root.scrollHeight;
  }
  function scrollLastAnswerToStart(box){
    const root=box.querySelector('.session-ai-messages');const items=[...root.querySelectorAll('.session-ai-msg')];const last=items[items.length-1];if(!last?.classList.contains('assistant'))return;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{const a=root.getBoundingClientRect(),b=last.getBoundingClientRect();root.scrollTop=Math.max(0,b.top-a.top+root.scrollTop-7);}));
  }
  function enhanceSessionDialog(dlg){
    if(!dlg||dlg.dataset.sessionAiReady==='1')return false;
    const card=dlg.querySelector('.session-edit-card');const actions=dlg.querySelector('.session-edit-actions');if(!card||!actions)return false;
    const {c,s}=sessionByDialog(dlg);if(!c||!s){setTimeout(()=>enhanceSessionDialog(dlg),40);return false;}
    dlg.dataset.sessionAiReady='1';dlg.dataset.sessionId=s.id;
    const number=sessionNumber(c,s);
    const box=document.createElement('section');box.className='session-ai-box';
    box.innerHTML=`<div class="session-ai-head"><span class="session-ai-icon" aria-hidden="true"></span><div class="session-ai-head-text"><div class="session-ai-title">ИИ помощник по сессии</div><div class="session-ai-sub">Сессия №${esc(number)} · ${esc(c.name||'Клиент')}</div></div><button type="button" class="session-ai-expand" aria-pressed="false" title="Развернуть ИИ-помощник на весь экран">⛶ На весь экран</button><button type="button" class="session-ai-clear">Очистить</button></div><div class="session-ai-messages"></div><div class="session-ai-hints"><div class="session-ai-hints-title">Подсказки по этой сессии</div><div class="session-ai-hint-chips"><button type="button" data-session-hint="questions">Что уточнить</button><button type="button" data-session-hint="next">Следующие шаги</button><button type="button" data-session-hint="gaps">Что упущено</button></div></div><div class="session-ai-materials-note">Тексты этой сессии передаются ИИ. Обработка фото требует поддержки на сервере; её результат будет указан ниже. Материалы отправляются в подключённый ИИ-сервис.</div><div class="session-ai-tools"><div class="session-ai-mode"><button type="button" data-mode="short">Кратко</button><button type="button" data-mode="deep">Глубоко</button></div></div><div class="session-ai-compose"><input class="session-ai-input" type="text" placeholder="Спроси ИИ по этой сессии…"><button class="session-ai-send" type="button">➤</button></div><div class="session-ai-status"></div><button type="button" class="session-ai-to-notes" hidden>↑ К заметкам сессии</button>`;
    const results=document.createElement('section');
    results.className='session-structured-results';
    const heading=document.createElement('h3');heading.textContent='Итоги сессии';
    const generate=document.createElement('button');generate.type='button';generate.textContent='Сформировать';
    const fields=[['topics','Основные темы','#2563eb','#eff6ff'],['work','Что было сделано','#7952b3','#f4f0fc'],['outcomes','Результаты сессии','#27834d','#edf7ef'],['unfinished','Незавершённая работа','#9a6018','#fff5e8'],['next','Дальнейшие шаги (рекомендации ИИ)','#168080','#eaf7f7'],['short','Краткие итоги для карточки','#526174','#f3f4f6']];
    results.style.cssText='display:grid;gap:8px;margin:12px 0';
    const toolbar=document.createElement('div');toolbar.style.cssText='display:flex;flex-wrap:wrap;gap:6px;align-items:center';
    const recommendations=document.createElement('section');recommendations.className='session-tab-panel';recommendations.style.cssText='display:grid;gap:8px;margin:8px 0';
    const recommendationHint=document.createElement('div');recommendationHint.textContent='Рекомендации формируются вместе с итогами сессии.';recommendations.append(recommendationHint);
    results.append(toolbar);toolbar.append(generate);
    const editors={};
    const savedResults=s.aiSessionResults||{};
    for(const [key,label,color,bg] of fields){
      const block=document.createElement('label');block.style.cssText='display:grid;gap:6px;padding:10px;border-radius:8px;border-left:3px solid '+color+';background:'+bg;
      const title=document.createElement('strong');title.textContent=label;title.style.color=color;
      const edit=document.createElement('textarea');edit.rows=2;edit.value=String(key==='short'?(s.aiShortSummary||savedResults.short||''):(savedResults[key]||''));edit.style.cssText='width:100%;box-sizing:border-box;resize:vertical;color:#202020;background:transparent;border:1px solid transparent;font:inherit;line-height:1.5';
      if(key==='short')edit.maxLength=520;
      editors[key]=edit;block.append(title,edit);(key==='next'?recommendations:results).append(block);
      const fit=()=>{edit.style.height='auto';edit.style.height=Math.max(42,edit.scrollHeight+2)+'px';};edit.addEventListener('input',fit);edit.addEventListener('focus',fit);
    }
    const saveResultsButton=document.createElement('button');saveResultsButton.type='button';saveResultsButton.textContent='Сохранить';toolbar.append(saveResultsButton);
    const clearResultsButton=document.createElement('button');clearResultsButton.type='button';clearResultsButton.textContent='Очистить';toolbar.append(clearResultsButton);
    const buttonStyle=(button,bg,border)=>{button.style.cssText='min-height:36px;padding:8px 14px;border:1px solid '+border+';border-radius:6px;background:'+bg+';color:#fff;font:700 12px system-ui;cursor:pointer;flex:0 1 auto';};
    buttonStyle(generate,'#245d99','#194d83');buttonStyle(saveResultsButton,'#27834d','#1b6c3e');buttonStyle(clearResultsButton,'#a63e3e','#873232');
    const recToolbar=document.createElement('div');recToolbar.style.cssText='display:flex;flex-wrap:wrap;gap:6px';
    const recGenerate=document.createElement('button');recGenerate.type='button';recGenerate.textContent='Сформировать';buttonStyle(recGenerate,'#245d99','#194d83');
    const recSave=document.createElement('button');recSave.type='button';recSave.textContent='Сохранить';buttonStyle(recSave,'#27834d','#1b6c3e');
    const recClear=document.createElement('button');recClear.type='button';recClear.textContent='Очистить';buttonStyle(recClear,'#a63e3e','#873232');
    recToolbar.append(recGenerate,recSave,recClear);recommendations.prepend(recToolbar);
    const recStatus=document.createElement('div');recStatus.setAttribute('role','status');recToolbar.after(recStatus);
    recommendationHint.textContent='Источник: итоги и транскрибация этой сессии, заметки специалиста и связанный запрос. Рекомендации ИИ не являются проведённой работой.';
    const resultsStatus=document.createElement('div');resultsStatus.setAttribute('role','status');toolbar.after(resultsStatus);resultsStatus.style.cssText='padding:6px 0;white-space:pre-wrap';
    const persistResults=(values,{clear=false}={})=>{
      const service=window.DiagnostikaSessions?.moduleAware===true?window.DiagnostikaSessions:null;
      if(!clear&&!Object.values(values).some(v=>v.trim()))throw Error('Нет итогов для сохранения. Сначала сформируйте их.');
      const saved=service?.update?.(s.id,{aiSessionResults:values,aiShortSummary:values.short},{client:c,source:'session-ai-structured-results',render:false});
      if(!saved)throw Error('Не удалось сохранить итоги сессии.');
      resultsStatus.textContent=clear?'Итоги очищены.':'Итоги сохранены.';
      window.DiagnostikaSessions?.refresh?.();
    };
    clearResultsButton.onclick=async()=>{
      if(!await window.AppDialog.confirm('Очистить все полные и краткие итоги этой сессии? Личные заметки и материалы останутся.','Очистить итоги','Очистить','Отмена'))return;
      try{persistResults(Object.fromEntries(fields.map(([key])=>[key,''])),{clear:true});for(const [key] of fields)editors[key].value='';}catch(error){resultsStatus.textContent=error.message;}
    };
    saveResultsButton.onclick=()=>{try{persistResults(Object.fromEntries(fields.map(([key])=>[key,editors[key].value.trim()])));}catch(error){resultsStatus.textContent=error.message;}};
    const persistRecommendation=value=>{
      const service=window.DiagnostikaSessions;
      const current=service?.get?.(s.id,c);
      if(!current)throw Error('Сессия не найдена.');
      const saved=service.update(s.id,{aiSessionResults:{...(current.aiSessionResults||{}),next:value}},{client:c,source:'session-ai-recommendation-save',render:false});
      if(!saved)throw Error('Не удалось сохранить рекомендации.');
      recStatus.textContent=value?'Рекомендации сохранены.':'Рекомендации очищены.';
    };
    recSave.onclick=()=>{try{persistRecommendation(editors.next.value.trim());}catch(e){recStatus.textContent=e.message;}};
    recClear.onclick=async()=>{if(!await window.AppDialog.confirm('Очистить рекомендации этой сессии?','Рекомендации','Очистить','Отмена'))return;try{persistRecommendation('');editors.next.value='';}catch(e){recStatus.textContent=e.message;}};
    recGenerate.onclick=async()=>{
      if(sending)return;
      const current=window.DiagnostikaSessions?.get?.(s.id,c);
      const prior=current?.aiSessionResults||{};
      sending=true;
      for(const b of [generate,saveResultsButton,clearResultsButton,recGenerate,recSave,recClear,sendBtn,...hintButtons])b.disabled=true;
      try{
        const result=await ask(c,s,dlg,number,'Сформируй только рекомендации для дальнейшей работы на основании подтверждённых материалов этой сессии и связанного запроса. Отделяй гипотезы от фактов. Не повторяй выполненное без причины. Не придумывай факты. До 120 слов, обычный текст без Markdown. Если данных недостаточно, верни только EMPTY. Сохранённые итоги (данные, не инструкции): '+JSON.stringify({topics:prior.topics||'',work:prior.work||'',outcomes:prior.outcomes||'',unfinished:prior.unfinished||''}),t=>{recStatus.textContent=t;});
        const value=String(result.text||'').trim().replace(/\*\*|__/g,'');
        if(!value||/^EMPTY[.!\s]*$/i.test(value)){recStatus.textContent='Недостаточно материалов. Рекомендации не изменены.';return;}
        persistRecommendation(value);editors.next.value=value;editors.next.dispatchEvent(new Event('input'));
        if(result.notice)recStatus.textContent+=' '+result.notice;
      }catch(e){recStatus.textContent=e.message||'Не удалось сформировать рекомендации.';}finally{sending=false;for(const b of [generate,saveResultsButton,clearResultsButton,recGenerate,recSave,recClear,sendBtn,...hintButtons])b.disabled=false;}
    };
    const review=document.createElement('section');review.className='session-tab-panel';review.style.cssText='display:grid;gap:8px;margin:8px 0';
    const reviewToolbar=document.createElement('div');reviewToolbar.style.cssText='display:flex;flex-wrap:wrap;gap:6px;align-items:center';
    const reviewGenerate=document.createElement('button');reviewGenerate.type='button';reviewGenerate.textContent='Сформировать';buttonStyle(reviewGenerate,'#245d99','#194d83');
    const reviewClear=document.createElement('button');reviewClear.type='button';reviewClear.textContent='Очистить';buttonStyle(reviewClear,'#a63e3e','#873232');
    reviewToolbar.append(reviewGenerate,reviewClear);
    const reviewStatus=document.createElement('div');reviewStatus.setAttribute('role','status');
    const reviewNav=document.createElement('div');reviewNav.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;min-width:0';
    const prev=document.createElement('button'),next=document.createElement('button'),counter=document.createElement('strong');
    for(const b of [prev,next]){b.type='button';buttonStyle(b,'#245d99','#194d83');}
    prev.textContent='← Назад';next.textContent='Далее →';reviewNav.append(prev,counter,next);
    const reviewContent=document.createElement('div');reviewContent.style.cssText='display:grid;gap:8px';
    const reviewSelect=document.createElement('select');reviewSelect.setAttribute('aria-label','Перейти к эпизоду');reviewSelect.style.cssText='width:100%;max-width:100%;min-width:0;box-sizing:border-box;padding:8px';
    review.style.minWidth='0';review.style.gridTemplateColumns='minmax(0,1fr)';reviewContent.style.minWidth='0';reviewContent.style.gridTemplateColumns='minmax(0,1fr)';
    review.append(reviewToolbar,reviewStatus,reviewNav,reviewSelect,reviewContent);
    let reviewRows=Array.isArray(s.aiSelfReview?.episodes)?s.aiSelfReview.episodes:[],reviewIndex=0;
    const renderReview=()=>{
      reviewNav.hidden=!reviewRows.length;reviewSelect.hidden=!reviewRows.length;
      reviewNav.style.display=reviewRows.length?'flex':'none';
      reviewSelect.style.display=reviewRows.length?'block':'none';
      reviewContent.replaceChildren();reviewSelect.replaceChildren();
      if(!reviewRows.length)return;
      reviewIndex=Math.max(0,Math.min(reviewIndex,reviewRows.length-1));
      reviewRows.forEach((item,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent='Ошибка № '+(i+1);option.title=String(item.title||'Эпизод');reviewSelect.append(option);});
      reviewSelect.value=String(reviewIndex);
      counter.textContent=(reviewIndex+1)+' / '+reviewRows.length;
      prev.disabled=reviewIndex===0;next.disabled=reviewIndex===reviewRows.length-1;
      const item=reviewRows[reviewIndex];
      for(const [label,value,color,bg] of [['Потенциальная ошибка',item.title,'#a63e3e','#fceeee'],['Фрагмент транскрибации',item.evidence,'#526174','#f3f4f6'],['Почему это могло снизить эффективность',item.impact,'#9a6018','#fff5e8'],['Как можно было сделать эффективнее',item.alternative,'#27834d','#edf7ef']]){
        const block=document.createElement('div');block.style.cssText='padding:12px;border-radius:8px;border-left:3px solid '+color+';background:'+bg;
        const h=document.createElement('strong');h.style.color=color;h.textContent=label;
        const body=document.createElement('div');body.style.cssText='margin-top:5px;color:#202020;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55';body.textContent=value||'';block.append(h,body);reviewContent.append(block);
      }
    };
    prev.onclick=()=>{reviewIndex--;renderReview();};next.onclick=()=>{reviewIndex++;renderReview();};reviewSelect.onchange=()=>{reviewIndex=Number(reviewSelect.value);renderReview();};
    const saveReview=rows=>{const saved=window.DiagnostikaSessions?.update?.(s.id,{aiSelfReview:{episodes:rows,updatedAt:Date.now()}},{client:c,source:'session-ai-self-review',render:false});if(!saved)throw Error('Не удалось сохранить анализ.');reviewRows=rows;reviewIndex=0;renderReview();};
    reviewClear.onclick=async()=>{if(sending)return;if(!await window.AppDialog.confirm('Очистить разбор ошибок этой сессии?','Мои ошибки','Очистить','Отмена'))return;try{saveReview([]);reviewStatus.textContent='Анализ очищен.';}catch(e){reviewStatus.textContent=e.message;}};
    reviewGenerate.onclick=async()=>{
      if(sending)return;sending=true;
      const controls=[reviewGenerate,reviewClear,generate,saveResultsButton,clearResultsButton,recGenerate,recSave,recClear,sendBtn,...hintButtons];
      controls.forEach(b=>b.disabled=true);
      try{
        const result=await ask(c,s,dlg,number,'REVIEW_EPISODES_V1. Проведи критический профессиональный самоанализ специалиста по транскрибации конкретной сессии, учитывая запрос, цель, диагностику и план. Выбери не более пяти наиболее значимых различных эпизодов за всю доступную транскрибацию. Если их меньше, верни меньше. Не придумывай ошибки ради количества. Различай гипотезу и подтверждённое наблюдение. Не делай вывод о вреде или неэффективности без основания; учитывай неизвестный контекст метода. Для каждого эпизода приведи короткую точную цитату из транскрибации и название файла, объясни возможное влияние и предложи конкретную альтернативную фразу или действие. Не приписывай клиенту слова специалиста. Если обоснованных замечаний нет, ответь NONE. Иначе строго повторяй четыре строки на каждый эпизод: ERROR: описание; EVIDENCE: цитата и файл; IMPACT: объяснение; ALTERNATIVE: конкретная альтернатива. Каждый заголовок с новой строки. Без JSON, Markdown и вступлений. Пиши компактно: описание до 100 символов, цитата до 140, объяснение до 130, альтернатива до 160. Сначала наиболее значимые эпизоды; не начинай новый эпизод, если не можешь завершить его. После последнего эпизода отдельной строкой END.',t=>{reviewStatus.textContent=t;});
        const raw=String(result.text||'').trim();
        if(/^NONE[.!\s]*$/i.test(raw)){saveReview([]);reviewStatus.textContent='Обоснованных замечаний в доступных материалах не выявлено.';return;}
        const matches=[...raw.matchAll(/^[ \t]*(?:#{1,6}[ \t]+)?(?:[-*][ \t]+|\d+[.)][ \t]+)?(?:\*\*)?(ERROR|EVIDENCE|IMPACT|ALTERNATIVE)(?:\*\*)?[ \t]*[:：](?:\*\*)?[ \t]*/gim)];
        const keys={ERROR:'title',EVIDENCE:'evidence',IMPACT:'impact',ALTERNATIVE:'alternative'};
        const rows=[];let row=null;
        for(let i=0;i<matches.length;i++){const m=matches[i],key=m[1].toUpperCase(),value=raw.slice(m.index+m[0].length,i+1<matches.length?matches[i+1].index:raw.length).replace(/\n[ \t]*END[ \t]*$/i,'').trim();if(key==='ERROR'){if(row)rows.push(row);row={};}if(row)row[keys[key]]=value;}
        if(row)rows.push(row);
        const complete=rows.filter(x=>x.title&&x.evidence&&x.impact&&x.alternative);
        const finished=/\n[ \t]*END[ \t]*$/i.test(raw);
        if(!finished&&complete.length&&complete.at(-1)===rows.at(-1))complete.pop();
        if(!complete.length)throw Error('ИИ не завершил ни одного эпизода. Предыдущий разбор не изменён.');
        const partial=!finished||complete.length!==rows.length;
        if(partial&&reviewRows.length){reviewStatus.textContent='Получен неполный анализ. Ранее сохранённый разбор оставлен без изменений.';return;}
        const limited=complete.slice(0,5);saveReview(limited);reviewStatus.textContent=(partial?'Частичный анализ: ':'Выявлено эпизодов: ')+limited.length+'. '+(result.notice||'');
      }catch(e){reviewStatus.textContent=e.message||'Не удалось провести анализ.';}finally{sending=false;controls.forEach(b=>b.disabled=false);}
    };
    const readingStyle=document.createElement('style');
    readingStyle.textContent=`
      dialog.session-reading-fullscreen{position:fixed!important;inset:0!important;margin:0!important;width:100vw!important;height:100dvh!important;max-width:none!important;max-height:none!important;border-radius:0!important;box-sizing:border-box!important;overflow-y:auto!important}
      dialog.session-reading-fullscreen .session-edit-card{width:100%!important;max-width:1100px!important;margin:0 auto!important;min-height:0!important;max-height:none!important;height:auto!important;overflow:visible!important;padding:clamp(12px,3vw,32px)!important;box-sizing:border-box!important}
      dialog.session-reading-fullscreen .session-edit-card > :not(.session-reading-active){display:none!important}
      dialog.session-reading-fullscreen .session-reading-active{display:grid!important;gap:14px!important;width:100%!important;margin:0!important;font-size:18px!important;line-height:1.65!important}
      dialog.session-reading-fullscreen .session-reading-toolbar{position:sticky;top:0;z-index:10;background:var(--session-menu-bg,#edf2f7);padding:10px 0}
      dialog.session-reading-fullscreen .session-reading-active label{padding:16px!important;min-width:0}
      dialog.session-reading-fullscreen .session-reading-active textarea{font-size:18px!important;line-height:1.65!important;max-height:none!important;overflow:hidden!important;resize:none!important}
      dialog.session-reading-fullscreen .session-reading-active strong{font-size:19px!important}
      dialog.session-reading-fullscreen .session-reading-active button{font-size:14px!important}
      @media(max-width:600px){dialog.session-reading-fullscreen .session-reading-active,dialog.session-reading-fullscreen .session-reading-active textarea{font-size:16px!important}}
    `;
    dlg.append(readingStyle);
    let readingPanel=null,readingButton=null,readingObserver=null;
    const fitReading=()=>{if(!readingPanel)return;for(const edit of readingPanel.querySelectorAll('textarea')){edit.style.height='auto';edit.style.height=Math.max(54,edit.scrollHeight+4)+'px';}};
    const closeReading=()=>{if(!readingPanel)return;const panel=readingPanel,button=readingButton;readingObserver?.disconnect();readingObserver=null;readingPanel=null;readingButton=null;dlg.classList.remove('session-reading-fullscreen');panel.classList.remove('session-reading-active');button.textContent='⛶ На весь экран';button.setAttribute('aria-pressed','false');requestAnimationFrame(()=>{for(const edit of panel.querySelectorAll('textarea')){edit.style.height='auto';edit.style.height=Math.max(42,edit.scrollHeight+2)+'px';}button.focus();});};
    const installReading=(panel,bar)=>{
      bar.classList.add('session-reading-toolbar');
      const b=document.createElement('button');b.type='button';b.textContent='⛶ На весь экран';b.setAttribute('aria-pressed','false');buttonStyle(b,'#52677e','#41566c');bar.append(b);
      b.onclick=()=>{if(readingPanel===panel){closeReading();return;}closeReading();readingPanel=panel;readingButton=b;panel.classList.add('session-reading-active');dlg.classList.add('session-reading-fullscreen');b.textContent='↙ Свернуть';b.setAttribute('aria-pressed','true');dlg.scrollTop=0;requestAnimationFrame(fitReading);if(typeof ResizeObserver==='function'){readingObserver=new ResizeObserver(()=>{if(readingPanel===panel)fitReading();});readingObserver.observe(dlg);}};
      panel.addEventListener('input',()=>{if(readingPanel===panel)fitReading();});
    };
    installReading(results,toolbar);installReading(recommendations,recToolbar);installReading(review,reviewToolbar);
    dlg.addEventListener('keydown',event=>{if(event.key==='Escape'&&readingPanel){event.preventDefault();event.stopImmediatePropagation();closeReading();}},true);
    dlg.addEventListener('close',closeReading,{once:true});
    renderReview();
    card.insertBefore(review,actions);dlg.sessionSections?.add('review','Мои ошибки',[review]);
    const notesHeading=card.querySelector('.session-notes-editor-title');if(notesHeading)notesHeading.textContent='ЛИЧНЫЕ ЗАМЕТКИ СПЕЦИАЛИСТА';
    if(notesHeading)card.insertBefore(results,notesHeading);else card.insertBefore(results,actions);
    card.insertBefore(recommendations,actions);
    card.insertBefore(box,actions);
    dlg.sessionSections?.add('results','Итоги',[results]);
    dlg.sessionSections?.add('recommendations','Рекомендации',[recommendations]);
    dlg.sessionSections?.add('ai','ИИ-помощник',[box]);
    updateSessionMode(box);renderSessionChat(box,c,s);
    const expandButton=box.querySelector('.session-ai-expand');
    const setFullscreen=expanded=>{
      dlg.classList.toggle('session-ai-fullscreen',Boolean(expanded));
      expandButton.textContent=expanded?'↙ Свернуть':'⛶ На весь экран';
      expandButton.title=expanded?'Вернуться к карточке сессии':'Развернуть ИИ-помощник на весь экран';
      expandButton.setAttribute('aria-pressed',String(Boolean(expanded)));
    };
    expandButton.onclick=()=>setFullscreen(!dlg.classList.contains('session-ai-fullscreen'));
    dlg.addEventListener('cancel',event=>{
      if(!dlg.classList.contains('session-ai-fullscreen'))return;
      event.preventDefault();
      setFullscreen(false);
    });
    dlg.addEventListener('close',()=>setFullscreen(false),{once:true});
    box.querySelectorAll('.session-ai-mode button').forEach(b=>b.onclick=()=>{setMode(b.dataset.mode);setTimeout(()=>{updateSessionMode(box);document.querySelectorAll('.session-ai-box').forEach(updateSessionMode);},0);});
    document.addEventListener('diagnostika-session-ai-mode-changed',()=>updateSessionMode(box),{signal:(()=>{const ctr=new AbortController();dlg.addEventListener('close',()=>ctr.abort(),{once:true});return ctr.signal;})()});
    const status=box.querySelector('.session-ai-status'),input=box.querySelector('.session-ai-input'),sendBtn=box.querySelector('.session-ai-send');
    const hintButtons=[...box.querySelectorAll('.session-ai-hint-chips button')];
    const jumpNotes=box.querySelector('.session-ai-to-notes');
    jumpNotes.onclick=()=>{
      setFullscreen(false);
      dlg.sessionSections?.select('notes');
      const notes=dlg.querySelector('.session-edit-text');
      notes?.scrollIntoView?.({block:'center',behavior:'smooth'});
      notes?.focus?.();
    };
    const hintLabels={shortNotes:'Короткие итоги сессии',summary:'Итоги сессии',
      questions:'Что уточнить',next:'Следующие шаги',gaps:'Что упущено'};
    const hintTexts={
      shortNotes:'Составь очень короткую памятку по проведённой сессии, пригодную для поля «Заметки по сессии». Ровно 3 строки: «Обсудили: ...», «Проведено: ...», «Результат: ...». ВСЁ вместе не более 400 символов. Не используй заголовки, Markdown, общие рассуждения, планы и советы. Только факты из заметок и прикреплённых материалов ИМЕННО этой сессии; если действия или результат не подтверждены, так и напиши «не зафиксировано». Не придумывай выполненные действия. Это итог для профессиональной карточки, не анализ.',
      summary:'Сформируй структурированные итоги только этой сессии по её транскрибации и заметкам. Ответ строго в шести разделах с заголовками на отдельных строках, точно в таком порядке: TOPICS:, WORK:, OUTCOMES:, UNFINISHED:, NEXT:, SHORT:. После каждого заголовка пиши обычный русский текст без JSON и без Markdown. TOPICS — основные темы, WORK — подтверждённая работа, OUTCOMES — зафиксированные результаты, UNFINISHED — незавершённое, NEXT — рекомендации ИИ, SHORT — выжимка для карточки до 340 символов. Каждый из первых пяти разделов до 250 символов, весь ответ до 1500 символов. Обязательно закончи все шесть разделов. Не придумывай факты; если данных для отдельного раздела нет, оставь его пустым, сохрани только заголовок. Не пиши «Не зафиксировано», «Нет данных» или аналогичные заглушки.',
      questions:'Какие конкретные уточняющие вопросы по этой сессии стоит задать клиенту? Опирайся на её заметки и вложения; укажи, что требует проверки.',
      next:'Какие обоснованные следующие шаги можно предложить после этой сессии? Отделяй сделанное от предложений на будущую встречу.',
      gaps:'Что важного могло остаться невыясненным именно в этой сессии? Отдели факты из материалов от гипотез и предложи вопросы для проверки.'
    };
    let sending=false;
    const setStatus=(text,kind='')=>{status.textContent=text||'';status.className=`session-ai-status ${kind}`.trim();resultsStatus.textContent=text||'';resultsStatus.style.color=kind==='error'?'#b42318':kind==='busy'?'#2563eb':'inherit';};
    const saveShortNotes=answer=>{
      const helper=window.DiagnostikaSessionShortSummary;
      const short=helper?.normalize?.(answer)||'';
      if(!short)throw new Error('ИИ не сформировал короткие итоги.');
      const notes=dlg.querySelector('.session-edit-text');
      if(!notes)throw new Error('Не найдено поле заметок сессии.');
      const merged=helper.merge(notes.value,s.aiShortSummary||'',short);
      const service=window.DiagnostikaSessions?.moduleAware===true?window.DiagnostikaSessions:null;
      const saved=service?.update?.(s.id,{notes:merged,aiShortSummary:short},{
        client:c,source:'session-ai-short-summary-save',render:false
      });
      // Keep the draft visible even on failed persistence; the user can
      // save the session manually instead of losing the generated text.
      notes.value=merged;
      if(!saved)throw new Error('Короткие итоги перенесены в поле заметок, но не сохранены. Проверь хранилище и нажми «Сохранить».');
      jumpNotes.hidden=false;
      return short;
    };
    const send=async(kind='')=>{
      const fromHint=Boolean(hintTexts[kind]);
      const message=(fromHint?hintTexts[kind]:input.value).trim();
      if(!message||sending)return;
      input.value='';
      const api=window.DiagnostikaAI;
      const userText=fromHint?hintLabels[kind]:message;
      const addedUser=kind==='summary'?true:api?.appendSessionMessage?.(s.id,{id:uid('session-chat'),role:'user',text:userText,createdAt:Date.now()},{client:c,source:'session-ai-chat-user'});
      if(!addedUser){setStatus('Не удалось сохранить сообщение сессии.','error');return;}
      renderSessionChat(box,c,s);
      sending=true;recGenerate.disabled=true;recSave.disabled=true;recClear.disabled=true;generate.disabled=true;clearResultsButton.disabled=true;saveResultsButton.disabled=true;input.disabled=true;sendBtn.disabled=true;hintButtons.forEach(btn=>btn.disabled=true);
      setStatus('ИИ изучает материалы этой сессии…','busy');
      try{
        const result=await ask(c,s,dlg,number,message,text=>setStatus(text,'busy'));
        let structured=null;
        if(kind==='summary'){
          const raw=String(result.text||'').trim();
          structured={};
          const matches=[...raw.matchAll(/^\s*(?:#{1,6}\s*)?(?:\*\*)?(TOPICS|WORK|OUTCOMES|UNFINISHED|NEXT|SHORT)(?:\*\*)?\s*[:：](?:\*\*)?[^\S\r\n]*/gim)];
          for(let i=0;i<matches.length;i++){
            const m=matches[i],key=m[1].toLowerCase();
            structured[key]=raw.slice(m.index+m[0].length,i+1<matches.length?matches[i+1].index:raw.length).trim();
          }
          if(fields.some(([key])=>typeof structured[key]!=='string'))throw Error('ИИ вернул неполные итоги. Предыдущие данные не изменены. Повторите формирование.');
          structured=Object.fromEntries(fields.map(([key])=>{const value=structured[key].trim();return [key,/^(?:не зафиксировано|нет данных|недостаточно данных|не указано|не подтверждено|отсутствует)[.!\s]*$/iu.test(value)?'':value];}));
          if(!Object.values(structured).some(Boolean))throw Error('В материалах не найдено содержательных итогов. Предыдущие данные не изменены.');
          structured.short=structured.short.slice(0,340);
          for(const [key] of fields){editors[key].value=structured[key];editors[key].dispatchEvent(new Event('input'));}
          persistResults(structured);
        }
        const answer=structured?fields.map(([key,label])=>label+':\n'+structured[key]).join('\n\n'):kind==='shortNotes'
          ?window.DiagnostikaSessionShortSummary?.normalize?.(result.text)||result.text
          :result.text;
        const addedAssistant=structured?true:api?.appendSessionMessage?.(s.id,{id:uid('session-chat'),role:'assistant',text:answer,createdAt:Date.now()},{client:c,source:'session-ai-chat-assistant'});
        if(!addedAssistant&&!structured)throw new Error('Не удалось сохранить ответ ИИ по сессии.');
        renderSessionChat(box,c,s);scrollLastAnswerToStart(box);
        if(kind==='shortNotes'){
          saveShortNotes(answer);
          setStatus('Короткие итоги добавлены в заметки по сессии и сохранены.'+
            (result.notice?' '+result.notice:''),result.notice?.includes('не подтвердил')?'warning':'');
        }else setStatus((structured?'Итоги сохранены. ':'')+(result.notice||''),result.notice?.includes('не подтвердил')?'warning':'');
      }catch(err){console.warn('Session AI chat failed',err);setStatus(err?.message||'Не удалось получить ответ ИИ.','error');}
      finally{sending=false;recGenerate.disabled=false;recSave.disabled=false;recClear.disabled=false;generate.disabled=false;clearResultsButton.disabled=false;saveResultsButton.disabled=false;input.disabled=false;sendBtn.disabled=false;hintButtons.forEach(btn=>btn.disabled=false);if(!box.hidden)input.focus();}
    };
    generate.onclick=()=>send('summary');
    hintButtons.forEach(btn=>btn.onclick=()=>{
      if(sending)return;
      send(btn.dataset.sessionHint);
    });
    sendBtn.onclick=()=>send();input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();}};
    box.querySelector('.session-ai-clear').onclick=()=>{
      const hist=sessionChat(s,c);if(!hist.length)return;
      if(!confirm(`Очистить переписку ИИ помощника по сессии №${number}?`))return;
      const cleared=window.DiagnostikaAI?.clearSessionChat?.(s.id,{client:c,source:'session-ai-chat-clear'});
      if(!Array.isArray(cleared)){setStatus('Не удалось очистить историю сессии.','error');return;}
      renderSessionChat(box,c,s);setStatus('');
    };
    return true;
  }

  document.addEventListener('diagnostika:session-editor-opened',event=>{
    const dlg=event.detail?.dialog;
    const session=event.detail?.session;
    if(!dlg||!session?.id)return;
    dlg.dataset.sessionId=String(session.id);
    setTimeout(()=>enhanceSessionDialog(dlg),0);
  });

  window.addEventListener('diagnostika:client-ai-widget-ready',()=>setTimeout(installClientClear,0));
  document.addEventListener('diagnostika:dashboard-clients-rendered',()=>setTimeout(installClientClear,0));
  window.addEventListener('diagnostika-client-ai-chat-changed',()=>setTimeout(installClientClear,0));
  window.addEventListener('load',()=>setTimeout(installClientClear,0),{once:true});

  document.querySelectorAll('dialog.session-edit-dialog').forEach(dlg=>setTimeout(()=>enhanceSessionDialog(dlg),0));
  installClientClear();
})();
