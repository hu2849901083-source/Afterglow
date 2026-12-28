const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const code = fs.readFileSync(path.join(__dirname,'../dist/main.js'),'utf8');

class Element extends EventTarget {
  constructor(tag = 'div') {
    super();
    this.value = '';
    this.tagName = tag.toUpperCase();
    this.ownerDocument = document;
    this.children = [];
    this.dataset = {};
    this.attrs = {};
    this.style = {setProperty(){}, removeProperty(){}};
    this.classList = {
      contains: key => (this.className || '').split(' ').includes(key),
      add: (...names) => this.className = [this.className,...names].join(' '),
      remove(){this.removed=true;if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(child=>child!==this)}, toggle(name,enabled){if(enabled)this.add(name)}, replace(){},
    };
    this.isConnected = true;
    this.scrollTop = this.scrollLeft = 0;
    this.clientWidth = this.offsetWidth = 980;
    this.clientHeight = this.offsetHeight = 600;
  }
  get parentNode(){return this.parentElement}
  insertBefore(node,before){this.children.splice(this.children.indexOf(before),0,node);node.parentElement=this}
  get childNodes(){return this.children}
  get firstChild(){return this.children[0]}
  get firstElementChild(){return this.firstChild}
  append(...nodes) { for(const n of nodes) if(typeof n==='object'){n.parentElement=this;this.children.push(n)} }
  prepend(n){n.parentElement=this;this.children.unshift(n)}
  createEl(tag,{cls,text}={}){const el=new Element(tag);el.className=cls;el.textContent=text;this.append(el);return el}
  createDiv(opts){return this.createEl('div',opts)}
  createSpan(opts){return this.createEl('span',opts)}
  setAttribute(k,v){this.attrs[k]=String(v);if(k==='class')this.className=v}
  removeAttribute(k){delete this.attrs[k]}
  getAttribute(k){return this.attrs[k]}
  empty(){this.replaceChildren()}
  replaceChildren(...items){this.children=[];this.append(...items)}
  matches(sel){return sel.split(',').some(x=>x.trim().split(/[.]/).every((part,i)=>i?this.classList.contains(part):!part||this.tagName===part.toUpperCase()))}
  closest(sel){return this.matches(sel)?this:this.parentElement?.closest(sel)}
  querySelectorAll(sel){return this.children.flatMap(c=>[...(c.matches(sel)?[c]:[]),...c.querySelectorAll(sel)])}
  querySelector(sel){return this.querySelectorAll(sel)[0] || null}
  getBoundingClientRect(){return {x:0,y:0,left:0,top:0,width:960,height:540,bottom:540,right:960}}
  getContext(){return new Proxy({createLinearGradient:()=>({addColorStop(){}}),measureText:()=>({width:80})},{get:(o,k)=>o[k]||(()=>{})})}
  contains(n){return n===this||this.children.some(c=>c.contains(n))}
  focus(){}
  remove(){this.removed=true;if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(child=>child!==this)}
  animate(){return {cancel(){}}}
  showPopover(){this.open=true}
  hidePopover(){this.open=false}
  showModal(){this.open=true}
  close(){this.open=false;this.dispatchEvent(new Event('close'));this.onclose?.()}
}
const document={createDocumentFragment:()=>new Element('fragment'),createElement:t=>new Element(t),createElementNS:(ns,t)=>new Element(t),defaultView:{AbortController},addEventListener(){}};
const settings=[];
const control=new Proxy({},{get:()=>()=>control});
class Setting {
  constructor(host){this.controlEl=host.createDiv();settings.push(this)}
  setName(name){this.name=name;return this}
  setDesc(){return this}
  addButton(fn){fn(control);return this}
  addToggle(fn){fn(control);return this}
  addSlider(fn){fn(control);return this}
}
const obsidian={Plugin:class{},ItemView:class{constructor(){this.contentEl=new Element()}},PluginSettingTab:class{constructor(){this.containerEl=new Element()}},Setting};
const state=new Map([['afterglow-preferences-language','zh-CN']]);
const context={require:k=>k==='obsidian'?obsidian:require(k),innerWidth:1080,innerHeight:800,module:{},crypto:require("node:crypto"),document,console,Event,URL,Buffer,Blob,AbortController,
  localStorage:{getItem:k=>state.get(k),setItem:(k,v)=>state.set(k,v)},
  setTimeout,clearTimeout,queueMicrotask,performance,Image:class{set src(v){assert(v.startsWith('data:image/jpeg'));this.onload()}},
  requestAnimationFrame:()=>1,cancelAnimationFrame(){},matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}}),
  confirm:()=>true,alert:message=>{throw Error(message)},window:{},ResizeObserver:class{observe(){}disconnect(){}},getComputedStyle:()=>({})};
vm.runInNewContext(code.replace('  draw();\n  if (!realInitial.length', '  globalThis.demoTestView = cinemaView;\n  draw();\n  if (!realInitial.length'),context);
const plugin=new context.module.exports();
let viewFactory,tab,current;
const files=new Map();
const vault={getFiles:()=>[{path:'Afterglow/资源/test.jpg',stat:{size:2500000}}],getName:()=> 'test',
  adapter:{exists:async p=>files.has(p),read:async p=>files.get(p)},createFolder:async p=>files.set(p,''),getMarkdownFiles:()=>[]};
Object.assign(plugin,{
 app:{vault,plugins:{getPlugin:()=>({settings:{skipSizeLargerThan:1000000}})},workspace:{onLayoutReady:fn=>fn(),getLeavesOfType:()=>current?[{view:current}]:[]}},
 manifest:{version:require('../manifest.json').version,dir:'test'},loadData:async()=>null,register(){},
 registerView:(id,f)=>viewFactory=f,addSettingTab:t=>tab=t,addCommand(){},addRibbonIcon(){}
});
(async()=>{
 const {createNoteHandler}=require('../src/vault/notes');
 const similar={path:'观影随笔/电影日志.md'};
 let opened;
 const mock={app:{vault:{getMarkdownFiles:()=>[],getAbstractFileByPath:p=>p===similar.path?similar:p==='观影随笔'?{}:null},
   workspace:{getLeaf:()=>({openFile:file=>opened=file})}}};
 global.localStorage=context.localStorage;
 global.confirm=()=>true;
 await createNoteHandler(mock)({id:1,title:'电影日记'});
 assert.equal(opened,similar);
 const cinema = vm.runInNewContext("load('cinema/index').cinema",context);
 {
   const root = new Element();
   let saved;
   const film = {id:'repeat',title:'重看测试',status:'看过',date:'2020-09-21',replays:['2020-09-24']};
   cinema(root,[film],async rows=>{saved=JSON.parse(JSON.stringify(rows[0]))},async()=>{},async()=>{},async()=>[],{mute:true,welcomeSeen:true});
   const view = context.demoTestView;
   const openEditor = () => {
     view.edit(view.rows[0]);
     const control = root.querySelector('.watchDates');
     const click = new Event('click');
     Object.defineProperty(click,'target',{value:control});
     root.dispatchEvent(click);
     return control;
   };
   const day = n => root.querySelector('.agDateGrid').querySelectorAll('button').find(b=>b.textContent===String(n));
   const save = () => root.querySelector('.sheet').querySelector('.ops').querySelector('.gold').onclick();
   let control = openEditor();
   day(22).onclick();
   await root.querySelector('.ops').querySelectorAll('button').find(b=>b.textContent==='取消').onclick();
   assert.equal(saved,undefined);
   assert.equal(view.rows[0].replays.length,1);
   control = openEditor();
   assert.equal(control.watchDays.size,2);
   day(23).onclick();
   assert.equal(control.value,'2020-09-23');
   assert.match(control.textContent,/2刷/);
   assert.equal(day(23).getAttribute('aria-pressed'),'true');
   assert.equal(day(24).getAttribute('aria-pressed'),'true');
   root.querySelector('.watchLog').firstChild.onclick();
   assert.equal(control.value,'2020-09-24');
   assert.equal(control.watchDays.size,3);
   day(23).onclick();
   assert.equal(control.watchDays.size,2);
   assert.equal(control.value,'2020-09-24');
   day(21).onclick();
   assert.match(control.textContent,/初看/);
   day(24).onclick();
   assert.equal(control.value,'');
   assert(!control.disabled);
   assert.equal(view.rows[0].date,'2020-09-21');
   assert.equal(saved,undefined);
   await save();
   assert.equal(saved.date,'');
   assert.deepEqual(saved.replays,[]);
   assert.equal(saved.status,'看过');
   control = openEditor();
   assert.equal(control.watchDays.size,0);
   control.toggleViewing('9999-12-31');
   assert.equal(control.watchDays.size,0);
   control.toggleViewing('2021-02-01');
   control.toggleViewing('2020-09-21');
   control.selectViewing('2021-02-01');
   await save();
   assert.equal(saved.date,'2020-09-21');
   assert.deepEqual(saved.replays,['2021-02-01']);
   assert.equal(view.currentViewing(view.rows[0]),'2021-02-01');
   root.afterglowCleanup();root.afterglowStopUi();
   console.log('PASS viewing date toggles, numbering, draft isolation and save');
 }
 for(const source of ['manual','douban']){
   let disk;
   const root=new Element();
   const save=async(rows,prefs)=>{disk=JSON.parse(JSON.stringify({rows,prefs}))};
   cinema(root,[],save,async()=>{},async()=>{},async()=>[],{mute:true,welcomeSeen:true});
   const view=context.demoTestView;
   assert.equal(view.rows.length,24);
   assert.equal(view.realRows.length,0);
   const real=source==='manual'?{id:'manual',title:'肖申克的救赎',status:'想看'}:
     require('../src/douban/metadata').dbCombine(undefined,{douban:'1292052',title:'肖申克的救赎',status:'看过'},false);
   const writeFail = new Element();
   cinema(writeFail,[],async()=>{throw Error('write failure')},async()=>{},async()=>{},async()=>[],{mute:true,welcomeSeen:true});
   const failed=context.demoTestView;
   await assert.rejects(failed.commit([real],real.id),/write failure/);
   assert.equal(failed.rows.length,24);
   assert(!failed.prefs.demoRetired);
   writeFail.afterglowCleanup();writeFail.afterglowStopUi();
   await view.commit([...view.rows,real],real.id);
   assert.equal(view.rows.length,1);
   assert(!disk.rows.some(row=>row.demo));
   assert(disk.prefs.demoRetired);
   await view.savePreferences({...view.prefs,volume:0.5});
   assert(view.prefs.demoRetired);
   await view.commit([],null);
   assert.equal(view.rows.length,0);
   assert(disk.prefs.demoRetired);
   root.afterglowCleanup();root.afterglowStopUi();
   const reload=new Element();
   cinema(reload,disk.rows,save,async()=>{},async()=>{},async()=>[],disk.prefs);
   assert.equal(context.demoTestView.rows.length,0);
   assert(!reload.querySelector('.firstWelcome'));
   reload.afterglowCleanup();reload.afterglowStopUi();
 }
 console.log('PASS demo retirement, manual/Douban persistence, preferences, last deletion and reopen');
 await plugin.onload();
 tab.display();
 assert.equal(tab.containerEl.querySelectorAll('.agPrefsPage').length,5);
 assert.equal(tab.containerEl.querySelector('small').textContent,'v'+require('../manifest.json').version);
 assert(settings.some(x=>x.name==='部分素材超出同步上限'));
 assert(tab.containerEl.querySelector('canvas'));
 const beforeFiles = new Map(files), beforeState = new Map(state);
 const previewButton = tab.containerEl.querySelector('.agDemoPreviewButton');
 previewButton.onclick();
 const demo = tab.containerEl.querySelector('.demoPreview');
 assert(demo.open);
 assert(demo.querySelector('.heroPortrait'));
 assert(demo.querySelector('.firstWelcome'));
 assert.deepEqual(files,beforeFiles);
 assert.deepEqual(state,beforeState);
 demo.close();
 assert(!demo.open);
 const audio=tab.containerEl.querySelectorAll('.agPrefsTabs')[0].children.at(-1);
 audio.onclick();
 audio.dispatchEvent(new Event('click'));
 await new Promise(resolve=>setImmediate(resolve));
 assert(settings.some(x=>x.name==='启用音效'));
 tab.hide();
 current=viewFactory({});
 const root=current.contentEl;
 const check=()=>{if(!root.querySelector('.lobby'))throw Error(root.querySelector('p')?.textContent||'missing lobby')};
 await current.onOpen();
 check();
 assert(root.querySelector('.firstWelcome'));
 assert(root.querySelector('.heroPortrait'));
 assert(!files.has('Afterglow/数据/片库.json'));
 files.set('Afterglow/数据/片库.json',JSON.stringify({rows:[{id:'1',title:'Test',date:'2024-03-04',stars:5,status:'看过',tags:'剧情'}],prefs:{}}));
 for (const page of ['放映厅','我的片库','观影日历','豆瓣']) {
   state.set('afterglow-ui-test',JSON.stringify({page}));
   await current.onOpen();
   check();
   assert(root.afterglowSettings);
   assert.equal(new Set(root.querySelectorAll('.demoCard')).size,0);
   const selector = {'放映厅':'.heroPortrait','我的片库':'.catalogSort','观影日历':'.filmCalendar','豆瓣':'.dbPanel'}[page];
   assert(root.querySelector(selector),page);
   if(page==='我的片库'){
     await root.querySelectorAll('.catalogMenu')[1].onclick();
     assert(root.querySelector('.ratingStar'));
     assert.equal(root.querySelector('.catalogSort').children.length,4);
   }
   if(page==='放映厅'){
     const link=root.querySelectorAll('.links')[0].children[1];
     await link.onclick();
     assert(root.querySelector('.catalogSort'));
   }
   console.log('PASS',page);
 }
 tab.display();
 for(const button of tab.containerEl.querySelector('.agPrefsTabs').children){
   button.onclick();
   button.dispatchEvent(new Event('click'));
   assert.equal(tab.containerEl.querySelectorAll('.agPrefsPage').filter(node=>!node.hidden).length,1);
 }
 root.afterglowSettings.show(tab.containerEl, controls=>controls.sync());
 assert(tab.containerEl.querySelector('dialog'));
 assert(tab.containerEl.querySelector('.posterPath').readOnly);
 await new Promise(resolve=>setImmediate(resolve));
 assert(!tab.containerEl.querySelector('.agDemoPreviewEntry') || tab.containerEl.querySelector('.agDemoPreviewEntry').removed);
 assert(settings.filter(x=>x.name==='启用音效').length>=2);
 tab.hide();
 await Promise.all([current.onOpen(),current.onOpen()]);
 check();
 await Promise.all([current.onOpen(),current.onClose()]);
 assert(!root.afterglowSettings);
 console.log('PASS plugin registration, preferences, standalone/linked audio, empty vault and close');
})().catch(e=>{console.error(e);process.exitCode=1});



