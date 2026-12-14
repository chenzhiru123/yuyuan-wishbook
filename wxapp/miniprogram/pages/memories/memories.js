const { fetchState } = require("../../utils/page");

function formatDateKey(key) {
  if (!key) return "";
  const [year, month, day] = key.split("-");
  return year + "年" + Number(month) + "月" + Number(day) + "日";
}

Page({
  data: {
    loading: true,
    state: null,
    loadError: "",
    achievements: [],
    unlockedCount: 0,
    anniversaryText: "",
    bestStreak: 0,
    heatStart: "",
    heatEnd: "",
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
    const unlocked = state.achievements;
    const achievements = [
      { key: "firstStamp", title: "第一枚印章", desc: "完成第一个认真写下的约定", icon: "✓", unlocked: unlocked.firstStamp },
      { key: "firstCombine", title: "第一张合成卡", desc: "把零散的碎片拼成一张许愿卡", icon: "✦", unlocked: unlocked.firstCombine },
      { key: "wishComeTrue", title: "愿望成真", desc: "看着第一个愿望被亲手实现", icon: "♡", unlocked: unlocked.wishComeTrue },
      { key: "sevenDay", title: "七日之约", desc: "连续七天，都没有忘记认真生活", icon: "☼", unlocked: unlocked.sevenDay },
    ];
    const bestStreak = Math.max(
      state.stats.me.bestStreak,
      state.stats.partner ? state.stats.partner.bestStreak : 0,
    );
    this.setData({
      state,
      achievements,
      unlockedCount: achievements.filter((item) => item.unlocked).length,
      anniversaryText: formatDateKey(state.couple.anniversary),
      bestStreak,
      heatStart: state.heatmap.length ? state.heatmap[0].date : "",
      heatEnd: state.heatmap.length ? state.heatmap[state.heatmap.length - 1].date : "",
      loadError: "",
    });
  },

  retry() {
    this.refresh();
  },
});
