function pad2(value) {
  return String(value).padStart(2, "0");
}

function parse(input) {
  return input instanceof Date ? input : new Date(input);
}

function dateKey(input = new Date()) {
  const date = parse(input);
  return date.getFullYear() + "-" + pad2(date.getMonth() + 1) + "-" + pad2(date.getDate());
}

function greeting(input = new Date()) {
  const hour = parse(input).getHours();
  if (hour < 5) return "夜深了";
  if (hour < 11) return "早上好";
  if (hour < 14) return "中午好";
  if (hour < 18) return "下午好";
  return "晚上好";
}

function weekday(input = new Date()) {
  return ["日", "一", "二", "三", "四", "五", "六"][parse(input).getDay()];
}

function monthDay(input = new Date()) {
  const date = parse(input);
  return date.getMonth() + 1 + "月" + date.getDate() + "日";
}

function heroDate(input = new Date()) {
  return monthDay(input) + " · 星期" + weekday(input);
}

function time(input) {
  const date = parse(input);
  return pad2(date.getHours()) + ":" + pad2(date.getMinutes());
}

function relativeDate(input) {
  const date = parse(input);
  const now = new Date();
  const today = dateKey(now);
  const key = dateKey(date);
  const yesterday = dateKey(new Date(now.getTime() - 86400000));
  if (key === today) return "今天 " + time(date);
  if (key === yesterday) return "昨天 " + time(date);
  if (date.getFullYear() === now.getFullYear()) {
    return date.getMonth() + 1 + "月" + date.getDate() + "日 星期" + weekday(date);
  }
  return date.getFullYear() + "年" + (date.getMonth() + 1) + "月" + date.getDate() + "日";
}

function simpleDate(input) {
  const date = parse(input);
  return date.getMonth() + 1 + "月" + date.getDate() + "日";
}

function calendarDay(input) {
  return String(parse(input).getDate());
}

function weekdayShort(key) {
  const date = new Date(key + "T12:00:00");
  return "星期" + weekday(date);
}

function cadenceLabel(cadence) {
  if (cadence === "daily") return "每天";
  if (cadence === "weekly") return "每周";
  return "一次";
}

function doneLabel(cadence) {
  if (cadence === "daily") return "今天已完成";
  if (cadence === "weekly") return "本周已完成";
  return "已经完成";
}

function rewardText(type, amount) {
  return type === "cards" ? "+" + amount + " 张许愿卡" : "+" + amount + " 枚碎片";
}

function wishStatusLabel(status) {
  if (status === "pending") return "待实现";
  if (status === "fulfilled") return "已实现";
  return "已收回";
}

function togetherLabel(days) {
  return days ? "在一起的第 " + days + " 天" : "今天也有一点想你";
}

function avatarLetter(name) {
  const clean = String(name || "").trim();
  if (/^[\u3400-\u9fff]+$/.test(clean)) {
    return clean.length >= 3 ? clean.slice(1, 2) : clean.slice(-1);
  }
  return clean.slice(0, 1).toUpperCase();
}

module.exports = {
  pad2,
  dateKey,
  greeting,
  weekday,
  monthDay,
  heroDate,
  time,
  relativeDate,
  simpleDate,
  calendarDay,
  weekdayShort,
  cadenceLabel,
  doneLabel,
  rewardText,
  wishStatusLabel,
  togetherLabel,
  avatarLetter,
};
