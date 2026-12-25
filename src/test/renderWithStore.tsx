import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { memoryStore } from "@/data/memoryStore";
import { StoreProvider } from "@/data/StoreProvider";

/** Shows a screen on top of data in memory and gives the store back, to look at what was saved. */
export function renderWithStore(screen: ReactNode, contents: Parameters<typeof memoryStore>[0] = {}, account = "u1") {
  const store = memoryStore(contents, account);
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <StoreProvider store={store}>{screen}</StoreProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
  return store;
}
