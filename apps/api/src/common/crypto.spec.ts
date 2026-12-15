import { canTransitionBooking, BookingStatus } from '@homecare/shared-types';
import { hashPassword, verifyPassword, haversineKm } from './crypto.util';

describe('Core Crypto & State Machine Invariants', () => {
  it('hashes and verifies passwords with random salt', () => {
    const hash = hashPassword('StrongPass!2026');
    expect(hash).toContain(':');
    expect(verifyPassword('StrongPass!2026', hash)).toBe(true);
    expect(verifyPassword('WrongPass!2026', hash)).toBe(false);
  });

  it('computes Haversine distance accurately for Nairobi zones', () => {
    const km = haversineKm(-1.2921, 36.8219, -1.2647, 36.8019);
    expect(km).toBeGreaterThan(2);
    expect(km).toBeLessThan(6);
  });

  it('enforces valid booking state transitions only', () => {
    expect(canTransitionBooking(BookingStatus.PENDING_ACCEPTANCE, BookingStatus.PAYMENT_PENDING)).toBe(false);
    expect(canTransitionBooking(BookingStatus.PENDING_ACCEPTANCE, BookingStatus.ACCEPTED)).toBe(true);
    expect(canTransitionBooking(BookingStatus.PAYMENT_PENDING, BookingStatus.CONFIRMED)).toBe(true);
    expect(canTransitionBooking(BookingStatus.COMPLETED, BookingStatus.CANCELLED)).toBe(false);
  });
});
