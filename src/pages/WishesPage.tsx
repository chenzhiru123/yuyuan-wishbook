import { useState } from "react";
import { ArrowRight, Heart, Mail, Sparkles, Ticket } from "lucide-react";
import { Link } from "react-router-dom";
import { ApiError, api } from "../api";
import { useSession } from "../context";
import type { Wish, WishStatus } from "../types";
import { ConfirmDialog } from "../components/Modal";
import { EmptyState } from "../components/EmptyState";
import { FulfillModal } from "../components/FulfillModal";
import { PageHeader } from "../components/PageHeader";
import { WishCard } from "../components/WishCard";
import { WishModal } from "../components/WishModal";

type Filter = "all" | WishStatus;

const filterLabels: Record<Filter, string> = {
  all: "全部",
  pending: "待实现",
  fulfilled: "已实现",
  withdrawn: "已收回",
};

export function WishesPage() {
  const { state, mutate, notify } = useSession();
  const [filter, setFilter] = useState<Filter>("all");
  const [wishOpen, setWishOpen] = useState(false);
  const [fulfilling, setFulfilling] = useState<Wish | null>(null);
  const [withdrawing, setWithdrawing] = useState<Wish | null>(null);

  if (!state) return null;

  const cards = state.wallets.me.cards;
  const counts: Record<Filter, number> = {
    all: state.wishes.length,
    pending: state.wishes.filter((wish) => wish.status === "pending").length,
    fulfilled: state.wishes.filter((wish) => wish.status === "fulfilled").length,
    withdrawn: state.wishes.filter((wish) => wish.status === "withdrawn").length,
  };

  const filtered = state.wishes
    .filter((wish) => filter === "all" || wish.status === filter)
    .sort((a, b) => {
      if (a.status === "pending" && b.status !== "pending") return -1;
      if (a.status !== "pending" && b.status === "pending") return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  async function handleWithdraw() {
    if (!withdrawing) return;
    await mutate(() => api.withdrawWish(withdrawing.id));
    setWithdrawing(null);
    notify("愿望已经轻轻收回，许愿卡回到了存折", "success");
  }

  const openWish = () => {
    if (cards < 1) {
      notify("存折里还没有许愿卡，先去完成一个约定吧", "info");
      return;
    }
    setWishOpen(true);
  };

  return (
    <div className="wishes-page page-reveal">
      <PageHeader
        eyebrow="OUR LITTLE WISHES"
        title={<>我们的愿望<span className="title-dot">。</span></>}
        subtitle="把想要一起发生的事，认真写下来，然后等它慢慢成真。"
        actions={
          <>
            {cards > 0 ? (
              <button type="button" className="btn btn--primary" onClick={openWish}>
                <Mail size={15} />
                用许愿卡许愿
                <span className="btn__badge">{cards}</span>
              </button>
            ) : (
              <Link to="/wallet" className="btn btn--soft">
                <Ticket size={15} />
                先攒一张许愿卡
              </Link>
            )}
            <Link to="/wallet" className="btn btn--ghost">
              看看存折
            </Link>
          </>
        }
      />

      <section className="wishes-banner" aria-label="愿望概览">
        <div className="wishes-banner__copy">
          <span className="wishes-banner__mark" aria-hidden="true">“</span>
          <p>
            许愿不是把期待交给运气，<br />
            是把想和你一起做的事，认真说出口。
          </p>
        </div>
        <div className="wishes-banner__numbers">
          <div>
            <span className="wishes-banner__number">{counts.pending}</span>
            <small>正在期待</small>
          </div>
          <span className="wishes-banner__divider" aria-hidden="true" />
          <div>
            <span className="wishes-banner__number">{counts.fulfilled}</span>
            <small>已经实现</small>
          </div>
          <span className="wishes-banner__divider" aria-hidden="true" />
          <div>
            <span className="wishes-banner__number">{cards}</span>
            <small>我的许愿卡</small>
          </div>
        </div>
        <span className="wishes-banner__stamp" aria-hidden="true">
          <Heart size={16} />
          WITH LOVE
        </span>
      </section>

      <div className="wishes-toolbar">
        <div className="filter-pills filter-pills--large" role="tablist" aria-label="筛选愿望">
          {(Object.keys(filterLabels) as Filter[]).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              className={filter === value ? "is-active" : ""}
              onClick={() => setFilter(value)}
            >
              {filterLabels[value]} <span>{counts[value]}</span>
            </button>
          ))}
        </div>
        <p className="wishes-toolbar__hint">
          <Sparkles size={13} />
          许愿卡由你们各自完成约定获得，可以互相许愿。
        </p>
      </div>

      {filtered.length > 0 ? (
        <div className="wish-grid">
          {filtered.map((wish, index) => (
            <WishCard
              key={wish.id}
              wish={wish}
              index={index}
              onFulfill={setFulfilling}
              onWithdraw={setWithdrawing}
            />
          ))}
        </div>
      ) : (
        <div className="panel wishes-empty-panel">
          <EmptyState
            icon={<Mail size={23} />}
            title={
              filter === "all"
                ? "信箱里还空空的"
                : filter === "pending"
                  ? "没有正在等待的愿望"
                  : filter === "fulfilled"
                    ? "还没有被实现的愿望"
                    : "没有收回的愿望"
            }
            description={
              cards > 0
                ? "你还有许愿卡，可以把一个期待寄给对方。"
                : "先完成一件小事，让第一张许愿卡发生。"
            }
            action={
              cards > 0 ? (
                <button type="button" className="btn btn--primary btn--small" onClick={openWish}>
                  写第一个愿望 <ArrowRight size={14} />
                </button>
              ) : (
                <Link to="/" className="btn btn--soft btn--small">
                  去看看今天的约定 <ArrowRight size={14} />
                </Link>
              )
            }
          />
        </div>
      )}

      <footer className="page-footnote">
        <span className="page-footnote__line" />
        <p><Heart size={12} /> 愿望被实现的时候，日子就多了一枚书签。 <span>ZR & SH</span></p>
        <span className="page-footnote__line" />
      </footer>

      <WishModal open={wishOpen} onClose={() => setWishOpen(false)} />
      <FulfillModal wish={fulfilling} onClose={() => setFulfilling(null)} />
      <ConfirmDialog
        open={Boolean(withdrawing)}
        onClose={() => setWithdrawing(null)}
        onConfirm={handleWithdraw}
        title="要收回这个愿望吗？"
        description={
          withdrawing
            ? `“${withdrawing.content}”会从待实现变成已收回，扣掉的 1 张许愿卡会退回你的存折。`
            : undefined
        }
        confirmLabel="收回并退回许愿卡"
        cancelLabel="留着吧"
        danger
      />
    </div>
  );
}
