import { setTimeout as delay } from 'node:timers/promises';
import { settings } from '../config/application.mjs';

export async function request(url, { fetcher = fetch, headers, method = 'GET', body, timeout = settings.requestTimeoutMs, limit = settings.feedMaxBytes } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      const result = await fetcher(url, {
        headers, body, method, redirect: 'error', signal: AbortSignal.timeout(timeout),
      });
      if (result.status === 304) return { status: 304, headers: result.headers, text: '' };
      if (!result.ok) {
        await result.body?.cancel();
        if (method === 'GET' && attempt === 0 && result.status >= 500) {
          await delay(400);
          continue;
        }
        throw new Error('http_' + result.status);
      }
      const decoder = new TextDecoder();
      let bytes = 0;
      let text = '';
      for await (const chunk of result.body ?? []) {
        bytes += chunk.byteLength;
        if (bytes > limit) throw new Error('response_limit');
        text += decoder.decode(chunk, { stream: true });
      }
      return { status: result.status, headers: result.headers, text: text + decoder.decode() };
    } catch (error) {
      if (method === 'GET' && attempt === 0 && (error instanceof TypeError || error.name === 'TimeoutError')) {
        await delay(400);
        continue;
      }
      throw error;
    }
  }
}

export function safeFailure(error) {
  return /^http_\d{3}$|^response_limit$/.test(error.message) ? error.message
    : error.name === 'TimeoutError' ? 'timeout' : 'invalid_or_unavailable';
}
