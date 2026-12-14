const APP_TIMEZONE = "Asia/Shanghai";

class AppError extends Error {
  constructor(message, code = "BAD_REQUEST") {
    super(message);
    this.name = "AppError";
    this.code = code;
  }
}

function assert(condition, message, code = "BAD_REQUEST") {
  if (!condition) throw new AppError(message, code);
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function dateKey(input = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(input);
  const pick = (type) => parts.find((part) => part.type === type)?.value;
  return pick("year") + "-" + pick("month") + "-" + pick("day");
}

function addDaysToKey(key, days) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days, 12, 0, 0));
  return (
    date.getUTCFullYear() +
    "-" +
    pad2(date.getUTCMonth() + 1) +
    "-" +
    pad2(date.getUTCDate())
  );
}

function isValidDateKey(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function weekKey(input = new Date()) {
  const key = dateKey(input);
  const [year, month, day] = key.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  const weekday = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - weekday);
  const isoYear = utc.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const week = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return isoYear + "-W" + pad2(week);
}

function periodKeyFor(cadence, input = new Date()) {
  if (cadence === "once") return "once";
  if (cadence === "weekly") return weekKey(input);
  return dateKey(input);
}

function monthKey(input = new Date()) {
  return dateKey(input).slice(0, 7);
}

function daysBetweenKeys(fromKey, toKey) {
  if (!isValidDateKey(fromKey) || !isValidDateKey(toKey)) return null;
  const [fy, fm, fd] = fromKey.split("-").map(Number);
  const [ty, tm, td] = toKey.split("-").map(Number);
  return Math.floor((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000);
}

function newId(prefix) {
  return prefix + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 9);
}

function shortNameFor(name) {
  const clean = String(name || "").trim();
  if (/^[\u3400-\u9fff]+$/.test(clean) && clean.length >= 3) return clean.slice(-2);
  return clean.length > 6 ? clean.slice(0, 6) : clean;
}

function cleanText(value, label, options = {}) {
  const { min = 1, max = 200, allowEmpty = false } = options;
  assert(typeof value === "string", label + "格式不对");
  const clean = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim();
  if (allowEmpty && clean.length === 0) return "";
  assert(clean.length >= min, label + "不能为空");
  assert(clean.length <= max, label + "最多 " + max + " 个字");
  return clean;
}

function cleanAmount(value) {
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
  if (!value) return "💌";
  assert(typeof value === "string", "图标格式不对");
  const clean = value.trim();
  return clean.length > 8 ? "💌" : clean;
}

const BASE_MEMBERS = [
  {
    id: "zhiru",
    name: "小予",
    roleLabel: "男朋友",
    tone: "sage",
    emoji: "🌿",
  },
  {
    id: "shihan",
    name: "小愿",
    roleLabel: "女朋友",
    tone: "rose",
    emoji: "🌸",
  },
];

const SEED_TASKS = [
  {
    id: "seed-training",
    title: "做减脂训练（可以是跑步）",
    note: "跑起来，或者换一种你喜欢的减脂方式。",
    ownerId: "zhiru",
    cadence: "daily",
    rewardType: "fragments",
    rewardAmount: 1,
    icon: "🏃",
    createdBy: "zhiru",
    sortOrder: 10,
  },
  {
    id: "seed-letter",
    title: "写一封信",
    note: "把不好意思当面说的话，认真写下来。",
    ownerId: "zhiru",
    cadence: "once",
    rewardType: "cards",
    rewardAmount: 1,
    icon: "✉️",
    createdBy: "zhiru",
    sortOrder: 20,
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
    sortOrder: 30,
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
    sortOrder: 40,
  },
  {
    id: "seed-note",
    title: "给小予写一张小纸条",
    note: "小愿的初始小约定，可以随时改成你喜欢的。",
    ownerId: "shihan",
    cadence: "once",
    rewardType: "cards",
    rewardAmount: 1,
    icon: "💌",
    createdBy: "zhiru",
    sortOrder: 50,
  },
];

function createSeedTasks(now = new Date().toISOString()) {
  return SEED_TASKS.map((task) => ({
    ...task,
    createdAt: now,
    archivedAt: null,
  }));
}

function createInitialState() {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    version: 0,
    createdAt: now,
    updatedAt: now,
    settings: {
      anniversary: "",
      fragmentsPerCard: 10,
    },
    members: BASE_MEMBERS.map((member) => ({
      ...member,
      shortName: member.name,
      openid: null,
    })),
    tasks: createSeedTasks(now),
    completions: [],
    ledger: [],
    wishes: [],
  };
}

function findMember(data, memberId) {
  return data.members.find((member) => member.id === memberId) || null;
}

function findMemberByOpenid(data, openid) {
  if (!openid) return null;
  return data.members.find((member) => member.openid === openid) || null;
}

function otherMember(data, memberId) {
  return data.members.find((member) => member.id !== memberId) || null;
}

function publicMember(member) {
  if (!member) return null;
  return {
    id: member.id,
    name: member.name,
    shortName: member.name,
    roleLabel: member.roleLabel,
    tone: member.tone,
    emoji: member.emoji,
    isBound: Boolean(member.openid),
  };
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
  return {
    cards: entries.reduce((total, entry) => total + (entry.cardDelta || 0), 0),
    fragments: entries.reduce((total, entry) => total + (entry.fragmentDelta || 0), 0),
  };
}

function ledgerEntry(data, memberId, fields) {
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
  if (!unique.length) return { current: 0, best: 0 };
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

function enrichWallet(wallet, threshold) {
  return {
    ...wallet,
    fragmentsPerCard: threshold,
    progress: Math.min(1, wallet.fragments / threshold),
    untilNextCard: Math.max(0, threshold - wallet.fragments),
  };
}

function ledgerLabel(entry) {
  switch (entry.type) {
    case "task_reward":
      return "完成「" + (entry.taskTitle || "约定") + "」";
    case "task_undo":
      return "撤销「" + (entry.taskTitle || "约定") + "」";
    case "combine":
      return "碎片合成许愿卡";
    case "wish_spend":
      return "许下一个愿望";
    case "wish_refund":
      return "收回愿望";
    default:
      return "存折变动";
  }
}

function buildActivity(data) {
  const items = [];
  for (const entry of data.ledger.slice(-100)) {
    const actor = findMember(data, entry.actorId || entry.memberId);
    const owner = findMember(data, entry.memberId);
    let text = "存折有了一点变化";
    let detail = "";
    if (entry.type === "task_reward") {
      text =
        entry.actorId && entry.actorId !== entry.memberId
          ? actor.name + "替" + owner.name + "完成了「" + (entry.taskTitle || "约定") + "」"
          : actor.name + "完成了「" + (entry.taskTitle || "约定") + "」";
      detail =
        entry.cardDelta > 0
          ? "收下 " + entry.cardDelta + " 张许愿卡"
          : "收下 " + entry.fragmentDelta + " 枚许愿碎片";
    } else if (entry.type === "task_undo") {
      text = actor.name + "撤销了「" + (entry.taskTitle || "约定") + "」的盖章";
      detail = "奖励已一并退回";
    } else if (entry.type === "combine") {
      text = actor.name + "把 " + Math.abs(entry.fragmentDelta) + " 枚碎片合成了一张许愿卡";
      detail = "愿望又靠近了一点";
    } else if (entry.type === "wish_spend") {
      text = actor.name + "许下了一个愿望";
      detail = entry.wishContent ? "“" + entry.wishContent + "”" : "";
    } else if (entry.type === "wish_refund") {
      text = actor.name + "收回了一个愿望";
      detail = "许愿卡已经回到存折";
    }
    items.push({
      id: entry.id,
      type: entry.type,
      actorName: actor.name,
      actorId: actor.id,
      memberId: entry.memberId,
      createdAt: entry.createdAt,
      text,
      detail,
      cardDelta: entry.cardDelta || 0,
      fragmentDelta: entry.fragmentDelta || 0,
    });
  }
  for (const wish of data.wishes.filter((wish) => wish.status === "fulfilled")) {
    const recipient = findMember(data, wish.recipientId);
    const wisher = findMember(data, wish.wisherId);
    items.push({
      id: "fulfilled_" + wish.id,
      type: "wish_fulfilled",
      actorName: recipient.name,
      actorId: recipient.id,
      createdAt: wish.fulfilledAt || wish.createdAt,
      text: recipient.name + "实现了" + wisher.name + "的愿望",
      detail: wish.content,
      cardDelta: 0,
      fragmentDelta: 0,
    });
  }
  return items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 30);
}

function buildView(data, memberId) {
  const now = new Date();
  const me = findMember(data, memberId);
  assert(me, "请先绑定身份", "NOT_BOUND");
  const partner = otherMember(data, memberId);
  const threshold = Number(data.settings.fragmentsPerCard) || 10;
  const today = dateKey(now);

  const decorateTask = (task) => {
    const completion = activeCompletionForTask(data, task, now);
    const owner = findMember(data, task.ownerId);
    const completedBy = completion ? findMember(data, completion.completedById) : null;
    return {
      ...task,
      owner: publicMember(owner),
      completed: Boolean(completion),
      completionId: completion ? completion.id : null,
      completedAt: completion ? completion.completedAt : null,
      completedById: completion ? completion.completedById : null,
      completedBy: publicMember(completedBy),
      periodKey: completion ? completion.periodKey : periodKeyFor(task.cadence, now),
    };
  };

  const tasks = data.tasks
    .filter((task) => !task.archivedAt)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(decorateTask);
  const archivedTasks = data.tasks
    .filter((task) => task.archivedAt)
    .sort((a, b) => new Date(b.archivedAt) - new Date(a.archivedAt))
    .map(decorateTask);

  const myWallet = sumWallet(data, memberId);
  const partnerWallet = partner ? sumWallet(data, partner.id) : { cards: 0, fragments: 0 };
  const activeCompletions = data.completions.filter((completion) => !completion.revokedAt);
  const statsByMember = {};
  for (const member of data.members) {
    const completions = activeCompletions.filter((item) => item.memberId === member.id);
    const completionDates = completions.map((item) => dateKey(new Date(item.completedAt)));
    const streak = calcStreak(completionDates);
    const memberLedger = data.ledger.filter((entry) => entry.memberId === member.id);
    statsByMember[member.id] = {
      totalCompleted: completions.length,
      currentStreak: streak.current,
      bestStreak: streak.best,
      monthCompleted: completions.filter((item) =>
        dateKey(new Date(item.completedAt)).startsWith(monthKey(now)),
      ).length,
      cardsEarned: memberLedger
        .filter((entry) => entry.type === "task_reward")
        .reduce((total, entry) => total + Math.max(0, entry.cardDelta || 0), 0),
      fragmentsEarned: memberLedger
        .filter((entry) => entry.type === "task_reward")
        .reduce((total, entry) => total + Math.max(0, entry.fragmentDelta || 0), 0),
      wishesMade: data.wishes.filter((wish) => wish.wisherId === member.id).length,
      wishesFulfilled: data.wishes.filter(
        (wish) => wish.recipientId === member.id && wish.status === "fulfilled",
      ).length,
      completedToday: completions.filter(
        (item) => dateKey(new Date(item.completedAt)) === today,
      ).length,
    };
  }

  const wishes = [...data.wishes]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((wish) => ({
      ...wish,
      wisher: publicMember(findMember(data, wish.wisherId)),
      recipient: publicMember(findMember(data, wish.recipientId)),
      canFulfill: wish.recipientId === memberId && wish.status === "pending",
      canWithdraw: wish.wisherId === memberId && wish.status === "pending",
    }));

  const ledger = data.ledger
    .filter((entry) => entry.memberId === memberId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 40)
    .map((entry) => ({ ...entry, label: ledgerLabel(entry) }));

  const heatmap = Array.from({ length: 35 }, (_, index) => {
    const key = addDaysToKey(today, index - 34);
    return {
      date: key,
      count: activeCompletions.filter(
        (completion) => dateKey(new Date(completion.completedAt)) === key,
      ).length,
    };
  });

  const bestStreak = Math.max(
    ...Object.values(statsByMember).map((item) => item.bestStreak),
    0,
  );
  const anniversary = data.settings.anniversary || "";
  const togetherDays =
    anniversary && isValidDateKey(anniversary)
      ? Math.max(1, (daysBetweenKeys(anniversary, today) || 0) + 1)
      : null;
  const pendingWishes = wishes.filter((wish) => wish.status === "pending");
  const fulfilledWishes = wishes.filter((wish) => wish.status === "fulfilled");
  const achievements = {
    firstStamp: activeCompletions.length > 0,
    wishComeTrue: fulfilledWishes.length > 0,
    sevenDay: bestStreak >= 7,
    firstCombine: data.ledger.some((entry) => entry.type === "combine"),
  };

  return {
    serverTime: new Date().toISOString(),
    version: data.version || 0,
    me: publicMember(me),
    partner: publicMember(partner),
    couple: {
      createdAt: data.createdAt,
      anniversary,
      togetherDays,
      fragmentsPerCard: threshold,
      names: data.members.map((member) => member.name),
    },
    tasks,
    archivedTasks,
    wallets: {
      me: enrichWallet(myWallet, threshold),
      partner: partner ? enrichWallet(partnerWallet, threshold) : null,
    },
    wishes,
    ledger,
    stats: {
      me: statsByMember[memberId],
      partner: partner ? statsByMember[partner.id] : null,
      members: statsByMember,
      couple: {
        totalCompleted: activeCompletions.length,
        totalWishes: data.wishes.length,
        pendingWishes: pendingWishes.length,
        fulfilledWishes: fulfilledWishes.length,
        activeTasks: tasks.length,
        todayMine: statsByMember[memberId].completedToday,
        todayPartner: partner ? statsByMember[partner.id].completedToday : 0,
      },
    },
    heatmap,
    activity: buildActivity(data),
    achievements,
    today: {
      date: today,
      mineCompleted: statsByMember[memberId].completedToday,
      partnerCompleted: partner ? statsByMember[partner.id].completedToday : 0,
    },
  };
}

function getMember(data, openid) {
  const member = findMemberByOpenid(data, openid);
  if (!member) throw new AppError("请先绑定身份", "NOT_BOUND");
  return member;
}

function applyAction(data, memberId, action, payload = {}) {
  const me = findMember(data, memberId);
  assert(me, "登录状态已失效", "NOT_BOUND");
  const now = new Date();

  switch (action) {
    case "createTask": {
      const ownerId = payload.ownerId || memberId;
      assert(findMember(data, ownerId), "请选择约定属于谁");
      const title = cleanText(payload.title, "约定名称", { max: 60 });
      const note = cleanText(payload.note || "", "备注", { max: 160, allowEmpty: true });
      const cadence = normalizeCadence(payload.cadence);
      const rewardType = normalizeRewardType(payload.rewardType);
      const rewardAmount = cleanAmount(payload.rewardAmount);
      const icon = normalizeIcon(payload.icon);
      const maxSort = data.tasks.reduce((max, task) => Math.max(max, task.sortOrder || 0), 0);
      data.tasks.push({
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
      });
      return { message: "新约定已经写好" };
    }
    case "updateTask": {
      const task = data.tasks.find((item) => item.id === payload.taskId);
      assert(task, "没有找到这个约定", "TASK_NOT_FOUND");
      assert(!task.archivedAt, "请先恢复这个约定，再修改它", "TASK_ARCHIVED");
      if (payload.title !== undefined) task.title = cleanText(payload.title, "约定名称", { max: 60 });
      if (payload.note !== undefined) {
        task.note = cleanText(payload.note, "备注", { max: 160, allowEmpty: true });
      }
      if (payload.ownerId !== undefined) {
        assert(findMember(data, payload.ownerId), "请选择正确的成员");
        task.ownerId = payload.ownerId;
      }
      if (payload.cadence !== undefined) {
        const nextCadence = normalizeCadence(payload.cadence);
        if (nextCadence !== task.cadence) {
          assert(
            !activeCompletionForTask(data, task, now),
            "这个约定本期已经完成，等下次重置后再改重复方式吧",
            "COMPLETION_IN_PERIOD",
          );
          task.cadence = nextCadence;
        }
      }
      if (payload.rewardType !== undefined) task.rewardType = normalizeRewardType(payload.rewardType);
      if (payload.rewardAmount !== undefined) task.rewardAmount = cleanAmount(payload.rewardAmount);
      if (payload.icon !== undefined) task.icon = normalizeIcon(payload.icon);
      return { message: "约定已经改好" };
    }
    case "archiveTask": {
      const task = data.tasks.find((item) => item.id === payload.taskId);
      assert(task, "没有找到这个约定", "TASK_NOT_FOUND");
      assert(!task.archivedAt, "这个约定已经收起来了", "TASK_ARCHIVED");
      task.archivedAt = new Date().toISOString();
      return { message: "约定已经收好" };
    }
    case "restoreTask": {
      const task = data.tasks.find((item) => item.id === payload.taskId);
      assert(task, "没有找到这个约定", "TASK_NOT_FOUND");
      assert(task.archivedAt, "这个约定还在外面呀");
      task.archivedAt = null;
      return { message: "约定又回到了今天" };
    }
    case "deleteTask": {
      const index = data.tasks.findIndex((item) => item.id === payload.taskId);
      assert(index >= 0, "没有找到这个约定", "TASK_NOT_FOUND");
      data.tasks.splice(index, 1);
      // Past completion records and earned rewards stay in the little archive.
      return { message: "约定已经删除" };
    }
    case "completeTask": {
      const task = data.tasks.find((item) => item.id === payload.taskId);
      assert(task, "没有找到这个约定", "TASK_NOT_FOUND");
      assert(!task.archivedAt, "这个约定已经收起来了", "TASK_ARCHIVED");
      assert(!activeCompletionForTask(data, task, now), "这个约定已经盖过章啦", "ALREADY_COMPLETED");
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
      data.ledger.push(
        ledgerEntry(data, task.ownerId, {
          type: "task_reward",
          actorId: memberId,
          taskId: task.id,
          taskTitle: task.title,
          completionId: completion.id,
          cardDelta: task.rewardType === "cards" ? task.rewardAmount : 0,
          fragmentDelta: task.rewardType === "fragments" ? task.rewardAmount : 0,
        }),
      );
      return {
        message: "盖章成功",
        rewardType: task.rewardType,
        rewardAmount: task.rewardAmount,
        ownerId: task.ownerId,
      };
    }
    case "undoCompletion": {
      const completion = data.completions.find((item) => item.id === payload.completionId);
      assert(completion, "没有找到这次盖章", "COMPLETION_NOT_FOUND");
      assert(!completion.revokedAt, "这次盖章已经撤销过了");
      const task = data.tasks.find((item) => item.id === completion.taskId);
      assert(task, "对应的约定已经不存在了", "TASK_NOT_FOUND");
      assert(
        completion.periodKey === periodKeyFor(task.cadence, now),
        "只能撤销当前周期的盖章，过去的记录要好好留着",
        "PAST_PERIOD",
      );
      const wallet = sumWallet(data, completion.memberId);
      const cardLoss = completion.rewardType === "cards" ? completion.rewardAmount : 0;
      const fragmentLoss = completion.rewardType === "fragments" ? completion.rewardAmount : 0;
      assert(
        wallet.cards >= cardLoss && wallet.fragments >= fragmentLoss,
        "这份奖励已经用掉啦，不能撤销",
        "REWARD_SPENT",
      );
      completion.revokedAt = new Date().toISOString();
      completion.revokedById = memberId;
      data.ledger.push(
        ledgerEntry(data, completion.memberId, {
          type: "task_undo",
          actorId: memberId,
          taskId: task.id,
          taskTitle: task.title,
          completionId: completion.id,
          cardDelta: -cardLoss,
          fragmentDelta: -fragmentLoss,
        }),
      );
      return { message: "这次盖章已经撤销" };
    }
    case "combine": {
      const threshold = Number(data.settings.fragmentsPerCard) || 10;
      const wallet = sumWallet(data, memberId);
      assert(
        wallet.fragments >= threshold,
        "还差 " + (threshold - wallet.fragments) + " 枚碎片，再攒攒吧",
        "NOT_ENOUGH_FRAGMENTS",
      );
      data.ledger.push(
        ledgerEntry(data, memberId, {
          type: "combine",
          actorId: memberId,
          cardDelta: 1,
          fragmentDelta: -threshold,
        }),
      );
      return { message: "拼成了一张许愿卡" };
    }
    case "createWish": {
      const recipient = otherMember(data, memberId);
      assert(recipient, "还没有找到另一个主人");
      const content = cleanText(payload.content, "愿望", { max: 280 });
      const wallet = sumWallet(data, memberId);
      assert(wallet.cards >= 1, "还没有许愿卡，先去完成几个约定吧", "NO_WISH_CARD");
      const wish = {
        id: newId("wish"),
        wisherId: memberId,
        recipientId: recipient.id,
        content,
        status: "pending",
        createdAt: new Date().toISOString(),
        fulfilledAt: null,
        fulfillNote: "",
        withdrawnAt: null,
      };
      data.wishes.push(wish);
      data.ledger.push(
        ledgerEntry(data, memberId, {
          type: "wish_spend",
          actorId: memberId,
          wishId: wish.id,
          wishContent: content,
          cardDelta: -1,
        }),
      );
      return { message: "愿望已经寄出" };
    }
    case "fulfillWish": {
      const wish = data.wishes.find((item) => item.id === payload.wishId);
      assert(wish, "没有找到这个愿望", "WISH_NOT_FOUND");
      assert(wish.recipientId === memberId, "这个愿望不是许给你的", "NOT_RECIPIENT");
      assert(wish.status === "pending", "这个愿望已经有过结局了", "WISH_NOT_PENDING");
      wish.status = "fulfilled";
      wish.fulfilledAt = new Date().toISOString();
      wish.fulfillNote = cleanText(payload.note || "", "兑现留言", {
        max: 200,
        allowEmpty: true,
      });
      return { message: "愿望成真啦" };
    }
    case "withdrawWish": {
      const wish = data.wishes.find((item) => item.id === payload.wishId);
      assert(wish, "没有找到这个愿望", "WISH_NOT_FOUND");
      assert(wish.wisherId === memberId, "只能收回自己许下的愿望", "NOT_WISHER");
      assert(wish.status === "pending", "这个愿望已经有过结局了", "WISH_NOT_PENDING");
      wish.status = "withdrawn";
      wish.withdrawnAt = new Date().toISOString();
      data.ledger.push(
        ledgerEntry(data, memberId, {
          type: "wish_refund",
          actorId: memberId,
          wishId: wish.id,
          wishContent: wish.content,
          cardDelta: 1,
        }),
      );
      return { message: "愿望收回了，许愿卡已经退回" };
    }
    case "updateSettings": {
      if (payload.names && typeof payload.names === "object") {
        for (const member of data.members) {
          if (payload.names[member.id] !== undefined) {
            const name = cleanText(payload.names[member.id], "名字", { max: 12 });
            member.name = name;
            member.shortName = name;
          }
        }
      }
      if (payload.anniversary !== undefined) {
        if (!payload.anniversary) {
          data.settings.anniversary = "";
        } else {
          assert(isValidDateKey(payload.anniversary), "纪念日格式不正确");
          assert(payload.anniversary <= dateKey(), "纪念日不能晚于今天呀");
          data.settings.anniversary = payload.anniversary;
        }
      }
      if (payload.fragmentsPerCard !== undefined) {
        const threshold = Number(payload.fragmentsPerCard);
        assert(
          Number.isInteger(threshold) && threshold >= 2 && threshold <= 100,
          "碎片合成数量需要在 2 到 100 之间",
        );
        data.settings.fragmentsPerCard = threshold;
      }
      return { message: "小屋资料已经更新" };
    }
    case "resetTrial": {
      assert(payload.confirm === "RESET", "请先确认要重置", "CONFIRM_REQUIRED");
      for (const member of data.members) {
        member.name = member.id === "zhiru" ? "小予" : "小愿";
        member.shortName = member.name;
      }
      data.tasks = createSeedTasks(now.toISOString());
      data.completions = [];
      data.ledger = [];
      data.wishes = [];
      return { message: "试用数据已经重置" };
    }
    default:
      throw new AppError("不认识这个操作", "UNKNOWN_ACTION");
  }
}

function bindMember(data, openid, memberId) {
  assert(openid, "没有拿到微信身份", "NO_OPENID");
  const existing = findMemberByOpenid(data, openid);
  if (existing) return existing;
  const member = findMember(data, memberId);
  assert(member, "没有找到这个身份", "UNKNOWN_MEMBER");
  assert(!member.openid, "这个身份已经被绑定了", "MEMBER_TAKEN");
  assert(!data.members.some((item) => item.openid === openid), "你的微信已经绑定过身份了");
  member.openid = openid;
  return member;
}

module.exports = {
  AppError,
  assert,
  dateKey,
  weekKey,
  periodKeyFor,
  addDaysToKey,
  isValidDateKey,
  createInitialState,
  createSeedTasks,
  buildView,
  applyAction,
  bindMember,
  findMember,
  findMemberByOpenid,
  publicMember,
  sumWallet,
};