const api = require("./api");
const { decorateState } = require("./decorate");

function fetchState(page, options = {}) {
  const { pullDown = false, silent = false } = options;
  if (!silent && !page.data.state) page.setData({ loading: true });
  return api
    .getState()
    .then((raw) => {
      const state = decorateState(raw);
      page.setData({ state, loading: false, loadError: "" });
      return state;
    })
    .catch((error) => {
      page.setData({ loading: false, loadError: error.message || "小屋暂时没有回应" });
      if (error.code === "NOT_BOUND" || error.code === "NO_OPENID") {
        wx.redirectTo({ url: "/pages/onboard/onboard" });
      } else {
        api.toastError(error);
      }
      throw error;
    })
    .finally(() => {
      if (pullDown) wx.stopPullDownRefresh();
    });
}

function taskOwner(state, ownerId) {
  if (!state) return null;
  if (state.me.id === ownerId) return state.me;
  if (state.partner && state.partner.id === ownerId) return state.partner;
  return null;
}

function showSuccess(title) {
  wx.showToast({ title, icon: "none", duration: 2000 });
}

module.exports = {
  fetchState,
  taskOwner,
  showSuccess,
};
