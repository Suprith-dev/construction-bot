import { cn, getStatusColor, getProgressColor } from '../../lib/utils';

export function Card({ children, className }) {
  return (
    <div className={cn('bg-white rounded-2xl shadow-sm border border-gray-100 p-5', className)}>
      {children}
    </div>
  );
}

export function StatCard({ title, value, icon: Icon, trend, trendLabel, iconBg }) {
  return (
    <Card className="flex items-start justify-between gap-3 hover:shadow-md transition-shadow duration-200">
      <div>
        <p className="text-sm text-gray-500 font-medium mb-1">{title}</p>
        <p className="text-3xl font-bold text-gray-900">{value}</p>
        {trendLabel && (
          <p className="text-xs text-gray-400 mt-1">{trendLabel}</p>
        )}
      </div>
      <div className={cn('w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0', iconBg)}>
        <Icon className="w-5 h-5 text-white" />
      </div>
    </Card>
  );
}

export function Badge({ status, children }) {
  return (
    <span className={cn('inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize', getStatusColor(status || children?.toLowerCase()))}>
      {children}
    </span>
  );
}

export function ProgressBar({ value, className }) {
  return (
    <div className={cn('w-full bg-gray-100 rounded-full h-2', className)}>
      <div
        className={cn('h-2 rounded-full transition-all duration-500', getProgressColor(value))}
        style={{ width: `${value}%` }}
      />
    </div>
  );
}

export function Button({ children, variant = 'primary', size = 'md', className, loading, icon: Icon, ...props }) {
  const base = 'inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed';
  const variants = {
    primary: 'bg-gradient-to-r from-orange-500 to-rose-500 text-white hover:from-orange-600 hover:to-rose-600 shadow-sm hover:shadow-md shadow-orange-100',
    secondary: 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300',
    ghost: 'text-gray-500 hover:bg-gray-100 hover:text-gray-700',
    danger: 'bg-red-50 text-red-600 hover:bg-red-100 border border-red-200',
    destructive: 'bg-red-600 text-white hover:bg-red-700 shadow-sm hover:shadow-md shadow-red-100',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-6 py-3 text-sm',
  };

  return (
    <button className={cn(base, variants[variant], sizes[size], className)} disabled={loading} {...props}>
      {loading ? (
        <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      ) : Icon ? <Icon className="w-4 h-4" /> : null}
      {children}
    </button>
  );
}

export function Input({ label, className, ...props }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="text-sm font-medium text-gray-700">{label}</label>}
      <input
        className={cn(
          'w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm text-gray-800 placeholder:text-gray-400',
          'focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 transition-colors',
          className
        )}
        {...props}
      />
    </div>
  );
}

export function Select({ label, children, className, ...props }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="text-sm font-medium text-gray-700">{label}</label>}
      <select
        className={cn(
          'w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm text-gray-800',
          'focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 transition-colors appearance-none',
          className
        )}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      {Icon && (
        <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center mb-4">
          <Icon className="w-7 h-7 text-gray-400" />
        </div>
      )}
      <p className="text-base font-semibold text-gray-700 mb-1">{title}</p>
      {description && <p className="text-sm text-gray-400 mb-5 max-w-xs">{description}</p>}
      {action}
    </div>
  );
}
