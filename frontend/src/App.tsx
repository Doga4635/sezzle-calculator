import { Display } from './components/Display';
import { ErrorBanner } from './components/ErrorBanner';
import { HistoryPanel } from './components/HistoryPanel';
import { Keypad } from './components/Keypad';
import { useCalculator } from './hooks/useCalculator';

export default function App() {
  const { press, expression, value, loading, error, history } = useCalculator();

  return (
    <main className="workspace">
      <header className="page-header">
        <span className="app-icon" aria-hidden="true"><span>+</span><span>−</span><span>×</span><span>=</span></span>
        <h1>Calculator</h1>
      </header>
      <div className="workspace-grid">
        <section className="calculator panel" aria-label="Calculator">
          <Display expression={expression} value={value} loading={loading} />
          <ErrorBanner message={error} />
          <Keypad onPress={press} disabled={loading} />
        </section>
        <HistoryPanel history={history} />
      </div>
      <ul className="keyboard-help" aria-label="Keyboard shortcuts">
        <li><kbd>Enter</kbd> Calculate</li>
        <li><kbd>Backspace</kbd> Delete</li>
        <li><kbd>Esc</kbd> Clear</li>
      </ul>
    </main>
  );
}
