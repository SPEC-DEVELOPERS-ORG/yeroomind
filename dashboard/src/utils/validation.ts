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
