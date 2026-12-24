import { describe, expect, it } from 'vitest';
import { CapeSway, type CapeSwayConfig } from '../../src/animation/CapeSway';

const config: CapeSwayConfig = {
  capeStiffness: 60,
  capeDamping: 8,
  capeLagSeconds: 0.15,
  capeMaxDeg: 25,
};

describe('CapeSway', () => {
  it('bleibt in Ruhe bei ruhendem Oberkörper', () => {
    const sway = new CapeSway(config);
    let angle = 0;
    for (let i = 0; i < 300; i++) angle = sway.step(1 / 60, 0);
    expect(Math.abs(angle)).toBeLessThan(1e-6);
  });

  it('schwingt aus, wenn sich der Oberkörper bewegt', () => {
    const sway = new CapeSway(config);
    sway.step(1 / 60, 0);
    const moved = sway.step(1 / 60, -10); // schnell nach vorn gebeugt
    expect(Math.abs(moved)).toBeGreaterThan(0);
  });

  it('klingt nach der Bewegung wieder ab', () => {
    const sway = new CapeSway(config);
    sway.step(1 / 60, 0);
    sway.step(1 / 60, -10);
    let angle = 0;
    for (let i = 0; i < 600; i++) angle = sway.step(1 / 60, -10);
    expect(Math.abs(angle)).toBeLessThan(1);
  });

  it('begrenzt den Winkel', () => {
    const sway = new CapeSway(config);
    let max = 0;
    sway.step(1 / 60, 0);
    for (let i = 0; i < 60; i++) max = Math.max(max, Math.abs(sway.step(1 / 60, -i * 50)));
    expect(max).toBeLessThanOrEqual(config.capeMaxDeg);
  });

  it('bleibt auch bei langen Bildern stabil', () => {
    const sway = new CapeSway(config);
    sway.step(0.4, 0);
    sway.step(0.4, -20);
    let angle = 0;
    for (let i = 0; i < 100; i++) angle = sway.step(0.4, -20);
    expect(Math.abs(angle)).toBeLessThan(1);
  });
});
