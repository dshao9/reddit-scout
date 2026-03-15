const PRODUCT_LABEL = { chase: 'Chase', contracts: 'Contracts', envapp: 'EnvApp', mealplanner: 'MealPlanner' };
const STATUS_OPTS   = ['saved', 'dm_sent', 'replied', 'converted', 'closed'];
const STATUS_LABEL  = { saved: 'Saved', dm_sent: "DM'd", replied: 'Replied', converted: 'Converted', closed: 'Closed' };

function relDate(d) {
  const days = Math.floor((Date.now() - new Date(d)) / 86400000);
  return days === 0 ? 'today' : days === 1 ? '1d' : `${days}d`;
}

export default function LeadsTable({ leads, expanded, onToggleExpand, onStatusChange, onToggleDone, onNotesBlur, onDelete }) {
  if (!leads.length) {
    return (
      <div className="card">
        <div className="empty">
          <div className="empty-icon">🔍</div>
          <div className="empty-title">No leads yet</div>
          <div className="empty-sub">Run a scrape or adjust your filters</div>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <table>
        <thead>
          <tr>
            <th className="cb"></th>
            <th>Product</th>
            <th></th>
            <th>Author</th>
            <th>Subreddit</th>
            <th>Snippet</th>
            <th>Date</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {leads.flatMap(lead => {
            const pk    = lead.product_key || 'chase';
            const dim   = lead.status !== 'saved';
            const isExp = expanded === lead.id;

            const rows = [
              <tr key={lead.id} className={`data-row${dim ? ' dimmed' : ''}`}>
                <td className="cb">
                  <input
                    type="checkbox"
                    checked={lead.status !== 'saved'}
                    onChange={e => onToggleDone(lead.id, e.target.checked)}
                  />
                </td>
                <td><span className={`badge b-${pk}`}>{PRODUCT_LABEL[pk] ?? lead.product}</span></td>
                <td className="type-cell">{lead.type === 'comment' ? '💬' : '📝'}</td>
                <td>
                  <a className="lnk" href={`https://reddit.com/u/${lead.author}`} target="_blank" rel="noreferrer">
                    u/{lead.author}
                  </a>
                </td>
                <td>
                  <a className="lnk" href={`https://reddit.com/r/${lead.subreddit}`} target="_blank" rel="noreferrer">
                    r/{lead.subreddit}
                  </a>
                </td>
                <td>
                  <div className="snip" title={lead.snippet} onClick={() => onToggleExpand(lead.id)}>
                    {lead.snippet}
                  </div>
                </td>
                <td className="date-cell">{relDate(lead.date)}</td>
                <td>
                  <select
                    className={`status-sel s-${lead.status}`}
                    value={lead.status}
                    onChange={e => onStatusChange(lead.id, e.target.value)}
                  >
                    {STATUS_OPTS.map(v => (
                      <option key={v} value={v}>{STATUS_LABEL[v]}</option>
                    ))}
                  </select>
                </td>
              </tr>,
            ];

            if (isExp) {
              rows.push(
                <tr key={`exp-${lead.id}`} className="exp-row">
                  <td colSpan={8}>
                    <div className="exp-content">
                      <div className="full-snip">{lead.snippet}</div>
                      <textarea
                        className="notes-area"
                        placeholder="Notes (auto-saved on blur)…"
                        defaultValue={lead.notes ?? ''}
                        onBlur={e => onNotesBlur(lead.id, e.target.value)}
                      />
                      <div className="exp-actions">
                        <a className="action-link" href={lead.permalink} target="_blank" rel="noreferrer">
                          ↗ Open in Reddit
                        </a>
                        <a className="action-link" href={`https://reddit.com/u/${lead.author}`} target="_blank" rel="noreferrer">
                          View profile
                        </a>
                        <button className="del-btn" onClick={() => onDelete(lead.id)}>Delete</button>
                      </div>
                    </div>
                  </td>
                </tr>
              );
            }

            return rows;
          })}
        </tbody>
      </table>
    </div>
  );
}
