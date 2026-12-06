export function drawCommunityTrend(canvas, days, selectedDay) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height || days.length < 2) return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  const css = getComputedStyle(canvas);
  const color = key => css.getPropertyValue(key).trim();
  const [start, end] = [Date.parse(days[0].day), Date.parse(days.at(-1).day)];
  const x = day => 26 + (Date.parse(day) - start) / (end - start || 1) * (width - 33);
  const y = share => 5 + (1 - share) * (height - 14);
  ctx.font = '9px system-ui';
  for (const share of [0, .5, 1]) {
    ctx.beginPath();
    ctx.moveTo(26, y(share));
    ctx.lineTo(width - 7, y(share));
    ctx.strokeStyle = color('--line');
    ctx.stroke();
    ctx.fillStyle = color('--muted');
    ctx.fillText(Math.round(share * 100) + '%', 0, y(share) + 3);
  }
  for (const [index, series] of ['--threshold', '--capability', '--muted'].entries()) {
    let previous;
    ctx.strokeStyle = color(series);
    ctx.fillStyle = color(series);
    ctx.lineWidth = 1.5;
    ctx.setLineDash(index === 0 ? [] : index === 1 ? [5, 3] : [2, 3]);
    for (const entry of days) {
      const share = entry.outlook ? entry.outlook[index] / entry.accounts : null;
      if (share == null) { previous = undefined; continue; }
      const point = { x: x(entry.day), y: y(share), day: entry.day };
      if (previous && Date.parse(point.day) - Date.parse(previous.day) === 86_400_000) {
        ctx.beginPath();
        ctx.moveTo(previous.x, previous.y);
        ctx.lineTo(point.x, point.y);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(point.x, point.y, point.day === selectedDay ? 3 : 1.55, 0, Math.PI * 2);
      ctx.fill();
      previous = point;
    }
  }
}
