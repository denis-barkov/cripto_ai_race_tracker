import { scheduleAt } from '../config/publication.mjs';

export async function fixtureFetch(url) {
  if (url.endsWith('/api/v1/prices')) return Response.json({ USD: 42000, time: Date.parse(scheduleAt(new Date()).slot) / 1000 });
  if (url.endsWith('/api/blocks/tip/height')) return Response.json(900000);
  if (url.endsWith('/api/mempool')) return Response.json({ count: 1200 });
  return new Response('<?xml version="1.0"?><rss version="2.0"><channel><title>Local fixture</title></channel></rss>',
    { headers: { 'content-type': 'application/rss+xml' } });
}
