import { useState, useEffect } from 'react';
import { FolderOpen, Users, Send, Zap, ArrowRight, Plus, Upload, UserPlus, TrendingUp, Clock, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatCard, Card, ProgressBar, Badge, Button } from '../components/ui';
import { formatDateTime } from '../lib/utils';
import { api } from '../api/apiClient';

const activityIcon = (type) => {
  if (type === 'update') return <CheckCircle className="w-4 h-4 text-emerald-500" />;
  if (type === 'join') return <UserPlus className="w-4 h-4 text-blue-500" />;
  if (type === 'alert') return <AlertCircle className="w-4 h-4 text-amber-500" />;
  return <Zap className="w-4 h-4 text-gray-400" />;
};

function TimeAgo({ date }) {
  const [str, setStr] = useState('');
  useEffect(() => {
    const d = new Date(date);
    const now = new Date();
    const diff = Math.floor((now - d) / 1000 / 60); // in minutes
    if (diff < 60) setStr(`${diff}m ago`);
    else if (diff < 1440) setStr(`${Math.floor(diff/60)}h ago`);
    else setStr(`${Math.floor(diff/1440)}d ago`);
  }, [date]);
  return <span>{str || formatDateTime(date)}</span>;
}

export default function Dashboard() {
  const [stats, setStats] = useState({ totalProjects: 0, totalClients: 0, updatesSentThisMonth: 0, activeProjects: 0 });
  const [activity, setActivity] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const [trialInfo, setTrialInfo] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [statsData, projectsData, trialData] = await Promise.all([
        api.get('/api/dashboard-stats'),
        api.get('/api/projects'),
        api.get('/api/user/trial-status').catch(() => ({ success: false }))
      ]);

      if (statsData.success) {
        setStats(statsData.stats);
        setActivity(statsData.activity);
      }
      if (projectsData.success) {
        setProjects(projectsData.projects);
      }
      if (trialData.success) {
        setTrialInfo(trialData);
      }
    } catch (err) {
      console.error("Failed to fetch dashboard data", err);
    } finally {
      setLoading(false);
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
    <div className="space-y-6">

      {/* Trial Banner */}
      {trialInfo && (
        <div className={`p-4 rounded-xl border ${
          trialInfo.isExpired 
            ? 'bg-red-50 border-red-200 text-red-800' 
            : trialInfo.daysRemaining <= 7 
              ? 'bg-amber-50 border-amber-200 text-amber-800' 
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        } flex items-center justify-between`}>
          <div className="flex items-center gap-3">
            {trialInfo.isExpired ? <AlertCircle className="w-5 h-5 text-red-500" /> : <Clock className="w-5 h-5" />}
            <div>
              <p className="font-bold text-sm">
                {trialInfo.isExpired ? '🚫 Free Trial Ended' : 'Free Trial Active'}
              </p>
              <p className="text-xs mt-0.5 opacity-90">
                {trialInfo.isExpired 
                  ? 'Your 30-day free trial has ended. Upgrade to continue.' 
                  : `You have ${trialInfo.daysRemaining} days remaining on your free trial.`}
              </p>
            </div>
          </div>
          <Link to="/subscription">
            <Button variant="primary" className={trialInfo.isExpired ? "bg-red-600 hover:bg-red-700" : ""}>
              {trialInfo.isExpired ? 'Upgrade Now' : 'View Plans'}
            </Button>
          </Link>
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Projects" value={stats.totalProjects} icon={FolderOpen} iconBg="bg-gradient-to-br from-blue-500 to-blue-600" trendLabel="" />
        <StatCard title="Total Clients" value={stats.totalClients} icon={Users} iconBg="bg-gradient-to-br from-purple-500 to-purple-600" trendLabel="Across all projects" />
        <StatCard title="Updates This Month" value={stats.updatesSentThisMonth} icon={Send} iconBg="bg-gradient-to-br from-orange-500 to-rose-500" trendLabel="WhatsApp broadcasts" />
        <StatCard title="Active Projects" value={stats.activeProjects} icon={TrendingUp} iconBg="bg-gradient-to-br from-emerald-500 to-emerald-600" trendLabel="" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Active Projects */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-gray-900">Active Projects</h2>
            <Link to="/projects" className="text-sm text-orange-500 hover:text-orange-600 font-medium flex items-center gap-1">
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {projects.length === 0 ? (
               <Card className="text-center py-8 text-gray-500 text-sm">No active projects.</Card>
            ) : projects.filter(p => p.status === 'active').slice(0, 5).map(project => (
              <Card key={project.id} className="hover:shadow-md transition-shadow duration-200">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{project.name}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{project.location}</p>
                  </div>
                  <Badge status={project.status}>{project.status === 'active' ? 'In Progress' : project.status}</Badge>
                </div>
                <div className="flex items-center gap-3 mb-2">
                  <ProgressBar value={project.progress} className="flex-1" />
                  <span className="text-xs font-bold text-gray-700 w-10 text-right">{project.progress}%</span>
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-gray-400">{project.stage} Phase · {project.clientsCount} clients</p>
                  <Link to={`/projects/${project.id}`} className="text-xs text-orange-500 font-medium hover:underline">Open →</Link>
                </div>
              </Card>
            ))}
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-4">
          {/* Quick Actions */}
          <Card>
            <h2 className="text-base font-bold text-gray-900 mb-3">Quick Actions</h2>
            <div className="space-y-2">
              <Link to="/projects">
                <Button variant="secondary" className="w-full justify-start" icon={Plus}>
                  Add Project
                </Button>
              </Link>
              <Link to="/upload">
                <Button variant="primary" className="w-full justify-start" icon={Upload}>
                  Upload Site Update
                </Button>
              </Link>
              <Link to="/clients">
                <Button variant="secondary" className="w-full justify-start" icon={UserPlus}>
                  Add Client
                </Button>
              </Link>
            </div>
          </Card>

          {/* Activity Feed */}
          <Card>
            <h2 className="text-base font-bold text-gray-900 mb-3">Recent Activity</h2>
            <div className="space-y-3">
              {activity.length === 0 ? (
                <p className="text-sm text-gray-400 py-4 text-center">No recent activity.</p>
              ) : activity.map(item => (
                <div key={item.id} className="flex items-start gap-3">
                  <div className="mt-0.5 flex-shrink-0">{activityIcon(item.type)}</div>
                  <div className="min-w-0">
                    <p className="text-sm text-gray-700 leading-snug">{item.message}</p>
                    <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> <TimeAgo date={item.time} />
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
