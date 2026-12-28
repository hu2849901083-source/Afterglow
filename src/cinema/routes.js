const { safeWebsite, isDoubanPage } = require('../douban/browser');
const { settingsCard, el, icon } = require('../ui/elements');

const sites = ['gaze.red', 'gaze.show', 'gazes.top'];
function createRoutes(cinemaView) {
  function safeRoute(value) {
    return safeWebsite(value.trim());
  }

  function routes() {
    const saved = Array.isArray(cinemaView.prefs.routes) ? cinemaView.prefs.routes : sites.map(host => 'https://' + host + '/');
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
    const d = cinemaView.dialog('自定义观影网址', () => !writing);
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
        const remove = cinemaView.btn(head, '删除', () => { draft.splice(index, 1); show(); });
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
    cinemaView.btn(actions, '添加网址', () => {
      draft.push({name:'', url:''});
      show();
      list.querySelector('section:last-child input').focus();
    });
    cinemaView.btn(actions, '保存全部网址', async () => {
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
        const next = {...cinemaView.prefs, routes:urls};
        await cinemaView.savePreferences(next);
        await cinemaView.closePanel(d);
        if (parent?.open) { await cinemaView.closePanel(parent); await gaze(); }
      } catch (error) {
        message.textContent = '保存失败：' + error.message;
      } finally {
        writing = false;
        if (d.open) for (const control of d.querySelectorAll('button,input')) control.disabled = false;
      }
    }, 'gold');
  }

  async function gaze() {
    const d = cinemaView.dialog('私人放映厅');
    const {body, actions} = settingsCard(d, 'film');
    d.classList.add('linkLauncher');
    const film = el(body, 'section', 'launchFeature');
    const titleRow = el(film, 'div', 'launchTitleRow');
    el(titleRow, 'h3', 'launchFilmTitle', cinemaView.selected.title);
    const copy = cinemaView.btn(titleRow, '复制片名', async () => {
      await navigator.clipboard.writeText(cinemaView.selected.title);
      cinemaView.toast('已复制片名');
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
      const inside = cinemaView.btn(controls, '直接打开', () => isDoubanPage(url) ? cinemaView.openDouban(url) : cinemaView.openWebsite(url), 'launchInside');
      inside.title = '在 Obsidian 中打开';
      icon(inside, 'viewerWindow');
      const outside = cinemaView.btn(controls, '默认浏览器', () => cinemaView.openExternalWebsite(url));
      icon(outside, 'browserGlobe');
    });
    if (!list.children.length) el(list, 'small', 'websiteEmpty', '添加常用网址，让下一场电影随时开场。');
    cinemaView.btn(actions, '自定义网址', () => routeEditor(d), 'gold');
  }

  return { gaze };
}

module.exports = { createRoutes };
