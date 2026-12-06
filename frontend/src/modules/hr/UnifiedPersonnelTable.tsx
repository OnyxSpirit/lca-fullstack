import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { apiRequest } from "../../services/apiClient";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { useAuthStore } from "../../stores/authStore";
import type { Agency } from "../../types";
import { ServerPagination } from "../../components/common/ServerPagination";
import { PersonnelStatusBadge } from "./PersonnelStatusBadge";
type Item = {
  identityId: string;
  identityType: "INDIVIDUAL" | "COMPANY";
  displayName: string;
  email: string | null;
  phone: string | null;
  category: "EMPLOYEE" | "PROVIDER" | "BOTH";
  employee: null | {
    id: string;
    employeeNumber: string;
    positionTitle: string | null;
    status: string;
    agencyName: string | null;
  };
  provider: null | {
    id: string;
    providerCode: string;
    serviceNature: string;
    status: string;
    agencyNames: string;
  };
};
type Response = {
  items: Item[];
  total: number;
  page: number;
  pageSize: number;
};
const field = "rounded-md border border-slate-300 bg-white px-3 py-2 text-xs";
export function UnifiedPersonnelTable({
  agencies,
  onEmployee,
  onProvider,
  onCreateEmployee,
  onCreateProvider,
}: {
  agencies: Agency[];
  onEmployee: (id: string, edit: boolean) => void;
  onProvider: (id: string, edit: boolean) => void;
  onCreateEmployee: () => void;
  onCreateProvider: () => void;
}) {
  const can = useAuthStore((s) => s.can),
    [search, setSearch] = useState(""),
    [category, setCategory] = useState("all"),
    [agencyId, setAgencyId] = useState(""),
    [status, setStatus] = useState(""),
    [page, setPage] = useState(1),
    [pageSize, setPageSize] = useState(10);
  const data = useQuery({
      queryKey: [
        "hr",
        "personnel",
        { search, category, agencyId, status, page, pageSize },
      ],
      queryFn: () =>
        apiRequest<Response>(
          `/hr/personnel?${new URLSearchParams({ search, category, agencyId, status, page: String(page), pageSize: String(pageSize) })}`,
        ),
    });
  const filter = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Card className="flex-1">
          <div className="grid gap-2 md:grid-cols-4">
            <input
              className={field}
              value={search}
              onChange={(e) => filter(setSearch)(e.target.value)}
              placeholder="Rechercher une personne, société ou code"
            />
            <select
              className={field}
              value={category}
              onChange={(e) => filter(setCategory)(e.target.value)}
            >
              <option value="all">Toutes les catégories</option>
              {can("hr.employees.view") && (
                <option value="employees">Salariés</option>
              )}
              {can("hr.providers.view") && (
                <option value="providers">Prestataires</option>
              )}
            </select>
            <select
              className={field}
              value={agencyId}
              onChange={(e) => filter(setAgencyId)(e.target.value)}
            >
              <option value="">Toutes les agences autorisées</option>
              {agencies
                .filter((a) => a.isActive)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </select>
            <select
              className={field}
              value={status}
              onChange={(e) => filter(setStatus)(e.target.value)}
            >
              <option value="">Tous les statuts</option>
              <option value="active">Actifs</option>
              {can("hr.employees.view") && (
                <>
                  <option value="inactive">Salariés inactifs</option>
                  <option value="departed">Salariés sortis</option>
                </>
              )}
              {can("hr.providers.view") && (
                <option value="suspended">Prestataires suspendus</option>
              )}
            </select>
          </div>
        </Card>
        <div className="flex gap-2">
          {can("hr.providers.manage") && (
            <Button
              size="sm"
              variant="outline"
              icon={<Plus className="h-4 w-4" />}
              onClick={onCreateProvider}
            >
              Nouveau prestataire
            </Button>
          )}
          {can("hr.employees.manage") && (
            <Button
              size="sm"
              icon={<Plus className="h-4 w-4" />}
              onClick={onCreateEmployee}
            >
              Nouvel employé
            </Button>
          )}
        </div>
      </div>
      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-slate-50 text-slate-500">
              <tr>
                <th className="p-4">Personnel</th>
                <th className="p-4">Catégorie</th>
                <th className="p-4">Référence</th>
                <th className="p-4">Fonction / services</th>
                <th className="p-4">Agence(s)</th>
                <th className="p-4">Statut</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.data?.items.map((x) => (
                <tr key={x.identityId} className="border-b last:border-0">
                  <td className="p-4">
                    <b>{x.displayName}</b>
                    <div className="text-slate-500">
                      {x.email ?? x.phone ?? "Sans coordonnées"}
                    </div>
                  </td>
                  <td className="p-4">
                    <Badge
                      variant={
                        x.category === "BOTH"
                          ? "warning"
                          : x.category === "PROVIDER"
                            ? "default"
                            : "success"
                      }
                    >
                      {x.category === "BOTH"
                        ? "Salarié et prestataire"
                        : x.category === "PROVIDER"
                          ? "Prestataire"
                          : "Salarié"}
                    </Badge>
                  </td>
                  <td className="p-4 font-mono">
                    {[x.employee?.employeeNumber, x.provider?.providerCode]
                      .filter(Boolean)
                      .join(" · ")}
                  </td>
                  <td className="p-4">
                    {[x.employee?.positionTitle, x.provider?.serviceNature]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </td>
                  <td className="p-4">
                    {[x.employee?.agencyName, x.provider?.agencyNames]
                      .filter(Boolean)
                      .join(" · ") || "Structure centrale"}
                  </td>
                  <td className="p-4">
                    <div className="flex flex-wrap gap-1">
                      {x.employee && <PersonnelStatusBadge status={x.employee.status} />}
                      {x.provider && <PersonnelStatusBadge status={x.provider.status} />}
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="flex justify-end gap-2">
                      {x.employee && can("hr.employees.view") && (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => onEmployee(x.employee!.id, false)}
                        >
                          Fiche salarié
                        </Button>
                      )}
                      {x.employee && can("hr.employees.manage") && (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => onEmployee(x.employee!.id, true)}
                        >
                          Modifier salarié
                        </Button>
                      )}
                      {x.provider && can("hr.providers.view") && (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => onProvider(x.provider!.id, false)}
                        >
                          Fiche prestataire
                        </Button>
                      )}
                      {x.provider && can("hr.providers.manage") && (
                        <Button size="xs" variant="outline" onClick={() => onProvider(x.provider!.id, true)}>
                          Modifier prestataire
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {data.isSuccess && !data.data.items.length && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">
                    Aucun personnel ne correspond aux filtres.
                  </td>
                </tr>
              )}
              {data.isLoading && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">
                    Chargement du personnel…
                  </td>
                </tr>
              )}
              {data.isError && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-red-700">
                    Chargement du personnel impossible.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <ServerPagination page={page} pageSize={pageSize} total={data.data?.total??0} loading={data.isFetching} label="identité(s)" onPageChange={setPage} onPageSizeChange={size=>{setPageSize(size);setPage(1)}}/>
      </Card>
    </div>
  );
}
