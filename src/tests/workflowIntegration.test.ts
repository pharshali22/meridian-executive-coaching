import { describe, expect, it, beforeAll } from 'vitest';
import { hashPassword, signSessionToken, verifyPassword, verifySessionToken } from '../../server/security';

// Isolate SQLite test database from development data
process.env.SQLITE_DB_PATH = './data/test-meridian.db';
process.env.ALLOW_DEMO_SEED = 'false';

describe('Security, Password Hashing, and Database Constraints', () => {
  let dbModule: typeof import('../../server/db');

  beforeAll(async () => {
    dbModule = await import('../../server/db');
    dbModule.initializeDatabase();
  });

  it('hashes and verifies passwords with scrypt and timingSafeEqual', () => {
    const hash = hashPassword('ExecLeadership2026!');
    expect(hash).toContain(':');
    expect(verifyPassword('ExecLeadership2026!', hash)).toBe(true);
    expect(verifyPassword('WrongPassword', hash)).toBe(false);
  });

  it('signs and verifies HMAC session tokens with role payload', () => {
    const token = signSessionToken({
      userId: 'user-123',
      email: 'founder@test.io',
      role: 'founder',
    });
    const decoded = verifySessionToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.role).toBe('founder');
    expect(verifySessionToken(`${token}tampered`)).toBeNull();
  });

  it('prevents double-booking active sessions for the same coach, date, and start time', () => {
    const { db } = dbModule;
    const founderId = 'f-test-1';
    const coachId = 'c-test-1';
    const hash = hashPassword('Secret1234!');

    db.prepare(
      'INSERT OR IGNORE INTO profiles (id, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, ?)',
    ).run(founderId, 'f1@test.io', hash, 'Test Founder', 'founder');
    db.prepare(
      'INSERT OR IGNORE INTO profiles (id, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, ?)',
    ).run(coachId, 'c1@test.io', hash, 'Test Coach', 'coach');

    db.prepare('DELETE FROM sessions WHERE coach_id = ?').run(coachId);

    db.prepare(
      `INSERT INTO sessions (id, founder_id, coach_id, scheduled_date, start_time, end_time, timezone, session_type, focus_area, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Requested')`,
    ).run('sess-1', founderId, coachId, '2026-12-20', '10:00', '11:00', 'UTC', 'Executive Coaching', 'Leadership Psychology');

    expect(() => {
      db.prepare(
        `INSERT INTO sessions (id, founder_id, coach_id, scheduled_date, start_time, end_time, timezone, session_type, focus_area, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Confirmed')`,
      ).run('sess-2', founderId, coachId, '2026-12-20', '10:00', '11:00', 'UTC', 'Executive Coaching', 'Leadership Psychology');
    }).toThrow();
  });

  it('seeds all three core coaching modules and 12 active assessment questions', () => {
    const { db } = dbModule;
    const modules = db.prepare('SELECT slug FROM leadership_modules ORDER BY sort_order').all() as { slug: string }[];
    expect(modules.map((m) => m.slug)).toEqual([
      'leadership-psychology',
      'board-navigation',
      'conflict-management',
    ]);

    const qCount = (db.prepare('SELECT COUNT(*) AS cnt FROM assessment_questions WHERE is_active = 1').get() as { cnt: number }).cnt;
    expect(qCount).toBeGreaterThanOrEqual(12);
  });
});
