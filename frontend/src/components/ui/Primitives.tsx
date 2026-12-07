import React from 'react';

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`min-w-0 rounded-2xl border border-border bg-card text-card-foreground shadow-[0_1px_3px_rgba(16,24,40,0.06)] ${className}`}
  >
    {children}
  </div>
);

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  className?: string;
}> = ({ children, variant = 'default', className = '' }) => {
  const styles: Record<string, string> = {
    default: 'bg-[#263B70]/10 text-[#263B70] dark:bg-[#263B70]/30 dark:text-blue-200',
    success: 'bg-[#299B55]/15 text-[#003919] dark:bg-[#299B55]/25 dark:text-emerald-300',
    warning: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    danger: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
    info: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
    neutral: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  };
  return (
    <span
      className={`inline-flex max-w-full items-center justify-center rounded-full px-2.5 py-0.5 text-center text-xs font-medium leading-tight whitespace-normal ${styles[variant]} ${className}`}
    >
      {children}
    </span>
  );
};

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'accent' | 'danger' | 'outline' | 'ghost';
    size?: 'sm' | 'md' | 'lg';
  }
> = ({ variant = 'primary', size = 'md', className = '', children, ...props }) => {
  const variants: Record<string, string> = {
    primary:
      'bg-[#263B70] text-white hover:bg-[#1E2F5A] active:bg-[#172547] focus:ring-[#263B70]/40 disabled:bg-slate-100 disabled:text-slate-400',
    secondary:
      'bg-[#003919] text-white hover:bg-[#002B13] focus:ring-[#003919]/40 disabled:opacity-50',
    accent:
      'bg-[#299B55] text-white hover:bg-[#228247] focus:ring-[#299B55]/40 disabled:opacity-50',
    danger: 'bg-rose-600 text-white hover:bg-rose-700 focus:ring-rose-500/40 disabled:opacity-50',
    outline: 'border border-border bg-card hover:bg-muted text-foreground focus:ring-[#263B70]/30',
    ghost: 'bg-transparent hover:bg-muted text-foreground focus:ring-[#263B70]/30',
  };
  const sizes: Record<string, string> = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-base',
  };
  return (
    <button
      className={`inline-flex min-h-[40px] h-auto max-w-full items-center justify-center gap-2 rounded-lg font-medium leading-snug whitespace-normal text-center transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 overflow-y-auto safe-pt safe-pb">
      <div className="landscape-compact-modal w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-border bg-card p-4 sm:p-5 text-card-foreground shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-2 border-b border-border pb-3">
          <h3 className="min-w-0 flex-1 text-lg font-bold leading-snug">{title}</h3>
          <button
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const Pagination: React.FC<{
  page: number;
  total: number;
  pageSize?: number;
  onChange: (p: number) => void;
}> = ({ page, total, pageSize = 10, onChange }) => {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;
  return (
    <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
      <span>
        Page {page} of {totalPages} ({total} total)
      </span>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          Prev
        </Button>
        <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
};

export const StaffAvatar: React.FC<{
  name?: string | null;
  photoUrl?: string | null;
  sizeClass?: string;
  fallbackClass?: string;
}> = ({
  name,
  photoUrl,
  sizeClass = 'h-10 w-10 text-sm',
  fallbackClass = 'bg-[#E0E7FF] text-[#3730A3] dark:bg-indigo-900/60 dark:text-indigo-200',
}) => {
  const [imgError, setImgError] = React.useState(false);

  React.useEffect(() => {
    setImgError(false);
  }, [photoUrl]);

  if (photoUrl && !imgError) {
    return (
      <img
        src={photoUrl}
        alt={name || 'Staff'}
        onError={() => setImgError(true)}
        className={`${sizeClass} shrink-0 rounded-full object-cover`}
      />
    );
  }

  return (
    <div
      className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-full font-bold ${fallbackClass}`}
    >
      {name?.trim()?.charAt(0)?.toUpperCase() || 'S'}
    </div>
  );
};
