const { cinema } = require('../cinema/index');

function openDemoPreview(panel, language) {
  panel.querySelector('.demoPreview')?.close();
  const dialog = panel.createEl('dialog',{cls:'demoPreview'});
  dialog.setAttribute('aria-label',language==='en'?'First-use preview':'首次使用预览');
  const bar = dialog.createDiv({cls:'demoPreviewBar'});
  bar.createEl('strong',{text:language==='en'?'First-use preview':'首次使用预览'});
  const close = bar.createEl('button',{text:language==='en'?'Close':'关闭'});
  close.onclick = () => dialog.close();
  const root = dialog.createDiv({cls:'demoPreviewRoot'});
  root.setAttribute('role','region');
  const stop = () => {
    root.afterglowCleanup?.();
    root.afterglowStopUi?.();
    root.replaceChildren();
    dialog.remove();
  };
  dialog.addEventListener('close',stop,{once:true});
  dialog.addEventListener('cancel',event=>event.stopPropagation());
  dialog.showModal();
  try {
    // All edits stay inside this empty, temporary cinema instance.
    cinema(root, [], async()=>{}, async()=>{throw Error(language==='en'?'Preview is offline':'预览仅展示示例');},
      async()=>null, async()=>[], {mute:true,ui:{page:'放映厅'}});
  } catch(error) {
    dialog.close();
    throw error;
  }
  close.focus();
  return dialog;
}

module.exports = { openDemoPreview };
