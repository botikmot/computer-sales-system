"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CalendarDays,
  ClipboardList,
  FileText,
  Loader2,
  Package,
  Send,
  Save,
} from "lucide-react";

import { AppShell } from "@/components/layout/app-shell";
import {
  SearchableSelect,
  type SelectOption,
} from "@/components/ui/searchable-select";

import {
  getPurchaseRequest,
  type PurchaseRequest,
} from "@/features/purchasing/purchase-requests-api";

import {
  getSuppliers,
  type Supplier,
} from "@/features/purchasing/suppliers-api";

import {
  createRequestForQuotation,
  sendRequestForQuotation,
  type RequestForQuotation,
} from "@/features/purchasing/request-for-quotations-api";

type RequestForQuotationFormProps = {
  initialPurchaseRequestId?: string;
};

type SubmitAction = "DRAFT" | "SEND";

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function RequestForQuotationForm({
  initialPurchaseRequestId = "",
}: RequestForQuotationFormProps) {
  const [purchaseRequest, setPurchaseRequest] =
    useState<PurchaseRequest | null>(null);

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [selectedSupplierId, setSelectedSupplierId] = useState("");

  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");

  const [loadingReferences, setLoadingReferences] = useState(true);
  const [loadingPurchaseRequest, setLoadingPurchaseRequest] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [createdRfq, setCreatedRfq] = useState<RequestForQuotation | null>(
    null,
  );

  const [pendingSend, setPendingSend] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadReferences() {
      try {
        setLoadingReferences(true);
        setError("");

        const result = await getSuppliers({
          page: 1,
          limit: 100,
          isActive: true,
          sortBy: "name",
          sortOrder: "asc",
        });

        if (cancelled) return;

        setSuppliers(result.data);
      } catch (err) {
        if (cancelled) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load active suppliers.",
        );
      } finally {
        if (!cancelled) setLoadingReferences(false);
      }
    }

    void loadReferences();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadPurchaseRequest() {
      if (!initialPurchaseRequestId) {
        setPurchaseRequest(null);
        setFieldError("No Purchase Request was provided.");
        return;
      }

      try {
        setLoadingPurchaseRequest(true);
        setFieldError("");
        setPurchaseRequest(null);

        const result = await getPurchaseRequest(initialPurchaseRequestId);

        if (cancelled) return;

        if (result.status !== "APPROVED") {
          setFieldError(
            "Only approved Purchase Requests can be used to create an RFQ.",
          );
          return;
        }

        if (!result.items || result.items.length === 0) {
          setFieldError(
            "The selected Purchase Request does not contain any items.",
          );
          return;
        }

        setPurchaseRequest(result);
      } catch (err) {
        if (cancelled) return;

        setFieldError(
          err instanceof Error
            ? err.message
            : "Unable to load the selected Purchase Request.",
        );
      } finally {
        if (!cancelled) setLoadingPurchaseRequest(false);
      }
    }

    void loadPurchaseRequest();

    return () => {
      cancelled = true;
    };
  }, [initialPurchaseRequestId]);

  const supplierOptions: SelectOption[] = useMemo(
    () =>
      suppliers.map((supplier) => ({
        value: supplier.id,
        label: supplier.name,
        description: [
          supplier.code,
          supplier.contactPerson,
          supplier.contactNumber,
        ]
          .filter(Boolean)
          .join(" • "),
      })),
    [suppliers],
  );

  async function handleCreate(action: SubmitAction) {
    setError("");
    setFieldError("");
    setSuccessMessage("");

    if (!purchaseRequest) {
      setFieldError("A valid approved Purchase Request is required.");
      return;
    }

    if (purchaseRequest.status !== "APPROVED") {
      setFieldError(
        "Only approved Purchase Requests can be used to create an RFQ.",
      );
      return;
    }

    if (!selectedSupplierId) {
      setFieldError("Please select a supplier.");
      return;
    }

    if (purchaseRequest.items.length === 0) {
      setFieldError("The Purchase Request has no items.");
      return;
    }

    if (dueDate) {
      const selectedDate = new Date(`${dueDate}T00:00:00`);
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (Number.isNaN(selectedDate.getTime())) {
        setFieldError("Please enter a valid due date.");
        return;
      }
    }

    try {
      setSubmitting(true);

      const created = await createRequestForQuotation({
        branchId: purchaseRequest.branchId,
        supplierId: selectedSupplierId,
        purchaseRequestId: purchaseRequest.id,
        dueDate: dueDate || undefined,
        notes: notes.trim() || undefined,
      });

      setCreatedRfq(created);

      if (action === "DRAFT") {
        setSuccessMessage(
          `RFQ ${created.rfqNo} has been saved successfully as a draft.`,
        );
        return;
      }

      try {
        const sent = await sendRequestForQuotation(created.id);
        setCreatedRfq(sent);
        setSuccessMessage(
          `RFQ ${sent.rfqNo} has been created and marked as sent successfully.`,
        );
      } catch (sendError) {
        setPendingSend(true);
        setError(
          sendError instanceof Error
            ? `RFQ ${created.rfqNo} was saved as a draft, but sending failed: ${sendError.message}`
            : `RFQ ${created.rfqNo} was saved as a draft, but sending failed.`,
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create the request for quotation.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRetrySend() {
    if (!createdRfq) return;

    try {
      setSubmitting(true);
      setError("");

      const sent = await sendRequestForQuotation(createdRfq.id);

      setCreatedRfq(sent);
      setPendingSend(false);
      setSuccessMessage(`RFQ ${sent.rfqNo} has been sent successfully.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to send the request for quotation.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const canCreate =
    Boolean(purchaseRequest) &&
    purchaseRequest?.status === "APPROVED" &&
    Boolean(selectedSupplierId) &&
    purchaseRequest?.items.length > 0 &&
    !createdRfq;

  return (
    <AppShell>
      <div className="space-y-5 pb-8">
        <Link
          href={
            initialPurchaseRequestId
              ? `/purchase-requests/${initialPurchaseRequestId}`
              : "/purchase-requests"
          }
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Purchase Request
        </Link>

        <section>
          <p className="text-sm font-semibold text-primary">Purchasing</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            New Request for Quotation
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Create an RFQ for an approved Purchase Request and select the
            supplier who will receive it.
          </p>
        </section>

        {(loadingReferences || loadingPurchaseRequest) && (
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin" />
            Loading Purchase Request and supplier information...
          </div>
        )}

        {error && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Unable to continue</p>
              <p className="mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {fieldError && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {fieldError}
          </div>
        )}

        {successMessage && (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <FileText className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">{successMessage}</p>
              {createdRfq && (
                <p className="mt-1">
                  Status: <span className="font-bold">{createdRfq.status}</span>
                </p>
              )}
            </div>
          </div>
        )}

        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  RFQ Details
                </h2>
                <p className="text-xs text-slate-400">
                  Select the supplier and provide the quotation deadline.
                </p>
              </div>
            </div>

            <div className="grid gap-4 px-5 py-4 lg:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">
                  Supplier *
                </label>
                <SearchableSelect
                  value={selectedSupplierId}
                  onChange={setSelectedSupplierId}
                  options={supplierOptions}
                  placeholder="Select supplier"
                  searchPlaceholder="Search suppliers..."
                  emptyMessage="No active suppliers found."
                  disabled={
                    loadingReferences ||
                    loadingPurchaseRequest ||
                    submitting ||
                    Boolean(createdRfq)
                  }
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">
                  Due Date
                </label>
                <div className="relative">
                  <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)}
                    disabled={submitting || Boolean(createdRfq)}
                    min={new Date().toISOString().slice(0, 10)}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-primary/40 focus:ring-2 focus:ring-primary/10 disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div className="space-y-1.5 lg:col-span-2">
                <label className="text-xs font-semibold text-slate-600">
                  Notes
                </label>
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={3}
                  maxLength={2000}
                  disabled={submitting || Boolean(createdRfq)}
                  placeholder="Enter additional instructions or notes for the supplier..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-primary/40 focus:ring-2 focus:ring-primary/10 disabled:bg-slate-50"
                />
              </div>
            </div>
          </section>

          {purchaseRequest && (
            <>
              <div className="grid items-stretch gap-4 lg:grid-cols-2">
                <section className="rounded-2xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                  <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                      <ClipboardList className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        Purchase Request Information
                      </h2>
                      <p className="text-xs text-slate-400">
                        Reference details from the approved PR.
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-4 p-5 sm:grid-cols-2">
                    <Info
                      label="Purchase Request No."
                      value={purchaseRequest.requestNo}
                    />
                    <Info label="Status" value={purchaseRequest.status} />
                    <Info
                      label="Branch"
                      value={`${purchaseRequest.branch.name} (${purchaseRequest.branch.code})`}
                    />
                    <Info
                      label="Created Date"
                      value={formatDate(purchaseRequest.createdAt)}
                    />
                    <div className="sm:col-span-2">
                      <Info
                        label="Purpose"
                        value={purchaseRequest.purpose || "—"}
                      />
                    </div>
                  </div>
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                  <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        Selected Supplier
                      </h2>
                      <p className="text-xs text-slate-400">
                        Supplier who will receive this RFQ.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 p-5">
                    {(() => {
                      const supplier = suppliers.find(
                        (item) => item.id === selectedSupplierId,
                      );

                      return supplier ? (
                        <>
                          <Info label="Supplier" value={supplier.name} />
                          <Info label="Supplier Code" value={supplier.code} />
                          <Info
                            label="Contact Person"
                            value={supplier.contactPerson || "—"}
                          />
                          <Info
                            label="Contact Number"
                            value={supplier.contactNumber || "—"}
                          />
                          <Info label="Email" value={supplier.email || "—"} />
                        </>
                      ) : (
                        <p className="text-sm text-slate-400">
                          Select a supplier above to view its contact details.
                        </p>
                      );
                    })()}
                  </div>
                </section>
              </div>

              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                    <Package className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Requested Items
                    </h2>
                    <p className="text-xs text-slate-400">
                      These products and quantities will be copied from the
                      Purchase Request.
                    </p>
                  </div>
                </div>

                {purchaseRequest.items.length === 0 ? (
                  <EmptyState
                    title="No requested items"
                    description="The selected Purchase Request does not contain any products."
                  />
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[650px] border-collapse">
                        <thead>
                          <tr className="border-b border-slate-100 bg-slate-50/70">
                            <TableHeader>Product</TableHeader>
                            <TableHeader>SKU</TableHeader>
                            <TableHeader align="right">Quantity</TableHeader>
                            <TableHeader>Unit</TableHeader>
                          </tr>
                        </thead>
                        <tbody>
                          {purchaseRequest.items.map((item) => (
                            <tr
                              key={item.id}
                              className="border-b border-slate-100 last:border-b-0"
                            >
                              <td className="px-5 py-4">
                                <p className="text-sm font-semibold text-slate-900">
                                  {item.product.name}
                                </p>
                                {item.notes && (
                                  <p className="mt-0.5 text-xs text-slate-400">
                                    {item.notes}
                                  </p>
                                )}
                              </td>
                              <td className="px-5 py-4">
                                <span className="font-mono text-xs font-semibold text-slate-600">
                                  {item.product.sku}
                                </span>
                              </td>
                              <td className="px-5 py-4 text-right">
                                <span className="text-sm font-semibold text-slate-800">
                                  {item.quantity}
                                </span>
                              </td>
                              <td className="px-5 py-4 text-sm text-slate-600">
                                {item.product.unit}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-3">
                      <p className="text-xs text-slate-500">
                        {purchaseRequest.items.length} product
                        {purchaseRequest.items.length === 1 ? "" : "s"} will be
                        included in this RFQ.
                      </p>
                    </div>
                  </>
                )}
              </section>
            </>
          )}

          <section className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-end">
            <Link
              href={
                initialPurchaseRequestId
                  ? `/purchase-requests/${initialPurchaseRequestId}`
                  : "/purchase-requests"
              }
              className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
            >
              Cancel
            </Link>

            {pendingSend && createdRfq && (
              <button
                type="button"
                onClick={handleRetrySend}
                disabled={submitting}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Retry Send RFQ
              </button>
            )}

            {!createdRfq && (
              <>
                <button
                  type="button"
                  onClick={() => void handleCreate("DRAFT")}
                  disabled={
                    !canCreate ||
                    submitting ||
                    loadingReferences ||
                    loadingPurchaseRequest
                  }
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:border-slate-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Draft
                </button>

                <button
                  type="button"
                  onClick={() => void handleCreate("SEND")}
                  disabled={
                    !canCreate ||
                    submitting ||
                    loadingReferences ||
                    loadingPurchaseRequest
                  }
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Create & Send RFQ
                </button>
              </>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-slate-400">{label}</p>
      <p className="mt-1 break-words text-sm font-semibold text-slate-800">
        {value}
      </p>
    </div>
  );
}

function TableHeader({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "right";
}) {
  return (
    <th
      className={`px-5 py-3 text-xs font-bold uppercase tracking-wide text-slate-400 ${
        align === "right" ? "text-right" : "text-left"
      }`}
    >
      {children}
    </th>
  );
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <ClipboardList className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-sm font-semibold text-slate-800">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-400">{description}</p>
    </div>
  );
}
