import { useState, useEffect } from 'react';
import { List, RefreshCw, AlertTriangle, CheckCircle, Clock, PlayCircle, Loader2 } from 'lucide-react';
import { Card, Badge, Button, EmptyState } from '../components/ui';
import { formatDateTime } from '../lib/utils';
import { api } from '../api/apiClient';

export default function RetryQueue() {
  const [queueItems, setQueueItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [retryingId, setRetryingId] = useState(null);

  const fetchQueue = async () => {
    setRefreshing(true);
    try {
      const data = await api.get('/api/retry-queue');
      if (data.success) setQueueItems(data.items);
    } catch (err) {
      console.error('Failed to fetch retry queue:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchQueue();
    // Auto refresh every 30s
    const interval = setInterval(fetchQueue, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleManualRetry = async (id) => {
    setRetryingId(id);
    try {
      const data = await api.post(`/api/retry-queue/${id}/retry`);
      if (data.success) {
        alert('Item successfully queued for immediate retry.');
        fetchQueue();
      } else {
        alert(data.error || 'Failed to trigger retry');
      }
    } catch (err) {
      alert(err.message || 'An error occurred');
    } finally {
      setRetryingId(null);
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'successful': return <CheckCircle className="w-5 h-5 text-emerald-500" />;
      case 'failed_permanently': return <AlertTriangle className="w-5 h-5 text-red-500" />;
      case 'processing': return <RefreshCw className="w-5 h-5 text-blue-500 animate-spin" />;
      case 'pending': return <Clock className="w-5 h-5 text-amber-500" />;
      default: return null;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[70vh]">
        <Loader2 className="w-10 h-10 animate-spin text-orange-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <List className="w-6 h-6 text-orange-500" />
            Message Retry Queue
          </h1>
          <p className="text-sm text-gray-500 mt-1">Monitor background message delivery and manually trigger retries.</p>
        </div>
        <Button variant="secondary" icon={refreshing ? Loader2 : RefreshCw} onClick={fetchQueue} disabled={refreshing}>
          {refreshing ? 'Refreshing...' : 'Refresh Queue'}
        </Button>
      </div>

      <Card className="p-0 overflow-hidden border-gray-200 shadow-sm">
        {queueItems.length === 0 ? (
          <EmptyState 
            icon={List} 
            title="Queue is empty" 
            description="There are currently no failed messages waiting to be retried." 
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/60">
                  {['Status', 'Client Phone', 'Message', 'Retries', 'Next Attempt', 'Reason', 'Action'].map(h => (
                    <th key={h} className="text-left text-xs font-semibold text-gray-500 px-5 py-3 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {queueItems.map(item => (
                  <tr key={item._id} className="hover:bg-gray-50/60 transition-colors">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        {getStatusIcon(item.status)}
                        <span className="font-medium capitalize text-gray-700">{item.status.replace('_', ' ')}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-mono text-gray-600 text-xs">{item.clientPhone}</td>
                    <td className="px-5 py-4">
                      <p className="w-48 truncate text-gray-600" title={item.message}>{item.message}</p>
                    </td>
                    <td className="px-5 py-4 text-center">
                      <Badge status={item.retryCount >= item.maxRetries ? 'inactive' : 'active'}>
                        {item.retryCount} / {item.maxRetries}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-gray-500 text-xs">
                      {item.status === 'successful' || item.status === 'failed_permanently' 
                        ? '-' 
                        : formatDateTime(item.nextRetryAt)}
                    </td>
                    <td className="px-5 py-4">
                      <p className="w-40 truncate text-xs text-red-500" title={item.failureReason}>{item.failureReason || '-'}</p>
                    </td>
                    <td className="px-5 py-4">
                      {item.status === 'failed_permanently' && (
                        <Button 
                          size="sm" 
                          icon={PlayCircle} 
                          loading={retryingId === item._id}
                          onClick={() => handleManualRetry(item._id)}
                        >
                          Retry Now
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
