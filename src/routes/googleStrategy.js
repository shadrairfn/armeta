import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import dotenv from "dotenv";
import { db } from "../db.js";
import { users } from "../db/schema.js";
import { eq } from "drizzle-orm";

dotenv.config();

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: "/api/auth/google/callback",
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value || "";
        const existing = await db.query.users.findFirst({
          where: (u, { eq }) => eq(u.email, email),
        });

        let user;
        if (existing) {
          user = existing;
        } else {
          const inserted = await db
            .insert(users)
            .values({
              nama: profile.displayName,
              email: email,
              image: profile.photos?.[0]?.value || "",
              password: "",
            })
            .returning();

          user = inserted[0];
        }

        done(null, user);
      } catch (err) {
        console.error("Error Google Auth:", err);
        done(err, null);
      }
    }
  )
);

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((user, done) => done(null, user));
