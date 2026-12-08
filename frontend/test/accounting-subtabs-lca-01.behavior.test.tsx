import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import React, { useState } from 'react';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/treasury/accounting' });
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  HTMLElement: dom.window.HTMLElement,
  HTMLButtonElement: dom.window.HTMLButtonElement,
  Event: dom.window.Event,
  IS_REACT_ACT_ENVIRONMENT: true,
});
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
after(() => dom.window.close());

test('les sous-onglets affichent un seul panneau et préservent les saisies', async () => {
  const { render, screen, fireEvent, cleanup } = await import('@testing-library/react');
  const { AccountingSubtabs } = await import('../src/modules/treasury/AccountingSubtabs');
  let mounts = 0;
  function Form() {
    const [value, setValue] = useState('');
    React.useEffect(() => { mounts += 1; }, []);
    return <input aria-label="Saisie comptable" value={value} onChange={event => setValue(event.target.value)} />;
  }
  render(<AccountingSubtabs sections={[
    { id: 'list', label: 'Plan des comptes', content: <Form /> },
    { id: 'manage', label: 'Gestion des comptes comptables', content: <button>Modifier</button> },
  ]} />);
  const list = screen.getByRole('tabpanel', { name: 'Plan des comptes' });
  const manage = document.querySelector<HTMLElement>('section[aria-label="Gestion des comptes comptables"]')!;
  assert.equal(list.hidden, false);
  assert.equal(manage.hidden, true);
  assert.equal(screen.getByRole('tab', { name: 'Plan des comptes' }).getAttribute('aria-selected'), 'true');
  fireEvent.change(screen.getByRole('textbox', { name: 'Saisie comptable' }), { target: { value: '512' } });
  fireEvent.click(screen.getByRole('tab', { name: 'Gestion des comptes comptables' }));
  assert.equal(list.hidden, true);
  assert.equal(manage.hidden, false);
  assert.equal(screen.getAllByRole('button', { name: 'Modifier' }).length, 1);
  fireEvent.click(screen.getByRole('tab', { name: 'Plan des comptes' }));
  assert.equal((screen.getByRole('textbox', { name: 'Saisie comptable' }) as HTMLInputElement).value, '512');
  assert.equal(mounts, 1);
  cleanup();
});

test('le changement de section active immédiatement un sous-onglet valide', async () => {
  const { render, screen, fireEvent, cleanup } = await import('@testing-library/react');
  const { AccountingSubtabs } = await import('../src/modules/treasury/AccountingSubtabs');
  const plan = [
    { id: 'account-list', label: 'Plan des comptes', content: <p>Contenu plan</p> },
    { id: 'account-management', label: 'Gestion des comptes comptables', content: <p>Gestion comptes</p> },
  ];
  const journals = [
    { id: 'journal-list', label: 'Journaux comptables', content: <p>Contenu journaux</p> },
    { id: 'journal-management', label: 'Gestion des journaux', content: <p>Gestion journaux</p> },
  ];
  const mappings = [
    { id: 'mapping-list', label: 'Liaisons comptables', content: <p>Contenu liaisons</p> },
    { id: 'mapping-management', label: 'Gestion des liaisons', content: <p>Gestion liaisons</p> },
  ];
  const view = render(<AccountingSubtabs sections={plan} />);
  fireEvent.click(screen.getByRole('tab', { name: 'Gestion des comptes comptables' }));
  view.rerender(<AccountingSubtabs sections={journals} />);
  assert.equal(screen.getByRole('tab', { name: 'Journaux comptables' }).getAttribute('aria-selected'), 'true');
  assert.equal(screen.getByRole('tabpanel', { name: 'Journaux comptables' }).hidden, false);
  assert.ok(screen.getByText('Contenu journaux'));
  fireEvent.click(screen.getByRole('tab', { name: 'Gestion des journaux' }));
  view.rerender(<AccountingSubtabs sections={mappings} />);
  assert.equal(screen.getByRole('tab', { name: 'Liaisons comptables' }).getAttribute('aria-selected'), 'true');
  assert.equal(screen.getByRole('tabpanel', { name: 'Liaisons comptables' }).hidden, false);
  assert.ok(screen.getByText('Contenu liaisons'));
  view.rerender(<AccountingSubtabs sections={plan} />);
  assert.equal(screen.getByRole('tabpanel', { name: 'Plan des comptes' }).hidden, false);
  cleanup();
});
