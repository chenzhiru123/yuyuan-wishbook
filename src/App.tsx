import { Navigate, Route, Routes } from "react-router-dom";
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { useSession } from "./context";
import { AppLayout } from "./components/Layout";
import { LoginPage } from "./pages/LoginPage";
import { HomePage } from "./pages/HomePage";
import { WalletPage } from "./pages/WalletPage";
import { WishesPage } from "./pages/WishesPage";
import { MemoriesPage } from "./pages/MemoriesPage";
import { TasksPage } from "./pages/TasksPage";
import { SettingsPage } from "./pages/SettingsPage";

function Splash() {
  return (
    <div className="splash">
      <div className="splash__mark" aria-hidden="true">
        <span>愿</span>
      </div>
      <p className="splash__brand">予愿</p>
      <p className="splash__copy">正在打开我们的小屋</p>
      <Loader2 size={16} className="spin splash__spinner" />
    </div>
  );
}

function LoadError({ message }: { message: string | null }) {
  return (
    <div className="load-error">
      <span className="load-error__icon">
        <AlertTriangle size={24} />
      </span>
      <p className="eyebrow">THE DOOR IS STUCK</p>
      <h1>小屋的门暂时卡住了。</h1>
      <p>{message || "请确认网络和小屋服务还在运行，然后再试一次。"}</p>
      <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
        <RefreshCw size={15} />
        重新推门
      </button>
    </div>
  );
}

export function App() {
  const { status, state, loadingError } = useSession();

  if (status === "loading") return <Splash />;
  if (status === "error") return <LoadError message={loadingError} />;
  if (status === "guest" || !state) return <LoginPage />;

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="wallet" element={<WalletPage />} />
        <Route path="wishes" element={<WishesPage />} />
        <Route path="memories" element={<MemoriesPage />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
