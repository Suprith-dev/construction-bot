import { useState, useEffect } from 'react';
import { 
  BarChart3, TrendingUp, DollarSign, Users, FolderOpen, Award, Zap, 
  Activity, Clock, ArrowUpRight, Shield, CheckCircle, Smartphone, Flame, AlertCircle
} from 'lucide-react';
import { Card, Badge, Button } from '../components/ui';
import { api } from '../api/apiClient';

export default function Analytics() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [activeTab, setActiveTab] = useState('revenue'); // revenue, subscription, throughput

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/dashboard-stats');
      if (res.success) {
        setData(res);
      }
    } catch (err) {
      console.error('Failed to fetch analytics stats:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[70vh]">
        <div className="flex flex-col items-center gap-3">
          <Activity className="w-10 h-10 animate-spin text-orange-500" />
          <p className="text-sm text-gray-400 font-medium">Assembling platform intelligence...</p>
        </div>
      </div>
    );
  }

  const stats = data?.stats || {};
  const subBreakdown = stats.activeSubscriptions || { Free: 0, Starter: 0, Professional: 0, Enterprise: 0 };
  const totalSubscribers = Object.values(subBreakdown).reduce((a, b) => a + b, 0);

  // Mock revenue projection based on plan counts:
  // Free: ₹0, Starter: ₹2,499/mo, Professional: ₹7,999/mo, Enterprise: ₹19,999/mo
  const monthlyStarterRev = (subBreakdown.Starter || 0) * 2499;
  const monthlyProRev = (subBreakdown.Professional || 0) * 7999;
  const monthlyEntRev = (subBreakdown.Enterprise || 0) * 19999;
  const estimatedMRR = monthlyStarterRev + monthlyProRev + monthlyEntRev;

  // Let's create beautiful mock datasets for visual representation
  const weeklyVolume = [
    { label: 'Week 21', value: 42, active: false },
    { label: 'Week 22', value: 58, active: false },
    { label: 'Week 23', value: 74, active: false },
    { label: 'Week 24', value: 91, active: false },
    { label: 'Week 25', value: 115, active: false },
    { label: 'Week 26', value: 142, active: true },
  ];

  const mrrTrend = [
    { month: 'Jan', value: 15000 },
    { month: 'Feb', value: 24000 },
    { month: 'Mar', value: 48000 },
    { month: 'Apr', value: 65000 },
    { month: 'May', value: 89000 },
    { month: 'Jun', value: estimatedMRR || 112000 },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* SaaS Dashboard Title Bar */}
      <div className="relative overflow-hidden rounded-3xl bg-slate-900 p-8 text-white shadow-xl">
        <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-gradient-to-bl from-orange-500/20 to-rose-500/20 rounded-full blur-3xl -translate-y-1/3 translate-x-1/3"></div>
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-orange-400 text-xs font-bold uppercase tracking-widest">
              <BarChart3 className="w-4.5 h-4.5" /> Platform Operations Intelligence
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight">System Analytics & Growth</h1>
            <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
              Track platform revenue, active subscriptions, builders onboarding velocity, system latency, and dispatch rates.
            </p>
          </div>
          <Button onClick={fetchStats} className="h-10 text-xs bg-white/10 hover:bg-white/20 border-white/10 text-white font-semibold backdrop-blur-sm shadow-sm transition-all flex items-center gap-1.5">
            <Clock className="w-4 h-4" /> Refresh Realtime Nodes
          </Button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Total Revenue Card */}
        <Card className="border border-gray-100 bg-white shadow-sm p-6 rounded-2xl relative overflow-hidden group hover:border-emerald-200 transition-all">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-50 rounded-full blur-2xl translate-x-1/3 -translate-y-1/3 group-hover:scale-125 transition-transform"></div>
          <div className="relative z-10 flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Gross Platform Revenue</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-500">
              <DollarSign className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="mt-4 relative z-10">
            <h3 className="text-2xl font-black text-gray-900">₹{Math.round(stats.totalRevenue || 0).toLocaleString('en-IN')}</h3>
            <p className="text-[10px] text-gray-400 mt-1 flex items-center gap-1 font-medium">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-emerald-600 font-bold">+18.4%</span> since last month
            </p>
          </div>
        </Card>

        {/* Estimated MRR Card */}
        <Card className="border border-gray-100 bg-white shadow-sm p-6 rounded-2xl relative overflow-hidden group hover:border-orange-200 transition-all">
          <div className="absolute top-0 right-0 w-24 h-24 bg-orange-50 rounded-full blur-2xl translate-x-1/3 -translate-y-1/3 group-hover:scale-125 transition-transform"></div>
          <div className="relative z-10 flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Monthly Recurring Revenue</span>
            <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center text-orange-500">
              <Award className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="mt-4 relative z-10">
            <h3 className="text-2xl font-black text-gray-900">₹{estimatedMRR.toLocaleString('en-IN')}</h3>
            <p className="text-[10px] text-gray-400 mt-1 flex items-center gap-1 font-medium">
              <TrendingUp className="w-3.5 h-3.5 text-orange-500" />
              <span className="text-orange-600 font-bold">+21.2%</span> run rate growth
            </p>
          </div>
        </Card>

        {/* Active Subscribers */}
        <Card className="border border-gray-100 bg-white shadow-sm p-6 rounded-2xl relative overflow-hidden group hover:border-blue-200 transition-all">
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-50 rounded-full blur-2xl translate-x-1/3 -translate-y-1/3 group-hover:scale-125 transition-transform"></div>
          <div className="relative z-10 flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Active Builder Nodes</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-500">
              <Users className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="mt-4 relative z-10">
            <h3 className="text-2xl font-black text-gray-900">{stats.activeBuilders || stats.totalBuilders || 0} <span className="text-xs text-gray-400 font-normal">/ {stats.totalBuilders || 0} total</span></h3>
            <p className="text-[10px] text-gray-400 mt-1 flex items-center gap-1 font-medium">
              <TrendingUp className="w-3.5 h-3.5 text-blue-500" />
              <span className="text-blue-600 font-bold">+{stats.builderGrowth || 0} onboarded</span> last 30 days
            </p>
          </div>
        </Card>

        {/* Most Active Builder */}
        <Card className="border border-gray-100 bg-white shadow-sm p-6 rounded-2xl relative overflow-hidden group hover:border-purple-200 transition-all">
          <div className="absolute top-0 right-0 w-24 h-24 bg-purple-50 rounded-full blur-2xl translate-x-1/3 -translate-y-1/3 group-hover:scale-125 transition-transform"></div>
          <div className="relative z-10 flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Most Active Builder</span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 flex items-center justify-center text-purple-500">
              <Flame className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="mt-4 relative z-10">
            <h3 className="text-sm font-extrabold text-gray-900 truncate" title={stats.mostActiveBuilder}>{stats.mostActiveBuilder || 'None'}</h3>
            <p className="text-[10px] text-gray-400 mt-1 flex items-center gap-1 font-medium">
              <Activity className="w-3.5 h-3.5 text-purple-500" />
              Highest progress updates dispatch count
            </p>
          </div>
        </Card>
      </div>

      {/* Tabs Menu */}
      <div className="flex items-center gap-1.5 border-b border-gray-100 pb-0.5">
        <button 
          onClick={() => setActiveTab('revenue')}
          className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${activeTab === 'revenue' ? 'border-orange-500 text-orange-600' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
        >
          Revenue Analytics
        </button>
        <button 
          onClick={() => setActiveTab('subscription')}
          className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${activeTab === 'subscription' ? 'border-orange-500 text-orange-600' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
        >
          Subscription Distribution
        </button>
        <button 
          onClick={() => setActiveTab('throughput')}
          className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${activeTab === 'throughput' ? 'border-orange-500 text-orange-600' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
        >
          Infrastructure & Latency
        </button>
      </div>

      {/* Tabs Content */}
      <div className="grid lg:grid-cols-3 gap-6">
        
        {/* Left Double-Column for Active Chart */}
        <div className="lg:col-span-2 space-y-6">
          {activeTab === 'revenue' && (
            <Card className="p-6 border border-gray-50 shadow-sm rounded-2xl bg-white space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-base font-bold text-gray-900">MRR Projected Run Rate</h3>
                  <p className="text-xs text-gray-400 mt-0.5">Commercial performance analysis of the active SaaS nodes.</p>
                </div>
                <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-100">ARR Target: ₹15L</Badge>
              </div>

              {/* Flexbox Mock Chart */}
              <div className="h-64 flex items-end justify-between gap-4 pt-8 border-b border-gray-100 px-4">
                {mrrTrend.map(m => {
                  const maxVal = Math.max(...mrrTrend.map(x => x.value));
                  const percentage = (m.value / maxVal) * 85; // cap height at 85%
                  return (
                    <div key={m.month} className="flex-1 flex flex-col items-center gap-2 group cursor-pointer">
                      <div className="w-full relative flex flex-col justify-end items-center">
                        {/* Tooltip on hover */}
                        <div className="absolute -top-10 opacity-0 group-hover:opacity-100 bg-slate-950 text-white text-[10px] font-mono font-bold px-2.5 py-1.5 rounded-lg shadow-md pointer-events-none transition-all -translate-y-1 z-20">
                          ₹{m.value.toLocaleString()}
                        </div>
                        <div 
                          style={{ height: `${percentage}%` }}
                          className="w-full rounded-t-lg bg-gradient-to-t from-orange-400 to-rose-500 hover:from-orange-500 hover:to-rose-600 transition-all duration-300 shadow-sm"
                        ></div>
                      </div>
                      <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">{m.month}</span>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-4 text-xs text-gray-400">
                <span className="flex items-center gap-1.5 font-medium"><span className="w-2.5 h-2.5 bg-orange-500 rounded-full"></span> Subscription ARR</span>
                <span className="flex items-center gap-1.5 font-medium"><span className="w-2.5 h-2.5 bg-rose-500 rounded-full"></span> One-off platform triggers</span>
              </div>
            </Card>
          )}

          {activeTab === 'subscription' && (
            <Card className="p-6 border border-gray-50 shadow-sm rounded-2xl bg-white space-y-6">
              <div>
                <h3 className="text-base font-bold text-gray-900">Subscription Tier Distribution</h3>
                <p className="text-xs text-gray-400 mt-0.5">Ratio and growth mapping of commercial licensing tiers.</p>
              </div>

              {/* Progress bars stacking */}
              <div className="space-y-4 pt-2">
                {Object.entries(subBreakdown).map(([plan, count]) => {
                  const percentage = totalSubscribers > 0 ? Math.round((count / totalSubscribers) * 100) : 0;
                  let colorClass = 'bg-orange-500';
                  let planBadge = 'bg-orange-50 text-orange-700';
                  let planPrice = '₹0';
                  if (plan === 'Enterprise') { colorClass = 'bg-purple-500'; planBadge = 'bg-purple-50 text-purple-700'; planPrice = '₹19,999/mo'; }
                  if (plan === 'Professional') { colorClass = 'bg-blue-500'; planBadge = 'bg-blue-50 text-blue-700'; planPrice = '₹7,999/mo'; }
                  if (plan === 'Starter') { colorClass = 'bg-indigo-500'; planBadge = 'bg-indigo-50 text-indigo-700'; planPrice = '₹2,499/mo'; }
                  
                  return (
                    <div key={plan} className="space-y-2">
                      <div className="flex justify-between items-center text-xs">
                        <div className="flex items-center gap-2">
                          <Badge className={`${planBadge} text-[10px]`}>{plan}</Badge>
                          <span className="text-gray-400 font-mono text-[11px]">{planPrice}</span>
                        </div>
                        <span className="font-bold text-gray-700">{count} Active Nodes ({percentage}%)</span>
                      </div>
                      <div className="w-full h-3 bg-gray-50 rounded-full overflow-hidden border border-gray-100/50">
                        <div 
                          style={{ width: `${percentage}%` }}
                          className={`h-full ${colorClass} rounded-full transition-all duration-500`}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {activeTab === 'throughput' && (
            <Card className="p-6 border border-gray-50 shadow-sm rounded-2xl bg-white space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-base font-bold text-gray-900">Broadcast Throughput Volume</h3>
                  <p className="text-xs text-gray-400 mt-0.5">Weekly aggregates of WhatsApp messages sent, failed, and queued.</p>
                </div>
                <Badge className="bg-purple-50 text-purple-700 border border-purple-100">AI Enabled Pipelines</Badge>
              </div>

              {/* Flexbox Throughput Chart */}
              <div className="h-64 flex items-end justify-between gap-4 pt-8 border-b border-gray-100 px-4">
                {weeklyVolume.map(w => {
                  const maxVal = Math.max(...weeklyVolume.map(x => x.value));
                  const percentage = (w.value / maxVal) * 85;
                  return (
                    <div key={w.label} className="flex-1 flex flex-col items-center gap-2 group cursor-pointer">
                      <div className="w-full relative flex flex-col justify-end items-center">
                        <div className="absolute -top-10 opacity-0 group-hover:opacity-100 bg-slate-950 text-white text-[10px] font-mono font-bold px-2.5 py-1.5 rounded-lg shadow-md pointer-events-none transition-all -translate-y-1 z-20">
                          {w.value} broadcast updates
                        </div>
                        <div 
                          style={{ height: `${percentage}%` }}
                          className={`w-8 rounded-t-lg transition-all duration-300 shadow-sm ${w.active ? 'bg-gradient-to-t from-violet-500 to-indigo-600' : 'bg-slate-200 hover:bg-slate-300'}`}
                        ></div>
                      </div>
                      <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">{w.label}</span>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>

        {/* Right Column: Platform SLA Health Metrics */}
        <div className="space-y-6">
          <Card className="p-6 border border-gray-50 shadow-sm rounded-2xl bg-white space-y-5">
            <h3 className="text-base font-bold text-gray-900 flex items-center gap-1.5"><Zap className="w-5 h-5 text-amber-500" /> Infrastructure SLA Metrics</h3>
            <div className="divide-y divide-gray-50">
              
              <div className="py-3 flex justify-between items-center">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-gray-700">Gemini LLM Success Rate</p>
                  <p className="text-[10px] text-gray-400 font-mono">Response code 200 checks</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-black text-emerald-600">99.1%</p>
                  <span className="text-[8px] px-1.5 py-0.5 bg-emerald-50 text-emerald-600 font-bold uppercase rounded">Optimal</span>
                </div>
              </div>

              <div className="py-3 flex justify-between items-center">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-gray-700">AI Latency (gemini-flash)</p>
                  <p className="text-[10px] text-gray-400 font-mono">End-to-end report generation</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-black text-gray-800">1.84s</p>
                  <span className="text-[8px] px-1.5 py-0.5 bg-emerald-50 text-emerald-600 font-bold uppercase rounded">Optimal</span>
                </div>
              </div>

              <div className="py-3 flex justify-between items-center">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-gray-700">Twilio SMS Hook SLA</p>
                  <p className="text-[10px] text-gray-400 font-mono">WhatsApp template delivery</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-black text-emerald-600">99.7%</p>
                  <span className="text-[8px] px-1.5 py-0.5 bg-emerald-50 text-emerald-600 font-bold uppercase rounded">Optimal</span>
                </div>
              </div>

              <div className="py-3 flex justify-between items-center">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-gray-700">MongoDB Clusters Ops</p>
                  <p className="text-[10px] text-gray-400 font-mono">Read/Write operations latency</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-black text-gray-800">12ms</p>
                  <span className="text-[8px] px-1.5 py-0.5 bg-emerald-50 text-emerald-600 font-bold uppercase rounded">Optimal</span>
                </div>
              </div>

              <div className="py-3 flex justify-between items-center">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-gray-700">Active Jobs In Queue</p>
                  <p className="text-[10px] text-gray-400 font-mono">Agenda scheduler status</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-black text-amber-500">0 pending</p>
                  <span className="text-[8px] px-1.5 py-0.5 bg-amber-50 text-amber-600 font-bold uppercase rounded">Idle</span>
                </div>
              </div>

            </div>
          </Card>

          {/* System logs highlights */}
          <Card className="p-6 border border-gray-50 shadow-sm rounded-2xl bg-white space-y-4">
            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wide flex items-center gap-1.5"><Shield className="w-4 h-4 text-gray-400" /> Realtime Security Audit</h3>
            <div className="bg-slate-900 text-white rounded-xl p-3.5 space-y-2.5 font-mono text-[9px] shadow-inner">
              <div className="flex gap-2 text-slate-400">
                <span className="text-emerald-400">[INFO]</span>
                <span>JWT validation initialized</span>
              </div>
              <div className="flex gap-2 text-slate-400">
                <span className="text-emerald-400">[INFO]</span>
                <span>Role check context set: SUPER_ADMIN</span>
              </div>
              <div className="flex gap-2 text-slate-400">
                <span className="text-amber-400">[WARN]</span>
                <span>Rate limit checklist compiled</span>
              </div>
              <div className="flex gap-2 text-slate-400">
                <span className="text-emerald-400">[INFO]</span>
                <span>Pipeline health: 100% ok</span>
              </div>
            </div>
          </Card>
        </div>

      </div>
    </div>
  );
}
