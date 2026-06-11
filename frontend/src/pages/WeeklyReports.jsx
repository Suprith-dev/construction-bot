import { useState, useEffect } from 'react';
import { FileSpreadsheet, Search, Calendar, RefreshCw, AlertTriangle } from 'lucide-react';
import { Card, EmptyState, Button } from '../components/ui';
import { formatDate, cn, API_BASE } from '../lib/utils';

export default function WeeklyReports() {
  const [reports, setReports] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState(null);
  const [query, setQuery] = useState('');
  const [projectFilter, setProjectFilter] = useState('ALL');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [reportsRes, projectsRes] = await Promise.all([
        fetch(`${API_BASE}/api/weekly-reports`, { credentials: 'include' }),
        fetch(`${API_BASE}/api/projects`, { credentials: 'include' })
      ]);
      
      const reportsData = await reportsRes.json();
      const projectsData = await projectsRes.json();

      if (reportsData.success) {
        setReports(reportsData.reports);
      }
      if (projectsData.success) {
        setProjects(projectsData.projects);
      }
    } catch (err) {
      console.error("Failed to fetch weekly reports data:", err);
    } finally {
      setLoading(false);
    }
  };

  const getWeekNum = (dateStr) => {
    const date = new Date(dateStr);
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  };

  const handleDownload = async (report) => {
    try {
      setDownloadingId(report._id);
      const res = await fetch(`${API_BASE}/api/weekly-reports/${report._id}/download`, {
        credentials: 'include'
      });

      if (!res.ok) {
        throw new Error('Failed to download report');
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      
      const contentDisposition = res.headers.get('content-disposition');
      let filename = `Weekly_Report_${report.projectName}_${new Date(report.weekEnd).toISOString().slice(0, 10)}.xlsx`;
      
      if (contentDisposition) {
        const matches = /filename="?([^"]+)"?/.exec(contentDisposition);
        if (matches && matches[1]) {
          filename = matches[1];
        }
      }

      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      alert('Could not download Excel file. Please try again.');
    } finally {
      setDownloadingId(null);
    }
  };

  const filteredReports = reports.filter(r => {
    const matchesProject = projectFilter === 'ALL' || r.projectId === projectFilter;
    const matchesQuery = 
      (r.projectName && r.projectName.toLowerCase().includes(query.toLowerCase())) ||
      (r.excelPath && r.excelPath.toLowerCase().includes(query.toLowerCase()));
    return matchesProject && matchesQuery;
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Weekly Builder Reports</h1>
          <p className="text-sm text-gray-500 mt-1">Download weekly site progress summaries compiled in Excel format.</p>
        </div>
        <Button 
          variant="secondary" 
          onClick={fetchData} 
          disabled={loading}
          icon={RefreshCw}
          className={cn(loading && 'animate-spin')}
        >
          Refresh
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 transition-all"
            placeholder="Search reports by project name..."
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>
        
        <select
          value={projectFilter}
          onChange={e => setProjectFilter(e.target.value)}
          className="w-full sm:w-56 px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 transition-all cursor-pointer"
        >
          <option value="ALL">All Projects</option>
          {projects.map(p => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>

      {/* Reports List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24">
          <RefreshCw className="w-10 h-10 animate-spin text-orange-500" />
          <p className="text-sm text-gray-500 mt-3 font-medium">Loading weekly reports...</p>
        </div>
      ) : filteredReports.length === 0 ? (
        <EmptyState 
          icon={FileSpreadsheet} 
          title="No weekly reports generated yet." 
          description={query || projectFilter !== 'ALL' ? "No reports match your filters. Try search adjustments." : "Reports will start appearing here every Saturday after 6:00 PM."} 
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredReports.map(report => {
            const weekNum = getWeekNum(report.weekStart);
            const isDownloading = downloadingId === report._id;

            return (
              <Card key={report._id} className="flex flex-col justify-between hover:shadow-md transition-shadow duration-200 border-l-4 border-l-orange-500">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="inline-flex items-center px-3 py-1 rounded-xl text-xs font-bold bg-orange-50 text-orange-600">
                      Week {weekNum}
                    </span>
                    <span className="text-[11px] text-gray-400 font-medium flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatDate(report.generatedAt)}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-gray-900 mb-1 truncate">
                    {report.projectName}
                  </h3>
                  
                  <div className="space-y-2 py-3">
                    <div className="flex items-center justify-between text-xs border-b border-gray-50 pb-2">
                      <span className="text-gray-400 font-medium">Total Updates</span>
                      <span className="text-gray-700 font-bold">{report.totalUpdates} Updates</span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-400 font-medium">Net Progress</span>
                      <span className={cn(
                        "font-bold px-2 py-0.5 rounded-lg text-xs",
                        report.netProgress >= 0 ? "text-emerald-700 bg-emerald-50" : "text-rose-700 bg-rose-50"
                      )}>
                        {report.netProgress >= 0 ? `+${report.netProgress}%` : `${report.netProgress}%`} Progress
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-50 mt-2">
                  <Button
                    variant="primary"
                    size="sm"
                    className="w-full text-xs font-bold py-2"
                    icon={FileSpreadsheet}
                    loading={isDownloading}
                    onClick={() => handleDownload(report)}
                  >
                    {isDownloading ? 'Downloading...' : 'Download Excel'}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {!loading && filteredReports.length > 0 && (
        <div className="flex items-center justify-between text-xs text-gray-400 font-medium pt-2">
          <span>Showing {filteredReports.length} reports</span>
        </div>
      )}
    </div>
  );
}
