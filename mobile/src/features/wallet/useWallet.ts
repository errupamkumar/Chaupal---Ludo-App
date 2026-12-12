import { useCallback, useEffect, useRef, useState } from 'react';
import type { DailyClaim, WalletInfo } from '../online/onlineService';
import { useOnlineService } from '../online/OnlineServiceContext';

export type WalletStatus = 'loading' | 'ready' | 'offline';

/**
 * The player's coins and daily reward from the server (FR-10). Offline the wallet is simply not
 * shown: coins are minted by the server only, so nothing is guessed on the phone.
 */
export function useWallet() {
  const service = useOnlineService();
  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const [status, setStatus] = useState<WalletStatus>('loading');
  const alive = useRef(true);

  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );

  const refresh = useCallback(async () => {
    try {
      const fresh = await service.wallet();
      if (alive.current) {
        setWallet(fresh);
        setStatus('ready');
      }
    } catch {
      if (alive.current) {
        setStatus('offline');
      }
    }
  }, [service]);

  const claim = useCallback(async (): Promise<DailyClaim | null> => {
    try {
      const result = await service.claimDaily();
      await refresh();
      return result;
    } catch {
      return null;
    }
  }, [service, refresh]);

  return { wallet, status, refresh, claim };
}
