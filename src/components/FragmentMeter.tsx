import { Sparkles } from "lucide-react";
import type { CSSProperties } from "react";

export function FragmentMeter({
  fragments,
  threshold,
  compact = false,
}: {
  fragments: number;
  threshold: number;
  compact?: boolean;
}) {
  const percent = threshold > 0 ? Math.min(100, (fragments / threshold) * 100) : 0;
  const label = `许愿碎片 ${fragments} / ${threshold}`;

  if (threshold > 20) {
    return (
      <div
        className={`fragment-meter fragment-meter--bar ${compact ? "fragment-meter--compact" : ""}`}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={threshold}
        aria-valuenow={Math.min(fragments, threshold)}
      >
        <div className="fragment-meter__bar">
          <span style={{ width: `${percent}%` }} />
        </div>
        <div className="fragment-meter__caption">
          <span>{compact ? `${fragments}/${threshold}` : `${fragments} 枚碎片`}</span>
          <small>{threshold} 枚合成 1 张</small>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`fragment-meter ${compact ? "fragment-meter--compact" : ""}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={threshold}
      aria-valuenow={Math.min(fragments, threshold)}
    >
      <div className="fragment-meter__cells">
        {Array.from({ length: threshold }, (_, index) => (
          <span
            key={index}
            className={`fragment-cell ${index < fragments ? "is-filled" : ""}`}
            style={{ "--cell-delay": `${index * 18}ms` } as CSSProperties}
            aria-hidden="true"
          >
            {index < fragments ? <Sparkles size={compact ? 9 : 10} strokeWidth={2.2} /> : null}
          </span>
        ))}
      </div>
      <div className="fragment-meter__caption">
        <span>
          <strong>{Math.min(fragments, threshold)}</strong> / {threshold} 枚碎片
        </span>
        <small>{fragments > threshold ? `还多存了 ${fragments - threshold} 枚` : `${threshold} 枚即可拼成一张`}</small>
      </div>
    </div>
  );
}
