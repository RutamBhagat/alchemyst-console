# Product

## Register

product

## Users

Frontend and full-stack engineers use this console while validating a real-time agent client against a WebSocket backend. They are inspecting streaming behavior, protocol ordering, reconnection recovery, tool acknowledgements, and context updates under normal and chaos modes.

## Product Purpose

Agent Console is a task-focused debugging surface for a mock context-aware AI agent. It exists to make the live protocol state visible while preserving a stable chat transcript, so engineers can see whether the client is rendering streamed tokens, tool calls, context snapshots, and replayed events correctly.

Success means the interface stays readable and steady while events arrive quickly, connections drop, tool calls interrupt streams, and context payloads grow large. The UI should help the user diagnose protocol behavior without becoming the main thing they have to think about.

## Brand Personality

Calm, precise, operational. The product should feel like a dependable engineering tool: sparse, consistent, and direct.

## Anti-references

Avoid marketing-style AI chat polish, oversized hero layouts, decorative gradients, glass panels, novelty controls, and visual treatments that make protocol state harder to scan. Avoid invented component styles when a standard shadcn control communicates the action clearly.

## Design Principles

- Put protocol evidence first: connection state, sequence progress, timeline rows, and context snapshots must be visible without visual noise.
- Preserve stability under motion: streamed content and tool cards should not jump, resize unpredictably, or compete with the composer.
- Prefer standard controls: use familiar buttons, text areas, badges, panels, and scroll regions so the user can focus on debugging.
- Make density readable: support long streams and JSON payloads with clear hierarchy, bounded scroll areas, and compact labels.
- Keep state ownership obvious: the UI should reflect store-owned protocol state, not hide it behind decorative abstractions.

## Accessibility & Inclusion

Target WCAG AA contrast for text and controls. Do not rely on color alone for status; pair color with labels. Keep keyboard focus visible for form controls and buttons, preserve readable text sizes, and avoid decorative motion that could distract during high-frequency streaming.
