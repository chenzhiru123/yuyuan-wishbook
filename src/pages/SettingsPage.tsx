import { useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  Check,
  Download,
  Eye,
  EyeOff,
  Heart,
  Loader2,
  LockKeyhole,
  LogOut,
  Minus,
  Plus,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserRound,
} from "lucide-react";
import { api, exportUrl, ApiError } from "../api";
import { useNavigate } from "react-router-dom";
import { useSession } from "../context";
import type { AppState } from "../types";
import { formatFullDate } from "../lib/format";
import { Avatar } from "../components/Avatar";
import { ConfirmDialog } from "../components/Modal";
import { PageHeader } from "../components/PageHeader";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

function SettingsPageInner({ state }: { state: AppState }) {
  const { mutate, notify, logout } = useSession();
  const navigate = useNavigate();
  const { me, partner, couple, members } = {
    ...state,
    members: [state.me, ...(state.partner ? [state.partner] : [])],
  };
  const [names, setNames] = useState<Record<string, string>>(() =>
    Object.fromEntries(members.map((member) => [member.id, member.name])),
  );
  const [anniversary, setAnniversary] = useState(couple.anniversary || "");
  const [profileDirty, setProfileDirty] = useState(false);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [threshold, setThreshold] = useState(couple.fragmentsPerCard);
  const [rulesDirty, setRulesDirty] = useState(false);
  const [rulesBusy, setRulesBusy] = useState(false);
  const [rulesError, setRulesError] = useState<string | null>(null);
  const [currentCode, setCurrentCode] = useState("");
  const [newCode, setNewCode] = useState("");
  const [confirmCode, setConfirmCode] = useState("");
  const [showCodes, setShowCodes] = useState(false);
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [standalone, setStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    if (profileDirty) return;
    setNames(Object.fromEntries(members.map((member) => [member.id, member.name])));
    setAnniversary(couple.anniversary || "");
    // Only refresh from the server when the user is not in the middle of editing.
  }, [state.version, me.name, partner?.name, couple.anniversary, profileDirty, me.id, partner?.id]);

  useEffect(() => {
    if (!rulesDirty) setThreshold(couple.fragmentsPerCard);
  }, [couple.fragmentsPerCard, rulesDirty]);

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    setStandalone(window.matchMedia("(display-mode: standalone)").matches);
    setIsIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  function updateName(id: string, value: string) {
    setProfileDirty(true);
    setNames((current) => ({ ...current, [id]: value }));
  }

  async function saveProfile() {
    if (profileBusy) return;
    setProfileError(null);
    for (const member of members) {
      if (!(names[member.id] || "").trim()) {
        setProfileError("名字不能留空");
        return;
      }
    }
    setProfileBusy(true);
    try {
      await mutate(() =>
        api.updateSettings({
          names: Object.fromEntries(members.map((member) => [member.id, names[member.id].trim()])),
          anniversary,
        }),
      );
      setProfileDirty(false);
      notify("小屋资料已经更新", "success");
    } catch (cause) {
      setProfileError(cause instanceof Error ? cause.message : "没有保存成功，请再试一次");
    } finally {
      setProfileBusy(false);
    }
  }

  async function saveRules() {
    if (rulesBusy) return;
    setRulesError(null);
    if (threshold < 2 || threshold > 100) {
      setRulesError("碎片数量需要在 2 到 100 之间");
      return;
    }
    setRulesBusy(true);
    try {
      await mutate(() => api.updateSettings({ fragmentsPerCard: threshold }));
      setRulesDirty(false);
      notify(`合成规则已经改成 ${threshold} 枚碎片换 1 张卡`, "success");
    } catch (cause) {
      setRulesError(cause instanceof Error ? cause.message : "没有保存成功，请再试一次");
    } finally {
      setRulesBusy(false);
    }
  }

  async function saveCode() {
    if (codeBusy) return;
    setCodeError(null);
    if (!currentCode.trim()) {
      setCodeError("请输入现在使用的暗号");
      return;
    }
    if (newCode.trim().length < 6) {
      setCodeError("新暗号至少需要 6 个字符");
      return;
    }
    if (newCode.trim() !== confirmCode.trim()) {
      setCodeError("两次输入的新暗号不一致");
      return;
    }
    setCodeBusy(true);
    try {
      await mutate(() => api.changeAccessCode(currentCode.trim(), newCode.trim()));
      setCurrentCode("");
      setNewCode("");
      setConfirmCode("");
      notify("小屋暗号已经换好啦，下次用新暗号进门", "success");
    } catch (cause) {
      setCodeError(cause instanceof ApiError || cause instanceof Error ? cause.message : "暗号没有改成，请再试一次");
    } finally {
      setCodeBusy(false);
    }
  }

  async function handleInstall() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const result = await installPrompt.userChoice;
    if (result.outcome === "accepted") {
      notify("小屋已经放到手机桌面啦", "success");
      setInstallPrompt(null);
    }
  }

  const cardsPossible = Math.floor(state.wallets.me.fragments / threshold);

  return (
    <div className="settings-page page-reveal">
      <PageHeader
        eyebrow="A ROOM OF OUR OWN"
        title={<>小屋设置<span className="title-dot">。</span></>}
        subtitle="把这里慢慢调成只属于你们两个人的样子。"
        actions={
          <span className="settings-room-tag">
            <ShieldCheck size={14} />
            仅你们两人可见
          </span>
        }
      />

      <div className="settings-grid">
        <section className="settings-card settings-card--wide" aria-labelledby="profile-settings-title">
          <header className="settings-card__head">
            <span className="settings-card__icon"><UserRound size={18} /></span>
            <div>
              <p className="eyebrow">THE TWO OF US</p>
              <h2 id="profile-settings-title">小屋资料</h2>
              <p>名字会显示在登录页、约定和愿望里，纪念日会变成「在一起的第几天」。</p>
            </div>
          </header>
          <div className="profile-form">
            <div className="profile-names">
              {members.map((member) => (
                <div className="profile-name-field" key={member.id}>
                  <Avatar member={member} size="md" />
                  <div className="field">
                    <label htmlFor={`name-${member.id}`}>{member.id === me.id ? "我的名字" : "TA 的名字"}</label>
                    <input
                      id={`name-${member.id}`}
                      value={names[member.id] || ""}
                      onChange={(event) => updateName(member.id, event.target.value)}
                      maxLength={12}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="profile-anniversary">
              <div className="field">
                <label htmlFor="anniversary">在一起的纪念日 <span className="field__optional">选填</span></label>
                <div className="date-input-wrap">
                  <CalendarDays size={15} />
                  <input
                    id="anniversary"
                    type="date"
                    value={anniversary}
                    max={state.today.date}
                    onChange={(event) => {
                      setProfileDirty(true);
                      setAnniversary(event.target.value);
                    }}
                  />
                  {anniversary ? (
                    <button
                      type="button"
                      className="date-clear"
                      onClick={() => {
                        setAnniversary("");
                        setProfileDirty(true);
                      }}
                    >
                      清除
                    </button>
                  ) : null}
                </div>
                <span className="field__hint">
                  {anniversary
                    ? `从 ${formatFullDate(new Date(`${anniversary}T12:00:00+08:00`))} 开始计算`
                    : "写下来之后，今天就会变成有编号的一天"}
                </span>
              </div>
            </div>
          </div>
          {profileError ? (
            <p className="form-error" role="alert"><AlertCircle size={15} />{profileError}</p>
          ) : null}
          <div className="settings-card__footer">
            <span className="settings-card__saved">{profileDirty ? "还有没有保存的修改" : "资料已保存"}</span>
            <button type="button" className="btn btn--primary btn--small" onClick={() => void saveProfile()} disabled={profileBusy || !profileDirty}>
              {profileBusy ? <Loader2 size={15} className="spin" /> : <Check size={15} />}
              {profileBusy ? "正在保存…" : "保存资料"}
            </button>
          </div>
        </section>

        <section className="settings-card" aria-labelledby="rule-settings-title">
          <header className="settings-card__head">
            <span className="settings-card__icon"><Sparkles size={18} /></span>
            <div>
              <p className="eyebrow">THE LITTLE RULE</p>
              <h2 id="rule-settings-title">碎片合成规则</h2>
              <p>决定多少枚许愿碎片可以拼成 1 张许愿卡。默认是 10 枚。</p>
            </div>
          </header>
          <div className="rule-stepper-row">
            <div className="rule-stepper">
              <button
                type="button"
                className="stepper__button"
                onClick={() => {
                  setThreshold((value) => Math.max(2, value - 1));
                  setRulesDirty(true);
                }}
                disabled={threshold <= 2}
                aria-label="减少碎片数量"
              >
                <Minus size={15} />
              </button>
              <div className="rule-stepper__value">
                <strong>{threshold}</strong>
                <span>枚碎片 = 1 张卡</span>
              </div>
              <button
                type="button"
                className="stepper__button"
                onClick={() => {
                  setThreshold((value) => Math.min(100, value + 1));
                  setRulesDirty(true);
                }}
                disabled={threshold >= 100}
                aria-label="增加碎片数量"
              >
                <Plus size={15} />
              </button>
            </div>
            <div className="rule-presets">
              {[5, 10, 20].map((value) => (
                <button
                  key={value}
                  type="button"
                  className={threshold === value ? "is-active" : ""}
                  onClick={() => {
                    setThreshold(value);
                    setRulesDirty(true);
                  }}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
          <div className="rule-preview">
            <span>现在有 <strong>{state.wallets.me.fragments}</strong> 枚碎片</span>
            <span>可以合成 <strong>{cardsPossible}</strong> 张</span>
          </div>
          {rulesError ? (
            <p className="form-error" role="alert"><AlertCircle size={15} />{rulesError}</p>
          ) : null}
          <div className="settings-card__footer">
            <span className="settings-card__saved">{rulesDirty ? "修改后不会影响已有记录" : "规则已保存"}</span>
            <button type="button" className="btn btn--soft btn--small" onClick={() => void saveRules()} disabled={rulesBusy || !rulesDirty}>
              {rulesBusy ? <Loader2 size={15} className="spin" /> : <Check size={15} />}
              {rulesBusy ? "正在保存…" : "保存规则"}
            </button>
          </div>
        </section>

        <section className="settings-card" aria-labelledby="code-settings-title">
          <header className="settings-card__head">
            <span className="settings-card__icon"><LockKeyhole size={18} /></span>
            <div>
              <p className="eyebrow">THE SECRET WORD</p>
              <h2 id="code-settings-title">小屋暗号</h2>
              <p>两个人都用同一个暗号进门。建议改成只有你们知道的一句话。</p>
            </div>
          </header>
          <div className="code-form">
            <div className="field">
              <label htmlFor="current-code">现在的暗号</label>
              <input
                id="current-code"
                type={showCodes ? "text" : "password"}
                value={currentCode}
                onChange={(event) => setCurrentCode(event.target.value)}
                autoComplete="current-password"
                placeholder="输入现在使用的暗号"
              />
            </div>
            <div className="field">
              <label htmlFor="new-code">新暗号</label>
              <input
                id="new-code"
                type={showCodes ? "text" : "password"}
                value={newCode}
                onChange={(event) => setNewCode(event.target.value)}
                autoComplete="new-password"
                placeholder="至少 6 个字符"
              />
            </div>
            <div className="field">
              <label htmlFor="confirm-code">再输一次新暗号</label>
              <input
                id="confirm-code"
                type={showCodes ? "text" : "password"}
                value={confirmCode}
                onChange={(event) => setConfirmCode(event.target.value)}
                autoComplete="new-password"
                placeholder="和上面保持一致"
              />
            </div>
          </div>
          <button type="button" className="code-show-toggle" onClick={() => setShowCodes((value) => !value)}>
            {showCodes ? <EyeOff size={14} /> : <Eye size={14} />}
            {showCodes ? "隐藏暗号" : "显示暗号"}
          </button>
          {codeError ? (
            <p className="form-error" role="alert"><AlertCircle size={15} />{codeError}</p>
          ) : null}
          <div className="settings-card__footer">
            <span className="settings-card__saved">换好后，两台设备都不用重新登录</span>
            <button type="button" className="btn btn--soft btn--small" onClick={() => void saveCode()} disabled={codeBusy}>
              {codeBusy ? <Loader2 size={15} className="spin" /> : <LockKeyhole size={14} />}
              {codeBusy ? "正在更换…" : "更换暗号"}
            </button>
          </div>
        </section>

        <section className="settings-card" aria-labelledby="data-settings-title">
          <header className="settings-card__head">
            <span className="settings-card__icon"><Download size={18} /></span>
            <div>
              <p className="eyebrow">KEEP IT SAFE</p>
              <h2 id="data-settings-title">数据与备份</h2>
              <p>约定、许愿卡和回忆都保存在小屋自己的数据文件里，不会上传到别处。</p>
            </div>
          </header>
          <div className="data-actions">
            <a href={exportUrl} download className="btn btn--soft">
              <Download size={15} />
              导出我们的数据
            </a>
            <span>导出为一份 JSON 文件，可以自己留档。</span>
          </div>
          <div className="data-note">
            <ShieldCheck size={15} />
            <p>建议每隔一阵子导出一份，存到你们两个人的电脑或网盘里。</p>
          </div>
        </section>

        <section className="settings-card" aria-labelledby="install-settings-title">
          <header className="settings-card__head">
            <span className="settings-card__icon"><Smartphone size={18} /></span>
            <div>
              <p className="eyebrow">ON YOUR HOME SCREEN</p>
              <h2 id="install-settings-title">装进手机</h2>
              <p>像 App 一样打开，不用每次翻浏览器书签。</p>
            </div>
          </header>
          {standalone ? (
            <div className="install-state">
              <span><Check size={16} /></span>
              <p>已经在这台设备的主屏幕上啦。</p>
            </div>
          ) : installPrompt ? (
            <button type="button" className="btn btn--primary btn--small" onClick={() => void handleInstall()}>
              <Smartphone size={15} />
              添加到手机桌面
            </button>
          ) : (
            <div className="install-instructions">
              <p>{isIos ? "在 Safari 里点底部的「分享」，再选「添加到主屏幕」。" : "打开浏览器菜单，选择「添加到主屏幕」或「安装应用」。"}</p>
              <span>如果没有这个选项，可以直接把网址收藏起来。</span>
            </div>
          )}
        </section>

        <section className="settings-card settings-card--wide account-card" aria-labelledby="account-settings-title">
          <header className="settings-card__head">
            <span className="settings-card__icon"><Heart size={18} /></span>
            <div>
              <p className="eyebrow">WHO IS AT HOME</p>
              <h2 id="account-settings-title">此刻在小屋里的人</h2>
              <p>换一个身份，就让另一个人推门进来。</p>
            </div>
          </header>
          <div className="account-row">
            <div className="account-identity">
              <Avatar member={me} size="lg" />
              <div>
                <strong>{me.name}</strong>
                <span>{me.roleLabel} · {partner ? `和 ${partner.name} 一起` : "一个人也要好好生活"}</span>
              </div>
            </div>
            {partner ? (
              <div className="account-partner">
                <Avatar member={partner} size="sm" />
                <span>{partner.name} 也有一把钥匙</span>
              </div>
            ) : null}
            <button type="button" className="btn btn--danger-ghost btn--small" onClick={() => setLogoutOpen(true)}>
              <LogOut size={14} />
              切换身份 / 离开小屋
            </button>
          </div>
        </section>
      </div>

      <div className="settings-about">
        <span className="settings-about__seal" aria-hidden="true">愿</span>
        <p>予愿 · OUR WISHBOOK</p>
        <span>VERSION 1.0 · MADE FOR ZR & SH · 时区 {state.timezone}</span>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={async () => {
          await logout();
          navigate("/", { replace: true });
        }}
        title="要离开小屋吗？"
        eyebrow="SEE YOU SOON"
        description="离开只会退出这台设备，不会删除任何约定和愿望。下次用暗号回来就好。"
        confirmLabel="离开小屋"
        cancelLabel="再待一会儿"
        danger
      />
    </div>
  );
}

export function SettingsPage() {
  const { state } = useSession();
  if (!state) return null;
  return <SettingsPageInner state={state} />;
}
