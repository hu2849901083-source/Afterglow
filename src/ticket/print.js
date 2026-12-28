const { viewingLabel, labels, formatDate } = require('../domain/labels');
const { localizeLabel } = require('../ui/language');

const filmWindow = { x: 0, y: 84, w: 800, h: 582 };
function printTicket(canvas, row, index, date, style, poster, crop, scaleFactor = 2, palette = 0, language = 'zh-CN') {
  const en = language === 'en';
  canvas.width = 1500 * scaleFactor;
  canvas.height = 750 * scaleFactor;
  const ctx = canvas.getContext('2d');
  ctx.scale(scaleFactor, scaleFactor);
  const ink = '#192322', paper = '#f4e6c9', red = '#bf4028', gold = '#edc585';
  const serif = '"STZhongsong", "SimSun", "Songti SC", serif';
  const sans = '"Microsoft YaHei", sans-serif';
  const mono = 'Consolas, monospace';
  const title = row.title || (en ? 'Untitled' : '无题');
  const viewing = viewingLabel(row,date);
  const meta = [en ? localizeLabel(viewing) : viewing, en ? localizeLabel(String(row.count || '')) : row.count, en ? localizeLabel(labels(row.tags)) : row.tags].filter(Boolean).join('  ·  ');
  const credits = row.director ? (en ? 'Director / Writer   ' : '导演 / 编剧   ') + labels(row.director) :
    row.cast ? (en ? 'Cast   ' : '主演   ') + labels(row.cast) : '';
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function line(x, y, endX, endY, color, width = 2) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }
  function type(value, x, y, size, color, width, family = mono, weight = 600, align = 'left') {
    let str = String(value);
    ctx.font = weight + ' ' + size + 'px ' + family;
    const measured = ctx.measureText(str).width;
    if (measured > width) {
      ctx.font = weight + ' ' + Math.max(size * 0.62, size * width / measured) + 'px ' + family;
      if (ctx.measureText(str).width > width + 1) {
        const chars = Array.from(str);
        while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop();
        str = chars.join('') + '…';
      }
    }
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y, width);
  }
  function headline(x, y, size, color, width, family, weight) {
    ctx.font = weight + ' ' + size + 'px ' + family;
    if (ctx.measureText(title).width <= width * 1.55) {
      type(title, x, y, size, color, width, family, weight);
      return;
    }
    const chars = Array.from(title);
    let split = Math.ceil(chars.length / 2);
    const boundary = title.indexOf('：');
    if (boundary > title.length * .35 && boundary < title.length * .65)
      split = Array.from(title.slice(0, boundary + 1)).length;
    const lineSize = size * .64;
    type(chars.slice(0, split).join('').trim(), x, y - lineSize * .56, lineSize, color, width, family, weight);
    type(chars.slice(split).join('').trim(), x, y + lineSize * .56, lineSize, color, width, family, weight);
  }
  function art(x, y, w, h) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    if (poster) {
      const scale = Math.max(w / poster.naturalWidth, h / poster.naturalHeight) * (crop?.zoom || 1);
      const pw = scale * poster.naturalWidth, ph = scale * poster.naturalHeight;
      if (crop) {
        const dx = (pw - w) / 2, dy = (ph - h) / 2;
        crop.x = Math.min(dx, Math.max(-dx, crop.x));
        crop.y = Math.min(dy, Math.max(-dy, crop.y));
      }
      ctx.drawImage(poster, x + (w - pw) / 2 + (crop?.x || 0),
        y + (crop ? (h - ph) / 2 + crop.y : (h - ph) * .32), pw, ph);
    } else {
      rect(x, y, w, h, '#224449');
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = ['#f5d293','#eb994f','#c54f35','#963433','#532f37','#18272f'][i];
        ctx.beginPath();
        ctx.arc(x + w * .49, y + h * .46 + i * h * .135, w * .34 + i * w * .058, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let j = 0; j < 48; j++) rect(x, y + h * .5 + j * h / 96, w, 2, '#11273299');
    }
    ctx.restore();
  }
  function stars(x, y, color) {
    if (!row.stars) return;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = k * Math.PI / 5, r = k % 2 ? 9 : 20;
        ctx.lineTo(x + 52 * i + r * Math.sin(a), y - r * Math.cos(a));
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.globalAlpha = i < row.stars ? 1 : .22;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function barcode(x, y, width, height, color) {
    let seed = 123;
    for (const ch of index + date) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    for (let pos = 0; pos < width - 8;) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      const bar = 2 + seed % 7;
      rect(x + pos, y, bar, height, color);
      pos += bar + 2 + (seed >>> 16) % 5;
    }
  }
  function tear(x, color) {
    ctx.setLineDash([10, 11]);
    line(x, 28, x, 722, color);
    ctx.setLineDash([]);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'black';
    for (const y of [0, 750]) {
      ctx.beginPath();
      ctx.arc(x, y, 26, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.beginPath();
  ctx.roundRect(0, 0, 1500, 750, 26);
  ctx.clip();
  if (style === 0) {
    const night = ctx.createLinearGradient(0, 0, 1500, 750);
    night.addColorStop(0, '#32393a');
    night.addColorStop(1, '#0d141c');
    rect(0, 0, 1500, 750, night);
    for (let r = 0; r < 9; r++) {
      ctx.beginPath();
      ctx.arc(263, 283, 207 + r * 5, Math.PI, Math.PI * 2);
      ctx.strokeStyle = '#deb07677';
      ctx.stroke();
    }
    art(73, 90, 380, 570);
    ctx.strokeStyle = gold;
    ctx.strokeRect(64, 81, 398, 588);
    type('A F T E R G L O W    /    CINÉMA', 525, 106, 26, gold, 630);
    line(525, 148, 1158, 148, '#dbb67d88');
    headline(520, 279, 102, '#fff2dc', 640, serif, 900);
    type(meta, 526, 391, 33, gold, 630, sans);
    type(credits, 526, 461, 29, paper, 630, sans, 400);
    stars(545, 552, gold);
    line(525, 605, 1158, 605, '#dbb67d88');
    type(en ? 'KEEPSAKE' : '观 影 纪 念', 526, 655, 26, gold, 192, serif);
    type(formatDate(date), 1158, 655, 39, paper, 350, mono, 600, 'right');
    rect(1216, 0, 284, 750, gold);
    tear(1216, '#60432d');
    type('ADMIT ONE', 1358, 100, 31, ink, 215, mono, 700, 'center');
    type(index, 1358, 321, 105, ink, 220, serif, 700, 'center');
    type(en ? 'CINEMA' : '入 场 券', 1358, 417, 28, ink, 180, serif, 600, 'center');
    barcode(1262, 555, 196, 110, ink);
  } else if (style === 1) {
    rect(0, 0, 1500, 750, paper);
    rect(0, 0, 1500, 130, red);
    type('AFTERGLOW', 55, 70, 78, paper, 650, 'Arial Black, sans-serif', 900);
    type(en ? 'CINEMA TICKET' : '电  影  放  映  券', 1128, 70, 36, paper, 400, serif, 700, 'right');
    art(56, 174, 350, 525);
    type('NO. ' + index, 460, 210, 39, red, 270);
    type('●  ADMIT  01', 1128, 210, 27, ink, 315, mono, 600, 'right');
    line(461, 253, 1128, 253, ink, 4);
    headline(455, 352, 104, ink, 675, sans, 900);
    type(meta, 461, 450, 32, ink, 665, sans);
    type(credits, 461, 513, 29, ink, 665, sans, 400);
    line(461, 571, 1128, 571, ink, 4);
    type(formatDate(date), 461, 644, 50, red, 390);
    stars(892, 644, red);
    rect(1180, 0, 320, 750, red);
    tear(1180, '#702917');
    ctx.save();
    ctx.translate(1340, 375);
    ctx.rotate(Math.PI / 2);
    type('TICKET', 0, -59, 122, paper, 640, 'Arial Black, sans-serif', 900, 'center');
    barcode(-309, 27, 618, 74, paper);
    ctx.restore();
    for (let x of [0, 1500]) {
      ctx.globalCompositeOperation = 'destination-out';
      for (let y = 15; y < 750; y += 30) {
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  } else {
    rect(0, 0, 1500, 750, '#0c171b');
    const schemes = [
      { background: '#193738', accent: '#93dfcd' },
      { background: '#3b2928', accent: '#edbd91' },
      { background: '#263449', accent: '#b1cee4' },
    ];
    const scheme = schemes[palette];
    const mint = scheme.accent;
    for (let y of [20, 692]) {
      ctx.beginPath();
      for (let x = 24; x < 1500; x += 60) ctx.roundRect(x, y, 32, 38, 7);
      ctx.fillStyle = '#dae2d6';
      ctx.fill();
    }
    art(filmWindow.x, filmWindow.y, filmWindow.w, filmWindow.h);
    const shade = ctx.createLinearGradient(0, 84, 0, 666);
    shade.addColorStop(0, '#006d7422');
    shade.addColorStop(.55, '#00212200');
    shade.addColorStop(1, '#041214ed');
    rect(0, 84, 800, 582, shade);
    type('35 MM    ▶    FRAME  ' + index, 45, 615, 26, '#ffffff', 705);
    rect(822, 84, 678, 582, scheme.background);
    type('AFTERGLOW   /   FILM ARCHIVE', 874, 154, 27, mint, 580);
    headline(868, 281, 86, '#fff8e7', 585, serif, 800);
    type(meta, 874, 375, 31, mint, 575, sans);
    type(credits, 874, 438, 27, paper, 575, sans, 400);
    for (let j = 0; j < 57; j++) rect(875 + j * 10, 507, 2, j % 5 ? 10 : 23, mint);
    type(formatDate(date), 874, 593, 43, '#fff8e7', 310);
    stars(1212, 593, mint);
  }
  // Fine grain stays fixed when switching between previews.
  ctx.globalCompositeOperation = 'source-atop';
  let grain = 17;
  for (let i = 0; i < 68000; i++) {
    grain = (grain * 16807) % 2147483647;
    rect(grain % 1500, Math.floor(grain / 1500) % 750, 1.4, 1.4, grain % 2 ? '#ffffff13' : '#00000018');
  }
}

module.exports = { filmWindow, printTicket };
