const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { vaultLibrary, libraryFolder, resourceFolder } = require('../src/vault/library');
const lib = libraryFolder+'/片库.json';
const shelf = libraryFolder+'/豆瓣预览.json';
const old = 'Afterglow/资料/';
const dir = '.obsidian/plugins/afterglow-cinema';
const image = Buffer.from(require('../src/settings/artwork').introPoster.split(',')[1],'base64');
const sound = Buffer.from('test-sound'.repeat(500));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const ref = (bytes,ext,mime) => ({afterglowAsset:hash(bytes)+'.'+ext,prefix:'data:'+mime+';base64,'});
const art = ref(image,'jpg','image/jpeg'), effect = ref(sound,'wav','audio/wav');
function environment(){
  const records = new Map(), state = new Map();
  const set = (name,doc) => records.set(name,JSON.stringify(doc));
  const get = name => JSON.parse(records.get(name));
  const read = async key => {
    if (!records.has(key)) throw Error('missing '+key);
    return records.get(key);
  };
  const create = async (key,data) => {
    assert(!records.has(key),'attempted overwrite '+key);
    records.set(key,data);
  };
  const adapter = {exists:async key=>records.has(key),read,readBinary:read};
  const vault = {
    adapter,getName:()=> 'fixture',getAbstractFileByPath:key=>records.has(key)?{path:key}:null,
    create,createFolder:key=>create(key,''),createBinary:(key,data)=>create(key,Buffer.from(data)),
    rename:async (file,to)=>{await create(to,await read(file.path));records.delete(file.path)},
    modify:async(file,text)=>records.set(file.path,text),
    process:async (file,fn)=>records.set(file.path,fn(await read(file.path)))
  };
  global.localStorage={getItem:key=>state.get(key)??null,setItem:(key,v)=>state.set(key,v)};
  const plugin={manifest:{dir},app:{vault},register(){},loadData:async()=>null};
  return {records,state,set,get,vault,plugin,open:()=>vaultLibrary(plugin),upgrade:()=>vaultLibrary(plugin,{upgradeOnly:true})};
}
function seed(e) {
  e.set(old+'library.json',{rows:[{id:'m1',douban:'123',poster:art,wide:art,replays:['2020-10-01']}],
    prefs:{samples:{latch:effect},volume:0.8,fxEnabled:{tick:false},posterAutoCache:false,ui:{page:'豆瓣'}}});
  e.set(old+'douban.json',{items:[{douban:'123',poster:art,posterFile:'Afterglow/附件/海报/123.jpg'}],updated:123});
  e.records.set(old+'素材/'+art.afterglowAsset,image);
  e.records.set(old+'素材/'+effect.afterglowAsset,sound);
}

function mockTrash(e) {
  const moved=[];
  const {vault,records,plugin} = e;
  const listeners=new Map();
  const metadataCache=plugin.app.metadataCache={resolvedLinks:{},unresolvedLinks:{}};
  plugin.app.workspace={getLeavesOfType:()=>[]};
  vault.getFiles=()=>[...records].filter(([key,value])=>value!=='' && !key.startsWith('.obsidian/')).map(([path])=>({path}));
  vault.on=(id,fn)=>{listeners.set(id,fn);return id};
  vault.offref=id=>listeners.delete(id);
  vault.adapter.stat=async path=>records.has(path)?{type:'file',mtime:1,size:Buffer.byteLength(records.get(path))}:null;
  vault.adapter.trashSystem=async path=>{
    assert(records.has(path));
    assert(!path.endsWith('.md')&&!path.startsWith(resourceFolder+'/')&&!path.startsWith(libraryFolder+'/'));
    moved.push(path);
    records.delete(path);
    return true;
  };
  return {moved,metadataCache,listeners};
}
async function checkTrash(){
  const fixture=async()=>{
    const e=environment();
    seed(e);
    const numbered='Afterglow/附件/海报/123.jpg', poster=old+'素材/'+art.afterglowAsset, wav=old+'素材/'+effect.afterglowAsset;
    e.records.set(numbered,image);
    const live=await e.open();
    const {moved,metadataCache,listeners}=mockTrash(e);
    return {...e,live,moved,metadataCache,listeners,numbered,poster,wav,sweep:live.sweepLegacy};
  };
  for (const field of ['manual','douban']) {
    const x = await fixture();
    const original = x.live.library.current;
    const movie = field==='manual' ? {id:'manual',title:'新记录',status:'想看'} :
      require('../src/douban/metadata').dbCombine(null,{douban:'30000',title:'另一部电影',status:'看过'},false);
    await x.live.library.write({...original,rows:[movie,...original.rows],prefs:{...original.prefs,demoRetired:true}});
    assert.equal(await x.sweep(),5);
    const reopened = await x.open();
    assert.equal(reopened.library.current.rows.length,2);
    assert.equal(reopened.library.current.rows[0].title,movie.title);
    assert.equal(reopened.library.current.prefs.samples.latch,effect.prefix+sound.toString('base64'));
    assert.equal(reopened.shelf.current.items.length,1);
    assert.equal(await reopened.sweepLegacy(),0);
  }
  const fresh=environment();
  const empty=await fresh.open();
  await empty.shelf.write({items:[{douban:'999',title:'豆瓣同步'}]});
  assert.equal((await fresh.open()).library.current,null);
  await empty.library.write({rows:[{id:'a',title:'第一部'}],prefs:{demoRetired:true}});
  await empty.library.write({rows:[],prefs:{demoRetired:true}});
  await fresh.upgrade();
  assert.equal((await fresh.open()).library.current.prefs.demoRetired,true);
  assert.equal((await fresh.open()).shelf.current.items.length,1);
  assert(!fresh.records.has(libraryFolder+'/升级记录.json'));
  const safe=await fixture();
  safe.get(lib);
  const actual=safe.get(lib);
  actual.rows[0].title='changed';
  safe.set(lib,actual);
  assert.equal(await safe.sweep(),0);
  console.log('PASS fresh preview, first save, delete/reopen, migrated film additions and shared media');
  const ok=await fixture();
  ok.records.set('自选海报/123.jpg',image);
  ok.records.set('Afterglow/附件/海报/321.jpg',image);
  ok.records.set('观影随笔/片名.md','随笔正文');
  assert.equal(await ok.sweep(),5);
  assert.equal(ok.listeners.size,0);
  assert.equal(ok.records.get('观影随笔/片名.md'),'随笔正文');
  assert(ok.records.has('自选海报/123.jpg')&&ok.records.has('Afterglow/附件/海报/321.jpg'));
  assert.equal(await ok.sweep(),0);
  assert.equal((await ok.open()).library.current.rows.length,1);
  const notes=await fixture();
  notes.records.set('观影随笔/a.md','![[附件/'+art.afterglowAsset+'|200]]');
  notes.records.set('笔记/分镜.canvas',JSON.stringify({nodes:[{file:notes.numbered}]}));
  notes.records.set('其他.base','audio: '+encodeURIComponent(notes.wav).replaceAll('a','%61'));
  await notes.sweep();
  for(const file of [notes.poster,notes.numbered,notes.wav])assert(notes.records.has(file));
  const short=await fixture();
  short.records.set('日记.md','![[Afterglow/附件/海报/123|封面]]');
  await short.sweep();
  assert(short.records.has(short.numbered));
  const cache=await fixture();
  cache.metadataCache.resolvedLinks={'观影随笔/笔记.md':{[cache.poster]:1}};
  cache.metadataCache.unresolvedLinks={'记录.md':{'123.jpg':1}};
  cache.plugin.app.workspace.getLeavesOfType=type=>type==='markdown'?[{view:{editor:{getValue:()=>'![]('+cache.wav+')'}}}]:[];
  await cache.sweep();
  for(const file of [cache.poster,cache.numbered,cache.wav])assert(cache.records.has(file));
  const interrupted=await fixture();
  const system=interrupted.vault.adapter.trashSystem;
  interrupted.vault.adapter.trashSystem=async path=>interrupted.moved.length?false:system(path);
  assert.equal(await interrupted.sweep(),1);
  interrupted.vault.adapter.trashSystem=system;
  assert.equal(await interrupted.sweep(),4);
  assert.equal(new Set(interrupted.moved).size,5);

  const rapid=await fixture();
  const system2=rapid.vault.adapter.trashSystem;
  rapid.vault.adapter.trashSystem=async path=>{
    const moved=await system2(path);
    rapid.records.set('刚写的.md','![poster]('+rapid.poster+')');
    rapid.listeners.get('create')({path:'刚写的.md'});
    return moved;
  };
  assert.equal(await rapid.sweep(),1);
  assert(rapid.records.has(rapid.poster));
  assert.equal(rapid.listeners.size,0);

  const conf=await fixture();
  conf.vault.configDir='.obsidian';
  conf.records.set('.obsidian/plugins/editor/data.json',JSON.stringify({photo:conf.poster}));
  conf.vault.adapter.list=async()=>({files:['.obsidian/plugins/editor/data.json'],folders:[]});
  await conf.sweep();
  assert(conf.records.has(conf.poster));

  const original=environment();
  original.vault.configDir='.obsidian';
  original.set(dir+'/data.json',{rows:[{id:1,poster:art.prefix+image.toString('base64')}],prefs:{samples:{paper:effect.prefix+sound.toString('base64')}}});
  original.set(dir+'/douban-staging.json',{items:[]});
  const installed=await original.open();
  const trash=mockTrash(original);
  assert.equal(await installed.sweepLegacy(),2);
  assert.equal(trash.moved.length,2);
  assert.equal((await original.open()).library.current.prefs.samples.paper,effect.prefix+sound.toString('base64'));
  const duplicate=await fixture();
  duplicate.set(dir+'/data.json',{rows:[{id:'older'}]});
  assert.equal(await duplicate.sweep(),0);
  const closed=await fixture();
  closed.plugin.app.workspace.layoutReady=false;
  assert.equal(await closed.sweep(),0);
  const locked=await fixture();
  locked.records.set(libraryFolder+'/片库 (sync conflict).json','{}');
  assert.equal(await locked.sweep(),0);
  const status=await fixture();
  status.state.set('afterglow-ui-fixture',JSON.stringify({page:'stale'}));
  await status.sweep();
  assert(status.records.has(old+'library.json'));
  assert(status.records.has(status.wav));
  const failSafe=await fixture();
  failSafe.vault.adapter.trashSystem=async()=>{throw Error('recycle disabled')};
  await assert.rejects(failSafe.sweep,/recycle disabled/);
  assert.equal(failSafe.moved.length,0);
  assert.equal(failSafe.listeners.size,0);
  const late=await fixture();
  const read=late.vault.adapter.read;
  late.records.set('随笔.md','旧文字');
  let reads=0;
  late.vault.adapter.read=async path=>{
    if(path==='随笔.md' && ++reads===2)return late.poster;
    return read(path);
  };
  assert.equal(await late.sweep(),0);
  const backup=await fixture();
  backup.records.set('笔记.md','[[Afterglow/资料/library.json]]');
  await backup.sweep();
  assert(backup.records.has(old+'library.json')&&backup.records.has(backup.wav)&&backup.records.has(backup.poster));
  for(const kind of ['changed','broken','lost','denied','unsupported','edit','unreadable','receipt','tamper','different']){
    const x=await fixture();
    const adapter=x.vault.adapter;
    if(kind==='changed') x.set(lib,{rows:[]});
    if(kind==='broken') x.records.set(resourceFolder+'/'+effect.afterglowAsset,Buffer.from('bad'));
    if(kind==='lost') x.records.delete(shelf);
    if(kind==='denied') adapter.trashSystem=async()=>false;
    if(kind==='unsupported') delete adapter.trashSystem;
    if(kind==='receipt') x.records.delete(libraryFolder+'/升级记录.json');
    if(kind==='tamper') x.records.set(x.wav,Buffer.from('changed'));
    if(kind==='different') x.records.set(x.numbered,sound);
    if(kind==='edit'||kind==='unreadable'){
      x.records.set('观影随笔/保护.md','unchanged');
      const read=adapter.read;
      adapter.read=async p=>{
        if(p==='观影随笔/保护.md'){
          if(kind==='unreadable')throw Error('unreadable');
          x.listeners.get('modify')({path:p});
        }
        return read(p);
      };
    }
    try {await x.sweep()} catch(err){assert(['broken','lost','unreadable'].includes(kind),kind+err.message)}
    assert.equal(x.moved.length,0,kind);
    assert.equal(x.listeners.size,0);
  }
  console.log('PASS verified legacy trash, note/Canvas/Base/unsaved/cache references, damaged or changed sources, system refusal and repeat');
}
async function replayBackup(base) {
  const e=environment();
  for(const file of ['library.json','douban.json'])
    e.records.set(old+file,fs.readFileSync(path.join(base,'资料',file),'utf8'));
  for(const name of fs.readdirSync(path.join(base,'资料/素材')))
    e.records.set(old+'素材/'+name,fs.readFileSync(path.join(base,'资料/素材',name)));
  const covers = path.join(base,'附件','海报');
  if (fs.existsSync(covers)) for(const name of fs.readdirSync(covers))
    e.records.set('Afterglow/附件/海报/'+name,fs.readFileSync(path.join(covers,name)));
  const before = new Map(e.records);
  await Promise.all([e.upgrade(),e.open(),e.open()]);
  const migrated = await e.open();
  for(const [file,field,doc] of [['library.json','rows',migrated.library.current],['douban.json','items',migrated.shelf.current]]){
    const prior=e.get(old+file);
    const decoded=JSON.parse(JSON.stringify(prior),(key,value)=>value?.afterglowAsset
      ? value.prefix + e.records.get(old+'素材/'+value.afterglowAsset).toString('base64') : value);
    if (decoded.prefs) decoded.prefs.posterFolder=resourceFolder;
    for(const item of decoded[field]) if(item.poster) for(const key of ['posterFile','posterMtime','posterSize'])delete item[key];
    assert.deepEqual(doc,decoded);
  }
  for(const [file,bytes] of before)assert.equal(e.records.get(file),bytes);
  const count=e.records.size;
  await e.open();
  assert.equal(e.records.size,count);
  const {moved}=mockTrash(e);
  await migrated.sweepLegacy();
  assert(moved.length>0);
  assert.equal(await migrated.sweepLegacy(),0);
  const reread=await e.open();
  assert.deepEqual(reread.library.current,migrated.library.current);
  assert.deepEqual(reread.shelf.current,migrated.shelf.current);
  console.log('PASS simulated system trash',moved.length);
  console.log('PASS real fixture',migrated.library.current.rows.length,migrated.shelf.current.items.length,
    [...e.records.keys()].filter(k=>k.startsWith(resourceFolder+'/')).length);
}
(async()=>{
  await checkTrash();
  const scheduled=environment();
  seed(scheduled);
  const {moved}=mockTrash(scheduled);
  const realTimer=global.setTimeout;
  let run;
  try {
    global.setTimeout=(callback,delay)=>{assert.equal(delay,30000);run=callback;return {unref(){}}};
    await scheduled.upgrade();
  } finally {global.setTimeout=realTimer}
  assert.equal(moved.length,0);
  run();
  await scheduled.open();
  assert.equal(moved.length,4);
  const e=environment();
  seed(e);
  await Promise.all([e.upgrade(),e.open(),e.open()]);
  assert.equal(e.get(lib).rows.length,1);
  assert.equal(e.get(shelf).items.length,1);
  assert.equal(e.get(shelf).items[0].posterFile,undefined);
  assert.equal(e.get(shelf).updated,123);
  assert.equal(e.get(lib).prefs.posterAutoCache,false);
  const live=await e.open();
  assert.equal(live.ui.page,'豆瓣');
  assert.equal(live.library.current.prefs.samples.latch,effect.prefix+sound.toString('base64'));
  assert.equal(live.shelf.current.items[0].poster,live.library.current.rows[0].poster);
  const count=e.records.size;
  await live.library.write({...live.library.current,rows:[]});
  await e.open();
  assert.equal(e.records.size,count);
  assert.deepEqual(e.get(lib).rows,[]);
  e.records.delete(lib);
  e.state.clear();
  await assert.rejects(e.open);
  assert(!e.records.has(lib));

  const early=environment();
  const local='自选海报/123.jpg';
  early.records.set(local,image);
  early.set(dir+'/data.json',{rows:[{id:'a',douban:'123',poster:'https://example.invalid/art.jpg'}],
    prefs:{posterFolder:'自选海报',samples:{tick:effect.prefix+sound.toString('base64')}}});
  early.set(dir+'/douban-staging.json',{items:[{douban:'123',posterFile:local}]});
  const first=await early.open();
  assert.equal(first.library.current.rows[0].poster,first.shelf.current.items[0].poster);
  assert.equal(first.library.current.prefs.samples.tick,effect.prefix+sound.toString('base64'));
  assert.equal(early.get(lib).rows[0].poster.afterglowAsset,art.afterglowAsset);
  assert.equal(early.get(lib).rows[0].posterSource,'https://example.invalid/art.jpg');
  assert.equal(early.records.get(local),image);

  const retry=environment();
  seed(retry);
  const rename=retry.vault.rename;
  retry.vault.rename=async(f,to)=>{if(to===shelf)throw Error('interrupted');await rename(f,to)};
  await assert.rejects(retry.open,/interrupted/);
  const original=retry.records.get(lib);
  for(const key of retry.records.keys()) if(key.endsWith('.tmp')) retry.records.set(key,'truncated');
  retry.vault.rename=rename;
  await retry.open();
  assert.equal(retry.records.get(lib),original);
  assert.equal(retry.get(shelf).items.length,1);
  assert(![...retry.records.keys()].some(k=>k.endsWith('.tmp')));

  const incomplete=environment();
  seed(incomplete);
  incomplete.records.delete(old+'素材/'+art.afterglowAsset);
  await assert.rejects(incomplete.open);
  assert(!incomplete.records.has(lib)&&!incomplete.records.has(shelf));
  incomplete.records.set('Afterglow/附件/海报/123.jpg',image);
  await incomplete.open();
  assert(incomplete.records.has(resourceFolder+'/'+art.afterglowAsset));
  const bad=environment();
  seed(bad);
  bad.records.set(old+'素材/'+effect.afterglowAsset,Buffer.from('bad'));
  await assert.rejects(bad.open);
  assert(!bad.records.has(lib));
  bad.records.set(old+'douban.json','{');
  await assert.rejects(bad.open);
  assert(!bad.records.has(lib));
  const delayed=environment();
  delayed.set(dir+'/data.json',{rows:[],prefs:{volume:0.4}});
  await delayed.upgrade();
  delayed.set(dir+'/douban-staging.json',{items:[{douban:'42'}]});
  await delayed.upgrade();
  assert.equal(delayed.get(shelf).items.length,1);
  const wait=environment();
  seed(wait);
  wait.state.set('afterglow-ui-fixture-vault'+lib,'1');
  await assert.rejects(wait.open);
  assert(!wait.records.has(lib));
  const partial=environment();
  seed(partial);
  partial.set(lib,{rows:[{id:'new'}],prefs:{}});
  await partial.open();
  assert.deepEqual(partial.get(lib).rows,[{id:'new'}]);
  assert.equal(partial.get(shelf).items.length,1);
  console.log('PASS two layouts, shared files, sound, UI, staging, retries, stale legacy, corrupt input, partial vault');
  if(process.argv[2]) await replayBackup(process.argv[2]);
})().catch(error=>{console.error(error.message.slice(0,120),error.stack.split('\n').filter(s=>s.includes(' at ')).slice(0,2));process.exitCode=1});

