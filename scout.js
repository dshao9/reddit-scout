#!/usr/bin/env node
/**
 * Reddit Scout CLI (thin wrapper — use `npm start` for the webapp instead)
 * Usage:
 *   node scout.js                   # scan all products
 *   node scout.js --product chase   # scan one product
 *   node scout.js --dry-run         # print leads, don't save
 */

import { readFileSync, writeFileSync, existsSync, appendFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { scrape, rateLimitWarning } from './scraper.js';
import { PRODUCTS } from './config.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const LEADS_PATH = join(__dirname, '..', 'LEADS.md');
const SEEN_PATH  = join(__dirname, '.seen-ids');

const args          = process.argv.slice(2);
const DRY_RUN       = args.includes('--dry-run');
const PRODUCT_FILTER = (() => { const i = args.indexOf('--product'); return i !== -1 ? args[i + 1] : null; })();

function loadSeenIds() {
  if (!existsSync(SEEN_PATH)) return new Set();
  return new Set(readFileSync(SEEN_PATH, 'utf8').trim().split('\n').filter(Boolean));
}
function saveSeenIds(ids) { writeFileSync(SEEN_PATH, [...ids].join('\n') + '\n'); }
function loadExistingUrls() {
  if (!existsSync(LEADS_PATH)) return new Set();
  return new Set(readFileSync(LEADS_PATH, 'utf8').match(/https:\/\/www\.reddit\.com\/[^\s|)\]]+/g) ?? []);
}
function formatRow(lead) {
  const today = new Date().toISOString().split('T')[0];
  return `| ${today} | u/${lead.author} | r/${lead.subreddit} | [link](${lead.permalink}) | ${lead.snippet.replace(/\|/g, '\\|')} | ${lead.product} | saved | |`;
}

async function main() {
  console.log('\n🔍 Reddit Scout\n');

  const warning = rateLimitWarning();
  if (warning) console.warn(warning + '\n');

  if (PRODUCT_FILTER && !PRODUCTS[PRODUCT_FILTER]) {
    console.error(`✗ Unknown product "${PRODUCT_FILTER}". Options: ${Object.keys(PRODUCTS).join(', ')}`);
    process.exit(1);
  }

  const products = PRODUCT_FILTER ? { [PRODUCT_FILTER]: PRODUCTS[PRODUCT_FILTER] } : PRODUCTS;
  const seenIds = loadSeenIds();
  const existingUrls = loadExistingUrls();

  const newLeads = await scrape({
    products, seenIds, existingUrls,
    onProgress(e) {
      if (e.type === 'auth')          console.log('✓ Ready (no auth needed)\n');
      if (e.type === 'product_start') console.log(`── ${e.name}`);
      if (e.type === 'subreddit')     console.log(`   r/${e.subreddit.padEnd(22)} ${e.count} new`);
      if (e.type === 'rate_limited')  console.log(`   ⏳ r/${e.subreddit} rate limited — waiting ${e.waitSec}s (attempt ${e.attempt})…`);
      if (e.type === 'warn')          console.warn(`   ⚠ ${e.message}`);
    },
  });

  if (!newLeads.length) { console.log('\n✓ No new leads.\n'); saveSeenIds(seenIds); return; }

  console.log(`\n${newLeads.length} new leads.`);
  if (!DRY_RUN) {
    appendFileSync(LEADS_PATH, newLeads.map(formatRow).join('\n') + '\n');
    saveSeenIds(seenIds);
    console.log('✓ Saved to LEADS.md\n');
  } else {
    newLeads.forEach(l => console.log(`  ${l.permalink}`));
    console.log('\n(dry run — not saved)\n');
  }
}

main().catch(err => { console.error('\n✗', err.message); process.exit(1); });
