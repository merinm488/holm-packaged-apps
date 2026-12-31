import {
  HolmFileSyncProvider,
  PROVIDER_ID_HOLM,
  type HolmDeps,
} from './transport';
import { SyncProviderId } from '../provider.const';
import { SyncCredentialStore } from '../credential-store.service';
import { APP_WEB_FETCH } from '../platform/app-web-fetch';
type AssertHolmId = SyncProviderId.Holm extends typeof PROVIDER_ID_HOLM ? true : never;
const _idCheck: AssertHolmId = true;
void _idCheck;

export const createHolmProvider = (): HolmFileSyncProvider =>
  new HolmFileSyncProvider({
    webFetch: APP_WEB_FETCH,
    credentialStore: new SyncCredentialStore(
      SyncProviderId.Holm,
    ) as HolmDeps['credentialStore'],
  });
