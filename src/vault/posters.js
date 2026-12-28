const { requestUrl } = require('obsidian');
const { resourceFolder } = require('./library');

function createPosterCache(vault, storage, douban) {
  const adapter = vault.adapter;
  return async (item, folder, force, signal) => {
    signal?.throwIfAborted();
    if (!folder || /[\\:\x00-\x1f]/.test(folder) ||
        folder.split('/').some(part => !part || part === '..' || part === '.'))
      throw Error('海报目录必须使用仓库内的相对路径');
    if (!/^\d+$/.test(String(item.douban))) throw Error('电影编号无效');
    const media = resourceFolder;
    const hash = bytes => require('crypto').createHash('sha256').update(bytes).digest('hex');
    let bytes;
    // Use the in-memory image, or its already persisted file, before any network request.
    const embedded = item.poster?.startsWith('data:image/jpeg;base64,/9j/');
    if (!force && embedded) bytes = new Uint8Array(Buffer.from(item.poster.slice(23),'base64'));
    else if (force === 'offline' && embedded) bytes = new Uint8Array(Buffer.from(item.poster.slice(23),'base64'));
    else if (!force && item.posterFile && /^(?:Afterglow\/|[^:]+\/)/.test(item.posterFile) &&
        !/[\\:\x00-\x1f]/.test(item.posterFile) && !item.posterFile.split('/').some(p => p === '..' || p === '.') &&
        await adapter.exists(item.posterFile)) bytes = new Uint8Array(await adapter.readBinary(item.posterFile));
    else {
      let url = item.posterSource || (/^https:/.test(item.poster || '') ? item.poster : '');
      if (!/^https:\/\/[\w.-]+\.doubanio\.com\//.test(url)) {
        const page = await douban.read('https://movie.douban.com/subject/' + item.douban + '/', signal);
        signal?.throwIfAborted();
        url = page.text.match(/<img[^>]+src="(https:\/\/[^"]+doubanio\.com\/[^"]+)"[^>]*rel="v:image"/)?.[1] ||
          page.text.match(/<img[^>]+rel="v:image"[^>]+src="([^"]+)"/)?.[1] || '';
      }
      if (!/^https:\/\/[\w.-]+\.doubanio\.com\//.test(url)) throw Error('未找到海报地址');
      item.posterSource = url;
      signal?.throwIfAborted();
      const response = await requestUrl({url, headers:{'Referer':'https://movie.douban.com/', 'User-Agent':'Mozilla/5.0'}, throw:false});
      signal?.throwIfAborted();
      if (response.status !== 200) throw Error('海报下载失败');
      bytes = new Uint8Array(response.arrayBuffer);
    }
    if (bytes.length < 1000 || bytes.length > 10000000 || bytes[0] !== 255 || bytes[1] !== 216 ||
        bytes[bytes.length-2] !== 255 || bytes[bytes.length-1] !== 217) throw Error('海报文件不完整');
    signal?.throwIfAborted();
    const blobUrl = URL.createObjectURL(new Blob([bytes], {type:'image/jpeg'}));
    try {
      const image = new Image();
      image.src = blobUrl;
      await image.decode();
      if (image.naturalWidth < 50 || image.naturalHeight < 50) throw Error('海报尺寸异常');
    } finally { URL.revokeObjectURL(blobUrl); }
    signal?.throwIfAborted();
    const checksum = hash(bytes);
    const path = media + '/' + checksum + '.jpg';
    return storage.withResources(async () => {
      signal?.throwIfAborted();
      storage.protectResource(path);
      if (await adapter.exists(path)) {
        if (hash(new Uint8Array(await adapter.readBinary(path))) !== checksum)
          throw Error('素材文件损坏，请检查仓库同步：' + path);
      } else {
        if (!await adapter.exists(media)) await vault.createFolder(media);
        signal?.throwIfAborted();
        await vault.createBinary(path, bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
      }
      const current = await adapter.stat?.(path);
      item.posterFile = path;
      item.posterSize = bytes.byteLength;
      item.posterMtime = current?.mtime;
      return 'data:image/jpeg;base64,' + Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
    }).finally(storage.scheduleCollection);
  };
}

module.exports = { createPosterCache };
