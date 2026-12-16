import { describe, it, expect } from 'vitest';

// Run by tests/retries.e2e.test.ts through a nested Vitest instance, not by the main run.
let tries = 0;

describe('outer', () => {
  describe('inner', () => {
    it('passes on the third try', { retry: 2 }, () => {
      tries += 1;
      expect(tries).toBe(3);
    });

    it('passes first time', () => {
      expect(true).toBe(true);
    });
  });
});
