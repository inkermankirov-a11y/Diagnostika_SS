const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const js=fs.readFileSync(path.join(__dirname,'../home-dashboard.js'),'utf8');
const src=js.slice(js.indexOf('  function clientNotificationItems('),js.indexOf('  function notificationGroups('));
const time=Date.now()+86400000;
const items=new Function('calendarEventsForClient','calendarEventDone','upcomingBeaconKind','calendarEventStartTime','calendarEventDateLabel','sessionOrdinalMap','plannedSessionStartTime','sessionAppointmentLabel','notificationKindFromLabel',src+'return clientNotificationItems;')(
 c=>c.events,e=>e.status==='completed',e=>e.type==='Диагностика'?'diagnosis':e.type==='Напоминание'?'reminder':'neutral',
 ()=>time,()=> 'Завтра',()=>new Map(),()=>time,s=>s.appointmentType,()=> 'diagnosis');
const events=[{id:'r',type:'Напоминание'},{id:'d',type:'Диагностика'},{id:'cancel',type:'Диагностика',status:'cancelled'},{id:'done',type:'Диагностика',status:'completed'}];
test('calendar diagnosis is shown without a request or session alongside reminder',()=>{
 const rows=items({events,sessions:[]});
 assert.equal(rows.length,2);
 assert(rows.some(x=>x.key==='calendar:d'&&x.kind==='diagnosis'));
 assert(rows.some(x=>x.key==='reminder:r'));
});
test('linked diagnosis is not duplicated and completed/cancelled events are excluded',()=>{
 const rows=items({events,sessions:[{id:'s',calendarEventId:'d',planned:true,appointmentType:'Диагностика'}]});
 assert.equal(rows.length,2);
 assert(rows.some(x=>x.key==='session:s'));
 assert(!rows.some(x=>x.key==='calendar:d'));
});
