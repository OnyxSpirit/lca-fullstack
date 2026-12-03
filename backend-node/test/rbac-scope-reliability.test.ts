import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  allowedScopesForPermission,
  delegationMetadata,
  isCompatiblePermissionScope,
} from "../src/modules/rbac/permission-scope-policy.js";
import { assertDelegablePermissions } from "../src/modules/rbac/rbac.service.js";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const migration = read("database/migrations/084_rbac_system_permission_bootstrap.sql");
const bootstrap = read("src/scripts/database-bootstrap.ts");
const service = read("src/modules/users/user.service.ts");
const rbacService = read("src/modules/rbac/rbac.service.ts");

const atelier = [
  "workshop.vehicles.view",
  "workshop.external_vehicle.create",
  "workshop.vehicle.associations.create",
  "workshop.vehicle.associations.view",
  "workshop.vehicle.associations.close",
];
const finance = [
  "hr.budget.fund.request",
  "hr.budget.fund.request.view",
  "hr.budget.fund.approve",
  "treasury.reservation.submit",
  "treasury.reservation.approve",
  "treasury.reservation.cancel",
  "treasury.reservation.expire",
];

test("RBAC-01..03 et 12..14 : amorçage ciblé, idempotent et durable", () => {
  for (const code of [...atelier, ...finance]) assert.ok(migration.includes(code));
  assert.match(migration, /r\.code='SUPER_ADMIN' AND r\.is_system=TRUE/);
  assert.match(migration, /ON DUPLICATE KEY UPDATE/);
  assert.doesNotMatch(migration, /DIRECTOR|ACCOUNTANT|SERVICE_MANAGER/);
  assert.match(bootstrap, /ensureSystemPermissionAdministration/);
  assert.match(bootstrap, /INSERT IGNORE INTO role_permissions/);
  assert.match(bootstrap, /p\.is_active=TRUE/);
});

test("RBAC-04..08 : les scopes exposés suivent la politique métier", () => {
  assert.deepEqual(allowedScopesForPermission("workshop.vehicles.view"), [
    "OWN",
    "AGENCY",
  ]);
  assert.deepEqual(allowedScopesForPermission("treasury.reservation.approve"), [
    "AGENCY",
  ]);
  assert.deepEqual(allowedScopesForPermission("delivery.checklist.manage"), [
    "AGENCY",
  ]);
  assert.equal(isCompatiblePermissionScope("treasury.view", "OWN"), false);
  assert.equal(isCompatiblePermissionScope("treasury.view", "AGENCY"), true);
});

test("RBAC-09..10 : délégation bornée et refus d'un acteur non autorisé", () => {
  const context = {
    roleId: "1",
    roleCode: "ADMIN_RBAC",
    isSuperAdmin: false,
    permissions: new Map([["workshop.vehicles.view", "AGENCY" as const]]),
  };
  assert.doesNotThrow(() =>
    assertDelegablePermissions(context, [
      { code: "workshop.vehicles.view", scope: "AGENCY" },
    ]),
  );
  assert.throws(() =>
    assertDelegablePermissions(context, [
      { code: "workshop.vehicles.view", scope: null },
    ]),
  );
  assert.throws(() =>
    assertDelegablePermissions(context, [
      { code: "treasury.reservation.approve", scope: "AGENCY" },
    ]),
  );
});

test("RBAC-15..17 : catalogue dynamique et permissions effectives", () => {
  const context = {
    roleId: "1",
    roleCode: "SUPER_ADMIN",
    isSuperAdmin: true,
    permissions: new Map([["treasury.reservation.approve", "AGENCY" as const]]),
  };
  assert.deepEqual(delegationMetadata(context, "treasury.reservation.approve"), {
    allowedScopes: ["AGENCY"],
    delegable: true,
    maxDelegableScope: "AGENCY",
  });
  assert.match(service, /allowedScopes|delegationMetadata/);
  assert.match(rbacService, /Cette permission n'est pas compatible/);
  assert.match(service, /DELETE FROM role_permissions WHERE role_id=\?/);
});

test("RBAC-11 et 18..20 : protections historiques conservées", () => {
  assert.match(service, /Un rôle système ne peut pas être modifié/);
  assert.match(service, /Permission inactive ou introuvable/);
  assert.doesNotMatch(service, /if\s*\([^)]*isSuperAdmin[^)]*\)\s*return/);
  for (const code of [...atelier, ...finance]) assert.ok(migration.includes(code));
});

test('Les permissions collectives du Magasin sont attribuables uniquement en AGENCY', () => {
  for (const code of [
    'parts.catalog.view', 'parts.catalog.manage',
    'parts.stock.view', 'parts.stock.adjust', 'parts.stock.move',
    'parts.inventory.view', 'parts.inventory.manage', 'parts.reporting.view',
    'parts.purchase_order.view', 'parts.purchase_order.receive',
    'parts.suppliers.view', 'parts.suppliers.manage',
    'parts.quotation.view', 'parts.quotation.create', 'parts.quotation.decide',
    'parts.direct_purchase.view', 'parts.direct_purchase.create', 'parts.direct_purchase.receive', 'parts.direct_purchase.settle',
    'parts.sale.view', 'parts.sale.create', 'parts.sale.release', 'parts.sale.release_unpaid',
    'parts.sale.return', 'parts.sale.return_decide', 'parts.customer_order.fulfill',
    'parts.internal_request.view', 'parts.internal_delivery.dispatch', 'parts.return.receive',
    'parts.reservation.view', 'parts.reservation.create', 'parts.reservation.consume', 'parts.reservation.release',
    'service.parts.receive', 'service.parts.return',
  ]) {
    assert.deepEqual(allowedScopesForPermission(code), ['AGENCY'], code);
  }
});
