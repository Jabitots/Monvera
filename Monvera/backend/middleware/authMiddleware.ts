import { NextFunction, Request, Response } from 'express';
import { AppError } from './errorMiddleware.js';
import { getUserById, SafeUserDTO, verifyAuthToken } from '../services/authService.js';
import { AuthSession } from '../models/AuthSession.js';
import { DEFAULT_STAFF_MODULES, StaffModule } from '../types/permissions.js';

export interface AuthenticatedRequest extends Request {
  user?: SafeUserDTO;
  authSessionId?: string;
}

export const requireAuth = async (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required. Please sign in.', 401);
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Authentication required. Please sign in.', 401);
    }
    const payload = verifyAuthToken(token);
    const activeSession = await AuthSession.exists({
      tokenId: payload.jti,
      userId: payload.sub,
      expiresAt: { $gt: new Date() },
    });
    if (!activeSession) {
      throw new AppError('Session has been revoked. Please sign in again.', 401);
    }
    const user = await getUserById(payload.sub);
    req.user = user;
    req.authSessionId = payload.jti;
    next();
  } catch (err) {
    next(err);
  }
};

export const requireAdmin = (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void => {
  if (!req.user || !['Proprietor', 'Staff'].includes(req.user.role)) {
    return next(new AppError('Administrator access required.', 403));
  }
  next();
};

export const requireRole = (role: 'User' | 'Staff' | 'Proprietor') => (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void => {
  if (req.user?.role !== role) {
    return next(new AppError('Your account does not have permission to access this feature.', 403));
  }
  next();
};

export const requireModulePermission = (module: StaffModule) => (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void => {
  if (req.user?.role === 'Proprietor') {
    next();
    return;
  }
  const permissions =
    req.user?.role === 'Staff'
      ? req.user.permissions ?? [...DEFAULT_STAFF_MODULES]
      : [];
  if (!permissions.includes(module)) {
    return next(new AppError('You do not have permission to access this module.', 403));
  }
  next();
};

export const requireOrderContentPermissions = (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void => {
  if (req.user?.role === 'Proprietor') {
    next();
    return;
  }
  const changesOrderContents =
    req.method === 'POST' ||
    (req.body &&
      typeof req.body === 'object' &&
      ('orderItems' in req.body || 'customerId' in req.body));
  if (
    changesOrderContents &&
    (!req.user?.permissions.includes('products') ||
      !req.user.permissions.includes('customers'))
  ) {
    return next(
      new AppError(
        'Creating or editing order contents requires Products & Inventory and Customers permissions.',
        403
      )
    );
  }
  next();
};

export const requireProprietor = (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void => {
  if (req.user?.role !== 'Proprietor') {
    return next(new AppError('Proprietor access required.', 403));
  }
  next();
};
