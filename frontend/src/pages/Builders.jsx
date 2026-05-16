import { useState, useEffect } from 'react';
import { Shield, Plus, Lock, CheckCircle, XCircle, Search, Loader2 } from 'lucide-react';
import { Card, Badge, Button, EmptyState } from '../components/ui';
import { formatDateTime } from '../lib/utils';

import { API_BASE } from '../lib/utils';

export default function Builders() {
  const [builders, setBuilders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  
  const [showModal, setShowModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formData, setFormData] = useState({ phone: '', name: '', role: 'builder_admin' });
  const [newCredentials, setNewCredentials] = useState(null);

  useEffect(() => {
    fetchBuilders();
  }, []);

  const fetchBuilders = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/builders`, { credentials: 'include' });
      const data = await res.json();
      if (data.success) setBuilders(data.builders);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    setNewCredentials(null);

    try {
      const res = await fetch(`${API_BASE}/api/builders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
        credentials: 'include'
      });
      const data = await res.json();
      if (data.success) {
        setNewCredentials({ phone: data.user.phone, password: data.temporaryPassword });
        fetchBuilders();
      } else {
        alert(data.error);
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setCreating(false);
    }
  };

  const toggleStatus = async (id, currentStatus) => {
    const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
    try {
      const res = await fetch(`${API_BASE}/api/builders/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
        credentials: 'include'
      });
      const data = await res.json();
      if (data.success) fetchBuilders();
      else alert(data.error);
    } catch (err) {
      alert(err.message);
    }
  };

  const resetPassword = async (id) => {
    if (!window.confirm("Are you sure you want to reset this builder's password?")) return;
    try {
      const res = await fetch(`${API_BASE}/api/builders/${id}/reset-password`, {
        method: 'PUT',
        credentials: 'include'
      });
      const data = await res.json();
      if (data.success) {
        alert(`Password reset successfully!\n\nTemporary Password: ${data.temporaryPassword}`);
      } else {
        alert(data.error);
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const filtered = builders.filter(b => 
    b.phone.includes(query) || (b.name && b.name.toLowerCase().includes(query.toLowerCase()))
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm"
            placeholder="Search builders..."
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>
        <Button icon={Plus} onClick={() => { setShowModal(true); setNewCredentials(null); }}>
          Add Builder
        </Button>
      </div>

      <Card className="p-0 overflow-hidden">
        {loading ? (
          <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin text-orange-400" /></div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={Shield} title="No builders found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/60">
                  <th className="text-left text-xs font-semibold text-gray-500 px-5 py-3">User</th>
                  <th className="text-left text-xs font-semibold text-gray-500 px-5 py-3">Role</th>
                  <th className="text-left text-xs font-semibold text-gray-500 px-5 py-3">Status</th>
                  <th className="text-left text-xs font-semibold text-gray-500 px-5 py-3">Joined</th>
                  <th className="text-right text-xs font-semibold text-gray-500 px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map(b => (
                  <tr key={b._id} className="hover:bg-gray-50/60">
                    <td className="px-5 py-4">
                      <p className="font-medium text-gray-900">{b.name || 'Unnamed'}</p>
                      <p className="text-xs text-gray-500 font-mono">{b.phone}</p>
                    </td>
                    <td className="px-5 py-4"><Badge>{b.role.replace('_', ' ')}</Badge></td>
                    <td className="px-5 py-4">
                      <Badge status={b.status}>{b.status}</Badge>
                    </td>
                    <td className="px-5 py-4 text-gray-500 text-xs">{formatDateTime(b.createdAt)}</td>
                    <td className="px-5 py-4 text-right space-x-2">
                      <button onClick={() => toggleStatus(b._id, b.status)} className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-600 transition-colors" title="Toggle Status">
                        {b.status === 'active' ? <XCircle className="w-4 h-4 text-red-500"/> : <CheckCircle className="w-4 h-4 text-emerald-500"/>}
                      </button>
                      <button onClick={() => resetPassword(b._id)} className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-600 transition-colors" title="Reset Password">
                        <Lock className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm">
          <Card className="w-full max-w-md animate-in zoom-in-95">
            {!newCredentials ? (
              <form onSubmit={handleCreate} className="space-y-4">
                <h3 className="text-lg font-bold text-gray-900 mb-4">Add New Builder / Staff</h3>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Name</label>
                  <input required value={formData.name} onChange={e=>setFormData({...formData, name: e.target.value})} className="w-full px-3 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Phone Number (Login ID)</label>
                  <input required value={formData.phone} onChange={e=>setFormData({...formData, phone: e.target.value})} className="w-full px-3 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Role</label>
                  <select value={formData.role} onChange={e=>setFormData({...formData, role: e.target.value})} className="w-full px-3 py-2 border rounded-lg">
                    <option value="builder_admin">Builder Admin</option>
                    <option value="staff">Staff</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </div>
                <div className="flex justify-end gap-3 pt-4">
                  <Button type="button" variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
                  <Button type="submit" loading={creating}>Create Account</Button>
                </div>
              </form>
            ) : (
              <div className="text-center space-y-4">
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle className="w-6 h-6 text-green-600" />
                </div>
                <h3 className="text-lg font-bold">Account Created</h3>
                <div className="bg-gray-50 p-4 rounded-xl text-left">
                  <p className="text-sm text-gray-500 mb-1">Phone (ID): <span className="font-mono text-gray-900 font-bold">{newCredentials.phone}</span></p>
                  <p className="text-sm text-gray-500">Temporary Password: <span className="font-mono text-gray-900 font-bold text-lg">{newCredentials.password}</span></p>
                </div>
                <p className="text-xs text-red-500">Copy this password securely. It will not be shown again.</p>
                <Button className="w-full mt-4" onClick={() => setShowModal(false)}>Close</Button>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
