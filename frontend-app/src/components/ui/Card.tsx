import { PropsWithChildren } from 'react';

interface CardProps {
  title: string;
  description: string;
  actions?: React.ReactNode;
}

export const Card = ({ title, description, actions, children }: PropsWithChildren<CardProps>) => (
  <section className="rounded-3xl border border-slate-200/40 bg-white/80 p-6 shadow-xl backdrop-blur">
    <header className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        <p className="text-sm text-slate-500">{description}</p>
      </div>
      {actions}
    </header>
    <div className="space-y-4">{children}</div>
  </section>
);
