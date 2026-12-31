import { readFile } from 'node:fs/promises';
import { at, finish, ok, people, until } from '../../../scripts/browser.mjs';
import { analyzeFirstSync } from '../tools/analyze-first-sync.mjs';
import {
  add, app, chooseHolm, clearFixture, enterKey, installPutBarrier, item,
  memberId, open, primary as primaryPath, readPrimary, submitKey, sync, view,
} from './support/sync.mjs';

const member = people(app)[2];
const pages = await Promise.all([view(member), view(member)]);
await clearFixture(pages[0]);
const barrier = await installPutBarrier(pages);
await Promise.all(pages.map(open));
const titles = ['Prepare an independent checklist', 'Plan a separate overnight hike'];
await Promise.all(pages.map((p, i) => add(p, titles[i])));
const configs = await Promise.all(pages.map((p) => chooseHolm(p)));
await Promise.all(configs.map(enterKey));
await barrier.arm();
const { winner, replies } = await barrier.race(() => Promise.all(configs.map(submitKey)));
const loser = pages[1 - winner];
const primary = await (await readPrimary(pages[winner])).json();
await sync(loser);
const conflict = loser.locator('mat-dialog-container').last();
await until(() => conflict.getByText(/There is no safe automatic merge/).isVisible(), 'independent first histories stop with an explanation');
ok(await conflict.locator('mat-dialog-actions button').count() === 2, 'first conflict offers only export and cancel');
ok(await item(loser, titles[1 - winner]).count() === 1 && !(await item(loser, titles[winner]).count()), 'losing device keeps its original local task');
const download = loser.waitForEvent('download');
void download.catch(() => {});
await conflict.getByRole('button', { name: "Download this device's backup" }).click();
const local = JSON.parse(await readFile(await (await download).path(), 'utf8'));
ok(JSON.stringify(local).includes(titles[1 - winner]), 'the exported backup contains the unsynced task');
ok(analyzeFirstSync(local, local).status === 'IDENTICAL', 'read-only backup triage accepts a current export');
await conflict.getByRole('button', { name: 'Cancel', exact: true }).click();
const after = await (await readPrimary(pages[winner])).json();
ok(after.rev === primary.rev && after.dataStr === primary.dataStr, 'failed sync and export do not overwrite the accepted remote workspace');

// Use the two test clients' actual encrypted bytes to verify the atomic pair on real Holm DS.
const bodies = replies.map((r) => r.request().postDataJSON().dataStr);
const headers = { Origin: at(app).slice(0, -1), 'X-SP-Sync-Member': await memberId(pages[0]) };
const pairs = await Promise.all(pages.map((p, i) => p.request.put(at(app, '/api/holm-sync/snapshot'), {
  headers, data: { primaryPath: 'sync-data.json', dataStr: bodies[i], revToMatch: after.rev },
})));
ok(pairs.map((r) => r.status()).sort().join() === '200,409', 'atomic snapshot pair rejects a stale revision on real Holm storage');
const expected = bodies[pairs.findIndex((r) => r.ok())];
const [head, backup] = await Promise.all([
  readPrimary(pages[0]),
  pages[0].request.get(at(app, primaryPath + '.bak'), { headers }),
]);
ok((await head.json()).dataStr === expected && (await backup.json()).dataStr === expected, 'both snapshot files contain exactly the winning payload');
await finish();
