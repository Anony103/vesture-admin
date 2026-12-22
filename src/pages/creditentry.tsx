import { useState } from "react";
import { Box, Modal } from "@mui/material";
import { ListFilter, X } from "lucide-react";
import { modalSlotProps, modalSx } from "@/components/shared/modal-style";
import { productLabel } from "@/utils/productLabel";
import { Container } from "../components/shared/container";
import { DataTable } from "../components/shared/data-table";
import { ColumnDef } from "@tanstack/react-table";
import { Savings } from "../types/table-type";
// import { ActionIcon } from "../components/svg-icons/action-icon";
import Button from "../components/shared/button";
import { useNavigate } from "react-router-dom";
import useCreditEntry from "@/hooks/use-credit-entry";

const INVESTMENT_TYPES = [
  { value: "SAVE_SMALL_SMALL", label: "SmallVest" },
  { value: "TARGET_SAVINGS", label: "Target Lock" },
  { value: "SMART_LOCK", label: "Smart Lock" },
  { value: "BUY_NOW_PAY_LATER", label: "Buy Now Pay Later" },
];
const STATUSES = [
  { value: "success", label: "Success" },
  { value: "failed", label: "Failed" },
];

type Filter = { investmentType: string; status: string; from: string; to: string };

/** Pick an investment type, a status and/or a date range; nothing changes until "Yes, filter". Mounted only while open. */
const FilterDialog = ({ value, onApply, onClose }: { value: Filter; onApply: (f: Filter) => void; onClose: () => void }) => {
  const [draft, setDraft] = useState<Filter>(value);
  const field = "w-full rounded-lg border border-line-hi bg-field px-3 py-2.5 text-sm text-fg focus:outline-none focus:ring-2 focus:ring-brand/30";
  const badRange = !!draft.from && !!draft.to && draft.from > draft.to;
  return (
    <Modal open onClose={onClose} slotProps={modalSlotProps}>
      <Box sx={modalSx(420)}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-panel-hi text-fg2">
              <ListFilter size={20} />
            </span>
            <h2 className="font-display text-lg font-semibold">Filter Credit Entries</h2>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1 text-fg3 hover:bg-panel-hi hover:text-fg">
            <X size={18} />
          </button>
        </div>
        <div className="mt-5 space-y-3">
          <label className="block text-xs text-fg2">
            Investment type
            <select value={draft.investmentType} onChange={(e) => setDraft({ ...draft, investmentType: e.target.value })} className={`${field} mt-1`}>
              <option value="">All investment types</option>
              {INVESTMENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-fg2">
            Status
            <select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })} className={`${field} mt-1`}>
              <option value="">All statuses</option>
              {STATUSES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-fg2">
            From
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

const CreditEntry = () => {
  // useRoleAccess("manager");
  // const [customerType, setCustomerType] = useState("allcustomers");
  const navigate = useNavigate();
  const {
    creditEntries,
    creditEntriesLoading,
    creditEntriesError,
    setCurrentPage,
    currentPage,
    totalPages,
    startDate,
    endDate,
    setStartDate,
    setEndDate,
    investmentType,
    setInvestmentType,
    entryStatus,
    setEntryStatus,
    setPageSize,
    pageSize,
  } = useCreditEntry();
  const [filterOpen, setFilterOpen] = useState(false);
  const filterCount = (investmentType ? 1 : 0) + (entryStatus ? 1 : 0) + (startDate || endDate ? 1 : 0);
  const applyFilter = (f: Filter) => {
    setInvestmentType(f.investmentType);
    setEntryStatus(f.status);
    setStartDate(f.from);
    setEndDate(f.to);
    setCurrentPage(1);
    setFilterOpen(false);
  };

  const columns: ColumnDef<Savings>[] = [
    {
      id: "number",
      header: "S/N",
      cell: ({ row }) => row.index + 1,
    },
    {
      accessorKey: "name",
      header: "Name",
    },
    {
      accessorKey: "staffId",
      header: "Staff ID",
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.staffId || "-"}</span>,
    },
    {
      accessorKey: "amount",
      header: "Amount",
      cell: ({ getValue }) => {
        const value = getValue() as number;
        return <span>₦{value.toLocaleString()}</span>;
      },
    },
    {
      accessorKey: "newBalance",
      header: "New Balance",
      cell: ({ getValue }) => {
        const value = getValue() as number;
        return <span>₦{value.toLocaleString()}</span>;
      },
    },
    {
      accessorKey: "savingsType",
      header: "Investment Type",
      cell: ({ getValue }) => {
        const value = getValue() as string;
        return (
          <span>{productLabel(value)}</span>
        );
      },
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ getValue }) => {
        const value = getValue() as string;
        const color =
          value === "success"
            ? "text-green-600"
            : value === "failed"
            ? "text-red-600"
            : "text-gray-500";
        return (
          <span className={`capitalize font-medium ${color}`}>{value}</span>
        );
      },
    },
    {
      accessorKey: "createdDate",
      header: "Date Created",
      cell: ({ getValue }) => {
        const value = getValue() as string;
        const date = new Date(value);
        return <span>{date.toLocaleString()}</span>;
      },
    },
    {
      accessorKey: "processedBy",
      header: "Processed By",
      cell: ({ getValue }) => {
        const value = getValue() as string;
        return <span className="text-gray-700">{value.slice(0, 8)}...</span>;
      },
    },
    // {
    //   accessorKey: "statusAction",
    //   header: "",
    //   cell: () => (
    //     <div>
    //       <ActionIcon />
    //     </div>
    //   ),
    // },
  ];
  const handleCreateCredit = () => {
    navigate("createcredit");
  };
  return (
    <Container>
      <article className=" mt-6 min-h-screen">
        <div className="flex justify-between">
          <div></div>
          <Button
            onClick={handleCreateCredit}
            color="purple"
            name="Create Credit Entry"
          />
        </div>
        <div className=" bg-white mt-2  rounded-md pb-2">
          {/* <div className="flex flex-row  gap-10 text-xs text-[#6D6C6C] pt-6 px-2">
            <p
              className={`${
                customerType === "allcustomers"
                  ? "border-b-2 border-[#7C2EBF] text-[#7C2EBF] font-semibold"
                  : ""
              } mx-2 pb-6`}
              onClick={() => {
                setCustomerType("allcustomers");
              }}
            >
              All{" "}
            </p>
            <p
              className={`${
                customerType === "pendingApproval"
                  ? "border-b-2 border-[#7C2EBF] text-[#7C2EBF] font-semibold"
                  : ""
              } mx-2 pb-6`}
              onClick={() => {
                setCustomerType("pendingApproval");
              }}
            >
              {" "}
              Regular{" "}
            </p>
            <p
              className={`${
                customerType === "approved"
                  ? "border-b-2 border-[#7C2EBF] text-[#7C2EBF] font-semibold"
                  : ""
              } mx-2 pb-6`}
              onClick={() => {
                setCustomerType("approved");
              }}
            >
              Target
            </p>
            <p
              className={`${
                customerType === "decline"
                  ? "border-b-2 border-[#7C2EBF] text-[#7C2EBF] font-semibold"
                  : ""
              } mx-2 pb-6`}
              onClick={() => {
                setCustomerType("decline");
              }}
            >
              Assets Finance
            </p>
          </div> */}
          <div className="flex flex-row flex-wrap items-center gap-3 p-6">
            <button type="button" className="v-btn v-btn-soft" onClick={() => setFilterOpen(true)}>
              <ListFilter size={15} /> Filter{filterCount ? ` (${filterCount})` : ""}
            </button>
            {filterCount > 0 && (
              <button type="button" className="v-btn v-btn-ghost" onClick={() => applyFilter({ investmentType: "", status: "", from: "", to: "" })}>
                Clear filter
              </button>
            )}
            <button
              // onClick={exportSavingsToExcel}
              // disabled={allSavingsLoading}
              className="text-xs flex bg-[#7C2EBF] py-3 px-4 text-white rounded-md justify-end"
            >
              Export As Excel
            </button>
          </div>

          {filterOpen && (
            <FilterDialog
              value={{ investmentType, status: entryStatus, from: startDate, to: endDate }}
              onApply={applyFilter}
              onClose={() => setFilterOpen(false)}
            />
          )}
          <DataTable
            data={creditEntries}
            columns={columns}
            loading={creditEntriesLoading}
            error={creditEntriesError}
            useApiPagination={true}
            totalPages={totalPages || 1}
            currentPage={currentPage}
            onPageChange={(newPage) => setCurrentPage(newPage)}
            setPageSize={setPageSize}
            pageSize={pageSize}
          />
        </div>
        <div></div>
      </article>
    </Container>
  );
};

export default CreditEntry;
