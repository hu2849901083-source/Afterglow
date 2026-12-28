const fs = require('fs'), vm = require('vm'), assert = require('assert'), crypto = require('crypto');
const code = fs.readFileSync(__dirname + '/../src/vault/library.js', 'utf8');
const jpg = Buffer.from(require('../src/settings/artwork').introPoster.split(',')[1], 'base64');
const path = 'Afterglow/资源/' + crypto.createHash('sha256').update(jpg).digest('hex') + '.jpg';
let store = new Map(), writes = 0, downloads = 0;
const adapter = { exists: async (p) => store.has(p), readBinary: async (p) => { if (!store.has(p))
        throw Error('missing'); return store.get(p); }, read: async (p) => store.get(p), stat: async (p) => store.has(p) ? { size: store.get(p).length, mtime: 1 } : null };
const vault = { adapter, getName: () => 'test', createFolder: async (p) => store.set(p, Buffer.alloc(0)), createBinary: async (p, b) => { writes++; store.set(p, Buffer.from(b)); }, create: async (p, s) => store.set(p, s), getAbstractFileByPath: p => ({ path: p }), process: async (f, fn) => store.set(f.path, fn(store.get(f.path))) };
const plugin = { app: { vault }, manifest: { dir: 'test' }, loadData: async () => null };
const context = { require, Buffer, Uint8Array, Map, Set, JSON, localStorage: { getItem: () => null, setItem: () => { } }, plugin, adapter, vault, libraryFolder: 'Afterglow/数据', resourceFolder: 'Afterglow/资源', storage: { withResources: async (f) => f(), protectResource() { }, scheduleCollection() { } }, setTimeout, clearTimeout, Blob, URL: { createObjectURL: () => 'blob:test', revokeObjectURL: () => { } }, Image: class {
        naturalWidth = 100;
        naturalHeight = 150;
        async decode() { }
    }, douban: { read: async () => { throw Error('unnecessary network'); } }, requestUrl: async () => { downloads++; return { status: 200, arrayBuffer: jpg }; }, console };
vm.createContext(context);
const posters = fs.readFileSync(__dirname + '/../src/vault/posters.js', 'utf8');
context.module = {};
context.require = name => name === './upgrade' ? require('../src/vault/upgrade') : require(name);
vm.runInContext(code, context);
context.getStorage = context.module.exports.vaultLibrary;
const originalRequire = context.require;
context.require = id => id === 'obsidian' ? { requestUrl: context.requestUrl } : id === './library' ? context.libraryExports : originalRequire(id);
context.libraryExports = context.module.exports;
context.module = {};
vm.runInContext('(function(module,require){' + posters + '\n})(module,require)', context);
context.cache = context.module.exports.createPosterCache(vault, context.storage, context.douban);
(async () => { const item = { douban: '123', poster: 'https://img3.doubanio.com/test.jpg' }; item.poster = await context.cache(item, 'Afterglow/资源', false); assert.equal(downloads, 1); assert.equal(writes, 1); assert.equal(item.posterFile, path); for (let i = 0; i < 3; i++)
    item.poster = await context.cache(item, 'Afterglow/资源', false); assert.equal(downloads, 1); assert.equal(writes, 1); const st = await context.getStorage(plugin); await st.shelf.write({ items: [item] }); await st.library.write({ rows: [{ id: 'one', poster: item.poster }] }); assert.equal(writes, 1); const restored = await context.getStorage(plugin); assert.equal(restored.library.current.rows[0].poster, item.poster); assert.equal(restored.shelf.current.items[0].poster, item.poster); item.poster = await context.cache(item, 'Afterglow/资源', true); assert.equal(downloads, 2); assert.equal(writes, 1); const controller = new AbortController(); controller.abort(); await assert.rejects(() => context.cache(item, 'Afterglow/资源', false, controller.signal)); store.set(path, Buffer.from('corrupt')); await assert.rejects(() => context.cache(item, 'Afterglow/资源', false)); assert.equal(downloads, 2); console.log('PASS sync/download once, repeated sync no writes, import shares file, both documents reload, repair no duplicate, cancellation/corruption retained'); })().catch(e => { console.error(e); process.exitCode = 1; });
