import { useMemo, useState } from "react";
import { Box, Modal } from "@mui/material";
import { ListFilter, X } from "lucide-react";
import { modalSlotProps, modalSx } from "@/components/shared/modal-style";
import { useQuery } from "@tanstack/react-query";
import { ColumnDef } from "@tanstack/react-table";
import { toast } from "react-toastify";
import { Container } from "../components/shared/container";
import { DataTable } from "../components/shared/data-table";
import { Tabs } from "@/components/shared/tabs";
import Button from "../components/shared/button";
import { StatCard, StatGrid } from "@/components/shared/stat-card";
import { SESSION_STORAGE_KEY } from "@/constants";
import { GET_PAYROLL_PLANS } from "@/constants/query-keys";
import { PayrollPlansService } from "@/services/payroll-plans-service";
import { PayrollPlanRow, PayrollStage, PayrollView } from "@/types/payroll-plan-type";
import { exportToExcel } from "@/utils/exportAsExcel";

const TABS: { label: string; value: PayrollView }[] = [
  { label: "Waiting for ₦50,000", value: "PENDING" },
  { label: "All plans needing money", value: "ALL" },
];

const MEANING: Record<PayrollView, string> = {
  PENDING:
    "Requests that have not yet received the activation amount (₦50,000; for a purchase, its initial payment). The BankOne account is opened and the plan booked when a plan gets there.",
  ALL: "Every public-sector plan that still needs money: pending requests, and active plans that are still being paid in.",
};

const STATUS_LABEL: Record<string, string> = {
  PENDING_FUNDING: "Pending",
  PENDING: "Pending",
  FUNDING_GL: "Activating",
  GL_CREDITED: "Activating",
  ACTIVE: "Active",
};

/** This month's salary-deduction stage. A plan is awaiting uploads until it is exported; a new month starts every plan again as awaiting uploads. */
const STAGE_LABEL: Record<PayrollStage, string> = {
  AWAITING_UPLOADS: "Awaiting uploads",
  SENT_FOR_UPLOAD: "Sent for upload",
};
const STAGE_CHIP: Record<PayrollStage, string> = {
  AWAITING_UPLOADS: "v-chip v-chip-warn",
  SENT_FOR_UPLOAD: "v-chip v-chip-brand",
};
const STAGES = Object.keys(STAGE_LABEL) as PayrollStage[];

type Filter = { stage: PayrollStage | ""; from: string; to: string };
const NO_FILTER: Filter = { stage: "", from: "", to: "" };

/** Pick a stage and/or a request-date range; nothing changes until "Yes, filter". Mounted only while open, so it starts from the current filter. */
const FilterDialog = ({ open, value, onApply, onClose }: { open: boolean; value: Filter; onApply: (f: Filter) => void; onClose: () => void }) => {
  const [draft, setDraft] = useState<Filter>(value);
  const field =
    "w-full rounded-lg border border-line-hi bg-field px-3 py-2.5 text-sm text-fg focus:outline-none focus:ring-2 focus:ring-brand/30";
  const badRange = !!draft.from && !!draft.to && draft.from > draft.to;
  return (
    <Modal open={open} onClose={onClose} slotProps={modalSlotProps}>
      <Box sx={modalSx(420)}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-panel-hi text-fg2">
              <ListFilter size={20} />
            </span>
            <h2 className="font-display text-lg font-semibold">Filter Salary Invest</h2>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1 text-fg3 hover:bg-panel-hi hover:text-fg">
            <X size={18} />
          </button>
        </div>
        <div className="mt-5 space-y-3">
          <label className="block text-xs text-fg2">
            Stage
            <select
              value={draft.stage}
              onChange={(e) => setDraft({ ...draft, stage: e.target.value as PayrollStage | "" })}
              className={`${field} mt-1`}
            >
              <option value="">All stages</option>
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {STAGE_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-fg2">
            From (date requested)
            <input type="date" value={draft.from} max={draft.to || undefined} onChange={(e) => setDraft({ ...draft, from: e.target.value })} className={`${field} mt-1`} />
          </label>
          <label className="block text-xs text-fg2">
            To
            <input type="date" value={draft.to} min={draft.from || undefined} onChange={(e) => setDraft({ ...draft, to: e.target.value })} className={`${field} mt-1`} />
          </label>
          {badRange && <p className="text-xs text-danger">The From date must be on or before the To date.</p>}
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button type="button" className="v-btn v-btn-ghost justify-center" onClick={onClose}>
            No, cancel
          </button>
          <button type="button" className="v-btn v-btn-primary justify-center" disabled={badRange} onClick={() => onApply(draft)}>
            Yes, filter
          </button>
        </div>
      </Box>
    </Modal>
  );
};
const selectClass =
  "border border-gray-300 bg-white text-gray-900 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2EBF]";

const rowKey = (r: PayrollPlanRow) => `${r.savingsType}:${r.planId}`;
const tenorText = (months: number | null | undefined) => (months == null ? "-" : `${months} month${months === 1 ? "" : "s"}`);
const stageOf = (r: PayrollPlanRow): PayrollStage => r.stage ?? "AWAITING_UPLOADS";

const naira = (n: number | null | undefined) => (n == null ? "-" : `₦${Number(n).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`);

/** The names the credit-entry upload is filled in with (it also accepts the stored codes). */
const INVESTMENT_TYPE_NAME: Record<string, string> = { SAVE_SMALL_SMALL: "SMALLVEST", TARGET_SAVINGS: "TARGET_LOCK" };

const PayrollPlans = () => {
  const token = sessionStorage.getItem(SESSION_STORAGE_KEY) ?? "";
  const service = useMemo(() => new PayrollPlansService(token), [token]);
  const [view, setView] = useState<PayrollView>("PENDING");
  const [search, setSearch] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [filter, setFilter] = useState<Filter>(NO_FILTER);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterCount = (filter.stage ? 1 : 0) + (filter.from || filter.to ? 1 : 0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  const list = useQuery({
    queryKey: [GET_PAYROLL_PLANS, view],
    queryFn: async () => (await service.list(view))?.data ?? [],
    enabled: !!token,
    refetchOnWindowFocus: false,
  });

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const all = (list.data ?? []).filter((r) => {
      if (filter.stage && stageOf(r) !== filter.stage) return false;
      const day = r.createdOn ?? "";
      if (filter.from && (!day || day < filter.from)) return false;
      if (filter.to && (!day || day > filter.to)) return false;
      return true;
    });
    if (!term) return all;
    return all.filter((r) =>
      [r.customerName, r.bvn, r.staffId, r.ippisNo, r.planName, r.product].some((v) => (v ?? "").toLowerCase().includes(term)),
    );
  }, [list.data, search, filter]);

  // only rows still shown count as selected, so a filter change never acts on rows the admin cannot see
  const selectedRows = rows.filter((r) => selected.has(rowKey(r)));
  const allSelected = rows.length > 0 && selectedRows.length === rows.length;
  const toggle = (r: PayrollPlanRow) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(rowKey(r))) next.delete(rowKey(r));
      else next.add(rowKey(r));
      return next;
    });
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(rows.map(rowKey)));

  const changeStage = async (targets: PayrollPlanRow[], stage: PayrollStage) => {
    if (!targets.length) return false;
    setSaving(true);
    try {
      await service.setStage(targets.map((r) => ({ planId: r.planId, savingsType: r.savingsType })), stage);
      await list.refetch();
      return true;
    } catch (err) {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(message ?? "Could not update the stage");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const bulkStage = async (stage: PayrollStage) => {
    if (await changeStage(selectedRows, stage)) {
      toast.success(`${selectedRows.length} plan${selectedRows.length === 1 ? "" : "s"} set to ${STAGE_LABEL[stage]}`);
      setSelected(new Set());
    }
  };

  const toDeduct = rows.reduce((sum, r) => sum + (r.expected ?? 0), 0);
  const customers = new Set(rows.map((r) => r.bvn ?? r.planId)).size;

  /**
   * The credit-entry upload's own layout, so the finance team can fill in what was actually deducted and upload it after payroll. The upload reads
   * the first five columns only, so Staff Number and Tenor come after them. The selected rows are exported, or every row shown when none is selected,
   * and each exported plan is marked "Sent for upload".
   */
  const download = async () => {
    const exported = selectedRows.length ? selectedRows : rows;
    if (!exported.length) {
      toast.error("There is nothing to export");
      return;
    }
    exportToExcel<PayrollPlanRow>({
      data: exported,
      fileName: `expected-contributions-${new Date().toISOString().slice(0, 10)}.xlsx`,
      sheetName: "Credit entries",
      columns: [
        { header: "Name", key: "customerName" },
        { header: "Unique Id", key: (r) => r.bvn ?? "" },
        { header: "Amount", key: "expected" },
        { header: "Investment Type", key: (r) => INVESTMENT_TYPE_NAME[r.savingsType] ?? r.savingsType },
        { header: "Period", key: "period" },
        { header: "Staff Number", key: (r) => r.ippisNo ?? "" },
        { header: "Tenor", key: (r) => tenorText(r.tenor) },
      ],
    });
    if (await changeStage(exported, "SENT_FOR_UPLOAD")) {
      toast.success(`${exported.length} plan${exported.length === 1 ? "" : "s"} exported and marked Sent for upload`);
      setSelected(new Set());
    }
  };

  const columns: ColumnDef<PayrollPlanRow>[] = [
    {
      id: "select",
      enableSorting: false,
      header: () => (
        <input type="checkbox" aria-label="Select all shown plans" checked={allSelected} onChange={toggleAll} className="h-4 w-4 accent-[#7C2EBF]" />
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          aria-label={`Select ${row.original.customerName ?? "plan"}`}
          checked={selected.has(rowKey(row.original))}
          onChange={() => toggle(row.original)}
          className="h-4 w-4 accent-[#7C2EBF]"
        />
      ),
    },
    {
      header: "Customer",
      accessorKey: "customerName",
      cell: ({ row }) => (
        <div className="text-xs">
          <div className="font-semibold">{row.original.customerName || "-"}</div>
          <div className="text-gray-500">{row.original.phoneNumber ?? ""}</div>
        </div>
      ),
    },
    {
      header: "Staff Number",
      accessorKey: "ippisNo",
      cell: ({ row }) => <span className="text-xs font-mono">{row.original.ippisNo ?? "-"}</span>,
    },
    { header: "BVN", accessorKey: "bvn", cell: ({ row }) => <span className="text-xs font-mono">{row.original.bvn ?? "-"}</span> },
    {
      header: "Plan",
      accessorKey: "planName",
      cell: ({ row }) => (
        <div className="text-xs">
          <div className="font-semibold">{row.original.planName ?? "-"}</div>
          <div className="text-gray-500">{row.original.product}</div>
        </div>
      ),
    },
    {
      header: "Tenor",
      accessorKey: "tenor",
      cell: ({ row }) => <span className="text-xs whitespace-nowrap">{tenorText(row.original.tenor)}</span>,
    },
    {
      header: "Status",
      accessorKey: "status",
      cell: ({ row }) => <span className="text-xs">{STATUS_LABEL[row.original.status] ?? row.original.status}</span>,
    },
    {
      header: "Received",
      accessorKey: "received",
      cell: ({ row }) => (
        <div className="text-xs">
          <div className="font-semibold">{naira(row.original.received)}</div>
          {row.original.target != null && <div className="text-gray-500">of {naira(row.original.target)}</div>}
        </div>
      ),
    },
    {
      header: "To activate",
      accessorKey: "neededToActivate",
      cell: ({ row }) => (
        <span className="text-xs whitespace-nowrap">
          {row.original.neededToActivate == null ? "-" : `${naira(row.original.neededToActivate)} to go`}
        </span>
      ),
    },
    {
      header: "Deduct next",
      accessorKey: "expected",
      cell: ({ row }) => (
        <div className="text-xs whitespace-nowrap">
          <div className="font-semibold">{naira(row.original.expected)}</div>
          {!!row.original.missed && (
            <div className="text-amber-600">
              incl. {naira(row.original.missed)} missed ({row.original.missedMonths} {row.original.missedMonths === 1 ? "month" : "months"})
            </div>
          )}
          {!!row.original.missedHeldBack && (
            <div className="text-gray-500">{naira(row.original.missedHeldBack)} missed, held for later (net pay limit)</div>
          )}
        </div>
      ),
    },
    {
      header: "Stage",
      id: "stage",
      accessorFn: (r) => STAGE_LABEL[stageOf(r)],
      cell: ({ row }) => <span className={`${STAGE_CHIP[stageOf(row.original)]} whitespace-nowrap`}>{STAGE_LABEL[stageOf(row.original)]}</span>,
    },
  ];

  return (
    <Container>
      <article className="mt-6 min-h-screen space-y-4">
        <StatGrid>
          <StatCard label="Plans" value={rows.length} tone="brand" />
          <StatCard label="Customers" value={customers} tone="neutral" />
          <StatCard label="To deduct next" value={naira(toDeduct)} tone="mint" hint="the total of the Deduct next column" />
        </StatGrid>
        <div className="bg-white rounded-md pb-2">
          <div className="px-4 pt-4">
            <Tabs tabs={TABS} value={view} onChange={setView as never} />
          </div>
          <div className="flex flex-col md:flex-row md:items-center gap-3 px-4 py-4 border-b">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, BVN, staff number or plan"
              className="border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 rounded-md px-3 py-2 text-sm w-full md:w-96 focus:outline-none focus:ring-2 focus:ring-[#7C2EBF]"
            />
            <button type="button" className="v-btn v-btn-soft" onClick={() => setFilterOpen(true)}>
              <ListFilter size={15} /> Filter{filterCount ? ` (${filterCount})` : ""}
            </button>
            {filterCount > 0 && (
              <button
                type="button"
                className="v-btn v-btn-ghost"
                onClick={() => {
                  setFilter(NO_FILTER);
                  setSelected(new Set());
                }}
              >
                Clear filter
              </button>
            )}
            <Button name="Refresh" color="lightpurple" onClick={() => list.refetch()} />
            <Button
              name={selectedRows.length ? `Export ${selectedRows.length} for salary deduction` : "Export for salary deduction"}
              color="purple"
              loading={saving}
              onClick={download}
            />
          </div>
          {selectedRows.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b text-sm">
              <span className="font-semibold">{selectedRows.length} selected</span>
              <select
                value=""
                disabled={saving}
                onChange={(e) => e.target.value && bulkStage(e.target.value as PayrollStage)}
                aria-label="Set stage for the selected plans"
                className={selectClass}
              >
                <option value="">Set stage…</option>
                {STAGES.map((s) => (
                  <option key={s} value={s}>
                    {STAGE_LABEL[s]}
                  </option>
                ))}
              </select>
              <button type="button" className="v-btn v-btn-ghost" onClick={() => setSelected(new Set())}>
                Clear
              </button>
            </div>
          )}
          <p className="px-4 pt-3 text-xs text-gray-500">
            {MEANING[view]} The export uses the credit-entry upload's columns (plus Staff Number and Tenor): fill in what was actually deducted and upload it after payroll runs. Every plan is "Awaiting uploads" until it is exported, which marks it "Sent for upload"; each month starts again at "Awaiting uploads".
          </p>
          {filterOpen && (
          <FilterDialog
            open
            value={filter}
            onClose={() => setFilterOpen(false)}
            onApply={(f) => {
              setFilter(f);
              setSelected(new Set());
              setFilterOpen(false);
            }}
          />
          )}
          <DataTable data={rows} columns={columns} loading={list.isLoading} error={list.error as Error | null} pageSize={pageSize} setPageSize={setPageSize} />
        </div>
      </article>
    </Container>
  );
};

export default PayrollPlans;
