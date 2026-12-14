import { useMemo, type CSSProperties } from "react";
import {
  Bell,
  Check,
  CheckCircle2,
  Heart,
  Info,
  Sparkles,
  Ticket,
  X,
  XCircle,
} from "lucide-react";
import type { Celebration } from "../types";
import type { ToastItem, ToastKind } from "../context";

const toastIcon: Record<ToastKind, typeof Info> = {
  success: CheckCircle2,
  info: Info,
  error: XCircle,
  remote: Bell,
};

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  return (
    <div className="toast-viewport" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => {
        const Icon = toastIcon[toast.kind];
        return (
          <div key={toast.id} className={`toast toast--${toast.kind}`} role="status">
            <span className="toast__icon" aria-hidden="true">
              <Icon size={16} strokeWidth={2} />
            </span>
            <span className="toast__message">{toast.message}</span>
            <button
              type="button"
              className="toast__close"
              aria-label="关闭提示"
              onClick={() => onDismiss(toast.id)}
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

function PetalField({ seed }: { seed: number }) {
  const pieces = useMemo(() => {
    let value = seed || 1;
    const random = () => {
      value = (value * 9301 + 49297) % 233280;
      return value / 233280;
    };
    return Array.from({ length: 26 }, (_, index) => {
      const left = 12 + random() * 76;
      const delay = random() * 0.35;
      const duration = 1.55 + random() * 0.9;
      const drift = (random() - 0.5) * 170;
      const rotate = -180 + random() * 360;
      const size = 6 + random() * 7;
      const colors = ["#c76050", "#e8b7a4", "#d8ad67", "#7d9279", "#f0d7be"];
      return {
        id: index,
        left,
        delay,
        duration,
        drift,
        rotate,
        size,
        color: colors[Math.floor(random() * colors.length)],
        round: index % 3 === 0,
      };
    });
  }, [seed]);

  return (
    <div className="petal-field" aria-hidden="true">
      {pieces.map((piece) => (
        <span
          key={piece.id}
          className={`petal ${piece.round ? "petal--round" : ""}`}
          style={
            {
              left: `${piece.left}%`,
              width: piece.size,
              height: piece.round ? piece.size : piece.size * 1.55,
              background: piece.color,
              animationDelay: `${piece.delay}s`,
              animationDuration: `${piece.duration}s`,
              "--drift": `${piece.drift}px`,
              "--spin": `${piece.rotate}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

export function CelebrationOverlay({ celebration }: { celebration: Celebration | null }) {
  if (!celebration) return null;
  const isCard = celebration.tone === "card" || celebration.tone === "combine";
  const Icon = isCard ? Ticket : celebration.tone === "wish" ? Heart : Sparkles;
  return (
    <div className="celebration-layer" role="status" aria-live="polite">
      <PetalField seed={celebration.id} />
      <div className={`celebration celebration--${celebration.tone}`}>
        <div className="celebration__icon" aria-hidden="true">
          <Icon size={24} strokeWidth={1.8} />
          <span className="celebration__tick">
            <Check size={11} strokeWidth={3} />
          </span>
        </div>
        <div className="celebration__copy">
          <p className="celebration__eyebrow">{celebration.title}</p>
          {celebration.subtitle ? <p className="celebration__title">{celebration.subtitle}</p> : null}
        </div>
        {celebration.rewardLabel ? (
          <div className="celebration__reward">{celebration.rewardLabel}</div>
        ) : null}
        {celebration.helper ? <p className="celebration__helper">{celebration.helper}</p> : null}
      </div>
    </div>
  );
}
