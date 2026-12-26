import { formatDate } from '../../lib/utils';
import { FrenchNativeDateField } from '../../components/common/FrenchNativeDateField';
import React, { useEffect, useState } from "react";
import {
  Archive,
  Download,
  Eye,
  FileText,
  RotateCcw,
  Search,
  UploadCloud,
} from "lucide-react";
import {
  useArchiveDocument,
  useDocumentEntitySearch,
  useDocumentReferences,
  useDocumentsQuery,
  useRestoreDocument,
  useUploadDocument,
} from "../../api/documentHooks";
import { PageHeader } from "../../components/common/PageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Modal } from "../../components/ui/Modal";
import { apiDownload } from "../../services/apiClient";
import { useAuthStore } from "../../stores/authStore";
import { useUiStore } from "../../stores/uiStore";
import type {
  DocumentEntityResult,
  DocumentEntityType,
  DocumentRecord,
} from "../../types/documents";
import { documentEntitiesForPermissions } from "./documentPolicy";
import { DocumentFileDropField } from "./DocumentFileDropField";
import { DocumentPreview } from "./DocumentPreview";
const field = "w-full rounded border p-2 text-xs",
  size = (v: number) =>
    v >= 1048576
      ? `${(v / 1048576).toFixed(1)} Mo`
      : `${Math.ceil(v / 1024)} Ko`,
  attachmentLabels: Record<string, string> = {
    customer: "Client",
    proforma: "Facture pro forma",
    vehicle: "Véhicule",
    sale: "Vente",
    invoice: "Facture",
    repair_order: "Ordre de réparation",
    delivery: "Livraison",
    supplier: "Fournisseur",
    expense: "Dépense",
    budget: "Budget",
    employee: "Employé",
    employee_contract: "Contrat employé",
    employee_leave: "Congé ou absence",
    employee_bonus: "Prime employé",
    provider_contract: "Contrat prestataire",
    treasury_manual_operation: "Opération manuelle de trésorerie",
    budget_expense_disbursement: "Décaissement budgétaire",
    fiscal_obligation: "Obligation fiscale",
  };
const PAGE_SIZE = 10;
export const DocumentsGedPage: React.FC = () => {
  const auth = useAuthStore(),
    toast = useUiStore((s) => s.addToast),
    canRead = auth.can("ged.view"),
    canUpload = auth.can("ged.upload"),
    canArchive = auth.can("ged.archive"),
    refs = useDocumentReferences();
  const [page, setPage] = useState(1),
    [search, setSearch] = useState(""),
    [debounced, setDebounced] = useState(""),
    [categoryId, setCategoryId] = useState(""),
    [documentTypeId, setDocumentTypeId] = useState(""),
    [entityType, setEntityType] = useState<"" | DocumentEntityType>(""),
    [attachment, setAttachment] = useState<"" | "attached" | "standalone">(""),
    [archived, setArchived] = useState<"true" | "false" | "all">("false"),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [uploadOpen, setUploadOpen] = useState(false),
    [detail, setDetail] = useState<DocumentRecord | null>(null),
    [preview, setPreview] = useState<DocumentRecord | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(
    () => setPage(1),
    [
      debounced,
      categoryId,
      documentTypeId,
      entityType,
      attachment,
      archived,
      from,
      to,
    ],
  );
  const query = useDocumentsQuery({
      page,
      pageSize: PAGE_SIZE,
      search: debounced,
      categoryId,
      documentTypeId,
      entityType,
      attachment,
      archived,
      from,
      to,
    }),
    archive = useArchiveDocument(),
    restore = useRestoreDocument();
  if (!canRead) return null;
  const download = async (d: { id: string; fileName: string }) => {
    try {
      const blob = await apiDownload(`/documents/${d.id}/download`),
        url = URL.createObjectURL(blob),
        a = document.createElement("a");
      a.href = url;
      a.download = d.fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      toast({
        type: "error",
        title: "Téléchargement impossible",
        description: e instanceof Error ? e.message : "Erreur API",
      });
    }
  };
  const toggle = async (d: DocumentRecord) => {
    try {
      d.isArchived
        ? await restore.mutateAsync(d.id)
        : await archive.mutateAsync({
            id: d.id,
            reason: "Archivage depuis la GED",
          });
      toast({
        type: "success",
        title: d.isArchived ? "Document restauré" : "Document archivé",
      });
    } catch (e) {
      toast({
        type: "error",
        title: "Action impossible",
        description: e instanceof Error ? e.message : "Erreur API",
      });
    }
  };
  return (
    <div className="space-y-6">
      <PageHeader
        title="GED (Gestion Électronique des Documents)"
        subtitle="Documents centralisés, autonomes ou rattachés aux dossiers ERP."
        breadcrumbs={[
          { label: "Accueil", href: "/dashboard" },
          { label: "GED Documents" },
        ]}
        actions={
          canUpload ? (
            <Button
              size="sm"
              icon={<UploadCloud className="h-4 w-4" />}
              onClick={() => setUploadOpen(true)}
            >
              Déposer un document
            </Button>
          ) : undefined
        }
      />
      <div className="grid gap-2 rounded-xl border bg-white p-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Titre, référence, dossier…"
            className={`${field} pl-9`}
          />
        </label>
        <select
          className={field}
          value={categoryId}
          onChange={(e) => {
            setCategoryId(e.target.value);
            setDocumentTypeId("");
          }}
        >
          <option value="">Toutes les catégories</option>
          {refs.data?.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          className={field}
          value={documentTypeId}
          onChange={(e) => setDocumentTypeId(e.target.value)}
        >
          <option value="">Tous les types</option>
          {refs.data?.types
            .filter((t) => !categoryId || t.categoryId === categoryId)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
        </select>
        <select
          className={field}
          value={entityType}
          onChange={(e) => setEntityType(e.target.value as typeof entityType)}
        >
          <option value="">Tous les rattachements</option>
          {documentEntitiesForPermissions(auth.currentUser?.permissions).map(
            (x) => (
              <option key={x.value} value={x.value}>
                {x.label}
              </option>
            ),
          )}
        </select>
        <select
          className={field}
          value={attachment}
          onChange={(e) => setAttachment(e.target.value as typeof attachment)}
        >
          <option value="">Avec ou sans rattachement</option>
          <option value="attached">Avec rattachement</option>
          <option value="standalone">Sans rattachement</option>
        </select>
        <select
          className={field}
          value={archived}
          onChange={(e) => setArchived(e.target.value as typeof archived)}
        >
          <option value="false">Documents actifs</option>
          {canArchive && (
            <>
              <option value="true">Archivés</option>
              <option value="all">Tous</option>
            </>
          )}
        </select>
        <FrenchNativeDateField
          aria-label="Date début"
          className={field}
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <FrenchNativeDateField
          aria-label="Date fin"
          className={field}
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>
      {query.isError && (
        <p className="rounded bg-red-50 p-3 text-sm text-red-800">
          {query.error.message}
        </p>
      )}
      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-slate-50">
              <tr>
                {[
                  "Document",
                  "Catégorie / type",
                  "Rattachement",
                  "Agence",
                  "Auteur / date",
                  "Expiration",
                  "Actions",
                ].map((x) => (
                  <th key={x} className="p-3">
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {query.data?.items.map((d) => (
                <tr key={d.id}>
                  <td className="p-3">
                    <b>
                      <FileText className="mr-2 inline h-4 w-4 text-red-800" />
                      {d.title}
                    </b>
                    <div className="text-slate-400">
                      {d.fileName} · {size(d.fileSize)}
                    </div>
                  </td>
                  <td className="p-3">
                    {d.categoryName ?? "Historique"}
                    <div>{d.documentType}</div>
                  </td>
                  <td className="p-3">
                    {d.entityType ? (
                      <>
                        <b>{attachmentLabels[d.entityType]}</b>
                        <div>{d.entityLabel}</div>
                      </>
                    ) : (
                      "Aucun"
                    )}
                  </td>
                  <td className="p-3">{d.agencyName ?? "Partagé"}</td>
                  <td className="p-3">
                    {d.uploadedBy.name || "Système"}
                    <div>
                      {formatDate(d.createdAt)}
                    </div>
                  </td>
                  <td className="p-3">
                    <Badge
                      variant={
                        d.expirationStatus === "expired"
                          ? "danger"
                          : d.expirationStatus === "expiring"
                            ? "warning"
                            : "default"
                      }
                    >
                      {d.expirationStatus === "none"
                        ? "Sans expiration"
                        : d.expirationStatus === "expired"
                          ? "Expiré"
                          : d.expirationStatus === "expiring"
                            ? "Expire prochainement"
                            : "Valide"}
                    </Badge>
                  </td>
                  <td className="p-3">
                    <div className="flex gap-1">
                      <Button
                        size="xs"
                        variant="outline"
                        icon={<Eye className="h-3 w-3" />}
                        onClick={() => setPreview(d)}
                      >
                        Aperçu
                      </Button>
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => setDetail(d)}
                      >
                        Détails
                      </Button>
                      <Button
                        size="xs"
                        variant="outline"
                        icon={<Download className="h-3 w-3" />}
                        onClick={() => download(d)}
                      >
                        Télécharger
                      </Button>
                      {canArchive && (
                        <Button
                          size="xs"
                          variant="outline"
                          icon={
                            d.isArchived ? (
                              <RotateCcw className="h-3 w-3" />
                            ) : (
                              <Archive className="h-3 w-3" />
                            )
                          }
                          onClick={() => toggle(d)}
                        >
                          {d.isArchived ? "Restaurer" : "Archiver"}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!query.isLoading && !query.data?.items.length && (
                <tr>
                  <td colSpan={7} className="p-8 text-center">
                    Aucun document trouvé.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex justify-between border-t p-3 text-xs">
          <span>{query.data?.total ?? 0} document(s)</span>
          <div className="flex gap-2">
            <Button
              size="xs"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((x) => x - 1)}
            >
              Précédent
            </Button>
            <span>
              Page {page} / {query.data?.totalPages || 1}
            </span>
            <Button
              size="xs"
              variant="outline"
              disabled={page >= (query.data?.totalPages || 1)}
              onClick={() => setPage((x) => x + 1)}
            >
              Suivant
            </Button>
          </div>
        </div>
      </Card>
      <UploadModal open={uploadOpen} close={() => setUploadOpen(false)} />
      <Modal
        isOpen={Boolean(detail)}
        onClose={() => setDetail(null)}
        title="Métadonnées du document"
      >
        {detail && (
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <dt>Titre</dt>
            <dd>{detail.title}</dd>
            <dt>Catégorie</dt>
            <dd>{detail.categoryName ?? "Historique"}</dd>
            <dt>Type</dt>
            <dd>{detail.documentType}</dd>
            <dt>Référence</dt>
            <dd>{detail.reference ?? "—"}</dd>
            <dt>Date</dt>
            <dd>{detail.documentDate ? formatDate(detail.documentDate) : "—"}</dd>
            <dt>Description</dt>
            <dd>{detail.description ?? "—"}</dd>
            <dt>Rattachement</dt>
            <dd>{detail.entityType ? detail.entityLabel : "Aucun"}</dd>
            <dt>MIME</dt>
            <dd>{detail.mimeType}</dd>
            <dt>SHA-256</dt>
            <dd className="break-all">{detail.fileHash ?? "Historique"}</dd>
          </dl>
        )}
      </Modal>
      <DocumentPreview
        document={preview}
        onClose={() => setPreview(null)}
        onDownload={download}
      />
    </div>
  );
};
export function UploadModal({
  open,
  close,
  initialEntity,
  onSuccess,
}: {
  open: boolean;
  close: () => void;
  initialEntity?: DocumentEntityResult;
  onSuccess?: () => void;
}) {
  const toast = useUiStore((s) => s.addToast),
    refs = useDocumentReferences(),
    mutate = useUploadDocument(),
    permissions = useAuthStore((s) => s.currentUser?.permissions),
    entities = documentEntitiesForPermissions(permissions),
    [file, setFile] = useState<File | null>(null),
    [title, setTitle] = useState(""),
    [categoryId, setCategoryId] = useState(""),
    [typeId, setTypeId] = useState(""),
    [attachment, setAttachment] = useState<"" | DocumentEntityType>(
      initialEntity?.entityType ?? "",
    ),
    [search, setSearch] = useState(""),
    [debounced, setDebounced] = useState(""),
    [selected, setSelected] = useState<DocumentEntityResult | null>(
      initialEntity ?? null,
    ),
    [reference, setReference] = useState(""),
    [documentDate, setDocumentDate] = useState(""),
    [expiresAt, setExpiresAt] = useState(""),
    [description, setDescription] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => {
    if (initialEntity && attachment === initialEntity.entityType) {
      setSelected(initialEntity);
      return;
    }
    setSelected(null);
    setSearch("");
    setDebounced("");
  }, [attachment, initialEntity?.entityType, initialEntity?.entityId]);
  const results = useDocumentEntitySearch(
      (attachment || "vehicle") as DocumentEntityType,
      debounced,
    ),
    types = refs.data?.types.filter((t) => t.categoryId === categoryId) ?? [],
    missing = [
      !file && "fichier",
      !title.trim() && "titre",
      !categoryId && "catégorie",
      !typeId && "type",
      attachment && !selected && "dossier rattaché",
    ].filter(Boolean),
    submit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (missing.length || mutate.isPending) return;
      const body = new FormData();
      body.append("file", file!);
      body.append("title", title.trim());
      body.append("categoryId", categoryId);
      body.append("documentTypeId", typeId);
      if (reference) body.append("reference", reference);
      if (documentDate) body.append("documentDate", documentDate);
      if (expiresAt) body.append("expiresAt", expiresAt);
      if (description) body.append("description", description);
      if (attachment && selected) {
        body.append("entityType", attachment);
        body.append("entityId", selected.entityId);
      }
      try {
        await mutate.mutateAsync(body);
        toast({ type: "success", title: "Document enregistré" });
        setFile(null);
        setTitle("");
        setCategoryId("");
        setTypeId("");
        if (!initialEntity) {
          setAttachment("");
          setSelected(null);
        }
        setSearch("");
        setReference("");
        setDocumentDate("");
        setExpiresAt("");
        setDescription("");
        onSuccess?.();
        close();
      } catch (error) {
        toast({
          type: "error",
          title: "Dépôt impossible",
          description: error instanceof Error ? error.message : "Erreur API",
        });
      }
    };
  return (
    <Modal isOpen={open} onClose={close} title="Déposer un document">
      <form onSubmit={submit} className="space-y-3">
        <DocumentFileDropField
          file={file}
          onChange={setFile}
          disabled={mutate.isPending}
        />
        <label className="block text-xs font-semibold">
          Titre *
          <input
            className={`${field} mt-1`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs font-semibold">
            Catégorie *
            <select
              className={`${field} mt-1`}
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setTypeId("");
              }}
            >
              <option value="">Sélectionner</option>
              {refs.data?.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold">
            Type de document *
            <select
              className={`${field} mt-1`}
              value={typeId}
              onChange={(e) => setTypeId(e.target.value)}
            >
              <option value="">Sélectionner</option>
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold">
            Référence
            <input
              className={`${field} mt-1`}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </label>
          <label className="text-xs font-semibold">
            Date du document
            <FrenchNativeDateField
              className={`${field} mt-1`}
              value={documentDate}
              onChange={(e) => setDocumentDate(e.target.value)}
            />
          </label>
          <label className="text-xs font-semibold">
            Date d’expiration
            <FrenchNativeDateField
              className={`${field} mt-1`}
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
            />
          </label>
          {initialEntity ? (
            <div className="text-xs font-semibold">
              Rattachement
              <div className={`${field} mt-1 bg-slate-50`}>
                {initialEntity.label}
              </div>
            </div>
          ) : (
            <label className="text-xs font-semibold">
              Rattachement
              <select
                className={`${field} mt-1`}
                value={attachment}
                onChange={(e) =>
                  setAttachment(e.target.value as typeof attachment)
                }
              >
                <option value="">Aucun</option>
                {entities.map((x) => (
                  <option key={x.value} value={x.value}>
                    {x.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {attachment && !initialEntity && (
          <>
            <label className="block text-xs font-semibold">
              Rechercher le dossier *
              <input
                className={`${field} mt-1`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Saisir au moins 2 caractères"
              />
            </label>
            {results.data && (
              <div className="max-h-36 overflow-auto rounded border">
                {results.data.map((x) => (
                  <button
                    type="button"
                    key={x.entityId}
                    className={`block w-full border-b p-2 text-left text-xs ${selected?.entityId === x.entityId ? "bg-red-50" : ""}`}
                    onClick={() => setSelected(x)}
                  >
                    {x.label}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        <label className="block text-xs font-semibold">
          Description / commentaire
          <textarea
            className={`${field} mt-1`}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        {missing.length > 0 && (
          <p className="text-xs text-amber-700">
            À renseigner : {missing.join(", ")}.
          </p>
        )}
        <div className="flex justify-end gap-2 border-t pt-3">
          <Button type="button" variant="outline" onClick={close}>
            Annuler
          </Button>
          <Button
            type="submit"
            loading={mutate.isPending}
            disabled={missing.length > 0 || mutate.isPending}
          >
            Enregistrer le document
          </Button>
        </div>
      </form>
    </Modal>
  );
}
