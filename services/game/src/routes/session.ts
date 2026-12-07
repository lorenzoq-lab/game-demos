// Guest sessions and the caller's balance: /api/session, /api/me.
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { MeResponse, SessionResponse } from "@casino/sdk";
import type { SessionService } from "../modules/sessions/sessions.service";
import { parseWith } from "../shared/validate";

const NameBody = z.object({ name: z.string().max(64).optional() });

export function sessionRoutes(sessionService: SessionService) {
  return async (app: FastifyInstance): Promise<void> => {
    app.post("/session", async (req): Promise<SessionResponse> => {
      const { name } = parseWith(NameBody, req.body);
      return sessionService.start(name);
    });

    app.get(
      "/me",
      async (req): Promise<MeResponse> =>
        sessionService.me(
          sessionService.requirePlayer(req.headers.authorization)
        )
    );

    app.post("/me/name", async (req): Promise<MeResponse> => {
      const player = sessionService.requirePlayer(req.headers.authorization);
      return sessionService.rename(player, parseWith(NameBody, req.body).name);
    });
  };
}
