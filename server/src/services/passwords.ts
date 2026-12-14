import argon2 from 'argon2';

export const hashPassword = (password: string) => argon2.hash(password, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
export async function verifyPassword(hash: string, password: string) {
  try { return await argon2.verify(hash, password); } catch { return false; }
}
// Compare unknown accounts against a real hash to avoid an immediate timing shortcut.
let dummy: Promise<string> | undefined;
export const dummyPasswordHash = () => dummy ??= hashPassword('unusable-dummy-password-' + crypto.randomUUID());
