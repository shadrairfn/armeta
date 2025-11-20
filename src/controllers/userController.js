import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "../db/db.js";
import { users } from "../db/schema/schema.js";
import { eq } from "drizzle-orm";

import {
  generateAccessToken,
  generateRefreshToken,
} from "../service/tokenService.js";

import {
  successResponse,
  createdResponse,
  adRequestResponse,
  conflictResponse,
  unauthorizedResponse,
  notFoundResponse,
  serverErrorResponse,
} from "../utils/responseHandler.js";

import {
  AppError,
  BadRequestError,
  UnauthorizedError,
  ConflictError,
  NotFoundError,
  TokenError,
} from "../utils/customError.js";

import { asyncHandler } from "../utils/asyncHandler.js";

const initiateRegister = asyncHandler(async (req, res, next) => {
  const { id_user, email, nama } = req.user;

  const accessToken = generateAccessToken({ id_user, email, nama });
  const refreshToken = generateRefreshToken({ id_user });

  await db
    .update(users)
    .set({ refreshToken })
    .where(eq(users.id_user, id_user));

  return createdResponse(res, "Registrasi melalui Google berhasil", {
    accessToken,
    refreshToken,
  });
});

const register = asyncHandler(async (req, res, next) => {
  const { nama, email, password } = req.body;

  // Validasi input
  if (!nama || !email || !password) {
    throw new BadRequestError("Nama, email, dan password wajib diisi");
  }

  // Validasi email
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    throw new BadRequestError("Format email tidak valid");
  }

  if (password.length < 6) {
    throw new BadRequestError("Password minimal 6 karakter");
  }

  // Cek user sudah ada?
  const existingUser = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existingUser.length > 0) {
    throw new ConflictError("Email sudah terdaftar");
  }

  // Hash password
  const hashedPassword = await bcrypt.hash(password, 10);

  // Insert user
  const [newUser] = await db
    .insert(users)
    .values({
      nama,
      email,
      password: hashedPassword,
    })
    .returning();

  // Generate tokens
  const accessToken = generateAccessToken({
    id_user: newUser.id_user,
    email: newUser.email,
    nama: newUser.nama,
  });

  const refreshToken = generateRefreshToken({
    id_user: newUser.id_user,
  });

  // Simpan refresh token ke DB
  await db
    .update(users)
    .set({ refreshToken })
    .where(eq(users.id_user, newUser.id_user));

  // Hapus password dari response
  const { password: _, ...userWithoutPassword } = newUser;

  return createdResponse(res, "Registrasi berhasil", {
    user: userWithoutPassword,
    accessToken,
    refreshToken,
  });
});


const login = asyncHandler(async (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new BadRequestError("Email dan password wajib diisi");
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!user) {
    throw new UnauthorizedError("Email atau password salah");
  }

  const validPassword = await bcrypt.compare(password, user.password);
  if (!validPassword) {
    throw new UnauthorizedError("Email atau password salah");
  }

  const accessToken = generateAccessToken({
    id_user: user.id_user,
    email: user.email,
    nama: user.nama,
  });

  const refreshToken = generateRefreshToken({ id_user: user.id_user });

  await db
    .update(users)
    .set({ refreshToken })
    .where(eq(users.id_user, user.id_user));

  const { password: _, refreshToken: __, ...userWithoutSensitiveData } = user;

  return successResponse(res, 200, "Login berhasil", {
    user: userWithoutSensitiveData,
    accessToken,
    refreshToken,
  });
});


const logout = asyncHandler(async (req, res, next) => {
  const userId = req.user?.id_user;

  if (!userId) {
    throw new UnauthorizedError();
  }

  await db
    .update(users)
    .set({ refreshToken: null })
    .where(eq(users.id_user, userId));

  return successResponse(res, 200, "Logout berhasil");
});


const refreshAccessToken = asyncHandler(async (req, res, next) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    throw new BadRequestError("Refresh token wajib diisi");
  }

  let decoded;
  try {
    decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
  } catch (err) {
    throw new TokenError("Refresh token tidak valid atau sudah kedaluwarsa");
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id_user, decoded.id_user))
    .limit(1);

  if (!user || user.refreshToken !== refreshToken) {
    throw new TokenError("Refresh token tidak valid");
  }

  const newAccessToken = generateAccessToken({
    id_user: user.id_user,
    email: user.email,
    nama: user.nama,
  });

  return successResponse(res, 200, "Access token berhasil diperbarui", {
    accessToken: newAccessToken,
  });
});


const getCurrentUser = asyncHandler(async (req, res, next) => {
  const userId = req.user?.id_user;

  if (!userId) {
    throw new UnauthorizedError();
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id_user, userId))
    .limit(1);

  if (!user) {
    throw new NotFoundError("User tidak ditemukan");
  }

  const { password: _, refreshToken: __, ...userWithoutSensitiveData } = user;

  return successResponse(res, 200, "User profile berhasil diambil", {
    user: userWithoutSensitiveData,
  });
});


const updateProfile = asyncHandler(async (req, res, next) => {
  const userId = req.user.id_user;
  const { nama, image } = req.body;

  if (!nama && !image) {
    throw new BadRequestError("Tidak ada data yang diupdate");
  }

  const updateData = {};
  if (nama) updateData.nama = nama;
  if (image) updateData.image = image;

  const [updatedUser] = await db
    .update(users)
    .set(updateData)
    .where(eq(users.id_user, userId))
    .returning();

  if (!updatedUser) {
    throw new NotFoundError("User tidak ditemukan");
  }

  const { password: _, refreshToken: __, ...userWithoutSensitiveData } =
    updatedUser;

  return successResponse(res, 200, "Profile berhasil diupdate", {
    user: userWithoutSensitiveData,
  });
});

const changePassword = asyncHandler(async (req, res, next) => {
  const userId = req.user.id_user;
  const { oldPassword, newPassword } = req.body;

  if (!oldPassword || !newPassword) {
    throw new BadRequestError("Password lama dan password baru wajib diisi");
  }

  if (newPassword.length < 6) {
    throw new BadRequestError("Password baru minimal 6 karakter");
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id_user, userId))
    .limit(1);

  if (!user) {
    throw new NotFoundError("User tidak ditemukan");
  }

  const valid = await bcrypt.compare(oldPassword, user.password);
  if (!valid) {
    throw new UnauthorizedError("Password lama salah");
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10);

  await db
    .update(users)
    .set({ password: hashedPassword })
    .where(eq(users.id_user, userId));

  return successResponse(res, 200, "Password berhasil diubah");
});

export {
  register,
  login,
  logout,
  refreshAccessToken,
  getCurrentUser,
  updateProfile,
  changePassword,
  initiateRegister,
};
