import bcrypt from "bcryptjs";

const COST = 12;
export const MIN_PASSWORD_LENGTH = 12;

export const hashPassword = (password) => bcrypt.hash(password, COST);

// Used when no admin matches the email, so a failed lookup takes as long as a
// wrong password and response timing doesn't reveal whether the email exists.
const DUMMY_HASH = bcrypt.hashSync("timing-equalizer-not-a-real-password", COST);

export async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash ?? DUMMY_HASH);
}
