import type { MatDialog } from '@angular/material/dialog';

const intent = 'sp-holm-sync';
const resume = 'resume';
const bypass = 'ngsw-bypass';
let consumed = false;

export function signInForHolmSync(): void {
  const back = '/?' + new URLSearchParams({ [intent]: resume, [bypass]: '1' });
  location.assign('/auth/login?' + new URLSearchParams({ redirect: back }));
}

export async function resumeHolmSync(dialog: MatDialog): Promise<void> {
  if (consumed) return;
  const current = new URL(location.href);
  // The hash router can canonicalize the displayed URL before the work view
  // mounts. The original navigation also covers a login completed in a new tab.
  const navigation = performance.getEntriesByType('navigation')[0]?.name;
  const arrived = new URL(navigation ?? current.href);
  if (current.searchParams.get(intent) !== resume && arrived.searchParams.get(intent) !== resume) return;
  consumed = true;
  current.searchParams.delete(intent);
  current.searchParams.delete(bypass);
  history.replaceState(history.state, '', current);
  try {
    const response = await fetch('/api/holm-sync/session', {
      headers: { 'ngsw-bypass': '1' },
      mode: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return; // A cancelled or expired login must not open or enable sync.
    const { DialogSyncCfgComponent } =
      await import('../../../imex/sync/dialog-sync-cfg/dialog-sync-cfg.component');
    if (!dialog.openDialogs.length) dialog.open(DialogSyncCfgComponent, { data: { holmResume: true } });
  } catch {
    // The normal Configure Sync button is still available if the node is offline.
  }
}
