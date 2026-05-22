import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import path from "path";
import fs from "fs";
import multer from "multer";

import { storage } from "./storage.js";
import { db } from "./db.js";
import { z } from "zod";
import { passport, handleGoogleMobileAuth, issueMobileJwt } from "./auth.js";
import bcrypt from "bcryptjs";
import { registerAdminRoutes } from "./admin-routes.js";
import { registerMcqRoutes } from "./mcq-routes.js";
import { requireAuth, requireRole, requireApproved } from "./middleware/rbac.js";
import { authLimiter, apiLimiter, adminMutationLimiter } from "./middleware/rate-limit.js";
import { uploadPdf, validatePdf, validateFile, checkDuplicate, buildObjectKey, getPublicUrl, enrichFileWithUrl, deleteFile } from "./supabase-storage.js";
import {
  generateTeacherVerificationOtp,
  getTeacherVerificationExpiryDate,
  getTeacherVerificationExpiryMinutes,
  hashTeacherVerificationOtp,
  maskEmailAddress,
  sendTeacherVerificationOtpEmail,
  verifyTeacherVerificationOtp,
} from "./services/teacher-email-verification.js";
import { validateAuthEmailAddress } from "../shared/email-validation.js";
import { sendEmail } from "./services/email.js";
import { triggerAutomaticDigitization } from "./services/auto-digitizer.js";
import { parseCAIEFilename } from "../shared/caie-utils.js";

// Configure multer for file uploads (in-memory storage)
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });
import {
  insertUserSchema,
  insertBoardSchema,
  insertSubjectSchema,
  insertTopicSchema,
  insertMaterialSchema,
  insertQuizSchema,
  insertQuestionSchema,
  insertQuizAttemptSchema,
  insertAssignmentSchema,
  insertSubmissionSchema,
  insertAnnouncementSchema,
  insertUserProfileSchema,
  insertUserPreferencesSchema,
  insertUserSubjectSchema,
  insertFeedbackSchema,
  insertResourceNodeSchema,
  insertStudentRegistrationSchema,
  insertTutorRegistrationSchema
} from "../shared/schema.js";

const teacherVerificationEmailSchema = z.object({
  email: z.string().email("A valid email address is required"),
});

const teacherVerificationOtpSchema = teacherVerificationEmailSchema.extend({
  otp: z.string().regex(/^\d{6}$/, "OTP must be a 6-digit code"),
});

async function issueTeacherVerificationOtp(user: { id: string; email: string; name: string }) {
  const otp = generateTeacherVerificationOtp();
  const expiresAt = getTeacherVerificationExpiryDate();

  await storage.updateUser(user.id, {
    emailVerificationToken: hashTeacherVerificationOtp(user.email, otp),
    emailVerificationExpires: expiresAt,
    emailVerificationResendCount: (user as any).emailVerificationResendCount + 1,
    lastResentAt: new Date(),
    updatedAt: new Date(),
  });

  try {
    const delivery = await sendTeacherVerificationOtpEmail(user, otp);
    return { delivery, expiresAt };
  } catch (error) {
    console.error("Teacher OTP delivery error:", error);
    return {
      delivery: {
        delivered: false,
        provider: "console" as const,
      },
      expiresAt,
    };
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Content-Type is set per-route (removed global override that broke file serving)

  // Register MCQ system routes (solver, generator, SIE)
  registerMcqRoutes(app);

  // --- AI MCQ Extraction from Image ---
  app.post("/api/teacher/extract-mcq-from-image", 
    requireAuth, 
    requireRole("teacher"), 
    requireApproved,
    upload.single("image"),
    async (req: Request, res: Response) => {
      try {
        if (!req.file) {
          return res.status(400).json({ error: "No image file provided" });
        }

        const { extractMcqFromImage } = await import("./services/mcq-ai.js");
        const mcq = await extractMcqFromImage(req.file.buffer, req.file.mimetype);

        res.json(mcq);
      } catch (error: any) {
        console.error("AI Extraction Error:", error);
        res.status(500).json({ error: error.message || "Failed to extract MCQ from image" });
      }
    }
  );

  // ============================================================================
  // HEALTH CHECK ENDPOINT
  // ============================================================================
  app.get("/health", async (_req: Request, res: Response) => {
    const checks: Record<string, any> = {
      status: "ok",
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      memory: {
        used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
        total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
        unit: "MB",
      },
      database: "unknown",
    };

    try {
      // Quick DB connectivity check
      const result = await db.execute(require('drizzle-orm').sql`SELECT 1 as ok`);
      checks.database = "connected";
    } catch (err) {
      checks.database = "error";
      checks.status = "degraded";
    }

    const statusCode = checks.status === "ok" ? 200 : 503;
    return res.status(statusCode).json(checks);
  });

  app.post("/api/auth/login", authLimiter, async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ error: "Email and password are required" });
      }

      const emailValidation = validateAuthEmailAddress(email);
      if (!emailValidation.isValid) {
        return res.status(400).json({ error: emailValidation.error });
      }

      const user = await storage.getUserByEmail(emailValidation.normalizedEmail);
      if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      // Verify password using bcrypt
      const isPasswordValid = user.password ? await bcrypt.compare(password, user.password) : false;
      if (!isPasswordValid) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      // Check email verification for teachers
      if (user.role === "teacher" && !user.isEmailVerified) {
        return res.status(403).json({
          error: "Email not verified",
          message: "Please verify your email with the OTP sent to your inbox before logging in.",
          needsEmailVerification: true,
          email: user.email,
          maskedEmail: maskEmailAddress(user.email),
        });
      }

      // Check teacher approval status
      if (user.role === "teacher" && !user.isApproved) {
        return res.status(403).json({
          error: "Account pending approval",
          message: "Your teacher account is pending admin approval. You will be notified once approved.",
          needsApproval: true
        });
      }

      if (!user.isActive) {
        return res.status(403).json({ error: "Account is disabled" });
      }

      req.session.userId = user.id;

      // Update last login timestamp
      const updated = await storage.updateUser(user.id, {
        lastLoginAt: new Date(),
      });

      const safeUser = updated ?? user;
      const { password: _, ...userWithoutPassword } = safeUser;

      // Issue JWT token for mobile clients
      const token = issueMobileJwt(safeUser);
      return res.json({ ...userWithoutPassword, token });
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Forgot Password — request a reset code
  app.post("/api/auth/forgot-password", authLimiter, async (req: Request, res: Response) => {
    try {
      const { email } = req.body;
      if (!email) return res.status(400).json({ error: "Email is required" });

      const user = await storage.getUserByEmail(email.toLowerCase());
      if (!user) {
        // Return success even if user not found for security (don't reveal email existence)
        return res.json({ message: "If an account exists with this email, a reset code has been sent." });
      }

      const otp = generateTeacherVerificationOtp();
      const hashedOtp = hashTeacherVerificationOtp(user.email, otp);
      const expires = getTeacherVerificationExpiryDate();

      await storage.updateUser(user.id, {
        resetPasswordToken: hashedOtp,
        resetPasswordExpires: expires,
      });

      // Send the email (simulated or real)
      await sendEmail({
        to: user.email,
        subject: `[ExamsValley] ${otp} is your password reset code`,
        text: `Hi ${user.name},\n\nYour password reset code is: ${otp}\n\nThis code will expire in 10 minutes.\n\nIf you didn't request this, please ignore this email.`,
        html: `<div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
          <h2 style="color: #7c3aed;">Password Reset</h2>
          <p>Hi ${user.name},</p>
          <p>You requested a password reset. Use the code below to set a new password:</p>
          <div style="font-size: 32px; font-weight: bold; color: #7c3aed; background: #f5f3ff; padding: 15px; border-radius: 8px; text-align: center; margin: 20px 0; letter-spacing: 5px;">${otp}</div>
          <p style="color: #666; font-size: 14px;">This code will expire in 10 minutes.</p>
        </div>`
      });

      return res.json({ message: "A reset code has been sent to your email." });
    } catch (error) {
      console.error("Forgot password error:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Reset Password — verify code and update password
  app.post("/api/auth/reset-password", authLimiter, async (req: Request, res: Response) => {
    try {
      const { email, otp, newPassword } = req.body;
      if (!email || !otp || !newPassword) {
        return res.status(400).json({ error: "Email, OTP, and new password are required" });
      }

      if (newPassword.length < 8) {
        return res.status(400).json({ error: "Password must be at least 8 characters long" });
      }

      const user = await storage.getUserByEmail(email.toLowerCase());
      if (!user || !user.resetPasswordToken || !user.resetPasswordExpires) {
        return res.status(400).json({ error: "Invalid or expired reset request" });
      }

      if (new Date() > user.resetPasswordExpires) {
        return res.status(400).json({ error: "Reset code has expired" });
      }

      const isValid = verifyTeacherVerificationOtp(user.email, otp, user.resetPasswordToken);
      if (!isValid) {
        return res.status(400).json({ error: "Invalid reset code" });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 12);
      await storage.updateUser(user.id, {
        password: hashedPassword,
        resetPasswordToken: null,
        resetPasswordExpires: null,
      });

      return res.json({ message: "Password has been reset successfully. You can now log in." });
    } catch (error) {
      console.error("Reset password error:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/student/registration", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const registration = await storage.getStudentRegistrationByUserId(userId);
      return res.json(registration ?? null);
    } catch (error) {
      console.error("Error fetching student registration:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/student/registration", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const parsed = insertStudentRegistrationSchema.safeParse({
        ...req.body,
        userId,
      });

      if (!parsed.success) {
        return res.status(400).json({
          error: "Validation error",
          issues: parsed.error.issues,
        });
      }

      const { userId: _validatedUserId, ...registrationData } = parsed.data;

      const forwarded = req.headers["x-forwarded-for"];
      const ipAddress = Array.isArray(forwarded)
        ? forwarded[0]
        : typeof forwarded === "string"
          ? forwarded.split(",")[0]?.trim()
          : req.socket.remoteAddress ?? null;

      const created = await storage.upsertStudentRegistration(userId, {
        ...registrationData,
        ipAddress,
      });

      return res.status(201).json(created);
    } catch (error) {
      console.error("Error saving student registration:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/tutor/registration", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const registration = await storage.getTutorRegistrationByUserId(userId);
      return res.json(registration ?? null);
    } catch (error) {
      console.error("Error fetching tutor registration:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/tutor/registration", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const parsed = insertTutorRegistrationSchema.safeParse({
        ...req.body,
        userId,
      });

      if (!parsed.success) {
        return res.status(400).json({
          error: "Validation error",
          issues: parsed.error.issues,
        });
      }

      const { userId: _validatedUserId, ...registrationData } = parsed.data;

      const forwarded = req.headers["x-forwarded-for"];
      const ipAddress = Array.isArray(forwarded)
        ? forwarded[0]
        : typeof forwarded === "string"
          ? forwarded.split(",")[0]?.trim()
          : req.socket.remoteAddress ?? null;

      const created = await storage.upsertTutorRegistration(userId, {
        ...registrationData,
        ipAddress,
        userAgent: req.headers["user-agent"] || null,
      });

      return res.status(201).json(created);
    } catch (error) {
      console.error("Error saving tutor registration:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/auth/logout", async (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: "Failed to logout" });
      }
      res.clearCookie("connect.sid");
      return res.json({ message: "Logged out successfully" });
    });
  });

  app.post("/api/auth/change-password", requireAuth, async (req: Request, res: Response) => {
    try {
      const { currentPassword, newPassword } = req.body;
      if (!currentPassword || !newPassword) {
        return res.status(400).json({ error: "Current password and new password are required" });
      }
      if (newPassword.length < 8) {
        return res.status(400).json({ error: "New password must be at least 8 characters long" });
      }
      const user = await storage.getUser(req.user!.id);
      if (!user || !user.password) {
        return res.status(404).json({ error: "User not found" });
      }
      const isValid = await bcrypt.compare(currentPassword, user.password);
      if (!isValid) {
        return res.status(400).json({ error: "Current password is incorrect" });
      }
      const hashed = await bcrypt.hash(newPassword, 12);
      await storage.updateUser(req.user!.id, { password: hashed });
      return res.json({ message: "Password changed successfully" });
    } catch (error) {
      console.error("Error changing password:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/auth/me", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const user = await storage.getUser(req.session.userId);
      if (!user) {
        req.session.destroy(() => { });
        return res.status(401).json({ error: "User not found" });
      }

      if (!user.isActive) {
        req.session.destroy(() => { });
        res.clearCookie("connect.sid");
        return res.status(403).json({ error: "Account disabled" });
      }

      const { password: _, ...userWithoutPassword } = user;
      return res.json(userWithoutPassword);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // EMAIL VERIFICATION ROUTES
  // ============================================================================

  // Verify email with token
  app.get("/api/auth/verify-email", async (req: Request, res: Response) => {
    try {
      const { token } = req.query;

      if (!token || typeof token !== "string") {
        return res.status(400).json({ error: "Verification token is required" });
      }

      // Find user by verification token
      const allUsers = await storage.getAllUsers();
      const user = allUsers.find(u => u.emailVerificationToken === token);

      if (!user) {
        return res.status(400).json({ error: "Invalid verification token" });
      }

      // Check if token has expired
      if (user.emailVerificationExpires && new Date() > user.emailVerificationExpires) {
        return res.status(400).json({
          error: "Verification token has expired",
          expired: true
        });
      }

      // Mark email as verified
      const updated = await storage.updateUser(user.id, {
        isEmailVerified: true,
        emailVerificationToken: null,
        emailVerificationExpires: null,
        updatedAt: new Date(),
      });

      if (!updated) {
        return res.status(500).json({ error: "Failed to verify email" });
      }

      // If this is a teacher and they're now verified but still need approval
      if (updated.role === "teacher" && !updated.isApproved) {
        return res.json({
          success: true,
          message: "Email verified successfully. Your account is pending admin approval.",
          needsApproval: true
        });
      }

      // Activate the user if they were pending
      if (!updated.isActive) {
        await storage.updateUser(user.id, { isActive: true });
      }

      return res.json({ success: true, message: "Email verified successfully" });
    } catch (error) {
      console.error("Email verification error:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/auth/verify-email-otp", authLimiter, async (req: Request, res: Response) => {
    try {
      const parsed = teacherVerificationOtpSchema.safeParse(req.body);
      if (!parsed.success) {
        const firstError = parsed.error.issues[0];
        let errorMessage = "Invalid verification request";

        if (firstError) {
          if (firstError.path.includes("email")) {
            errorMessage = firstError.message || "A valid email address is required";
          } else if (firstError.path.includes("otp")) {
            errorMessage = firstError.message || "OTP must be a 6-digit code";
          } else {
            errorMessage = firstError.message || "Invalid verification request";
          }
        }

        return res.status(400).json({ error: errorMessage });
      }

      const user = await storage.getUserByEmail(parsed.data.email);
      if (!user || user.role !== "teacher") {
        return res.status(404).json({ error: "User not found" });
      }

      if (user.isEmailVerified) {
        return res.json({
          success: true,
          alreadyVerified: true,
          message: user.isApproved
            ? "Email is already verified. You can log in now."
            : "Email is already verified. Your account is pending admin approval.",
          needsApproval: !user.isApproved,
        });
      }

      if (user.emailVerificationExpires && new Date() > user.emailVerificationExpires) {
        return res.status(400).json({
          error: "Verification code has expired",
          expired: true,
        });
      }

      const isOtpValid = verifyTeacherVerificationOtp(
        user.email,
        parsed.data.otp,
        user.emailVerificationToken,
      );

      if (!isOtpValid) {
        return res.status(400).json({ error: "Invalid verification code" });
      }

      const updated = await storage.updateUser(user.id, {
        isEmailVerified: true,
        emailVerificationToken: null,
        emailVerificationExpires: null,
        emailVerificationResendCount: 0, // Reset count
        isActive: true,
        updatedAt: new Date(),
      });

      if (!updated) {
        return res.status(500).json({ error: "Failed to verify email" });
      }

      return res.json({
        success: true,
        message: updated.isApproved
          ? "Email verified successfully. You can log in now."
          : "Email verified successfully. Your account is pending admin approval.",
        needsApproval: !updated.isApproved,
      });
    } catch (error) {
      console.error("Teacher OTP verification error:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Resend verification OTP (for teachers)
  app.post("/api/auth/resend-verification", authLimiter, async (req: Request, res: Response) => {
    try {
      const parsed = teacherVerificationEmailSchema.safeParse(req.body);
      if (!parsed.success) {
        const firstError = parsed.error.issues[0];
        const errorMessage = firstError?.path.includes("email")
          ? (firstError.message || "A valid email address is required")
          : "Invalid resend request";
        return res.status(400).json({ error: errorMessage });
      }

      const user = await storage.getUserByEmail(parsed.data.email);
      if (!user || user.role !== "teacher") {
        return res.status(404).json({ error: "Teacher account not found" });
      }

      if (user.isEmailVerified) {
        return res.status(400).json({ error: "Email is already verified" });
      }

      // Max resend attempts check (e.g., 5 attempts)
      const MAX_RESEND_ATTEMPTS = 5;
      const RESEND_COOLDOWN_SECONDS = 60;

      if (user.emailVerificationResendCount >= MAX_RESEND_ATTEMPTS) {
        return res.status(429).json({ 
          error: "Maximum resend attempts reached. Please contact support.",
          maxAttemptsReached: true 
        });
      }

      if (user.lastResentAt && (Date.now() - new Date(user.lastResentAt).getTime() < RESEND_COOLDOWN_SECONDS * 1000)) {
        const remaining = Math.ceil((RESEND_COOLDOWN_SECONDS * 1000 - (Date.now() - new Date(user.lastResentAt).getTime())) / 1000);
        return res.status(429).json({ 
          error: `Please wait ${remaining} seconds before requesting another code.`,
          cooldownRemaining: remaining
        });
      }

      const { delivery } = await issueTeacherVerificationOtp(user as any);

      return res.json({
        success: true,
        message: delivery.delivered
          ? "Verification code sent"
          : "Verification code generated, but email delivery is not configured. Check server logs in development or configure email delivery in production.",
        email: user.email,
        maskedEmail: maskEmailAddress(user.email),
        requiresEmailVerification: true,
        deliveryMethod: delivery.provider,
        otpExpiresInMinutes: getTeacherVerificationExpiryMinutes(),
      });
    } catch (error) {
      console.error("Resend verification error:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get current user profile (public, by username)
  app.get("/api/profile/:username", async (req: Request, res: Response) => {
    try {
      const { username: rawUsername } = req.params;
      const username = decodeURIComponent(rawUsername);

      // Try finding by username first (case-insensitive)
      let user = await storage.getUserByUsername(username);

      // If not found by username, try finding by name (case-insensitive)
      if (!user) {
        const allUsers = await storage.getAllUsers({ role: "teacher", isActive: true });
        user = allUsers.find(u => 
          u.isApproved && 
          (u.name.toLowerCase() === username.toLowerCase() || 
           u.name.toLowerCase().replace(/\s+/g, '-') === username.toLowerCase().replace(/\s+/g, '-'))
        );
      }

      if (!user || user.role !== "teacher" || !user.isApproved || !user.isActive) {
        return res.status(404).json({ error: "Teacher profile not found" });
      }

      // Fetch additional tutor registration data
      const tutorReg = await storage.getTutorRegistrationByUserId(user.id);

      // Count approved materials by this teacher
      const allMaterials = await storage.getMaterialsByFilters({ uploaderId: user.id, status: "approved" });

      // Resolve subject names if needed
      let resolvedSubjects: string[] = tutorReg?.subjects || [];
      if (resolvedSubjects.length === 0 && user.subjectIds && user.subjectIds.length > 0) {
        const allSubjects = await storage.getAllSubjects();
        resolvedSubjects = user.subjectIds
          .map(id => allSubjects.find(s => s.id === id)?.subjectName)
          .filter((name): name is string => !!name);
      }

      // Compute average rating from feedback table (platform-wide, not per-teacher — use as platform rating)
      // For now return null since feedback is platform-wide; can be extended later
      const ratingAvg: number | null = null;

      // Return enriched public profile
      return res.json({
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email, // public for contact
        avatar: user.avatar,
        bio: user.bio || tutorReg?.bio || null,
        qualifications: user.qualifications,
        experienceYears: user.experienceYears ?? tutorReg?.experienceYears ?? null,
        subjectIds: user.subjectIds,
        // From tutor registration
        phoneNumber: tutorReg?.phoneNumber || null,
        degree: tutorReg?.degree || null,
        subjects: resolvedSubjects,
        linkedinUrl: tutorReg?.linkedinUrl || null,
        availableHours: tutorReg?.availableHours || null, // Real data from DB
        // Stats
        materialCount: allMaterials.length,
        rating: (user.rating && user.rating !== "0") ? parseFloat(user.rating) : null, // Return null if unrated ("0" is default)
      });
    } catch (error) {
      console.error("Profile fetch error:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });


  // Google OAuth for mobile clients (Expo app sends idToken)
  app.post("/api/auth/google/mobile", authLimiter, handleGoogleMobileAuth);

  // Google OAuth routes
  app.get("/api/auth/google", (req: Request, res: Response, next) => {
    passport.authenticate("google", { scope: ["profile", "email"] })(req, res, next);
  });

  app.get("/api/auth/google/callback", (req: Request, res: Response, next) => {
    passport.authenticate("google", { failureRedirect: "/login?error=auth_failed" })(req, res, () => {
      // User authenticated, set session
      const user = (req as any).user;
      if (user) {
        req.session.userId = user.id;
      }
      // Redirect to appropriate dashboard based on role
      const dashboardMap: Record<string, string> = {
        student: '/student/dashboard',
        teacher: '/teacher/dashboard',
        admin: '/admin/dashboard'
      };
      const redirectPath = user?.role ? dashboardMap[user.role] : '/';
      res.redirect(redirectPath);
    });
  });

  // Email/password registration
  app.post("/api/auth/register", authLimiter, async (req: Request, res: Response) => {
    try {
      const { email, password, name } = req.body;
      if (!email || !password || !name) {
        return res.status(400).json({ error: "Email, password, and name are required" });
      }

      const emailValidation = validateAuthEmailAddress(email);
      if (!emailValidation.isValid) {
        return res.status(400).json({ error: emailValidation.error });
      }

      // Password strength validation
      if (password.length < 8) {
        return res.status(400).json({ error: "Password must be at least 8 characters long" });
      }
      if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
        return res.status(400).json({ error: "Password must contain at least one uppercase letter, one lowercase letter, and one number" });
      }

      // Check if user already exists
      const existingUser = await storage.getUserByEmail(emailValidation.normalizedEmail);
      if (existingUser) {
        return res.status(409).json({ error: "User with this email already exists" });
      }

      // Hash password before storing
      const hashedPassword = await bcrypt.hash(password, 12);

      // Role selection with security check (only allow student or teacher on self-reg)
      const requestedRole = req.body.role || "student";
      const finalRole = ["student", "teacher"].includes(requestedRole) ? requestedRole : "student";
      const isTeacher = finalRole === "teacher";

      // Create user
      const user = await storage.createUser({
        email: emailValidation.normalizedEmail,
        password: hashedPassword,
        name,
        role: finalRole,
        authProvider: "local",
        isActive: !isTeacher,
        isEmailVerified: !isTeacher,
        emailVerificationToken: null,
        emailVerificationExpires: isTeacher ? getTeacherVerificationExpiryDate() : null,
        isApproved: !isTeacher,
      });

      if (isTeacher) {
        const { delivery } = await issueTeacherVerificationOtp(user);

        return res.status(201).json({
          success: true,
          role: "teacher",
          email: user.email,
          maskedEmail: maskEmailAddress(user.email),
          requiresEmailVerification: true,
          deliveryMethod: delivery.provider,
          otpExpiresInMinutes: getTeacherVerificationExpiryMinutes(),
          message: delivery.delivered
            ? "Teacher account created. Check your email for the verification code."
            : "Teacher account created, but email delivery is not configured. Check server logs in development or configure email delivery in production.",
        });
      }

      req.session.userId = user.id;
      const { password: _, ...userWithoutPassword } = user;

      // Issue JWT token for mobile clients
      const token = issueMobileJwt(user);
      return res.status(201).json({ ...userWithoutPassword, token });
    } catch (error: any) {
      // Handle race condition: unique constraint violation
      if (error?.code === '23505') {
        return res.status(409).json({ error: "User with this email already exists" });
      }
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Check if email exists (used for real-time validation in login/signup)
  app.post("/api/auth/check-email", authLimiter, async (req: Request, res: Response) => {
    try {
      const { email } = req.body;
      if (!email || typeof email !== "string") {
        return res.status(400).json({ error: "Email is required" });
      }

      const emailValidation = validateAuthEmailAddress(email);
      if (!emailValidation.isValid) {
        return res.json({ exists: false, isValid: false, error: emailValidation.error });
      }

      const user = await storage.getUserByEmail(emailValidation.normalizedEmail);
      return res.json({
        exists: !!user,
        isValid: true,
        role: user?.role || null,
        name: user?.name || null,
      });
    } catch (error) {
      console.error("Check email error:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // ONBOARDING API ROUTES (Anonymous User Support)
  // Big Tech pattern: device-based ID with localStorage + optional server sync
  // ============================================================================

  // Initialize or retrieve anonymous user profile by device ID
  app.post("/api/onboarding/init", async (req: Request, res: Response) => {
    try {
      const { deviceId } = req.body;

      if (!deviceId || typeof deviceId !== "string" || deviceId.length < 20) {
        return res.status(400).json({ error: "Valid deviceId is required" });
      }

      // Check if profile exists
      let profile = await storage.getUserProfileByDeviceId(deviceId);

      if (!profile) {
        // Create new profile
        profile = await storage.createUserProfile({
          deviceId,
          userAgent: req.headers["user-agent"] || null,
        });
      } else {
        // Update last seen
        await storage.updateUserProfile(profile.id, {
          lastSeenAt: new Date(),
          userAgent: req.headers["user-agent"] || null,
        });
      }

      // Get preferences if they exist
      const preferences = await storage.getUserPreferences(profile.id);
      const subjects = await storage.getUserSubjects(profile.id);

      return res.json({
        profileId: profile.id,
        deviceId: profile.deviceId,
        onboardingCompleted: preferences?.onboardingCompleted ?? false,
        preferences: preferences ? {
          boardKey: preferences.boardKey,
          qualKey: preferences.qualKey,
          programKey: preferences.programKey,
          studyMinutesDaily: preferences.studyMinutesDaily,
          difficulty: preferences.difficulty,
          resourceFocus: preferences.resourceFocus,
          examSessionTarget: preferences.examSessionTarget,
        } : null,
        subjectIds: subjects.map(s => s.subjectId),
      });
    } catch (error) {
      console.error("Error in onboarding init:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Complete onboarding - save all preferences
  app.post("/api/onboarding/complete", async (req: Request, res: Response) => {
    try {
      const { deviceId, boardKey, qualKey, programKey, subjectIds, preferences } = req.body;

      if (!deviceId || typeof deviceId !== "string") {
        return res.status(400).json({ error: "deviceId is required" });
      }

      // Get or create profile
      let profile = await storage.getUserProfileByDeviceId(deviceId);
      if (!profile) {
        profile = await storage.createUserProfile({
          deviceId,
          userAgent: req.headers["user-agent"] || null,
        });
      }

      // Save preferences
      await storage.upsertUserPreferences({
        profileId: profile.id,
        boardKey: boardKey || null,
        qualKey: qualKey || null,
        programKey: programKey || null,
        studyMinutesDaily: preferences?.studyMinutesDaily ?? 30,
        difficulty: preferences?.difficulty ?? "medium",
        resourceFocus: preferences?.resourceFocus ?? [],
        examSessionTarget: preferences?.examSessionTarget || null,
        onboardingCompleted: true,
      });

      // Save subjects
      if (Array.isArray(subjectIds)) {
        await storage.setUserSubjects(profile.id, subjectIds);
      }

      return res.json({
        success: true,
        profileId: profile.id,
        message: "Onboarding completed successfully",
      });
    } catch (error) {
      console.error("Error completing onboarding:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get preferences for current device
  app.get("/api/me/preferences", async (req: Request, res: Response) => {
    try {
      const deviceId = req.query.deviceId as string;

      if (!deviceId) {
        return res.status(400).json({ error: "deviceId query parameter is required" });
      }

      const profile = await storage.getUserProfileByDeviceId(deviceId);
      if (!profile) {
        return res.status(404).json({ error: "Profile not found" });
      }

      const preferences = await storage.getUserPreferences(profile.id);
      const subjects = await storage.getUserSubjects(profile.id);

      return res.json({
        profileId: profile.id,
        onboardingCompleted: preferences?.onboardingCompleted ?? false,
        preferences: preferences ? {
          boardKey: preferences.boardKey,
          qualKey: preferences.qualKey,
          programKey: preferences.programKey,
          studyMinutesDaily: preferences.studyMinutesDaily,
          difficulty: preferences.difficulty,
          resourceFocus: preferences.resourceFocus,
          examSessionTarget: preferences.examSessionTarget,
          theme: preferences.theme,
          language: preferences.language,
        } : null,
        subjectIds: subjects.map(s => s.subjectId),
      });
    } catch (error) {
      console.error("Error fetching preferences:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Register admin-specific routes (all protected by requireAuth + requireRole("admin"))
  registerAdminRoutes(app);

  app.get("/api/boards", async (_req: Request, res: Response) => {
    try {
      const boards = await storage.getAllBoards();
      return res.json(boards);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/boards/:id", async (req: Request, res: Response) => {
    try {
      const board = await storage.getBoard(req.params.id);
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }
      return res.json(board);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/boards", apiLimiter, requireAuth, requireRole("admin"), async (req: Request, res: Response) => {
    try {
      const parsed = insertBoardSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const board = await storage.createBoard(parsed.data);
      return res.status(201).json(board);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/boards/:id", apiLimiter, requireAuth, requireRole("admin"), async (req: Request, res: Response) => {
    try {
      const board = await storage.updateBoard(req.params.id, req.body);
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }
      return res.json(board);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/subjects", async (req: Request, res: Response) => {
    try {
      const { boardId, qualId, branchId } = req.query;
      let subjects;

      if (qualId && typeof qualId === "string") {
        subjects = await storage.getSubjectsByQualification(qualId, branchId as string | undefined);
      } else if (boardId && typeof boardId === "string") {
        subjects = await storage.getSubjectsByBoard(boardId);
      } else {
        subjects = await storage.getAllSubjects();
      }

      const data = subjects.map(s => ({
        ...s,
        name: s.subjectName,
        code: s.subjectCode,
        isActive: s.isActive
      }));
      return res.json(data);
    } catch (error) {
      console.error("Error fetching subjects:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/subjects/:id", async (req: Request, res: Response) => {
    try {
      const subject = await storage.getSubject(req.params.id);
      if (!subject) {
        return res.status(404).json({ error: "Subject not found" });
      }
      return res.json({
        ...subject,
        name: subject.subjectName,
        code: subject.subjectCode,
        isActive: subject.isActive
      });
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // PAPACAMBRIDGE-STYLE CURRICULUM ROUTES
  // ============================================================================

  app.get("/api/curriculum/boards", async (_req: Request, res: Response) => {
    try {
      const boards = await storage.getAllBoards();
      // Filter out disabled boards for the public site
      return res.json(boards.filter(b => b.isEnabled));
    } catch (error) {
      console.error("Error fetching curriculum boards:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/curriculum/branches", async (req: Request, res: Response) => {
    try {
      const { qualId } = req.query;
      if (!qualId || typeof qualId !== "string") {
        return res.status(400).json({ error: "qualId is required" });
      }
      const branches = await storage.getBranchesByQualification(qualId);
      return res.json(branches);
    } catch (error) {
      console.error("Error fetching branches:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/curriculum/qualifications", async (req: Request, res: Response) => {
    try {
      const { boardId } = req.query;
      if (!boardId || typeof boardId !== "string") {
        return res.status(400).json({ error: "boardId is required" });
      }
      const quals = await storage.getQualificationsByBoard(boardId);
      return res.json(quals);
    } catch (error) {
      console.error("Error fetching qualifications:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/curriculum/boards/:boardKey/qualifications", async (req: Request, res: Response) => {
    try {
      // Try by ID first (Admin Resource Manager passes the board ID),
      // then fall back to boardKey lookup (used by the public curriculum routes)
      const board = (await storage.getBoard(req.params.boardKey)) ?? (await storage.getBoardByKey(req.params.boardKey));
      if (!board) return res.status(404).json({ error: "Board not found" });

      const quals = await storage.getQualificationsByBoard(board.id);
      return res.json(quals);
    } catch (error) {
      console.error("Error fetching qualifications:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/curriculum/qualifications/:qualId/subjects", async (req: Request, res: Response) => {
    try {
      const { branchId } = req.query;
      const subjects = await storage.getSubjectsByQualification(
        req.params.qualId,
        branchId as string | undefined
      );
      return res.json(subjects);
    } catch (error) {
      console.error("Error fetching subjects by qualification:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/curriculum/subjects", async (_req: Request, res: Response) => {
    try {
      const subjects = await storage.getAllSubjects();
      return res.json(subjects);
    } catch (error) {
      console.error("Error fetching all subjects:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/curriculum/qualifications/:qualId/branches", async (req: Request, res: Response) => {
    try {
      const branches = await storage.getBranchesByQualification(req.params.qualId);
      return res.json(branches);
    } catch (error) {
      console.error("Error fetching branches:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/curriculum/subject-groups/:programId", async (req: Request, res: Response) => {
    try {
      const groups = await storage.getSubjectGroupsByProgram(req.params.programId);
      return res.json(groups);
    } catch (error) {
      console.error("Error fetching subject groups:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/curriculum/topics", async (req: Request, res: Response) => {
    try {
      const { subjectId } = req.query;
      if (!subjectId || typeof subjectId !== "string") {
        return res.status(400).json({ error: "subjectId is required" });
      }
      const topics = await storage.getTopicsBySubject(subjectId);
      return res.json(topics);
    } catch (error) {
      console.error("Error fetching topics:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/curriculum/subjects/:subjectId/context", async (req: Request, res: Response) => {
    try {
      const context = await storage.getSubjectWithContext(req.params.subjectId);
      if (!context) return res.status(404).json({ error: "Subject not found" });
      return res.json(context);
    } catch (error) {
      console.error("Error fetching subject context:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/curriculum/subjects/:subjectId/resource-nodes", async (req: Request, res: Response) => {
    try {
      const { resourceKey, parentNodeId } = req.query;
      if (!resourceKey) return res.status(400).json({ error: "resourceKey is required" });

      const nodes = await storage.getResourceNodes(
        req.params.subjectId,
        resourceKey as string,
        parentNodeId as string | undefined
      );
      return res.json(nodes);
    } catch (error) {
      console.error("Error fetching resource nodes:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/curriculum/subjects/:subjectId/resource/:resourceKey/files", async (req: Request, res: Response) => {
    try {
      const files = await storage.getFileAssetsBySubjectAndResource(
        req.params.subjectId,
        req.params.resourceKey
      );
      return res.json(files);
    } catch (error) {
      console.error("Error fetching resource files:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });


  app.get("/api/curriculum/resource-categories", async (_req: Request, res: Response) => {
    try {
      const categories = await storage.getResourceCategories();
      return res.json(categories);
    } catch (error) {
      console.error("Error fetching resource categories:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });


  // Get resource nodes for a subject and resource type
  app.get("/api/curriculum/subjects/:subjectId/resource/:resourceKey/nodes", async (req: Request, res: Response) => {
    try {
      const { parentNodeId } = req.query;
      const nodes = await storage.getResourceNodes(
        req.params.subjectId,
        req.params.resourceKey,
        parentNodeId as string | null | undefined
      );
      return res.json(nodes);
    } catch (error) {
      console.error("Error fetching resource nodes:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // QUIZ & QUESTION ROUTES
  // ============================================================================

  app.get("/api/quizzes", async (_req: Request, res: Response) => {
    try {
      const quizzes = await storage.getAllQuizzes();
      return res.json(quizzes);
    } catch (error) {
      console.error("Error fetching quizzes:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/teacher/quizzes", requireAuth, requireRole("teacher"), async (req: Request, res: Response) => {
    try {
      const quizzes = await storage.getQuizzesByFilters({ creatorId: req.user!.id });
      return res.json(quizzes);
    } catch (error) {
      console.error("Error fetching teacher quizzes:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/quizzes", requireAuth, requireRole("teacher"), async (req: Request, res: Response) => {
    try {
      const parsed = insertQuizSchema.safeParse({
        ...req.body,
        creatorId: req.user!.id,
      });

      if (!parsed.success) {
        return res.status(400).json({ error: "Validation error", issues: parsed.error.issues });
      }

      const quiz = await storage.createQuiz(parsed.data);
      return res.status(201).json(quiz);
    } catch (error) {
      console.error("Error creating quiz:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/quizzes/my-stats", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = req.user!.id;
      const attempts = await storage.getQuizAttemptsByUser(userId);
      
      const stats = attempts.reduce((acc: any, curr: any) => {
        if (!acc[curr.quizId]) {
          acc[curr.quizId] = { count: 0, latestScore: 0, latestAt: null };
        }
        acc[curr.quizId].count++;
        if (!acc[curr.quizId].latestAt || new Date(curr.completedAt || 0) > new Date(acc[curr.quizId].latestAt)) {
          acc[curr.quizId].latestScore = curr.score;
          acc[curr.quizId].latestAt = curr.completedAt;
        }
        return acc;
      }, {});

      return res.json(stats);
    } catch (error) {
      console.error("Error fetching quiz stats:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/quizzes/my-attempts", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = req.user!.id;
      const attempts = await storage.getQuizAttemptsByUser(userId);
      return res.json(attempts);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/quizzes/:id", async (req: Request, res: Response) => {
    try {
      const quizzes = await storage.getAllQuizzes();
      const quiz = (quizzes as any[]).find((q: any) => q.id === req.params.id);
      if (!quiz) return res.status(404).json({ error: "Quiz not found" });
      return res.json(quiz);
    } catch (error) {
      console.error("Error fetching quiz:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/quizzes/:id/questions", async (req: Request, res: Response) => {
    try {
      const questions = await storage.getQuestionsByQuiz(req.params.id);
      return res.json(questions);
    } catch (error) {
      console.error("Error fetching quiz questions:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/quizzes/:id", requireAuth, requireRole("teacher"), async (req: Request, res: Response) => {
    try {
      const quiz = await storage.updateQuiz(req.params.id, req.body);
      if (!quiz) return res.status(404).json({ error: "Quiz not found" });
      return res.json(quiz);
    } catch (error) {
      console.error("Error updating quiz:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/quizzes/:id/questions", requireAuth, requireRole("teacher"), async (req: Request, res: Response) => {
    try {
      const parsed = insertQuestionSchema.safeParse({
        ...req.body,
        quizId: req.params.id,
      });

      if (!parsed.success) {
        return res.status(400).json({ error: "Validation error", issues: parsed.error.issues });
      }

      const question = await storage.createQuestion(parsed.data);
      return res.status(201).json(question);
    } catch (error) {
      console.error("Error creating question:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/questions/:id", requireAuth, requireRole("teacher"), async (req: Request, res: Response) => {
    try {
      const question = await storage.updateQuestion(req.params.id, req.body);
      if (!question) return res.status(404).json({ error: "Question not found" });
      return res.json(question);
    } catch (error) {
      console.error("Error updating question:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get a single resource node by ID
  app.get("/api/curriculum/nodes/:nodeId", async (req: Request, res: Response) => {
    try {
      const node = await storage.getResourceNode(req.params.nodeId);
      if (!node) {
        return res.status(404).json({ error: "Node not found" });
      }
      return res.json(node);
    } catch (error) {
      console.error("Error fetching resource node:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get files for a specific node
  app.get("/api/curriculum/nodes/:nodeId/files", async (req: Request, res: Response) => {
    try {
      const files = await storage.getFileAssets(req.params.nodeId);
      // Enrich each file with Supabase URL if available
      const enrichedFiles = files.map(enrichFileWithUrl);
      return res.json(enrichedFiles);
    } catch (error) {
      console.error("Error fetching files:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });


  // Get a single file by ID
  app.get("/api/curriculum/files/:fileId", async (req: Request, res: Response) => {
    try {
      const file = await storage.getFileAsset(req.params.fileId);
      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }

      // Enrich with Supabase URL or fallback to local
      const enrichedFile = enrichFileWithUrl(file);
      return res.json(enrichedFile);
    } catch (error) {
      console.error("Error fetching file:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Serve the raw file content — redirects to Supabase Storage URL
  app.get("/api/curriculum/files/:fileId/raw", async (req: Request, res: Response) => {
    try {
      const file = await storage.getFileAsset(req.params.fileId);
      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }

      // Prefer Supabase Storage: use objectKey to get a signed URL (1 hour TTL)
      if (file.objectKey) {
        const { getSignedUrl, getPublicUrl } = await import("./supabase-storage.js");
        const signedUrl = await getSignedUrl(file.objectKey, 3600);
        if (signedUrl) {
          return res.redirect(302, signedUrl);
        }
        // Fall back to public URL if signing fails
        const publicUrl = getPublicUrl(file.objectKey);
        if (publicUrl) {
          return res.redirect(302, publicUrl);
        }
      }

      // Fall back to the stored URL field (e.g. direct Supabase CDN link)
      if (file.url) {
        return res.redirect(302, file.url);
      }

      console.error(`No Supabase object key or URL for file ${file.id} (${file.fileName})`);
      return res.status(404).json({ error: "File content not available" });
    } catch (error) {
      console.error("Error serving raw file:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Serve the HTML-based PDF.js viewer
  app.get("/api/curriculum/files/viewer", async (req: Request, res: Response) => {
    const pdfUrl = req.query.url as string;
    if (!pdfUrl) {
      return res.status(400).send("Missing PDF URL parameter");
    }

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=yes">
        <title>Document Viewer</title>
        <style>
          body {
            margin: 0;
            padding: 0;
            background-color: #121212;
            color: #ffffff;
            font-family: system-ui, -apple-system, sans-serif;
            display: flex;
            flex-direction: column;
            align-items: center;
            min-height: 100vh;
          }
          #loading {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            background-color: #121212;
            z-index: 9999;
            font-size: 14px;
            color: #a0a0a0;
          }
          .spinner {
            width: 40px;
            height: 40px;
            border: 3px solid rgba(0, 74, 198, 0.15);
            border-radius: 50%;
            border-top-color: #004ac6;
            animation: spin 0.8s linear infinite;
            margin-bottom: 16px;
          }
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
          #container {
            width: 100%;
            max-width: 800px;
            padding: 8px 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            box-sizing: border-box;
            gap: 12px;
          }
          .page-wrapper {
            position: relative;
            width: 95%;
            margin: 0 auto;
            box-shadow: 0 4px 12px rgba(0,0,0,0.5);
            border-radius: 8px;
            overflow: hidden;
            background-color: #1e1e1e;
          }
          canvas {
            display: block;
            width: 100%;
            height: auto;
          }
          .page-number {
            position: absolute;
            bottom: 8px;
            right: 8px;
            background: rgba(0, 0, 0, 0.6);
            color: #fff;
            padding: 2px 8px;
            border-radius: 4px;
            font-size: 11px;
          }
        </style>
        <script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.min.js"></script>
      </head>
      <body>
        <div id="loading">
          <div class="spinner"></div>
          <div id="loading-text">Loading document...</div>
        </div>
        <div id="container"></div>

        <script>
          const url = decodeURIComponent("${encodeURIComponent(pdfUrl)}");
          pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js';

          const container = document.getElementById('container');
          const loadingEl = document.getElementById('loading');
          const loadingTextEl = document.getElementById('loading-text');

          pdfjsLib.getDocument(url).promise.then(async (pdf) => {
            loadingTextEl.innerText = "Rendering pages...";
            
            for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
              const pageWrapper = document.createElement('div');
              pageWrapper.className = 'page-wrapper';
              container.appendChild(pageWrapper);

              const canvas = document.createElement('canvas');
              pageWrapper.appendChild(canvas);

              const pageNumBadge = document.createElement('div');
              pageNumBadge.className = 'page-number';
              pageNumBadge.innerText = pageNum + ' / ' + pdf.numPages;
              pageWrapper.appendChild(pageNumBadge);

              const page = await pdf.getPage(pageNum);
              const viewport = page.getViewport({ scale: 1.5 });
              const context = canvas.getContext('2d');
              canvas.height = viewport.height;
              canvas.width = viewport.width;

              await page.render({
                canvasContext: context,
                viewport: viewport
              }).promise;

              if (pageNum === 1) {
                loadingEl.style.display = 'none';
              }
            }
            loadingEl.style.display = 'none';
          }).catch(err => {
            loadingEl.innerHTML = '<div style="color: #ef4444; padding: 24px; text-align: center; font-size: 16px;">' +
              '<div style="font-weight: bold; margin-bottom: 8px;">Failed to load PDF</div>' +
              '<div style="font-size: 13px; color: #a0a0a0;">' + err.message + '</div>' +
              '</div>';
          });
        </script>
      </body>
      </html>
    `;
    res.setHeader("Content-Type", "text/html");
    return res.send(html);
  });

  // ============================================================================
  // SUPABASE FILE MANAGEMENT ROUTES
  // ============================================================================

  // Upload a single PDF file
  app.post("/api/curriculum/files/upload", adminMutationLimiter, requireAuth, requireRole("admin"), upload.single('file'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file provided' });
      }

      // Validate PDF
      const validation = validatePdf(req.file);
      if (!validation.valid) {
        return res.status(400).json({ error: validation.error });
      }

      const { subjectId, resourceKey, nodeId, fileType, year, session, paper, variant, title, boardKey, qualKey, subjectSlug } = req.body;

      if (!subjectId || !resourceKey || !nodeId) {
        return res.status(400).json({ error: 'subjectId, resourceKey, and nodeId are required' });
      }

      const parsedFilename = parseCAIEFilename(req.file.originalname);

      // Prefer explicit client metadata, but infer CAIE past-paper metadata from filenames
      // like 9706_s20_qp_12.pdf when fields are omitted.
      const resolvedFileType = fileType || (parsedFilename.isValid ? parsedFilename.fileType : 'other');
      const resolvedYear = year ? parseInt(year) : parsedFilename.year;
      const resolvedSession = session || parsedFilename.session;
      const resolvedPaper = paper ? parseInt(paper) : parsedFilename.paper;
      const resolvedVariant = variant ? parseInt(variant) : parsedFilename.variant;

      // Build object key for Supabase Storage
      const objectKey = buildObjectKey({
        boardKey: boardKey || 'unknown',
        qualKey: qualKey || 'unknown',
        subjectSlug: subjectSlug || 'unknown',
        resourceKey,
        fileName: req.file.originalname,
        year: resolvedYear || undefined,
        session: resolvedSession || undefined,
      });

      // Check for duplicates
      const isDuplicate = await checkDuplicate(objectKey);
      if (isDuplicate) {
        if (resolvedFileType === 'ms' && subjectId && resolvedYear && resolvedSession && resolvedPaper && resolvedVariant) {
          try {
            const { parseMarkSchemePdf } = await import("./services/ms-parser.js");
            const mcqStorage = await import("./mcq-storage.js");
            const answers = await parseMarkSchemePdf(req.file.buffer);
            await mcqStorage.upsertMcqPastPaperAnswers({
              subjectId,
              year: resolvedYear,
              session: resolvedSession,
              paper: resolvedPaper,
              variant: resolvedVariant,
              answers: answers.join(','),
            });
          } catch (err: any) {
            console.warn('[AUTO-DIGITIZER] Duplicate MS answer-key parsing failed:', err.message);
          }
        }
        // Return 200 instead of 409 so Uppy (and the user) considers this a success/skip.
        return res.status(200).json({
          status: 'success',
          message: 'File already exists, skipping upload',
          details: { objectKey }
        });
      }

      // Upload to Supabase Storage
      const uploadResult = await uploadPdf(req.file.buffer, objectKey, req.file.mimetype);
      if (!uploadResult.success) {
        return res.status(500).json({ error: uploadResult.error });
      }

      // Insert metadata into database
      const fileAsset = await storage.createFileAsset({
        subjectId,
        resourceKey,
        nodeId,
        title: title || req.file.originalname,
        fileName: req.file.originalname,
        mimeType: req.file.mimetype,
        fileSize: req.file.size,
        fileType: resolvedFileType,
        year: resolvedYear,
        session: resolvedSession,
        paper: resolvedPaper,
        variant: resolvedVariant,
        objectKey,
        url: uploadResult.publicUrl,
        isPublic: true,
      });

      // Trigger automatic digitization asynchronously in the background
      if (fileAsset.fileType === 'qp' || fileAsset.fileType === 'ms') {
        triggerAutomaticDigitization(fileAsset, req.file.buffer).catch(err => {
          console.error('[AUTO-DIGITIZER] Background digitization failed:', err);
        });
      }

      return res.status(201).json({
        status: 'success',
        details: enrichFileWithUrl(fileAsset),
      });
    } catch (error) {
      console.error('Error uploading file:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Increment download count
  app.post("/api/curriculum/files/:fileId/download", async (req: Request, res: Response) => {
    try {
      const file = await storage.getFileAsset(req.params.fileId);
      if (!file) {
        return res.status(404).json({ error: 'File not found' });
      }

      await storage.incrementDownloadCount(req.params.fileId);
      return res.json({ status: 'success', downloadCount: (file.downloadCount || 0) + 1 });
    } catch (error) {
      console.error('Error incrementing download count:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Paginated file listing with filters
  app.get("/api/curriculum/files", async (req: Request, res: Response) => {
    try {
      const { subjectId, resourceKey, fileType, year, session, page, limit } = req.query;

      const filters: any = {};
      if (subjectId && typeof subjectId === 'string') filters.subjectId = subjectId;
      if (resourceKey && typeof resourceKey === 'string') filters.resourceKey = resourceKey;
      if (fileType && typeof fileType === 'string') filters.fileType = fileType;
      if (year) filters.year = parseInt(year as string);
      if (session && typeof session === 'string') filters.session = session;

      const pageNum = parseInt(page as string) || 1;
      const limitNum = Math.min(parseInt(limit as string) || 20, 100); // Max 100 per page

      const result = await storage.getFileAssetsPaginated(filters, pageNum, limitNum);

      // Enrich files with Supabase URLs
      const enrichedFiles = result.files.map(enrichFileWithUrl);

      return res.json({
        files: enrichedFiles,
        total: result.total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(result.total / limitNum),
      });
    } catch (error) {
      console.error('Error fetching paginated files:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  });

  app.post("/api/subjects", apiLimiter, requireAuth, requireRole("admin"), async (req: Request, res: Response) => {
    try {
      const parsed = insertSubjectSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const subject = await storage.createSubject(parsed.data);
      if (!subject) {
        return res.status(500).json({ error: "Failed to create subject" });
      }
      return res.status(201).json({
        ...subject,
        name: subject.subjectName,
        code: subject.subjectCode,
        isActive: subject.isActive
      });
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/subjects/:id", apiLimiter, requireAuth, requireRole("admin"), async (req: Request, res: Response) => {
    try {
      const subject = await storage.updateSubject(req.params.id, req.body);
      if (!subject) {
        return res.status(404).json({ error: "Subject not found" });
      }
      return res.json({
        ...subject,
        name: subject.subjectName,
        code: subject.subjectCode,
        isActive: subject.isActive
      });
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Delete a subject (Admin only)
  app.delete("/api/subjects/:id", apiLimiter, requireAuth, requireRole("admin"), async (req: Request, res: Response) => {
    try {
      const subject = await storage.getSubject(req.params.id);
      if (!subject) {
        return res.status(404).json({ error: "Subject not found" });
      }
      const deleted = await storage.deleteSubject(req.params.id);
      if (!deleted) {
        return res.status(500).json({ error: "Failed to delete subject" });
      }
      return res.json({ message: "Subject deleted successfully" });
    } catch (error) {
      console.error("Error deleting subject:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/topics", async (req: Request, res: Response) => {
    try {
      const { subjectId } = req.query;
      if (!subjectId || typeof subjectId !== "string") {
        return res.status(400).json({ error: "subjectId query parameter is required" });
      }
      const topics = await storage.getTopicsBySubject(subjectId);
      return res.json(topics);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/topics", requireAuth, requireRole("teacher"), requireApproved, async (req: Request, res: Response) => {
    try {
      const parsed = insertTopicSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const topic = await storage.createTopic(parsed.data);
      return res.status(201).json(topic);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/topics/:id", requireAuth, requireRole("teacher"), requireApproved, async (req: Request, res: Response) => {
    try {
      const topic = await storage.updateTopic(req.params.id, req.body);
      if (!topic) {
        return res.status(404).json({ error: "Topic not found" });
      }
      return res.json(topic);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/topics/:id", requireAuth, requireRole("admin"), async (req: Request, res: Response) => {
    try {
      const deleted = await storage.deleteTopic(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Topic not found" });
      }
      return res.json({ message: "Topic deleted successfully" });
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/materials", async (req: Request, res: Response) => {
    try {
      const { boardId, subjectId, topicId, type, status } = req.query;
      const filters: any = {};
      if (boardId && typeof boardId === "string") filters.boardId = boardId;
      if (subjectId && typeof subjectId === "string") filters.subjectId = subjectId;
      if (topicId && typeof topicId === "string") filters.topicId = topicId;
      if (type && typeof type === "string") filters.type = type;

      // Enforce status filtering for public requests
      // Only admins and teachers can view non-approved content via this endpoint
      if (status && typeof status === "string") {
        filters.status = status;
      } else {
        filters.status = "approved";
      }

      const materials = await storage.getMaterialsByFilters(filters);
      return res.json(materials);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/materials/:id", async (req: Request, res: Response) => {
    try {
      const material = await storage.getMaterial(req.params.id);
      if (!material) {
        return res.status(404).json({ error: "Material not found" });
      }
      return res.json(material);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/materials", requireAuth, requireApproved, async (req: Request, res: Response) => {
    console.log(`[DEBUG] Received material creation request. User: ${req.user?.id}`);
    console.log(`[DEBUG] Body: ${JSON.stringify(req.body)}`);
    try {
      const parsed = insertMaterialSchema.safeParse(req.body);
      if (!parsed.success) {
        console.log(`[DEBUG] Validation failed: ${parsed.error.message}`);
        return res.status(400).json({ error: parsed.error.message });
      }

      // Teachers' materials go to pending status for admin review
      const status = req.user?.role === "admin" ? "approved" : "pending";

      const material = await storage.createMaterial({
        ...parsed.data,
        status,
        uploaderId: req.user!.id,
      });
      return res.status(201).json(material);
    } catch (error) {
      console.error('[ERROR] Material creation failed:', error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/teacher/materials", requireAuth, requireApproved, async (req: Request, res: Response) => {
    try {
      const { status, type } = req.query;
      const filters: any = { uploaderId: req.user!.id };
      if (status && typeof status === "string") filters.status = status;
      if (type && typeof type === "string") filters.type = type;

      const materials = await storage.getMaterialsByFilters(filters);
      return res.json(materials);
    } catch (error) {
      console.error('Error fetching teacher materials:', error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/teacher/upload", requireAuth, requireApproved, upload.single('file'), async (req: Request, res: Response) => {
    console.log(`[DEBUG] Received teacher upload request from user: ${req.user?.id}`);
    try {
      if (!req.file) {
        console.log('[DEBUG] No file provided in upload request');
        return res.status(400).json({ error: 'No file provided' });
      }
      console.log(`[DEBUG] Uploading file: ${req.file.originalname} (${req.file.mimetype}, ${req.file.size} bytes)`);

      // Allow PDF and common images for teacher materials
      const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
      const validation = validateFile(req.file, allowedTypes);
      if (!validation.valid) {
        return res.status(400).json({ error: validation.error });
      }

      const fileExt = path.extname(req.file.originalname).toLowerCase();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}${fileExt}`;
      const objectKey = `teacher-uploads/${req.user!.id}/${fileName}`;

      const uploadResult = await uploadPdf(req.file.buffer, objectKey, req.file.mimetype);
      if (!uploadResult.success) {
        return res.status(500).json({ error: uploadResult.error });
      }

      return res.json({
        url: uploadResult.publicUrl,
        objectKey: uploadResult.objectKey,
        fileName: req.file.originalname,
        fileSize: req.file.size,
        mimeType: req.file.mimetype
      });
    } catch (error) {
      console.error('Error in teacher upload:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  });

  app.patch("/api/materials/:id", apiLimiter, requireAuth, requireApproved, async (req: Request, res: Response) => {
    try {
      // Fetch existing material first
      const existing = await storage.getMaterial(req.params.id);
      if (!existing) {
        return res.status(404).json({ error: "Material not found" });
      }

      // Check ownership - only owner or admin can update
      if (existing.uploaderId !== req.user!.id && req.user!.role !== "admin") {
        return res.status(403).json({ error: "Not authorized to modify this material" });
      }

      const material = await storage.updateMaterial(req.params.id, req.body);
      if (!material) {
        return res.status(404).json({ error: "Material not found" });
      }
      return res.json(material);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });


  app.get("/api/quizzes", async (req: Request, res: Response) => {
    try {
      const { boardId, subjectId, topicId, type } = req.query;
      const filters: Record<string, string> = {};
      if (boardId && typeof boardId === "string") filters.boardId = boardId;
      if (subjectId && typeof subjectId === "string") filters.subjectId = subjectId;
      if (topicId && typeof topicId === "string") filters.topicId = topicId;
      if (type && typeof type === "string") filters.type = type;

      // If student is logged in, show their assigned quizzes
      const userId = req.user?.id;
      const userRole = req.user?.role;

      if (userId && userRole === "student") {
        const assigned = await storage.getAssignedQuizzes(userId);
        if (assigned.length > 0) {
          return res.json(assigned);
        }
      }

      // Default: show approved and active quizzes
      const quizzes = await storage.getQuizzesByFilters({ ...filters, status: "approved", isActive: true });
      return res.json(quizzes);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Moved to earlier position to avoid being caught by :id route

  app.post("/api/quizzes/:id/attempts", requireAuth, async (req: Request, res: Response) => {
    try {
      const quizId = req.params.id;
      const userId = req.user!.id;

      const data = {
        ...req.body,
        quizId,
        userId,
        startedAt: req.body.startedAt ? new Date(req.body.startedAt) : new Date(),
        completedAt: new Date(),
      };

      const parsed = insertQuizAttemptSchema.safeParse(data);

      if (!parsed.success) {
        return res.status(400).json({ error: "Validation error", issues: parsed.error.issues });
      }

      const attempt = await storage.createQuizAttempt(parsed.data);
      return res.json(attempt);
    } catch (error) {
      console.error("Error saving quiz attempt:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/quizzes/:id", async (req: Request, res: Response) => {
    try {
      const quiz = await storage.getQuiz(req.params.id);
      if (!quiz) {
        return res.status(404).json({ error: "Quiz not found" });
      }

      const questions = await storage.getQuestionsByQuiz(req.params.id);
      return res.json({ ...quiz, questions });
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/quizzes", requireAuth, requireRole("teacher"), requireApproved, async (req: Request, res: Response) => {
    try {
      const parsed = insertQuizSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const quiz = await storage.createQuiz(parsed.data);
      return res.status(201).json(quiz);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/quizzes/:id", requireAuth, requireRole("teacher"), async (req: Request, res: Response) => {
    try {
      const quiz = await storage.updateQuiz(req.params.id, req.body);
      if (!quiz) {
        return res.status(404).json({ error: "Quiz not found" });
      }
      return res.json(quiz);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/quizzes/:quizId/questions", async (req: Request, res: Response) => {
    try {
      const questions = await storage.getQuestionsByQuiz(req.params.quizId);
      return res.json(questions);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/quizzes/:quizId/questions", requireAuth, requireRole("teacher"), requireApproved, async (req: Request, res: Response) => {
    try {
      const questionData = { ...req.body, quizId: req.params.quizId };
      const parsed = insertQuestionSchema.safeParse(questionData);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const question = await storage.createQuestion(parsed.data);
      return res.status(201).json(question);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/questions/:id", requireAuth, requireRole("teacher"), requireApproved, async (req: Request, res: Response) => {
    try {
      const question = await storage.updateQuestion(req.params.id, req.body);
      if (!question) {
        return res.status(404).json({ error: "Question not found" });
      }
      return res.json(question);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/questions/:id", requireAuth, requireRole("teacher"), requireApproved, async (req: Request, res: Response) => {
    try {
      const deleted = await storage.deleteQuestion(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Question not found" });
      }
      return res.json({ message: "Question deleted successfully" });
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/quiz-attempts", requireAuth, async (req: Request, res: Response) => {
    try {
      const { userId, quizId } = req.query;
      let attempts;
      if (userId && typeof userId === "string") {
        attempts = await storage.getQuizAttemptsByUser(userId);
      } else if (quizId && typeof quizId === "string") {
        attempts = await storage.getQuizAttemptsByQuiz(quizId);
      } else {
        return res.status(400).json({ error: "userId or quizId query parameter is required" });
      }
      return res.json(attempts);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/quiz-attempts/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const attempt = await storage.getQuizAttempt(req.params.id);
      if (!attempt) {
        return res.status(404).json({ error: "Quiz attempt not found" });
      }
      return res.json(attempt);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/quiz-attempts", requireAuth, async (req: Request, res: Response) => {
    try {
      const parsed = insertQuizAttemptSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const attempt = await storage.createQuizAttempt(parsed.data);
      return res.status(201).json(attempt);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/quiz-attempts/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const attempt = await storage.updateQuizAttempt(req.params.id, req.body);
      if (!attempt) {
        return res.status(404).json({ error: "Quiz attempt not found" });
      }
      return res.json(attempt);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/assignments", requireAuth, async (_req: Request, res: Response) => {
    try {
      const assignments = await storage.getAllAssignments();
      return res.json(assignments);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/assignments/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const assignment = await storage.getAssignment(req.params.id);
      if (!assignment) {
        return res.status(404).json({ error: "Assignment not found" });
      }
      return res.json(assignment);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/assignments", requireAuth, requireRole("teacher"), requireApproved, async (req: Request, res: Response) => {
    try {
      const parsed = insertAssignmentSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const assignment = await storage.createAssignment(parsed.data);
      return res.status(201).json(assignment);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/assignments/:id", requireAuth, requireRole("teacher"), requireApproved, async (req: Request, res: Response) => {
    try {
      const assignment = await storage.updateAssignment(req.params.id, req.body);
      if (!assignment) {
        return res.status(404).json({ error: "Assignment not found" });
      }
      return res.json(assignment);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/assignments/:assignmentId/submissions", requireAuth, async (req: Request, res: Response) => {
    try {
      const submissions = await storage.getSubmissionsByAssignment(req.params.assignmentId);
      return res.json(submissions);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/submissions/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const submission = await storage.getSubmission(req.params.id);
      if (!submission) {
        return res.status(404).json({ error: "Submission not found" });
      }
      return res.json(submission);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/submissions", requireAuth, async (req: Request, res: Response) => {
    try {
      const parsed = insertSubmissionSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const submission = await storage.createSubmission(parsed.data);
      return res.status(201).json(submission);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/submissions/:id", requireAuth, requireRole("teacher"), requireApproved, async (req: Request, res: Response) => {
    try {
      const submission = await storage.updateSubmission(req.params.id, req.body);
      if (!submission) {
        return res.status(404).json({ error: "Submission not found" });
      }
      return res.json(submission);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // ROLE-SPECIFIC ENDPOINTS (used by mobile app screens)
  // ============================================================================

  // Student: assignments with their submissions
  app.get("/api/student/assignments", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: "Not authenticated" });

      const assignments = await storage.getAllAssignments();
      const submissions = await storage.getSubmissionsByStudent(userId);

      // Merge each assignment with the student's submission if any
      const result = assignments.map((a: any) => {
        const submission = submissions.find((s: any) => s.assignmentId === a.id);
        return { ...a, submission: submission || null };
      });

      return res.json(result);
    } catch (error) {
      console.error("Error fetching student assignments:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Student: quizzes available for practice
  app.get("/api/student/quizzes", requireAuth, async (req: Request, res: Response) => {
    try {
      const quizzes = await storage.getAllQuizzes();
      // Filter to only active quizzes
      const active = quizzes.filter((q: any) => q.isActive !== false);
      return res.json(active);
    } catch (error) {
      console.error("Error fetching student quizzes:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Teacher: quizzes created by this teacher
  app.get("/api/teacher/quizzes", requireAuth, requireRole("teacher"), async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: "Not authenticated" });

      const quizzes = await storage.getAllQuizzes();
      const myQuizzes = quizzes.filter((q: any) => q.creatorId === userId);
      return res.json(myQuizzes);
    } catch (error) {
      console.error("Error fetching teacher quizzes:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Teacher: materials uploaded by this teacher
  app.get("/api/teacher/materials", requireAuth, requireRole("teacher"), async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: "Not authenticated" });

      const materials = await storage.getMaterialsByFilters({ uploaderId: userId });
      return res.json(materials);
    } catch (error) {
      console.error("Error fetching teacher materials:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Teacher: assignments created by this teacher
  app.get("/api/teacher/assignments", requireAuth, requireRole("teacher"), async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: "Not authenticated" });

      const assignments = await storage.getAllAssignments();
      const myAssignments = assignments.filter((a: any) => a.creatorId === userId);
      return res.json(myAssignments);
    } catch (error) {
      console.error("Error fetching teacher assignments:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Teacher: Create a new quiz with nested questions
  app.post("/api/teacher/quizzes", requireAuth, requireRole("teacher"), requireApproved, async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: "Not authenticated" });

      const { title, description, subjectId, boardId, questions: nestedQuestions } = req.body;

      // Basic validation
      if (!title || !subjectId) {
        return res.status(400).json({ error: "Title and subjectId are required" });
      }

      // Try to find boardId if not provided
      let finalBoardId = boardId;
      if (!finalBoardId) {
        const subject = await storage.getSubject(subjectId);
        if (subject) finalBoardId = subject.boardId;
        else {
          // Fallback to first board if none found (avoid crash)
          const allBoards = await storage.getAllBoards();
          if (allBoards.length > 0) finalBoardId = allBoards[0].id;
        }
      }

      if (!finalBoardId) {
        return res.status(400).json({ error: "Valid boardId or subjectId required" });
      }

      // Create the quiz
      const quiz = await storage.createQuiz({
        title,
        description: description || "",
        subjectId,
        boardId: finalBoardId,
        creatorId: userId,
        type: "practice",
        isActive: true,
        status: "pending", // Always pending until admin approves
      });

      // Create questions if provided
      if (nestedQuestions && Array.isArray(nestedQuestions)) {
        for (const [index, q] of nestedQuestions.entries()) {
          await storage.createQuestion({
            quizId: quiz.id,
            questionText: q.question || q.questionText,
            options: q.options,
            correctOptionIndex: q.correctAnswer !== undefined ? q.correctAnswer : q.correctOptionIndex,
            order: index,
            marks: 1
          });
        }
      }

      return res.status(201).json(quiz);
    } catch (error) {
      console.error("Error creating teacher quiz:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });


  // Teacher: Update a quiz
  app.patch("/api/teacher/quizzes/:id", requireAuth, requireRole("teacher"), async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      const { title, description, duration, isActive, questions: nestedQuestions } = req.body;

      const quiz = await storage.getQuiz(id);
      if (!quiz) return res.status(404).json({ error: "Quiz not found" });
      if (quiz.creatorId !== userId) return res.status(403).json({ error: "Forbidden" });

      const updatedQuiz = await storage.updateQuiz(id, {
        title,
        description,
        duration,
        isActive
      });

      // Update questions if provided
      if (nestedQuestions && Array.isArray(nestedQuestions)) {
        // Simple approach: delete old questions and create new ones
        // or update them if they have IDs.
        // For now, let's just delete and recreate to keep it simple.
        await storage.deleteQuestionsByQuizId(id);
        for (const [index, q] of nestedQuestions.entries()) {
          await storage.createQuestion({
            quizId: id,
            questionText: q.question || q.questionText,
            options: q.options,
            correctOptionIndex: q.correctAnswer !== undefined ? q.correctAnswer : q.correctOptionIndex,
            order: index,
            marks: 1
          });
        }
      }

      return res.json(updatedQuiz);
    } catch (error) {
      console.error("Error updating teacher quiz:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Teacher: Delete a quiz
  app.delete("/api/teacher/quizzes/:id", requireAuth, requireRole("teacher"), async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;

      const quiz = await storage.getQuiz(id);
      if (!quiz) return res.status(404).json({ error: "Quiz not found" });
      if (quiz.creatorId !== userId) return res.status(403).json({ error: "Forbidden" });

      await storage.deleteQuiz(id);
      return res.status(204).send();
    } catch (error) {
      console.error("Error deleting teacher quiz:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Teacher: Create a new assignment
  app.post("/api/teacher/assignments", requireAuth, requireRole("teacher"), requireApproved, async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: "Not authenticated" });

      const { title, description, subjectId, boardId, dueDate, totalMarks } = req.body;

      if (!title) {
        return res.status(400).json({ error: "Title is required" });
      }

      // Find subject/board if missing
      let finalSubjectId = subjectId;
      let finalBoardId = boardId;

      if (!finalSubjectId || !finalBoardId) {
        const allSubjects = await storage.getAllSubjects();
        if (allSubjects.length > 0) {
          finalSubjectId = finalSubjectId || allSubjects[0].id;
          finalBoardId = finalBoardId || allSubjects[0].boardId;
        }
      }

      const assignment = await storage.createAssignment({
        title,
        description: description || "",
        subjectId: finalSubjectId,
        boardId: finalBoardId,
        creatorId: userId,
        dueDate: dueDate ? new Date(dueDate) : null,
        totalMarks: totalMarks || 100,
        isActive: true,
      });

      return res.status(201).json(assignment);
    } catch (error) {
      console.error("Error creating teacher assignment:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Teacher: Create a new material
  app.post("/api/teacher/materials", requireAuth, requireRole("teacher"), requireApproved, async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: "Not authenticated" });

      const { title, description, subjectId, boardId, type, fileUrl } = req.body;

      if (!title) {
        return res.status(400).json({ error: "Title is required" });
      }

      let finalSubjectId = subjectId;
      let finalBoardId = boardId;

      if (!finalSubjectId || !finalBoardId) {
        const allSubjects = await storage.getAllSubjects();
        if (allSubjects.length > 0) {
          finalSubjectId = finalSubjectId || allSubjects[0].id;
          finalBoardId = finalBoardId || allSubjects[0].boardId;
        }
      }

      const material = await storage.createMaterial({
        title,
        description: description || "",
        subjectId: finalSubjectId,
        boardId: finalBoardId,
        uploaderId: userId,
        type: type || "notes",
        fileUrl: fileUrl || "",
        status: "pending",
      });

      return res.status(201).json(material);
    } catch (error) {
      console.error("Error creating teacher material:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Teacher: Get tutor registration status
  app.get("/api/teacher/tutor-registration", requireAuth, requireRole("teacher"), async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: "Not authenticated" });

      const registration = await storage.getTutorRegistrationByUserId(userId);
      return res.json(registration || null);
    } catch (error) {
      console.error("Error fetching tutor registration:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Teacher: Submit/Update tutor registration
  app.post("/api/teacher/tutor-registration", requireAuth, requireRole("teacher"), async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: "Not authenticated" });

      const registration = await storage.upsertTutorRegistration(userId, {
        ...req.body,
        userId,
        status: "pending", // Reset to pending on update or new submission
      });

      // Also update the primary user profile with shared fields
      const { name, bio, experienceYears } = req.body;
      const userUpdate: any = {};
      if (name) userUpdate.name = name;
      if (bio) userUpdate.bio = bio;
      if (experienceYears !== undefined) userUpdate.experienceYears = experienceYears;

      if (Object.keys(userUpdate).length > 0) {
        await storage.updateUser(userId, {
          ...userUpdate,
          updatedAt: new Date()
        });
      }

      return res.status(201).json(registration);
    } catch (error) {
      console.error("Error submitting tutor registration:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/announcements", async (_req: Request, res: Response) => {
    try {
      const announcements = await storage.getAllAnnouncements();
      return res.json(announcements);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/announcements", requireAuth, requireRole("teacher"), requireApproved, async (req: Request, res: Response) => {
    try {
      const parsed = insertAnnouncementSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const announcement = await storage.createAnnouncement(parsed.data);
      return res.status(201).json(announcement);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/announcements/:id", requireAuth, requireRole("teacher"), requireApproved, async (req: Request, res: Response) => {
    try {
      const announcement = await storage.updateAnnouncement(req.params.id, req.body);
      if (!announcement) {
        return res.status(404).json({ error: "Announcement not found" });
      }
      return res.json(announcement);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/announcements/:id", requireAuth, requireRole("admin"), async (req: Request, res: Response) => {
    try {
      const deleted = await storage.deleteAnnouncement(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Announcement not found" });
      }
      return res.json({ message: "Announcement deleted successfully" });
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // User listing — admin only
  app.get("/api/users", requireAuth, requireRole("admin"), async (req: Request, res: Response) => {
    try {
      const { role, isActive } = req.query;
      const filters: { role?: string; isActive?: boolean } = {};
      if (role && typeof role === "string") filters.role = role;
      if (isActive !== undefined) filters.isActive = isActive === "true";

      const users = await storage.getAllUsers(filters);
      const usersWithoutPasswords = users.map(({ password: _, ...user }) => user);
      return res.json(usersWithoutPasswords);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get user by ID — authenticated users can only access their own profile
  app.get("/api/users/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      // Only allow users to view their own profile, or admins to view any
      if (req.user!.id !== req.params.id && req.user!.role !== "admin") {
        return res.status(403).json({ error: "Access denied" });
      }
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      const { password: _, ...userWithoutPassword } = user;
      return res.json(userWithoutPassword);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Update user — users can only update their own profile (limited fields), admins can update any
  app.patch("/api/users/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const isSelf = req.user!.id === req.params.id;
      const isAdmin = req.user!.role === "admin";

      // Access control: Only self or admin
      if (!isSelf && !isAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }

      let updateData: any = {};

      if (isAdmin) {
        // Admins can update everything except the ID
        updateData = { ...req.body };
        delete updateData.id;
        
        // If password is being updated by admin, it MUST be hashed
        if (updateData.password) {
          updateData.password = await bcrypt.hash(updateData.password, 12);
        }
      } else {
        // Regular users can only update specific profile fields
        const allowedFields = ["name", "avatar", "username", "bio", "qualifications", "experienceYears", "boardIds", "subjectIds"];
        allowedFields.forEach(field => {
          if (req.body[field] !== undefined) {
            updateData[field] = req.body[field];
          }
        });

        // Safety check: users cannot change their own role or approval status
        // (Even if they tried to include it in allowedFields, we explicitly exclude it here for clarity)
        delete updateData.role;
        delete updateData.isActive;
        delete updateData.isApproved;
        delete updateData.password;
        delete updateData.email;
      }

      if (Object.keys(updateData).length === 0) {
        return res.status(400).json({ error: "No valid fields provided for update" });
      }

      const user = await storage.updateUser(req.params.id, {
        ...updateData,
        updatedAt: new Date()
      });

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const { password: _, ...userWithoutPassword } = user;
      return res.json(userWithoutPassword);
    } catch (error) {
      console.error("Error updating user:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Create user — admin only
  app.post("/api/users", requireAuth, requireRole("admin"), async (req: Request, res: Response) => {
    try {
      const parsed = insertUserSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const existingUser = await storage.getUserByEmail(parsed.data.email);
      if (existingUser) {
        return res.status(400).json({ error: "Email already in use" });
      }

      const user = await storage.createUser(parsed.data);
      const { password: _, ...userWithoutPassword } = user;
      return res.status(201).json(userWithoutPassword);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // SEED TREE EXPORT ENDPOINT
  // ============================================================================

  app.get("/api/seed/tree", async (_req: Request, res: Response) => {
    try {
      const boards = await storage.getAllBoards();

      const tree = await Promise.all(
        boards.filter(b => b.isEnabled).map(async (board) => {
          const qualifications = await storage.getQualificationsByBoard(board.id);

          const qualsWithSubjects = await Promise.all(
            qualifications.map(async (qual) => {
              const subjects = await storage.getSubjectsByQualification(qual.id);
              const branches = await storage.getBranchesByQualification(qual.id);

              return {
                qual_key: qual.qualKey,
                display_name: qual.displayName,
                has_branching: qual.hasBranching,
                branches: branches.map(b => ({
                  branch_key: b.branchKey,
                  display_name: b.displayName,
                })),
                subjects: subjects.map(s => ({
                  subject_name: s.subjectName,
                  subject_code: s.subjectCode,
                  slug: s.slug,
                  is_active: s.isActive,
                })),
              };
            })
          );

          return {
            board_key: board.boardKey,
            display_name: board.displayName,
            qualifications: qualsWithSubjects,
          };
        })
      );

      return res.json({ boards: tree });
    } catch (error) {
      console.error("Error generating seed tree:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // ADMIN CURRICULUM MANAGEMENT ROUTES
  // ============================================================================

  // Get all qualifications (with filters)
  app.get("/api/admin/qualifications", requireAuth, requireRole("admin"), async (req: Request, res: Response) => {
    try {
      const { boardId } = req.query;
      let qualifications;

      if (boardId && typeof boardId === "string") {
        qualifications = await storage.getQualificationsByBoard(boardId);
      } else {
        // Get all qualifications across all boards
        const boards = await storage.getAllBoards();
        const allQuals = await Promise.all(
          boards.map(b => storage.getQualificationsByBoard(b.id))
        );
        qualifications = allQuals.flat();
      }

      return res.json(qualifications);
    } catch (error) {
      console.error("Error fetching qualifications:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get admin subjects with pagination and search
  app.get("/api/admin/subjects", requireAuth, requireRole("admin"), async (req: Request, res: Response) => {
    try {
      const { boardId, qualId, search, page = "1", pageSize = "50" } = req.query;

      let subjects = await storage.getAllSubjects();

      // Apply filters
      if (boardId && typeof boardId === "string") {
        subjects = subjects.filter(s => s.boardId === boardId);
      }
      if (qualId && typeof qualId === "string") {
        subjects = subjects.filter(s => s.qualId === qualId);
      }
      if (search && typeof search === "string") {
        const searchLower = search.toLowerCase();
        subjects = subjects.filter(s =>
          s.subjectName.toLowerCase().includes(searchLower) ||
          (s.subjectCode?.toLowerCase().includes(searchLower))
        );
      }

      // Pagination
      const pageNum = parseInt(page as string, 10);
      const pageSizeNum = parseInt(pageSize as string, 10);
      const total = subjects.length;
      const start = (pageNum - 1) * pageSizeNum;
      const paged = subjects.slice(start, start + pageSizeNum);

      return res.json({
        data: paged.map(s => ({
          id: s.id,
          name: s.subjectName,
          code: s.subjectCode,
          boardId: s.boardId,
          qualId: s.qualId,
          slug: s.slug,
          isActive: s.isActive,
          createdAt: s.createdAt,
        })),
        pagination: {
          page: pageNum,
          pageSize: pageSizeNum,
          total,
        },
      });
    } catch (error) {
      console.error("Error fetching admin subjects:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get curriculum stats for admin overview
  app.get("/api/admin/curriculum/stats", requireAuth, requireRole("admin"), async (_req: Request, res: Response) => {
    try {
      const boards = await storage.getAllBoards();
      const subjects = await storage.getAllSubjects();

      const activeBoards = boards.filter(b => b.isEnabled).length;
      const totalSubjects = subjects.length;
      const activeSubjects = subjects.filter(s => s.isActive).length;

      // Get subject counts per board
      const subjectsByBoard = boards.map(b => ({
        boardId: b.id,
        boardName: b.displayName,
        count: subjects.filter(s => s.boardId === b.id).length,
      }));

      return res.json({
        totalBoards: boards.length,
        activeBoards,
        totalSubjects,
        activeSubjects,
        subjectsByBoard,
      });
    } catch (error) {
      console.error("Error fetching curriculum stats:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // FEEDBACK ROUTES
  // ============================================================================

  // Submit feedback — rate limited but allows anonymous submissions
  app.post("/api/feedback", apiLimiter, async (req: Request, res: Response) => {
    try {
      const parsed = insertFeedbackSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      // If user is logged in (via session), attach their info
      if (req.session?.userId) {
        try {
          const user = await storage.getUser(req.session.userId);
          if (user) {
            parsed.data.userId = user.id;
            parsed.data.userName = user.name;
            parsed.data.userEmail = user.email;
          }
        } catch {
          // If user lookup fails, proceed without user info
        }
      }

      const feedback = await storage.createFeedback(parsed.data);
      return res.status(201).json(feedback);
    } catch (error) {
      console.error("Error submitting feedback:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all feedback (Admin only)
  app.get("/api/admin/feedback", requireAuth, requireRole("admin"), async (_req: Request, res: Response) => {
    try {
      const feedbackList = await storage.getAllFeedback();
      return res.json(feedbackList);
    } catch (error) {
      console.error("Error fetching feedback:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // =============================================
  // ADMIN RESOURCE MANAGEMENT ENDPOINTS
  // =============================================

  // Delete a board (Admin only)
  app.delete("/api/boards/:id", apiLimiter, requireAuth, requireRole("admin"), async (req: Request, res: Response) => {
    try {
      const board = await storage.getBoard(req.params.id);
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }
      const deleted = await storage.deleteBoard(req.params.id);
      if (!deleted) {
        return res.status(500).json({ error: "Failed to delete board" });
      }
      return res.json({ message: "Board deleted successfully" });
    } catch (error) {
      console.error("Error deleting board:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Delete a file asset (Admin only) — removes from DB and Supabase Storage
  app.delete("/api/curriculum/files/:fileId", apiLimiter, requireAuth, requireRole("admin"), async (req: Request, res: Response) => {
    try {
      const file = await storage.getFileAsset(req.params.fileId);
      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }

      // Delete from Supabase Storage if object key exists
      if (file.objectKey) {
        const storageDeleted = await deleteFile(file.objectKey);
        if (!storageDeleted) {
          console.warn(`Warning: Failed to delete file from storage: ${file.objectKey}`);
        }
      }

      // Delete from database
      const deleted = await storage.deleteFileAsset(req.params.fileId);
      if (!deleted) {
        return res.status(500).json({ error: "Failed to delete file from database" });
      }

      return res.json({ message: "File deleted successfully" });
    } catch (error) {
      console.error("Error deleting file:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Create a resource node (Admin only)
  app.post("/api/curriculum/nodes", adminMutationLimiter, requireAuth, requireRole("admin"), async (req: Request, res: Response) => {
    try {
      // Use a custom schema here so we never require an `id` from the client.
      const ResourceNodeBody = z.object({
        subjectId: z.string().min(1),
        resourceKey: z.string().min(1),
        parentNodeId: z.string().min(1).nullable().optional(),
        title: z.string().min(1),
        nodeType: z.string().min(1),
        sortOrder: z.number().int().nonnegative().optional(),
        meta: z.any().optional(),
      });

      const parsed = ResourceNodeBody.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() });
      }

      const data = parsed.data;
      const node = await storage.createResourceNode({
        subjectId: data.subjectId,
        resourceKey: data.resourceKey,
        parentNodeId: data.parentNodeId ?? null,
        title: data.title,
        nodeType: data.nodeType,
        meta: data.meta ?? null,
        sortOrder: data.sortOrder ?? 0,
      });
      return res.status(201).json(node);
    } catch (error) {
      console.error("Error creating resource node:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Update a resource node (Admin only)
  app.patch("/api/curriculum/nodes/:nodeId", apiLimiter, requireAuth, requireRole("admin"), async (req: Request, res: Response) => {
    try {
      const node = await storage.updateResourceNode(req.params.nodeId, req.body);
      if (!node) {
        return res.status(404).json({ error: "Resource node not found" });
      }
      return res.json(node);
    } catch (error) {
      console.error("Error updating resource node:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Delete a resource node (Admin only) — cascades to child files
  app.delete("/api/curriculum/nodes/:nodeId", apiLimiter, requireAuth, requireRole("admin"), async (req: Request, res: Response) => {
    try {
      const node = await storage.getResourceNode(req.params.nodeId);
      if (!node) {
        return res.status(404).json({ error: "Resource node not found" });
      }

      // Get all files under this node to clean up storage
      const files = await storage.getFileAssets(req.params.nodeId);
      for (const file of files) {
        if (file.objectKey) {
          await deleteFile(file.objectKey);
        }
      }

      const deleted = await storage.deleteResourceNode(req.params.nodeId);
      if (!deleted) {
        return res.status(500).json({ error: "Failed to delete resource node" });
      }

      return res.json({ message: "Resource node deleted successfully", filesRemoved: files.length });
    } catch (error) {
      console.error("Error deleting resource node:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Delete a user (Admin only)
  app.delete("/api/users/:id", apiLimiter, requireAuth, requireRole("admin"), async (req: Request, res: Response) => {
    try {
      // Prevent admin from deleting themselves
      if (req.user && (req.user as any).id === req.params.id) {
        return res.status(400).json({ error: "Cannot delete your own account" });
      }
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      const deleted = await storage.deleteUser(req.params.id);
      if (!deleted) {
        return res.status(500).json({ error: "Failed to delete user" });
      }
      return res.json({ message: "User deleted successfully" });
    } catch (error) {
      console.error("Error deleting user:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // STUDENT REGISTRATION API
  // Captures detailed student profile after login including IP address
  // ============================================================================

  // Check if student registration exists (lightweight check)
  app.get("/api/student/registration/check", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any)?.id || req.session?.userId;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const registration = await storage.getStudentRegistrationByUserId(userId);

      return res.json({
        hasRegistration: !!registration,
        registration: registration || null
      });
    } catch (error) {
      console.error("Error checking student registration:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Create or update student registration
  app.post("/api/student/register", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any)?.id || req.session?.userId;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Validate the request body
      const { name, fatherName, board, qualifications, subject, phoneNumber, age, schoolName } = req.body;

      // Basic validation
      if (!name || !fatherName || !board || !qualifications || !subject || !phoneNumber || !age || !schoolName) {
        return res.status(400).json({
          error: "All fields are required",
          fields: { name, fatherName, board, qualifications, subject, phoneNumber, age, schoolName }
        });
      }

      // Validate phone number format
      const phoneRegex = /^\+?[\d\s-]{10,}$/;
      if (!phoneRegex.test(phoneNumber)) {
        return res.status(400).json({ error: "Invalid phone number format" });
      }

      // Validate age
      const ageNum = parseInt(age);
      if (isNaN(ageNum) || ageNum < 10 || ageNum > 25) {
        return res.status(400).json({ error: "Age must be between 10 and 25" });
      }

      // Get client IP address
      const ipAddress = req.headers['x-forwarded-for'] ||
        req.headers['x-real-ip'] ||
        req.socket.remoteAddress ||
        req.ip ||
        null;

      // Get user agent
      const userAgent = req.headers['user-agent'] || null;

      // Check if registration already exists
      const existingRegistration = await storage.getStudentRegistrationByUserId(userId);

      let registration;
      if (existingRegistration) {
        // Update existing registration
        registration = await storage.updateStudentRegistration(existingRegistration.id, {
          name,
          fatherName,
          board,
          qualifications,
          subject,
          phoneNumber,
          age: ageNum,
          schoolName,
          ipAddress: Array.isArray(ipAddress) ? ipAddress[0] : ipAddress,
          userAgent,
        });
      } else {
        // Create new registration
        registration = await storage.createStudentRegistration({
          userId,
          name,
          fatherName,
          board,
          qualifications,
          subject,
          phoneNumber,
          age: ageNum,
          schoolName,
          ipAddress: Array.isArray(ipAddress) ? ipAddress[0] : ipAddress,
          userAgent,
        });
      }

      // Also update the user's name in the users table if it differs
      const user = await storage.getUser(userId);
      if (user && user.name !== name) {
        await storage.updateUser(userId, { name });
      }

      return res.status(201).json({
        message: existingRegistration ? "Registration updated successfully" : "Registration completed successfully",
        registration,
      });
    } catch (error: any) {
      console.error("Error creating student registration:", error);

      // Handle duplicate registration error
      if (error?.code === '23505') {
        return res.status(409).json({ error: "Registration already exists for this user" });
      }

      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Update existing student registration
  app.patch("/api/student/registration/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any)?.id || req.session?.userId;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const registration = await storage.getStudentRegistration(req.params.id);
      if (!registration) {
        return res.status(404).json({ error: "Registration not found" });
      }

      // Ensure the user can only update their own registration
      if (registration.userId !== userId) {
        return res.status(403).json({ error: "You can only update your own registration" });
      }

      const updated = await storage.updateStudentRegistration(req.params.id, {
        ...req.body,
        updatedAt: new Date(),
      });

      return res.json(updated);
    } catch (error) {
      console.error("Error updating student registration:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // END STUDENT REGISTRATION API
  // ============================================================================

  return httpServer;
}
