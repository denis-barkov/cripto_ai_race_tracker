export function drawRace(canvas, { past = [], projection = [], envelope = [], milestones = [], selected = null, crossing = null }) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (canvas.hidden || !width || !height) return null;
  const points = [...past, ...projection];
  if (!points.length) return null;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const css = getComputedStyle(canvas);
  const color = name => css.getPropertyValue(name).trim();
  const left = width < 420 ? 44 : 55;
  const right = width - 20;
  const top = 22;
  const bottom = height - 36;
  const start = points[0].year;
  const end = points.at(-1).year;
  const projected = projection.length > 0;
  const values = [...points, ...envelope.flat()].flatMap(p => [p.capability, p.threshold]);
  const highest = Math.max(...values);
  const step = 10 ** Math.floor(Math.log10(highest / 4));
  const tick = [1, 2, 2.5, 5, 10].map(value => value * step).find(value => value >= highest / 4);
  const ceiling = Math.ceil(highest / tick) * tick;
  const lower = Math.floor(Math.log10(Math.min(...values)));
  const upper = Math.max(lower + 1, Math.ceil(Math.log10(highest)));
  const stride = Math.max(1, Math.ceil((upper - lower) / 5));
  const ticks = projected
    ? Array.from({ length: Math.floor((upper - lower) / stride) + 1 }, (_, index) => 10 ** (lower + index * stride))
    : Array.from({ length: Math.round(ceiling / tick) + 1 }, (_, index) => index * tick);
  const x = year => left + (year - start) / (end - start || 1) * (right - left);
  const y = value => bottom - (projected ? (Math.log10(value) - lower) / (upper - lower) : value / ceiling) * (bottom - top);

  ctx.font = '11px system-ui';
  ctx.fillStyle = color('--muted');
  ctx.strokeStyle = color('--line');
  const number = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
  for (const value of ticks) {
    const row = y(value);
    ctx.beginPath();
    ctx.moveTo(left, row);
    ctx.lineTo(right, row);
    ctx.stroke();
    ctx.fillText(number.format(value), 7, row + 4);
  }
  ctx.textAlign = 'center';
  const tickLabels = projection.length ? [
    ...(start < 0 && width > 420 ? [{ year: start, label: past[0].label }] : []),
    { year: 0, label: 'Now' }, { year: end / 2, label: '+' + Math.round(end / 2) + 'y' }, { year: end, label: '+' + end + 'y' },
  ] : [...new Set([0, Math.floor((past.length - 1) / 3), Math.floor((past.length - 1) * 2 / 3), past.length - 1])]
    .map(index => ({ year: past[index].year, label: past[index].label }));
  for (const mark of tickLabels) ctx.fillText(mark.label, Math.min(right - 12, Math.max(left + 4, x(mark.year))), bottom + 23);

  function line(data, field, paint, dash = [], opacity = 1) {
    if (!data.length) return;
    ctx.beginPath();
    data.forEach((point, index) => {
      if (index) ctx.lineTo(x(point.year), y(point[field]));
      else ctx.moveTo(x(point.year), y(point[field]));
    });
    ctx.strokeStyle = color(paint);
    ctx.lineWidth = 2.5;
    ctx.setLineDash(dash);
    ctx.globalAlpha = opacity;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  function region(upper, lower, opacity) {
    if (!upper.length || !lower.length) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, right - left, bottom - top);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(x(upper[0].year), y(upper[0].capability));
    for (const point of upper) ctx.lineTo(x(point.year), y(point.capability));
    for (const point of [...lower].reverse()) ctx.lineTo(x(point.year), y(point.capability));
    ctx.closePath();
    ctx.globalAlpha = opacity;
    ctx.fillStyle = color('--capability');
    ctx.fill();
    ctx.restore();
  }

  const isFuture = projection.length > 0;
  if (isFuture) {
    region(envelope[1] ?? [], envelope[0] ?? [], .13);
    ctx.strokeStyle = color('--muted');
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(x(0), top);
    ctx.lineTo(x(0), bottom);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    region(past, past.map(point => ({ ...point, capability: 0 })), .09);
  }
  line(past, 'threshold', '--threshold', [], isFuture ? .28 : 1);
  line(past, 'capability', '--capability', [], isFuture ? .28 : 1);
  line(projection, 'threshold', '--threshold', [3, 5]);
  line(projection, 'capability', '--capability', [8, 5]);

  for (const point of milestones) {
    const center = x(point.year);
    const level = y(point.capability);
    ctx.strokeStyle = color('--capability');
    ctx.fillStyle = color('--surface');
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(center, level - 4);
    ctx.lineTo(center + 4, level);
    ctx.lineTo(center, level + 4);
    ctx.lineTo(center - 4, level);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function dot(point, field, paint, square = false) {
    ctx.fillStyle = color('--surface');
    ctx.strokeStyle = color(paint);
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (square) ctx.rect(x(point.year) - 3.5, y(point[field]) - 3.5, 7, 7);
    else ctx.arc(x(point.year), y(point[field]), 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  if (isFuture && crossing) dot(crossing, 'capability', '--capability');
  if (selected) {
    ctx.strokeStyle = color('--muted');
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(x(selected.year), top);
    ctx.lineTo(x(selected.year), bottom);
    ctx.stroke();
    ctx.setLineDash([]);
    dot(selected, 'capability', '--capability');
    dot(selected, 'threshold', '--threshold', true);
  }
  return { x, points: isFuture ? projection : past };
}
