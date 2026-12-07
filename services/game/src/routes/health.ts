// Health routes (tech-core): liveness and readiness, at /api/health/*.
import type { FastifyInstance } from "fastify";

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get("/health/status", async () => ({
    status: "ok",
    timestamp: new Date().toISOString(),
  }));
  app.get("/health/ready", async () => ({
    ready: true,
    timestamp: new Date().toISOString(),
  }));
}
