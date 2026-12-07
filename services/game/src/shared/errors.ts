// The service's errors: each carries the status the error handler answers
// with (tech-core: custom error classes, no generic Error). They extend the
// SDK's HttpError, which games throw too.
import { HttpError } from "@casino/sdk";

export class UnauthorizedError extends HttpError {
  constructor(message = "sign in first") {
    super(401, message);
  }
}

export class NotFoundError extends HttpError {
  constructor(message: string) {
    super(404, message);
  }
}

export class ConflictError extends HttpError {
  constructor(message: string) {
    super(409, message);
  }
}

export class BadRequestError extends HttpError {
  constructor(message: string) {
    super(400, message);
  }
}

/** Raised by the ledger rather than letting a balance go negative. */
export class InsufficientChipsError extends Error {
  constructor() {
    super("insufficient chips");
    this.name = "InsufficientChipsError";
  }
}
