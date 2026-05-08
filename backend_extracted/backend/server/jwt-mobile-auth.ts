// JWT Bearer Token middleware for mobile clients (ExamsValley Expo app).
//
// The Expo app signs in via POST /api/auth/google/mobile (hosted in the examsvalley
// Expo Router API server), receives a JWT signed with JWT_SECRET, and attaches it as
//   Authorization: Bearer <token>
// on every subsequent request to this Express backend.
//
// This middleware reads that token, verifies it, and sets req.session.userId so that
// all existing route handlers work unchanged — the session is populated exactly as if
// the user had logged in via the normal cookie flow.
//
// HOW TO WIRE IN (one time):
//   In server/index.ts (or wherever you call app.use(session(...))):
//     import { jwtMobileAuth } from "./jwt-mobile-auth.js";
//     app.use(jwtMobileAuth);        // add AFTER session middleware, BEFORE routes
//
// ENV VARS:
//   JWT_SECRET — must match the same value used in the examsvalley Expo Router API route

import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

interface MobileJwtPayload {
  sub: string;   // user ID
  role: string;
  email: string;
  iat: number;
  exp: number;
}

export function jwtMobileAuth(req: Request, _res: Response, next: NextFunction) {
  // Skip if the session is already populated (cookie-based auth wins)
  if ((req.session as any)?.userId) return next();

  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) return next();

  const token = authHeader.slice(7);
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.warn("[jwt-mobile-auth] JWT_SECRET not set — skipping Bearer auth");
    return next();
  }

  try {
    const payload = jwt.verify(token, secret) as MobileJwtPayload;
    (req.session as any).userId = payload.sub;
  } catch (err) {
    // Invalid / expired token — fall through; the route handler will return 401 if needed
    console.warn("[jwt-mobile-auth] Token verification failed:", (err as Error).message);
  }

  next();
}
