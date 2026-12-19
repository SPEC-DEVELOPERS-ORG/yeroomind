import type { Service } from "../types";

const DEFAULT_SERVICE_NAMES_BY_PREFIX: Record<string, string> = {
  NID: "New Biometric Enrollment",
  UPD: "Demographic Update / Correction",
  REP: "Card Re-Issuance / Lost ID",
  PRI: "Priority / Assisted Track",
  PKP: "Printed ID Card Pickup",
};

const SERVICE_TRANSLATION_KEYS_BY_PREFIX: Record<string, string> = {
  NID: "service.newEnrollment",
  UPD: "service.demographicUpdate",
  REP: "service.reissue",
  PRI: "service.priority",
  PKP: "service.pickup",
};

const DOCUMENT_TRANSLATION_KEYS: Record<string, string> = {
  "Existing ID": "document.existingId",
  "Kebele ID": "document.kebeleId",
  "Claim slip": "document.claimSlip",
  "Birth certificate": "document.birthCertificate",
  "Residency proof": "document.residencyProof",
  "Passport photo": "document.passportPhoto",
  "Lost ID report": "document.lostIdReport",
  "Priority eligibility document": "document.priorityEligibility",
};

/**
 * Validates that a phone string contains only allowed formatting characters
 * and has a realistic digit count (9-15 digits, not all zeroes).
 */
export function isValidPhoneNumber(value: string): boolean {
  const trimmed = value.trim();
  if (!/^\+?[0-9][0-9 ()-]{7,}$/.test(trimmed)) {
    return false;
  }
  const digits = trimmed.replace(/\D/g, "");
  return (
    digits.length >= 9 &&
    digits.length <= 15 &&
    !/^0+$/.test(digits)
  );
}

/**
 * Returns the localized default name when a service still has its stock name,
 * or preserves custom service names from the backend.
 */
export function resolveLocalizedServiceName(
  prefix: string,
  name: string | undefined,
  t: (key: string) => string,
): string {
  const translationKey = SERVICE_TRANSLATION_KEYS_BY_PREFIX[prefix];
  const defaultName = DEFAULT_SERVICE_NAMES_BY_PREFIX[prefix];
  if (translationKey && (!name || name === defaultName)) {
    return t(translationKey);
  }
  return name || prefix;
}

export function resolveServiceCardName(
  service: Pick<Service, "prefix" | "name">,
  t: (key: string) => string,
): string {
  return resolveLocalizedServiceName(service.prefix, service.name, t);
}

export function resolveDocumentName(
  documentName: string,
  t: (key: string) => string,
): string {
  const key = DOCUMENT_TRANSLATION_KEYS[documentName];
  return key ? t(key) : documentName;
}
