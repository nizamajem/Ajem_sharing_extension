interface SectionNoteProps {
  label: string;
  description: string;
}

export const SectionNote = ({ label, description }: SectionNoteProps) => (
  <div className="max-w-xs rounded-2xl border border-sky-100 bg-sky-50/80 px-4 py-3 shadow-sm shadow-sky-100/80">
    <p className="text-xs font-semibold uppercase tracking-[0.25em] text-sky-500/80">{label}</p>
    <p className="mt-2 text-xs leading-relaxed text-slate-600">{description}</p>
  </div>
);
