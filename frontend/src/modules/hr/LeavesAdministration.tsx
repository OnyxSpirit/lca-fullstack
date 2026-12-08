import { formatDate } from '../../lib/utils';
import { FrenchNativeDateField } from '../../components/common/FrenchNativeDateField';
import { useMemo, useState } from "react";
import { useLeaveTypesQuery, useLeavesQuery } from "../../api/hrHooks";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ServerPagination } from "../../components/common/ServerPagination";
const field = "rounded-md border border-slate-300 bg-white px-3 py-2 text-xs";
const statusLabels: Record<string, string> = { DRAFT: 'Brouillon', PENDING: 'En attente', APPROVED: 'Approuvée', REJECTED: 'Refusée', CANCELLED: 'Annulée' };
const dateLabel = (value: string) =>
  formatDate(value);
export function LeavesAdministration({
  agencies,
}: {
  agencies: { id: string; name: string }[];
}) {
  const [page, setPage] = useState(1),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState(""),
    [type, setType] = useState(""),
    [agency, setAgency] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [pageSize, setPageSize] = useState(10),
    filters = useMemo(
      () => ({
        page,
        pageSize,
        search,
        status,
        leaveTypeId: type,
        agencyId: agency,
        from,
        to,
      }),
      [page, search, status, type, agency, from, to],
    ),
    leaves = useLeavesQuery(filters, true),
    types = useLeaveTypesQuery(undefined, true);
  const change = (setter: (value: string) => void) => (value: string) => {
    setPage(1);
    setter(value);
  };
  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-end gap-3">
        <label className="text-xs">
          Employé / matricule
          <input
            className={`${field} block`}
            value={search}
            onChange={(e) => change(setSearch)(e.target.value)}
          />
        </label>
        <label className="text-xs">
          Statut
          <select
            className={`${field} block`}
            value={status}
            onChange={(e) => change(setStatus)(e.target.value)}
          >
            <option value="">Tous</option>
            <option value="DRAFT">Brouillon</option>
            <option value="PENDING">En attente</option>
            <option value="APPROVED">Approuvée</option>
            <option value="REJECTED">Refusée</option>
            <option value="CANCELLED">Annulée</option>
          </select>
        </label>
        <label className="text-xs">
          Type
          <select
            className={`${field} block`}
            value={type}
            onChange={(e) => change(setType)(e.target.value)}
          >
            <option value="">Tous</option>
            {types.data?.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
                {!item.is_active ? " (inactif)" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs">
          Agence
          <select
            className={`${field} block`}
            value={agency}
            onChange={(e) => change(setAgency)(e.target.value)}
          >
            <option value="">Toutes</option>
            {agencies.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs">
          Du
          <FrenchNativeDateField
            className={`${field} block`}
            value={from}
            onChange={(e) => change(setFrom)(e.target.value)}
          />
        </label>
        <label className="text-xs">
          Au
          <FrenchNativeDateField
            className={`${field} block`}
            value={to}
            onChange={(e) => change(setTo)(e.target.value)}
          />
        </label>
      </Card>
      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-slate-50 text-slate-500">
              <tr>
                <th className="p-4">Employé</th>
                <th className="p-4">Type</th>
                <th className="p-4">Période</th>
                <th className="p-4">Origine</th>
                <th className="p-4">Statut</th>
              </tr>
            </thead>
            <tbody>
              {leaves.data?.items.map((leave) => (
                <tr key={leave.id} className="border-b last:border-0">
                  <td className="p-4">
                    <strong>
                      {leave.first_name} {leave.last_name}
                    </strong>
                    <br />
                    <span className="font-mono text-slate-500">
                      {leave.employee_number}
                    </span>
                  </td>
                  <td className="p-4">
                    {leave.type_label_snapshot}
                    {!leave.type_is_active ? (
                      <small className="block text-slate-500">
                        Type inactif historique
                      </small>
                    ) : null}
                  </td>
                  <td className="p-4">
                    {dateLabel(leave.start_date)} → {dateLabel(leave.end_date)}
                    <small className="block text-slate-500">
                      {leave.calendar_days} jour
                      {leave.calendar_days > 1 ? "s" : ""} calendaires
                    </small>
                  </td>
                  <td className="p-4">
                    {leave.origin === "EMPLOYEE_REQUEST" ? "Employé" : "RH"}
                  </td>
                  <td className="p-4">
                    <Badge
                      variant={
                        leave.status === "APPROVED"
                          ? "success"
                          : leave.status === "PENDING"
                            ? "warning"
                            : "default"
                      }
                    >
                      {statusLabels[leave.status] ?? 'Statut non reconnu'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {leaves.isSuccess && !leaves.data?.items.length && (
          <p className="p-6 text-center text-xs text-slate-500">
            Aucune absence pour ces filtres.
          </p>
        )}
      </Card>
      <ServerPagination page={page} pageSize={pageSize} total={leaves.data?.total??0} loading={leaves.isFetching} label="demande(s)" onPageChange={setPage} onPageSizeChange={size=>{setPageSize(size);setPage(1)}}/>
      <p className="text-xs text-slate-500">
        Les justificatifs sensibles et les motifs ne sont pas exposés dans cette
        liste générale.
      </p>
    </div>
  );
}
