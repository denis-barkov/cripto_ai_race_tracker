import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { aiSettings } from '../config/ai.mjs';

const oauthKeys = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN'];
export const googlePrivateKeys = [...oauthKeys, 'GOOGLE_FORM_ID', 'COMMUNITY_HASH_KEY', 'GOOGLE_SHEETS_ID'];

export function communitySource(values) {
  if (!oauthKeys.every(key => values[key]?.trim()) || !/^[\w-]+$/.test(values.GOOGLE_FORM_ID ?? '') ||
      !/^[a-f\d]{64}$/i.test(values.COMMUNITY_HASH_KEY ?? '')) return null;
  const sheetId = values.GOOGLE_SHEETS_ID?.trim();
  const tab = values.GOOGLE_SHEETS_TAB?.trim();
  if (!sheetId && !tab) return { formId: values.GOOGLE_FORM_ID };
  if (!/^[\w-]+$/.test(sheetId ?? '') || !tab) return null;
  return { formId: values.GOOGLE_FORM_ID, sheetId, tab };
}

export function publicConfiguration(values) {
  const urls = {
    site: ['PUBLIC_SITE_URL'], linkedin: ['PUBLIC_LINKEDIN_URL', 'linkedin.com'],
    x: ['PUBLIC_X_URL', 'x.com'], github: ['PUBLIC_GITHUB_URL', 'github.com'],
    stripe: ['PUBLIC_STRIPE_URL', 'buy.stripe.com'],
  };
  const config = { author: values.PUBLIC_AUTHOR_NAME?.trim().slice(0, 80) || 'Denis Barkov' };
  const gtmId = values.PUBLIC_GTM_ID?.trim();
  if (gtmId) {
    if (!/^GTM-[A-Z\d]+$/.test(gtmId)) throw new Error('invalid_PUBLIC_GTM_ID');
    config.gtmId = gtmId;
  }
  const automation = values.UPDATE_AUTOMATION_ENABLED?.trim();
  if (automation) {
    if (!['true', 'false'].includes(automation)) throw new Error('invalid_UPDATE_AUTOMATION_ENABLED');
    config.automaticUpdates = automation === 'true';
  }
  for (const [name, [key, host]] of Object.entries(urls)) {
    const value = values[key]?.trim();
    if (!value) continue;
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        (host && url.hostname !== host && url.hostname !== 'www.' + host)) throw new Error('invalid_' + key);
    if (name === 'site' && (url.search || url.hash || url.pathname !== '/' || !/^[a-z\d.-]+$/i.test(url.hostname))) throw new Error('invalid_' + key);
    config[name] = url.href;
  }
  return config;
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
  if (values.UPDATE_CADENCE_HOURS?.trim()) {
    const cadence = Number(values.UPDATE_CADENCE_HOURS);
    if (!Number.isInteger(cadence) || cadence < 1 || 24 % cadence) throw new Error('invalid_UPDATE_CADENCE_HOURS');
    values.UPDATE_CADENCE_HOURS = cadence;
  } else delete values.UPDATE_CADENCE_HOURS;
  publicConfiguration(values);
  if (values.OPENAI_API_KEY) values.OPENAI_MODEL ||= aiSettings.model;
  return values;
}
