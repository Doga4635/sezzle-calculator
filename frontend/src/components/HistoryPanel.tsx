import { useState } from 'react';
import type { HistoryEntry } from '../hooks/useCalculator';

export function HistoryPanel({ history }: { history: HistoryEntry[] }) {
  const [expanded, setExpanded] = useState(true);

  return (
    <aside className="history panel" aria-label="Calculation history">
      <h2 className="history-heading">
        <button
          type="button"
          className="history-toggle"
          aria-expanded={expanded}
          aria-controls="recent-calculations"
          data-native-enter
          onClick={() => setExpanded(!expanded)}
        >
          <span className="history-title"><span className="clock-icon" aria-hidden="true" />History</span>
          <span className="chevron" aria-hidden="true" />
        </button>
      </h2>
      <div id="recent-calculations" className="history-content" hidden={!expanded}>
        {history.length === 0 ? (
          <p className="history-empty">No calculations yet.</p>
        ) : (
          <ol className="history-list" aria-label="Recent calculations">
            {history.map(({ id, expression, result }) => (
              <li key={id} className="history-item">
                <span className="history-expression">{expression}</span>
                <span className="history-result">= {result}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </aside>
  );
}
