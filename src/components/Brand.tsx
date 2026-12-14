import { Link } from "react-router-dom";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className={`brand ${compact ? "brand--compact" : ""}`} aria-label="予愿首页">
      <span className="brand__seal" aria-hidden="true">
        <span>愿</span>
      </span>
      <span className="brand__words">
        <strong>予愿</strong>
        {!compact ? <small>OUR WISHBOOK</small> : null}
      </span>
    </Link>
  );
}
