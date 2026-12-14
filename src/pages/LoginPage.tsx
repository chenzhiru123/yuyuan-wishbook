import { useState } from "react";
import { AlertCircle, ArrowRight, Check, Eye, EyeOff, Heart, Loader2, LockKeyhole } from "lucide-react";
import { ApiError } from "../api";
import { useSession } from "../context";
import { Avatar } from "../components/Avatar";
import { Brand } from "../components/Brand";
import { LoveLetterIllustration } from "../components/LoveLetterIllustration";

export function LoginPage() {
  const { loginInfo, login } = useSession();
  const [memberId, setMemberId] = useState(loginInfo?.members[0]?.id || "zhiru");
  const [code, setCode] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loginInfo) return null;
  const selected = loginInfo.members.find((member) => member.id === memberId) || loginInfo.members[0];
  const partner = loginInfo.members.find((member) => member.id !== selected.id);
  const names = loginInfo.members.map((member) => member.name).join(" & ");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!code.trim()) {
      setError("先输入只有你们知道的暗号");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(selected.id, code.trim());
    } catch (cause) {
      setError(cause instanceof ApiError || cause instanceof Error ? cause.message : "门没有打开，请再试一次");
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <section className="login-art">
        <div className="login-art__grain" aria-hidden="true" />
        <div className="login-art__top">
          <Brand />
          <span className="login-art__edition">EST. 2026 · PRIVATE EDITION</span>
        </div>

        <div className="login-art__copy">
          <p className="login-art__eyebrow">FOR THE TWO OF US</p>
          <h1>
            把每一个<br />
            认真生活的今天，<br />
            <span>存成去见你的路费。</span>
          </h1>
          <p className="login-art__note">
            一间只属于你们两个人的小屋。<br />
            完成约定，攒下许愿卡，把日常过成情书。
          </p>
        </div>

        <LoveLetterIllustration recipientName={partner?.shortName || "YOU"} className="login-art__illustration" />

        <div className="login-art__bottom">
          <span className="login-art__monogram">ZR <i>♥</i> SH</span>
          <span className="login-art__names">{names}</span>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-form-wrap">
          <div className="login-mobile-brand">
            <Brand compact />
            <span>OUR WISHBOOK</span>
          </div>

          <p className="eyebrow">WELCOME HOME</p>
          <h2 className="login-title">推门进来吧。</h2>
          <p className="login-subtitle">今天也有人在等你，一起把日子过得认真一点。</p>

          <form className="login-form" onSubmit={(event) => void handleSubmit(event)}>
            <div className="field">
              <span className="field__label">你是</span>
              <div className="identity-grid">
                {loginInfo.members.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    className={`identity-card ${memberId === member.id ? "is-selected" : ""}`}
                    onClick={() => setMemberId(member.id)}
                    aria-pressed={memberId === member.id}
                  >
                    <Avatar member={member} size="md" />
                    <span className="identity-card__copy">
                      <strong>{member.name}</strong>
                      <small>{member.roleLabel}</small>
                    </span>
                    {memberId === member.id ? (
                      <span className="identity-card__check">
                        <Check size={12} strokeWidth={3} />
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label htmlFor="login-code">小屋暗号</label>
              <div className="input-with-action">
                <LockKeyhole size={16} className="input-leading" aria-hidden="true" />
                <input
                  id="login-code"
                  type={showCode ? "text" : "password"}
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  placeholder="输入只有你们知道的暗号"
                  autoComplete="current-password"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={64}
                />
                <button
                  type="button"
                  className="input-action"
                  onClick={() => setShowCode((value) => !value)}
                  aria-label={showCode ? "隐藏暗号" : "显示暗号"}
                >
                  {showCode ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error ? (
              <p className="form-error form-error--centered" role="alert">
                <AlertCircle size={15} />
                {error}
              </p>
            ) : null}

            <button type="submit" className="btn btn--primary login-submit" disabled={busy}>
              {busy ? <Loader2 size={17} className="spin" /> : <Heart size={16} />}
              {busy ? "正在推门…" : "进入我们的小屋"}
              {!busy ? <ArrowRight size={16} /> : null}
            </button>
          </form>

          <div className="login-footer">
            <span className="login-footer__line" />
            <p>只属于 <strong>{names}</strong> 的小小宇宙</p>
            <span className="login-footer__line" />
          </div>
          <p className="login-privacy">
            <LockKeyhole size={12} />
            愿望、约定和悄悄话，只会留在这间小屋里。
          </p>
        </div>
      </section>
    </div>
  );
}
