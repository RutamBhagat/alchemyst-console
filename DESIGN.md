---
name: Alchemyst Agent Console
description: Operational console for inspecting streamed agent protocol behavior.
colors:
  surface: "oklch(0.985 0.006 248)"
  surface-panel: "oklch(0.958 0.008 248)"
  surface-raised: "oklch(0.998 0.004 248)"
  text: "oklch(0.19 0.014 248)"
  text-muted: "oklch(0.47 0.018 248)"
  border: "oklch(0.86 0.012 248)"
  primary: "oklch(0.53 0.145 252)"
  primary-soft: "oklch(0.93 0.035 252)"
  success: "oklch(0.55 0.12 150)"
  warning: "oklch(0.66 0.13 78)"
  danger: "oklch(0.58 0.18 28)"
  info: "oklch(0.58 0.13 235)"
typography:
  headline:
    fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: "0"
  title:
    fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0"
  body:
    fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0"
  label:
    fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0"
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface-raised}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  button-secondary:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  badge-status:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.primary}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  panel:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.text}"
    rounded: "{rounded.lg}"
    padding: "12px"
---

# Design System: Alchemyst Agent Console

## 1. Overview

**Creative North Star: "The Flight Recorder"**

Alchemyst Agent Console should feel like an operational record of what happened, not a theatrical AI chat surface. The interface is calm, compact, and explicit: every stream event has a place, every status has a name, and every failure remains visible until the user can act on it.

The default scene is an engineer reviewing a local assignment on a laptop or desktop monitor, switching between code, terminal, and browser. The UI should be light by default to match daytime development and screenshots in review, with enough tonal contrast to separate stream, event, and inspector regions.

**Key Characteristics:**

- Single-screen operational workspace
- Stable app shell with visible connection and stream state
- Transcript plus protocol event inspection
- Restrained color with semantic status accents
- No marketing hero, decorative gradient, or hidden failure state

## 2. Colors

The palette uses cool tinted neutrals with one blue operational accent and semantic colors reserved for state.

### Primary

- **Console Blue** (`oklch(0.53 0.145 252)`): Primary action, active navigation, focus ring, selected stream/event emphasis.
- **Console Blue Wash** (`oklch(0.93 0.035 252)`): Low-emphasis selected rows, informational backgrounds, and active sidebar items.

### Secondary

- **Signal Green** (`oklch(0.55 0.12 150)`): Connected, acknowledged, completed, and healthy states.
- **Hold Amber** (`oklch(0.66 0.13 78)`): Reconnecting, delayed acknowledgement, pending resume, and degraded states.
- **Fault Red** (`oklch(0.58 0.18 28)`): Disconnected, parse error, protocol error, missed heartbeat, and failed tool acknowledgement states.
- **Trace Cyan** (`oklch(0.58 0.13 235)`): Context snapshot and informational protocol events.

### Neutral

- **Console Surface** (`oklch(0.985 0.006 248)`): App background.
- **Panel Wash** (`oklch(0.958 0.008 248)`): Sidebar, toolbars, event-list region, and non-primary panel backgrounds.
- **Raised Surface** (`oklch(0.998 0.004 248)`): Transcript, inspector, input bar, and focused content panels.
- **Ink** (`oklch(0.19 0.014 248)`): Primary text.
- **Muted Ink** (`oklch(0.47 0.018 248)`): Metadata, helper labels, timestamps, and secondary controls.
- **Rule Line** (`oklch(0.86 0.012 248)`): Borders, separators, dividers, and input strokes.

### Named Rules

**The Accent Earns Its Place Rule.** Console Blue is for action, selection, and focus. It is not decoration.

**The Status Is Named Rule.** Every semantic color must appear with a text label or icon. Color alone never carries state.

## 3. Typography

**Display Font:** Not used for the MVP.
**Body Font:** `var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif`
**Label/Mono Font:** Use the same sans stack unless a code/payload view explicitly needs `ui-monospace, SFMono-Regular, Menlo, monospace`.

**Character:** Typography should feel native, technical, and quiet. Use weight, spacing, and alignment for hierarchy instead of oversized headings.

### Hierarchy

- **Headline** (650, `1.25rem`, `1.25`): Page title and major workspace label only.
- **Title** (600, `0.9375rem`, `1.35`): Panel headers, inspector section titles, and transcript group labels.
- **Body** (400, `0.875rem`, `1.55`): Assistant transcript, event descriptions, help text, and short explanations. Cap prose at 65-75ch.
- **Label** (600, `0.75rem`, `1.3`): Status labels, metadata, timestamps, sequence numbers, and compact controls.
- **Payload Mono** (400, `0.8125rem`, `1.5`): JSON payloads, raw event data, tool arguments, and tool results.

### Named Rules

**The No Hero Type Rule.** This is a task surface. Do not use landing-page scale type inside the console.

**The Tabular Metadata Rule.** Sequence numbers, latency values, timestamps, and counts should use tabular numerals when available.

## 4. Elevation

The system is flat by default and uses tonal layering, borders, and focus rings to communicate depth. Shadows should be rare because this is an inspection interface, not a stack of promotional cards.

### Shadow Vocabulary

- **Interactive Lift** (`0 1px 2px oklch(0.19 0.014 248 / 8%)`): Optional hover treatment for floating controls only.
- **Overlay Lift** (`0 12px 32px oklch(0.19 0.014 248 / 14%)`): Popovers, tooltips with rich content, command surfaces, or temporary overlays.

### Named Rules

**The Tonal First Rule.** Separate regions with background tone and borders before reaching for shadow.

**The No Nested Cards Rule.** Panels can contain rows, sections, and accordions, but not decorative cards inside cards.

## 5. Components

### App Shell

- **Structure:** Left sidebar for session and connection controls, center transcript/event stream, right inspector for selected protocol details.
- **Responsive:** On smaller screens, collapse the inspector below the main stream or into a sheet. Keep the prompt input reachable without horizontal scrolling.
- **State:** The shell must expose connection state, server mode, active stream status, last sequence number, and error count.

### Buttons

- **Shape:** 6px radius (`rounded.md`) with compact height and stable icon spacing.
- **Primary:** Console Blue background with Raised Surface text for send, reconnect, resume, or reset actions.
- **Secondary:** Raised Surface background, Rule Line border, Ink text for low-risk operational actions.
- **Ghost:** Transparent background for sidebar/tool row actions, with hover using Panel Wash or Console Blue Wash.
- **Hover / Focus:** 150-200 ms color transition. Focus uses a visible Console Blue ring.
- **Disabled / Loading:** Keep button dimensions stable. Show text plus a small spinner or state icon only when needed.

### Badges

- **Style:** Small, rectangular, 4px radius, compact padding, label-first.
- **Usage:** Connection, stream, tool acknowledgement, context, error, and chaos-mode states.
- **State:** Pair semantic color with explicit labels such as Connected, Reconnecting, Disconnected, Pending ACK, Replayed, Error.

### Panels / Containers

- **Corner Style:** 8px maximum radius.
- **Background:** Raised Surface for primary work areas, Panel Wash for navigation and event lists.
- **Border:** Rule Line borders for panel separation. Do not use colored side stripes.
- **Internal Padding:** 12px by default, 16px where the content needs reading space.

### Inputs / Fields

- **Prompt Input:** Textarea with stable height, visible send control, and disabled state while unavailable.
- **Search / Filter Input:** Compact input for event filtering when implemented.
- **Focus:** Console Blue ring and border shift.
- **Error / Disabled:** Error text below the control, disabled opacity that preserves contrast.

### Stream Transcript

- **Assistant Tokens:** Render as readable prose while streaming, with a subtle active-stream indicator.
- **Tool Events:** Inline compact rows in the transcript, expandable to show args and result.
- **Context Snapshots:** Distinct rows with Trace Cyan badge and summary metadata.
- **End State:** Show Stream complete with final sequence number and timestamp.

### Event List

- **Rows:** Stable row height, sequence number, event type, short summary, and timestamp or relative time.
- **Selection:** Console Blue Wash background with a clear selected state.
- **Details:** Use accordion or collapsible sections for JSON payloads rather than modals.
- **Virtualization:** If event volume grows, use the installed virtual list dependency instead of hand-rolled windowing.

### Inspector

- **Purpose:** Show the selected event's canonical payload, parsed summary, related stream ID, call ID, sequence number, and acknowledgement state.
- **Payloads:** Use monospace text, wrapping, and scroll areas. Provide copy affordances if implemented.
- **Errors:** Keep raw error code and message visible.

### Skeletons

- **Usage:** Mirror the final layout for loading or reconnect replay states.
- **Avoid:** Centered spinners replacing whole panels. Preserve spatial context while data arrives.

### Tooltips

- **Usage:** Explain compact icons, sequence numbers, heartbeat state, replay markers, and chaos-mode labels.
- **Behavior:** Short text, no marketing copy, no essential information hidden only in hover.

## 6. Do's and Don'ts

### Do:

- **Do** make connection, stream, heartbeat, resume, and error states visible in the app shell.
- **Do** show sequence numbers and event types for protocol events.
- **Do** use shadcn components already present in the repo before inventing new primitives.
- **Do** use ScrollArea for bounded transcript, event, and payload regions.
- **Do** use Badge for compact state, Button for actions, Textarea for prompt entry, Tooltip for icon clarification, and Skeleton for loading/replay placeholders.
- **Do** keep the primary workflow on one screen for the MVP.
- **Do** use semantic color only for meaningful state.

### Don't:

- **Don't** make a marketing landing page or hero section.
- **Don't** use purple-blue gradients, gradient text, bokeh, glassmorphism, or decorative glow as the visual identity.
- **Don't** hide failures in console logs only.
- **Don't** use a modal as the first solution for inspecting tool calls, context snapshots, or errors.
- **Don't** use colored `border-left` or `border-right` stripes greater than 1px as event accents.
- **Don't** create nested cards or repeated decorative card grids.
- **Don't** rely on color alone to distinguish success, warning, danger, or info states.
- **Don't** expand the MVP into teams, billing, auth, saved project history, or production integrations.
