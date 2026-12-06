import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Card} from '../../components/ui/Card';
import {ServerPagination} from '../../components/common/ServerPagination';
import {TableEmptyState} from '../../components/common/TableEmptyState';
import {financialStatusLabel} from '../../lib/userFacingLabels';
import {formatCurrency,formatDate} from '../../lib/utils';
import {apiRequest} from '../../services/apiClient';
import {useAuthStore} from '../../stores/authStore';
import {SavTransitSection} from '../service/SavBusinessSections';

type Receipt={
  id:string;payment_number:string;sale_number:string;invoice_number:string;payment_date:string;status:string;
  amount:number;refunded_amount:number;currency_code:string;payment_method_name:string;received_by_name:string;
};
type ReceiptPage={items:Receipt[];total:number;page:number;pageSize:number;totalPages:number};

export function PartsTransitSection(){
  return <section className="space-y-5">
    <h2 className="text-lg font-semibold">Caisse de transit Magasin</h2>
    <SavTransitSection domain="parts" receipts={<PartsReceipts/>}/>
  </section>;
}

function PartsReceipts(){
  const agencyId=useAuthStore(state=>state.currentAgency?.id);
  const [page,setPage]=useState(1),[pageSize,setPageSize]=useState(10);
  const receipts=useQuery({
    queryKey:['parts','transit','receipts',agencyId,page,pageSize],
    queryFn:()=>apiRequest<ReceiptPage>(`/parts/transit/receipts?page=${page}&pageSize=${pageSize}`),
    enabled:Boolean(agencyId),
  });
  return <Card padding="none">
      <h3 className="p-3 font-semibold">Encaissements Magasin</h3>
      {receipts.isError&&<p role="alert" className="p-3 text-sm text-red-700">{receipts.error.message}</p>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[850px] text-left text-xs">
          <thead className="bg-slate-50"><tr>
            <th className="p-3">Paiement</th><th>Vente</th><th>Facture</th><th>Date</th>
            <th>Moyen de paiement</th><th>Montant</th><th>Statut</th><th>Enregistré par</th>
          </tr></thead>
          <tbody>
            {receipts.isLoading&&<TableEmptyState colSpan={8} message="Chargement des encaissements…" isLoading/>}
            {receipts.isSuccess&&!receipts.data.items.length&&<TableEmptyState colSpan={8} message="Aucun encaissement en transit"/>}
            {receipts.data?.items.map(row=><tr key={row.id} className="border-t">
              <td className="p-3 font-mono">{row.payment_number}</td><td>{row.sale_number}</td><td>{row.invoice_number}</td>
              <td>{formatDate(row.payment_date)}</td><td>{row.payment_method_name}</td><td>{formatCurrency(Number(row.amount),row.currency_code)}</td>
              <td>{row.status==='REFUNDED'&&Number(row.refunded_amount)<Number(row.amount)?'Partiellement remboursé':financialStatusLabel(row.status)}</td><td>{row.received_by_name}</td>
            </tr>)}
          </tbody>
        </table>
      </div>
      <ServerPagination page={receipts.data?.page??page} pageSize={pageSize} total={receipts.data?.total??0}
        totalPages={receipts.data?.totalPages} loading={receipts.isFetching} label="encaissement(s)"
        onPageChange={setPage} onPageSizeChange={value=>{setPageSize(value);setPage(1)}}/>
    </Card>;
}
