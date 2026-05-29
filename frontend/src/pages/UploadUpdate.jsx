import { useState, useRef, useCallback, useEffect } from 'react';
import { Upload, Image, X, Send, Sparkles, CheckCircle, Users, MessageSquare, AlertCircle, Loader2 } from 'lucide-react';
import { Card, Button } from '../components/ui';
import { cn } from '../lib/utils';
import { api } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';

const STAGE_COLORS = {
  Foundation: 'text-orange-600 bg-orange-50',
  Columns: 'text-amber-600 bg-amber-50',
  Slab: 'text-yellow-600 bg-yellow-50',
  Brickwork: 'text-lime-700 bg-lime-50',
  Plastering: 'text-emerald-600 bg-emerald-50',
  Painting: 'text-blue-600 bg-blue-50',
  Finishing: 'text-purple-600 bg-purple-50',
  Completed: 'text-green-700 bg-green-50',
};

export default function UploadUpdate() {
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [note, setNote] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const inputRef = useRef();

  const [showTrialModal, setShowTrialModal] = useState(false);

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const data = await api.get('/api/projects');
        if (data.success && data.projects.length > 0) {
          setProjects(data.projects);
          setSelectedProject(data.projects[0].id);
        }
      } catch (err) {
        console.error('Failed to fetch projects', err);
      }
    };
    fetchProjects();
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) loadImage(file);
  }, []);

  const loadImage = (file) => {
    setImageFile(file);
    setResult(null);
    setError(null);
    const reader = new FileReader();
    reader.onload = (e) => setImagePreview(e.target.result);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async () => {
    if (!imageFile) return;
    setLoading(true);
    setResult(null);
    setError(null);

    const timers = [
      setTimeout(() => setLoadingMsg('Analyzing with AI…'), 1500),
      setTimeout(() => setLoadingMsg('Generating report…'), 4000),
      setTimeout(() => setLoadingMsg('Sending WhatsApp updates…'), 7000),
    ];

    try {
      setLoadingMsg('Uploading image…');
      const formData = new FormData();
      formData.append('projectId', selectedProject);
      formData.append('image', imageFile);
      if (note.trim()) formData.append('note', note.trim());

      const data = await api.post('/api/upload-update', formData);
      timers.forEach(clearTimeout);

      if (!data.success) {
        throw new Error(data.error || 'Upload failed. Please try again.');
      }
      setResult(data);
    } catch (err) {
      timers.forEach(clearTimeout);
      if (err.raw?.error === 'FREE_TRIAL_EXPIRED' || err.error === 'FREE_TRIAL_EXPIRED') {
        setShowTrialModal(true);
      } else {
        setError(err.message || err.error || 'Upload failed. Please try again.');
      }
    } finally {
      setLoading(false);
      setLoadingMsg('');
    }
  };

  const project = projects.find(p => p.id === selectedProject);

  const whatsappMessage = result
    ? `🏗️ *${result?.projectName || 'Project'} — Site Update*\n\nCurrent Stage: ${result?.stage || 'Analysis Pending'}\nEstimated Progress: ${result?.progress || '0'}%\n\nDate: ${new Date().toLocaleDateString('en-IN')}`
    : '';

  return (
    <>
      <div className="grid lg:grid-cols-2 gap-6 items-start">

      {/* ───────── Left Panel ───────── */}
      <div className="space-y-4">

        {/* Project Selector */}
        <Card>
          <p className="text-sm font-bold text-gray-800 mb-3">Select Project</p>
          <select
            value={selectedProject}
            onChange={e => { setSelectedProject(e.target.value); setResult(null); setError(null); }}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 transition-colors"
            disabled={projects.length === 0}
          >
            {projects.length === 0 && <option value="">Loading projects...</option>}
            {projects.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          {project && (
            <p className="text-xs text-gray-400 mt-2 flex items-center gap-1">
              <Users className="w-3 h-3" /> {project.clientsCount} active clients will receive this update
            </p>
          )}
        </Card>

        {/* Image Upload */}
        <Card>
          <p className="text-sm font-bold text-gray-800 mb-3">Site Image</p>
          {imagePreview ? (
            <div className="relative">
              <img src={imagePreview} alt="preview" className="w-full h-56 object-cover rounded-xl border border-gray-100" />
              <button
                onClick={() => { setImageFile(null); setImagePreview(null); setResult(null); setError(null); }}
                className="absolute top-2 right-2 w-7 h-7 bg-black/60 hover:bg-black/80 rounded-full flex items-center justify-center text-white transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              <div className="absolute bottom-2 left-2 bg-black/60 text-white text-xs px-2 py-1 rounded-lg backdrop-blur-sm">
                {imageFile.name}
              </div>
            </div>
          ) : (
            <div
              onDragOver={e => { e.preventDefault(); setDragActive(true); }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              className={cn(
                'border-2 border-dashed rounded-xl h-48 flex flex-col items-center justify-center cursor-pointer transition-all duration-200',
                dragActive
                  ? 'border-orange-400 bg-orange-50 scale-[1.01]'
                  : 'border-gray-200 bg-gray-50/50 hover:border-orange-300 hover:bg-orange-50/30'
              )}
            >
              <div className={cn('w-12 h-12 rounded-2xl flex items-center justify-center mb-3 transition-colors', dragActive ? 'bg-orange-100' : 'bg-white shadow-sm border border-gray-100')}>
                <Upload className={cn('w-5 h-5', dragActive ? 'text-orange-500' : 'text-gray-400')} />
              </div>
              <p className="text-sm font-medium text-gray-600">
                {dragActive ? 'Drop image here' : 'Drag & drop or click to upload'}
              </p>
              <p className="text-xs text-gray-400 mt-1">JPG, PNG, WEBP — Max 15MB</p>
            </div>
          )}
          <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={e => { if (e.target.files?.[0]) loadImage(e.target.files[0]); }} />
        </Card>

        {/* Note */}
        <Card>
          <p className="text-sm font-bold text-gray-800 mb-3">
            Optional Note <span className="text-gray-400 font-normal">(appended to report)</span>
          </p>
          <textarea
            rows={3}
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="e.g. Plastering crew arrived today, roof slab poured on 5th floor…"
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm text-gray-700 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 transition-colors resize-none"
          />
        </Card>

        {/* Submit */}
        <Button
          className="w-full"
          icon={loading ? Loader2 : Send}
          onClick={handleSubmit}
          loading={loading}
          disabled={!imageFile || loading}
        >
          {loading ? (loadingMsg || 'Processing…') : 'Analyze & Send Update'}
        </Button>

        {/* Error */}
        {error && (
          <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-red-800">Upload Failed</p>
              <p className="text-xs text-red-600 mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {/* Success */}
        {result && (
          <div className="flex items-start gap-3 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
            <CheckCircle className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-emerald-800">
                {result.status === 'processing' ? 'Image Uploaded Successfully!' : 'Update Sent Successfully!'}
              </p>
              <p className="text-xs text-emerald-600 mt-0.5">
                {result.status === 'processing' 
                  ? 'The AI is currently analyzing the image in the background. You will receive a WhatsApp notification once the broadcast is complete.'
                  : `${result?.sent || 0} of ${result?.totalClients || 0} clients received the update via WhatsApp${(result?.failed || 0) > 0 ? ` · ${result?.failed || 0} failed` : ''}`
                }
              </p>
            </div>
          </div>
        )}
      </div>

      {/* ───────── Right Panel ───────── */}
      <div className="space-y-4">

        {/* AI Result */}
        <Card className={cn('transition-all duration-300', !result && !loading && 'opacity-60')}>
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-4 h-4 text-orange-500" />
            <p className="text-sm font-bold text-gray-800">AI Analysis Result</p>
          </div>

          {loading && (
            <div className="space-y-3 py-2">
              {[75, 55, 65, 45].map((w, i) => (
                <div key={i} className="h-3.5 bg-gray-100 rounded-full animate-pulse" style={{ width: `${w}%` }} />
              ))}
              <p className="text-xs text-gray-400 text-center pt-3 flex items-center justify-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {loadingMsg || 'Processing…'}
              </p>
            </div>
          )}

          {!loading && !result && (
            <div className="text-center py-10">
              <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <Image className="w-6 h-6 text-gray-300" />
              </div>
              <p className="text-sm text-gray-400">
                Upload a site image and click<br />
                <span className="font-medium text-gray-500">Analyze & Send Update</span>
              </p>
            </div>
          )}

          {result && !loading && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-400 mb-1">Current Stage</p>
                  <span className={cn('text-sm font-bold px-2.5 py-1 rounded-lg', STAGE_COLORS[result?.stage] || 'text-gray-700 bg-gray-100')}>
                    {result?.stage || 'Unknown'}
                  </span>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-400 mb-1">Progress</p>
                  <p className="text-2xl font-black text-gray-900">
                    {result?.progress || 0}<span className="text-sm font-medium text-gray-400">%</span>
                  </p>
                </div>
              </div>

              <div className="w-full bg-gray-100 rounded-full h-2.5">
                <div
                  className="h-2.5 rounded-full bg-gradient-to-r from-orange-400 to-rose-500 transition-all duration-700"
                  style={{ width: `${result?.progress || 0}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Total', value: result?.totalClients || 0, color: 'text-gray-800' },
                  { label: 'Delivered', value: result?.sent || 0, color: 'text-emerald-600' },
                  { label: 'Failed', value: result?.failed || 0, color: (result?.failed || 0) > 0 ? 'text-red-500' : 'text-gray-400' },
                ].map(stat => (
                  <div key={stat.label} className="bg-gray-50 rounded-xl p-3 text-center">
                    <p className={cn('text-xl font-bold', stat.color)}>{stat.value}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{stat.label}</p>
                  </div>
                ))}
              </div>

              {result?.summary && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">AI Summary</p>
                  <p className="text-sm text-gray-700 leading-relaxed italic">"{result.summary}"</p>
                </div>
              )}
            </div>
          )}
        </Card>

        {/* WhatsApp Preview */}
        <Card className={cn('transition-all duration-300', !result && !loading && 'opacity-40')}>
          <div className="flex items-center gap-2 mb-4">
            <MessageSquare className="w-4 h-4 text-emerald-500" />
            <p className="text-sm font-bold text-gray-800">WhatsApp Message Preview</p>
            {result && (
              <span className="ml-auto text-xs text-gray-400 flex items-center gap-1">
                <Users className="w-3 h-3" />{result?.sent || 0} delivered
              </span>
            )}
          </div>

          {result ? (
            <div className="bg-[#e9fdd9] rounded-2xl rounded-tl-sm px-4 py-3 max-w-xs mx-auto shadow-sm border border-emerald-100">
              <pre className="text-xs text-gray-800 whitespace-pre-wrap font-sans leading-relaxed">
                {result?.report || whatsappMessage}
              </pre>
              <p className="text-right text-[10px] text-gray-400 mt-1">
                {new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} ✓✓
              </p>
            </div>
          ) : (
            <div className="bg-gray-50 rounded-2xl h-28 flex items-center justify-center">
              <p className="text-xs text-gray-400">WhatsApp preview will appear here</p>
            </div>
          )}
        </Card>
      </div>
    </div>

    {/* Trial Expired Modal */}
      {showTrialModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-8 shadow-2xl relative animate-in fade-in zoom-in duration-200">
            <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-5">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-bold text-center text-gray-900 mb-2">Free Trial Ended</h2>
            <p className="text-center text-gray-500 mb-8 leading-relaxed">
              Your 30-day free trial has expired. Upgrade your plan to continue uploading and analysing construction site photos.
            </p>
            <div className="space-y-3">
              <button 
                onClick={() => window.location.href = '/subscription'}
                className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 px-4 rounded-xl transition-colors"
              >
                Go to Upgrade →
              </button>
              <button 
                onClick={() => setShowTrialModal(false)} 
                className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-3 px-4 rounded-xl transition-colors"
              >
                Maybe Later
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
