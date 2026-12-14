import React, { useState, useEffect } from 'react';
import {
  Shield,
  Server,
  RefreshCw,
  LogOut,
  User,
  Boxes,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import ThemeToggle from './components/common/ThemeToggle';
import LoginPage from './pages/auth/LoginPage';
import SetterDashboard from './pages/setter/SetterDashboard';
import ReviewerDashboard from './pages/reviewer/ReviewerDashboard';
import ControllerDashboard from './pages/controller/ControllerDashboard';
import InvigilatorDashboard from './pages/invigilator/InvigilatorDashboard';
import AdminDashboard from './pages/admin/AdminDashboard';
import BlockchainExplorerModal from './components/blockchain/BlockchainExplorerModal';
import WalletConnectBar from './components/blockchain/WalletConnectBar';
import api, { AI_BASE_URL } from './services/api';

function DashboardContent() {
  const { user, logout } = useAuth();
  const [backendHealth, setBackendHealth] = useState(null);
  const [aiHealth, setAiHealth] = useState(null);
  const [blockchainStatus, setBlockchainStatus] = useState(null);
  const [loadingHealth, setLoadingHealth] = useState(false);
  const [isBlockchainModalOpen, setIsBlockchainModalOpen] = useState(false);

  const checkServices = async () => {
    setLoadingHealth(true);
    try {
      const [backendRes, blockchainRes, aiRes] = await Promise.all([
        api.get('/health').catch(() => null),
        api.get('/blockchain/status').catch(() => null),
        fetch(`${AI_BASE_URL}/health`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
      ]);

      setBackendHealth(backendRes?.data || { status: 'OFFLINE' });
      setBlockchainStatus(blockchainRes?.data?.data || null);
      setAiHealth(aiRes || { status: 'OFFLINE' });
    } finally {
      setLoadingHealth(false);
    }
  };

  useEffect(() => {
    checkServices();
  }, []);

  const getRoleBadgeStyle = (role) => {
    switch (role) {
      case 'SETTER':
        return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800';
      case 'REVIEWER':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800';
      case 'CONTROLLER':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800';
      case 'INVIGILATOR':
        return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800';
      case 'ADMIN':
        return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200">
      {/* Top Navigation */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 z-40 px-6 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="h-9 w-9 rounded-lg bg-blue-600 flex items-center justify-center shadow-sm">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="font-bold tracking-tight text-lg text-slate-900 dark:text-white">
                CHAINGUARD
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Examination Security &amp; Governance Platform
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <WalletConnectBar />
            <ThemeToggle size="sm" showLabels={false} />

            <div className="hidden sm:flex items-center space-x-2.5 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="h-7 w-7 rounded-md bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300">
                <User className="h-4 w-4" />
              </div>
              <div className="text-left">
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    {user?.fullName}
                  </span>
                  <span className={`text-[10px] font-medium px-2 py-0.5 rounded border ${getRoleBadgeStyle(user?.role)}`}>
                    {user?.role}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                  {user?.department}
                </p>
              </div>
            </div>

            <button
              onClick={logout}
              className="flex items-center space-x-1.5 text-xs font-medium px-3 py-2 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition"
              title="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-8 space-y-8">
        {/* Workspace Summary Bar */}
        <section className="rounded-xl p-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center space-x-2 text-xs text-slate-500 dark:text-slate-400">
                <span>Signed in as</span>
                <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                  {user?.username}
                </span>
              </div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                {user?.fullName}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {user?.department}
              </p>
            </div>

            <div className="flex items-center space-x-2.5">
              <button
                onClick={() => setIsBlockchainModalOpen(true)}
                className="flex items-center space-x-2 text-xs font-medium px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white transition shadow-sm"
              >
                <Boxes className="h-4 w-4" />
                <span>Ledger Explorer</span>
              </button>

              <button
                onClick={checkServices}
                disabled={loadingHealth}
                className="flex items-center space-x-2 text-xs font-medium px-3.5 py-2 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition border border-slate-200 dark:border-slate-700 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingHealth ? 'animate-spin' : ''}`} />
                <span>Refresh Status</span>
              </button>
            </div>
          </div>
        </section>

        {/* Role Specific Workspace View */}
        {user?.role === 'SETTER' && <SetterDashboard />}
        {user?.role === 'REVIEWER' && <ReviewerDashboard />}
        {user?.role === 'CONTROLLER' && <ControllerDashboard />}
        {user?.role === 'INVIGILATOR' && <InvigilatorDashboard />}
        {user?.role === 'ADMIN' && <AdminDashboard />}

        {/* Live System Infrastructure Status (Strictly API-driven, no hardcoded fallbacks) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center space-x-2">
              <Server className="h-4 w-4 text-slate-500" />
              <span>Live Infrastructure Status</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* API & Vault */}
            <div className="rounded-xl p-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-slate-900 dark:text-white">Backend API &amp; Vault</span>
                <span
                  className={`inline-flex items-center space-x-1 font-medium px-2 py-0.5 rounded border ${
                    backendHealth?.status === 'UP'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900'
                      : 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900'
                  }`}
                >
                  {backendHealth?.status === 'UP' ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <AlertCircle className="h-3 w-3" />
                  )}
                  <span>{backendHealth?.status || 'CHECKING'}</span>
                </span>
              </div>
              <div className="text-slate-500 dark:text-slate-400 space-y-1 pt-1">
                <div className="flex justify-between">
                  <span>Active Users:</span>
                  <span className="font-mono text-slate-900 dark:text-slate-200">
                    {backendHealth?.database?.stats?.users ?? '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Registered Papers:</span>
                  <span className="font-mono text-slate-900 dark:text-slate-200">
                    {backendHealth?.database?.stats?.papers ?? '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Encrypted Vault:</span>
                  <span className="font-mono text-slate-900 dark:text-slate-200">
                    {backendHealth?.storage?.encryptedVault ?? '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* AI Service */}
            <div className="rounded-xl p-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-slate-900 dark:text-white">AI Anomaly Engine</span>
                <span
                  className={`inline-flex items-center space-x-1 font-medium px-2 py-0.5 rounded border ${
                    aiHealth?.status === 'HEALTHY'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900'
                      : 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900'
                  }`}
                >
                  <span>{aiHealth?.status || 'CHECKING'}</span>
                </span>
              </div>
              <div className="text-slate-500 dark:text-slate-400 space-y-1 pt-1">
                <div className="flex justify-between">
                  <span>Engine:</span>
                  <span className="text-slate-900 dark:text-slate-200 truncate max-w-[170px]">
                    {aiHealth?.engine ?? '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Model Loaded:</span>
                  <span className="font-mono text-slate-900 dark:text-slate-200">
                    {aiHealth?.model_loaded === undefined ? '—' : aiHealth.model_loaded ? 'YES' : 'NO'}
                  </span>
                </div>
              </div>
            </div>

            {/* Ledger Status */}
            <div className="rounded-xl p-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-slate-900 dark:text-white">Audit Ledger</span>
                <span
                  className={`inline-flex items-center space-x-1 font-medium px-2 py-0.5 rounded border ${
                    blockchainStatus?.status === 'ONLINE'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900'
                      : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                  }`}
                >
                  <span>{blockchainStatus?.mode || 'CHECKING'}</span>
                </span>
              </div>
              <div className="text-slate-500 dark:text-slate-400 space-y-1 pt-1">
                <div className="flex justify-between">
                  <span>Channel:</span>
                  <span className="font-mono text-slate-900 dark:text-slate-200">
                    {blockchainStatus?.channel ?? '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Committed Blocks:</span>
                  <span className="font-mono text-slate-900 dark:text-slate-200">
                    {blockchainStatus?.totalBlocks ?? '—'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {isBlockchainModalOpen && (
        <BlockchainExplorerModal onClose={() => setIsBlockchainModalOpen(false)} />
      )}

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
        CHAINGUARD Examination Security Platform
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppRoot />
      </AuthProvider>
    </ThemeProvider>
  );
}

function AppRoot() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-slate-700 dark:text-slate-300">
        <div className="flex flex-col items-center space-y-3">
          <div className="h-8 w-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Initializing security session...
          </p>
        </div>
      </div>
    );
  }

  return isAuthenticated ? <DashboardContent /> : <LoginPage />;
}
