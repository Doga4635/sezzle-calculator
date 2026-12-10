export function ErrorBanner({ message }: { message: string }) {
  if (!message) return null;

  return (
    <p className="error-banner" role="alert">
      <span className="error-icon" aria-hidden="true">!</span>
      {message}
    </p>
  );
}
