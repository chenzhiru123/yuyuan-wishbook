import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ApiError, api } from "./api";
import type { AppState, Celebration, LoginInfo } from "./types";
import { CelebrationOverlay, ToastViewport } from "./components/Overlays";

export type ToastKind = "success" | "info" | "error" | "remote";

export type ToastItem = {
  id: number;
  message: string;
  kind: ToastKind;
};

export type ConnectionState = "connecting" | "live" | "offline";
export type SessionStatus = "loading" | "guest" | "auth" | "error";

type SessionContextValue = {
  status: SessionStatus;
  state: AppState | null;
  loginInfo: LoginInfo | null;
  loadingError: string | null;
  connection: ConnectionState;
  syncing: boolean;
  toasts: ToastItem[];
  celebration: Celebration | null;
  login: (memberId: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<AppState | null>;
  mutate: (action: () => Promise<AppState>) => Promise<AppState>;
  notify: (message: string, kind?: ToastKind) => void;
  dismissToast: (id: number) => void;
  celebrate: (celebration: Omit<Celebration, "id">) => void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

type SseEvent = {
  type?: string;
  version?: number;
  actorId?: string;
  message?: string;
  [key: string]: unknown;
};

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [state, setState] = useState<AppState | null>(null);
  const [loginInfo, setLoginInfo] = useState<LoginInfo | null>(null);
  const [loadingError, setLoadingError] = useState<string | null>(null);
  const [connection, setConnection] = useState<ConnectionState>("connecting");
  const [syncing, setSyncing] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const stateRef = useRef<AppState | null>(null);
  const toastId = useRef(0);
  const celebrationTimer = useRef<number | null>(null);
  const toastTimers = useRef<Map<number, number>>(new Map());
  const refreshInFlight = useRef<Promise<AppState | null> | null>(null);

  const acceptState = useCallback((next: AppState) => {
    if (stateRef.current && next.version < stateRef.current.version) return;
    stateRef.current = next;
    setState(next);
  }, []);

  const notify = useCallback((message: string, kind: ToastKind = "info") => {
    const id = toastId.current + 1;
    toastId.current = id;
    setToasts((current) => [...current.slice(-2), { id, message, kind }]);
    const timeout = window.setTimeout(
      () => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
        toastTimers.current.delete(id);
      },
      kind === "error" ? 6200 : 4200,
    );
    toastTimers.current.set(id, timeout);
  }, []);

  const dismissToast = useCallback((id: number) => {
    const timer = toastTimers.current.get(id);
    if (timer) window.clearTimeout(timer);
    toastTimers.current.delete(id);
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const celebrate = useCallback((next: Omit<Celebration, "id">) => {
    if (celebrationTimer.current) window.clearTimeout(celebrationTimer.current);
    setCelebration({ ...next, id: Date.now() });
    celebrationTimer.current = window.setTimeout(() => setCelebration(null), 2700);
  }, []);

  useEffect(() => {
    let active = true;
    async function boot() {
      setStatus("loading");
      setLoadingError(null);
      const [infoResult, stateResult] = await Promise.allSettled([api.loginInfo(), api.state()]);
      if (!active) return;
      if (infoResult.status === "fulfilled") {
        setLoginInfo(infoResult.value);
      }
      if (stateResult.status === "fulfilled") {
        acceptState(stateResult.value);
        setStatus("auth");
        return;
      }
      if (stateResult.reason instanceof ApiError && stateResult.reason.status === 401) {
        if (infoResult.status === "rejected") {
          setLoadingError(
            infoResult.reason instanceof ApiError
              ? infoResult.reason.message
              : "小屋暂时没有回应，请稍后再试",
          );
          setStatus("error");
        } else {
          setStatus("guest");
        }
        return;
      }
      setLoadingError(
        stateResult.reason instanceof ApiError
          ? stateResult.reason.message
          : "小屋暂时没有回应，请稍后再试",
      );
      setStatus("error");
    }
    void boot();
    return () => {
      active = false;
    };
  }, [acceptState]);

  const leaveToLogin = useCallback(() => {
    stateRef.current = null;
    setState(null);
    setStatus("guest");
    setConnection("connecting");
  }, []);

  const refresh = useCallback(async (): Promise<AppState | null> => {
    if (refreshInFlight.current) return refreshInFlight.current;
    setSyncing(true);
    const promise = api
      .state()
      .then((next) => {
        acceptState(next);
        setConnection("live");
        return next;
      })
      .catch((error) => {
        if (error instanceof ApiError && error.status === 401) {
          leaveToLogin();
          return null;
        }
        setConnection("offline");
        throw error;
      })
      .finally(() => {
        setSyncing(false);
        refreshInFlight.current = null;
      });
    refreshInFlight.current = promise;
    return promise;
  }, [acceptState, leaveToLogin]);

  const login = useCallback(
    async (memberId: string, code: string) => {
      await api.login(memberId, code);
      const next = await api.state();
      acceptState(next);
      setStatus("auth");
      setConnection("live");
      notify(`欢迎回来，${next.me.shortName}`, "success");
    },
    [acceptState, notify],
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Even if the network hiccups, clear this browser's session view.
    }
    try {
      setLoginInfo(await api.loginInfo());
    } catch {
      // The old names are still a reasonable fallback for the login screen.
    }
    leaveToLogin();
    setToasts([]);
  }, [leaveToLogin]);

  const mutate = useCallback(
    async (action: () => Promise<AppState>) => {
      try {
        const next = await action();
        acceptState(next);
        setConnection("live");
        return next;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          leaveToLogin();
        }
        throw error;
      }
    },
    [acceptState, leaveToLogin],
  );

  useEffect(() => {
    if (status !== "auth") return;
    let disposed = false;
    let source: EventSource | null = null;
    let pollTimer = 0;

    const handleEvent = (raw: MessageEvent<string>) => {
      let payload: SseEvent;
      try {
        payload = JSON.parse(raw.data) as SseEvent;
      } catch {
        return;
      }
      if (payload.type === "hello") {
        setConnection("live");
        return;
      }
      const currentVersion = stateRef.current?.version ?? 0;
      if (!payload.version || payload.version <= currentVersion) return;
      if (
        payload.actorId &&
        payload.actorId !== stateRef.current?.me.id &&
        payload.message
      ) {
        notify(payload.message, "remote");
      }
      refresh().catch(() => {
        // Polling and EventSource reconnect will try again.
      });
    };

    const open = () => {
      if (disposed) return;
      setConnection("connecting");
      source = new EventSource("/api/events");
      source.onopen = () => setConnection("live");
      source.onmessage = handleEvent;
      source.onerror = () => setConnection("offline");
    };

    open();
    pollTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        refresh().catch(() => {
          // Quiet background refresh; the status indicator already reflects an outage.
        });
      }
    }, 75_000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        refresh().catch(() => {
          // Ignore a silent refresh failure.
        });
      }
    };
    const handleOnline = () => refresh().catch(() => setConnection("offline"));

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("online", handleOnline);

    return () => {
      disposed = true;
      source?.close();
      window.clearInterval(pollTimer);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("online", handleOnline);
    };
  }, [status, notify, refresh]);

  useEffect(
    () => () => {
      if (celebrationTimer.current) window.clearTimeout(celebrationTimer.current);
      for (const timer of toastTimers.current.values()) window.clearTimeout(timer);
    },
    [],
  );

  return (
    <SessionContext.Provider
      value={{
        status,
        state,
        loginInfo,
        loadingError,
        connection,
        syncing,
        toasts,
        celebration,
        login,
        logout,
        refresh,
        mutate,
        notify,
        dismissToast,
        celebrate,
      }}
    >
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
      <CelebrationOverlay celebration={celebration} />
    </SessionContext.Provider>
  );
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
