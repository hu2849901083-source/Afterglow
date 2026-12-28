const { watchNumber } = require('./viewings');

function viewingLabel(row, date) {
  if (!date) return row.status;
  const n = row.replays?.indexOf(date) ?? -1;
  if (n >= 0) return watchNumber(n + 2);
  return watchNumber(1);
}
function formatDate(date) {
  return date ? date.replaceAll('-', '.') : '日期待补';
}
function labels(value) {
  try {
    if (typeof value === 'string' && value.startsWith('[')) value = JSON.parse(value);
  } catch {}
  return Array.isArray(value) ? value.join('、') : value || '';
}

module.exports = { viewingLabel, labels, formatDate };
