import { useI18n } from '../../i18n';

export type Tab = 'plans' | 'history' | 'account';

export default function BottomNav({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  const { t, lang, setLang } = useI18n();
  const item = (id: Tab, label: string) => (
    <button
      onClick={() => onChange(id)}
      className={`flex-1 py-4 text-sm font-semibold ${tab === id ? 'text-emerald-400' : 'text-slate-400'}`}
    >
      {label}
    </button>
  );
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-800 bg-slate-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      {item('plans', t('navWorkouts'))}
      {item('history', t('navHistory'))}
      {item('account', t('navAccount'))}
      <button
        onClick={() => setLang(lang === 'he' ? 'en' : 'he')}
        className="px-4 text-sm font-bold text-amber-300"
        aria-label="Language"
      >
        {t('switchLang')}
      </button>
    </nav>
  );
}
