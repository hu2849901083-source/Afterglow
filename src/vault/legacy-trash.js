const { migrateLibrary, legacyFolder, legacyMedia, oldPosters, assetPattern, sha } = require('./upgrade');

// The receipt only selects a migration. File paths always come from the fixed legacy
// layouts and a fresh replay of those documents against the current library.
const textTypes = /\.(md|markdown|mdx|canvas|base|json|jsonc|jsonl|txt|html?|css|js|mjs|ts|xml|svg|csv|tsv|ya?ml|org|excalidraw|m3u8?|xhtml|ini|conf|toml|drawio|srt|vtt|url|adoc|rst|rtf|tex|qmd|opml|ipynb|plst|xspf|plist|edn|dataview|book|geojson|log|tmpl|tpl|moc|less|scss|jsx|tsx|py|lua|webloc)$/i;
function scanReferences(text, names, protectedPaths) {
  if (!text) return;
  const raw = text.normalize('NFC').toLowerCase();
  let decoded = raw;
  for (let i=0; i<2; i++) {
    decoded = decoded.replace(/(?:%[0-9a-f]{2})+/gi, part => {
      try { return decodeURIComponent(part); } catch { return part; }
    });
  }
  const normalized = decoded.replace(/\\+/g,'/').normalize('NFC').toLowerCase();
  const wikiLinks = new Set();
  for (const match of normalized.matchAll(/\[\[([^#|\]\n]+)(?:[#|]|\]\])/g)) {
    wikiLinks.add(match[1].trim().split('/').pop());
  }
  for (const [name,paths] of names) {
    const base = name.slice(0,name.lastIndexOf('.'));
    if (normalized.includes(name) || wikiLinks.has(base) || normalized.includes('/'+base+')')) {
      for (const path of paths) protectedPaths.add(path);
    }
  }
}

function unsaved(app, names, blocked) {
  for (const editor of app.workspace?.getLeavesOfType?.('markdown') || []) {
    const text = editor.view?.editor?.getValue?.();
    if (text) scanReferences(text,names,blocked);
  }
  for (const leaf of app.workspace?.getLeavesOfType?.('canvas') || []) {
    const data = leaf.view?.canvas?.getData?.();
    if (data) scanReferences(JSON.stringify(data),names,blocked);
  }
  for (const links of [app.metadataCache.resolvedLinks,app.metadataCache.unresolvedLinks || {}]) {
    for (const targets of Object.values(links)) {
      for (const target of Object.keys(targets)) {
        const paths = names.get(target.split('/').pop().normalize('NFC').toLowerCase());
        if (paths) for (const path of paths) blocked.add(path);
      }
    }
  }
}

async function sweepLegacy(options, closed) {
  const {plugin, libraryFile, shelfFile, libraryFolder, media} = options;
  const {vault,metadataCache} = plugin.app;
  const {adapter} = vault;
  if (plugin.app.isMobile || plugin.app.workspace?.layoutReady===false) return 0;
  const receipt = libraryFolder+'/升级记录.json';
  if (closed() || !await adapter.exists(receipt)) return 0;
  // vault.trash(file,true) can fall back to the vault trash. Require a positive system result.
  if (typeof adapter.trashSystem!=='function' || !metadataCache?.resolvedLinks ||
      !vault.getFiles || !adapter.stat || !vault.on || !vault.offref) return 0;
  const watched = new Map();
  const fingerprint = async path => {
    const stat = await adapter.stat(path);
    if (stat?.type!=='file' || !Number.isFinite(stat.size) || !Number.isFinite(stat.mtime))
      throw Error('无法确认升级文件状态');
    return [stat.size,stat.mtime,stat.ctime].join('/');
  };
  const observe = async path => watched.set(path,await fingerprint(path));
  const refs = [];
  let editorEvent;
  const recycling = new Set();
  let changed = false;
  const invalidate = file => {
    if (!recycling.has(file.path) && (watched.has(file.path) || textTypes.test(file.path))) changed=true;
  };
  try {
    for (const key of ['modify','create','delete','rename']) refs.push(vault.on(key,invalidate));
    const workspace=plugin.app.workspace;
    const editorChanged = () => { changed=true; };
    if (workspace?.on && workspace.offref) {
      editorEvent = workspace.on('editor-change',editorChanged);
    }
    await observe(receipt);
    const receiptHash = sha(await adapter.read(receipt));
    const audit = await migrateLibrary({...options,audit:true});
    if (!audit || closed() || changed || sha(await adapter.read(receipt))!==receiptHash) return 0;
    const {plans,refs:assets} = audit;
    const verify = new Set(assets);
    const candidates = new Map(), blocked = new Set(), names = new Map();
    const sources = new Set(plans.map(p=>p.path));
    // Metadata can arrive in two steps. Any missing or ambiguous input cancels the sweep.
    for (const path of [legacyFolder+'/library.json',legacyFolder+'/douban.json',
        plugin.manifest.dir+'/data.json',plugin.manifest.dir+'/douban-staging.json']) {
      if (!sources.has(path) && await adapter.exists(path)) return 0;
    }
    const add = (path,hash,name) => {
      candidates.set(path,{hash,name});
      const base = path.split('/').pop().toLowerCase();
      if (!names.has(base)) names.set(base,[]);
      names.get(base).push(path);
    };
    const binaryHash = async path => sha(Buffer.from(await adapter.readBinary(path)));
    const stable = [];
    // Never follow a second, conflicting copy left behind by sync.
    for (const file of vault.getFiles()) {
      if (file.path.startsWith(libraryFolder+'/') && /(?:conflict|冲突|\.upgrade-)/i.test(file.path)) return 0;
    }
    for (const plan of plans) {
      if (!plan.sourceHash || !plan.targetHash) return 0;
      stable.push(plan.target,plan.path);
      await observe(plan.target);
      await observe(plan.path);
      if (sha(await adapter.read(plan.target))!==plan.targetHash || sha(await adapter.read(plan.path))!==plan.sourceHash) return 0;
      // Only the two original vault indexes and the plugin's own legacy snapshots qualify.
      const officialDir = vault.configDir + '/plugins/afterglow-cinema';
      const originalIndex = plan.path===legacyFolder+'/library.json' || plan.path===legacyFolder+'/douban.json';
      const embeddedIndex = plugin.manifest.dir===officialDir &&
        (plan.path===officialDir+'/data.json' || plan.path===officialDir+'/douban-staging.json');
      if ((originalIndex || embeddedIndex) && !plan.retain) add(plan.path,plan.sourceHash);
      for (const {path,name} of plan.posters) {
        if (path.startsWith(oldPosters+'/') && await adapter.exists(path)) add(path,name.slice(0,64),name);
      }
    }
    // A second index may have been created in the new layout, or migrated on another device.
    // Verify its assets too, even when its legacy source is no longer present.
    for (const [path,field] of [[libraryFile,'rows'],[shelfFile,'items']]) {
      if (watched.has(path) || !await adapter.exists(path)) continue;
      await observe(path);
      stable.push(path);
      const doc=JSON.parse(await adapter.read(path));
      if (!Array.isArray(doc?.[field])) return 0;
      JSON.stringify(doc, (key,value)=>{
        if (key==='afterglowAsset') {
          if (typeof value!=='string' || !assetPattern.test(value)) throw Error('新版资源引用异常');
          verify.add(value);
        }
        return value;
      });
    }
    for (const name of verify) {
      const dest = media+'/'+name;
      await observe(dest);
      if (await binaryHash(dest)!==name.slice(0,64)) return 0;
      const old = legacyMedia+'/'+name;
      if (assets.has(name) && await adapter.exists(old)) add(old,name.slice(0,64),name);
    }
    if (!candidates.size) return 0;
    stable.push(receipt);
    for (const [path,item] of candidates) {
      if (!item.name) continue;
      await observe(path);
      if (await binaryHash(path)!==item.hash) return 0;
    }

    // Read actual text, including unindexed Markdown, Canvas, Bases and plugin settings.
    // Record paths and stats so a changed note or sync invalidates the entire pass.
    const textPaths = async () => {
      const paths = new Set(vault.getFiles().map(f=>f.path).filter(p=>textTypes.test(p)));
      const config = vault.configDir;
      if (config && adapter.list) {
        const stack=[config], seen=new Set();
        while(stack.length) {
          const dir=stack.pop();
          if (seen.has(dir)) continue;
          seen.add(dir);
          const entries=await adapter.list(dir);
          for (const file of entries.files) {
            if (textTypes.test(file) && file!==plugin.manifest.dir+'/main.js') paths.add(file);
          }
          for (const folder of entries.folders) if (folder.startsWith(config+'/') && !folder.includes('/.trash')) stack.push(folder);
        }
      }
      return paths;
    };
    const texts=await textPaths();
    const textDigests = new Map();
    for (const path of texts) {
      if (closed() || changed) return 0;
      if (sources.has(path)) continue;
      if (path===libraryFile || path===shelfFile) {
        // New asset objects resolve in 资源. Preserve literal legacy paths in other fields.
        const doc = JSON.parse(await adapter.read(path),(key,value)=>key==='afterglowAsset'?undefined:value);
        scanReferences(JSON.stringify(doc),names,blocked);
        continue;
      }
      await observe(path);
      const raw = await adapter.read(path);
      textDigests.set(path,sha(raw));
      scanReferences(raw,names,blocked);
    }
    unsaved(plugin.app,names,blocked);
    const retained = new Set();
    // If a legacy index is itself linked or retains unique preferences, keep its dependencies too.
    for (const plan of plans) {
      if (!candidates.has(plan.path) || blocked.has(plan.path)) {
        retained.add(plan.path);
        scanReferences(await adapter.read(plan.path),names,blocked);
        for (const entry of plan.posters) blocked.add(entry.path);
      }
    }
    for (const [path,stamp] of watched) {
      if (closed() || changed || await fingerprint(path)!==stamp) return 0;
      if (textDigests.has(path) && sha(await adapter.read(path))!==textDigests.get(path)) return 0;
    }
    const latest = await textPaths();
    if (latest.size!==texts.size || [...latest].some(p=>!texts.has(p))) return 0;
    let removed = 0;
    // Keep the source documents until all eligible binaries have been processed.
    const order = [...candidates].sort((a,b)=>Number(!a[1].name)-Number(!b[1].name));
    for (const [path,{name,hash}] of order) {
      if (blocked.has(path)) continue;
      if (closed() || changed) break;
      if (name && await binaryHash(media+'/'+name)!==hash) break;
      if ((name ? await binaryHash(path) : sha(await adapter.read(path)))!==hash) break;
      for (const doc of stable) {
        if (!recycling.has(doc) && await fingerprint(doc)!==watched.get(doc)) return removed;
      }
      if (await fingerprint(path)!==watched.get(path)) return removed;
      if (name && await fingerprint(media+'/'+name)!==watched.get(media+'/'+name)) return removed;
      unsaved(plugin.app,names,blocked);
      if (closed() || changed || blocked.has(path)) break;
      if (plans.some(doc => blocked.has(doc.path) && !retained.has(doc.path))) break;
      recycling.add(path);
      if (await adapter.trashSystem(path)!==true || await adapter.exists(path)) break;
      removed++;
    }
    return removed;
  } finally {
    for (const ref of refs) vault.offref(ref);
    if (editorEvent) plugin.app.workspace.offref(editorEvent);
  }
}

module.exports = { sweepLegacy };
