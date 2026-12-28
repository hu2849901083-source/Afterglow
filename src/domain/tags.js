const dramaFlags = new Map([
  ['国产剧','cn'], ['美剧','us'], ['韩剧','kr'], ['日剧','jp'], ['英剧','gb'], ['港台','hktw'],
  ['法国','fr'], ['意大利剧','it'], ['泰国','th'], ['印度','in'],
]);
function tagName(tag) {
  if (tag === '大陆') return '国产剧';
  if (tag === '意大利') return '意大利剧';
  return tag;
}
function flagFor(tag) {
  tag = tagName(tag);
  if (['台剧','台湾','中国台湾','港剧','香港','中国香港'].includes(tag)) return 'hktw';
  if (['中国','中国大陆','国产剧','内地'].includes(tag)) return 'cn';
  return dramaFlags.get(tag);
}
function showDramaFlag(node, tag) {
  const flag = flagFor(tag);
  if (!flag) return;
  node.replaceChildren();
  node.classList.add('dramaFlag', 'flag-' + flag);
  const names = {cn:'国产剧', hktw:'香港/台湾剧', fr:'法国剧', it:'意大利剧', th:'泰剧', in:'印度剧'};
  const label = names[flag] || tag;
  node.setAttribute('aria-label', label);
  node.title = label;
}
const originLabels = new Set([
  '美国','韩国','日本','英国','中国','中国大陆','内地','国产剧','香港','中国香港','台湾','中国台湾','澳门','中国澳门',
  '法国','德国','意大利','西班牙','泰国','印度','俄罗斯','加拿大','澳大利亚','新西兰','新加坡','马来西亚',
  '巴西','墨西哥','丹麦','挪威','瑞典','芬兰','冰岛','波兰','荷兰','比利时','瑞士','奥地利','伊朗','土耳其',
  '港剧','法剧','德剧','泰剧','俄剧','西剧','澳剧','欧美','日韩','港台',
]);
function isOrigin(tag) {
  return dramaFlags.has(tagName(tag)) || originLabels.has(tag) ||
    (tag.endsWith('剧') && originLabels.has(tag.slice(0,-1)));
}
function displayTags(tags) {
  const seenFlags = new Set();
  return (tags || '').split(/\s+/).filter(Boolean)
    .sort((a,b) => Number(isOrigin(b)) - Number(isOrigin(a)))
    .filter(tag => {
      const flag = flagFor(tag);
      if (!flag) return true;
      if (seenFlags.has(flag)) return false;
      seenFlags.add(flag);
      return true;
    });
}

module.exports = { showDramaFlag, tagName, dramaFlags, flagFor, displayTags, isOrigin };
