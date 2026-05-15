import { useState, useEffect } from 'react';
import { Filter, Calendar, Search, CheckCircle, AlertTriangle, Loader2 } from 'lucide-react';
import { Card, Badge, EmptyState } from '../components/ui';
import { formatDateTime, cn, API_BASE } from '../lib/utils';

export default function ReportsHistory() {
  const [projectFilter, setProjectFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [reports, setReports] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [reportsRes, projectsRes] = await Promise.all([
        fetch(`${API_BASE}/api/reports`, { credentials: 'include' }),
        fetch(`${API_BASE}/api/projects`, { credentials: 'include' })
      ]);
      const reportsData = await reportsRes.json();
      const projectsData = await projectsRes.json();

      if (reportsData.success) setReports(reportsData.reports);
      if (projectsData.success) setProjects(projectsData.projects);
    } catch (err) {
      console.error("Failed to fetch reports/projects", err);
    } finally {
      setLoading(false);
    }
  };

  const filtered = reports.filter(r => {
    const matchesProject = projectFilter === 'ALL' || r.projectId === projectFilter;
    const matchesQuery = 
      (r.project && r.project.toLowerCase().includes(query.toLowerCase())) || 
      (r.summary && r.summary.toLowerCase().includes(query.toLowerCase()));
    return matchesProject && matchesQuery;
  });

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 transition-colors"
            placeholder="Search reports…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>
        <select
          value={projectFilter}
          onChange={e => setProjectFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 transition-colors"
        >
          <option value="ALL">All Projects</option>
          {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>

      {/* Report Cards */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <Loader2 className="w-8 h-8 animate-spin text-orange-400" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={Filter} title="No reports found" description="Try adjusting your filters." />
      ) : (
        <div className="space-y-3">
          {filtered.map(report => (
            <Card key={report.id} className="hover:shadow-md transition-shadow duration-200">
              <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                {/* Date column */}
                <div className="flex-shrink-0 text-center sm:text-left sm:w-32">
                  <p className="text-xs text-gray-400 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />{formatDateTime(report.date)}
                  </p>
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{report.project}</p>
                      <span className="text-xs text-gray-400">{report.stage} · {report.progress}% progress</span>
                    </div>
                    <Badge status={report.status}>{report.status}</Badge>
                  </div>
                  <p className="text-sm text-gray-600 leading-relaxed">{report.summary}</p>
                </div>

                {/* Delivery */}
                <div className="flex-shrink-0 text-right">
                  <div className={cn('flex items-center gap-1.5 text-xs font-medium', report.failed > 0 ? 'text-amber-600' : 'text-emerald-600')}>
                    {report.failed > 0 ? <AlertTriangle className="w-3.5 h-3.5" /> : <CheckCircle className="w-3.5 h-3.5" />}
                    {report.clientsSent} sent
                  </div>
                  {report.failed > 0 && (
                    <p className="text-xs text-red-400 mt-0.5">{report.failed} failed</p>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      {!loading && <p className="text-xs text-gray-400 text-right">{filtered.length} report{filtered.length !== 1 ? 's' : ''}</p>}
    </div>
  );
}
