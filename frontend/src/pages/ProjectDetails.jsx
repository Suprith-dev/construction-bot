import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Users, 
  CheckCircle, 
  Clock, 
  TrendingUp, 
  ExternalLink,
  Loader2,
  Calendar
} from 'lucide-react';
import { Card, Badge, EmptyState, Button } from '../components/ui';
import { formatDateTime, API_BASE } from '../lib/utils';
import { useAuth } from '../context/AuthContext';

export default function ProjectDetails() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { user: originalUser } = useAuth();
  const user = originalUser ? { ...originalUser, role: originalUser.role?.toLowerCase() } : null;

  const currentUser = originalUser;
  console.log("Current User:", currentUser);
  if (currentUser) {
    console.log("Role:", currentUser.role);
  }

  const [project, setProject] = useState(null);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [projectId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [pRes, rRes] = await Promise.all([
        fetch(`${API_BASE}/api/projects/${projectId}`, { credentials: 'include' }),
        fetch(`${API_BASE}/api/reports`, { credentials: 'include' })
      ]);
      
      const pData = await pRes.json();
      const rData = await rRes.json();

      if (pData.success) {
        setProject(pData.project);
      } else {
        // Fallback: If specific API fails, try finding in the full list
        console.warn("[ProjectDetails] Specific API failed, trying fallback list...");
        const fallbackRes = await fetch(`${API_BASE}/api/projects`, { credentials: 'include' });
        const fallbackData = await fallbackRes.json();
        if (fallbackData.success) {
          const found = fallbackData.projects.find(p => p.id === projectId);
          if (found) {
            setProject(found);
          }
        }
      }

      if (rData.success) {
        // Filter reports to only show for this project
        const projectReports = rData.reports.filter(r => r.projectId === projectId);
        setReports(projectReports);
      }
    } catch (err) {
      console.error("Failed to fetch project details", err);
    } finally {
      setLoading(false);
    }
  };

  const handleArchive = async () => {
    if (!window.confirm("⚠️ Are you sure you want to archive this project?\nThis will hide it from active views and prevent new updates.")) return;

    try {
      const res = await fetch(`${API_BASE}/api/projects/${projectId}/archive`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      });
      const data = await res.json();
      if (data.success) {
        alert("Project archived successfully.");
        navigate('/projects');
      } else {
        alert(data.error || "Failed to archive project");
      }
    } catch (err) {
      console.error(err);
      alert("An error occurred while archiving the project.");
    }
  };

  const handleRestore = async () => {
    if (!window.confirm("Are you sure you want to restore this project to active status?")) return;

    try {
      const res = await fetch(`${API_BASE}/api/projects/${projectId}/restore`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      });
      const data = await res.json();
      if (data.success) {
        alert("Project restored successfully.");
        fetchData();
      } else {
        alert(data.error || "Failed to restore project");
      }
    } catch (err) {
      console.error(err);
      alert("An error occurred while restoring the project.");
    }
  };

  const handlePermanentDelete = async () => {
    const confirmationText = 
      "Delete Project Permanently?\n\n" +
      "This action cannot be undone.\n\n" +
      "All project data, clients, reports, analysis history, updates and delivery logs will be permanently removed.\n\n" +
      "Type DELETE to continue.";
    
    const userInput = window.prompt(confirmationText);
    if (userInput !== "DELETE") {
      alert("Verification failed. Project was not deleted.");
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/projects/${projectId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      });
      const data = await res.json();
      if (data.success) {
        alert("Project permanently deleted.");
        navigate('/projects');
      } else {
        alert(data.error || "Failed to delete project");
      }
    } catch (err) {
      console.error(err);
      alert("An error occurred while deleting the project.");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    );
  }

  if (!project) {
    return (
      <EmptyState 
        title="Project not found" 
        description="The project you are looking for does not exist or has been removed."
        action={<Link to="/projects" className="text-orange-500 font-medium flex items-center gap-1 mt-4"><ArrowLeft className="w-4 h-4"/> Back to Projects</Link>}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/projects" className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-500">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{project?.name}</h1>
            <p className="text-sm text-gray-500">Project ID: {project?.id}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge status={project?.status || 'ACTIVE'}>
            {project?.status || 'ACTIVE'}
          </Badge>
          {(!project?.status || project?.status?.toUpperCase() === 'ACTIVE') ? (
            <>
              <button 
                onClick={handleArchive}
                className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-medium transition-colors shadow-sm"
              >
                📦 Archive Project
              </button>
              {user?.role === "super_admin" && (
                <Button
                  variant="destructive"
                  onClick={handlePermanentDelete}
                >
                  🗑 Delete Permanently
                </Button>
              )}
              <button className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-sm font-medium transition-colors shadow-sm">
                <TrendingUp className="w-4 h-4" />
                New Update
              </button>
            </>
          ) : (
            <>
              <button 
                onClick={handleRestore}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-sm font-medium transition-colors shadow-sm"
              >
                ♻️ Restore
              </button>
              {user?.role === "super_admin" && (
                <Button
                  variant="destructive"
                  onClick={handlePermanentDelete}
                >
                  🗑 Delete Permanently
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-5 flex items-center gap-4 border-none shadow-sm bg-blue-50/50">
          <div className="w-12 h-12 rounded-2xl bg-blue-500 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-blue-600/70">Total Clients</p>
            <p className="text-2xl font-bold text-blue-900">{project?.clientsCount || 0}</p>
          </div>
        </Card>

        <Card className="p-5 flex items-center gap-4 border-none shadow-sm bg-emerald-50/50">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-emerald-600/70">Current Progress</p>
            <p className="text-2xl font-bold text-emerald-900">{project?.progress || 0}%</p>
          </div>
        </Card>

        <Card className="p-5 flex items-center gap-4 border-none shadow-sm bg-orange-50/50">
          <div className="w-12 h-12 rounded-2xl bg-orange-500 flex items-center justify-center text-white shadow-lg shadow-orange-500/20">
            <CheckCircle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-orange-600/70">Total Reports</p>
            <p className="text-2xl font-bold text-orange-900">{reports?.length || 0}</p>
          </div>
        </Card>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Timeline */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <Clock className="w-5 h-5 text-orange-500" />
            Project Timeline
          </h2>
          
          {reports?.length === 0 ? (
            <Card className="p-8 text-center border-dashed">
              <p className="text-gray-400 italic text-sm">No updates have been posted for this project yet.</p>
            </Card>
          ) : (
            <div className="space-y-4 relative before:absolute before:left-6 before:top-2 before:bottom-2 before:w-0.5 before:bg-gray-100">
              {reports?.map((report, idx) => (
                <div key={report?.id || idx} className="relative pl-12">
                  <div className={`absolute left-4 top-1 w-4 h-4 rounded-full border-2 border-white ring-2 ${idx === 0 ? 'bg-orange-500 ring-orange-100' : 'bg-gray-300 ring-gray-100'}`} />
                  <Card className="p-4 hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start mb-2">
                      <p className="text-xs text-gray-400 flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {report?.date ? formatDateTime(report.date) : 'Unknown Date'}
                      </p>
                      <div className="flex items-center gap-2">
                        {report?.deliveryReports?.map((dr, i) => (
                           <div key={i} className="flex items-center gap-1">
                             <span className={`w-2 h-2 rounded-full ${dr.status === 'read' ? 'bg-blue-500' : dr.status === 'delivered' ? 'bg-emerald-500' : 'bg-gray-300'}`} />
                             <span className="text-[10px] text-gray-400 uppercase font-bold">{dr.status}</span>
                           </div>
                        ))}
                        <Badge status={report?.status}>{report?.stage || 'Update'}</Badge>
                      </div>
                    </div>
                    <p className="text-sm text-gray-700 leading-relaxed line-clamp-3">{report?.summary}</p>
                    <div className="mt-3 pt-3 border-t flex items-center justify-between text-xs text-gray-500">
                      <div className="flex items-center gap-2">
                        <span>{report?.clientsSent || 0} clients notified</span>
                        <button 
                          onClick={async () => {
                            const res = await fetch(`${API_BASE}/api/updates/${report.id}/sync`, { credentials: 'include' });
                            const data = await res.json();
                            if (data.success) fetchData();
                          }}
                          className="text-orange-500 hover:underline font-medium"
                        >
                          Sync Status
                        </button>
                      </div>
                      <span className="font-medium text-orange-500">{report?.progress || 0}% Complete</span>
                    </div>
                  </Card>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Info Sidebar */}
        <div className="space-y-6">
          <Card className="p-5 overflow-hidden">
            <h3 className="font-bold text-gray-900 mb-4">Project Overview</h3>
            <div className="aspect-video rounded-xl overflow-hidden bg-gray-100 mb-4 border border-gray-100">
              {project?.referenceImageUrl ? (
                <img 
                  src={`${project.referenceImageUrl}`} 
                  alt="Reference" 
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-300">
                  <TrendingUp className="w-10 h-10" />
                </div>
              )}
            </div>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Start Date</span>
                <span className="font-medium text-gray-900">{project?.startDate ? new Date(project.startDate).toLocaleDateString() : 'N/A'}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Last Update</span>
                <span className="font-medium text-gray-900">{reports?.[0] ? formatDateTime(reports[0].date) : 'Never'}</span>
              </div>
            </div>
          </Card>

          {/* Builders Card */}
          <Card className="p-5">
            <h3 className="font-bold text-gray-900 mb-4">Builders</h3>
            {project.builders && project.builders.length > 0 ? (
              <ul className="space-y-2.5">
                {project.builders.map(b => (
                  <li key={b.id} className="flex flex-col text-sm border-b border-gray-50 pb-2 last:border-0 last:pb-0">
                    <span className="font-semibold text-gray-800">• {b.name}</span>
                    <span className="text-xs text-gray-400 pl-3">{b.email || b.phone}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-gray-400 italic">No builders assigned to this project.</p>
            )}
          </Card>

          {/* Clients Card */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-gray-900">Clients</h3>
              <Link to="/clients" className="text-xs text-orange-500 hover:underline">Manage All</Link>
            </div>
            {project.clients && project.clients.length > 0 ? (
              <ul className="space-y-2.5">
                {project.clients.map(c => (
                  <li key={c.id} className="flex flex-col text-sm border-b border-gray-50 pb-2 last:border-0 last:pb-0">
                    <span className="font-semibold text-gray-800">• {c.name}</span>
                    <span className="text-xs text-gray-400 pl-3">{c.email || c.phone}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-gray-400 italic">No clients assigned to this project.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
