import { FrenchNativeDateField } from '../../components/common/FrenchNativeDateField';
import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  activityParams,
  useActivityDetailQuery,
  useActivityOptionsQuery,
  useActivityQuery,
  type ActivityItem,
} from "../../api/activityHooks";
import { PageHeader } from "../../components/common/PageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Modal } from "../../components/ui/Modal";
import { printAuthenticatedPdf } from "../../services/pdfActions";
import { useUiStore } from "../../stores/uiStore";
import { formatActivityDate } from "./activityDate";
import { ServerPagination } from "../../components/common/ServerPagination";

const input =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs";
const label: Record<string, string> = {
  CREATE: "Création",
  UPDATE: "Modification",
  STATUS: "Statut / affectation",
  APPROVE: "Approbation",
  REJECT: "Refus",
  CANCEL: "Annulation",
  PAYMENT: "Encaissement",
  REFUND: "Remboursement",
  DOCUMENT: "Document",
  SECURITY: "Sécurité",
  OTHER: "Autre",
};
const contextLabel = (item: ActivityItem) =>
  item.context.mode === "GLOBAL"
    ? "Administration globale"
    : item.context.agencyName && item.context.concessionName
      ? `Agence : ${item.context.agencyName} · Concession : ${item.context.concessionName}`
      : item.context.agencyName
        ? `Agence : ${item.context.agencyName} · Aucune concession spécifique`
        : item.context.concessionName
          ? `Concession : ${item.context.concessionName} · Aucune agence spécifique`
          : "Contexte territorial non enregistré";
export const ActivityPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams(),
    [page, setPage] = useState(1),
    [pageSize, setPageSize] = useState(10),
    [selected, setSelected] = useState<ActivityItem | null>(null),
    [search, setSearch] = useState(searchParams.get("search") ?? ""),
    toast = useUiStore((s) => s.addToast);
  const filters = {
    page,
    pageSize,
    userId: searchParams.get("userId") ?? "",
    agencyId: searchParams.get("agencyId") ?? "",
    concessionId: searchParams.get("concessionId") ?? "",
    module: searchParams.get("module") ?? "",
    action: searchParams.get("action") ?? "",
    category: searchParams.get("category") ?? "",
    contextMode: searchParams.get("contextMode") ?? "",
    from: searchParams.get("from") ?? "",
    to: searchParams.get("to") ?? "",
    search: searchParams.get("search") ?? "",
  };
  const options = useActivityOptionsQuery(),
    activity = useActivityQuery(filters);
  const timeZone =
    activity.data?.timeZone ?? options.data?.timeZone ?? "Africa/Brazzaville";
  const detail = useActivityDetailQuery(selected?.id);
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    value ? next.set(key, value) : next.delete(key);
    setSearchParams(next);
    setPage(1);
  };
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (search !== filters.search) update("search", search);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [search, filters.search]);
  useEffect(() => {
    setSearch(filters.search);
  }, [filters.search]);
  const reset = () => {
    setSearch("");
    setSearchParams({});
    setPage(1);
  };
  const print = async (path: string) => {
    try {
      await printAuthenticatedPdf(path);
    } catch (error) {
      toast({
        type: "error",
        title: "Impression impossible",
        description: error instanceof Error ? error.message : "Erreur PDF",
      });
    }
  };
  const reportPath = `/activity/print/pdf?${activityParams({ ...filters, page: undefined, pageSize: undefined })}`;
  return (
    <div
      className="space-y-6"
      data-details-restricted={detail.data?.detailsRestricted}
    >
      <PageHeader
        title="Activité utilisateurs"
        subtitle="Journal opérationnel des actions métier significatives, dans votre périmètre d’accès."
        breadcrumbs={[
          { label: "Accueil", href: "/dashboard" },
          { label: "Système" },
          { label: "Activité" },
        ]}
        actions={
          <Button variant="outline" onClick={() => void print(reportPath)}>
            Imprimer les activités filtrées
          </Button>
        }
      />
      <Card>
        <div className="grid gap-3 md:grid-cols-4">
          <input
            className={input}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Action, module, ressource, acteur…"
          />
          <select
            className={input}
            value={filters.userId}
            onChange={(e) => update("userId", e.target.value)}
          >
            <option value="">Tous les utilisateurs</option>
            {options.data?.users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
                {user.isActive ? "" : " (inactif)"}
              </option>
            ))}
          </select>
          <select
            className={input}
            value={filters.module}
            onChange={(e) => update("module", e.target.value)}
          >
            <option value="">Tous les modules</option>
            {options.data?.modules.map((module) => (
              <option key={module.code} value={module.code}>
                {module.label}
              </option>
            ))}
          </select>
          <select
            className={input}
            value={filters.action}
            onChange={(e) => update("action", e.target.value)}
          >
            <option value="">Toutes les actions</option>
            {options.data?.actions.map((action) => (
              <option key={action.code} value={action.code}>
                {action.label}
              </option>
            ))}
          </select>
          <select
            className={input}
            value={filters.category}
            onChange={(e) => update("category", e.target.value)}
          >
            <option value="">Toutes les opérations</option>
            {options.data?.categories.map((category) => (
              <option key={category} value={category}>
                {label[category] ?? category}
              </option>
            ))}
          </select>
          <select
            className={input}
            value={filters.contextMode}
            onChange={(e) => update("contextMode", e.target.value)}
          >
            <option value="">Tout mon périmètre</option>
            <option value="LEGACY">Historique sans classification</option>
            <option value="GLOBAL">Administration globale</option>
            <option value="RESOURCE">Contexte de la ressource</option>
            <option value="EXPLICIT">Contexte explicite</option>
            <option value="UNKNOWN">Contexte inconnu</option>
          </select>
          <select
            className={input}
            value={filters.agencyId}
            onChange={(e) => {
              const next = new URLSearchParams(searchParams);
              e.target.value
                ? next.set("agencyId", e.target.value)
                : next.delete("agencyId");
              const selected = options.data?.concessions.find(
                (x) => x.id === filters.concessionId,
              );
              if (selected?.agencyId && selected.agencyId !== e.target.value)
                next.delete("concessionId");
              setSearchParams(next);
              setPage(1);
            }}
          >
            <option value="">Toutes les agences autorisées</option>
            {options.data?.agencies.map((agency) => (
              <option key={agency.id} value={agency.id}>
                {agency.name}
              </option>
            ))}
          </select>
          <select
            className={input}
            value={filters.concessionId}
            onChange={(e) => update("concessionId", e.target.value)}
          >
            <option value="">Toutes les concessions autorisées</option>
            {options.data?.concessions
              .filter(
                (concession) =>
                  !filters.agencyId ||
                  !concession.agencyId ||
                  concession.agencyId === filters.agencyId,
              )
              .map((concession) => (
                <option
                  key={`${concession.id}-${concession.agencyId}`}
                  value={concession.id}
                >
                  {concession.name}
                </option>
              ))}
          </select>
          <FrenchNativeDateField
            aria-label="Date de début"
            className={input}
            value={filters.from}
            max={filters.to || undefined}
            onChange={(e) => update("from", e.target.value)}
          />
          <FrenchNativeDateField
            aria-label="Date de fin"
            className={input}
            value={filters.to}
            min={filters.from || undefined}
            onChange={(e) => update("to", e.target.value)}
          />
          <Button variant="outline" onClick={reset}>
            Réinitialiser
          </Button>
        </div>
      </Card>
      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-slate-50 text-slate-500">
              <tr>
                <th className="p-4">Date</th>
                <th className="p-4">Acteur</th>
                <th className="p-4">Action</th>
                <th className="p-4">Ressource</th>
                <th className="p-4">Contexte</th>
                <th className="p-4 text-right">Détail</th>
              </tr>
            </thead>
            <tbody>
              {activity.data?.rows.map((item) => (
                <tr key={item.id} className="border-b last:border-0">
                  <td className="p-4 whitespace-nowrap">
                    {formatActivityDate(item.createdAt, timeZone)}
                  </td>
                  <td className="p-4">
                    <div className="font-semibold">{item.actor.name}</div>
                    {!item.actor.isActive && (
                      <span className="text-slate-500">Compte inactif</span>
                    )}
                  </td>
                  <td className="p-4">
                    <Badge>{label[item.category] ?? item.category}</Badge>
                    <div className="mt-1 text-slate-500">
                      {item.presentation.title}
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="font-semibold">
                      {item.presentation.moduleLabel}
                    </div>
                  </td>
                  <td className="p-4">{contextLabel(item)}</td>
                  <td className="p-4 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelected(item)}
                    >
                      Voir
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {activity.isLoading && (
            <p className="p-5 text-sm text-slate-500">Chargement…</p>
          )}
          {activity.error && (
            <div className="flex items-center justify-between gap-3 p-5 text-sm text-red-700">
              <span>{activity.error.message}</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void activity.refetch()}
              >
                Réessayer
              </Button>
            </div>
          )}
          {activity.data && !activity.data.rows.length && (
            <p className="p-8 text-center text-sm text-slate-500">
              Aucune activité ne correspond aux filtres.
            </p>
          )}
        </div>
        <ServerPagination
          page={page}
          pageSize={pageSize}
          total={activity.data?.pagination.total ?? 0}
          totalPages={activity.data?.pagination.totalPages}
          loading={activity.isFetching}
          label="événement(s)"
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      </Card>
      <Modal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={detail.data?.presentation.title ?? "Détail de l’événement"}
        maxWidth="xl"
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="flex justify-between gap-3">
              <strong>
                {detail.data?.presentation.operationLabel ??
                  label[selected.category]}{" "}
                ·{" "}
                {detail.data?.presentation.moduleLabel ??
                  selected.presentation.moduleLabel}
              </strong>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void print(`/activity/${selected.id}/print/pdf`)}
              >
                Imprimer cette activité
              </Button>
            </div>
            <div className="text-slate-500">
              {selected.actor.name} —{" "}
              {formatActivityDate(selected.createdAt, timeZone)} —{" "}
              {contextLabel(detail.data ?? selected)}
            </div>
            {detail.isLoading ? (
              <p>Chargement du détail…</p>
            ) : detail.error ? (
              <div className="flex items-center justify-between rounded-md bg-red-50 p-4 text-red-800">
                <span>{detail.error.message}</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void detail.refetch()}
                >
                  Réessayer
                </Button>
              </div>
            ) : (
              detail.data?.presentation.sections.map((section) => (
                <section key={section.title}>
                  <h4 className="mb-2 font-bold">{section.title}</h4>
                  <dl className="grid gap-2 md:grid-cols-2">
                    {section.fields.map((field) => (
                      <div
                        key={`${field.label}-${field.value}`}
                        className="rounded-md bg-slate-50 p-3"
                      >
                        <dt className="text-xs text-slate-500">
                          {field.label}
                        </dt>
                        <dd className="font-medium">{field.value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))
            )}
            {detail.data?.presentation.changes.length ? (
              <section>
                <h4 className="mb-2 font-bold">Modifications</h4>
                {detail.data.presentation.changes.map((change) => (
                  <div
                    key={change.label}
                    className="mb-2 rounded-md border p-3"
                  >
                    <strong>{change.label}</strong>
                    <div className="text-slate-500">
                      {change.before} → {change.after}
                    </div>
                  </div>
                ))}
              </section>
            ) : null}
          </div>
        )}
      </Modal>
    </div>
  );
};
