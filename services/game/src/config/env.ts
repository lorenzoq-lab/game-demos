// The game service's settings, validated at start-up (tech-core: fail fast).
// main.ts loads the repository's .env files first, as Next does for the web
// app, so both read the same values.
import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";
import { isMediaUrl, MEDIA_URL_RULE } from "@game-demos/shared/assets";

/**
 * NEXT_PUBLIC_MEDIA_URL: an http(s) URL or a root-relative path, with no
 * trailing slash. Shared with the web app's schema.
 */
export const mediaUrl = z
  .string()
  .default("/media")
  .refine(isMediaUrl, MEDIA_URL_RULE);

export function readEnv(source: NodeJS.ProcessEnv = process.env) {
  return createEnv({
    server: {
      // 3300: ports 3000, 3100, 3101 and 3200 belong to the demo and VCW.
      PORT: z.coerce.number().int().min(1).max(65535).default(3300),
      // Loopback by default; 0.0.0.0 in a container or to let phones in.
      HOST: z.string().min(1).default("127.0.0.1"),
      GAMES_ENABLED: z.string().min(1).default("*"),
      GAME_SKINS: z.string().default(""),
      // Where the browser reads assets; /media is this service (dist/media).
      NEXT_PUBLIC_MEDIA_URL: mediaUrl,
      LOG_LEVEL: z
        .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
        .default("info"),
    },
    runtimeEnv: source,
    emptyStringAsUndefined: true,
  });
}

export type Env = ReturnType<typeof readEnv>;
