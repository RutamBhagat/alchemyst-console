# Product

## Register

product

## Users

Alchemyst Agent Console is for the engineer building and reviewing this assignment. The user is usually running the local agent server, sending a prompt, and checking whether the browser UI handles streamed protocol events correctly under normal and chaotic network conditions.

The user needs to see what the agent is doing as it happens: token output, tool calls, tool results, context snapshots, pings, reconnect attempts, replayed history, errors, and stream completion. They are not trying to browse a polished SaaS workspace. They are trying to prove that the client is reliable, inspectable, and honest about state.

## Product Purpose

Alchemyst Agent Console is an operational console for a local streamed agent protocol. It turns the WebSocket event stream from `agent-server` into a readable interface that makes correctness visible.

Success means a reviewer can start the server, send a message, watch the assistant response stream in, inspect every tool and context event, interrupt or reconnect without losing trust, and understand failures without opening browser devtools first. The product should make protocol behavior legible before it tries to feel conversational.

The MVP is a single-screen console for the local assignment. It does not include authentication, teams, billing, saved projects, production data-source setup, or long-term conversation history.

## Brand Personality

Calm, precise, operational.

The voice should feel like a strong internal engineering tool: terse labels, plain status language, visible failure modes, and no artificial excitement. The product can be polished, but it should not perform polish at the expense of clarity.

## Anti-references

Do not make this look like a generic AI chat landing page. Avoid oversized hero sections, purple-blue gradients, glassmorphism, decorative bokeh, and vague claims about magic or intelligence.

Do not hide operational state behind friendly copy. A disconnected socket, missed ping, failed parse, delayed tool acknowledgement, or replayed event should be visible as a concrete state with a timestamp or sequence number where useful.

Do not overbuild the assignment into a full SaaS dashboard. The console should stay focused on one local session, one stream, and the protocol events needed to evaluate it.

## Design Principles

State is the product. Connection health, stream progress, pending acknowledgements, errors, and resume behavior must be visible without guessing.

Protocol truth beats presentation. The assistant transcript is important, but raw event order, sequence numbers, tool payloads, and context snapshots need first-class inspection paths.

Dense, not cramped. The UI should support repeated debugging work with compact panels, stable layout, readable rows, and restrained styling.

Subscribe for latency, reconcile for correctness. The interface should render streamed events immediately, then use sequence numbers, resume, and event history to keep the client honest after interruption.

Make failures impossible to swallow. Every parse error, socket close, heartbeat miss, server error, or invalid event should become an explicit UI state, not a silent console log.

## Accessibility & Inclusion

Target WCAG 2.2 AA contrast for all text, controls, focus indicators, and state badges.

The interface should be keyboard usable for the main workflow: focus prompt input, send message, move through event details, inspect tool payloads, and reconnect or reset where those actions exist.

Do not rely on color alone for status. Pair color with text, iconography, or shape. Respect reduced-motion preferences and keep motion limited to state transitions under 250 ms.
