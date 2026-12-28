const { migrateLibrary } = require('./upgrade');
const libraryFolder = 'Afterglow/数据';
const resourceFolder = 'Afterglow/资源';
const afterglowResourceStates = new WeakMap();
const libraryFile = libraryFolder + '/片库.json';
const shelfFile = libraryFolder + '/豆瓣预览.json';

async function vaultLibrary(plugin, { upgradeOnly = false } = {}) {
  const vault = plugin.app.vault;
  const adapter = vault.adapter;
  const localKey = 'afterglow-ui-' + (adapter.getBasePath?.() || vault.getName());
  const marker = localKey + '-vault';
  const media = resourceFolder;
  const digest = bytes => require('crypto').createHash('sha256').update(bytes).digest('hex');
  const assetName = /^[a-f0-9]{64}\.(jpg|png|webp|gif|mp3|wav|ogg|bin)$/;
  let resourceState = afterglowResourceStates.get(vault);
  if (!resourceState) {
    resourceState = {queue:Promise.resolve(), timer:null, leases:new Map()};
    afterglowResourceStates.set(vault,resourceState);
    plugin.register?.(() => {
      resourceState.closed = true;
      clearTimeout(resourceState.timer);
      clearTimeout(resourceState.legacyTimer);
      afterglowResourceStates.delete(vault);
    });
  }
  const grace = 10 * 60 * 1000;
  function withResources(task) {
    const next = resourceState.queue.then(() => {
      if (resourceState.closed) throw Error('插件已卸载');
      return task();
    });
    resourceState.queue = next.catch(()=>{});
    return next;
  }
  function protectResource(path) { resourceState.leases.set(path,Date.now()+grace); }
  function scheduleCollection() {
    if (resourceState.closed) return;
    clearTimeout(resourceState.timer);
    resourceState.timer = setTimeout(() => {
      collectResources().catch(error => console.warn('Afterglow 资源清理已跳过',error));
    },grace+1000);
    resourceState.timer.unref?.();
  }
  async function collectResources() {
    return withResources(async () => {
      const docs=[];
      for (const path of [libraryFile,shelfFile]) {
        if (!await adapter.exists(path)) return {skipped:true};
        const raw=await adapter.read(path), doc=JSON.parse(raw);
        if (!Array.isArray(doc[path===libraryFile?'rows':'items'])) return {skipped:true};
        docs.push({path,raw,doc});
      }
      // Only missing plugin assets block a sweep. An unrelated hash in a note
      // can protect a file but must not disable collection for the whole vault.
      const keep=new Set();
      function visit(value) {
        if (Array.isArray(value)) {for(const child of value)visit(child);return;}
        if(value && typeof value==='object') {
          if(value.afterglowAsset)keep.add(value.afterglowAsset);
          for(const child of Object.values(value))visit(child);
        } else if(typeof value==='string') for(const match of value.matchAll(/[a-f0-9]{64}\.(?:jpg|png|webp|gif|mp3|wav|ogg|bin)/g))keep.add(match[0]);
      }
      for(const doc of docs) visit(doc.doc);
      if(!await adapter.exists(media))return {removed:0};
      for(const name of keep) if(!assetName.test(name) || !await adapter.exists(media+'/'+name))return {skipped:true};
      const listing=await adapter.list(media);
      const candidates=listing.files.filter(path => {
        const name=path.split('/').pop();
        return path===media+'/'+name && assetName.test(name) && !keep.has(name);
      });
      if(!candidates.length)return {removed:0};
      // Scan vault text as well as Obsidian's resolved links, preserving note embeds and explicit resource paths.
      const textFiles=()=>vault.getFiles().filter(file => file.path!==libraryFile && file.path!==shelfFile && /\.(md|canvas|json|txt|html|css)$/i.test(file.path));
      const texts=textFiles(), observations=new Map();
      for(const file of texts) {
        const raw = await vault.read(file);
        // Legacy JSON resolves its bare hashes in 资料/素材. Explicit new paths still count.
        if (file.path === 'Afterglow/资料/library.json' || file.path === 'Afterglow/资料/douban.json') {
          for (const link of raw.matchAll(/Afterglow\/资源\/([0-9a-f]{64}\.[a-z0-9]+)/g)) keep.add(link[1]);
        } else visit(raw);
        observations.set(file.path,digest(raw));
      }
      let removed=0,protectedCount=0;
      for(const path of candidates) {
        const name=path.split('/').pop();
        if(keep.has(name))continue;
        const stat=await adapter.stat(path);
        if(!stat || !Number.isFinite(stat.mtime) || Date.now()-stat.mtime<grace || (resourceState.leases.get(path)||0)>Date.now()) {protectedCount++;continue;}
        // Refuse destructive cleanup if another device or note edit changed the reference snapshot.
        const current=textFiles();
        if(current.length!==observations.size)return {skipped:true,removed};
        for(const file of current) {
          if(observations.get(file.path)!==digest(await vault.read(file)))return {skipped:true,removed};
        }
        const resolved=plugin.app.metadataCache?.resolvedLinks || {};
        if(Object.values(resolved).some(targets => Object.keys(targets).some(target=>target===path)))continue;
        const bytes=Buffer.from(await adapter.readBinary(path));
        if(digest(bytes)!==name.slice(0,64))continue;
        const file=vault.getAbstractFileByPath(path);
        if(!file || file.path!==path)continue;
        for(const doc of docs)if(await adapter.read(doc.path)!==doc.raw)return {skipped:true,removed};
        const latest=textFiles();
        if(resourceState.closed || latest.length!==observations.size || latest.some(f=>!observations.has(f.path)))
          return {skipped:true,removed};
        await vault.trash(file,true);
        resourceState.leases.delete(path);removed++;
      }
      for(const [path,until]of resourceState.leases)if(until<Date.now())resourceState.leases.delete(path);
      if(protectedCount)scheduleCollection();
      return {removed,protected:protectedCount};
    });
  }


  function prepareSnapshot(data, upgrading = false) {
    const assets = new Map();
    const refs = new Map();
    const json = JSON.stringify(data, function (key, value) {
      if (['posterFile','posterSize','posterMtime'].includes(key) && this.poster) return undefined;
      if (key === 'prefix' && this.afterglowAsset) return value;
      if (typeof value !== 'string' || !value.startsWith('data:')) return value;
      const match = /^data:(image|audio)\/([a-zA-Z0-9.+-]*);base64,/.exec(value);
      if (!match || (!upgrading && value.length < 512)) return value;
      if (refs.has(value)) return refs.get(value);

      const payload = value.slice(match[0].length);
      const bytes = Buffer.from(payload, 'base64');
      if (upgrading && (!bytes.length || bytes.toString('base64').replace(/=+$/,'') !== payload.replace(/\s/g,'').replace(/=+$/,'')))
        throw Error('升级暂停，内嵌素材不完整，请检查旧备份。');
      const ext = ({jpeg:'jpg',png:'png',webp:'webp',gif:'gif',mpeg:'mp3',wav:'wav',ogg:'ogg'})[match[2]] || 'bin';
      const name = digest(bytes) + '.' + ext;
      assets.set(name, bytes);
      const ref = {afterglowAsset:name, prefix:match[0]};
      refs.set(value,ref);
      return ref;
    }, 2);
    return {json,assets};
  }
  async function storeAssets(assets) {
    for (const [name, bytes] of assets) {
      const path = media + '/' + name;
      if (await adapter.exists(path)) {
        if (digest(Buffer.from(await adapter.readBinary(path))) !== name.slice(0,64))
          throw Error('素材文件损坏，请检查仓库同步：' + name);
      } else {
        if (!await adapter.exists(media)) await vault.createFolder(media);
        await vault.createBinary(path, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
      }
    }
  }
  async function read(path, field) {
    let raw = null;
    let current;
    if (await adapter.exists(path)) {
      raw = await adapter.read(path);
      const refs = new Map();
      current = JSON.parse(raw, (key, value) => {
        if (value?.afterglowAsset) {
          const id = value.afterglowAsset + ':' + value.prefix;
          if (!refs.has(id)) refs.set(id,value);
          return refs.get(id);
        }
        return value;
      });
      if (!Array.isArray(current?.[field])) throw Error('请检查仓库资料 ' + path);
      for (const ref of refs.values()) {
        const name = ref.afterglowAsset;
        if (!/^[a-f0-9]{64}\.(jpg|png|webp|gif|mp3|wav|ogg|bin)$/.test(name) ||
            !/^data:(image|audio)\/[a-zA-Z0-9.+-]*;base64,$/.test(ref.prefix))
          throw Error('素材引用无效');
        const bytes = Buffer.from(await adapter.readBinary(media + '/' + name));
        if (digest(bytes) !== name.slice(0,64)) throw Error('素材尚未同步完整，请稍后重新加载');
        ref.content = ref.prefix + bytes.toString('base64');
      }
      function restore(record) {
        if (!record || typeof record !== 'object') return;
        for (const [key, child] of Object.entries(record)) {
          if (child?.afterglowAsset) record[key] = child.content;
          else restore(child);
        }
      }
      restore(current);
    } else {
      if (localStorage.getItem(marker + path)) throw Error('等待 Remotely Save 下载 ' + path + ' 后重新加载');
      current = null;
    }
    let pending = Promise.resolve();
    async function write(next) {
      if (!Array.isArray(next?.[field])) throw Error('资料格式错误，已取消保存');
      const {json:text,assets} = prepareSnapshot(next);
      pending = pending.catch(()=>{}).then(() => withResources(async () => {
        if (raw !== null && await adapter.read(path) !== raw)
          throw Error('其他设备已修改资料，请重新打开片库后再编辑。');
        await storeAssets(assets);
        if (text === raw) {
          if (!await adapter.exists(path) || await adapter.read(path) !== raw)
            throw Error('其他设备已修改资料，请重新打开片库后再编辑。');
          return;
        }
        if (raw === null) {
          if (await adapter.exists(path)) throw Error('仓库已有新资料，请重新读取片库后再编辑。');
          await vault.create(path,text);
        } else {
          const file = vault.getAbstractFileByPath(path);
          if (!file) throw Error('请先完成仓库同步再重新打开片库');
          await vault.process(file, previous => {
            if (previous !== raw) throw Error('其他设备已修改资料，请重新打开片库后再编辑。');
            return text;
          });
        }
        raw = text;
        localStorage.setItem(marker + path,'1');
      }));
      pending.finally(scheduleCollection).catch(()=>{});
      return pending;
    }
    if (raw !== null) localStorage.setItem(marker + path,'1');

    return {current,write};
  }
  const migration = {plugin,localStorage,libraryFolder,libraryFile,shelfFile,media,marker,localKey,prepareSnapshot,storeAssets};
  const sweepLegacy = () => withResources(() => {
    const { sweepLegacy: verifyAndRecycle } = require('./legacy-trash');
    return verifyAndRecycle(migration, () => resourceState.closed);
  });
  await withResources(async () => {
    if (!upgradeOnly && !await adapter.exists(libraryFolder)) await vault.createFolder(libraryFolder);
    await migrateLibrary(migration);
    if (!resourceState.legacyTimer && !resourceState.closed && await adapter.exists(libraryFolder+'/升级记录.json')) {
      // Let layout, metadata and pending sync events settle before checking recovery copies.
      resourceState.legacyTimer = setTimeout(() => {
        if (resourceState.closed) return;
        sweepLegacy().then(count => {
          if (count) console.info('Afterglow 已移入系统回收站的旧版重复文件数',count);
        }).catch(() => console.warn('Afterglow 已暂停旧版回收，请检查同步与系统回收站状态。'));
      }, 30000);
      resourceState.legacyTimer.unref?.();
    }
  });
  if (upgradeOnly) return;
  const library = await read(libraryFile,'rows');
  const shelf = await read(shelfFile,'items');
  let ui = {};
  try { ui = JSON.parse(localStorage.getItem(localKey) || '{}'); } catch {}
  scheduleCollection();
  return {library,shelf,ui,sweepLegacy,withResources,protectResource,scheduleCollection,collectResources,saveUi: async state => localStorage.setItem(localKey,JSON.stringify(state))};
}

module.exports = { libraryFolder, vaultLibrary, resourceFolder };
