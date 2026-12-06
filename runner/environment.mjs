import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { settings } from '../config/application.mjs';

export const googleKeys = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN',
  'GOOGLE_FORM_ID', 'GOOGLE_FORM_URL', 'COMMUNITY_HASH_KEY'];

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

export async function loadEnvironment(environment, root = '.') {
  if (!['local', 'prod'].includes(environment)) throw new Error('invalid_environment');
  const read = async name => {
    try {
      return parseEnv(await readFile(root + '/' + name, 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return {};
      throw error;
    }
  };
  const values = { ...await read('.env'), ...await read('.env.' + environment) };
  const present = googleKeys.filter(key => values[key]);
  if (present.length && present.length !== googleKeys.length) throw new Error('incomplete_google_configuration');
  if (present.length) {
    values.GOOGLE_FORM_URL = googleFormUrl(values.GOOGLE_FORM_URL);
    if (!/^[\w-]+$/.test(values.GOOGLE_FORM_ID)) throw new Error('invalid_google_form_id');
    if (!/^[a-f\d]{64}$/i.test(values.COMMUNITY_HASH_KEY)) throw new Error('invalid_community_hash_key');
  }
  if (values.OPENAI_API_KEY) values.OPENAI_MODEL ||= settings.ai.model;
  return values;
}
