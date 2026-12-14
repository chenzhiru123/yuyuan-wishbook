const fmt = require("./format");

function withLetter(member) {
  if (!member) return null;
  return {
    ...member,
    letter: fmt.avatarLetter(member.name),
  };
}

function decorateState(raw) {
  if (!raw) return null;
  const state = JSON.parse(JSON.stringify(raw));
  state.me = withLetter(state.me);
  state.partner = withLetter(state.partner);
  const members = [state.me, state.partner].filter(Boolean);
  const memberMap = {};
  for (const member of members) memberMap[member.id] = member;

  const tasks = state.tasks.map((task) => {
    const owner = withLetter(task.owner || memberMap[task.ownerId]);
    const completedBy = withLetter(task.completedBy || null);
    return {
      ...task,
      owner,
      ownerName: owner ? owner.name : "TA",
      ownerShort: owner ? owner.shortName : "TA",
      ownerTone: owner ? owner.tone : "sage",
      ownerIsMe: owner ? owner.id === state.me.id : false,
      cadenceText: fmt.cadenceLabel(task.cadence),
      doneText: fmt.doneLabel(task.cadence),
      completedTime: task.completedAt ? fmt.time(task.completedAt) : "",
      completedByPartner:
        Boolean(task.completed) &&
        Boolean(task.completedById) &&
        task.completedById !== task.ownerId &&
        Boolean(completedBy),
      completedByName: completedBy ? completedBy.shortName : "",
      doneMeta: task.completed
        ? (task.completedById && task.completedById !== task.ownerId && completedBy
            ? completedBy.shortName + "代盖章 · "
            : "") +
          fmt.doneLabel(task.cadence) +
          (task.completedAt ? " " + fmt.time(task.completedAt) : "")
        : "",
      rewardText: fmt.rewardText(task.rewardType, task.rewardAmount),
      isDone: Boolean(task.completed),
    };
  });

  const archivedTasks = (state.archivedTasks || []).map((task) => ({
    ...task,
    owner: withLetter(task.owner || memberMap[task.ownerId]),
    ownerShort: task.owner ? task.owner.shortName : "TA",
    cadenceText: fmt.cadenceLabel(task.cadence),
  }));

  const wishes = state.wishes.map((wish) => {
    const wisher = withLetter(wish.wisher);
    const recipient = withLetter(wish.recipient);
    return {
      ...wish,
      wisher,
      recipient,
      statusText: fmt.wishStatusLabel(wish.status),
      createdText: fmt.relativeDate(wish.createdAt),
      fulfilledText: wish.fulfilledAt ? fmt.relativeDate(wish.fulfilledAt) : "",
      route: wisher.shortName + " 许给 " + recipient.shortName,
    };
  });

  const ledger = state.ledger.map((entry) => ({
    ...entry,
    dateText: fmt.relativeDate(entry.createdAt),
    cardText: entry.cardDelta ? (entry.cardDelta > 0 ? "+" : "") + entry.cardDelta + " 卡" : "",
    fragmentText:
      entry.fragmentDelta ? (entry.fragmentDelta > 0 ? "+" : "") + entry.fragmentDelta + " 碎片" : "",
    sign: entry.cardDelta + entry.fragmentDelta >= 0 ? "positive" : "negative",
  }));

  const activity = (state.activity || []).map((item) => ({
    ...item,
    dateText: fmt.relativeDate(item.createdAt),
    timeText: fmt.time(item.createdAt),
    tone:
      item.type === "task_reward"
        ? "reward"
        : item.type === "wish_fulfilled"
          ? "fulfilled"
          : item.type === "combine"
            ? "combine"
            : "quiet",
    cardText: item.cardDelta ? (item.cardDelta > 0 ? "+" : "") + item.cardDelta + " 卡" : "",
    fragmentText:
      item.fragmentDelta
        ? (item.fragmentDelta > 0 ? "+" : "") + item.fragmentDelta + " 碎片"
        : "",
  }));

  const heatmap = (state.heatmap || []).map((cell) => ({
    ...cell,
    level: Math.min(3, cell.count),
    day: Number(cell.date.slice(-2)),
    isToday: cell.date === state.today.date,
  }));

  const latestPendingWish = wishes.find((wish) => wish.status === "pending") || null;
  const latestFulfilledWish = wishes.find((wish) => wish.status === "fulfilled") || null;
  const filterCounts = {
    all: tasks.length,
    mine: tasks.filter((task) => task.ownerId === state.me.id).length,
    partner: tasks.filter((task) => task.ownerId === state.partner.id).length,
  };

  state.wallets.me.progressPercent = Math.round(state.wallets.me.progress * 100);
  if (state.wallets.partner) {
    state.wallets.partner.progressPercent = Math.round(state.wallets.partner.progress * 100);
  }

  return {
    ...state,
    tasks,
    archivedTasks,
    wishes,
    ledger,
    activity,
    heatmap,
    latestPendingWish,
    latestFulfilledWish,
    filterCounts,
    greeting: fmt.greeting(state.serverTime),
    heroDate: fmt.heroDate(state.serverTime),
    togetherText: fmt.togetherLabel(state.couple.togetherDays),
    weekCells: heatmap.slice(-7),
    isDoneAll: tasks.length > 0 && tasks.every((task) => task.isDone),
    pendingCount: tasks.filter((task) => !task.isDone).length,
  };
}

function findTask(state, taskId) {
  return (state.tasks || []).concat(state.archivedTasks || []).find((task) => task.id === taskId);
}

module.exports = {
  decorateState,
  findTask,
};
