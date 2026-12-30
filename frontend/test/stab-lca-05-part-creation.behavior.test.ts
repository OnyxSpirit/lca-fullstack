import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import React from 'react';
import { JSDOM } from 'jsdom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/parts', pretendToBeVisual: true });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Event: dom.window.Event, IS_REACT_ACT_ENVIRONMENT: true });
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
Object.defineProperty(globalThis, 'localStorage', { value: dom.window.localStorage, configurable: true });
localStorage.setItem('lca-access-token', 'test-token');

const posts: Array<{ body: any; resolve: (response: Response) => void }> = [];
let catalogReads = 0;
let referenceReads = 0;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const path = new URL(String(input), 'http://localhost').pathname;
  if (path === '/api/parts' && init?.method === 'POST') {
    return new Promise<Response>(resolve => posts.push({ body: JSON.parse(String(init.body)), resolve }));
  }
  if (path === '/api/parts') {
    catalogReads += 1;
    return new Response(JSON.stringify({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 0, summary: { referenceCount: catalogReads } }), { headers: { 'Content-Type': 'application/json' } });
  }
  if (path === '/api/part-references') {
    referenceReads += 1;
    return new Response(JSON.stringify({ categories: [], suppliers: [], locations: [] }), { headers: { 'Content-Type': 'application/json' } });
  }
  throw new Error(`Requête inattendue : ${path}`);
}) as typeof fetch;

after(() => dom.window.close());

test('EVO-PR-07 : succès, erreur, double soumission et fermeture explicite', { timeout: 10_000 }, async () => {
  const { render, fireEvent, screen, waitFor, cleanup, within, act } = await import('@testing-library/react');
  const { useAuthStore } = await import('../src/stores/authStore.js');
  const { useUiStore } = await import('../src/stores/uiStore.js');
  const { SparePartsPage } = await import('../src/modules/parts/SparePartsPage.js');
  useAuthStore.setState({ currentAgency: { id: 'agence-1', name: 'Brazzaville' }, currentUser: { id: 'user-1', permissions: { 'parts.catalog.view': 'AGENCY', 'parts.catalog.manage': 'AGENCY' } } } as any);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(React.createElement(QueryClientProvider, { client }, React.createElement(MemoryRouter, null, React.createElement(SparePartsPage))));
  await waitFor(() => assert.ok(catalogReads > 0 && referenceReads > 0));
  fireEvent.click(screen.getByRole('button', { name: 'Nouvelle référence' }));
  const dialog = screen.getByRole('dialog');
  const field = (name: string) => within(dialog).getByLabelText(name) as HTMLInputElement;
  fireEvent.change(field('Référence interne'), { target: { value: 'FILTRE-1' } });
  fireEvent.change(field('Désignation'), { target: { value: 'Filtre un' } });
  fireEvent.change(field('Marque'), { target: { value: 'LCA' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /^Enregistrer$/ }));
  await waitFor(() => assert.equal(posts.length, 1));
  assert.equal(posts[0].body.reference, 'FILTRE-1');
  assert.equal(field('Référence interne').value, 'FILTRE-1');
  assert.equal(within(dialog).getByRole('button', { name: /^Enregistrer$/ }).hasAttribute('disabled'), true);
  assert.equal(within(dialog).getByRole('button', { name: 'Enregistrer et terminer' }).hasAttribute('disabled'), true);
  fireEvent.submit(dialog.querySelector('form')!);
  assert.equal(posts.length, 1);
  await act(async () => posts[0].resolve(new Response(JSON.stringify({ message: 'Échec fictif' }), { status: 500, headers: { 'Content-Type': 'application/json' } })));
  await waitFor(() => assert.equal(within(dialog).getByRole('button', { name: /^Enregistrer$/ }).hasAttribute('disabled'), false));
  assert.equal(field('Référence interne').value, 'FILTRE-1');
  assert.equal(field('Désignation').value, 'Filtre un');
  assert.ok(useUiStore.getState().toasts.some(toast => toast.type === 'error'));

  fireEvent.click(within(dialog).getByRole('button', { name: /^Enregistrer$/ }));
  await waitFor(() => assert.equal(posts.length, 2));
  await act(async () => posts[1].resolve(new Response(JSON.stringify({ id: 'piece-1' }), { status: 201, headers: { 'Content-Type': 'application/json' } })));
  await waitFor(() => assert.equal(field('Référence interne').value, ''));
  assert.equal(field('Désignation').value, '');
  assert.equal(field('Marque').value, '');
  assert.ok(screen.getByRole('dialog'));
  await waitFor(() => assert.equal(document.activeElement, field('Référence interne')));
  await waitFor(() => assert.ok(catalogReads > 1 && referenceReads > 1));
  assert.ok(useUiStore.getState().toasts.some(toast => toast.type === 'success'));

  fireEvent.change(field('Référence interne'), { target: { value: 'FILTRE-2' } });
  fireEvent.change(field('Désignation'), { target: { value: 'Filtre deux' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer et terminer' }));
  await waitFor(() => assert.equal(posts.length, 3));
  await act(async () => posts[2].resolve(new Response(JSON.stringify({ id: 'piece-2' }), { status: 201, headers: { 'Content-Type': 'application/json' } })));
  await waitFor(() => assert.equal(screen.queryByRole('dialog'), null));
  assert.equal(posts[2].body.reference, 'FILTRE-2');
  cleanup();
  client.clear();
});
