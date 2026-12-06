export const byId = id => document.getElementById(id);
export const el = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
};
export const fmt = new Intl.NumberFormat('en');
const utc = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });
export const formatDate = value => value ? utc.format(new Date(value)) + ' UTC' : 'Unavailable';

export function link(url, text) {
  const element = el('a', text);
  if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('#'))) element.href = url;
  return element;
}
