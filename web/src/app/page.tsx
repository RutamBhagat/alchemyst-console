import { AgentConsole } from "@/components/agent-console";
import { AgentConsoleStoreProvider } from "@/components/agent-console-store-provider";

export default function HomePage() {
  return (
    <AgentConsoleStoreProvider>
      <AgentConsole />
    </AgentConsoleStoreProvider>
  );
}
