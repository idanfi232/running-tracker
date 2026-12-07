export type Tab = 'plans' | 'history';

export default function BottomNav({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  const item = (t: Tab, label: string) => (
    <button
      onClick={() => onChange(t)}
      className={`flex-1 py-4 text-sm font-semibold ${tab === t ? 'text-emerald-400' : 'text-slate-400'}`}
    >
      {label}
    </button>
  );
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-800 bg-slate-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      {item('plans', 'Workouts')}
      {item('history', 'History')}
    </nav>
  );
}
