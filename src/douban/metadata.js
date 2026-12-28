const { withViewings, viewingDays } = require('../domain/viewings');

function dbTitle(name) {
  return (name || '').split(/\s+\/\s+/)[0].trim();
}
function dbNormalize(name) {
  return dbTitle(name)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\p{P}\s]/gu, '');
}
function dbProfile(s) {
  let id = s
    .trim()
    .match(/^(?:https:\/\/(?:www|movie)\.douban\.com\/people\/)?([A-Za-z0-9_-]{1,80})(?:\/.*)?$/)?.[1];
  if (!id) throw Error('请输入公开 ID 或豆瓣个人主页链接');
  return id;
}
function parseShelf(html, status) {
  // Detached page parsing. Remove active media and stylesheet sources before using the DOM.
  let doc = new DOMParser().parseFromString(
    html.replace(/\s(src|href)\s*=/gi, ' data-ag-$1='),
    'text/html',
  );
  let count = Number(doc.title.match(/[（(](\d+)[）)]/)?.[1] ?? -1);
  const records = [];
  for (let item of doc.querySelectorAll('.grid-view .item')) {
    let id = item
      .querySelector('.pic a,.title a')
      ?.getAttribute('data-ag-href')
      ?.match(/subject\/(\d+)/)?.[1];
    let title = item.querySelector('.title em')?.textContent.trim();
    if (!id || !title) continue;
    let marked = item.querySelector('.date')?.textContent?.trim() || '';
    let stars = Number(item.innerHTML.match(/rating([1-5])-t/)?.[1] || 0);
    let poster = item.querySelector('.pic img')?.getAttribute('data-ag-src')?.split('?')[0] || '';
    records.push({
      douban: id,
      title,
      status,
      stars,
      marked,
      doubanReview: item.querySelector('.comment')?.textContent.trim() || '',
      date: status === '看过' ? marked : '',
      poster: /^https:\/\/[\w.-]+\.doubanio\.com\//.test(poster) ? poster : '',
    });
  }
  if (count < 0 || (count > 0 && !records.length))
    throw Error('页面不公开、访问受限或格式已变。保留上次数据。');
  return { count, records };
}
async function fetchShelf(id, fetchPage, update, cancelled) {
  const all = new Map();
  for (let [path, status] of [
    ['collect', '看过'],
    ['do', '在看'],
    ['wish', '想看'],
  ]) {
    let offset = 0,
      total = 1;
    while (offset < total) {
      if (cancelled()) throw Error('已取消，保留上次结果');
      update('正在读取「' + status + '」 · ' + offset + (offset ? ' / ' + total : ''));
      let url =
        'https://movie.douban.com/people/' +
        id +
        '/' +
        path +
        (offset ? '?start=' + offset + '&sort=time&rating=all&filter=all&mode=grid' : '');
      let resp;
      for (let attempt = 0; attempt < 2; attempt++) {
        if (cancelled()) throw Error('已取消同步');
        let timeout;
        try {
          resp = await Promise.race([
            fetchPage(url),
            new Promise((_, reject) => {
              timeout = setTimeout(() => reject(Error('连接超时，请稍后再试')), 18000);
            }),
          ]);
        } catch (error) {
          if (attempt || cancelled()) throw Error(cancelled() ? '已取消同步' : '网络连接失败或超时，请稍后再试');
        } finally {
          clearTimeout(timeout);
        }
        if (resp && ![408, 500, 502, 503, 504].includes(resp.status)) break;
        if (!attempt) {
          update('连接不稳定，正在重试…');
          await new Promise(resolve => setTimeout(resolve, 1600));
        }
      }
      if (cancelled()) throw Error('已取消同步');
      if (resp.status === 403) throw Error('豆瓣要求验证或限制访问，请点击徽章检查当前仓库的登录状态');
      if (resp.status === 429) throw Error('豆瓣暂时限制访问，请稍后再试');
      if (resp.status === 401) throw Error('豆瓣记录需要登录或未公开');
      if (resp.status === 404) throw Error('未找到豆瓣主页，请检查账号');
      if (resp.status !== 200) throw Error('豆瓣服务暂时不可用（' + resp.status + '）');
      let { count, records } = parseShelf(resp.text, status);
      if (count > 9000 || (offset && total !== count)) throw Error('分页数量发生变化，请稍后刷新');
      total = count;
      for (let row of records) {
        if (all.has(row.douban)) throw Error('分页出现重复条目，本次未写入');
        all.set(row.douban, row);
      }
      offset += records.length;
      if (offset > total) throw Error('返回记录数不符');
      if (offset < total || path !== 'wish') await new Promise((r) => setTimeout(r, 1150));
    }
  }
  return { profile: id, updated: new Date().toISOString(), items: [...all.values()] };
}
function shelfMatcher(rows) {
  const ids = new Map(), titles = new Map(), unlinked = [];
  for (const row of rows) {
    if (row.douban) {
      const id = String(row.douban);
      if (!ids.has(id)) ids.set(id, row);
    } else {
      const key = dbNormalize(row.title);
      if (!titles.has(key)) titles.set(key, []);
      titles.get(key).push(row);
      unlinked.push({row, key});
    }
  }
  return r => matching(r, ids, titles, unlinked);
}

function matching(r, ids, titles, unlinked) {
  const linked = ids.get(String(r.douban));
  if (linked) return { kind: '已关联', local: linked };
  let title = dbNormalize(r.title);
  const candidates = titles.get(title) || [];
  if (candidates.length) return { kind: '待核对', local: candidates.length === 1 ? candidates[0] : null };
  const similar = unlinked.filter(({key:k}) => {
    if (Math.min(k.length, title.length) < 4) return false;
    let short = k.length > title.length ? title : k,
      long = k.length > title.length ? k : title;
    return long.includes(short) || [...long].some((_, i) => long.slice(0, i) + long.slice(i + 1) === short);
  });
  return similar.length
    ? { kind: '待核对', local: similar.length === 1 ? similar[0].row : null }
    : { kind: '未入库' };
}
function doubanCredits(values) {
  const names = values.flatMap(value => String(value || '').split(/[、,，;；\n]+/)).map(name => name.trim()).filter(Boolean);
  return [...new Set(names)].slice(0, 2).join('、');
}

function doubanDetails(html) {
  // Template contents stay inert, including remote images and embedded frames.
  const template = document.createElement('template');
  template.innerHTML = html || '';
  const doc = template.content;
  let metadata = {};
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const data = JSON.parse(script.textContent);
      const entries = Array.isArray(data) ? data : data['@graph'] || [data];
      metadata = entries.find(item => item.name || item.description || item.actor || item.director) || {};
      if (Object.keys(metadata).length) break;
    } catch {}
  }
  const names = values => [values || []].flat().map(v => typeof v === 'string' ? v : v?.name).filter(Boolean);
  const decoder = document.createElement('textarea');
  const decode = text => {
    if (!text) return '';
    decoder.innerHTML = text;
    return decoder.value.trim();
  };
  const directors = names(metadata.director), writers = names(metadata.author?.length ? metadata.author : metadata.creator);
  for (const label of doc.querySelectorAll('#info .pl')) {
    if (/编剧/.test(label.textContent)) {
      for (let node = label.nextSibling; node && node.nodeName !== 'BR'; node = node.nextSibling) {
        if (node.nodeType === 1) {
          for (const a of node.matches('a') ? [node] : node.querySelectorAll('a')) writers.push(a.textContent.trim());
        }
      }
    }
  }
  const cast = names(metadata.actor);
  for (const node of doc.querySelectorAll('[rel="v:directedBy"]')) directors.push(node.textContent.trim());
  for (const node of doc.querySelectorAll('[rel="v:starring"]')) cast.push(node.textContent.trim());
  const join = list => doubanCredits(list.map(decode));
  return {
    ...metadata,
    name: metadata.name || doc.querySelector('h1 [property="v:itemreviewed"]')?.textContent?.trim() || '',
    summary: decode(doc.querySelector('[property="v:summary"]')?.textContent || metadata.description),
    directorText: join([...directors, ...writers]), castText: join(cast),
  };
}

function dbCombine(local, db, adopt) {
  const row = local
    ? { ...local }
    : {
        id: 'db-' + db.douban,
        title: dbTitle(db.title),
        stars: db.stars || 0,
        status: db.status,
        date: db.date || '',
        tags: '',
        poster: db.poster,
      };
  row.douban = db.douban;
  row.doubanMarked = db.marked;
  row.doubanStatus = db.status;
  row.doubanStars = db.stars;
  if (db.doubanReview) row.doubanReview = db.doubanReview;
  if (!row.poster) row.poster = db.poster;
  for (const key of ['summary', 'director', 'cast']) {
    if (String(row[key] || '').trim()) continue;
    if (key === 'summary') {
      if (typeof db.summary === 'string') row.summary = db.summary;
    } else if (db[key]) {
      row[key] = doubanCredits([db[key]].flat());
    }
  }
  if (adopt) {
    row.stars = db.stars || row.stars;
    row.status = db.status;
    if (db.date) return withViewings(row, [...viewingDays(row), db.date]);
  }
  return row;
}

module.exports = { doubanDetails, shelfMatcher, dbProfile, fetchShelf, dbTitle, dbCombine };
