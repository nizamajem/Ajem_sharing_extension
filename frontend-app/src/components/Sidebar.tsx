import type { JSX } from 'react';

export type SidebarSection =
  | 'configuration'
  | 'owner-setup'
  | 'organization-launch'
  | 'member-onboarding'
  | 'user-presets'
  | 'seat-access'
  | 'activity-log';

interface SidebarProps {
  backendUrl: string;
  themeLabel: string;
  onThemeToggle: () => void;
  activeSection: SidebarSection;
  onSectionSelect: (section: SidebarSection) => void;
}

const navItems: Array<{ id: SidebarSection; label: string; description: string; Icon: () => JSX.Element }> = [
  { id: 'configuration', label: 'Configuration', description: 'Base URL & cookie presets', Icon: ConfigurationIcon },
  { id: 'owner-setup', label: 'Owner Setup', description: 'Register & mint owner JWT', Icon: OwnerIcon },
  { id: 'organization-launch', label: 'Org Launch', description: 'Provision seats & invites', Icon: LaunchIcon },
  { id: 'member-onboarding', label: 'Member Onboarding', description: 'Member auth & join flow', Icon: MembersIcon },
  { id: 'user-presets', label: 'Extension Presets', description: 'Copy-ready credential combos', Icon: PresetIcon },
  { id: 'seat-access', label: 'Seat & Access', description: 'Request seats via token', Icon: SeatIcon },
  { id: 'activity-log', label: 'Activity Log', description: 'Timeline of actions', Icon: TimelineIcon },
];

export const Sidebar = ({ backendUrl, themeLabel, onThemeToggle, activeSection, onSectionSelect }: SidebarProps) => (
  <aside className="w-full border-b border-slate-200/60 bg-gradient-to-b from-white/90 via-white/70 to-white/40 px-4 py-8 backdrop-blur md:w-80 md:border-b-0 md:border-r lg:w-96 lg:px-6">
    <div className="flex flex-col gap-8">
      <div className="rounded-3xl border border-slate-200/40 bg-white/95 p-6 shadow-lg shadow-slate-200/60 ring-1 ring-white/40">
        <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-sky-500/90 to-teal-400/90 px-4 py-3 text-white shadow-inner">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-sm font-semibold shadow-sm shadow-sky-900/30">
            AJ
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-white/70">Ajem Sharing</p>
            <p className="text-sm font-semibold">Delegated Access Console</p>
          </div>
        </div>

        <nav className="mt-6 space-y-2">
          {navItems.map(({ id, label, description, Icon }) => {
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSectionSelect(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`group flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 focus-visible:ring-offset-2 focus-visible:ring-offset-white ${
                  isActive
                    ? 'border-sky-300/70 bg-sky-50/90 text-slate-900 shadow-lg shadow-sky-200/60'
                    : 'border-transparent text-slate-600 hover:-translate-y-[1px] hover:border-sky-200 hover:bg-sky-50 hover:text-slate-900 hover:shadow'
                }`}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/80 text-sky-500 shadow-sm shadow-sky-200/60 group-hover:bg-white">
                  <Icon />
                </span>
                <span className="flex flex-col">
                  <span className="text-sm font-semibold">{label}</span>
                  <span className="text-xs text-slate-400">{description}</span>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="mt-8 space-y-3 rounded-2xl bg-slate-50 px-4 py-4 text-xs text-slate-500">
          <p className="font-semibold uppercase tracking-[0.25em] text-slate-400">Environment</p>
          <p className="break-all text-[11px] font-medium text-slate-600">{backendUrl}</p>
          <button
            type="button"
            onClick={onThemeToggle}
            className="w-full rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-600 shadow-sm transition hover:bg-sky-50"
          >
            {themeLabel}
          </button>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200/40 bg-white/90 px-6 py-5 text-xs text-slate-500 shadow-lg shadow-slate-200/50">
        <p className="text-sm font-semibold text-slate-700">Need a hand?</p>
        <p className="mt-2 leading-relaxed">
          Walk through each step to understand how delegated access works. Each section on the right includes context and
          examples you can share with the team.
        </p>
      </div>
    </div>
  </aside>
);

function ConfigurationIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M9 9h6v6H9z" />
    </svg>
  );
}

function OwnerIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="9" r="3" />
      <path d="M6 19c0-3 2.5-5 6-5s6 2 6 5" strokeLinecap="round" />
    </svg>
  );
}

function LaunchIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 17l9-9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15 4h5v5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 20h4" strokeLinecap="round" />
      <path d="M14 4l6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function MembersIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="8" cy="9" r="3" />
      <circle cx="16" cy="9" r="3" />
      <path d="M3 19c0-2.5 2-4 5-4" strokeLinecap="round" />
      <path d="M21 19c0-2.5-2-4-5-4" strokeLinecap="round" />
    </svg>
  );
}

function SeatIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="6" y="8" width="12" height="6" rx="2" />
      <path d="M7 14v4" strokeLinecap="round" />
      <path d="M17 14v4" strokeLinecap="round" />
      <path d="M4 18h16" strokeLinecap="round" />
    </svg>
  );
}

function TimelineIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M5 12h14" strokeLinecap="round" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="15" cy="12" r="2" />
      <path d="M12 5v2" strokeLinecap="round" />
      <path d="M12 17v2" strokeLinecap="round" />
    </svg>
  );
}

function PresetIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8 9h8" strokeLinecap="round" />
      <path d="M8 12h8" strokeLinecap="round" />
      <path d="M8 15h5" strokeLinecap="round" />
      <circle cx="7" cy="9" r="0.5" fill="currentColor" stroke="none" />
      <circle cx="7" cy="12" r="0.5" fill="currentColor" stroke="none" />
      <circle cx="7" cy="15" r="0.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

