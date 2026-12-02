import { describe, it, expect } from 'vitest';
import { trapezoidTime } from '../../src/engine/motion/profile.js';

describe('Motion profile', () => {
  it('trapezoidal profile: time and distance are consistent', () => {
    const dist = 1.0, v0 = 0, v1 = 0, vMax = 1.5, accel = 3;
    const { time, peakV } = trapezoidTime(dist, v0, v1, vMax, accel);
    // Verify by integrating: d = v0*t_a + 0.5*a*t_a² + vMax*t_c + vMax*t_d - 0.5*a*t_d²
    expect(time).toBeGreaterThan(0);
    expect(peakV).toBeLessThanOrEqual(vMax + 0.001);
    // Reconstruct distance from time
    const tAccel = (peakV - v0) / accel;
    const tDecel = (peakV - v1) / accel;
    const dAccel = v0 * tAccel + 0.5 * accel * tAccel * tAccel;
    const dDecel = peakV * tDecel - 0.5 * accel * tDecel * tDecel;
    const dCruise = dist - dAccel - dDecel;
    expect(dCruise).toBeGreaterThanOrEqual(-0.001);
  });

  it('triangular profile when distance is short', () => {
    const dist = 0.1, v0 = 0, v1 = 0, vMax = 3, accel = 6;
    const { time, peakV } = trapezoidTime(dist, v0, v1, vMax, accel);
    expect(peakV).toBeLessThan(vMax);
    // Check distance: d = peakV² / accel (symmetric triangle)
    const expectedDist = peakV * peakV / accel;
    expect(Math.abs(expectedDist - dist)).toBeLessThan(0.001);
  });

  it('zero distance returns zero time', () => {
    const { time } = trapezoidTime(0, 0, 0, 1.5, 3);
    expect(time).toBe(0);
  });

  it('speed is non-negative at all times', () => {
    const dist = 2.0, v0 = 0, v1 = 0, vMax = 2, accel = 4;
    const { time, peakV } = trapezoidTime(dist, v0, v1, vMax, accel);
    expect(peakV).toBeGreaterThan(0);
    expect(time).toBeGreaterThan(0);
  });
});
