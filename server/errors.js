export class AppError extends Error {
  constructor(message, { status = 400, code = "BAD_REQUEST" } = {}) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
  }
}

export function assert(condition, message, options) {
  if (!condition) throw new AppError(message, options);
}
