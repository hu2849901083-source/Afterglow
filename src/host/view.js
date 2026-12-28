const { ItemView, requestUrl } = require('obsidian');
const { createPosterCache } = require('../vault/posters');
const { vaultLibrary } = require('../vault/library');
const { doubanBrowser, isDoubanPage, safeWebsite } = require('../douban/browser');
const { cinema } = require('../cinema/index');
const { createNoteHandler, vaultFrames } = require('../vault/notes');
const { readSoundFile } = require('../audio/controls');

function createView(plugin, type, leaf) {
  return new (class extends ItemView {
    getViewType() {
      return type;
    }
    getDisplayText() {
      return 'Afterglow';
    }
    getIcon() {
      return 'film';
    }
    async releaseView() {
      try {
        await this.contentEl.afterglowFlushUi?.();
      } catch (error) {
        console.error('Afterglow 界面状态保存失败', error);
      } finally {
        this.contentEl.onkeydown = null;
        this.contentEl.afterglowCleanup?.();
        this.contentEl.afterglowStopUi?.();
        delete this.contentEl.afterglowStopUi;
        delete this.contentEl.afterglowCleanup;
        delete this.contentEl.afterglowFlushUi;
        delete this.contentEl.afterglowSettings;
      }
    }
    async onClose() {
      this.generation = (this.generation || 0) + 1;
      await this.releaseView();
    }
    async onOpen() {
      const generation = this.generation = (this.generation || 0) + 1;
      await this.releaseView();
      if (generation !== this.generation) return;
      try {
        const storage = await vaultLibrary(plugin);
        if (generation !== this.generation) return;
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
          createNoteHandler(plugin),
          (row) => vaultFrames(plugin.app, row),
          {...data?.prefs,ui:storage.ui},
          preview,
          storage.shelf.write,
          readSoundFile,
          storage.saveUi,
          createPosterCache(plugin.app.vault, storage, douban),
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
        if (generation !== this.generation) return;
        await this.releaseView();
        if (generation !== this.generation) return;
        this.contentEl.replaceChildren();
        this.contentEl.createEl('h3', { text: '影库暂时无法载入' });
        this.contentEl.createEl('p', { text: err.message });
        this.contentEl.createEl('button', { text: '重新加载' }).onclick = () => this.onOpen();
      }
    }
  })(leaf);
}

module.exports = { createView };
