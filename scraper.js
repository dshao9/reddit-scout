// scraper.js — core Reddit search logic
// Uses the public JSON API — no credentials needed.

import { PRODUCTS } from './config.js';

// Public (unauthenticated) safe rate: 1 req / 2s → 30 req/min
const DELAY_MS = 2000;
export const RATE_LIMIT_PER_MIN = 30;

// User-Agent is required; Reddit blocks the default fetch UA
const USER_AGENT = 'freelancer-toolkit-scout/1.0 (personal lead-finding tool)';

export function countTotalSubreddits(products = PRODUCTS) {
  return Object.values(products).reduce((sum, p) => sum + p.subreddits.length, 0);
}

export function rateLimitWarning(products = PRODUCTS) {
  const total = countTotalSubreddits(products);
  if (total <= RATE_LIMIT_PER_MIN) return null;
  const mins = Math.ceil(total / RATE_LIMIT_PER_MIN);
  return `${total} subreddits configured — each run will take ~${mins} minute(s) at the public API rate (1 req/2s). Trim low-value subreddits in config.js to speed things up.`;
}

export async function scrape({
  products = PRODUCTS,
  onProgress = () => {},
  seenIds = new Set(),
  existingUrls = new Set(),
  timeWindow = 'week',
  signal = null,
} = {}) {
  onProgress({ type: 'auth' }); // no auth step, but keeps the progress flow consistent
  const leads = [];

  for (const [productKey, product] of Object.entries(products)) {
    if (signal?.aborted) break;
    onProgress({ type: 'product_start', productKey, name: product.name });

    for (const subreddit of product.subreddits) {
      if (signal?.aborted) break;
      const results = await searchWithRetry(subreddit, product.queries, onProgress, timeWindow);

      const fresh = results
        .map(child => parse(child, product.name, productKey))
        .filter(l => l.author !== '[deleted]' && !seenIds.has(l.id) && !existingUrls.has(l.permalink));

      fresh.forEach(l => seenIds.add(l.id));
      leads.push(...fresh);

      const searchUrl = new URL(`https://www.reddit.com/r/${subreddit}/search/`);
      searchUrl.searchParams.set('q', product.queries.join(' OR '));
      searchUrl.searchParams.set('sort', 'new');
      searchUrl.searchParams.set('t', timeWindow);
      searchUrl.searchParams.set('restrict_sr', 'true');

      onProgress({ type: 'subreddit', subreddit, productKey, name: product.name, count: fresh.length, searchUrl: searchUrl.toString() });
      await sleep(DELAY_MS);
    }
  }

  return leads;
}

// ── Search (with 429 retry) ───────────────────────────────────────────────────

const MAX_RETRIES = 3;

async function searchWithRetry(subreddit, queries, onProgress, timeWindow = 'week', attempt = 1) {
  const url = new URL(`https://www.reddit.com/r/${subreddit}/search.json`);
  url.searchParams.set('q', queries.join(' OR '));
  url.searchParams.set('sort', 'new');
  url.searchParams.set('t', timeWindow);
  url.searchParams.set('type', 'link,comment');
  url.searchParams.set('restrict_sr', 'true');
  url.searchParams.set('limit', '25');

  const res = await fetch(url.toString(), {
    headers: { 'User-Agent': USER_AGENT },
  });

  if (res.status === 403 || res.status === 404) return [];

  if (res.status === 429) {
    if (attempt > MAX_RETRIES) {
      onProgress({ type: 'warn', message: `r/${subreddit}: rate limited ${MAX_RETRIES}x, skipping` });
      return [];
    }
    // Retry-After header if present, otherwise back off 30s
    const retryAfter = parseInt(res.headers.get('retry-after') ?? '30', 10);
    const waitSec = retryAfter + 1;
    onProgress({ type: 'rate_limited', subreddit, waitSec, attempt });
    await sleep(waitSec * 1000);
    return searchWithRetry(subreddit, queries, onProgress, timeWindow, attempt + 1);
  }

  if (!res.ok) {
    onProgress({ type: 'warn', message: `r/${subreddit}: HTTP ${res.status}` });
    return [];
  }

  return (await res.json())?.data?.children ?? [];
}

// ── Parse ─────────────────────────────────────────────────────────────────────

function parse(child, productName, productKey) {
  const { kind, data } = child;
  const isComment = kind === 't1';

  return {
    id: data.id,
    type: isComment ? 'comment' : 'post',
    author: data.author ?? '[deleted]',
    subreddit: data.subreddit,
    permalink: `https://www.reddit.com${data.permalink}`,
    score: data.score ?? 0,
    created: new Date((data.created_utc ?? 0) * 1000).toISOString().split('T')[0],
    product: productName,
    productKey,
    snippet: isComment
      ? (data.body ?? '').replace(/\s+/g, ' ').slice(0, 200).trim()
      : (data.title ?? '').slice(0, 200).trim(),
  };
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}
