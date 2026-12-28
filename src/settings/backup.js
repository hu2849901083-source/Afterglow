function renderBackup({ group, action, filesPage }) {
  const backups = group(filesPage,'片库备份');
  action(backups,'导出备份','将影片与观影记录保存为 JSON 文件。','导出', controls => controls.transfer(false,'export'));
  action(backups,'从备份导入','先预览变更，再确认合并。','选择文件', controls => controls.transfer(false,'file'));
  const tables = group(filesPage,'观影表格');
  action(tables,'粘贴表格','从 Excel 或 WPS 复制观影记录。','导入表格', controls => controls.transfer(false,'paste'));
}

module.exports = { renderBackup };
