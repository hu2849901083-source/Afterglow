const { Plugin, Notice } = require('obsidian');
const { vaultLibrary } = require('./vault/library');
const { createView } = require('./host/view');
const { createSettingsTab } = require('./settings/tab');
const { prefsLanguageKey, localizeLabel } = require('./ui/language');

const type = 'afterglow-cinema';
module.exports = class extends Plugin {
  async onload() {
    const plugin = this;
    let closed = false;
    this.register(() => { closed = true; });
    this.app.workspace.onLayoutReady?.(() => {
      if (closed) return;
      vaultLibrary(this, { upgradeOnly: true }).catch(error => new Notice('Afterglow · ' + error.message, 10000));
    });
    this.registerView(
      type,
      leaf => createView(plugin, type, leaf),
    );
    const open = async () => {
      const workspace = this.app.workspace;
      const leaf = workspace.getLeavesOfType(type)[0] || workspace.getLeaf('tab');
      await leaf.setViewState({ type, active: true });
      await workspace.revealLeaf(leaf);
      return leaf.view;
    };
    this.addSettingTab(createSettingsTab(plugin, type));
    const commandName = value => localStorage.getItem(prefsLanguageKey) === 'zh-CN' ? value : localizeLabel(value);
    this.addCommand({
      id: 'reload-library',
      name: commandName('重新读取仓库中的片库'),
      callback: async () => {
        for (const leaf of this.app.workspace.getLeavesOfType(type)) {
          if (leaf.view?.getViewType?.() === type) await leaf.view.onOpen();
        }
      },
    });
    this.addRibbonIcon('film', 'Afterglow', open);
    this.addCommand({ id: 'open', name: commandName('打开影库'), callback: open });
  }
};
