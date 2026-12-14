const api = require("../../utils/api");

const SUGGESTIONS = [
  "周末陪我去一次海边",
  "给我写一封手写信",
  "一起做一顿晚饭",
  "无条件夸我三句话",
  "陪我去逛很久的超市",
];

Page({
  data: {
    loading: true,
    content: "",
    suggestions: SUGGESTIONS,
    me: null,
    partner: null,
    cards: 0,
    busy: false,
    error: "",
  },

  onLoad() {
    wx.showLoading({ title: "正在打开存折", mask: true });
    api
      .getState()
      .then((raw) => {
        wx.hideLoading();
        const fmt = require("../../utils/format");
        const me = {
          ...raw.me,
          letter: fmt.avatarLetter(raw.me.name),
        };
        const partner = {
          ...raw.partner,
          letter: fmt.avatarLetter(raw.partner.name),
        };
        this.setData({ loading: false, me, partner, cards: raw.wallets.me.cards });
        if (raw.wallets.me.cards < 1) {
          wx.showModal({
            title: "还没有许愿卡",
            content: "先去完成一个约定，攒到第一张许愿卡吧。",
            showCancel: false,
            success: () => wx.navigateBack(),
          });
        }
      })
      .catch((error) => {
        wx.hideLoading();
        this.setData({ loading: false, error: error.message });
        api.toastError(error);
      });
  },

  onInput(e) {
    this.setData({ content: e.detail.value, error: "" });
  },

  useSuggestion(e) {
    this.setData({ content: e.currentTarget.dataset.value, error: "" });
  },

  submit() {
    if (this.data.busy) return;
    const content = this.data.content.trim();
    if (!content) {
      this.setData({ error: "先写下想要被实现的愿望吧" });
      return;
    }
    if (this.data.cards < 1) {
      this.setData({ error: "存折里还没有许愿卡" });
      return;
    }
    this.setData({ busy: true, error: "" });
    wx.showLoading({ title: "正在寄出愿望", mask: true });
    api
      .createWish(content)
      .then(() => {
        wx.hideLoading();
        wx.showToast({ title: "愿望已经寄出，许愿卡 -1", icon: "none" });
        setTimeout(() => wx.navigateBack(), 500);
      })
      .catch((error) => {
        wx.hideLoading();
        this.setData({ busy: false, error: error.message });
      });
  },
});
