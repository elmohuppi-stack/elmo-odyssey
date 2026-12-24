/** Liest GLB-Dateien und berechnet Welt-Drehungen und -Positionen der Knochen (nur für die Werkzeuge). */
import { readFileSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';

export function readGlb(path) {
  const file = readFileSync(path);
  const jsonLength = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + jsonLength).toString('utf8'));
  const bin = file.subarray(20 + jsonLength + 8);
  const parents = new Array(json.nodes.length).fill(-1);
  json.nodes.forEach((node, i) => {
    for (const child of node.children ?? []) parents[child] = i;
  });
  const index = new Map(json.nodes.map((node, i) => [node.name, i]));
  return { json, bin, parents, index };
}

function accessor(glb, id) {
  const { json, bin } = glb;
  const a = json.accessors[id];
  if (a.componentType !== 5126) throw new Error('Nur Float-Spuren werden unterstützt');
  const size = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type];
  const view = json.bufferViews[a.bufferView];
  const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const stride = view.byteStride ?? size * 4;
  const out = [];
  for (let i = 0; i < a.count; i++) {
    const row = [];
    for (let k = 0; k < size; k++) row.push(bin.readFloatLE(start + i * stride + k * 4));
    out.push(row);
  }
  return out;
}

/** Clip als Spuren je Knoten. Die Dauer ist der späteste Zeitpunkt. */
export function readClip(glb, name) {
  const animation = (glb.json.animations ?? []).find((a) => a.name === name);
  if (!animation) throw new Error(`Clip "${name}" fehlt`);
  const tracks = new Map();
  let duration = 0;
  for (const channel of animation.channels) {
    const { node, path } = channel.target;
    if (path === 'scale') continue;
    const sampler = animation.samplers[channel.sampler];
    const times = accessor(glb, sampler.input).map((row) => row[0]);
    let values = accessor(glb, sampler.output);
    if (sampler.interpolation === 'CUBICSPLINE') values = values.filter((_, i) => i % 3 === 1);
    duration = Math.max(duration, times[times.length - 1]);
    tracks.set(`${node}/${path}`, { times, values, step: sampler.interpolation === 'STEP' });
  }
  return { tracks, duration };
}

function sampleTrack(track, t) {
  const { times, values, step } = track;
  let i = 0;
  while (i < times.length - 1 && times[i + 1] <= t) i++;
  const a = values[i];
  const b = values[Math.min(i + 1, values.length - 1)];
  const span = (times[i + 1] ?? times[i]) - times[i];
  const f = step || span <= 0 ? 0 : Math.min(1, Math.max(0, (t - times[i]) / span));
  if (a.length === 4) {
    return new Quaternion(...a).slerp(new Quaternion(...b), f);
  }
  return new Vector3(...a).lerp(new Vector3(...b), f);
}

/** Welt-Lage aller Knoten: ohne Clip die Ruhehaltung, sonst der Clip zur Zeit `t`. */
export function worldPose(glb, clip = null, t = 0) {
  const { json, parents } = glb;
  const world = new Array(json.nodes.length);
  const solve = (i) => {
    if (world[i]) return world[i];
    const node = json.nodes[i];
    const rot = clip?.tracks.get(`${i}/rotation`);
    const pos = clip?.tracks.get(`${i}/translation`);
    const q = rot ? sampleTrack(rot, t) : new Quaternion(...(node.rotation ?? [0, 0, 0, 1]));
    const p = pos ? sampleTrack(pos, t) : new Vector3(...(node.translation ?? [0, 0, 0]));
    if (parents[i] >= 0) {
      const parent = solve(parents[i]);
      p.applyQuaternion(parent.q).add(parent.p);
      q.premultiply(parent.q);
    }
    world[i] = { q: q.normalize(), p };
    return world[i];
  };
  json.nodes.forEach((_, i) => solve(i));
  return world;
}
