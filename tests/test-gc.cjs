const fs = require('fs'), vm = require('vm'), assert = require('assert'), crypto = require('crypto');
let now = 1000000;
const store = new Map(), stats = new Map(), trash = [];
const write = (p, v) => { store.set(p, v); stats.set(p, { mtime: now, size: Buffer.byteLength(v) }); };
const vault = { adapter: { exists: async (p) => store.has(p), read: async (p) => { if (!store.has(p))
            throw Error('missing'); return store.get(p); }, readBinary: async (p) => { if (!store.has(p))
            throw Error('missing'); return store.get(p); }, stat: async (p) => stats.get(p), list: async (p) => ({ files: [...store.keys()].filter(k => k.startsWith(p + '/')) }) }, getName: () => 'test', createFolder: async (p) => write(p, ''), createBinary: async (p, b) => write(p, Buffer.from(b)), create: async (p, s) => write(p, s), getAbstractFileByPath: p => store.has(p) ? { path: p } : null, process: async (f, fn) => write(f.path, fn(store.get(f.path))), getFiles: () => [...store.keys()].filter(k => k.includes('.') && !k.endsWith('.jpg')).map(path => ({ path })), read: async (f) => store.get(f.path), trash: async (f, system) => { assert(system); trash.push(f.path); store.delete(f.path); stats.delete(f.path); } };
const ctx = { require, Buffer, Map, Set, JSON, Date: { now: () => now }, console, setTimeout: () => ({ unref() { } }), clearTimeout() { }, localStorage: { getItem: () => null, setItem: () => { } } };
vm.createContext(ctx);
const src = fs.readFileSync(__dirname + '/../src/vault/library.js', 'utf8');
ctx.module = {};
ctx.require = name => name === './upgrade' ? require('../src/vault/upgrade') : require(name);
vm.runInContext(src, ctx);
ctx.open = ctx.module.exports.vaultLibrary;
const plugin = { app: { vault, metadataCache: { resolvedLinks: {} } }, loadData: async () => null, manifest: { dir: 'none' } };
const image = n => 'data:image/jpeg;base64,' + Buffer.alloc(1024, n).toString('base64');
const name = n => crypto.createHash('sha256').update(Buffer.alloc(1024, n)).digest('hex') + '.jpg';
(async () => { let s = await ctx.open(plugin); await s.library.write({ rows: [{ id: 1, poster: image(1), posterFile: 'old.jpg' }], prefs: {} }); await s.shelf.write({ items: [{ douban: 1, poster: image(1) }] }); assert(!store.get('Afterglow/数据/片库.json').includes('posterFile')); now += 700000; await s.library.write({ rows: [{ id: 1, poster: image(2) }], prefs: {} }); await s.collectResources(); assert(store.has('Afterglow/资源/' + name(1)), 'snapshot still uses image'); await s.shelf.write({ items: [] }); await s.collectResources(); assert(!store.has('Afterglow/资源/' + name(1))); write('观影笔记.md', '![[Afterglow/资源/' + name(2) + ']]'); await s.library.write({ rows: [], prefs: {} }); now += 700000; await s.collectResources(); assert(store.has('Afterglow/资源/' + name(2)), 'note protects image'); store.delete('观影笔记.md'); await s.collectResources(); assert(!store.has('Afterglow/资源/' + name(2))); await s.library.write({ rows: [{ id: 2, poster: image(2) }], prefs: {} }); assert(store.has('Afterglow/资源/' + name(2)), 'readd after gc'); await s.library.write({ rows: [], prefs: {} }); await s.collectResources(); assert(store.has('Afterglow/资源/' + name(2)), 'grace period'); now += 700000; write('Afterglow/数据/豆瓣预览.json', 'broken'); await assert.rejects(() => s.collectResources()); assert(store.has('Afterglow/资源/' + name(2))); console.log('PASS replace/delete/resync cross-document sharing, note embeds, grace, corrupt JSON skip, re-add after GC, obsolete poster metadata removed'); })().catch(e => { console.error(e); process.exitCode = 1; });
