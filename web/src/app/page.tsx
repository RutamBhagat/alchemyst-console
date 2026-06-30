"use client";

import * as React from "react";

import { ChatPanel } from "@/components/home/chat-panel";
import { ContextSidebar } from "@/components/home/context-sidebar";
import { TimelineSidebar } from "@/components/home/timeline-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

export default function HomePage() {
  const [sidebarsOpen, setSidebarsOpen] = React.useState(true);

  return (
    <SidebarProvider
      open={sidebarsOpen}
      onOpenChange={setSidebarsOpen}
      className="h-dvh min-h-0 bg-[#f7f7f4] text-[#171717]"
      style={
        {
          "--sidebar-width": "30rem",
        } as React.CSSProperties
      }
    >
      <TimelineSidebar />
      <SidebarInset className="min-h-0 bg-[#f7f7f4]">
        <ChatPanel
          sidebarsOpen={sidebarsOpen}
          onToggleSidebars={() => setSidebarsOpen((open) => !open)}
        />
      </SidebarInset>
      <ContextSidebar />
    </SidebarProvider>
  );
}
