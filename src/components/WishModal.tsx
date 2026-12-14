import { useEffect, useId, useState } from "react";
import { AlertCircle, ArrowRight, Loader2, Send, Sparkles, Ticket } from "lucide-react";
import { ApiError, api } from "../api";
import { useSession } from "../context";
import { Avatar } from "./Avatar";
import { Modal } from "./Modal";

const SUGGESTIONS = [
  "周末陪我去一次海边",
  "给我写一封手写信",
  "一起做一顿晚饭",
  "无条件夸我三句话",
  "陪我去逛很久的超市",
];

export function WishModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, mutate, notify, celebrate } = useSession();
  const formId = useId().replace(/:/g, "");
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setContent("");
      setBusy(false);
      setError(null);
    }
  }, [open]);

  if (!state || !state.partner) return null;
  const cards = state.wallets.me.cards;
  const partner = state.partner;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const trimmed = content.trim();
    if (!trimmed) {
      setError("先写下想要被实现的愿望吧");
      return;
    }
    if (cards < 1) {
      setError("存折里还没有许愿卡，先去完成一个约定吧");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await mutate(() => api.createWish(trimmed));
      onClose();
      notify("愿望已经寄出，许愿卡 -1", "success");
      celebrate({
        title: "愿望已经寄出",
        subtitle: trimmed.length > 26 ? `${trimmed.slice(0, 26)}…` : trimmed,
        rewardLabel: "−1 张许愿卡",
        helper: `等 ${partner.shortName} 亲手拆开`,
        tone: "wish",
      });
    } catch (cause) {
      setError(cause instanceof ApiError || cause instanceof Error ? cause.message : "愿望没有寄出去，请再试一次");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="用一张许愿卡"
      eyebrow="MAKE A LITTLE WISH"
      size="default"
      footer={
        <>
          <span className="modal__footnote">
            <Ticket size={13} /> 存折里还有 {cards} 张
          </span>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            先收着
          </button>
          <button type="submit" form={formId} className="btn btn--primary" disabled={busy || cards < 1}>
            {busy ? <Loader2 size={16} className="spin" /> : <Send size={15} />}
            {busy ? "正在寄出…" : "寄出愿望"}
          </button>
        </>
      }
    >
      <form id={formId} className="wish-compose" onSubmit={(event) => void handleSubmit(event)}>
        <div className="wish-route">
          <Avatar member={state.me} size="sm" />
          <span className="wish-route__name">{state.me.shortName}</span>
          <span className="wish-route__line" aria-hidden="true">
            <ArrowRight size={14} />
          </span>
          <Avatar member={partner} size="sm" />
          <span className="wish-route__name">{partner.shortName}</span>
        </div>

        <div className="field">
          <label htmlFor="wish-content">想请 {partner.shortName} 做什么？</label>
          <textarea
            id="wish-content"
            data-autofocus
            value={content}
            onChange={(event) => setContent(event.target.value)}
            maxLength={280}
            rows={5}
            placeholder={`写下一件 ${partner.shortName} 能力范围内、你真心想要的小事…`}
          />
          <span className="field__counter">{content.length}/280</span>
        </div>

        <div className="wish-suggestions">
          <span className="wish-suggestions__label">
            <Sparkles size={13} /> 不知道写什么？
          </span>
          <div className="chip-row">
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                className="chip"
                onClick={() => setContent(suggestion)}
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>

        <p className="wish-cost-note">
          <Ticket size={14} />
          提交后会从存折里扣除 1 张许愿卡。愿望会安安静静地送到 {partner.shortName} 那里。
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
