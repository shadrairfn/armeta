import jwt from "jsonwebtoken";

const generateAccessToken = (user) => {
  return jwt.sign(
    {
      id_user: user.id_user,
      email: user.email,
      nama: user.nama,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "15m" } // pendek
  );
};

const generateRefreshToken = (user) => {
  return jwt.sign(
    {
      id_user: user.id_user,
    },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d" } // panjang
  );
};

export { generateAccessToken, generateRefreshToken };
