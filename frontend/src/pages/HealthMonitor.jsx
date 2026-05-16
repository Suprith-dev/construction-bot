import { useState, useEffect } from 'react';
import { Activity, Server, Database, HardDrive, Cpu, RefreshCw, Loader2, UploadCloud, ShieldAlert, List } from 'lucide-react';
import { Card, Badge, Button } from '../components/ui';
import { api } from '../api/apiClient';

function formatBytes(bytes, decimals = 2) {
  if (!+bytes) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

function formatUptime(seconds) {
  const d = Math.floor(seconds / (3600 * 24));
  const h = Math.floor((seconds % (3600 * 24)) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${Math.floor(seconds % 60)}s`;
}

export default function HealthMonitor() {
  const [healthData, setHealthData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchHealth = async () => {
    setRefreshing(true);
    try {
      const data = await api.get('/health');
      setHealthData(data);
    } catch (err) {
      console.error('Failed to fetch health data:', err);
      if (err.raw) setHealthData(err.raw); // It might return 503 but still have the payload
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchHealth();
    const interval = setInterval(fetchHealth, 30000); // Auto-refresh every 30s
    return () => clearInterval(interval);
  }, []);

  if (loading && !healthData) {
    return (
      <div className="flex items-center justify-center h-[70vh]">
        <Loader2 className="w-10 h-10 animate-spin text-orange-400" />
      </div>
    );
  }

  if (!healthData) {
    return (
      <div className="p-6 text-center">
        <ShieldAlert className="w-12 h-12 text-red-500 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-gray-900">Health API Unreachable</h2>
        <p className="text-gray-500 mt-2 mb-6">The server might be completely down or unreachable.</p>
        <Button onClick={fetchHealth} icon={RefreshCw}>Try Again</Button>
      </div>
    );
  }

  const { success, status, uptime, memory, database, queue, uploads, cpu } = healthData;

  const getStatusColor = (isHealthy) => 
    isHealthy ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-red-50 border-red-200 text-red-700";
    
  const getDotColor = (isHealthy) =>
    isHealthy ? "bg-emerald-500" : "bg-red-500";

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Activity className="w-6 h-6 text-orange-500" />
            System Health
            <Badge status={success ? 'active' : 'inactive'}>{status.toUpperCase()}</Badge>
          </h1>
          <p className="text-sm text-gray-500 mt-1">Real-time monitoring of backend infrastructure.</p>
        </div>
        <Button variant="secondary" icon={refreshing ? Loader2 : RefreshCw} onClick={fetchHealth} disabled={refreshing}>
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </Button>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* API Server */}
        <Card className={`border ${getStatusColor(success)}`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold flex items-center gap-2"><Server className="w-4 h-4" /> API Server</h3>
            <span className={`w-2 h-2 rounded-full ${getDotColor(success)} animate-pulse`}></span>
          </div>
          <p className="text-xs uppercase tracking-wider opacity-70 mb-1">Uptime</p>
          <p className="text-xl font-mono">{formatUptime(uptime)}</p>
        </Card>

        {/* Database */}
        <Card className={`border ${getStatusColor(database?.status === 'connected')}`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold flex items-center gap-2"><Database className="w-4 h-4" /> MongoDB</h3>
            <span className={`w-2 h-2 rounded-full ${getDotColor(database?.status === 'connected')}`}></span>
          </div>
          <p className="text-xs uppercase tracking-wider opacity-70 mb-1">State</p>
          <p className="text-xl font-mono capitalize">{database?.status || 'Unknown'}</p>
        </Card>

        {/* Uploads Service */}
        <Card className={`border ${getStatusColor(uploads?.writable)}`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold flex items-center gap-2"><UploadCloud className="w-4 h-4" /> Uploads</h3>
            <span className={`w-2 h-2 rounded-full ${getDotColor(uploads?.writable)}`}></span>
          </div>
          <p className="text-xs uppercase tracking-wider opacity-70 mb-1">Disk Access</p>
          <p className="text-xl font-mono capitalize">{uploads?.writable ? 'Writable' : 'Read-Only'}</p>
        </Card>

        {/* Retry Queue */}
        <Card className={`border ${getStatusColor(queue?.status === 'operational')}`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold flex items-center gap-2"><List className="w-4 h-4" /> Message Queue</h3>
            <span className={`w-2 h-2 rounded-full ${getDotColor(queue?.status === 'operational')}`}></span>
          </div>
          <p className="text-xs uppercase tracking-wider opacity-70 mb-1">Pending Retries</p>
          <p className="text-xl font-mono">{queue?.pendingRetries || 0}</p>
        </Card>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Memory Stats */}
        <Card>
          <h3 className="font-bold flex items-center gap-2 text-gray-900 mb-6 border-b pb-4">
            <HardDrive className="w-5 h-5 text-purple-500" /> Memory Usage (Node.js)
          </h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-500">Heap Used</span>
                <span className="font-medium">{formatBytes(memory?.used)}</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2">
                <div className="bg-purple-500 h-2 rounded-full" style={{ width: `${Math.min((memory?.used / memory?.rss) * 100, 100)}%` }}></div>
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-500">Resident Set Size (RSS)</span>
                <span className="font-medium">{formatBytes(memory?.rss)}</span>
              </div>
            </div>
          </div>
        </Card>

        {/* CPU Stats */}
        <Card>
          <h3 className="font-bold flex items-center gap-2 text-gray-900 mb-6 border-b pb-4">
            <Cpu className="w-5 h-5 text-blue-500" /> System CPU
          </h3>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Load Average</p>
                <p className="text-xl font-mono text-gray-900">{cpu?.loadAvg[0]?.toFixed(2) || 'N/A'}</p>
              </div>
              <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Cores</p>
                <p className="text-xl font-mono text-gray-900">{cpu?.cores || 1}</p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
