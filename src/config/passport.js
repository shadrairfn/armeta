import dotenv from "dotenv";
// Load env variables first (penting untuk ES modules)
dotenv.config();

import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { db } from "../db/index.js";
import { users } from "../db/schema/schema.js";
import { eq } from "drizzle-orm";

/**
 * Konfigurasi Passport untuk Google OAuth 2.0
 */
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        // Ambil data dari Google profile
        const email = profile.emails[0].value;
        const nama = profile.displayName;
        const image = profile.photos[0]?.value || null;

        // Cek apakah user sudah ada di database
        const existingUser = await db
          .select()
          .from(users)
          .where(eq(users.email, email));

        if (existingUser.length > 0) {
          // User sudah ada, login
          const { password, ...userWithoutPassword } = existingUser[0];
          return done(null, userWithoutPassword);
        } else {
          // User baru, register
          const newUser = await db
            .insert(users)
            .values({
              nama,
              email,
              password: "GOOGLE_OAUTH", // Placeholder karena login via Google
              image,
              poin_reputasi: 0,
            })
            .returning();

          const { password, ...userWithoutPassword } = newUser[0];
          return done(null, userWithoutPassword);
        }
      } catch (error) {
        return done(error, null);
      }
    }
  )
);

/**
 * Serialize user untuk session (opsional, karena kita pakai JWT)
 */
passport.serializeUser((user, done) => {
  done(null, user.id_user);
});

/**
 * Deserialize user dari session (opsional, karena kita pakai JWT)
 */
passport.deserializeUser(async (id, done) => {
  try {
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id_user, id));

    if (user.length > 0) {
      const { password, ...userWithoutPassword } = user[0];
      done(null, userWithoutPassword);
    } else {
      done(null, false);
    }
  } catch (error) {
    done(error, null);
  }
});

export default passport;
