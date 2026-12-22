// the player's dance at the end, posed on the bones for trainer.js. he faces -y, his left is +x.
import { aim, turn } from './pose.js';

const Y = [0, 1, 0];

// one hand up, the other on his hip, the opposite knee up: side 1 for his left hand
const step = (side) => () => {
  const up = side > 0 ? 'L' : 'R', low = side > 0 ? 'R' : 'L';
  turn('spine', Y, side * 7);
  aim(`upper_arm.${up}`, [side * 0.52, -0.1, 1.66]);
  aim(`forearm.${up}`, [side * 0.44, -0.16, 2.0]);
  aim(`upper_arm.${low}`, [-side * 0.5, 0.02, 1.2]);
  aim(`forearm.${low}`, [-side * 0.2, -0.12, 1.0]);
  aim(`thigh.${low}`, [-side * 0.24, -0.34, 0.72]);
  aim(`shin.${low}`, [-side * 0.2, -0.16, 0.3]);
  aim(`thigh.${up}`, [side * 0.14, -0.04, 0.5]);
  turn('head', Y, side * 10);
};

export const DANCE = {
  left: step(1),
  right: step(-1),
  // both arms thrown up, on his toes
  up() {
    for (const [s, x] of [['L', 1], ['R', -1]]) {
      aim(`upper_arm.${s}`, [x * 0.5, -0.06, 1.66]);
      aim(`forearm.${s}`, [x * 0.36, -0.1, 2.0]);
      aim(`thigh.${s}`, [x * 0.2, -0.02, 0.5]);
      aim(`shin.${s}`, [x * 0.22, 0.02, 0.05]);
    }
    turn('head', [1, 0, 0], 8);
  },
  // down into a crouch, elbows out, ready for the next jump
  down() {
    for (const [s, x] of [['L', 1], ['R', -1]]) {
      aim(`upper_arm.${s}`, [x * 0.55, 0.04, 1.18]);
      aim(`forearm.${s}`, [x * 0.36, -0.24, 1.3]);
      aim(`thigh.${s}`, [x * 0.34, -0.26, 0.62]);
      aim(`shin.${s}`, [x * 0.26, 0.04, 0.1]);
    }
    turn('head', [1, 0, 0], -6);
  },
};
