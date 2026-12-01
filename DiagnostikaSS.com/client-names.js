'use strict';
(() => {
  const names={ru:'Новый клиент',en:'New client',fr:'Nouveau client',de:'Neuer Klient',it:'Nuovo cliente'};
  const language=()=>window.DiagnostikaI18n?.language||localStorage.getItem('diagnostika-ui-language')||'ru';
  const defaultName=()=>names[language()]||names.ru;
  // Older cards have no marker. Recognize only the known system placeholders;
  // an explicitly saved name is never translated, even if it matches one.
  const legacy=new Set([...Object.values(names),'Neuer Kunde'].map(x=>x.toLowerCase()));
  const isDefault=c=>!String(c?.name||'').trim()||c?.nameIsDefault===true||(c?.nameIsDefault!==false&&legacy.has(String(c.name).trim().toLowerCase()));
  const display=c=>isDefault(c)?defaultName():c.name;
  window.DiagnostikaClientNames=Object.freeze({defaultName,isDefault,display});
})();
