const { el, settingsCard, prefSwitch, icon } = require('../ui/elements');
const { imageData } = require('../vault/notes');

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

module.exports = { audioControls, readSoundFile };
