import React, { createContext, useContext } from 'react';
import { UserAccount } from '../types/offertrust';

export interface DemoModeContextValue {
  canSwitchDemoPersonas: boolean;
  realAdminAccount: UserAccount | null;
  activeAccount: UserAccount | null;
  onSwitchAccount: (nextAccount: UserAccount | null) => void;
}

export const DemoModeContext = createContext<DemoModeContextValue>({
  canSwitchDemoPersonas: false,
  realAdminAccount: null,
  activeAccount: null,
  onSwitchAccount: () => undefined,
});

export function useDemoMode(): DemoModeContextValue {
  return useContext(DemoModeContext);
}
