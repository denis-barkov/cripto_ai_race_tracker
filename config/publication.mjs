import { settings } from './application.mjs';
const hourMs = 3_600_000;

export function scheduleAt(date, hours = settings.cadenceHours) {
  if (!Number.isInteger(hours) || hours < 1 || 24 % hours !== 0) throw new Error('invalid_cadence');
  const slot = Math.floor(date.getTime() / (hours * hourMs)) * hours * hourMs;
  return { slot: new Date(slot).toISOString(), next: new Date(slot + hours * hourMs).toISOString() };
}

export const releasePath = id => '/data/releases/' + id + '.json';

export function manifestIsValid(data) {
  return data?.schema === 1 && ['unpublished', 'live', 'fixture'].includes(data.mode) &&
    (data.release === null || /^[0-9a-f]{24}$/.test(data.release)) && Array.isArray(data.history) &&
    data.history.every(entry => /^[0-9a-f]{24}$/.test(entry.id) && Number.isFinite(Date.parse(entry.date))) &&
    Number.isFinite(Date.parse(data.nextScheduled));
}
