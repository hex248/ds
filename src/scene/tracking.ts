/**
 * The tape's tracking band: a strip of jitter and grain that rolls up the
 * frame. Shared by the post shader that draws it, the crackle synthesised to
 * match it (scripts/audio/build-crackle.ts) and the stage that cues that sound.
 */

/** Frame heights per second the band climbs. */
export const TRACKING_SPEED = 0.06;
/** Half-height of the band, as a fraction of the frame's height. */
export const TRACKING_WIDTH = 0.05;
/** Seconds the band takes to pass over any one line of the frame. */
export const TRACKING_PASS_SECONDS = (2 * TRACKING_WIDTH) / TRACKING_SPEED;

/** Band centre at `time` seconds, from 0 (bottom of the frame) to 1 (top). */
export function trackingPosition(time: number) {
  return (time * TRACKING_SPEED) % 1;
}

/** Strength of the band at `distance` (a fraction of the frame's height) from its centre, 0..1. */
export function trackingStrength(distance: number) {
  const x = Math.min(Math.abs(distance) / TRACKING_WIDTH, 1);
  return 1 - x * x * (3 - 2 * x);
}
