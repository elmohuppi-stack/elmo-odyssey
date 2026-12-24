import { describe, expect, it } from 'vitest';
import { NavGrid } from '../../src/ai/NavGrid';
import { findPath } from '../../src/ai/PathFinder';
import { loadStealth } from '../../src/data/stealthData';
import { Hiding } from '../../src/stealth/Hiding';
import { island, layout } from '../helpers/islandWalker';

const spot = { x: 0, z: 0, radius: 1.5 };

describe('Verstecke', () => {
  it('verbirgt nur, wer geduckt darin ist', () => {
    const hiding = new Hiding([spot]);
    hiding.update({ x: 0, z: 0 }, false, false);
    expect(hiding.hidden).toBe(false);
    hiding.update({ x: 0, z: 0 }, true, false);
    expect(hiding.hidden).toBe(true);
    hiding.update({ x: 3, z: 0 }, true, false);
    expect(hiding.hidden).toBe(false);
  });

  it('hilft nicht, wenn man beim Hineingehen gesehen wird', () => {
    const hiding = new Hiding([spot]);
    hiding.update({ x: 0, z: 0 }, true, true);
    expect(hiding.hidden).toBe(false);
    hiding.update({ x: 0, z: 0 }, true, false);
    expect(hiding.hidden).toBe(true);
  });

  it('liegt abseits der Patrouillenwege', () => {
    const { hiddenRange } = loadStealth().sight;
    for (const { patrol } of island.posts.enemies) {
      if (!patrol) continue;
      const points = patrol.map(([x, z]) => ({ x, z }));
      points.forEach((a, i) => {
        const b = points[(i + 1) % points.length] ?? a;
        for (const h of island.hideouts) {
          const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
          const along = ((h.x - a.x) * (b.x - a.x) + (h.z - a.z) * (b.z - a.z)) / length ** 2;
          const t = Math.min(1, Math.max(0, along));
          const gap = Math.hypot(a.x + (b.x - a.x) * t - h.x, a.z + (b.z - a.z) * t - h.z);
          expect(gap - h.radius, `${String(h.x)}, ${String(h.z)}`).toBeGreaterThanOrEqual(
            hiddenRange,
          );
        }
      });
    }
  });

  it('setzt niemanden in Sichtweite der Wachen ab', () => {
    const { range } = loadStealth().sight;
    const start = island.places.find((p) => p.id === 'fort')?.start;
    expect(start).toBeDefined();
    for (const post of island.posts.enemies) {
      for (const [x, z] of post.patrol ?? [[post.x, post.z] as const]) {
        expect(Math.hypot(x - (start?.x ?? 0), z - (start?.z ?? 0))).toBeGreaterThan(range);
      }
    }
  });

  it('liegt auf der Insel erreichbar und an jedem Zugang des Wachpostens', () => {
    const grid = new NavGrid(layout.terrain, layout.solidBoxes(), loadStealth().nav);
    for (const hideout of island.hideouts) {
      expect(grid.free(grid.node(hideout)), `${String(hideout.x)}, ${String(hideout.z)}`).toBe(
        true,
      );
    }
    // Haupttor, Seitentor und Kletterwand an der Rückseite.
    for (const entry of [...island.gates, { x: -12.8, z: -70 }]) {
      const near = island.hideouts.some((h) => Math.hypot(h.x - entry.x, h.z - entry.z) < 6);
      expect(near, `${String(entry.x)}, ${String(entry.z)}`).toBe(true);
    }
    const from = { x: -13.5, z: -36 };
    expect(findPath(grid, from, { x: -13.5, z: -43 }).at(-1)).toEqual({ x: -13.5, z: -43 });
  });
});
