import { badgeVariants } from '../utils/ui';

export interface TimelineEntry {
  id: string;
  title: string;
  detail?: string;
  variant: 'idle' | 'success' | 'error';
  time: string;
}

interface TimelineProps {
  entries: TimelineEntry[];
  onClear: () => void;
  id?: string;
}

export const Timeline = ({ entries, onClear, id }: TimelineProps) => (
  <section
    id={id}
    className="rounded-3xl border border-slate-200/40 bg-white p-6 shadow-xl backdrop-blur"
  >
    <header className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Activity timeline</h2>
        <p className="text-sm text-slate-500">Every action is recorded for demos and troubleshooting.</p>
      </div>
      <button
        type="button"
        onClick={onClear}
        suppressHydrationWarning
        className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
      >
        Clear timeline
      </button>
    </header>
    {entries.length === 0 ? (
      <p className="text-sm text-slate-500">No events yet. Perform an action to populate the log.</p>
    ) : (
      <ol className="max-h-80 space-y-3 overflow-y-auto pr-2">
        {entries.map((entry) => (
          <li
            key={entry.id}
            className={`rounded-2xl border bg-white p-4 text-sm shadow-sm ${badgeVariants(entry.variant)}`}
          >
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="text-sm font-semibold text-slate-900">{entry.title}</span>
              <span className="font-mono text-[11px] text-slate-500">{entry.time}</span>
            </div>
            {entry.detail && (
              <pre className="mt-3 whitespace-pre-wrap break-all rounded-xl bg-slate-100/70 px-3 py-2 text-xs leading-relaxed text-slate-700">
                {entry.detail}
              </pre>
            )}
          </li>
        ))}
      </ol>
    )}
  </section>
);
