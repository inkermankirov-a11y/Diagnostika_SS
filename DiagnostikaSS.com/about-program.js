'use strict';

(() => {
  const style=document.createElement('style');
  style.textContent=`
    .about-program-btn{width:100%!important;min-width:0!important;height:42px!important;margin:5px 0 0!important;border:1px solid #d4dde7!important;border-radius:8px!important;background:#f8fafc!important;color:#334155!important;font-weight:800!important;box-shadow:none!important}
    .about-program-btn:hover{background:#eef3f8!important}
    .about-program-divider{height:1px;background:#e2e8f0;margin:5px 2px 1px}
    .about-program-dialog{border:0;padding:0;background:transparent;max-width:calc(100vw - 20px)}
    .about-program-dialog::backdrop{background:rgba(15,23,42,.5);backdrop-filter:blur(6px)}
    .about-program-window{width:min(720px,calc(100vw - 24px));max-height:88dvh;overflow:auto;background:#f8fafc;border:1px solid #d5dee8;border-radius:16px;box-shadow:0 25px 70px rgba(15,23,42,.35);padding:20px;box-sizing:border-box;color:#243447}
    .about-program-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:4px}
    .about-program-head h2{margin:0;font-size:23px}
    .about-program-close{width:38px;height:38px;padding:0!important;border-radius:8px!important;font-size:18px!important}
    .about-program-version{font-size:12px;color:#7b8ba1;margin-bottom:16px}
    .about-program-section{padding:14px 15px;background:#fff;border:1px solid #dbe4ed;border-radius:11px;margin-top:10px;line-height:1.55;font-size:13px}
    .about-program-section h3{margin:0 0 8px;font-size:15px;color:#26384b}
    .about-program-section p{margin:6px 0}
    .about-program-section strong{color:#1f3348}
    .about-program-credits{display:grid;gap:8px}
    .about-program-person{padding:9px 10px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0}
    .about-program-main-thanks{padding:13px 14px;border-radius:10px;background:linear-gradient(135deg,#fff8df,#fffdf5);border:1px solid #e8d28c;box-shadow:0 4px 14px rgba(148,111,22,.08)}
    .about-program-main-thanks .thanks-label{font-size:11px;font-weight:900;letter-spacing:.06em;text-transform:uppercase;color:#9a6b12;margin-bottom:4px}
    .about-program-main-thanks strong{font-size:16px;color:#5f4714}
    .about-program-license{font-size:12px;color:#475569}
    .about-program-license ol{margin:7px 0 0;padding-left:20px}
    .about-program-license li{margin:5px 0}
    .about-program-footer{display:flex;justify-content:flex-end;margin-top:14px}
    @media(max-width:640px){.about-program-window{padding:14px;border-radius:14px}.about-program-head h2{font-size:20px}}
  `;
  document.head.appendChild(style);

  const dlg=document.createElement('dialog');
  dlg.className='about-program-dialog';
  dlg.innerHTML=`
    <div class="about-program-window">
      <div class="about-program-head">
        <h2>О программе</h2>
        <button type="button" class="tk-btn about-program-close">×</button>
      </div>
      <div class="about-program-version">Психологическая диагностика · Diagnostika_SS · Версия 2.5.0</div>

      <section class="about-program-section">
        <h3>Разработка</h3>
        <p><strong>Правообладатель программы:</strong><br>Правообладатель ZABVENYE</p>
      </section>

      <section class="about-program-section">
        <h3>Методическая помощь и благодарности</h3>
        <div class="about-program-credits">
          <div class="about-program-main-thanks">
            <div class="thanks-label">Особая благодарность</div>
            <strong>Павел Дмитриев</strong><br>
            Основатель и президент Американской Академии Гипноза. За знания, обучение, методики и подход к гипнотерапии, которые оказали ключевое влияние на профессиональное развитие автора программы и на формирование самой системы работы с клиентом.
          </div>
          <div class="about-program-person"><strong>Александр Толстых</strong><br>Гипнолог, автор метода, тренер ICU&ICTA, член экспертного совета Международного института практической нейропсихологии. Создал первоначальную диагностическую таблицу в Excel, которая стала основой для последующего развития диагностической системы и её воплощения в ZABVENYE.</div>
          <div class="about-program-person"><strong>Дмитрий Коршевнюк</strong><br>Кандидат медицинских наук, врач‑психотерапевт, психофизиолог, гипнотерапевт. Методическая опора и идеи, повлиявшие на формирование логики исходной диагностической таблицы и подхода к работе с материалом клиента.</div>
          <div class="about-program-person"><strong>Аркадий Ильиных</strong><br>Маркетолог и бизнес‑архитектор. Идеи и практические подходы, повлиявшие на структуру, прикладное использование и развитие исходной системы.</div>
          <div class="about-program-person"><strong>Андрей Кулагин</strong><br>Гипнотерапевт, энерготерапевт. Именно благодаря Андрею автор программы вошёл в профессиональное сообщество гипнологов, где впервые узнал о диагностической таблице Александра Толстых, ставшей впоследствии основой для создания ZABVENYE.</div>
        </div>
        <p style="margin-top:10px;color:#64748b">Благодарности отражают вклад в обучение, методику, практические подходы и создание первоначальной Excel-таблицы. Разработка программного кода ZABVENYE выполнялась отдельно.</p>
      </section>

      <section class="about-program-section about-program-license">
        <h3>Лицензия и условия использования</h3>
        <p>© 2026 Правообладатель ZABVENYE Права на созданную правообладателем программную реализацию ZABVENYE, оригинальный код и элементы интерфейса защищены законом. Методические источники и первоначальная диагностическая таблица отмечены отдельно в благодарностях.</p>
        <ol>
          <li>Доступ предоставляется по индивидуальной простой (неисключительной) лицензии после регистрации, активации лицензионного кода и принятия лицензионного соглашения.</li>
          <li>Условия зависят от тарифа: FREE — бесплатно на месяц с ограничениями; STANDARD — платный доступ на месяц или год; HCS — закрытая бесплатная учебная лицензия на шесть месяцев с возможностью продления; VIP — бесплатный доступ без заранее установленной даты окончания.</li>
          <li>Разрешается использовать программу в личной и профессиональной практике, включая оказание платных консультаций своим клиентам.</li>
          <li>Без разрешения правообладателя запрещено передавать или перепродавать аккаунт и доступ, выдавать ZABVENYE за собственную разработку или неправомерно распространять программный код. Предусмотренные законом права пользователя сохраняются.</li>
          <li>Клиентские записи остаются данными пользователя, который вправе сохранять резервные копии и переносить их между своими устройствами. В Vault основной файл базы шифруется, но вложения в папках клиентов сохраняются без шифрования.</li>
          <li>По завершении срочного доступа использование функций ограничивается. Локальные данные автоматически не удаляются.</li>
          <li>ZABVENYE — вспомогательный инструмент, не предназначенный для постановки медицинских диагнозов и не заменяющий профессиональное суждение специалиста.</li>
        </ol>
        <p>Полные условия определяются лицензионным соглашением, принимаемым при регистрации. Этот раздел носит справочный характер.</p>
      </section>

      <div class="about-program-footer"><button type="button" class="tk-btn about-program-close-bottom">Закрыть</button></div>
    </div>`;
  document.body.appendChild(dlg);

  const close=()=>dlg.open&&dlg.close();
  dlg.querySelector('.about-program-close').addEventListener('click',close);
  dlg.querySelector('.about-program-close-bottom').addEventListener('click',close);
  dlg.addEventListener('click',e=>{if(e.target===dlg)close();});

  function install(){
    const panel=document.querySelector('#settingsPanel');
    if(!panel||panel.querySelector('#aboutProgramBtn'))return false;
    const divider=document.createElement('div');divider.className='about-program-divider';
    const btn=document.createElement('button');
    btn.type='button';btn.id='aboutProgramBtn';btn.className='tk-btn about-program-btn';btn.textContent='ℹ О программе';
    panel.append(divider,btn);
    btn.addEventListener('click',()=>dlg.showModal());
    return true;
  }

  if(!install()){
    const mo=new MutationObserver(()=>{if(install())mo.disconnect();});
    mo.observe(document.body,{childList:true,subtree:true});
    setTimeout(()=>{install();},0);
  }
})();
