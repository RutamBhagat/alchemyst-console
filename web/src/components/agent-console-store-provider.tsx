"use client";

import { createContext, useContext, useRef, type ReactNode } from "react";
import { useStore } from "zustand";

import {
  createAgentConsoleStore,
  type AgentConsoleState,
  type AgentConsoleStore,
} from "@/lib/agent-console-store";

const AgentConsoleStoreContext = createContext<AgentConsoleStore | null>(null);

export function AgentConsoleStoreProvider({
  children,
}: {
  children: ReactNode;
}) {
  const storeRef = useRef<AgentConsoleStore>(null);

  storeRef.current ??= createAgentConsoleStore();

  return (
    <AgentConsoleStoreContext.Provider value={storeRef.current}>
      {children}
    </AgentConsoleStoreContext.Provider>
  );
}

export function useAgentConsoleStore<T>(
  selector: (state: AgentConsoleState) => T,
): T {
  const store = useContext(AgentConsoleStoreContext);
  if (!store) {
    throw new Error(
      "useAgentConsoleStore must be used within AgentConsoleStoreProvider",
    );
  }

  return useStore(store, selector);
}

export function useAgentConsoleStoreApi(): AgentConsoleStore {
  const store = useContext(AgentConsoleStoreContext);
  if (!store) {
    throw new Error(
      "useAgentConsoleStoreApi must be used within AgentConsoleStoreProvider",
    );
  }

  return store;
}
