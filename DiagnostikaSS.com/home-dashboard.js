'use strict';

(() => {
  const diagnosisWorkspace=document.getElementById('diagnosisWorkspace');
  const header=document.querySelector('.app-header');
  if(!diagnosisWorkspace||!header||document.querySelector('.home-dashboard')) return;

  const dashboard=document.createElement('section');
  dashboard.className='home-dashboard dashboard-home-mode';
  dashboard.innerHTML=`
    <aside class="hd-sidebar hd-card">
      <div class="hd-side-title"><div id="hdClientBaseSlot" class="hd-client-base-slot"></div><span aria-hidden="true">⌕</span></div>
      <div class="hd-search"><input id="hdClientSearch" type="search" placeholder="Поиск по клиентам…" autocomplete="off"></div>
      <div class="hd-client-filters" role="group" aria-label="Фильтры клиентов">
        <button type="button" class="hd-client-filter" data-filter="new" aria-pressed="false" title="Показать новых клиентов">Новые</button>
        <button type="button" class="hd-client-filter" data-filter="upcoming" aria-pressed="false" title="Показать клиентов с ближайшей записью">Ближайшие</button>
        <button type="button" class="hd-client-filter" data-filter="unpaid" aria-pressed="false" title="Показать клиентов с неоплаченными сессиями">Не оплатил</button>
      </div>
      <div id="hdClientList" class="hd-client-list"></div>
      <div id="hdClientCount" class="hd-client-count"></div>
    </aside>

    <main class="hd-main hd-card">
      <div id="hdHomeView" class="hd-home-view" aria-label="Главная"></div>

      <div id="hdClientView" class="hd-main-inner hd-client-view">
        <section class="hd-client-profile">
          <div class="hd-client-profile-head">
            <div class="hd-client-photo-stack">
              <div class="hd-hero-icon" aria-hidden="true"></div>
              <div id="hdClientSocials" class="hd-client-socials" aria-label="Социальные сети клиента"></div>
              <div id="hdClientSpecialistSlot" class="hd-client-specialist-slot" aria-live="polite"></div>
            </div>
            <div class="hd-client-profile-copy">
              <h2 id="hdHeroTitle">Выберите клиента</h2>
              <div id="hdHeroSub" class="hd-main-sub"></div>
              <div id="hdHeroActions" class="hd-client-actions"></div>
            </div>
          </div>
          <div id="hdClientAlertSlot" class="hd-client-alert-slot" aria-live="polite"></div>
          <div id="hdSummary" class="hd-selected-summary" hidden></div>
        </section>
        <aside class="hd-client-right-rail" aria-label="Напоминание">
          <div class="hd-reminder-slot">
            <aside id="hdHeroReminder" class="hd-hero-reminder hd-notification-deck" hidden aria-live="polite" aria-label="Уведомления клиента"></aside>
          </div>
        </aside>
        <div class="hd-features">
          <div class="hd-feature"><div class="hd-feature-icon">♙</div>Храните историю<br>клиентов</div>
          <div class="hd-feature"><div class="hd-feature-icon">▥</div>Проводите<br>диагностику</div>
          <div class="hd-feature"><div class="hd-feature-icon">▤</div>Делайте заметки<br>и планируйте работу</div>
        </div>
      </div>
    </main>

    <aside class="hd-right">
      <section class="hd-widget hd-card hd-client-only hd-client-notes-widget">
        <div class="hd-widget-title"><span>▤</span><span>Заметки</span></div>
        <div id="hdOpenNotes" class="hd-note-box">Выберите клиента, чтобы открыть его заметки.</div>
      </section>

      <section class="hd-widget hd-card hd-client-only hd-client-ai-slot">
        <div class="hd-widget-title"><span>▣</span><span>Следующий шаг</span></div>
        <div class="hd-next-box"><strong>Нет запланированных задач</strong>После работы с клиентом здесь можно зафиксировать следующий шаг.<br><button id="hdPlanBtn" class="hd-plan-btn" type="button">＋ Запланировать</button></div>
      </section>
    </aside>`;
  header.insertAdjacentElement('afterend',dashboard);

  // Keep the existing client dialog trigger in the client-list sidebar on every origin.
  const clientBaseSlot=dashboard.querySelector('#hdClientBaseSlot');
  function placeClientBaseButton(){
    const button=document.getElementById('clientBaseBtn');
    if(!button||!clientBaseSlot||button.parentElement===clientBaseSlot)return;
    button.classList.remove('header-btn');
    button.classList.add('hd-client-base-btn');
    button.removeAttribute('style');
    button.textContent='Клиенты';
    clientBaseSlot.appendChild(button);
    requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
  }
  placeClientBaseButton();
  const clientButtonObserver=new MutationObserver(placeClientBaseButton);
  clientButtonObserver.observe(header,{childList:true,subtree:true});
  clientButtonObserver.observe(clientBaseSlot,{childList:true});

  const $=s=>dashboard.querySelector(s);
  const list=$('#hdClientList');
  const search=$('#hdClientSearch');
  const count=$('#hdClientCount');
  const filterButtons=[...dashboard.querySelectorAll('.hd-client-filter')];
  const homeView=$('#hdHomeView');
  const clientView=$('#hdClientView');
  const mainInner=$('.hd-main-inner');
  const heroIcon=$('.hd-hero-icon');
  const heroTitle=$('#hdHeroTitle');
  const heroSub=$('#hdHeroSub');
  const heroSocials=$('#hdClientSocials');
  const heroReminder=$('#hdHeroReminder');
  const heroActions=$('#hdHeroActions');
  const summary=$('#hdSummary');

  const clientName=c=>(window.DiagnostikaClientNames?.display(c)??(c.name||'Без имени'));
  const placeholderName=v=>{
    const s=String(v||'').trim().toLowerCase();
    return !s||['новый клиент','new client','nouveau client','neuer kunde','neuer klient','nuovo cliente'].includes(s);
  };
  const initials=name=>{
    const p=String(name||'').trim().split(/\s+/).filter(Boolean);
    if(!p.length)return 'К';
    return ((p[0]?.[0]||'')+(p[1]?.[0]||'')).toUpperCase();
  };
  const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  function formatRuDate(value,fallback='—'){
    const raw=String(value||'').trim();
    if(!raw)return fallback;
    const iso=raw.slice(0,10);
    if(/^\d{4}-\d{2}-\d{2}$/.test(iso)){
      const [year,month,day]=iso.split('-').map(Number);
      return new Intl.DateTimeFormat((window.DiagnostikaI18n?.locale||({ru:'ru-RU',en:'en-GB',fr:'fr-FR',de:'de-DE',it:'it-IT'})[localStorage.getItem('diagnostika-ui-language')]||'ru-RU'),{day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(year,month-1,day,12,0,0));
    }
    const date=new Date(raw);
    if(Number.isNaN(date.getTime()))return raw;
    return new Intl.DateTimeFormat((window.DiagnostikaI18n?.locale||({ru:'ru-RU',en:'en-GB',fr:'fr-FR',de:'de-DE',it:'it-IT'})[localStorage.getItem('diagnostika-ui-language')]||'ru-RU'),{day:'2-digit',month:'2-digit',year:'numeric'}).format(date);
  }
  const clientsApi=()=>window.DiagnostikaClients||null;
  const requestsApi=()=>window.DiagnostikaRequests||null;
  const calendarApi=()=>window.DiagnostikaCalendar?.moduleAware===true
    ? window.DiagnostikaCalendar
    : window.DiagnostikaPlatform?.services?.calendar||null;
  const allClients=()=>clientsApi()?.list?.()||[];
  const currentClient=()=>clientsApi()?.current?.()||null;
  const currentClientId=()=>clientsApi()?.currentId?.()||null;
  const CLIENT_FILTER_KEY='diagnostika-dashboard-client-filter-v1';
  const VALID_CLIENT_FILTERS=new Set(['new','upcoming','unpaid']);
  let clientFilter=(()=>{
    try{
      const saved=localStorage.getItem(CLIENT_FILTER_KEY)||'';
      return VALID_CLIENT_FILTERS.has(saved)?saved:'all';
    }catch(_){return'all';}
  })();
  let dashboardView='home';
  let notificationActiveKey='';
  let notificationFanOpen=false;

  function unavailable(message,title='Ошибка'){
    if(window.AppDialog?.alert){window.AppDialog.alert(message,title);return;}
    window.alert(message);
  }

  function paymentNumber(value){
    const n=Number(String(value??'').replace(/[\s\u00A0\u202F]/g,'').replace(',','.'));
    return Number.isFinite(n)?n:0;
  }

  function unpaidSessionCount(c){
    if(!c)return 0;
    const requests=Array.isArray(c.requests)?c.requests:[];
    const sessions=Array.isArray(c.sessions)?c.sessions:[];
    const sessionModeRequests=requests.filter(r=>r?.payment?.mode==='session');
    let unpaid=0;

    for(const r of requests){
      const p=r?.payment;
      if(!p||typeof p!=='object'||!p.mode)continue;

      if(p.mode==='session'){
        const linkedSessions=sessions.filter(s=>{
          if(s?.planned===true||String(s?.status||'')==='planned')return false;
          const linkedId=s?.payment?.requestId||s?.requestId||'';
          if(linkedId)return String(linkedId)===String(r.id);
          return sessionModeRequests.length===1;
        });
        unpaid+=linkedSessions.filter(s=>s?.payment?.paid!==true).length;
        continue;
      }

      if(p.mode==='full'||p.mode==='parts'){
        const total=Math.max(0,paymentNumber(p.total));
        if(total<=0)continue;
        const paid=(Array.isArray(p.payments)?p.payments:[])
          .reduce((sum,item)=>sum+Math.max(0,paymentNumber(item?.amount)),0);
        if(paid<total)unpaid++;
      }
    }

    return unpaid;
  }

  function sessionStartTime(session){
    const raw=String(session?.date||'').trim();
    if(!raw)return NaN;
    if(/^\d{4}-\d{2}-\d{2}$/.test(raw)){
      const [year,month,day]=raw.split('-').map(Number);
      return new Date(year,month-1,day,12,0,0,0).getTime();
    }
    const parsed=Date.parse(raw);
    return Number.isFinite(parsed)?parsed:NaN;
  }

  function isNewClient(c){
    if(!c)return false;
    const sessions=Array.isArray(c.sessions)?c.sessions:[];
    if(!sessions.length)return true;
    const now=Date.now();
    return !sessions.some(session=>{
      if(session?.planned===true||String(session?.status||'')==='planned')return false;
      const time=sessionStartTime(session);
      return Number.isFinite(time)&&time<=now;
    });
  }

  function calendarEventStartTime(event){
    const rawDate=String(event?.date||'').trim();
    if(!rawDate)return NaN;
    if(/^\d{4}-\d{2}-\d{2}$/.test(rawDate)){
      const [year,month,day]=rawDate.split('-').map(Number);
      const rawTime=String(event?.time||'').trim();
      const match=rawTime.match(/^(\d{1,2}):(\d{2})/);
      const hour=match?Number(match[1]):12;
      const minute=match?Number(match[2]):0;
      return new Date(year,month-1,day,hour,minute,0,0).getTime();
    }
    const parsed=Date.parse(rawDate);
    return Number.isFinite(parsed)?parsed:NaN;
  }

  function calendarEventsForClient(c){
    if(!c?.id)return [];
    try{
      const api=calendarApi();
      const rows=api?.forClient?.(c.id)||api?.list?.({clientId:c.id})||[];
      return Array.isArray(rows)?rows:[];
    }catch(_){return [];}
  }

  function calendarEventDone(event){
    const status=String(event?.status||'').trim().toLowerCase();
    return status==='completed'||status==='done'||Boolean(event?.completedAt);
  }

  function nextUpcomingInteraction(c){
    const now=Date.now();
    let best=null;
    for(const event of calendarEventsForClient(c)){
      if(calendarEventDone(event))continue;
      const time=calendarEventStartTime(event);
      if(!Number.isFinite(time)||time<now)continue;
      if(!best||time<best.time)best={event,time};
    }
    return best;
  }

  // Reminders are tasks, not disposable calendar beacons. Once a reminder
  // becomes due it stays pending until the specialist explicitly completes it.
  function nextPendingReminder(c){
    const now=Date.now();
    let overdue=null;
    let future=null;
    for(const event of calendarEventsForClient(c)){
      if(upcomingBeaconKind(event)!=='reminder'||calendarEventDone(event))continue;
      const time=calendarEventStartTime(event);
      if(!Number.isFinite(time))continue;
      if(time<=now){
        if(!overdue||time<overdue.time)overdue={event,time,overdue:true};
      }else if(!future||time<future.time){
        future={event,time,overdue:false};
      }
    }
    return overdue||future;
  }

  function upcomingBeaconKind(event){
    const type=String(event?.type||'').trim().toLowerCase();
    const title=String(event?.title||'').trim().toLowerCase();
    if(type==='напоминание'||title==='напоминание')return 'reminder';
    if(type==='бесплатная консультация'||title==='бесплатная консультация')return 'free-consultation';
    if(type==='диагностика'||title==='диагностика'||/^диагностика №\d+$/i.test(String(event?.title||'').trim()))return 'diagnosis';
    if(type==='сессия'||/^сессия №\d+$/i.test(String(event?.title||'').trim()))return 'session';
    return 'neutral';
  }

  function upcomingBeaconTypeLabel(event,client){
    const kind=upcomingBeaconKind(event);
    if(kind==='session')return window.DiagnostikaSessionEventLabel?.title?.(event,client)||'Сессия';
    if(kind==='diagnosis')return 'Диагностика';
    if(kind==='reminder')return 'Напоминание';
    if(kind==='free-consultation')return 'Бесплатная консультация';
    return String(event?.type||event?.title||'Запись').trim()||'Запись';
  }

  function nextInteractionTime(c){
    return nextUpcomingInteraction(c)?.time??Number.POSITIVE_INFINITY;
  }

  function hasUpcomingInteraction(c,days=7){
    const next=nextUpcomingInteraction(c);
    return !!next&&next.time<Date.now()+days*24*60*60*1000;
  }

  // Urgency uses the specialist's local calendar dates, not a rolling
  // 48-hour interval: future sessions today or tomorrow are red.
  function isUrgentSessionTime(time,now=Date.now()){
    if(!Number.isFinite(time)||time<now)return false;
    const today=new Date(now);
    const afterTomorrow=new Date(today.getFullYear(),today.getMonth(),today.getDate()+2);
    return time<afterTomorrow.getTime();
  }

  // Local-calendar labels remain correct when the user leaves the site open
  // across midnight. Parse ISO dates without UTC timezone day shifts.
  function sessionBeaconDay(rawDate,now=new Date()){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(String(rawDate||'')))return null;
    const [year,month,day]=rawDate.split('-').map(Number);
    const date=new Date(year,month-1,day);
    if(date.getFullYear()!==year||date.getMonth()!==month-1||date.getDate()!==day)return null;
    const days=Math.round((Date.UTC(year,month-1,day)-
      Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()))/86400000);
    const weekday=new Intl.DateTimeFormat((window.DiagnostikaI18n?.locale||({ru:'ru-RU',en:'en-GB',fr:'fr-FR',de:'de-DE',it:'it-IT'})[localStorage.getItem('diagnostika-ui-language')]||'ru-RU'),{weekday:'long'}).format(date);
    const dateText=String(day).padStart(2,'0')+'.'+String(month).padStart(2,'0')+'.'+year;
    const relative=days===0?'Сегодня':days===1?'Завтра':weekday.charAt(0).toUpperCase()+weekday.slice(1);
    return {relative,weekday,dateText,days};
  }

  function upcomingInteractionLabel(upcoming,client){
    if(!upcoming?.event)return '';
    const event=upcoming.event;
    const rawDate=String(event.date||'').trim();
    let dateText=rawDate||'Дата не указана';
    if(/^\d{4}-\d{2}-\d{2}$/.test(rawDate)){
      const [year,month,day]=rawDate.split('-').map(Number);
      dateText=formatRuDate(rawDate,'Дата не указана');
    }
    const rawTime=String(event.time||'').trim();
    const timeMatch=rawTime.match(/^(\d{1,2}):(\d{2})/);
    const timeText=timeMatch?`${pad2(timeMatch[1])}:${pad2(timeMatch[2])}`:'время не указано';
    return `${upcomingBeaconTypeLabel(event,client)} • ${dateText} • ${timeText}`;
  }

  function calendarEventDateLabel(event){
    const rawDate=String(event?.date||'').trim();
    let dateText=rawDate||'Дата не указана';
    if(/^\d{4}-\d{2}-\d{2}$/.test(rawDate)){
      const [year,month,day]=rawDate.split('-').map(Number);
      dateText=formatRuDate(rawDate,'Дата не указана');
    }
    const rawTime=String(event?.time||'').trim();
    const timeMatch=rawTime.match(/^(\d{1,2}):(\d{2})/);
    const timeText=timeMatch?`${pad2(timeMatch[1])}:${pad2(timeMatch[2])}`:'время не указано';
    return `${dateText} • ${timeText}`;
  }

  function completeReminder(event){
    if(!event?.id)return false;
    const updated=calendarApi()?.update?.(
      event.id,
      {
        status:'completed',
        completedAt:new Date().toISOString()
      },
      {source:'dashboard-reminder-complete'}
    );
    if(!updated){
      unavailable('Не удалось отметить напоминание выполненным.','Напоминание');
      return false;
    }
    return true;
  }

  function openReminderCalendar(event){
    const ui=window.DiagnostikaCalendarUI;
    if(event?.id&&typeof ui?.openEvent==='function')return ui.openEvent(event.id,{mode:'client'});
    if(typeof ui?.open==='function')return ui.open({mode:'client',eventId:event?.id||''});
    const button=document.getElementById('ccCalendarBtn');
    if(button){button.click();return true;}
    unavailable('Календарь не загрузился. Обновите страницу.','Календарь');
    return false;
  }

  let reminderSnoozeDialog=null;
  let reminderSnoozeEventId='';

  function localIsoDate(date){
    return `${date.getFullYear()}-${pad2(date.getMonth()+1)}-${pad2(date.getDate())}`;
  }

  function reminderSnoozeDefaults(event){
    const eventTime=calendarEventStartTime(event);
    const now=Date.now();
    if(Number.isFinite(eventTime)&&eventTime>now){
      return {
        date:String(event?.date||'').slice(0,10),
        time:String(event?.time||'').slice(0,5)||'09:00'
      };
    }
    const d=new Date(now+60*60*1000);
    d.setMinutes(Math.ceil(d.getMinutes()/5)*5,0,0);
    return {
      date:localIsoDate(d),
      time:`${pad2(d.getHours())}:${pad2(d.getMinutes())}`
    };
  }

  function ensureReminderSnoozeDialog(){
    if(reminderSnoozeDialog?.isConnected)return reminderSnoozeDialog;

    const dialog=document.createElement('dialog');
    dialog.className='hd-reminder-snooze-dialog';
    dialog.innerHTML=`
      <form method="dialog" class="hd-reminder-snooze-card">
        <div class="hd-reminder-snooze-head">
          <div>
            <div class="hd-reminder-snooze-title">Перенести напоминание</div>
            <div class="hd-reminder-snooze-sub">Выбери новую дату и время.</div>
          </div>
          <button type="button" class="hd-reminder-snooze-close" aria-label="Закрыть">×</button>
        </div>
        <div class="hd-reminder-snooze-note"></div>
        <div class="hd-reminder-snooze-fields">
          <label>Дата<input class="hd-reminder-snooze-date" type="date" required></label>
          <label>Время<input class="hd-reminder-snooze-time" type="time" required></label>
        </div>
        <div class="hd-reminder-snooze-actions">
          <button type="button" class="hd-reminder-snooze-cancel">Отмена</button>
          <button type="button" class="hd-reminder-snooze-save">Сохранить</button>
        </div>
      </form>`;

    document.body.appendChild(dialog);
    const close=()=>{if(dialog.open)dialog.close();};
    dialog.querySelector('.hd-reminder-snooze-close').onclick=close;
    dialog.querySelector('.hd-reminder-snooze-cancel').onclick=close;
    dialog.addEventListener('click',e=>{if(e.target===dialog)close();});
    dialog.addEventListener('cancel',e=>{e.preventDefault();close();});

    dialog.querySelector('.hd-reminder-snooze-save').onclick=()=>{
      const date=dialog.querySelector('.hd-reminder-snooze-date').value;
      const time=dialog.querySelector('.hd-reminder-snooze-time').value;
      if(!date||!time)return;

      const updated=calendarApi()?.update?.(
        reminderSnoozeEventId,
        {
          date,
          time,
          status:'pending',
          completedAt:null
        },
        {source:'dashboard-reminder-snooze'}
      );

      if(!updated){
        unavailable('Не удалось перенести напоминание.','Напоминание');
        return;
      }
      close();
      refresh();
    };

    reminderSnoozeDialog=dialog;
    return dialog;
  }

  function openReminderSnooze(event){
    if(!event?.id)return false;
    const dialog=ensureReminderSnoozeDialog();
    reminderSnoozeEventId=String(event.id);
    const defaults=reminderSnoozeDefaults(event);
    dialog.querySelector('.hd-reminder-snooze-note').textContent=String(event?.note||'').trim()||'Напоминание';
    const date=dialog.querySelector('.hd-reminder-snooze-date');
    const time=dialog.querySelector('.hd-reminder-snooze-time');
    date.min=localIsoDate(new Date());
    date.value=defaults.date;
    time.value=defaults.time;
    if(!dialog.open)dialog.showModal();
    setTimeout(()=>date.focus(),0);
    return true;
  }

  function plannedSessionStartTime(session){
    const rawDate=String(session?.date||'').trim().slice(0,10);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(rawDate))return NaN;
    const [year,month,day]=rawDate.split('-').map(Number);
    const match=String(session?.scheduledTime||'').trim().match(/^(\d{1,2}):(\d{2})/);
    return new Date(year,month-1,day,match?Number(match[1]):23,match?Number(match[2]):59,match?0:59,match?0:999).getTime();
  }

  function sessionAppointmentLabel(session){
    const raw=String(session?.appointmentType||session?.calendarTitle||'').trim();
    return raw||'Сессия';
  }

  function notificationRecordTypeKey(session){
    const label=sessionAppointmentLabel(session).toLocaleLowerCase('ru-RU').replace(/\s+/g,' ').trim();
    if(/^сессия(?:\s*№\s*\d+)?$/.test(label))return 'session';
    if(label.includes('диагност'))return 'diagnosis';
    if(label.includes('консультац'))return 'consultation';
    if(label.includes('созвон'))return 'call';
    return label||'session';
  }

  function sessionOrdinalMap(c){
    const rows=[...(c?.sessions||[])].sort((a,b)=>{
      const ta=plannedSessionStartTime(a);
      const tb=plannedSessionStartTime(b);
      if(Number.isFinite(ta)&&Number.isFinite(tb)&&ta!==tb)return ta-tb;
      return String(a?.createdAt||a?.date||'').localeCompare(String(b?.createdAt||b?.date||''));
    });
    const map=new Map();
    const counters=new Map();
    rows.forEach(session=>{
      const key=notificationRecordTypeKey(session);
      const number=(counters.get(key)||0)+1;
      counters.set(key,number);
      map.set(String(session?.id||''),number);
    });
    return map;
  }

  function notificationKindFromLabel(label){
    const lower=String(label||'').toLocaleLowerCase('ru-RU').replace(/\s+/g,' ').trim();
    if(lower.includes('диагност'))return 'diagnosis';
    if(/^сессия(?:\s*№\s*\d+)?$/.test(lower)||lower.includes('сесс'))return 'session';
    if(lower.includes('консультац'))return 'consultation';
    if(lower.includes('созвон'))return 'call';
    return 'appointment';
  }

  function notificationKindMeta(kind){
    const map={
      reminder:{label:'Напоминание',short:'Н',badge:'НАПОМИНАНИЕ'},
      session:{label:'Сессия',short:'С',badge:'СЕССИЯ'},
      diagnosis:{label:'Диагностика',short:'Д',badge:'ДИАГНОСТИКА'},
      consultation:{label:'Консультация',short:'К',badge:'КОНСУЛЬТАЦИЯ'},
      call:{label:'Созвон',short:'З',badge:'СОЗВОН'},
      appointment:{label:'Запись',short:'З',badge:'ЗАПИСЬ'}
    };
    return map[kind]||map.appointment;
  }

  function clientNotificationItems(c){
    if(!c)return[];
    const now=Date.now();
    const items=[];

    for(const event of calendarEventsForClient(c)){
      if(upcomingBeaconKind(event)!=='reminder'||calendarEventDone(event))continue;
      const time=calendarEventStartTime(event);
      if(!Number.isFinite(time))continue;
      items.push({
        key:'reminder:'+String(event.id),
        kind:'reminder',
        overdue:time<=now,
        time,
        event,
        title:'Напоминание',
        when:calendarEventDateLabel(event),
        text:String(event?.note||'').trim()||'Напомнить клиенту связаться и согласовать следующую запись.'
      });
    }

    const ordinals=sessionOrdinalMap(c);
    for(const session of (c.sessions||[])){
      const planned=session?.planned===true||String(session?.status||'')==='planned';
      if(!planned)continue;
      const time=plannedSessionStartTime(session);
      if(!Number.isFinite(time))continue;
      const label=sessionAppointmentLabel(session);
      const kind=notificationKindFromLabel(label);
      const request=(c.requests||[]).find(r=>String(r?.id||'')===String(session?.requestId||''));
      const number=ordinals.get(String(session?.id||''))||1;
      items.push({
        key:'session:'+String(session.id),
        kind,
        overdue:time<now,
        time,
        session,
        number,
        title:`${label} №${number}`,
        when:calendarEventDateLabel({date:session.date,time:session.scheduledTime}),
        text:String(request?.title||session?.calendarTitle||'').trim()
      });
    }

    // Calendar appointments may exist before a request or planned session is created.
    // Keep them visible without creating a session just to show a notification.
    for(const event of calendarEventsForClient(c)){
      if(calendarEventDone(event)||/^(cancelled|canceled|отменено|отменена)$/i.test(String(event?.status||'').trim()))continue;
      const beacon=upcomingBeaconKind(event);
      if(beacon==='reminder')continue;
      const label=String(event.type||event.title||'Запись').trim();
      const kind=beacon==='diagnosis'?'diagnosis':beacon==='session'?'session':beacon==='free-consultation'?'consultation':notificationKindFromLabel(label);
      const eventId=String(event.id||'');
      if(!eventId)continue;
      const linked=(c.sessions||[]).find(session=>
        (event.sessionId&&String(session.id)===String(event.sessionId))||
        String(session.calendarEventId||'')===eventId);
      if(linked)continue;
      const time=calendarEventStartTime(event);
      if(!Number.isFinite(time))continue;
      items.push({
        key:'calendar:'+eventId,kind,overdue:time<now,time,event,
        title:String(event.title||label),when:calendarEventDateLabel(event),
        text:String(event.note||event.requestTitle||'').trim()
      });
    }

    return items.sort((a,b)=>{
      if(a.overdue!==b.overdue)return a.overdue?-1:1;
      if(a.time!==b.time)return a.time-b.time;
      return a.title.localeCompare(b.title,'ru');
    });
  }

  function notificationGroups(items){
    const order=['reminder','session','diagnosis','consultation','call','appointment'];
    const map=new Map();
    for(const item of items){
      if(!map.has(item.kind))map.set(item.kind,[]);
      map.get(item.kind).push(item);
    }
    return [...map.entries()]
      .sort((a,b)=>{
        const ai=order.indexOf(a[0]),bi=order.indexOf(b[0]);
        return (ai<0?99:ai)-(bi<0?99:bi);
      })
      .map(([kind,rows])=>({kind,items:rows}));
  }

  function activateNotification(key){
    notificationActiveKey=String(key||'');
    notificationFanOpen=false;
    renderHeroReminder(currentClient());
  }

  function sessionNotificationAction(method,sessionId){
    const api=window.DiagnostikaDashboardSessions;
    if(!api||typeof api[method]!=='function'){
      unavailable('Действие с записью ещё не загрузилось. Обновите страницу.','Запись');
      return false;
    }
    notificationFanOpen=false;
    return api[method](sessionId);
  }

  function buildGroupPager(item,group){
    if(!group||group.items.length<2)return null;
    const wrap=document.createElement('div');wrap.className='hd-notification-group-nav';
    const current=Math.max(0,group.items.findIndex(x=>x.key===item.key));
    const prev=document.createElement('button');prev.type='button';prev.className='hd-notification-group-prev';prev.textContent='‹';prev.title='Предыдущее';
    const pos=document.createElement('span');pos.className='hd-notification-group-pos';pos.textContent=`${current+1} / ${group.items.length}`;
    const next=document.createElement('button');next.type='button';next.className='hd-notification-group-next';next.textContent='›';next.title='Следующее';
    prev.onclick=e=>{e.stopPropagation();activateNotification(group.items[(current-1+group.items.length)%group.items.length].key);};
    next.onclick=e=>{e.stopPropagation();activateNotification(group.items[(current+1)%group.items.length].key);};
    wrap.append(prev,pos,next);
    return wrap;
  }

  function buildReminderNotificationCard(item,group){
    const event=item.event;
    const card=document.createElement('article');
    card.className='hd-notification-card is-reminder'+(item.overdue?' is-overdue':'');
    card.dataset.notificationKey=item.key;

    const head=document.createElement('div');head.className='hd-hero-reminder-head hd-notification-head';
    const badge=document.createElement('span');badge.className='hd-hero-reminder-badge';badge.textContent=item.overdue?'НАПОМИНАНИЕ · ПРОСРОЧЕНО':'НАПОМИНАНИЕ';
    head.append(badge);
    const pager=buildGroupPager(item,group);if(pager)head.append(pager);

    const when=document.createElement('div');when.className='hd-hero-reminder-when';when.textContent=item.when;
    const text=document.createElement('div');text.className='hd-hero-reminder-text';text.textContent=item.text;
    const actions=document.createElement('div');actions.className='hd-hero-reminder-actions hd-notification-actions';

    const snooze=document.createElement('button');snooze.type='button';snooze.className='hd-hero-reminder-snooze hd-notification-move hd-notification-icon-btn';snooze.setAttribute('aria-label','Перенести');snooze.title='Перенести';snooze.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14" rx="2"/><path d="M8 3.5v4M16 3.5v4M4 9.5h16M8 13h2M12 13h2M16 13h1M8 16h2M12 16h2"/></svg>';snooze.onclick=e=>{e.stopPropagation();notificationFanOpen=false;openReminderSnooze(event);};
    const done=document.createElement('button');done.type='button';done.className='hd-hero-reminder-done hd-notification-complete hd-notification-icon-btn';done.setAttribute('aria-label','Выполнено');done.title='Выполнено';done.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 9.2 17 19 7"/></svg>';done.onclick=e=>{e.stopPropagation();done.disabled=true;notificationFanOpen=false;if(!completeReminder(event))done.disabled=false;};
    actions.append(snooze,done);
    card.append(head,when,text,actions);
    return card;
  }

  function buildSessionNotificationCard(item,group){
    const session=item.session;
    const card=document.createElement('article');
    card.className=`hd-notification-card is-${item.kind}${item.overdue?' is-overdue':''}`;
    card.dataset.notificationKey=item.key;

    const head=document.createElement('div');head.className='hd-notification-head';
    const badge=document.createElement('span');badge.className='hd-notification-badge';
    const meta=notificationKindMeta(item.kind);
    badge.textContent=item.overdue?`${meta.badge} · ПРОСРОЧЕНО`:meta.badge;
    head.append(badge);
    const pager=buildGroupPager(item,group);if(pager)head.append(pager);

    const title=document.createElement('div');title.className='hd-notification-title';title.textContent=item.title;
    const when=document.createElement('div');when.className='hd-notification-when';when.textContent=item.when;
    const text=document.createElement('div');text.className='hd-notification-text';text.textContent=item.text||'Запланированная запись клиента.';
    const actions=document.createElement('div');actions.className='hd-notification-actions';

    const done=document.createElement('button');done.type='button';done.className='hd-notification-complete hd-notification-icon-btn';done.setAttribute('aria-label','Проведено');done.title='Проведено';done.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 9.2 17 19 7"/></svg>';done.onclick=e=>{e.stopPropagation();sessionNotificationAction('completePlanned',session.id);};
    const move=document.createElement('button');move.type='button';move.className='hd-notification-move hd-notification-icon-btn';move.setAttribute('aria-label','Перенести');move.title='Перенести';move.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14" rx="2"/><path d="M8 3.5v4M16 3.5v4M4 9.5h16M8 13h2M12 13h2M16 13h1M8 16h2M12 16h2"/></svg>';move.onclick=e=>{e.stopPropagation();sessionNotificationAction('reschedulePlanned',session.id);};
    const remove=document.createElement('button');remove.type='button';remove.className='hd-notification-delete hd-notification-icon-btn';remove.setAttribute('aria-label','Удалить');remove.title='Удалить';remove.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4.5h6V7M7 7l1 13h8l1-13M10 10.5v6M14 10.5v6"/></svg>';remove.onclick=e=>{e.stopPropagation();sessionNotificationAction('deletePlanned',session.id);};
    if(session)actions.append(done,move,remove);
    else{
      // An unlinked appointment is a calendar record, not a therapy session.
      // Open its original editor rather than acting on a nonexistent session.
      move.setAttribute('aria-label','Открыть в календаре');
      move.title='Открыть в календаре';
      move.onclick=e=>{e.stopPropagation();openReminderCalendar(item.event);};
      actions.append(move);
    }
    card.append(head,title,when,text,actions);
    return card;
  }

  function renderHeroReminder(c){
    if(!heroReminder)return;
    heroReminder.hidden=true;
    heroReminder.classList.remove('is-overdue','is-fanned');
    heroReminder.replaceChildren();
    if(!c)return;

    const items=clientNotificationItems(c);
    if(!items.length){
      notificationActiveKey='';
      notificationFanOpen=false;
      return;
    }

    if(!items.some(item=>item.key===notificationActiveKey))notificationActiveKey=items[0].key;
    const active=items.find(item=>item.key===notificationActiveKey)||items[0];
    const groups=notificationGroups(items);
    const activeGroup=groups.find(group=>group.kind===active.kind)||groups[0];

    heroReminder.classList.toggle('is-overdue',Boolean(active.overdue));
    heroReminder.style.setProperty('--notification-count',String(items.length));
    heroReminder.style.height='138px';

    const rail=document.createElement('div');rail.className='hd-notification-tab-rail';
    for(const group of groups){
      const meta=notificationKindMeta(group.kind);
      const tab=document.createElement('button');
      tab.type='button';
      tab.className=`hd-notification-type-tab is-${group.kind}${group.kind===active.kind?' is-active':''}`;
      tab.setAttribute('aria-label',`${meta.label}: ${group.items.length}`);
      tab.title=group.items.length>1?`${meta.label}: ${group.items.length}`:meta.label;
      const mark=document.createElement('span');mark.className='hd-notification-type-mark';mark.textContent=meta.short;
      tab.append(mark);
      if(group.items.length>1){
        const count=document.createElement('span');count.className='hd-notification-type-count';count.textContent=String(group.items.length);tab.append(count);
      }
      tab.onclick=e=>{e.stopPropagation();activateNotification(group.items[0].key);};
      rail.append(tab);
    }

    const card=active.kind==='reminder'?buildReminderNotificationCard(active,activeGroup):buildSessionNotificationCard(active,activeGroup);
    card.classList.add('is-active');

    heroReminder.append(rail,card);
    heroReminder.hidden=false;
  }

  function pad2(value){return String(value??'').padStart(2,'0');}

  function syncDashboardView(){
    const homeMode=dashboardView==='home';
    dashboard.classList.toggle('dashboard-home-mode',homeMode);
    dashboard.classList.toggle('dashboard-client-mode',!homeMode);
    homeView.hidden=!homeMode;
    clientView.hidden=homeMode;
  }

  function showHome(){
    dashboardView='home';
    const shell=window.DiagnostikaPlatform?.shell;
    if(shell?.currentMode?.()==='diagnosis'){
      shell.setMode?.('card');
      shell.renderMode?.();
    }
    closeClientMenu();
    refresh();
    setTimeout(()=>window.DiagnostikaClientAIChat?.refresh?.(),0);
    document.dispatchEvent(new CustomEvent('diagnostika:dashboard-home-opened'));
    return true;
  }

  function renderHeroVisual(c){
    heroIcon.innerHTML='';
    heroIcon.classList.remove('has-photo');
    if(c?.photoData){
      const img=document.createElement('img');
      img.className='hd-hero-photo';
      img.src=c.photoData;
      img.alt=c.name?`Фото ${c.name}`:'Фото клиента';
      heroIcon.appendChild(img);
      heroIcon.classList.add('has-photo');
      return;
    }
    heroIcon.innerHTML='<div class="hd-hero-cloud"></div><div class="hd-folder"></div><div class="hd-person"></div>';
  }

  function socialHref(kind,value){
    const raw=String(value||'').trim();
    if(!raw)return'';
    if(/^https?:\/\//i.test(raw))return raw;
    const clean=raw.replace(/^@/,'').replace(/^\/+|\/+$/g,'');
    if(kind==='vk')return 'https://vk.com/'+clean.replace(/^vk\.com\//i,'');
    if(kind==='telegram')return 'https://t.me/'+clean.replace(/^(?:t\.me|telegram\.me)\//i,'');
    if(kind==='max')return 'https://max.ru/'+clean.replace(/^max\.ru\//i,'');
    return raw;
  }

  function socialIcon(kind){
    if(kind==='vk')return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="1" width="22" height="22" rx="6" fill="#2787F5"/><text x="12" y="15.2" text-anchor="middle" font-size="8.7" font-weight="900" font-family="Arial,sans-serif" fill="#fff">VK</text></svg>';
    if(kind==='telegram')return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#2AABEE"/><path d="M5.2 11.6 18.4 6.5c.61-.22 1.15.15.95.99l-2.25 10.6c-.17.75-.61.93-1.24.58l-3.43-2.53-1.65 1.59c-.18.18-.34.34-.69.34l.25-3.49 6.35-5.73c.28-.25-.06-.38-.43-.14l-7.85 4.94-3.38-1.06c-.73-.23-.75-.73.16-1.08Z" fill="#fff"/></svg>';
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="maxg" x1="3" y1="3" x2="21" y2="21"><stop stop-color="#24C7C8"/><stop offset=".55" stop-color="#3478F6"/><stop offset="1" stop-color="#7B61FF"/></linearGradient></defs><rect x="1" y="1" width="22" height="22" rx="7" fill="url(#maxg)"/><path d="M6.4 16.6V7.6l5.6 4.8 5.6-4.8v9" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  function renderHeroSocials(c){
    if(!heroSocials)return;
    heroSocials.innerHTML='';
    const items=[
      ['vk','VK',c?.vk],
      ['max','MAX',c?.max],
      ['telegram','Telegram',c?.telegram]
    ];
    items.forEach(([kind,label,value])=>{
      const href=socialHref(kind,value);
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='hd-social-btn is-'+kind;
      btn.innerHTML=socialIcon(kind);
      btn.title=href?label+': открыть':' '+label+': не указан';
      btn.setAttribute('aria-label',href?label+': открыть':label+': не указан');
      btn.disabled=!href;
      if(href)btn.onclick=()=>window.open(href,'_blank','noopener,noreferrer');
      heroSocials.appendChild(btn);
    });
  }

  function clientMeta(c){
    const parts=[];
    if(c.city)parts.push(c.city);
    let age='';
    try{age=typeof calcAge==='function'?calcAge(c):(c.age||'');}catch(_){age=c.age||'';}
    if(age)parts.push(`${age} ${Number(age)%10===1&&Number(age)%100!==11?'год':([2,3,4].includes(Number(age)%10)&&![12,13,14].includes(Number(age)%100)?'года':'лет')}`);
    return parts.join(' • ')||'Данные не заполнены';
  }

  function selectClient(id){
    if(!id)return;
    const previousView=dashboardView;
    dashboardView='client';
    syncDashboardView();
    if(clientsApi()?.select?.(id,{source:'home-dashboard-open-client'})){
      refresh();
      setTimeout(()=>window.DiagnostikaClientAIChat?.refresh?.(),0);
      setTimeout(()=>window.DiagnostikaClientAIChat?.refresh?.(),90);
      document.dispatchEvent(new Event('diagnostika:mobile-client-opened'));
      return;
    }
    dashboardView=previousView;
    syncDashboardView();
    unavailable('Модуль выбора клиента не загрузился. Обновите страницу.','Клиенты');
  }

  function openCard(){
    if(window.DiagnostikaClientCard?.openExisting){window.DiagnostikaClientCard.openExisting();return;}
    unavailable('Модуль карточки клиента не загрузился. Обновите страницу.','Карточка клиента');
  }

  function addClient(){
    if(window.DiagnostikaClientCard?.openNew){window.DiagnostikaClientCard.openNew();return;}
    unavailable('Модуль создания клиента не загрузился. Обновите страницу.','Новый клиент');
  }

  function openClientDatabase(){
    if(clientsApi()?.openDatabase?.())return;
    unavailable('Модуль базы клиентов не загрузился. Обновите страницу.','База клиентов');
  }

  function openDiagnosis(){
    if(window.DiagnostikaDiagnosis?.open){window.DiagnostikaDiagnosis.open();return;}
    unavailable('Модуль диагностики не загрузился. Обновите страницу.','Диагностика');
  }

  function openPayment(){
    if(window.DiagnostikaPayments?.open){window.DiagnostikaPayments.open();return;}
    unavailable('Модуль оплаты не загрузился. Обновите страницу.','Оплата');
  }

  function openQuickNotes(){
    if(window.DiagnostikaQuickNotes?.open){window.DiagnostikaQuickNotes.open();return;}
    document.dispatchEvent(new CustomEvent('diagnostika:quick-notes-open'));
  }

  let clientMenu=null;
  let clientMenuButton=null;
  let upcomingTooltip=null;

  function ensureUpcomingTooltip(){
    if(upcomingTooltip)return upcomingTooltip;
    upcomingTooltip=document.createElement('div');
    upcomingTooltip.className='hd-upcoming-tooltip';
    upcomingTooltip.hidden=true;
    upcomingTooltip.setAttribute('role','tooltip');
    document.body.appendChild(upcomingTooltip);
    return upcomingTooltip;
  }

  function hideUpcomingTooltip(){
    if(upcomingTooltip)upcomingTooltip.hidden=true;
  }

  function showUpcomingTooltip(dot){
    const text=dot?.dataset?.tooltip||'';
    if(!text)return;
    const tooltip=ensureUpcomingTooltip();
    const kind=dot?.dataset?.kind||'neutral';
    tooltip.className=`hd-upcoming-tooltip is-${kind}${dot.classList.contains('is-urgent')?' is-urgent':''}`;
    const dateInfo=kind==='session'?sessionBeaconDay(dot.dataset.date):null;
    if(dateInfo){
      // Compact, readable information hierarchy: exact session number,
      // relative day, date and prominent start time in one unobtrusive card.
      const header=document.createElement('div');
      header.className='hd-beacon-tooltip-header';
      const title=document.createElement('strong');
      title.className='hd-beacon-tooltip-title';
      title.textContent=dot.dataset.sessionTitle||'Сессия';
      const day=document.createElement('span');
      day.className='hd-beacon-tooltip-day';
      day.textContent=dateInfo.relative;
      header.append(title,day);
      const bottom=document.createElement('div');
      bottom.className='hd-beacon-tooltip-bottom';
      const date=document.createElement('span');
      date.className='hd-beacon-tooltip-date-detail';
      const weekday=dateInfo.weekday.charAt(0).toUpperCase()+dateInfo.weekday.slice(1);
      date.textContent=weekday+', '+dateInfo.dateText;
      const time=document.createElement('strong');
      time.className='hd-beacon-tooltip-time';
      const rawTime=String(dot.dataset.time||'');
      const matched=rawTime.match(/^(\d{1,2}):(\d{2})/);
      time.textContent=matched?String(matched[1]).padStart(2,'0')+':'+matched[2]:'—';
      bottom.append(date,time);
      tooltip.replaceChildren(header,bottom);
      dot.setAttribute('aria-label',title.textContent+': '+dateInfo.relative+', '+dateInfo.dateText+', '+time.textContent);
    }else{
      tooltip.textContent=text;
    }
    tooltip.hidden=false;
    const rect=dot.getBoundingClientRect();
    const box=tooltip.getBoundingClientRect();
    let left=rect.left-box.width-10;
    if(left<8)left=rect.right+10;
    left=Math.max(8,Math.min(window.innerWidth-box.width-8,left));
    let top=rect.top+(rect.height-box.height)/2;
    top=Math.max(8,Math.min(window.innerHeight-box.height-8,top));
    tooltip.style.left=Math.round(left)+'px';
    tooltip.style.top=Math.round(top)+'px';
  }

  function bindUpcomingTooltip(dot){
    if(!dot)return;
    dot.addEventListener('mouseenter',()=>showUpcomingTooltip(dot));
    dot.addEventListener('mouseleave',hideUpcomingTooltip);
    dot.addEventListener('focus',()=>showUpcomingTooltip(dot));
    dot.addEventListener('blur',hideUpcomingTooltip);
  }

  function closeClientMenu(){
    if(clientMenu)clientMenu.hidden=true;
    if(clientMenuButton)clientMenuButton.setAttribute('aria-expanded','false');
    clientMenuButton=null;
  }

  function ensureClientMenu(){
    if(clientMenu)return clientMenu;
    clientMenu=document.createElement('div');
    clientMenu.className='hd-client-menu';
    clientMenu.hidden=true;
    clientMenu.setAttribute('role','menu');
    document.body.appendChild(clientMenu);
    return clientMenu;
  }

  function placeClientMenu(button){
    if(!clientMenu||!button)return;
    const rect=button.getBoundingClientRect();
    const width=clientMenu.offsetWidth||210;
    const left=Math.max(8,Math.min(window.innerWidth-width-8,rect.right-width));
    const top=Math.min(window.innerHeight-(clientMenu.offsetHeight||48)-8,rect.bottom+6);
    clientMenu.style.left=`${left}px`;
    clientMenu.style.top=`${Math.max(8,top)}px`;
  }

  function openClientMenu(c,button){
    const api=clientsApi();
    if(!api?.pin||!api?.unpin||!api?.isPinned){
      unavailable('Модуль закрепления клиентов не загрузился. Обновите страницу.','Клиенты');
      return;
    }

    const menu=ensureClientMenu();
    const pinned=api.isPinned(c.id);
    closeClientMenu();
    clientMenuButton=button;
    button.setAttribute('aria-expanded','true');
    menu.innerHTML=`<button type="button" class="hd-client-menu-item" role="menuitem"><span class="hd-client-menu-icon">📌</span><span>${pinned?'Открепить клиента':'Закрепить клиента'}</span></button>`;
    menu.hidden=false;
    placeClientMenu(button);

    menu.querySelector('.hd-client-menu-item').onclick=e=>{
      e.stopPropagation();
      const result=pinned
        ? api.unpin(c.id,{source:'home-dashboard-unpin'})
        : api.pin(c.id,{source:'home-dashboard-pin'});
      closeClientMenu();
      if(!result?.ok){
        if(result?.reason==='limit'){
          unavailable(`Можно закрепить не больше ${result.limit||10} клиентов. Сначала открепите одного из уже закреплённых.`,'Закрепление клиентов');
        }else{
          unavailable('Не удалось изменить закрепление клиента.','Закрепление клиентов');
        }
        return;
      }
      renderClients();
    };
  }

  function matchesClientFilter(c){
    if(clientFilter==='new')return isNewClient(c);
    if(clientFilter==='upcoming')return hasUpcomingInteraction(c,7);
    if(clientFilter==='unpaid')return unpaidSessionCount(c)>0;
    return true;
  }

  function syncClientFilterButtons(){
    for(const button of filterButtons){
      const active=button.dataset.filter===clientFilter;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',active?'true':'false');
    }
  }

  function setClientFilter(next){
    clientFilter=clientFilter===next?'all':next;
    try{
      if(clientFilter==='all')localStorage.removeItem(CLIENT_FILTER_KEY);
      else localStorage.setItem(CLIENT_FILTER_KEY,clientFilter);
    }catch(_){}
    syncClientFilterButtons();
    renderClients();
  }

  function renderClients(){
    const q=(search.value||'').trim().toLowerCase();
    const all=allClients();
    const activeId=currentClientId();
    const pinOrder=clientsApi()?.pinnedIds?.()||[];
    const pinRank=new Map(pinOrder.map((id,index)=>[String(id),index]));
    const clients=all
      .map((c,index)=>{
        const id=String(c.id);
        const pinned=pinRank.has(id);
        return {
          c,
          index,
          pinned,
          pinRank:pinned?pinRank.get(id):Number.POSITIVE_INFINITY,
          nextAt:nextInteractionTime(c)
        };
      })
      .filter(({c})=>{
        if(!matchesClientFilter(c))return false;
        if(!q)return true;
        return [clientName(c),c.name,c.city,c.phone,c.email].some(v=>String(v||'').toLowerCase().includes(q));
      })
      .sort((a,b)=>{
        if(a.pinned!==b.pinned)return a.pinned?-1:1;
        if(a.nextAt!==b.nextAt)return a.nextAt-b.nextAt;
        if(a.pinned&&a.pinRank!==b.pinRank)return a.pinRank-b.pinRank;
        return a.index-b.index;
      })
      .map(({c})=>c);
    list.innerHTML='';
    if(!clients.length) list.innerHTML='<div class="hd-empty-list">Ничего не найдено</div>';
    clients.forEach(c=>{
      const row=document.createElement('div');
      row.className='hd-client-row'+(dashboardView==='client'&&String(c.id)===String(activeId)?' active':'');
      row.dataset.id=c.id;
      const avatar=c.photoData?`<div class="hd-avatar"><img src="${esc(c.photoData)}" alt=""></div>`:`<div class="hd-avatar">${esc(initials(clientName(c)))}</div>`;
      const unpaid=unpaidSessionCount(c);
      const flag=unpaid?`<span class="hd-unpaid-flag" aria-label="Есть неоплаченные сессии" title="Есть неоплаченные сессии">⚑</span>`:'';
      const newClient=isNewClient(c);
      const upcomingInfo=nextUpcomingInteraction(c);
      const upcoming=!!upcomingInfo&&upcomingInfo.time<Date.now()+7*24*60*60*1000;
      const upcomingText=upcoming?upcomingInteractionLabel(upcomingInfo,c):'';
      const upcomingKind=upcoming?upcomingBeaconKind(upcomingInfo.event):'neutral';
      const urgentSession=upcomingKind==='session'&&isUrgentSessionTime(upcomingInfo.time);
      const upcomingDot=upcoming?`<span class="hd-upcoming-session-dot is-${upcomingKind}${urgentSession?' is-urgent':''}" tabindex="0" aria-label="Ближайшая запись: ${esc(upcomingText)}" data-kind="${upcomingKind}" data-start="${upcomingInfo.time}" data-date="${esc(upcomingInfo.event?.date||'')}" data-time="${esc(upcomingInfo.event?.time||'')}" data-session-title="${upcomingKind==='session'?esc(upcomingBeaconTypeLabel(upcomingInfo.event,c)):''}" data-tooltip="${esc(upcomingText)}"></span>`:'';
      const reminderInfo=nextPendingReminder(c);
      const reminderIsTop=!!reminderInfo&&!reminderInfo.overdue&&upcoming&&upcomingBeaconKind(upcomingInfo.event)==='reminder'
        &&(reminderInfo.event===upcomingInfo.event||(reminderInfo.event?.id&&String(reminderInfo.event.id)===String(upcomingInfo.event?.id||'')));
      const reminderText=reminderInfo?upcomingInteractionLabel(reminderInfo,c):'';
      const reminderPrefix=reminderInfo?.overdue?'Просроченное напоминание':'Напоминание';
      const reminderDot=reminderInfo&&!reminderIsTop
        ?`<span class="hd-upcoming-session-dot is-reminder${reminderInfo.overdue?' is-overdue':''}" tabindex="0" aria-label="${reminderPrefix}: ${esc(reminderText)}" data-kind="reminder" data-tooltip="${esc(reminderPrefix+': '+reminderText)}"></span>`
        :'';
      const pinned=pinRank.has(String(c.id));
      const pin=pinned?`<span class="hd-client-pin" aria-label="Закреплённый клиент" title="Закреплён">📌</span>`:'';
      row.classList.toggle('pinned',pinned);
      row.classList.toggle('new-client',newClient);
      row.innerHTML=`${avatar}<div class="hd-client-info"><div class="hd-client-name">${esc(clientName(c))}</div><div class="hd-client-meta">${esc(clientMeta(c))}</div></div><div class="hd-client-tools"><span class="hd-client-pin-cell">${pin}</span><span class="hd-client-status-stack" aria-label="Статусы клиента"><span class="hd-client-status-slot hd-client-status-top">${upcomingDot}</span><span class="hd-client-status-slot hd-client-status-middle">${reminderDot}</span><span class="hd-client-status-slot hd-client-status-bottom">${flag}</span></span><button class="hd-client-more" type="button" title="Действия с клиентом" aria-haspopup="menu" aria-expanded="false">⋮</button></div>`;
      row.onclick=e=>{if(e.target.closest('.hd-client-more'))return;selectClient(c.id);};
      row.querySelector('.hd-client-more').onclick=e=>{e.stopPropagation();openClientMenu(c,e.currentTarget);};
      row.querySelectorAll('.hd-upcoming-session-dot').forEach(bindUpcomingTooltip);
      list.appendChild(row);
    });
    count.textContent=clientFilter==='all'
      ?`Клиентов: ${all.length}`
      :`Показано: ${clients.length} из ${all.length}`;
    document.dispatchEvent(new CustomEvent('diagnostika:dashboard-clients-rendered'));
  }

  function renderHero(){
    const c=currentClient();
    heroTitle.toggleAttribute('data-i18n-user-content',!!c);
    mainInner.classList.toggle('has-client',!!c);
    const meaningful=c&&!(window.DiagnostikaClientNames?.isDefault(c)??placeholderName(c.name));
    heroActions.innerHTML='';
    summary.innerHTML='';
    summary.hidden=true;
    renderHeroReminder(c);
    renderHeroVisual(c);
    renderHeroSocials(c);

    if(!c){
      heroTitle.textContent='Начните работу: выберите клиента слева или создайте нового';
      heroSub.textContent='Чтобы создать клиента, используйте кнопку «Новый клиент» слева.';
      return;
    }

    if(!meaningful){
      heroTitle.textContent=clientName(c);
      heroSub.textContent='Заполните карточку клиента. После сохранения здесь появятся его данные.';
      const card=document.createElement('button');card.className='hd-primary';card.type='button';card.textContent='Заполнить карточку клиента';card.onclick=openCard;heroActions.appendChild(card);
      return;
    }

    heroTitle.textContent=clientName(c);
    heroSub.textContent=clientMeta(c);
    const card=document.createElement('button');card.className='hd-secondary';card.type='button';card.textContent='Карточка клиента';card.onclick=openCard;
    heroActions.append(card);

    const currentReq=requestsApi()?.current?.()||(c.requests||[])[0]||null;
    const lastSession=(c.sessions||[]).filter(s=>!(s?.planned===true||String(s?.status||'')==='planned')).slice().sort((a,b)=>String(b.date||b.createdAt||'').localeCompare(String(a.date||a.createdAt||'')))[0];
    // Profile card keeps the unabridged desired outcome. The dashboard shows
    // a compact preview, falling back to situation-level results for older data.
    const desiredResults=(currentReq?.situations||[]).map(s=>String(s.result||'').trim()).filter(Boolean);
    const desiredResultFull=String(c.desiredOutcome||'').trim()||desiredResults[desiredResults.length-1]||'';
    const desiredResult=String(c.desiredOutcomeShort||'').trim()
      ||window.DiagnostikaDesiredOutcomeSummary?.fromText?.(desiredResultFull)
      ||(window.DiagnostikaI18n?.translate(desiredResultFull?'Уточните краткий результат в карточке':'Не указан')||(desiredResultFull?'Уточните краткий результат в карточке':'Не указан'));
    const uiLabel=s=>window.DiagnostikaI18n?.translate(s)||s;
    const items=[
      ['Текущий запрос',currentReq?.title||uiLabel('Не указан'),'hd-summary-current'],
      ['Сессии',String((c.sessions||[]).length),'hd-summary-sessions'],
      ['Последняя сессия',formatRuDate(lastSession?.date),'hd-summary-last'],
      ['Желаемый результат',desiredResult,'hd-summary-result']
    ];
    summary.innerHTML=items.map(([a,b,cls])=>`<div class="hd-summary-box ${cls}"${cls==='hd-summary-result'&&desiredResultFull?` title="${esc(desiredResultFull)}"`:''}><div class="hd-summary-label">${esc(a)}</div><div class="hd-summary-value">${esc(b)}</div></div>`).join('');
    summary.hidden=false;
  }

  function syncVisibility(){
    const diagnosis=mode==='diagnosis';
    dashboard.hidden=diagnosis;
    diagnosisWorkspace.hidden=!diagnosis;
  }

  function consultationDialogOpen(){
    return Boolean(document.getElementById('freeConsultationDialog')?.open||
      document.getElementById('freeConsultationAiResultDialog')?.open);
  }
  function refresh(){
    // Keep the underlying dashboard DOM stable while the specialist is typing
    // in a free consultation; the current data is rendered after dialog closure.
    if(consultationDialogOpen())return;
    syncDashboardView();
    renderClients();
    if(dashboardView==='client')renderHero();
    syncVisibility();
  }

  syncClientFilterButtons();
  for(const button of filterButtons)button.addEventListener('click',()=>setClientFilter(button.dataset.filter));
  search.addEventListener('input',renderClients);
  $('#hdOpenNotes').onclick=openQuickNotes;
  $('#hdPlanBtn').onclick=openQuickNotes;

  const homeTrigger=header.querySelector('h1');
  if(homeTrigger){
    homeTrigger.classList.add('hd-home-trigger');
    homeTrigger.setAttribute('role','button');
    homeTrigger.setAttribute('tabindex','0');
    homeTrigger.setAttribute('title','На главную');
    homeTrigger.onclick=showHome;
    homeTrigger.addEventListener('keydown',event=>{
      if(event.key==='Enter'||event.key===' '){event.preventDefault();showHome();}
    });
  }

  document.addEventListener('click',e=>{
    if(e.target?.closest?.('.hd-client-menu')||e.target?.closest?.('.hd-client-more'))return;
    closeClientMenu();
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeClientMenu();});
  list.addEventListener('scroll',()=>{closeClientMenu();hideUpcomingTooltip();},{passive:true});
  window.addEventListener('resize',()=>{closeClientMenu();hideUpcomingTooltip();},{passive:true});

  ['freeConsultationDialog','freeConsultationAiResultDialog'].forEach(id=>{
    document.getElementById(id)?.addEventListener('close',()=>setTimeout(refresh,0));
  });
  const dashboardEvents=[
    'client:created','client:selected','client:updated','client:deleted','client:restored','client:purged','client:archived','client:unarchived',
    'request:created','request:selected','request:activated','request:completed','request:resumed',
    'session:created','session:updated','session:deleted',
    'calendar:event-created','calendar:event-updated','calendar:event-deleted','calendar:events-replaced',
    'payment:updated','payment:added','payment:deleted','session-payment:updated'
  ];
  let eventBusBound=false;
  function bindPlatformEvents(){
    if(eventBusBound)return true;
    const events=window.DiagnostikaPlatform?.events;
    if(!events?.on)return false;
    for(const type of dashboardEvents)events.on(type,detail=>{
      if(type==='client:selected'&&detail?.source!=='last-client-restore'){
        dashboardView='client';
      }
      setTimeout(refresh,0);
    });
    eventBusBound=true;
    return true;
  }
  bindPlatformEvents();
  window.addEventListener('diagnostika:platform-core-ready',bindPlatformEvents,{once:true});

  if(typeof renderMode==='function'){
    const prev=renderMode;
    renderMode=function(){const out=prev.apply(this,arguments);setTimeout(syncVisibility,0);return out;};
  }

  document.addEventListener('close',e=>{
    if(e.target?.matches?.('dialog.session-edit-dialog,dialog.payment-dialog'))setTimeout(renderClients,0);
  },true);

  // Update beacon urgency as a new day begins without rebuilding the client
  // list while the specialist is interacting with the page.
  setInterval(()=>{
    if(document.hidden||!dashboard.isConnected)return;
    let elapsed=false;
    for(const dot of list.querySelectorAll('.hd-upcoming-session-dot.is-session[data-start]')){
      const time=Number(dot.dataset.start);
      if(!Number.isFinite(time))continue;
      if(time<Date.now()){elapsed=true;break;}
      dot.classList.toggle('is-urgent',isUrgentSessionTime(time));
    }
    // Only rerender when an appointment has passed and the next one must
    // take its place; otherwise the list and scroll position remain untouched.
    if(elapsed&&!consultationDialogOpen())renderClients();
  },60000);

  window.DiagnostikaHomeDashboard={refresh,renderClients,openCard,addClient,openClientDatabase,showHome,openClient:selectClient,currentView:()=>dashboardView};

  window.addEventListener('diagnostika:language-changed',()=>{const scroll=list.scrollTop;refresh();list.scrollTop=scroll;});
  showHome();
})();
