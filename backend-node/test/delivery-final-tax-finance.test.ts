import assert from 'node:assert/strict';
import test from 'node:test';
import {calculateTaxLine} from '../src/shared/tax-calculation.js';
import {lockActiveSaleInvoice} from '../src/modules/billing/sale-financial-gate.js';

const vehicle={id:1,invoice_type:'vehicle',status:'partially_paid',total:29_500_000,amount_paid:10_000_000,balance_due:19_500_000,currency_code:'XAF'};
const service=(paid:number)=>({id:2,invoice_type:'other',status:paid?'paid':'issued',total:150_000,amount_paid:paid,balance_due:150_000-paid,currency_code:'XAF'});
function financialFixture(servicePaid:number,authorizedBalance:number){
  const sql:string[]=[];
  const connection={execute:async(statement:string)=>{
    sql.push(statement);
    if(statement.includes('FROM invoices i'))return [[vehicle,service(servicePaid)]];
    if(statement.includes('FROM delivery_financial_authorizations'))return [[{id:8,status:'AUTHORIZED',balance_due_snapshot:authorizedBalance}]];
    throw new Error('Requête inattendue');
  }};
  return{connection:connection as any,sql};
}

test('150 000 FCFA HT : TVA facultative et ancien prix TTC conservé',()=>{
  const without=calculateTaxLine({quantity:1,unitPrice:150_000,taxMode:'TAX_EXEMPT',priceInputMode:'HT',taxRate:18.9});
  const withVat=calculateTaxLine({quantity:1,unitPrice:150_000,taxMode:'TAXABLE',priceInputMode:'HT',taxRate:18.9});
  const legacy=calculateTaxLine({quantity:1,unitPrice:150_000,taxMode:'TAXABLE',priceInputMode:'TTC',taxRate:18.9});
  assert.deepEqual([without.netHt,without.tax,without.totalTtc],[150_000,0,150_000]);
  assert.deepEqual([withVat.netHt,withVat.tax,withVat.totalTtc],[150_000,28_350,178_350]);
  assert.equal(legacy.totalTtc,150_000);
});

test('le service dépasse la couverture de 150 000 FCFA, puis son règlement rétablit la même autorisation',async()=>{
  const first=financialFixture(0,19_500_000);
  await assert.rejects(()=>lockActiveSaleInvoice(first.connection,'1','delivery'),/insuffisante/);
  assert.match(first.sql[0]!,/i\.invoice_type='vehicle' OR EXISTS\(SELECT 1 FROM delivery_services ds JOIN deliveries d ON d\.id=ds\.delivery_id/);
  const paid=financialFixture(150_000,19_500_000);
  const eligibility=await lockActiveSaleInvoice(paid.connection,'1','delivery');
  assert.equal(eligibility.coveredByAuthorization,true);
  assert.equal(Number(eligibility.invoice.balance_due),19_500_000);
  const renewed=financialFixture(0,19_650_000);
  assert.equal((await lockActiveSaleInvoice(renewed.connection,'1','delivery')).coveredByAuthorization,true);
});
