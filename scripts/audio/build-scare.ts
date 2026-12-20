/**
 * Renders the ending's sounds with murmur (the sound files in scare/) and
 * writes them to public/audio as MP3s: the dread before it all, the slam, the shards, the creak of the
 * hand, the drone under the stare, the shush, and the snap and chord of the
 * repair, and lamplighter's dawn (the whoosh of its wisps). Seeded, so rebuilds are identical.
 *
 * Run: bun run build:audio
 */
import { encodeWav, renderSound } from "murmur-audio";
import creak from "./scare/creak";
import dread from "./scare/dread";
import drone from "./scare/drone";
import mend from "./scare/mend";
import shards from "./scare/shards";
import shh from "./scare/shh";
import slam from "./scare/slam";
import snap from "./scare/snap";
import whoosh from "./scare/whoosh";
import { wavToMp3 } from "./utils";

for (const sound of [dread, slam, shards, creak, drone, shh, snap, mend, whoosh]) {
  const { buffer } = renderSound(sound);
  wavToMp3(sound.name, encodeWav(buffer, 16));
}
