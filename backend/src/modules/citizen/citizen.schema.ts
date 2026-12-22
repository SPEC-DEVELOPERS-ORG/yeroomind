import { z } from "zod";
import { AppError } from "../../utils/errors.js";

export const centerCodeParamSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Center code is required.")
    .max(30)
    .transform((val) => val.toUpperCase()),
});

export function isValidPhoneNumber(value: string): boolean {
  const trimmed = value.trim();
  if (!/^\+?[0-9][0-9 ()-]{7,}$/.test(trimmed)) {
    return false;
  }
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 9 && digits.length <= 15 && !/^0+$/.test(digits);
}

export interface ApplicantSubmission {
  applicantName: string;
  phone: string;
  docsConfirmed: true;
  confirmedDocs?: string[];
}

export function validateApplicantSubmission(
  rawBody: unknown,
  requireConfirmedDocsArray = false,
): ApplicantSubmission {
  const body =
    typeof rawBody === "object" && rawBody !== null && !Array.isArray(rawBody)
      ? (rawBody as Record<string, unknown>)
      : {};

  if (body.docsConfirmed !== true) {
    throw new AppError(
      400,
      "DOCS_NOT_CONFIRMED",
      "Confirm every required document.",
    );
  }

  const applicantName =
    typeof body.applicantName === "string" ? body.applicantName.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";

  if (applicantName.length < 2 || applicantName.length > 150 || !isValidPhoneNumber(phone)) {
    throw new AppError(
      400,
      "INVALID_APPLICANT",
      "Enter a valid full name and phone number.",
    );
  }

  let confirmedDocs: string[] | undefined;
  if (requireConfirmedDocsArray && Array.isArray(body.confirmedDocs)) {
    confirmedDocs = body.confirmedDocs
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return {
    applicantName,
    phone,
    docsConfirmed: true,
    confirmedDocs,
  };
}

export interface LookupRequestInput {
  requestCode: string;
  phoneLast4: string;
}

export function validateLookupInput(rawBody: unknown): LookupRequestInput {
  const body =
    typeof rawBody === "object" && rawBody !== null && !Array.isArray(rawBody)
      ? (rawBody as Record<string, unknown>)
      : {};

  const requestCode =
    typeof body.requestCode === "string"
      ? body.requestCode.trim().toUpperCase()
      : "";
  const phoneLast4 =
    typeof body.phoneLast4 === "string"
      ? body.phoneLast4.replace(/\D/g, "")
      : "";

  if (!requestCode || phoneLast4.length !== 4) {
    throw new AppError(
      400,
      "INVALID_APPLICANT",
      "Enter your request code (e.g. REQ-001) and last 4 phone digits.",
    );
  }

  return { requestCode, phoneLast4 };
}
