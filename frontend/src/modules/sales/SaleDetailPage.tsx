import { choiceAction, promptAction } from '../../components/ui/BusinessDialog';
import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  BadgePercent,
  Printer,
  CheckCircle2,
  Truck,
  CreditCard,
  User,
  Car,
  DollarSign,
  FileText,
  Clock,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';
import { useCreateProformaFromSale, useDeliveryFinancialAuthorizations, useInvoicePaymentsQuery, useInvoiceQuery, useProformaQuery, useRetrySaleArchive, useSaleDetailQuery, useSaleStatusMutation, useUpdateSale, useUpdateSaleWarranty } from '../../api/erpHooks';
import { saleStatusToDb } from '../../services/mysqlStatusMap';
import { useUiStore } from '../../stores/uiStore';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader, CardTitle } from '../../components/ui/Card';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatCurrency, formatDate, formatDateTime } from '../../lib/utils';
import { openBusinessPdf, openOfficialPdf } from '../../services/businessPdf';
import { useAuthStore } from '../../stores/authStore';
import{businessArchiveStatusLabel}from'../../services/businessArchiveStatus';
import {DeliveryFinancialAuthorizationPanel} from '../deliveries/DeliveryFinancialAuthorizationPanel';
import {EditSaleVehiclesModal} from './EditSaleVehiclesModal';

export const SaleDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const salesQuery = useSaleDetailQuery(id); const saleStatus = useSaleStatusMutation(); const retrySaleArchive=useRetrySaleArchive(); const updateSale=useUpdateSale(); const updateWarranty=useUpdateSaleWarranty(); const createProforma=useCreateProformaFromSale();
  const agencyId=useAuthStore(s=>s.currentAgency?.id),can=useAuthStore(s=>s.can),canViewInvoice=can('billing.invoice.view'),canViewPayments=can('billing.payment.view'),canPay=can('billing.payment.collect'),canCreateInvoice=can('billing.invoice.create'),canUpdateSale=can('sales.update'),canCancelSale=can('sales.cancel'),canViewDelivery=can('delivery.view'),canPlanDelivery=can('delivery.prepare'),canConfirm=can('sales.confirm');
  const { addToast } = useUiStore();
  const[editingVehicles,setEditingVehicles]=React.useState(false);
  const[paymentPage,setPaymentPage]=React.useState(1);

  const sale = salesQuery.data;
  const sourceProforma=useProformaQuery(sale?.sourceProformaId);
  const invoiceQuery=useInvoiceQuery(sale?.invoiceId,agencyId,canViewInvoice),invoice=invoiceQuery.data,authorizationQuery=useDeliveryFinancialAuthorizations(id,canViewDelivery||can('delivery.financial_override.authorize'));
  const paymentQuery=useInvoicePaymentsQuery(sale?.invoiceId,paymentPage,10,canViewPayments);

  if (salesQuery.isLoading) return <div className="p-8 text-sm text-slate-500">Chargement du dossier de vente…</div>;
  if (!sale) {
    return (
      <div className="p-8 text-center">
        <p className="text-slate-500 mb-4">Dossier de vente introuvable.</p>
        <Button variant="outline" onClick={() => navigate('/sales')}>
          Retour aux ventes
        </Button>
      </div>
    );
  }

  const handleStatusChange = async (newStatus: keyof typeof saleStatusToDb, reason?:string) => {
    const status = saleStatusToDb[newStatus];
    if (!status) { addToast({type:'error',title:'Transition impossible',description:'Statut backend non défini.'}); return; }
    try {
      await saleStatus.mutateAsync({ id: sale.id, status, reason });
      addToast({ type: 'success', title: 'Statut du dossier mis à jour', description: `Le dossier est maintenant : ${newStatus}.` });
    } catch (error) {
      const description=error instanceof Error?error.message:'Erreur API',regularizationRequired=status==='cancelled'&&/paiement|encaiss/i.test(description);
      addToast({ type: 'error', title: regularizationRequired?'Régularisation financière requise':'Transition impossible', description });
    }
  };

  const nextStatus: Partial<Record<typeof sale.status, keyof typeof saleStatusToDb>> = {
    RESERVATION: 'FINANCEMENT_VALIDE', COMMANDE: 'FINANCEMENT_VALIDE', FINANCEMENT_VALIDE: 'PREPARATION', PREPARATION: 'PRET_LIVRAISON',
  };
  const nextLabel: Record<string, string> = { FINANCEMENT_VALIDE: 'Confirmer la vente', PREPARATION: 'Lancer la préparation', PRET_LIVRAISON: 'Déclarer prêt à livrer' };
  const next=nextStatus[sale.status],isFinancialTransition=next==='PREPARATION'||next==='PRET_LIVRAISON';
  const currentBalance=Number(invoice?.remainingAmountTTC??sale.remainingBalanceTTC),activeAuthorization=authorizationQuery.data?.find((row:any)=>row.status==='AUTHORIZED'),authorizationValid=Boolean(activeAuthorization&&currentBalance>0&&currentBalance<=Number(activeAuthorization.balance_due_snapshot)+.001),financialBlocked=isFinancialTransition&&!sale.financiallyCleared&&!authorizationValid;
  const financialBlockReason=invoice?`Préparation impossible — solde restant : ${formatCurrency(invoice.remainingAmountTTC)}`:'Une facture émise et intégralement réglée est requise.';
  const netCollected=Number(invoice?.paidAmountTTC??0),financialRegularizationRequired=netCollected>0,refundedAmount=(invoice?.payments??[]).reduce((sum,payment)=>sum+payment.refundedAmount,0),cancellationBlocked=financialRegularizationRequired||['PRET_LIVRAISON','LIVRE'].includes(sale.status);
  const warrantyLabel={UNDETERMINED:'Décision à renseigner',NOT_APPLICABLE:'Garantie non applicable',APPLICABLE:'Garantie applicable'}[sale.warranty.decision];
  const editWarranty=async(vehicleId?:string)=>{const applicable=await choiceAction('Décision de garantie','Choisissez explicitement si la garantie contractuelle est applicable. Fermer cette fenêtre ne modifie rien.','Garantie applicable','Non applicable');if(applicable===null)return;try{if(!applicable){await updateWarranty.mutateAsync({id:sale.id,vehicleId,decision:'NOT_APPLICABLE'});return}const months=Number(await promptAction('Durée contractuelle en mois',String(sale.warranty.durationMonths??24)));if(!Number.isInteger(months)||months<1||months>240)return;const mileageText=await promptAction('Plafond kilométrique (vide si aucun)',sale.warranty.mileageLimit==null?'':String(sale.warranty.mileageLimit));await updateWarranty.mutateAsync({id:sale.id,vehicleId,decision:'APPLICABLE',durationMonths:months,mileageLimit:mileageText?Number(mileageText):null})}catch(error){addToast({type:'error',title:'Garantie non modifiée',description:error instanceof Error?error.message:'Erreur API'})}};

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Dossier de Vente : ${sale.saleNumber}`}
        subtitle={`Client : ${sale.customerName} • Conseiller commercial : ${sale.salesRepName}`}
        breadcrumbs={[
          { label: 'Accueil', href: '/dashboard' },
          { label: 'Ventes', href: '/sales' },
          { label: sale.saleNumber },
        ]}
        badge={<StatusBadge status={sale.status} type="sale" />}
        actions={
          <div className="flex items-center gap-2">
            {canUpdateSale&&!sale.invoiceId&&['DEVIS','RESERVATION'].includes(sale.status)&&<Button variant="outline" size="sm" onClick={()=>setEditingVehicles(true)}>Ajuster les véhicules</Button>}
            {can('proformas.create')&&['DEVIS','RESERVATION'].includes(sale.status)&&<Button variant="outline" size="sm" loading={createProforma.isPending} onClick={()=>createProforma.mutateAsync(sale.id).then(proforma=>{addToast({type:'success',title:'Pro forma préparée',description:`Brouillon n° ${proforma.id} créé à partir des véhicules de la vente.`});navigate('/proformas')}).catch(error=>addToast({type:'error',title:'Pro forma impossible',description:error instanceof Error?error.message:'Erreur API'}))}>Créer une pro forma</Button>}
            {canUpdateSale&&['DEVIS','RESERVATION'].includes(sale.status)&&<Button variant="outline" size="sm" onClick={async()=>{const notes=await promptAction('Notes de la vente',sale.notes??'');if(notes!==null)void updateSale.mutateAsync({id:sale.id,notes}).catch(error=>addToast({type:'error',title:'Modification impossible',description:error instanceof Error?error.message:'Erreur API'}))}}>Modifier les notes</Button>}
            <Button
              variant="outline"
              size="sm"
              disabled={sale.status==='FINANCEMENT_VALIDE'&&!sale.archiveAvailable}
              icon={<Printer className="w-4 h-4" />}
              onClick={() => openBusinessPdf('sale',sale.id).catch(error=>addToast({type:'error',title:'PDF indisponible',description:error.message}))}
            >
              Imprimer Bon de Commande
            </Button>
            {sale.status==='FINANCEMENT_VALIDE'&&sale.archiveStatus==='MISSING_RECORD'&&<Button variant="primary" size="sm" loading={retrySaleArchive.isPending} disabled={retrySaleArchive.isPending} onClick={()=>retrySaleArchive.mutateAsync(sale.id).then(()=>addToast({type:'success',title:'Bon de commande archivé'})).catch(error=>addToast({type:'error',title:'Archivage toujours indisponible',description:error instanceof Error?error.message:'Erreur API'}))}>Finaliser l’archivage</Button>}

            {next&&canConfirm&&<div title={financialBlocked?financialBlockReason:undefined}><Button variant="primary" size="sm" loading={saleStatus.isPending} disabled={financialBlocked} icon={<CheckCircle2 className="w-4 h-4" />} onClick={() => handleStatusChange(next)}>{nextLabel[next]}</Button></div>}
            {sale.status === 'PRET_LIVRAISON'&&canPlanDelivery&&<Button variant="success" size="sm" icon={<Truck className="w-4 h-4" />} onClick={() => navigate(`/deliveries?saleId=${encodeURIComponent(sale.id)}`)}>Planifier la livraison</Button>}
            {canCancelSale&&!['LIVRE','ANNULE'].includes(sale.status)&&<div title={cancellationBlocked?'Une vente encaissée ou engagée en livraison ne peut plus être annulée.':undefined}><Button variant="danger" size="sm" loading={saleStatus.isPending} disabled={cancellationBlocked} onClick={async()=>{const reason=await promptAction("Motif obligatoire d’annulation");if(reason?.trim())void handleStatusChange('ANNULE',reason.trim())}}>Annuler la vente</Button></div>}
            {sale.status==='ANNULE'&&can('sales.view')&&<Button variant="outline" size="sm" icon={<FileText className="w-4 h-4"/>} onClick={()=>void openOfficialPdf(`/sales/${sale.id}/cancellation-pdf`,`annulation-vente-${sale.saleNumber}.pdf`).catch(error=>addToast({type:'error',title:'Justificatif indisponible',description:error instanceof Error?error.message:'Erreur API'}))}>Justificatif d’annulation</Button>}
          </div>
        }
      />
      {sale.status==='FINANCEMENT_VALIDE'&&<div className={sale.archiveAvailable?'rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800':'rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900'}>{retrySaleArchive.isPending?'Archivage en cours…':retrySaleArchive.isError?'Archivage en échec — vous pouvez relancer la finalisation.':businessArchiveStatusLabel(sale.archiveStatus)}</div>}
      {sale.sourceProformaId&&<div className="rounded-lg border bg-slate-50 p-3 text-xs">Pro forma d’origine : <b>{sourceProforma.data?.proforma_number??`n° ${sale.sourceProformaId}`}</b>. Le document émis reste conservé dans son état historique.</div>}

      {(sale.commercialGroups?.length??0)>0&&<Card><CardHeader><CardTitle>Lignes commerciales</CardTitle></CardHeader><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b"><th className="p-2">Modèle et version</th><th className="p-2">Quantité</th><th className="p-2">Prix unitaire HT</th><th className="p-2">Remise</th><th className="p-2">TVA</th><th className="p-2">Total TTC</th></tr></thead><tbody>{sale.commercialGroups?.map((group,index)=><tr key={index} className="border-b"><td className="p-2">{group.description}<div className="font-mono text-[10px] text-slate-500">VIN : {group.vins.join(', ')}</div></td><td className="p-2">{group.quantity}</td><td className="p-2">{formatCurrency(group.unitPrice)}</td><td className="p-2">{formatCurrency(group.discount)}</td><td className="p-2">{group.taxRate} %</td><td className="p-2">{formatCurrency(group.lineTotal)}</td></tr>)}</tbody></table></div></Card>}
      {(sale.vehicleCount??1)>1&&<Card><CardHeader><CardTitle>Véhicules de la vente</CardTitle><span className="text-xs text-slate-600">{sale.deliveredCount??0}/{sale.vehicleCount} livré(s) · {(sale.deliveredCount??0)>0&&(sale.deliveredCount??0)<(sale.vehicleCount??0)?'Partiellement livrée':sale.status==='LIVRE'?'Entièrement livrée':'En attente de livraison'}</span></CardHeader><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b"><th className="p-2">Véhicule</th><th className="p-2">VIN</th><th className="p-2">Prix TTC</th><th className="p-2">État</th><th className="p-2">Garantie</th></tr></thead><tbody>{sale.vehicleItems?.map(item=><tr key={item.id} className="border-b"><td className="p-2">{item.vehicleLabel}</td><td className="p-2 font-mono">{item.vin}</td><td className="p-2">{formatCurrency(item.lineTotal)}</td><td className="p-2">{item.status==='delivered'?'Livré':item.status==='sold'?'À livrer':'Réservé'}</td><td className="p-2">{item.warrantyDecision==='APPLICABLE'?'Applicable':item.warrantyDecision==='NOT_APPLICABLE'?'Non applicable':'À renseigner'} {canUpdateSale&&item.status!=='delivered'&&<Button size="xs" variant="outline" loading={updateWarranty.isPending} onClick={()=>void editWarranty(item.vehicleId)}>Modifier</Button>}</td></tr>)}</tbody></table></div></Card>}

      {canCancelSale&&financialRegularizationRequired&&<Card><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div className="flex gap-3"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"/><div><h2 className="font-bold text-amber-900">Régularisation financière requise</h2><p className="mt-1 text-sm text-slate-700">Cette vente a reçu des encaissements et ne peut pas être annulée tant que les sommes encaissées n’ont pas été remboursées.</p><dl className="mt-3 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2"><div><dt className="text-slate-500">Total facture</dt><dd className="font-semibold">{formatCurrency(invoice?.amountTTC??sale.totalSaleTTC)}</dd></div><div><dt className="text-slate-500">Encaissement net</dt><dd className="font-semibold">{formatCurrency(netCollected)}</dd></div><div><dt className="text-slate-500">Reste dû</dt><dd className="font-semibold">{formatCurrency(invoice?.remainingAmountTTC??sale.remainingBalanceTTC)}</dd></div>{canViewPayments&&<div><dt className="text-slate-500">Déjà remboursé</dt><dd className="font-semibold">{formatCurrency(refundedAmount)}</dd></div>}<div><dt className="text-slate-500">Reste à régulariser</dt><dd className="font-semibold text-amber-800">{formatCurrency(netCollected)}</dd></div></dl><ol className="mt-3 list-decimal space-y-1 pl-4 text-xs text-slate-600"><li>Créer l’avoir nécessaire sur la facture.</li><li>Rembourser les sommes encaissées.</li><li>Revenir sur cette vente et relancer l’annulation.</li></ol></div></div>{canViewInvoice&&invoice&&<Button variant="outline" size="sm" onClick={()=>navigate(`/billing/${invoice.id}`)}>Accéder à la facture</Button>}</div></Card>}

      {/* Main 2 Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Official Order Sheet Preview (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Bon de Commande Véhicule Automobile</CardTitle>
                <span className="text-xs text-slate-500">Document contractuel conforme à la réglementation</span>
              </div>
              <Badge variant="primary" size="sm">N° {sale.saleNumber}</Badge>
            </CardHeader>

            <div className="space-y-6 text-xs">
              {/* Parties */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                    Acheteur / Client
                  </span>
                  <div className="font-bold text-slate-900 text-sm">{sale.customerName}</div>
                  <div className="text-slate-500 mt-1">Dossier client n° {sale.customerId}</div>
                </div>

                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                    Vendeur / Concession
                  </span>
                  <div className="font-bold text-slate-900 text-sm">{sale.agencyName || 'Concession'}</div>
                  <div className="text-slate-500 mt-1">Conseiller : {sale.salesRepName}</div>
                </div>
              </div>

              {/* Vehicle Sold */}
              <div className="p-4 bg-white rounded-xl border border-slate-200 space-y-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Désignation du Véhicule Commandé
                </span>
                <div className="font-bold text-slate-900 text-base text-blue-700">
                  {sale.vehicleLabel}
                </div>
                <div className="flex gap-4 text-slate-500 pt-1 text-[11px]">
                  <span>Date du contrat : {formatDate(sale.contractDate)}</span>
                  <span>Date livraison convenue : {formatDate(sale.expectedDeliveryDate)}</span>
                </div>
              </div>

              {/* Financial Decomposition Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                    <tr>
                      <th className="py-2.5 px-4">Éléments de la Commande</th>
                      <th className="py-2.5 px-4 text-right">Montant TTC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-2.5 px-4 text-slate-800">Prix de base du véhicule catalogue</td>
                      <td className="py-2.5 px-4 text-right font-medium">{formatCurrency(sale.vehiclePriceTTC)}</td>
                    </tr>
                    {sale.optionsTotalTTC > 0 && (
                      <tr>
                        <td className="py-2.5 px-4 text-slate-800">Options, Accessoires & Pack Livraison</td>
                        <td className="py-2.5 px-4 text-right font-medium">+{formatCurrency(sale.optionsTotalTTC)}</td>
                      </tr>
                    )}
                    {sale.discountTTC > 0 && (
                      <tr>
                        <td className="py-2.5 px-4 text-emerald-600 font-medium">Remise Commerciale Exceptionnelle</td>
                        <td className="py-2.5 px-4 text-right text-emerald-600 font-bold">-{formatCurrency(sale.discountTTC)}</td>
                      </tr>
                    )}
                    {sale.tradeInValueTTC > 0 && (
                      <tr>
                        <td className="py-2.5 px-4 text-amber-700">
                          Reprise Ancien Véhicule ({sale.tradeInVehicleDetails || 'Véhicule client'})
                        </td>
                        <td className="py-2.5 px-4 text-right text-amber-700 font-bold">-{formatCurrency(sale.tradeInValueTTC)}</td>
                      </tr>
                    )}
                    <tr>
                      <td className="py-2.5 px-4 text-slate-800">Frais d'Immatriculation & Mise à la route</td>
                      <td className="py-2.5 px-4 text-right font-medium">
                        +{formatCurrency(sale.registrationFeesTTC + sale.administrativeFeesTTC)}
                      </td>
                    </tr>
                    <tr className="bg-blue-50/50 font-bold text-slate-900 text-sm">
                      <td className="py-3 px-4 text-blue-900">Total Net TTC à Payer</td>
                      <td className="py-3 px-4 text-right text-blue-700 text-base">{formatCurrency(sale.totalSaleTTC)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {sale.notes && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-600">
                  <span className="font-bold text-slate-800 block mb-1">Conditions particulières & Engagements :</span>
                  <p>{sale.notes}</p>
                </div>
              )}
            </div>
          </Card>
          {sale.status!=='ANNULE'&&<DeliveryFinancialAuthorizationPanel saleId={sale.id} total={Number(invoice?.amountTTC??sale.totalSaleTTC)} paid={Number(invoice?.paidAmountTTC??sale.depositPaidTTC)} balance={currentBalance}/>}
        </div>

        {/* Right Column: Financing & Payment Status */}
        <div className="space-y-6">
          {(sale.vehicleCount??1)<=1&&<Card><CardHeader><CardTitle>Garantie contractuelle</CardTitle>{canUpdateSale&&sale.warranty.status!=='ACTIVE'&&!['LIVRE','ANNULE'].includes(sale.status)&&<Button size="xs" variant="outline" loading={updateWarranty.isPending} onClick={()=>void editWarranty(sale.vehicleId)}>Modifier</Button>}</CardHeader><div className="space-y-2 text-xs"><p className="font-bold">{warrantyLabel}</p>{sale.warranty.decision==='APPLICABLE'&&<><p>Constructeur : <b>{sale.warranty.providerName}</b></p><p>Durée : <b>{sale.warranty.durationMonths} mois</b></p><p>Plafond : <b>{sale.warranty.mileageLimit==null?'Sans plafond contractuel':`${sale.warranty.mileageLimit.toLocaleString('fr-FR')} km`}</b></p><p>État : <b>{sale.warranty.status==='ACTIVE'?'Active':'En attente de livraison'}</b></p>{sale.warranty.status==='ACTIVE'&&<p>Validité : <b>{formatDate(sale.warranty.startDate)} au {formatDate(sale.warranty.expiryDate)}</b></p>}</>}</div></Card>}
          <Card>
            <CardHeader>
              <CardTitle>Financement & Encaissements</CardTitle>
            </CardHeader>

            <div className="space-y-4 text-xs">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Formule :</span>
                  <span className="font-bold text-slate-900">{sale.financingType}</span>
                </div>
                {sale.financingPartner && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Organisme :</span>
                    <span className="font-semibold text-slate-800">{sale.financingPartner}</span>
                  </div>
                )}
                {sale.durationMonths && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Durée :</span>
                    <span className="font-semibold text-slate-800">{sale.durationMonths} mois</span>
                  </div>
                )}
                {sale.monthlyPayment && (
                  <div className="flex justify-between items-center pt-1 border-t border-slate-200">
                    <span className="text-slate-600 font-semibold">Mensualité estimée :</span>
                    <span className="font-bold text-blue-700 text-sm">{formatCurrency(sale.monthlyPayment)} / mois</span>
                  </div>
                )}
              </div>

              {canViewPayments&&<div className="space-y-2 pt-2">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Total encaissé</span>
                  <span className="font-bold text-emerald-600">{formatCurrency(sale.depositPaidTTC)}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Solde restant</span>
                  <span className="font-bold text-slate-900">{formatCurrency(sale.remainingBalanceTTC)}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Situation financière</span>
                  <Badge variant={sale.remainingBalanceTTC<=0?'success':sale.depositPaidTTC>0?'warning':'default'}>{sale.remainingBalanceTTC<=0?'Soldée':sale.depositPaidTTC>0?'Partiellement payée':'Non réglée'}</Badge>
                </div>
              </div>}

              {canViewPayments&&sale.invoiceId&&(paymentQuery.data?.items.length?<div className="rounded-xl border border-slate-200 p-3"><p className="mb-2 font-bold text-slate-800">Historique des règlements</p><div className="space-y-2">{paymentQuery.data.items.map(payment=><div key={payment.id} className="flex items-start justify-between gap-3 border-t border-slate-100 pt-2"><div><p className="font-mono font-semibold">{payment.paymentNumber}</p><p className="text-[11px] text-slate-500">{formatDateTime(payment.paymentDate)} · {payment.paymentMethod}{payment.reference?` · ${payment.reference}`:''} · {{confirmed:'Validé',rejected:'Rejeté',partially_refunded:'Partiellement remboursé',refunded:'Remboursé',cancelled:'Annulé'}[payment.status]??'Statut non reconnu'}</p></div><span className="font-bold text-emerald-700">{formatCurrency(payment.amount)}</span></div>)}</div>{paymentQuery.data.totalPages>1&&<div className="mt-3 flex items-center justify-between text-xs"><Button variant="outline" size="sm" disabled={paymentPage<=1} onClick={()=>setPaymentPage(page=>page-1)}>Précédent</Button><span>Page {paymentPage} sur {paymentQuery.data.totalPages}</span><Button variant="outline" size="sm" disabled={paymentPage>=paymentQuery.data.totalPages} onClick={()=>setPaymentPage(page=>page+1)}>Suivant</Button></div>}</div>:paymentQuery.isLoading?<p className="text-[11px] text-slate-500">Chargement des règlements…</p>:paymentQuery.isError?<p className="text-[11px] text-red-700">Historique des règlements indisponible.</p>:paymentQuery.data?.total===0?<p className="text-[11px] text-slate-500">Aucun règlement enregistré sur cette facture.</p>:null)}

              {canViewDelivery&&sale.status!=='ANNULE'&&<Button
                variant="primary"
                className="w-full"
                onClick={() => navigate(`/deliveries?saleId=${encodeURIComponent(sale.id)}`)}
              >
                Voir Planning Livraison
              </Button>}
              {sale.invoiceId&&canViewInvoice&&<Button variant={canPay&&sale.remainingBalanceTTC>0?'primary':'outline'} className="w-full" onClick={()=>navigate(`/billing/${sale.invoiceId}`)}>{canPay&&sale.remainingBalanceTTC>0?'Enregistrer un règlement':'Voir la facture et les règlements'}</Button>}
              {sale.invoiceId&&canViewInvoice&&!canPay&&sale.remainingBalanceTTC>0&&<p className="text-[11px] text-slate-500">L’encaissement doit être effectué par la comptabilité.</p>}
              {!sale.invoiceId&&canCreateInvoice&&sale.status!=='ANNULE'&&<Button variant="outline" className="w-full" onClick={()=>navigate(`/billing?saleId=${encodeURIComponent(sale.id)}`)}>Créer la facture de vente</Button>}
              {!sale.invoiceId&&<p className="text-[11px] text-amber-700">Aucune facture de vente n’est encore liée. L’encaissement est réservé à un rôle financier autorisé et commence après émission de la facture.</p>}
              {sale.invoiceId&&!canPay&&sale.remainingBalanceTTC>0&&<p className="text-[11px] text-slate-500">Un solde reste dû. Son encaissement doit être effectué par la comptabilité ou un rôle financier autorisé.</p>}
            </div>
          </Card>
        </div>
      </div>
      <EditSaleVehiclesModal sale={sale} isOpen={editingVehicles} onClose={()=>setEditingVehicles(false)}/>
    </div>
  );
};
