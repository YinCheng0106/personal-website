import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

// Enable client-only controls after their own hydration, including on streamed pages.
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
