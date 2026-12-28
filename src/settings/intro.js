const { openDemoPreview } = require('./demo-preview');
const { printTicket } = require('../ticket/print');
const { introPoster } = require('./artwork');
const { icon } = require('../ui/elements');

function renderIntro({ panel, language, about, demoAvailable = true }) {

  if (demoAvailable) {
  const preview = about.createDiv({cls:'agDemoPreviewEntry'});
  preview.createEl('strong',{text:language==='en'?'Explore the first-use screen':'体验首次使用'});
  const button = preview.createEl('button',{cls:'agDemoPreviewButton',text:language==='en'?'Preview demo':'预览 Demo'});
  button.onclick = () => openDemoPreview(panel,language);
  }
  const intro = about.createDiv({cls:'agIntro'});
  const marquee = intro.createDiv({cls:'agIntroMarquee'});
  marquee.createEl('h2',{text:'散场之后，留一张票根'});
  marquee.createEl('p',{text:'日子过得快，偶尔也想静下来，看一部值得慢慢品味的电影。散场后，或许只记得一帧光影、一段感受。把它们珍藏在 Afterglow，留给下一次重看的自己。'});
  const ticket = marquee.createEl('canvas',{cls:'agIntroTicket'});
  ticket.setAttribute('role','img');
  ticket.setAttribute('aria-label','《肖申克的救赎》观影票根示例，2024 年 3 月 4 日，五星');
  const sample = {
    title:language==='en'?'The Shawshank Redemption':'肖申克的救赎',director:language==='en'?'Frank Darabont':'弗兰克·德拉邦特',stars:5,tags:language==='en'?'Drama · Crime':'剧情 · 犯罪',
  };
  const renderTicket = poster => printTicket(ticket, sample, '001', '2024-03-04', 0, poster, null, 1, 0, language);
  renderTicket(null);
  const poster = new Image();
  poster.onload = () => {
    if (panel.contains(ticket)) renderTicket(poster);
  };
  poster.src = introPoster;
  marquee.createEl('small',{text:'在「观影票根」里挑一帧喜欢的画面，印上日期和星级，下载珍藏。'});
  const highlights = intro.createDiv({cls:'agIntroFeatures'});
  function highlight(symbol,name,description) {
    const item = highlights.createDiv({cls:'agIntroFeature'});
    icon(item,symbol);
    const copy = item.createDiv();
    copy.createEl('strong',{text:name});
    copy.createEl('p',{text:description});
  }
  highlight('bean','豆瓣影仓','同步预览豆瓣记录，核对后导入片库，把评分、短评和海报一起带回来。');
  highlight('calendar','观影日历','翻回那年冬天，看看那晚看了什么，也看看自己重温了几次。');

  const flow = about.createDiv({cls:'agIntroFlow'});
  flow.createEl('strong',{text:'从一帧画面到一张票根'});
  const line = flow.createEl('p',{text:'在 Chrome 里用观影笔记插件 '});
  const extension = line.createEl('a',{text:'VideoNote Pro'});
  extension.href = 'https://chromewebstore.google.com/detail/videonote-pro/acddegljopcjkckaomdccoaanmamkkhc?hl=zh-CN&utm_source=ext_sidebar';
  extension.target = '_blank';
  extension.rel = 'noopener noreferrer';
  extension.setAttribute('aria-label','在 Chrome 网上应用店查看 VideoNote Pro');
  line.append('，把电影里喜欢的一帧截到 Obsidian 笔记里，写下一段感受。再用这一帧做 Afterglow 的影片封面，把那晚的心情一起珍藏。');

}

module.exports = { renderIntro };
