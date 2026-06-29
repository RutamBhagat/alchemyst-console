"use client";

import type { CSSProperties } from "react";

import JsonView from "@uiw/react-json-view";
import { VirtualDiffViewer } from "virtual-react-json-diff";

import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

export function JsonBlock({
  value,
  className = "max-h-52",
}: {
  value: unknown;
  className?: string;
}) {
  if (!isJsonObject(value)) {
    return (
      <ScrollArea className={cn("bg-background border", className)}>
        <pre className="text-foreground p-3 font-mono text-xs leading-5">
          {String(value)}
        </pre>
      </ScrollArea>
    );
  }

  return (
    <ScrollArea className={cn("bg-background border", className)}>
      <JsonView
        value={value}
        collapsed={1}
        displayDataTypes={false}
        shortenTextAfterLength={80}
        className="p-3 font-mono text-xs"
        style={jsonViewTheme}
      />
    </ScrollArea>
  );
}

export function ContextDiff({
  previous,
  current,
}: {
  previous: Record<string, unknown>;
  current: Record<string, unknown>;
}) {
  return (
    <div className="bg-background overflow-hidden border">
      <div className="border-b px-3 py-2">
        <h3 className="text-xs font-semibold tracking-normal uppercase">
          Diff
        </h3>
      </div>
      <VirtualDiffViewer
        oldValue={previous}
        newValue={current}
        height={1080}
        leftTitle="Previous"
        rightTitle="Current"
        hideSearch
        overScanCount={8}
        className="text-xs"
      />
    </div>
  );
}

const jsonViewTheme = {
  "--w-rjv-font-family": "var(--font-mono), ui-monospace, monospace",
  "--w-rjv-font-size": "12px",
  "--w-rjv-background-color": "transparent",
} as CSSProperties;

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
