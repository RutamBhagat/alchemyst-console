"use client";

import JsonView from "@uiw/react-json-view";
import { githubLightTheme } from "@uiw/react-json-view/githubLight";
import { WrenchIcon } from "lucide-react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import type { ChatSection, ToolPayload } from "@/store/chat-thread-types";

type ToolSection = Extract<ChatSection, { type: "tool" }>;

type ToolCallCardProps = {
  section: ToolSection;
};

export function ToolCallCard({ section }: ToolCallCardProps) {
  const status = section.result ? "Tool result received" : "Tool call sent";

  return (
    <Accordion
      defaultValue={[section.callId]}
      className="max-w-3xl rounded-lg border border-[#d7d3c7] bg-white"
    >
      <AccordionItem value={section.callId} className="border-b-0">
        <AccordionTrigger className="gap-3 px-3 py-2.5 hover:no-underline">
          <span className="flex min-w-0 items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-[#f1eee6] text-[#252525]">
              <WrenchIcon className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">
                {section.name}
              </span>
              <span className="block truncate text-xs font-normal text-[#777a73]">
                {status}
              </span>
            </span>
          </span>
        </AccordionTrigger>
        <AccordionContent className="space-y-3 px-3 pb-3">
          <ToolJsonBlock title="Args" value={section.args} />
          {section.result ? (
            <ToolJsonBlock title="Result" value={section.result} />
          ) : (
            <div className="rounded-md border border-dashed border-[#d7d3c7] px-3 py-2 text-xs text-[#777a73]">
              Waiting for tool result
            </div>
          )}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

function ToolJsonBlock({ title, value }: { title: string; value: ToolPayload }) {
  return (
    <section className="min-w-0 space-y-1.5">
      <h3 className="text-xs font-medium text-[#55584f]">{title}</h3>
      <div className="max-h-72 overflow-auto rounded-md bg-[#f7f7f4] p-2 text-xs ring-1 ring-[#d7d3c7]">
        <JsonView
          value={value}
          displayDataTypes={false}
          displayObjectSize={false}
          enableClipboard={false}
          shortenTextAfterLength={80}
          style={{
            ...githubLightTheme,
            backgroundColor: "transparent",
            fontSize: "12px",
          }}
        />
      </div>
    </section>
  );
}
