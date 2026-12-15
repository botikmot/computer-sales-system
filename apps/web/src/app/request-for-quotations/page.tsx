"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Eye,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Send,
  XCircle,
  CheckCircle2,
  Ban,
} from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { AppShell } from "@/components/layout/app-shell";

import {
  cancelRequestForQuotation,
  closeRequestForQuotation,
  getRequestForQuotations,
  sendRequestForQuotation,
  type RequestForQuotation,
  type RequestForQuotationStatus,
} from "@/features/purchasing/request-for-quotations-api";

type StatusFilter = RequestForQuotationStatus | "ALL";

const PAGE_SIZE = 10;

const STATUS_OPTIONS = [
  { label: "All Statuses", value: "ALL" },
  { label: "Draft", value: "DRAFT" },
  { label: "Sent", value: "SENT" },
  { label: "Responded", value: "RESPONDED" },
  { label: "Closed", value: "CLOSED" },
  { label: "Cancelled", value: "CANCELLED" },
];

function formatDate(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-PH", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(date);
}

function getStatusClasses(status: RequestForQuotationStatus) {
  switch (status) {
    case "DRAFT":
      return "bg-slate-100 text-slate-700";
    case "SENT":
      return "bg-blue-100 text-blue-700";
    case "RESPONDED":
      return "bg-emerald-100 text-emerald-700";
    case "CLOSED":
      return "bg-purple-100 text-purple-700";
    case "CANCELLED":
      return "bg-red-100 text-red-700";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export default function RequestForQuotationsPage() {
  const router = useRouter();

  const [rfqs, setRfqs] = useState<RequestForQuotation[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");

  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    pages: 0,
  });

  const fetchRfqs = useCallback(async () => {
    const result = await getRequestForQuotations({
      page: pagination.page,
      limit: pagination.limit,
      search: search || undefined,
      status: statusFilter === "ALL" ? undefined : statusFilter,
    });

    return result;
  }, [pagination.page, pagination.limit, search, statusFilter]);

  useEffect(() => {
    let cancelled = false;

    async function loadRfqs() {
      try {
        const result = await fetchRfqs();

        if (cancelled) return;

        setRfqs(result.data);

        setPagination((current) => ({
          ...current,
          page: result.page,
          limit: result.limit,
          total: result.total,
          pages: result.totalPages,
        }));

        setError("");
      } catch (err) {
        if (cancelled) return;

        setError(
          getErrorMessage(err, "Unable to load requests for quotation."),
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadRfqs();

    return () => {
      cancelled = true;
    };
  }, [fetchRfqs]);

  function resetToFirstPage() {
    setPagination((current) => ({
      ...current,
      page: 1,
    }));
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setSearch(searchInput.trim());
    resetToFirstPage();
  }

  function handleClearSearch() {
    setSearchInput("");
    setSearch("");
    setLoading(true);
    setError("");
    resetToFirstPage();
  }

  function handleStatusChange(value: string) {
    setLoading(true);
    setError("");
    setStatusFilter(value as StatusFilter);
    resetToFirstPage();
  }

  function handlePageChange(nextPage: number) {
    if (nextPage < 1 || (pagination.pages > 0 && nextPage > pagination.pages)) {
      return;
    }

    setLoading(true);
    setError("");

    setPagination((current) => ({
      ...current,
      page: nextPage,
    }));
  }

  async function handleSend(rfq: RequestForQuotation) {
    const confirmed = window.confirm(
      `Send RFQ ${rfq.rfqNo} to ${rfq.supplier.name}?`,
    );

    if (!confirmed) return;

    try {
      setActionLoading(rfq.id);
      setError("");

      await sendRequestForQuotation(rfq.id);

      router.refresh();

      const result = await fetchRfqs();
      setRfqs(result.data);
      setPagination((current) => ({
        ...current,
        page: result.page,
        limit: result.limit,
        total: result.total,
        pages: result.totalPages,
      }));
    } catch (err) {
      setError(getErrorMessage(err, "Unable to send RFQ."));
    } finally {
      setActionLoading(null);
    }
  }

  async function handleClose(rfq: RequestForQuotation) {
    const confirmed = window.confirm(`Close RFQ ${rfq.rfqNo}?`);

    if (!confirmed) return;

    try {
      setActionLoading(rfq.id);
      setError("");

      await closeRequestForQuotation(rfq.id);

      const result = await fetchRfqs();
      setRfqs(result.data);
      setPagination((current) => ({
        ...current,
        page: result.page,
        limit: result.limit,
        total: result.total,
        pages: result.totalPages,
      }));
    } catch (err) {
      setError(getErrorMessage(err, "Unable to close RFQ."));
    } finally {
      setActionLoading(null);
    }
  }

  async function handleCancel(rfq: RequestForQuotation) {
    const confirmed = window.confirm(
      `Cancel RFQ ${rfq.rfqNo}? This action cannot be undone.`,
    );

    if (!confirmed) return;

    try {
      setActionLoading(rfq.id);
      setError("");

      await cancelRequestForQuotation(rfq.id);

      const result = await fetchRfqs();
      setRfqs(result.data);
      setPagination((current) => ({
        ...current,
        page: result.page,
        limit: result.limit,
        total: result.total,
        pages: result.totalPages,
      }));
    } catch (err) {
      setError(getErrorMessage(err, "Unable to cancel RFQ."));
    } finally {
      setActionLoading(null);
    }
  }

  const startItem =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;

  const endItem = Math.min(
    pagination.page * pagination.limit,
    pagination.total,
  );

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          title="Request for Quotations"
          description="Manage supplier quotation requests created from approved purchase requests."
          action={
            <Link
              href="/purchase-requests"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              Create RFQ
            </Link>
          }
        />

        <div className="rounded-xl border bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <form
              onSubmit={handleSearchSubmit}
              className="flex flex-1 flex-col gap-2 sm:flex-row"
            >
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                <input
                  type="text"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search RFQ number, supplier, or PR..."
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
                />
              </div>

              <button
                type="submit"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white transition hover:opacity-90"
              >
                <Search className="h-4 w-4" />
                Search
              </button>

              {(search || searchInput) && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="inline-flex h-10 items-center justify-center rounded-lg border px-4 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  Clear
                </button>
              )}
            </form>

            <div className="w-full lg:w-56">
              <label className="mb-1.5 block text-xs font-semibold text-slate-500">
                Status
              </label>

              <SearchableSelect
                value={statusFilter}
                onChange={handleStatusChange}
                options={STATUS_OPTIONS}
                placeholder="Filter status"
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <div>
              <h2 className="font-semibold text-slate-900">RFQ Records</h2>
              <p className="mt-1 text-xs text-slate-500">
                {pagination.total} total records
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setError("");
                router.refresh();
                void fetchRfqs()
                  .then((result) => {
                    setRfqs(result.data);
                    setPagination((current) => ({
                      ...current,
                      page: result.page,
                      limit: result.limit,
                      total: result.total,
                      pages: result.totalPages,
                    }));
                  })
                  .catch((err) => {
                    setError(getErrorMessage(err, "Unable to refresh RFQs."));
                  })
                  .finally(() => setLoading(false));
              }}
              disabled={loading}
              className="inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">RFQ No.</th>
                  <th className="px-5 py-3 font-semibold">Supplier</th>
                  <th className="px-5 py-3 font-semibold">Purchase Request</th>
                  <th className="px-5 py-3 font-semibold">Branch</th>
                  <th className="px-5 py-3 text-center font-semibold">Items</th>
                  <th className="px-5 py-3 font-semibold">Issue Date</th>
                  <th className="px-5 py-3 font-semibold">Due Date</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-5 py-16 text-center">
                      <div className="flex items-center justify-center gap-2 text-sm text-slate-500">
                        <Loader2 className="h-5 w-5 animate-spin" />
                        Loading RFQ records...
                      </div>
                    </td>
                  </tr>
                ) : rfqs.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-5 py-16 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <FileText className="h-8 w-8 text-slate-300" />
                        <p className="font-medium text-slate-700">
                          No RFQ records found
                        </p>
                        <p className="text-xs text-slate-500">
                          Create an RFQ from an approved Purchase Request.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  rfqs.map((rfq) => (
                    <tr
                      key={rfq.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4 font-semibold text-slate-900">
                        {rfq.rfqNo}
                      </td>

                      <td className="px-5 py-4">
                        <div className="font-medium text-slate-800">
                          {rfq.supplier?.name ?? "—"}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {rfq.supplier?.code ?? ""}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="font-medium text-slate-800">
                          {rfq.purchaseRequest?.requestNo ?? "—"}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {rfq.branch?.name ?? "—"}
                      </td>

                      <td className="px-5 py-4 text-center tabular-nums">
                        {rfq.items?.length ?? 0}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {formatDate(rfq.issueDate)}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {formatDate(rfq.dueDate)}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getStatusClasses(rfq.status)}`}
                        >
                          {rfq.status}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/request-for-quotations/${rfq.id}`}
                            title="View RFQ"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border text-slate-600 transition hover:bg-slate-100"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>

                          {rfq.status === "DRAFT" && (
                            <>
                              <button
                                type="button"
                                title="Send RFQ"
                                disabled={actionLoading === rfq.id}
                                onClick={() => void handleSend(rfq)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200 text-blue-600 transition hover:bg-blue-50 disabled:opacity-50"
                              >
                                {actionLoading === rfq.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Send className="h-4 w-4" />
                                )}
                              </button>

                              <button
                                type="button"
                                title="Cancel RFQ"
                                disabled={actionLoading === rfq.id}
                                onClick={() => void handleCancel(rfq)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                              >
                                <Ban className="h-4 w-4" />
                              </button>
                            </>
                          )}

                          {rfq.status === "SENT" && (
                            <>
                              <button
                                type="button"
                                title="Close RFQ"
                                disabled={actionLoading === rfq.id}
                                onClick={() => void handleClose(rfq)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 text-emerald-600 transition hover:bg-emerald-50 disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </button>

                              <button
                                type="button"
                                title="Cancel RFQ"
                                disabled={actionLoading === rfq.id}
                                onClick={() => void handleCancel(rfq)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                              >
                                <Ban className="h-4 w-4" />
                              </button>
                            </>
                          )}

                          {rfq.status === "RESPONDED" && (
                            <button
                              type="button"
                              title="Close RFQ"
                              disabled={actionLoading === rfq.id}
                              onClick={() => void handleClose(rfq)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 text-emerald-600 transition hover:bg-emerald-50 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-3 border-t px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              Showing{" "}
              <span className="font-semibold text-slate-700">{startItem}</span>{" "}
              to <span className="font-semibold text-slate-700">{endItem}</span>{" "}
              of{" "}
              <span className="font-semibold text-slate-700">
                {pagination.total}
              </span>{" "}
              records
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handlePageChange(pagination.page - 1)}
                disabled={loading || pagination.page <= 1}
                className="h-9 rounded-lg border px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>

              <span className="min-w-20 text-center text-xs font-medium text-slate-600">
                Page {pagination.page} of {Math.max(pagination.pages, 1)}
              </span>

              <button
                type="button"
                onClick={() => handlePageChange(pagination.page + 1)}
                disabled={
                  loading ||
                  pagination.pages === 0 ||
                  pagination.page >= pagination.pages
                }
                className="h-9 rounded-lg border px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
