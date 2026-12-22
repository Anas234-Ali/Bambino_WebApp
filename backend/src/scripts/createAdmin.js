import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { User } from '../models/User.js';
import { ROLES, STAFF_PERMISSIONS } from '../constants/index.js';
import { normalizePhone } from '../utils/formatters.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export async function ensureInitialAdmin() {
  const email = (process.env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase();
  const username = (process.env.INITIAL_ADMIN_USERNAME || 'admin').trim().toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD || '';
  const fullName = (process.env.INITIAL_ADMIN_NAME || 'Bambino Admin').trim();
  const phone = normalizePhone(process.env.INITIAL_ADMIN_PHONE || '01200987780');

  if (!email || !password) {
    console.warn(
      '[seed:admin] Skipped admin creation. Set INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD in backend/.env.'
    );
    return null;
  }

  if (password.length < 10) {
    throw new Error('INITIAL_ADMIN_PASSWORD must be at least 10 characters long.');
  }

  const existing = await User.findOne({ $or: [{ email }, { username }] });
  if (existing) {
    console.log(`[seed:admin] Admin user already exists (${existing.email}). No changes made.`);
    return existing;
  }

  const passwordHash = await User.hashPassword(password);
  const admin = await User.create({
    fullName,
    username,
    email,
    phone,
    passwordHash,
    role: ROLES.ADMIN,
    permissions: [...STAFF_PERMISSIONS],
    status: 'active',
    emailVerified: true,
  });

  console.log(`[seed:admin] Initial admin account created: ${admin.email} (username: ${admin.username})`);
  return admin;
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  connectDatabase()
    .then(() => ensureInitialAdmin())
    .then(() => disconnectDatabase())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[seed:admin] Error:', err.message);
      process.exit(1);
    });
}
