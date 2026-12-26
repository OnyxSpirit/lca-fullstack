import {invoiceTypeLabel} from '../../lib/userFacingLabels';
import { promptMutationAction } from "../../components/ui/BusinessDialog";
import React, { useState } from "react";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import {
  useBillingAction,
  useInvoiceCreditsQuery,
  useInvoicePaymentsQuery,
  useInvoiceRefundsQuery,
  useInvoiceQuery,
} from "../../api/erpHooks";
import { PageHeader } from "../../components/common/PageHeader";
import { Button as BaseButton } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Modal } from "../../components/ui/Modal";
import { StatusBadge } from "../../components/common/StatusBadge";
import { formatCurrency, formatDate, formatDateTime } from "../../lib/utils";
import { financialStatusLabel } from "../../lib/userFacingLabels";
import { generateUuid } from "../../lib/uuid";
import { apiDownload } from "../../services/apiClient";
import {
  downloadAuthenticatedPdf,
  printAuthenticatedPdf,
} from "../../services/pdfActions";
import { useAuthStore } from "../../stores/authStore";
import { useUiStore } from "../../stores/uiStore";
import {
  InvoicePaymentForm,
  InvoicePaymentHistory,
} from "./InvoicePaymentComponents";
import {
  creditNoteMaximum,
  isCreditNoteAmountValid,
} from "./creditNoteValidation";
import type { CreditNote, InvoicePayment } from "../../types";
import { businessArchiveStatusLabel } from "../../services/businessArchiveStatus";
import { openOfficialPdf } from "../../services/businessPdf";
import { ServerPagination } from "../../components/common/ServerPagination";

export const InvoiceDetailPage: React.FC = () => {
  const { id } = useParams(),
    navigate = useNavigate(),
    agencyId = useAuthStore((s) => s.currentAgency?.id),
    can = useAuthStore((s) => s.can);
  const canView = can("billing.invoice.view"),
    canViewPayments = can("billing.payment.view"),
    canPay = can("billing.payment.collect"),
    canUpdate = can("billing.invoice.update"),
    canIssue = can("billing.invoice.issue"),
    canCancel = can("billing.invoice.cancel"),
    canCancelPayment = can("billing.payment.cancel"),
    canRefund = can("billing.payment.refund");
  const [paymentPage,setPaymentPage]=useState(1),[paymentPageSize,setPaymentPageSize]=useState(10),[refundPage,setRefundPage]=useState(1),[refundPageSize,setRefundPageSize]=useState(10),[creditPage,setCreditPage]=useState(1),[creditPageSize,setCreditPageSize]=useState(10);
  const query = useInvoiceQuery(id, agencyId, canView),
    paymentsQuery = useInvoicePaymentsQuery(id,paymentPage,paymentPageSize,canViewPayments),
    refundsQuery = useInvoiceRefundsQuery(id,refundPage,refundPageSize,canViewPayments),
    creditsQuery = useInvoiceCreditsQuery(id,creditPage,creditPageSize,canViewPayments),
    action = useBillingAction(),
    toast = useUiStore((s) => s.addToast);
  const [modal, setModal] = useState<"credit" | "cancel" | "">(""),
    [operationKey, setOperationKey] = useState(generateUuid()),
    [form, setForm] = useState({ amount: "", reason: "" }),
    [creditAllocations,setCreditAllocations]=useState<Record<string,{grossHt:string;discountAmount:string;taxAmount:string}>>({}),
    [refundPayment, setRefundPayment] = useState<InvoicePayment | null>(null),
    [refundKey, setRefundKey] = useState(generateUuid()),
    [refundForm, setRefundForm] = useState({
      creditNoteId: "",
      amount: "",
      reason: "",
    });
  const invoice = query.data,
    pending = action.isPending;
  const Button = (props: React.ComponentProps<typeof BaseButton>) => (
    <BaseButton
      {...props}
      disabled={props.disabled || (props.type === "submit" && pending)}
      loading={props.loading || (props.type === "submit" && pending)}
    />
  );
  if (query.isLoading) return <p className="p-8">Chargement…</p>;
  if (query.isError || !invoice)
    return (
      <p className="p-8 text-red-700">
        {query.error instanceof Error
          ? query.error.message
          : "Facture introuvable"}
      </p>
    );
  const invoicePdfPath = () =>
      `/invoices/${id}/pdf?agencyId=${encodeURIComponent(agencyId!)}`,
    officialArchiveRequired = invoice.status !== "BROUILLON",
    archiveRecoverable =
      invoice.archiveStatus === "MISSING_RECORD" ||
      invoice.archiveStatus === "HISTORICAL_ONLY";
  const documentAction = async (action: "download" | "print") => {
    try {
      if (action === "print") await printAuthenticatedPdf(invoicePdfPath());
      else
        await downloadAuthenticatedPdf(
          invoicePdfPath(),
          `facture-${invoice.invoiceNumber}.pdf`,
        );
    } catch (error) {
      toast({
        type: "error",
        title: "Document indisponible",
        description: error instanceof Error ? error.message : "Erreur API",
      });
    }
  };
  const issue = async () => {
    try {
      await action.mutateAsync({
        path: `/invoices/${id}/status`,
        method: "PATCH",
        status: "issued",
        agencyId,
      });
      toast({ type: "success", title: "Facture émise" });
    } catch (error) {
      toast({
        type: "error",
        title: "Émission impossible",
        description: error instanceof Error ? error.message : "Erreur API",
      });
    }
  };
  const recoverArchive = async () => {
    try {
      await action.mutateAsync({ path: `/invoices/${id}/archive`, agencyId });
      toast({ type: "success", title: "Archivage de la facture finalisé" });
    } catch (error) {
      toast({
        type: "error",
        title: "Archivage toujours indisponible",
        description: error instanceof Error ? error.message : "Erreur API",
      });
    }
  };
  const downloadCreditNote = async (credit: CreditNote) => {
    try {
      const blob = await apiDownload(`/credit-notes/${credit.id}/pdf`),
        url = URL.createObjectURL(blob),
        anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `avoir-${credit.creditNoteNumber}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast({
        type: "error",
        title: "Avoir indisponible",
        description: error instanceof Error ? error.message : "Erreur API",
      });
    }
  };
  const recoverCreditNote = async (credit: CreditNote) => {
    try {
      await action.mutateAsync({
        path: `/credit-notes/${credit.id}/archive`,
        agencyId,
      });
      toast({ type: "success", title: "Archivage de l’avoir finalisé" });
    } catch (error) {
      toast({
        type: "error",
        title: "Archivage toujours indisponible",
        description: error instanceof Error ? error.message : "Erreur API",
      });
    }
  };
  const updateDraft = async () => {
    await promptMutationAction("Notes de la facture", {
      label: "Notes",
      defaultValue: invoice.notes ?? "",
      execute: async (notes) => {
        await action.mutateAsync({
          path: `/invoices/${id}`,
          method: "PATCH",
          agencyId,
          issueDate: String(invoice.issueDate).slice(0, 10),
          dueDate: invoice.dueDate
            ? String(invoice.dueDate).slice(0, 10)
            : null,
          notes,
          items: (invoice.items ?? []).map((item) => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discount: item.discount,
            taxRate: item.taxRate,
          })),
        });
        toast({ type: "success", title: "Brouillon modifié" });
      },
    });
  };
  const availableCredits = (creditsQuery.data?.items ?? []).filter(
    (item) =>
      ["issued", "applied"].includes(item.status) &&
      item.refundableRemaining > 0,
  );
  const maximumCreditAmount = creditNoteMaximum(
      invoice.amountTTC,
      invoice.creditNotes,
    ),
    correctedLines=(invoice.items??[]).map(item=>({invoiceItemId:item.id,...creditAllocations[item.id]})).filter(item=>Number(item.grossHt)>0),
    allocatedAmount=Math.round(correctedLines.reduce((total,item)=>total+Number(item.grossHt)-Number(item.discountAmount||0)+Number(item.taxAmount||0),0)*100)/100,
    creditAmount=invoice.items?.length?String(allocatedAmount):form.amount,
    creditAmountValid = isCreditNoteAmountValid(
      creditAmount,
      maximumCreditAmount,
    ),
    creditAmountExcessive =
      creditAmount.trim() !== "" &&
      Number.isFinite(Number(creditAmount)) &&
      Number(creditAmount) > maximumCreditAmount;
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    if (modal === "credit" && !creditAmountValid) return;
    try {
      if (modal === "credit")
        await action.mutateAsync({
          path: `/invoices/${id}/credit-notes`,
          agencyId,
          amount: Number(creditAmount),
          ...(invoice.items?.length?{allocations:correctedLines.map(item=>({invoiceItemId:item.invoiceItemId,grossHt:Number(item.grossHt),discountAmount:Number(item.discountAmount||0),taxAmount:Number(item.taxAmount||0)}))}:{}),
          reason: form.reason,
          issueDate: new Date().toISOString().slice(0, 10),
          idempotencyKey: operationKey,
        });
      else if (modal === "cancel")
        await action.mutateAsync({
          path: `/invoices/${id}/cancel`,
          agencyId,
          reason: form.reason,
        });
      toast({ type: "success", title: "Opération enregistrée" });
      setOperationKey(generateUuid());
      setModal("");
    } catch (error) {
      toast({
        type: "error",
        title: "Opération impossible",
        description: error instanceof Error ? error.message : "Erreur API",
      });
    }
  }
  function openRefund(payment: InvoicePayment) {
    const credit = availableCredits[0];
    setRefundPayment(payment);
    setRefundForm({
      creditNoteId: credit?.id ?? "",
      amount: String(
        Math.min(payment.refundableRemaining, credit?.refundableRemaining ?? 0),
      ),
      reason: "",
    });
  }
  async function refund(event: React.FormEvent) {
    event.preventDefault();
    if (!refundPayment || pending) return;
    const credit = availableCredits.find(
        (item) => item.id === refundForm.creditNoteId,
      ),
      maximum = Math.min(
        refundPayment.refundableRemaining,
        credit?.refundableRemaining ?? 0,
      ),
      amount = Number(refundForm.amount);
    if (
      !credit ||
      refundForm.amount === "" ||
      !Number.isFinite(amount) ||
      Number(refundForm.amount) <= 0 ||
      amount > maximum
    ) {
      toast({ type: "error", title: "Montant de remboursement invalide" });
      return;
    }
    try {
      await action.mutateAsync({
        path: `/payments/${refundPayment.id}/refund`,
        agencyId,
        creditNoteId: credit.id,
        amount,
        reason: refundForm.reason,
        idempotencyKey: refundKey,
      });
      toast({ type: "success", title: "Remboursement enregistré" });
      setRefundKey(generateUuid());
      setRefundPayment(null);
    } catch (error) {
      toast({
        type: "error",
        title: "Remboursement impossible",
        description: error instanceof Error ? error.message : "Erreur API",
      });
    }
  }
  const cancelPayment = (payment: InvoicePayment) =>
    promptMutationAction("Annuler le règlement", {
      label: "Motif obligatoire",
      execute: async (reason) => {
        await action.mutateAsync({
          path: `/payments/${payment.id}/cancel`,
          agencyId,
          reason,
          idempotencyKey: generateUuid(),
        });
        toast({ type: "success", title: "Règlement annulé et contrepassé" });
      },
    });
  return (
    <div className="space-y-6">
      <PageHeader
        title={invoice.invoiceNumber}
        subtitle={`${invoice.customerName} · ${invoice.agencyName ?? ""}`}
        breadcrumbs={[
          { label: "Accueil", href: "/dashboard" },
          { label: "Facturation", href: "/billing" },
          { label: invoice.invoiceNumber },
        ]}
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => navigate("/billing")}
            >
              Retour
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<Printer className="w-4 h-4" />}
              disabled={officialArchiveRequired && !invoice.archiveAvailable}
              onClick={() => void documentAction("print")}
            >
              Imprimer
            </Button>
            <Button
              size="sm"
              icon={<Download className="w-4 h-4" />}
              disabled={officialArchiveRequired && !invoice.archiveAvailable}
              onClick={() => void documentAction("download")}
            >
              Télécharger
            </Button>
          </div>
        }
      />
      {officialArchiveRequired && (
        <div
          className={
            invoice.archiveAvailable
              ? "rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
              : "rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {action.isPending &&
              action.variables?.path === `/invoices/${id}/archive`
                ? "Archivage en cours…"
                : businessArchiveStatusLabel(invoice.archiveStatus)}
            </span>
            {canIssue && archiveRecoverable && (
              <Button
                size="sm"
                variant="outline"
                loading={
                  action.isPending &&
                  action.variables?.path === `/invoices/${id}/archive`
                }
                disabled={action.isPending}
                onClick={() => void recoverArchive()}
              >
                Finaliser l’archivage
              </Button>
            )}
          </div>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <div className="flex justify-between">
            <h2 className="font-bold">Facture</h2>
            <StatusBadge status={invoice.status} type="invoice" />
          </div>
          <Info l="Client" v={invoice.customerName} />
          <Info l="Type" v={invoiceTypeLabel(invoice.type)} />
          <Info l="Source" v={invoice.relatedDocNumber || "Manuelle"} />
          <Info l="Émission" v={formatDate(invoice.issueDate)} />
          <Info l="Échéance" v={invoice.dueDate ? formatDate(invoice.dueDate) : "—"} />
        </Card>
        <Card>
          <h2 className="font-bold">Résumé</h2>
          <Info l="HT net" v={formatCurrency(invoice.amountHT)} />
          <Info l="Taxes" v={formatCurrency(invoice.amountTVA)} />
          <Info l="Total" v={formatCurrency(invoice.amountTTC)} />
          {canViewPayments ? (
            <>
              <Info l="Encaissé" v={formatCurrency(invoice.paidAmountTTC)} />
              <Info
                l="Reste dû"
                v={formatCurrency(invoice.remainingAmountTTC)}
              />
            </>
          ) : (
            <p className="mt-2 text-xs text-slate-500">
              Détails des règlements masqués.
            </p>
          )}
        </Card>
        {(canUpdate || canIssue || canPay || canCancel) && (
          <Card>
            <h2 className="mb-3 font-bold">Actions</h2>
            <div className="flex flex-wrap gap-2">
              {canUpdate && invoice.status === "BROUILLON" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void updateDraft()}
                >
                  Modifier
                </Button>
              )}
              {canIssue && invoice.status === "BROUILLON" && (
                <Button size="sm" onClick={() => void issue()}>
                  Émettre
                </Button>
              )}
              {invoice.collectionCircuit==='SAV'?<p className="text-xs text-slate-600">Encaissement géré par le module SAV &amp; Atelier</p>:invoice.collectionCircuit==='PARTS'?<p className="text-xs text-slate-600">Encaissement géré par le module Pièces de Rechange</p>:<InvoicePaymentForm invoice={invoice} canCollect={canPay} />}
              {canCancel && invoice.status !== "ANNULEE" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {setCreditAllocations({});setModal("credit")}}
                >
                  Créer avoir
                </Button>
              )}
              {canCancel &&
                invoice.paidAmountTTC === 0 &&
                invoice.status !== "ANNULEE" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setModal("cancel")}
                  >
                    Annuler
                  </Button>
                )}
              {canView && invoice.status === "ANNULEE" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void openOfficialPdf(
                      `/invoices/${id}/cancellation-pdf`,
                      `annulation-facture-${invoice.invoiceNumber}.pdf`,
                    ).catch((error) =>
                      toast({
                        type: "error",
                        title: "Justificatif indisponible",
                        description:
                          error instanceof Error ? error.message : "Erreur API",
                      }),
                    )
                  }
                >
                  Justificatif d’annulation
                </Button>
              )}
            </div>
          </Card>
        )}
      </div>
      <Card>
        <h2 className="mb-3 font-bold">Lignes</h2>
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left">
              <th>Description</th>
              <th>Quantité</th>
              <th>Prix</th>
              <th>Remise</th>
              <th>Taxe</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items?.map((item) => (
              <tr key={item.id} className="border-t">
                <td className="py-2">{item.description}</td>
                <td>{item.quantity}</td>
                <td>{formatCurrency(item.unitPrice)}</td>
                <td>{formatCurrency(item.discount)}</td>
                <td>{item.taxRate}%</td>
                <td className="font-bold">{formatCurrency(item.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {canViewPayments && (
        <Card>
          <h2 className="mb-3 font-bold">Historique des règlements</h2>
          <InvoicePaymentHistory
            payments={paymentsQuery.data?.items ?? []}
            canRecoverReceipt={canPay}
            canRefund={canRefund && availableCredits.length > 0}
            canCancel={canCancelPayment}
            onRefund={openRefund}
            onCancel={cancelPayment}
            pagination={<ServerPagination page={paymentPage} pageSize={paymentPageSize} total={paymentsQuery.data?.total??0} totalPages={paymentsQuery.data?.totalPages} loading={paymentsQuery.isFetching} label="règlement(s)" onPageChange={setPaymentPage} onPageSizeChange={size=>{setPaymentPageSize(size);setPaymentPage(1)}}/>}
          />
        </Card>
      )}
      {canViewPayments && Boolean(refundsQuery.data?.total) && (
        <Card>
          <h2 className="mb-3 font-bold">Remboursements</h2>
          <div className="space-y-2">
            {refundsQuery.data?.items.map((refund) => (
              <div
                key={refund.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border p-3 text-sm"
              >
                <div>
                  <b>RMB-{refund.id}</b> · {refund.paymentNumber} ·{" "}
                  {refund.creditNoteNumber}
                  <small className="block text-slate-500">
                    {formatDateTime(refund.refundedAt)} ·{" "}
                    {refund.refundedByName || "—"} · {refund.reason}
                  </small>
                </div>
                <div className="flex items-center gap-2">
                  <b>{formatCurrency(refund.amount)}</b>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      void openOfficialPdf(
                        `/payment-refunds/${refund.id}/pdf`,
                        `remboursement-${refund.id}.pdf`,
                      ).catch((error) =>
                        toast({
                          type: "error",
                          title: "Justificatif indisponible",
                          description:
                            error instanceof Error
                              ? error.message
                              : "Erreur API",
                        }),
                      )
                    }
                  >
                    Justificatif PDF
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <ServerPagination page={refundPage} pageSize={refundPageSize} total={refundsQuery.data?.total??0} totalPages={refundsQuery.data?.totalPages} loading={refundsQuery.isFetching} label="remboursement(s)" onPageChange={setRefundPage} onPageSizeChange={size=>{setRefundPageSize(size);setRefundPage(1)}}/>
        </Card>
      )}
      {(canViewPayments || canCancel || canRefund) && (
        <Card>
          <h2 className="mb-3 font-bold">Avoirs</h2>
          {creditsQuery.data?.items.length ? (
            <div className="space-y-2">
              {creditsQuery.data.items.map((item) => {
                const recoverable =
                  item.archiveStatus === "MISSING_RECORD" ||
                  item.archiveStatus === "HISTORICAL_ONLY";
                return (
                  <div key={item.id} className="rounded border p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <b>{item.creditNoteNumber}</b>
                      <span>{financialStatusLabel(item.status)}</span>
                    </div>
                    <p>
                      {formatDate(item.issueDate)} · {item.reason}
                    </p>
                    <p>
                      Montant {formatCurrency(item.amount)} · utilisé{" "}
                      {formatCurrency(item.refundedAmount)} · disponible{" "}
                      {formatCurrency(item.refundableRemaining)}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={
                          item.archiveAvailable
                            ? "text-emerald-700"
                            : "text-amber-700"
                        }
                      >
                        {businessArchiveStatusLabel(item.archiveStatus)}
                      </span>
                      <div className="flex gap-1">
                        <Button
                          size="xs"
                          variant="outline"
                          disabled={!item.archiveAvailable}
                          onClick={() => void downloadCreditNote(item)}
                        >
                          PDF
                        </Button>
                        {canCancel && recoverable && (
                          <Button
                            size="xs"
                            variant="outline"
                            loading={
                              action.isPending &&
                              action.variables?.path ===
                                `/credit-notes/${item.id}/archive`
                            }
                            disabled={action.isPending}
                            onClick={() => void recoverCreditNote(item)}
                          >
                            Finaliser l’archivage
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-500">Aucun avoir.</p>
          )}
          {creditsQuery.data?.total ? <ServerPagination page={creditPage} pageSize={creditPageSize} total={creditsQuery.data.total} totalPages={creditsQuery.data.totalPages} loading={creditsQuery.isFetching} label="avoir(s)" onPageChange={setCreditPage} onPageSizeChange={size=>{setCreditPageSize(size);setCreditPage(1)}}/> : null}
        </Card>
      )}
      <Modal
        isOpen={Boolean(modal) && canCancel}
        onClose={() => setModal("")}
        title={modal === "credit" ? "Créer un avoir" : "Annuler la facture"}
      >
        <form onSubmit={submit} className="space-y-3">
          {modal === "credit" && Boolean(invoice.items?.length) && <div className="space-y-2">
            <p className="text-sm font-semibold">Lignes corrigées</p>
            <p className="text-xs text-slate-600">Renseignez les montants de chaque ligne d’origine. Le total de l’avoir est calculé automatiquement.</p>
            <Button type="button" size="sm" variant="outline" onClick={()=>setCreditAllocations(Object.fromEntries((invoice.items??[]).filter(item=>item.quantity*item.unitPrice-item.discount+item.taxAmount>0).map(item=>[item.id,{grossHt:(Math.round(item.quantity*item.unitPrice*100)/100).toFixed(2),discountAmount:item.discount.toFixed(2),taxAmount:item.taxAmount.toFixed(2)}])))}>Créditer les lignes positives en totalité</Button>
            {invoice.items?.map(item=><div key={item.id} className="rounded border p-2">
              <p className="mb-1 text-xs font-semibold">{item.description}</p>
              <div className="grid grid-cols-3 gap-2">
                {([['grossHt','Brut HT'],['discountAmount','Remise'],['taxAmount','TVA']] as const).map(([field,label])=><label key={field} className="text-xs">{label}<input type="number" min="0" max={field==='grossHt'?Math.max(0,item.quantity*item.unitPrice):field==='discountAmount'?Math.max(0,item.discount):Math.max(0,item.taxAmount)} step="0.01" value={creditAllocations[item.id]?.[field]??''} onChange={event=>setCreditAllocations(current=>({...current,[item.id]:{grossHt:current[item.id]?.grossHt??'',discountAmount:current[item.id]?.discountAmount??'',taxAmount:current[item.id]?.taxAmount??'',[field]:event.target.value}}))} className="mt-1 w-full rounded border p-2" /></label>)}
              </div>
            </div>)}
          </div>}
          {modal === "credit" && (
            <label className="text-xs font-semibold">
              Montant de l’avoir
              <input
                required
                type="number"
                min="0.01"
                max={maximumCreditAmount}
                step="0.01"
                placeholder="Saisir le montant de l’avoir"
                className="mt-1 w-full rounded border p-2"
                value={creditAmount}
                readOnly={Boolean(invoice.items?.length)}
                onChange={(event) =>
                  setForm({ ...form, amount: event.target.value })
                }
              />
              <span className="mt-1 block text-slate-500">
                Maximum autorisé : {formatCurrency(maximumCreditAmount)}
              </span>
              {creditAmountExcessive && (
                <span className="mt-1 block text-red-700">
                  Le montant saisi dépasse le montant maximum autorisé de{" "}
                  {formatCurrency(maximumCreditAmount)}. Veuillez corriger le
                  montant.
                </span>
              )}
            </label>
          )}
          <label className="text-xs font-semibold">
            Motif
            <textarea
              required
              className="mt-1 w-full rounded border p-2"
              value={form.reason}
              onChange={(event) =>
                setForm({ ...form, reason: event.target.value })
              }
            />
          </label>
          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={modal === "credit" && !creditAmountValid}
            >
              Valider
            </Button>
          </div>
        </form>
      </Modal>
      <Modal
        isOpen={Boolean(refundPayment) && canRefund}
        onClose={() => !pending && setRefundPayment(null)}
        title="Rembourser un règlement"
      >
        <form onSubmit={refund} className="space-y-3">
          <div className="rounded bg-slate-50 p-3 text-sm">
            <p>
              Paiement : <b>{refundPayment?.paymentNumber}</b>
            </p>
            <p>Montant reçu : {formatCurrency(refundPayment?.amount ?? 0)}</p>
            <p>
              Déjà remboursé :{" "}
              {formatCurrency(refundPayment?.refundedAmount ?? 0)}
            </p>
            <p>
              Reliquat remboursable :{" "}
              {formatCurrency(refundPayment?.refundableRemaining ?? 0)}
            </p>
          </div>
          <label className="text-xs font-semibold">
            Avoir justificatif
            <select
              required
              className="mt-1 w-full rounded border p-2"
              value={refundForm.creditNoteId}
              onChange={(event) => {
                const credit = availableCredits.find(
                  (item) => item.id === event.target.value,
                );
                setRefundForm({
                  ...refundForm,
                  creditNoteId: event.target.value,
                  amount: String(
                    Math.min(
                      refundPayment?.refundableRemaining ?? 0,
                      credit?.refundableRemaining ?? 0,
                    ),
                  ),
                });
              }}
            >
              <option value="">Sélectionner</option>
              {availableCredits.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.creditNoteNumber} · disponible{" "}
                  {formatCurrency(item.refundableRemaining)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold">
            Montant à rembourser
            <input
              required
              type="number"
              min="0.01"
              max={Math.min(
                refundPayment?.refundableRemaining ?? 0,
                availableCredits.find(
                  (item) => item.id === refundForm.creditNoteId,
                )?.refundableRemaining ?? 0,
              )}
              step="0.01"
              className="mt-1 w-full rounded border p-2"
              value={refundForm.amount}
              placeholder="Saisir le montant à rembourser"
              onChange={(event) =>
                setRefundForm({ ...refundForm, amount: event.target.value })
              }
            />
          </label>
          <label className="text-xs font-semibold">
            Motif
            <textarea
              required
              className="mt-1 w-full rounded border p-2"
              value={refundForm.reason}
              onChange={(event) =>
                setRefundForm({ ...refundForm, reason: event.target.value })
              }
            />
          </label>
          <p className="text-xs text-amber-700">
            Cette opération enregistre une sortie de trésorerie irréversible.
          </p>
          <div className="flex justify-end">
            <Button type="submit" loading={pending} disabled={pending}>
              Confirmer le remboursement
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
const Info = ({ l, v }: any) => (
  <div className="flex justify-between py-1 text-sm">
    <span className="text-slate-500">{l}</span>
    <b>{v}</b>
  </div>
);
