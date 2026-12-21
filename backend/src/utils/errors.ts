export type ApiErrorCode =
  | "REQUEST_FAILED"
  | "DOCS_NOT_CONFIRMED"
  | "INVALID_APPLICANT"
  | "REJECTION_REASON_REQUIRED"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "SERVICE_CLOSED"
  | "CENTER_NOT_FOUND"
  | "SERVICE_NOT_FOUND"
  | "BOOTH_NOT_FOUND"
  | "TOKEN_NOT_FOUND"
  | "REQUEST_NOT_FOUND"
  | "INVALID_TRANSITION"
  | "TOKEN_NOT_CANCELLABLE"
  | "CAP_REACHED"
  | "DUPLICATE_TOKEN"
  | "BOOTH_BUSY"
  | "BOOTH_IN_USE"
  | "BOOTH_NOT_ACTIVE"
  | "RECALL_LIMIT"
  | "RATE_LIMITED"
  | "NETWORK_ERROR"
  | "INVALID_RESPONSE"
  | "NOT_FOUND";

export class AppError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode;

  constructor(status: number, code: ApiErrorCode, message: string) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
