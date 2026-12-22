import * as battles from "./battles.ts";
import * as places from "./places.ts";
import * as story from "./story.ts";

/** every song. the game knows them by their names */
export const SONGS = [...Object.values(story), ...Object.values(places), ...Object.values(battles)];
