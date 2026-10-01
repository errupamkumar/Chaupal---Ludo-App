import React, { createContext, useContext, type ReactNode } from 'react';
import type { OnlineService } from './onlineService';

const Context = createContext<OnlineService | null>(null);

export function OnlineServiceProvider({
  service,
  children,
}: {
  service: OnlineService;
  children: ReactNode;
}) {
  return <Context.Provider value={service}>{children}</Context.Provider>;
}

export function useOnlineService(): OnlineService {
  const service = useContext(Context);
  if (!service) {
    throw new Error('OnlineServiceProvider is missing');
  }
  return service;
}
