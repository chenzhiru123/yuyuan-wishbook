import { useEffect, useId, useState } from "react";
import { AlertCircle, ArrowRight, Check, Heart, Loader2 } from "lucide-react";
import { ApiError, api } from "../api";
import { useSession } from "../context";
import type { Wish } from "../types";
import { Avatar } from "./Avatar";
import { Modal } from "./Modal";

export function FulfillModal({
  wish,
  onClose,
}: {
  wish: Wish | null;
  onClose: () => void;
}) {
  const { mutate, notify, celebrate } = useSession();
  const formId = useId().replace(/:/g, "");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = Boolean(wish);

  useEffect(() => {
    if (open) {
      setNote("");
      setBusy(false);
      setError(null);
    }
  }, [open, wish?.id]);

  if (!wish) return null;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!wish || busy) return;
    setBusy(true);
    setError(null);
    try {
      await mutate(() => api.fulfillWish(wish.id, note.trim()));
      onClose();
      notify("一个愿望被好好实现了", "success");
      celebrate({
        title: "愿望成真啦",
        subtitle: `${wish.recipient.shortName} 为 ${wish.wisher.shortName} 兑现了一个心愿`,
        rewardLabel: "已收进回忆信箱",
        helper: wish.fulfillNote ? "" : "愿这份偏心，被好好记住",
        tone: "wish",
      });
    } catch (cause) {
      setError(cause instanceof ApiError || cause instanceof Error ? cause.message : "操作没有成功，请再试一次");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="去实现这个愿望"
      eyebrow="MAKE IT COME TRUE"
      size="default"
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            还没有
          </button>
          <button type="submit" form={formId} className="btn btn--primary" disabled={busy}>
            {busy ? <Loader2 size={16} className="spin" /> : <Check size={16} />}
            {busy ? "正在收藏…" : "我兑现啦"}
          </button>
        </>
      }
    >
      <form id={formId} className="fulfill-form" onSubmit={(event) => void handleSubmit(event)}>
        <div className="wish-route">
          <Avatar member={wish.wisher} size="sm" />
          <span className="wish-route__name">{wish.wisher.shortName}</span>
          <span className="wish-route__line" aria-hidden="true">
            <ArrowRight size={14} />
          </span>
          <Avatar member={wish.recipient} size="sm" />
          <span className="wish-route__name">{wish.recipient.shortName}</span>
        </div>
        <blockquote className="fulfill-quote">{wish.content}</blockquote>
        <div className="field">
          <label htmlFor="fulfill-note">
            兑现时想说的话 <span className="field__optional">选填</span>
          </label>
          <textarea
            id="fulfill-note"
            data-autofocus
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={200}
            rows={3}
            placeholder="比如：已经在订海边的车票啦…"
          />
          <span className="field__counter">{note.length}/200</span>
        </div>
        <p className="gentle-note">
          <Heart size={14} />
          实现后，这个愿望会被盖上「已实现」的邮戳，留在你们的回忆里。
        </p>
        {error ? (
          <p className="form-error" role="alert">
            <AlertCircle size={15} />
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
