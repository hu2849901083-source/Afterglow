const dramaFlags = new Map([
  ['国产剧','cn'], ['美剧','us'], ['韩剧','kr'], ['日剧','jp'], ['英剧','gb'], ['港台','hktw'],
  ['法国','fr'], ['意大利剧','it'], ['泰国','th'], ['印度','in'],
]);
function tagName(tag) {
  if (tag === '大陆') return '国产剧';
  if (tag === '意大利') return '意大利剧';
  return tag;
}
function flagFor(tag) {
  tag = tagName(tag);
  if (['台剧','台湾','中国台湾','港剧','香港','中国香港'].includes(tag)) return 'hktw';
  if (['中国','中国大陆','国产剧','内地'].includes(tag)) return 'cn';
  return dramaFlags.get(tag);
}
function showDramaFlag(node, tag) {
  const flag = flagFor(tag);
  if (!flag) return;
  node.replaceChildren();
  node.classList.add('dramaFlag', 'flag-' + flag);
  const names = {cn:'国产剧', hktw:'香港/台湾剧', fr:'法国剧', it:'意大利剧', th:'泰剧', in:'印度剧'};
  const label = names[flag] || tag;
  node.setAttribute('aria-label', label);
  node.title = label;
}
const originLabels = new Set([
  '美国','韩国','日本','英国','中国','中国大陆','内地','国产剧','香港','中国香港','台湾','中国台湾','澳门','中国澳门',
  '法国','德国','意大利','西班牙','泰国','印度','俄罗斯','加拿大','澳大利亚','新西兰','新加坡','马来西亚',
  '巴西','墨西哥','丹麦','挪威','瑞典','芬兰','冰岛','波兰','荷兰','比利时','瑞士','奥地利','伊朗','土耳其',
  '港剧','法剧','德剧','泰剧','俄剧','西剧','澳剧','欧美','日韩','港台',
]);
function isOrigin(tag) {
  return dramaFlags.has(tagName(tag)) || originLabels.has(tag) ||
    (tag.endsWith('剧') && originLabels.has(tag.slice(0,-1)));
}
function displayTags(tags) {
  const seenFlags = new Set();
  return (tags || '').split(/\s+/).filter(Boolean)
    .sort((a,b) => Number(isOrigin(b)) - Number(isOrigin(a)))
    .filter(tag => {
      const flag = flagFor(tag);
      if (!flag) return true;
      if (seenFlags.has(flag)) return false;
      seenFlags.add(flag);
      return true;
    });
}
function cinemaMenus(root) {
  const doc = root.ownerDocument;
  const abort = new doc.defaultView.AbortController();
  let popup, owner;
  function close(focus = false) {
    popup?.remove();
    popup = null;
    owner?.setAttribute('aria-expanded','false');
    if(focus && owner?.isConnected) owner.focus({preventScroll:true});
    owner = null;
  }
  function open(control) {
    close();
    owner = control;
    owner.setAttribute('aria-expanded','true');
    popup = doc.createElement('div');
    popup.className='agPicker';
    popup.popover='auto';
    popup.setAttribute('role','dialog');
    popup.setAttribute('aria-label',control.getAttribute('aria-label') || control.title || '选择');
    (control.closest('dialog') || root).append(popup);
    popup.addEventListener('toggle',e=>{if(e.target===popup&&e.newState==='closed')close();});
    const choose = value => {
      const target=owner;
      close(true);
      if(target.value===value)return;
      target.value=value;
      target.dispatchEvent(new Event('input',{bubbles:true}));
      target.dispatchEvent(new Event('change',{bubbles:true}));
    };
    const button = (label,fn,selected=false) => {
      const b=doc.createElement('button');
      b.type='button';
      b.textContent=label;
      b.className=selected?'chosen':'';
      b.onclick=fn;
      return b;
    };
    if(control.matches('select')){
      const movieLinks = control.classList.contains('dbLinkSelect');
      if (movieLinks) popup.classList.add('dbLinkPicker');
      if(control.options.length<=6 && !movieLinks)popup.classList.add('agPickerCompact');
      const list=doc.createElement('div');
      list.className='agPickerList';
      list.setAttribute('role','listbox');
      let query='';
      function render(){
        list.replaceChildren();
        for(const option of control.options){
          if(!option.text.toLowerCase().includes(query))continue;
          const b=button(option.text,()=>choose(option.value),option.selected);
          if (control.classList.contains('libraryTagSelect')) showDramaFlag(b, option.value);
          if (movieLinks) {
            b.textContent = '';
            const mark = doc.createElementNS('http://www.w3.org/2000/svg','svg');
            mark.setAttribute('viewBox','0 0 32 32');
            mark.setAttribute('aria-hidden','true');
            mark.innerHTML = option.value
              ? '<rect x="5" y="5" width="22" height="22" rx="2"/><path d="M10 5v22M22 5v22M5 11h5m-5 10h5m12-10h5m-5 10h5M14 12l5 4-5 4z"/>'
              : '<rect x="5" y="7" width="22" height="18" rx="2"/><path d="M11 7v18M16 16h7m-3.5-3.5v7"/>';
            b.append(mark);
            const text = doc.createElement('span');
            text.className = 'dbLinkText';
            const parts = option.text.split(/\s+·\s+/);
            const name = doc.createElement('strong');
            name.textContent = parts.shift();
            text.append(name);
            const detail = doc.createElement('small');
            detail.textContent = parts.join(' · ') || (option.value ? '片库影片' : '新建片库记录');
            text.append(detail);
            b.append(text);
          }
          b.disabled=option.disabled;
          b.setAttribute('role','option');
          b.setAttribute('aria-selected',String(option.selected));
          list.append(b);
        }
        if(!list.children.length)list.textContent='没有匹配项';
      }
      if(control.options.length>9){
        const search=doc.createElement('input');
        search.type='search';
        search.placeholder='搜索选项';
        search.setAttribute('aria-label','搜索选项');
        search.oninput=()=>{query=search.value.trim().toLowerCase();render();};
        popup.append(search);
      }
      popup.append(list);
      render();
    } else if(control.type==='month') {
      let year=Number(control.value.slice(0,4)) || new Date().getFullYear();
      const header=doc.createElement('div');
      header.className='agPickerYear';
      const caption=doc.createElement('input');
      caption.type='number';
      caption.min=1000;
      caption.max=9999;
      caption.value=year;
      caption.setAttribute('aria-label','年份');
      const grid=doc.createElement('div');
      grid.className='agPickerMonths';
      function render(){
        caption.value=year;
        grid.replaceChildren();
        for(let m=1;m<=12;m++){
          const value=year+'-'+String(m).padStart(2,'0');
          grid.append(button(m+'月',()=>choose(value),control.value===value));
        }
      }
      header.append(button('‹',()=>{year=Math.max(1000,year-1);render()}),caption,button('›',()=>{year=Math.min(9999,year+1);render()}));
      caption.onchange=()=>{year=Math.max(1000,Math.min(9999,Number(caption.value)||year));render()};
      popup.append(header,grid);
      render();
    } else {
      popup.classList.add('agDatePicker');
      const min=control.min || '1000-01-01';
      const max=control.max || '9999-12-31';
      const now=new Date();
      const todayKey=String(now.getFullYear()).padStart(4,'0')+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
      const watched = control.watchDays;
      if (watched) popup.classList.add('watchCalendar');
      const initial=/^\d{4}-\d{2}-\d{2}$/.test(control.value) ? control.value : todayKey;
      let year=Number(initial.slice(0,4));
      let month=Number(initial.slice(5,7));
      let monthView=false;
      const head=doc.createElement('div');
      head.className='agDateHead';
      const grid=doc.createElement('div');
      grid.className='agDateGrid';
      const footer=doc.createElement('div');
      footer.className='agDateFooter';
      const key=(y,m,d)=>String(y).padStart(4,'0')+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');
      const inRange=value=>value>=min&&value<=max;
      const shift=n=>{
        const index=year*12+month-1+n*(monthView?12:1);
        year=Math.max(1000,Math.min(9999,Math.floor(index/12)));
        month=Math.max(1,Math.min(12,index-year*12+1));
        render();
      };
      function render(){
        head.replaceChildren();
        const prev=button('‹',()=>shift(-1));
        prev.setAttribute('aria-label',monthView?'上一年':'上个月');
        prev.disabled=year===1000&&(monthView||month===1);
        const title=button(year+'年'+month+'月',()=>{monthView=!monthView;render()});
        title.className='agDateTitle';
        title.setAttribute('aria-label','选择年月');
        const next=button('›',()=>shift(1));
        next.setAttribute('aria-label',monthView?'下一年':'下个月');
        next.disabled=year===9999&&(monthView||month===12);
        head.append(prev,title,next);
        grid.replaceChildren();
        grid.classList.toggle('agDateMonths',monthView);
        if(monthView){
          for(let m=1;m<=12;m++){
            const value=key(year,m,1).slice(0,7);
            const b=button(m+'月',()=>{month=m;monthView=false;render()},m===month);
            if (watched) {
              const total = [...watched].filter(v => v.startsWith(value)).length;
              if (total) b.textContent += ' · ' + total;
            }
            b.disabled=value+'-31'<min||value+'-01'>max;
            grid.append(b);
          }
        } else {
          for(const label of ['一','二','三','四','五','六','日']){
            const day=doc.createElement('span');day.textContent=label;day.className='agDateWeek';grid.append(day);
          }
          const first=(new Date(year,month-1,1).getDay()+6)%7;
          const days=new Date(year,month,0).getDate();
          for(let i=0;i<first;i++)grid.append(doc.createElement('span'));
          for(let d=1;d<=days;d++){
            const value=key(year,month,d);
            const b=button(String(d),()=>{
              if (!watched) return choose(value);
              control.selectViewing(value);
              render();
            },watched ? watched.has(value) : control.value===value);
            if (watched) b.setAttribute('aria-pressed',String(control.value === value));
            b.disabled=watched ? !watched.has(value) : !inRange(value) || !!control.watchMarks?.has(value);
            b.setAttribute('aria-label',value);
            if(value===todayKey)b.classList.add('today');
            grid.append(b);
          }
        }
        footer.replaceChildren();
        if (watched) {
          const log = doc.createElement('div');
          log.className = 'watchLog';
          const sorted = [...watched].sort();
          for (const [i, day] of sorted.entries()) {
            const jump = button(watchNumber(i + 1) + '    ' + day, () => {
              control.selectViewing(day);
              year = Number(day.slice(0, 4));
              month = Number(day.slice(5, 7));
              monthView = false;
              render();
            }, day === control.value);
            jump.setAttribute('aria-pressed', String(day === control.value));
            log.prepend(jump);
          }
          footer.append(log);
          const current = log.querySelector('[aria-pressed=true]');
          if (current) {
            const alignCurrent = () => {
              if (!log.isConnected) return;
              const top = current.getBoundingClientRect().top - log.getBoundingClientRect().top + log.scrollTop;
              log.scrollTop = top - (log.clientHeight - current.offsetHeight) / 2;
            };
            alignCurrent();
            requestAnimationFrame(alignCurrent);
          }
          return;
        }
        if(!control.required)footer.append(button('清除',()=>choose('')));
        const todayButton=button('今天',()=>choose(todayKey));
        todayButton.disabled=!inRange(todayKey);
        footer.append(todayButton);
      }
      popup.append(head,grid,footer);
      render();
    }
    popup.onkeydown=e=>{
      const keys=['ArrowDown','ArrowUp','Home','End'];
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);return;}
      if(!keys.includes(e.key)||e.target.matches('input'))return;
      e.preventDefault();
      const buttons=[...popup.querySelectorAll('button:not(:disabled)')];
      const i=buttons.indexOf(doc.activeElement);
      const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;
      buttons[next]?.focus();
    };
    popup.showPopover();
    const r=control.getBoundingClientRect();
    const width=Math.min(Math.max(r.width,control.matches('select')?(popup.classList.contains('agPickerCompact')?150:240):control.type==='date'||control.watchDays?310:270),doc.defaultView.innerWidth-20);
    popup.style.width=width+'px';
    const h=popup.getBoundingClientRect().height;
    popup.style.left=Math.max(10,Math.min(r.left,doc.defaultView.innerWidth-width-10))+'px';
    popup.style.top=Math.max(10,Math.min(r.bottom+6,doc.defaultView.innerHeight-h-10))+'px';
    (popup.querySelector('input[type=search]') || (control.watchDays && popup.querySelector('.agDateGrid button[aria-pressed=true]')) ||
      popup.querySelector('button.chosen') || popup.querySelector('button'))?.focus();
  }
  function control(e){
    const target=e.target.closest('select,input[type=month],input[type=date],.watchDates');
    return target && !target.disabled && root.contains(target)?target:null;
  }
  root.addEventListener('pointerdown',e=>{
    const target=control(e);
    if(!target||e.button!==0)return;
    e.preventDefault();
    e.stopPropagation();
  },{capture:true,signal:abort.signal});
  root.addEventListener('click',e=>{
    const target=control(e);
    if(!target)return;
    e.preventDefault();
    e.stopPropagation();
    open(target);
  },{capture:true,signal:abort.signal});
  root.addEventListener('keydown',e=>{
    const target=control(e);
    if(!target||!['Enter',' ','ArrowDown','ArrowUp','F4'].includes(e.key))return;
    e.preventDefault();
    e.stopPropagation();
    open(target);
  },{capture:true,signal:abort.signal});
  return ()=>{close();abort.abort()};
}

function attachHolo(card) {
  const face = document.createElement('div');
  face.className = 'posterTiltFace';
  face.append(...card.childNodes);
  card.append(face);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  function reset() {
    card.style.setProperty('--holo-x', '0deg');
    card.style.setProperty('--holo-y', '0deg');
    card.style.setProperty('--holo-scale', '1');
  }
  function track(event) {
    if (event.pointerType === 'touch' || reduce.matches) return;
    const rect = card.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, (event.clientX - rect.left) / rect.width * 2 - 1));
    const y = Math.max(-1, Math.min(1, (event.clientY - rect.top) / rect.height * 2 - 1));
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      card.style.setProperty('--holo-x', -y * 30 + 'deg');
      card.style.setProperty('--holo-y', x * 30 + 'deg');
      card.style.setProperty('--holo-scale', '1.065');
    });
  }
  function leave() {
    cancelAnimationFrame(frame);
    if (reduce.matches) { reset(); return; }
    const x = parseFloat(card.style.getPropertyValue('--holo-x')) || 0;
    const y = parseFloat(card.style.getPropertyValue('--holo-y')) || 0;
    const scale = parseFloat(card.style.getPropertyValue('--holo-scale')) || 1;
    const start = performance.now();
    function settle(now) {
      const progress = Math.min(1, (now - start) / 420);
      const remaining = Math.pow(1 - progress, 3);
      card.style.setProperty('--holo-x', x * remaining + 'deg');
      card.style.setProperty('--holo-y', y * remaining + 'deg');
      card.style.setProperty('--holo-scale', 1 + (scale - 1) * remaining);
      if (progress < 1) frame = requestAnimationFrame(settle);
      else reset();
    }
    frame = requestAnimationFrame(settle);
  }
  card.addEventListener('pointermove', track);
  card.addEventListener('pointerenter', track);
  card.addEventListener('pointerleave', leave);
  card.addEventListener('pointercancel', leave);
  reduce.addEventListener('change', leave);
  return () => {
    cancelAnimationFrame(frame);
    reset();
    card.removeEventListener('pointermove', track);
    card.removeEventListener('pointerenter', track);
    card.removeEventListener('pointerleave', leave);
    card.removeEventListener('pointercancel', leave);
    reduce.removeEventListener('change', leave);
  };
}

const sites = ['gaze.red', 'gaze.show', 'gazes.top'];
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

const today = () => {
  let d = new Date();
  return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
function watchNumber(number) {
  return number === 1 ? '初看' : number + '刷';
}
function viewingDays(row) {
  return [...new Set([row.date, ...(row.replays || [])].filter(Boolean))].sort();
}
function withViewings(row, days) {
  const [date = '', ...replays] = [...new Set(days)].sort();
  return { ...row, date, replays };
}
function orderedFilm(row) {
  if (!row.replays?.length) return row;
  const days = viewingDays(row);
  if (days.length === row.replays.length + 1 && days[0] === row.date &&
      row.replays.every((value, i) => days[i + 1] === value)) return row;
  return withViewings(row, days);
}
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

function safeWebsite(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password) throw Error('请输入有效的 HTTPS 网址');
  return url.href;
}

function isDoubanPage(value) {
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
    (url.hostname === 'douban.com' || url.hostname.endsWith('.douban.com'));
}

// Match Obsidian Web Viewer's own vault partition. Electron manages the session.
function doubanBrowser(app, host) {
  function matchingTab(url) {
    return app.workspace.getLeavesOfType('webviewer').find(leaf => {
      const current = leaf.getViewState().state?.url || leaf.view?.webview?.src;
      return current && current.replace(/[/]$/, '') === url.replace(/[/]$/, '');
    });
  }
  async function open(url) {
    if (!isDoubanPage(url)) throw Error('无效的豆瓣链接');
    const leaf = matchingTab(url);
    if (leaf) return app.workspace.revealLeaf(leaf);
    await app.workspace.getLeaf('tab').setViewState({
      type:'webviewer', active:true, state:{url, title:url, navigate:true},
    });
  }
  // Only reuse an idle guest within the same serial sync or import.
  let idle;
  function releaseGuest() {
    if (!idle) return;
    clearTimeout(idle.timer);
    idle.signal.removeEventListener('abort', releaseGuest);
    idle.view.remove();
    idle = null;
  }
  function acquireGuest(partition, signal) {
    if (idle && idle.signal === signal && idle.partition === partition && idle.view.isConnected) {
      const {view, timer} = idle;
      clearTimeout(timer);
      signal.removeEventListener('abort', releaseGuest);
      idle = null;
      return view;
    }
    releaseGuest();
    const view = host.ownerDocument.createElement('webview');
    view.setAttribute('partition', partition);
    view.setAttribute('webpreferences', 'sandbox=yes,contextIsolation=yes,nodeIntegration=no');
    view.setAttribute('aria-hidden','true');
    view.style.cssText = 'position:absolute;left:-1200px;top:0;width:1024px;height:720px;visibility:hidden;pointer-events:none';
    view.tabIndex = -1;
    return view;
  }
  async function read(url, signal) {
    signal?.throwIfAborted();
    const target = new URL(url);
    if (target.origin !== 'https://movie.douban.com' ||
        !/^[/](subject[/]\d+|people[/][\w-]+[/](collect|do|wish))[/]?$/.test(target.pathname))
      throw Error('无效的豆瓣条目或影仓地址');
    const partition = app.getWebviewPartition?.();
    if (!partition) throw Error('无法识别当前仓库的网页会话，请更新 Obsidian 桌面版。');
    const script = `(() => {
      const expected = new URL(${JSON.stringify(url)});
      if (location.origin !== expected.origin ||
          location.pathname.replace(/[/]$/, '') !== expected.pathname.replace(/[/]$/, '') ||
          location.search !== expected.search) return {status:403,text:''};
      if (/访问过于频繁|请求过于频繁/.test(document.title)) return {status:429,text:''};
      if (/登录豆瓣|安全验证|访问异常/.test(document.title) || /login and retry/i.test(document.body.innerText.slice(0,180)))
        return {status:403,text:''};
      if (expected.pathname.startsWith('/subject/')) {
        const parts = document.querySelectorAll('h1, #info, #mainpic, [property="v:summary"], [rel="v:directedBy"], [rel="v:starring"], script[type="application/ld+json"]');
        return {status:200,text:Array.from(parts,n=>n.outerHTML).join('')};
      }
      const content = document.querySelector('#content');
      if (!content) return {status:403,text:''};
      return {status:200,text:(document.querySelector('title')?.outerHTML || '') + content.outerHTML};
    })()`;
    const active = matchingTab(url)?.view?.webview;
    if (active && active.partition === partition) {
      try {
        const current = active.getURL();
        if (current && !active.isLoading()) {
          const result = await active.executeJavaScript(script);
          if (result.text || result.status === 403 || result.status === 429) return result;
        }
      } catch { /* The tab may have closed during navigation. */ }
    }
    signal?.throwIfAborted();
    const view = acquireGuest(partition, signal);
    let timer, cancel, result;
    const events = new AbortController();
    try {
      result = await new Promise((resolve,reject) => {
        cancel = () => reject(Error('已取消读取'));
        signal?.addEventListener('abort', cancel, {once:true});
        if (signal?.aborted) return cancel();
        timer = setTimeout(() => reject(Error('豆瓣页面加载超时')), 17000);
        view.addEventListener('did-fail-load', event => {
          if (event.isMainFrame && event.errorCode !== -3) reject(Error('豆瓣页面加载失败，请检查网络'));
        }, {signal:events.signal});
        view.addEventListener('did-finish-load', async () => {
          try { resolve(await view.executeJavaScript(script)); }
          catch { reject(Error('无法读取豆瓣条目，请在内置浏览器检查页面')); }
        }, {once:true, signal:events.signal});
        view.src = url;
        if (!view.isConnected) host.append(view);
        if (typeof view.executeJavaScript !== 'function') reject(Error('请使用支持网页浏览器的 Obsidian 桌面版'));
      });
      return result;
    } finally {
      clearTimeout(timer);
      events.abort();
      signal?.removeEventListener('abort', cancel);
      if (signal && !signal.aborted && view.isConnected && result?.status === 200 && !idle) {
        idle = {view, signal, partition, timer:setTimeout(releaseGuest, 2100)};
        signal.addEventListener('abort', releaseGuest, {once:true});
      } else view.remove();
    }
  }
  return {open, read};
}

const libraryFolder = 'Afterglow/资料';
const libraryFile = libraryFolder + '/library.json';
const shelfFile = libraryFolder + '/douban.json';

async function vaultLibrary(plugin) {
  const vault = plugin.app.vault;
  const adapter = vault.adapter;
  const localKey = 'afterglow-ui-' + (adapter.getBasePath?.() || vault.getName());
  const marker = localKey + '-vault';
  const media = libraryFolder + '/素材';
  const digest = bytes => require('crypto').createHash('sha256').update(bytes).digest('hex');
  const known = new Set();
  // Keep only the previous snapshot's references. Reuse unchanged base64 strings across saves.
  const assetRefs = new Map();
  async function encode(data) {
    const assets = new Map();
    const used = new Set();
    const json = JSON.stringify(data, (key, value) => {
      if (typeof value !== 'string' || !value.startsWith('data:')) return value;
      const match = /^data:(image|audio)\/([a-zA-Z0-9.+-]*);base64,/.exec(value);
      if (!match || value.length < 512) return value;
      used.add(value);
      const previous = assetRefs.get(value);
      if (previous && known.has(previous.afterglowAsset)) {
        if (!assets.has(previous.afterglowAsset)) assets.set(previous.afterglowAsset, null);
        return previous;
      }
      const bytes = Buffer.from(value.slice(match[0].length),'base64');
      const ext = ({jpeg:'jpg',png:'png',webp:'webp',gif:'gif',mpeg:'mp3',wav:'wav',ogg:'ogg'})[match[2]] || 'bin';
      const name = digest(bytes) + '.' + ext;
      assets.set(name, bytes);
      const ref = {afterglowAsset:name, prefix:match[0]};
      assetRefs.set(value,ref);
      return ref;
    }, 2);
    for (const value of assetRefs.keys()) {
      if (!used.has(value)) assetRefs.delete(value);
    }
    for (const [name, bytes] of assets) {
      const path = media + '/' + name;
      if (await adapter.exists(path)) {
        if (!known.has(name) && digest(Buffer.from(await adapter.readBinary(path))) !== name.slice(0,64))
          throw Error('素材文件损坏，请检查仓库同步：' + name);
      } else {
        if (!bytes) throw Error('素材尚未同步完整，请稍后重新加载');
        if (!await adapter.exists(media)) await vault.createFolder(media);
        await vault.createBinary(path, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
      }
      known.add(name);
    }
    return json;
  }
  async function read(path, field, legacy) {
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
        known.add(name);
        ref.content = ref.prefix + bytes.toString('base64');
        assetRefs.set(ref.content,{afterglowAsset:name,prefix:ref.prefix});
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
      current = await legacy();
    }
    let pending = Promise.resolve();
    function write(next) {
      pending = pending.catch(()=>{}).then(async () => {
        const text = await encode(next);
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
      });
      return pending;
    }
    if (raw !== null) localStorage.setItem(marker + path,'1');
    else if (current) await write(current);
    return {current,write};
  }
  if (!await adapter.exists(libraryFolder)) await vault.createFolder(libraryFolder);
  const library = await read(libraryFile,'rows',async () => {
    const data = await plugin.loadData();
    if (!data) return null;
    if (!Array.isArray(data.rows)) throw Error('资料格式错误，请检查 data.json');
    if (data.prefs?.ui) localStorage.setItem(localKey, JSON.stringify(data.prefs.ui));
    const prefs = {...data.prefs};
    delete prefs.ui;
    return {...data,prefs};
  });
  const shelf = await read(shelfFile,'items',async () => {
    const path = plugin.manifest.dir + '/douban-staging.json';
    if (!await adapter.exists(path)) return null;
    const data = JSON.parse(await adapter.read(path));
    if (!Array.isArray(data?.items)) throw Error('请检查豆瓣预览文件');
    return data;
  });
  let ui = {};
  try { ui = JSON.parse(localStorage.getItem(localKey) || '{}'); } catch {}
  return {library,shelf,ui,saveUi: async state => localStorage.setItem(localKey,JSON.stringify(state))};
}

const barTimers = new WeakMap();
function revealBar(element) {
  element.classList.remove('agFading');
  element.classList.add('agScrolling');
  clearTimeout(barTimers.get(element));
  barTimers.set(element, setTimeout(() => {
    element.classList.remove('agScrolling');
    if (element.matches('.track')) { barTimers.delete(element); return; }
    element.classList.add('agFading');
    barTimers.set(element, setTimeout(() => {
      element.classList.remove('agFading');
      barTimers.delete(element);
    }, 450));
  }, 2000));
}
function watchCinemaScroll(container, signal) {
  container.addEventListener('scroll', event => {
    const scroller = event.target;
    if (!scroller.classList) return;
    revealBar(scroller);
    if (scroller.matches('.frames')) {
      const track = scroller.closest('.spool')?.querySelector('.track');
      if (track) revealBar(track);
    }
  }, {capture:true, passive:true, signal});
}

// Localize presentation only. Stored film statuses and navigation keys use their original values.
const englishLabels = new Map([
  ['屏','Screen'],['已选','Selected'],['初看','First watch'],['想看','Watchlist'],['看过','Watched'],['在看','Watching'],
  ["国产剧","Chinese TV"],
  ["美剧","US TV"],
  ["韩剧","Korean TV"],
  ["日剧","Japanese TV"],
  ["英剧","British TV"],
  ["港台","Hong Kong & Taiwan"],
  ["法国","France"],
  ["意大利剧","Italian TV"],
  ["泰国","Thailand"],
  ["印度","India"],
  ["大陆","Mainland China"],
  ["意大利","Italy"],
  ["台剧","Taiwanese TV"],
  ["台湾","Taiwan"],
  ["中国台湾","Taiwan"],
  ["港剧","Hong Kong TV"],
  ["香港","Hong Kong"],
  ["中国香港","Hong Kong"],
  ["中国","China"],
  ["中国大陆","Mainland China"],
  ["内地","Mainland China"],
  ["香港/台湾剧","Hong Kong & Taiwan TV"],
  ["法国剧","French TV"],
  ["泰剧","Thai TV"],
  ["印度剧","Indian TV"],
  ["美国","USA"],
  ["韩国","South Korea"],
  ["日本","Japan"],
  ["英国","UK"],
  ["澳门","Macao"],
  ["中国澳门","Macao"],
  ["德国","Germany"],
  ["西班牙","Spain"],
  ["俄罗斯","Russia"],
  ["加拿大","Canada"],
  ["澳大利亚","Australia"],
  ["新西兰","New Zealand"],
  ["新加坡","Singapore"],
  ["马来西亚","Malaysia"],
  ["巴西","Brazil"],
  ["墨西哥","Mexico"],
  ["丹麦","Denmark"],
  ["挪威","Norway"],
  ["瑞典","Sweden"],
  ["芬兰","Finland"],
  ["冰岛","Iceland"],
  ["波兰","Poland"],
  ["荷兰","Netherlands"],
  ["比利时","Belgium"],
  ["瑞士","Switzerland"],
  ["奥地利","Austria"],
  ["伊朗","Iran"],
  ["土耳其","Turkey"],
  ["法剧","French TV"],
  ["德剧","German TV"],
  ["俄剧","Russian TV"],
  ["西剧","Spanish TV"],
  ["澳剧","Australian TV"],
  ["欧美","Western"],
  ["日韩","Japan & Korea"],
  ["选择","Select"],
  ["片库影片","Library film"],
  ["新建片库记录","New library entry"],
  ["没有匹配项","No matches"],
  ["搜索选项","Search options"],
  ["年份","Year"],
  ["上一年","Previous year"],
  ["上个月","Previous month"],
  ["选择年月","Choose month and year"],
  ["下一年","Next year"],
  ["下个月","Next month"],
  ["清除","Clear"],
  ["今天","Today"],
  ["多篇笔记关联了同一影片，请保留唯一的 afterglow-id 或豆瓣关联。","Several notes match this film. Keep one unique Afterglow ID or Douban link."],
  ["日记","Journal"],
  ["日志","Log"],
  ["发现多篇同名笔记，请在目标笔记属性中填写 afterglow-id。","Multiple matching notes. Add afterglow-id to the intended note."],
  ["初看","First watch"],
  ["请输入公开 ID 或豆瓣个人主页链接","Enter a public ID or Douban profile URL"],
  ["看过","Watched"],
  ["页面不公开、访问受限或格式已变。保留上次数据。","Private or unavailable page. Previous data retained."],
  ["在看","Watching"],
  ["想看","Watchlist"],
  ["已取消，保留上次结果","Canceled. Previous results retained."],
  ["正在读取「","Reading “"],
  ["已取消同步","Sync canceled"],
  ["连接超时，请稍后再试","Connection timed out. Try again later."],
  ["网络连接失败或超时，请稍后再试","Connection failed. Check your network."],
  ["连接不稳定，正在重试…","Retrying…"],
  ["豆瓣要求验证或限制访问，请点击徽章检查当前仓库的登录状态","Open the Douban badge to complete verification."],
  ["豆瓣暂时限制访问，请稍后再试","Douban rate limit reached. Try again later."],
  ["豆瓣记录需要登录或未公开","Sign in or make your records public."],
  ["未找到豆瓣主页，请检查账号","Profile not found. Check the account."],
  ["豆瓣服务暂时不可用（","Douban unavailable ("],
  ["分页数量发生变化，请稍后刷新","Page count changed. Refresh and retry."],
  ["分页出现重复条目，本次未写入","Duplicate pages received. Import stopped."],
  ["返回记录数不符","Unexpected record count"],
  ["已关联","Linked"],
  ["待核对","Review"],
  ["未入库","New"],
  ["请输入有效的 HTTPS 网址","Enter a valid HTTPS URL"],
  ["无效的豆瓣链接","Invalid Douban URL"],
  ["无效的豆瓣条目或影仓地址","Invalid Douban film or profile"],
  ["无法识别当前仓库的网页会话，请更新 Obsidian 桌面版。","Update Obsidian Desktop to access the web viewer."],
  ["已取消读取","Read canceled"],
  ["豆瓣页面加载超时","Douban timed out"],
  ["豆瓣页面加载失败，请检查网络","Cannot load Douban. Check your network."],
  ["无法读取豆瓣条目，请在内置浏览器检查页面","Check the film in Web Viewer."],
  ["请使用支持网页浏览器的 Obsidian 桌面版","Use Obsidian Desktop with Web Viewer."],
  ["素材文件损坏，请检查仓库同步：","Damaged asset. Check vault sync · "],
  ["请检查仓库资料 ","Check vault data · "],
  ["素材引用无效","Invalid asset reference"],
  ["素材尚未同步完整，请稍后重新加载","Wait for all media to sync, then reload."],
  ["等待 Remotely Save 下载 ","Wait for Remotely Save to download "],
  [" 后重新加载"," before reloading."],
  ["其他设备已修改资料，请重新打开片库后再编辑。","A newer copy exists. Reopen the library before editing."],
  ["仓库已有新资料，请重新读取片库后再编辑。","New data found. Reload your library."],
  ["请先完成仓库同步再重新打开片库","Finish vault sync and reopen the library."],
  ["资料格式错误，请检查 data.json","Check the format of data.json."],
  ["请检查豆瓣预览文件","Check Douban preview data"],
  ["放映机音效","Projector sounds"],
  ["启用音效","Enable sounds"],
  ["启用放映机音效","Enable projector sounds"],
  ["音量","Volume"],
  ["胶卷走片","Film advance"],
  ["拖动与回卷","Drag and rewind"],
  ["按键与时间轴","Keys and timeline"],
  ["撕票与入场","Ticket tear"],
  ["收藏与取消","Favorites"],
  ["换音效","Replace"],
  ["试听","Preview"],
  ["还原","Reset"],
  ["自定义","Custom"],
  ["系统默认","System"],
  ["待选择","Choose file"],
  ["替换","Replace"],
  ["请选择 3 秒内、550 KB 以内的 WAV、MP3 或 OGG。","Choose WAV, MP3 or OGG up to 3 seconds and 550 KB."],
  ["WAV / MP3 / OGG　·　最长 3 秒　·　最大 550 KB","WAV / MP3 / OGG · 3 seconds · 550 KB max"],
  ["撤销修改","Undo changes"],
  ["取消","Cancel"],
  ["保存音效","Save sounds"],
  ["音效已保存","Sounds saved"],
  ["保存失败：","Save failed · "],
  ["分项音效","Individual effects"],
  ["自定义音效","Custom sound"],
  ["默认音效","Default sound"],
  ["请选择 550 KB 内的 WAV、MP3 或 OGG","Choose WAV, MP3 or OGG up to 550 KB"],
  ["音效最长 3 秒","Maximum duration is 3 seconds"],
  ["日期待补","Date missing"],
  ["无题","Untitled"],
  ["导演 / 编剧   ","Director / Writer   "],
  ["主演   ","Cast   "],
  ["观 影 纪 念","KEEPSAKE"],
  ["入 场 券","ADMIT ONE"],
  ["电  影  放  映  券","CINEMA TICKET"],
  ["请在 Obsidian 内置网页浏览器中打开豆瓣","Open Douban in Web Viewer"],
  ["请在 Obsidian 中打开","Open in Obsidian"],
  ["纪录片","Documentary"],
  ["爱情","Romance"],
  ["剧情","Drama"],
  ["喜剧","Comedy"],
  ["悬疑","Mystery"],
  ["科幻","Sci-Fi"],
  ["动作","Action"],
  ["犯罪","Crime"],
  ["动画","Animation"],
  ["惊悚","Thriller"],
  ["历史","History"],
  ["剧种","Series"],
  ["移除此标签","Remove tag"],
  ["标签颜色","Tag color"],
  ["莫兰迪","Muted"],
  ["暖胶片","Warm film"],
  ["自选颜色 · RGB","Custom RGB"],
  ["自选颜色谱","Color picker"],
  ["搜索或新建标签","Find or create a tag"],
  ["＋ 新建","+ New"],
  ["类型","Genre"],
  [" · 修改颜色或移除"," · Edit color or remove"],
  ["＋ 标签","+ Tag"],
  ["同步设置","Sync settings"],
  ["豆瓣","Douban"],
  ["自动缓存海报","Cache posters"],
  ["同步时优先用本地海报，缺少时自动下载。","Download missing posters during sync."],
  ["同步时保留已有海报，缺少时可手动修复。","Keep cached posters and repair missing ones manually."],
  ["海报文件夹","Poster folder"],
  ["仓库内的海报文件夹","Vault poster folder"],
  ["使用仓库内的相对路径。更换目录后，原文件保留。","Use a vault-relative path. Existing files stay in their folder."],
  ["海报维护","Poster maintenance"],
  [" 部"," films"],
  ["修复会刷新影仓海报，失败时保留原图。","Refresh cached posters. Keep originals if downloads fail."],
  ["请先在豆瓣影仓同步预览。","Run a Douban preview first."],
  ["请输入仓库内的相对文件夹路径","Enter a vault-relative folder"],
  ["前往豆瓣影仓","Open Douban"],
  ["设置尚未保存，放弃修改并前往豆瓣影仓？","Discard unsaved settings and open Douban?"],
  ["修复全部海报","Repair posters"],
  ["停止中…","Stopping…"],
  ["将在仓库内的「","Repair posters in “"],
  ["」修复海报，原目录会保留。继续？","”? Existing files will be kept."],
  ["停止修复","Stop repair"],
  ["保存设置后，下次同步将使用此目录。","The next sync will use this folder after saving."],
  ["修复已停止，已完成的图片保留。","Repair stopped. Completed images kept."],
  ["修复并重新缓存全部海报","Refresh all posters"],
  ["保存设置","Save settings"],
  ["同步设置已保存","Sync settings saved"],
  ["请先完成或停止同步，再修改设置。","Finish or stop sync before changing settings."],
  ["当前环境不支持本地缓存","Local caching unavailable"],
  ["已停止同步","Sync stopped"],
  ["缓存海报 ","Caching posters "],
  ["海报缓存完成 ","Posters cached "],
  [" 张，失败 "," · Failed "],
  [" 张"," images"],
  ["，可再次修复重试"," · Retry repair"],
  ["观影时间轴","Viewing timeline"],
  ["查看观影日历","Open watch calendar"],
  ["观影日历","Watch calendar"],
  ["收起时间轴","Collapse timeline"],
  ["观影足迹","Watch history"],
  ["展开观影时间轴","Expand timeline"],
  [" 次"," times"],
  ["填写完成日期后，记录会出现在这里。","Add a viewing date to see entries here."],
  [" 月"," month"],
  ["查看 ","View "],
  ["全部","All"],
  ["短评","Reviews"],
  ["豆瓣电影编号无效","Invalid Douban ID"],
  ["豆瓣资料读取超时","Douban timed out"],
  ["豆瓣暂时限制访问（HTTP 429），请稍后再试。","Douban rate limit reached (429). Try again later."],
  ["豆瓣要求验证或暂时限制访问。请在影仓点击徽章检查当前仓库的豆瓣页面，完成验证后重试。","Open Douban via the badge, complete verification and retry."],
  ["豆瓣找不到条目（HTTP 404）","Film not found (404)"],
  ["，请核对编号。",". Check the ID."],
  ["豆瓣读取失败（HTTP ","Douban request failed (HTTP "],
  ["），请稍后再试。","). Try again later."],
  ["未获取公开资料，请稍后再试或手动填写","No public details found. Retry or enter them manually."],
  ["豆瓣电影（在 Obsidian 中打开）","Douban Movies · Open in Obsidian"],
  ["点击打开豆瓣","Open Douban"],
  ["豆瓣影仓","Douban collection"],
  ["最近同步  ","Last synced  "],
  ["日期未知","Unknown date"],
  ["接入公开观影记录","Connect public watch history"],
  ["个人主页或公开 ID","Profile URL or public ID"],
  ["豆瓣账号","Douban account"],
  ["编辑豆瓣账号","Edit Douban account"],
  ["同步预览","Sync preview"],
  ["请等待海报修复完成","Wait for poster repair to finish"],
  ["当前环境无法联网同步，请在 Obsidian 中操作","Sync requires Obsidian desktop"],
  ["请输入有效的豆瓣主页或公开 ID","Enter a valid profile or public ID"],
  ["停止同步","Stop sync"],
  ["保存中…","Saving…"],
  ["已更新预览","Preview updated"],
  ["同步失败，请稍后再试","Sync failed. Try again later."],
  ["入库状态","Library status"],
  ["搜片名或豆瓣短评","Search titles or reviews"],
  ["全部勾选","Select all"],
  ["取消勾选","Clear selection"],
  ["检查并导入","Review and import"],
  ["请先完成或停止同步","Finish or stop sync first"],
  ["导入我的片库","Import into library"],
  ["新增 ","Add "],
  [" 部 · 更新豆瓣资料 "," · Refresh "],
  ["更新豆瓣资料并补齐空白简介、导演／编剧和主演，已有内容、本地观影记录与个人评分会保留。","Refresh Douban metadata and fill missing summaries, directors and cast. Keep existing notes, dates and ratings."],
  ["更新资料","Update details"],
  ["新增影片","New films"],
  ["返回选择","Back to selection"],
  ["确认导入","Confirm import"],
  ["停止导入","Stop import"],
  ["已停止导入","Import stopped"],
  ["已新增 ","Added "],
  [" 部，更新豆瓣资料 "," · Updated "],
  [" 部资料未补齐，可稍后重试"," incomplete. Retry later."],
  ["已停止导入，保留勾选。","Import stopped. Selection retained."],
  ["导入失败，请重试。","Import failed. Try again."],
  ["已选","Selected"],
  ["包含其他筛选中已勾选的 ","Selected in other filters "],
  [" 部影片"," films"],
  ["已勾选的影片数量","Selected films"],
  ["没有符合条件的记录。","No matching records."],
  ["填写个人主页并点击「同步预览」，或使用资料管理导入表格。","Enter your profile and click Sync preview or import a spreadsheet."],
  ["勾选影片后导入我的片库","Import selected films"],
  ["选择 ","Select "],
  ["需手动核对","Review required"],
  ["核对豆瓣记录","Review Douban entry"],
  ["豆瓣记录","Douban record"],
  ["查看豆瓣条目 ↗","View on Douban ↗"],
  ["关联到片库","Link to library"],
  ["作为独立作品新增","Add separately"],
  ["采用豆瓣的状态、非空评分和看过标记日","Use Douban status, rating if present and watch date"],
  ["片库记录","Library record"],
  ["更新豆瓣资料，并补充缺失的海报","Refresh metadata and fill missing posters"],
  ["作为新影片入库，使用豆瓣评分及观影日期","Add with Douban rating and date"],
  ["确认入库","Confirm"],
  ["将 ","Add "],
  [" 加入本地观影记录？"," to your watch history?"],
  ["补全中…","Loading…"],
  ["已保存《","Saved “"],
  [" · 部分资料可稍后补齐"," · Some details can be added later"],
  ["海报","Posters"],
  ["列表","List"],
  ["日历","Calendar"],
  ["收藏","Favorites"],
  ["未分类","Uncategorized"],
  ["正在保存","Saving"],
  ["手动排序","Manual order"],
  ["最近观看","Recently watched"],
  ["评分最高","Highest rated"],
  ["按片名","Title"],
  ["放映厅","Theater"],
  ["换一帧","Change frame"],
  ["正在读取观影笔记中的剧照…","Reading stills from your notes…"],
  ["从电脑选择","Choose a file"],
  ["恢复海报卡片","Restore poster"],
  ["已恢复海报卡片","Poster restored"],
  ["用于票根","Use on ticket"],
  ["设为主画面","Set as backdrop"],
  ["画面读取失败，请重新选择","Unable to load the image. Choose another."],
  ["已更换《","Updated “"],
  ["》的主画面","” backdrop"],
  ["当前票根","Current ticket"],
  ["当前主画面","Current backdrop"],
  ["初始主画面","Original backdrop"],
  ["请选用 8 MB 以内的 JPG、PNG 或 WebP 图片。","Choose a JPG, PNG or WebP up to 8 MB."],
  ["新上传","New upload"],
  ["点击「用于票根」后，可拖动取景。","Choose Use on ticket, then drag to crop."],
  ["预览已更新，点击「设为主画面」保存。","Preview ready. Select Set as backdrop to save."],
  ["请选择可正常打开的图片。","Choose a readable image."],
  ["请选择可正常打开的横版图片。","Choose a landscape image."],
  ["剧照 ","Still "],
  [" 张画面 · 滚轮横向浏览，点选预览。"," frames · Scroll sideways to preview."],
  ["可从电脑选择图片，应用后拖动取景。","Choose an image and drag to crop."],
  ["还没有其他剧照，可从电脑选择一张横版图片。","Choose a landscape still from your computer."],
  ["无法加载本地剧照，可从电脑选择图片。","Could not load stills. Choose a local image."],
  ["下载票根","Download ticket"],
  ["银幕胶片配色","Film strip palette"],
  ["祖母绿","Emerald"],
  ["暖棕","Amber"],
  ["暮蓝","Twilight"],
  ["拖动画面取景","Drag to crop"],
  ["取景缩放","Zoom"],
  ["复位","Reset"],
  ["暖金首映","Golden premiere"],
  ["复古纸票","Vintage ticket"],
  ["银幕胶片","Film strip"],
  ["选择图片后可拖动取景","Select an image to crop"],
  ["观影日期","Watch date"],
  ["下载 PNG","Download PNG"],
  ["票根生成失败，请重试","Ticket generation failed. Try again."],
  ["正在制票…","Printing…"],
  ["观影票根","Movie ticket"],
  ["看过 ","Watched "],
  ["尚无观影日期","No watch date"],
  ["选择观影场次","Choose a screening"],
  ["在日历中查看","View in calendar"],
  ["我的短评","My review"],
  ["豆瓣短评","Douban review"],
  ["剧情简介","Synopsis"],
  ["观影随笔","Viewing notes"],
  ["豆瓣 ↗","Douban ↗"],
  ["放弃未保存的修改？","Discard unsaved changes?"],
  ["编辑记录","Edit entry"],
  ["添加影片","Add film"],
  ["影片属性","Film details"],
  ["片名","Title"],
  ["未命名影片","Untitled film"],
  ["状态","Status"],
  ["暂无记录","No records"],
  ["观影日期 · ","Watch date · "],
  ["补充观影日期","Add watch date"],
  [" 星 · 再点清除"," stars · Click again to clear"],
  ["取消收藏","Remove favorite"],
  ["豆瓣电影","Douban film"],
  ["粘贴条目链接或数字 ID","Paste a link or numeric ID"],
  ["补全资料","Fill details"],
  ["请粘贴豆瓣电影条目地址","Paste a Douban film URL"],
  ["离线预览无法读取豆瓣，请在插件内使用","Open the plugin in Obsidian to fetch details"],
  ["正在检索豆瓣…","Searching Douban…"],
  ["正在检索豆瓣资料，请稍候…","Looking up film details on Douban…"],
  ["匹配到《","Found “"],
  ["》，只补齐空白字段？","”. Fill empty fields only?"],
  ["从豆瓣补全资料","Fetch details from Douban"],
  ["标签","Tags"],
  ["姓名","Name"],
  ["移除","Remove"],
  ["导演 / 编剧","Director / Writer"],
  ["主演","Cast"],
  ["观影笔记","Viewing note"],
  ["正在查找关联笔记…","Finding linked note…"],
  ["打开笔记 ↗","Open note ↗"],
  ["剧情简介与封面","Synopsis and artwork"],
  ["简介","Summary"],
  ["替换为豆瓣海报地址（可选）","Douban poster URL (optional)"],
  ["上传海报","Upload poster"],
  ["上传宽银幕剧照","Upload widescreen still"],
  ["请选择 8 MB 以内的 JPG、PNG 或 WebP 图片","Choose JPG, PNG or WebP up to 8 MB"],
  ["点击更换海报","Change poster"],
  ["＋ 海报","+ Poster"],
  ["删除电影","Delete film"],
  ["删除《","Delete “"],
  ["》及其 ","” and its "],
  [" 次观影记录？"," viewings?"],
  ["已删除《","Deleted “"],
  ["保存记录","Save entry"],
  ["请等待资料读取完成","Wait for the lookup to finish"],
  ["请填写豆瓣图片地址或上传本地图片","Enter a Douban image URL or upload a poster"],
  ["请填写片名","Enter a title"],
  ["请选择已发生的观影日期","Choose a date up to today"],
  ["豆瓣 ID 无效或重复","Invalid or duplicate Douban ID"],
  ["影库中已有同名作品。仍然作为不同作品保存？","A film with this title exists. Save as another film?"],
  ["从备份导入","Import backup"],
  ["资料管理","Data management"],
  ["备份当前片库","Back up library"],
  ["把片库里的 ","Save "],
  [" 部影片和观影记录保存到电脑。"," films and their records to your computer."],
  ["从备份导入影片","Import films from backup"],
  ["换电脑或找回记录时，把旧备份里的影片加到当前片库。","Add films from an earlier backup to your library."],
  ["从 Excel 或 WPS 导入","Import spreadsheet"],
  ["已有观影表格时使用。同步豆瓣账号请去「豆瓣影仓」。","Paste records from a spreadsheet or use Douban for account sync."],
  ["选择之前保存的备份。已有影片会合并观影日期，保留当前评分和短评。","Viewing dates will be merged. Current ratings and reviews take priority."],
  ["选择备份文件","Choose backup"],
  ["可选 Afterglow 导出的 .json 备份、影库.json 或插件的 data.json。","Choose a JSON backup, library export or legacy data.json."],
  ["在表格里按下面的顺序复制这 5 列，粘贴到下方。每行一部，前两列必填。","Copy these five columns in order. The first two are required."],
  ["豆瓣 ID","Douban ID"],
  ["示例片名","Sample film"],
  ["星数","Stars"],
  ["值得重看","Worth revisiting"],
  ["豆瓣观影表格","Douban spreadsheet"],
  ["在这里粘贴表格内容","Paste rows here"],
  ["每行一部，按豆瓣 ID、片名、观影日期、星数、短评的顺序粘贴。","One film per line. Douban ID, title, date, stars and review."],
  ["第一列可直接粘贴豆瓣电影链接。星数填 1 到 5。新影片会标为「看过」，已有影片会更新豆瓣短评。","Film links also work. Rate from 1 to 5. New films are marked Watched. Existing Douban reviews are updated."],
  ["包含影片资料、评分、观影日期和影评。单独保存在仓库里的海报文件请随仓库备份。","Includes films, ratings, dates and reviews. Back up separate posters with your vault."],
  ["返回","Back"],
  ["保存备份到电脑","Save backup"],
  ["已发起下载，请在下载位置查看 ","Download started · "],
  ["查看导入预览","Preview import"],
  ["请先选择之前保存的备份文件","Choose a backup first"],
  ["无法读取 JSON，请检查文件内容。","Cannot read JSON. Check the file."],
  ["请同步整个资料目录，再用插件设置中的「重新读取」打开片库。","Sync the full folder, then reload your library from settings."],
  ["新增","New"],
  ["补充","Updated"],
  ["跳过","Skipped"],
  ["查看保留与跳过的记录","Review kept and skipped records"],
  ["没有需要写入的内容。","No changes to save."],
  ["确认后才会把以上变化保存到片库。","Confirm to save changes."],
  [" 部，补充 "," films · Updated "],
  ["第 ","Row "],
  [" 行有误，请核对编号、片名、日期、星数和列数。"," is invalid. Check ID, title, date, stars and column count."],
  ["请提供包含影片记录的表格或影库文件。","Choose a library backup or paste your records."],
  [" 条："," · "],
  ["缺少片名或影片 ID","Missing film ID or title"],
  ["含无效字段","Invalid fields"],
  ["豆瓣编号无效","Invalid Douban ID"],
  ["文件内影片编号重复，请合并重复行后重试","Duplicate IDs. Merge duplicate rows first."],
  ["观影日期无效","Invalid watch date"],
  ["评分应为 0–5 星","Use 0–5 stars"],
  ["收藏标记无效","Invalid favorite flag"],
  ["演职员格式错误","Invalid credits"],
  ["资料类型不正确 · ","Invalid field type · "],
  ["两个编号指向不同影片","IDs point to different films"],
  ["豆瓣编号冲突","Conflicting Douban IDs"],
  ["》与片库同名。关联豆瓣条目 ","” matches a title. Link Douban ID "],
  ["同名作品，已跳过","Same title, skipped"],
  ["》 · 保留片库","” · Kept local "],
  ["评分","Rating"],
  ["保留原记录","Kept existing record"],
  ["自定义观影网址","Screening sites"],
  ["给常用网站起个名字，添加后可选择在 Obsidian 或默认浏览器打开。","Name each site and choose where to open it."],
  ["还没有网址，点击下方「添加网址」开始。","Select Add site to get started."],
  ["观影入口","Screening site"],
  ["删除","Delete"],
  ["删除 ","Delete "],
  ["这个网址","this site"],
  ["网站名称","Site name"],
  ["例如：我的私人影院","My cinema"],
  ["网址","URL"],
  ["添加网址","Add site"],
  ["保存全部网址","Save all sites"],
  [" 个网址有误，请填写完整的 HTTPS 网址。"," · Enter a valid HTTPS URL."],
  ["私人放映厅","Private cinema"],
  ["复制片名","Copy title"],
  ["已复制片名","Title copied"],
  ["直接打开","Open here"],
  ["在 Obsidian 中打开","Open in Obsidian"],
  ["默认浏览器","Default browser"],
  ["添加常用网址，让下一场电影随时开场。","Add your favorite streaming sites."],
  ["自定义网址","Edit sites"],
  ["我的片库","My library"],
  ["记忆胶卷","Memory reel"],
  ["从同名剧照中选择主画面","Choose a still for the screen"],
  ["随机选一部","Shuffle"],
  ["上一部  ←","Previous ←"],
  ["下一部  →","Next →"],
  ["模拟镜头焦段","Lens focal length"],
  ["拖动胶卷选片","Drag to browse films"],
  ["模拟镜头焦段 ","Lens "],
  [" 毫米"," mm"],
  ["》在这天已有记录，已保留原日期","” already has a viewing that day. Original date kept."],
  ["日期保存失败，请重试。","Could not save date. Try again."],
  ["已删除 ","Removed "],
  [" 的记录"," record"],
  ["已添加 ","Added "],
  ["已移至 ","Moved to "],
  ["已恢复观影记录","Viewing restored"],
  ["撤销","Undo"],
  ["观影记录","Watch history"],
  ["删除本次","Delete viewing"],
  ["这天已有观影记录","This date already has a viewing"],
  ["调整日期","Change date"],
  ["新增观影","Log viewing"],
  ["新增日期","Add date"],
  ["确认删除","Confirm deletion"],
  ["添加记录","Add entry"],
  ["保存日期","Save date"],
  [" 的观影记录？"," viewing?"],
  ["影片将列入待补日期。","The film will appear under Missing dates."],
  ["其余场次将按日期重新编号。","Other viewings will be renumbered by date."],
  ["上月","Previous month"],
  ["下月","Next month"],
  ["有记录的月份","Months with viewings"],
  [" 年 "," / "],
  ["本月","This month"],
  ["次观影","viewings"],
  ["日一二三四五六","SMTWTFS"],
  [" 次观影"," viewings"],
  [" · 可拖动改期"," · Drag to reschedule"],
  ["当日放映单","Daily screenings"],
  ["管理《","Manage “"],
  ["》的观影记录","” viewings"],
  ["记录","Log"],
  ["当天还没有观影记录。","No viewings on this day."],
  ["这个月还没有观影记录。","No viewings this month."],
  ["回到最近一次观影","Go to last viewing"],
  [" 部看过的作品待补日期"," watched films need dates"],
  ["补录观影日期","Add missing dates"],
  ["正在放映厅大屏展示","Now on screen"],
  ["返回放映厅","Back to theater"],
  ["切换到","Switch to "],
  ["视图"," view"],
  ["筛选标签","Filter tags"],
  ["搜索标签","Search tags"],
  ["没有匹配的标签","No matching tags"],
  ["影片排序","Sort films"],
  ["所有标签","All tags"],
  ["片名、演员、标签、短评","Title, cast, tags, reviews"],
  ["搜索片库","Search library"],
  ["片库筛选","Library filters"],
  [" 部 / 点击编辑"," films · Click to edit"],
  [" · 拖动排序"," · Drag to reorder"],
  ["还没有收藏，点击放映厅的爱心来收藏影片。","Use the heart in the theater to add favorites."],
  ["没有匹配的影片。","No matching films."],
  ["查看全部影片","View all films"],
  ["搜索我的片库","Search my library"],
  ["确认放映","Show film"],
  ["片库里没有匹配的影片","No matching films in your library"],
  ["Afterglow 界面状态保存失败","Could not save view"],
  ["内容"," content"],
  ["AFTERGLOW · 返回放映厅","AFTERGLOW · Back to theater"],
  ["AFTERGLOW   /   个人影库","AFTERGLOW   /   PERSONAL CINEMA"],
  ["影库还没有影片","Your library is empty"],
  ["选择「影库.json」导入，或从第一条观影记录开始。","Import a library backup or add your first film."],
  ["＋ 添加影片","＋ Add film"],
  ["编辑","Edit"],
  ["   ·   主演  ","   ·   Cast  "],
  ["打开 GAZE 放映厅","Open GAZE"],
  ["进入放映厅","Enter theater"],
  ["加入收藏","Add favorite"],
  ["影片"," films"],
  ["在大屏展示《","Show “"],
  ["暂无「","No films in “"],
  ["」影片","”"],
  ["发现相近随笔 ","Open the similar note "],
  ["，打开它吗？","?"],
  ["海报目录必须使用仓库内的相对路径","Choose a vault-relative folder"],
  ["电影编号无效","Invalid movie ID"],
  ["海报文件大小或路径异常","Invalid file size or path"],
  ["保留已有文件","Keep existing file"],
  ["未找到海报地址","Poster URL missing"],
  ["海报下载失败","Poster download failed"],
  ["海报文件不完整","Incomplete poster"],
  ["海报尺寸异常","Invalid poster dimensions"],
  ["影库暂时无法载入","Library unavailable"],
  ["重新加载","Reload"],
  ["设置分类","Settings sections"],
  ["片库尚未就绪，请检查同步进度。","Library unavailable. Check sync progress."],
  ["认识 Afterglow","About Afterglow"],
  ["片库同步","Sync"],
  ["豆瓣与海报","Douban & posters"],
  ["导入与备份","Import & backup"],
  ["音效","Audio"],
  ["散场之后，留一张票根","A ticket to remember the night"],
  ["日子过得快，偶尔也想静下来，看一部值得慢慢品味的电影。散场后，或许只记得一帧光影、一段感受。把它们珍藏在 Afterglow，留给下一次重看的自己。","In a hurried world, spend a quiet evening with a film that stays with you. Years later, a ticket might remind you of the scene that kept you in your seat."],
  ["《海上钢琴师》观影票根示例，2024 年 12 月 24 日，五星","Sample ticket for The Legend of 1900, December 24, 2024, five stars"],
  ["海上钢琴师","The Legend of 1900"],
  ["朱塞佩·托纳多雷","Giuseppe Tornatore"],
  ["剧情 · 音乐","Drama · Music"],
  ["在「观影票根」里挑一帧喜欢的画面，印上日期和星级，下载珍藏。","Choose a still, add the date and stars, then download your ticket."],
  ["同步预览豆瓣记录，核对后导入片库，把评分、短评和海报一起带回来。","Preview your Douban history and import ratings, reviews and posters."],
  ["翻回那年冬天，看看那晚看了什么，也看看自己重温了几次。","Revisit a winter evening or see how often you returned to a favorite."],
  ["从一帧画面到一张票根","From a frame to a ticket"],
  ["在 Chrome 里用观影笔记插件 ","In Chrome, use "],
  ["在 Chrome 网上应用店查看 VideoNote Pro","View VideoNote Pro in the Chrome Web Store"],
  ["，把电影里喜欢的一帧截到 Obsidian 笔记里，写下一段感受。再用这一帧做 Afterglow 的影片封面，把那晚的心情一起珍藏。"," to capture a frame in an Obsidian note. Write down how the scene felt and use the frame as your Afterglow cover."],
  ["仓库同步","Vault sync"],
  ["未启用","Disabled"],
  ["已选择 OneDrive","OneDrive selected"],
  ["请核对同步服务","Check sync service"],
  ["片库、设置和素材随仓库同步。上传进度可在 Remotely Save 中查看。","Your library, settings and media sync with the vault. Check progress in Remotely Save."],
  ["部分素材超出同步上限","Some files exceed the sync limit"],
  ["请将文件大小上限调到 ","Raise the size limit to "],
  [" MB 以上。"," MB or higher."],
  ["需要同步哪些文件？","Which files do I sync?"],
  ["Afterglow/资料，包含片库、豆瓣预览、设置和素材。","Afterglow/资料 contains your library, preview, preferences and media."],
  ["Afterglow/附件/海报，或你在「管理海报」中选择的目录。","Afterglow/附件/海报 or your custom poster folder."],
  ["观影随笔及其引用的附件。","Viewing notes and linked attachments in 观影随笔."],
  ["切换设备","Switch devices"],
  ["重新读取片库","Reload library"],
  ["等同步完成后载入最新记录。请错开两台设备的编辑时间。","Wait for sync before reloading. Edit on one device at a time."],
  ["重新读取","Reload"],
  ["同步预览，核对并导入观影记录。","Preview and import viewing history."],
  ["前往影仓","Open Douban"],
  ["海报缓存","Poster cache"],
  ["本地海报","Local posters"],
  ["设置自动缓存、保存目录或修复全部海报。","Choose a folder, cache posters or repair downloads."],
  ["管理海报","Manage posters"],
  ["如何补齐缺失的海报？","How do I restore posters?"],
  ["在「管理海报」启用自动缓存，保存后到豆瓣影仓点击「同步预览」。","Enable caching, save and run Sync preview in Douban."],
  ["如果预览仍显示默认封面，回到「管理海报」点击「修复全部海报」。","Use Repair posters if the preview still shows placeholders."],
  ["检查并导入对应影片，已有海报会优先保留。也可在编辑记录中手动上传。","Import matching films or upload a poster in the editor."],
  ["片库备份","Library backup"],
  ["导出备份","Export backup"],
  ["将影片与观影记录保存为 JSON 文件。","Save films and history as JSON."],
  ["导出","Export"],
  ["先预览变更，再确认合并。","Preview changes before merging."],
  ["选择文件","Choose file"],
  ["观影表格","Watch history"],
  ["粘贴表格","Paste spreadsheet"],
  ["从 Excel 或 WPS 复制观影记录。","Copy records from Excel or WPS."],
  ["导入表格","Import table"],
  ["重新读取仓库中的片库","Reload library from vault"],
  ["打开影库","Open library"],
  ["一","Mo"],
  ["二","Tu"],
  ["三","We"],
  ["四","Th"],
  ["五","Fr"],
  ["六","Sa"],
  ["日","day"],
  ["部","films"],
  ["场","viewings"],
  ["月","mo"],
  ["年","yr"],
  ["天","days"],
  ["分","pts"],
  ["评","Review"],
  ["星","Stars"],
  ["影","Film"],
  ["刷","×"],
  ["部影片","films"],
  ["剧","TV"],
  ["素材尚未同步完整，请稍后重新载入","Wait for media sync and reload."],
  ["素材尚未同步完整，请稍后重新读取","Wait for media sync and reload."],
  ["素材尚未同步完整，请重新加载","Sync media and reload."],
  ["默认","Default"],
  ["票根","Ticket"],
  ["后再加载"," then reload"],
  ["一刷","First watch"],
  ["票根样例","Sample ticket"],
  ["时间轴","Timeline"],
  ["观看日期","Watch date"],
  ["暂无","None"]
]);
const filmLanguageKey = 'afterglow-display-language';
const prefsLanguageKey = 'afterglow-preferences-language';
function localizeLabel(value) {
  if (!value || typeof value !== 'string') return value;
  if (englishLabels.has(value)) return englishLabels.get(value);
  const trimmed = value.trim();
  if (englishLabels.has(trimmed)) return value.replace(trimmed,englishLabels.get(trimmed));
  return value.replace(/^(\d+) 部 \/ 点击编辑( · 拖动排序)?$/, (_,n,drag) => n + ' films · Click to edit' + (drag ? ' · Drag to reorder' : ''))
    .replace(/^(\d{4})年(\d+)月$/, '$1 / $2')
    .replace(/^(\d+)年$/, '$1')
    .replace(/^(\d+)月$/, '$1')
    .replace(/^(\d+)月(\d+)日$/, '$1/$2')
    .replace(/^(\d{4})年(\d+)月(\d+)日$/, '$1/$2/$3')
    .replace(/^(\d+) 部影片$/, '$1 films')
    .replace(/^新增 (\d+) 部 · 更新豆瓣资料 (\d+) 部$/, 'Add $1 · Update $2')
    .replace(/^已选 (\d+) 部$/, '$1 selected')
    .replace(/^已新增 (\d+) 部，更新豆瓣资料 (\d+) 部$/, 'Added $1 · Updated $2')
    .replace(/^正在读取「(.+)」/,(_,status) => 'Loading ' + (englishLabels.get(status)||status))
    .replace(/^([0-9]+)刷$/, '$1×')
    .replace(/^([0-9]+) 部$/, '$1 films')
    .replace(/^暂无「(.+)」影片$/, 'No films in “$1”')
    .replace(/^([0-9]+) 年 ([0-9]+) 月$/, '$1 / $2')
    .replace(/^([0-9]+) 月$/, '$1')
    .replace(/^([0-9]+) 次观影$/, '$1 viewings')
    .replace(/^第 (\d+) 行有误.*$/, 'Check the values and column count in row $1.')
    .replace(/(^|[\s·])初看(?=$|[\s·])/g, '$1First watch')
    .replace(/(^|[\s·])(\d+)刷(?=$|[\s·])/g, '$1Watch $2')
    .replace(/^看过 (\d+) 次/, 'Watched $1 times')
    .replace(/^将在仓库内的「(.+)」修复海报，原目录会保留。继续？$/, 'Repair posters in “$1” and keep the original folder?')
    .replace(/^将 (.+) 加入本地观影记录？$/, 'Add $1 to your viewing history?')
    .replace(/^匹配到《(.+)》，只补齐空白字段？$/, 'Found “$1”. Fill empty fields only?')
    .replace(/^删除《(.+)》及其 (\d+) 次观影记录？$/, 'Delete “$1” and all $2 viewings?')
    .replace(/^《(.+)》与片库同名。关联豆瓣条目 (\d+)？$/, '“$1” is in your library. Link it to Douban entry $2?')
    .replace(/^发现相近随笔 (.+)，打开它吗？$/, 'Open the matching note “$1”?')
    .replace(/^导入中 /,'Importing ')
    .replace(/^其他设备已修改.*$/, 'A newer version exists. Reopen your library before editing.')
    .replace(/^包含其他筛选中已勾选的 (\d+) 部影片$/, '$1 selected in other filters')
    .replace(/^请将文件大小上限调到 (\d+) MB 以上。$/, 'Raise the file size limit to at least $1 MB.')
    .replace(/^已删除 (.+) 的记录$/, 'Removed the viewing on $1')
    .replace(/^删除 ([0-9.]+) 的观影记录？/, 'Delete the viewing on $1?')
    .replace(/^已添加 ([0-9.]+)$/, 'Added $1')
    .replace(/^已移至 ([0-9.]+)$/, 'Moved to $1')
    .replace(/^返回(放映厅|我的片库|豆瓣|[0-9.]+)$/,(_,page) => 'Back to '+(englishLabels.get(page)||page))
    .replace(/^搜索片库/, 'Search library')
    .replace(/^最近同步\s+/, 'Last sync · ');
}
function translatePanel(root, language, signal) {
  root.setAttribute('lang',language);
  if (language !== 'en') return;
  const isSettings = root.classList.contains('afterglowPreferences');
  const attributes = ['title','aria-label','aria-valuetext','placeholder','alt'];
  function translate(node) {
    if (node.nodeType === 3) {
      if (!node.data || !/[一-龥]/.test(node.data)) return;
      if (isSettings && node.parentElement?.closest('.afterglowDialogHost')) return;
      if (node.parentElement?.closest('textarea, [contenteditable=true], .agUserText, .posterTitle, .letterpress, .dbReview, .filmReview')) return;
      const value = localizeLabel(node.data);
      if (value !== node.data) node.data = value;
      return;
    }
    if (node.nodeType !== 1 || !node.hasAttributes()) return;
    for (const key of attributes) {
      const value = node.getAttribute(key);
      if (value && englishLabels.has(value)) node.setAttribute(key,englishLabels.get(value));
    }
  }
  function subtree(element) {
    translate(element);
    if (element.nodeType !== 1) return;
    const walker = element.ownerDocument.createTreeWalker(element,5);
    while (walker.nextNode()) translate(walker.currentNode);
  }
  const observer = new MutationObserver(records => {
    const added = new Set();
    for (const record of records) {
      if (record.type === 'childList') {
        for (const node of record.addedNodes) if (root.contains(node)) added.add(node);
      } else translate(record.target);
    }
    for (const node of added) {
      let ancestor = node.parentNode;
      while (ancestor && ancestor !== root && !added.has(ancestor)) ancestor = ancestor.parentNode;
      if (!added.has(ancestor)) subtree(node);
    }
  });
  observer.observe(root,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:attributes});
  signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
}

function el(p, t, c = '', v = '') {
  let a = document.createElement(t);
  a.className = c;
  if (t === 'option') a.value = v;
  a.textContent = v;
  p.append(a);
  return a;
}
const icons = {
  copyTitle: 'M8 7h11v14H8zM5 17H3V3h11v2',
  viewerWindow: 'M3 4h18v16H3zM3 9h18M6 6.5h.1M9 6.5h.1M10 12l5 3-5 3z',
  browserGlobe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18',
  catalogList: 'M3 5h3v3H3zM10 6.5h11M3 11h3v3H3zM10 12.5h11M3 17h3v3H3zM10 18.5h11',
  catalogTag: 'M3 4h9l9 9-8 8-10-10zM7.5 7.5a1.3 1.3 0 1 0 .01 0',
  catalogOrder: 'M4 6h10M4 12h7M4 18h4M18 4v16m-4-4 4 4 4-4',
  manualOrder: 'M5 6h14M5 12h14M5 18h14',
  nameOrder: 'M3 17 8 5l5 12M5 13h6M15 7h6l-6 10h6',
  frameImport: 'M3 7h11v14H3zM6 7v14M11 7v14M3 11h3m-3 6h3m5-6h3m-3 6h3M15 5h7m-3.5-3.5v7',
  frameRestore: 'M9 3h11v18H9M12 6h5v9h-5zM6 6 2 10l4 4M2 10h3a4 4 0 0 1 0 8H3',
  frameApply: 'M3 10h18v11H3zM3 10 2 6l18-4 1 4zM6 5l3 3m3-5 3 3M8 15l3 3 5-5',
  volume: 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  silent: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6M22 9l-6 6',
  session: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM7 3v4m10-4v4M3 10h18M10 13v5l5-2.5z',
  confirmDay: 'M5 12l4 4L19 6',
  ticket: 'M3 5H21V9C18 9 18 15 21 15V19H3V15C6 15 6 9 3 9V5ZM15 6V8M15 11V13M15 16V18',
  clap: 'M3 10h18v10H3zM3 10 2 6l18-4 1 4zM6 5l3 3M12 4l3 3',
  box: 'M4 4h16v16H4zM4 8h16M9 12h6',
  watched: 'M4 3h16v18H4zM8 3v4h8V3M8 13l3 3 6-6',
  favoriteOutline: 'M12 2 15 9 22 10 17 15 18 22 12 18 6 22 7 15 2 10 9 9Z',
  star: 'M12 2 15 9 22 10 17 15 18 22 12 18 6 22 7 15 2 10 9 9Z',
  bean: 'M19 4C10 1 2 7 4 15c2 7 12 7 16 0 2-4 2-8-1-11ZM8 17c0-5 7-5 8-10',
  adjust: 'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h5m4 0h9M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M8 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5M12 7.5v.1',
  film: 'M3 3h18v18H3z M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4M7 12h10',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
  heart: 'M12 21 3 12C-2 5 7-1 12 6 17-1 26 5 21 12Z',
  plus: 'M12 4v16M4 12h16',
  more: 'M4 12h.1M12 12h.1M20 12h.1',
  calendar: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M9 14h.1M14 14h.1M9 17h.1',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6v6l4 2',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  shuffle: 'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-3m4-6c1-2 2-3 4-3h3m-3-3 3 3-3 3',
  play: 'M6 4l14 8-14 8z',
  edit: 'M15 5l4 4M4 20l5-1L21 7l-4-4L5 15z',
  reel: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 21h10M12 6a1.6 1.6 0 1 0 .01 0M12 15a1.6 1.6 0 1 0 .01 0M7.5 10.5a1.6 1.6 0 1 0 .01 0M16.5 10.5a1.6 1.6 0 1 0 .01 0',
};
function icon(p, key) {
  if (key === 'star') {
    const mark = el(p, 'span', 'glyph star emojiStar', '⭐️');
    mark.setAttribute('aria-hidden', 'true');
    p.prepend(mark);
    return;
  }
  let svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    path = document.createElementNS(svg.namespaceURI, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'glyph ' + key);
  path.setAttribute('d', icons[key]);
  svg.append(path);
  p.prepend(svg);
}
function settingsCard(d, symbol) {
  d.classList.add('projectionPrefs');
  const head = d.querySelector('h2');
  icon(head, symbol);
  const body = el(d, 'div', 'prefBody');
  const foot = el(d, 'div', 'prefFoot');
  const message = el(foot, 'div', 'prefMessage');
  message.setAttribute('role','status');
  const actions = el(foot, 'div', 'prefActions');
  function section(name, key) {
    const block = el(body, 'section', 'prefBlock');
    const title = el(block, 'div', 'prefHeading');
    if (key) icon(title, key);
    el(title, 'strong', '', name);
    return block;
  }
  return {body, actions, message, section};
}
function prefSwitch(parent, name, value) {
  const toggle = el(parent, 'input', 'prefSwitch');
  toggle.type = 'checkbox';
  toggle.checked = value;
  toggle.setAttribute('role', 'switch');
  toggle.setAttribute('aria-label', name);
  return toggle;
}
const readSoundFile = async (path) => {
  if (
    process.platform !== 'win32' ||
    ![
      'Windows Navigation Start.wav',
      'Windows Menu Command.wav',
      'Windows Recycle.wav',
    ].includes(path)
  )
    return null;
  let bytes = await require('fs').promises.readFile(
    require('path').join(process.env.SystemRoot, 'Media', path),
  );
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
};

function audioControls({getPrefs, saveSound, soundFile, root, dialog, closePanel, draw, toast}) {
  function btn(parent, title, handler, style) {
    const button = el(parent,'button',style,title);
    button.onclick = handler;
    return button;
  }
  let soundBank = {},
    audioCtx = null,
    prevSound = 0;
  async function playFx(key, power = 1, options = getPrefs(), bank = soundBank) {
    if (options.mute || !options.volume || options.fxEnabled?.[key] === false) return;
    try {
      const now = performance.now();
      if (now - prevSound < 35) return;
      prevSound = now;
      const ctx = (audioCtx ||= new AudioContext());
      if (ctx.state === 'suspended') await ctx.resume();
      let path = {
        tick: 'Windows Navigation Start.wav',
        drag: 'Windows Menu Command.wav',
        paper: 'Windows Recycle.wav',
        latch: 'Windows Menu Command.wav',
        favorite: 'Windows Menu Command.wav',
      }[key];
      if (!bank[key])
        bank[key] = (async () => {
          let custom = options.samples?.[key];
          const raw = custom ? await (await fetch(custom)).arrayBuffer() : await soundFile?.(path);
          return raw ? ctx.decodeAudioData(raw) : null;
        })();
      let clip = await bank[key];
      if (!clip || options.mute || options.fxEnabled?.[key] === false || performance.now() - now > 650) return;
      const player = ctx.createBufferSource(),
        gain = ctx.createGain();
      player.buffer = clip;
      player.playbackRate.value =
        key === 'favorite' ? (power < 0.8 ? 0.74 : 1.24) : key === 'latch' ? 0.86 : key === 'paper' ? 1.18 : Math.min(1.35, 0.91 + power * 0.16);
      gain.gain.value =
        options.volume * (key === 'paper' ? 0.55 : key === 'drag' ? 0.36 : 0.68) * Math.min(1.25, power);
      player.connect(gain).connect(ctx.destination);
      player.start();
    } catch {
      delete bank[key];
    }
  }
  function soundSettings(host) {
    let saving = false, pending = 0;
    const d = host ? el(host,'section','inlineSound') : dialog('放映机音效', () => !saving);
    if (host) el(d,'h2','','放映机音效');
    d.classList.add('soundEditor');
    const {actions,message,section} = settingsCard(d, 'volume');
    const prefs = getPrefs();
    const draft = { ...prefs, fxEnabled:{...prefs.fxEnabled}, samples:{...prefs.samples} };
    const bank = {};
    const master = section('启用音效', 'volume');
    const enabled = prefSwitch(master.firstChild,'启用放映机音效', !draft.mute);
    const volume = el(master,'div','prefVolume');
    el(volume,'span','','音量');
    const range = el(volume,'input');
    range.type = 'range';
    range.min = 0;
    range.max = 100;
    range.step = 1;
    range.setAttribute('aria-label','音量');
    range.value = Math.round((Number.isFinite(draft.volume) ? draft.volume : 0.36) * 100);
    const percent = el(volume,'output');
    const list = el(master.parentNode,'div','prefSounds');
    const update = () => {
      draft.mute = !enabled.checked;
      draft.volume = Number(range.value) / 100;
      percent.textContent = range.value + '%';
      range.style.setProperty('--level', percent.textContent);
      for (const play of list.querySelectorAll('.prefListen')) {
        play.disabled = draft.mute || !draft.volume || draft.fxEnabled[play.dataset.sound] === false;
      }
    };
    const listen = key => playFx(key, 1, draft, bank);
    enabled.onchange = () => { update(); listen('tick'); };
    range.oninput = update;
    range.onchange = () => listen('latch');
    for (let [key, name] of [
      ['tick', '胶卷走片'],
      ['drag', '拖动与回卷'],
      ['latch', '按键与时间轴'],
      ['paper', '撕票与入场'],
      ['favorite', '收藏与取消'],
    ]) {
      const line = el(list, 'div', 'prefSoundLine');
      const toggle = prefSwitch(line, name, draft.fxEnabled[key] !== false);
      const caption = el(line,'div','prefCaption');
      el(caption,'strong','',name);
      const source = el(caption,'small');
      const pick = el(line, 'input');
      pick.type = 'file';
      pick.hidden = true;
      pick.accept = '.wav,.mp3,.ogg,audio/wav,audio/mpeg,audio/ogg';
      const replace = btn(line,'换音效',()=>pick.click());
      const preview = btn(line,'试听',()=>listen(key),'prefListen');
      preview.dataset.sound = key;
      preview.setAttribute('aria-label','试听' + name);
      icon(preview,'play');
      const restore = btn(line,'还原',()=>{
        delete draft.samples[key];
        delete bank[key];
        showSource();
      });
      restore.setAttribute('aria-label','还原' + name);
      function showSource() {
        source.textContent = draft.samples[key] ? '自定义' : soundFile ? '系统默认' : '待选择';
        restore.disabled = !draft.samples[key];
        replace.title = '替换' + name;
      }
      showSource();
      toggle.onchange = () => { draft.fxEnabled[key] = toggle.checked; update(); };
      pick.onchange = async () => {
        const file = pick.files[0];
        if (!file || saving) return;
        pick.value = '';
        pending++;
        replace.disabled = restore.disabled = saveButton.disabled = true;
        try {
          if (file.size > 550000 || !/\.(wav|mp3|ogg)$/i.test(file.name)) throw Error();
          const ctx = (audioCtx ||= new AudioContext());
          const buf = await ctx.decodeAudioData(await file.arrayBuffer());
          if (!buf.duration || buf.duration > 3) throw Error();
          const sample = await imageData(file);
          if (host ? !d.isConnected : !d.open) return;
          draft.samples[key] = sample;
          message.textContent = '';
          bank[key] = Promise.resolve(buf);
          await listen(key);
        } catch { message.textContent = '请选择 3 秒内、550 KB 以内的 WAV、MP3 或 OGG。'; }
        finally {
          pending--;
          replace.disabled = false;
          saveButton.disabled = !!pending;
          showSource();
        }
      };
    }
    update();
    el(d.querySelector('.prefBody'), 'small', 'prefHint', 'WAV / MP3 / OGG　·　最长 3 秒　·　最大 550 KB');
    if (host) {
      btn(actions, '撤销修改', () => {
        d.remove();
        soundSettings(host);
      });
    } else btn(actions, '取消', () => closePanel(d));
    const saveButton = btn(actions, '保存音效', async () => {
      if (pending || saving) return;
      saving = true;
      const controls = [...d.querySelectorAll('input,button')].filter(node => !node.disabled);
      controls.forEach(node => node.disabled = true);
      try {
        const changes = {mute:draft.mute,volume:draft.volume,fxEnabled:draft.fxEnabled,samples:draft.samples};
        await saveSound(changes);
        soundBank = bank;
        if (host) {
          message.textContent = '音效已保存';
          const glyph = root?.querySelector('.openSettings .glyph');
          if (glyph) {
            const button = glyph.parentElement;
            glyph.remove();
            icon(button, draft.mute ? 'silent' : 'volume');
          }
        } else {
          await closePanel(d);
          draw();
          toast('音效已保存');
        }
      } catch (error) { message.textContent = error.message; }
      finally { saving = false; controls.forEach(node => node.disabled = false); }
    }, 'gold');
  }
  function nativeSettings(host, Setting) {
    let queue = Promise.resolve();
    const persist = changes => {
      queue = queue.catch(()=>{}).then(async()=>{ await saveSound(changes()); soundBank = {}; });
      return queue;
    };
    const handle = task => task.catch(error => { status.textContent = '保存失败：' + error.message; });
    const status = host.createDiv();
    status.setAttribute('role','status');
    new Setting(host).setName('启用音效').addToggle(control => control
      .setValue(!getPrefs().mute).onChange(value => handle(persist(()=>({mute:!value})))));
    new Setting(host).setName('音量').addSlider(control => control.setLimits(0,100,1)
      .setValue(Math.round((getPrefs().volume ?? .36)*100)).setDynamicTooltip()
      .onChange(value => handle(persist(()=>({volume:value/100})))));
    const effects = host.parentElement.createDiv({cls:'agPrefsGroup'});
    effects.createEl('h3',{text:'分项音效'});
    for (const [key,name] of [['tick','胶卷走片'],['drag','拖动与回卷'],['latch','按键与时间轴'],['paper','撕票与入场'],['favorite','收藏与取消']]) {
      const picker = effects.createEl('input',{type:'file'});
      picker.hidden = true;
      picker.accept = '.wav,.mp3,.ogg';
      const row = new Setting(effects).setName(name).setDesc(getPrefs().samples?.[key] ? '自定义音效' : '默认音效');
      row.addToggle(control=>control.setValue(getPrefs().fxEnabled?.[key]!==false)
        .onChange(value=>handle(persist(()=>({fxEnabled:{...getPrefs().fxEnabled,[key]:value}})))));
      row.addButton(control=>control.setButtonText('试听').onClick(()=>playFx(key)));
      row.addButton(control=>control.setButtonText('替换').onClick(()=>picker.click()));
      row.addButton(control=>control.setButtonText('还原').onClick(()=>handle(persist(()=>{
        const samples={...getPrefs().samples};delete samples[key];return {samples};
      }).then(()=>row.setDesc('默认音效')))));
      picker.onchange=async()=>{
        const file=picker.files[0];picker.value='';if(!file)return;
        try {
          if(file.size>550000||!/[.](wav|mp3|ogg)$/i.test(file.name))throw Error('请选择 550 KB 内的 WAV、MP3 或 OGG');
          const ctx=(audioCtx ||= new AudioContext());
          const clip=await ctx.decodeAudioData(await file.arrayBuffer());
          if(!clip.duration||clip.duration>3)throw Error('音效最长 3 秒');
          const sample=await imageData(file);
          await persist(()=>({samples:{...getPrefs().samples,[key]:sample}}));
          row.setDesc('自定义音效');status.textContent='音效已保存';
        }catch(error){status.textContent=error.message;}
      };
    }
  }
  return {playFx,soundSettings,nativeSettings,dispose:() => audioCtx?.close().catch(()=>{})};
}

function viewingLabel(row, date) {
  if (!date) return row.status;
  const n = row.replays?.indexOf(date) ?? -1;
  if (n >= 0) return watchNumber(n + 2);
  return watchNumber(1);
}
function formatDate(date) {
  return date ? date.replaceAll('-', '.') : '日期待补';
}
function labels(value) {
  try {
    if (typeof value === 'string' && value.startsWith('[')) value = JSON.parse(value);
  } catch {}
  return Array.isArray(value) ? value.join('、') : value || '';
}
const filmWindow = { x: 0, y: 84, w: 800, h: 582 };
function printTicket(canvas, row, index, date, style, poster, crop, scaleFactor = 2, palette = 0, language = 'zh-CN') {
  const en = language === 'en';
  canvas.width = 1500 * scaleFactor;
  canvas.height = 750 * scaleFactor;
  const ctx = canvas.getContext('2d');
  ctx.scale(scaleFactor, scaleFactor);
  const ink = '#192322', paper = '#f4e6c9', red = '#bf4028', gold = '#edc585';
  const serif = '"STZhongsong", "SimSun", "Songti SC", serif';
  const sans = '"Microsoft YaHei", sans-serif';
  const mono = 'Consolas, monospace';
  const title = row.title || (en ? 'Untitled' : '无题');
  const viewing = viewingLabel(row,date);
  const meta = [en ? localizeLabel(viewing) : viewing, row.count, row.tags].filter(Boolean).join('  ·  ');
  const credits = row.director ? (en ? 'Director / Writer   ' : '导演 / 编剧   ') + labels(row.director) :
    row.cast ? (en ? 'Cast   ' : '主演   ') + labels(row.cast) : '';
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function line(x, y, endX, endY, color, width = 2) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }
  function type(value, x, y, size, color, width, family = mono, weight = 600, align = 'left') {
    let str = String(value);
    ctx.font = weight + ' ' + size + 'px ' + family;
    const measured = ctx.measureText(str).width;
    if (measured > width) {
      ctx.font = weight + ' ' + Math.max(size * 0.62, size * width / measured) + 'px ' + family;
      if (ctx.measureText(str).width > width + 1) {
        const chars = Array.from(str);
        while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop();
        str = chars.join('') + '…';
      }
    }
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y, width);
  }
  function headline(x, y, size, color, width, family, weight) {
    ctx.font = weight + ' ' + size + 'px ' + family;
    if (ctx.measureText(title).width <= width * 1.55) {
      type(title, x, y, size, color, width, family, weight);
      return;
    }
    const chars = Array.from(title);
    let split = Math.ceil(chars.length / 2);
    const boundary = title.indexOf('：');
    if (boundary > title.length * .35 && boundary < title.length * .65)
      split = Array.from(title.slice(0, boundary + 1)).length;
    const lineSize = size * .64;
    type(chars.slice(0, split).join('').trim(), x, y - lineSize * .56, lineSize, color, width, family, weight);
    type(chars.slice(split).join('').trim(), x, y + lineSize * .56, lineSize, color, width, family, weight);
  }
  function art(x, y, w, h) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    if (poster) {
      const scale = Math.max(w / poster.naturalWidth, h / poster.naturalHeight) * (crop?.zoom || 1);
      const pw = scale * poster.naturalWidth, ph = scale * poster.naturalHeight;
      if (crop) {
        const dx = (pw - w) / 2, dy = (ph - h) / 2;
        crop.x = Math.min(dx, Math.max(-dx, crop.x));
        crop.y = Math.min(dy, Math.max(-dy, crop.y));
      }
      ctx.drawImage(poster, x + (w - pw) / 2 + (crop?.x || 0),
        y + (crop ? (h - ph) / 2 + crop.y : (h - ph) * .32), pw, ph);
    } else {
      rect(x, y, w, h, '#224449');
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = ['#f5d293','#eb994f','#c54f35','#963433','#532f37','#18272f'][i];
        ctx.beginPath();
        ctx.arc(x + w * .49, y + h * .46 + i * h * .135, w * .34 + i * w * .058, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let j = 0; j < 48; j++) rect(x, y + h * .5 + j * h / 96, w, 2, '#11273299');
    }
    ctx.restore();
  }
  function stars(x, y, color) {
    if (!row.stars) return;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = k * Math.PI / 5, r = k % 2 ? 9 : 20;
        ctx.lineTo(x + 52 * i + r * Math.sin(a), y - r * Math.cos(a));
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.globalAlpha = i < row.stars ? 1 : .22;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function barcode(x, y, width, height, color) {
    let seed = 123;
    for (const ch of index + date) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    for (let pos = 0; pos < width - 8;) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      const bar = 2 + seed % 7;
      rect(x + pos, y, bar, height, color);
      pos += bar + 2 + (seed >>> 16) % 5;
    }
  }
  function tear(x, color) {
    ctx.setLineDash([10, 11]);
    line(x, 28, x, 722, color);
    ctx.setLineDash([]);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'black';
    for (const y of [0, 750]) {
      ctx.beginPath();
      ctx.arc(x, y, 26, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.beginPath();
  ctx.roundRect(0, 0, 1500, 750, 26);
  ctx.clip();
  if (style === 0) {
    const night = ctx.createLinearGradient(0, 0, 1500, 750);
    night.addColorStop(0, '#32393a');
    night.addColorStop(1, '#0d141c');
    rect(0, 0, 1500, 750, night);
    for (let r = 0; r < 9; r++) {
      ctx.beginPath();
      ctx.arc(263, 283, 207 + r * 5, Math.PI, Math.PI * 2);
      ctx.strokeStyle = '#deb07677';
      ctx.stroke();
    }
    art(73, 90, 380, 570);
    ctx.strokeStyle = gold;
    ctx.strokeRect(64, 81, 398, 588);
    type('A F T E R G L O W    /    CINÉMA', 525, 106, 26, gold, 630);
    line(525, 148, 1158, 148, '#dbb67d88');
    headline(520, 279, 102, '#fff2dc', 640, serif, 900);
    type(meta, 526, 391, 33, gold, 630, sans);
    type(credits, 526, 461, 29, paper, 630, sans, 400);
    stars(545, 552, gold);
    line(525, 605, 1158, 605, '#dbb67d88');
    type(en ? 'KEEPSAKE' : '观 影 纪 念', 526, 655, 26, gold, 192, serif);
    type(formatDate(date), 1158, 655, 39, paper, 350, mono, 600, 'right');
    rect(1216, 0, 284, 750, gold);
    tear(1216, '#60432d');
    type('ADMIT ONE', 1358, 100, 31, ink, 215, mono, 700, 'center');
    type(index, 1358, 321, 105, ink, 220, serif, 700, 'center');
    type(en ? 'CINEMA' : '入 场 券', 1358, 417, 28, ink, 180, serif, 600, 'center');
    barcode(1262, 555, 196, 110, ink);
  } else if (style === 1) {
    rect(0, 0, 1500, 750, paper);
    rect(0, 0, 1500, 130, red);
    type('AFTERGLOW', 55, 70, 78, paper, 650, 'Arial Black, sans-serif', 900);
    type(en ? 'CINEMA TICKET' : '电  影  放  映  券', 1128, 70, 36, paper, 400, serif, 700, 'right');
    art(56, 174, 350, 525);
    type('NO. ' + index, 460, 210, 39, red, 270);
    type('●  ADMIT  01', 1128, 210, 27, ink, 315, mono, 600, 'right');
    line(461, 253, 1128, 253, ink, 4);
    headline(455, 352, 104, ink, 675, sans, 900);
    type(meta, 461, 450, 32, ink, 665, sans);
    type(credits, 461, 513, 29, ink, 665, sans, 400);
    line(461, 571, 1128, 571, ink, 4);
    type(formatDate(date), 461, 644, 50, red, 390);
    stars(892, 644, red);
    rect(1180, 0, 320, 750, red);
    tear(1180, '#702917');
    ctx.save();
    ctx.translate(1340, 375);
    ctx.rotate(Math.PI / 2);
    type('TICKET', 0, -59, 122, paper, 640, 'Arial Black, sans-serif', 900, 'center');
    barcode(-309, 27, 618, 74, paper);
    ctx.restore();
    for (let x of [0, 1500]) {
      ctx.globalCompositeOperation = 'destination-out';
      for (let y = 15; y < 750; y += 30) {
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  } else {
    rect(0, 0, 1500, 750, '#0c171b');
    const schemes = [
      { background: '#193738', accent: '#93dfcd' },
      { background: '#3b2928', accent: '#edbd91' },
      { background: '#263449', accent: '#b1cee4' },
    ];
    const scheme = schemes[palette];
    const mint = scheme.accent;
    for (let y of [20, 692]) {
      ctx.beginPath();
      for (let x = 24; x < 1500; x += 60) ctx.roundRect(x, y, 32, 38, 7);
      ctx.fillStyle = '#dae2d6';
      ctx.fill();
    }
    art(filmWindow.x, filmWindow.y, filmWindow.w, filmWindow.h);
    const shade = ctx.createLinearGradient(0, 84, 0, 666);
    shade.addColorStop(0, '#006d7422');
    shade.addColorStop(.55, '#00212200');
    shade.addColorStop(1, '#041214ed');
    rect(0, 84, 800, 582, shade);
    type('35 MM    ▶    FRAME  ' + index, 45, 615, 26, '#ffffff', 705);
    rect(822, 84, 678, 582, scheme.background);
    type('AFTERGLOW   /   FILM ARCHIVE', 874, 154, 27, mint, 580);
    headline(868, 281, 86, '#fff8e7', 585, serif, 800);
    type(meta, 874, 375, 31, mint, 575, sans);
    type(credits, 874, 438, 27, paper, 575, sans, 400);
    for (let j = 0; j < 57; j++) rect(875 + j * 10, 507, 2, j % 5 ? 10 : 23, mint);
    type(formatDate(date), 874, 593, 43, '#fff8e7', 310);
    stars(1212, 593, mint);
  }
  // Fine grain stays fixed when switching between previews.
  ctx.globalCompositeOperation = 'source-atop';
  let grain = 17;
  for (let i = 0; i < 68000; i++) {
    grain = (grain * 16807) % 2147483647;
    rect(grain % 1500, Math.floor(grain / 1500) % 750, 1.4, 1.4, grain % 2 ? '#ffffff13' : '#00000018');
  }
}

function cinema(
  root,
  initial,
  save,
  request,
  note,
  stills,
  settings = {},
  snapshot = null,
  persistSnapshot = async () => {},
  soundFile,
  saveUi,
  cachePoster,
  openDouban = () => { throw Error('请在 Obsidian 内置网页浏览器中打开豆瓣'); },
  openWebsite = async () => { throw Error('请在 Obsidian 中打开'); },
  openExternalWebsite = async () => { throw Error('请在 Obsidian 中打开'); },
  visitLibrary = async () => {},
) {
  let prefs = { mute: false, volume: 0.36, colors: {}, ...settings };
  const savedUi = settings.ui && typeof settings.ui === 'object' && !Array.isArray(settings.ui) ? settings.ui : {};
  let recentDock = null;
  const colorSet = ['#d99575', '#dfb66e', '#9ebd97', '#88bec6', '#91a8d8', '#bba1cc', '#d48ca2', '#c1b2a5'];
  function colorFor(label, colors = prefs.colors) {
    let ix = [...label].reduce((n, c) => (Math.imul(n, 37) ^ c.charCodeAt(0)) | 0, 13);
    ix = ix ^ (ix >>> 5);
    return /^#[0-9a-f]{6}$/i.test(colors?.[label])
      ? colors[label]
      : colorSet[Math.abs(ix) % colorSet.length] || colorSet[0];
  }
  function tint(node, label, colors) {
    node.style.setProperty('--tint', colorFor(label, colors));
    node.classList.add('chip');
    showDramaFlag(node, label);
    return node;
  }
  function tagEditor(p, z, colors) {
    const area = el(p, 'div', 'labelEdit');
    let tags = new Set((z.tags || '').split(/\s+/).filter(Boolean).map(tagName));
    const types = ['纪录片','爱情','剧情','喜剧','悬疑','科幻','动作','犯罪','动画','惊悚','历史'];
    function tagOptions() {
      const options = new Set([...dramaFlags.keys(), ...types]);
      for (const row of rows) {
        if (row.id === z.id) continue;
        for (const tag of (row.tags || '').split(/\s+/)) if (tag) options.add(tagName(tag));
      }
      for (const tag of tags) options.add(tag);
      return options;
    }
    let tray = el(area, 'div', 'tagtray'),
      panel = el(area, 'div', 'tagpanel');
    panel.setAttribute('popover', 'auto');
    panel.classList.add('tagFloat');
    function change(label) {
      panel.replaceChildren();
      panel.classList.toggle('colorCompact', !!label && !flagFor(label));
      panel.hidden = false;
      if (!panel.matches(':popover-open')) panel.showPopover();
      const rect = tray.getBoundingClientRect();
      panel.style.left = Math.max(12, Math.min(rect.left, innerWidth - 372)) + 'px';
      panel.style.top = Math.max(12, Math.min(rect.bottom + 8, innerHeight - 350)) + 'px';
      if (label && flagFor(label)) {
        el(panel, 'strong', '', '剧种');
        const choices = el(panel, 'div', 'tagGroup tagFlags');
        for (const country of dramaFlags.keys()) {
          const choice = tint(btn(choices, country, () => {
            tags.delete(label);
            tags.add(country);
            render();
            panel.hidePopover();
          }), country, colors);
          choice.setAttribute('aria-pressed', String(flagFor(country) === flagFor(label)));
        }
        btn(panel, '移除此标签', () => {
          tags.delete(label);
          render();
          panel.hidePopover();
        });
      } else if (label) {
        el(panel, 'strong', '', '标签颜色');
        const palettes = [
          ['莫兰迪', ['#a9a59a','#b7a29a','#9ca99b','#9ba9b4','#aaa0b4','#b7ac92','#b998a1','#8b9c9b','#b4b59b','#9c9690']],
          ['暖胶片', ['#c4956e','#c5ac76','#9ca780','#829da0','#b78d88','#a5947e','#b57c65','#d0b693','#8e9273','#9a8b9f']],
        ];
        function color(value) {
          colors[label] = value;
          render();
        }
        for (const [name, values] of palettes) {
          el(panel, 'small', 'tagGroupTitle', name);
          const swatches = el(panel, 'div', 'swatches');
          for (const value of values) {
            const swatch = btn(swatches, '', () => { color(value); change(label); });
            swatch.style.background = value;
            swatch.title = value;
            swatch.setAttribute('aria-label', value);
            swatch.classList.toggle('chosen', colorFor(label, colors) === value);
          }
        }
        el(panel, 'small', 'tagGroupTitle', '自选颜色 · RGB');
        const controls = el(panel, 'div', 'rgbControls');
        const preview = el(controls, 'label', 'colorPreview');
        preview.style.setProperty('--preview-color', colorFor(label, colors));
        const spectrum = el(preview, 'input');
        spectrum.type = 'color';
        spectrum.value = colorFor(label, colors);
        spectrum.setAttribute('aria-label', '自选颜色谱');
        const channels = [];
        const current = colorFor(label, colors);
        for (const [index, name] of ['R','G','B'].entries()) {
          const field = el(controls, 'label', '', name);
          const input = el(field, 'input');
          input.type = 'number'; input.min = 0; input.max = 255;
          input.value = parseInt(current.slice(1 + index * 2, 3 + index * 2), 16);
          input.setAttribute('aria-label', name);
          channels.push(input);
          input.oninput = () => {
            if (channels.some(channel => channel.value === '' || !channel.validity.valid)) return;
            const value = '#' + channels.map(channel => Number(channel.value).toString(16).padStart(2,'0')).join('');
            spectrum.value = value;
            preview.style.setProperty('--preview-color', value);
            color(value);
          };
        }
        spectrum.oninput = () => {
          preview.style.setProperty('--preview-color', spectrum.value);
          color(spectrum.value);
          channels.forEach((channel, index) => channel.value = parseInt(spectrum.value.slice(1 + index * 2, 3 + index * 2), 16));
        };
        btn(panel, '移除此标签', () => {
          tags.delete(label);
          panel.hidePopover();
          render();
        });
      } else {
        let input = el(panel, 'input');
        input.placeholder = '搜索或新建标签';
        let list = el(panel, 'div', 'tagoptions');
        function add(t) {
          for (let v of t
            .trim()
            .split(/[\s，,、]+/)
            .filter(Boolean)) {
            if (v.length > 48) continue;
            tags.add(v);
          }
          render();
          update();
        }
        input.onkeydown = (e) => {
          if (e.key === 'Enter' && !e.isComposing) {
            e.preventDefault();
            add(input.value);
          }
        };
        const update = () => {
          list.replaceChildren();
          const options = tagOptions();
          const query = input.value.trim();
          function group(title, values, className) {
            if (!values.length) return;
            if (title) el(list, 'small', 'tagGroupTitle', title);
            const section = el(list, 'div', 'tagGroup ' + className);
            for (const value of values) {
              const button = tint(btn(section, value, () => {
                if (tags.has(value)) {
                  tags.delete(value);
                  render();
                  update();
                } else add(value);
              }), value, colors);

              button.setAttribute('aria-pressed', String(tags.has(value)));
            }
          }
          if (query) {
            group('', [...options].filter(v => v.includes(query)), 'tagMatches');
            if (!options.has(query)) btn(list, '＋ 新建', () => add(query));
          } else {
            group('剧种', [...dramaFlags.keys()], 'tagFlags');
            group('类型', [...options].filter(tag => !flagFor(tag)), 'tagTypes');
          }
        };
        input.oninput = update;
        update();
        input.focus();
      }
    }
    function render() {
      tray.replaceChildren();
      for (let t of displayTags([...tags].join(' '))) {
        let b = tint(
          btn(tray, t, () => change(t)),
          t,
          colors,
        );
        if (!flagFor(t)) b.title = t + ' · 修改颜色或移除';

      }
      btn(tray, '＋ 标签', () => change(), 'tagAdd');
    }
    render();
    panel.hidden = true;
    return (genres = []) => {
      if (!tags.size) {
        for (const genre of [genres].flat()) {
          if (typeof genre === 'string' && genre.trim()) tags.add(genre.trim());
        }
        if (tags.size) render();
      }
      return [...tags].join(' ');
    };
  }
  const {playFx,soundSettings,nativeSettings,dispose} = audioControls({
    getPrefs: () => prefs,
    saveSound: async changes => {
      const next = {...prefs,...changes};
      await save(rows,next);
      prefs = next;
    },
    soundFile,root,dialog,closePanel,draw,toast,
  });
  function syncSettings() {
    let writing = false, refreshShelf = false;
    const d = dialog('同步设置', () => !writing);
    const {actions, message, section} = settingsCard(d, 'bean');
    d.addEventListener('close', () => {
      if (refreshShelf && page === '豆瓣' && root.isConnected && !root.querySelector('dialog[open]')) draw();
    }, {once:true});
    const cache = section('自动缓存海报', 'film');
    const enabled = prefSwitch(cache.firstChild, '自动缓存海报', prefs.posterAutoCache !== false);
    const hint = el(cache, 'small');
    function explain() {
      hint.textContent = enabled.checked ? '同步时优先用本地海报，缺少时自动下载。' : '同步时保留已有海报，缺少时可手动修复。';
    }
    enabled.onchange = explain;
    explain();
    const location = section('海报文件夹', 'box');
    const folder = el(location, 'input', 'posterPath');
    folder.setAttribute('aria-label','仓库内的海报文件夹');
    folder.value = prefs.posterFolder || 'Afterglow/附件/海报';
    folder.defaultValue = folder.value;
    el(location, 'small', '', '使用仓库内的相对路径。更换目录后，原文件保留。');
    const panel = section('海报维护', 'frameRestore');
    const total = snapshot?.items?.length || 0;
    el(panel.firstChild, 'small', 'prefCount', total + ' 部');
    const progress = el(panel, 'progress', 'posterMeter');
    progress.hidden = true;
    progress.max = Math.max(total, 1);
    const state = el(panel, 'small', '', total ? '修复会刷新影仓海报，失败时保留原图。' : '请先在豆瓣影仓同步预览。');
    function draft() {
      const path = folder.value.trim().replace(/\\/g, '/').replace(/\/$/, '');
      if (!path || /[:\x00-\x1f]/.test(path) || path.split('/').some(v => !v || v === '..' || v === '.' || /[<>"|?*]|[. ]$/.test(v)))
        throw Error('请输入仓库内的相对文件夹路径');
      return {...prefs, posterFolder:path, posterAutoCache:enabled.checked};
    }
    function lock(flag) {
      folder.disabled = enabled.disabled = saveButton.disabled = visit.disabled = flag;
      repair.disabled = !total || !cachePoster || writing;
    }
    const visit = btn(actions, '前往豆瓣影仓', async () => {
      if (repairController || writing) return;
      if ((folder.value !== (prefs.posterFolder || 'Afterglow/附件/海报') ||
          enabled.checked !== (prefs.posterAutoCache !== false)) && !confirm(uiText('设置尚未保存，放弃修改并前往豆瓣影仓？'))) return;
      refreshShelf = false;
      await closePanel(d);
      if (!root.contains(d)) await visitLibrary();
      goPage('豆瓣');
    });
    const repair = btn(actions, '修复全部海报', async () => {
      if (repairController) {
        repairController.abort();
        repair.disabled = true;
        repair.textContent = '停止中…';
        return;
      }
      if (dbBusy || writing) return;
      if (!total || !cachePoster) return;
      const controller = new AbortController();
      repairController = controller;
      const cancel = () => controller.abort();
      d.addEventListener('close', cancel, {once:true});
      try {
        lock(true);
        const path = draft().posterFolder;
        if (path !== (prefs.posterFolder || folder.defaultValue) &&
            !confirm(uiText('将在仓库内的「' + path + '」修复海报，原目录会保留。继续？'))) return;
        message.textContent = '';
        repair.textContent = '停止修复';
        progress.hidden = false;
        progress.value = 0;
        const fresh = {...snapshot,items:snapshot.items.map(item => ({...item}))};
        const result = await cacheShelfPosters(fresh, true, (text,n) => {
          state.textContent = text;
          progress.value = n;
        }, () => controller.signal.aborted, controller.signal, path);
        if (controller.signal.aborted) return;
        writing = true;
        repair.disabled = true;
        await persistSnapshot(fresh);
        snapshot = fresh;
        state.textContent = result;
        progress.value = total;
        if (root.querySelector('.dbPanel')) refreshShelf = true;
        message.textContent = path === (prefs.posterFolder || 'Afterglow/附件/海报') ? '' : '保存设置后，下次同步将使用此目录。';
      } catch (error) {
        progress.hidden = true;
        state.textContent = controller.signal.aborted ? '修复已停止，已完成的图片保留。' : error.message;
      } finally {
        writing = false;
        controller.abort();
        d.removeEventListener('close', cancel);
        repairController = null;
        repair.textContent = '修复全部海报';
        lock(false);
      }
    }, 'prefRepair');
    repair.title = '修复并重新缓存全部海报';
    const saveButton = btn(actions, '保存设置', async () => {
      if (writing || repairController || dbBusy) return;
      writing = true;
      lock(true);
      try {
        const next = draft();
        await save(rows, next);
        prefs = next;
        await closePanel(d);
        toast('同步设置已保存');
      } catch (error) { message.textContent = error.message; }
      finally { writing = false; lock(false); }
    }, 'gold');
    lock(false);
    if (dbBusy || repairController) {
      lock(true);
      repair.disabled = true;
      message.textContent = '请先完成或停止同步，再修改设置。';
    }
  }
  async function cacheShelfPosters(shelf, force, progress, cancelled, signal, targetFolder) {
    if (!cachePoster) return '当前环境不支持本地缓存';
    let ok = 0, failed = 0, lastProgress = -Infinity;
    const folder = targetFolder || prefs.posterFolder || 'Afterglow/附件/海报';
    for (const item of shelf.items) {
      if (cancelled?.()) throw Error('已停止同步');
      if (performance.now() - lastProgress >= 100 || ok + failed + 1 === shelf.items.length) {
        progress?.('缓存海报 ' + (ok + failed + 1) + ' / ' + shelf.items.length, ok + failed + 1);
        lastProgress = performance.now();
      }
      try {
        const image = await cachePoster(item, folder, force, signal);
        if (image) { item.poster = image; ok++; } else failed++;
      } catch (error) {
        if (cancelled?.()) throw error;
        if (force && item.poster?.startsWith('data:image/jpeg;base64,')) {
          try {
            const copy = await cachePoster(item, folder, 'offline', signal);
            if (copy) { item.poster = copy; ok++; continue; }
          } catch (retryError) {
            if (cancelled?.()) throw retryError;
          }
        }
        failed++;
      }
    }
    return '海报缓存完成 ' + ok + ' 张，失败 ' + failed + ' 张' + (failed ? '，可再次修复重试' : '');
  }
  function transport(scroller, horizontal, paint = () => {}) {
    let pos = horizontal ? 'scrollLeft' : 'scrollTop',
      axis = horizontal ? 'clientX' : 'clientY';
    let speed = 0,
      offset = scroller[pos],
      frame = 0,
      held = null,
      down = 0,
      base = 0,
      last = 0,
      time = 0,
      moving = false,
      suppress = false,
      noise = 0;
    const max = () =>
      horizontal
        ? scroller.scrollWidth - scroller.clientWidth
        : scroller.scrollHeight - scroller.clientHeight;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      speed = 0;
      offset = scroller[pos];
      scroller.classList.remove('winding');
    }
    function set(value) {
      let before = scroller[pos];
      offset = Math.min(max(), Math.max(0, value));
      scroller[pos] = offset;
      paint(offset, speed);
      let travel = Math.abs(scroller[pos] - before);
      noise += travel;
      if (noise > (horizontal ? 42 : 90)) {
        playFx(horizontal ? 'tick' : 'latch', Math.min(1, 0.42 + Math.abs(speed) / 2800));
        noise = 0;
      }
      if (value !== offset) speed = 0;
    }
    function run(now) {
      if (!scroller.isConnected) {
        stop();
        return;
      }
      let dt = Math.max(0.001, Math.min(0.042, (now - time) / 1000));
      time = now;
      const damping = horizontal ? 4.65 : 5.45,
        falloff = Math.exp(-damping * dt);
      set(offset + (speed * (1 - falloff)) / damping);
      speed *= falloff;
      if (Math.abs(speed) > 12) frame = requestAnimationFrame(run);
      else stop();
    }
    function coast() {
      if (!frame && !reduce) {
        scroller.classList.add('winding');
        time = performance.now();
        frame = requestAnimationFrame(run);
      }
    }
    scroller.addEventListener(
      'wheel',
      (e) => {
        if (e.ctrlKey || held !== null || !max()) return;
        let d = horizontal && Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        d *= e.deltaMode === 1 ? 17 : e.deltaMode === 2 ? 300 : 1;
        if (!d || (((scroller[pos] <= 0 && d < 0) || (scroller[pos] >= max() - 1 && d > 0)) && !frame))
          return;
        e.preventDefault();
        if (!frame) offset = scroller[pos];
        if (reduce) {
          set(offset + d);
          return;
        }
        if (speed * d < 0) speed *= 0.1;
        speed = Math.max(-4100, Math.min(4100, speed + d * 5.7));
        coast();
      },
      { passive: false },
    );
    scroller.ondragstart = (e) => e.preventDefault();
    scroller.onpointerdown = (e) => {
      if (e.button !== 0 || !max() || held !== null) return;
      stop();
      suppress = moving = false;
      held = e.pointerId;
      down = last = e[axis];
      time = performance.now();
      base = scroller[pos];
    };
    scroller.onpointermove = (e) => {
      if (e.pointerId !== held) return;
      const delta = e[axis] - down;
      if (!moving && Math.abs(delta) < 5) return;
      if (!moving) {
        moving = true;
        scroller.setPointerCapture(e.pointerId);
        scroller.classList.add('holding');
        playFx('drag', 0.85);
      }
      let now = performance.now(),
        dt = Math.max(4, now - time);
      let v = ((last - e[axis]) * 1000) / dt;
      speed = Math.min(4300, Math.max(-4300, speed * 0.32 + v * 0.68));
      last = e[axis];
      time = now;
      set(base - delta);
    };
    function release(e) {
      if (held !== e.pointerId) return;
      held = null;
      scroller.classList.remove('holding');
      if (!moving) return;
      moving = false;
      suppress = true;
      if (e.type === 'pointercancel' || reduce) {
        stop();
        return;
      }
      speed *= Math.exp(-Math.max(0, performance.now() - time - 16) / 60);
      coast();
    }
    for (let ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
      scroller.addEventListener(ev, release);
    scroller.addEventListener(
      'click',
      (e) => {
        if (suppress && e.detail) {
          e.preventDefault();
          e.stopImmediatePropagation();
          suppress = false;
        }
      },
      true,
    );
    scroller.addEventListener('pointerleave', (e) => {
      if (!moving) held = null;
    });
    scroller.addEventListener('scroll', () => {
      if (!frame && !moving) {
        offset = scroller[pos];
        paint(offset, 0);
      }
    });
    return stop;
  }
  function chronology(stage, history, x) {
    let side = el(stage, 'div', 'rail glass');
    let head = el(side, 'div', 'railhead');
    icon(head, 'clock');
    const heading = el(head, 'b', '', '观影时间轴');
    const yearLabel = history.length ? el(heading, 'span', 'railYear') : null;
    const starts = [];
    ib(head, 'calendar', '查看观影日历', () => goPage('观影日历'));
    ib(head, 'right', '收起时间轴', () => {
      folded = true;
      stage.classList.add('folded');
      reopen.focus({ preventScroll: true });
    });
    let reopen;
    {
      reopen = btn(
        stage,
        '观影足迹',
        () => {
          folded = false;
          stage.classList.remove('folded');
          updateYear();
          head.querySelector('button:last-child')?.focus({ preventScroll: true });
        },
        'reopen',
      );
      icon(reopen, 'clock');
      reopen.setAttribute('aria-label', '展开观影时间轴');
      reopen.title = '展开观影时间轴';
      el(reopen, 'span', 'trailCount', history.length + ' 次');
      el(reopen, 'span', 'trailArrow', '‹');
    }
    let sc = el(side, 'div', 'history dates');
    if (!history.length) el(sc, 'p', '', '填写完成日期后，记录会出现在这里。');
    let stamp = '',
      block,
      year = '';
    for (let { row: y, date } of history) {
      if (date !== stamp) {
        stamp = date;
        const nextYear = date.slice(0, 4);
        if (year && year !== nextYear) el(sc, 'div', 'yearBreak', nextYear);
        let group = el(sc, 'div', 'groupday' + (date === activeDay ? ' chosen' : ''));
        group.dataset.viewing = date;
        if (year !== nextYear) {
          year = nextYear;
          starts.push({ year, group });
        }
        let label = btn(group, '', () => viewDay(date), 'dateDial');
        el(label, 'b', '', date.slice(8));
        el(label, 'span', '', Number(date.slice(5, 7)) + ' 月');
        label.title = '查看 ' + date;
        block = el(group, 'div', 'records');
      }
      let b = btn(
        block,
        '',
        () => feature(y, date),
        x === y && activeDay === date ? 'screen currentFilm' : 'screen',
      );
      b.dataset.viewing = date;
      b.dataset.filmId = y.id;
      b.title = date + ' · ' + y.title;
      let cover = el(b, 'div', 'thumb');
      photo(cover, y.poster, y.title);
      let body = el(b, 'div', 'line');
      el(body, 'strong', '', y.title).classList.add('agUserText');
      el(
        body,
        'span',
        'rating',
        viewingLabel(y, date) + '  ' + '⭐️'.repeat(y.stars || 0),
      );
    }
    function updateYear() {
      const fade = Math.min(1, Math.max(0, sc.scrollTop) / 28);
      side.style.setProperty('--rail-scroll-fade', String(fade));
      sc.style.setProperty('--rail-fade-size', (fade * 28) + 'px');
      if (!yearLabel || folded) return;
      const atEnd = sc.scrollTop > 0 && sc.scrollHeight - sc.clientHeight - sc.scrollTop < 1;
      const edge = sc.getBoundingClientRect().top + 30;
      let current = starts[0].year;
      for (const start of starts) {
        if (start.group.getBoundingClientRect().top > edge) break;
        current = start.year;
      }
      if (atEnd) current = starts[starts.length - 1].year;
      if (yearLabel.textContent !== current) yearLabel.textContent = current;
    }
    const active = sc.querySelector('.currentFilm');
    if (active) sc.scrollTop = active.getBoundingClientRect().top - sc.getBoundingClientRect().top - 30;
    sc.addEventListener('scroll', updateYear, { passive:true });
    updateYear();
    transport(sc, false);
  }

  let dbTab = ['全部','未入库','待核对','已关联','看过','在看','想看','短评'].includes(savedUi.dbTab) ? savedUi.dbTab : '全部',
    dbSearch = typeof savedUi.dbSearch === 'string' ? savedUi.dbSearch : '',
    dbSelected = new Set(),
    dbBusy = false,
    repairController = null,
    syncController = null,
    releaseShelf = () => {};
  async function readSubject(id, batch) {
    if (!/^\d+$/.test(String(id))) throw Error('豆瓣电影编号无效');
    if (batch?.blocked) return null;
    let timer, response;
    try {
      response = await Promise.race([
        request('https://movie.douban.com/subject/' + id + '/', batch?.signal),
        new Promise((_, reject) => { timer = setTimeout(() => reject(Error('豆瓣资料读取超时')), 18000); }),
      ]);
    } finally { clearTimeout(timer); }
    const html = response.text || '';
    if (response.status === 429) {
      if (batch) batch.blocked = true;
      throw Error('豆瓣暂时限制访问（HTTP 429），请稍后再试。');
    }
    if (response.status === 401 || response.status === 403 || /<title>[^<]*登录豆瓣/.test(html)) {
      if (batch) batch.blocked = true;
      throw Error('豆瓣要求验证或暂时限制访问。请在影仓点击徽章检查当前仓库的豆瓣页面，完成验证后重试。');
    }
    if (response.status === 404) throw Error('豆瓣找不到条目（HTTP 404）' + id + '，请核对编号。');
    if (response.status && response.status !== 200) throw Error('豆瓣读取失败（HTTP ' + response.status + '），请稍后再试。');
    const info = doubanDetails(html);
    if (!info.name && !info.summary && !info.directorText && !info.castText) throw Error('未获取公开资料，请稍后再试或手动填写');
    return info;
  }

  async function fillImportSummary(movie, source, batch) {
    const keys = ['summary', 'director', 'cast'];
    const complete = () => keys.every(key => String(movie[key] || '').trim());
    if (complete()) return true;
    if (!request) return false;
    try {
      const info = await readSubject(source.douban, batch);
      if (!info) return false;
      for (const [key, value] of Object.entries({summary:info.summary, director:info.directorText, cast:info.castText})) {
        if (!String(movie[key] || '').trim() && value) movie[key] = value;
      }
      return complete();
    } catch (error) {
      if (batch?.blocked) batch.message = error.message;
      return false;
    }
  }
  function dbPanel(shell) {
    const main = el(shell, 'main', 'dbPanel');
    let items = snapshot?.items || [],
      match = shelfMatcher(rows),
      linked = items.map(r => ({ ...match(r), r, searchText: [r.title, r.doubanReview].join(' ').toLowerCase() }));
    let intro = el(main, 'section', 'dbIntro');
    let title = el(intro, 'div', 'dbHeading');
    const seal = el(title, 'a', 'dbSeal dbCloverLink');
    const homepage = 'https://movie.douban.com/';
    seal.href = homepage;
    seal.onclick = async event => {
      event.preventDefault();
      try { await openDouban(homepage); } catch (error) { alert(uiText(error.message)); }
    };
    seal.rel = 'noopener noreferrer';
    seal.setAttribute('aria-label', '豆瓣电影（在 Obsidian 中打开）');
    seal.title = '点击打开豆瓣';

    const group = el(title, 'div');
    el(group, 'small', '', 'DOUBAN  ·  COLLECTION');
    el(group, 'h2', '', '豆瓣影仓');
    el(
      group,
      'p',
      '',
      snapshot?.profile
        ? '最近同步  ' + (typeof snapshot.updated === 'string' ? snapshot.updated.slice(0, 10) : '日期未知')
        : '接入公开观影记录',
    );

    let toolbar = el(intro, 'div', 'dbTools');
    const profile = el(toolbar, 'input');
    profile.placeholder = '个人主页或公开 ID';
    profile.value = snapshot?.profile || '';
    profile.setAttribute('aria-label','豆瓣账号');
    const account = ib(toolbar,'edit','编辑豆瓣账号',()=>toggleAccount(profile.hidden),'dbAccount');
    function toggleAccount(open) {
      profile.hidden = !open;
      account.setAttribute('aria-expanded',String(open));
      intro.classList.toggle('accountOpen',open);
      if (open) profile.focus({preventScroll:true});
      else { profile.value = snapshot?.profile || ''; account.focus({preventScroll:true}); }
    }
    account.hidden = !snapshot?.profile;
    profile.hidden = !!snapshot?.profile;
    account.setAttribute('aria-expanded',String(!profile.hidden));
    intro.classList.toggle('accountOpen',!profile.hidden);
    profile.onkeydown = e => {
      if(e.isComposing) return;
      if(e.key==='Escape' && snapshot?.profile){e.stopPropagation();e.preventDefault();toggleAccount(false)}
      if(e.key==='Enter'){e.preventDefault();refresh.click()}
    };
    let failureTimer;
    function syncFailure(message) {
      clearTimeout(failureTimer);
      info.textContent = message;
      failureTimer = setTimeout(() => { info.textContent = ''; }, 3000);
    }
    const refresh = btn(
      toolbar,
      '同步预览',
      async () => {
        if (dbBusy) {
          syncController?.abort();
          return;
        }
        if (repairController) return syncFailure('请等待海报修复完成');
        clearTimeout(failureTimer);
        info.textContent = '';
        if (!request) {
          syncFailure('当前环境无法联网同步，请在 Obsidian 中操作');
          return;
        }
        let id;
        try { id = dbProfile(profile.value); }
        catch { syncFailure('请输入有效的豆瓣主页或公开 ID'); return; }
        profile.value = id;
        dbBusy = true;
        const controller = new AbortController();
        syncController = controller;
        profile.disabled = account.disabled = true;
        refresh.textContent = '停止同步';
        const cancelled = () => controller.signal.aborted || !main.isConnected;
        try {
          const fresh = await Promise.race([fetchShelf(
            id,
            url => request(url, controller.signal),
            t => { if (!cancelled()) info.textContent = t; },
            cancelled,
          ), new Promise((_, reject) => controller.signal.addEventListener('abort',
            () => reject(Error('已停止同步')), {once:true}))]);
          if (cancelled()) return;
          const cachedPosters = new Map();
          for (const row of snapshot?.items || []) {
            if (row.poster?.startsWith('data:image/')) cachedPosters.set(String(row.douban), row);
          }
          for (const item of fresh.items) {
            item.posterSource = item.poster;
            const cached = cachedPosters.get(String(item.douban));
            if (cached) {
              item.poster = cached.poster;
              item.posterFile = cached.posterFile;
              item.posterSize = cached.posterSize;
              item.posterMtime = cached.posterMtime;
              item.posterSource ||= cached.posterSource;
            }
          }
          cachedPosters.clear();
          const posterResult = prefs.posterAutoCache !== false
            ? await cacheShelfPosters(fresh, false, t => { if (!cancelled()) info.textContent = t; }, cancelled, controller.signal) : '';
          if (cancelled()) throw Error('已停止同步');
          refresh.disabled = true;
          refresh.textContent = '保存中…';
          await persistSnapshot(fresh);
          snapshot = fresh;
          dbSelected.clear();
          dbSearch = '';
          dbTab = '全部';
          draw();
          toast('已更新预览' + (posterResult ? ' · ' + posterResult : ''));
        } catch (e) {
          syncFailure(e.message || '同步失败，请稍后再试');
        } finally {
          controller.abort();
          dbBusy = false;
          profile.disabled = account.disabled = false;
          const currentButton = root.querySelector('.dbPanel .dbTools .gold');
          if (currentButton) currentButton.disabled = false;
          refresh.disabled = false;
          refresh.textContent = '同步预览';
          syncController = null;
        }
      },
      'gold',
    );
    refresh.disabled = dbBusy;
    let info = el(toolbar, 'div', 'dbHelp');
    info.setAttribute('role','status');
    let stats = el(main, 'div', 'dbStats');
    for (let [label, filter] of [
      ['看过', (v) => v.status === '看过'],
      ['在看', (v) => v.status === '在看'],
      ['想看', (v) => v.status === '想看'],
      ['短评', (v) => !!v.doubanReview],
    ]) {
      let b = btn(stats, '', () => {
        dbTab = label;
        dbSearch = '';
        search.value = '';
        list();
      });
      b.dataset.filter = label;
      el(b, 'span', '', label);
      el(b, 'b', '', counter(items.filter(filter).length));
    }
    const bar = el(main, 'div', 'dbTabs');
    const ribbon = el(bar, 'div', 'dbRibbon');
    ribbon.setAttribute('role', 'group');
    ribbon.setAttribute('aria-label', '入库状态');
    for (const name of ['全部', '未入库', '待核对', '已关联']) {
      const tab = btn(ribbon, name, () => {
        dbTab = name;
        list();
      });
      tab.dataset.name = name;
      el(tab, 'b', '', linked.filter(item => name === '全部' || item.kind === name).length);
    }
    const find = el(bar, 'label', 'dbFind');
    icon(find, 'search');
    const search = el(find, 'input');
    search.setAttribute('aria-label', '搜片名或豆瓣短评');
    search.type = 'search';
    search.placeholder = '搜片名或豆瓣短评';
    search.value = dbSearch;
    let frame;
    search.oninput = () => {
      dbSearch = search.value;
      if (!frame) frame = requestAnimationFrame(() => { if (main.isConnected) list(); });
    };
    const batch = el(main, 'div', 'dbBatch'),
      grid = el(main, 'div', 'dbResults');
    const posters = new WeakMap();
    const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        const record = posters.get(target);
        if (!record || !target.isConnected) continue;
        if (isIntersecting && !target.childElementCount) {
          const image = photo(target, record.url, record.title);
          if (image) image.decoding = 'async';
        } else if (!isIntersecting && target.firstElementChild?.tagName === 'IMG') {
          const img = target.firstElementChild;
          img.onerror = null;
          img.removeAttribute('src');
          img.remove();
        }
      }
    }, {rootMargin:'420px 0px'}) : null;
    releaseShelf = () => {
      observer?.disconnect();
      cancelAnimationFrame(frame);
      releaseShelf = () => {};
    };
    function list() {
      cancelAnimationFrame(frame);
      frame = 0;
      observer?.disconnect();
      grid.replaceChildren();
      batch.replaceChildren();
      for (const tab of ribbon.children) {
        const active = tab.dataset.name === dbTab;
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-pressed', String(active));
      }
      for (let b of stats.children) b.classList.toggle('active', b.dataset.filter === dbTab);
      const needle = dbSearch.trim().toLowerCase();
      let visible = linked.filter(
        ({ r, kind, searchText }) =>
          (dbTab === '全部' ||
            dbTab === kind ||
            dbTab === r.status ||
            (dbTab === '短评' && r.doubanReview)) &&
          searchText.includes(needle),
      );
      let enabled = visible.filter((y) => y.kind !== '待核对');
      const checkboxes = new Map();
      function updateSelection() {
        for (const [id, box] of checkboxes) box.checked = dbSelected.has(id);
        selectionSummary();
      }
      const selectActions = el(batch, 'div', 'dbSelectionActions');
      const selectAll = btn(selectActions, '全部勾选', () => {
        for (const { r } of enabled) dbSelected.add(r.douban);
        updateSelection();
      });
      const clear = btn(selectActions, '取消勾选', () => {
        dbSelected.clear();
        updateSelection();
      });
      const summary = el(batch, 'div', 'dbSelectionSummary');
      summary.setAttribute('aria-live', 'polite');
      const run = btn(batch, '检查并导入', () => {
        const checked = linked.filter(y => dbSelected.has(y.r.douban) && y.kind !== '待核对');
        if (dbBusy) return syncFailure('请先完成或停止同步');
        if (!checked.length || busy) return;
        const fresh = checked.filter(y => !y.local).length;
        const update = checked.length - fresh;
        let importRunning = false;
        const review = dialog('导入我的片库', () => !busy && !importRunning);
        review.classList.add('dbImportReview');
        el(review, 'p', 'dbImportTotals', '新增 ' + fresh + ' 部 · 更新豆瓣资料 ' + update + ' 部');
        el(review, 'p', 'dbImportHint', '更新豆瓣资料并补齐空白简介、导演／编剧和主演，已有内容、本地观影记录与个人评分会保留。');
        const films = el(review, 'div', 'dbImportFilms');
        for (const entry of checked) {
          const line = el(films, 'div');
          el(line, 'strong', '', dbTitle(entry.r.title));
          el(line, 'small', '', entry.local ? '更新资料' : '新增影片');
        }
        const error = el(review, 'p', 'dbImportError');
        error.setAttribute('role', 'alert');
        const actions = el(review, 'div', 'dbImportActions');
        let importController;
        review.addEventListener('close', () => importController?.abort(), {once:true});
        const back = btn(actions, '返回选择', () => {
          if (importRunning) importController?.abort();
          else if (!busy) closePanel(review);
        });
        const apply = btn(actions, '确认导入', async () => {
          if (busy || importRunning) return;
          importRunning = true;
          importController = new AbortController();
          back.textContent = '停止导入';
          error.textContent = '';
          apply.disabled = true;
          let missingSummary = 0, processed = 0;
          try {
            const next = rows.slice();
            const batch = { blocked: false, signal: importController.signal };
            for (const { r, local } of checked) {
              apply.textContent = "导入中 " + (++processed) + "/" + checked.length;
              if (!review.isConnected || !review.open) return;
              if (batch.signal.aborted) throw Error('已停止导入');
              const movie = dbCombine(local, r, false);
              if (!await fillImportSummary(movie, r, batch)) missingSummary++;
              if (local) next[next.indexOf(local)] = movie;
              else next.push(movie);
            }
            if (!review.isConnected || !review.open) return;
            if (batch.signal.aborted) throw Error('已停止导入');
            importController.abort();
            back.disabled = true;
            apply.textContent = '保存中…';
            await commit(next, selected?.id, () => dbSelected.clear());
            if (batch.message) alert(uiText(batch.message));
            toast('已新增 ' + fresh + ' 部，更新豆瓣资料 ' + update + ' 部' + (missingSummary ? ' · ' + missingSummary + ' 部资料未补齐，可稍后重试' : ''));
          } catch (e) {
            error.textContent = e.message === '已停止导入' ? '已停止导入，保留勾选。' : '导入失败，请重试。' + e.message;
          } finally {
            importController.abort();
            importRunning = false;
            back.disabled = false;
            back.textContent = '返回选择';
            apply.disabled = false;
            apply.textContent = "确认导入";
          }
        }, 'gold');
      }, 'gold dbImport');
      function selectionSummary() {
        const checked = linked.filter(y => dbSelected.has(y.r.douban) && y.kind !== '待核对');
        const hidden = checked.length - enabled.reduce((n, y) => n + Number(dbSelected.has(y.r.douban)), 0);
        summary.replaceChildren();
        el(summary, 'span', '', '已选');
        el(summary, 'b', '', checked.length);
        el(summary, 'span', '', '部');
        summary.title = hidden ? '包含其他筛选中已勾选的 ' + hidden + ' 部影片' : '已勾选的影片数量';
        run.disabled = !checked.length;
        clear.disabled = !dbSelected.size;
        selectAll.disabled = !enabled.length || enabled.every(y => dbSelected.has(y.r.douban));
      }
      selectionSummary();
      if (!visible.length)
        el(
          grid,
          'p',
          '',
          items.length
            ? '没有符合条件的记录。'
            : '填写个人主页并点击「同步预览」，或使用资料管理导入表格。',
        );
      for (let entry of visible) {
        const { r, kind, local } = entry;
        let cell = el(grid, 'article', 'dbRow');
        cell.dataset.match = kind === '待核对' ? 'review' : local ? 'linked' : 'new';
        if (kind !== '待核对') {
          let c = el(cell, 'input');
          c.type = 'checkbox';
          c.title = '勾选影片后导入我的片库';
          checkboxes.set(r.douban, c);
          c.checked = dbSelected.has(r.douban);
          c.setAttribute('aria-label', '选择 ' + dbTitle(r.title));
          c.onchange = () => {
            if (c.checked) dbSelected.add(r.douban);
            else dbSelected.delete(r.douban);
            selectionSummary();
          };
        } else {
          const review = el(cell, 'span', 'dbQuestion');
          icon(review, 'search');
          review.setAttribute('aria-label', '需手动核对');
        }
        let b = btn(cell, '', () => inspect(entry), 'dbOpen');
        let cover = el(b, 'div', 'dbCover');
        if (observer) {
          posters.set(cover, {url:r.poster || local?.poster, title:dbTitle(r.title)});
          observer.observe(cover);
        } else photo(cover, r.poster || local?.poster, dbTitle(r.title));
        let body = el(b, 'div', 'dbBody');
        el(body, 'strong', '', dbTitle(r.title));
        const mark = el(body, 'em', '', [r.status, r.marked].filter(Boolean).join('  ·  '));
        if (r.stars) el(mark, 'span', 'dbStars', '⭐️'.repeat(r.stars));
        if (r.doubanReview) el(body, 'p', '', r.doubanReview).classList.add('agUserText');
        el(b, 'span', 'dbBadge', kind);
      }
    }
    function inspect({ r, local, kind }) {
      if (dbBusy) return syncFailure('请先完成或停止同步');
      let saving = false;
      let d = dialog('核对豆瓣记录', () => !saving);
      d.classList.add('compare');
      const hero = el(d, 'div', 'dbCompareHero');
      photo(el(hero, 'div', 'dbComparePoster'), r.poster || local?.poster, dbTitle(r.title));
      const info = el(hero, 'div', 'dbCompareInfo');
      el(info, 'small', '', '豆瓣记录');
      el(info, 'h3', '', r.title);
      el(info, 'p', 'dbCompareMeta', [r.status, r.marked].filter(Boolean).join(' · '));
      if (r.stars) el(info, 'div', 'dbCompareStars', '⭐️'.repeat(r.stars));
      btn(info, '查看豆瓣条目 ↗', () =>
        openDouban('https://movie.douban.com/subject/' + r.douban + '/'), 'dbCompareLink');
      if (r.doubanReview) el(d, 'blockquote', 'dbCompareReview', r.doubanReview);
      const target = el(d, 'section', 'dbCompareTarget');
      let label = el(target, 'label', '', '关联到片库');
      let picker = el(label, 'select', 'dbLinkSelect');
      el(picker, 'option', '', '作为独立作品新增').value = '';
      for (let y of rows.filter((x) => !x.douban || x === local))
        el(picker, 'option', '', y.title + '  ·  ' + (datesOf(y)[0] || y.status)).value = y.id;
      picker.value = local?.id || '';
      picker.disabled = kind === '已关联';
      const summary = el(target, 'div', 'dbDiff');
      const alt = el(target, 'label', 'adopt');
      let adopt = el(alt, 'input');
      adopt.type = 'checkbox';
      el(alt, 'span', '', '采用豆瓣的状态、非空评分和看过标记日');
      const update = () => {
        let prev = rows.find((y) => y.id === picker.value);
        summary.replaceChildren();
        if (prev) {
          el(summary, 'small', '', '片库记录');
          el(summary, 'strong', '', prev.title).classList.add('agUserText');
          el(summary, 'p', '', [prev.status, datesOf(prev).map(formatDate).join('、'), '⭐️'.repeat(prev.stars || 0)].filter(Boolean).join(' · '));
          el(summary, 'small', '', '更新豆瓣资料，并补充缺失的海报');
        } else el(summary, 'small', '', '作为新影片入库，使用豆瓣评分及观影日期');
        alt.hidden = !prev;
        adopt.checked = false;
      };
      picker.onchange = update;
      update();
      const foot = el(d, 'div', 'dbCompareActions');

      const accept = btn(
        foot,
        '确认入库',
        async () => {
          let prev = rows.find((y) => y.id === picker.value),
            next = dbCombine(prev, r, adopt.checked);
          if (
            prev &&
            adopt.checked &&
            r.date && !datesOf(prev).includes(r.date) &&
            !confirm(uiText('将 ' + r.date + ' 加入本地观影记录？'))
          ) return;
          if (saving || busy) return;
          saving = true;
          accept.disabled = picker.disabled = adopt.disabled = true;
          accept.textContent = '补全中…';
          const task = new AbortController();
          const batch = {signal:task.signal};
          try {
            const complete = await fillImportSummary(next, r, batch);
            if (!d.open || !d.isConnected) return;
            accept.textContent = '保存中…';
            await commit(
              prev ? rows.map(y => y === prev ? next : y) : [...rows, next],
              selected?.id || next.id,
              () => dbSelected.delete(r.douban),
            );
            if (batch.message) alert(uiText(batch.message));
            toast('已保存《' + next.title + '》' + (complete ? '' : ' · 部分资料可稍后补齐'));
          } finally {
            task.abort();
            saving = false;
            accept.disabled = adopt.disabled = false;
            picker.disabled = kind === '已关联';
            accept.textContent = '确认入库';
          }
        },
        'gold',
      );
    }
    list();
  }

  root.classList.add('ag');
  const uiLanguage = localStorage.getItem(filmLanguageKey) || 'zh-CN';
  const uiText = value => uiLanguage === 'en' ? localizeLabel(value) : value;
  let rows = initial.map(orderedFilm),
    selected = rows.find((x) => x.id === savedUi.selectedId) || rows[0],
    month = /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(savedUi.month) ? savedUi.month : datesOf(selected || {})[0]?.slice(0, 7) || today().slice(0, 7),
    day = typeof savedUi.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(savedUi.day) ? savedUi.day : '',
    mode = ['海报','列表','日历'].includes(savedUi.mode) ? savedUi.mode : '海报',
    status = ['全部','看过','在看','想看','收藏','未分类'].includes(savedUi.status) ? savedUi.status : '全部',
    query = typeof savedUi.query === 'string' ? savedUi.query : '',
    drag,
    busy = false;
  function btn(p, v, fn, c = '') {
    let b = el(p, 'button', c, v);
    b.onclick = async () => {
      try {
        if (!b.closest('.soundEditor') && !b.matches('.screen,.pickFrame,.frames button,.close,.dateDial,.filmMark,.favor'))
          playFx(b.matches('.pass,.moreInfo,.counts button') ? 'paper' : 'latch', 0.8);
        await fn();
      } catch (e) {
        alert(uiText(e.message));
      }
    };
    return b;
  }
  function photo(p, url, label = '') {
    function missing() {
      if (!label) return;
      p.classList.add('unprinted');
      const face = p.querySelector(':scope > .posterTiltFace') || p;
      if (face.querySelector(':scope > .letterpress')) return;
      let panel = el(face, 'div', 'letterpress');
      panel.style.setProperty('--paper-tone', colorFor(label));
      el(panel, 'b', '', Array.from(label)[0] || '影');
      el(panel, 'i', '', label);
    }
    if (!/^(data:image\/(jpeg|png|webp|gif);base64,|https:\/\/[\w.-]+\.doubanio\.com\/)/i.test(url)) {
      missing();
      return;
    }
    let i = el(p, 'img');
    i.referrerPolicy = 'no-referrer';
    i.alt = '';
    i.onerror = () => {
      i.remove();
      missing();
    };
    if (url.startsWith('https:') && !p.classList.contains('heroPortrait')) i.loading = 'lazy';
    i.src = url;
    return i;
  }
  async function commit(next, id, onSaved) {
    if (busy) throw Error('正在保存');
    const panel = settingsDialog?.open ? settingsDialog : root.querySelector('dialog[open]');
    busy = true;
    try {
      await save(next, prefs);
      if (panel?.open) await closePanel(panel);
      rows = next;
      onSaved?.();
      selected = rows.find((x) => x.id === id) || rows[0];
      if (selected && !datesOf(selected).includes(activeDay)) activeDay = datesOf(selected)[0] || '';
      draw();
    } finally {
      busy = false;
    }
  }
  function closePanel(d) {
    if (d.open) d.close();
    return Promise.resolve();
  }
  let settingsHost, settingsDialog;
  function dialog(title, canDismiss = () => true) {
    const d = el(settingsHost || root, 'dialog');
    if (settingsHost) {
      const events = new AbortController();
      translatePanel(d,localStorage.getItem(prefsLanguageKey) || 'en',events.signal);
      d.addEventListener('close',()=>events.abort(),{once:true});
    }
    if (settingsHost) settingsDialog = d;
    const dismiss = () => {
      if (d.open && canDismiss()) return closePanel(d);
    };
    d.setAttribute('aria-label', title);
    function outside(event) {
      if (event.target !== d) return false;
      const box = d.getBoundingClientRect();
      return event.clientX < box.left || event.clientX >= box.right ||
        event.clientY < box.top || event.clientY >= box.bottom;
    }
    let backdropStart = false;
    d.addEventListener('pointerdown', event => {
      backdropStart = event.button === 0 && event.isPrimary && outside(event);
    });
    d.addEventListener('pointercancel', () => { backdropStart = false; });
    d.addEventListener('click', event => {
      const shouldClose = backdropStart && outside(event);
      backdropStart = false;
      if (shouldClose) dismiss();
    });
    d.addEventListener('cancel', event => {
      event.preventDefault();
      dismiss();
    });
    d.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !event.isComposing && !d.querySelector(':popover-open')) {
        event.stopPropagation();
        event.preventDefault();
        dismiss();
      }
    });
    el(d, 'h2', '', title);
    d.onclose = () => d.remove();
    d.showModal();
    return d;
  }
  let activeDay = selected && datesOf(selected).includes(savedUi.activeDay) ? savedUi.activeDay : selected ? datesOf(selected)[0] || '' : '',
    returnState = null,
    filterTag = typeof savedUi.filterTag === 'string' ? savedUi.filterTag : '',
    ordering = ['手动排序','最近观看','评分最高','按片名'].includes(savedUi.ordering) ? savedUi.ordering : '手动排序';

  const viewingFocus = new Map();
  function currentViewing(row) {
    const days = datesOf(row);
    const date = row.id === selected?.id ? activeDay : viewingFocus.get(row.id);
    return days.includes(date) ? date : days[0] || '';
  }
  function selectViewing(row, value) {
    if (!datesOf(row).includes(value)) return;
    viewingFocus.set(row.id, value);
    if (row.id !== selected?.id || activeDay === value) return;
    activeDay = value;
    if (page === '放映厅') month = value.slice(0, 7);
    for (const tile of root.querySelectorAll('.screen[data-viewing]'))
      tile.classList.toggle('currentFilm', tile.dataset.viewing === value && tile.dataset.filmId === String(row.id));
    for (const group of root.querySelectorAll('.groupday[data-viewing]'))
      group.classList.toggle('chosen', group.dataset.viewing === value);
    const current = root.querySelector('.screen.currentFilm');
    if (current) current.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const details = root.querySelector('.activeViewing');
    if (details) details.textContent = formatDate(value) + '  ' + viewingLabel(row, value);
    scheduleUiSave();
  }
  function datesOf(row) {
    return viewingDays(row).reverse();
  }
  function events() {
    return rows
      .flatMap((row) => datesOf(row).map((date) => ({ row, date })))
      .sort((a, b) => b.date.localeCompare(a.date));
  }
  function validDate(date) {
    return (
      typeof date === 'string' &&
      /^[1-9]\d{3}-\d\d-\d\d$/.test(date) &&
      Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().slice(0, 10) === date
    );
  }
  function toast(message, duration = 2800) {
    root.querySelector('.agtoast')?.remove();
    let t = el(root, 'div', 'agtoast', message);
    t.role = 'status';
    setTimeout(() => t.remove(), duration);
    return t;
  }
  function updateMonth(shift) {
    let [yr, m] = month.split('-').map(Number);
    month = new Date(Date.UTC(yr, m - 1 + shift, 1)).toISOString().slice(0, 7);
  }
  function feature(row, date = currentViewing(row)) {
    if (page !== '放映厅')
      returnState = { page, month, day, mode, status, query, filterTag, ordering, top: root.scrollTop };
    activeDay = date;
    viewingFocus.set(row.id, date);
    page = '放映厅';
    day = query = filterTag = '';
    status = '全部';
    selected = row;
    if (date) month = date.slice(0, 7);
    draw();
    root.scrollTop = 0;
    root.focus({ preventScroll: true });
  }
  function back() {
    if (!returnState) return;
    let top = returnState.top;
    ({ page, month, day, mode, status, query, filterTag, ordering } = returnState);
    returnState = null;
    draw();
    root.scrollTop = top;
  }
  function viewDay(date) {
    month = date.slice(0, 7);
    day = date;
    query = filterTag = '';
    status = '全部';
    mode = '日历';
    page = '观影日历';
    draw();
    root.scrollTop = 0;
  }
  function chooseFrame(dir) {
    let n = rows.indexOf(selected);
    feature(rows[(n + dir + rows.length) % rows.length]);
  }
  function framePicker(row, ticket = null) {
    const d = dialog('换一帧');
    d.classList.add('framePicker');
    let hero = el(d, 'div', 'frameHero');
    const picture = el(hero, 'div', 'projected');
    el(hero, 'strong', '', row.title).classList.add('agUserText');
    let hint = el(d, 'p', 'frameHint', '正在读取观影笔记中的剧照…');
    const tray = el(d, 'div', 'choices'),
      action = el(d, 'div', 'ops frameConsole');
    const consoleMark = el(action, 'div', 'frameConsoleMark');
    consoleMark.setAttribute('aria-hidden', 'true');
    el(consoleMark, 'span', '', '35');
    el(consoleMark, 'small', '', 'FRAME SELECT');
    const controls = el(action, 'div', 'frameControls');
    function frameAction(button, symbol, caption) {
      button.classList.add('frameAction');
      button.setAttribute('aria-label', button.textContent);
      const label = button.textContent;
      button.textContent = '';
      const print = el(button, 'span', 'frameActionPrint');
      el(print, 'span', 'frameActionLabel', label);
      const code = el(print, 'small', '', caption);
      code.setAttribute('aria-hidden', 'true');
      icon(button, symbol);
      return button;
    }
    const cards = new Map();
    let chosen = ticket ? ticket.source : row.wide;
    function preview(src) {
      chosen = src;
      picture.replaceChildren();
      photo(picture, src || row.poster);
      for (let [url, b] of cards) b.setAttribute('aria-pressed', String(src === url));
      apply.disabled = !chosen || (!ticket && chosen === row.wide);
    }
    const local = el(action, 'input');
    local.type = 'file';
    local.accept = 'image/jpeg,image/png,image/webp';
    local.hidden = true;
    frameAction(btn(controls, '从电脑选择', () => local.click(), 'frameImport'), 'frameImport', 'LOCAL FRAME');
    const restore = btn(controls, '恢复海报卡片', async () => {
      await commit(rows.map(y => y === row ? { ...y, wide: '', originalWide: y.originalWide || y.wide } : y), row.id);
      toast('已恢复海报卡片');
    }, 'frameRestore');
    frameAction(restore, 'frameRestore', 'POSTER CARD');
    restore.disabled = !row.wide;
    if (ticket) restore.remove();
    const apply = btn(
      controls,
      ticket ? '用于票根' : '设为主画面',
      async () => {
        if (!chosen) return;
        if (ticket) {
          const image = await ticketPoster(chosen);
          if (!image) throw Error('画面读取失败，请重新选择');
          if (d.open) {
            ticket.use(chosen, image);
            await closePanel(d);
          }
          return;
        }
        const changed = { ...row, wide: chosen, originalWide: row.originalWide || row.wide };
        await commit(
          rows.map((y) => (y === row ? changed : y)),
          row.id,
        );
        toast('已更换《' + row.title + '》的主画面');
      },
      'gold frameApply',
    );
    frameAction(apply, 'frameApply', ticket ? 'TICKET FRAME' : 'MAIN FRAME');
    function add(src, label, select = false) {
      if (!src) return;
      if (cards.has(src)) {
        if (select) preview(src);
        return;
      }
      let b = btn(tray, '', () => preview(src));
      b.title = label;
      b.setAttribute('aria-label', label);
      if (!photo(b, src)) {
        b.remove();
        return;
      }
      b.setAttribute('aria-pressed', String(src === chosen));
      cards.set(src, b);
      if (select) {
        preview(src);
        b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
    if (ticket) add(chosen, '当前票根');
    add(row.wide, '当前主画面');
    add(row.originalWide, '初始主画面');
    preview(chosen);
    local.onchange = async () => {
      let file = local.files[0];
      if (!file) return;
      if (file.size > 8 * 1024 * 1024 || !/^image\/(webp|png|jpeg)$/.test(file.type)) {
        hint.textContent = '请选用 8 MB 以内的 JPG、PNG 或 WebP 图片。';
        return;
      }
      try {
        let source = await imageData(file);
        if (!(await landscape(source))) throw Error();
        add(source, '新上传', true);
        hint.textContent = ticket ? '点击「用于票根」后，可拖动取景。' : '预览已更新，点击「设为主画面」保存。';
      } catch {
        hint.textContent = ticket ? '请选择可正常打开的图片。' : '请选择可正常打开的横版图片。';
      }
    };
    tray.onwheel = (e) => {
      if (e.deltaY && tray.scrollWidth > tray.clientWidth) {
        tray.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    };
    async function landscape(src) {
      const pic = new Image();
      pic.src = src;
      await pic.decode();
      return ticket || pic.naturalWidth >= pic.naturalHeight * 1.25;
    }
    async function load() {
      let sources = stills ? await stills(row) : [];
      let cursor = 0;
      async function run() {
        while (d.open && cursor < sources.length) {
          const index = cursor++;
          try {
            const src = await sources[index]();
            if (!d.open) return;
            if (!cards.has(src) && (await landscape(src))) add(src, '剧照 ' + (index + 1));
          } catch {
            /* A missing attachment must not interrupt the rest of the tray. */
          }
        }
      }
      await Promise.all([run(), run(), run()]);
      if (d.open)
        hint.textContent =
          cards.size > 1
            ? cards.size + ' 张画面 · 滚轮横向浏览，点选预览。'
            : ticket ? '可从电脑选择图片，应用后拖动取景。' : '还没有其他剧照，可从电脑选择一张横版图片。';
    }
    load().catch(() => {
      hint.textContent = '无法加载本地剧照，可从电脑选择图片。';
    });
  }
  root.tabIndex = 0;
  root.onkeydown = (e) => {
    if (
      e.isComposing ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      root.querySelector('dialog[open]') ||
      e.target.matches('input,textarea,select')
    )
      return;
    if (page !== '放映厅' || !selected) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      chooseFrame(e.key === 'ArrowLeft' ? -1 : 1);
    }
  };
  async function ticketPoster(url) {
    if (!/^(data:image\/(jpeg|png|webp|gif);base64,|https:\/\/[\w.-]+\.doubanio\.com\/)/i.test(url)) return;
    const image = new Image();
    image.referrerPolicy = 'no-referrer';
    let objectUrl;
    try {
      if (url.startsWith('https:')) {
        if (typeof require === 'function') {
          const response = await require('obsidian').requestUrl({
            url, headers: { Referer: 'https://movie.douban.com/' },
          });
          objectUrl = URL.createObjectURL(new Blob([response.arrayBuffer]));
        } else image.crossOrigin = 'anonymous';
      }
      image.src = objectUrl || url;
      await image.decode();
      return image;
    } catch {
      return null;
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }
  }

  async function ticketPicker(row, index, times, initialDay, onDay) {
    const panel = dialog('下载票根');
    panel.classList.add('ticketPicker');
    const choices = el(panel, 'div', 'ticketChoices');
    const canvas = el(panel, 'canvas', 'ticketProof');
    const tools = el(panel, 'div', 'proofTools');
    const footer = el(panel, 'div', 'ticketFooter');
    const palettes = el(footer, 'div', 'filmPalettes');
    palettes.setAttribute('role', 'group');
    palettes.setAttribute('aria-label', '银幕胶片配色');
    let palette = 0;
    for (const [i, name] of ['祖母绿', '暖棕', '暮蓝'].entries()) {
      const swatch = btn(palettes, '', () => { palette = i; render(); }, 'filmPalette');
      swatch.title = name;
      swatch.setAttribute('aria-label', name);
    }
    let style = 0, date = initialDay, poster, frame, source = row.wide || '', pointer, raf;
    const crop = { x: 0, y: 0, zoom: 1 };
    btn(tools, '换一帧', () => framePicker(row, {
      source,
      use(url, image) {
        source = url;
        frame = image;
        resetCrop();
      },
    }), 'proofPick');
    const guide = el(tools, 'span', '', '拖动画面取景');
    const zoom = el(tools, 'input');
    zoom.type = 'range';
    zoom.min = 1;
    zoom.max = 3;
    zoom.step = .01;
    zoom.value = 1;
    zoom.setAttribute('aria-label', '取景缩放');
    zoom.oninput = () => {
      const ratio = Number(zoom.value) / crop.zoom;
      crop.x *= ratio;
      crop.y *= ratio;
      crop.zoom = Number(zoom.value);
      render();
    };
    function resetCrop() {
      crop.x = crop.y = 0;
      crop.zoom = 1;
      zoom.value = 1;
      render();
    }
    btn(tools, '复位', resetCrop);
    function point(e) {
      const box = canvas.getBoundingClientRect();
      return { x: (e.clientX - box.left) * 1500 / box.width, y: (e.clientY - box.top) * 750 / box.height };
    }
    function inside(p) {
      return style === 2 && (frame || poster) && p.x >= filmWindow.x &&
        p.x < filmWindow.x + filmWindow.w && p.y >= filmWindow.y && p.y < filmWindow.y + filmWindow.h;
    }
    canvas.onpointerdown = e => {
      const p = point(e);
      if (!e.isPrimary || e.button !== 0 || !inside(p)) return;
      canvas.setPointerCapture(e.pointerId);
      pointer = { id: e.pointerId, x: p.x - crop.x, y: p.y - crop.y };
      canvas.style.cursor = 'grabbing';
    };
    canvas.onpointermove = e => {
      const p = point(e);
      if (!pointer) {
        canvas.style.cursor = inside(p) ? 'grab' : '';
        return;
      }
      if (pointer.id !== e.pointerId) return;
      crop.x = p.x - pointer.x;
      crop.y = p.y - pointer.y;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (panel.open) render();
      });
    };
    canvas.onlostpointercapture = () => {
      pointer = null;
      canvas.style.cursor = '';
    };
    const styles = ['暖金首映', '复古纸票', '银幕胶片'];
    function render() {
      for (const [i, button] of Array.from(choices.children).entries())
        button.setAttribute('aria-pressed', String(i === style));
      canvas.setAttribute('aria-label', row.title + ' · ' + styles[style]);
      tools.hidden = style !== 2;
      palettes.hidden = style !== 2;
      for (const [i, swatch] of Array.from(palettes.children).entries())
        swatch.setAttribute('aria-pressed', String(i === palette));
      zoom.disabled = !(frame || poster);
      guide.textContent = zoom.disabled ? '选择图片后可拖动取景' : '拖动画面取景';
      canvas.style.touchAction = style === 2 && !zoom.disabled ? 'none' : 'auto';
      paintProof(canvas, 1);
    }
    function paintProof(target, scale) {
      printTicket(target, row, index, date, style, style === 2 ? frame || poster : poster, style === 2 ? crop : null, scale, palette, uiLanguage);
    }
    styles.forEach((name, i) => btn(choices, name, () => {
      style = i;
      render();
    }));
    if (times.length > 1) {
      const select = el(footer, 'select');
      select.setAttribute('aria-label', '观影日期');
      for (const day of times) el(select, 'option', '', formatDate(day) + ' · ' + viewingLabel(row, day)).value = day;
      select.value = date;
      select.onchange = () => {
        date = select.value;
        onDay(date);
        render();
      };
    }
    const save = btn(footer, '下载 PNG', async () => {
      const name = [row.title, date, styles[style]].filter(Boolean).join('-')
        .replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 155) + '.png';
      save.disabled = true;
      try {
        const output = document.createElement('canvas');
        paintProof(output, 2);
        const blob = await new Promise(resolve => output.toBlob(resolve, 'image/png'));
        if (!blob) throw Error('票根生成失败，请重试');
        const link = document.createElement('a');
        link.download = name;
        link.href = URL.createObjectURL(blob);
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      } finally {
        save.disabled = false;
      }
    }, 'gold');
    save.disabled = true;
    save.textContent = '正在制票…';
    render();
    const [cover, wide] = await Promise.all([ticketPoster(row.poster), ticketPoster(row.wide)]);
    if (!panel.open) return;
    poster = cover;
    if (!frame) frame = wide;
    render();
    save.textContent = '下载 PNG';
    save.disabled = false;
  }

  function stub(row) {
    const d = dialog('观影票根');
    d.classList.add('stub');
    const times = datesOf(row),
      index = String(rows.indexOf(row) + 1).padStart(3, '0');
    const face = el(d, 'div', 'face');
    const cover = el(face, 'div', 'passcover', '');
    photo(cover, row.poster, row.title);
    const info = el(face, 'div', 'passinfo');
    el(info, 'small', '', 'AFTERGLOW    /    ' + index);
    el(info, 'h2', '', row.title).classList.add('agUserText');
    el(info, 'div', 'passmeta', [times.length > 1 ? '看过 ' + times.length + ' 次' : row.status, row.count, row.tags].filter(Boolean).join('   ·   '));
    if (row.stars) el(info, 'div', 'rating', '⭐️'.repeat(row.stars));
    if (row.director) el(info, 'p', '', '导演 / 编剧   ' + labels(row.director));
    if (row.cast) el(info, 'p', '', '主演   ' + labels(row.cast));
    const torn = el(d, 'div', 'torn');
    let chosenDay = currentViewing(row);
    el(torn, 'b', '', times.length ? '观影日期' : '尚无观影日期');
    const jump = () => closePanel(d).then(() => viewDay(chosenDay));
    let pick;
    if (times.length) {
      pick = el(torn, 'select', 'watchSelect');
      pick.setAttribute('aria-label', '选择观影场次');
      for (const value of times)
        el(pick, 'option', '', formatDate(value) + ' · ' + viewingLabel(row, value)).value = value;
      pick.value = chosenDay;
      pick.onchange = () => {
        chosenDay = pick.value;
        selectViewing(row, chosenDay);
      };
      const calendarButton = btn(torn, '', jump, 'watchJump');
      calendarButton.title = '在日历中查看';
      calendarButton.setAttribute('aria-label', '在日历中查看');
      icon(calendarButton, 'calendar');
    }
    el(torn, 'span', 'barcode');
    const body = el(d, 'div', 'passbody');
    for (let [label, value] of [
      ['我的短评', row.review],
      ['豆瓣短评', row.doubanReview],
      ['剧情简介', row.summary],
    ]) {
      if (value) {
        el(body, 'small', '', label);
        el(body, 'p', '', value);
      }
    }
    const ops = el(body, 'div', 'ops');
    if (note) {
      const noteButton = btn(ops, '观影随笔', async () => {
        await closePanel(d);
        await note(row);
      }, 'noteButton');
      const mark = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      mark.setAttribute('viewBox', '0 0 24 24');
      mark.setAttribute('aria-hidden', 'true');
      mark.innerHTML = '<path d="M6 3.5h10l3 3V20.5H6zM15.5 3.5v3.5H19M9 11h7M9 14.5h7M9 18h5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>';
      noteButton.prepend(mark);
    }
    if (row.douban && /^\d+$/.test(row.douban))
      btn(ops, '豆瓣 ↗', () =>
        openDouban('https://movie.douban.com/subject/' + row.douban + '/'),
      );
    const download = btn(ops, '下载票根', () => ticketPicker(row, index, times, chosenDay, value => {
      chosenDay = value;
      pick.value = value;
      selectViewing(row, value);
    }), 'ticketExport');
    const downloadIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    downloadIcon.setAttribute('viewBox', '0 0 24 24');
    downloadIcon.setAttribute('aria-hidden', 'true');
    downloadIcon.innerHTML = '<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>';
    download.prepend(downloadIcon);
  }
  function edit(x) {
    const returnPage = page,
      originTop = root.scrollTop,
      colors = { ...prefs.colors };
    let changed = false;
    const canDiscard = () => !changed || confirm(uiText('放弃未保存的修改？'));
    let d = dialog(x ? '编辑记录' : '添加影片', canDiscard),
      z = x ? { ...x } : { id: crypto.randomUUID(), status: '想看' },
      fields = {};
    d.classList.add('editor', 'sheet');
    d.setAttribute('aria-label', '影片属性');
    const backdrop = el(d, 'div', 'sheetBackdrop');
    backdrop.setAttribute('aria-hidden', 'true');
    let body = el(d, 'div', 'formbody');
    function field(p, k, label, type = 'text') {
      let l = el(p, 'label', '', label),
        a = (fields[k] = el(l, type === 'area' ? 'textarea' : type === 'select' ? 'select' : 'input'));
      if (type === 'select') for (let v of ['想看', '在看', '看过', '未分类']) el(a, 'option', '', v);
      else if (type !== 'area') a.type = type;
      a.value = z[k] ?? '';
      return a;
    }
    let banner = el(body, 'div', 'pageCover');
    let top = el(body, 'div', 'formtop');
    let pic = el(top, 'div', 'formpic');
    let basics = el(top, 'div', 'formbasics');
    let title = field(basics, 'title', '片名');
    title.placeholder = '未命名影片';
    title.parentNode.classList.add('pageTitle');
    let inline = el(basics, 'div', 'formrow');
    let progress = field(inline, 'status', '状态', 'select');
    const watchLabel = el(inline, 'div', 'watchField', '观影日期');
    const needsDate = !datesOf(z).length;
    const finish = el(watchLabel, needsDate ? 'input' : 'button', needsDate ? 'firstWatchDate' : 'watchDates');
    finish.type = 'button';
    finish.setAttribute('aria-haspopup', 'dialog');
    finish.watchDays = new Set(datesOf(z));
    function displayViewing(date) {
      finish.value = date;
      finish.textContent = date ? formatDate(date) + ' · ' + viewingLabel(z, date) : '暂无记录';
      finish.setAttribute('aria-label', '观影日期 · ' + finish.textContent);
    }
    finish.disabled = !finish.watchDays.size;
    finish.selectViewing = value => {
      selectViewing(x, value);
      displayViewing(value);
    };
    displayViewing(currentViewing(x || z));
    if (needsDate) {
      finish.removeAttribute('aria-haspopup');
      delete finish.watchDays;
      finish.disabled = false;
      finish.type = 'date';
      finish.max = today();
      finish.value = '';
      finish.setAttribute('aria-label', '补充观影日期');
      finish.oninput = () => {
        if (finish.value) progress.value = '看过';
      };
    }
    let rating = el(basics, 'div', 'stars');
    let stars = z.stars || 0;
    function paint(n) {
      Array.from(rating.children).forEach((b, i) => b.classList.toggle('lit', i < n));
    }
    for (let i = 1; i <= 5; i++) {
      let s = btn(rating, '⭐️', () => {
        stars = stars === i ? 0 : i;
        paint(stars);
      });
      s.title = i + ' 星 · 再点清除';
      s.onmouseenter = () => paint(i);
    }
    paint(stars);
    rating.onmouseleave = () => paint(stars);
    let heart = btn(
      basics,
      '',
      () => {
        z.fav = !z.fav;
        heart.setAttribute('aria-pressed', String(z.fav));
        favoriteFeedback(heart, z.fav);
        heart.setAttribute('aria-label', z.fav ? '取消收藏' : '收藏');
      },
      'favor',
    );
    heart.setAttribute('aria-pressed', String(!!z.fav));
    heart.setAttribute('aria-label', z.fav ? '取消收藏' : '收藏');
    icon(heart, 'heart');
    const reference = el(body, 'div', 'lookup');
    const link = field(reference, 'douban', '豆瓣电影');
    link.placeholder = '粘贴条目链接或数字 ID';
    let loading = false;
    const lookup = btn(reference, '补全资料', async () => {
      const originalLink = link.value.trim();
      const id = originalLink
        .match(/^(?:https:\/\/movie\.douban\.com\/subject\/)?(\d+)(?:\/.*)?$/)?.[1];
      if (!id) throw Error('请粘贴豆瓣电影条目地址');
      if (!request) throw Error('离线预览无法读取豆瓣，请在插件内使用');
      if (loading) return;
      loading = true;
      lookup.disabled = true;
      lookup.textContent = '';
      lookup.setAttribute('aria-busy', 'true');
      lookup.title = '正在检索豆瓣…';
      lookupStatus.textContent = '正在检索豆瓣资料，请稍候…';
      lookupStatus.hidden = false;
      icon(lookup, 'search');
      try {
        const controller = new AbortController();
        const cancel = () => controller.abort();
        d.addEventListener('close', cancel, {once:true});
        let m;
        try { m = await readSubject(id, {signal:controller.signal}); }
        finally {
          d.removeEventListener('close', cancel);
          controller.abort();
        }
        if (!m || link.value.trim() !== originalLink) return;
        if (!d.open || !confirm(uiText('匹配到《' + (m.name || fields.title.value) + '》，只补齐空白字段？'))) return;
        link.value = id;
        fields.title.value ||= m.name || '';
        fields.summary.value ||= m.summary || '';
        getTags(m.genre);
        changed = true;
        if (!fields.cast.value.trim()) z.cast = m.castText;
        if (!fields.director.value.trim()) z.director = m.directorText;
        fields.cast.value ||= labels(z.cast);
        fields.director.value ||= labels(z.director);
        fields.cast.refreshChips?.(); fields.director.refreshChips?.(); refreshNote();
        if ((!z.poster || /^https:/.test(z.poster)) && /^https:\/\/[\w.-]+\.doubanio\.com\//.test(m.image)) {
          z.poster = m.image;
          try {
            let a = await request(m.image);
            const b = new Uint8Array(a.arrayBuffer);
            if (b.length < 3000000 && b[0] === 255) {
              let encoded;
              if (typeof Buffer !== 'undefined') encoded = Buffer.from(b.buffer, b.byteOffset, b.byteLength).toString('base64');
              else {
                let binary = '';
                for (let offset = 0; offset < b.length; offset += 16384)
                  binary += String.fromCharCode(...b.subarray(offset, offset + 16384));
                encoded = btoa(binary);
              }
              z.poster = 'data:image/jpeg;base64,' + encoded;
            }
          } catch {}
        }
        preview();
      } catch (error) {
        if (d.open) alert(uiText(error.message));
      } finally {
        loading = false;
        lookup.disabled = false;
        lookup.removeAttribute('aria-busy');
        lookup.title = '从豆瓣补全资料';
        lookupStatus.textContent = '';
        lookupStatus.hidden = true;
        lookup.textContent = '';
        icon(lookup, 'search');
      }
    });
    const lookupField = el(link.parentElement, 'div', 'lookupField');
    lookupField.append(link, lookup);
    const lookupStatus = el(link.parentElement.parentElement,'div','lookupStatus');
    lookupStatus.setAttribute('role','status');
    lookupStatus.setAttribute('aria-live','polite');
    lookupStatus.hidden = true;
    lookup.classList.add('lookupGraphic');
    lookup.title = '从豆瓣补全资料';
    lookup.setAttribute('aria-label', '补全资料');
    lookup.textContent = '';
    icon(lookup, 'search');
    const creditRow = el(basics, 'div', 'creditRow');
    creditRow.append(rating, heart);
    let prop = el(body, 'div', 'tagProp');
    el(prop, 'span', '', '标签');
    let getTags = tagEditor(prop, z, colors);
    function people(key, caption) {
      const hidden = field(body, key, caption);
      hidden.hidden = true;
      hidden.parentNode.classList.add('peopleRow');
      const host = el(hidden.parentNode, 'div', 'peopleField');
      const chips = el(host, 'div', 'peopleChips');
      const input = el(host, 'input', 'peopleInput');
      input.placeholder = '';
      input.setAttribute('aria-label', caption + '姓名');
      function render() {
        chips.replaceChildren();
        for (const name of [...new Set(hidden.value.split(/[、,，;；\n]+/).map(v => v.trim()).filter(Boolean))]) {
          const chip = btn(chips, name + ' ×', () => {
            hidden.value = hidden.value.split('、').filter(v => v !== name).join('、'); render();
          }, 'personChip');
          chip.setAttribute('aria-label', '移除' + name);
        }
      }
      function commit() {
        if (!input.value.trim()) return;
        const names = [...new Set((hidden.value + '、' + input.value).split(/[、,，;；\n]+/).map(v => v.trim()).filter(Boolean))];
        hidden.value = names.join('、'); input.value = ''; render();
      }
      hidden.refreshChips = render;
      input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.stopPropagation(); commit(); } };
      input.onblur = commit;
      render();
    }
    people('director', '导演 / 编剧'); fields.director.value = labels(z.director); fields.director.refreshChips();
    people('cast', '主演'); fields.cast.value = labels(z.cast); fields.cast.refreshChips();
    const notes = el(body, 'section', 'linkedNotes');
    el(notes, 'small', 'noteEyebrow', 'VIEWING JOURNAL');
    el(notes, 'h3', '', '观影笔记');
    const noteSlot = el(notes, 'div', 'noteSlot', '正在查找关联笔记…');
    let noteScan = 0;
    async function refreshNote() {
      const scan = ++noteScan;
      try {
        const found = await note?.({ ...z, title: fields.title.value, douban: fields.douban.value }, 'find');
        if (scan !== noteScan || !d.open) return;
        noteSlot.replaceChildren();
        if (found) {
          const open = btn(noteSlot, '', async () => { await note({ ...z, title: fields.title.value, douban: fields.douban.value }); await closePanel(d); }, 'linkedNoteCard');
          icon(open, 'edit'); el(open, 'strong', '', found.basename); el(open, 'small', '', found.path); el(open, 'span', '', '打开笔记 ↗');
        } else noteSlot.replaceChildren();
      } catch (error) { noteSlot.textContent = error.message; }
    }
    fields.title.addEventListener('change', refreshNote);
    fields.douban.addEventListener('change', refreshNote);
    refreshNote();
    const media = el(body, 'details', 'media');
    el(media, 'summary', '', '剧情简介与封面');
    field(media, 'summary', '简介', 'area');
    const url = el(media, 'input');
    url.placeholder = '替换为豆瓣海报地址（可选）';
    url.onchange = () => {
      if (/^https:\/\/[\w.-]+\.doubanio\.com\//.test(url.value.trim())) {
        z.poster = url.value.trim();
        preview();
      }
    };
    const files = el(media, 'div', 'formrow');
    let uploads = 0;
    for (let k of ['poster', 'wide']) {
      let l = el(files, 'label', '', k === 'poster' ? '上传海报' : '上传宽银幕剧照'),
        f = el(l, 'input');
      f.type = 'file';
      f.accept = 'image/jpeg,image/png,image/webp';
      if (k === 'poster') pic.onclick = () => f.click();
      f.onchange = () => {
        let file = f.files[0];
        if (!file) return;
        if (!/^image\/(jpeg|webp|png)$/.test(file.type) || file.size > 8 * 1024 * 1024) {
          alert(uiText('请选择 8 MB 以内的 JPG、PNG 或 WebP 图片'));
          return;
        }
        let r = new FileReader();
        uploads++;
        r.onload = () => {
          z[k] = r.result;
          preview();
        };
        r.onloadend = () => {
          uploads--;
        };
        r.readAsDataURL(file);
      };
    }
    body.insertBefore(media, notes);
    files.classList.add('uploadFields');
    pic.title = '点击更换海报';
    function preview() {
      banner.replaceChildren();
      backdrop.replaceChildren();
      photo(backdrop, z.wide || z.poster);
      banner.classList.toggle('flat', !z.wide);
      pic.replaceChildren();
      if (z.poster) photo(pic, z.poster, z.title);
      else el(pic, 'span', '', '＋ 海报');
    }
    preview();
    body.insertBefore(prop, reference);
    let foot = el(d, 'div', 'ops');
    if (x) {
      btn(foot, '删除电影', async () => {
        if (busy) return;
        const count = datesOf(x).length;
        if (!confirm(uiText('删除《' + x.title + '》及其 ' + count + ' 次观影记录？'))) return;
        const next = rows.filter(row => row.id !== x.id);
        const nextId = selected?.id === x.id ? next[0]?.id : selected?.id;
        await commit(next, nextId, () => viewingFocus.delete(x.id));
        toast('已删除《' + x.title + '》');
      }, 'deleteMovie');
    }
    d.addEventListener('input', () => (changed = true));
    d.addEventListener('click', (e) => {
      if (e.target.closest('.stars,.favor,.tagpanel,.lookup button')) changed = true;
    });
    btn(foot, '取消', () => {
      if (canDiscard()) return closePanel(d);
    });
    d.onkeydown = (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        d.querySelector('.ops .gold').click();
      }
    };
    btn(
      foot,
      '保存记录',
      async () => {
        if (loading || uploads) throw Error('请等待资料读取完成');
        if (url.value.trim() && !/^https:\/\/[\w.-]+\.doubanio\.com\//.test(url.value.trim()))
          throw Error('请填写豆瓣图片地址或上传本地图片');
        for (let k in fields) z[k] = fields[k].value.trim();
        z.stars = stars;
        z.tags = getTags();
        if (x && labels(x.cast) === z.cast) z.cast = x.cast;
        if (x && labels(x.director) === z.director) z.director = x.director;
        if (!z.title) throw Error('请填写片名');
        if (needsDate && finish.value) {
          if (!validDate(finish.value) || finish.value > today()) throw Error('请选择已发生的观影日期');
          z = withViewings(z, [finish.value]);
        }
        const days = viewingDays(z);
        if (z.douban) {
          z.douban = z.douban.match(/^(?:https:\/\/movie\.douban\.com\/subject\/)?(\d+)(?:\/.*)?$/)?.[1];
          if (!z.douban || rows.some((y) => y.id !== z.id && y.douban === z.douban))
            throw Error('豆瓣 ID 无效或重复');
        }
        if (
          !x &&
          rows.some((y) => y.title === z.title) &&
          !confirm(uiText('影库中已有同名作品。仍然作为不同作品保存？'))
        )
          return;
        const within = x && returnPage !== '放映厅';
        const focusDay = finish.value;
        const focusCalendar = within && returnPage === '观影日历' && focusDay && focusDay !== day;
        if (!within) {
          activeDay = focusDay;
          if (activeDay) month = activeDay.slice(0, 7);
          day = query = filterTag = '';
          status = '全部';
          mode = '海报';
          page = '放映厅';
        }
        let before = prefs.colors;
        prefs.colors = colors;
        try {
          await commit(x ? rows.map((y) => (y === x ? z : y)) : [z, ...rows], within ? selected.id : z.id, () => {
            if (x === selected || !within) activeDay = focusDay;
            if (focusCalendar) {
              day = focusDay;
              month = day.slice(0, 7);
            }
          });
        } catch (e) {
          prefs.colors = before;
          throw e;
        }
        root.scrollTop = within ? originTop : 0;
        toast('已保存《' + z.title + '》');
      },
      'gold',
    );
    d.tabIndex = -1;
    d.focus({ preventScroll:true });
    body.scrollTop = 0;
  }

  function transfer(importOnly = false, firstMode = 'menu') {
    let writing = false, stage = null, loadingFile = false;
    const d = dialog(importOnly ? '从备份导入' : '资料管理', () => !writing);
    const {body, actions, message, section} = settingsCard(d, 'box');
    const menu = el(body,'div','transferMenu');
    function choice(mode, key, title, hint) {
      const row = btn(menu,'',()=>switchMode(mode),'transferChoice');
      row.dataset.mode = mode;
      icon(row,key);
      const label = el(row,'span');
      el(label,'strong','',title);
      el(label,'small','',hint);
      icon(el(row,'span','transferArrow'),'right');
    }
    choice('export','box','备份当前片库','把片库里的 ' + rows.length + ' 部影片和观影记录保存到电脑。');
    choice('file','frameRestore','从备份导入影片','换电脑或找回记录时，把旧备份里的影片加到当前片库。');
    choice('paste','film','从 Excel 或 WPS 导入','已有观影表格时使用。同步豆瓣账号请去「豆瓣影仓」。');
    const fileMode = section('从备份导入影片', 'frameRestore');
    el(fileMode,'small','','选择之前保存的备份。已有影片会合并观影日期，保留当前评分和短评。');
    const file = el(fileMode,'input','archiveSource');
    file.type = 'file';
    file.hidden = true;
    file.accept = '.json,application/json';
    const chooser = btn(fileMode,'', () => file.click(), 'prefFile');
    const fileName = el(chooser,'span','','选择备份文件');
    icon(chooser, 'box');
    el(fileMode,'small','','可选 Afterglow 导出的 .json 备份、影库.json 或插件的 data.json。');
    const sheet = section('从 Excel 或 WPS 导入', 'film');
    el(sheet,'small','','在表格里按下面的顺序复制这 5 列，粘贴到下方。每行一部，前两列必填。');
    const columns = el(sheet,'div','importColumns');
    for (const [name,example] of [['豆瓣 ID','1234567'],['片名','示例片名'],['观影日期','2024-12-01'],['星数','5'],['短评','值得重看']]) {
      const cell = el(columns,'span','',name);
      el(cell,'small','',example);
    }
    const paste = el(sheet,'textarea','sheetPaste');
    paste.setAttribute('aria-label','豆瓣观影表格');
    paste.placeholder = '在这里粘贴表格内容';
    paste.setAttribute('aria-description','每行一部，按豆瓣 ID、片名、观影日期、星数、短评的顺序粘贴。');
    el(sheet,'small','','第一列可直接粘贴豆瓣电影链接。星数填 1 到 5。新影片会标为「看过」，已有影片会更新豆瓣短评。');
    const backup = section('备份当前片库','box');
    el(backup,'strong','backupCount',rows.length + ' 部影片');
    el(backup,'small','','包含影片资料、评分、观影日期和影评。单独保存在仓库里的海报文件请随仓库备份。');
    const filename = 'afterglow-' + today() + '.json';
    el(backup,'span','backupName',filename);
    const preview = el(body,'div','prefPreview');
    preview.hidden = true;
    const back = btn(actions,'返回',()=>switchMode('menu'),'transferBack');
    icon(back,'left');
    const download = btn(actions,'保存备份到电脑',()=>{
      const a = document.createElement('a');
      a.download = filename;
      const url = URL.createObjectURL(new Blob([JSON.stringify(rows)],{type:'application/json;charset=utf-8'}));
      a.href = url;
      d.append(a);
      try { a.click(); }
      finally { a.remove(); setTimeout(()=>URL.revokeObjectURL(url),5000); }
      message.textContent = '已发起下载，请在下载位置查看 ' + filename;
    }, 'archiveExport gold');
    const primary = btn(actions,'查看导入预览',async()=>{
      if (writing || loadingFile || busy) return;
      message.textContent = '';
      try {
        if (!stage) {
          let incoming;
          if (source === 'file') {
            const chosen = file.files?.[0];
            if (!chosen) throw Error('请先选择之前保存的备份文件');
            loadingFile = true;
            primary.disabled = true;
            let parsed;
            try { parsed = JSON.parse((await chosen.text()).replace(/^\uFEFF/,'')); }
            catch { throw Error('无法读取 JSON，请检查文件内容。'); }
            finally { loadingFile = false; updatePreviewButton(); }
            if (!d.open || chosen !== file.files[0] || source !== 'file') return;
            if (JSON.stringify(parsed).includes('"afterglowAsset"'))
              throw Error('请同步整个资料目录，再用插件设置中的「重新读取」打开片库。');
            incoming = Array.isArray(parsed) ? parsed : parsed?.rows;
          } else incoming = tableRecords(paste.value);
          stage = previewMerge(incoming, source === 'paste');
          if (!d.open) return;
          preview.replaceChildren();
          const stats = el(preview,'div','prefTotals');
          for (const [name,value] of [['新增',stage.added], ['补充',stage.updated], ['跳过',stage.skipped]]) {
            const stat = el(stats,'div');
            el(stat,'b','',value);
            el(stat,'small','',name);
          }
          if (stage.notes.length) {
            const details = el(preview,'details');
            el(details,'summary','', '查看保留与跳过的记录');
            for (const note of stage.notes) el(details,'div','',note);
          }
          preview.hidden = false;
          primary.disabled = !stage.added && !stage.updated;
          primary.textContent = '确认导入';
          message.textContent = primary.disabled ? '没有需要写入的内容。' : '确认后才会把以上变化保存到片库。';
          preview.scrollIntoView({block:'nearest'});
          return;
        }
        writing = true;
        for (const control of d.querySelectorAll('button,textarea,input')) control.disabled = true;
        const plan = stage;
        const wasEmpty = rows.length === 0;
        await commit(plan.list, selected?.id, () => {
          if (wasEmpty) {
            month = plan.list.flatMap(datesOf).sort().at(-1)?.slice(0, 7) || month;
            page = '放映厅';
          }
        });
        toast('已新增 ' + plan.added + ' 部，补充 ' + plan.updated + ' 部');
      } catch (error) {
        message.textContent = error.message;
      } finally {
        writing = false;
        if (d.open && stage) {
          for (const control of d.querySelectorAll('button,textarea,input')) control.disabled = false;
          primary.disabled = !stage.added && !stage.updated;
        }
      }
    }, 'gold');
    function reset() {
      stage = null;
      preview.replaceChildren();
      preview.hidden = true;
      updatePreviewButton();
      primary.textContent = '查看导入预览';
      message.textContent = '';
    }
    function updatePreviewButton() {
      primary.disabled = loadingFile || (source === 'paste' ? !paste.value.trim() : !file.files.length);
    }
    function switchMode(sourceName) {
      const previous = source;
      source = sourceName;
      menu.hidden = source !== 'menu';
      fileMode.hidden = source !== 'file';
      sheet.hidden = source !== 'paste';
      backup.hidden = source !== 'export';
      actions.parentElement.hidden = !menu.hidden;
      back.hidden = importOnly;
      download.hidden = backup.hidden;
      primary.hidden = fileMode.hidden && sheet.hidden;
      reset();
      body.scrollTop = 0;
      const target = !menu.hidden ? menu.querySelector('[data-mode="'+previous+'"]') || menu.firstElementChild
        : !sheet.hidden ? paste : !fileMode.hidden ? chooser : download;
      target.focus({preventScroll:true});
    }
    file.onchange = () => {
      reset();
      fileName.textContent = file.files[0]?.name || '选择备份文件';
    };
    paste.oninput = reset;
    let source;
    switchMode(importOnly ? 'file' : firstMode);
    function tableRecords(text) {
      const input = text.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
      const incoming = [];
      for (const [i,line] of input.entries()) {
        if (!line.trim()) continue;
        const [raw,title,date='',rating='',doubanReview='',...extra] = line.split('\t').map(v=>v.trim());
        if (!incoming.length && /^豆瓣\s*ID$/i.test(raw) && title==='片名') continue;
        const douban = raw.match(/^(?:https:\/\/movie\.douban\.com\/subject\/)?(\d+)(?:\/.*)?$/)?.[1];
        if (!douban || !title || extra.length || (date && (!validDate(date) || date > today())) || (rating && !/^[1-5]$/.test(rating)))
          throw Error('第 ' + (i+1) + ' 行有误，请核对编号、片名、日期、星数和列数。');
        incoming.push({id:'db-'+douban, douban,title,date,stars:Number(rating),doubanReview,status:'看过'});
      }
      return incoming;
    }
    function previewMerge(incoming, fromSheet) {
      if (!Array.isArray(incoming) || !incoming.length) throw Error('请提供包含影片记录的表格或影库文件。');
      const ids = new Set(), numbers = new Set();
      const clean = incoming.map((input,i) => {
        const bad = reason => { throw Error('第 ' + (i+1) + ' 条：' + reason); };
        if (!input || typeof input.id!=='string' || !input.id.trim() ||
            typeof input.title!=='string' || !input.title.trim()) bad('缺少片名或影片 ID');
        const x = {...input, id:input.id.trim(), title:input.title.trim()};
        if (['__proto__','prototype','constructor'].some(k=>Object.hasOwn(x,k))) bad('含无效字段');
        if (x.douban != null && x.douban !== '') {
          x.douban = String(x.douban).trim().match(/^(?:https:\/\/movie\.douban\.com\/subject\/)?(\d+)(?:\/.*)?$/)?.[1];
          if (!x.douban) bad('豆瓣编号无效');
        }
        if (ids.has(x.id) || (x.douban && numbers.has(x.douban))) bad('文件内影片编号重复，请合并重复行后重试');
        ids.add(x.id);
        if (x.douban) numbers.add(x.douban);
        if ((x.date && !validDate(x.date)) || (x.replays != null && (!Array.isArray(x.replays) || !x.replays.every(validDate)))) bad('观影日期无效');
        if (x.stars != null && ![0,1,2,3,4,5].includes(x.stars)) bad('评分应为 0–5 星');
        if (x.fav != null && typeof x.fav !== 'boolean') bad('收藏标记无效');
        for (const key of ['director','cast']) {
          if (x[key] != null && typeof x[key] !== 'string' &&
              !(Array.isArray(x[key]) && x[key].every(n => typeof n === 'string'))) bad('演职员格式错误');
        }
        for (const k of ['poster','wide','tags','summary','review','doubanReview','status','date'])
          if (x[k]!=null && typeof x[k]!=='string') bad('资料类型不正确 · ' + k);
        return x;
      });
      const list = rows.slice(), notes = [];
      const byId = new Map(), byDb = new Map(), byTitle = new Map();
      function register(row,index) {
        byId.set(row.id,index);
        if (row.douban) byDb.set(String(row.douban),index);
        if (!byTitle.has(row.title)) byTitle.set(row.title,[]);
        byTitle.get(row.title).push(index);
      }
      list.forEach(register);
      let added=0,updated=0,skipped=0;
      for (const x of clean) {
        const idIndex = byId.get(x.id);
        const dbIndex = x.douban ? byDb.get(x.douban) : undefined;
        const same = byTitle.get(x.title) || [];
        let index = dbIndex ?? idIndex;
        const skip = reason => { skipped++; notes.push('《'+x.title+'》 · '+reason); };
        if (idIndex != null && dbIndex != null && idIndex !== dbIndex) { skip('两个编号指向不同影片'); continue; }
        if (index != null && list[index].douban && x.douban && String(list[index].douban) !== x.douban) {
          skip('豆瓣编号冲突'); continue;
        }
        if (index == null && same.length) {
          if (fromSheet && same.length===1 && !list[same[0]].douban &&
              confirm(uiText('《'+x.title+'》与片库同名。关联豆瓣条目 '+x.douban+'？'))) index=same[0];
          else { skip('同名作品，已跳过'); continue; }
        }
        if (index == null) {
          register(x,list.length);
          list.push(orderedFilm(x));
          added++;
          continue;
        }
        const original = list[index];
        const merged = {...original};
        let changed = false;
        for (const [key,value] of Object.entries(x)) {
          if (['id','date','replays'].includes(key) || value == null || value==='') continue;
          if (original[key] == null || original[key] === '' || (key==='stars' && !original.stars && value) ||
              fromSheet && key==='doubanReview' && original[key]!==value) {
            merged[key] = value;
            changed = true;
          } else if (['status','review','stars','doubanReview'].includes(key) && original[key]!==value && value) {
            notes.push('《'+x.title+'》 · 保留片库'+({status:'状态',review:'短评',stars:'评分',doubanReview:'豆瓣短评'}[key]));
          }
        }
        const oldDays = viewingDays(original), dates = [...new Set([...oldDays,...viewingDays(x)])].sort();
        if (dates.length > oldDays.length) changed = true;
        if (changed) {
          list[index] = withViewings(merged, dates);
          if (merged.douban) byDb.set(String(merged.douban),index);
          updated++;
        } else skip('保留原记录');
      }
      return {list,notes,added,updated,skipped};
    }
  }
  function safeRoute(value) {
    return safeWebsite(value.trim());
  }
  function routes() {
    const saved = Array.isArray(prefs.routes) ? prefs.routes : sites.map(host => 'https://' + host + '/');
    return saved.flatMap(value => {
      try {
        const url = safeRoute(typeof value === 'string' ? value : value.url);
        const name = typeof value.name === 'string' ? value.name.trim() : '';
        return [{name: name || new URL(url).hostname, url}];
      } catch { return []; }
    });
  }
  function routeEditor(parent) {
    let writing = false;
    const d = dialog('自定义观影网址', () => !writing);
    const {body, actions, message} = settingsCard(d, 'film');
    d.classList.add('websiteEditor');
    el(body, 'small', '', '给常用网站起个名字，添加后可选择在 Obsidian 或默认浏览器打开。');
    const list = el(body, 'div', 'websiteDrafts');
    let draft = routes().map(value => ({...value}));
    function show() {
      list.replaceChildren();
      if (!draft.length) el(list, 'p', 'websiteEmpty', '还没有网址，点击下方「添加网址」开始。');
      draft.forEach((value, index) => {
        const card = el(list, 'section', 'websiteDraft');
        const head = el(card, 'div', 'websiteDraftHead');
        icon(head, 'film');
        el(head, 'strong', '', '观影入口');
        const remove = btn(head, '删除', () => { draft.splice(index, 1); show(); });
        remove.setAttribute('aria-label', '删除 ' + (value.name || '这个网址'));
        const nameLabel = el(card, 'label', '', '网站名称');
        const name = el(nameLabel, 'input', 'websiteName');
        name.value = value.name;
        name.placeholder = '例如：我的私人影院';
        name.maxLength = 80;
        name.oninput = () => { value.name = name.value; message.textContent = ''; };
        const urlLabel = el(card, 'label', '', '网址');
        const input = el(urlLabel, 'input', 'websiteUrl');
        input.type = 'url';
        input.value = value.url;
        input.placeholder = 'https://';
        input.oninput = () => { value.url = input.value; message.textContent = ''; };
      });
    }
    show();
    btn(actions, '添加网址', () => {
      draft.push({name:'', url:''});
      show();
      list.querySelector('section:last-child input').focus();
    });
    const saveButton = btn(actions, '保存全部网址', async () => {
      if (writing) return;
      message.textContent = '';
      let urls;
      try {
        urls = draft.map((value, index) => {
          try {
            const url = safeRoute(value.url);
            return {name:value.name.trim() || new URL(url).hostname, url};
          } catch { throw Error('第 ' + (index + 1) + ' 个网址有误，请填写完整的 HTTPS 网址。'); }
        });
      } catch (error) { message.textContent = error.message; return; }
      writing = true;
      for (const control of d.querySelectorAll('button,input')) control.disabled = true;
      try {
        const next = {...prefs, routes:urls};
        await save(rows, next);
        prefs = next;
        await closePanel(d);
        if (parent?.open) { await closePanel(parent); await gaze(); }
      } catch (error) {
        message.textContent = '保存失败：' + error.message;
      } finally {
        writing = false;
        if (d.open) for (const control of d.querySelectorAll('button,input')) control.disabled = false;
      }
    }, 'gold');
  }
  async function gaze() {
    const d = dialog('私人放映厅');
    const {body, actions} = settingsCard(d, 'film');
    d.classList.add('linkLauncher');
    const film = el(body, 'section', 'launchFeature');
    const titleRow = el(film, 'div', 'launchTitleRow');
    el(titleRow, 'h3', 'launchFilmTitle', selected.title);
    const copy = btn(titleRow, '复制片名', async () => {
      await navigator.clipboard.writeText(selected.title);
      toast('已复制片名');
    }, 'launchCopy');
    icon(copy, 'copyTitle');
    const list = el(body, 'div', 'launchList');
    routes().forEach((value) => {
      const url = safeRoute(value.url);
      const card = el(list, 'section', 'launchCard');
      const information = el(card, 'div', 'launchInformation');
      const heading = el(information, 'div', 'launchHeading');
      icon(heading, 'film');
      el(heading, 'strong', '', value.name).classList.add('agUserText');
      el(information, 'small', 'launchAddress', url);
      const controls = el(card, 'div', 'launchActions');
      const inside = btn(controls, '直接打开', () => isDoubanPage(url) ? openDouban(url) : openWebsite(url), 'launchInside');
      inside.title = '在 Obsidian 中打开';
      icon(inside, 'viewerWindow');
      const outside = btn(controls, '默认浏览器', () => openExternalWebsite(url));
      icon(outside, 'browserGlobe');
    });
    if (!list.children.length) el(list, 'small', 'websiteEmpty', '添加常用网址，让下一场电影随时开场。');
    btn(actions, '自定义网址', () => routeEditor(d), 'gold');
  }

  let page = ['放映厅', '我的片库', '豆瓣', '观影日历'].includes(savedUi.page) ? savedUi.page : '放映厅',
    folded = savedUi.folded === true;
  function ib(p, key, label, fn, c = '') {
    let b = btn(p, '', fn, 'orb ' + c);
    b.title = label;
    b.setAttribute('aria-label', label);
    icon(b, key);
    return b;
  }
  function goPage(name, filter = '全部') {
    returnState = null;
    filterTag = '';
    if (name === '放映厅') hallFilter = '';
    page = name === '收藏' ? '我的片库' : name;
    if (name === '收藏') filter = '收藏';
    query = day = '';
    status = filter;
    mode = name === '观影日历' ? '日历' : '海报';
    draw();
    root.scrollTop = 0;
  }
  function projector(shell, x) {
    const spool = el(shell, 'section', 'spool'),
      bar = el(spool, 'div', 'spoolhead');
    let name = el(bar, 'b', '', '记忆胶卷');
    icon(name, 'film');
    const n = rows.indexOf(x),
      seq = el(bar, 'span', 'seq', counter(n + 1) + ' / ' + counter(rows.length));
    const reveal = el(bar, 'span', 'reveal');
    const pick = btn(bar, '换一帧', () => framePicker(x), 'pickFrame');
    pick.title = '从同名剧照中选择主画面';
    icon(pick, 'film');
    ib(bar, 'shuffle', '随机选一部', () =>
      feature(rows[(n + 1 + Math.floor(Math.random() * Math.max(1, rows.length - 1))) % rows.length]),
    );
    ib(bar, 'left', '上一部  ←', () => chooseFrame(-1));
    ib(bar, 'right', '下一部  →', () => chooseFrame(1));
    let reel = el(spool, 'div', 'roll'),
      can = el(reel, 'div', 'can');
    const disc = el(can, 'div', 'disc');
    for (let i = 0; i < 5; i++) {
      let hole = el(disc, 'i', 'hole');
      hole.style.setProperty('--spin', i * 72 + 'deg');
    }
    el(disc, 'i', 'axle');
    const focal = el(can, 'b', 'focalBadge');
    focal.setAttribute('aria-label', '模拟镜头焦段');
    const window = el(focal, 'span', 'focalWindow');
    window.setAttribute('aria-hidden', 'true');
    const drum = el(window, 'span', 'focalDrum');
    const focalLengths = [18, 24, 28, 35, 50, 85, 135];
    for (let i = 0; i < 3; i++) for (const value of focalLengths) el(drum, 'span', '', String(value));
    el(focal, 'small', '', 'mm');
    let focalOrigin = null, focalSettle = 0;
    let strip = el(reel, 'div', 'frames');
    let start,
      origin,
      moved = false,
      highlight,
      dragging = false;
    function show(i) {
      let b = strip.children[i],
        y = rows[i];
      if (!b) return;
      highlight?.classList.remove('previewing');
      highlight = b;
      b.classList.add('previewing');
      seq.textContent = counter(i + 1) + ' / ' + counter(rows.length);
      reveal.textContent = y.title + (datesOf(y).length ? '   ·   ' + formatDate(y === selected && activeDay ? activeDay : datesOf(y)[0]) : '');
    }
    function clear() {
      highlight?.classList.remove('previewing');
      seq.textContent = counter(n + 1) + ' / ' + counter(rows.length);
      reveal.textContent = '';
    }
    for (let [i, y] of rows.entries()) {
      let b = btn(
        strip,
        '',
        () => {
          if (!moved) {
            playFx('tick');
            feature(y);
          }
        },
        y === x ? 'active' : '',
      );
      b.setAttribute('aria-label', y.title);
      b.setAttribute('aria-pressed', y === x ? 'true' : 'false');
      photo(b, y.poster, y.title);
      el(b, 'span', '', counter(i + 1));
      b.onpointerenter = b.onfocus = () => {
        if (!moved && !dragging) show(i);
      };
      b.onblur = () => {
        if (!dragging) clear();
      };
    }
    strip.onpointerleave = () => {
      if (!dragging) clear();
    };

    let track = el(spool, 'div', 'track');
    let slider = el(track, 'input', 'scrub');
    slider.type = 'range';
    slider.min = 0;
    slider.max = rows.length - 1;
    slider.value = n;
    slider.setAttribute('aria-label', '拖动胶卷选片');
    slider.setAttribute('aria-valuetext', x.title);
    let loupe = el(track, 'div', 'loupe');
    function center(b) {
      strip.scrollLeft = b.offsetLeft - (strip.clientWidth - b.clientWidth) / 2;
    }
    center(strip.children[n]);
    function paintReel(v, speed) {
      disc.style.transform = 'rotate(' + -v * 0.61 + 'deg)';
      if (focalOrigin === null) focalOrigin = v;
      // One lens stop per frame pitch, driven by the same inertial position as the reel.
      const pitch = strip.children[1]?.offsetLeft - strip.children[0].offsetLeft || 90;
      const phase = 3 + (v - focalOrigin) / pitch;
      const wrapped = ((phase % 7) + 7) % 7;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const position = reduced ? Math.round(wrapped) : wrapped;
      clearTimeout(focalSettle);
      drum.style.transition = 'none';
      drum.style.transform = 'translateY(' + -(7 + position) * 16 + 'px)';
      focalSettle = setTimeout(() => {
        if (!drum.isConnected) return;
        drum.style.transition = reduced ? 'none' : 'transform 130ms ease-out';
        drum.style.transform = 'translateY(' + -(7 + Math.round(wrapped)) * 16 + 'px)';
      }, 100);
      focal.setAttribute('aria-label', '模拟镜头焦段 ' + focalLengths[Math.round(wrapped) % 7] + ' 毫米');
      reel.style.setProperty('--perfs', (-v % 19) + 'px');
      let frameWidth = strip.children[1]?.offsetLeft - strip.children[0].offsetLeft || 90;
      can.style.setProperty('--rpm', Math.min(1, Math.abs(speed) / 1600));
    }
    paintReel(strip.scrollLeft, 0);
    let stop = transport(strip, true, paintReel);
    slider.oninput = () => {
      revealBar(track);
      stop();
      playFx('drag');
      dragging = true;
      let i = Number(slider.value),
        y = rows[i];
      center(strip.children[i]);
      show(i);
      slider.setAttribute('aria-valuetext', y.title);
      loupe.replaceChildren();
      photo(loupe, y.wide || y.poster);
      el(loupe, 'strong', '', y.title).classList.add('agUserText');
      loupe.style.left = 'clamp(82px,' + (i / Math.max(1, rows.length - 1)) * 100 + '%,calc(100% - 82px))';
      loupe.hidden = false;
    };
    loupe.hidden = true;
    slider.onchange = () => {
      dragging = false;
      feature(rows[Number(slider.value)]);
      root.querySelector('.scrub')?.focus({ preventScroll: true });
    };
    slider.onpointerup =
      slider.onpointercancel =
      slider.onblur =
        () => {
          dragging = false;
          loupe.hidden = true;
          clear();
        };
  }

  function calendar(parent, history) {
    const box = el(parent, 'section', 'filmCalendar');
    const doc = box.ownerDocument;
    const known = [...new Set(history.map((e) => e.date.slice(0, 7)))];
    const missing = rows.filter((y) => y.status === '看过' && !datesOf(y).length);
    const todayKey = today();
    let picked, gesture;

    async function move(entry, target, action = 'move', original = null) {
      const { row, date } = entry;
      if ((target === date && !original) || busy || !rows.includes(row) || !root.querySelector('.filmCalendar')) return;
      if (target && (!validDate(target) || (!original && target > today()))) {
        toast('请选择已发生的观影日期');
        return;
      }
      if (!original && datesOf(row).includes(target)) {
        toast('《' + row.title + '》在这天已有记录，已保留原日期');
        return;
      }
      const remaining = datesOf(row).filter(value => action === 'add' || value !== date);
      if (target) remaining.push(target);
      const changed = original || withViewings(row, remaining);
      const focusDay = target || date;
      const next = rows.map((item) => (item === row ? changed : item));
      const scroll = root.scrollTop;
      try {
        await commit(next, selected?.id, () => {
          if (selected === row && (activeDay === date || action === 'add')) activeDay = target || datesOf(changed)[0] || '';
          if (root.querySelector('.filmCalendar')) {
            month = focusDay.slice(0, 7);
            day = focusDay;
          }
        });
      } catch (e) {
        const warning = root.querySelector('.fcPicker[open] .sessionWarning');
        const message = '日期保存失败，请重试。' + e.message;
        if (warning) warning.textContent = message;
        else toast(message);
        return;
      }
      const view = root.querySelector('.filmCalendar');
      if (!view) return;
      root.scrollTop = scroll;
      const destination = view.querySelector('.fcCell.picked');
      destination?.classList.add('landed');
      destination?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const message = action === 'delete' ? '已删除 ' + formatDate(date) + ' 的记录' :
        action === 'add' ? '已添加 ' + formatDate(target) : '已移至 ' + formatDate(target);
      const notice = toast(original ? '已恢复观影记录' : message, 6000);
      if (!original) {
        notice.classList.add('fcUndo');
        btn(notice, '撤销', () => move({ row: changed, date: focusDay }, date, 'undo', row), 'fcUndoBtn');
      }
    }

    function chooseDate(entry) {
      const { row, date } = entry;
      const days = datesOf(row);
      const d = dialog('观影记录', () => !busy);
      d.classList.add('fcPicker');
      d.focus({ preventScroll: true });
      const face = el(d, 'div', 'sessionFilm');
      photo(el(face, 'div', 'fcThumb'), row.poster, row.title);
      const info = el(face, 'div');
      el(info, 'strong', '', row.title).classList.add('agUserText');
      el(info, 'small', '', formatDate(date) + '  ·  ' + watchNumber(days.length - days.indexOf(date)));
      const modes = el(d, 'div', 'sessionModes');
      const field = el(d, 'label', 'sessionDate');
      const caption = el(field, 'span');
      const dateBox = el(field, 'span', 'sessionInput');
      const input = el(dateBox, 'input');
      input.type = 'date';
      icon(dateBox, 'calendar');
      input.max = todayKey;
      input.min = '1000-01-01';
      input.required = true;
      const warning = el(d, 'p', 'sessionWarning');
      warning.setAttribute('role', 'alert');
      const actions = el(d, 'div', 'sessionActions');
      const remove = btn(actions, '删除本次', () => setMode('delete'), 'sessionRemove');
      const cancel = btn(actions, '取消', () => {
        if (mode === 'delete') setMode('move');
        else closePanel(d);
      });
      const submit = btn(actions, '', async () => {
        if (busy) return;
        if (mode === 'delete') return move(entry, '', 'delete');
        if (!validDate(input.value) || input.value > today()) {
          warning.textContent = '请选择已发生的观影日期';
          return;
        }
        if (input.watchMarks.has(input.value)) {
          warning.textContent = '这天已有观影记录';
          return;
        }
        if (mode === 'move' && input.value === date) return closePanel(d);
        await move(entry, input.value, mode);
      }, 'sessionSave');
      icon(submit, 'confirmDay');
      const actionName = el(submit, 'span');
      let mode;
      const change = btn(modes, '调整日期', () => setMode('move'));
      const add = btn(modes, '新增观影', () => setMode('add'));
      function setMode(value) {
        mode = value;
        const deleting = mode === 'delete';
        d.classList.toggle('deleting', deleting);
        submit.querySelector('svg').style.display = deleting ? 'none' : '';
        change.setAttribute('aria-pressed', String(mode === 'move'));
        add.setAttribute('aria-pressed', String(mode === 'add'));
        field.hidden = deleting;
        modes.hidden = deleting;
        remove.hidden = deleting;
        cancel.textContent = deleting ? '返回' : '取消';
        const adding = mode === 'add';
        caption.textContent = adding ? '新增日期' : '观影日期';
        input.setAttribute('aria-label', caption.textContent);
        input.watchMarks = new Set(days.filter(v => adding || v !== date));
        input.value = adding ? (days.includes(todayKey) ? '' : todayKey) : date;
        actionName.textContent = deleting ? '确认删除' : adding ? '添加记录' : '保存日期';
        warning.textContent = deleting ? '删除 ' + formatDate(date) + ' 的观影记录？' +
          (days.length === 1 ? '影片将列入待补日期。' : '其余场次将按日期重新编号。') : '';
        if (deleting) cancel.focus();
      }
      input.oninput = () => { warning.textContent = ''; };
      setMode('move');
    }

    // Keep the original button in place during a drag. Obsidian also handles native file drops.
    function movable(button, entry) {
      button.ondragstart = (e) => e.preventDefault();
      button.onpointerdown = (e) => {
        if (busy || gesture || e.button !== 0 || !e.isPrimary) return;
        const id = e.pointerId;
        const abort = new doc.defaultView.AbortController();
        const options = { signal: abort.signal };
        let ghost, over, scrollFrame;
        let point = e;
        function stop() {
          abort.abort();
          cancelAnimationFrame(scrollFrame);
          ghost?.remove();
          over?.classList.remove('fcOver');
          button.classList.remove('fcMoving');
          box.classList.remove('fcDragging');
          gesture = null;
        }
        function hit() {
          const cell = doc.elementFromPoint(point.clientX, point.clientY)?.closest('.fcCell');
          const next = cell && box.contains(cell) && !cell.classList.contains('future') ? cell : null;
          if (over === next) return;
          over?.classList.remove('fcOver');
          over = next;
          over?.classList.add('fcOver');
        }
        function autoScroll() {
          scrollFrame = 0;
          const rect = root.getBoundingClientRect();
          const dy = point.clientY < rect.top + 42 ? -10 : point.clientY > rect.bottom - 42 ? 10 : 0;
          if (!dy) return;
          const before = root.scrollTop;
          root.scrollTop += dy;
          if (root.scrollTop !== before) {
            hit();
            scrollFrame = requestAnimationFrame(autoScroll);
          }
        }
        function track(ev) {
          if (ev.pointerId !== id) return;
          point = ev;
          if (!ghost) {
            if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 6) return;
            if (!button.isConnected || !ev.buttons) return stop();
            button.setPointerCapture(id);
            ghost = el(doc.body, 'div', 'agFilmGhost', entry.row.title);
            button.classList.add('fcMoving');
            box.classList.add('fcDragging');
          }
          ghost.style.left = ev.clientX + 'px';
          ghost.style.top = ev.clientY + 'px';
          hit();
          if (!scrollFrame) scrollFrame = requestAnimationFrame(autoScroll);
        }
        gesture = stop;
        doc.addEventListener('pointermove', track, options);
        doc.addEventListener(
          'pointerup',
          (ev) => {
            if (ev.pointerId !== id) return;
            if (!ghost) return stop();
            point = ev;
            hit();
            const target = over?.dataset.date;
            stop();
            // A completed drag must not open the movie via the following click.
            const block = (click) => {
              click.stopImmediatePropagation();
              click.preventDefault();
            };
            box.addEventListener('click', block, { once: true, capture: true });
            setTimeout(() => box.removeEventListener('click', block, true), 0);
            if (target) move(entry, target);
            else if (doc.elementFromPoint(ev.clientX, ev.clientY)?.closest('.fcCell.future'))
              toast('请选择已发生的观影日期');
          },
          options,
        );
        doc.addEventListener('pointercancel', stop, options);
        doc.addEventListener(
          'keydown',
          (ev) => {
            if (ev.key === 'Escape') stop();
          },
          options,
        );
        doc.defaultView.addEventListener('blur', stop, options);
      };
    }
    releaseCalendar = () => gesture?.();

    function refresh() {
      gesture?.();
      box.replaceChildren();
      const dates = history.filter((e) => e.date.startsWith(month));
      const days = new Map();
      for (const event of dates) {
        if (!days.has(event.date)) days.set(event.date, []);
        days.get(event.date).push(event);
      }
      if (!validDate(day) || !day.startsWith(month))
        day =
          (days.has(activeDay) ? activeDay : dates[0]?.date) ||
          (month === todayKey.slice(0, 7) ? todayKey : month + '-01');
      const head = el(box, 'header', 'fcHead');
      const controls = el(head, 'div', 'fcControls');
      function showMonth(key) {
        if (!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(key)) return;
        month = key;
        day = '';
        refresh();
      }
      function shift(n) {
        updateMonth(n);
        day = '';
        refresh();
      }
      ib(controls, 'left', '上月', () => shift(-1)).disabled = month === '1000-01';
      const picker = el(controls, 'input', 'fcMonth');
      picker.type = 'month';
      picker.value = month;
      picker.setAttribute('aria-label', '选择年月');
      picker.onchange = () => showMonth(picker.value);
      ib(controls, 'right', '下月', () => shift(1)).disabled = month === '9999-12';
      const jump = el(head, 'select', 'fcJump');
      jump.setAttribute('aria-label', '有记录的月份');
      el(jump, 'option', '', '有记录的月份').value = '';
      for (const key of known) el(jump, 'option', '', key.replace('-', ' 年 ') + ' 月').value = key;
      jump.onchange = () => showMonth(jump.value);
      if (month !== todayKey.slice(0, 7)) btn(head, '本月', () => showMonth(todayKey.slice(0, 7)), 'fcNow');
      const stats = el(head, 'div', 'fcStats');
      icon(stats, 'reel');
      el(stats, 'b', '', days.size);
      el(stats, 'span', '', '天');
      el(stats, 'b', '', dates.length);
      el(stats, 'span', '', '次观影');

      const layout = el(box, 'div', 'fcLayout');
      const grid = el(layout, 'div', 'fcGrid');
      const side = el(layout, 'section', 'fcLog');
      side.setAttribute('aria-live', 'polite');
      const [year, m] = month.split('-').map(Number);
      for (const name of '日一二三四五六') el(grid, 'span', 'fcWeek', name);
      const offset = new Date(year, m - 1, 1).getDay();
      for (let i = 0; i < offset; i++) el(grid, 'div', 'fcBlank');
      const length = new Date(year, m, 0).getDate();
      for (let i = 1; i <= length; i++) {
        const key = month + '-' + counter(i);
        const films = days.get(key) || [];
        const cell = el(grid, 'div', 'fcCell');
        cell.dataset.date = key;
        cell.classList.toggle('future', key > todayKey);
        if (key === todayKey) cell.classList.add('fcToday');
        const select = () => {
          if (day === key) {
            if (films.length && side.getBoundingClientRect().top >= grid.getBoundingClientRect().bottom)
              side.scrollIntoView({ block: 'nearest' });
            return;
          }
          day = key;
          picked.classList.remove('picked');
          picked.querySelector('.fcDate').setAttribute('aria-pressed', 'false');
          picked = cell;
          cell.classList.add('picked');
          label.setAttribute('aria-pressed', 'true');
          log();
          if (films.length && side.getBoundingClientRect().top >= grid.getBoundingClientRect().bottom)
            side.scrollIntoView({ block: 'nearest' });
        };
        const label = btn(cell, '', select, 'fcDate');
        label.setAttribute('aria-label', key + ' ' + films.length + ' 次观影');
        label.setAttribute('aria-pressed', String(day === key));
        el(label, 'span', 'fcNum', i);
        if (day === key) {
          picked = cell;
          cell.classList.add('picked');
        }
        if (!films.length) continue;
        if (films.length > 1) el(label, 'b', 'fcCount', films.length + ' 部').dataset.total = films.length;
        cell.title = key + '  ' + films.map((e) => e.row.title).join('、');
        const prints = el(cell, 'div', 'fcPrints');
        for (const entry of films.slice(0, 2)) {
          const poster = btn(prints, '', select, 'fcPrint');
          poster.title = entry.row.title + ' · 可拖动改期';
          poster.setAttribute('aria-label', poster.title);
          photo(poster, entry.row.poster, entry.row.title);
          movable(poster, entry);
        }
      }
      const padding = (7 - ((offset + length) % 7)) % 7;
      for (let i = 0; i < padding; i++) el(grid, 'div', 'fcBlank');
      function log() {
        side.replaceChildren();
        const films = days.get(day) || [];
        const tab = el(side, 'div', 'fcTab');
        icon(tab, 'clap');
        el(tab, 'b', '', '当日放映单');
        el(tab, 'span', '', films.length + ' 部');
        el(side, 'h3', '', formatDate(day));
        if (films.length) {
          const list = el(side, 'div', 'fcShows');
          for (const entry of films) {
            const row = entry.row;
            const item = el(list, 'div', 'fcEntry');
            const open = btn(item, '', () => feature(row, entry.date), 'fcFilm');
            open.title = row.title;
            photo(el(open, 'div', 'fcThumb'), row.poster, row.title);
            const line = el(open, 'div', 'fcLine');
            el(line, 'strong', '', row.title).classList.add('agUserText');
            el(
              line,
              'small',
              '',
              [viewingLabel(row, day), '⭐️'.repeat(row.stars || 0)]
                .filter(Boolean)
                .join('  ·  '),
            );
            movable(open, entry);
            const manage = btn(item, '', () => chooseDate(entry), 'fcEdit');
            manage.setAttribute('aria-label', '管理《' + row.title + '》的观影记录');
            icon(manage, 'session');
            el(manage, 'span', '', '记录');
          }
        } else {
          el(side, 'p', 'fcTip', dates.length ? '当天还没有观影记录。' : '这个月还没有观影记录。');
          if (!dates.length && known.length)
            btn(side, '回到最近一次观影', () => showMonth(known[0]), 'fcRecent');
        }
        if (missing.length)
          btn(
            side,
            missing.length + ' 部看过的作品待补日期',
            () => {
              const pending = dialog('补录观影日期');
              pending.classList.add('missingFilms');
              for (const film of missing) {
                const item = btn(pending, '', async () => {
                  await closePanel(pending);
                  edit(film);
                }, 'missingFilm');
                photo(el(item, 'span', 'fcThumb'), film.poster, film.title);
                el(item, 'strong', '', film.title).classList.add('agUserText');
                icon(item, 'calendar');
              }
            },
            'fcMissing',
          );
      }
      log();
    }
    refresh();
  }

  // Both callers pass a filtered copy so manual library order stays intact.
  function orderFilms(result) {
    if (ordering === '最近观看') {
      const latest = new Map(result.map(row => [row, datesOf(row)[0] || '']));
      result.sort((a,b) => latest.get(b).localeCompare(latest.get(a)));
    }
    if (ordering === '评分最高') result.sort((a, b) => (b.stars || 0) - (a.stars || 0));
    if (ordering === '按片名') result.sort((a, b) => a.title.localeCompare(b.title, 'zh-CN'));
    return result;
  }

  function renderFilmCard(b, y, posters, lazy = false) {
    let cover = el(b, 'div', 'cover');
    const image = photo(cover, y.poster, y.title);
    if (image && lazy) {
      image.loading = 'lazy';
      image.decoding = 'async';
    }
    if (selected === y && posters) {
      const mark = el(cover, 'span', 'onScreenBookmark', '屏');
      mark.setAttribute('role', 'img');
      mark.setAttribute('aria-label', '正在放映厅大屏展示');
      b.removeAttribute('title');
    }
    el(b, 'strong', '', y.title).classList.add('agUserText');
    el(b, 'small', '', ('⭐️'.repeat(y.stars || 0) || y.status) + '  ' + (datesOf(y)[0] || ''));
    let group = el(b, 'em', 'tagLine');
    for (let label of displayTags(y.tags))
      tint(el(group, 'span', '', label), label);
  }

  function library(shell, history) {
    let main = el(shell, 'main', 'library');
    let title = el(main, 'div', 'cap');
    el(title, 'h2', '', page);
    if (page === '观影日历') {
      const back = btn(title, '返回放映厅', () => goPage('放映厅'), 'calendarBack');
      icon(back, 'left');
    }
    if (page === '观影日历') {
      calendar(main, history);
      return;
    }
    const tabs = el(main, 'div', 'catalogTools');
    const toggle = btn(tabs, '', () => {
      mode = mode === '列表' ? '海报' : '列表';
      syncView();
      grid();
    }, 'catalogView');
    function syncView() {
      const list = mode === '列表';
      toggle.textContent = list ? '海报' : '列表';
      icon(toggle, list ? 'film' : 'catalogList');
      toggle.title = '切换到' + toggle.textContent + '视图';
      toggle.setAttribute('aria-label', toggle.title);
    }
    syncView();
    function menu(key, label, build) {
      const trigger = btn(tabs, '', () => {
        if (panel.matches(':popover-open')) return panel.hidePopover();
        panel.replaceChildren();
        build(panel);
        panel.showPopover();
        const rect = trigger.getBoundingClientRect();
        const bounds = panel.getBoundingClientRect();
        panel.style.left = Math.max(8, Math.min(rect.left, innerWidth - bounds.width - 8)) + 'px';
        panel.style.top = Math.max(8, Math.min(rect.bottom + 7, innerHeight - bounds.height - 8)) + 'px';
        trigger.setAttribute('aria-expanded', 'true');
        panel.querySelector('input,button[aria-pressed=true],button')?.focus({preventScroll:true});
      }, 'catalogMenu');
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.setAttribute('aria-expanded', 'false');
      const panel = el(main, 'div', 'catalogPanel ' + key);
      panel.popover = 'auto';
      panel.setAttribute('role','dialog');
      panel.setAttribute('aria-label', label);
      panel.ontoggle = () => trigger.setAttribute('aria-expanded', String(panel.matches(':popover-open')));
      return trigger;
    }
    const tagCounts = new Map();
    for (const row of rows)
      for (const tag of new Set((row.tags || '').split(/\s+/).filter(Boolean).map(tagName)))
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    filterTag = tagName(filterTag);
    if (!tagCounts.has(filterTag)) filterTag = '';
    const tagMenu = menu('catalogTags', '筛选标签', panel => {
      const find = el(panel, 'input');
      find.autofocus = true;
      find.type = 'search';
      find.placeholder = '搜索标签';
      find.setAttribute('aria-label', '搜索标签');
      const content = el(panel, 'div', 'catalogGroups');
      function option(parent, tag) {
        const b = btn(parent, '', () => {
          filterTag = filterTag === tag ? '' : tag;
          panel.hidePopover();
          syncMenus();
          grid();
          tagMenu.focus({preventScroll:true});
        });
        b.setAttribute('aria-pressed', String(tag === filterTag));
        tint(el(b, 'i'), tag);
        el(b, 'span', '', tag);
        el(b, 'small', '', tagCounts.get(tag));
      }
      function showTags() {
        content.replaceChildren();
        const needle = find.value.trim().toLowerCase();
        const keys = [...tagCounts.keys()].filter(t => t.toLowerCase().includes(needle));
        for (const [label, origin] of [['剧种', true], ['类型', false]]) {
          const group = keys.filter(tag => isOrigin(tag) === origin)
            .sort((a, b) => tagCounts.get(b) - tagCounts.get(a) || a.localeCompare(b, 'zh-CN'));
          if (!group.length) continue;
          el(content, 'small', 'catalogLabel', label);
          const area = el(content, 'div', 'catalogOptions');
          for (const tag of group) option(area, tag);
        }
        if (!keys.length) el(content, 'small', 'catalogLabel', '没有匹配的标签');
      }
      find.oninput = showTags;
      showTags();

    });
    const orders = ['手动排序','最近观看','评分最高','按片名'];
    const sortMenu = menu('catalogSort', '影片排序', panel => {
      for (const [i, name] of orders.entries()) {
        const b = btn(panel, name, () => {
          ordering = name;
          panel.hidePopover();
          syncMenus();
          grid();
          sortMenu.focus({preventScroll:true});
        });
        icon(b, ['manualOrder','clock','star','nameOrder'][i]);
        b.setAttribute('aria-pressed', String(name === ordering));
      }
    });
    function syncMenus() {
      tagMenu.replaceChildren();
      el(tagMenu, 'span', '', filterTag || '所有标签');
      tagMenu.title = filterTag || '所有标签';
      icon(tagMenu, 'catalogTag');
      sortMenu.textContent = ordering;
      icon(sortMenu, 'catalogOrder');
    }
    syncMenus();
    const search = el(tabs, 'input');
    search.type = 'search';
    search.placeholder = '片名、演员、标签、短评';
    search.setAttribute('aria-label', '搜索片库');
    search.value = query;
    search.oninput = () => {
      query = search.value;
      grid();
    };
    const filterRow = el(main, 'div', 'catalogFilterRow');
    const filters = el(filterRow, 'div', 'watchRadio');
    const count = el(filterRow, 'small', 'catalogCount');
    count.setAttribute('aria-live', 'polite');
    filters.setAttribute('role', 'radiogroup');
    filters.setAttribute('aria-label', '片库筛选');
    const states = ['全部', '收藏', '看过', '在看', '想看', '未分类'];
    if (!states.includes(status)) status = '全部';
    function chooseStatus(i, refresh = true) {
      status = states[i];
      for (const [j, chip] of Array.from(filters.children).entries()) {
        chip.tabIndex = i === j ? 0 : -1;
        chip.setAttribute('aria-checked', String(i === j));
      }
      if (refresh) grid();
    }
    states.forEach((label,i) => {
      const chip = btn(filters, label, () => chooseStatus(i));
      chip.setAttribute('role','radio');
      chip.onkeydown = e => {
        const step = {ArrowLeft:-1, ArrowUp:-1, ArrowRight:1, ArrowDown:1}[e.key];
        if (!step && !['Home','End'].includes(e.key)) return;
        e.preventDefault();
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? states.length-1 : (i+step+states.length)%states.length;
        chooseStatus(next);
        filters.children[next].focus();
      };
    });
    chooseStatus(states.indexOf(status), false);
    let box = el(main, 'div');
    function grid() {
      scheduleUiSave();
      box.replaceChildren();
      let result = rows.filter(
        (y) =>
          (status === '全部' ||
            (status === '收藏' ? y.fav : y.status === status)) &&
          (!filterTag || (y.tags || '').split(/\s+/).some(tag => tagName(tag) === filterTag)) &&
          [y.title, y.tags, y.journal, y.review, y.doubanReview, y.cast, y.director]
            .join(' ')
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
      );
      orderFilms(result);
      let manual = ordering === '手动排序';
      count.textContent = result.length + ' 部 / 点击编辑' + (manual ? ' · 拖动排序' : '');
      if (!result.length) {
        el(
          box,
          'p',
          '',
          page === '收藏' && !query && !filterTag
            ? '还没有收藏，点击放映厅的爱心来收藏影片。'
            : '没有匹配的影片。',
        );
        btn(box, '查看全部影片', () => goPage('我的片库'));
      }
      let cards = el(box, 'div', mode === '海报' ? 'cards' : 'list');
      for (let y of result) {
        let b = btn(cards, '', () => edit(y), selected === y ? 'picked' : '');
        b.draggable = manual;
        b.title = y.title;
        if (manual) {
          b.ondragstart = (e) => {
            drag = y;
            e.dataTransfer.setData('text/plain', y.id);
            b.classList.add('pulling');
          };
          b.ondragover = (e) => {
            if (drag && y !== drag) {
              e.preventDefault();
              b.classList.add('target');
            }
          };
          b.ondragleave = () => b.classList.remove('target');
          b.ondrop = async (e) => {
            e.preventDefault();
            b.classList.remove('target');
            if (!drag || drag === y) return;
            let reordered = result.filter((t) => t !== drag);
            reordered.splice(result.indexOf(y), 0, drag);
            let pos = 0;
            let visible = new Set(result);
            let next = rows.map((t) => (visible.has(t) ? reordered[pos++] : t));
            drag = null;
            try {
              await commit(next, selected.id);
            } catch (err) {
              alert(uiText(err.message));
            }
          };
          b.ondragend = () => {
            drag = null;
            b.classList.remove('pulling');
            cards.querySelectorAll('.target').forEach((t) => t.classList.remove('target'));
          };
        }
        renderFilmCard(b, y, mode === '海报');
      }
    }
    grid();
  }

  let hallFilter = '';
  function hallSearch(tools) {
    const box = el(tools, 'form', 'hallSearch');
    box.setAttribute('role', 'search');
    const input = el(box, 'input');
    input.type = 'search';
    input.placeholder = '搜索片库';
    input.setAttribute('aria-label', '搜索我的片库');
    input.autocomplete = 'off';
    const submit = el(box, 'button', 'hallConfirm');
    submit.type = 'submit';
    submit.title = '确认放映';
    submit.setAttribute('aria-label', submit.title);
    icon(submit, 'search');
    el(submit, 'i', 'hallCheck').setAttribute('aria-hidden','true');
    const menu = el(box, 'div', 'hallMatches');
    menu.hidden = true;
    menu.id = 'hall-' + crypto.randomUUID();
    menu.setAttribute('role','listbox');
    input.setAttribute('role','combobox');
    input.setAttribute('aria-controls',menu.id);
    input.setAttribute('aria-autocomplete','list');
    const normalize = value => String(value || '').normalize('NFKC').toLowerCase().trim();
    let matches = [], index = -1;
    function show(open) {
      menu.hidden = !open;
      input.setAttribute('aria-expanded', String(open));
      if (!open) input.removeAttribute('aria-activedescendant');
    }
    function choose(i) {
      menu.children[index]?.setAttribute('aria-selected','false');
      index = i;
      const option = menu.children[i];
      if (!option) return;
      option.setAttribute('aria-selected','true');
      input.setAttribute('aria-activedescendant',option.id);
      if (option.offsetTop < menu.scrollTop) menu.scrollTop = option.offsetTop;
      if (option.offsetTop + option.offsetHeight > menu.scrollTop + menu.clientHeight)
        menu.scrollTop = option.offsetTop + option.offsetHeight - menu.clientHeight;
    }
    function find() {
      const term = normalize(input.value);
      menu.replaceChildren();
      index = -1;
      matches = [];
      show(!!term);
      if (!term) return;
      const groups = [[], [], [], []];
      for (const row of rows) {
        const title = normalize(row.title);
        if (title === term) groups[0].push(row);
        else if (title.startsWith(term)) groups[1].push(row);
        else if (title.includes(term)) groups[2].push(row);
        else if ([row.director,row.cast,row.tags,row.douban].some(value => normalize(value).includes(term)))
          groups[3].push(row);
      }
      matches = groups.flat();
      if (!matches.length) el(menu,'small','hallEmpty','片库里没有匹配的影片');
      matches.forEach((row,i) => {
        const option = el(menu,'div','hallOption');
        option.id = menu.id + '-' + i;
        option.setAttribute('role','option');
        el(option,'strong','',row.title).classList.add('agUserText');
        el(option,'small','',[row.status,datesOf(row)[0] || labels(row.director)].filter(Boolean).join(' · '));
        option.onmousedown = event => event.preventDefault();
        option.onclick = () => feature(row);
      });
      choose(matches.length ? 0 : -1);
    }
    input.oninput = find;
    input.onfocus = find;
    box.onfocusout = event => { if (!box.contains(event.relatedTarget)) show(false); };
    input.onkeydown = event => {
      if (event.isComposing) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        input.value = '';
        show(false);
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (menu.hidden) find();
        if (matches.length) choose((index + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length);
      }
    };
    box.onsubmit = event => {
      event.preventDefault();
      if (menu.hidden) find();
      if (matches[index]) feature(matches[index]);
      else input.focus();
    };
    show(false);
  }

  function counter(n) {
    return String(n).padStart(2, '0');
  }
  let releaseHolo = () => {};
  let releaseCalendar = () => {};
  let releaseMenus = cinemaMenus(root);
  function uiState() {
    return {
      selectedId:selected?.id || '', page, mode, status, ordering, filterTag, query,
      month, day, activeDay, folded, dbTab, dbSearch,
    };
  }
  let lastUiJson = JSON.stringify(uiState());
  let pendingUi = null;
  let uiTimer = 0;
  let uiWrite = Promise.resolve();
  function flushUi() {
    clearTimeout(uiTimer);
    if (!pendingUi || typeof saveUi !== 'function') return uiWrite;
    const state = pendingUi;
    pendingUi = null;
    const json =  JSON.stringify(state);
    if (json === lastUiJson) return uiWrite;
    lastUiJson = json;
    uiWrite = uiWrite.catch(() => {}).then(() => saveUi(state)).catch(error => {
      if (lastUiJson === json) lastUiJson = '';
      throw error;
    });
    return uiWrite;
  }
  function scheduleUiSave() {
    if (typeof saveUi !== 'function') return;
    const state = uiState();
    if (JSON.stringify(state) === lastUiJson && !pendingUi) return;
    pendingUi = state;
    clearTimeout(uiTimer);
    uiTimer = setTimeout(() => { flushUi().catch(error => console.error('Afterglow 界面状态保存失败', error)); }, 800);
  }
  const uiEvents = new AbortController();
  translatePanel(root,uiLanguage,uiEvents.signal);
  watchCinemaScroll(root, uiEvents.signal);
  for (const name of ['click','input','change'])
    root.addEventListener(name, () => queueMicrotask(scheduleUiSave), { signal:uiEvents.signal });
  root.afterglowSettings = {
    show(host, handler) {
      settingsHost = host;
      try { return handler(this); }
      finally { settingsHost = null; }
    },
    sync: syncSettings,
    transfer,
    sound: soundSettings,
    nativeSound: nativeSettings,
    douban: () => goPage('豆瓣'),
  };
  root.afterglowFlushUi = flushUi;
  root.afterglowStopUi = () => { root.removeAttribute('lang'); dispose(); clearTimeout(uiTimer); uiEvents.abort(); };
  root.afterglowCleanup = () => {
    if (settingsDialog?.open) settingsDialog.close();
    syncController?.abort();
    repairController?.abort();
    releaseShelf();
    releaseHolo();
    releaseMenus();
    releaseCalendar();
    releaseCalendar = () => {};
  };
  function favoriteFeedback(node, liked) {
    playFx('favorite', liked ? 1 : 0.62);
    node.classList.remove('filing', 'releasing');
    node.classList.add(liked ? 'filing' : 'releasing');
  }
  function draw() {
    drawPage();
    const shell = root.querySelector('.lobby');
    if (!shell || page === '观影日历') { root.classList.remove('fixedRegions'); return; }
    root.classList.add('fixedRegions');
    const main = shell.querySelector('main.library, main.dbPanel');
    let content;
    if (main) {
      main.classList.add('fixedPage');
      content = main.matches('.dbPanel') ? main.querySelector('.dbResults') : main.querySelector('.catalogFilterRow')?.nextElementSibling;
    }
    shell.style.setProperty('--fixed-mast-height', shell.querySelector('.mast').offsetHeight + 'px');
    const viewport = el(main || shell, 'div', 'pageViewport');
    const scroll = el(viewport, 'div', 'pageScroll');
    scroll.tabIndex = 0;
    scroll.setAttribute('aria-label', page + '内容');
    if (main) { if (content) scroll.append(content); }
    else for (const child of Array.from(shell.children)) {
      if (!child.matches('.wall,.mast,.pageViewport')) scroll.append(child);
    }
    const update = () => viewport.classList.toggle('scrolled', scroll.scrollTop > 0);
    scroll.addEventListener('scroll', update, { passive: true });
    update();
  }
  function drawPage() {
    scheduleUiSave();
    root.afterglowCleanup();
    releaseMenus = cinemaMenus(root);
    root.replaceChildren();
    let x = selected,
      home = page === '放映厅';
    let shell = el(root, 'div', home ? 'lobby' : 'lobby archive');
    let wall = el(shell, 'div', 'wall' + (x?.wide ? '' : ' soft'));
    if (x) photo(wall, x.wide || x.poster);
    if (x && !x.wide) shell.classList.add('portraitMode');
    let nav = el(shell, 'header', 'mast'),
      brand = btn(nav, '', () => goPage('放映厅'), 'brand');
    brand.setAttribute('aria-label', 'AFTERGLOW · 返回放映厅');
    icon(brand, 'reel');
    el(brand, 'span', '', 'AFTERGLOW');
    let links = el(nav, 'div', 'links');
    const sections = ['放映厅', '我的片库', '豆瓣'];
    let active = Math.max(0, sections.indexOf(page));
    for (let [i, v] of sections.entries()) {
      let button = btn(
        links,
        v,
        () => goPage(v, v === '收藏' ? '收藏' : '全部'),
        page === v ? 'current' : '',
      );
      icon(button, ['reel', 'film', 'bean'][i]);
      button.title = v;
    }
    let lens = el(links, 'i', 'lens');
    lens.style.setProperty('--idx', active);
    if (
      recentDock !== null &&
      recentDock !== active &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      lens.animate(
        [
          { transform: 'translateX(' + recentDock * 100 + '%)' },
          { transform: 'translateX(' + ((active + recentDock) / 2) * 100 + '%) scale(1.24,.90)' },
          { transform: 'translateX(' + active * 100 + '%)' },
        ],
        { duration: 390, easing: 'cubic-bezier(.2,.75,.23,1)' },
      );
    recentDock = active;
    links.onpointermove = (e) => {
      let r = links.getBoundingClientRect();
      links.style.setProperty('--shine', e.clientX - r.left + 'px');
    };
    const tools = el(nav, 'div', 'tools');
    function action(label, key, handler, className) {
      const button = btn(tools, '', handler, 'mastAction ' + className);
      button.setAttribute('aria-label', label);
      icon(button, key);
      el(button, 'span', 'mastLabel', label);
    }
    if (home) hallSearch(tools);
    action('添加记录', 'plus', () => edit(), 'record');

    if (page === '豆瓣') {
      dbPanel(shell);
      return;
    }
    if (!x) {
      let welcome = el(shell, 'section', 'hero welcome'),
        info = el(welcome, 'div', 'info');
      el(info, 'small', '', 'AFTERGLOW   /   个人影库');
      el(info, 'h1', '', '影库还没有影片');
      el(info, 'p', '', '选择「影库.json」导入，或从第一条观影记录开始。');
      btn(info, '从备份导入', () => transfer(true), 'gold');
      btn(info, '＋ 添加影片', () => edit(), 'ticket');
      return;
    }
    let history = events();
    if (home) {
      shell.addEventListener('click', event => {
        if (event.target.closest('button,input,select,textarea,a,dialog,.mast,.rail,.spool,.reopen,.heroPortrait')) return;
        if (event.target === shell || event.target.closest('.wall,.stage')) edit(x);
      });
      if (x.wide) {
        wall.style.cursor = 'pointer';
        wall.setAttribute('role', 'button');
        wall.setAttribute('aria-label', '编辑' + x.title);
        wall.tabIndex = 0;
        wall.onkeydown = event => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); edit(x); }
        };
      }
      if (!x.wide) {
        let portrait = el(shell, 'div', 'heroPortrait');
        photo(portrait, x.poster, x.title);
        portrait.style.cursor = 'pointer';
        portrait.setAttribute('role', 'button');
        portrait.setAttribute('aria-label', '编辑' + x.title);
        portrait.tabIndex = 0;
        portrait.onclick = () => edit(x);
        portrait.onkeydown = event => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); edit(x); }
        };
        releaseHolo = attachHolo(portrait);
      }
      let stage = el(shell, 'section', 'stage' + (folded ? ' folded' : '')),
        info = el(stage, 'div', 'billing');
      if (returnState) {
        let backBtn = btn(
          info,
          '返回' + (returnState.day ? formatDate(returnState.day) : returnState.page),
          back,
          'back',
        );
        icon(backBtn, 'left');
      }
      el(info, 'h1', x.title.length > 6 ? 'long' : '', x.title).classList.add('agUserText');
      let meta = el(info, 'div', 'meta');
      if (x.stars) el(meta, 'span', 'rating', '⭐️'.repeat(x.stars));
      for (let tag of displayTags(x.tags).slice(0, 4))
        btn(
          meta,
          tag,
          () => {
            returnState = null;
            page = '我的片库';
            mode = '海报';
            day = query = '';
            status = '全部';
            filterTag = tag;
            draw();
            root.scrollTop = 0;
          },
          'genre',
        );
      meta.querySelectorAll('.genre').forEach((node) => tint(node, node.textContent));
      let details = el(info, 'div', 'credits');
      let cast = x.cast;
      try {
        if (typeof cast === 'string' && cast.startsWith('[')) cast = JSON.parse(cast).join('、');
      } catch {}
      const credit = el(details, 'span');
      el(credit, 'span', 'activeViewing', activeDay ? formatDate(activeDay) + '  ' + viewingLabel(x, activeDay) : x.status);
      if (cast) credit.append('   ·   主演  ' + String(cast).split('、').slice(0, 3).join('、'));
      let desc = x.review || x.doubanReview || x.summary;
      if (desc) el(info, 'div', 'summary', desc);
      let actions = el(info, 'div', 'actions');
      let ticket = btn(actions, '', gaze, 'pass');
      ticket.title = '打开 GAZE 放映厅';
      icon(ticket, 'play');
      let stamp = el(ticket, 'div', 'stamp', '进入放映厅');
      el(stamp, 'small', '', 'GAZE  ·  ADMIT ONE');
      el(ticket, 'span', 'barcode');
      const detail = btn(actions, '', () => stub(x), 'moreInfo');
      detail.setAttribute('aria-label', '观影票根');
      icon(detail, 'ticket');
      detail.querySelector('svg').classList.replace('ticket', 'stubIcon');
      const imprint = el(detail, 'span', 'stubPrint', '观影票根');
      el(imprint, 'small', '', 'FILM STUB');
      const holder = el(actions, 'span', 'saveCue');
      const mark = ib(
        holder,
        'heart',
        x.fav ? '取消收藏' : '加入收藏',
        async () => {
          if (busy) return;
          const keyboard = mark.matches(':focus-visible');
          const liked = !x.fav;
          await commit(rows.map(y => y === x ? { ...x, fav: liked } : y), x.id);
          const cue = root.querySelector('.actions .saveCue');
          if (cue && selected?.id === x.id) favoriteFeedback(cue, liked);
          if (keyboard) cue?.querySelector('button')?.focus({preventScroll:true});
        },
        x.fav ? 'filmMark liked' : 'filmMark',
      );
      mark.setAttribute('aria-pressed', String(!!x.fav));
      if (x.fav && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for (let angle of [-63, -32, 0, 32, 63, 110, 250]) {
          const ray = el(holder, 'i', 'stampRay');
          ray.style.setProperty('--ray', angle + 'deg');
          ray.setAttribute('aria-hidden', 'true');
        }
      }
      chronology(stage, history, x);
      projector(shell, x);
      let below = el(shell, 'div', 'below'),
        shelf = el(below, 'section', 'shelf');

      let counts = el(shelf, 'div', 'counts');
      const priority = ['在看','想看','收藏','看过'];
      const groups = new Map(priority.map(key => [key, []]));
      for (const row of rows) {
        groups.get(row.status)?.push(row);
        if (row.fav && row.status !== '收藏') groups.get('收藏').push(row);
      }
      for (const filter of priority) {
        const items = groups.get(filter);
        let b = btn(counts, '', () => showShelf(filter));
        b.dataset.filter = filter;
        let stamp = el(b, 'i', 'medallion');
        icon(stamp, { 在看: 'clap', 想看: 'ticket', 看过: 'watched', 收藏: 'favoriteOutline' }[filter]);
        let print = el(b, 'div', 'coupon');
        el(print, 'span', '', filter);
        el(
          print,
          'small',
          '',
          { 在看: 'ON AIR', 想看: 'ADMIT ONE', 看过: 'ARCHIVE', 收藏: 'FAVORITE' }[filter],
        );
        el(b, 'b', '', counter(items.length));
      }
      const strip = el(shelf, 'div', 'library hallShelf');
      const cards = el(strip, 'div', 'cards hallCards');
      cards.setAttribute('role','region');
      function showShelf(filter) {
        const viewport = cards.closest('.pageScroll');
        const top = viewport?.scrollTop || 0;
        // Reserve the current row before replacing it, even if the next category is empty.
        if (top) cards.style.minHeight = Math.ceil(cards.getBoundingClientRect().height) + 'px';
        else cards.style.removeProperty('min-height');
        hallFilter = filter;
        for (const ticket of counts.children) ticket.setAttribute('aria-pressed',String(ticket.dataset.filter === filter));
        const next = document.createDocumentFragment();
        cards.setAttribute('aria-label',filter + '影片');
        const films = orderFilms([...(groups.get(filter) || [])]);
        for (const row of films) {
          const card = btn(next, '', () => feature(row), selected === row ? 'picked' : '');
          card.title = row.title;
          card.setAttribute('aria-label','在大屏展示《' + row.title + '》');
          renderFilmCard(card, row, true, true);
        }
        if (!next.childElementCount) el(next, 'p', 'hallEmpty', '暂无「' + filter + '」影片');
        cards.replaceChildren(next);
        cards.scrollLeft = 0;
        if (viewport && viewport.scrollTop !== top) viewport.scrollTop = top;
      }
      let dragStart, dragged = false;
      cards.ondragstart = event => event.preventDefault();
      cards.onpointerdown = event => {
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        dragged = false;
        dragStart = {x:event.clientX, left:cards.scrollLeft};
      };
      cards.onpointermove = event => {
        if (!dragStart || !(event.buttons & 1)) return;
        const delta = event.clientX - dragStart.x;
        if (!dragged && Math.abs(delta) < 6) return;
        if (!dragged) {
          dragged = true;
          cards.setPointerCapture(event.pointerId);
          cards.classList.add('grabbing');
        }
        cards.scrollLeft = dragStart.left - delta;
      };
      cards.onpointerup = cards.onpointercancel = cards.onlostpointercapture = () => {
        dragStart = null;
        cards.classList.remove('grabbing');
      };
      cards.addEventListener('click', event => {
        if (dragged && event.detail) {
          event.stopPropagation();
          event.preventDefault();
          dragged = false;
        }
      }, true);
      cards.onkeydown = event => {
        if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
        event.stopPropagation();
        event.preventDefault();
        const card = event.target.closest('button');
        const next = event.key === 'ArrowRight' ? card?.nextElementSibling : card?.previousElementSibling;
        next?.focus({preventScroll:true});
        next?.scrollIntoView({block:'nearest',inline:'nearest'});
      };
      cards.addEventListener('wheel', event => {
        if (event.ctrlKey || event.deltaX || !event.deltaY || cards.scrollWidth <= cards.clientWidth) return;
        const old = cards.scrollLeft;
        cards.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 24 : 1);
        if (old !== cards.scrollLeft) event.preventDefault();
      }, {passive:false});
      showShelf(hallFilter || priority.find(filter => groups.get(filter).length) || '在看');

      return;
    }
    library(shell, history);
  }
  draw();
}
if (typeof module !== 'undefined') {
  const { Plugin, ItemView, requestUrl, PluginSettingTab, Setting, Notice } = require('obsidian'),
    type = 'afterglow-cinema';
  module.exports = class extends Plugin {
    async onload() {
      let plugin = this;
      this.registerView(
        type,
        (leaf) =>
          new (class extends ItemView {
            getViewType() {
              return type;
            }
            getDisplayText() {
              return 'Afterglow';
            }
            getIcon() {
              return 'film';
            }
            async onClose() {
              try {
                await this.contentEl.afterglowFlushUi?.();
              } catch (error) {
                console.error('Afterglow 界面状态保存失败', error);
              } finally {
                this.contentEl.afterglowCleanup?.();
                this.contentEl.afterglowStopUi?.();
              }
            }
            async onOpen() {
              try { await this.contentEl.afterglowFlushUi?.(); }
              catch (error) { console.error('Afterglow 界面状态保存失败', error); }
              this.contentEl.afterglowCleanup?.();
              this.contentEl.afterglowStopUi?.();
              try {
                const adapter = plugin.app.vault.adapter;
                delete this.contentEl.afterglowSettings;
                const storage = await vaultLibrary(plugin);
                const data = storage.library.current;
                let preview = storage.shelf.current;
                const douban = doubanBrowser(plugin.app, this.contentEl);
                cinema(
                  this.contentEl,
                  data?.rows || [],
                  (rows, prefs) => {
                    const shared = {...prefs};
                    delete shared.ui;
                    return storage.library.write({...data,rows,prefs:shared});
                  },
                  (url, signal) => isDoubanPage(url) ? douban.read(url, signal) : requestUrl({ url, throw: false }),
                  async (x, mode) => {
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
                  },
                  (row) => vaultFrames(plugin.app, row),
                  {...data?.prefs,ui:storage.ui},
                  preview,
                  storage.shelf.write,
                  readSoundFile,
                  storage.saveUi,
                  async (item, folder, force, signal) => {
                    signal?.throwIfAborted();
                    if (!folder || /[\\:\x00-\x1f]/.test(folder) ||
                        folder.split('/').some(part => !part || part === '..' || part === '.'))
                      throw Error('海报目录必须使用仓库内的相对路径');
                    if (!/^\d+$/.test(String(item.douban))) throw Error('电影编号无效');
                    const path = folder + '/' + item.douban + '.jpg';
                    let bytes;
                    const stat = await adapter.stat?.(path);
                    const existing = !force && (adapter.stat ? !!stat : await adapter.exists(path));
                    if (stat && (stat.type === 'folder' || stat.size > 10000000)) throw Error('海报文件大小或路径异常');
                    if (!force && stat && Number.isFinite(stat.mtime) && item.posterFile === path && item.posterMtime === stat.mtime &&
                        item.posterSize === stat.size && stat.size >= 1000 && stat.size <= 10000000 &&
                        item.poster?.startsWith('data:image/jpeg;base64,/9j/') &&
                        item.poster.length === 23 + 4 * Math.ceil(stat.size / 3)) return item.poster;
                    if (force === 'offline') {
                      if (stat || await adapter.exists(path)) throw Error('保留已有文件');
                      bytes = new Uint8Array(Buffer.from(item.poster.slice(23),'base64'));
                    } else if (existing) bytes = new Uint8Array(await adapter.readBinary(path));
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
                    if (!existing) {
                      let dir = '';
                      for (const part of folder.split('/')) {
                        dir = dir ? dir + '/' + part : part;
                        if (!await adapter.exists(dir)) await adapter.mkdir(dir);
                      }
                      signal?.throwIfAborted();
                      await adapter.writeBinary(path, bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength
                        ? bytes.buffer : bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
                    }
                    const current = existing ? stat : await adapter.stat?.(path);
                    item.posterFile = path;
                    item.posterSize = bytes.byteLength;
                    item.posterMtime = current?.mtime;
                    return 'data:image/jpeg;base64,' + Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
                  },
                  douban.open,
                  async url => {
                    await plugin.app.workspace.getLeaf('tab').setViewState({type:'webviewer', active:true, state:{url:safeWebsite(url), title:url, navigate:true}});
                  },
                  async url => require('electron').shell.openExternal(safeWebsite(url)),
                  async () => {
                    plugin.app.setting.close();
                    await plugin.app.workspace.revealLeaf(leaf);
                  },
                );
                preview = null;
              } catch (err) {
                this.contentEl.replaceChildren();
                this.contentEl.createEl('h3', { text: '影库暂时无法载入' });
                this.contentEl.createEl('p', { text: err.message });
                this.contentEl.createEl('button', { text: '重新加载' }).onclick = () => this.onOpen();
              }
            }
          })(leaf),
      );
      let open = async () => {
        let w = this.app.workspace,
          l = w.getLeavesOfType(type)[0] || w.getLeaf('tab');
        await l.setViewState({ type, active: true });
        await w.revealLeaf(l);
        return l.view;
      };
      this.addSettingTab(new class extends PluginSettingTab {
        hide() {
          this.scrollEvents?.abort();
          this.standaloneAudio?.dispose();
          this.standaloneAudio = null;
          this.containerEl.removeAttribute('lang');
          this.containerEl.classList.remove('afterglowPreferences');
        }
        display() {
          const panel = this.containerEl;
          panel.empty();
          this.hide();
          this.scrollEvents = new AbortController();
          panel.classList.add('afterglowPreferences');
          watchCinemaScroll(panel, this.scrollEvents.signal);
          const language = localStorage.getItem(prefsLanguageKey) || 'en';
          translatePanel(panel,language,this.scrollEvents.signal);
          const languages = panel.createDiv({cls:'agLanguages'});
          languages.createEl('strong',{text:'Language · 语言'});
          for (const [code,label] of [['zh-CN','中文'],['en','English']]) {
            const choice = languages.createEl('button',{text:label});
            choice.setAttribute('aria-pressed',String(code===language));
            choice.onclick = async () => {
              localStorage.setItem(prefsLanguageKey,code);
              localStorage.setItem(filmLanguageKey,code);
              this.display();
              for (const leaf of plugin.app.workspace.getLeavesOfType(type)) {
                if (leaf.view.contentEl?.afterglowSettings && !leaf.view.contentEl.querySelector('dialog[open]'))
                  await leaf.view.onOpen();
              }
            };
          }
          const remote = plugin.app.plugins?.getPlugin?.('remotely-save');
          const settings = remote?.settings;
          const provider = settings?.serviceType;
          const header = panel.createDiv({cls:'agPrefsBrand'});
          icon(header,'reel');
          header.createEl('strong',{text:'Afterglow'});
          header.createEl('small',{text:'v' + plugin.manifest.version});
          const nav = panel.createDiv({cls:'agPrefsTabs'});
          nav.setAttribute('aria-label','设置分类');
          const host = panel.createDiv({cls:'afterglowDialogHost'});
          const tabs = new Map();
          const select = key => {
            this.activeSection = key;
            for (const [id,{button,body}] of tabs) {
              button.setAttribute('aria-pressed',String(id === key));
              body.hidden = id !== key;
            }
            if (panel.scrollTop) panel.scrollTo({top:0,behavior:"instant"});
          };
          function tab(key,label) {
            const button = nav.createEl('button',{text:language === 'en' ? localizeLabel(label) : label});
            const body = panel.createDiv({cls:'agPrefsPage'});
            button.onclick = () => select(key);
            tabs.set(key,{button,body});
            return body;
          }
          function group(body,name) {
            const card = body.createDiv({cls:'agPrefsGroup'});
            card.createEl('h3',{text:name});
            return card;
          }
          function guide(card,title,lines) {
            const details = card.createEl('details',{cls:'agPrefsGuide'});
            details.createEl('summary',{text:title});
            const list = details.createEl('ul');
            for (const text of lines) list.createEl('li',{text});
          }
          function action(group, name, description, label, handler, navigate = false) {
            new Setting(group).setName(name).setDesc(description).addButton(button =>
              button.setButtonText(label).onClick(async () => {
                button.setDisabled(true);
                try {
                  if (navigate) plugin.app.setting.close();
                  let leaf = plugin.app.workspace.getLeavesOfType(type)[0];
                  if (!leaf) {
                    leaf = plugin.app.workspace.getLeaf('tab');
                    await leaf.setViewState({type,active:navigate});
                  }
                  if (navigate) await plugin.app.workspace.revealLeaf(leaf);
                  const view = leaf.view;
                  const controls = view.contentEl.afterglowSettings;
                  if (!controls) throw Error('片库尚未就绪，请检查同步进度。');
                  host.classList.add('ag');
                  try { await controls.show(host, () => handler(controls,view)); }
                  finally { if (!host.querySelector('dialog')) host.classList.remove('ag'); }
                } catch (error) { new Notice(error.message); }
                finally { button.setDisabled(false); }
              }));
          }
          const about = tab('about','认识 Afterglow');
          const libraryPage = tab('library','片库同步');
          const doubanPage = tab('douban','豆瓣与海报');
          const filesPage = tab('files','导入与备份');
          const audioPage = tab('audio','音效');
          select(tabs.has(this.activeSection) ? this.activeSection : 'about');

          const intro = about.createDiv({cls:'agIntro'});
          const marquee = intro.createDiv({cls:'agIntroMarquee'});
          marquee.createEl('h2',{text:'散场之后，留一张票根'});
          marquee.createEl('p',{text:'日子过得快，偶尔也想静下来，看一部值得慢慢品味的电影。散场后，或许只记得一帧光影、一段感受。把它们珍藏在 Afterglow，留给下一次重看的自己。'});
          const ticket = marquee.createEl('canvas',{cls:'agIntroTicket'});
          ticket.setAttribute('role','img');
          ticket.setAttribute('aria-label','《海上钢琴师》观影票根示例，2024 年 12 月 24 日，五星');
          printTicket(ticket, {
            title:language==='en'?'The Legend of 1900':'海上钢琴师',director:language==='en'?'Giuseppe Tornatore':'朱塞佩·托纳多雷',stars:5,tags:language==='en'?'Drama · Music':'剧情 · 音乐',
          }, '001', '2024-12-24', 0, null, null, 1, 0, language);
          marquee.createEl('small',{text:'在「观影票根」里挑一帧喜欢的画面，印上日期和星级，下载珍藏。'});
          const highlights = intro.createDiv({cls:'agIntroFeatures'});
          function highlight(symbol,name,description) {
            const item = highlights.createDiv({cls:'agIntroFeature'});
            icon(item,symbol);
            const copy = item.createDiv();
            copy.createEl('strong',{text:name});
            copy.createEl('p',{text:description});
          }
          highlight('bean','豆瓣影仓','同步预览豆瓣记录，核对后导入片库，把评分、短评和海报一起带回来。');
          highlight('calendar','观影日历','翻回那年冬天，看看那晚看了什么，也看看自己重温了几次。');

          const flow = about.createDiv({cls:'agIntroFlow'});
          flow.createEl('strong',{text:'从一帧画面到一张票根'});
          const line = flow.createEl('p',{text:'在 Chrome 里用观影笔记插件 '});
          const extension = line.createEl('a',{text:'VideoNote Pro'});
          extension.href = 'https://chromewebstore.google.com/detail/videonote-pro/acddegljopcjkckaomdccoaanmamkkhc?hl=zh-CN&utm_source=ext_sidebar';
          extension.target = '_blank';
          extension.rel = 'noopener noreferrer';
          extension.setAttribute('aria-label','在 Chrome 网上应用店查看 VideoNote Pro');
          line.append('，把电影里喜欢的一帧截到 Obsidian 笔记里，写下一段感受。再用这一帧做 Afterglow 的影片封面，把那晚的心情一起珍藏。');

          const cloud = group(libraryPage,'仓库同步');
          const oneDrive = /^onedrive/i.test(provider || '');
          const status = !remote ? '未启用' : oneDrive ? '已选择 OneDrive' : '请核对同步服务';
          const service = new Setting(cloud).setName('Remotely Save')
            .setDesc('片库、设置和素材随仓库同步。上传进度可在 Remotely Save 中查看。');
          service.controlEl.createSpan({cls:'agProviderStatus',text:status});
          const largest = plugin.app.vault.getFiles().reduce((size,file) =>
            file.path.startsWith(libraryFolder + '/') ? Math.max(size,file.stat.size) : size,0);
          if (settings?.skipSizeLargerThan > 0 && largest > settings.skipSizeLargerThan)
            new Setting(cloud).setName('部分素材超出同步上限').setDesc('请将文件大小上限调到 ' + Math.ceil(largest/1048576) + ' MB 以上。');
          guide(cloud,'需要同步哪些文件？',[
            'Afterglow/资料，包含片库、豆瓣预览、设置和素材。',
            'Afterglow/附件/海报，或你在「管理海报」中选择的目录。',
            '观影随笔及其引用的附件。',
          ]);
          const devices = group(libraryPage,'切换设备');
          action(devices,'重新读取片库','等同步完成后载入最新记录。请错开两台设备的编辑时间。','重新读取',async (_,view) => view.onOpen());
          const collection = group(doubanPage,'豆瓣账号');
          action(collection,'豆瓣影仓','同步预览，核对并导入观影记录。','前往影仓', controls => controls.douban(), true);
          const posters = group(doubanPage,'海报缓存');
          action(posters,'本地海报','设置自动缓存、保存目录或修复全部海报。','管理海报', controls => controls.sync());
          guide(posters,'如何补齐缺失的海报？',[
            '在「管理海报」启用自动缓存，保存后到豆瓣影仓点击「同步预览」。',
            '如果预览仍显示默认封面，回到「管理海报」点击「修复全部海报」。',
            '检查并导入对应影片，已有海报会优先保留。也可在编辑记录中手动上传。',
          ]);
          const backups = group(filesPage,'片库备份');
          action(backups,'导出备份','将影片与观影记录保存为 JSON 文件。','导出', controls => controls.transfer(false,'export'));
          action(backups,'从备份导入','先预览变更，再确认合并。','选择文件', controls => controls.transfer(false,'file'));
          const tables = group(filesPage,'观影表格');
          action(tables,'粘贴表格','从 Excel 或 WPS 复制观影记录。','导入表格', controls => controls.transfer(false,'paste'));
          const audioHost = group(audioPage,'放映机音效');
          audioHost.classList.add('afterglowAudioSettings');
          const renderAudio = async () => {
            try {
              const current = plugin.app.workspace.getLeavesOfType(type)[0]?.view.contentEl?.afterglowSettings;
              if (current) return current.nativeSound(audioHost, Setting);
              const {library} = await vaultLibrary(plugin);
              if (!audioHost.isConnected) return;
              const data = library.current || {rows:[],prefs:{}};
              this.standaloneAudio = audioControls({
                getPrefs: () => data.prefs || {},
                soundFile:readSoundFile,
                saveSound: async changes => {
                  const prefs = {...data.prefs,...changes};
                  await library.write({...data,prefs});
                  data.prefs = prefs;
                },
              });
              this.standaloneAudio.nativeSettings(audioHost, Setting);
            } catch (error) { audioHost.textContent = error.message; }
          };
          const loadAudio = () => {
            if (audioHost.dataset.loaded) return;
            audioHost.dataset.loaded = 'true';
            renderAudio();
          };
          tabs.get('audio').button.addEventListener('click',loadAudio);
          if (this.activeSection === 'audio') loadAudio();
        }
      }(this.app,this));
      this.addCommand({id:'reload-library',name:localStorage.getItem(prefsLanguageKey)==='zh-CN'?'重新读取仓库中的片库':localizeLabel('重新读取仓库中的片库'),callback:async () => {
        for (const leaf of this.app.workspace.getLeavesOfType(type)) await leaf.view.onOpen();
      }});
      this.addRibbonIcon('film', 'Afterglow', open);
      this.addCommand({ id: 'open', name: localStorage.getItem(prefsLanguageKey)==='zh-CN'?'打开影库':localizeLabel('打开影库'), callback: open });
    }
  };
}

