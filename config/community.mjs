export function googleFormUrl(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      !(url.hostname === 'forms.gle' && /^\/[\w-]+$/.test(url.pathname) ||
        url.hostname === 'docs.google.com' && /^\/forms\/d\/(?:e\/)?[\w-]+\/viewform\/?$/.test(url.pathname))) {
    throw new Error('invalid_google_form_url');
  }
  url.search = '';
  url.hash = '';
  return url.href;
}

export function publicFormUrl(value) {
  if (typeof value !== 'string' || !value) return null;
  try { return googleFormUrl(value); } catch { return null; }
}
