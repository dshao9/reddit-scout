import { useState, useEffect, useCallback, useRef } from 'react';
import { getLeads, getStats, getConfig, patchLead, deleteLead } from './api';
import Header from './components/Header';
import WarningBanner from './components/WarningBanner';
import ProgressPanel from './components/ProgressPanel';
import StatsBar from './components/StatsBar';
import FiltersBar from './components/FiltersBar';
import LeadsTable from './components/LeadsTable';

export default function App() {
  const [leads, setLeads]               = useState([]);
  const [stats, setStats]               = useState(null);
  const [config, setConfig]             = useState({});
  const [filters, setFilters]           = useState({ product: 'all', status: 'all', q: '' });
  const [expanded, setExpanded]         = useState(null);
  const [scraping, setScraping]         = useState(false);
  const [logs, setLogs]                 = useState([]);
  const [showProgress, setShowProgress] = useState(false);
  const [scrapeProduct, setScrapeProduct]       = useState('all');
  const [scrapeSubreddit, setScrapeSubreddit]   = useState('all');
  const [timeWindow, setTimeWindow]             = useState('week');
  const srcRef = useRef(null);

  const refreshLeads = useCallback(async () => {
    const data = await getLeads(filters);
    setLeads(data);
  }, [filters]);

  const refreshStats = useCallback(async () => {
    const data = await getStats();
    setStats(data);
  }, []);

  useEffect(() => { refreshLeads(); }, [refreshLeads]);
  useEffect(() => { refreshStats(); }, [refreshStats]);
  useEffect(() => { getConfig().then(setConfig); }, []);

  const addLog = (entry) => setLogs(prev => [...prev, entry]);

  function runScrape() {
    setScraping(true);
    setShowProgress(true);
    setLogs([]);

    const params = new URLSearchParams({ t: timeWindow });
    if (scrapeProduct !== 'all')   params.set('product', scrapeProduct);
    if (scrapeSubreddit !== 'all') params.set('subreddit', scrapeSubreddit);

    const src = new EventSource(`/api/scrape?${params}`);
    srcRef.current = src;

    src.onmessage = ({ data }) => {
      const e = JSON.parse(data);
      if (e.type === 'start') {
        const mins = Math.ceil((e.subredditCount * 2) / 60);
        addLog({ type: 'auth', text: `Scanning ${e.subredditCount} subreddits (~${mins} min)…` });
      } else if (e.type === 'product_start') {
        addLog({ type: 'product', text: `── ${e.name}` });
      } else if (e.type === 'subreddit') {
        addLog({ type: 'sub', text: `r/${e.subreddit.padEnd(22)} ${e.count > 0 ? `${e.count} new` : '0 new'}`, url: e.searchUrl });
      } else if (e.type === 'rate_limited') {
        addLog({ type: 'ratelimit', text: `⏳ r/${e.subreddit} hit rate limit — waiting ${e.waitSec}s (attempt ${e.attempt})…` });
      } else if (e.type === 'warn') {
        addLog({ type: 'warn', text: `⚠ ${e.message}` });
      } else if (e.type === 'error') {
        addLog({ type: 'error', text: `✗ ${e.message}` });
        src.close(); srcRef.current = null; setScraping(false);
      } else if (e.type === 'done') {
        addLog({ type: 'done', text: `✓ Done — ${e.count} new lead${e.count !== 1 ? 's' : ''} found` });
        src.close(); srcRef.current = null; setScraping(false);
        refreshLeads(); refreshStats();
      }
    };

    src.onerror = () => {
      addLog({ type: 'error', text: '✗ Connection lost' });
      src.close(); srcRef.current = null; setScraping(false);
    };
  }

  function stopScrape() {
    if (srcRef.current) { srcRef.current.close(); srcRef.current = null; }
    addLog({ type: 'warn', text: '⏹ Stopped.' });
    setScraping(false);
  }

  function handleFilterChange(key, value) {
    setFilters(f => ({ ...f, [key]: value }));
  }

  async function handleStatusChange(id, status) {
    setLeads(prev => prev.map(l => l.id === id ? { ...l, status } : l));
    await patchLead(id, { status });
    refreshStats();
  }

  async function handleNotesBlur(id, notes) {
    await patchLead(id, { notes });
  }

  async function handleDelete(id) {
    setLeads(prev => prev.filter(l => l.id !== id));
    if (expanded === id) setExpanded(null);
    await deleteLead(id);
    refreshStats();
  }

  function handleToggleDone(id, checked) {
    handleStatusChange(id, checked ? 'dm_sent' : 'saved');
  }

  return (
    <div>
      <Header
        config={config}
        scrapeProduct={scrapeProduct}
        onScrapeProductChange={p => { setScrapeProduct(p); setScrapeSubreddit('all'); }}
        scrapeSubreddit={scrapeSubreddit}
        onScrapeSubredditChange={setScrapeSubreddit}
        timeWindow={timeWindow}
        onTimeWindowChange={setTimeWindow}
        scraping={scraping}
        onScrapeClick={scraping ? stopScrape : runScrape}
      />
      {stats?.warning && <WarningBanner message={stats.warning} />}
      {showProgress && <ProgressPanel logs={logs} />}
      <StatsBar stats={stats} />
      <FiltersBar filters={filters} onFilterChange={handleFilterChange} />
      <main>
        <div className="leads-count">
          {leads.length ? `${leads.length} lead${leads.length !== 1 ? 's' : ''}` : ''}
        </div>
        <LeadsTable
          leads={leads}
          expanded={expanded}
          onToggleExpand={id => setExpanded(e => e === id ? null : id)}
          onStatusChange={handleStatusChange}
          onToggleDone={handleToggleDone}
          onNotesBlur={handleNotesBlur}
          onDelete={handleDelete}
        />
      </main>
    </div>
  );
}
