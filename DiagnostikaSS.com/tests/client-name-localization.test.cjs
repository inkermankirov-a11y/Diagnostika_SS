const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const load=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const lang={language:'ru'},window={DiagnostikaI18n:lang};
new Function('window','localStorage',load('client-names.js'))(window,{getItem:()=>null});
const names=window.DiagnostikaClientNames;
const expected={ru:'Новый клиент',en:'New client',fr:'Nouveau client',de:'Neuer Klient',it:'Nuovo cliente'};
const service=load('modules/clients/client-service.js');
const a=service.indexOf('  function freshClient('),b=service.indexOf('  function select(',a);
const create=new Function('window','crypto','clone',service.slice(a,b)+'return freshClient;')(window,{randomUUID:()=> 'synthetic'},x=>JSON.parse(JSON.stringify(x)));
const intake=load('native-intake.js');
const start=intake.indexOf('  function importOne('),end=intake.indexOf('  async function collect(',start);
const importOne=new Function('window','existing',intake.slice(start,end)+'return importOne;')(window,()=>false);
for(const [l,label] of Object.entries(expected))test(l+' default client and imported names',()=>{
 lang.language=l;
 const c=create({});
 assert.equal(c.name,label);
 assert.equal(c.nameIsDefault,true);
 assert.equal(names.display({name:'Новый клиент'}),label);
 assert.equal(names.display({name:'New client',nameIsDefault:true}),label);
 assert.equal(names.display({name:'Новый клиент',nameIsDefault:false}),'Новый клиент');
 assert.equal(create({name:'Иван Иванов'}).name,'Иван Иванов');
 assert.equal(create({name:'Иван Иванов'}).nameIsDefault,false);
 for(const p of [{name:'Новый клиент',nameIsDefault:true},{name:'Иван Иванов',nameIsDefault:false},{name:''}]){
  let imported;
  assert(importOne({create(c){imported=c;return c}}, {externalId:'11111111-2222-4333-8444-555555555555',profile:p}));
  assert.equal(imported.name,p.nameIsDefault===false?p.name:label);
  assert.equal(imported.nameIsDefault,p.nameIsDefault!==false);
 }
});
test('existing generated label follows language, real stored name never changes',()=>{
 const c={name:'Новый клиент',nameIsDefault:true},person={name:'Новый клиент',nameIsDefault:false};
 for(const [l,label] of Object.entries(expected)){lang.language=l;assert.equal(names.display(c),label);assert.equal(names.display(person),'Новый клиент')}
 assert.equal(c.name,'Новый клиент');
 assert(load('index.html').indexOf('src="client-names.js?')<load('index.html').indexOf('src="app.js?'));
});
