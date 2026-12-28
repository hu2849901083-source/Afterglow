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

module.exports = { safeWebsite, isDoubanPage, doubanBrowser };
