import { useEffect, useState } from 'react';
import { authErrorKey, useAuth } from '../auth/AuthProvider';
import { Card, ConfirmDialog, Toast, btnGhost, btnPrimary } from '../components/ui';
import { useI18n } from '../i18n';
import { deleteCloudData, getSyncStatus, subscribeSyncStatus, type SyncStatus } from '../sync/cloud';

export default function AccountPage({ onSignIn }: { onSignIn: () => void }) {
  const { t } = useI18n();
  const { configured, user, signOut, deleteAccount } = useAuth();
  const [status, setStatus] = useState<SyncStatus>(getSyncStatus());
  const [confirmDel, setConfirmDel] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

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
