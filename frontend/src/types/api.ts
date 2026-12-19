export type ApiErrorCode =
  | "REQUEST_FAILED"
  | "DOCS_NOT_CONFIRMED"
  | "INVALID_APPLICANT"
  | "INVALID_TRANSITION"
  | "SERVICE_CLOSED"
  | "SERVICE_NOT_FOUND"
  | "CENTER_NOT_FOUND"
  | "TOKEN_NOT_FOUND"
  | "TOKEN_NOT_CANCELLABLE"
  | "CAP_REACHED"
  | "DUPLICATE_TOKEN"
  | "FORBIDDEN"
  | "UNAUTHORIZED"
  | "NETWORK_ERROR"
  | "INVALID_RESPONSE"
  | "BOOTH_BUSY"
  | "BOOTH_IN_USE"
  | "BOOTH_NOT_ACTIVE"
  | "BOOTH_NOT_FOUND"
  | "REQUEST_NOT_FOUND"
  | "REJECTION_REASON_REQUIRED"
  | "RECALL_LIMIT"
  | "RATE_LIMITED";

export interface ApiError {
  status: number;
  code: ApiErrorCode;
  message: string;
}

export interface ApiResult<T> {
  data?: T;
  error?: ApiError;
}
