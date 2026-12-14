import { useState, type CSSProperties } from "react";
import {
  ArrowRight,
  Heart,
  Mail,
  Sparkles,
  Ticket,
  WandSparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import { ApiError, api } from "../api";
import { useSession } from "../context";
import type { LedgerEntry } from "../types";
import { formatNumericMonthDay, relativeDate } from "../lib/format";
import { Avatar } from "../components/Avatar";
import { ConfirmDialog } from "../components/Modal";
import { PageHeader } from "../components/PageHeader";
import { WishModal } from "../components/WishModal";
import { EmptyState } from "../components/EmptyState";

function LedgerDelta({ entry }: { entry: LedgerEntry }) {
  return (
    <div className="ledger-entry__deltas">
      {entry.cardDelta !== 0 ? (
        <span className={`ledger-delta ${entry.cardDelta > 0 ? "is-positive" : "is-negative"}`}>
          <Ticket size={11} />
          {entry.cardDelta > 0 ? "+" : ""}{entry.cardDelta} 卡
        </span>
      ) : null}
      {entry.fragmentDelta !== 0 ? (
        <span className={`ledger-delta ledger-delta--fragment ${entry.fragmentDelta > 0 ? "is-positive" : "is-negative"}`}>
          <Sparkles size={11} />
          {entry.fragmentDelta > 0 ? "+" : ""}{entry.fragmentDelta} 碎片
        </span>
      ) : null}
    </div>
  );
}

function LedgerIcon({ type }: { type: string }) {
  if (type === "combine") return <WandSparkles size={16} />;
  if (type === "wish_spend") return <Mail size={16} />;
  if (type === "wish_refund") return <Heart size={16} />;
  if (type === "task_undo") return <ArrowRight size={16} className="ledger-icon--undo" />;
  return <Ticket size={16} />;
}

export function WalletPage() {
  const { state, mutate, notify, celebrate } = useSession();
  const [wishOpen, setWishOpen] = useState(false);
  const [combineOpen, setCombineOpen] = useState(false);
  if (!state) return null;

  const wallet = state.wallets.me;
  const threshold = state.couple.fragmentsPerCard;
  const partner = state.partner;
  const canCombine = wallet.fragments >= threshold;
  const percent = Math.min(100, Math.round((wallet.fragments / threshold) * 100));

  async function handleCombine() {
    await mutate(() => api.combine());
    setCombineOpen(false);
    notify(`${threshold} 枚碎片已经变成一张许愿卡`, "success");
    celebrate({
      title: "拼成一张许愿卡",
      subtitle: `${threshold} 枚许愿碎片，变成了一份新的期待`,
      rewardLabel: "+1 张许愿卡",
      helper: "记得把它花在值得的人身上",
      tone: "combine",
    });
  }

  function handleOpenWish() {
    if (wallet.cards < 1) {
      notify("先完成一个约定，攒到第一张许愿卡吧", "info");
      return;
    }
    setWishOpen(true);
  }

  return (
    <div className="wallet-page page-reveal">
      <PageHeader
        eyebrow="MY WISH PASSBOOK"
        title={<>我的许愿存折<span className="title-dot">。</span></>}
        subtitle="每一张许愿卡，都是认真生活换来的小任性。"
        actions={
          <>
            <button
              type="button"
              className={`btn ${wallet.cards > 0 ? "btn--primary" : "btn--disabled-soft"}`}
              onClick={handleOpenWish}
              aria-disabled={wallet.cards < 1}
            >
              <Mail size={15} />
              {wallet.cards > 0 ? "用许愿卡许愿" : "先攒一张许愿卡"}
            </button>
            <Link to="/" className="btn btn--ghost">
              回到今天
            </Link>
          </>
        }
      />

      <div className="wallet-hero-grid">
        <section className="vault-card" aria-labelledby="vault-title">
          <div className="vault-card__grain" aria-hidden="true" />
          <div className="vault-card__copy">
            <p className="eyebrow">AVAILABLE WISH CARDS</p>
            <div className="vault-card__balance">
              <strong>{wallet.cards}</strong>
              <span>张<br />可用许愿卡</span>
            </div>
            <h2 id="vault-title">存下来的心意，<br />随时可以兑现。</h2>
            <p className="vault-card__note">
              许愿卡没有有效期。想好了再花，也不迟。
            </p>
            <div className="vault-card__actions">
              <button type="button" className="btn btn--cream" onClick={handleOpenWish} disabled={wallet.cards < 1}>
                <Heart size={15} />
                写下一个愿望
              </button>
              <span className="vault-card__balance-note">
                {wallet.cards > 0 ? `还可以许 ${wallet.cards} 个愿望` : "第一张卡，从完成约定开始"}
              </span>
            </div>
          </div>
          <div className={`card-stack ${wallet.cards === 0 ? "card-stack--empty" : ""}`} aria-hidden="true">
            <div className="card-stack__card card-stack__card--back">
              <span>FOR YOU</span>
              <i>愿</i>
            </div>
            <div className="card-stack__card card-stack__card--middle">
              <span>WITH LOVE</span>
              <i>愿</i>
            </div>
            <div className="card-stack__card card-stack__card--front">
              <div className="card-stack__top">
                <small>予愿 · WISH CARD</small>
                <span>№ {String(Math.max(1, wallet.cards)).padStart(3, "0")}</span>
              </div>
              <p className="card-stack__script">给最偏心的你</p>
              <div className="card-stack__bottom">
                <span className="card-stack__seal">愿</span>
                <small>ONE WISH, MADE WITH LOVE</small>
              </div>
            </div>
            {wallet.cards === 0 ? <span className="card-stack__empty-label">还没有许愿卡</span> : null}
          </div>
        </section>

        <section className={`fragment-collector ${canCombine ? "is-ready" : ""}`} aria-labelledby="fragment-title">
          <header className="fragment-collector__head">
            <div>
              <p className="eyebrow">COLLECT THE LITTLE PIECES</p>
              <h2 id="fragment-title">许愿碎片</h2>
            </div>
            <span className="fragment-collector__sparkle" aria-hidden="true"><Sparkles size={17} /></span>
          </header>
          <div className="fragment-collector__visual">
            <div
              className="fragment-ring"
              style={{ "--ring-progress": `${percent * 3.6}deg` } as CSSProperties}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={threshold}
              aria-valuenow={Math.min(wallet.fragments, threshold)}
              aria-label={`${wallet.fragments} / ${threshold} 枚许愿碎片`}
            >
              <div className="fragment-ring__inner">
                <Sparkles size={17} />
                <strong>{wallet.fragments}</strong>
                <span>共 {threshold} 枚</span>
              </div>
            </div>
            <div className="fragment-collector__copy">
              <p>
                {canCombine
                  ? "碎片已经够啦，拼成一张许愿卡吧。"
                  : `再攒 ${threshold - wallet.fragments} 枚，就能拼成一张许愿卡。`}
              </p>
              <span className="fragment-collector__formula">
                {threshold} 枚碎片 <i>=</i> 1 张许愿卡
              </span>
            </div>
          </div>
          <button
            type="button"
            className={`btn fragment-collector__button ${canCombine ? "btn--primary" : "btn--soft"}`}
            onClick={() => setCombineOpen(true)}
            disabled={!canCombine}
          >
            <WandSparkles size={15} />
            {canCombine ? "合成一张许愿卡" : `还差 ${threshold - wallet.fragments} 枚碎片`}
          </button>
          <p className="fragment-collector__hint">
            <Ticket size={12} />
            每一次小小的完成，都在往这里存一点光。
          </p>
        </section>
      </div>

      <div className="wallet-lower-grid">
        <section className="panel ledger-panel" aria-labelledby="ledger-title">
          <header className="panel-head">
            <div>
              <p className="eyebrow">PASSBOOK ENTRIES</p>
              <h2 id="ledger-title">存折明细</h2>
            </div>
            <span className="panel-head__aside">{state.ledger.length} 条记录</span>
          </header>
          {state.ledger.length > 0 ? (
            <ul className="ledger-list">
              {state.ledger.map((entry) => (
                <li key={entry.id} className="ledger-entry">
                  <span className={`ledger-entry__icon ledger-entry__icon--${entry.type}`} aria-hidden="true">
                    <LedgerIcon type={entry.type} />
                  </span>
                  <div className="ledger-entry__copy">
                    <p>{entry.label}</p>
                    <span>
                      {relativeDate(entry.createdAt)}
                      {entry.wishContent ? ` · “${entry.wishContent}”` : ""}
                    </span>
                  </div>
                  <LedgerDelta entry={entry} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              compact
              icon={<Ticket size={21} />}
              title="存折还是崭新的"
              description="完成第一个约定之后，第一笔心意就会记在这里。"
              action={<Link to="/" className="btn btn--soft btn--small">去看看今天的约定</Link>}
            />
          )}
        </section>

        <aside className="wallet-side">
          {partner ? (
            <section className="partner-passbook">
              <div className="partner-passbook__head">
                <Avatar member={partner} size="sm" />
                <div>
                  <p className="eyebrow">THEIR PASSBOOK</p>
                  <h3>{partner.shortName} 的存折</h3>
                </div>
              </div>
              <div className="partner-passbook__numbers">
                <div><strong>{state.wallets.partner?.cards ?? 0}</strong><span>张许愿卡</span></div>
                <div><strong>{state.wallets.partner?.fragments ?? 0}</strong><span>枚碎片</span></div>
              </div>
              <p>你也值得很多很多偏心。</p>
            </section>
          ) : null}

          <section className="wallet-rules">
            <p className="eyebrow">HOW IT WORKS</p>
            <h3>一张卡的小小旅程</h3>
            <ol>
              <li><span>01</span><p>认真完成一个约定，收下奖励。</p></li>
              <li><span>02</span><p>碎片攒够后，拼成一张许愿卡。</p></li>
              <li><span>03</span><p>把愿望写给对方，等它被实现。</p></li>
            </ol>
            <div className="wallet-rules__quote">
              <span>“</span>
              <p>愿望不是索取，<br />是我想和你一起做的事。</p>
            </div>
          </section>

          <p className="wallet-side-date" aria-hidden="true">
            {formatNumericMonthDay(state.serverTime)} · WITH LOVE
          </p>
        </aside>
      </div>

      <WishModal open={wishOpen} onClose={() => setWishOpen(false)} />
      <ConfirmDialog
        open={combineOpen}
        onClose={() => setCombineOpen(false)}
        onConfirm={handleCombine}
        title="把碎片拼成许愿卡？"
        eyebrow="A LITTLE MAGIC"
        description={`会用掉 ${threshold} 枚许愿碎片，换 1 张许愿卡。拼好之后，就可以写一个愿望给 ${partner?.shortName ?? "TA"} 了。`}
        confirmLabel="开始合成"
        cancelLabel="再攒攒"
      >
        <div className="combine-preview" aria-hidden="true">
          <span className="combine-preview__piece"><Sparkles size={15} /></span>
          <span className="combine-preview__piece"><Sparkles size={15} /></span>
          <span className="combine-preview__plus">+</span>
          <span className="combine-preview__card"><Ticket size={25} /></span>
        </div>
      </ConfirmDialog>
    </div>
  );
}
