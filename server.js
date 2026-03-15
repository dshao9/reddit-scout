import express from 'express';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import db from './db.js';
import { scrape, rateLimitWarning, countTotalSubreddits, RATE_LIMIT_PER_MIN } from './scraper.js';
import { PRODUCTS } from './config.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(join(__dirname, 'dist')));

let scrapeInProgress = false;

// ── Leads ─────────────────────────────────────────────────────────────────────

app.get('/api/leads', (req, res) => {
  const { product, status, q } = req.query;
  let sql = 'SELECT * FROM leads WHERE 1=1';
  const params = [];

  if (product && product !== 'all') { sql += ' AND product_key = ?'; params.push(product); }
  if (status && status !== 'all')   { sql += ' AND status = ?';      params.push(status); }
  if (q) {
    sql += ' AND (snippet LIKE ? OR author LIKE ? OR subreddit LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }

  sql += ' ORDER BY created_at DESC';
  res.json(db.prepare(sql).all(...params));
});

app.patch('/api/leads/:id', (req, res) => {
  const { status, notes } = req.body;
  const fields = [], vals = [];
  if (status !== undefined) { fields.push('status = ?'); vals.push(status); }
  if (notes  !== undefined) { fields.push('notes = ?');  vals.push(notes); }
  if (!fields.length) return res.status(400).json({ error: 'Nothing to update' });
  vals.push(req.params.id);
  db.prepare(`UPDATE leads SET ${fields.join(', ')} WHERE id = ?`).run(...vals);
  res.json({ ok: true });
});

app.delete('/api/leads/:id', (req, res) => {
  db.prepare('DELETE FROM leads WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ── Config ────────────────────────────────────────────────────────────────────

app.get('/api/config', (req, res) => {
  const config = Object.fromEntries(
    Object.entries(PRODUCTS).map(([key, p]) => [key, { name: p.name, subreddits: p.subreddits }])
  );
  res.json(config);
});

// ── Stats ─────────────────────────────────────────────────────────────────────

app.get('/api/stats', (req, res) => {
  const byStatus  = db.prepare('SELECT status, COUNT(*) as count FROM leads GROUP BY status').all();
  const byProduct = db.prepare('SELECT product_key, product, COUNT(*) as count FROM leads GROUP BY product_key').all();
  const { count: total } = db.prepare('SELECT COUNT(*) as count FROM leads').get();
  const warning = rateLimitWarning();
  const subredditCount = countTotalSubreddits();
  res.json({ total, byStatus, byProduct, warning, subredditCount, limit: RATE_LIMIT_PER_MIN });
});

// ── Scrape (SSE) ──────────────────────────────────────────────────────────────

app.get('/api/scrape', async (req, res) => {
  if (scrapeInProgress) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.write(`data: ${JSON.stringify({ type: 'error', message: 'A scrape is already running.' })}\n\n`);
    return res.end();
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const send = (data) => { if (!res.writableEnded) res.write(`data: ${JSON.stringify(data)}\n\n`); };

  const controller = new AbortController();
  req.on('close', () => controller.abort());

  scrapeInProgress = true;
  try {
    const existingUrls = new Set(db.prepare('SELECT permalink FROM leads').all().map(r => r.permalink));
    const seenIds      = new Set(db.prepare('SELECT id FROM leads').all().map(r => r.id));

    // Warn upfront if subreddit count exceeds rate limit window
    const warning = rateLimitWarning();
    if (warning) send({ type: 'warn', message: warning });

    const timeWindow = ['hour','day','week','month','year','all'].includes(req.query.t)
      ? req.query.t : 'week';

    // Build filtered product set
    const productFilter   = req.query.product;
    const subredditFilter = req.query.subreddit;
    let products = PRODUCTS;
    if (productFilter && PRODUCTS[productFilter]) {
      const p = PRODUCTS[productFilter];
      const subreddits = (subredditFilter && p.subreddits.includes(subredditFilter))
        ? [subredditFilter]
        : p.subreddits;
      products = { [productFilter]: { ...p, subreddits } };
    }

    send({ type: 'start', subredditCount: countTotalSubreddits(products) });

    const newLeads = await scrape({
      products,
      onProgress: send,
      seenIds,
      existingUrls,
      timeWindow,
      signal: controller.signal,
    });

    const insert = db.prepare(`
      INSERT OR IGNORE INTO leads
        (id, date, author, subreddit, permalink, snippet, product, product_key, type, score)
      VALUES
        (@id, @created, @author, @subreddit, @permalink, @snippet, @product, @productKey, @type, @score)
    `);
    db.exec('BEGIN');
    try {
      newLeads.forEach(l => insert.run(l));
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }

    send({ type: 'done', count: newLeads.length });
  } catch (err) {
    send({ type: 'error', message: err.message });
  } finally {
    scrapeInProgress = false;
    res.end();
  }
});

app.listen(PORT, () => {
  const warning = rateLimitWarning();
  console.log(`\nReddit Scout → http://localhost:${PORT}`);
  if (warning) console.warn(`\n${warning}\n`);
  else console.log(`Tracking ${countTotalSubreddits()} subreddits across ${Object.keys(PRODUCTS).length} products.\n`);
});
