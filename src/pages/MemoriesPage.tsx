import {
  CalendarDays,
  Check,
  Heart,
  Lock,
  Mail,
  RotateCcw,
  Sparkles,
  Ticket,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useSession } from "../context";
import type { ActivityItem } from "../types";
import {
  formatFullDate,
  formatTime,
  monthDayFromKey,
} from "../lib/format";
import { Avatar } from "../components/Avatar";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";

function activityIcon(type: string) {
  if (type === "task_reward") return <Check size={14} />;
  if (type === "task_undo") return <RotateCcw size={14} />;
  if (type === "combine") return <Sparkles size={14} />;
  if (type === "wish_spend") return <Mail size={14} />;
  if (type === "wish_fulfilled") return <Heart size={14} />;
  if (type === "wish_refund") return <Heart size={14} />;
  return <Ticket size={14} />;
}

function offsetDateKey(key: string, days: number): string {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function activityTone(type: string) {
  if (type === "task_reward") return "reward";
  if (type === "task_undo") return "undo";
  if (type === "combine") return "combine";
  if (type === "wish_fulfilled") return "fulfilled";
  if (type === "wish_refund") return "refund";
  return "wish";
}

export function MemoriesPage() {
  const { state } = useSession();
  if (!state) return null;

  const { stats, activity, couple, me, partner } = state;
  const achievements = [
    {
      key: "firstStamp",
      title: "第一枚印章",
      description: "完成第一个认真写下的约定",
      icon: <Check size={17} />,
      unlocked: stats.achievements.firstStamp,
    },
    {
      key: "firstCombine",
      title: "第一张合成卡",
      description: "把零散的碎片拼成一张许愿卡",
      icon: <Sparkles size={17} />,
      unlocked: stats.achievements.firstCombine,
    },
    {
      key: "wishComeTrue",
      title: "愿望成真",
      description: "看着第一个愿望被亲手实现",
      icon: <Heart size={17} />,
      unlocked: stats.achievements.wishComeTrue,
    },
    {
      key: "sevenDay",
      title: "七日之约",
      description: "连续七天，都没有忘记认真生活",
      icon: <CalendarDays size={17} />,
      unlocked: stats.achievements.sevenDay,
    },
  ];
  const unlockedCount = achievements.filter((item) => item.unlocked).length;
  const bestStreak = Math.max(
    stats.me.bestStreak,
    stats.partner?.bestStreak || 0,
  );
  const recent = [...activity].slice(0, 30);
  const groups: { key: string; label: string; items: ActivityItem[] }[] = [];
  for (const item of recent) {
    const existing = groups.find((group) => group.key === item.dateKey);
    if (existing) {
      existing.items.push(item);
    } else {
      groups.push({
        key: item.dateKey,
        label:
          item.dateKey === state.today.date
            ? "今天"
            : item.dateKey === offsetDateKey(state.today.date, -1)
              ? "昨天"
              : monthDayFromKey(item.dateKey),
        items: [item],
      });
    }
  }

  function memberFor(id?: string) {
    if (id === me.id) return me;
    if (partner && id === partner.id) return partner;
    return me;
  }

  return (
    <div className="memories-page page-reveal">
      <PageHeader
        eyebrow="OUR LITTLE ARCHIVE"
        title={<>时光信箱<span className="title-dot">。</span></>}
        subtitle="那些认真完成的约定、认真许下的愿望，都会在这里留下邮戳。"
        actions={
          <Link to="/" className="btn btn--ghost">
            回到今天
          </Link>
        }
      />

      <section className="memory-summary">
        <div className="memory-summary__copy">
          <p className="eyebrow">A LETTER TO OUR DAYS</p>
          <h2>
            日子有迹可循，<br />
            <span>喜欢也是。</span>
          </h2>
          <p className="memory-summary__sub">
            {couple.anniversary && couple.togetherDays
              ? `从 ${formatFullDate(new Date(`${couple.anniversary}T12:00:00+08:00`))} 开始，你们已经一起走了 ${couple.togetherDays} 天。`
              : "把在一起的纪念日写进小屋，以后每一次回头，都能看见故事从哪里开始。"}
          </p>
          {!couple.anniversary ? (
            <Link to="/settings" className="text-button text-button--accent">
              写下我们的纪念日 <CalendarDays size={13} />
            </Link>
          ) : (
            <span className="memory-summary__since">TOGETHER, STILL COUNTING.</span>
          )}
          <div className="memory-summary__signature">小予 & 小愿</div>
        </div>
        <div className="memory-summary__stats">
          <div className="memory-stat">
            <span className="memory-stat__icon"><Check size={16} /></span>
            <strong>{stats.couple.totalCompleted}</strong>
            <p>一起完成的约定</p>
          </div>
          <div className="memory-stat">
            <span className="memory-stat__icon"><Heart size={16} /></span>
            <strong>{stats.couple.fulfilledWishes}</strong>
            <p>被实现的愿望</p>
          </div>
          <div className="memory-stat">
            <span className="memory-stat__icon"><Sparkles size={16} /></span>
            <strong>{stats.couple.totalWishes}</strong>
            <p>认真许下的心愿</p>
          </div>
          <div className="memory-stat">
            <span className="memory-stat__icon"><CalendarDays size={16} /></span>
            <strong>{bestStreak}</strong>
            <p>最长的连续记录</p>
          </div>
        </div>
        <span className="memory-summary__seal" aria-hidden="true">
          <span>ZR</span>
          <i>♥</i>
          <span>SH</span>
        </span>
        <span className="memory-summary__postmark" aria-hidden="true">POSTED WITH LOVE</span>
      </section>

      <div className="memory-mid-grid">
        <section className="panel heatmap-panel" aria-labelledby="heatmap-title">
          <header className="panel-head">
            <div>
              <p className="eyebrow">A MAP OF LITTLE DAYS</p>
              <h2 id="heatmap-title">最近的 35 天</h2>
            </div>
            <span className="panel-head__aside">每一格，都是一天</span>
          </header>
          <div className="heatmap" aria-label="最近 35 天的完成情况">
            {stats.heatmap.map((cell, index) => (
              <span
                key={cell.date}
                className={`heatmap__cell heatmap__cell--${Math.min(3, cell.count)} ${
                  index === stats.heatmap.length - 1 ? "is-today" : ""
                }`}
                title={`${monthDayFromKey(cell.date)} · ${cell.count} 个约定`}
                aria-label={`${monthDayFromKey(cell.date)}，完成 ${cell.count} 个约定`}
              >
                {cell.count > 0 ? <span className="heatmap__dot" /> : null}
              </span>
            ))}
          </div>
          <div className="heatmap__legend">
            <span>{monthDayFromKey(stats.heatmap[0]?.date || state.today.date)}</span>
            <div className="heatmap__scale">
              <small>少</small>
              {[0, 1, 2, 3].map((level) => (
                <span key={level} className={`heatmap__cell heatmap__cell--${level}`} />
              ))}
              <small>多</small>
            </div>
            <span>今天</span>
          </div>
          <p className="heatmap-panel__note">
            <Sparkles size={13} />
            一两个小约定，也算认真生活。不用把每一天都填满。
          </p>
        </section>

        <section className="panel badges-panel" aria-labelledby="badges-title">
          <header className="panel-head">
            <div>
              <p className="eyebrow">LITTLE MILESTONES</p>
              <h2 id="badges-title">小小里程碑</h2>
            </div>
            <span className="panel-head__aside">{unlockedCount} / 4</span>
          </header>
          <div className="badge-list">
            {achievements.map((item) => (
              <div key={item.key} className={`badge-item ${item.unlocked ? "is-unlocked" : "is-locked"}`}>
                <span className="badge-item__icon" aria-hidden="true">
                  {item.unlocked ? item.icon : <Lock size={15} />}
                </span>
                <div>
                  <p>{item.title}</p>
                  <span>{item.description}</span>
                </div>
                {item.unlocked ? <span className="badge-item__status">已点亮</span> : null}
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="panel timeline-panel" aria-labelledby="timeline-title">
        <header className="panel-head">
          <div>
            <p className="eyebrow">THE STORY SO FAR</p>
            <h2 id="timeline-title">小屋大事记</h2>
          </div>
          <span className="panel-head__aside">最近的 {recent.length} 条</span>
        </header>

        {groups.length > 0 ? (
          <div className="timeline">
            {groups.map((group) => (
              <section key={group.key} className="timeline-group" aria-label={group.label}>
                <div className="timeline-group__label">
                  <span>{group.label}</span>
                  <i aria-hidden="true" />
                </div>
                <div className="timeline-group__items">
                  {group.items.map((item) => {
                    const member = memberFor(item.actorId);
                    return (
                      <div key={item.id} className={`timeline-item timeline-item--${activityTone(item.type)}`}>
                        <span className="timeline-item__dot" aria-hidden="true">
                          {activityIcon(item.type)}
                        </span>
                        <div className="timeline-item__card">
                          <div className="timeline-item__top">
                            <div className="timeline-item__who">
                              <Avatar member={member} size="xs" showEmoji={false} />
                              <span>{item.text}</span>
                            </div>
                            <time>{formatTime(item.createdAt)}</time>
                          </div>
                          {item.detail ? <p className="timeline-item__detail">{item.detail}</p> : null}
                          {item.cardDelta !== 0 || item.fragmentDelta !== 0 ? (
                            <div className="timeline-item__deltas">
                              {item.cardDelta !== 0 ? (
                                <span><Ticket size={10} /> {item.cardDelta > 0 ? "+" : ""}{item.cardDelta} 卡</span>
                              ) : null}
                              {item.fragmentDelta !== 0 ? (
                                <span><Sparkles size={10} /> {item.fragmentDelta > 0 ? "+" : ""}{item.fragmentDelta} 碎片</span>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <EmptyState
            compact
            icon={<Mail size={22} />}
            title="大事记还在等第一笔"
            description="完成一个约定、许下一个愿望，这里就会留下第一枚邮戳。"
            action={<Link to="/" className="btn btn--soft btn--small">回到今天</Link>}
          />
        )}
        {activity.length > recent.length ? (
          <p className="timeline__more">更早的故事，已经好好收在数据备份里。</p>
        ) : null}
      </section>

      <footer className="page-footnote">
        <span className="page-footnote__line" />
        <p><Heart size={12} /> 我们一起走过的日子，都算数。 <span>ZR & SH</span></p>
        <span className="page-footnote__line" />
      </footer>
    </div>
  );
}
