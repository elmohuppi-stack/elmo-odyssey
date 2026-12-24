import { describe, expect, it } from 'vitest';
import { layout, place, walkTo } from '../helpers/islandWalker';

/** Viele Physikschritte: Unter Last reicht die Standardzeit nicht. */
describe('Begehung der Bauwerke', { timeout: 20000 }, () => {
  it('kommt über den Steg und schwimmt dahinter weiter', async () => {
    const walker = await place(72, 95);
    expect(walkTo(walker, 72, 119, 10)).toBe(0);
    expect(walker.player.footY).toBeGreaterThan(0.7);
    expect(walkTo(walker, 72, 140, 14)).toBe(0);
    expect(walker.player.swimming).toBe(true);
    expect(walker.player.disarmed).toBe(true);
    expect(walker.player.footY).toBeCloseTo(-1.15, 1);
  });

  it('steigt die Treppe auf den Turm im Wachposten', async () => {
    const walker = await place(-14.2, -63.4);
    expect(walkTo(walker, -0.5, -63.4, 8)).toBe(0);
    expect(walker.player.footY - layout.terrain.heightAt(-0.5, -63.4)).toBeGreaterThan(3.8);
  });
});
