import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { env } from "@/config/env";

if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GOOGLE_CALLBACK_URL) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        callbackURL: env.GOOGLE_CALLBACK_URL,
        scope: ["profile", "email"],
      },
      (_accessToken, _refreshToken, profile, done) => {
        // We're not converting the Google profile to a full User here — the
        // googleCallback controller does that work (find-or-create + tokens).
        // The cast lies to TypeScript briefly: req.user will hold a Google
        // Profile, not a User, during the window between this verify callback
        // and the controller. The controller immediately casts it BACK to a
        // Profile shape, so type safety is restored before any business logic.
        return done(null, profile as unknown as Express.User);
      },
    ),
  );
} else {
  console.warn(
    "⚠️  Google OAuth env vars missing. /auth/google routes will fail.",
  );
}

export { passport };