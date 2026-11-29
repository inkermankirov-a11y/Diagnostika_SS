'use strict';

function filesApi(){
  const facade=window.DiagnostikaFiles;
  return facade?.moduleAware===true?facade:null;
}

function sessionToday(){
  return new Date().toISOString().slice(0,10);
}

function sessionDisplayDate(value){
  const raw=String(value||'').trim();
  if(!raw)return '—';
  const iso=raw.slice(0,10);
  if(/^\d{4}-\d{2}-\d{2}$/.test(iso)){
    const [year,month,day]=iso.split('-').map(Number);
    return new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(year,month-1,day,12,0,0));
  }
  const d=new Date(raw);
  return Number.isNaN(d.getTime())?raw:new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'}).format(d);
}

// Compatibility wrappers for older storage code. Persistence ownership lives in FileService.
async function mediaDbPut(record){
  const api=filesApi();
  if(!api?.put)throw new Error('Модуль файлов ещё загружается.');
  const saved=await api.put(record,{source:'session-attachment-compat-put',overwrite:true});
  if(!saved)throw new Error('Не удалось сохранить файл.');
  return saved;
}

async function mediaDbGet(id){
  const api=filesApi();
  if(!api?.get)return null;
  return api.get(id);
}

async function mediaDbList(sessionId){
  const api=filesApi();
  if(!api?.list)return [];
  return api.list({sessionId});
}

async function mediaDbDelete(id){
  const api=filesApi();
  if(!api?.remove)return null;
  return api.remove(id,{source:'session-attachment-compat-delete'});
}

function attachmentKind(file){
  const type=(file.type||'').toLowerCase();
  const name=(file.name||'').toLowerCase();
  if(type.startsWith('image/')) return {icon:'▣',label:'Изображение',kind:'image'};
  if(type.startsWith('audio/')) return {icon:'♪',label:'Аудио',kind:'audio'};
  if(type.startsWith('video/')) return {icon:'▶',label:'Видео',kind:'video'};
  if(type.includes('pdf')||name.endsWith('.pdf')) return {icon:'PDF',label:'PDF',kind:'pdf'};
  if(type.startsWith('text/')||/\.(txt|md|rtf|srt|vtt|csv|json)$/i.test(name)) return {icon:'T',label:'Текст',kind:'text'};
  return {icon:'⌑',label:'Файл',kind:'file'};
}

function attachmentSize(bytes){
  const n=Number(bytes)||0;
  if(n<1024) return `${n} Б`;
  if(n<1024*1024) return `${(n/1024).toFixed(n<10240?1:0)} КБ`;
  if(n<1024*1024*1024) return `${(n/1024/1024).toFixed(n<10*1024*1024?1:0)} МБ`;
  return `${(n/1024/1024/1024).toFixed(1)} ГБ`;
}

function normalizeYoutubeUrl(value){
  let v=String(value||'').trim();
  if(!v) return '';
  if(!/^https?:\/\//i.test(v)) v='https://'+v;
  try{
    const u=new URL(v);
    const host=u.hostname.replace(/^www\./,'').toLowerCase();
    if(host==='youtube.com'||host.endsWith('.youtube.com')||host==='youtu.be') return u.href;
  }catch(e){}
  return null;
}

async function openTextAttachment(rec){
  const reader=window.DiagnostikaSessionMaterials;
  if(!reader)throw new Error('Просмотр текстовых файлов ещё загружается.');
  const dlg=document.createElement('dialog');
  dlg.className='session-attachment-text-dialog';
  const panel=document.createElement('div');panel.className='session-attachment-text-panel';
  const header=document.createElement('div');header.className='session-attachment-text-header';
  const title=document.createElement('strong');title.textContent=rec.name||'Текстовый файл';
  const close=document.createElement('button');close.type='button';close.textContent='Закрыть';close.onclick=()=>dlg.close();
  header.append(title,close);
  const actions=document.createElement('div');actions.className='session-attachment-text-tools';
  const label=document.createElement('label');label.textContent='Кодировка: ';
  const encoding=document.createElement('select');
  for(const [value,text] of [['auto','Автоматически'],['utf-8','UTF-8'],['windows-1251','Windows-1251'],['repair','Восстановить кириллицу']]){
    const option=document.createElement('option');option.value=value;option.textContent=text;encoding.appendChild(option);
  }
  label.appendChild(encoding);
  const download=document.createElement('button');download.type='button';download.textContent='Скачать оригинал';
  download.onclick=()=>{
    const blobUrl=URL.createObjectURL(rec.blob);
    const link=document.createElement('a');link.href=blobUrl;link.download=rec.name||'текст.txt';
    document.body.appendChild(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(blobUrl),10000);
  };
  actions.append(label,download);
  const status=document.createElement('div');status.className='session-attachment-text-status';status.setAttribute('role','status');
  const preview=document.createElement('textarea');
  preview.className='session-attachment-text-content';preview.readOnly=true;preview.spellcheck=false;
  panel.append(header,actions,status,preview);dlg.appendChild(panel);
  document.body.appendChild(dlg);
  dlg.addEventListener('close',()=>dlg.remove(),{once:true});
  dlg.showModal();
  const render=async()=>{
    status.textContent='Читаю текст…';
    try{
      const result=await reader.readText(rec,encoding.value);
      if(!dlg.isConnected)return;
      preview.value=result.text;
      status.textContent=result.encoding
        +(result.truncated?' · показано начало файла; скачайте оригинал для полного текста':'')
        +(result.possiblyBroken?' · если буквы выглядят неправильно, выберите другую кодировку':'');
    }catch(error){
      if(!dlg.isConnected)return;
      preview.value='';
      status.textContent=error?.message||'Не удалось прочитать текст. Скачайте оригинал.';
    }
  };
  encoding.onchange=render;
  render();
}

async function openAttachmentRecord(id){
  try{
    const rec=await filesApi()?.get?.(id);
    if(!rec?.blob)return alert('Файл не найден в локальном хранилище.');
    if(window.DiagnostikaSessionMaterials?.isText?.(rec)){
      await openTextAttachment(rec);
      return;
    }
    const url=URL.createObjectURL(rec.blob);
    const a=document.createElement('a');
    a.href=url;
    a.target='_blank';
    a.rel='noopener noreferrer';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }catch(e){
    console.error('Session attachment open failed',e?.name||'Error');
    alert(e?.message||'Не удалось открыть файл.');
  }
}

async function addSessionFiles(c,s,files){
  const list=[...files];
  if(!list.length) return [];
  const api=filesApi();
  if(!api?.add)throw new Error('Модуль файлов ещё загружается.');

  const saved=[];
  try{
    for(const file of list){
      const record=await api.add(file,{
        clientId:c.id,
        sessionId:s.id,
        name:file.name||'Файл',
        type:file.type||'application/octet-stream',
        size:file.size||0
      },{source:'session-attachment-add'});
      if(!record)throw new Error('FileService rejected attachment.');
      saved.push(record);
    }
    return saved;
  }catch(e){
    console.error(e);
    throw new Error('Не удалось сохранить файл. Возможно, в браузере закончилось место.');
  }
}

function makeAttachmentChip(rec,editable,onChanged){
  const kind=attachmentKind(rec);
  const chip=document.createElement('div');
  chip.className=`session-attachment-chip ${kind.kind}`;
  chip.title=`${kind.label}: ${rec.name}`;

  const icon=document.createElement('span');icon.className='session-attachment-icon';icon.textContent=kind.icon;
  const text=document.createElement('span');text.className='session-attachment-text';
  const name=document.createElement('span');name.className='session-attachment-name';name.textContent=rec.name;
  const size=document.createElement('span');size.className='session-attachment-size';size.textContent=attachmentSize(rec.size);
  text.append(name,size);

  const open=document.createElement('button');open.type='button';open.className='session-attachment-open';open.title='Открыть';open.textContent='↗';
  open.onclick=e=>{e.stopPropagation();openAttachmentRecord(rec.id);};
  chip.onclick=e=>{e.stopPropagation();openAttachmentRecord(rec.id);};
  chip.append(icon,text,open);

  if(editable){
    const remove=document.createElement('button');remove.type='button';remove.className='session-attachment-remove';remove.title='Удалить файл';remove.textContent='×';
    remove.onclick=async e=>{
      e.stopPropagation();
      if(!confirm(`Удалить файл «${rec.name}» из этой сессии?`)) return;
      const removed=await filesApi()?.remove?.(rec.id,{source:'session-attachment-delete'});
      if(!removed)return;
      if(onChanged) onChanged();
    };
    chip.append(remove);
  }
  return chip;
}

async function fillSessionAttachmentPreview(container,sessionId){
  try{
    const files=await (filesApi()?.list?.({sessionId})||[]);
    if(!files.length){container.remove();return;}
    const title=document.createElement('div');title.className='session-attachments-title';title.textContent=`Материалы · ${files.length}`;
    const list=document.createElement('div');list.className='session-attachments-list';
    files.forEach(rec=>list.appendChild(makeAttachmentChip(rec,false)));
    container.replaceChildren(title,list);
  }catch(e){
    console.error(e);
    container.remove();
  }
}

function openSessionEditor(c,s,number){
  const dlg=document.createElement('dialog');
  dlg.className='session-edit-dialog';
  const wrap=document.createElement('div');wrap.className='session-edit-card';
  const planned=s?.planned===true||String(s?.status||'')==='planned';
  const overdue=(()=>{
    if(!planned)return false;
    const raw=String(s?.date||'').slice(0,10);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(raw))return false;
    const [y,m,d]=raw.split('-').map(Number);
    const match=String(s?.scheduledTime||'').trim().match(/^(\d{1,2}):(\d{2})/);
    const at=new Date(y,m-1,d,match?Number(match[1]):23,match?Number(match[2]):59,match?0:59,match?0:999).getTime();
    return at<Date.now();
  })();
  const recordType=String(s?.appointmentType||s?.calendarTitle||'Сессия').trim()||'Сессия';
  const h=document.createElement('div');h.className='session-edit-title';h.textContent=`${recordType} №${number}`;

  const plannedBanner=document.createElement('div');
  plannedBanner.className='session-planned-banner';
  plannedBanner.hidden=!planned;
  const plannedType=recordType;
  const plannedDate=sessionDisplayDate(s?.date||sessionToday());
  const plannedTime=String(s?.scheduledTime||'').trim();
  const plannedBannerTop=document.createElement('div');plannedBannerTop.className='session-planned-banner-top';
  const plannedState=document.createElement('span');plannedState.className='session-planned-state';plannedState.textContent='● ЗАПЛАНИРОВАНО';
  const plannedUndone=document.createElement('span');plannedUndone.className='session-planned-undone'+(overdue?' overdue':'');plannedUndone.textContent=overdue?'⚠ ПРОСРОЧЕНО':'НЕ ПРОВЕДЕНА';
  plannedBannerTop.append(plannedState,plannedUndone);
  const plannedWhen=document.createElement('div');plannedWhen.className='session-planned-when';plannedWhen.textContent=`${plannedDate}${plannedTime?' • '+plannedTime:''} • ${plannedType}`;
  const plannedHint=document.createElement('div');plannedHint.className='session-planned-hint';plannedHint.textContent=overdue?'Запись уже просрочена. На странице клиента отметьте её проведённой или перенесите через календарь.':'Дата и время этой записи управляются из календаря. Здесь можно заранее подготовить план работы.';
  plannedBanner.append(plannedBannerTop,plannedWhen,plannedHint);

  const grid=document.createElement('div');grid.className='session-edit-grid';
  const dateInput=document.createElement('input');dateInput.type='date';dateInput.lang='ru-RU';dateInput.value=s.date||sessionToday();
  if(planned){dateInput.disabled=true;dateInput.title='Дата запланированной записи меняется в календаре';}
  const link=document.createElement('select');link.innerHTML='<option value="">— Без связи —</option>';
  c.requests.forEach(r=>{const o=document.createElement('option');o.value=r.id;o.textContent=r.title||'Без названия';link.appendChild(o);});
  link.value=s.requestId||'';
  grid.append(dateInput,link);

  const planBlock=document.createElement('section');
  planBlock.className='session-plan-editor';
  planBlock.hidden=!(planned||String(s?.plan||'').trim());
  const planLabel=document.createElement('div');planLabel.className='session-plan-editor-title';planLabel.textContent='ПЛАН НА СЕССИЮ';
  const planInput=document.createElement('textarea');planInput.className='session-plan-editor-text';planInput.value=s.plan||'';planInput.placeholder='Что важно разобрать, какие техники использовать, что проверить, к какому результату прийти…';
  const planHint=document.createElement('div');planHint.className='session-plan-editor-hint';planHint.textContent='Заполни заранее — перед встречей будет видно, с чем работать.';
  let planRichHtml=String(s.planRichHtml||'');
  let planRichBase=String(s.plan||'');
  const planRichRow=document.createElement('div');planRichRow.className='session-rich-launch';
  const planFull=document.createElement('button');planFull.type='button';planFull.textContent='⛶ На весь экран';
  planFull.onclick=()=>{
    const helper=window.DiagnostikaSessionRichEditor;
    if(!helper)return alert('Редактор ещё загружается.');
    helper.open({title:'План на сессию',textarea:planInput,
      html:planInput.value===planRichBase?planRichHtml:'',
      onApply:result=>{planRichHtml=result.html;planRichBase=result.text;planInline.assign(result.html,result.text);}
    });
  };
  planRichRow.appendChild(planFull);
  planBlock.append(planLabel,planRichRow,planInput,planHint);

  const notesLabel=document.createElement('div');notesLabel.className='session-notes-editor-title';notesLabel.textContent=planned?'ЗАМЕТКИ / ПОСЛЕ СЕССИИ':'ЗАМЕТКИ ПО СЕССИИ';
  const ta=document.createElement('textarea');ta.className='session-edit-text';ta.value=s.notes||'';ta.placeholder='Что делали, результат, заметки';
  let notesRichHtml=String(s.notesRichHtml||'');
  let notesRichBase=String(s.notes||'');
  const notesRichRow=document.createElement('div');notesRichRow.className='session-rich-launch';
  const notesFull=document.createElement('button');notesFull.type='button';notesFull.textContent='⛶ На весь экран';
  notesFull.onclick=()=>{
    const helper=window.DiagnostikaSessionRichEditor;
    if(!helper)return alert('Редактор ещё загружается.');
    helper.open({title:'Заметки после сессии',textarea:ta,
      html:ta.value===notesRichBase?notesRichHtml:'',
      onApply:result=>{notesRichHtml=result.html;notesRichBase=result.text;notesInline.assign(result.html,result.text);}
    });
  };
  notesRichRow.appendChild(notesFull);

  // The inline field is a rich, editable view of the saved HTML. The original
  // textarea remains the plain-text persistence fallback for legacy consumers.
  const richHelper=window.DiagnostikaSessionRichEditor;
  function createInlineRich(textarea,html,placeholder,onChange){
    const view=document.createElement('div');
    view.className='session-rich-inline';
    view.contentEditable='true';
    view.spellcheck=true;
    view.setAttribute('role','textbox');
    view.setAttribute('aria-multiline','true');
    view.setAttribute('aria-label',placeholder);
    view.dataset.placeholder=placeholder;
    const assign=(value,plain)=>{
      view.innerHTML=richHelper?.cleanHtml?.(value)||richHelper?.plainToHtml?.(plain)||'';
    };
    assign(html,textarea.value);
    if(richHelper){
      textarea.classList.add('session-rich-original-input');
      view.addEventListener('input',()=>{
        const nextHtml=richHelper.cleanHtml(view.innerHTML);
        const text=richHelper.toText(view);
        textarea.value=text;
        onChange(nextHtml,text);
      });
    }else{
      view.hidden=true;
    }
    return {view,assign};
  }
  const planInline=createInlineRich(planInput,planRichHtml,'План на сессию',(html,text)=>{
    planRichHtml=html;planRichBase=text;
  });
  {
    const aiBtn=document.createElement('button');aiBtn.type='button';aiBtn.className='session-plan-ai-btn';aiBtn.textContent='Сформировать';
    const aiStatus=document.createElement('div');aiStatus.className='session-plan-editor-hint';aiStatus.setAttribute('role','status');
    const savePlan=document.createElement('button');savePlan.type='button';savePlan.textContent='Сохранить';
    const clearPlan=document.createElement('button');clearPlan.type='button';clearPlan.textContent='Очистить';
    const styleAction=(button,bg,border)=>{button.style.cssText='min-height:36px;padding:8px 14px;border:1px solid '+border+';border-radius:6px;background:'+bg+';color:#fff;font:700 12px system-ui;cursor:pointer';};
    styleAction(aiBtn,'#245d99','#194d83');styleAction(savePlan,'#27834d','#1b6c3e');styleAction(clearPlan,'#a63e3e','#873232');
    planRichRow.style.cssText='display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:flex-start!important';
    planRichRow.prepend(aiBtn,savePlan,clearPlan);planBlock.append(aiStatus);
    const persistPlan=(text,html)=>{
      const api=window.DiagnostikaSessions;
      const saved=api?.update?.(s.id,{plan:text,planRichHtml:html},{client:c,source:'session-plan-toolbar',render:false});
      if(!saved)throw Error('Не удалось сохранить план.');
      planInput.value=text;planRichBase=text;planRichHtml=html;planInline.assign(html,text);
      initialPlan=text;
      if(initialSnapshot!==null){const baseline=JSON.parse(initialSnapshot);baseline.plan=text;baseline.planHtml=html;initialSnapshot=JSON.stringify(baseline);}
      drafts?.clearField?.(planInput);drafts?.clearField?.(planInline.view);
      api.refresh?.();
    };
    savePlan.onclick=()=>{try{persistPlan(planInput.value,planInput.value===planRichBase?planRichHtml:'');aiStatus.textContent='План сохранён.';}catch(e){aiStatus.textContent=e.message;}};
    clearPlan.onclick=async()=>{if(!await window.AppDialog.confirm('Очистить план этой сессии?','Очистить план','Очистить','Отмена'))return;try{persistPlan('','');aiStatus.textContent='План очищен.';}catch(e){aiStatus.textContent=e.message;}};
    aiBtn.onclick=async()=>{
      if(aiBtn.disabled)return;
      const original=planInput.value,selected=link.value;
      if(original.trim()&&!await AppDialog.confirm('Заменить текущий черновик плана новым?','Сформировать план','Сформировать','Отмена'))return;
      if(!selected){await AppDialog.alert('Выберите запрос для этой сессии.','План сессии');return;}
      aiBtn.disabled=true;savePlan.disabled=true;clearPlan.disabled=true;aiStatus.textContent='Подготовка контекста…';
      try{
        const api=window.DiagnostikaSessionPlanAI;if(!api)throw Error('Модуль AI ещё не загружен.');
        const result=await api.generate(c,s,selected,number,t=>{aiStatus.textContent=t});
        if(!dlg.open)return;
        if(link.value!==selected||planInput.value!==original){aiStatus.textContent='Запрос или план изменился. Ответ не применён.';return;}
        planInput.value=result.text;planRichBase=result.text;planRichHtml=richHelper?.cleanHtml?.(result.html)||richHelper?.plainToHtml?.(result.text)||'';
        planInline.assign(planRichHtml,result.text);
        planInput.dispatchEvent(new Event('input',{bubbles:true}));
        aiStatus.textContent='Учтены предыдущие сессии: '+result.sessions+'; текстовые файлы: '+result.count+'. Проверьте и сохраните план.';
        if(result.skipped.length){const details=document.createElement('details'),summary=document.createElement('summary'),list=document.createElement('ul');summary.textContent='Не полностью обработанные материалы: '+result.skipped.length;for(const item of result.skipped){const li=document.createElement('li');li.textContent=item;list.append(li)}details.append(summary,list);aiStatus.append(details);}
        window.DiagnostikaLimits?.refresh?.();
      }catch(e){aiStatus.textContent=e.message||'Не удалось сформировать план';}finally{aiBtn.disabled=false;savePlan.disabled=false;clearPlan.disabled=false;}
    };
  }
  const notesInline=createInlineRich(ta,notesRichHtml,'Заметки после сессии',(html,text)=>{
    notesRichHtml=html;notesRichBase=text;
  });
  const drafts=window.DiagnostikaEditDrafts;
  const draftPrefix='session:'+String(c.id)+':'+String(s.id)+':';
  if(drafts){
    drafts.attach(planInput,draftPrefix+'plan-plain');
    drafts.attach(ta,draftPrefix+'notes-plain');
    drafts.attach(planInline.view,draftPrefix+'plan-rich');
    drafts.attach(notesInline.view,draftPrefix+'notes-rich');
  }
  planInput.insertAdjacentElement('afterend',planInline.view);

  const youtubeBlock=document.createElement('div');youtubeBlock.className='session-youtube-editor';
  const youtubeLabel=document.createElement('label');youtubeLabel.textContent='Ссылка на YouTube';
  const youtubeInput=document.createElement('input');youtubeInput.type='url';youtubeInput.placeholder='https://youtu.be/... или https://youtube.com/watch?v=...';youtubeInput.value=s.youtubeUrl||'';
  const youtubeHint=document.createElement('div');youtubeHint.className='session-youtube-hint';youtubeHint.textContent='Можно прикрепить запись сессии, которая хранится на YouTube.';
  youtubeBlock.append(youtubeLabel,youtubeInput,youtubeHint);

  const mediaBlock=document.createElement('section');mediaBlock.className='session-media-editor';
  const mediaHead=document.createElement('div');mediaHead.className='session-media-head';
  const mediaTitle=document.createElement('div');mediaTitle.innerHTML='<strong>Материалы сессии</strong><span>Аудио, видео, изображения, транскрибации и документы</span>';
  const addLabel=document.createElement('label');addLabel.className='session-media-add';addLabel.textContent='+ Добавить файлы';
  const fileInput=document.createElement('input');fileInput.type='file';fileInput.multiple=true;fileInput.hidden=true;
  fileInput.accept='audio/*,video/*,image/*,.txt,.md,.rtf,.pdf,.doc,.docx,.odt,.srt,.vtt,.csv,.json';
  addLabel.appendChild(fileInput);mediaHead.append(mediaTitle,addLabel);
  const drop=document.createElement('div');drop.className='session-media-drop';drop.textContent='Перетащи файлы сюда или нажми «Добавить файлы»';
  const mediaList=document.createElement('div');mediaList.className='session-media-list-editor';
  mediaBlock.append(mediaHead,drop,mediaList);

  const refreshMedia=async()=>{
    mediaList.textContent='Загрузка материалов…';
    let files;
    try{
      const service=window.DiagnostikaPlatform?.services?.files;
      if(!service?.list)throw Error('Хранилище файлов ещё не готово.');
      files=await service.list({sessionId:s.id,clientId:c.id});
    }catch(error){
      mediaList.replaceChildren();
      const msg=document.createElement('div');msg.textContent='Не удалось прочитать материалы: '+(error.message||'ошибка хранилища');
      const retry=document.createElement('button');retry.type='button';retry.textContent='Повторить';retry.onclick=refreshMedia;
      mediaList.append(msg,retry);return;
    }
    mediaList.innerHTML='';
    if(!files.length){mediaList.innerHTML='<div class="session-media-empty">Файлов пока нет</div>';return;}
    files.forEach(rec=>mediaList.appendChild(makeAttachmentChip(rec,true,refreshMedia)));
  };
  const ingest=async files=>{
    if(!files?.length) return;
    drop.classList.add('busy');drop.textContent='Сохраняю файлы…';
    try{await addSessionFiles(c,s,files);await refreshMedia();}
    catch(e){alert(e.message||'Не удалось сохранить файлы.');}
    finally{drop.classList.remove('busy');drop.textContent='Перетащи файлы сюда или нажми «Добавить файлы»';fileInput.value='';}
  };
  fileInput.onchange=()=>ingest(fileInput.files);
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('dragover');};
  drop.ondragleave=()=>drop.classList.remove('dragover');
  drop.ondrop=e=>{e.preventDefault();drop.classList.remove('dragover');ingest(e.dataTransfer.files);};
  drop.onclick=()=>fileInput.click();
  refreshMedia();

  const localHint=document.createElement('div');localHint.className='session-media-local-hint';localHint.textContent='Основная копия файлов хранится локально в этом браузере. При подключённой папке создаётся зеркальная копия.';

  const actions=document.createElement('div');actions.className='session-edit-actions';
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Отмена';
  const saveBtn=document.createElement('button');saveBtn.type='button';saveBtn.className='primary';saveBtn.textContent='Сохранить сессию';
  // Compare the editable form itself rather than draft-storage entries.
  // Merely focusing/opening a session must not count as a modification.
  const snapshot=()=>JSON.stringify({
    date:dateInput.value,requestId:link.value,plan:planInput.value,
    notes:ta.value,planHtml:planRichHtml,notesHtml:notesRichHtml,
    youtube:youtubeInput.value,
    format:dlg.querySelector('.session-format-select')?.value||'',
    formatOther:dlg.querySelector('.session-format-other')?.value||''
  });
  dlg.dataset.sessionOwnCloseGuard='1';
  let initialPlan=planInput.value,initialNotes=ta.value;
  let initialSnapshot=null;
  let userEdited=false;
  for(const eventName of ['input','change'])dlg.addEventListener(eventName,event=>{
    if(event.isTrusted&&event.target.matches?.('input,select,textarea,[contenteditable=true]'))userEdited=true;
  },true);
  let exitInProgress=false;
  const clearSessionDrafts=()=>{
    if(!drafts)return;
    for(const field of [planInput,ta,planInline.view,notesInline.view,
      ...dlg.querySelectorAll('input,textarea,[contenteditable="true"]')])
      drafts.clearField(field);
  };
  const hasUnsavedChanges=()=>initialSnapshot!==null&&(userEdited||planInput.value!==initialPlan||ta.value!==initialNotes)&&snapshot()!==initialSnapshot;
  const requestClose=async()=>{
    if(exitInProgress)return;
    if(!hasUnsavedChanges()){
      clearSessionDrafts();
      dlg.close();
      return;
    }
    exitInProgress=true;
    try{
      const result=window.AppDialog?.savePrompt
        ?await window.AppDialog.savePrompt('Сохранить изменения в сессии перед закрытием?')
        :'cancel';
      if(result==='save'){saveBtn.click();return;}
      if(result==='discard'){clearSessionDrafts();dlg.close();}
    }finally{exitInProgress=false;}
  };
  cancel.onclick=requestClose;
  saveBtn.onclick=()=>{
    const youtube=normalizeYoutubeUrl(youtubeInput.value);
    if(youtube===null) return alert('Проверь ссылку: сейчас принимаются ссылки YouTube и youtu.be.');

    const api=window.DiagnostikaSessions?.moduleAware===true?window.DiagnostikaSessions:null;
    if(!api?.update)return alert('Модуль сессий ещё загружается.');

    const formatSelect=dlg.querySelector('.session-format-select');
    const formatOther=dlg.querySelector('.session-format-other');
    const changes={
      date:planned?(s.date||sessionToday()):(dateInput.value||sessionToday()),
      requestId:link.value,
      notes:ta.value,
      plan:planInput.value,
      // Discard obsolete formatting if plain text was edited afterwards.
      notesRichHtml:ta.value===notesRichBase?notesRichHtml:'',
      planRichHtml:planInput.value===planRichBase?planRichHtml:'',
      youtubeUrl:youtube
    };
    if(formatSelect){
      changes.sessionFormat=formatSelect.value;
      changes.sessionFormatOther=formatSelect.value==='other'?(formatOther?.value||'').trim():'';
    }

    const updated=api.update(s.id,changes,{
      client:c,
      source:'session-editor-save'
    });
    if(!updated)return alert('Не удалось сохранить сессию.');
    clearSessionDrafts();
    dlg.close();
  };
  actions.append(cancel,saveBtn);
  const menu=document.createElement('nav');menu.className='session-section-menu';menu.setAttribute('aria-label','Разделы сессии');
  menu.style.cssText='display:flex;flex-wrap:wrap;gap:6px;padding:8px 0;position:sticky;top:0;z-index:3;background:var(--session-menu-bg,#edf2f7)';
  const groups=new Map(),buttons=new Map();
  let activeSection=planned?'plan':'results';
  const selectSection=(key)=>{
    activeSection=key;
    for(const [id,nodes] of groups)for(const node of nodes)node.hidden=id!==key;
    for(const [id,button] of buttons){const active=id===key;button.setAttribute('aria-pressed',String(active));button.classList.toggle('primary',active);button.style.background=active?'#24578c':'';button.style.color=active?'#fff':'';}
  };
  const addSection=(key,label,nodes)=>{
    if(!groups.has(key)){
      const button=document.createElement('button');button.type='button';button.textContent=label;button.style.cssText='flex:1 1 auto;padding:8px 10px;white-space:nowrap';button.onclick=()=>selectSection(key);
      buttons.set(key,button);menu.append(button);groups.set(key,[]);
    }
    groups.get(key).push(...nodes);
    selectSection(activeSection);
  };
  wrap.append(h,plannedBanner,grid,menu,planBlock,notesLabel,notesRichRow,ta,notesInline.view,youtubeBlock,mediaBlock,localHint,actions);
  addSection('plan','План',[planBlock]);
  addSection('results','Итоги',[]);
  addSection('recommendations','Рекомендации',[]);
  addSection('review','Мои ошибки',[]);
  addSection('notes','Заметки',[notesLabel,notesRichRow,ta,notesInline.view]);
  addSection('materials','Материалы',[youtubeBlock,mediaBlock,localHint]);
  buttons.get('materials')?.addEventListener('click',()=>refreshMedia());
  addSection('ai','ИИ-помощник',[]);
  // Keep the legacy plain input hidden when the rich editor is available.
  if(richHelper)ta.classList.add('session-rich-original-input');
  dlg.sessionSections={add:addSection,select:selectSection,current:()=>activeSection};
  const sectionStyle=document.createElement('style');sectionStyle.textContent='.session-edit-card > [hidden],.session-edit-card .session-tab-panel[hidden]{display:none!important}.session-edit-card .session-rich-original-input{display:none!important}.session-edit-card .session-section-menu button{min-height:32px}.session-edit-card .session-edit-actions{position:sticky;bottom:0;z-index:2;background:var(--session-menu-bg,#edf2f7);padding-top:8px}';
  dlg.appendChild(sectionStyle);
  dlg.appendChild(wrap);document.body.appendChild(dlg);
  dlg.dataset.noBackdropClose='1';
  dlg.addEventListener('cancel',event=>{event.preventDefault();requestClose();});
  dlg.addEventListener('click',event=>{if(event.target===dlg)requestClose();});
  dlg.addEventListener('close',()=>dlg.remove());
  dlg.showModal();
  document.dispatchEvent(new CustomEvent('diagnostika:session-editor-opened',{
    detail:{client:c,session:s,number,dialog:dlg}
  }));
  window.DiagnostikaSessionPaymentEditor?.enhanceDialog?.(dlg,c,s);
  initialSnapshot=snapshot();
  initialPlan=planInput.value;initialNotes=ta.value;
}
