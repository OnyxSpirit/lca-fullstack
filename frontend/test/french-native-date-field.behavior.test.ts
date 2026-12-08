import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import React from 'react';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html lang="fr"><body></body></html>', { url: 'http://localhost/' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Event: dom.window.Event, IS_REACT_ACT_ENVIRONMENT: true });
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
after(() => dom.window.close());

test('date française : saisie, calendrier, formulaire ISO et bornes natives', async () => {
  const { render, fireEvent, cleanup } = await import('@testing-library/react');
  const { FrenchNativeDateField } = await import('../src/components/common/FrenchNativeDateField');
  const received: string[] = [];
  try {
    const view = render(React.createElement('form', {}, React.createElement(FrenchNativeDateField, {
      name: 'date', defaultValue: '2026-12-08', min: '2026-12-01', max: '2027-01-31', required: true,
      className: 'mt-1 w-full rounded border p-2', onChange: event => received.push(event.target.value),
    })));
    const visible = view.container.querySelector('input[type="text"]') as HTMLInputElement;
    const native = view.container.querySelector('input[name="date"]') as HTMLInputElement;
    const form = view.container.querySelector('form')!;
    assert.equal(visible.value, '08/12/2026');
    assert.equal(new dom.window.FormData(form).get('date'), '2026-12-08');
    assert.equal(native.min, '2026-12-01');
    assert.equal(native.max, '2027-01-31');
    assert.equal(native.required, true);
    fireEvent.change(visible, { target: { value: '23/12/2026' } });
    assert.equal(received.at(-1), '2026-12-23');
    assert.equal(new dom.window.FormData(form).get('date'), '2026-12-23');
    fireEvent.change(visible, { target: { value: '29/02/2027' } });
    assert.equal(visible.checkValidity(), false);
    assert.equal(received.at(-1), '2026-12-23');
    fireEvent.change(visible, { target: { value: '31/12/2026' } });
    assert.equal(visible.checkValidity(), true);
    assert.equal(received.at(-1), '2026-12-31');
    fireEvent.change(visible, { target: { value: '01/02/2027' } });
    assert.equal(visible.checkValidity(), false);
    assert.equal(received.at(-1), '2026-12-31');
    fireEvent.click(view.getByRole('button', { name: 'Ouvrir le calendrier' }));
    const calendar = view.getByRole('dialog', { name: 'Calendrier' });
    assert.equal(calendar.querySelector('.grid')?.firstElementChild?.textContent, 'lun');
    fireEvent.click(view.getByRole('button', { name: 'Mois suivant' }));
    assert.equal((view.getByRole('combobox', { name: 'Mois' }) as HTMLSelectElement).value, '0');
    assert.equal((view.getByRole('spinbutton', { name: 'Année' }) as HTMLInputElement).value, '2027');
    fireEvent.click(view.getByRole('button', { name: '01/01/2027' }));
    assert.equal(received.at(-1), '2027-01-01');
    assert.equal(visible.value, '01/01/2027');
    assert.equal(new dom.window.FormData(form).get('date'), '2027-01-01');
    let propagated = false;
    const outerEscape = () => { propagated = true; };
    dom.window.addEventListener('keydown', outerEscape);
    fireEvent.click(view.getByRole('button', { name: 'Ouvrir le calendrier' }));
    fireEvent.keyDown(view.getByRole('dialog', { name: 'Calendrier' }), { key: 'Escape' });
    assert.equal(view.queryByRole('dialog', { name: 'Calendrier' }), null);
    assert.equal(propagated, false);
    dom.window.removeEventListener('keydown', outerEscape);
  } finally { cleanup(); }
});

test('date facultative et date/heure locale : valeurs techniques conservées', async () => {
  const { render, fireEvent, cleanup, waitFor } = await import('@testing-library/react');
  const { FrenchNativeDateField, frenchDateTimeToLocalIso } = await import('../src/components/common/FrenchNativeDateField');
  try {
    assert.equal(frenchDateTimeToLocalIso('08/12/2026 à 13:45'), '2026-12-08T13:45');
    assert.equal(frenchDateTimeToLocalIso('29/02/2027 à 13:45'), null);
    const view = render(React.createElement('form', {},
      React.createElement(FrenchNativeDateField, { name: 'optional', defaultValue: '' }),
      React.createElement(FrenchNativeDateField, { name: 'appointment', kind: 'datetime-local', defaultValue: '2026-12-08T13:45' }),
      React.createElement(FrenchNativeDateField, { name: 'locked', defaultValue: '2026-12-23', readOnly: true }),
      React.createElement(FrenchNativeDateField, { name: 'inactive', defaultValue: '2026-12-23', disabled: true }),
      React.createElement(FrenchNativeDateField, { name: 'precise', kind: 'datetime-local', defaultValue: '2026-12-08T13:45:30' }),
    ));
    const form = view.container.querySelector('form')!;
    const visible = [...view.container.querySelectorAll('input[type="text"]')] as HTMLInputElement[];
    assert.equal(new dom.window.FormData(form).get('optional'), '');
    assert.equal(visible[1].value, '08/12/2026 à 13:45');
    const buttons = view.getAllByRole('button', { name: 'Ouvrir le calendrier' });
    assert.equal(buttons[1].hasAttribute('disabled'), true);
    assert.equal(buttons[2].hasAttribute('disabled'), true);
    fireEvent.click(buttons[0]);
    fireEvent.change(view.getByRole('spinbutton', { name: 'Année' }), { target: { value: '2' } });
    assert.equal((view.getByRole('spinbutton', { name: 'Année' }) as HTMLInputElement).value, '2');
    fireEvent.change(view.getByRole('spinbutton', { name: 'Année' }), { target: { value: '2028' } });
    fireEvent.change(view.getByRole('combobox', { name: 'Mois' }), { target: { value: '1' } });
    assert.ok(view.getByRole('button', { name: '29/02/2028' }));
    fireEvent.click(view.getByRole('button', { name: '29/02/2028' }));
    fireEvent.click(view.getAllByRole('button', { name: 'Ouvrir le calendrier et l’heure' })[0]);
    fireEvent.click(view.getByRole('button', { name: '31/12/2026' }));
    fireEvent.change(view.getByRole('combobox', { name: 'Heures' }), { target: { value: '23' } });
    fireEvent.change(view.getByRole('combobox', { name: 'Minutes' }), { target: { value: '59' } });
    assert.equal(new dom.window.FormData(form).get('optional'), '2028-02-29');
    assert.equal(new dom.window.FormData(form).get('appointment'), '2026-12-31T23:59');
    assert.equal(new dom.window.FormData(form).get('locked'), '2026-12-23');
    assert.equal(new dom.window.FormData(form).has('inactive'), false);
    assert.equal(visible[2].readOnly, true);
    assert.equal(visible[3].disabled, true);
    fireEvent.click(view.getAllByRole('button', { name: 'Ouvrir le calendrier et l’heure' })[1]);
    fireEvent.click(view.getByRole('button', { name: '23/12/2026' }));
    assert.equal(new dom.window.FormData(form).get('precise'), '2026-12-23T13:45:30');
    fireEvent.change(visible[4], { target: { value: '31/12/2026 à 14:05' } });
    assert.equal(new dom.window.FormData(form).get('precise'), '2026-12-31T14:05:30');
    form.reset();
    await waitFor(() => assert.equal(visible[0].value, ''));
    assert.equal(new dom.window.FormData(form).get('optional'), '');
    assert.equal(new dom.window.FormData(form).get('appointment'), '2026-12-08T13:45');
  } finally { cleanup(); }
});

test('intervalle : la borne du second calendrier suit la première date choisie', async () => {
  const { render, fireEvent, cleanup } = await import('@testing-library/react');
  const { FrenchNativeDateField } = await import('../src/components/common/FrenchNativeDateField');
  function Range() {
    const [from, setFrom] = React.useState('2026-12-08');
    return React.createElement('form', {},
      React.createElement(FrenchNativeDateField, { name: 'from', value: from, onChange: event => setFrom(event.target.value) }),
      React.createElement(FrenchNativeDateField, { name: 'to', defaultValue: '2026-12-23', min: from }),
    );
  }
  try {
    const view = render(React.createElement(Range));
    fireEvent.click(view.getAllByRole('button', { name: 'Ouvrir le calendrier' })[0]);
    fireEvent.click(view.getByRole('button', { name: '31/12/2026' }));
    fireEvent.click(view.getAllByRole('button', { name: 'Ouvrir le calendrier' })[1]);
    assert.equal((view.getByRole('button', { name: '23/12/2026' }) as HTMLButtonElement).disabled, true);
    fireEvent.click(view.getByRole('button', { name: '31/12/2026' }));
    const form = view.container.querySelector('form')!;
    assert.equal(new dom.window.FormData(form).get('from'), '2026-12-31');
    assert.equal(new dom.window.FormData(form).get('to'), '2026-12-31');
  } finally { cleanup(); }
});
