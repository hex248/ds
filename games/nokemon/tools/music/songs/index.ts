import * as battles from "./battles.ts";
import * as places from "./places.ts";

/** every song, by the name the game knows it by */
export const SONGS = [...Object.values(places), ...Object.values(battles)];
