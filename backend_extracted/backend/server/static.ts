import express, { type Express } from "express";
import { fileURLToPath } from "url";
import fs from "fs";
import path from "path";

export function serveStatic(app: Express) {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const distPath = path.resolve(__dirname, "../public");
  if (!fs.existsSync(distPath)) {
    console.warn(`[static] No build directory found at ${distPath}. Running in API-only mode.`);
    return;
  }
  app.use(express.static(distPath));
  app.use("*", (_req, res) => {
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
