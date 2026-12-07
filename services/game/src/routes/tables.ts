// Tables: the list, polling one (GET) and acting at it (POST), at /api/tables.
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { TableResponse, TableSummary } from "@casino/sdk";
import type { SessionService } from "../modules/sessions/sessions.service";
import type { TableService } from "../modules/tables/tables.service";
import { parseWith } from "../shared/validate";

const Params = z.object({ id: z.string().min(1).max(64) });
const ActionBody = z.object({
  type: z.string().min(1).max(32),
  seat: z.number().optional(),
  amount: z.number().optional(),
  spot: z.string().max(32).optional(),
});

export function tableRoutes(
  tableService: TableService,
  sessionService: SessionService
) {
  return async (app: FastifyInstance): Promise<void> => {
    app.get(
      "/tables",
      async (): Promise<TableSummary[]> => tableService.list()
    );

    app.get("/tables/:id", async (req): Promise<TableResponse> => {
      const { id } = parseWith(Params, req.params);
      return tableService.read(
        id,
        sessionService.playerFor(req.headers.authorization)
      );
    });

    app.post("/tables/:id/actions", async (req): Promise<TableResponse> => {
      const player = sessionService.requirePlayer(req.headers.authorization);
      const { id } = parseWith(Params, req.params);
      return tableService.act(id, player, parseWith(ActionBody, req.body));
    });
  };
}
