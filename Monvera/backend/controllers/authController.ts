import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { AppError } from '../middleware/errorMiddleware.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import * as authService from '../services/authService.js';
import {
  DEFAULT_STAFF_MODULES,
  isStaffModule,
  StaffModule,
} from '../types/permissions.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validateRegistrationPayload = (body: unknown) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError('A registration object is required.', 400);
  }

  const payload = body as Record<string, unknown>;
  const { fullName, email, password } = payload;
  if (typeof fullName !== 'string' || fullName.trim().length < 2) {
    throw new AppError('Full name must be at least 2 characters.', 400);
  }
  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    throw new AppError('Please enter a valid email address.', 400);
  }
  if (typeof password !== 'string' || password.length < 8) {
    throw new AppError('Password must be at least 8 characters long.', 400);
  }
  return { fullName: fullName.trim(), email: email.trim(), password };
};

const validateStaffPermissions = (value: unknown): StaffModule[] => {
  if (value === undefined) return [...DEFAULT_STAFF_MODULES];
  if (!Array.isArray(value) || !value.every(isStaffModule)) {
    throw new AppError('Staff permissions must be a list of supported modules.', 400);
  }
  return [...new Set(value)];
};

export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, password } = req.body;
    if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return next(new AppError('Please enter a valid email address.', 400));
    }
    if (!password || typeof password !== 'string') {
      return next(new AppError('Password is required.', 400));
    }
    const result = await authService.loginUser({ email, password });
    res.status(200).json({
      success: true,
      message: 'Signed in successfully.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

export const register = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const payload = validateRegistrationPayload(req.body);
    const permissions = validateStaffPermissions(req.body.permissions);
    const user = await authService.registerUser(
      { ...payload, permissions }
    );
    res.status(201).json({
      success: true,
      message: 'Staff account created.',
      data: { user },
    });
  } catch (err) {
    next(err);
  }
};

export const getStaff = async (
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const users = await authService.getStaffUsers();
    res.status(200).json({ success: true, data: { users } });
  } catch (err) {
    next(err);
  }
};

export const updateStaffPermissions = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      throw new AppError('Invalid staff account identifier.', 400);
    }
    if (!Array.isArray(req.body?.permissions)) {
      throw new AppError('Provide a list of staff module permissions.', 400);
    }
    const permissions = validateStaffPermissions(req.body?.permissions);
    const user = await authService.updateStaffPermissions(
      String(req.params.id),
      permissions
    );
    res.status(200).json({
      success: true,
      message: 'Staff module permissions updated.',
      data: { user },
    });
  } catch (err) {
    next(err);
  }
};

export const signup = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await authService.registerPublicUser(
      validateRegistrationPayload(req.body)
    );
    res.status(201).json({
      success: true,
      message: 'Account created. Sign in to browse the customer portal.',
      data: { user },
    });
  } catch (err) {
    next(err);
  }
};

export const logout = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.authSessionId) {
      return next(new AppError('Not authenticated.', 401));
    }
    await authService.invalidateAuthSession(req.authSessionId);
    res.status(200).json({ success: true, message: 'Signed out successfully.' });
  } catch (err) {
    next(err);
  }
};

export const getMe = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      return next(new AppError('Not authenticated.', 401));
    }
    res.status(200).json({
      success: true,
      data: { user: req.user },
    });
  } catch (err) {
    next(err);
  }
};
