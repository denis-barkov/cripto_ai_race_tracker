import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { settings } from '../config/application.mjs';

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
  if (values.OPENAI_API_KEY) values.OPENAI_MODEL ||= settings.ai.model;
  return values;
}
