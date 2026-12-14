const api = require("../../utils/api");
const { fetchState } = require("../../utils/page");
const { decorateState } = require("../../utils/decorate");

Page({
  data: {
    loading: true,
    loadError: "",
    state: null,
    formNames: { zhiru: "", shihan: "" },
    anniversary: "",
    maxDate: "",
    threshold: 10,
    possibleCards: 0,
    presets: [5, 10, 20],
    profileBusy: false,
    ruleBusy: false,
    resetBusy: false,
    profileError: "",
    ruleError: "",
  },

  onShow() {
    this.refresh({ silent: Boolean(this.data.state) });
  },

  onPullDownRefresh() {
    this.refresh({ pullDown: true });
  },

  refresh(options = {}) {
    return fetchState(this, options)
      .then((state) => this.applyState(state))
      .catch(() => {});
  },

  applyState(state) {
    state = state || this.data.state;
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    this.setData({
      state,
      formNames: {
        zhiru: state.me.id === "zhiru" ? state.me.name : state.partner.name,
        shihan: state.me.id === "shihan" ? state.me.name : state.partner.name,
      },
      anniversary: state.couple.anniversary || "",
      maxDate: now.getFullYear() + "-" + month + "-" + day,
      threshold: state.couple.fragmentsPerCard,
      possibleCards: Math.floor(
        state.wallets.me.fragments / Math.max(1, state.couple.fragmentsPerCard),
      ),
      loadError: "",
    });
  },

  onNameInput(e) {
    const id = e.currentTarget.dataset.id;
    const key = "formNames." + id;
    this.setData({ [key]: e.detail.value, profileError: "" });
  },

  onDateChange(e) {
    this.setData({ anniversary: e.detail.value, profileError: "" });
  },

  clearAnniversary() {
    this.setData({ anniversary: "", profileError: "" });
  },

  saveProfile() {
    if (this.data.profileBusy) return;
    const names = {
      zhiru: (this.data.formNames.zhiru || "").trim(),
      shihan: (this.data.formNames.shihan || "").trim(),
    };
    if (!names.zhiru || !names.shihan) {
      this.setData({ profileError: "两个人的名字都不能留空" });
      return;
    }
    this.setData({ profileBusy: true, profileError: "" });
    api
      .updateSettings({ names, anniversary: this.data.anniversary })
      .then(({ state }) => {
        const next = decorateState(state);
        this.setData({ profileBusy: false });
        this.applyState(next);
        wx.showToast({ title: "小屋资料已经更新", icon: "none" });
      })
      .catch((error) => {
        this.setData({ profileBusy: false, profileError: error.message });
      });
  },

  updateThreshold(next) {
    this.setData({
      threshold: next,
      possibleCards: Math.floor(
        (this.data.state ? this.data.state.wallets.me.fragments : 0) / Math.max(1, next),
      ),
      ruleError: "",
    });
  },

  stepThreshold(e) {
    const delta = Number(e.currentTarget.dataset.delta);
    this.updateThreshold(Math.max(2, Math.min(100, this.data.threshold + delta)));
  },

  setThresholdPreset(e) {
    this.updateThreshold(Number(e.currentTarget.dataset.value));
  },

  saveRule() {
    if (this.data.ruleBusy) return;
    if (this.data.threshold < 2 || this.data.threshold > 100) {
      this.setData({ ruleError: "碎片数量需要在 2 到 100 之间" });
      return;
    }
    this.setData({ ruleBusy: true, ruleError: "" });
    api
      .updateSettings({ fragmentsPerCard: this.data.threshold })
      .then(({ state }) => {
        const next = decorateState(state);
        this.setData({ ruleBusy: false });
        this.applyState(next);
        wx.showToast({ title: "合成规则已经更新", icon: "none" });
      })
      .catch((error) => {
        this.setData({ ruleBusy: false, ruleError: error.message });
      });
  },

  resetTrial() {
    if (this.data.resetBusy) return;
    wx.showModal({
      title: "重置所有试用数据？",
      content:
        "许愿卡、许愿碎片、愿望和完成记录都会清空；约定会恢复成新的一版初始任务。微信身份绑定会保留。",
      confirmText: "确认重置",
      confirmColor: "#a8463f",
      cancelText: "先不重置",
      success: (res) => {
        if (!res.confirm) return;
        this.setData({ resetBusy: true });
        wx.showLoading({ title: "正在收拾小屋", mask: true });
        api
          .resetTrial()
          .then(({ state }) => {
            wx.hideLoading();
            const next = decorateState(state);
            this.setData({ resetBusy: false });
            this.applyState(next);
            wx.showToast({ title: "试用数据已经重置", icon: "none" });
            setTimeout(() => wx.switchTab({ url: "/pages/home/home" }), 800);
          })
          .catch((error) => {
            wx.hideLoading();
            this.setData({ resetBusy: false });
            api.toastError(error);
          });
      },
    });
  },

  goTasks() {
    wx.navigateTo({ url: "/pages/tasks/tasks" });
  },

  goMemories() {
    wx.switchTab({ url: "/pages/memories/memories" });
  },

  goWishes() {
    wx.switchTab({ url: "/pages/wishes/wishes" });
  },

  retry() {
    this.refresh();
  },
});
