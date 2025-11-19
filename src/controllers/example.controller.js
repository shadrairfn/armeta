/**
 * Example Controller
 * Contoh penggunaan response handler, async handler, dan custom errors
 */

import { db } from '../db/index.js';
import { users } from '../db/schema/example.schema.js';
import { eq } from 'drizzle-orm';
import {
  successResponse,
  createdResponse,
  notFoundResponse,
  badRequestResponse,
  conflictResponse
} from '../utils/responseHandler.js';
import {
  NotFoundError,
  BadRequestError,
  ConflictError
} from '../utils/customError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Get All Users
 * @route GET /api/users
 */
export const getAllUsers = asyncHandler(async (req, res) => {
  const allUsers = await db.select().from(users);
  return successResponse(res, 200, 'Users retrieved successfully', allUsers);
});

/**
 * Get User by ID
 * @route GET /api/users/:id
 */
export const getUserById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const user = await db.select().from(users)
    .where(eq(users.id, id));

  if (!user.length) {
    throw new NotFoundError('User not found');
  }

  return successResponse(res, 200, 'User found', user[0]);
});

/**
 * Create New User
 * @route POST /api/users
 */
export const createUser = asyncHandler(async (req, res) => {
  const { name, email } = req.body;

  // Validation
  if (!name || !email) {
    throw new BadRequestError('Name and email are required');
  }

  // Check if email already exists
  const existingUser = await db.select().from(users)
    .where(eq(users.email, email));

  if (existingUser.length > 0) {
    throw new ConflictError('Email already registered');
  }

  // Create user
  const newUser = await db.insert(users)
    .values({ name, email })
    .returning();

  return createdResponse(res, 'User created successfully', newUser[0]);
});

/**
 * Update User
 * @route PUT /api/users/:id
 */
export const updateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, email } = req.body;

  // Check if user exists
  const existingUser = await db.select().from(users)
    .where(eq(users.id, id));

  if (!existingUser.length) {
    throw new NotFoundError('User not found');
  }

  // Check if email is taken by another user
  if (email) {
    const emailExists = await db.select().from(users)
      .where(eq(users.email, email));

    if (emailExists.length > 0 && emailExists[0].id !== parseInt(id)) {
      throw new ConflictError('Email already taken by another user');
    }
  }

  // Update user
  const updatedUser = await db.update(users)
    .set({
      name: name || existingUser[0].name,
      email: email || existingUser[0].email,
      updatedAt: new Date()
    })
    .where(eq(users.id, id))
    .returning();

  return successResponse(res, 200, 'User updated successfully', updatedUser[0]);
});

/**
 * Delete User
 * @route DELETE /api/users/:id
 */
export const deleteUser = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const deletedUser = await db.delete(users)
    .where(eq(users.id, id))
    .returning();

  if (!deletedUser.length) {
    throw new NotFoundError('User not found');
  }

  return successResponse(res, 200, 'User deleted successfully');
});
