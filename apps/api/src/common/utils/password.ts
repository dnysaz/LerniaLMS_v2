import { randomInt } from "node:crypto";

const UPPERCASE = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWERCASE = "abcdefghijkmnopqrstuvwxyz";
const DIGITS = "23456789";
const SYMBOLS = "!@#$%&*";
const ALL = UPPERCASE + LOWERCASE + DIGITS + SYMBOLS;

function pick(chars: string): string {
  return chars[randomInt(0, chars.length)] as string;
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items];

  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(0, index + 1);
    [result[index], result[swapIndex]] = [result[swapIndex]!, result[index]!];
  }

  return result;
}

/**
 * Shared first password for teacher/student accounts created by a school
 * admin: `Lernia` + the current year. Users must replace it after sign-in.
 */
export function defaultAccountPassword(now = new Date()): string {
  return `Lernia${now.getFullYear()}`;
}

/** Local part of a generated school account: `John Doe` -> `johndoe`. */
export function accountEmailLocalPart(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "")
      .slice(0, 40) || "user"
  );
}

/**
 * Generates a sufficiently strong initial password for a new account.
 * Karakter ambigu (0, O, 1, l, I) sengaja dihilangkan.
 */
export function generateInitialPassword(length = 12): string {
  const required = [
    pick(UPPERCASE),
    pick(LOWERCASE),
    pick(DIGITS),
    pick(SYMBOLS),
  ];

  const rest = Array.from(
    { length: Math.max(0, length - required.length) },
    () => pick(ALL),
  );

  return shuffle([...required, ...rest]).join("");
}
