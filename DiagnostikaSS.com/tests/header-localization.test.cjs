const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../header-utilities.js'),'utf8');
const cities=JSON.parse(fs.readFileSync(path.join(__dirname,'../weather-locations.json'),'utf8')).cities;
const start=src.indexOf('  const LANG='),end=src.indexOf('  const style=',start);
const date=src.match(/  const calendarDateLabel=.*;\n/)[0];
const lang={language:'ru'};
const window={DiagnostikaI18n:lang};
const document={documentElement:{lang:'ru'}};
const localStorage={getItem:()=>null};
const helpers=new Function('window','document','localStorage',src.slice(start,end)+date+'return {cityLabel,countryLabel,calendarDateLabel,lang,locale};')(window,document,localStorage);
const dateInput=new Date(2026,11,1,12);
const expected={ru:['Киров','1 декабря'],en:['Kirov','1 December'],fr:['Kirov','1 décembre'],de:['Kirow','1. Dezember'],it:['Kirov','1 dicembre']};
for(const [l,[city,d]] of Object.entries(expected)){
 test(l+' city, date and full catalog',()=>{
   lang.language=l;
   assert.equal(helpers.cityLabel(cities.find(c=>c.id==='kirov')),city);
   assert.equal(helpers.calendarDateLabel(dateInput),d);
   for(const c of cities){
     assert(helpers.cityLabel(c));
     if(l!=='ru'){
       assert(!/\p{Script=Cyrillic}/u.test(helpers.cityLabel(c)),c.id);
       assert(!/\p{Script=Cyrillic}/u.test(helpers.countryLabel(c)),c.country);
     }else assert.equal(helpers.cityLabel(c),c.name);
   }
 });
}
test('language changes update existing header without fetching weather or writing preferences',()=>{
 const nodes=new Map();
 function node(id){if(!nodes.has(id))nodes.set(id,{textContent:'',setAttribute(k,v){this[k]=v}});return nodes.get(id)}
 const weatherBtn={querySelector:s=>node('weather'+s),setAttribute(k,v){this[k]=v}};
 const calendarBtn={querySelector:s=>node('calendar'+s),setAttribute(k,v){this[k]=v}};
 const a=src.indexOf("  let lastLanguage=''"),b=src.indexOf('  window.DiagnostikaWeather=',a);
 const handlers={},observers=[];let ratePaints=0;
 window.addEventListener=(name,cb)=>handlers[name]=cb;
 const refresh=new Function('window','document','localStorage','weatherBtn','calendarBtn','paintRate','MutationObserver','setInterval','weatherCity',src.slice(start,end)+date+"let weatherLabel='',weatherData={},weatherFromCache=false;const overlay={hidden:true};"+src.slice(a,b)+"return refreshLanguage;")(window,document,localStorage,weatherBtn,calendarBtn,()=>ratePaints++,class{constructor(cb){observers.push(cb)}observe(){}},()=>{},cities.find(c=>c.id==='kirov'));
 for(const l of ['ru','de','fr','it','en','ru']){
   lang.language=l;document.documentElement.lang=l;
   // Alternate explicit user events and silent account-driven changes.
   if(l==='fr'||l==='en')observers[0]();else handlers['diagnostika:language-changed']();
   assert.equal(node('weather.hu-sub').textContent,expected[l][0]);
   assert.equal(node('calendar.hu-main').textContent,helpers.calendarDateLabel());
 }
 assert.equal(ratePaints,6);
 assert(src.includes("attributeFilter:['lang']"));
 assert(!src.includes('DiagnostikaI18n.setLanguage=function'));
});
