const { libraryFolder } = require('../vault/library');
const { PluginSettingTab, Setting, Notice } = require('obsidian');
const { watchCinemaScroll } = require('../ui/scroll');
const { prefsLanguageKey, translatePanel, filmLanguageKey, localizeLabel } = require('../ui/language');
const { icon } = require('../ui/elements');
const { renderIntro } = require('./intro');
const { renderSync } = require('./sync');
const { renderPosters } = require('./posters');
const { renderBackup } = require('./backup');
const { renderAudio } = require('./audio');

function createSettingsTab(plugin, type) {
  return new class extends PluginSettingTab {
    hide() {
      this.containerEl.querySelector('.demoPreview')?.close();
      this.scrollEvents?.abort();
      this.standaloneAudio?.dispose();
      this.standaloneAudio = null;
      this.containerEl.querySelectorAll('.afterglowDialogHost dialog[open]').forEach(dialog => dialog.close());
      this.containerEl.removeAttribute('lang');
      this.containerEl.classList.remove('afterglowPreferences');
    }
    display() {
      const panel = this.containerEl;
      this.hide();
      panel.empty();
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
            if (leaf.view?.contentEl?.afterglowSettings && !leaf.view.contentEl.querySelector('dialog[open]'))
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
              const leaves = plugin.app.workspace.getLeavesOfType(type);
              let leaf = leaves.find(item => item.view?.contentEl?.afterglowSettings) || leaves[0];
              if (!leaf || leaf.isDeferred || !leaf.view?.contentEl) {
                leaf ||= plugin.app.workspace.getLeaf('tab');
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
      renderIntro({ panel, language, about });
      const hideDemo = () => {
        panel.querySelector('.demoPreview')?.close();
        panel.querySelector('.agDemoPreviewEntry')?.remove();
      };
      plugin.app.workspace.getLeavesOfType(type).forEach(leaf=>{
        leaf.view?.contentEl?.addEventListener('afterglow-demo-retired',hideDemo,{signal:this.scrollEvents.signal});
      });
      const signal = this.scrollEvents.signal;
      const indexPath = libraryFolder + '/片库.json';
      const checkDemo = async () => {
        const adapter = plugin.app.vault.adapter;
        if (!await adapter.exists(indexPath)) return;
        const data = JSON.parse(await adapter.read(indexPath));
        if (!signal.aborted && (data.rows?.some(row=>!row.demo) || data.prefs?.demoRetired)) hideDemo();
      };
      const check = () => checkDemo().catch(()=>{ if (!signal.aborted) hideDemo(); });
      check();
      const vault = plugin.app.vault;
      if (vault.on && vault.offref) {
        const changed = file => { if (file.path===indexPath) check(); };
        const refs = ['create','modify','rename'].map(name=>vault.on(name,changed));
        signal.addEventListener('abort',()=>refs.forEach(ref=>vault.offref(ref)),{once:true});
      }
      renderSync({ group, guide, action, libraryPage, remote, provider, settings, plugin });
      renderPosters({ group, guide, action, doubanPage });
      renderBackup({ group, action, filesPage });
      renderAudio({ group, audioPage, tabs, plugin, type, tabState: this });
    }
  }(plugin.app, plugin);
}

module.exports = { createSettingsTab };
