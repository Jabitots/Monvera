import crypto from 'crypto';
import { getDatabaseState } from '../config/db.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { User } from '../models/User.js';
import { AuthSession } from '../models/AuthSession.js';
import {
  generateObjectId,
  LocalUser,
  readLocalStore,
  writeLocalStore,
} from './localStore.js';
import {
  DEFAULT_STAFF_MODULES,
  isStaffModule,
  STAFF_MODULES,
  StaffModule,
} from '../types/permissions.js';

export interface SafeUserDTO {
  _id: string;
  fullName: string;
  email: string;
  role: string;
  initials: string;
  permissions: StaffModule[];
  contactNumber: string;
  address: string;
  createdAt: string | Date;
}

const getAuthSecret = (): string => {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('AUTH_SECRET must be configured with at least 32 bytes of persistent random data.');
  }
  return secret;
};

export const assertAuthSecretConfigured = (): void => {
  getAuthSecret();
};

export const computeInitials = (fullName: string): string => {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'VL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const hashPassword = (password: string): string => {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
};

export const verifyPassword = (password: string, stored: string): boolean => {
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
};

interface TokenPayload {
  sub: string;
  email: string;
  exp: number;
  jti: string;
}

export const signAuthToken = (
  userId: string,
  email: string,
  tokenId: string,
  expiresAt: number
): string => {
  const header = Buffer.from(
    JSON.stringify({ alg: 'HS256', typ: 'JWT' })
  ).toString('base64url');
  const payload: TokenPayload = {
    sub: userId,
    email,
    exp: expiresAt,
    jti: tokenId,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getAuthSecret())
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${signature}`;
};

export const verifyAuthToken = (token: string): TokenPayload => {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new AppError('Invalid authentication token.', 401);
  }
  const [header, body, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(`${header}.${body}`)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expBuf)
  ) {
    throw new AppError('Invalid or tampered authentication token.', 401);
  }

  let parsed: TokenPayload;
  let parsedHeader: { alg?: string; typ?: string };
  try {
    parsedHeader = JSON.parse(
      Buffer.from(header, 'base64url').toString('utf-8')
    ) as { alg?: string; typ?: string };
    parsed = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf-8')
    ) as TokenPayload;
  } catch {
    throw new AppError('Malformed authentication token.', 401);
  }

  if (
    parsedHeader.alg !== 'HS256' ||
    parsedHeader.typ !== 'JWT' ||
    typeof parsed.sub !== 'string' ||
    typeof parsed.email !== 'string' ||
    typeof parsed.jti !== 'string' ||
    !parsed.jti ||
    !Number.isInteger(parsed.exp) ||
    parsed.exp < Math.floor(Date.now() / 1000)
  ) {
    throw new AppError('Session has expired. Please sign in again.', 401);
  }
  return parsed;
};

const createAuthSession = async (
  userId: string,
  email: string
): Promise<string> => {
  const tokenId = crypto.randomUUID();
  const expiresAt = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7;
  const token = signAuthToken(userId, email, tokenId, expiresAt);
  if (getDatabaseState().mode === 'mongodb') {
    await AuthSession.create({
      tokenId,
      userId,
      expiresAt: new Date(expiresAt * 1000),
    });
  }
  return token;
};

export const invalidateAuthSession = async (tokenId: string): Promise<void> => {
  if (getDatabaseState().mode === 'mongodb') {
    await AuthSession.deleteOne({ tokenId });
  }
};

const toSafeUser = (u: {
  _id: unknown;
  fullName: string;
  email: string;
  role: string;
  initials: string;
  permissions?: unknown;
  contactNumber?: string;
  address?: string;
  createdAt: string | Date;
}): SafeUserDTO => {
  const permissions = Array.isArray(u.permissions)
    ? u.permissions.filter(isStaffModule)
    : [];
  return {
    _id: String(u._id),
    fullName: u.fullName,
    email: u.email,
    role: u.role,
    initials: u.initials,
    permissions:
      u.role === 'Proprietor'
        ? [...STAFF_MODULES]
        : u.role === 'Staff'
          ? Array.isArray(u.permissions)
            ? permissions
            : [...DEFAULT_STAFF_MODULES]
          : [],
    contactNumber: u.contactNumber || '',
    address: u.address || '',
    createdAt: u.createdAt,
  };
};

export const ensureInitialProprietor = async (): Promise<void> => {
  const { mode } = getDatabaseState();
  if (mode !== 'mongodb') return;

  if (await User.exists({})) return;

  const fullName = process.env.INITIAL_PROPRIETOR_NAME?.trim();
  const email = process.env.INITIAL_PROPRIETOR_EMAIL?.trim().toLowerCase();
  const password = process.env.INITIAL_PROPRIETOR_PASSWORD;
  if (!fullName || !email || !password || password.length < 12) {
    throw new Error(
      'No proprietor account exists. Set INITIAL_PROPRIETOR_NAME, INITIAL_PROPRIETOR_EMAIL, and an INITIAL_PROPRIETOR_PASSWORD of at least 12 characters for one-time setup.'
    );
  }

  await User.create({
    fullName,
    email,
    passwordHash: hashPassword(password),
    role: 'Proprietor',
    initials: computeInitials(fullName),
  });
  console.log('[Auth] Created the initial proprietor from one-time environment settings.');
};

export const loginUser = async (payload: {
  email: string;
  password: string;
}): Promise<{ user: SafeUserDTO; token: string }> => {
  const email = payload.email.trim().toLowerCase();
  const password = payload.password;
  const { mode } = getDatabaseState();

  if (mode === 'mongodb') {
    const user = await User.findOne({ email }).lean();
    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw new AppError('Invalid email address or password.', 401);
    }
    const safe = toSafeUser(user);
    const token = await createAuthSession(safe._id, safe.email);
    return { user: safe, token };
  }

  const store = readLocalStore();
  const user = store.users.find((u) => u.email.toLowerCase() === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw new AppError('Invalid email address or password.', 401);
  }
  const safe = toSafeUser(user);
  const token = await createAuthSession(safe._id, safe.email);
  return { user: safe, token };
};

const registerUserWithRole = async (
  payload: {
    fullName: string;
    email: string;
    password: string;
  },
  role: 'Staff' | 'User',
  permissions: StaffModule[] = []
): Promise<SafeUserDTO> => {
  const fullName = payload.fullName.trim();
  const email = payload.email.trim().toLowerCase();
  const initials = computeInitials(fullName);
  const passwordHash = hashPassword(payload.password);
  const { mode } = getDatabaseState();

  if (mode === 'mongodb') {
    const existing = await User.findOne({ email });
    if (existing) {
      throw new AppError('An account with this email address already exists.', 409);
    }
    const created = await User.create({
      fullName,
      email,
      passwordHash,
      role,
      permissions: role === 'Staff' ? permissions : [],
      initials,
    });
    return toSafeUser(created);
  }

  const store = readLocalStore();
  if (store.users.some((u) => u.email.toLowerCase() === email)) {
    throw new AppError('An account with this email address already exists.', 409);
  }

  const now = new Date().toISOString();
  const created: LocalUser = {
    _id: generateObjectId(),
    fullName,
    email,
    passwordHash,
    role,
    permissions: role === 'Staff' ? permissions : [],
    initials,
    createdAt: now,
    updatedAt: now,
  };
  store.users.push(created);
  writeLocalStore(store);

  return toSafeUser(created);
};

export const registerUser = (payload: {
  fullName: string;
  email: string;
  password: string;
  permissions?: StaffModule[];
}): Promise<SafeUserDTO> =>
  registerUserWithRole(
    payload,
    'Staff',
    payload.permissions ?? [...DEFAULT_STAFF_MODULES]
  );

export const registerPublicUser = (payload: {
  fullName: string;
  email: string;
  password: string;
}): Promise<SafeUserDTO> => registerUserWithRole(payload, 'User');

export const getUserById = async (id: string): Promise<SafeUserDTO> => {
  const { mode } = getDatabaseState();
  if (mode === 'mongodb') {
    const user = await User.findById(id).lean();
    if (!user) throw new AppError('Account not found.', 401);
    return toSafeUser(user);
  }
  const store = readLocalStore();
  const user = store.users.find((u) => u._id === id);
  if (!user) throw new AppError('Account not found.', 401);
  return toSafeUser(user);
};

export const getStaffUsers = async (): Promise<SafeUserDTO[]> => {
  if (getDatabaseState().mode === 'mongodb') {
    const users = await User.find({ role: 'Staff' }).sort({ fullName: 1 }).lean();
    return users.map(toSafeUser);
  }
  return readLocalStore()
    .users.filter((user) => user.role === 'Staff')
    .sort((a, b) => a.fullName.localeCompare(b.fullName))
    .map(toSafeUser);
};

export const updateStaffPermissions = async (
  id: string,
  permissions: StaffModule[]
): Promise<SafeUserDTO> => {
  if (getDatabaseState().mode === 'mongodb') {
    const user = await User.findOneAndUpdate(
      { _id: id, role: 'Staff' },
      { $set: { permissions } },
      { returnDocument: 'after', runValidators: true }
    ).lean();
    if (!user) throw new AppError('Staff account not found.', 404);
    return toSafeUser(user);
  }

  const store = readLocalStore();
  const user = store.users.find((item) => item._id === id && item.role === 'Staff');
  if (!user) throw new AppError('Staff account not found.', 404);
  user.permissions = permissions;
  user.updatedAt = new Date().toISOString();
  writeLocalStore(store);
  return toSafeUser(user);
};

export const updateOwnProfile = async (
  id: string,
  payload: { fullName: string; contactNumber: string; address: string }
): Promise<SafeUserDTO> => {
  const updatedPayload = {
    ...payload,
    initials: computeInitials(payload.fullName),
  };
  if (getDatabaseState().mode === 'mongodb') {
    const user = await User.findOneAndUpdate(
      { _id: id, role: 'User' },
      { $set: updatedPayload },
      { returnDocument: 'after', runValidators: true }
    ).lean();
    if (!user) throw new AppError('User account not found.', 404);
    return toSafeUser(user);
  }

  const store = readLocalStore();
  const user = store.users.find((item) => item._id === id && item.role === 'User');
  if (!user) throw new AppError('User account not found.', 404);
  Object.assign(user, updatedPayload, { updatedAt: new Date().toISOString() });
  writeLocalStore(store);
  return toSafeUser(user);
};
