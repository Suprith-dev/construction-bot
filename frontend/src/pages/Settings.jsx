import { useState } from 'react';
import { Save, LogOut, Bell, Shield, Building2 } from 'lucide-react';
import { Card, Button, Input } from '../components/ui';

export default function Settings() {
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState({
    companyName: 'Suresh Kumar Constructions',
    adminPhone: '+918096886110',
    brandName: 'BuildTrack AI',
    notifyOnJoin: true,
    notifyOnFail: true,
  });

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="max-w-2xl space-y-6">

      <Card>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-9 h-9 bg-orange-100 rounded-xl flex items-center justify-center">
            <Building2 className="w-4 h-4 text-orange-600" />
          </div>
          <div>
            <p className="text-sm font-bold text-gray-800">Company Info</p>
            <p className="text-xs text-gray-400">Your public-facing company details</p>
          </div>
        </div>
        <div className="space-y-4">
          <Input
            label="Company Name"
            value={form.companyName}
            onChange={e => setForm(f => ({ ...f, companyName: e.target.value }))}
            placeholder="e.g. Suresh Kumar Constructions"
          />
          <Input
            label="Brand Name (shown in WhatsApp messages)"
            value={form.brandName}
            onChange={e => setForm(f => ({ ...f, brandName: e.target.value }))}
            placeholder="e.g. BuildTrack AI"
          />
        </div>
      </Card>

      <Card>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-9 h-9 bg-emerald-100 rounded-xl flex items-center justify-center">
            <Shield className="w-4 h-4 text-emerald-600" />
          </div>
          <div>
            <p className="text-sm font-bold text-gray-800">Admin Access</p>
            <p className="text-xs text-gray-400">WhatsApp number with admin privileges</p>
          </div>
        </div>
        <Input
          label="Admin WhatsApp Number"
          value={form.adminPhone}
          onChange={e => setForm(f => ({ ...f, adminPhone: e.target.value }))}
          placeholder="+91XXXXXXXXXX"
        />
        <p className="text-xs text-gray-400 mt-2">This number can send site updates and manage clients via WhatsApp commands.</p>
      </Card>

      <Card>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-9 h-9 bg-blue-100 rounded-xl flex items-center justify-center">
            <Bell className="w-4 h-4 text-blue-600" />
          </div>
          <div>
            <p className="text-sm font-bold text-gray-800">Notifications</p>
            <p className="text-xs text-gray-400">Admin alert preferences</p>
          </div>
        </div>
        <div className="space-y-4">
          {[
            { key: 'notifyOnJoin', label: 'Alert when a new client joins a project' },
            { key: 'notifyOnFail', label: 'Alert when a WhatsApp delivery fails' },
          ].map(({ key, label }) => (
            <label key={key} className="flex items-center justify-between cursor-pointer group">
              <span className="text-sm text-gray-700 group-hover:text-gray-900 transition-colors">{label}</span>
              <div
                onClick={() => setForm(f => ({ ...f, [key]: !f[key] }))}
                className={`relative w-10 h-5 rounded-full transition-colors duration-200 ${form[key] ? 'bg-orange-500' : 'bg-gray-200'}`}
              >
                <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform duration-200 ${form[key] ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </div>
            </label>
          ))}
        </div>
      </Card>

      <div className="flex items-center justify-between">
        <Button icon={Save} onClick={handleSave}>
          {saved ? '✓ Saved!' : 'Save Changes'}
        </Button>
        <Button variant="danger" icon={LogOut}>
          Logout
        </Button>
      </div>
    </div>
  );
}
