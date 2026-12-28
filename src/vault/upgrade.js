const { createHash } = require('crypto');

const legacyFolder = 'Afterglow/资料';
const legacyMedia = legacyFolder + '/素材';
const oldPosters = 'Afterglow/附件/海报';
const assetPattern = /^[a-f0-9]{64}\.(jpg|png|webp|gif|mp3|wav|ogg|bin)$/;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

// Migration only reads legacy documents. A separate verified sweep handles recovery copies.
function parseDocument(raw, field, path) {
  let data;
  try { data = JSON.parse(raw.replace(/^\uFEFF/,'')); }
  catch { throw Error('升级暂停，请检查 JSON 文件是否完整：' + path); }
  if (!Array.isArray(data?.[field]) || data[field].some(row => !row || typeof row !== 'object' || Array.isArray(row)))
    throw Error('升级暂停，资料格式异常：' + path);
  return data;
}

function safePosterPath(path) {
  return typeof path === 'string' && !/[\\:\x00-\x1f]/.test(path) &&
    path.split('/').every(part => part && part !== '.' && part !== '..' && !/^[.]|[. ]$/.test(part)) &&
    /\.(jpg|jpeg|png|webp|gif)$/i.test(path);
}

function imagePrefix(bytes) {
  if (bytes[0]===255 && bytes[1]===216 && bytes.at(-2)===255 && bytes.at(-1)===217) return 'data:image/jpeg;base64,';
  if (bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a') return 'data:image/png;base64,';
  if (bytes.subarray(0,4).toString()==='RIFF' && bytes.subarray(8,12).toString()==='WEBP') return 'data:image/webp;base64,';
  if (/^GIF8[79]a/.test(bytes.subarray(0,6).toString())) return 'data:image/gif;base64,';
  throw Error('升级暂停，旧海报不完整，请检查本地文件或等待同步。');
}

async function migrateLibrary({plugin, localStorage, libraryFolder, libraryFile, shelfFile, media, marker, localKey, prepareSnapshot, storeAssets, audit = false}) {
  const vault = plugin.app.vault;
  const adapter = vault.adapter;
  const receiptPath = libraryFolder + '/升级记录.json';
  const targets = [
    {field:'rows', target:libraryFile, source:legacyFolder+'/library.json', fallback:plugin.manifest.dir+'/data.json'},
    {field:'items', target:shelfFile, source:legacyFolder+'/douban.json', fallback:plugin.manifest.dir+'/douban-staging.json'},
  ];
  const exists = path => adapter.exists(path);
  if (!audit && await exists(libraryFile) && await exists(shelfFile)) return;
  const completed = await exists(receiptPath) ? parseReceipt(await adapter.read(receiptPath)) : {};
  const plans = [];
  if (audit && !completed.rows && !completed.items) return;
  const posters = new Map();
  let folder = oldPosters;
  for (const {field,target,source,fallback} of targets) {
    if (audit && completed[field] && !await exists(target)) return;
    if (!audit && await exists(target)) {
      const preview = targets[1];
      if (field==='rows' && !await exists(shelfFile) && (await exists(preview.source) || await exists(preview.fallback)))
        folder = parseDocument(await adapter.read(target),field,target).prefs?.posterFolder || folder;
      continue;
    }
    if (!audit && (completed[field] || localStorage.getItem(marker+target)))
      throw Error('等待同步下载 ' + target + ' 后重新加载，避免恢复过期记录。');
    const hasVaultFile = await exists(source);
    if (!hasVaultFile && localStorage.getItem(marker+source))
      throw Error('请先完成旧版资料同步：' + source);
    const path = hasVaultFile ? source : fallback;
    if (audit && !await exists(path)) continue;
    if (audit && hasVaultFile && await exists(fallback)) {
      // A second legacy snapshot may still depend on the same physical files.
      return;
    }
    if (audit && (!completed[field] || !await exists(target))) return;
    let raw, data;
    if (await exists(path)) {
      raw = await adapter.read(path);
      data = parseDocument(raw,field,path);
    } else if (field==='rows') {
      const previous = await plugin.loadData();
      if (!previous) continue;
      data = parseDocument(JSON.stringify(previous),field,path);
    } else continue;
    if (field==='rows') {
      if (data.prefs!=null && (typeof data.prefs!=='object' || Array.isArray(data.prefs)))
        throw Error('升级暂停，偏好设置格式异常：'+path);
      folder = data.prefs?.posterFolder || folder;
    }
    plans.push({field,target,path,raw,data});
  }
  if (!plans.length) return;
  // Remember indexes already present when the other half arrives on a later sync.
  for (const {field,target} of targets) if (await exists(target)) completed[field] = true;

  if (!audit && !await exists(libraryFolder)) await vault.createFolder(libraryFolder);
  const alternates = new Map();
  const refs = new Set();
  const binary = async path => Buffer.from(await adapter.readBinary(path));
  async function restorePoster(row) {
    const candidates = [row.posterFile];
    if (/^\d+$/.test(String(row.douban))) {
      for (const base of [folder,oldPosters]) candidates.push(base+'/'+row.douban+'.jpg');
    }
    const numbered = oldPosters + '/' + row.douban + '.jpg';
    const hasId = /^\d+$/.test(String(row.douban));
    if (audit && hasId && row.posterFile===numbered) posters.set(row,numbered);
    const ref = row.poster?.afterglowAsset;
    if (ref && !assetPattern.test(ref)) throw Error('升级暂停，海报引用无效');
    if (ref) {
      const paths = alternates.get(ref) || new Set();
      for (const candidate of candidates) if (safePosterPath(candidate)) paths.add(candidate);
      alternates.set(ref,paths);
    }
    if (ref || row.poster?.startsWith?.('data:')) return;
    for (const path of new Set(candidates)) {
      if (!safePosterPath(path) || !await exists(path)) continue;
      const bytes = await binary(path);
      const filename = path.split('/').pop();
      if (assetPattern.test(filename) && sha(bytes)!==filename.slice(0,64)) throw Error('旧海报校验失败：'+filename);
      const prefix = imagePrefix(bytes);
      if (audit && hasId && path===numbered) posters.set(row,numbered);
      if (typeof row.poster==='string' && row.poster.startsWith('https:')) row.posterSource ||= row.poster;
      row.poster = prefix + bytes.toString('base64');
      return;
    }
    if (row.posterFile) throw Error('升级暂停，旧海报文件尚未同步完整，请补齐后重新加载。');
  }
  for (const plan of plans) {
    for (const row of plan.data[plan.field]) await restorePoster(row);
    if (audit) {
      const prefs = plan.data.prefs;
      plan.retain = !!(prefs?.ui && JSON.stringify(prefs.ui)!==localStorage.getItem(localKey));
      if (prefs?.posterFolder && ![legacyMedia,oldPosters,media].includes(prefs.posterFolder)) plan.retain = true;
      if (plan.path.endsWith('/data.json') && Object.keys(plan.data).some(k=>!['rows','prefs'].includes(k))) plan.retain = true;
    }
    if (plan.field==='rows') {
      const prefs = plan.data.prefs ||= {};
      if (prefs.ui && localStorage.getItem(localKey)==null) plan.ui = prefs.ui;
      delete prefs.ui;
      prefs.posterFolder = media;
    }
    // Keep asset objects compact. prepareSnapshot also externalizes embedded images and audio.
    const {json,assets} = prepareSnapshot(plan.data, true);
    if (!audit) plan.text = json;
    JSON.parse(json, (key,value) => {
      if (value?.afterglowAsset) {
        const name = value.afterglowAsset;
        if (typeof name!=='string' || !assetPattern.test(name) ||
            !/^data:(image|audio)\/[a-zA-Z0-9.+-]*;base64,$/.test(value.prefix))
          throw Error('升级暂停，素材引用无效：' + plan.path);
        refs.add(name);
      }
      return value;
    });
    if (audit) {
      const normalized = JSON.parse(json);
      const actual = await adapter.read(plan.target);
      const live = JSON.parse(actual);
      // A first real film or a preference change may arrive during the cleanup grace period.
      // Require every migrated record, preference and metadata field to be preserved.
      const field = plan.field;
      const prior = normalized[field];
      if (!Array.isArray(live?.[field]) || live[field].length < prior.length) return;
      const remaining = new Map();
      for (const row of live[field]) {
        const key = JSON.stringify(row);
        remaining.set(key,(remaining.get(key)||0)+1);
      }
      for (const row of prior) {
        const key = JSON.stringify(row);
        if (!remaining.get(key)) return;
        remaining.set(key,remaining.get(key)-1);
      }
      const retainedFields = {...live,[field]:prior};
      if (field==='rows') {
        for (const [key,value] of Object.entries(normalized.prefs)) {
          if (JSON.stringify(live.prefs?.[key])!==JSON.stringify(value)) return;
        }
        retainedFields.prefs = normalized.prefs;
      }
      if (JSON.stringify(retainedFields)!==JSON.stringify(normalized)) return;
      JSON.parse(actual,(key,value)=>{
        if (key==='afterglowAsset') {
          if (typeof value!=='string' || !assetPattern.test(value)) throw Error('升级检查发现异常素材引用');
          refs.add(value);
        }
        return value;
      });
      plan.targetHash = sha(actual);
      plan.posters = [];
      for (const [i,row] of plan.data[plan.field].entries()) {
        const path = posters.get(row);
        const name = normalized[plan.field][i].poster?.afterglowAsset;
        if (path && name?.endsWith('.jpg')) plan.posters.push({path,name});
      }
    } else await storeAssets(assets);
    // Large legacy documents can include the entire film collection as base64.
    delete plan.data;
    if (plan.raw!==undefined) {
      plan.sourceHash = sha(plan.raw);
      delete plan.raw;
    }
  }
  // Verify both documents' assets before publishing either index. Copy one binary at a time.
  for (const name of refs) {
    let verified = false;
    const destination = media+'/'+name;
    const paths = audit ? [destination] : [destination,legacyMedia+'/'+name,...(alternates.get(name)||[])];
    for (const path of new Set(paths)) {
      if (!await exists(path)) continue;
      const bytes = await binary(path);
      if (sha(bytes)!==name.slice(0,64)) {
        if (path===destination) throw Error('升级暂停，已有资源校验失败：' + name);
        continue;
      }
      if (path!==destination) await storeAssets(new Map([[name,bytes]]));
      verified = path===destination || sha(await binary(destination))===name.slice(0,64);
      break;
    }
    if (!verified) throw Error('升级暂停，素材缺失或损坏，请同步后重新载入：' + name);
  }
  for (const plan of plans) {
    if (plan.sourceHash && sha(await adapter.read(plan.path))!==plan.sourceHash)
      throw Error('升级期间旧资料已改变，请同步后重新加载。');
  }
  if (audit) return {plans,refs};
  for (const {target,text,field,ui} of plans) {
    if (ui && localStorage.getItem(localKey)==null) localStorage.setItem(localKey,JSON.stringify(ui));
    if (!await exists(target)) {
      // Stage and verify before rename so a partial index cannot become the active library.
      const temp = target + '.upgrade-' + sha(text) + '.tmp';
      if (!await exists(temp)) await vault.create(temp,text);
      if (await adapter.read(temp)!==text) {
        // Only retry a damaged staging file named by this exact, verified snapshot.
        const partial = vault.getAbstractFileByPath(temp);
        if (!partial) throw Error('等待仓库同步完成：'+temp);
        await vault.modify(partial,text);
        if (await adapter.read(temp)!==text) throw Error('升级临时文件校验失败：'+temp);
      }
      const file = vault.getAbstractFileByPath(temp);
      if (!file || await exists(target)) throw Error('等待仓库完成同步后重新载入：'+target);
      await vault.rename(file,target);
    }
    if (await adapter.read(target)!==text) throw Error('升级期间已有新资料，请重新载入：'+target);
    completed[field]=true;
    localStorage.setItem(marker+target,'1');
  }
  const receipt = JSON.stringify({schema:1,...completed},null,2);
  if (!await exists(receiptPath)) await vault.create(receiptPath,receipt);
  else {
    const file=vault.getAbstractFileByPath(receiptPath);
    if (!file) throw Error('请等待升级记录同步完成');
    await vault.process(file,raw=>JSON.stringify({schema:1,...parseReceipt(raw),...completed},null,2));
  }
}

function parseReceipt(raw) {
  const value = JSON.parse(raw);
  if (value?.schema!==1) throw Error('升级记录格式异常，请检查同步状态。');
  return Object.fromEntries(['rows','items'].filter(key=>value[key]===true).map(key=>[key,true]));
}

module.exports = { migrateLibrary, legacyFolder, legacyMedia, oldPosters, assetPattern, sha };
