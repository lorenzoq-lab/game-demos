// rock-paper-scissors' (Bato Bato Pick's) asset keys: every file its panel
// asks for. assets:build builds them into a version and moves
// assets.lock.json to it.
//
// All come from games/rock-paper-scissors/assets/src/ (in DVC, not git):
// bato-bato-pick/art/ holds the designer's background picture (scene.webp),
// the pieces cut from the design mockup, the two ends of the designer's
// plaque cracks, the three layers of the Place Bet button and the timer bar's
// frame, cracks, burning edge and motes; the mockup, the cracks' overlay and the button's
// and timer's full-size layers are kept with their
// cutting scripts in bato-bato-pick/source/ (not delivered).
// Pure data, so tools and tests can import it. The build takes the one exported list of strings as the
// keys; the art's names are in files.ts.
import { ART } from "./files";

export const rockPaperScissorsAssetKeys: readonly string[] = Object.values(ART);
