# ADR-0010: Executor requires schemas and fails on missing values

## Status

Accepted

Supersedes the apply skip-on-missing behavior implied by the first `applyTransform`. Complements ADR-0007, ADR-0008, and ADR-0009.

## Context

The first executor skipped a missing source path and still returned a partial object. The AST requires a target schema for every run. Default target shape is a clone of the source schema unless the caller supplies an edited target schema. Missing mapped values, missing optional source arrays, and empty source arrays must not produce a result.

Source JSON validation belongs to the caller. The framework only offers an optional hook.

## Decision

1. `applyTransform` MUST receive the source schema. The target schema always exists: when omitted, it defaults to a clone of the source schema.
2. After a successful transform, the executor MUST validate the result against the current target schema and MUST NOT fill schema defaults.
3. A missing mapped source value, a missing optional source array, and a source array that is `[]` MUST fail the run. The error MUST name the reason, the missing field, and the expected value. No target is returned.
4. Ordinary mapping MUST NOT coerce types. Compatibility stays ADR-0008. `effect` conversions run before the converted value is compared with the target node.
5. Source validation hooks are optional. When omitted, the executor MUST NOT validate the source JSON and MUST NOT refuse to run for that reason. When a hook is passed, it MUST return a result, which MAY be a Promise. A failed hook MUST stop the run. This package MUST NOT ship a source JSON validator.

## Consequences

- `applyTransform` is async so a hook may return a Promise.
- A missing required source field fails with an error that names that field.
- Unmapped keys that the target schema does not require MAY be absent.
