/**
 * Baut `src/data/motions.json` aus den CC0-Paketen (docs/ASSETS_LICENSES.md).
 * Aufruf: npm run bake:motions -- <Ordner KayKit> <Ordner UAL2>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readClip, readGlb, worldPose } from './glb.js';
import {
  bladeTip,
  JOINT_ORDER,
  localAngles,
  lowestSole,
  SKELETONS,
  solveFrame,
} from './retarget.js';

const [kaykitDir, ualDir] = process.argv.slice(2);
if (!kaykitDir || !ualDir) throw new Error('Aufruf: bakeMotions.js <Ordner KayKit> <Ordner UAL2>');

const root = join(import.meta.dirname, '..');
const read = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
const config = read('tools/motions.config.json');
const body = read('src/data/look.json').figures.proportions;
const FEET_Y = -0.9;
const hipHeight = body.legLength + body.soleDrop;
const hipsRest = FEET_Y + hipHeight;

const files = new Map();
function open(pack, file) {
  const key = `${pack}/${file}`;
  if (!files.has(key)) files.set(key, readGlb(join(pack === 'kaykit' ? kaykitDir : ualDir, file)));
  return files.get(key);
}

const round = (v) => Math.round(v * 1000) / 1000 + 0;
const clips = {};
for (const [name, def] of Object.entries(config.clips)) {
  const frames = [];
  const tips = [];
  for (const part of def.parts) {
    const glb = open(def.pack, config.files[part.file]);
    const bones = SKELETONS[def.pack];
    const rest = worldPose(glb);
    const legs = rest[glb.index.get(bones.legL)].p.y;
    const clip = readClip(glb, part.clip);
    const from = part.from ?? 0;
    const to = Math.min(part.to ?? clip.duration, clip.duration);
    const count = Math.max(1, Math.round((to - from) * config.fps));
    for (let i = frames.length > 0 ? 1 : 0; i <= count; i++) {
      const t = from + ((to - from) * i) / count;
      const s = solveFrame(glb, bones, rest, clip, t, hipHeight / legs);
      const sole = lowestSole(s.world, body);
      // Füße auf den Boden stellen; liegende Figuren folgen stattdessen der Beckenhöhe der Quelle.
      const hipsY = def.ground === 'hips' ? s.shift.y : FEET_Y + s.lift - sole - hipsRest;
      const keep = def.travel ?? 1;
      frames.push([
        round(s.shift.x * keep),
        round(hipsY),
        round(s.shift.z * keep),
        ...localAngles(s.world),
      ]);
      tips.push(bladeTip(s.world, body, s.shift));
    }
  }
  if (def.loop) frames.pop();
  clips[name] = { loop: def.loop ?? false, frames };
  if (process.env.REPORT) {
    const speed = tips.map((p, i) => (i ? p.distanceTo(tips[i - 1]) * config.fps : 0));
    const top = speed.indexOf(Math.max(...speed));
    const range = (k) => [
      Math.min(...frames.map((f) => f[k])),
      Math.max(...frames.map((f) => f[k])),
    ];
    console.log(
      name.padEnd(14),
      'Bilder',
      String(frames.length).padStart(3),
      ' Hieb bei',
      (top / config.fps).toFixed(2),
      ' x',
      range(0).join('…'),
      ' y',
      range(1).join('…'),
      ' z',
      range(2).join('…'),
      ' v',
      speed.map((v) => Math.round(v)).join(' '),
    );
  }
}

const header = { fps: config.fps, joints: JOINT_ORDER, body };
const lines = Object.entries(clips).map(
  ([name, c]) =>
    `    ${JSON.stringify(name)}: { "loop": ${String(c.loop)}, "frames": [\n${c.frames
      .map((f) => `      ${JSON.stringify(f)}`)
      .join(',\n')}\n    ] }`,
);
writeFileSync(
  join(root, 'src/data/motions.json'),
  `${JSON.stringify(header).slice(0, -1)},\n  "clips": {\n${lines.join(',\n')}\n  }\n}\n`,
);
console.log(`${String(lines.length)} Clips geschrieben`);
