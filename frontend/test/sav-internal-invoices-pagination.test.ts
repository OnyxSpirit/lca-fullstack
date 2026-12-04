import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');

test('les factures internes utilisent la même pagination que les caisses, sans modifier les actions',()=>{
  const panel=read('../src/modules/service/SavInternalInvoicesPanel.tsx');
  const boxes=read('../src/modules/service/OperationalCashBoxesPanel.tsx');
  const pagination=read('../src/components/common/ServerPagination.tsx');
  const route=read('../../backend-node/src/modules/treasury/operational-finance.routes.ts');
  assert.match(panel,/useState\(1\),\[pageSize,setPageSize\]=useState\(10\)/);
  assert.match(panel,/<ServerPagination page=/);
  assert.match(boxes,/<ServerPagination page=/);
  assert.match(pagination,/STANDARD_PAGE_SIZES = \[10, 20, 50, 100\]/);
  assert.match(panel,/invoices\.data\?\.items\.map\(invoice=>/);
  for(const action of ['Détails','Document','Émettre et régler','Régler le solde'])assert.ok(panel.includes(action));
  assert.match(route,/ORDER BY i\.created_at DESC,i\.id DESC LIMIT \? OFFSET \?/);
  assert.match(route,/COUNT\(\*\) total FROM sav_parts_internal_invoices WHERE agency_id=\?/);
  assert.match(route,/paginated\?\{items,page:currentPage,pageSize,total,totalPages\}/);
});
