export default function StatsBar({ stats }) {
  const get = s => stats?.byStatus?.find(r => r.status === s)?.count ?? '—';

  return (
    <div id="statsBar">
      <span className="stat"><strong>{stats?.total ?? '—'}</strong> total</span>
      <span className="stat-div">|</span>
      <span className="stat"><span className="dot dot-saved" /><strong>{get('saved')}</strong> saved</span>
      <span className="stat"><span className="dot dot-dm_sent" /><strong>{get('dm_sent')}</strong> dm&apos;d</span>
      <span className="stat"><span className="dot dot-replied" /><strong>{get('replied')}</strong> replied</span>
      <span className="stat"><span className="dot dot-converted" /><strong>{get('converted')}</strong> converted</span>
      <span className="stat"><span className="dot dot-closed" /><strong>{get('closed')}</strong> closed</span>
    </div>
  );
}
