import { type Express } from "express";
import { createServer as createViteServer, createLogger } from "vite";
import { type Server } from "http";
import fs from "fs";
import path from "path";

let viteConfig: any = {};
try {
  const configPath = path.resolve(import.meta.dirname, "..", "vite.config.js");
  if (fs.existsSync(configPath)) {
    const module = await import(configPath);
    viteConfig = module.default || module;
  }
} catch (e) {
  console.warn("Could not load vite.config.js, using default config");
}


const viteLogger = createLogger();

export async function setupVite(server: Server, app: Express) {
  const clientPort = Number.parseInt(process.env.PORT || "5000", 10);
  const serverOptions = {
    middlewareMode: true,
    hmr: { server, path: "/vite-hmr", clientPort },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    customLogger: {
      ...viteLogger,
      error: (msg, options) => {
        viteLogger.error(msg, options);
        process.exit(1);
      },
    },
    server: serverOptions,
    appType: "custom",
  });

  app.use(vite.middlewares);

  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "..",
        "client",
        "index.html",
      );

      // always reload the index.html file from disk in case it changes
      const template = await fs.promises.readFile(clientTemplate, "utf-8");
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}
