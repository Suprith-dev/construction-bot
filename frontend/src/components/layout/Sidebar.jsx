import {
  LayoutDashboard, FolderOpen, Users, Upload, FileText, FileSpreadsheet, Settings, Building2, LogOut, X, ShieldAlert, CreditCard, HeartPulse, List, Shield, BarChart3
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { useAuth } from '../../context/AuthContext';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/builders', label: 'Builders', icon: Shield },
  { to: '/projects', label: 'Projects', icon: FolderOpen },
  { to: '/clients', label: 'Clients', icon: Users },
  { to: '/upload', label: 'Upload Update', icon: Upload },
  { to: '/reports', label: 'Reports History', icon: FileText },
  { to: '/weekly-reports', label: 'Weekly Reports', icon: FileSpreadsheet },
  { to: '/subscription', label: 'Subscriptions', icon: CreditCard },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({ open, onClose, onLogout }) {
  const { user } = useAuth();
  
  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={cn(
          'fixed top-0 left-0 h-full bg-white border-r border-gray-100 z-50 flex flex-col transition-transform duration-300 ease-in-out',
          'w-64',
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-6 py-5 border-b border-gray-100">
          <div className="w-9 h-9 bg-gradient-to-br from-orange-500 to-rose-600 rounded-xl flex items-center justify-center shadow-lg shadow-orange-200">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-sm font-700 text-gray-900 font-bold tracking-tight">BuildTrack</p>
            <p className="text-[11px] text-gray-400 font-medium">Construction AI</p>
          </div>
          <button onClick={onClose} className="ml-auto lg:hidden text-gray-400 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-5 space-y-0.5 overflow-y-auto">
          {navItems.filter(item => {
            const role = (user?.role || '').toUpperCase();
            if (item.to === '/weekly-reports') {
              return role === 'SUPER_ADMIN' || role === 'BUILDER';
            }
            if (role === 'CLIENT') {
              return item.to === '/' || item.to === '/settings';
            }
            if (role === 'SUPER_ADMIN') {
              return item.to !== '/upload';
            }
            if (role === 'BUILDER') {
              return item.to !== '/builders' && item.to !== '/analytics';
            }
            return true;
          }).map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => window.innerWidth < 1024 && onClose()}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 group',
                  isActive
                    ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-md shadow-orange-200'
                    : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={cn('w-4 h-4 flex-shrink-0', isActive ? 'text-white' : 'text-gray-400 group-hover:text-gray-600')} />
                  {label}
                </>
              )}
            </NavLink>
          ))}

          {(user?.role || '').toUpperCase() === 'SUPER_ADMIN' && (
            <div className="mt-4 pt-4 border-t border-gray-100">
              <p className="px-4 text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">DevOps</p>
              <NavLink
                to="/builders"
                onClick={() => window.innerWidth < 1024 && onClose()}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 group mb-1',
                    isActive
                      ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-md shadow-orange-200'
                      : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <ShieldAlert className={cn('w-4 h-4 flex-shrink-0', isActive ? 'text-white' : 'text-gray-400 group-hover:text-gray-600')} />
                    Manage Builders
                  </>
                )}
              </NavLink>
              <NavLink
                to="/health"
                onClick={() => window.innerWidth < 1024 && onClose()}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 group',
                    isActive
                      ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-md shadow-orange-200'
                      : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <HeartPulse className={cn('w-4 h-4 flex-shrink-0', isActive ? 'text-white' : 'text-gray-400 group-hover:text-gray-600')} />
                    System Health
                  </>
                )}
              </NavLink>
              <NavLink
                to="/retry-queue"
                onClick={() => window.innerWidth < 1024 && onClose()}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 group',
                    isActive
                      ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-md shadow-orange-200'
                      : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <List className={cn('w-4 h-4 flex-shrink-0', isActive ? 'text-white' : 'text-gray-400 group-hover:text-gray-600')} />
                    Retry Queue
                  </>
                )}
              </NavLink>
            </div>
          )}
        </nav>

        {/* Bottom user card */}
        <div className="px-3 py-4 border-t border-gray-100">
          <button 
            type="button"
            onClick={onLogout}
            className="w-full flex items-center text-left gap-3 px-3 py-2.5 rounded-xl hover:bg-gray-50 cursor-pointer group transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-400 to-rose-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-gray-800 truncate">{user?.name || user?.phone}</p>
              <p className="text-[11px] text-gray-400 truncate capitalize">{user?.role?.replace('_', ' ')}</p>
            </div>
            <LogOut className="w-4 h-4 text-gray-300 group-hover:text-red-500 flex-shrink-0 transition-colors" />
          </button>
        </div>
      </aside>
    </>
  );
}
