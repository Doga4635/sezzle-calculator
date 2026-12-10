interface DisplayProps {
  expression: string;
  value: string;
  loading: boolean;
}

export function Display({ expression, value, loading }: DisplayProps) {
  return (
    <div className="display">
      <div className="display-meta">
        <span className="display-status" role="status">
          {loading && <><span className="spinner" aria-hidden="true" /> Calculating…</>}
        </span>
      </div>
      <div className="display-expression" aria-label="Current expression">{expression}</div>
      <output className="display-value" aria-label="Calculator display">{value}</output>
    </div>
  );
}
