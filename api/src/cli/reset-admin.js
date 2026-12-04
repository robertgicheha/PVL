// Creates the administrator if the email is new, otherwise sets a new password for that dashboard user and clears the lock and two-factor enrolment, so that the next
// sign-in shows a new QR code. Run on the server:
//   node src/cli/reset-admin.js you@example.com "A-long-new-password"
// Passwords are stored as one-way hashes, so an old password can never be read back, only replaced.
import { one, pool, query } from '../db.js';
import { checkPasswordStrength, hashPassword } from '../routes/auth.js';

const [email, password] = process.argv.slice(2);
if (!email || !password) {
  console.error('Usage: node src/cli/reset-admin.js <email> "<new password>"');
  process.exit(1);
}
const user = await one('SELECT id, email, role FROM users WHERE email = ?', [email.toLowerCase()]);
checkPasswordStrength(password);
if (!user) {
  // No such user yet: create the administrator.
  await query("INSERT INTO users (name, email, role, password_hash) VALUES ('Site Administrator', ?, 'admin', ?)", [email.toLowerCase(), await hashPassword(password)]);
  console.log(`Administrator ${email.toLowerCase()} created. Sign in at /pvl and scan the QR code.`);
  await pool.end();
  process.exit(0);
}
await query('UPDATE users SET password_hash = ?, totp_secret = NULL, totp_enabled = 0, totp_last_step = NULL, locked_until = NULL, failed_attempts = 0, active = 1 WHERE id = ?',
  [await hashPassword(password), user.id]);
console.log(`Password reset for ${user.email} (${user.role}). Sign in at /pvl and scan the new QR code.`);
await pool.end();
