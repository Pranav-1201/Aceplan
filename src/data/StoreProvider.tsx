import { createContext, useContext, type ReactNode } from "react";
import type { Store } from "./store";

const StoreContext = createContext<Store | null>(null);

/** Gives every screen below it the student's data. Mounted by AppShell, and by tests. */
export const StoreProvider = ({ store, children }: { store: Store; children: ReactNode }) => (
  <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
);

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore needs a StoreProvider above it");
  return store;
}
