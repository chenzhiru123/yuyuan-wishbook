import { Check, Loader2, Sparkles, Ticket, Undo2 } from "lucide-react";
import type { Member, Task } from "../types";
import { cadenceDoneLabel, cadenceLabel, formatTime } from "../lib/format";
import { Avatar } from "./Avatar";

export function TaskRow({
  task,
  owner,
  partner,
  busy,
  onComplete,
  onUndo,
}: {
  task: Task;
  owner: Member;
  partner: Member | null;
  busy: boolean;
  onComplete: (task: Task) => void;
  onUndo: (task: Task) => void;
}) {
  const completedByPartner =
    task.completed &&
    task.completedById &&
    task.completedById !== owner.id &&
    task.completedById === partner?.id;
  const rewardLabel =
    task.rewardType === "cards"
      ? `+${task.rewardAmount} 张许愿卡`
      : `+${task.rewardAmount} 枚碎片`;
  const RewardIcon = task.rewardType === "cards" ? Ticket : Sparkles;

  return (
    <li className={`task-row ${task.completed ? "is-completed" : ""}`}>
      <button
        type="button"
        className="task-check"
        onClick={() => (task.completed ? onUndo(task) : onComplete(task))}
        disabled={busy}
        aria-label={task.completed ? `撤销完成：${task.title}` : `完成约定：${task.title}`}
        aria-pressed={task.completed}
      >
        {busy ? (
          <Loader2 size={17} className="spin" />
        ) : task.completed ? (
          <Check size={18} strokeWidth={2.8} className="task-check__tick" />
        ) : null}
      </button>

      <div className="task-row__body">
        <div className="task-row__titleline">
          <span className="task-emoji" aria-hidden="true">{task.icon}</span>
          <h3 className="task-title">{task.title}</h3>
          <span className={`reward-chip reward-chip--${task.rewardType}`}>
            <RewardIcon size={11.5} strokeWidth={2} />
            {rewardLabel}
          </span>
        </div>
        {task.note ? <p className="task-note">{task.note}</p> : null}
        <div className="task-meta">
          <span className="task-owner">
            <Avatar member={owner} size="xs" showEmoji={false} />
            {owner.name}
          </span>
          <span className="meta-dot" aria-hidden="true">·</span>
          <span>{cadenceLabel(task.cadence)}</span>
          {task.completed ? (
            <>
              <span className="meta-dot" aria-hidden="true">·</span>
              <span className="task-done-meta">
                {completedByPartner
                  ? `${partner?.shortName}代为盖章 · `
                  : ""}
                {cadenceDoneLabel(task.cadence)}
                {task.completedAt ? ` ${formatTime(task.completedAt)}` : ""}
              </span>
            </>
          ) : null}
        </div>
      </div>

      {task.completed ? (
        <button
          type="button"
          className="task-undo"
          onClick={() => onUndo(task)}
          disabled={busy}
          title="撤销这次盖章"
        >
          <Undo2 size={13} />
          撤销
        </button>
      ) : (
        <span className="task-row__waiting" aria-hidden="true">待盖章</span>
      )}
    </li>
  );
}
