import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { AppError, assert } from "./errors.js";
import {
  APP_TIMEZONE,
  addDaysToKey,
  dateKey,
  daysBetweenKeys,
  isValidDateKey,
  monthKey,
  periodKeyFor,
  safeIso,
  weekKey,
  zonedParts,
} from "./domain.js";

const SCHEMA_VERSION = 1;
const DEFAULT_ACCESS_CODE = process.env.APP_ACCESS_CODE || "yuyuan-demo";
const MEMBER_COLORS = {
  zhiru: { color: "sage", accent: "#5f7868", soft: "#e4ebe3", emoji: "🌿" },
  shihan: { color: "rose", accent: "#bd665b", soft: "#f4e1dc", emoji: "🌸" },
};

function shortNameFor(name) {
  const clean = String(name || "").trim();
  if (/^[\u3400-\u9fff]+$/.test(clean) && clean.length >= 3) return clean.slice(-2);
  return clean.length > 6 ? clean.slice(0, 6) : clean;
}

function memberView(member) {
  return {
    id: member.id,
    name: member.name,
    shortName: shortNameFor(member.name),
    color: member.color,
    accent: member.accent,
    soft: member.soft,
    emoji: member.emoji,
    roleLabel: member.roleLabel,
  };
}

function findMember(data, memberId) {
  return data.members.find((member) => member.id === memberId) || null;
}

function memberName(data, memberId) {
  return findMember(data, memberId)?.name || "TA";
}

function otherMember(data, memberId) {
  return data.members.find((member) => member.id !== memberId) || null;
}

function hashAccessCode(code, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(String(code), salt, 64).toString("hex");
  return { salt, hash };
}

function accessCodeMatches(code, security) {
  if (!security?.salt || !security?.hash) return false;
  try {
    const candidate = crypto.scryptSync(String(code), security.salt, 64);
    const expected = Buffer.from(security.hash, "hex");
    return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

function cleanText(value, label, { min = 1, max = 200, allowEmpty = false } = {}) {
  assert(typeof value === "string", `${label}格式不对`);
  const clean = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim();
  if (allowEmpty && clean.length === 0) return "";
  assert(clean.length >= min, `${label}不能为空`);
  assert(clean.length <= max, `${label}最多 ${max} 个字`);
  return clean;
}

function cleanRewardAmount(value) {
  const amount = Number(value);
  assert(Number.isInteger(amount), "奖励数量要是整数");
  assert(amount >= 1 && amount <= 99, "奖励数量需要在 1 到 99 之间");
  return amount;
}

function normalizeCadence(value) {
  assert(["daily", "weekly", "once"].includes(value), "请选择正确的重复方式");
  return value;
}

function normalizeRewardType(value) {
  assert(["cards", "fragments"].includes(value), "请选择正确的奖励类型");
  return value;
}

function normalizeIcon(value) {
  if (value === undefined || value === null || value === "") return "💌";
  assert(typeof value === "string", "图标格式不对");
  const clean = value.trim();
  return clean.length > 8 ? "💌" : clean;
}

function newId(prefix) {
  return `${prefix}_${crypto.randomUUID()}`;
}

function activeCompletionForTask(data, task, now = new Date()) {
  const key = periodKeyFor(task.cadence, now);
  return (
    data.completions.find(
      (completion) =>
        completion.taskId === task.id &&
        completion.periodKey === key &&
        !completion.revokedAt,
    ) || null
  );
}

function sumWallet(data, memberId) {
  const entries = data.ledger.filter((entry) => entry.memberId === memberId);
  const cards = entries.reduce((total, entry) => total + (entry.cardDelta || 0), 0);
  const fragments = entries.reduce((total, entry) => total + (entry.fragmentDelta || 0), 0);
  return { cards, fragments };
}

function ledgerEntryFor(data, memberId, fields) {
  return {
    id: newId("ledger"),
    memberId,
    createdAt: new Date().toISOString(),
    cardDelta: 0,
    fragmentDelta: 0,
    ...fields,
  };
}

function calcStreak(dateKeys) {
  const unique = [...new Set(dateKeys)].sort();
  if (unique.length === 0) return { current: 0, best: 0 };
  let best = 1;
  let running = 1;
  for (let i = 1; i < unique.length; i += 1) {
    if (daysBetweenKeys(unique[i - 1], unique[i]) === 1) {
      running += 1;
      best = Math.max(best, running);
    } else {
      running = 1;
    }
  }
  const today = dateKey();
  const yesterday = addDaysToKey(today, -1);
  let cursor = unique.includes(today) ? today : unique.includes(yesterday) ? yesterday : null;
  let current = 0;
  while (cursor && unique.includes(cursor)) {
    current += 1;
    cursor = addDaysToKey(cursor, -1);
  }
  return { current, best };
}

function buildSeedTasks(createdAt) {
  return [
    {
      id: "seed-run",
      title: "每天跑 5 圈",
      note: "风会记得你跑过的路，身体也是。",
      ownerId: "zhiru",
      cadence: "daily",
      rewardType: "fragments",
      rewardAmount: 1,
      icon: "🏃",
      createdBy: "zhiru",
      createdAt,
      sortOrder: 10,
      archivedAt: null,
    },
    {
      id: "seed-letter",
      title: "写一封信",
      note: "把不好意思当面说的话，认真写下来。",
      ownerId: "zhiru",
      cadence: "weekly",
      rewardType: "cards",
      rewardAmount: 1,
      icon: "✉️",
      createdBy: "zhiru",
      createdAt,
      sortOrder: 20,
      archivedAt: null,
    },
    {
      id: "seed-library",
      title: "带小愿参观图书馆",
      note: "在书架之间，偷偷牵一次手。",
      ownerId: "zhiru",
      cadence: "once",
      rewardType: "cards",
      rewardAmount: 1,
      icon: "📚",
      createdBy: "zhiru",
      createdAt,
      sortOrder: 30,
      archivedAt: null,
    },
    {
      id: "seed-early",
      title: "提前一周来见小愿",
      note: "把想念提前兑现。",
      ownerId: "zhiru",
      cadence: "once",
      rewardType: "cards",
      rewardAmount: 2,
      icon: "🚆",
      createdBy: "zhiru",
      createdAt,
      sortOrder: 40,
      archivedAt: null,
    },
    {
      id: "seed-note",
      title: "给小予写一张小纸条",
      note: "小愿的初始小约定，可以随时改成你喜欢的。",
      ownerId: "shihan",
      cadence: "weekly",
      rewardType: "cards",
      rewardAmount: 1,
      icon: "💌",
      createdBy: "zhiru",
      createdAt,
      sortOrder: 50,
      archivedAt: null,
    },
  ];
}

export function buildInitialData({ accessCode = DEFAULT_ACCESS_CODE } = {}) {
  const createdAt = new Date().toISOString();
  const security = {
    ...hashAccessCode(accessCode),
    secret: crypto.randomBytes(48).toString("hex"),
  };
  return {
    schemaVersion: SCHEMA_VERSION,
    couple: {
      id: "yuyuan-demo",
      createdAt,
      settings: {
        anniversary: "",
        fragmentsPerCard: 10,
      },
    },
    members: [
      {
        id: "zhiru",
        name: "小予",
        roleLabel: "男朋友",
        ...MEMBER_COLORS.zhiru,
      },
      {
        id: "shihan",
        name: "小愿",
        roleLabel: "女朋友",
        ...MEMBER_COLORS.shihan,
      },
    ],
    security,
    tasks: buildSeedTasks(createdAt),
    completions: [],
    ledger: [],
    wishes: [],
    meta: {
      version: 0,
      updatedAt: createdAt,
    },
  };
}

export class AppStore {
  constructor({ dataDir = path.resolve("data"), accessCode = DEFAULT_ACCESS_CODE } = {}) {
    this.dataDir = dataDir;
    this.file = path.join(dataDir, "db.json");
    this.accessCode = accessCode;
    this.data = null;
    this.queue = Promise.resolve();
  }

  async init() {
    await fs.mkdir(this.dataDir, { recursive: true });
    try {
      const raw = await fs.readFile(this.file, "utf8");
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.members) || !parsed.security?.secret) {
        throw new Error("数据文件格式不正确");
      }
      if (!parsed.security.salt || !parsed.security.hash) {
        throw new Error("数据文件缺少门锁信息");
      }
      parsed.couple.settings.fragmentsPerCard =
        Number(parsed.couple.settings.fragmentsPerCard) || 10;
      this.data = parsed;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      this.data = buildInitialData({ accessCode: this.accessCode });
      await this.persist(this.data);
    }
    return this;
  }

  async persist(data) {
    const temp = `${this.file}.${process.pid}.${crypto.randomBytes(3).toString("hex")}.tmp`;
    try {
      await fs.writeFile(temp, `${JSON.stringify(data, null, 2)}\n`, {
        encoding: "utf8",
        mode: 0o600,
      });
      await fs.rename(temp, this.file);
    } finally {
      await fs.rm(temp, { force: true }).catch(() => {});
    }
  }

  async mutate(fn) {
    const run = this.queue.then(async () => {
      const draft = structuredClone(this.data);
      const info = fn(draft) || {};
      draft.meta.version = Number(draft.meta.version || 0) + 1;
      draft.meta.updatedAt = new Date().toISOString();
      await this.persist(draft);
      this.data = draft;
      return { ...info, version: draft.meta.version };
    });
    this.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  getPublicInfo() {
    return {
      appName: "予愿",
      englishName: "OUR WISHBOOK",
      timezone: APP_TIMEZONE,
      members: this.data.members.map(memberView),
      initializedAt: this.data.couple.createdAt,
    };
  }

  login(memberId, code) {
    const member = findMember(this.data, memberId);
    if (!member) {
      throw new AppError("没有找到这个身份", { status: 400, code: "UNKNOWN_MEMBER" });
    }
    if (!accessCodeMatches(String(code || "").trim(), this.data.security)) {
      throw new AppError("暗号不对，再想想。", { status: 401, code: "INVALID_CODE" });
    }
    return memberView(member);
  }

  sessionSecret() {
    return this.data.security.secret;
  }

  buildState(memberId) {
    const data = this.data;
    const now = new Date();
    const me = findMember(data, memberId);
    if (!me) throw new AppError("登录状态已失效", { status: 401, code: "UNAUTHENTICATED" });
    const partner = otherMember(data, memberId);
    const today = dateKey(now);
    const threshold = Number(data.couple.settings.fragmentsPerCard) || 10;

    const activeTasks = data.tasks
      .filter((task) => !task.archivedAt)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const archivedTasks = data.tasks
      .filter((task) => task.archivedAt)
      .sort((a, b) => new Date(b.archivedAt) - new Date(a.archivedAt));

    const decorateTask = (task) => {
      const completion = activeCompletionForTask(data, task, now);
      return {
        ...task,
        completed: Boolean(completion),
        completionId: completion?.id || null,
        completedAt: completion?.completedAt || null,
        completedById: completion?.completedById || null,
        completedForId: completion?.memberId || task.ownerId,
        periodKey: completion?.periodKey || periodKeyFor(task.cadence, now),
      };
    };

    const tasks = activeTasks.map(decorateTask);
    const walletMe = sumWallet(data, memberId);
    const walletPartner = partner ? sumWallet(data, partner.id) : { cards: 0, fragments: 0 };

    const enrichWallet = (wallet) => ({
      ...wallet,
      fragmentsPerCard: threshold,
      progress: Math.min(1, wallet.fragments / threshold),
      untilNextCard: Math.max(0, threshold - wallet.fragments),
    });

    const ledger = data.ledger
      .filter((entry) => entry.memberId === memberId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 80)
      .map((entry) => ({
        ...entry,
        label:
          entry.type === "task_reward"
            ? `完成「${entry.taskTitle || "约定"}」`
            : entry.type === "task_undo"
              ? `撤销「${entry.taskTitle || "约定"}」`
              : entry.type === "combine"
                ? "碎片合成许愿卡"
                : entry.type === "wish_spend"
                  ? "许下一个愿望"
                  : entry.type === "wish_refund"
                    ? "收回愿望"
                    : "存折变动",
      }));

    const wishes = [...data.wishes]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((wish) => ({
        ...wish,
        wisher: memberView(findMember(data, wish.wisherId)),
        recipient: memberView(findMember(data, wish.recipientId)),
        canFulfill: wish.recipientId === memberId && wish.status === "pending",
        canWithdraw: wish.wisherId === memberId && wish.status === "pending",
      }));

    const activeCompletions = data.completions.filter((completion) => !completion.revokedAt);

    const byMember = {};
    for (const member of data.members) {
      const memberCompletions = activeCompletions.filter(
        (completion) => completion.memberId === member.id,
      );
      const completionDates = memberCompletions.map((completion) =>
        dateKey(new Date(completion.completedAt)),
      );
      const streak = calcStreak(completionDates);
      const memberLedger = data.ledger.filter((entry) => entry.memberId === member.id);
      const memberWishes = data.wishes.filter((wish) => wish.wisherId === member.id);
      const fulfilledForMember = data.wishes.filter(
        (wish) => wish.recipientId === member.id && wish.status === "fulfilled",
      );
      byMember[member.id] = {
        totalCompleted: memberCompletions.length,
        currentStreak: streak.current,
        bestStreak: streak.best,
        monthCompleted: memberCompletions.filter((completion) =>
          dateKey(new Date(completion.completedAt)).startsWith(monthKey(now)),
        ).length,
        cardsEarned: memberLedger
          .filter((entry) => entry.type === "task_reward")
          .reduce((total, entry) => total + Math.max(0, entry.cardDelta || 0), 0),
        fragmentsEarned: memberLedger
          .filter((entry) => entry.type === "task_reward")
          .reduce((total, entry) => total + Math.max(0, entry.fragmentDelta || 0), 0),
        wishesMade: memberWishes.length,
        wishesFulfilled: fulfilledForMember.length,
        completedToday: memberCompletions.filter(
          (completion) => dateKey(new Date(completion.completedAt)) === today,
        ).length,
      };
    }

    const activity = [];
    for (const entry of data.ledger.slice(-100)) {
      const actor = findMember(data, entry.actorId || entry.memberId);
      const actorLabel = actor?.name || "TA";
      const owner = findMember(data, entry.memberId);
      let text = "存折有了一点变化";
      let detail = "";
      if (entry.type === "task_reward") {
        text =
          entry.actorId && entry.actorId !== entry.memberId
            ? `${actorLabel}替${owner?.name || "TA"}完成了「${entry.taskTitle || "约定"}」`
            : `${actorLabel}完成了「${entry.taskTitle || "约定"}」`;
        detail =
          entry.cardDelta > 0
            ? `收下 ${entry.cardDelta} 张许愿卡`
            : `收下 ${entry.fragmentDelta} 枚许愿碎片`;
      } else if (entry.type === "task_undo") {
        text = `${actorLabel}撤回了「${entry.taskTitle || "约定"}」的盖章`;
        detail = "这次奖励也一起退回了";
      } else if (entry.type === "combine") {
        text = `${actorLabel}把 ${Math.abs(entry.fragmentDelta)} 枚碎片合成了一张许愿卡`;
        detail = "愿望又靠近了一点";
      } else if (entry.type === "wish_spend") {
        text = `${actorLabel}许下了一个愿望`;
        detail = entry.wishContent ? `“${entry.wishContent}”` : "";
      } else if (entry.type === "wish_refund") {
        text = `${actorLabel}收回了一个愿望`;
        detail = "许愿卡已经回到存折";
      }
      activity.push({
        id: entry.id,
        type: entry.type,
        actorId: actor?.id || entry.memberId,
        actorName: actorLabel,
        memberId: entry.memberId,
        createdAt: entry.createdAt,
        dateKey: dateKey(new Date(entry.createdAt)),
        text,
        detail,
        cardDelta: entry.cardDelta || 0,
        fragmentDelta: entry.fragmentDelta || 0,
      });
    }
    for (const wish of data.wishes.filter((item) => item.status === "fulfilled")) {
      const recipient = findMember(data, wish.recipientId);
      const wisher = findMember(data, wish.wisherId);
      activity.push({
        id: `fulfilled_${wish.id}`,
        type: "wish_fulfilled",
        actorId: recipient?.id,
        actorName: recipient?.name || "TA",
        memberId: recipient?.id,
        createdAt: wish.fulfilledAt || wish.createdAt,
        dateKey: dateKey(new Date(wish.fulfilledAt || wish.createdAt)),
        text: `${recipient?.name || "TA"}实现了${wisher?.name || "TA"}的愿望`,
        detail: wish.content,
        cardDelta: 0,
        fragmentDelta: 0,
      });
    }
    activity.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const heatmap = Array.from({ length: 35 }, (_, index) => {
      const key = addDaysToKey(today, index - 34, 0);
      const items = activeCompletions.filter(
        (completion) => dateKey(new Date(completion.completedAt)) === key,
      );
      return {
        date: key,
        count: items.length,
        mine: items.filter((completion) => completion.memberId === memberId).length,
      };
    });

    const combineCount = data.ledger.filter(
      (entry) =>
        entry.memberId === memberId &&
        entry.type === "combine" &&
        !data.ledger.some((reversal) => reversal.type === "combine_undo"),
    ).length;
    const highestStreak = Math.max(...Object.values(byMember).map((item) => item.bestStreak), 0);
    const achievements = {
      firstStamp: Object.values(byMember).some((item) => item.totalCompleted > 0),
      wishComeTrue: data.wishes.some((wish) => wish.status === "fulfilled"),
      sevenDay: highestStreak >= 7,
      firstCombine: combineCount > 0,
    };

    const pendingWishes = wishes.filter((wish) => wish.status === "pending");
    const fulfilledWishes = wishes.filter((wish) => wish.status === "fulfilled");
    const anniversary = data.couple.settings.anniversary || "";
    const togetherDays =
      anniversary && isValidDateKey(anniversary)
        ? Math.max(1, (daysBetweenKeys(anniversary, today) || 0) + 1)
        : null;

    const myTasks = tasks.filter((task) => task.ownerId === memberId);
    const partnerTasks = tasks.filter((task) => task.ownerId !== memberId);

    return {
      serverTime: new Date().toISOString(),
      timezone: APP_TIMEZONE,
      version: data.meta.version,
      me: memberView(me),
      partner: partner ? memberView(partner) : null,
      couple: {
        createdAt: data.couple.createdAt,
        anniversary: anniversary || "",
        togetherDays,
        fragmentsPerCard: threshold,
        names: data.members.map((member) => member.name),
      },
      tasks,
      archivedTasks: archivedTasks.map(decorateTask),
      myTasks,
      partnerTasks,
      wallets: {
        me: enrichWallet(walletMe),
        partner: partner ? enrichWallet(walletPartner) : null,
      },
      wishes,
      ledger,
      stats: {
        members: byMember,
        me: byMember[memberId],
        partner: partner ? byMember[partner.id] : null,
        couple: {
          totalCompleted: activeCompletions.length,
          totalWishes: data.wishes.length,
          pendingWishes: pendingWishes.length,
          fulfilledWishes: fulfilledWishes.length,
          activeTasks: activeTasks.length,
          todayMine: byMember[memberId].completedToday,
          todayPartner: partner ? byMember[partner.id].completedToday : 0,
        },
        heatmap,
        achievements,
      },
      activity: activity.slice(0, 50),
      today: {
        date: today,
        week: weekKey(now),
        mineCompleted: byMember[memberId].completedToday,
        partnerCompleted: partner ? byMember[partner.id].completedToday : 0,
      },
    };
  }

  async createTask(memberId, input) {
    const info = await this.mutate((data) => {
      const me = findMember(data, memberId);
      assert(me, "登录状态已失效", { status: 401, code: "UNAUTHENTICATED" });
      const ownerId = input.ownerId || memberId;
      assert(findMember(data, ownerId), "请选择约定属于谁");
      const title = cleanText(input.title, "约定名称", { max: 60 });
      const note = cleanText(input.note ?? "", "备注", { max: 160, allowEmpty: true });
      const rewardType = normalizeRewardType(input.rewardType);
      const rewardAmount = cleanRewardAmount(input.rewardAmount);
      const cadence = normalizeCadence(input.cadence);
      const icon = normalizeIcon(input.icon);
      const maxSort = data.tasks.reduce((max, task) => Math.max(max, task.sortOrder || 0), 0);
      const task = {
        id: newId("task"),
        title,
        note,
        ownerId,
        cadence,
        rewardType,
        rewardAmount,
        icon,
        createdBy: memberId,
        createdAt: new Date().toISOString(),
        sortOrder: maxSort + 10,
        archivedAt: null,
      };
      data.tasks.push(task);
      return {
        type: "task_created",
        actorId: memberId,
        message: `${me.name}写下了新约定「${title}」`,
      };
    });
    return {
      state: this.buildState(memberId),
      event: {
        ...info,
        actorName: memberName(this.data, memberId),
        createdAt: new Date().toISOString(),
      },
    };
  }

  async updateTask(memberId, taskId, input) {
    const info = await this.mutate((data) => {
      const task = data.tasks.find((item) => item.id === taskId);
      assert(task, "没有找到这个约定", { status: 404, code: "TASK_NOT_FOUND" });
      assert(!task.archivedAt, "请先恢复这个约定，再修改它", {
        status: 409,
        code: "TASK_ARCHIVED",
      });
      if (input.title !== undefined) task.title = cleanText(input.title, "约定名称", { max: 60 });
      if (input.note !== undefined) {
        task.note = cleanText(input.note, "备注", { max: 160, allowEmpty: true });
      }
      if (input.ownerId !== undefined) {
        assert(findMember(data, input.ownerId), "请选择正确的成员");
        task.ownerId = input.ownerId;
      }
      if (input.cadence !== undefined) {
        const nextCadence = normalizeCadence(input.cadence);
        if (nextCadence !== task.cadence) {
          assert(
            !activeCompletionForTask(data, task, new Date()),
            "这个约定本期已经完成，等下一次重置后再修改重复方式吧",
            { status: 409, code: "COMPLETION_IN_PERIOD" },
          );
          task.cadence = nextCadence;
        }
      }
      if (input.rewardType !== undefined) task.rewardType = normalizeRewardType(input.rewardType);
      if (input.rewardAmount !== undefined) {
        task.rewardAmount = cleanRewardAmount(input.rewardAmount);
      }
      if (input.icon !== undefined) task.icon = normalizeIcon(input.icon);
      return {
        type: "task_updated",
        actorId: memberId,
        message: `${memberName(data, memberId)}调整了约定「${task.title}」`,
      };
    });
    return {
      state: this.buildState(memberId),
      event: {
        ...info,
        actorName: memberName(this.data, memberId),
        createdAt: new Date().toISOString(),
      },
    };
  }

  async setTaskArchived(memberId, taskId, archived) {
    const info = await this.mutate((data) => {
      const task = data.tasks.find((item) => item.id === taskId);
      assert(task, "没有找到这个约定", { status: 404, code: "TASK_NOT_FOUND" });
      if (archived) {
        assert(!task.archivedAt, "这个约定已经收起来了");
        task.archivedAt = new Date().toISOString();
      } else {
        assert(task.archivedAt, "这个约定还在外面呀");
        task.archivedAt = null;
      }
      return {
        type: archived ? "task_archived" : "task_restored",
        actorId: memberId,
        message: archived
          ? `${memberName(data, memberId)}收起了约定「${task.title}」`
          : `${memberName(data, memberId)}恢复了约定「${task.title}」`,
      };
    });
    return {
      state: this.buildState(memberId),
      event: {
        ...info,
        actorName: memberName(this.data, memberId),
        createdAt: new Date().toISOString(),
      },
    };
  }

  async completeTask(memberId, taskId) {
    const info = await this.mutate((data) => {
      const task = data.tasks.find((item) => item.id === taskId);
      assert(task, "没有找到这个约定", { status: 404, code: "TASK_NOT_FOUND" });
      assert(!task.archivedAt, "这个约定已经被收起来了", {
        status: 409,
        code: "TASK_ARCHIVED",
      });
      const now = new Date();
      const existing = activeCompletionForTask(data, task, now);
      assert(!existing, "这个约定已经盖过章啦", { status: 409, code: "ALREADY_COMPLETED" });
      const owner = findMember(data, task.ownerId);
      assert(owner, "约定的主人不存在");
      const completion = {
        id: newId("done"),
        taskId: task.id,
        memberId: task.ownerId,
        completedById: memberId,
        periodKey: periodKeyFor(task.cadence, now),
        completedAt: now.toISOString(),
        rewardType: task.rewardType,
        rewardAmount: task.rewardAmount,
        revokedAt: null,
      };
      data.completions.push(completion);
      const ledger = ledgerEntryFor(data, task.ownerId, {
        type: "task_reward",
        actorId: memberId,
        taskId: task.id,
        taskTitle: task.title,
        completionId: completion.id,
        cardDelta: task.rewardType === "cards" ? task.rewardAmount : 0,
        fragmentDelta: task.rewardType === "fragments" ? task.rewardAmount : 0,
      });
      data.ledger.push(ledger);
      const actor = memberName(data, memberId);
      return {
        type: "task_completed",
        actorId: memberId,
        message:
          memberId === task.ownerId
            ? `${actor}完成了「${task.title}」`
            : `${actor}替${owner.name}完成了「${task.title}」`,
        taskId,
        completionId: completion.id,
        rewardType: task.rewardType,
        rewardAmount: task.rewardAmount,
        ownerId: task.ownerId,
      };
    });
    return {
      state: this.buildState(memberId),
      event: {
        ...info,
        actorName: memberName(this.data, memberId),
        createdAt: new Date().toISOString(),
      },
    };
  }

  async undoCompletion(memberId, completionId) {
    const info = await this.mutate((data) => {
      const completion = data.completions.find((item) => item.id === completionId);
      assert(completion, "没有找到这次盖章", { status: 404, code: "COMPLETION_NOT_FOUND" });
      assert(!completion.revokedAt, "这次盖章已经撤销过了", {
        status: 409,
        code: "ALREADY_REVOKED",
      });
      const task = data.tasks.find((item) => item.id === completion.taskId);
      assert(task, "对应的约定已经不存在了", { status: 404, code: "TASK_NOT_FOUND" });
      assert(
        completion.periodKey === periodKeyFor(task.cadence, new Date()),
        "只能撤销当前周期的盖章，过去的记录要好好留着",
        { status: 409, code: "PAST_PERIOD" },
      );
      const wallet = sumWallet(data, completion.memberId);
      const cardLoss = completion.rewardType === "cards" ? completion.rewardAmount : 0;
      const fragmentLoss = completion.rewardType === "fragments" ? completion.rewardAmount : 0;
      assert(wallet.cards >= cardLoss && wallet.fragments >= fragmentLoss, "这份奖励已经用掉啦，不能撤销", {
        status: 409,
        code: "REWARD_SPENT",
      });
      completion.revokedAt = new Date().toISOString();
      completion.revokedById = memberId;
      data.ledger.push(
        ledgerEntryFor(data, completion.memberId, {
          type: "task_undo",
          actorId: memberId,
          taskId: task.id,
          taskTitle: task.title,
          completionId: completion.id,
          cardDelta: -cardLoss,
          fragmentDelta: -fragmentLoss,
        }),
      );
      return {
        type: "task_undone",
        actorId: memberId,
        message: `${memberName(data, memberId)}撤销了「${task.title}」的盖章`,
        taskId: task.id,
      };
    });
    return {
      state: this.buildState(memberId),
      event: {
        ...info,
        actorName: memberName(this.data, memberId),
        createdAt: new Date().toISOString(),
      },
    };
  }

  async combineFragments(memberId) {
    const info = await this.mutate((data) => {
      const threshold = Number(data.couple.settings.fragmentsPerCard) || 10;
      const wallet = sumWallet(data, memberId);
      assert(wallet.fragments >= threshold, `还差 ${threshold - wallet.fragments} 枚碎片，再攒攒吧`, {
        status: 409,
        code: "NOT_ENOUGH_FRAGMENTS",
      });
      data.ledger.push(
        ledgerEntryFor(data, memberId, {
          type: "combine",
          actorId: memberId,
          cardDelta: 1,
          fragmentDelta: -threshold,
          meta: { fragmentsUsed: threshold },
        }),
      );
      return {
        type: "fragments_combined",
        actorId: memberId,
        message: `${memberName(data, memberId)}合成了一张许愿卡`,
      };
    });
    return {
      state: this.buildState(memberId),
      event: {
        ...info,
        actorName: memberName(this.data, memberId),
        createdAt: new Date().toISOString(),
      },
    };
  }

  async createWish(memberId, contentInput) {
    const info = await this.mutate((data) => {
      const partner = otherMember(data, memberId);
      assert(partner, "还没有找到另一个主人");
      const content = cleanText(contentInput, "愿望", { max: 280 });
      const wallet = sumWallet(data, memberId);
      assert(wallet.cards >= 1, "还没有许愿卡，先去完成几个约定吧", {
        status: 409,
        code: "NO_WISH_CARD",
      });
      const wish = {
        id: newId("wish"),
        wisherId: memberId,
        recipientId: partner.id,
        content,
        status: "pending",
        createdAt: new Date().toISOString(),
        fulfilledAt: null,
        fulfillNote: "",
        withdrawnAt: null,
      };
      data.wishes.push(wish);
      data.ledger.push(
        ledgerEntryFor(data, memberId, {
          type: "wish_spend",
          actorId: memberId,
          wishId: wish.id,
          wishContent: content,
          cardDelta: -1,
        }),
      );
      return {
        type: "wish_created",
        actorId: memberId,
        message: `${memberName(data, memberId)}许下了一个新愿望`,
        wishId: wish.id,
      };
    });
    return {
      state: this.buildState(memberId),
      event: {
        ...info,
        actorName: memberName(this.data, memberId),
        createdAt: new Date().toISOString(),
      },
    };
  }

  async fulfillWish(memberId, wishId, noteInput = "") {
    const info = await this.mutate((data) => {
      const wish = data.wishes.find((item) => item.id === wishId);
      assert(wish, "没有找到这个愿望", { status: 404, code: "WISH_NOT_FOUND" });
      assert(wish.recipientId === memberId, "这个愿望不是许给你的", {
        status: 403,
        code: "NOT_RECIPIENT",
      });
      assert(wish.status === "pending", "这个愿望已经有过结局了", {
        status: 409,
        code: "WISH_NOT_PENDING",
      });
      wish.status = "fulfilled";
      wish.fulfilledAt = new Date().toISOString();
      wish.fulfillNote = cleanText(noteInput ?? "", "实现留言", {
        max: 200,
        allowEmpty: true,
      });
      const wisher = memberName(data, wish.wisherId);
      return {
        type: "wish_fulfilled",
        actorId: memberId,
        message: `${memberName(data, memberId)}让${wisher}的愿望成真了`,
        wishId,
      };
    });
    return {
      state: this.buildState(memberId),
      event: {
        ...info,
        actorName: memberName(this.data, memberId),
        createdAt: new Date().toISOString(),
      },
    };
  }

  async withdrawWish(memberId, wishId) {
    const info = await this.mutate((data) => {
      const wish = data.wishes.find((item) => item.id === wishId);
      assert(wish, "没有找到这个愿望", { status: 404, code: "WISH_NOT_FOUND" });
      assert(wish.wisherId === memberId, "只能收回自己许下的愿望", {
        status: 403,
        code: "NOT_WISHER",
      });
      assert(wish.status === "pending", "这个愿望已经有过结局了", {
        status: 409,
        code: "WISH_NOT_PENDING",
      });
      wish.status = "withdrawn";
      wish.withdrawnAt = new Date().toISOString();
      data.ledger.push(
        ledgerEntryFor(data, memberId, {
          type: "wish_refund",
          actorId: memberId,
          wishId,
          wishContent: wish.content,
          cardDelta: 1,
        }),
      );
      return {
        type: "wish_withdrawn",
        actorId: memberId,
        message: `${memberName(data, memberId)}收回了一个愿望`,
        wishId,
      };
    });
    return {
      state: this.buildState(memberId),
      event: {
        ...info,
        actorName: memberName(this.data, memberId),
        createdAt: new Date().toISOString(),
      },
    };
  }

  async updateSettings(memberId, input) {
    const info = await this.mutate((data) => {
      const settings = data.couple.settings;
      if (input.names && typeof input.names === "object") {
        for (const member of data.members) {
          if (input.names[member.id] !== undefined) {
            member.name = cleanText(input.names[member.id], "名字", { max: 12 });
          }
        }
      }
      if (input.anniversary !== undefined) {
        if (input.anniversary === "" || input.anniversary === null) {
          settings.anniversary = "";
        } else {
          assert(
            isValidDateKey(input.anniversary),
            "纪念日要写成 2024-05-20 这样的日期",
          );
          assert(
            input.anniversary <= dateKey(),
            "纪念日不能晚于今天呀",
          );
          settings.anniversary = input.anniversary;
        }
      }
      if (input.fragmentsPerCard !== undefined) {
        const threshold = Number(input.fragmentsPerCard);
        assert(
          Number.isInteger(threshold) && threshold >= 2 && threshold <= 100,
          "碎片合成数量需要在 2 到 100 之间",
        );
        settings.fragmentsPerCard = threshold;
      }
      return {
        type: "settings_updated",
        actorId: memberId,
        message: "小屋的资料更新啦",
      };
    });
    return {
      state: this.buildState(memberId),
      event: {
        ...info,
        actorName: memberName(this.data, memberId),
        createdAt: new Date().toISOString(),
      },
    };
  }

  async changeAccessCode(memberId, currentCode, newCode) {
    const info = await this.mutate((data) => {
      assert(
        accessCodeMatches(String(currentCode || "").trim(), data.security),
        "现在的暗号不对",
        { status: 401, code: "INVALID_CURRENT_CODE" },
      );
      const cleaned = String(newCode || "").trim();
      assert(cleaned.length >= 6, "新暗号至少需要 6 个字符");
      assert(cleaned.length <= 64, "新暗号最多 64 个字符");
      const next = hashAccessCode(cleaned);
      data.security.salt = next.salt;
      data.security.hash = next.hash;
      return {
        type: "access_code_changed",
        actorId: memberId,
        message: "小屋的暗号换好啦",
      };
    });
    return {
      state: this.buildState(memberId),
      event: {
        ...info,
        actorName: memberName(this.data, memberId),
        createdAt: new Date().toISOString(),
      },
    };
  }

  exportData(memberId) {
    const member = findMember(this.data, memberId);
    if (!member) throw new AppError("登录状态已失效", { status: 401, code: "UNAUTHENTICATED" });
    const data = structuredClone(this.data);
    delete data.security;
    return {
      app: "予愿 · 我们的许愿册",
      exportedAt: new Date().toISOString(),
      exportedBy: member.name,
      data,
    };
  }
}
