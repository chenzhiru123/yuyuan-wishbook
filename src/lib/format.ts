import type { Cadence, Member, WishStatus } from "../types";

export const APP_TZ = "Asia/Shanghai";

const fullDateFormatter = new Intl.DateTimeFormat("zh-CN", {
  timeZone: APP_TZ,
  year: "numeric",
  month: "long",
  day: "numeric",
  weekday: "long",
});

const heroDateFormatter = new Intl.DateTimeFormat("zh-CN", {
  timeZone: APP_TZ,
  month: "long",
  day: "numeric",
  weekday: "long",
});

const englishDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: APP_TZ,
  month: "short",
  day: "2-digit",
  weekday: "long",
});

const timeFormatter = new Intl.DateTimeFormat("zh-CN", {
  timeZone: APP_TZ,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const shortDateFormatter = new Intl.DateTimeFormat("zh-CN", {
  timeZone: APP_TZ,
  month: "long",
  day: "numeric",
});

const numericMonthDayFormatter = new Intl.DateTimeFormat("zh-CN", {
  timeZone: APP_TZ,
  month: "2-digit",
  day: "2-digit",
});

export function parseDate(input: string | Date): Date {
  return input instanceof Date ? input : new Date(input);
}

export function formatFullDate(input: string | Date = new Date()): string {
  return fullDateFormatter.format(parseDate(input));
}

export function formatHeroDate(input: string | Date = new Date()): string {
  const parts = heroDateFormatter.formatToParts(parseDate(input));
  const month = parts.find((part) => part.type === "month")?.value || "";
  const day = parts.find((part) => part.type === "day")?.value || "";
  const weekday = parts.find((part) => part.type === "weekday")?.value || "";
  return `${month}月${day}日 · ${weekday}`;
}

export function formatEyebrowDate(input: string | Date = new Date()): string {
  return englishDateFormatter.format(parseDate(input)).toUpperCase();
}

export function formatTime(input: string | Date): string {
  return timeFormatter.format(parseDate(input));
}

export function formatShortDate(input: string | Date): string {
  return shortDateFormatter.format(parseDate(input));
}

export function formatNumericMonthDay(input: string | Date): string {
  return numericMonthDayFormatter.format(parseDate(input)).replace("/", " / ");
}

export function dateKeyNow(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function greetingNow(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TZ,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const hour = Number(parts.find((part) => part.type === "hour")?.value || 0);
  if (hour < 5) return "夜深了";
  if (hour < 11) return "早上好";
  if (hour < 14) return "中午好";
  if (hour < 18) return "下午好";
  return "晚上好";
}

export function relativeDate(input: string | Date): string {
  const date = parseDate(input);
  const time = formatTime(date);
  const key = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  const today = dateKeyNow();
  const yesterday = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(Date.now() - 86400000));
  if (key === today) return `今天 ${time}`;
  if (key === yesterday) return `昨天 ${time}`;
  const sameYear =
    new Intl.DateTimeFormat("en-CA", { timeZone: APP_TZ, year: "numeric" }).format(date) ===
    new Intl.DateTimeFormat("en-CA", { timeZone: APP_TZ, year: "numeric" }).format(new Date());
  if (sameYear) {
    return new Intl.DateTimeFormat("zh-CN", {
      timeZone: APP_TZ,
      month: "long",
      day: "numeric",
      weekday: "short",
    }).format(date);
  }
  return formatFullDate(date);
}

export function calendarDay(input: string | Date): string {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: APP_TZ,
    day: "numeric",
  }).format(parseDate(input));
}

export function cadenceLabel(cadence: Cadence): string {
  if (cadence === "daily") return "每天";
  if (cadence === "weekly") return "每周";
  return "一次";
}

export function cadenceDoneLabel(cadence: Cadence): string {
  if (cadence === "daily") return "今天已完成";
  if (cadence === "weekly") return "本周已完成";
  return "已经完成";
}

export function wishStatusLabel(status: WishStatus): string {
  if (status === "pending") return "待实现";
  if (status === "fulfilled") return "已实现";
  return "已收回";
}

export function avatarLetter(member: Member): string {
  return member.shortName.slice(0, 1) || member.name.slice(0, 1);
}

export function rewardText(rewardType: "cards" | "fragments", amount: number): string {
  return rewardType === "cards" ? `${amount} 张许愿卡` : `${amount} 枚碎片`;
}

export function pluralItems(count: number, one: string, many = one): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function weekdayLabel(dateKey: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "UTC",
    weekday: "short",
  }).format(new Date(`${dateKey}T12:00:00Z`));
}

export function monthDayFromKey(dateKey: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "UTC",
    month: "long",
    day: "numeric",
  }).format(new Date(`${dateKey}T12:00:00Z`));
}

export function shortMonthLabel(dateKey: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "UTC",
    month: "numeric",
  }).format(new Date(`${dateKey}T12:00:00Z`));
}

export function daysTogetherLabel(days: number | null): string | null {
  if (!days) return null;
  return `在一起的第 ${days} 天`;
}
