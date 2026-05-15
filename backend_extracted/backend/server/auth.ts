import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { OAuth2Client } from "google-auth-library";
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

                    let user = await storage.getUserByGoogleId(profile.id);

                    if (!user) {
                        user = await storage.getUserByEmail(email);

                        if (user) {
                            user = await storage.updateUser(user.id, {
                                googleId: profile.id,
                                authProvider: user.authProvider === "local" ? "both" : user.authProvider,
                            });
                        } else {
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

    passport.serializeUser((user: any, done) => {
        done(null, user.id);
    });

    passport.deserializeUser(async (id: string, done) => {
        try {
            const user = await storage.getUser(id);
            done(null, user || null);
        } catch (error) {
            done(error, null);
        }
    });
}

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
 * Handle Google OAuth for mobile/web clients via expo-auth-session.
 * Accepts either an idToken (preferred) or accessToken.
 * Verifies with Google, creates or links user, returns JWT.
 */
export async function handleGoogleMobileAuth(req: any, res: any) {
  try {
    const { idToken, accessToken } = req.body;

    if (!idToken && !accessToken) {
      return res.status(400).json({ error: "idToken or accessToken is required" });
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(503).json({
        error: "Google OAuth not configured on this server",
        message: "GOOGLE_CLIENT_ID is not set.",
      });
    }

    let googleEmail: string;
    let googleName: string;
    let googleId: string;
    let googleAvatar: string | null = null;

    if (idToken) {
      const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
      const ticket = await client.verifyIdToken({
        idToken,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
      const payload = ticket.getPayload();
      if (!payload || !payload.email) {
        return res.status(400).json({ error: "Invalid Google ID token or missing email" });
      }
      googleEmail = payload.email;
      googleName = payload.name || payload.email.split("@")[0];
      googleId = payload.sub;
      googleAvatar = payload.picture || null;
    } else {
      const infoRes = await fetch(
        `https://www.googleapis.com/oauth2/v3/userinfo`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!infoRes.ok) {
        return res.status(400).json({ error: "Invalid Google access token" });
      }
      const info = await infoRes.json();
      if (!info.email) {
        return res.status(400).json({ error: "Could not retrieve email from Google" });
      }
      googleEmail = info.email;
      googleName = info.name || googleEmail.split("@")[0];
      googleId = info.sub;
      googleAvatar = info.picture || null;
    }

    let user = await storage.getUserByGoogleId(googleId);

    if (!user) {
      user = await storage.getUserByEmail(googleEmail);

      if (user) {
        user = await storage.updateUser(user.id, {
          googleId,
          authProvider: user.authProvider === "local" ? "both" : user.authProvider,
          ...(googleAvatar && !user.avatar ? { avatar: googleAvatar } : {}),
        });
        console.log(`[AUTH] Linked Google account to existing user: ${googleEmail}`);
      } else {
        const assignedRole = determineRoleFromEmail(googleEmail);
        user = await storage.createUser({
          email: googleEmail,
          name: googleName,
          googleId,
          authProvider: "google",
          avatar: googleAvatar,
          role: assignedRole,
          isActive: true,
        });
        console.log(`[AUTH] New user created via Google mobile OAuth: ${googleEmail} role: ${assignedRole}`);
      }
    }

    if (!user || !user.isActive) {
      return res.status(403).json({ error: "Account is disabled. Contact support." });
    }

    const token = issueMobileJwt({ id: user.id, role: user.role, email: user.email });
    if (!token) {
      return res.status(500).json({ error: "Could not issue authentication token" });
    }

    const { password: _pw, ...safeUser } = user as any;
    return res.json({ ...safeUser, token });
  } catch (error: any) {
    console.error("[AUTH] Google mobile auth error:", error?.message || error);
    return res.status(500).json({ error: "Internal server error during Google authentication" });
  }
}

export { passport };
