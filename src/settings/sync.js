const { Setting } = require('obsidian');
const { libraryFolder, resourceFolder } = require('../vault/library');

function renderSync({ group, guide, action, libraryPage, remote, provider, settings, plugin }) {
  const cloud = group(libraryPage,'仓库同步');
  const oneDrive = /^onedrive/i.test(provider || '');
  const status = !remote ? '未启用' : oneDrive ? '已选择 OneDrive' : '请核对同步服务';
  const service = new Setting(cloud).setName('Remotely Save')
    .setDesc('片库、设置和素材随仓库同步。上传进度可在 Remotely Save 中查看。');
  service.controlEl.createSpan({cls:'agProviderStatus',text:status});
  const largest = plugin.app.vault.getFiles().reduce((size,file) =>
    (file.path.startsWith(libraryFolder + '/') || file.path.startsWith(resourceFolder + '/')) ? Math.max(size,file.stat.size) : size,0);
  if (settings?.skipSizeLargerThan > 0 && largest > settings.skipSizeLargerThan)
    new Setting(cloud).setName('部分素材超出同步上限').setDesc('请将文件大小上限调到 ' + Math.ceil(largest/1048576) + ' MB 以上。');
  guide(cloud,'需要同步哪些文件？',[
    'Afterglow/数据，包含片库、豆瓣预览和设置。',
    'Afterglow/资源，海报、剧照和音效按内容去重保存。',
    '观影随笔及其引用的附件。',
  ]);
  const devices = group(libraryPage,'切换设备');
  action(devices,'重新读取片库','等同步完成后载入最新记录。请错开两台设备的编辑时间。','重新读取',async (_,view) => view.onOpen());
}

module.exports = { renderSync };
