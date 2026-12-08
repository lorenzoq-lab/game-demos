// hello's asset keys: every file its code and skins ask for. assets:build
// builds them into a version and moves assets.lock.json to it.

/** The felt round the die; the night skin swaps in its own. */
export const FELT = "art/felt-default.svg";

export const helloAssetKeys: readonly string[] = [FELT, "art/felt-night.svg"];
