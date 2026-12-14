const api = require("../../utils/api");
const { fetchState } = require("../../utils/page");
const { decorateState } = require("../../utils/decorate");

Page({
  data: {
    loading: true,
    loadError: "",
    state: null,
    filter: "all",
    filteredWishes: [],
    filters: [],
    busy: false,
    hasCards: false,
    emptyTitle: "",
    emptyCopy: "",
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
    const counts = {
      all: state.wishes.length,
      pending: state.wishes.filter((wish) => wish.status === "pending").length,
      fulfilled: state.wishes.filter((wish) => wish.status === "fulfilled").length,
      withdrawn: state.wishes.filter((wish) => wish.status === "withdrawn").length,
    };
    const filter = this.data.filter;
    const filteredWishes = state.wishes
      .filter((wish) => filter === "all" || wish.status === filter)
      .sort((a, b) => {
        if (a.status === "pending" && b.status !== "pending") return -1;
        if (a.status !== "pending" && b.status === "pending") return 1;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
    const filters = [
      { key: "all", label: "全部", count: counts.all },
      { key: "pending", label: "待实现", count: counts.pending },
      { key: "fulfilled", label: "已实现", count: counts.fulfilled },
      { key: "withdrawn", label: "已收回", count: counts.withdrawn },
    ];
    const hasCards = state.wallets.me.cards > 0;
    const emptyTitle =
      filter === "all"
        ? "信箱里还空空的"
        : filter === "pending"
          ? "没有正在等待的愿望"
          : filter === "fulfilled"
            ? "还没有被实现的愿望"
            : "没有收回的愿望";
    this.setData({
      state,
      filter,
      filteredWishes,
      filters,
      hasCards,
      emptyTitle,
      emptyCopy: hasCards
        ? "你还有许愿卡，可以把一个期待寄给对方。"
        : "先完成一件小事，让第一张许愿卡发生。",
      loadError: "",
    });
  },

  onFilter(e) {
    this.setData({ filter: e.currentTarget.dataset.key }, () => this.applyState());
  },

  createWish() {
    if (!this.data.state || this.data.state.wallets.me.cards < 1) {
      wx.showToast({ title: "存折里还没有许愿卡", icon: "none" });
      wx.switchTab({ url: "/pages/wallet/wallet" });
      return;
    }
    wx.navigateTo({ url: "/pages/wish-edit/wish-edit" });
  },

  fulfill(e) {
    if (this.data.busy) return;
    const wishId = e.currentTarget.dataset.id;
    const wish = this.data.state.wishes.find((item) => item.id === wishId);
    if (!wish) return;
    wx.showModal({
      title: "去实现这个愿望",
      content: wish.content,
      editable: true,
      placeholderText: "留一句兑现时想说的话（选填）",
      confirmText: "我兑现啦",
      cancelText: "还没有",
      confirmColor: "#b85246",
      success: (res) => {
        if (!res.confirm) return;
        this.runAction(api.fulfillWish(wishId, (res.content || "").trim()), "愿望成真啦");
      },
    });
  },

  withdraw(e) {
    if (this.data.busy) return;
    const wishId = e.currentTarget.dataset.id;
    const wish = this.data.state.wishes.find((item) => item.id === wishId);
    if (!wish) return;
    wx.showModal({
      title: "收回这个愿望？",
      content: "许愿卡会退回你的存折，愿望会变成“已收回”。",
      confirmText: "收回",
      confirmColor: "#a8463f",
      success: (res) => {
        if (!res.confirm) return;
        this.runAction(api.withdrawWish(wishId), "愿望收回了，卡片已经退回");
      },
    });
  },

  runAction(promise, successText) {
    this.setData({ busy: true });
    wx.showLoading({ title: "正在收好", mask: true });
    promise
      .then(({ state }) => {
        wx.hideLoading();
        const next = decorateState(state);
        this.setData({ busy: false });
        this.applyState(next);
        wx.showToast({ title: successText, icon: "none" });
      })
      .catch((error) => {
        wx.hideLoading();
        this.setData({ busy: false });
        api.toastError(error);
      });
  },

  goWallet() {
    wx.switchTab({ url: "/pages/wallet/wallet" });
  },

  retry() {
    this.refresh();
  },
});
