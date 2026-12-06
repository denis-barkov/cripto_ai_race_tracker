import { createHmac } from 'node:crypto';
import { questions, settings } from '../config/application.mjs';
import { request } from './http.mjs';

const dayMs = 86_400_000;
const hourMs = 3_600_000;
const periodDay = date => date.toISOString().slice(0, 10);

function requiredQuestions(form) {
  if (form.settings?.emailCollectionType !== 'VERIFIED') throw new Error('google_verified_email_required');
  return questions.map(({ title, options }) => {
    const item = form.items?.find(item => item.title === title)?.questionItem?.question;
    const choices = item?.choiceQuestion;
    const values = choices?.options?.map(option => option.value);
    if (!item?.questionId || !item.required || !['RADIO', 'DROP_DOWN'].includes(choices?.type) ||
        values?.length !== options.length || options.some(option => !values.includes(option))) {
      throw new Error('google_question_schema_mismatch');
    }
    return item.questionId;
  });
}

export async function collectCommunity(env, now, fetcher = fetch) {
  const response = await request('https://oauth2.googleapis.com/token', {
    method: 'POST', fetcher, body: new URLSearchParams({
      grant_type: 'refresh_token', client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET, refresh_token: env.GOOGLE_REFRESH_TOKEN,
    }),
  });
  const token = JSON.parse(response.text).access_token;
  if (typeof token !== 'string' || !token) throw new Error('missing_google_token');
  const headers = { Authorization: 'Bearer ' + token };
  const base = 'https://forms.googleapis.com/v1/forms/' + env.GOOGLE_FORM_ID;
  const form = JSON.parse((await request(base, { headers, fetcher })).text);
  const ids = requiredQuestions(form);
  const from = new Date(now.getTime() - settings.community.readDays * dayMs).toISOString();
  const records = [];
  const pages = new Set();
  const responseIds = new Set();
  let page;
  do {
    const query = new URLSearchParams({ pageSize: '200', filter: 'timestamp >= ' + from });
    if (page) {
      if (pages.has(page) || pages.size >= settings.community.maxPages - 1) throw new Error('google_page_limit');
      pages.add(page);
      query.set('pageToken', page);
    }
    const payload = JSON.parse((await request(base + '/responses?' + query, { headers, fetcher })).text);
    if (payload.responses !== undefined && !Array.isArray(payload.responses) ||
        payload.nextPageToken !== undefined && typeof payload.nextPageToken !== 'string') throw new Error('google_response_schema');
    for (const entry of payload.responses ?? []) {
      if (typeof entry.responseId !== 'string' || responseIds.has(entry.responseId) || typeof entry.respondentEmail !== 'string') continue;
      responseIds.add(entry.responseId);
      const email = entry.respondentEmail.trim().toLowerCase();
      const time = new Date(entry.lastSubmittedTime ?? entry.createTime);
      if (!email.includes('@') || !Number.isFinite(time.getTime()) || time > now || time.toISOString() < from) continue;
      const account = createHmac('sha256', Buffer.from(env.COMMUNITY_HASH_KEY, 'hex')).update(email).digest('hex');
      const votes = ids.map(id => {
        const answers = entry.answers?.[id]?.textAnswers?.answers;
        return answers?.length === 1 ? answers[0].value : null;
      });
      records.push({ account, time, votes });
    }
    page = payload.nextPageToken;
  } while (page);
  return aggregateCommunity(records, now);
}

export function aggregateCommunity(records, now) {
  const { minimum, dailyLimit, hourlyReview } = settings.community;
  const states = new Map();
  const validByDay = new Map();
  const activeDay = periodDay(now);
  let submitted = 0;
  let flagged = 0;
  let excluded = 0;
  for (const record of [...records].sort((a, b) => a.time - b.time)) {
    const { account, time, votes } = record;
    const day = periodDay(time);
    const state = states.get(account) ?? { attempts: [], count: 0, day, until: 0 };
    states.set(account, state);
    if (day !== state.day) {
      state.count = 0;
      state.day = day;
    }
    state.count++;
    state.attempts = state.attempts.filter(attempt => time - attempt < hourMs).slice(-hourlyReview);
    state.attempts.push(time.getTime());
    if (day === activeDay) {
      submitted++;
      if (state.attempts.length > hourlyReview) flagged++;
    }
    if (state.count === dailyLimit + 1 && state.until <= time) state.until = time.getTime() + dayMs;
    if (state.until > time || !questions.every(({ options }, index) => options.includes(votes[index]))) {
      if (day === activeDay) excluded++;
      continue;
    }
    const daily = validByDay.get(day) ?? new Map();
    daily.set(account, votes);
    validByDay.set(day, daily);
  }
  const daily = validByDay.get(activeDay) ?? new Map();
  if (daily.size < minimum) return { status: 'suppressed', day: activeDay, minimum };
  const hideSmall = amount => amount > 0 && amount < minimum;
  const distribution = ballots => questions.map(({ options }, index) => {
    const counts = options.map(option => ballots.filter(ballot => ballot[index] === option).length);
    return counts.some(hideSmall) ? null : counts;
  });
  const history = [...validByDay].filter(([day, ballots]) => day < activeDay && ballots.size >= minimum)
    .sort(([a], [b]) => b.localeCompare(a)).slice(0, 30)
    .map(([day, ballots]) => ({ day, accounts: ballots.size, outlook: distribution([...ballots.values()])[0] }));
  const prior = new Set([...validByDay].filter(([day]) => day < activeDay).flatMap(([, votes]) => [...votes.keys()]));
  const returning = [...daily.keys()].filter(account => prior.has(account)).length;
  const newAccounts = daily.size - returning;
  const lastDay = validByDay.get(periodDay(new Date(now.getTime() - dayMs))) ?? new Map();
  const matched = [...daily].filter(([account]) => lastDay.has(account));
  const changed = matched.filter(([account, votes]) => lastDay.get(account)[0] !== votes[0]).length;
  const canShowChanges = matched.length >= minimum && !hideSmall(changed) && !hideSmall(matched.length - changed);
  const restrictions = [...states.values()].filter(state => state.until > now).length;
  return {
    status: 'published', day: activeDay, minimum, accounts: daily.size,
    submissions: hideSmall(submitted - daily.size) ? null : submitted,
    participation: hideSmall(returning) || hideSmall(newAccounts) ? null : { returning, newAccounts },
    changes: canShowChanges ? { matched: matched.length, changed } : null,
    moderation: [flagged, excluded, restrictions].some(hideSmall) ? null : { flagged, excluded, restrictions },
    distributions: distribution([...daily.values()]), history,
  };
}
