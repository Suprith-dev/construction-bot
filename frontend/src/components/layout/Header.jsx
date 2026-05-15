import { Bell, Menu, Search, LogOut } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const pageTitles = {
  '/': { title: 'Dashboard', sub: 'Welcome back, Suresh 👋' },
  '/projects': { title: 'Projects', sub: 'Manage your construction projects' },
  '/clients': { title: 'Clients', sub: 'All registered clients' },
  '/upload': { title: 'Upload Update', sub: 'Analyze and broadcast site progress' },
  '/reports': { title: 'Reports History', sub: 'All past broadcast reports' },
  '/settings': { title: 'Settings', sub: 'Manage your account and preferences' },
};

export default function Header({ onMenuOpen, onLogout }) {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { title, sub } = pageTitles[pathname] || { title: 'BuildTrack', sub: '' };

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-gray-100 px-6 py-4 flex items-center justify-between">
      <div className="flex items-center gap-4">
        <button
          onClick={onMenuOpen}
          className="lg:hidden p-2 rounded-xl hover:bg-gray-100 text-gray-500 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-lg font-bold text-gray-900 leading-tight">{title}</h1>
          <p className="text-sm text-gray-400 leading-tight">{sub}</p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button className="relative p-2.5 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors">
          <Bell className="w-5 h-5" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full ring-2 ring-white" />
        </button>
        <div className="flex items-center gap-2 pl-3 border-l border-gray-100">
          <button 
            onClick={onLogout}
            title="Log out"
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-gray-50 transition-colors group"
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-orange-400 to-rose-500 flex items-center justify-center text-white text-sm font-bold shadow-sm">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <LogOut className="w-4 h-4 text-gray-400 group-hover:text-red-500 hidden sm:block transition-colors" />
          </button>
        </div>
      </div>
    </header>
  );
}
