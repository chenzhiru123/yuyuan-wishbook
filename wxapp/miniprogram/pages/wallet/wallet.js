const api = require("../../utils/api");
const { fetchState } = require("../../utils/page");
const { decorateState } = require("../../utils/decorate");

Page({
  data: {
    loading: true,
    loadError: "",
    state: null,
    canCombine: false,
    missing: 0,
    percent: 0,
    cells: [],
    showCells: true,
    hasCards: false,
    wishLabel: "还没有许愿卡",
    wishHint: "",
    combineLabel: "",
    busy: false,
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
    const threshold = state.couple.fragmentsPerCard;
    const wallet = state.wallets.me;
    const canCombine = wallet.fragments >= threshold;
    const cells = Array.from({ length: Math.min(20, threshold) }, (_, index) => ({
      index,
      filled: index < Math.min(wallet.fragments, threshold),
    }));
    this.setData({
      state,
      canCombine,
      missing: Math.max(0, threshold - wallet.fragments),
      percent: wallet.progressPercent,
      cells,
      showCells: threshold <= 20,
      hasCards: wallet.cards > 0,
      wishLabel: wallet.cards > 0 ? "写下一个愿望" : "还没有许愿卡",
      wishHint:
        wallet.cards > 0
          ? "还可以许 " + wallet.cards + " 个愿望"
          : "第一张卡，从完成约定开始",
      combineLabel: canCombine
        ? "✧ 合成一张许愿卡"
        : "还差 " + Math.max(0, threshold - wallet.fragments) + " 枚碎片",
      loadError: "",
    });
  },

  openWish() {
    if (this.data.state.wallets.me.cards < 1) {
      wx.showToast({ title: "先完成一个约定，攒到第一张许愿卡吧", icon: "none" });
      return;
    }
    wx.navigateTo({ url: "/pages/wish-edit/wish-edit" });
  },

  combine() {
    if (!this.data.canCombine || this.data.busy) return;
    const threshold = this.data.state.couple.fragmentsPerCard;
    wx.showModal({
      title: "把碎片拼成许愿卡？",
      content: "会用掉 " + threshold + " 枚许愿碎片，换 1 张许愿卡。",
      confirmText: "开始合成",
      confirmColor: "#b85246",
      success: (res) => {
        if (!res.confirm) return;
        this.setData({ busy: true });
        wx.showLoading({ title: "正在拼合", mask: true });
        api
          .combine()
          .then(({ state }) => {
            wx.hideLoading();
            const next = decorateState(state);
            this.applyState(next);
            this.setData({ busy: false });
            wx.showToast({ title: "拼成一张许愿卡啦", icon: "none" });
          })
          .catch((error) => {
            wx.hideLoading();
            this.setData({ busy: false });
            api.toastError(error);
          });
      },
    });
  },

  goWishes() {
    wx.switchTab({ url: "/pages/wishes/wishes" });
  },

  goHome() {
    wx.switchTab({ url: "/pages/home/home" });
  },

  retry() {
    this.refresh();
  },
});
