import { calendarTicks, timelineLabel } from '../config/scenario.mjs';

export function drawRace(canvas, { origin, past = [], projection = [], envelope = [], scaleSeries = [], baseline = [], numberLabel, milestones = [], events = [], selected = null, crossing = null, tooltip = false }, frame) {
  const width = frame?.width ?? canvas.clientWidth;
  const height = frame?.height ?? canvas.clientHeight;
  if (canvas.hidden || !width || !height) return null;
  const points = [...past, ...projection];
  if (!points.length) return null;
  const dpr = frame ? 1 : window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const css = frame?.palette ?? getComputedStyle(canvas);
  const color = name => css.getPropertyValue(name).trim();
  const left = frame ? 88 : width < 420 ? 48 : 58;
  const right = width - (frame ? 38 : 20);
  const top = frame ? 24 : 22;
  const bottom = height - (frame ? 42 : 36);
  const start = points[0].year;
  const end = points.at(-1).year;
  const projected = projection.length > 0;
  const values = [...points, ...envelope.flat(), ...scaleSeries.flat()].flatMap(p => [p.capability, p.threshold]);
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
  if (projected && Math.log10(ticks.at(-1)) < upper) ticks.push(10 ** upper);
  const x = year => left + (year - start) / (end - start || 1) * (right - left);
  const y = value => bottom - (projected ? (Math.log10(value) - lower) / (upper - lower) : value / ceiling) * (bottom - top);

  ctx.font = (frame ? '600 22' : '11') + 'px Inter Variable, system-ui';
  ctx.fillStyle = color('--muted');
  ctx.strokeStyle = color('--line');
  ctx.lineWidth = frame ? 1.5 : 1;
  const number = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
  const format = numberLabel ?? (value => number.format(value));
  for (const value of ticks) {
    const row = y(value);
    ctx.beginPath();
    ctx.moveTo(left, row);
    ctx.lineTo(right, row);
    ctx.stroke();
    ctx.fillText(format(value), frame ? 15 : 7, row + (frame ? 7 : 4));
  }
  ctx.textAlign = 'center';
  const labelCount = frame ? 6 : width >= 620 ? 8 : width >= 380 ? 5 : 4;
  const tickLabels = projection.length ? calendarTicks(origin, end, labelCount)
    : [...new Set(Array.from({ length: labelCount }, (_, index) => Math.round(index * (past.length - 1) / (labelCount - 1))))]
      .map(index => ({ year: past[index].year, label: past[index].label }));
  for (const mark of tickLabels) {
    const halfLabel = ctx.measureText(mark.label).width / 2;
    ctx.fillText(mark.label, Math.min(width - halfLabel - 4, Math.max(halfLabel + 4, x(mark.year))),
      bottom + (frame ? 33 : 23));
  }

  function line(data, field, paint, dash = [], opacity = 1) {
    if (!data.length) return;
    ctx.beginPath();
    data.forEach((point, index) => {
      if (index) ctx.lineTo(x(point.year), y(point[field]));
      else ctx.moveTo(x(point.year), y(point[field]));
    });
    ctx.strokeStyle = color(paint);
    ctx.lineWidth = frame ? 5 : 2.5;
    ctx.lineCap = frame ? 'round' : 'butt';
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
    const fill = ctx.createLinearGradient(0, top, 0, bottom);
    fill.addColorStop(0, color('--capability'));
    fill.addColorStop(1, 'transparent');
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
  }

  const isFuture = projection.length > 0;
  if (isFuture) {
    region(envelope[1] ?? [], envelope[0] ?? [], frame ? .24 : .13);
    if (!frame) {
      ctx.strokeStyle = color('--muted');
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(x(0), top);
      ctx.lineTo(x(0), bottom);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  } else {
    region(past, past.map(point => ({ ...point, capability: 0 })), .09);
  }
  line(past, 'threshold', '--threshold', [], isFuture ? .28 : 1);
  line(past, 'capability', '--capability', [], isFuture ? .28 : 1);
  line(baseline, 'threshold', '--muted', [3, 6], .7);
  line(projection, 'threshold', '--threshold', frame ? [9, 10] : [3, 5]);
  line(projection, 'capability', '--capability', frame ? [] : [8, 5]);

  for (const event of events) {
    if (event.kind === 'crossover' || event.kind === 'sample') continue;
    const offset = x(event.year);
    const paint = color(event.kind === 'roadmap' ? '--quantum' : '--threshold');
    ctx.beginPath();
    ctx.moveTo(offset, top + 4);
    ctx.lineTo(offset, bottom);
    ctx.strokeStyle = paint;
    ctx.lineWidth = 1;
    ctx.globalAlpha = .42;
    ctx.setLineDash(event.kind === 'roadmap' ? [2, 4] : [6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.fillStyle = paint;
    ctx.fillRect(offset - 2.5, top + 1, 5, 5);
  }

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
    ctx.lineWidth = frame ? 4 : 2;
    ctx.beginPath();
    if (square) ctx.rect(x(point.year) - 3.5, y(point[field]) - 3.5, 7, 7);
    else ctx.arc(x(point.year), y(point[field]), frame ? 8 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  if (isFuture && crossing) {
    const center = x(crossing.year);
    const level = y(crossing.capability);
    const label = timelineLabel(origin, crossing.year, end);
    ctx.beginPath();
    ctx.strokeStyle = color('--muted');
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 6]);
    ctx.moveTo(center, level);
    ctx.lineTo(center, bottom);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = (frame ? '700 22' : '700 12') + 'px Inter Variable, system-ui';
    const labelWidth = ctx.measureText(label).width + (frame ? 30 : 14);
    const labelX = Math.min(right - labelWidth, center + 11);
    const labelY = Math.max(top, level - (frame ? 43 : 27));
    ctx.beginPath();
    ctx.roundRect(labelX, labelY, labelWidth, frame ? 32 : 21, 8);
    ctx.fillStyle = color('--interactive');
    ctx.fill();
    ctx.fillStyle = color('--ink');
    ctx.fillText(label, labelX + labelWidth / 2, labelY + (frame ? 24 : 15));
    dot(crossing, 'capability', '--capability');
  }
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
    if (tooltip) {
      const label = format(selected.capability) + '  /  ' + format(selected.threshold);
      const boxWidth = ctx.measureText(label).width + 18;
      const boxX = Math.max(left, Math.min(right - boxWidth, x(selected.year) + 9));
      const boxY = Math.max(top - 10, Math.min(bottom - 23, y(Math.max(selected.capability, selected.threshold)) - 30));
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxWidth, 23, 5);
      ctx.fillStyle = color('--interactive');
      ctx.strokeStyle = color('--line');
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color('--ink');
      ctx.fillText(label, boxX + boxWidth / 2, boxY + 15);
    }
  }
  return { x, points: isFuture ? projection : past };
}

export function drawAdoption(canvas, { scenario, origin, selected, adoption, finalShare }) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  const css = getComputedStyle(canvas);
  const color = name => css.getPropertyValue(name).trim();
  const x = year => 5 + year / scenario.horizon * (width - 11);
  const y = share => height - 16 - share * (height - 20);
  const activation = scenario.activation === null ? scenario.horizon : Math.min(scenario.activation, scenario.horizon);
  const completion = scenario.activation === null ? scenario.horizon : Math.min(scenario.activation + scenario.migration, scenario.horizon);
  ctx.strokeStyle = color('--line');
  ctx.beginPath();
  ctx.moveTo(x(0), y(0));
  ctx.lineTo(x(scenario.horizon), y(0));
  ctx.stroke();
  ctx.strokeStyle = color('--threshold');
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(x(0), y(0));
  ctx.lineTo(x(activation), y(0));
  ctx.lineTo(x(completion), y(finalShare));
  ctx.lineTo(x(scenario.horizon), y(finalShare));
  ctx.stroke();
  ctx.fillStyle = color('--threshold');
  ctx.beginPath();
  ctx.arc(x(selected), y(adoption), 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '9px system-ui';
  ctx.fillStyle = color('--muted');
  ctx.fillText(timelineLabel(origin, 0, scenario.horizon), x(0), height - 2);
  ctx.textAlign = 'right';
  ctx.fillText(timelineLabel(origin, scenario.horizon, scenario.horizon), x(scenario.horizon), height - 2);
}
