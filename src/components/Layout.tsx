import { useEffect } from "react";
import {
  Archive,
  Cloud,
  CloudOff,
  ListChecks,
  Loader2,
  Mail,
  Settings,
  Sun,
  Ticket,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useSession } from "../context";
import { avatarLetter, daysTogetherLabel } from "../lib/format";
import { Avatar, AvatarPair } from "./Avatar";
import { Brand } from "./Brand";

const primaryNav = [
  { to: "/", label: "今日的约定", shortLabel: "今日", icon: Sun, end: true },
  { to: "/wallet", label: "许愿存折", shortLabel: "存折", icon: Ticket },
  { to: "/wishes", label: "我们的愿望", shortLabel: "愿望", icon: Mail },
  { to: "/memories", label: "时光信箱", shortLabel: "回忆", icon: Archive },
  { to: "/tasks", label: "约定管理", shortLabel: "约定", icon: ListChecks },
];

function SyncStatus({ compact = false }: { compact?: boolean }) {
  const { connection, syncing } = useSession();
  const status = syncing ? "syncing" : connection;
  const copy =
    status === "syncing"
      ? "同步中"
      : status === "live"
        ? "已同步"
        : status === "offline"
          ? "等待网络"
          : "连接中";
  const Icon = status === "offline" ? CloudOff : status === "syncing" || status === "connecting" ? Loader2 : Cloud;
  return (
    <span
      className={`sync-status sync-status--${status} ${compact ? "sync-status--compact" : ""}`}
      title={status === "live" ? "两台设备可以同时使用，正在实时同步" : copy}
      aria-live="polite"
    >
      <Icon size={compact ? 12 : 13} className={status === "syncing" || status === "connecting" ? "spin" : ""} />
      {!compact ? <span>{copy}</span> : <span className="sr-only">{copy}</span>}
    </span>
  );
}

function Sidebar() {
  const { state } = useSession();
  if (!state) return null;
  const { me, partner, couple, stats } = state;
  const anniversaries = daysTogetherLabel(couple.togetherDays);

  return (
    <aside className="sidebar">
      <div className="sidebar__top">
        <Brand />
        {partner ? (
          <div className="couple-card">
            <AvatarPair a={me} b={partner} size="sm" />
            <div className="couple-card__names">
              <strong>
                {me.name} <span>&</span> {partner.name}
              </strong>
              <small>{anniversaries || "把普通日子，过成纪念日"}</small>
            </div>
            <span className="couple-card__sprig" aria-hidden="true">❧</span>
          </div>
        ) : null}

        <nav className="side-nav" aria-label="主要导航">
          <p className="side-nav__label">我们的小屋</p>
          {primaryNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `side-nav__item ${isActive ? "is-active" : ""}`}
              >
                <span className="side-nav__icon" aria-hidden="true">
                  <Icon size={17} strokeWidth={1.9} />
                </span>
                <span>{item.label}</span>
                {item.to === "/wishes" && stats.couple.pendingWishes > 0 ? (
                  <span className="side-nav__badge">{stats.couple.pendingWishes}</span>
                ) : null}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="sidebar__bottom">
        <div className="sidebar-quote">
          <span className="sidebar-quote__mark" aria-hidden="true">“</span>
          <p>认真生活的人，<br />值得所有偏心。</p>
          <small>—— 予愿</small>
        </div>
        <div className="sidebar__meta">
          <SyncStatus />
          <Link to="/settings" className="sidebar-settings" aria-label="小屋设置">
            <Settings size={15} />
            小屋设置
          </Link>
        </div>
        <Link to="/settings" className="sidebar-user">
          <Avatar member={me} size="sm" />
          <span className="sidebar-user__copy">
            <strong>{me.name}</strong>
            <small>{me.roleLabel} · {partner?.shortName ?? "TA"} 的另一半</small>
          </span>
          <span className="sidebar-user__switch">换人</span>
        </Link>
      </div>
    </aside>
  );
}

function MobileHeader() {
  const { state } = useSession();
  if (!state) return null;
  return (
    <header className="mobile-header">
      <Brand compact />
      <div className="mobile-header__right">
        <SyncStatus compact />
        <Link to="/settings" className="mobile-header__user" aria-label="打开小屋设置">
          <Avatar member={state.me} size="xs" />
          <span>{state.me.shortName}</span>
        </Link>
      </div>
    </header>
  );
}

function MobileNav() {
  const { state } = useSession();
  if (!state) return null;
  const pending = state.stats.couple.pendingWishes;
  return (
    <nav className="bottom-nav" aria-label="手机导航">
      {primaryNav.filter((item) => item.to !== "/tasks").map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `bottom-nav__item ${isActive ? "is-active" : ""}`}
          >
            <span className="bottom-nav__icon">
              <Icon size={21} strokeWidth={1.8} />
              {item.to === "/wishes" && pending > 0 ? (
                <span className="bottom-nav__dot" aria-label={`${pending} 个待实现愿望`} />
              ) : null}
            </span>
            <span>{item.shortLabel}</span>
          </NavLink>
        );
      })}
      <NavLink
        to="/settings"
        className={({ isActive }) => `bottom-nav__item ${isActive ? "is-active" : ""}`}
      >
        <span className="bottom-nav__icon">
          <span className={`mini-avatar `} aria-hidden="true">{avatarLetter(state.me)}</span>
        </span>
        <span>我的</span>
      </NavLink>
    </nav>
  );
}

export function AppLayout() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="app-main">
        <MobileHeader />
        <main className="page-wrap">
          <Outlet />
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
