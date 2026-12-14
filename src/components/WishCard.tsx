import { CalendarDays, Heart, RotateCcw, Sparkles } from "lucide-react";
import type { Wish } from "../types";
import { relativeDate, wishStatusLabel } from "../lib/format";
import { Avatar } from "./Avatar";

export function WishCard({
  wish,
  index,
  onFulfill,
  onWithdraw,
}: {
  wish: Wish;
  index: number;
  onFulfill: (wish: Wish) => void;
  onWithdraw: (wish: Wish) => void;
}) {
  return (
    <article
      className={`wish-note wish-note--${wish.status} wish-tape--${index % 3}`}
      aria-label={`${wish.wisher.name}许下的愿望：${wish.content}`}
    >
      <span className="wish-note__tape" aria-hidden="true" />
      <header className="wish-note__head">
        <div className="wish-note__people">
          <div className="wish-note__avatars">
            <Avatar member={wish.wisher} size="sm" />
            <span className="wish-note__arrow" aria-hidden="true">→</span>
            <Avatar member={wish.recipient} size="sm" />
          </div>
          <div>
            <p className="wish-note__from">
              {wish.wisher.shortName} 许给 {wish.recipient.shortName}
            </p>
            <p className="wish-note__date">
              <CalendarDays size={12} /> {relativeDate(wish.createdAt)}
            </p>
          </div>
        </div>
        <span className={`wish-stamp wish-stamp--${wish.status}`}>
          {wish.status === "fulfilled" ? <Heart size={11} /> : <Sparkles size={11} />}
          {wishStatusLabel(wish.status)}
        </span>
      </header>

      <blockquote className="wish-note__content">
        <span className="wish-note__quote" aria-hidden="true">“</span>
        {wish.content}
      </blockquote>

      {wish.status === "fulfilled" ? (
        <div className="wish-note__fulfilled">
          <span className="wish-note__fulfilled-title">
            <Heart size={13} /> 由 {wish.recipient.shortName} 亲手实现
          </span>
          {wish.fulfillNote ? <p>{wish.fulfillNote}</p> : <p className="muted">没有留言，也把这份心愿好好收下了。</p>}
        </div>
      ) : null}

      {wish.status === "withdrawn" ? (
        <p className="wish-note__withdrawn">这个愿望被轻轻收回，许愿卡已经回到存折。</p>
      ) : null}

      {wish.status === "pending" ? (
        <footer className="wish-note__actions">
          <span className="wish-note__pending-copy">
            {wish.canFulfill ? "这个愿望在等你" : "等待对方拆开并实现"}
          </span>
          <div className="wish-note__buttons">
            {wish.canWithdraw ? (
              <button type="button" className="text-button" onClick={() => onWithdraw(wish)}>
                <RotateCcw size={13} />
                收回愿望
              </button>
            ) : null}
            {wish.canFulfill ? (
              <button type="button" className="btn btn--small btn--primary" onClick={() => onFulfill(wish)}>
                <Heart size={14} />
                我来实现
              </button>
            ) : null}
          </div>
        </footer>
      ) : (
        <footer className="wish-note__actions wish-note__actions--quiet">
          <span>{wish.status === "fulfilled" ? `实现于 ${relativeDate(wish.fulfilledAt || wish.createdAt)}` : "已收回"}</span>
          <span className="wish-note__seal" aria-hidden="true">
            {wish.status === "fulfilled" ? "DONE" : "RETURNED"}
          </span>
        </footer>
      )}
    </article>
  );
}
