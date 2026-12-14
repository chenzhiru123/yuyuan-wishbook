const config = require("./config");

App({
  globalData: {
    envId: config.envId,
    state: null,
    cloudReady: false,
  },

  onLaunch() {
    if (!wx.cloud) {
      wx.showModal({
        title: "微信版本有点旧",
        content: "请把微信更新到较新版本，再打开予愿。",
        showCancel: false,
      });
      return;
    }
    wx.cloud.init({
      env: config.envId,
      traceUser: true,
    });
    this.globalData.cloudReady = true;
  },
});
