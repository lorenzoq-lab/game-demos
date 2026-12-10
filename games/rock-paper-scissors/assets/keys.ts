// rock-paper-scissors' (Bato Bato Pick's) asset keys: every file its panel
// asks for. assets:build builds them into a version and moves
// assets.lock.json to it.
//
// All come from games/rock-paper-scissors/assets/src/ (in DVC, not git):
// bato-bato-pick/art/ holds the designer's background picture (scene.webp)
// and the pieces cut from the design mockup, which is kept with the cutting
// script in bato-bato-pick/source/ (not delivered).
// Pure data, so tools and tests can import it. The build takes the one exported list of strings as the
// keys; the art's names are in files.ts.
import { ART } from "./files";

export const rockPaperScissorsAssetKeys: readonly string[] = Object.values(ART);
