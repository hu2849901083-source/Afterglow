const { showDramaFlag, tagName, dramaFlags, flagFor, displayTags } = require('../domain/tags');
const { el } = require('../ui/elements');

function createTags(cinemaView) {
  function colorFor(label, colors = cinemaView.prefs.colors) {
    let ix = [...label].reduce((n, c) => (Math.imul(n, 37) ^ c.charCodeAt(0)) | 0, 13);
    ix = ix ^ (ix >>> 5);
    return /^#[0-9a-f]{6}$/i.test(colors?.[label])
      ? colors[label]
      : cinemaView.colorSet[Math.abs(ix) % cinemaView.colorSet.length] || cinemaView.colorSet[0];
  }

  function tint(node, label, colors) {
    node.style.setProperty('--tint', colorFor(label, colors));
    node.classList.add('chip');
    showDramaFlag(node, label);
    return node;
  }

  function tagEditor(p, z, colors) {
    const area = el(p, 'div', 'labelEdit');
    let tags = new Set((z.tags || '').split(/\s+/).filter(Boolean).map(tagName));
    const types = ['纪录片','爱情','剧情','喜剧','悬疑','科幻','动作','犯罪','动画','惊悚','历史'];
    function tagOptions() {
      const options = new Set([...dramaFlags.keys(), ...types]);
      for (const row of cinemaView.rows) {
        if (row.id === z.id) continue;
        for (const tag of (row.tags || '').split(/\s+/)) if (tag) options.add(tagName(tag));
      }
      for (const tag of tags) options.add(tag);
      return options;
    }
    let tray = el(area, 'div', 'tagtray'),
      panel = el(area, 'div', 'tagpanel');
    panel.setAttribute('popover', 'auto');
    panel.classList.add('tagFloat');
    function change(label) {
      panel.replaceChildren();
      panel.classList.toggle('colorCompact', !!label && !flagFor(label));
      panel.hidden = false;
      if (!panel.matches(':popover-open')) panel.showPopover();
      const rect = tray.getBoundingClientRect();
      panel.style.left = Math.max(12, Math.min(rect.left, innerWidth - 372)) + 'px';
      panel.style.top = Math.max(12, Math.min(rect.bottom + 8, innerHeight - 350)) + 'px';
      if (label && flagFor(label)) {
        el(panel, 'strong', '', '剧种');
        const choices = el(panel, 'div', 'tagGroup tagFlags');
        for (const country of dramaFlags.keys()) {
          const choice = tint(cinemaView.btn(choices, country, () => {
            tags.delete(label);
            tags.add(country);
            render();
            panel.hidePopover();
          }), country, colors);
          choice.setAttribute('aria-pressed', String(flagFor(country) === flagFor(label)));
        }
        cinemaView.btn(panel, '移除此标签', () => {
          tags.delete(label);
          render();
          panel.hidePopover();
        });
      } else if (label) {
        el(panel, 'strong', '', '标签颜色');
        const palettes = [
          ['莫兰迪', ['#a9a59a','#b7a29a','#9ca99b','#9ba9b4','#aaa0b4','#b7ac92','#b998a1','#8b9c9b','#b4b59b','#9c9690']],
          ['暖胶片', ['#c4956e','#c5ac76','#9ca780','#829da0','#b78d88','#a5947e','#b57c65','#d0b693','#8e9273','#9a8b9f']],
        ];
        function color(value) {
          colors[label] = value;
          render();
        }
        for (const [name, values] of palettes) {
          el(panel, 'small', 'tagGroupTitle', name);
          const swatches = el(panel, 'div', 'swatches');
          for (const value of values) {
            const swatch = cinemaView.btn(swatches, '', () => { color(value); change(label); });
            swatch.style.background = value;
            swatch.title = value;
            swatch.setAttribute('aria-label', value);
            swatch.classList.toggle('chosen', colorFor(label, colors) === value);
          }
        }
        el(panel, 'small', 'tagGroupTitle', '自选颜色 · RGB');
        const controls = el(panel, 'div', 'rgbControls');
        const preview = el(controls, 'label', 'colorPreview');
        preview.style.setProperty('--preview-color', colorFor(label, colors));
        const spectrum = el(preview, 'input');
        spectrum.type = 'color';
        spectrum.value = colorFor(label, colors);
        spectrum.setAttribute('aria-label', '自选颜色谱');
        const channels = [];
        const current = colorFor(label, colors);
        for (const [index, name] of ['R','G','B'].entries()) {
          const field = el(controls, 'label', '', name);
          const input = el(field, 'input');
          input.type = 'number'; input.min = 0; input.max = 255;
          input.value = parseInt(current.slice(1 + index * 2, 3 + index * 2), 16);
          input.setAttribute('aria-label', name);
          channels.push(input);
          input.oninput = () => {
            if (channels.some(channel => channel.value === '' || !channel.validity.valid)) return;
            const value = '#' + channels.map(channel => Number(channel.value).toString(16).padStart(2,'0')).join('');
            spectrum.value = value;
            preview.style.setProperty('--preview-color', value);
            color(value);
          };
        }
        spectrum.oninput = () => {
          preview.style.setProperty('--preview-color', spectrum.value);
          color(spectrum.value);
          channels.forEach((channel, index) => channel.value = parseInt(spectrum.value.slice(1 + index * 2, 3 + index * 2), 16));
        };
        cinemaView.btn(panel, '移除此标签', () => {
          tags.delete(label);
          panel.hidePopover();
          render();
        });
      } else {
        let input = el(panel, 'input');
        input.placeholder = '搜索或新建标签';
        let list = el(panel, 'div', 'tagoptions');
        function add(t) {
          for (let v of t
            .trim()
            .split(/[\s，,、]+/)
            .filter(Boolean)) {
            if (v.length > 48) continue;
            tags.add(v);
          }
          render();
          update();
        }
        input.onkeydown = (e) => {
          if (e.key === 'Enter' && !e.isComposing) {
            e.preventDefault();
            add(input.value);
          }
        };
        const update = () => {
          list.replaceChildren();
          const options = tagOptions();
          const query = input.value.trim();
          function group(title, values, className) {
            if (!values.length) return;
            if (title) el(list, 'small', 'tagGroupTitle', title);
            const section = el(list, 'div', 'tagGroup ' + className);
            for (const value of values) {
              const button = tint(cinemaView.btn(section, value, () => {
                if (tags.has(value)) {
                  tags.delete(value);
                  render();
                  update();
                } else add(value);
              }), value, colors);

              button.setAttribute('aria-pressed', String(tags.has(value)));
            }
          }
          if (query) {
            group('', [...options].filter(v => v.includes(query)), 'tagMatches');
            if (!options.has(query)) cinemaView.btn(list, '＋ 新建', () => add(query));
          } else {
            group('剧种', [...dramaFlags.keys()], 'tagFlags');
            group('类型', [...options].filter(tag => !flagFor(tag)), 'tagTypes');
          }
        };
        input.oninput = update;
        update();
        input.focus();
      }
    }
    function render() {
      tray.replaceChildren();
      for (let t of displayTags([...tags].join(' '))) {
        let b = tint(
          cinemaView.btn(tray, t, () => change(t)),
          t,
          colors,
        );
        if (!flagFor(t)) b.title = t + ' · 修改颜色或移除';

      }
      cinemaView.btn(tray, '＋ 标签', () => change(), 'tagAdd');
    }
    render();
    panel.hidden = true;
    return (genres = []) => {
      if (!tags.size) {
        for (const genre of [genres].flat()) {
          if (typeof genre === 'string' && genre.trim()) tags.add(genre.trim());
        }
        if (tags.size) render();
      }
      return [...tags].join(' ');
    };
  }

  return { colorFor, tint, tagEditor };
}

module.exports = { createTags };
