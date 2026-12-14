const api = require("../../utils/api");
const { fetchState } = require("../../utils/page");
const { decorateState } = require("../../utils/decorate");

Page({
  data: {
    loading: true,
    state: null,
    loadError: "",
    showArchived: false,
    busyId: "",
  },

  onShow() {
    this.refresh({ silent: Boolean(this.data.state) });
  },

  onPullDownRefresh() {
    this.refresh({ pullDown: true });
  },

  refresh(options = {}) {
    return fetchState(this, options)
      .then((state) => this.setData({ state, loadError: "" }))
      .catch(() => {});
  },

  toggleArchived() {
    this.setData({ showArchived: !this.data.showArchived });
  },

  addTask() {
    wx.navigateTo({ url: "/pages/task-edit/task-edit" });
  },

  editTask(e) {
    wx.navigateTo({ url: "/pages/task-edit/task-edit?taskId=" + e.currentTarget.dataset.id });
  },

  archiveTask(e) {
    if (this.data.busyId) return;
    const taskId = e.currentTarget.dataset.id;
    const task = this.data.state.tasks.find((item) => item.id === taskId);
    if (!task) return;
    wx.showModal({
      title: "把这个约定收起来？",
      content: "「" + task.title + "」会从今天的约定里消失，历史记录和奖励都会保留，之后随时可以恢复。",
      confirmText: "收起来",
      confirmColor: "#a8463f",
      success: (res) => {
        if (!res.confirm) return;
        this.run(api.archiveTask(taskId), "约定已经收好");
      },
    });
  },

  restoreTask(e) {
    if (this.data.busyId) return;
    this.run(api.restoreTask(e.currentTarget.dataset.id), "约定又回到了今天");
  },

  deleteTask(e) {
    if (this.data.busyId) return;
    const taskId = e.currentTarget.dataset.id;
    const task =
      this.data.state.tasks.find((item) => item.id === taskId) ||
      this.data.state.archivedTasks.find((item) => item.id === taskId);
    if (!task) return;
    wx.showModal({
      title: "永久删除这个约定？",
      content:
        "「" +
        task.title +
        "」删除后无法恢复。已经获得的许愿卡、碎片和时光记录会保留。",
      confirmText: "永久删除",
      confirmColor: "#a8463f",
      cancelText: "再想想",
      success: (res) => {
        if (!res.confirm) return;
        this.run(api.deleteTask(taskId), "约定已经永久删除");
      },
    });
  },

  run(promise, text) {
    this.setData({ busyId: "working" });
    wx.showLoading({ title: "正在整理", mask: true });
    promise
      .then(({ state }) => {
        wx.hideLoading();
        this.setData({ busyId: "", state: decorateState(state) });
        wx.showToast({ title: text, icon: "none" });
      })
      .catch((error) => {
        wx.hideLoading();
        this.setData({ busyId: "" });
        api.toastError(error);
      });
  },

  goHome() {
    wx.switchTab({ url: "/pages/home/home" });
  },
});
