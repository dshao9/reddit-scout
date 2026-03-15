import { useEffect, useRef } from 'react';

export default function ProgressPanel({ logs }) {
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [logs]);

  return (
    <div id="progressPanel" ref={ref}>
      {logs.map((log, i) => (
        <span key={i} className={`log-${log.type}`}>
          {log.text}
          {log.url && (
            <a
              href={log.url}
              target="_blank"
              rel="noreferrer"
              style={{ color: '#a78bfa', textDecoration: 'none', opacity: 0.6, marginLeft: 2 }}
              onMouseOver={e => e.currentTarget.style.opacity = '1'}
              onMouseOut={e => e.currentTarget.style.opacity = '0.6'}
            > ↗</a>
          )}
        </span>
      ))}
    </div>
  );
}
