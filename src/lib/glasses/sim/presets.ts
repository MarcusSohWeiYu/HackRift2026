import { itemAt, type Point, type SceneId } from "./scenes";

export type Scenario = {
  id: string;
  label: string;
  scene: SceneId;
  target: string;
  point: Point;
  /** Normal speech (default for now). */
  speech: string;
  /** What an aphasic wearer might actually manage. */
  fragments: string;
};

const s = (id: string, label: string, scene: SceneId, target: string, speech: string, fragments: string): Scenario => ({
  id,
  label,
  scene,
  target,
  point: itemAt(scene, target),
  speech,
  fragments,
});

export const SCENARIOS: Scenario[] = [
  s("teh-peng", "Order teh peng, less sweet", "hawker", "Teh Peng", "One teh peng less sweet", "teh... peng... siew..."),
  s("kopi-o", "Kopi O kosong", "hawker", "Kopi O", "Kopi O kosong please", "kopi... o... no... sugar"),
  s("water", "Ask for water", "home", "Water", "Can I have some water", "water... cup... water"),
  s("knee", "Knee pain", "body", "Knee", "My knee hurts a lot", "pain... here... pain"),
];
