import { useState, useEffect, useRef } from 'react';
import { Search, UserPlus, Upload, MoreVertical, Pencil, Trash2, X, Loader2, Send, AlertTriangle, Mail, CheckCircle, RotateCcw } from 'lucide-react';
import { Card, Badge, Button, EmptyState } from '../components/ui';
import { formatDate } from '../lib/utils';
import { api } from '../api/apiClient';

export default function Clients() {
  const [query, setQuery] = useState('');
  const [clients, setClients] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [deletingClient, setDeletingClient] = useState(null);
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [restoreCandidate, setRestoreCandidate] = useState(null);
  const [formData, setFormData] = useState({
    name: '', phone: '', email: '', projectId: '', flatNo: '', status: 'active'
  });
  const [newCredentials, setNewCredentials] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchClients();
    fetchProjects();
  }, []);

  const fetchClients = async () => {
    try {
      const data = await api.get('/api/clients');
      if (data.success) setClients(data.clients);
    } catch (err) {
      console.error("Failed to fetch clients", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchProjects = async () => {
    try {
      const data = await api.get('/api/projects');
      if (data.success && data.projects.length > 0) {
        setProjects(data.projects);
        if (!formData.projectId) {
          setFormData(prev => ({ ...prev, projectId: data.projects[0].id }));
        }
      }
    } catch (err) {
      console.error("Failed to fetch projects", err);
    }
  };

  const openEditModal = (client) => {
    setEditingClient(client);
    setFormData({
      name: client.name,
      phone: client.phone,
      email: client.email || '',
      projectId: client.projectId,
      flatNo: client.flatNo === '-' ? '' : client.flatNo,
      status: client.status
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingClient(null);
    setNewCredentials(null);
    setFormData({ name: '', phone: '', email: '', projectId: projects[0]?.id || '', flatNo: '', status: 'active' });
  };

  const handleRestore = async () => {
    if (!restoreCandidate) return;
    setCreating(true);
    try {
      const res = await api.post(`/api/clients/${restoreCandidate.userId}/restore`, restoreCandidate.formData);
      if (res.success) {
        alert('Client account restored successfully!');
        setRestoreCandidate(null);
        closeModal();
        fetchClients();
      } else {
        alert(res.error || 'Failed to restore client');
      }
    } catch (err) {
      alert(err.error || err.message || 'Error restoring client');
    } finally {
      setCreating(false);
    }
  };

  const handleAction = async (e) => {
    e.preventDefault();
    if (!formData.phone || !formData.projectId) return;
    
    setCreating(true);
    const method = editingClient ? 'PUT' : 'POST';
    const url = editingClient ? `/api/clients/${editingClient.id}` : `/api/clients`;

    try {
      const data = await api.request(url, {
        method,
        body: formData
      });
      if (data.success) {
        if (method === 'POST') {
          setNewCredentials({
            phone: data.client.phone,
            email: data.client.email || '',
            password: data.temporaryPassword,
            deliveryStatus: data.deliveryStatus
          });
          fetchClients();
        } else {
          closeModal();
          fetchClients();
        }
      } else {
        alert(data.error || 'Operation failed');
      }
    } catch (err) {
      if (err.raw && err.raw.restoreRequired) {
        setRestoreCandidate({
          userId: err.raw.userId,
          userType: 'client',
          formData: formData
        });
      } else {
        const message = err?.error || err?.message || 'Failed to add client. Please try again.';
        alert(message);
      }
    } finally {
      setCreating(false);
    }
  };

  const handleResendInvite = async (client) => {
    if (!window.confirm(`Are you sure you want to resend the invitation to ${client.name || client.phone}? This will generate a new temporary password.`)) return;
    try {
      const res = await api.post(`/api/clients/${client.id}/resend-invite`);
      if (res.success) {
        setNewCredentials({
          phone: client.phone,
          email: client.email || '',
          password: res.temporaryPassword,
          deliveryStatus: res.deliveryStatus,
          isResend: true
        });
        setShowModal(true);
      } else {
        alert(res.error || 'Failed to resend invitation');
      }
    } catch (err) {
      alert(err.error || err.message || 'Error resending invitation');
    }
  };

  const handleDelete = async () => {
    if (!deletingClient) return;
    
    try {
      const data = await api.delete(`/api/clients/${deletingClient.id}`);
      if (data.success) {
        setDeletingClient(null);
        fetchClients();
      } else {
        alert(data.error || 'Failed to delete client');
      }
    } catch (err) {
      const message = err?.error || err?.message || 'Failed to delete client.';
      alert(message);
    }
  };

  const handleCsvImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setImporting(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const data = await api.post('/api/clients/bulk', formData);
      if (data.success) {
        alert(`Successfully imported: ${data.message}`);
        fetchClients();
      } else {
        alert(data.error || 'Import failed');
      }
    } catch (err) {
      alert('Network error during import');
    } finally {
      setImporting(false);
      e.target.value = ''; // Reset input
    }
  };

  const filtered = clients.filter(c =>
    (c.name && c.name.toLowerCase().includes(query.toLowerCase())) ||
    (c.phone && c.phone.includes(query)) ||
    (c.project && c.project.toLowerCase().includes(query.toLowerCase()))
  );

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 transition-colors"
            placeholder="Search by name, phone, project…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleCsvImport}
            accept=".csv"
            className="hidden"
          />
          <Button 
            variant="secondary" 
            icon={importing ? Loader2 : Upload} 
            size="md"
            onClick={() => fileInputRef.current.click()}
            disabled={importing}
          >
            {importing ? 'Importing...' : 'Upload CSV'}
          </Button>
          <Button icon={UserPlus} onClick={() => setShowModal(true)}>Add Client</Button>
        </div>
      </div>

      {/* Table */}
      <Card className="p-0 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <Loader2 className="w-8 h-8 animate-spin text-orange-400" />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={Search} title="No clients found" description={`No results for "${query}"`} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/60">
                  {['Name', 'Phone', 'Project', 'Flat No', 'Expiry', 'Status', ''].map(h => (
                    <th key={h} className="text-left text-xs font-semibold text-gray-500 px-5 py-3 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map(client => (
                  <tr key={client.id} className="hover:bg-gray-50/60 transition-colors group">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-400 to-rose-400 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                          {client.name ? client.name.charAt(0).toUpperCase() : '?'}
                        </div>
                        <span className="font-medium text-gray-800">{client.name || 'Unnamed Client'}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-gray-500 font-mono text-xs">{client.phone}</td>
                    <td className="px-5 py-4">
                      <span className="text-gray-700 font-medium">{client.project}</span>
                    </td>
                    <td className="px-5 py-4 text-gray-500">{client.flatNo}</td>
                    <td className="px-5 py-4 text-gray-400 text-xs">{client.expiryDate ? formatDate(client.expiryDate) : 'Never'}</td>
                    <td className="px-5 py-4">
                      <Badge status={client.status}>{client.status}</Badge>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={async () => {
                            const data = await api.post(`/api/clients/${client.id}/test-message`);
                            if (data.success) alert("Test message sent to " + client.phone);
                            else alert("Failed: " + data.error);
                          }}
                          className="p-1.5 rounded-lg hover:bg-emerald-50 text-emerald-500 transition-colors"
                          title="Send Test WhatsApp"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => handleResendInvite(client)}
                          className="p-1.5 rounded-lg hover:bg-orange-50 text-orange-500 transition-colors"
                          title="Resend Invitation"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => openEditModal(client)}
                          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors"
                          title="Edit Client"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => setDeletingClient(client)}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors"
                          title="Delete Client"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {!loading && <p className="text-xs text-gray-400 text-right">{filtered.length} client{filtered.length !== 1 ? 's' : ''} shown</p>}

      {/* Add/Edit Client Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm">
          <Card className="w-full max-w-md animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-gray-900">
                {newCredentials ? (newCredentials.isResend ? 'Invitation Resent' : 'Credentials successfully created.') : (editingClient ? 'Edit Client' : 'Add New Client')}
              </h3>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {!newCredentials ? (
              <form onSubmit={handleAction} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Full Name</label>
                  <input required value={formData.name} onChange={e=>setFormData({...formData, name: e.target.value})} className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-orange-400/30 outline-none" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Email Address</label>
                  <input type="email" value={formData.email} onChange={e=>setFormData({...formData, email: e.target.value})} placeholder="client@company.com" className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-orange-400/30 outline-none" />
                </div>
                
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Phone Number <span className="text-red-500">*</span></label>
                  <input required value={formData.phone} onChange={e=>setFormData({...formData, phone: e.target.value})} placeholder="+91..." className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-orange-400/30 outline-none" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Assign to Project <span className="text-red-500">*</span></label>
                  <select required value={formData.projectId} onChange={e=>setFormData({...formData, projectId: e.target.value})} className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-orange-400/30 outline-none">
                    {projects.length === 0 && <option value="">No projects available</option>}
                    {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Flat / Unit No.</label>
                    <input value={formData.flatNo} onChange={e=>setFormData({...formData, flatNo: e.target.value})} className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-orange-400/30 outline-none" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Status</label>
                    <select value={formData.status} onChange={e=>setFormData({...formData, status: e.target.value})} className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-orange-400/30 outline-none">
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 mt-4 border-t border-gray-100">
                  <Button type="button" variant="secondary" onClick={closeModal}>Cancel</Button>
                  <Button type="submit" loading={creating} disabled={creating || !formData.phone || !formData.projectId}>
                    {editingClient ? 'Save Changes' : 'Add Client'}
                  </Button>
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
                  {newCredentials.email && (
                    <p className="text-xs text-gray-500 font-mono">Username/Email: <strong className="font-mono text-gray-900">{newCredentials.email}</strong></p>
                  )}
                  <p className="text-xs text-gray-500 font-mono">Phone ID: <strong className="font-mono text-gray-900">{newCredentials.phone}</strong></p>
                  <p className="text-xs text-gray-500 font-mono">Temporary Password: <strong className="font-mono text-gray-900 text-base">{newCredentials.password}</strong></p>
                </div>
                <p className="text-[10px] text-amber-600 font-medium">Please check Twilio logs or client email/WhatsApp for receipt confirmation.</p>
                <Button className="w-full h-11 text-sm mt-4 bg-orange-600 hover:bg-orange-700 text-white" onClick={closeModal}>Close</Button>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm">
          <Card className="w-full max-w-sm animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-lg font-bold text-gray-900 mb-2">Delete Client?</h3>
            <p className="text-sm text-gray-500 mb-6">
              Are you sure you want to delete <strong>{deletingClient.name}</strong>? This will stop all WhatsApp updates for them.
            </p>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setDeletingClient(null)}>Cancel</Button>
              <Button className="bg-red-500 hover:bg-red-600 border-none" onClick={handleDelete}>Delete Anyway</Button>
            </div>
          </Card>
        </div>
      )}
      {/* Restore Confirmation Modal */}
      {restoreCandidate && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm">
          <Card className="w-full max-w-sm p-6 text-center space-y-4 animate-in fade-in zoom-in-95 duration-200">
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
