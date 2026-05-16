import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const API_BASE = (() => {
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;
  const { hostname, protocol } = window.location;
  if (hostname.includes('ngrok-free.app')) return `${protocol}//${hostname}`;
  return 'http://localhost:3001';
})();

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric'
  });
}

export function formatDateTime(dateStr) {
  return new Date(dateStr).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
  });
}

export function getStatusColor(status) {
  switch (status) {
    case 'active': return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200';
    case 'inactive': return 'bg-red-50 text-red-600 ring-1 ring-red-200';
    case 'completed': return 'bg-blue-50 text-blue-700 ring-1 ring-blue-200';
    case 'delivered': return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200';
    case 'partial': return 'bg-amber-50 text-amber-700 ring-1 ring-amber-200';
    default: return 'bg-gray-50 text-gray-600 ring-1 ring-gray-200';
  }
}

export function getProgressColor(progress) {
  if (progress >= 80) return 'bg-emerald-500';
  if (progress >= 50) return 'bg-blue-500';
  if (progress >= 25) return 'bg-amber-500';
  return 'bg-orange-400';
}
