import { PropsWithChildren, ReactNode } from 'react';

interface SectionCardProps {
  title: string;
  description: string;
  aside?: ReactNode;
  id?: string;
  className?: string;
  hidden?: boolean;
}

export const SectionCard = ({
  title,
  description,
  aside,
  id,
  className,
  hidden = false,
  children,
}: PropsWithChildren<SectionCardProps>) => {
  const classes = [
    'rounded-3xl border border-slate-200/40 bg-white p-6 shadow-xl backdrop-blur transition-all duration-200',
    hidden ? 'hidden' : 'block',
    className ?? '',
  ]
    .join(' ')
    .trim();

  return (
    <section id={id} className={classes} aria-hidden={hidden}>
      <header className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <p className="text-sm text-slate-500">{description}</p>
        </div>
        {aside && <div className="sm:ml-6">{aside}</div>}
      </header>
      <div className="space-y-4">{children}</div>
    </section>
  );
};
