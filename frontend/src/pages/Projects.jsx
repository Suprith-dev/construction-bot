import { useState, useEffect, useRef, useCallback } from 'react';
import { Search, Plus, Users, MapPin, TrendingUp, X, Upload, Loader2, Image as ImageIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, Badge, ProgressBar, Button, EmptyState } from '../components/ui';
import { cn } from '../lib/utils';
import { api } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';

export default function Projects() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('active'); // 'active' or 'archived'
  const [query, setQuery] = useState('');
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [showModal, setShowModal] = useState(false);
  const [creating, setCreating] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    projectName: '', location: '', towers: 1, floors: 1, completionDate: '', description: ''
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef();

  useEffect(() => {
    fetchProjects();
  }, [activeTab]);

  const fetchProjects = async () => {
    try {
      setLoading(true);
      const data = await api.get(`/api/projects?status=${activeTab.toUpperCase()}`);
      if (data.success) {
        setProjects(data.projects);
      }
    } catch (err) {
      console.error("Failed to fetch projects", err);
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (projectId) => {
    if (!window.confirm("Are you sure you want to restore this project to active status?")) return;
    try {
      const res = await api.request(`/api/projects/${projectId}/restore`, { method: 'PATCH' });
      if (res.success) {
        alert("Project restored successfully.");
        fetchProjects();
      } else {
        alert(res.error || "Failed to restore project");
      }
    } catch (err) {
      alert(err.message || "An error occurred");
    }
  };

  const handleDelete = async (projectId) => {
    if (!window.confirm("🚨 DANGER: Are you sure you want to PERMANENTLY delete this project?\nThis action CANNOT be undone!")) return;
    try {
      const res = await api.delete(`/api/projects/${projectId}`);
      if (res.success) {
        alert("Project permanently deleted.");
        fetchProjects();
      } else {
        alert(res.error || "Failed to delete project");
      }
    } catch (err) {
      alert(err.message || "An error occurred");
    }
  };

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) loadImage(file);
  }, []);

  const loadImage = (file) => {
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = (e) => setImagePreview(e.target.result);
    reader.readAsDataURL(file);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!formData.projectName || !imageFile) return;
    
    setCreating(true);
    try {
      const body = new FormData();
      Object.keys(formData).forEach(key => body.append(key, formData[key]));
      body.append('referenceImage', imageFile);

      const data = await api.post('/api/projects', body);
      if (data.success) {
        setShowModal(false);
        setFormData({ projectName: '', location: '', towers: 1, floors: 1, completionDate: '', description: '' });
        setImageFile(null);
        setImagePreview(null);
        fetchProjects();
      } else {
        alert(data.error || 'Failed to create project');
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setCreating(false);
    }
  };

  const filtered = projects.filter(p =>
    p.name.toLowerCase().includes(query.toLowerCase()) ||
    (p.location && p.location.toLowerCase().includes(query.toLowerCase()))
  );

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="flex border-b border-gray-150 gap-6">
        <button
          onClick={() => setActiveTab('active')}
          className={cn(
            'pb-3 text-sm font-semibold border-b-2 transition-colors focus:outline-none',
            activeTab === 'active'
              ? 'border-orange-500 text-orange-500 font-bold'
              : 'border-transparent text-gray-400 hover:text-gray-600'
          )}
        >
          Active Projects
        </button>
        <button
          onClick={() => setActiveTab('archived')}
          className={cn(
            'pb-3 text-sm font-semibold border-b-2 transition-colors focus:outline-none',
            activeTab === 'archived'
              ? 'border-orange-500 text-orange-500 font-bold'
              : 'border-transparent text-gray-400 hover:text-gray-600'
          )}
        >
          Archived Projects
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 transition-colors"
            placeholder="Search projects or locations…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>
        <Button icon={Plus} onClick={() => setShowModal(true)}>Create Project</Button>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-orange-400" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={Search} title="No projects found" description={`No results for "${query}"`} />
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(project => (
            <Card key={project.id} className="hover:shadow-lg transition-all duration-200 flex flex-col">
              {/* Top accent */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-900 leading-tight truncate">{project.name}</p>
                  <p className="text-xs text-gray-400 flex items-center gap-1 mt-1 truncate">
                    <MapPin className="w-3 h-3" />{project.location || 'No location set'}
                  </p>
                </div>
                <Badge status={project.status || 'ACTIVE'}>{project.status || 'ACTIVE'}</Badge>
              </div>

              {/* Progress */}
              <div className="mb-4">
                <div className="flex justify-between items-center mb-1.5">
                  <span className="text-xs text-gray-500 font-medium">{project.stage}</span>
                  <span className="text-xs font-bold text-gray-800">{project.progress}%</span>
                </div>
                <ProgressBar value={project.progress} />
              </div>

              {/* Stats */}
              <div className="flex items-center gap-4 mb-4 text-xs text-gray-500">
                <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" />{project.clientsCount} clients</span>
                <span className="flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5" />{project.updatesCount} updates</span>
              </div>

              {activeTab === 'active' ? (
                <Link to={`/projects/${project.id}`} className="mt-auto">
                  <Button variant="secondary" className="w-full" size="sm">
                    Open Project →
                  </Button>
                </Link>
              ) : (
                <div className="flex gap-2 mt-auto">
                  <Button 
                    variant="secondary" 
                    onClick={() => handleRestore(project.id)} 
                    className="flex-1"
                    size="sm"
                  >
                    ♻️ Restore
                  </Button>
                  {user?.role?.toUpperCase() === 'SUPER_ADMIN' && (
                    <Button 
                      variant="danger" 
                      onClick={() => handleDelete(project.id)} 
                      className="flex-1"
                      size="sm"
                    >
                      🗑️ Delete
                    </Button>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm">
          <Card className="w-full max-w-xl max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-gray-900">Create New Project</h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Project Name <span className="text-red-500">*</span></label>
                  <input required value={formData.projectName} onChange={e=>setFormData({...formData, projectName: e.target.value})} className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 outline-none" />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Location</label>
                  <input value={formData.location} onChange={e=>setFormData({...formData, location: e.target.value})} className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-orange-400/30 outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Total Towers</label>
                  <input type="number" min="1" value={formData.towers} onChange={e=>setFormData({...formData, towers: e.target.value})} className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-orange-400/30 outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Floors per Tower</label>
                  <input type="number" min="1" value={formData.floors} onChange={e=>setFormData({...formData, floors: e.target.value})} className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-orange-400/30 outline-none" />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Expected Completion Date</label>
                  <input type="date" value={formData.completionDate} onChange={e=>setFormData({...formData, completionDate: e.target.value})} className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-orange-400/30 outline-none" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Reference Architectural Image <span className="text-red-500">*</span></label>
                <p className="text-[10px] text-gray-500 mb-2">This image will be used by the AI to compare construction progress against the final design.</p>
                {imagePreview ? (
                  <div className="relative">
                    <img src={imagePreview} alt="preview" className="w-full h-40 object-cover rounded-xl border border-gray-100" />
                    <button type="button" onClick={() => { setImageFile(null); setImagePreview(null); }} className="absolute top-2 right-2 w-7 h-7 bg-black/60 rounded-full flex items-center justify-center text-white"><X className="w-3.5 h-3.5" /></button>
                  </div>
                ) : (
                  <div
                    onDragOver={e => { e.preventDefault(); setDragActive(true); }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={handleDrop}
                    onClick={() => inputRef.current?.click()}
                    className={cn('border-2 border-dashed rounded-xl h-32 flex flex-col items-center justify-center cursor-pointer transition-colors', dragActive ? 'border-orange-400 bg-orange-50' : 'border-gray-200 bg-gray-50')}
                  >
                    <ImageIcon className={cn('w-6 h-6 mb-2', dragActive ? 'text-orange-500' : 'text-gray-400')} />
                    <p className="text-sm font-medium text-gray-600">Drag & drop final design image</p>
                  </div>
                )}
                <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={e => { if (e.target.files?.[0]) loadImage(e.target.files[0]); }} />
              </div>

              <div className="flex justify-end gap-3 pt-4 mt-4 border-t border-gray-100">
                <Button type="button" variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
                <Button type="submit" loading={creating} disabled={creating || !formData.projectName || !imageFile}>Create Project</Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
