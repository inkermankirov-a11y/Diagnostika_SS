'use strict';

(() => {
  const headerButtons=document.querySelector('.header-buttons');
  const settingsWrap=document.querySelector('.settings-wrap');
  if(!headerButtons||!settingsWrap||document.querySelector('#headerUtilityGroup')) return;

  const LANG={
    ru:{calendar:'Календарь',weather:'Погода',forecast:'Погода · 7 дней',weatherUnavailable:'Нет данных',retry:'Повторить',cached:'Последние данные',converter:'Конвертер валют',from:'Из',to:'В',amount:'Сумма',loading:'Загрузка…',close:'Закрыть',local:'Моя геолокация',sourceWeather:'Данные обновляются автоматически',sourceCurrency:'Курсы ЦБ РФ',weatherSettings:'Настройка погоды',locationMode:'Источник погоды',myLocation:'Моя геолокация',chosenCity:'Выбранный город',city:'Город',findCity:'Найти',saveCity:'Сохранить город',cityNotFound:'Город не найден',setDefaultPair:'Сделать по умолчанию',defaultPair:'Пара по умолчанию',pairIsDefault:'По умолчанию',saveDefaultError:'Не удалось сохранить пару в браузере'},
    en:{calendar:'Calendar',weather:'Weather',forecast:'Weather · 7 days',weatherUnavailable:'No data',retry:'Retry',cached:'Last data',converter:'Currency converter',from:'From',to:'To',amount:'Amount',loading:'Loading…',close:'Close',local:'My location',sourceWeather:'Updates automatically',sourceCurrency:'Central Bank of Russia rates',weatherSettings:'Weather settings',locationMode:'Weather source',myLocation:'My location',chosenCity:'Selected city',city:'City',findCity:'Find',saveCity:'Save city',cityNotFound:'City not found',setDefaultPair:'Set as default',defaultPair:'Default pair',pairIsDefault:'Default pair selected',saveDefaultError:'Could not save the pair in this browser'},
    fr:{calendar:'Calendrier',weather:'Météo',forecast:'Météo · 7 jours',weatherUnavailable:'Indisponible',retry:'Réessayer',cached:'Dernières données',converter:'Convertisseur de devises',from:'De',to:'Vers',amount:'Montant',loading:'Chargement…',close:'Fermer',local:'Ma position',sourceWeather:'Mise à jour automatique',sourceCurrency:'Taux de la Banque centrale de Russie',weatherSettings:'Réglages météo',locationMode:'Source météo',myLocation:'Ma position',chosenCity:'Ville choisie',city:'Ville',findCity:'Rechercher',saveCity:'Enregistrer la ville',cityNotFound:'Ville introuvable',setDefaultPair:'Définir par défaut',defaultPair:'Paire par défaut',pairIsDefault:'Paire par défaut',saveDefaultError:'Impossible d’enregistrer cette paire'},
    de:{calendar:'Kalender',weather:'Wetter',forecast:'Wetter · 7 Tage',weatherUnavailable:'Keine Daten',retry:'Erneut',cached:'Letzte Daten',converter:'Währungsrechner',from:'Von',to:'Nach',amount:'Betrag',loading:'Laden…',close:'Schließen',local:'Mein Standort',sourceWeather:'Automatische Aktualisierung',sourceCurrency:'Kurse der Zentralbank Russlands',weatherSettings:'Wettereinstellungen',locationMode:'Wetterquelle',myLocation:'Mein Standort',chosenCity:'Gewählte Stadt',city:'Stadt',findCity:'Suchen',saveCity:'Stadt speichern',cityNotFound:'Stadt nicht gefunden',setDefaultPair:'Als Standard speichern',defaultPair:'Standard-Währungspaar',pairIsDefault:'Standard ausgewählt',saveDefaultError:'Währungspaar konnte nicht gespeichert werden'},
    it:{calendar:'Calendario',weather:'Meteo',forecast:'Meteo · 7 giorni',weatherUnavailable:'Nessun dato',retry:'Riprova',cached:'Ultimi dati',converter:'Convertitore valuta',from:'Da',to:'A',amount:'Importo',loading:'Caricamento…',close:'Chiudi',local:'La mia posizione',sourceWeather:'Aggiornamento automatico',sourceCurrency:'Tassi della Banca centrale russa',weatherSettings:'Impostazioni meteo',locationMode:'Fonte meteo',myLocation:'La mia posizione',chosenCity:'Città selezionata',city:'Città',findCity:'Cerca',saveCity:'Salva città',cityNotFound:'Città non trovata',setDefaultPair:'Imposta come predefinita',defaultPair:'Coppia predefinita',pairIsDefault:'Coppia predefinita',saveDefaultError:'Impossibile salvare la coppia nel browser'}
  };
  const locales={ru:'ru-RU',en:'en-GB',fr:'fr-FR',de:'de-DE',it:'it-IT'};
  const lang=()=>{const l=window.DiagnostikaI18n?.language||document.documentElement.lang||localStorage.getItem('diagnostika-ui-language')||'ru';return locales[l]?l:'ru';};
  const locale=()=>locales[lang()];
  const tr=()=>LANG[lang()]||LANG.en;
  const weatherMode=()=>localStorage.getItem('diagnostika-weather-mode')||'geo';
  const savedCity=()=>{try{return JSON.parse(localStorage.getItem('diagnostika-weather-city')||'null')}catch(_){return null}};
  const cityOnly=v=>String(v||'').split(',')[0].trim()||tr().weather;
  // Stable catalog IDs, not translated names, are used for matching and storage.
  const cityNames={
    kirov:{de:'Kirow'},moscow:{de:'Moskau',fr:'Moscou',it:'Mosca'},
    'saint-petersburg':{de:'Sankt Petersburg',fr:'Saint-Pétersbourg',it:'San Pietroburgo'},
    'nizhny-novgorod':{de:'Nischni Nowgorod',fr:'Nijni Novgorod',it:'Nižnij Novgorod'},
    yekaterinburg:{de:'Jekaterinburg',fr:'Iekaterinbourg',it:'Ekaterinburg'},
    novosibirsk:{de:'Nowosibirsk',fr:'Novossibirsk'},
    frankfurt:{en:'Frankfurt am Main',de:'Frankfurt am Main',fr:'Francfort-sur-le-Main',it:'Francoforte sul Meno'},
    berlin:{it:'Berlino'},munich:{de:'München',fr:'Munich',it:'Monaco di Baviera'},
    warsaw:{de:'Warschau',fr:'Varsovie',it:'Varsavia'},prague:{de:'Prag',it:'Praga'},
    minsk:{it:'Minsk'},tbilisi:{de:'Tiflis',fr:'Tbilissi'},yerevan:{de:'Jerewan',fr:'Erevan',it:'Erevan'},
    istanbul:{it:'Istanbul'},paris:{it:'Parigi'},london:{it:'Londra',fr:'Londres'},rome:{de:'Rom',it:'Roma'}
  };
  const countryCodes={'Россия':'RU','Германия':'DE','Польша':'PL','Чехия':'CZ','Финляндия':'FI','Беларусь':'BY','Казахстан':'KZ','Грузия':'GE','Армения':'AM','Турция':'TR','Франция':'FR','Великобритания':'GB','Италия':'IT'};
  function cityLabel(city,l=lang()){
    if(!city)return (LANG[l]||LANG.ru).weather;
    if(l==='ru')return cityOnly(city.name);
    const alias=(city.aliases||[]).find(x=>typeof x==='string'&&/[a-z]/i.test(x)&&!/\p{Script=Cyrillic}/u.test(x));
    return cityNames[city.id]?.[l]||alias||cityOnly(city.name);
  }
  function countryLabel(city,l=lang()){
    if(!city?.country||l==='ru')return city?.country||'';
    const code=countryCodes[city.country];
    return code?new Intl.DisplayNames([locales[l]],{type:'region'}).of(code):city.country;
  }
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const weatherExtra={ru:{wind:'км/ч',asOf:'данные на'},en:{wind:'km/h',asOf:'as of'},fr:{wind:'km/h',asOf:'données du'},de:{wind:'km/h',asOf:'Stand'},it:{wind:'km/h',asOf:'dati del'}};

  const style=document.createElement('style');
  style.textContent=`
    .header-utility-group{display:flex;align-items:center;gap:8px;margin-right:8px}
    .header-util-btn{height:42px;width:94px;min-width:94px;max-width:94px;padding:4px 8px;border:1px solid #3d4f66;border-radius:10px;background:linear-gradient(#5d7188,#405268);color:#fff;display:grid;grid-template-columns:auto 1fr;grid-template-areas:'icon main' 'sub sub';column-gap:5px;row-gap:1px;align-content:center;justify-content:center;cursor:pointer;box-shadow:0 3px 9px rgba(30,41,59,.22);transition:transform .16s ease,filter .16s ease,box-shadow .16s ease;box-sizing:border-box;font-family:'Segoe UI',Arial,sans-serif}
    .header-util-btn:hover{transform:translateY(-1px);filter:brightness(1.08);box-shadow:0 6px 14px rgba(30,41,59,.24)}
    .header-util-btn:active{transform:translateY(1px)}
    .header-calendar-btn{width:122px;min-width:122px;max-width:122px;padding:4px 12px 4px 8px;grid-template-areas:'icon main';grid-template-rows:1fr;align-items:center}
    .header-calendar-btn .hu-main{text-align:center}
    .hu-icon{grid-area:icon;font-size:17px;line-height:1}.hu-main{grid-area:main;font-size:14px;line-height:1;font-weight:800;white-space:nowrap;min-width:0;text-align:left;letter-spacing:.1px}.hu-sub{grid-area:sub;font-size:12px;line-height:1;font-weight:700;opacity:1;text-align:center;white-space:nowrap;max-width:82px;overflow:hidden;text-overflow:ellipsis;margin:0 auto;color:#fff}
    .utility-overlay{position:fixed;left:0;right:0;top:var(--utility-header-offset,104px);bottom:0;z-index:12000;display:grid;place-items:center;padding:18px;background:rgba(15,23,42,.54);backdrop-filter:blur(6px)}
    .utility-overlay[hidden]{display:none!important}
    .utility-panel{width:min(620px,calc(100vw - 24px));max-height:calc(100dvh - var(--utility-header-offset,104px) - 24px);overflow:auto;background:#f8fafc;border:1px solid #cbd5e1;border-radius:16px;box-shadow:0 25px 70px rgba(15,23,42,.35);padding:16px;box-sizing:border-box;color:#243447}
    .utility-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}.utility-head h2{margin:0;font-size:20px}.utility-location-title{font-size:20px;font-weight:800;color:#243447;margin-top:4px}.utility-close{width:36px;height:36px;padding:0!important;border-radius:8px!important}
    .weather-current-card{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:12px;padding:14px;border:1px solid #d8e3ec;border-radius:12px;background:#fff;margin-bottom:10px}.weather-current-icon{font-size:34px}.weather-current-temp{font-size:28px;font-weight:800}.weather-current-meta{text-align:right;font-size:12px;color:#64748b}
    .weather-days{display:grid;gap:7px}.weather-day{display:grid;grid-template-columns:90px 35px 1fr auto;gap:9px;align-items:center;padding:10px;border:1px solid #dbe4ed;border-radius:10px;background:#fff;font-size:12px}.weather-day strong:last-child{white-space:nowrap}
    .weather-settings{margin-top:12px;padding:13px;border:1px solid #d8e3ec;border-radius:12px;background:#fff}.weather-settings-title{font-size:13px;font-weight:800;margin-bottom:9px}.weather-setting-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}.weather-setting-row select,.weather-city-row input{height:40px;border:1px solid #b9c6d4;border-radius:9px;padding:0 10px;background:#fff;box-sizing:border-box;width:100%}.weather-city-row{display:grid;grid-template-columns:1fr auto;gap:8px;margin-top:8px}.weather-city-results{display:grid;gap:5px;margin-top:8px}.weather-city-option{padding:8px 10px;border:1px solid #dbe4ed;border-radius:8px;background:#f8fafc;cursor:pointer;font-size:12px}.weather-city-option:hover{background:#eef6ff}
    .currency-default-settings{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:12px;padding:11px 12px;border:1px solid #e0e9f2;border-radius:10px;background:#f4f8fd}.currency-default-info{font-size:12px;line-height:1.4;font-weight:700;color:#52677e}.currency-set-default{min-height:36px!important;padding:7px 12px!important;font-size:12px!important;font-weight:800!important;white-space:normal}.currency-set-default[disabled]{opacity:.65;cursor:default}.currency-set-default[disabled]:hover{transform:none!important}
    .currency-card{padding:14px;border:1px solid #d8e3ec;border-radius:12px;background:#fff}.currency-row{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:end}.currency-field{display:grid;gap:5px;font-size:11px;font-weight:800;color:#64748b}.currency-field select,.currency-field input{height:42px;border:1px solid #b9c6d4;border-radius:9px;padding:0 10px;background:#fff;font:inherit;box-sizing:border-box;width:100%}.currency-swap{height:42px!important;width:42px!important;padding:0!important;border-radius:9px!important}.currency-amount-wrap{margin-top:10px}.currency-result{margin-top:12px;padding:13px;border-radius:11px;background:#eef7f4;border:1px solid #c9e1d8}.currency-result-main{font-size:24px;font-weight:800}.currency-rate{margin-top:5px;font-size:12px;color:#64748b}.utility-source{margin-top:10px;text-align:center;color:#94a3b8;font-size:10px}
    @media(max-width:760px){.header-utility-group{gap:5px;margin-right:5px}.header-util-btn{width:78px;min-width:78px;max-width:78px;height:42px;padding:4px 6px}.hu-icon{font-size:15px}.hu-main{font-size:12px}.hu-sub{font-size:10px;max-width:68px}.app-header h1{font-size:18px!important}.utility-overlay{place-items:end center;padding:0}.utility-panel{width:100%;max-height:calc(100dvh - var(--utility-header-offset,84px));border-radius:18px 18px 0 0}.weather-day{grid-template-columns:72px 30px 1fr auto}.weather-day .desc{display:none}.weather-setting-row{grid-template-columns:1fr}}
  `;
  document.head.appendChild(style);

  const calendarDateLabel=(date=new Date())=>new Intl.DateTimeFormat(locale(),{day:'numeric',month:'long'}).format(date);
  const group=document.createElement('div');group.id='headerUtilityGroup';group.className='header-utility-group';group.setAttribute('data-i18n-user-content','');
  group.innerHTML=`<button id="headerWeatherBtn" type="button" class="header-util-btn"><span class="hu-icon">🌤️</span><span class="hu-main">—°</span><span class="hu-sub">${tr().weather}</span></button><button id="headerCalendarBtn" type="button" class="header-util-btn header-calendar-btn" title="${tr().calendar}" aria-label="${tr().calendar}"><span class="hu-icon">📅</span><span class="hu-main">${calendarDateLabel()}</span></button><button id="headerCurrencyBtn" type="button" class="header-util-btn"><span class="hu-icon">💱</span><span class="hu-main">— ₽</span><span class="hu-sub">USD</span></button>`;
  headerButtons.insertBefore(group,settingsWrap);
  const weatherBtn=group.querySelector('#headerWeatherBtn'),calendarBtn=group.querySelector('#headerCalendarBtn'),currencyBtn=group.querySelector('#headerCurrencyBtn');

  function openExistingCalendar(){
    if(typeof window.DiagnostikaCalendar?.open==='function'){
      window.DiagnostikaCalendar.open({mode:'overview'});
      return true;
    }
    if(typeof window.DiagnostikaCalendarUI?.open==='function'){
      window.DiagnostikaCalendarUI.open({mode:'overview'});
      return true;
    }
    const clientCalendar=document.getElementById('ccCalendarBtn');
    if(clientCalendar){
      clientCalendar.click();
      return true;
    }
    return false;
  }
  calendarBtn.onclick=openExistingCalendar;

  const overlay=document.createElement('div');overlay.className='utility-overlay';overlay.hidden=true;document.body.appendChild(overlay);
  function openPanel(html,theme='utility'){const header=document.querySelector('.app-header');const bottom=Math.max(0,Math.ceil(header?.getBoundingClientRect().bottom||0));overlay.style.setProperty('--utility-header-offset',`${bottom}px`);overlay.dataset.theme=theme;overlay.innerHTML=`<section class="utility-panel utility-panel-${theme}">${html}</section>`;overlay.hidden=false;document.documentElement.style.overflow='hidden';const close=overlay.querySelector('.utility-close');if(close)close.onclick=closePanel;}
  function closePanel(){overlay.hidden=true;overlay.innerHTML='';delete overlay.dataset.theme;document.documentElement.style.overflow='';}
  overlay.addEventListener('click',e=>{if(e.target===overlay)closePanel();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!overlay.hidden)closePanel();});

  function weatherIcon(code,isDay=true){if(code===0)return isDay?'☀️':'🌙';if(code<=2)return'🌤️';if(code===3)return'☁️';if(code===45||code===48)return'🌫️';if(code>=51&&code<=67)return'🌧️';if(code>=71&&code<=77)return'🌨️';if(code>=80&&code<=82)return'🌦️';if(code>=85&&code<=86)return'🌨️';if(code>=95)return'⛈️';return'🌡️';}
  const finite=n=>Number.isFinite(Number(n));
  const signed=n=>finite(n)?`${Number(n)>0?'+':''}${Math.round(Number(n))}°`:'—°';
  const WEATHER_FEED_URL='./weather-data.json';
  const WEATHER_FEED_CACHE_KEY='diagnostika-weather-feed-local-v2';
  const WEATHER_CURRENT_KEY='diagnostika-weather-current-local';
  const WEATHER_FORECAST_KEY='diagnostika-weather-forecast-local';
  const WEATHER_LAST_CITY_KEY='diagnostika-weather-last-city';
  const WEATHER_REFRESH_MS=5*60*1000;
  const WEATHER_STALE_MS=25*60*1000;
  let weatherFeed=null,weatherData=null,weatherCity=null,weatherLabel='',weatherError='',weatherFromCache=false,weatherUpdatedAt='',weatherRefreshActive=false;

  function normalizeWeatherEntry(entry){
    if(!entry||typeof entry!=='object')throw Error('weather-entry');
    if(!finite(entry.current?.temperature_2m))throw Error('weather-temperature');
    if(!Array.isArray(entry.daily?.time)||entry.daily.time.length<7)throw Error('weather-forecast');
    return entry;
  }

  function normalizeWeatherFeed(feed){
    if(!feed||typeof feed!=='object'||!Array.isArray(feed.cities))throw Error('weather-feed');
    const cities=feed.cities.map(normalizeWeatherEntry);
    if(!cities.length)throw Error('weather-feed-empty');
    return {...feed,cities};
  }

  function readFeedCache(){
    try{
      const cached=JSON.parse(localStorage.getItem(WEATHER_FEED_CACHE_KEY)||'null');
      return cached?.feed?normalizeWeatherFeed(cached.feed):null;
    }catch(_){return null;}
  }

  function saveFeedCache(feed){
    try{localStorage.setItem(WEATHER_FEED_CACHE_KEY,JSON.stringify({savedAt:Date.now(),feed}));}catch(_){}
  }

  function saveWeatherLocal(entry){
    try{
      const city={id:entry.id,name:entry.name,country:entry.country||'',admin:entry.admin||'',latitude:entry.latitude,longitude:entry.longitude,timezone:entry.timezone||''};
      localStorage.setItem(WEATHER_CURRENT_KEY,JSON.stringify({savedAt:Date.now(),city,current:entry.current}));
      localStorage.setItem(WEATHER_FORECAST_KEY,JSON.stringify({savedAt:Date.now(),city,daily:entry.daily}));
      localStorage.setItem(WEATHER_LAST_CITY_KEY,String(entry.id||entry.name||''));
    }catch(_){}
  }

  function feedIsStale(feed){
    const stamp=Date.parse(feed?._updated_utc||'');
    return Number.isFinite(stamp)&&Date.now()-stamp>WEATHER_STALE_MS;
  }

  async function loadWeatherFeed({force=false}={}){
    if(weatherFeed&&!force)return weatherFeed;
    try{
      const response=await fetch(`${WEATHER_FEED_URL}?t=${Date.now()}`,{cache:'no-store',credentials:'same-origin'});
      if(!response.ok)throw Error(`weather-json-${response.status}`);
      const feed=normalizeWeatherFeed(await response.json());
      weatherFeed=feed;
      weatherFromCache=feedIsStale(feed);
      weatherUpdatedAt=feed._updated_utc||'';
      saveFeedCache(feed);
      return feed;
    }catch(error){
      const cached=readFeedCache();
      if(cached){
        weatherFeed=cached;
        weatherFromCache=true;
        weatherUpdatedAt=cached._updated_utc||'';
        return cached;
      }
      throw error;
    }
  }

  function haversineKm(aLat,aLon,bLat,bLon){
    const rad=x=>Number(x)*Math.PI/180;
    const dLat=rad(Number(bLat)-Number(aLat)),dLon=rad(Number(bLon)-Number(aLon));
    const a=Math.sin(dLat/2)**2+Math.cos(rad(aLat))*Math.cos(rad(bLat))*Math.sin(dLon/2)**2;
    return 6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
  }

  function nearestWeatherCity(cities,lat,lon){
    let best=null,bestDistance=Infinity;
    for(const city of cities||[]){
      if(!finite(city.latitude)||!finite(city.longitude))continue;
      const distance=haversineKm(lat,lon,city.latitude,city.longitude);
      if(distance<bestDistance){best=city;bestDistance=distance;}
    }
    return best;
  }

  function findWeatherCity(feed,ref){
    if(!feed?.cities?.length||!ref)return null;
    const id=String(ref.id||ref||'').toLowerCase();
    const name=String(ref.name||'').toLowerCase();
    return feed.cities.find(city=>String(city.id||'').toLowerCase()===id)
      ||feed.cities.find(city=>String(city.name||'').toLowerCase()===name)
      ||null;
  }

  function defaultWeatherCity(feed){
    return findWeatherCity(feed,'kirov')||feed?.cities?.[0]||null;
  }

  function lastWeatherCity(feed){
    const id=localStorage.getItem(WEATHER_LAST_CITY_KEY)||'';
    return findWeatherCity(feed,id)||findWeatherCity(feed,savedCity())||defaultWeatherCity(feed);
  }

  function observationText(entry){
    const value=String(entry?.current?.time||'').trim();
    const m=value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if(!m)return '';
    const date=new Date(Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5]));
    return new Intl.DateTimeFormat(locale(),{dateStyle:'short',timeStyle:'short',timeZone:'UTC'}).format(date);
  }

  function applyWeatherEntry(entry,{cached=weatherFromCache}={}){
    entry=normalizeWeatherEntry(entry);
    weatherData={current:entry.current,daily:entry.daily};
    weatherCity=entry;
    weatherLabel=cityLabel(entry);
    weatherError='';
    weatherFromCache=Boolean(cached);
    const current=entry.current||{};
    weatherBtn.querySelector('.hu-icon').textContent=weatherIcon(Number(current.weather_code),current.is_day!==0);
    weatherBtn.querySelector('.hu-main').textContent=signed(current.temperature_2m);
    weatherBtn.querySelector('.hu-sub').textContent=weatherLabel;
    weatherBtn.setAttribute('aria-label',tr().weather+': '+weatherLabel);
    weatherBtn.title=weatherFromCache?`${tr().cached}: ${weatherLabel}`:weatherLabel;
    saveWeatherLocal(entry);
    return entry;
  }

  function showWeatherUnavailable(label=''){
    weatherData=null;
    weatherLabel=weatherCity?cityLabel(weatherCity):tr().weather;
    weatherBtn.querySelector('.hu-icon').textContent='⚠️';
    weatherBtn.querySelector('.hu-main').textContent='—°';
    weatherBtn.querySelector('.hu-sub').textContent=weatherLabel;
    weatherBtn.title=tr().weatherUnavailable;
  }

  function geolocationWeather(feed){
    return new Promise(resolve=>{
      const fallback=()=>{
        const city=lastWeatherCity(feed);
        if(city){resolve(applyWeatherEntry(city));return;}
        showWeatherUnavailable();
        resolve(null);
      };
      if(!navigator.geolocation){fallback();return;}
      navigator.geolocation.getCurrentPosition(position=>{
        const city=nearestWeatherCity(feed.cities,position.coords.latitude,position.coords.longitude);
        if(city){resolve(applyWeatherEntry(city));return;}
        fallback();
      },fallback,{enableHighAccuracy:false,timeout:5000,maximumAge:15*60*1000});
    });
  }

  async function initWeather({force=false}={}){
    try{
      const feed=await loadWeatherFeed({force});
      if(weatherMode()==='city'){
        const selected=findWeatherCity(feed,savedCity())||defaultWeatherCity(feed);
        if(selected)return applyWeatherEntry(selected);
      }
      return await geolocationWeather(feed);
    }catch(error){
      weatherError=String(error?.message||error||'weather');
      showWeatherUnavailable(weatherLabel);
      return null;
    }
  }

  function searchCities(q){
    const needle=String(q||'').trim().toLowerCase();
    if(!needle||!weatherFeed?.cities?.length)return [];
    return weatherFeed.cities
      .filter(city=>{
        const values=[city.name,city.admin,city.country,...Object.keys(locales).map(l=>cityLabel(city,l)),countryLabel(city),...(Array.isArray(city.aliases)?city.aliases:[])];
        return values.some(value=>String(value||'').toLowerCase().includes(needle));
      })
      .slice(0,12);
  }

  async function refreshWeather({rerender=true}={}){
    if(weatherRefreshActive)return weatherData;
    weatherRefreshActive=true;
    try{
      await initWeather({force:true});
      if(rerender&&!overlay.hidden&&overlay.dataset.theme==='weather')showWeather();
      return weatherData;
    }finally{
      weatherRefreshActive=false;
    }
  }

  function showWeather(){
    const t=tr();
    if(!weatherData){
      openPanel(`<div class="utility-head"><h2>${t.forecast}</h2><button class="utility-close">×</button></div><div id="weatherLoadState">${t.loading}</div><div style="margin-top:12px"><button type="button" id="weatherRetryBtn" class="tk-btn">${t.retry}</button></div>`,'weather');
      const retry=overlay.querySelector('#weatherRetryBtn');
      const state=overlay.querySelector('#weatherLoadState');
      const run=async()=>{
        if(retry)retry.disabled=true;
        if(state)state.textContent=t.loading;
        await refreshWeather({rerender:false});
        if(overlay.hidden)return;
        if(weatherData){showWeather();return;}
        if(state)state.textContent=t.weatherUnavailable;
        if(retry)retry.disabled=false;
      };
      if(retry)retry.onclick=run;
      run();
      return;
    }

    const current=weatherData.current||{},daily=weatherData.daily||{};
    const rows=(daily.time||[]).map((date,i)=>{
      const day=new Intl.DateTimeFormat(locale(),{weekday:'short',day:'numeric',month:'short'}).format(new Date(date+'T12:00:00'));
      const rain=Math.round(Number(daily.precipitation_probability_max?.[i]||0));
      const wind=Math.round(Number(daily.wind_speed_10m_max?.[i]||0));
      return `<div class="weather-day"><strong>${day}</strong><span>${weatherIcon(Number(daily.weather_code?.[i]))}</span><span class="desc">💧 ${rain}% · 💨 ${wind} ${weatherExtra[lang()].wind}</span><strong>${signed(daily.temperature_2m_max?.[i])} / ${signed(daily.temperature_2m_min?.[i])}</strong></div>`;
    }).join('');

    const selected=savedCity();
    const currentCity=weatherCity||findWeatherCity(weatherFeed,selected)||lastWeatherCity(weatherFeed);
    const observation=observationText(currentCity);
    const sourceLabel=weatherFromCache?t.cached:t.sourceWeather;
    openPanel(`<div class="utility-head"><div><h2>${t.forecast}</h2><div class="utility-location-title">📍 ${esc(weatherLabel)}</div></div><button class="utility-close">×</button></div><div class="weather-current-card"><div class="weather-current-icon">${weatherIcon(Number(current.weather_code),current.is_day!==0)}</div><div class="weather-current-temp">${signed(current.temperature_2m)}</div><div class="weather-current-meta">${sourceLabel}<br><strong>${signed(current.apparent_temperature)}</strong></div></div><div class="weather-days">${rows}</div><div class="weather-settings"><div class="weather-settings-title">⚙ ${t.weatherSettings}</div><div class="weather-setting-row"><label>${t.locationMode}<select id="weatherModeSelect"><option value="geo" ${weatherMode()==='geo'?'selected':''}>${t.myLocation}</option><option value="city" ${weatherMode()==='city'?'selected':''}>${t.chosenCity}</option></select></label><label>${t.city}<div class="weather-city-row"><input id="weatherCityInput" value="${esc(weatherCity?cityLabel(weatherCity):selected?cityLabel(findWeatherCity(weatherFeed,selected)||selected):weatherLabel)}" autocomplete="off"><button id="weatherCityFind" type="button" class="tk-btn">${t.findCity}</button></div></label></div><div id="weatherCityResults" class="weather-city-results"></div></div><div class="utility-source">${sourceLabel}${observation?' · '+weatherExtra[lang()].asOf+' '+observation:''}</div>`,'weather');

    const modeSelect=overlay.querySelector('#weatherModeSelect');
    const input=overlay.querySelector('#weatherCityInput');
    const find=overlay.querySelector('#weatherCityFind');
    const results=overlay.querySelector('#weatherCityResults');

    modeSelect.onchange=async()=>{
      localStorage.setItem('diagnostika-weather-mode',modeSelect.value);
      await refreshWeather({rerender:false});
      showWeather();
    };

    const runSearch=()=>{
      const found=searchCities(input?.value);
      if(!found.length){results.textContent=t.cityNotFound;return;}
      results.innerHTML=found.map((city,i)=>`<div class="weather-city-option" data-i="${i}"><strong>${esc(cityLabel(city))}</strong>${lang()==='ru'&&city.admin?', '+esc(city.admin):''}${city.country?', '+esc(countryLabel(city)):''}</div>`).join('');
      results.querySelectorAll('.weather-city-option').forEach(el=>el.onclick=()=>{
        const city=found[Number(el.dataset.i)];
        const cityObj={id:city.id,name:city.name,latitude:city.latitude,longitude:city.longitude,timezone:city.timezone||''};
        localStorage.setItem('diagnostika-weather-city',JSON.stringify(cityObj));
        localStorage.setItem('diagnostika-weather-mode','city');
        applyWeatherEntry(city);
        showWeather();
      });
    };
    find.onclick=runSearch;
    input.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();runSearch();}};
  }

  weatherBtn.onclick=()=>{
    showWeather();
    refreshWeather({rerender:true});
  };

  let rates=null,rateDate='',rateSource='',rateCountry='',rateError='',rateDetails='',baseCurrency='RUB';
  let ratesLoading=null;
  const profileCountry=()=>String(window.DiagnostikaSpecialistProfile?.getProfile?.()?.countryCode||'RU').toUpperCase();
  const profileCurrency=()=>String(window.DiagnostikaSpecialistProfile?.getProfile?.()?.currencyCode||'').toUpperCase();
  const profileRateKey=()=>profileCountry()+':'+profileCurrency();
  let requestedRateKey='',renderedRateKey='';
  const baseCode=()=>baseCurrency;
  const unitPer=code=>code===baseCode()?1:rates?.[code]?.rubPerUnit;
  const currencySymbol=currency=>({RUB:'₽',GEL:'₾',KZT:'₸',USD:'$',EUR:'€',GBP:'£',JPY:'¥',CNY:'¥',INR:'₹',TRY:'₺',UAH:'₴',KRW:'₩'}[currency]||currency);
  const fmt2=n=>Number(n).toLocaleString(locale(),{minimumFractionDigits:2,maximumFractionDigits:2});
  const rateStatusLabel=state=>({
    ru:{sync:'Обновление курса…',ready:'Курс загружен',error:'Ошибка загрузки курса'},
    en:{sync:'Updating exchange rate…',ready:'Exchange rate ready',error:'Exchange rate unavailable'},
    fr:{sync:'Actualisation du taux…',ready:'Taux disponible',error:'Taux indisponible'},
    de:{sync:'Wechselkurs wird aktualisiert…',ready:'Wechselkurs verfügbar',error:'Wechselkurs nicht verfügbar'},
    it:{sync:'Aggiornamento del cambio…',ready:'Cambio disponibile',error:'Cambio non disponibile'}
  }[lang()]||{sync:'Updating exchange rate…',ready:'Exchange rate ready',error:'Exchange rate unavailable'})[state]||'';
  function setRateState(state){
    currencyBtn.dataset.rateState=state;
    const description=[rateStatusLabel(state),rateError,rateSource,rateDate?'Дата курса: '+rateDate:''].filter(Boolean).join(' · ');
    currencyBtn.title=description;
    currencyBtn.setAttribute('aria-label',tr().converter+'. '+description);
  }
  function paintRate(){
    const main=currencyBtn.querySelector('.hu-main'),sub=currencyBtn.querySelector('.hu-sub');
    const perUsd=Number(rates?.USD?.rubPerUnit);
    main.textContent=Number.isFinite(perUsd)&&perUsd>0?fmt2(perUsd)+' '+currencySymbol(baseCurrency):'—';
    sub.textContent='USD';
  }
  function applyRateData(data,country){
    if(!data?.rates)return;
    rateCountry=country;
    baseCurrency=data.base||baseCurrency;
    rates=data.rates;
    rateDate=data.date||'';
    rateSource=data.provider||'';
    rateError=data.stale?'Сохранённый курс: сегодняшнее обновление ещё не получено.':
      (data.mode==='reference'&&window.DiagnostikaCountryCurrency?.providerFor(country))
        ?'Национальный банк недоступен, показан справочный курс.':'';
    rateDetails=[rateSource,'Валюта: '+baseCurrency,rateDate?'Дата курса: '+rateDate:'',
      data.transport||(data.mode==='bank'?'Котировки банка через Frankfurter':'Международные справочные кросс-курсы'),
      data.stale?'Сохранённая копия — может быть устаревшей':''].filter(Boolean).join(' · ');
    paintRate();
  }
  function showSavedRate(country,service){
    if(!service?.cachedRates)return null;
    const base=profileCurrency()||service.fallbacks?.[country]||'RUB';
    const cached=service.cachedRates(base,country);
    if(cached&&(!rates||rateCountry!==country||baseCurrency!==base))applyRateData(cached,country);
    return cached;
  }
  function refreshConverterView(){
    if(overlay.hidden||overlay.dataset.theme!=='currency')return;
    const from=overlay.querySelector('#utilCurFrom');
    if(!from||!rates||renderedRateKey!==profileRateKey()){showConverter();return;}
    // Recalculate with the newly fetched data without clearing a user's input.
    overlay.querySelector('#utilCurAmount')?.dispatchEvent(new Event('input',{bubbles:false}));
    const source=overlay.querySelector('.utility-source');
    if(source){
      source.textContent=currencySourceLabel();
      source.title=rateDetails||rateSource;
    }
  }
  function loadRates(){
    if(ratesLoading)return ratesLoading;
    const country=profileCountry(),preferred=profileCurrency();
    const requestKey=profileRateKey();requestedRateKey=requestKey;
    const service=window.DiagnostikaCountryCurrency;
    // Never show the previous country's quote as the newly selected country's rate.
    if(rateCountry&&rateCountry!==country){rates=null;rateDate='';rateSource='';rateDetails='';rateError='';}
    // Display the last saved quote before any network request, including after reload.
    const saved=showSavedRate(country,service);
    if(saved&&!saved.stale){
      // A working fallback is still degraded when the selected national bank failed.
      rateError=saved.mode==='reference'&&service?.providerFor(country)
        ?'Национальный банк недоступен, показан справочный курс.':'';
      paintRate();
      setRateState(rateError?'error':'ready');
      Promise.resolve().then(refreshConverterView);
      return Promise.resolve(saved);
    }
    rateCountry=country;
    if(!service){
      rateError='Сервис мировых валют не загружен';
      paintRate();setRateState('error');
      Promise.resolve().then(refreshConverterView);
      return Promise.resolve(null);
    }
    setRateState('sync');
    ratesLoading=(async()=>{
      try{
        const info=await service.currencyForCountry(country);
        const base=info.options.includes(preferred)?preferred:info.currency;
        if(country!==profileCountry()||preferred!==profileCurrency())return;
        // Country and preferred currency determine which cached quote is valid.
        if(base!==baseCurrency){
          const exact=service.cachedRates?.(base,country);
          rates=null;rateError='';baseCurrency=base;
          if(exact)applyRateData(exact,country);
        }
        const data=await service.referenceRates(base,country);
        if(country!==profileCountry()||preferred!==profileCurrency())return;
        applyRateData(data,country);
        rateError=data.stale?'Не удалось обновить курс, показаны сохранённые данные.':
          (data.mode==='reference'&&service.providerFor(country))
            ?'Национальный банк недоступен, показан справочный курс.':'';
      }catch(error){
        if(requestKey!==profileRateKey())return;
        rateError=({ru:'Не удалось загрузить курсы валют. Повторите попытку.',en:'Could not load exchange rates. Try again.',fr:'Impossible de charger les taux. Réessayez.',de:'Wechselkurse konnten nicht geladen werden. Erneut versuchen.',it:'Impossibile caricare i tassi. Riprova.'}[lang()]||'Could not load exchange rates. Try again.');
        if(!rates)rateSource='Источник курса недоступен';
      }
    })().finally(()=>{
      ratesLoading=null;
      if(requestKey!==profileRateKey()){
        rateCountry='';
        loadRates();
        return;
      }
      paintRate();
      setRateState(rateError||!rates?'error':'ready');
      refreshConverterView();
    });
    return ratesLoading;
  }
  function showConverter(){
    const t=tr();
    if(rateCountry!==profileCountry())loadRates();
    if(!rates){
      openPanel(`<div class="utility-head"><h2>${t.converter}</h2><button class="utility-close">×</button></div><div id="currencyLoadState"></div><button id="currencyRetry" type="button" class="tk-btn" ${rateError?'':'hidden'}>${t.retry}</button>`,'currency');
      overlay.querySelector('#currencyLoadState').textContent=rateError||t.loading;
      const retry=overlay.querySelector('#currencyRetry');
      if(retry)retry.onclick=()=>{rateError='';showConverter();};
      if(!rateError&&!ratesLoading)loadRates();
      return;
    }
    renderedRateKey=typeof profileRateKey==='function'?profileRateKey():'';
    const priority=[baseCode(),'USD','EUR','RUB','GEL','KZT','CNY','GBP','CHF','JPY','TRY'];
    const all=Object.keys(rates).sort((a,b)=>{
      const ai=priority.indexOf(a),bi=priority.indexOf(b);
      return(ai<0?999:ai)-(bi<0?999:bi)||a.localeCompare(b);
    });
    const preferences=window.DiagnostikaCurrencyDefaultPair;
    const savedPair=preferences?.read?.();
    const defaultPair=savedPair&&all.includes(savedPair.from)&&all.includes(savedPair.to)
      ?savedPair:{from:'USD',to:baseCode()};
    const opts=selected=>all.map(code=>`<option value="${code}" ${code===selected?'selected':''}>${code}</option>`).join('');
    openPanel(`<div class="utility-head"><h2>${t.converter}</h2><button class="utility-close">×</button></div><div class="currency-card"><div class="currency-row"><label class="currency-field">${t.from}<select id="utilCurFrom">${opts(defaultPair.from)}</select></label><button type="button" class="tk-btn currency-swap">⇄</button><label class="currency-field">${t.to}<select id="utilCurTo">${opts(defaultPair.to)}</select></label></div><div class="currency-default-settings"><span id="utilCurDefaultInfo" class="currency-default-info" role="status" aria-live="polite"></span><button id="utilCurSetDefault" type="button" class="tk-btn currency-set-default">${t.setDefaultPair}</button></div><label class="currency-field currency-amount-wrap">${t.amount}<input id="utilCurAmount" inputmode="decimal" value="1"></label><div class="currency-result"><div id="utilCurResult" class="currency-result-main">—</div><div id="utilCurRate" class="currency-rate"></div></div></div><div class="utility-source">${rateSource}</div>`,'currency');
    const from=overlay.querySelector('#utilCurFrom'),to=overlay.querySelector('#utilCurTo'),amount=overlay.querySelector('#utilCurAmount'),result=overlay.querySelector('#utilCurResult'),rate=overlay.querySelector('#utilCurRate'),swap=overlay.querySelector('.currency-swap');
    const sourceNode=overlay.querySelector('.utility-source');
    if(sourceNode){sourceNode.textContent=currencySourceLabel();sourceNode.title=rateDetails||rateSource;}
    const defaultInfo=overlay.querySelector('#utilCurDefaultInfo'),defaultButton=overlay.querySelector('#utilCurSetDefault');
    const showDefault=()=>{
      const saved=preferences?.read?.()||null;
      const effective=saved||defaultPair;
      defaultInfo.textContent=`${t.defaultPair}: ${effective.from} → ${effective.to}`;
      const selected=Boolean(saved&&from.value===saved.from&&to.value===saved.to);
      defaultButton.disabled=selected;
      defaultButton.textContent=selected?t.pairIsDefault:t.setDefaultPair;
    };
    const update=()=>{
      const v=Number(amount.value.replace(',','.').replace(/\s/g,'')),a=unitPer(from.value),b=unitPer(to.value);
      if(!Number.isFinite(v)||!a||!b){result.textContent='—';rate.textContent='';return;}
      const x=v*a/b,one=a/b;
      result.textContent=`${fmt2(x)} ${to.value}`;
      rate.textContent=`1 ${from.value} = ${fmt2(one)} ${to.value}`;
    };
    const choose=()=>{update();showDefault();};
    from.onchange=choose;to.onchange=choose;amount.oninput=update;
    swap.onclick=()=>{const v=from.value;from.value=to.value;to.value=v;choose();};
    defaultButton.onclick=()=>{
      if(preferences?.save?.(from.value,to.value,all))showDefault();
      else defaultInfo.textContent=t.saveDefaultError;
    };
    choose();
  }
  currencyBtn.onclick=showConverter;
  window.addEventListener('diagnostika-specialist-profile-change',()=>{
    // Profile identity, photo and sync acknowledgements must not invalidate rates.
    if(requestedRateKey===profileRateKey())return;
    rates=null;rateError='';rateCountry='';
    paintRate();
    if(!overlay.hidden&&overlay.dataset.theme==='currency')showConverter();
    if(!ratesLoading)loadRates(); // In-flight requests recheck the full key on completion.

  });

  function currencySourceLabel(){const uiText=s=>window.DiagnostikaI18n?.translate(s)||s;return [uiText(rateSource),rateDate?uiText('Дата курса:')+' '+rateDate:'',rateError?uiText('Сохранённые данные'):''].filter(Boolean).join(' · ');}
  let lastLanguage='';
  function refreshLanguage(){
    const nextLanguage=lang(),changed=nextLanguage!==lastLanguage;
    lastLanguage=nextLanguage;
    const date=calendarDateLabel(),dateNode=calendarBtn.querySelector('.hu-main');
    if(dateNode.textContent!==date)dateNode.textContent=date;
    calendarBtn.title=tr().calendar;
    calendarBtn.setAttribute('aria-label',tr().calendar);
    if(!changed)return;
    weatherLabel=weatherCity?cityLabel(weatherCity):tr().weather;
    weatherBtn.querySelector('.hu-sub').textContent=weatherLabel;
    weatherBtn.title=weatherData?(weatherFromCache?tr().cached+': '+weatherLabel:weatherLabel):tr().weatherUnavailable;
    weatherBtn.setAttribute('aria-label',tr().weather+': '+weatherLabel);
    paintRate();
    if(!overlay.hidden&&overlay.dataset.theme==='weather'&&weatherData)showWeather();
    else if(!overlay.hidden&&overlay.dataset.theme==='currency'){
      // Re-render localized labels without changing the selected conversion.
      const saved=['#utilCurFrom','#utilCurTo','#utilCurAmount'].map(k=>overlay.querySelector(k)?.value);
      showConverter();
      ['#utilCurFrom','#utilCurTo','#utilCurAmount'].forEach((k,i)=>{const el=overlay.querySelector(k);if(el&&saved[i]!=null){el.value=saved[i];el.dispatchEvent(new Event(i===2?'input':'change'));}});
    }
  }
  window.addEventListener('diagnostika:language-changed',refreshLanguage);
  // Server-driven language changes use persist:false and deliberately emit no event.
  new MutationObserver(refreshLanguage).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  setInterval(refreshLanguage,30000);
  window.addEventListener('focus',refreshLanguage);
  window.DiagnostikaWeather=Object.freeze({
    refresh:()=>refreshWeather({rerender:true}),
    state:()=>Object.freeze({
      ready:Boolean(weatherData),
      label:weatherLabel,
      temperature:weatherData?.current?.temperature_2m??null,
      cached:weatherFromCache,
      error:weatherError,
      mode:weatherMode(),
      updatedAt:weatherUpdatedAt
    })
  });

  initWeather({force:true});loadRates();setTimeout(refreshLanguage,0);setInterval(()=>refreshWeather({rerender:true}),WEATHER_REFRESH_MS);
  window.addEventListener('online',()=>loadRates());
  window.addEventListener('focus',()=>{if(!rates||rateError)loadRates();});
  setInterval(()=>{if(document.visibilityState==='visible')loadRates();},15*60*1000);
})();