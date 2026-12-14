const api = require("../../utils/api");
const { fetchState } = require("../../utils/page");

Page({
  data: {
    loading: true,
    loadError: "",
    state: null,
    filter: "all",
    filters: [],
    filteredTasks: [],
    busyTaskId: "",
    ceremony: null,
    petals: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  },

  onShow() {
    this.refreshState({ silent: Boolean(this.data.state) });
  },

  onUnload() {
    if (this.ceremonyTimer) clearTimeout(this.ceremonyTimer);
    if (this.data.ceremony && wx.showTabBar) {
      wx.showTabBar({ animation: false });
    }
  },

  onHide() {
    if (this.data.ceremony) this.dismissCeremony();
  },

  onPullDownRefresh() {
    this.refreshState({ pullDown: true });
  },

  refreshState(options = {}) {
    return fetchState(this, options)
      .then((state) => {
        this.setData({ loadError: "" });
        this.applyFilter(state);
      })
      .catch(() => {});
  },

  applyFilter(state) {
    state = state || this.data.state;
    if (!state) return;
    const filter = this.data.filter;
    const scoped = state.tasks.filter((task) => {
      if (filter === "mine") return task.ownerId === state.me.id;
      if (filter === "partner") return task.ownerId === state.partner.id;
      return true;
    });
    const filteredTasks = scoped.slice().sort((a, b) => Number(a.isDone) - Number(b.isDone));
    const filters = [
      { key: "all", label: "全部", count: state.tasks.length },
      { key: "mine", label: state.me.shortName, count: state.filterCounts.mine },
      { key: "partner", label: state.partner.shortName, count: state.filterCounts.partner },
    ];
    this.setData({ filters, filteredTasks });
  },

  onFilter(e) {
    this.setData({ filter: e.currentTarget.dataset.key }, () => this.applyFilter());
  },

  onTaskCheck(e) {
    if (this.data.busyTaskId) return;
    const id = e.currentTarget.dataset.id;
    const task = this.data.state.tasks.find((item) => item.id === id);
    if (!task) return;
    if (task.isDone) {
      this.confirmUndo(task);
    } else {
      this.completeTask(task);
    }
  },

  completeTask(task) {
    this.setData({ busyTaskId: task.id });
    api
      .completeTask(task.id)
      .then(({ state, extra }) => {
        const nextState = require("../../utils/decorate").decorateState(state);
        this.setData({ state: nextState, busyTaskId: "" });
        this.applyFilter(nextState);
        const rewardType = (extra && extra.rewardType) || task.rewardType;
        const amount = (extra && extra.rewardAmount) || task.rewardAmount;
        const ownerId = (extra && extra.ownerId) || task.ownerId;
        const owner =
          nextState.me.id === ownerId ? nextState.me : nextState.partner;
        const ceremony = {
          title: "收下这份认真",
          task: task.title,
          reward:
            rewardType === "cards"
              ? "+" + amount + " 张许愿卡"
              : "+" + amount + " 枚许愿碎片",
          helper:
            ownerId === nextState.me.id
              ? "已经存进你的许愿存折"
              : "已经存进" + owner.name + "的许愿存折",
          tone: rewardType,
          seal: rewardType === "cards" ? "愿" : "光",
        };
        this.setData({ ceremony });
        if (wx.hideTabBar) wx.hideTabBar({ animation: true });
        if (wx.vibrateShort) wx.vibrateShort({ type: "light" });
        if (this.ceremonyTimer) clearTimeout(this.ceremonyTimer);
        this.ceremonyTimer = setTimeout(() => this.dismissCeremony(), 3000);
      })
      .catch((error) => {
        this.setData({ busyTaskId: "" });
        api.toastError(error);
      });
  },

  dismissCeremony() {
    if (this.ceremonyTimer) clearTimeout(this.ceremonyTimer);
    this.setData({ ceremony: null });
    if (wx.showTabBar) wx.showTabBar({ animation: true });
  },

  noop() {},

  confirmUndo(task) {
    wx.showModal({
      title: "撤销这次完成？",
      content:
        "「" +
        task.title +
        "」会回到待完成，奖励也会退回。已经不够退回的奖励不能撤销。",
      confirmText: "撤销",
      confirmColor: "#a8463f",
      cancelText: "留着",
      success: (res) => {
        if (!res.confirm) return;
        this.undoTask(task);
      },
    });
  },

  undoTask(task) {
    this.setData({ busyTaskId: task.id });
    api
      .undoCompletion(task.completionId)
      .then(({ state }) => {
        const nextState = require("../../utils/decorate").decorateState(state);
        this.setData({ state: nextState, busyTaskId: "" });
        this.applyFilter(nextState);
        wx.showToast({ title: "完成记录已撤销，奖励已退回", icon: "none" });
      })
      .catch((error) => {
        this.setData({ busyTaskId: "" });
        api.toastError(error);
      });
  },

  goWallet() {
    wx.switchTab({ url: "/pages/wallet/wallet" });
  },

  goWishes() {
    wx.switchTab({ url: "/pages/wishes/wishes" });
  },

  goTasks() {
    wx.navigateTo({ url: "/pages/tasks/tasks" });
  },

  addTask() {
    wx.navigateTo({ url: "/pages/task-edit/task-edit" });
  },

  retry() {
    this.refreshState();
  },
});
