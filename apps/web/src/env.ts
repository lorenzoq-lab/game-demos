// The web app's settings (tech-core: env-core and Zod, validated before the
// build by `validate:env`). GAMES_ENABLED and GAME_SKINS are server-only and
// read at request time, so one build serves any deployment's choice.
// NEXT_PUBLIC_MEDIA_URL is inlined into browser code at build time.
import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";
import { isMediaUrl, MEDIA_URL_RULE } from "@game-demos/shared/assets";

export const env = createEnv({
  server: {
    GAMES_ENABLED: z.string().min(1).default("*"),
    GAME_SKINS: z.string().default(""),
    // Set by Vercel itself ("1"), never in .env: the pages then say that a game
    // may drop there (app/HostNotice.tsx).
    VERCEL: z.string().optional(),
  },
  clientPrefix: "NEXT_PUBLIC_",
  client: {
    // Where the browser reads assets (see .env.example); baked in at build.
    NEXT_PUBLIC_MEDIA_URL: z
      .string()
      .default("/media")
      .refine(isMediaUrl, MEDIA_URL_RULE),
  },
  runtimeEnv: {
    GAMES_ENABLED: process.env.GAMES_ENABLED,
    GAME_SKINS: process.env.GAME_SKINS,
    VERCEL: process.env.VERCEL,
    NEXT_PUBLIC_MEDIA_URL: process.env.NEXT_PUBLIC_MEDIA_URL,
  },
  emptyStringAsUndefined: true,
});
