const api = require("../../utils/api");

Page({
  data: {
    loading: true,
    error: "",
    members: [],
    locked: false,
    busy: false,
  },

  onLoad() {
    this.load();
  },

  load() {
    this.setData({ loading: true, error: "" });
    api
      .bootstrap()
      .then((result) => {
        if (result.type === "ready") {
          wx.switchTab({ url: "/pages/home/home" });
          return;
        }
        this.setData({
          loading: false,
          members: (result.members || []).map((member) => ({
            ...member,
            letter: require("../../utils/format").avatarLetter(member.name),
          })),
          locked: Boolean(result.locked),
        });
      })
      .catch((error) => {
        this.setData({ loading: false, error: error.message || "小屋暂时没有回应" });
      });
  },

  choose(e) {
    if (this.data.busy) return;
    const memberId = e.currentTarget.dataset.id;
    const member = this.data.members.find((item) => item.id === memberId);
    if (!member) return;
    if (member.isBound) {
      wx.showToast({ title: "这个身份已经被绑定啦", icon: "none" });
      return;
    }
    wx.showModal({
      title: "确认你是",
      content: "你是" + member.name + "吗？绑定后这个微信就会成为「" + member.shortName + "」，以后不用再选。",
      confirmText: "是我",
      cancelText: "再想想",
      success: (res) => {
        if (!res.confirm) return;
        this.doBind(memberId);
      },
    });
  },

  doBind(memberId) {
    this.setData({ busy: true });
    wx.showLoading({ title: "正在认领身份", mask: true });
    api
      .bindMember(memberId)
      .then(() => {
        wx.hideLoading();
        wx.showToast({ title: "欢迎回到小屋", icon: "none" });
        setTimeout(() => {
          wx.switchTab({ url: "/pages/home/home" });
        }, 450);
      })
      .catch((error) => {
        wx.hideLoading();
        this.setData({ busy: false });
        api.toastError(error);
      });
  },

  retry() {
    this.load();
  },
});
