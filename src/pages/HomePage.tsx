import { useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Heart,
  Mail,
  Plus,
  Sparkles,
  Ticket,
} from "lucide-react";
import { Link } from "react-router-dom";
import { ApiError, api } from "../api";
import { useSession } from "../context";
import type { Task } from "../types";
import {
  formatHeroDate,
  formatTime,
  greetingNow,
  weekdayLabel,
} from "../lib/format";
import { Avatar } from "../components/Avatar";
import { ConfirmDialog } from "../components/Modal";
import { FragmentMeter } from "../components/FragmentMeter";
import { LoveLetterIllustration } from "../components/LoveLetterIllustration";
import { TaskFormModal } from "../components/TaskFormModal";
import { TaskRow } from "../components/TaskRow";
import { WishModal } from "../components/WishModal";

type TaskFilter = "all" | "mine" | "partner";

export function HomePage() {
  const { state, mutate, notify, celebrate } = useSession();
  const [filter, setFilter] = useState<TaskFilter>("all");
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [wishOpen, setWishOpen] = useState(false);
  const [undoTarget, setUndoTarget] = useState<Task | null>(null);

  if (!state || !state.partner) return null;
  const { me, partner, wallets, tasks, stats, wishes, couple } = state;

  const tasksForFilter = tasks
    .filter((task) => {
      if (filter === "mine") return task.ownerId === me.id;
      if (filter === "partner") return task.ownerId === partner.id;
      return true;
    })
    .sort((a, b) => Number(a.completed) - Number(b.completed));

  const myCount = tasks.filter((task) => task.ownerId === me.id).length;
  const partnerCount = tasks.filter((task) => task.ownerId === partner.id).length;
  const incompleteCount = tasks.filter((task) => !task.completed).length;
  const pendingWishes = wishes.filter((wish) => wish.status === "pending");
  const latestPending = pendingWishes[0] || null;
  const latestFulfilled = wishes.find((wish) => wish.status === "fulfilled") || null;
  const weekCells = stats.heatmap.slice(-7);

  function memberFor(ownerId: string) {
    return ownerId === me.id ? me : partner;
  }

  async function handleComplete(task: Task) {
    if (busyTaskId) return;
    setBusyTaskId(task.id);
    const owner = memberFor(task.ownerId);
    try {
      const next = await mutate(() => api.completeTask(task.id));
      const ownerWallet = next.me.id === owner.id ? next.wallets.me : next.wallets.partner;
      const total =
        task.rewardType === "cards" ? ownerWallet?.cards ?? 0 : ownerWallet?.fragments ?? 0;
      const helper =
        task.ownerId === next.me.id
          ? task.rewardType === "cards"
            ? `存折里现在有 ${total} 张许愿卡`
            : ownerWallet?.untilNextCard === 0
              ? "碎片已经够啦，可以去合成许愿卡"
              : `再攒 ${ownerWallet?.untilNextCard ?? 0} 枚就能合成一张`
          : `奖励已经存进 ${owner.shortName} 的存折`;
      celebrate({
        title: "盖章成功",
        subtitle: task.title,
        rewardLabel:
          task.rewardType === "cards"
            ? `+${task.rewardAmount} 张许愿卡`
            : `+${task.rewardAmount} 枚许愿碎片`,
        helper,
        tone: task.rewardType === "cards" ? "card" : "fragment",
      });
    } catch (cause) {
      notify(cause instanceof ApiError || cause instanceof Error ? cause.message : "没有盖上章，请再试一次", "error");
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleUndo() {
    if (!undoTarget?.completionId) return;
    await mutate(() => api.undoCompletion(undoTarget.completionId as string));
    setUndoTarget(null);
    notify("这次盖章已经撤销，奖励也退回来了", "success");
  }

  return (
    <div className="home-page page-reveal">
      <section className="hero">
        <div className="hero__pattern" aria-hidden="true" />
        <div className="hero__copy">
          <div className="hero__date-row">
            <span className="hero__date">
              <CalendarDays size={13} />
              {formatHeroDate(state.serverTime)}
            </span>
            {couple.togetherDays ? (
              <span className="hero__together">在一起的第 {couple.togetherDays} 天</span>
            ) : (
              <span className="hero__together hero__together--quiet">今天也有一点想你</span>
            )}
          </div>
          <h1 className="hero__title">
            {greetingNow()}，<span className="hand">{me.shortName}</span>。
          </h1>
          <p className="hero__subtitle">
            今天也不必很厉害，认真完成一件小事，<br className="desktop-only" />
            就离一个愿望更近一点。
          </p>
          <div className="hero__stats">
            <div className="hero__stat">
              <strong>{stats.couple.todayMine}</strong>
              <span>今天已盖章</span>
            </div>
            <span className="hero__stat-divider" aria-hidden="true" />
            <div className="hero__stat">
              <strong>{stats.couple.todayPartner}</strong>
              <span>{partner.shortName} 今天</span>
            </div>
            <span className="hero__stat-divider" aria-hidden="true" />
            <div className="hero__stat">
              <strong>{stats.couple.activeTasks}</strong>
              <span>我们的约定</span>
            </div>
          </div>
        </div>
        <div className="hero__art">
          <LoveLetterIllustration recipientName={partner.shortName} />
        </div>
        <span className="hero__corner-note" aria-hidden="true">made with care, for you.</span>
      </section>

      <section className="passbook-strip" aria-label="我的许愿存折概览">
        <div className="passbook-strip__identity">
          <span className="passbook-strip__ticket-icon" aria-hidden="true">
            <Ticket size={20} strokeWidth={1.7} />
          </span>
          <div>
            <p className="passbook-strip__overline">MY WISH PASSBOOK</p>
            <p className="passbook-strip__label">{me.shortName}的许愿存折</p>
          </div>
        </div>
        <div className="passbook-strip__balance">
          <strong>{wallets.me.cards}</strong>
          <span>张许愿卡</span>
          {wallets.me.cards > 0 ? (
            <button type="button" className="text-button text-button--accent" onClick={() => setWishOpen(true)}>
              许个愿 <ArrowRight size={13} />
            </button>
          ) : (
            <span className="passbook-strip__small">完成约定即可得到</span>
          )}
        </div>
        <div className="passbook-strip__divider" aria-hidden="true" />
        <div className="passbook-strip__fragments">
          <div className="passbook-strip__fragment-head">
            <span><Sparkles size={13} /> 许愿碎片</span>
            <strong>{wallets.me.fragments}<small> / {couple.fragmentsPerCard}</small></strong>
          </div>
          <FragmentMeter
            fragments={wallets.me.fragments}
            threshold={couple.fragmentsPerCard}
            compact
          />
        </div>
        <div className="passbook-strip__end">
          <div className="passbook-strip__partner">
            <Avatar member={partner} size="xs" showEmoji={false} />
            <span>{partner.shortName} 有 {wallets.partner?.cards ?? 0} 张</span>
          </div>
          <Link to="/wallet" className="btn btn--soft btn--small">
            打开存折 <ArrowRight size={14} />
          </Link>
        </div>
      </section>

      <div className="dashboard-grid">
        <section className="panel tasks-panel" aria-labelledby="today-promises">
          <header className="panel-head tasks-panel__head">
            <div>
              <p className="eyebrow">TODAY&apos;S PROMISES</p>
              <div className="panel-head__title-row">
                <h2 id="today-promises">今天的约定</h2>
                {incompleteCount > 0 ? (
                  <span className="count-badge">{incompleteCount} 件等你</span>
                ) : tasks.length > 0 ? (
                  <span className="count-badge count-badge--done"><Check size={12} /> 今天都收好啦</span>
                ) : null}
              </div>
              <p className="panel-head__sub">每完成一件，就给未来的愿望存一点路费。</p>
            </div>
            <button type="button" className="btn btn--primary btn--small tasks-panel__add" onClick={() => setTaskFormOpen(true)}>
              <Plus size={15} />
              新增约定
            </button>
          </header>

          <div className="tasks-toolbar">
            <div className="filter-pills" role="tablist" aria-label="筛选约定">
              <button
                type="button"
                role="tab"
                aria-selected={filter === "all"}
                className={filter === "all" ? "is-active" : ""}
                onClick={() => setFilter("all")}
              >
                全部 <span>{tasks.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filter === "mine"}
                className={filter === "mine" ? "is-active" : ""}
                onClick={() => setFilter("mine")}
              >
                {me.shortName} <span>{myCount}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filter === "partner"}
                className={filter === "partner" ? "is-active" : ""}
                onClick={() => setFilter("partner")}
              >
                {partner.shortName} <span>{partnerCount}</span>
              </button>
            </div>
            <Link to="/tasks" className="text-button text-button--muted">
              管理约定
              <ArrowRight size={13} />
            </Link>
          </div>

          {tasksForFilter.length > 0 ? (
            <ul className="task-list">
              {tasksForFilter.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  owner={memberFor(task.ownerId)}
                  partner={partner}
                  busy={busyTaskId === task.id}
                  onComplete={(item) => void handleComplete(item)}
                  onUndo={setUndoTarget}
                />
              ))}
            </ul>
          ) : (
            <div className="task-empty">
              <span className="task-empty__stamp" aria-hidden="true">☾</span>
              <p>{tasks.length === 0 ? "小屋里还没有约定。" : "这个筛选下暂时没有约定。"}</p>
              <button type="button" className="text-button text-button--accent" onClick={() => setTaskFormOpen(true)}>
                写下第一个约定 <Plus size={14} />
              </button>
            </div>
          )}

          {tasksForFilter.length > 0 ? (
            <button type="button" className="add-task-row" onClick={() => setTaskFormOpen(true)}>
              <span><Plus size={15} /> 再写一个新的约定</span>
              <small>约定可以是你们任何一个人的</small>
            </button>
          ) : null}
        </section>

        <aside className="dashboard-side">
          <section className="side-card wish-peek" aria-labelledby="latest-wish-title">
            <header className="side-card__head">
              <div>
                <p className="eyebrow">A WISH IN THE AIR</p>
                <h2 id="latest-wish-title">最近的心愿</h2>
              </div>
              <span className="side-card__seal" aria-hidden="true"><Mail size={16} /></span>
            </header>
            {latestPending ? (
              <>
                <div className="wish-peek__route">
                  <Avatar member={latestPending.wisher} size="xs" showEmoji={false} />
                  <span>{latestPending.wisher.shortName}</span>
                  <span className="wish-peek__arrow" aria-hidden="true">→</span>
                  <Avatar member={latestPending.recipient} size="xs" showEmoji={false} />
                  <span>{latestPending.recipient.shortName}</span>
                  <span className="wish-peek__time">{formatTime(latestPending.createdAt)}</span>
                </div>
                <blockquote className="wish-peek__content">“{latestPending.content}”</blockquote>
                <footer className="wish-peek__footer">
                  <span className="wish-peek__status"><Heart size={12} /> 正在等一个兑现</span>
                  <Link to="/wishes" className="text-button text-button--accent">
                    去看看 <ArrowRight size={13} />
                  </Link>
                </footer>
              </>
            ) : latestFulfilled ? (
              <>
                <div className="wish-peek__route">
                  <Avatar member={latestFulfilled.wisher} size="xs" showEmoji={false} />
                  <span>{latestFulfilled.wisher.shortName}</span>
                  <span className="wish-peek__arrow" aria-hidden="true">→</span>
                  <Avatar member={latestFulfilled.recipient} size="xs" showEmoji={false} />
                  <span>{latestFulfilled.recipient.shortName}</span>
                  <span className="wish-peek__time">已实现</span>
                </div>
                <blockquote className="wish-peek__content">“{latestFulfilled.content}”</blockquote>
                <footer className="wish-peek__footer">
                  <span className="wish-peek__status wish-peek__status--done"><Check size={12} /> 已经好好实现了</span>
                  <Link to="/wishes" className="text-button text-button--accent">
                    回忆一下 <ArrowRight size={13} />
                  </Link>
                </footer>
              </>
            ) : (
              <div className="wish-peek__empty">
                <span aria-hidden="true">✉</span>
                <p>还没有寄出的愿望。<br />等第一张许愿卡到手，就写一个给 TA 吧。</p>
                <Link to="/wallet" className="text-button text-button--accent">
                  去存折看看 <ArrowRight size={13} />
                </Link>
              </div>
            )}
          </section>

          <section className="streak-panel" aria-labelledby="streak-title">
            <div className="streak-panel__texture" aria-hidden="true" />
            <header className="streak-panel__head">
              <div>
                <p className="eyebrow">A LITTLE PERSISTENCE</p>
                <h2 id="streak-title">小小的坚持</h2>
              </div>
              <Sparkles size={18} className="streak-panel__icon" />
            </header>
            <div className="streak-panel__number">
              <strong>{stats.me.currentStreak}</strong>
              <span>天</span>
            </div>
            <p className="streak-panel__copy">
              {stats.me.currentStreak > 0 ? "连续完成约定的日子，正在慢慢变长。" : "从今天开始，也会是一段很长的故事。"}
            </p>
            <div className="week-dots" aria-label="最近七天的完成情况">
              {weekCells.map((cell, index) => (
                <div key={cell.date} className="week-dot">
                  <span
                    className={`week-dot__circle ${cell.count > 0 ? "is-done" : ""} ${index === weekCells.length - 1 ? "is-today" : ""}`}
                    title={`${cell.date} · 完成 ${cell.count} 个约定`}
                  >
                    {cell.count > 0 ? <Check size={10} strokeWidth={3} /> : null}
                  </span>
                  <small>{weekdayLabel(cell.date).replace("周", "")}</small>
                </div>
              ))}
            </div>
            <footer className="streak-panel__footer">
              <span>最长连续 {stats.me.bestStreak} 天</span>
              <Link to="/memories">看看足迹 <ArrowRight size={13} /></Link>
            </footer>
          </section>

          <p className="side-quote">
            “喜欢不是一件大事，<br />是很多件小事都想到了你。”
          </p>
        </aside>
      </div>

      <footer className="page-footnote">
        <span className="page-footnote__line" />
        <p><Heart size={12} /> 认真生活，认真偏心。 <span>ZR & SH</span></p>
        <span className="page-footnote__line" />
      </footer>

      <TaskFormModal open={taskFormOpen} onClose={() => setTaskFormOpen(false)} />
      <WishModal open={wishOpen} onClose={() => setWishOpen(false)} />
      <ConfirmDialog
        open={Boolean(undoTarget)}
        onClose={() => setUndoTarget(null)}
        onConfirm={handleUndo}
        title="要撤销这次盖章吗？"
        description={
          undoTarget
            ? `「${undoTarget.title}」会重新回到待完成，奖励也会一起退回。如果存折里已经不够退回这份奖励，就不能撤销。`
            : undefined
        }
        confirmLabel="撤销盖章"
        cancelLabel="留着吧"
        danger
      />
    </div>
  );
}
