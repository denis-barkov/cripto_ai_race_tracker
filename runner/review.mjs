import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { settings } from '../config/application.mjs';
import { request } from './http.mjs';

export async function reviewEvidence(evidence, env, previous, now, fetcher = fetch) {
  if (!env.OPENAI_API_KEY) return previous;
  const instructions = await readFile(new URL('../prompts/evidence-review.txt', import.meta.url), 'utf8');
  const input = JSON.stringify(evidence.slice(0, settings.ai.maxHeadlines).map(({ sourceId, title, publishedAt }) => ({ sourceId, title, publishedAt })));
  if (input === '[]') return previous;
  const key = createHash('sha256').update(JSON.stringify([env.OPENAI_MODEL, instructions, input])).digest('hex');
  if (previous?.key === key) return previous;
  if (previous?.day === now.toISOString().slice(0, 10)) return previous;
  const reasoning = env.OPENAI_MODEL === settings.ai.model ? { reasoning: { effort: 'none' } } : {};
  const { text } = await request('https://api.openai.com/v1/responses', {
    method: 'POST', fetcher, headers: { Authorization: 'Bearer ' + env.OPENAI_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: env.OPENAI_MODEL, instructions, input, max_output_tokens: settings.ai.outputTokens, store: false, ...reasoning }),
  });
  const output = JSON.parse(text).output?.flatMap(item => item.content ?? [])
    .filter(item => item.type === 'output_text').map(item => item.text).join('\n');
  if (!output) throw new Error('invalid_ai_response');
  return { key, day: now.toISOString().slice(0, 10), model: env.OPENAI_MODEL, output: output.slice(0, 10_000) };
}
