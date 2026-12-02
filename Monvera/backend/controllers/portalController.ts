import mongoose from 'mongoose';
import { NextFunction, Response } from 'express';
import { AppError } from '../middleware/errorMiddleware.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import * as authService from '../services/authService.js';
import * as businessService from '../services/businessService.js';

export const getCatalog = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (
      req.query.search !== undefined &&
      (typeof req.query.search !== 'string' || req.query.search.length > 100)
    ) {
      throw new AppError('Catalog search must be a string of 100 characters or fewer.', 400);
    }
    const catalog = await businessService.listPublicCatalog({
      search: typeof req.query.search === 'string' ? req.query.search : '',
      page: Math.max(1, Number(req.query.page || 1)),
      limit: Math.min(100, Math.max(1, Number(req.query.limit || 50))),
    });
    res.status(200).json({ success: true, data: catalog });
  } catch (error) {
    next(error);
  }
};

export const getProfile = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user) {
    next(new AppError('Authentication required.', 401));
    return;
  }
  res.status(200).json({ success: true, data: { user: req.user } });
};

export const updateProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required.', 401);
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      throw new AppError('A profile object is required.', 400);
    }
    const allowed = ['fullName', 'contactNumber', 'address'];
    if (Object.keys(req.body).some((key) => !allowed.includes(key))) {
      throw new AppError('Only your name, phone number, and address can be updated.', 400);
    }
    const { fullName, contactNumber, address } = req.body;
    if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.trim().length > 100) {
      throw new AppError('Full name must be between 2 and 100 characters.', 400);
    }
    if (typeof contactNumber !== 'string' || contactNumber.trim().length < 5 || contactNumber.trim().length > 32) {
      throw new AppError('Phone number must be between 5 and 32 characters.', 400);
    }
    if (typeof address !== 'string' || address.trim().length < 5 || address.trim().length > 300) {
      throw new AppError('Address must be between 5 and 300 characters.', 400);
    }
    const user = await authService.updateOwnProfile(req.user._id, {
      fullName: fullName.trim(),
      contactNumber: contactNumber.trim(),
      address: address.trim(),
    });
    res.status(200).json({
      success: true,
      message: 'Profile updated.',
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

export const getMyOrders = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required.', 401);
    const orders = await businessService.listPortalOrders(req.user._id);
    res.status(200).json({ success: true, data: { orders } });
  } catch (error) {
    next(error);
  }
};

export const getMyOrder = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required.', 401);
    const order = await businessService.getPortalOrder(
      String(req.params.id),
      req.user._id
    );
    res.status(200).json({ success: true, data: { order } });
  } catch (error) {
    next(error);
  }
};

export const createOrderRequest = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required.', 401);
    if (!req.user.contactNumber?.trim() || !req.user.address?.trim()) {
      throw new AppError('Complete your profile before placing an order request.', 400);
    }
    if (
      !req.body ||
      typeof req.body !== 'object' ||
      Array.isArray(req.body) ||
      Object.keys(req.body).some((key) => key !== 'orderItems')
    ) {
      throw new AppError('Order requests accept product IDs and quantities only.', 400);
    }
    const { orderItems } = req.body;
    if (!Array.isArray(orderItems) || orderItems.length === 0 || orderItems.length > 50) {
      throw new AppError('Add between 1 and 50 products to your order request.', 400);
    }
    const normalizedItems: Array<{ productId: string; quantity: number }> = [];
    for (const item of orderItems) {
      if (
        !item ||
        typeof item !== 'object' ||
        !mongoose.isObjectIdOrHexString(item.productId) ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 100
      ) {
        throw new AppError('Each item needs a valid product and a quantity from 1 to 100.', 400);
      }
      normalizedItems.push({
        productId: String(item.productId),
        quantity: item.quantity,
      });
    }
    const created = await businessService.createOrder({
      portalUserId: req.user._id,
      orderItems: normalizedItems,
      status: 'Pending',
    });
    res.status(201).json({
      success: true,
      message: 'Order request submitted.',
      data: {
        order: {
          _id: String(created._id),
          orderNumber: created.orderNumber,
          orderItems: created.orderItems,
          totalAmount: created.totalAmount,
          status: created.status,
          orderDate: created.orderDate,
          notes: created.notes,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};
