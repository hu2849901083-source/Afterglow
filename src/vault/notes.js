const { filmLanguageKey, localizeLabel } = require('../ui/language');
function createNoteHandler(plugin) {
  const uiText = value => localStorage.getItem(filmLanguageKey) === 'en' ? localizeLabel(value) : value;
  return async (x, mode) => {
    let existing = movieNote(plugin.app, x);
    if (mode === 'find') return existing ? { basename: existing.basename, path: existing.path } : null;
    if (existing) {
      await plugin.app.workspace.getLeaf('tab').openFile(existing);
      return;
    }
    let v = plugin.app.vault,
      path = '观影随笔/' + x.title.replace(/[\\/:*?"<>|]/g, '-') + '.md';
    let similar = path.replace(/日记\.md$/, '日志.md');
    if (
      similar !== path &&
      !v.getAbstractFileByPath(path) &&
      v.getAbstractFileByPath(similar) &&
      confirm(uiText('发现相近随笔 ' + similar + '，打开它吗？'))
    )
      path = similar;
    if (!v.getAbstractFileByPath('观影随笔')) await v.createFolder('观影随笔');
    let file =
      v.getAbstractFileByPath(path) ||
      (await v.create(path, '---\nafterglow-id: ' + JSON.stringify(String(x.id)) + '\n---\n\n# ' + x.title + '\n\n' + (x.review || '')));
    await plugin.app.workspace.getLeaf('tab').openFile(file);
  };
}

function imageData(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
function movieNote(app, row) {
  const files = app.vault.getMarkdownFiles();
  const linked = files.filter(file => {
    const meta = app.metadataCache.getFileCache(file)?.frontmatter;
    return meta && (String(meta['afterglow-id'] || '') === String(row.id) ||
      (row.douban && String(meta.douban || '') === String(row.douban)));
  });
  if (linked.length === 1) return linked[0];
  if (linked.length > 1) throw Error('多篇笔记关联了同一影片，请保留唯一的 afterglow-id 或豆瓣关联。');
  const name = row.title.replace(/[\\/:*?"<>|]/g, '-');
  const names = [name];
  if (name.endsWith('日记')) names.push(name.slice(0, -2) + '日志');
  const conventional = names.map(n => app.vault.getAbstractFileByPath('观影随笔/' + n + '.md')).filter(Boolean);
  if (conventional.length === 1) return conventional[0];
  const exact = files.filter(file => names.includes(file.basename));
  if (exact.length > 1) throw Error('发现多篇同名笔记，请在目标笔记属性中填写 afterglow-id。');
  return exact[0] || null;
}
async function vaultFrames(app, row) {
  const vault = app.vault;
  const note = movieNote(app, row);
  const images = new Map();
  const valid = file => file && /^(jpg|jpeg|png|webp)$/i.test(file.extension) && file.stat.size <= 8 * 1024 * 1024;
  if (note) {
    // Read current content on every picker opening, including newly pasted screenshots.
    const content = await vault.read(note);
    const links = [...content.matchAll(/!\[\[([^\]\n]+)\]\]|!\[[^\]\n]*\]\(\s*(<[^>]+>|[^\s)]+)(?:\s+[^)]*)?\)/g)];
    for (const match of links) {
      let link = (match[1] || match[2]).split('|')[0].replace(/^<|>$/g, '').split('#')[0];
      try { link = decodeURIComponent(link); } catch {}
      const file = app.metadataCache.getFirstLinkpathDest(link, note.path);
      if (valid(file)) images.set(file.path, file);
    }
  }
  // Existing libraries may keep screenshots named after the movie outside its note.
  const prefixes = [row.title.trim()];
  if (row.title.endsWith('日记')) prefixes.push(row.title.slice(0, -2) + '日志');
  for (const file of vault.getFiles().filter(valid).sort((a,b) => b.stat.mtime-a.stat.mtime)) {
    if (prefixes.some(title => title && file.basename.startsWith(title) && /^(?:$|[\s_.\-·（(])/.test(file.basename.slice(title.length)))) images.set(file.path, file);
  }
  return [...images.values()].slice(0, 160).map(file => async () => {
    const type = file.extension.toLowerCase().replace(/^jpg$/, 'jpeg');
    return imageData(new Blob([await vault.readBinary(file)], { type: 'image/' + type }));
  });
}

module.exports = { imageData, movieNote, vaultFrames, createNoteHandler };
