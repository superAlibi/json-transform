# ADR-0018: Switching `scope` clears `from`

## Status

Accepted

Supersedes ADR-0012 decision 3 for the key row scope select. Keeps ADR-0012 decision 3 for drag and `from` picks: a dropped or picked source still writes a scope that can execute the read. Keeps ADR-0012 decision 2 (the opened scope list).

## Context

ADR-0012 decision 3 made a scope that cannot execute the selected read unselectable. Once a key inside an array had a `from`, the key row scope select disabled every scope that could not read it, so the user had to clear the mapping before choosing another scope. The user wants the scope select to stay switchable after a `from` is picked: switching the scope only drops that `from`, without disabling the select and without an error.

## Decision

1. On a target key inside an array iteration, every scope in the opened scope list MUST stay selectable, also when the key has a `from`.
2. Choosing a different scope MUST remove the key's `from`. On an array or group node it MUST also remove the item `keys`, because they read the old source array. The key's `effect` MUST stay.
3. A node left with neither `effect` nor `keys` MUST be removed from the document, so the switch leaves no node that the fit pass reports. A node that keeps its `effect` MUST carry the new scope.
4. The switch MUST NOT raise a rejection or disable the scope select. Choosing the scope the key already has MUST change nothing.
5. The `from` list then offers the fields under the new scope, and the next pick writes that scope.

## Consequences

- `@jse-transform/core` gains `switchScope`; `@jse-transform/vue` exposes it as `editor.switchScope`.
- The key row scope select no longer disables options, and keeps the chosen scope while the key has no node.
- A key that kept its `effect` still shows the missing `from` until a field is picked, as it does when an effect is added before a pick.
