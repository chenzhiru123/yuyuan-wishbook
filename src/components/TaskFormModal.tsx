import { useEffect, useId, useState } from "react";
import { AlertCircle, Check, Loader2, Minus, Plus, Sparkles, Ticket } from "lucide-react";
import { ApiError, api } from "../api";
import { useSession } from "../context";
import type { Cadence, RewardType, Task } from "../types";
import { Avatar } from "./Avatar";
import { Modal } from "./Modal";

const ICONS = [
  "🏃", "✉️", "📚", "🚆", "💌", "🌙", "🍳", "🎁",
  "🌷", "☀️", "💪", "🎬", "🍰", "🎵", "🧹", "🌊",
  "🧠", "📷", "☕", "⭐",
];

const cadenceOptions: { value: Cadence; label: string; hint: string }[] = [
  { value: "daily", label: "每天", hint: "天天都能盖一次章" },
  { value: "weekly", label: "每周", hint: "每周重新开始" },
  { value: "once", label: "仅一次", hint: "只珍藏这一回" },
];

export function TaskFormModal({
  open,
  onClose,
  task,
}: {
  open: boolean;
  onClose: () => void;
  task?: Task | null;
}) {
  const { state, mutate, notify } = useSession();
  const formId = useId().replace(/:/g, "");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [cadence, setCadence] = useState<Cadence>("daily");
  const [rewardType, setRewardType] = useState<RewardType>("cards");
  const [rewardAmount, setRewardAmount] = useState(1);
  const [icon, setIcon] = useState("💌");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const editing = Boolean(task);
  const members = state ? [state.me, ...(state.partner ? [state.partner] : [])] : [];
  const owner = members.find((member) => member.id === ownerId) || members[0];

  useEffect(() => {
    if (!open || !state) return;
    setTitle(task?.title || "");
    setNote(task?.note || "");
    setOwnerId(task?.ownerId || state.me.id);
    setCadence(task?.cadence || "daily");
    setRewardType(task?.rewardType || "cards");
    setRewardAmount(task?.rewardAmount || 1);
    setIcon(task?.icon || "💌");
    setBusy(false);
    setError(null);
  }, [open, task?.id, state?.me.id]);

  if (!state) return null;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (!title.trim()) {
      setError("先给这个约定起一个名字吧");
      return;
    }
    if (!ownerId) {
      setError("要选一位约定主人");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        title: title.trim(),
        note: note.trim(),
        ownerId,
        cadence,
        rewardType,
        rewardAmount,
        icon,
      };
      await mutate(() =>
        task ? api.updateTask(task.id, payload) : api.createTask(payload as unknown as Record<string, unknown>),
      );
      notify(editing ? "约定已经改好啦" : "新的约定已经写下", "success");
      onClose();
    } catch (cause) {
      setError(cause instanceof ApiError || cause instanceof Error ? cause.message : "没有保存成功，请再试一次");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "修改这个约定" : "写下一个新约定"}
      eyebrow={editing ? "EDIT A PROMISE" : "A NEW LITTLE PROMISE"}
      size="wide"
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            取消
          </button>
          <button type="submit" form={formId} className="btn btn--primary" disabled={busy}>
            {busy ? <Loader2 size={16} className="spin" /> : <Check size={16} />}
            {busy ? "正在写下…" : editing ? "保存修改" : "写下约定"}
          </button>
        </>
      }
    >
      <form id={formId} className="form-stack" onSubmit={(event) => void handleSubmit(event)}>
        <div className="field">
          <label htmlFor="task-title">约定名称</label>
          <input
            id="task-title"
            data-autofocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={60}
            placeholder="比如：每天跑 5 圈"
            autoComplete="off"
          />
          <span className="field__counter">{title.length}/60</span>
        </div>

        <div className="field">
          <label>这个约定属于谁</label>
          <div className="option-row option-row--two">
            {members.map((member) => (
              <button
                key={member.id}
                type="button"
                className={`member-option ${ownerId === member.id ? "is-selected" : ""}`}
                onClick={() => setOwnerId(member.id)}
                aria-pressed={ownerId === member.id}
              >
                <Avatar member={member} size="sm" />
                <span>
                  <strong>{member.name}</strong>
                  <small>{member.id === state.me.id ? "我自己" : "我的另一半"}</small>
                </span>
                {ownerId === member.id ? <span className="option-check"><Check size={12} /></span> : null}
              </button>
            ))}
          </div>
        </div>

        <div className="form-row form-row--split">
          <div className="field">
            <label>重复方式</label>
            <div className="segmented segmented--three">
              {cadenceOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={cadence === option.value ? "is-active" : ""}
                  onClick={() => setCadence(option.value)}
                  title={option.hint}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <span className="field__hint">
              {cadenceOptions.find((option) => option.value === cadence)?.hint}
            </span>
          </div>

          <div className="field">
            <label>完成后的奖励</label>
            <div className="segmented segmented--two">
              <button
                type="button"
                className={rewardType === "cards" ? "is-active" : ""}
                onClick={() => setRewardType("cards")}
              >
                <Ticket size={14} />
                许愿卡
              </button>
              <button
                type="button"
                className={rewardType === "fragments" ? "is-active" : ""}
                onClick={() => setRewardType("fragments")}
              >
                <Sparkles size={14} />
                碎片
              </button>
            </div>
            <span className="field__hint">
              {rewardType === "cards" ? "完成一次，直接得到许愿卡" : `攒够 ${state.wallets.me.fragmentsPerCard} 枚碎片可以合成一张`}
            </span>
          </div>
        </div>

        <div className="reward-config">
          <div>
            <span className="reward-config__label">奖励数量</span>
            <small>奖励会存进{owner ? ` ${owner.shortName} ` : ""}的存折</small>
          </div>
          <div className="stepper" aria-label="奖励数量">
            <button
              type="button"
              className="stepper__button"
              onClick={() => setRewardAmount((value) => Math.max(1, value - 1))}
              disabled={rewardAmount <= 1}
              aria-label="减少奖励"
            >
              <Minus size={15} />
            </button>
            <span className="stepper__value">{rewardAmount}</span>
            <button
              type="button"
              className="stepper__button"
              onClick={() => setRewardAmount((value) => Math.min(99, value + 1))}
              disabled={rewardAmount >= 99}
              aria-label="增加奖励"
            >
              <Plus size={15} />
            </button>
          </div>
        </div>

        <div className="field">
          <label>挑一个小图标</label>
          <div className="icon-picker">
            {ICONS.map((option) => (
              <button
                key={option}
                type="button"
                className={icon === option ? "is-selected" : ""}
                onClick={() => setIcon(option)}
                aria-label={`选择图标 ${option}`}
                aria-pressed={icon === option}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label htmlFor="task-note">想对 TA 说的话 <span className="field__optional">选填</span></label>
          <textarea
            id="task-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={160}
            rows={3}
            placeholder="写一句只有你们懂的小备注…"
          />
          <span className="field__counter">{note.length}/160</span>
        </div>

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
