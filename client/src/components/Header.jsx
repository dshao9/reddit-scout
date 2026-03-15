export default function Header({
  config,
  scrapeProduct,
  onScrapeProductChange,
  scrapeSubreddit,
  onScrapeSubredditChange,
  timeWindow,
  onTimeWindowChange,
  scraping,
  onScrapeClick,
}) {
  const subreddits = scrapeProduct !== 'all' && config[scrapeProduct]
    ? config[scrapeProduct].subreddits
    : [];

  return (
    <header>
      <div className="brand">Reddit Scout</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <label htmlFor="scrapeProduct" style={{ fontSize: 12, color: 'var(--muted)' }}>Product</label>
        <select
          id="scrapeProduct"
          className="tw-sel"
          value={scrapeProduct}
          onChange={e => onScrapeProductChange(e.target.value)}
        >
          <option value="all">All</option>
          {Object.entries(config).map(([key, p]) => (
            <option key={key} value={key}>{p.name}</option>
          ))}
        </select>

        <label htmlFor="scrapeSubreddit" style={{ fontSize: 12, color: 'var(--muted)' }}>Subreddit</label>
        <select
          id="scrapeSubreddit"
          className="tw-sel"
          value={scrapeSubreddit}
          onChange={e => onScrapeSubredditChange(e.target.value)}
          disabled={scrapeProduct === 'all'}
        >
          <option value="all">All</option>
          {subreddits.map(sub => (
            <option key={sub} value={sub}>r/{sub}</option>
          ))}
        </select>

        <div className="hdr-sep" />

        <label htmlFor="timeWindow" style={{ fontSize: 12, color: 'var(--muted)' }}>Window</label>
        <select
          id="timeWindow"
          className="tw-sel"
          value={timeWindow}
          onChange={e => onTimeWindowChange(e.target.value)}
        >
          <option value="day">Past day</option>
          <option value="week">Past week</option>
          <option value="month">Past month</option>
          <option value="year">Past year</option>
          <option value="all">All time</option>
        </select>

        <button
          id="scrapeBtn"
          className={scraping ? 'scraping' : ''}
          onClick={onScrapeClick}
        >
          <div className="spin" />
          <span>{scraping ? '■ Stop' : '↻ Run Scrape'}</span>
        </button>
      </div>
    </header>
  );
}
