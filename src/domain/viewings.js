const today = () => {
  let d = new Date();
  return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
function watchNumber(number) {
  return number === 1 ? '初看' : number + '刷';
}
function viewingDays(row) {
  return [...new Set([row.date, ...(row.replays || [])].filter(Boolean))].sort();
}
function withViewings(row, days) {
  const [date = '', ...replays] = [...new Set(days)].sort();
  return { ...row, date, replays };
}
function orderedFilm(row) {
  if (!row.replays?.length) return row;
  const days = viewingDays(row);
  if (days.length === row.replays.length + 1 && days[0] === row.date &&
      row.replays.every((value, i) => days[i + 1] === value)) return row;
  return withViewings(row, days);
}

module.exports = { watchNumber, withViewings, viewingDays, today, orderedFilm };
