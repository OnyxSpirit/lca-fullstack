import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/app.js';

test('les routes de trésorerie et des caisses sont montées sous /api', async () => {
  const app = createApp() as any;
  const mounted = new Set<string>(app.router.stack.flatMap((layer: any) =>
    layer.handle?.stack?.flatMap((routeLayer: any) => routeLayer.route ? [routeLayer.route.path] : []) ?? []));
  for (const path of [
    '/treasury/accounts',
    '/treasury/categories',
    '/treasury/journal',
    '/treasury/coverage',
    '/treasury/flow-configuration',
    '/operational-finance/:domain/cash-boxes',
  ]) {
    assert.ok(mounted.has(path), `${path} doit être monté dans Express`);
  }
});
