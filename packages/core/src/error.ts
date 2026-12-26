export class TransformError extends Error {
  readonly reason: string;
  readonly field: string;
  readonly expected: string;

  constructor(reason: string, field: string, expected: string) {
    super(`${reason}: field ${field}; expected ${expected}`);
    this.name = "TransformError";
    this.reason = reason;
    this.field = field;
    this.expected = expected;
  }
}

export function fail(reason: string, field: string, expected: string): never {
  throw new TransformError(reason, field, expected);
}
