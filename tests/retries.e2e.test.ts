import { describe, it, expect, vi } from 'vitest';
import * as path from 'node:path';

const calls = vi.hoisted(() => ({ startSuite: [] as any[], startTest: [] as any[], finishTest: [] as any[] }));

vi.mock('@orangebeard-io/javascript-client/dist/client/OrangebeardAsyncV3Client', () => {
  class FakeClient {
    config = { testset: 'e2e', description: 'e2e', attributes: [] } as any;
    private n = 0;
    startTestRun = () => 'run-uuid';
    finishTestRun = async () => undefined;
    startSuite = (s: any) => {
      calls.startSuite.push(s);
      return [`suite-${s.suiteNames[0]}`];
    };
    startTest = (t: any) => {
      calls.startTest.push(t);
      return `test-${this.n++}`;
    };
    finishTest = (uuid: string, f: any) => {
      calls.finishTest.push([uuid, f.status]);
    };
    log = () => 'log-uuid';
    sendAttachment = () => undefined;
  }
  return { default: FakeClient };
});

import { startVitest } from 'vitest/node';
import { OrangebeardVitestReporter } from '../src/reporter/OrangebeardVitestReporter';

describe('OrangebeardVitestReporter against a real Vitest run', () => {
  it('reports nested suites outermost first and every retry as its own test', async () => {
    const root = path.join(__dirname, 'fixtures');
    const vitest = await startVitest('test', [], {
      root,
      config: false,
      include: ['retry.fixture.ts'],
      watch: false,
      reporters: [new OrangebeardVitestReporter()],
    });
    await vitest?.close();

    expect(calls.startSuite.map((s) => s.suiteNames[0])).toEqual([
      expect.stringContaining('retry.fixture.ts'),
      'outer',
      'inner',
    ]);

    const flaky = calls.startTest
      .map((t, i) => ({ t, uuid: `test-${i}` }))
      .filter(({ t }) => t.testName === 'passes on the third try');
    expect(flaky.map(({ t }) => t.suiteUUID)).toEqual(['suite-inner', 'suite-inner', 'suite-inner']);
    expect(flaky.map(({ t }) => t.attributes)).toEqual([
      [],
      [{ key: 'Retry', value: '1' }],
      [{ key: 'Retry', value: '2' }],
    ]);

    const statusOf = (uuid: string) => calls.finishTest.find(([u]) => u === uuid)?.[1];
    expect(flaky.map(({ uuid }) => statusOf(uuid))).toEqual(['FAILED', 'FAILED', 'PASSED']);

    expect(calls.startTest.filter((t) => t.testName === 'passes first time')).toHaveLength(1);
  }, 60_000);
});
