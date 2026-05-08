import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { storage } from "./storage.js";
import { randomUUID } from "crypto";
import { determineRoleFromEmail } from "./role-manager.js";
import jwt from "jsonwebtoken";

export function setupGoogleAuth() {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
        console.warn("Google OAuth not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.");
        return;
    }

    passport.use(
        new GoogleStrategy(
            {
                clientID: process.env.GOOGLE_CLIENT_ID,
                clientSecret: process.env.GOOGLE_CLIENT_SECRET,
                callbackURL: process.env.GOOGLE_CALLBACK_URL || "/api/auth/google/callback",
            },
            async (accessToken, refreshToken, profile, done) => {
                try {
                    const email = profile.emails?.[0]?.value;
                    if (!email) {
                        return done(new Error("No email found in Google profile"), undefined);
                    }

                    // Check if user exists by Google ID
                    let user = await storage.getUserByGoogleId(profile.id);

                    if (!user) {
                        // Check if user exists by email (might have registered with email/password)
                        user = await storage.getUserByEmail(email);

                        if (user) {
                            // Link Google account to existing user
                            console.log(`Linking existing user ${email} to Google account: ${profile.id}`);
                            user = await storage.updateUser(user.id, {
                                googleId: profile.id,
                                authProvider: user.authProvider === "local" ? "both" : user.authProvider,
                            });
                        } else {
                            // Create new user with role determined from email
                            const assignedRole = determineRoleFromEmail(email);

                            user = await storage.createUser({
                                email,
                                name: profile.displayName || email.split("@")[0],
                                googleId: profile.id,
                                authProvider: "google",
                                avatar: profile.photos?.[0]?.value || null,
                                role: assignedRole,
                                isActive: true,
                            });

                            console.log(`New user created via Google OAuth: ${email} with role: ${assignedRole}`);
                        }
                    }

                    if (user && !user.isActive) {
                        console.warn(`[AUTH] Login attempt from disabled account: ${user.email} (${user.id})`);
                    }

                    return done(null, user);
                } catch (error) {
                    console.error("[AUTH] Google Strategy error:", error);
                    return done(error as Error, undefined);
                }
            }
        )
    );

    // Serialize user ID to session
    passport.serializeUser((user: any, done) => {
        done(null, user.id);
    });

    // Deserialize user from session
    passport.deserializeUser(async (id: string, done) => {
        try {
            const user = await storage.getUser(id);
            done(null, user || null);
        } catch (error) {
            done(error, null);
        }
    });
}

/**
 * Issue a JWT token for mobile clients.
 * The token contains the user ID, role, and email.
 * Must be verified with the same JWT_SECRET used in jwt-mobile-auth.ts middleware.
 */
export function issueMobileJwt(user: { id: string; role: string; email: string }): string | null {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.warn("[auth] JWT_SECRET not set — cannot issue mobile token");
    return null;
  }
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    secret,
    { expiresIn: "30d" },
  );
}

/**
 * Handle Google OAuth for mobile clients.
 * Receives a Google idToken from the Expo app, verifies it,
 * creates or links the user, and returns a JWT.
 */
export async function handleGoogleMobileAuth(req: any, res: any) {
  try {
    const { idToken, accessToken } = req.body;
    if (!idToken && !accessToken) {
      return res.status(400).json({ error: "idToken or accessToken is required" });
    }

    // For now, return a placeholder response until Google OAuth mobile flow is fully configured
    return res.status(501).json({
      error: "Google mobile auth not yet configured",
      message: "Please use email/password login for now.",
    });
  } catch (error) {
    console.error("[AUTH] Google mobile auth error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}

export { passport };
