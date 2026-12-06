import { defaults, scenarioDefaults, simulate } from '../config/scenario.mjs';

export function drawScenario(canvas) {
  if (canvas.hidden) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const css = getComputedStyle(canvas);
  const color = key => css.getPropertyValue(key).trim();
  const options = scenarioDefaults();
  const { horizon } = options;
  const curves = Object.values(defaults.presets).map(growth => simulate({ ...options, growth }).samples);
  const [slow, reference, fast] = curves;
  const left = 52;
  const right = width - 17;
  const top = 25;
  const bottom = height - 36;
  const maximum = Math.ceil(Math.log10(Math.max(options.requirement, fast.at(-1).capability)));
  const minimum = Math.floor(Math.log10(options.initial));
  const x = year => left + year / horizon * (right - left);
  const y = value => bottom - (Math.log10(value) - minimum) / (maximum - minimum) * (bottom - top);
  ctx.font = '11px system-ui';
  ctx.fillStyle = color('--muted');
  ctx.strokeStyle = color('--line');
  for (let exponent = minimum; exponent <= maximum; exponent++) {
    const tick = 10 ** exponent;
    ctx.beginPath();
    ctx.moveTo(left, y(tick));
    ctx.lineTo(right, y(tick));
    ctx.stroke();
    ctx.fillText(String(tick), 8, y(tick) + 4);
  }
  ctx.fillText('Today', left, bottom + 19);
  ctx.textAlign = 'right';
  ctx.fillText('+' + horizon + ' years', right, bottom + 19);
  ctx.beginPath();
  ctx.moveTo(x(0), y(slow[0].capability));
  for (const point of slow) ctx.lineTo(x(point.year), y(point.capability));
  for (const point of [...fast].reverse()) ctx.lineTo(x(point.year), y(point.capability));
  ctx.closePath();
  ctx.fillStyle = color('--capability');
  ctx.globalAlpha = .15;
  ctx.fill();
  ctx.globalAlpha = 1;

  for (const { field, stroke, pattern } of [
    { field: 'capability', stroke: '--capability', pattern: [7, 5] },
    { field: 'threshold', stroke: '--threshold', pattern: [3, 4] },
  ]) {
    ctx.beginPath();
    ctx.lineWidth = 2;
    ctx.strokeStyle = color(stroke);
    ctx.setLineDash(pattern);
    reference.forEach((point, index) => {
      if (index) ctx.lineTo(x(point.year), y(point[field]));
      else ctx.moveTo(x(point.year), y(point[field]));
    });
    ctx.stroke();
  }
}
