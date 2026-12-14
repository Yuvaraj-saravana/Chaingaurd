import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Activity,
  Lock,
  KeyRound,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Sparkles
} from 'lucide-react';
import api from '../../services/api';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('alerts');
  const [alerts, setAlerts] = useState([]);
  const [logs, setLogs] = useState([]);
  const [papers, setPapers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [actionMessage, setActionMessage] = useState(null);
  const [error, setError] = useState(null);

  const fetchSecurityData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [alertsRes, logsRes, papersRes] = await Promise.all([
        api.get('/security/alerts'),
        api.get('/security/audit-logs?limit=50'),
        api.get('/papers')
      ]);
      if (alertsRes.data?.success) setAlerts(alertsRes.data.alerts || []);
      if (logsRes.data?.success) setLogs(logsRes.data.logs || []);
      if (papersRes.data?.success) setPapers(papersRes.data.papers || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load security operations data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSecurityData();
  }, []);

  const handleRunAiScan = async () => {
    setScanning(true);
    setActionMessage(null);
    setError(null);
    try {
      const res = await api.post('/security/analyze-logs');
      if (res.data?.success) {
        const count = res.data.anomalies?.length ?? 0;
        setActionMessage(
          `AI scan completed across ${res.data.scanned} log entries (${count} anomal${count === 1 ? 'y' : 'ies'} flagged).`
        );
        await fetchSecurityData();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'AI anomaly scan failed.');
    } finally {
      setScanning(false);
    }
  };

  const handleUpdateAlertStatus = async (alertId, status) => {
    try {
      await api.patch(`/security/alerts/${alertId}`, { status });
      await fetchSecurityData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update alert status.');
    }
  };

  const handleFreezePaper = async (paper) => {
    if (!window.confirm(`Freeze paper ${paper.subjectCode}? This will immediately block all access.`)) return;
    try {
      const res = await api.post(`/security/papers/${paper.id}/freeze`, {
        reason: 'Emergency lockdown triggered from Security Admin console.'
      });
      setActionMessage(res.data?.message || 'Paper frozen.');
      await fetchSecurityData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to freeze paper.');
    }
  };

  const handleRevokeKey = async (paper) => {
    if (!window.confirm(`Revoke encryption key for ${paper.subjectCode}? This action permanently zeroes the key.`)) return;
    try {
      const res = await api.post(`/security/papers/${paper.id}/revoke-key`);
      setActionMessage(res.data?.message || 'Encryption key revoked.');
      await fetchSecurityData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to revoke key.');
    }
  };

  const severityBadge = (severity) => {
    switch (severity) {
      case 'CRITICAL':
        return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900';
      case 'HIGH':
        return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900';
      case 'MEDIUM':
        return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
    }
  };

  const openAlertsCount = alerts.filter((a) => a.status !== 'RESOLVED').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Security Operations &amp; Governance
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Monitor access audit trails, run AI anomaly scans, and manage emergency paper controls.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={handleRunAiScan}
            disabled={scanning}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium shadow-sm disabled:opacity-60 transition"
          >
            <Sparkles className={`h-3.5 w-3.5 ${scanning ? 'animate-pulse' : ''}`} />
            <span>{scanning ? 'Scanning Logs...' : 'Run AI Anomaly Scan'}</span>
          </button>
          <button
            onClick={fetchSecurityData}
            disabled={loading}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium border border-slate-200 dark:border-slate-700 transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {actionMessage && (
        <div className="flex items-center space-x-2 p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-xs">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center space-x-2 p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex space-x-1 border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setActiveTab('alerts')}
          className={`px-4 py-2.5 text-xs font-medium border-b-2 transition ${
            activeTab === 'alerts'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          Security Alerts ({openAlertsCount} open)
        </button>
        <button
          onClick={() => setActiveTab('logs')}
          className={`px-4 py-2.5 text-xs font-medium border-b-2 transition ${
            activeTab === 'logs'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          Audit Trail ({logs.length})
        </button>
        <button
          onClick={() => setActiveTab('papers')}
          className={`px-4 py-2.5 text-xs font-medium border-b-2 transition ${
            activeTab === 'papers'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          Vault &amp; Key Controls ({papers.length})
        </button>
      </div>

      {/* Alerts Tab */}
      {activeTab === 'alerts' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          {alerts.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No security alerts recorded.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {alerts.map((alert) => (
                <div key={alert.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded border ${severityBadge(alert.severity)}`}>
                        {alert.severity}
                      </span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {alert.alertType}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {alert.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{alert.description}</p>
                    <p className="text-[11px] text-slate-400">
                      {new Date(alert.createdAt).toLocaleString()}
                      {alert.aiAnomalyScore != null ? ` • Anomaly Score: ${alert.aiAnomalyScore}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center space-x-2 shrink-0">
                    {alert.status === 'NEW' && (
                      <button
                        onClick={() => handleUpdateAlertStatus(alert.id, 'INVESTIGATING')}
                        className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                      >
                        Investigate
                      </button>
                    )}
                    {alert.status !== 'RESOLVED' && (
                      <button
                        onClick={() => handleUpdateAlertStatus(alert.id, 'RESOLVED')}
                        className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        Resolve
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Audit Logs Tab */}
      {activeTab === 'logs' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Timestamp</th>
                <th className="py-3 px-4 font-medium">Actor</th>
                <th className="py-3 px-4 font-medium">Action</th>
                <th className="py-3 px-4 font-medium">Paper</th>
                <th className="py-3 px-4 font-medium">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    No audit log entries recorded.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(log.attemptTimestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-slate-900 dark:text-slate-200">
                      {log.user?.username || 'SYSTEM'}{' '}
                      <span className="text-[11px] text-slate-500">({log.userRole})</span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                      {log.paper?.subjectCode || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium ${
                          log.result === 'GRANTED'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                        }`}
                      >
                        {log.result}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Vault & Key Controls Tab */}
      {activeTab === 'papers' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
          {papers.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No question papers registered.
            </div>
          ) : (
            papers.map((paper) => (
              <div key={paper.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <FileText className="h-4 w-4 text-slate-400" />
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {paper.subjectCode} — {paper.title}
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {paper.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {paper.course} • {paper.department} • Key:{' '}
                    {paper.encryptionMetadata?.isRevoked ? 'REVOKED' : 'ACTIVE'}
                  </p>
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  {paper.status !== 'FROZEN' && paper.status !== 'CLOSED' && (
                    <button
                      onClick={() => handleFreezePaper(paper)}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-md text-xs font-medium bg-red-600 hover:bg-red-700 text-white"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>Emergency Freeze</span>
                    </button>
                  )}
                  {!paper.encryptionMetadata?.isRevoked && (
                    <button
                      onClick={() => handleRevokeKey(paper)}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>Revoke Key</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
