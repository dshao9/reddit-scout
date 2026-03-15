export default function WarningBanner({ message }) {
  if (!message) return null;
  return (
    <div id="warningBanner">
      ⚠ {message}
    </div>
  );
}
