const { Setting } = require('obsidian');
const { vaultLibrary } = require('../vault/library');
const { audioControls, readSoundFile } = require('../audio/controls');

function renderAudio({ group, audioPage, tabs, plugin, type, tabState }) {
  const audioHost = group(audioPage,'放映机音效');
  audioHost.classList.add('afterglowAudioSettings');
  const { signal } = tabState.scrollEvents;
  const mountControls = async () => {
    try {
      const active = plugin.app.workspace.getLeavesOfType(type).find(leaf => leaf.view?.contentEl?.afterglowSettings);
      const current = active?.view.contentEl.afterglowSettings;
      if (current) return current.nativeSound(audioHost, Setting);
      const {library} = await vaultLibrary(plugin);
      if (!audioHost.isConnected || signal.aborted) return;
      const data = library.current || {rows:[],prefs:{}};
      tabState.standaloneAudio = audioControls({
        getPrefs: () => data.prefs || {},
        soundFile:readSoundFile,
        saveSound: async changes => {
          const prefs = {...data.prefs,...changes};
          await library.write({...data,prefs});
          data.prefs = prefs;
        },
      });
      tabState.standaloneAudio.nativeSettings(audioHost, Setting);
    } catch (error) {
      if (signal.aborted) return;
      delete audioHost.dataset.loaded;
      audioHost.textContent = error.message;
    }
  };
  const loadAudio = () => {
    if (signal.aborted || audioHost.dataset.loaded) return;
    audioHost.dataset.loaded = 'true';
    mountControls();
  };
  tabs.get('audio').button.addEventListener('click',loadAudio,{signal});
  if (tabState.activeSection === 'audio') loadAudio();
}

module.exports = { renderAudio };
