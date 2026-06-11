import { useState, useEffect } from 'react';
import { 
  Shield, Plus, Lock, CheckCircle, XCircle, Search, Loader2, Mail, 
  Building, Phone, FolderPlus, Trash2, Edit3, Eye, Clock, Key, CreditCard, RotateCcw, AlertTriangle, Send
} from 'lucide-react';
import { Card, Badge, Button, EmptyState } from '../components/ui';
import { formatDateTime } from '../lib/utils';
import { api } from '../api/apiClient';
import { RadioGroup, FormControlLabel, Radio } from '@mui/material';
import { motion, AnimatePresence } from 'framer-motion';

export default function Builders() {
  const [builders, setBuilders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  
  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  
  // CRUD actions state
  const [creating, setCreating] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [selectedBuilder, setSelectedBuilder] = useState(null);
  const [builderStats, setBuilderStats] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [newCredentials, setNewCredentials] = useState(null);
  const [restoreCandidate, setRestoreCandidate] = useState(null);

  // Forms state
  const [addForm, setAddForm] = useState({ name: '', companyName: '', email: '', phone: '', projectName: '', plan: 'free', projectMode: 'create', assignedProjectId: '' });
  const [editForm, setEditForm] = useState({ name: '', companyName: '', email: '', phone: '', plan: 'free', status: 'active', projectId: '' });
  const [projectsList, setProjectsList] = useState([]);

  useEffect(() => {
    fetchBuilders();
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    try {
      const res = await api.get('/api/projects');
      if (res.success) setProjectsList(res.projects);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchBuilders = async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/builders');
      if (res.success) setBuilders(res.builders);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async () => {
    if (!restoreCandidate) return;
    setCreating(true);
    try {
      const res = await api.post(`/api/builders/${restoreCandidate.userId}/restore`, restoreCandidate.formData);
      if (res.success) {
        alert('Builder account restored successfully!');
        setRestoreCandidate(null);
        setShowAddModal(false);
        fetchBuilders();
      } else {
        alert(res.error || 'Failed to restore builder');
      }
    } catch (err) {
      alert(err.error || err.message || 'Error restoring builder');
    } finally {
      setCreating(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    setNewCredentials(null);

    try {
      const res = await api.post('/api/builders', addForm);
      if (res.success) {
        setNewCredentials({
          phone: res.user.phone,
          password: res.temporaryPassword,
          email: res.user.email,
          deliveryStatus: res.deliveryStatus
        });
        setAddForm({ name: '', companyName: '', email: '', phone: '', projectName: '', plan: 'free', projectMode: 'create', assignedProjectId: '' });
        fetchBuilders();
        fetchProjects(); // Refresh projects list in case a new project was created
      } else {
        alert(res.error || 'Failed to onboard builder');
      }
    } catch (err) {
      if (err.raw && err.raw.restoreRequired) {
        setRestoreCandidate({
          userId: err.raw.userId,
          userType: 'builder',
          formData: addForm
        });
      } else {
        alert(err.error || err.message || 'Server error occurred');
      }
    } finally {
      setCreating(false);
    }
  };

  const handleEditOpen = (builder) => {
    setSelectedBuilder(builder);
    setEditForm({
      name: builder.name || '',
      companyName: builder.companyName || '',
      email: builder.email || '',
      phone: builder.phone || '',
      plan: builder.plan || 'free',
      status: builder.status || 'active',
      projectId: builder.projectId || ''
    });
    setShowEditModal(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setUpdating(true);
    try {
      const res = await api.put(`/api/builders/${selectedBuilder._id}`, editForm);
      if (res.success) {
        setShowEditModal(false);
        fetchBuilders();
      } else {
        alert(res.error || 'Failed to update builder');
      }
    } catch (err) {
      alert(err.error || err.message || 'Error updating builder');
    } finally {
      setUpdating(false);
    }
  };

  const handleViewDetails = async (builder) => {
    setSelectedBuilder(builder);
    setShowDetailsModal(true);
    setLoadingDetails(true);
    setBuilderStats(null);
    try {
      const res = await api.get(`/api/builders/${builder._id}`);
      if (res.success) {
        setBuilderStats(res.stats);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingDetails(false);
    }
  };

  const toggleStatus = async (builder) => {
    const newStatus = builder.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await api.put(`/api/builders/${builder._id}/status`, { status: newStatus });
      if (res.success) fetchBuilders();
      else alert(res.error);
    } catch (err) {
      alert(err.error || err.message || 'Error toggling builder status');
    }
  };

  const resetPassword = async (builder) => {
    if (!window.confirm(`Are you sure you want to reset the password for ${builder.name || builder.phone}?`)) return;
    try {
      const res = await api.put(`/api/builders/${builder._id}/reset-password`);
      if (res.success) {
        alert(`Password reset successfully!\n\nTemporary Password: ${res.temporaryPassword}`);
      } else {
        alert(res.error);
      }
    } catch (err) {
      alert(err.error || err.message || 'Error resetting password');
    }
  };

  const handleResendInvite = async (builder) => {
    if (!window.confirm(`Are you sure you want to resend the invitation to ${builder.name || builder.phone}? This will generate a new temporary password.`)) return;
    try {
      const res = await api.post(`/api/builders/${builder._id}/resend-invite`);
      if (res.success) {
        setNewCredentials({
          phone: builder.phone,
          email: builder.email,
          password: res.temporaryPassword,
          deliveryStatus: res.deliveryStatus,
          isResend: true
        });
        setShowAddModal(true);
      } else {
        alert(res.error || 'Failed to resend invitation');
      }
    } catch (err) {
      alert(err.error || err.message || 'Error resending invitation');
    }
  };

  const handleDelete = async (builder) => {
    if (!window.confirm(`⚠️ WARNING: Are you sure you want to delete builder ${builder.name || builder.phone}?\nThis will soft-delete their profile node.`)) return;
    try {
      const res = await api.delete(`/api/builders/${builder._id}`);
      if (res.success) {
        fetchBuilders();
      } else {
        alert(res.error);
      }
    } catch (err) {
      alert(err.error || err.message || 'Error deleting builder');
    }
  };

  const filtered = builders.filter(b => 
    b.phone.includes(query) || 
    (b.name && b.name.toLowerCase().includes(query.toLowerCase())) ||
    (b.companyName && b.companyName.toLowerCase().includes(query.toLowerCase())) ||
    (b.email && b.email.toLowerCase().includes(query.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      {/* SaaS Dashboard Title Bar */}
      <div className="relative overflow-hidden rounded-3xl bg-slate-900 p-8 text-white shadow-xl">
        <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-orange-500/20 to-rose-500/20 rounded-full blur-3xl -translate-y-1/3 translate-x-1/3"></div>
        <div className="relative z-10 space-y-2">
          <div className="flex items-center gap-2 text-orange-400 text-xs font-bold uppercase tracking-widest">
            <Shield className="w-4.5 h-4.5" /> Commercial SaaS Node Provisioning
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight">Builder Nodes Management</h1>
          <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
            Provision builder organizations, map subscription plans, audit system logs, and inspect active construction projects.
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-400" />
          <input
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-100 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            placeholder="Search builders by phone, email, project, or company..."
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>
        <Button icon={Plus} className="shadow-sm h-11 text-sm bg-orange-600 hover:bg-orange-700 text-white" onClick={() => { setShowAddModal(true); setNewCredentials(null); }}>
          Onboard Builder
        </Button>
      </div>

      {/* Main Table Grid */}
      <Card className="p-0 overflow-hidden border border-gray-50 shadow-sm rounded-2xl bg-white">
        {loading ? (
          <div className="flex justify-center p-16"><Loader2 className="w-10 h-10 animate-spin text-orange-500" /></div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={Shield} title="No Builders Provisioned" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-50 bg-gray-50/50">
                  <th className="text-left text-xs font-bold text-gray-400 uppercase tracking-wider px-6 py-4">Builder Node</th>
                  <th className="text-left text-xs font-bold text-gray-400 uppercase tracking-wider px-6 py-4">Company</th>
                  <th className="text-left text-xs font-bold text-gray-400 uppercase tracking-wider px-6 py-4">Project ID</th>
                  <th className="text-left text-xs font-bold text-gray-400 uppercase tracking-wider px-6 py-4">SaaS Plan</th>
                  <th className="text-left text-xs font-bold text-gray-400 uppercase tracking-wider px-6 py-4">Status</th>
                  <th className="text-right text-xs font-bold text-gray-400 uppercase tracking-wider px-6 py-4">Node Operations</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map(b => (
                  <tr key={b._id} className="hover:bg-gray-50/20 transition-colors">
                    <td className="px-6 py-4">
                      <div className="space-y-0.5">
                        <p className="font-semibold text-gray-900 text-sm">{b.name || 'Unnamed Builder'}</p>
                        <p className="text-xs text-gray-500 font-mono flex items-center gap-1">
                          <Phone className="w-3 h-3 text-gray-400" /> {b.phone}
                        </p>
                        {b.email && (
                          <p className="text-xs text-gray-400 flex items-center gap-1">
                            <Mail className="w-3 h-3 text-gray-400" /> {b.email}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-600 font-medium">{b.companyName || '-'}</td>
                    <td className="px-6 py-4 font-mono text-xs text-gray-500">{b.projectId || 'N/A'}</td>
                    <td className="px-6 py-4">
                      <Badge className={
                        b.plan === 'Enterprise' ? 'bg-purple-50 text-purple-700 border border-purple-100' :
                        b.plan === 'Professional' ? 'bg-blue-50 text-blue-700 border border-blue-100' :
                        b.plan === 'Starter' ? 'bg-indigo-50 text-indigo-700 border border-indigo-100' :
                        'bg-gray-50 text-gray-600 border border-gray-200'
                      }>
                        {b.plan || 'Free'}
                      </Badge>
                    </td>
                    <td className="px-6 py-4">
                      <Badge status={b.status}>{b.status}</Badge>
                    </td>
                    <td className="px-6 py-4 text-right space-x-1">
                      <button onClick={() => handleViewDetails(b)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors" title="View Node Details">
                        <Eye className="w-4.5 h-4.5" />
                      </button>
                      <button onClick={() => handleEditOpen(b)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors" title="Edit Node parameters">
                        <Edit3 className="w-4.5 h-4.5" />
                      </button>
                      <button onClick={() => toggleStatus(b)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors" title="Suspend / Activate Node">
                        {b.status === 'active' ? <XCircle className="w-4.5 h-4.5 text-amber-500"/> : <CheckCircle className="w-4.5 h-4.5 text-emerald-500"/>}
                      </button>
                      <button onClick={() => resetPassword(b)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors" title="Reset Hashed Credentials">
                        <Key className="w-4.5 h-4.5" />
                      </button>
                      <button onClick={() => handleResendInvite(b)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-orange-600 transition-colors" title="Resend Invitation">
                        <Send className="w-4.5 h-4.5" />
                      </button>
                      <button onClick={() => handleDelete(b)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-red-500 transition-colors" title="Soft Delete Node">
                        <Trash2 className="w-4.5 h-4.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Onboard Builder Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <Card className="w-full max-w-lg p-6 rounded-3xl shadow-xl bg-white border border-gray-100 animate-in zoom-in-95 duration-150">
            {!newCredentials ? (
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="border-b border-gray-50 pb-3 flex justify-between items-start">
                  <div>
                    <h3 className="text-base font-bold text-gray-900">Provision New Builder Node</h3>
                    <p className="text-xs text-gray-400">Specify system attributes to allocate projects & credentials.</p>
                  </div>
                  <button type="button" onClick={() => setShowAddModal(false)} className="text-gray-400 hover:text-gray-600 text-lg">×</button>
                </div>
                
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Full Name</label>
                    <input 
                      required 
                      value={addForm.name} 
                      onChange={e=>setAddForm({...addForm, name: e.target.value})} 
                      placeholder="Builder Manager Name"
                      className="w-full px-3 py-2 text-sm border border-gray-100 bg-gray-50/50 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all" 
                    />
                  </div>
                  
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Company Name</label>
                    <input 
                      required 
                      value={addForm.companyName} 
                      onChange={e=>setAddForm({...addForm, companyName: e.target.value})} 
                      placeholder="E.g. Apex Infra"
                      className="w-full px-3 py-2 text-sm border border-gray-100 bg-gray-50/50 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all" 
                    />
                  </div>
                  
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Email</label>
                    <input 
                      type="email"
                      required 
                      value={addForm.email} 
                      onChange={e=>setAddForm({...addForm, email: e.target.value})} 
                      placeholder="builder@company.com"
                      className="w-full px-3 py-2 text-sm border border-gray-100 bg-gray-50/50 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all" 
                    />
                  </div>
                  
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">WhatsApp Phone</label>
                    <input 
                      required 
                      value={addForm.phone} 
                      onChange={e=>setAddForm({...addForm, phone: e.target.value})} 
                      placeholder="+91..."
                      className="w-full px-3 py-2 text-sm border border-gray-100 bg-gray-50/50 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all" 
                    />
                  </div>

                  <div className="col-span-2 space-y-2 border-t border-gray-50 pt-3">
                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Project Assignment</label>
                    <RadioGroup
                      row
                      value={addForm.projectMode}
                      onChange={e => setAddForm({ ...addForm, projectMode: e.target.value })}
                    >
                      <FormControlLabel 
                        value="create" 
                        control={<Radio size="small" sx={{ color: '#ea580c', '&.Mui-checked': { color: '#ea580c' } }} />} 
                        label={<span className="text-sm font-medium text-gray-700">Create New Project</span>} 
                      />
                      <FormControlLabel 
                        value="assign" 
                        control={<Radio size="small" sx={{ color: '#ea580c', '&.Mui-checked': { color: '#ea580c' } }} />} 
                        label={<span className="text-sm font-medium text-gray-700">Assign Existing Project</span>} 
                      />
                    </RadioGroup>
                  </div>

                  <div className="col-span-2">
                    <AnimatePresence mode="wait">
                      {addForm.projectMode === 'create' ? (
                        <motion.div
                          key="create-field"
                          initial={{ opacity: 0, y: -8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.15 }}
                          className="space-y-1"
                        >
                          <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">New Project Name <span className="text-red-500">*</span></label>
                          <input 
                            required={addForm.projectMode === 'create'}
                            value={addForm.projectName} 
                            onChange={e=>setAddForm({...addForm, projectName: e.target.value})} 
                            placeholder="E.g. Skyline Construction"
                            className="w-full px-3 py-2 text-sm border border-gray-100 bg-gray-50/50 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all" 
                          />
                        </motion.div>
                      ) : (
                        <motion.div
                          key="assign-field"
                          initial={{ opacity: 0, y: -8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.15 }}
                          className="space-y-1"
                        >
                          <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Select Existing Project <span className="text-red-500">*</span></label>
                          <select
                            required={addForm.projectMode === 'assign'}
                            value={addForm.assignedProjectId}
                            onChange={e => setAddForm({ ...addForm, assignedProjectId: e.target.value })}
                            className="w-full px-3 py-2 text-sm border border-gray-100 bg-gray-50/50 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all"
                          >
                            <option value="">-- Select Project --</option>
                            {projectsList.map(p => (
                              <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                          </select>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Subscription Plan</label>
                    <select
                      value={addForm.plan}
                      onChange={e=>setAddForm({...addForm, plan: e.target.value})}
                      className="w-full px-3 py-2 text-sm border border-gray-100 bg-gray-50/50 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all"
                    >
                      <option value="free">Free Trial</option>
                      <option value="Starter">Starter Plan</option>
                      <option value="Professional">Professional Plan</option>
                      <option value="Enterprise">Enterprise Plan</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-50">
                  <Button type="button" variant="secondary" className="h-10 text-sm" onClick={() => setShowAddModal(false)}>Cancel</Button>
                  <Button type="submit" className="h-10 text-sm bg-orange-600 hover:bg-orange-700 text-white" loading={creating}>Provision Node</Button>
                </div>
              </form>
            ) : (
              <div className="text-center space-y-4 py-4">
                <div className="w-12 h-12 bg-emerald-50 border border-emerald-100 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle className="w-6 h-6 text-emerald-600" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-900">
                    {newCredentials.isResend ? 'Invitation Resent' : 'Credentials successfully created.'}
                  </h3>
                  <div className="mt-2 text-xs text-gray-600 space-y-1 inline-block text-left bg-gray-50/80 p-3 rounded-xl border border-gray-100 w-full">
                    <p className="font-bold text-slate-500 uppercase tracking-wide text-[9px] mb-1.5">Invitation delivery status:</p>
                    {newCredentials.deliveryStatus?.emailSent ? (
                      <p className="text-emerald-600 font-medium flex items-center gap-1">✓ Email Sent</p>
                    ) : (
                      <>
                        <p className="text-emerald-600 font-medium flex items-center gap-1">✓ Account Created</p>
                        <p className="text-amber-600 font-medium flex items-center gap-1">⚠ Email Failed</p>
                      </>
                    )}
                    {newCredentials.deliveryStatus?.whatsappSent ? (
                      <p className="text-emerald-600 font-medium flex items-center gap-1">✓ WhatsApp Sent</p>
                    ) : (
                      <p className="text-amber-600 font-medium flex items-center gap-1">⚠ WhatsApp Failed</p>
                    )}
                  </div>
                </div>
                <div className="bg-gray-50 border border-gray-100 p-4 rounded-2xl text-left space-y-2">
                  <p className="text-xs text-gray-500 font-mono">Username/Email: <strong className="font-mono text-gray-900">{newCredentials.email}</strong></p>
                  <p className="text-xs text-gray-500 font-mono">Phone ID: <strong className="font-mono text-gray-900">{newCredentials.phone}</strong></p>
                  <p className="text-xs text-gray-500 font-mono">Temporary Password: <strong className="font-mono text-gray-900 text-base">{newCredentials.password}</strong></p>
                </div>
                <p className="text-[10px] text-amber-600 font-medium">Please check Twilio logs or builder email/WhatsApp for receipt confirmation.</p>
                <Button className="w-full h-11 text-sm mt-4 bg-orange-600 hover:bg-orange-700 text-white" onClick={() => setShowAddModal(false)}>Close</Button>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Edit Builder Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <Card className="w-full max-w-lg p-6 rounded-3xl shadow-xl bg-white border border-gray-100 animate-in zoom-in-95 duration-150">
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div className="border-b border-gray-50 pb-3 flex justify-between items-start">
                <div>
                  <h3 className="text-base font-bold text-gray-900">Edit Builder Parameters</h3>
                  <p className="text-xs text-gray-400">Modify properties of the active builder nodes.</p>
                </div>
                <button type="button" onClick={() => setShowEditModal(false)} className="text-gray-400 hover:text-gray-600 text-lg">×</button>
              </div>
              
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Full Name</label>
                  <input 
                    required 
                    value={editForm.name} 
                    onChange={e=>setEditForm({...editForm, name: e.target.value})} 
                    className="w-full px-3 py-2 text-sm border border-gray-100 bg-gray-50/50 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all" 
                  />
                </div>
                
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Company Name</label>
                  <input 
                    required 
                    value={editForm.companyName} 
                    onChange={e=>setEditForm({...editForm, companyName: e.target.value})} 
                    className="w-full px-3 py-2 text-sm border border-gray-100 bg-gray-50/50 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all" 
                  />
                </div>
                
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Email</label>
                  <input 
                    type="email"
                    required 
                    value={editForm.email} 
                    onChange={e=>setEditForm({...editForm, email: e.target.value})} 
                    className="w-full px-3 py-2 text-sm border border-gray-100 bg-gray-50/50 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all" 
                  />
                </div>
                
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">WhatsApp Phone</label>
                  <input 
                    required 
                    value={editForm.phone} 
                    onChange={e=>setEditForm({...editForm, phone: e.target.value})} 
                    className="w-full px-3 py-2 text-sm border border-gray-100 bg-gray-50/50 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all" 
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Assigned Project Code</label>
                  <input 
                    value={editForm.projectId} 
                    onChange={e=>setEditForm({...editForm, projectId: e.target.value})} 
                    className="w-full px-3 py-2 text-sm border border-gray-100 bg-gray-50/50 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all" 
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Subscription Plan</label>
                  <select
                    value={editForm.plan}
                    onChange={e=>setEditForm({...editForm, plan: e.target.value})}
                    className="w-full px-3 py-2 text-sm border border-gray-100 bg-gray-50/50 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all"
                  >
                    <option value="free">Free Trial</option>
                    <option value="Starter">Starter</option>
                    <option value="Professional">Professional</option>
                    <option value="Enterprise">Enterprise</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Status</label>
                  <select
                    value={editForm.status}
                    onChange={e=>setEditForm({...editForm, status: e.target.value})}
                    className="w-full px-3 py-2 text-sm border border-gray-100 bg-gray-50/50 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-50">
                <Button type="button" variant="secondary" className="h-10 text-sm" onClick={() => setShowEditModal(false)}>Cancel</Button>
                <Button type="submit" className="h-10 text-sm bg-orange-600 hover:bg-orange-700 text-white" loading={updating}>Save Changes</Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Details / Audit Modal */}
      {showDetailsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <Card className="w-full max-w-xl p-6 rounded-3xl shadow-xl bg-white border border-gray-100 animate-in zoom-in-95 duration-150">
            <div className="border-b border-gray-50 pb-3 flex justify-between items-start">
              <div>
                <h3 className="text-base font-bold text-gray-900">Builder Node Details</h3>
                <p className="text-xs text-gray-400">Complete SaaS configuration metrics & logins.</p>
              </div>
              <button type="button" onClick={() => setShowDetailsModal(false)} className="text-gray-400 hover:text-gray-600 text-lg">×</button>
            </div>

            {loadingDetails ? (
              <div className="flex justify-center p-12"><Loader2 className="w-8 h-8 animate-spin text-orange-500" /></div>
            ) : !selectedBuilder ? (
              <p className="text-sm text-gray-400 py-6 text-center">Failed to load details.</p>
            ) : (
              <div className="space-y-5 mt-4">
                {/* Stats Summary Grid */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-gray-50/50 p-3 rounded-2xl text-center border border-gray-100">
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Assigned Clients</p>
                    <p className="text-xl font-extrabold text-gray-800 mt-1">{builderStats?.clientsCount || 0}</p>
                  </div>
                  <div className="bg-gray-50/50 p-3 rounded-2xl text-center border border-gray-100">
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Reports compiled</p>
                    <p className="text-xl font-extrabold text-gray-800 mt-1">{builderStats?.reportsCount || 0}</p>
                  </div>
                  <div className="bg-gray-50/50 p-3 rounded-2xl text-center border border-gray-100">
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Project Name</p>
                    <p className="text-xs font-semibold text-gray-700 mt-2.5 truncate">{builderStats?.projectName || 'No Project'}</p>
                  </div>
                </div>

                {/* Subscriptions detail */}
                <div className="space-y-2.5 border-t border-gray-50 pt-4">
                  <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wide flex items-center gap-1.5"><CreditCard className="w-4 h-4 text-gray-400"/> Subscription Details</h4>
                  <div className="bg-slate-900 text-white rounded-2xl p-4 space-y-2 shadow-sm font-sans text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Current Plan:</span>
                      <span className="font-bold text-orange-400">{selectedBuilder.plan || 'Free'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Subscription Status:</span>
                      <span className="font-medium text-slate-200 capitalize">{selectedBuilder.subscriptionStatus || 'Trialing'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Expiration Date:</span>
                      <span>{selectedBuilder.trialEndDate ? new Date(selectedBuilder.trialEndDate).toLocaleDateString() : '30-day Free Trial'}</span>
                    </div>
                  </div>
                </div>

                {/* Last login history */}
                <div className="space-y-2 border-t border-gray-50 pt-4">
                  <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wide flex items-center gap-1.5"><Clock className="w-4 h-4 text-gray-400"/> Last Node Login Session</h4>
                  {builderStats?.lastLogin ? (
                    <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 font-mono text-[11px] text-gray-700 space-y-1">
                      <p><strong>Timestamp:</strong> {formatDateTime(builderStats.lastLogin.timestamp)}</p>
                      <p><strong>IP Address:</strong> {builderStats.lastLogin.ipAddress || 'unknown'}</p>
                      <p className="truncate"><strong>User Agent:</strong> {builderStats.lastLogin.userAgent || 'unknown'}</p>
                    </div>
                  ) : (
                    <p className="text-xs text-gray-400 italic">No login sessions recorded yet.</p>
                  )}
                </div>

                <div className="flex justify-end pt-2">
                  <Button className="h-10 text-sm bg-slate-900 text-white hover:bg-slate-800" onClick={() => setShowDetailsModal(false)}>Close</Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}
      {/* Restore Confirmation Modal */}
      {restoreCandidate && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <Card className="w-full max-w-sm p-6 rounded-3xl shadow-xl bg-white border border-gray-100 text-center space-y-4 animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 bg-orange-50 border border-orange-100 rounded-full flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6 text-orange-600" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">Restore Account?</h3>
              <p className="text-xs text-gray-500 mt-1">This account was previously deleted. Would you like to restore it?</p>
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <Button className="w-full h-10 text-sm bg-orange-600 hover:bg-orange-700 text-white" onClick={handleRestore} loading={creating}>Restore Account</Button>
              <Button variant="secondary" className="w-full h-10 text-sm" onClick={() => setRestoreCandidate(null)}>Cancel</Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
