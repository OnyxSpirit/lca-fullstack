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
    const picker = view.container.querySelectorAll('input[type="date"]')[1] as HTMLInputElement;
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
    fireEvent.change(picker, { target: { value: '2027-01-01' } });
    assert.equal(received.at(-1), '2027-01-01');
    assert.equal(visible.value, '01/01/2027');
    assert.equal(new dom.window.FormData(form).get('date'), '2027-01-01');
  } finally { cleanup(); }
});

test('date facultative et date/heure locale : valeurs techniques conservées', async () => {
  const { render, fireEvent, cleanup } = await import('@testing-library/react');
  const { FrenchNativeDateField, frenchDateTimeToLocalIso } = await import('../src/components/common/FrenchNativeDateField');
  try {
    assert.equal(frenchDateTimeToLocalIso('08/12/2026 à 13:45'), '2026-12-08T13:45');
    assert.equal(frenchDateTimeToLocalIso('29/02/2027 à 13:45'), null);
    const view = render(React.createElement('form', {},
      React.createElement(FrenchNativeDateField, { name: 'optional', defaultValue: '' }),
      React.createElement(FrenchNativeDateField, { name: 'appointment', kind: 'datetime-local', defaultValue: '2026-12-08T13:45' }),
      React.createElement(FrenchNativeDateField, { name: 'locked', defaultValue: '2026-12-23', readOnly: true }),
      React.createElement(FrenchNativeDateField, { name: 'inactive', defaultValue: '2026-12-23', disabled: true }),
    ));
    const form = view.container.querySelector('form')!;
    const visible = [...view.container.querySelectorAll('input[type="text"]')] as HTMLInputElement[];
    assert.equal(new dom.window.FormData(form).get('optional'), '');
    assert.equal(visible[1].value, '08/12/2026 à 13:45');
    fireEvent.change(visible[0], { target: { value: '29/02/2028' } });
    fireEvent.change(visible[1], { target: { value: '31/12/2026 à 23:59' } });
    assert.equal(new dom.window.FormData(form).get('optional'), '2028-02-29');
    assert.equal(new dom.window.FormData(form).get('appointment'), '2026-12-31T23:59');
    assert.equal(new dom.window.FormData(form).get('locked'), '2026-12-23');
    assert.equal(new dom.window.FormData(form).has('inactive'), false);
    assert.equal(visible[2].readOnly, true);
    assert.equal(visible[3].disabled, true);
  } finally { cleanup(); }
});
