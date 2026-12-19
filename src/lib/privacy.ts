/**
 * Masks a student's full name for public display (e.g. "Sara Tariq" -> "Sara T.").
 */
export function maskPublicName(fullName: string): string {
  const trimmed = fullName.trim().replace(/\s+/g, " ");
  if (!trimmed) return "UVAS Student";

  const parts = trimmed.split(" ");
  if (parts.length === 1) {
    return parts[0];
  }

  const firstName = parts[0];
  const lastInitial = parts[parts.length - 1].charAt(0).toUpperCase();
  return lastInitial ? `${firstName} ${lastInitial}.` : firstName;
}
