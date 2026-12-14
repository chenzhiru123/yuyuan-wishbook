import { useState } from "react";
import {
  Archive,
  Check,
  ChevronDown,
  ChevronUp,
  ListChecks,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Ticket,
} from "lucide-react";
import { ApiError, api } from "../api";
import { useSession } from "../context";
import type { Task } from "../types";
import { cadenceLabel, formatShortDate, rewardText } from "../lib/format";
import { Avatar } from "../components/Avatar";
import { ConfirmDialog } from "../components/Modal";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { TaskFormModal } from "../components/TaskFormModal";

function ManageTaskCard({
  task,
  owner,
  onEdit,
  onArchive,
}: {
  task: Task;
  owner: { id: string; name: string; shortName: string; soft: string; accent: string; emoji: string; color: string; roleLabel: string };
  onEdit: (task: Task) => void;
  onArchive: (task: Task) => void;
}) {
  const RewardIcon = task.rewardType === "cards" ? Ticket : Sparkles;
  return (
    <li className={`manage-task ${task.completed ? "is-completed" : ""}`}>
      <span className="manage-task__icon" aria-hidden="true">{task.icon}</span>
      <div className="manage-task__body">
        <div className="manage-task__titleline">
          <h3>{task.title}</h3>
          {task.completed ? (
            <span className="manage-task__done"><Check size={11} /> 本期已盖章</span>
          ) : null}
          <span className={`reward-chip reward-chip--${task.rewardType}`}>
            <RewardIcon size={11.5} />
            {rewardText(task.rewardType, task.rewardAmount)}
          </span>
        </div>
        {task.note ? <p className="manage-task__note">{task.note}</p> : null}
        <div className="manage-task__meta">
          <Avatar member={owner} size="xs" showEmoji={false} />
          <span>{owner.name}</span>
          <span className="meta-dot">·</span>
          <span>{cadenceLabel(task.cadence)}</span>
          <span className="meta-dot">·</span>
          <span>创建于 {formatShortDate(task.createdAt)}</span>
        </div>
      </div>
      <div className="manage-task__actions">
        <button type="button" className="icon-button" onClick={() => onEdit(task)} aria-label={`编辑约定：${task.title}`} title="编辑">
          <Pencil size={15} />
        </button>
        <button type="button" className="icon-button icon-button--danger" onClick={() => onArchive(task)} aria-label={`收起约定：${task.title}`} title="收起">
          <Archive size={15} />
        </button>
      </div>
    </li>
  );
}

export function TasksPage() {
  const { state, mutate, notify } = useSession();
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [archiving, setArchiving] = useState<Task | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  if (!state) return null;
  const members = [state.me, ...(state.partner ? [state.partner] : [])];
  const tasks = [...state.tasks].sort((a, b) => Number(a.completed) - Number(b.completed));
  const archived = state.archivedTasks;

  function memberFor(id: string) {
    return members.find((member) => member.id === id) || state!.me;
  }

  function openCreate() {
    setEditingTask(null);
    setFormOpen(true);
  }

  function openEdit(task: Task) {
    setEditingTask(task);
    setFormOpen(true);
  }

  async function handleArchive() {
    if (!archiving) return;
    await mutate(() => api.archiveTask(archiving.id));
    setArchiving(null);
    setShowArchived(true);
    notify("约定已经收起，历史记录仍然保留", "success");
  }

  async function handleRestore(task: Task) {
    if (restoringId) return;
    setRestoringId(task.id);
    try {
      await mutate(() => api.restoreTask(task.id));
      notify(`「${task.title}」又回到了今天的约定里`, "success");
    } catch (cause) {
      notify(cause instanceof ApiError || cause instanceof Error ? cause.message : "恢复失败，请再试一次", "error");
    } finally {
      setRestoringId(null);
    }
  }

  return (
    <div className="tasks-page page-reveal">
      <PageHeader
        eyebrow="A LIST OF LITTLE PROMISES"
        title={<>约定管理<span className="title-dot">。</span></>}
        subtitle="写下想认真完成的事，给每一件小事一个被记住的理由。"
        actions={
          <button type="button" className="btn btn--primary" onClick={openCreate}>
            <Plus size={16} />
            新增约定
          </button>
        }
      />

      <section className="manage-note">
        <span className="manage-note__icon" aria-hidden="true"><ListChecks size={17} /></span>
        <p>约定可以写给小予，也可以写给小愿。编辑或者收起，都不会弄丢已经盖过的章。</p>
        <span className="manage-note__count">{tasks.length} 个正在使用</span>
      </section>

      <section className="panel manage-panel" aria-labelledby="active-tasks-title">
        <header className="panel-head">
          <div>
            <p className="eyebrow">LIVE PROMISES</p>
            <h2 id="active-tasks-title">正在进行的约定</h2>
          </div>
          <button type="button" className="btn btn--soft btn--small" onClick={openCreate}>
            <Plus size={14} /> 写一个新的
          </button>
        </header>

        {tasks.length > 0 ? (
          <ul className="manage-list">
            {tasks.map((task) => (
              <ManageTaskCard
                key={task.id}
                task={task}
                owner={memberFor(task.ownerId)}
                onEdit={openEdit}
                onArchive={setArchiving}
              />
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={<ListChecks size={22} />}
            title="还没有正在使用的约定"
            description="先写下一个小目标，让日子有一个可以盖章的地方。"
            action={<button type="button" className="btn btn--primary btn--small" onClick={openCreate}>写下第一个约定</button>}
          />
        )}

        <button type="button" className="add-task-row" onClick={openCreate}>
          <span><Plus size={15} /> 再写一个新的约定</span>
          <small>每天一点，也算数</small>
        </button>
      </section>

      <section className="panel archived-panel" aria-labelledby="archived-title">
        <button
          type="button"
          className="archived-panel__toggle"
          onClick={() => setShowArchived((value) => !value)}
          aria-expanded={showArchived}
        >
          <span>
            <span className="eyebrow">PUT AWAY FOR NOW</span>
            <strong id="archived-title">收起的约定</strong>
            <small>{archived.length} 个</small>
          </span>
          {showArchived ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {showArchived ? (
          archived.length > 0 ? (
            <ul className="archived-list">
              {archived.map((task) => {
                const owner = memberFor(task.ownerId);
                return (
                  <li key={task.id} className="archived-task">
                    <span className="archived-task__icon" aria-hidden="true">{task.icon}</span>
                    <div className="archived-task__copy">
                      <p>{task.title}</p>
                      <span>
                        {owner.shortName} · {cadenceLabel(task.cadence)}
                        {task.archivedAt ? ` · ${formatShortDate(task.archivedAt)}收起` : ""}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn--ghost btn--tiny"
                      onClick={() => void handleRestore(task)}
                      disabled={restoringId === task.id}
                    >
                      <RotateCcw size={13} className={restoringId === task.id ? "spin" : ""} />
                      恢复
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="archived-panel__empty">还没有收起任何约定。想暂时休息一下的时候，再回来这里。</p>
          )
        ) : null}
      </section>

      <footer className="page-footnote">
        <span className="page-footnote__line" />
        <p><Sparkles size={12} /> 约定不是任务清单，是认真生活的证据。 <span>ZR & SH</span></p>
        <span className="page-footnote__line" />
      </footer>

      <TaskFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        task={editingTask}
      />
      <ConfirmDialog
        open={Boolean(archiving)}
        onClose={() => setArchiving(null)}
        onConfirm={handleArchive}
        title="要把这个约定收起来吗？"
        description={
          archiving
            ? `「${archiving.title}」会从今天的约定里消失，但已经完成的记录和奖励都会留在小屋里。之后可以随时恢复。`
            : undefined
        }
        confirmLabel="先收起来"
        cancelLabel="再想想"
        danger
      />
    </div>
  );
}
