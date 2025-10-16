export const badgeVariants = (variant: 'idle' | 'success' | 'error') => {
  switch (variant) {
    case 'success':
      return 'bg-emerald-50 border border-emerald-100';
    case 'error':
      return 'bg-rose-50 border border-rose-100';
    default:
      return 'bg-slate-50 border border-slate-200';
  }
};

export const statusClass = (variant: 'idle' | 'success' | 'error') => {
  if (variant === 'success') return 'text-emerald-600';
  if (variant === 'error') return 'text-rose-600';
  return 'text-slate-500';
};
