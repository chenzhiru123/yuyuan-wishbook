export type Member = {
  id: string;
  name: string;
  shortName: string;
  color: string;
  accent: string;
  soft: string;
  emoji: string;
  roleLabel: string;
};

export type Cadence = "daily" | "weekly" | "once";
export type RewardType = "cards" | "fragments";
export type WishStatus = "pending" | "fulfilled" | "withdrawn";

export type Task = {
  id: string;
  title: string;
  note: string;
  ownerId: string;
  cadence: Cadence;
  rewardType: RewardType;
  rewardAmount: number;
  icon: string;
  createdBy: string;
  createdAt: string;
  sortOrder: number;
  archivedAt: string | null;
  completed: boolean;
  completionId: string | null;
  completedAt: string | null;
  completedById: string | null;
  completedForId: string;
  periodKey: string;
};

export type Wallet = {
  cards: number;
  fragments: number;
  fragmentsPerCard: number;
  progress: number;
  untilNextCard: number;
};

export type LedgerEntry = {
  id: string;
  memberId: string;
  type: string;
  createdAt: string;
  cardDelta: number;
  fragmentDelta: number;
  label: string;
  taskTitle?: string;
  wishContent?: string;
  actorId?: string;
  meta?: Record<string, unknown>;
};

export type Wish = {
  id: string;
  wisherId: string;
  recipientId: string;
  content: string;
  status: WishStatus;
  createdAt: string;
  fulfilledAt: string | null;
  fulfillNote: string;
  withdrawnAt: string | null;
  wisher: Member;
  recipient: Member;
  canFulfill: boolean;
  canWithdraw: boolean;
};

export type ActivityItem = {
  id: string;
  type: string;
  actorId?: string;
  actorName: string;
  memberId?: string;
  createdAt: string;
  dateKey: string;
  text: string;
  detail?: string;
  cardDelta: number;
  fragmentDelta: number;
};

export type MemberStats = {
  totalCompleted: number;
  currentStreak: number;
  bestStreak: number;
  monthCompleted: number;
  cardsEarned: number;
  fragmentsEarned: number;
  wishesMade: number;
  wishesFulfilled: number;
  completedToday: number;
};

export type HeatCell = {
  date: string;
  count: number;
  mine: number;
};

export type AppState = {
  serverTime: string;
  timezone: string;
  version: number;
  me: Member;
  partner: Member | null;
  couple: {
    createdAt: string;
    anniversary: string;
    togetherDays: number | null;
    fragmentsPerCard: number;
    names: string[];
  };
  tasks: Task[];
  archivedTasks: Task[];
  myTasks: Task[];
  partnerTasks: Task[];
  wallets: {
    me: Wallet;
    partner: Wallet | null;
  };
  wishes: Wish[];
  ledger: LedgerEntry[];
  stats: {
    members: Record<string, MemberStats>;
    me: MemberStats;
    partner: MemberStats | null;
    couple: {
      totalCompleted: number;
      totalWishes: number;
      pendingWishes: number;
      fulfilledWishes: number;
      activeTasks: number;
      todayMine: number;
      todayPartner: number;
    };
    heatmap: HeatCell[];
    achievements: {
      firstStamp: boolean;
      wishComeTrue: boolean;
      sevenDay: boolean;
      firstCombine: boolean;
    };
  };
  activity: ActivityItem[];
  today: {
    date: string;
    week: string;
    mineCompleted: number;
    partnerCompleted: number;
  };
};

export type LoginInfo = {
  appName: string;
  englishName: string;
  timezone: string;
  members: Member[];
  initializedAt: string;
};

export type Celebration = {
  id: number;
  title: string;
  subtitle?: string;
  rewardLabel?: string;
  helper?: string;
  tone: "card" | "fragment" | "combine" | "wish";
};
