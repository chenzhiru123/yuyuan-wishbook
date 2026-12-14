const api = require("../../utils/api");
const { decorateState } = require("../../utils/decorate");

const ICONS = ["🏃", "✉️", "📚", "🚆", "💌", "🌙", "🍳", "🎁", "🌷", "☀️", "💪", "🎬", "🍰", "🎵", "🧹", "🌊", "🧠", "📷", "☕", "⭐"];
const CADENCES = [
  { value: "daily", label: "每天", hint: "天天都能盖一次章" },
  { value: "weekly", label: "每周", hint: "每周重新开始" },
  { value: "once", label: "仅一次", hint: "只珍藏这一回" },
];

Page({
  data: {
    loading: true,
    isEdit: false,
    taskId: "",
    form: {
      title: "",
      note: "",
      ownerId: "zhiru",
      cadence: "once",
      rewardType: "cards",
      rewardAmount: 1,
      icon: "💌",
    },
    members: [],
    icons: ICONS,
    cadences: CADENCES,
    ownerName: "",
    busy: false,
    error: "",
  },

  onLoad(options) {
    this.taskId = options.taskId || "";
    this.load();
  },

  load() {
    wx.showLoading({ title: "正在打开", mask: true });
    api
      .getState()
      .then((raw) => {
        wx.hideLoading();
        const state = decorateState(raw);
        const task = this.taskId
          ? state.tasks.concat(state.archivedTasks).find((item) => item.id === this.taskId)
          : null;
        if (this.taskId && !task) {
          wx.showModal({
            title: "没有找到这个约定",
            content: "它可能已经被删除了。",
            showCancel: false,
            success: () => wx.navigateBack(),
          });
          return;
        }
        const me = state.me;
        const partner = state.partner;
        const members = [me, partner];
        const form = task
          ? {
              title: task.title,
              note: task.note || "",
              ownerId: task.ownerId,
              cadence: task.cadence,
              rewardType: task.rewardType,
              rewardAmount: task.rewardAmount,
              icon: task.icon,
            }
          : {
              title: "",
              note: "",
              ownerId: me.id,
              cadence: "once",
              rewardType: "cards",
              rewardAmount: 1,
              icon: "💌",
            };
        this.setData({
          loading: false,
          isEdit: Boolean(task),
          taskId: task ? task.id : "",
          form,
          members,
          ownerName: members.find((item) => item.id === form.ownerId)?.name || "",
        });
        wx.setNavigationBarTitle({ title: task ? "修改约定" : "写下约定" });
      })
      .catch((error) => {
        wx.hideLoading();
        this.setData({ loading: false, error: error.message });
        if (error.code === "NOT_BOUND") {
          wx.redirectTo({ url: "/pages/onboard/onboard" });
        } else {
          api.toastError(error);
        }
      });
  },

  onInput(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ ["form." + field]: e.detail.value, error: "" });
  },

  setOwner(e) {
    const ownerId = e.currentTarget.dataset.id;
    const owner = this.data.members.find((item) => item.id === ownerId);
    this.setData({
      "form.ownerId": ownerId,
      ownerName: owner ? owner.name : "",
      error: "",
    });
  },

  setCadence(e) {
    this.setData({ "form.cadence": e.currentTarget.dataset.value, error: "" });
  },

  setRewardType(e) {
    this.setData({ "form.rewardType": e.currentTarget.dataset.value, error: "" });
  },

  setIcon(e) {
    this.setData({ "form.icon": e.currentTarget.dataset.value, error: "" });
  },

  stepAmount(e) {
    const delta = Number(e.currentTarget.dataset.delta);
    const next = Math.max(1, Math.min(99, Number(this.data.form.rewardAmount) + delta));
    this.setData({ "form.rewardAmount": next, error: "" });
  },

  save() {
    if (this.data.busy) return;
    const form = this.data.form;
    if (!form.title.trim()) {
      this.setData({ error: "先给这个约定起一个名字吧" });
      return;
    }
    this.setData({ busy: true, error: "" });
    const payload = {
      title: form.title.trim(),
      note: form.note.trim(),
      ownerId: form.ownerId,
      cadence: form.cadence,
      rewardType: form.rewardType,
      rewardAmount: Number(form.rewardAmount),
      icon: form.icon,
    };
    if (this.data.isEdit) payload.taskId = this.data.taskId;
    const promise = this.data.isEdit
      ? api.updateTask(payload)
      : api.createTask(payload);
    wx.showLoading({ title: "正在写下", mask: true });
    promise
      .then(() => {
        wx.hideLoading();
        wx.showToast({ title: this.data.isEdit ? "约定已经改好" : "新的约定已经写下", icon: "none" });
        setTimeout(() => wx.navigateBack(), 500);
      })
      .catch((error) => {
        wx.hideLoading();
        this.setData({ busy: false, error: error.message });
      });
  },
});
