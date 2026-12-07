import { useEffect, useState } from 'react';
import { authErrorKey, useAuth } from '../auth/AuthProvider';
import { Card, ConfirmDialog, Toast, btnGhost, btnPrimary } from '../components/ui';
import { useI18n } from '../i18n';
import { isDevMode, setDevMode } from '../dev';
import { LIVE_MAP_DEFAULT, LIVE_MAP_KEY, MAP_MODE_KEY, useSetting, type MapMode, type Toggle } from '../settings';
import { deleteCloudData, getSyncStatus, subscribeSyncStatus, type SyncStatus } from '../sync/cloud';

export default function AccountPage({ onSignIn }: { onSignIn: () => void }) {
  const { t } = useI18n();
  const { configured, user, signOut, deleteAccount } = useAuth();
  const [status, setStatus] = useState<SyncStatus>(getSyncStatus());
  const [confirmDel, setConfirmDel] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [mapMode, setMapMode] = useSetting<MapMode>(MAP_MODE_KEY, 'real');
  const [liveMap, setLiveMap] = useSetting<Toggle>(LIVE_MAP_KEY, LIVE_MAP_DEFAULT);
  const [devOpen, setDevOpen] = useState(false);
  const [dev, setDev] = useState(isDevMode());

  useEffect(() => subscribeSyncStatus(() => setStatus(getSyncStatus())), []);
  const flash = (m: string) => {
    setMsg(m);
    window.setTimeout(() => setMsg(null), 3500);
  };

  return (
    <div className="mx-auto max-w-md space-y-3 p-4 pb-24">
      <h1 className="text-2xl font-bold">{t('acct.title')}</h1>

      {!configured && <Card className="text-slate-300">{t('acct.notConfigured')}</Card>}

      {configured && !user && (
        <Card className="space-y-3">
          <div className="text-slate-300">{t('acct.localOnly')}</div>
          <button className={`${btnPrimary} w-full`} onClick={onSignIn}>{t('acct.signIn')}</button>
        </Card>
      )}

      {configured && user && (
        <>
          <Card className="space-y-2">
            <div className="text-sm text-slate-400">{t('acct.signedInAs')}</div>
            <div className="break-all text-lg font-bold" dir="ltr">{user.email ?? user.displayName}</div>
            <div className="flex items-center gap-2 text-sm">
              <span
                className={`h-2.5 w-2.5 rounded-full ${status === 'synced' ? 'bg-emerald-400' : status === 'syncing' ? 'bg-amber-400' : 'bg-slate-500'}`}
              />
              {t(`acct.sync.${status}`)}
            </div>
          </Card>
          <button className={`${btnGhost} w-full`} onClick={() => void signOut()}>{t('acct.signOut')}</button>
          <button
            className="w-full rounded-xl border border-rose-500/40 px-4 py-3 font-semibold text-rose-300"
            onClick={() => setConfirmDel(true)}
          >
            {t('acct.delete')}
          </button>
        </>
      )}

      <Card className="space-y-3">
        <div className="font-bold">{t('map.title')}</div>
        {(['real', 'simple'] as const).map((m) => (
          <label key={m} className={`flex cursor-pointer items-start gap-3 rounded-xl p-3 ring-1 ${mapMode === m ? 'bg-emerald-500/10 ring-emerald-500/60' : 'bg-slate-800/60 ring-slate-700'}`}>
            <input type="radio" name="mapMode" className="mt-1 h-5 w-5 accent-emerald-500" checked={mapMode === m} onChange={() => setMapMode(m)} />
            <span>
              <span className="block font-semibold">{t(`map.${m}`)}</span>
              <span className="block text-sm text-slate-400">{t(`map.${m}Desc`)}</span>
            </span>
          </label>
        ))}
        {mapMode === 'real' && (
          <label className="flex items-start justify-between gap-3 rounded-xl bg-slate-800/60 p-3 ring-1 ring-slate-700">
            <span>
              <span className="block font-semibold">{t('map.live')}</span>
              <span className="block text-sm text-slate-400">{t('map.liveDesc')}</span>
            </span>
            <input type="checkbox" className="mt-1 h-6 w-6 accent-emerald-500" checked={liveMap === 'on'} onChange={(e) => setLiveMap(e.target.checked ? 'on' : 'off')} />
          </label>
        )}
      </Card>

      <div className="pt-6">
        <button className="text-xs text-slate-500 underline" onClick={() => setDevOpen(!devOpen)}>
          {t('dev.title')}
        </button>
        {devOpen && (
          <label className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-slate-900 p-3 text-sm">
            <span>{t('dev.sim')}</span>
            <input
              type="checkbox"
              className="h-5 w-5 accent-amber-400"
              checked={dev}
              onChange={(e) => {
                setDevMode(e.target.checked);
                setDev(e.target.checked);
              }}
            />
          </label>
        )}
      </div>

      {confirmDel && user && (
        <ConfirmDialog
          title={t('acct.deleteTitle')}
          message={t('acct.deleteMsg')}
          confirmLabel={t('h.delete')}
          cancelLabel={t('f.cancel')}
          onCancel={() => setConfirmDel(false)}
          onConfirm={async () => {
            setConfirmDel(false);
            try {
              await deleteCloudData(user.uid);
              await deleteAccount();
              flash(t('acct.deleted'));
            } catch (e) {
              flash(t(authErrorKey(e)));
            }
          }}
        />
      )}
      <Toast message={msg} />
    </div>
  );
}
