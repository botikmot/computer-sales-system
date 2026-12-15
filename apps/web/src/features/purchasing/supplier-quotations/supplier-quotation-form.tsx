"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CalendarDays,
  ClipboardList,
  FileText,
  Loader2,
  Package,
  Save,
} from "lucide-react";

import { AppShell } from "@/components/layout/app-shell";
import {
  SearchableSelect,
  type SelectOption,
} from "@/components/ui/searchable-select";

import {
  createSupplierQuotation,
  type CreateSupplierQuotationPayload,
} from "@/features/purchasing/supplier-quotations-api";

import {
  getRequestForQuotation,
  getRequestForQuotations,
  type RequestForQuotation,
} from "@/features/purchasing/request-for-quotations-api";

type SupplierQuotationFormProps = {
  initialRequestForQuotationId?: string;
};

type FormItem = {
  productId: string;
  productName: string;
  sku: string;
  unit: string;
  quantity: number;
  unitCost: string;
  notes?: string | null;
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 2,
  }).format(value);
}

export function SupplierQuotationForm({
  initialRequestForQuotationId = "",
}: SupplierQuotationFormProps) {
  const router = useRouter();

  const [rfqs, setRfqs] = useState<RequestForQuotation[]>([]);
  const [selectedRfqId, setSelectedRfqId] = useState(
    initialRequestForQuotationId,
  );
  const [selectedRfq, setSelectedRfq] = useState<RequestForQuotation | null>(
    null,
  );

  const [items, setItems] = useState<FormItem[]>([]);

  const [quotationDate, setQuotationDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [validUntil, setValidUntil] = useState("");
  const [notes, setNotes] = useState("");

  const [loadingReferences, setLoadingReferences] = useState(true);
  const [loadingRfq, setLoadingRfq] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadRfqs() {
      try {
        setLoadingReferences(true);
        setError("");

        const result = await getRequestForQuotations({
          page: 1,
          limit: 100,
          status: "SENT",
        });

        if (cancelled) return;

        const availableRfqs = result.data.filter(
          (rfq) => !rfq.supplierQuotation,
        );

        setRfqs(availableRfqs);

        if (
          initialRequestForQuotationId &&
          availableRfqs.some((rfq) => rfq.id === initialRequestForQuotationId)
        ) {
          setSelectedRfqId(initialRequestForQuotationId);
        }
      } catch (err) {
        if (cancelled) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load sent requests for quotation.",
        );
      } finally {
        if (!cancelled) setLoadingReferences(false);
      }
    }

    void loadRfqs();

    return () => {
      cancelled = true;
    };
  }, [initialRequestForQuotationId]);

  useEffect(() => {
    let cancelled = false;

    async function loadSelectedRfq() {
      if (!selectedRfqId) {
        setSelectedRfq(null);
        setItems([]);
        setFieldError("");
        return;
      }

      try {
        setLoadingRfq(true);
        setFieldError("");
        setSelectedRfq(null);
        setItems([]);

        const result = await getRequestForQuotation(selectedRfqId);

        if (cancelled) return;

        if (result.status !== "SENT") {
          setFieldError(
            "Only sent requests for quotation can receive supplier quotations.",
          );
          return;
        }

        if (result.supplierQuotation) {
          setFieldError(
            "A supplier quotation has already been created for this RFQ.",
          );
          return;
        }

        setSelectedRfq(result);

        setItems(
          result.items.map((item) => ({
            productId: item.productId,
            productName: item.product.name,
            sku: item.product.sku,
            unit: item.product.unit,
            quantity: item.quantity,
            unitCost: "",
            notes: item.notes,
          })),
        );
      } catch (err) {
        if (cancelled) return;

        setFieldError(
          err instanceof Error
            ? err.message
            : "Unable to load the selected RFQ.",
        );
      } finally {
        if (!cancelled) setLoadingRfq(false);
      }
    }

    void loadSelectedRfq();

    return () => {
      cancelled = true;
    };
  }, [selectedRfqId]);

  const rfqOptions: SelectOption[] = useMemo(
    () =>
      rfqs.map((rfq) => ({
        value: rfq.id,
        label: rfq.rfqNo,
        description: [
          rfq.supplier.name,
          rfq.purchaseRequest.requestNo,
          rfq.branch.name,
        ].join(" • "),
      })),
    [rfqs],
  );

  const subtotal = useMemo(
    () =>
      items.reduce((total, item) => {
        const quantity = Number(item.quantity);
        const unitCost = Number(item.unitCost);

        if (
          !Number.isFinite(quantity) ||
          !Number.isFinite(unitCost) ||
          quantity <= 0 ||
          unitCost < 0
        ) {
          return total;
        }

        return total + quantity * unitCost;
      }, 0),
    [items],
  );

  function handleUnitCostChange(index: number, value: string) {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, unitCost: value } : item,
      ),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setFieldError("");

    if (!selectedRfqId || !selectedRfq) {
      setFieldError("Please select a sent request for quotation.");
      return;
    }

    if (selectedRfq.status !== "SENT") {
      setFieldError("The selected RFQ is no longer available.");
      return;
    }

    if (selectedRfq.supplierQuotation) {
      setFieldError(
        "A supplier quotation has already been created for this RFQ.",
      );
      return;
    }

    if (items.length === 0) {
      setFieldError("The selected RFQ has no requested items.");
      return;
    }

    for (const item of items) {
      if (item.quantity < 1 || !Number.isInteger(item.quantity)) {
        setFieldError(
          `${item.productName}: RFQ quantity must be a positive whole number.`,
        );
        return;
      }

      if (item.unitCost.trim() === "") {
        setFieldError(
          `${item.productName}: please enter the supplier unit cost.`,
        );
        return;
      }

      const unitCost = Number(item.unitCost);

      if (!Number.isFinite(unitCost) || unitCost < 0) {
        setFieldError(
          `${item.productName}: unit cost must be a valid non-negative amount.`,
        );
        return;
      }
    }

    const payload: CreateSupplierQuotationPayload = {
      requestForQuotationId: selectedRfq.id,
      quotationDate: quotationDate || undefined,
      validUntil: validUntil || undefined,
      notes: notes.trim() || undefined,
      items: items.map((item) => ({
        productId: item.productId,
        unitCost: Number(item.unitCost),
      })),
    };

    try {
      setSubmitting(true);

      const created = await createSupplierQuotation(payload);

      router.push(`/supplier-quotations/${created.id}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create supplier quotation.",
      );
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="space-y-5 pb-8">
        <Link
          href="/supplier-quotations"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Supplier Quotations
        </Link>

        <section>
          <p className="text-sm font-semibold text-primary">Purchasing</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            New Supplier Quotation
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Enter supplier pricing for the products requested in a sent RFQ.
          </p>
        </section>

        {loadingReferences && (
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin" />
            Loading sent requests for quotation...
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Quotation Details
                </h2>
                <p className="text-xs text-slate-400">
                  Select an RFQ that has been sent to the supplier.
                </p>
              </div>
            </div>

            <div className="grid gap-4 px-5 py-4 lg:grid-cols-2 xl:grid-cols-4">
              <div className="space-y-1.5 xl:col-span-2">
                <label className="text-xs font-semibold text-slate-600">
                  Request for Quotation *
                </label>
                <SearchableSelect
                  value={selectedRfqId}
                  onChange={setSelectedRfqId}
                  options={rfqOptions}
                  placeholder="Select sent RFQ"
                  searchPlaceholder="Search RFQ..."
                  emptyMessage="No available sent RFQs found."
                  disabled={loadingReferences || loadingRfq || submitting}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">
                  Quotation Date
                </label>
                <div className="relative">
                  <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="date"
                    value={quotationDate}
                    onChange={(event) => setQuotationDate(event.target.value)}
                    disabled={submitting}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-primary/40 focus:ring-2 focus:ring-primary/10 disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">
                  Valid Until
                </label>
                <div className="relative">
                  <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="date"
                    value={validUntil}
                    min={quotationDate || undefined}
                    onChange={(event) => setValidUntil(event.target.value)}
                    disabled={submitting}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-primary/40 focus:ring-2 focus:ring-primary/10 disabled:bg-slate-50"
                  />
                </div>
              </div>
            </div>
          </section>

          {selectedRfq && (
            <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)]">
              <section className="rounded-2xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                    <ClipboardList className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      RFQ Information
                    </h2>
                    <p className="text-xs text-slate-400">
                      Reference information from the selected RFQ.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 p-5 sm:grid-cols-2">
                  <Info label="RFQ No." value={selectedRfq.rfqNo} />
                  <Info
                    label="Purchase Request"
                    value={selectedRfq.purchaseRequest.requestNo}
                  />
                  <Info
                    label="Supplier"
                    value={`${selectedRfq.supplier.name} (${selectedRfq.supplier.code})`}
                  />
                  <Info
                    label="Branch"
                    value={`${selectedRfq.branch.name} (${selectedRfq.branch.code})`}
                  />
                  <Info
                    label="Purpose"
                    value={selectedRfq.purchaseRequest.purpose || "—"}
                  />
                  <Info
                    label="Due Date"
                    value={
                      selectedRfq.dueDate
                        ? new Date(selectedRfq.dueDate).toLocaleDateString(
                            "en-PH",
                          )
                        : "—"
                    }
                  />
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Supplier Contact
                    </h2>
                    <p className="text-xs text-slate-400">
                      Supplier details from the RFQ.
                    </p>
                  </div>
                </div>

                <div className="space-y-3 p-5">
                  <Info label="Supplier" value={selectedRfq.supplier.name} />
                  <Info
                    label="Contact Person"
                    value={selectedRfq.supplier.contactPerson || "—"}
                  />
                  <Info
                    label="Contact Number"
                    value={selectedRfq.supplier.contactNumber || "—"}
                  />
                  <Info
                    label="Email"
                    value={selectedRfq.supplier.email || "—"}
                  />
                </div>
              </section>
            </div>
          )}

          <section className="rounded-2xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Quotation Notes
                </h2>
                <p className="text-xs text-slate-400">
                  Add any additional notes for this supplier quotation.
                </p>
              </div>
            </div>

            <div className="p-5">
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={3}
                maxLength={2000}
                disabled={submitting}
                placeholder="Enter quotation notes..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-primary/40 focus:ring-2 focus:ring-primary/10 disabled:bg-slate-50"
              />
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                <Package className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Quotation Items
                </h2>
                <p className="text-xs text-slate-400">
                  Enter unit cost for each product. Quantities are taken from
                  the RFQ.
                </p>
              </div>
            </div>

            {loadingRfq ? (
              <div className="flex h-48 items-center justify-center text-sm text-slate-500">
                <Loader2 className="mr-3 h-5 w-5 animate-spin" />
                Loading RFQ items...
              </div>
            ) : !selectedRfqId ? (
              <EmptyState
                title="Select a request for quotation"
                description="Choose a sent RFQ above to load its requested products."
              />
            ) : items.length === 0 ? (
              <EmptyState
                title="No quotation items"
                description="The selected RFQ does not contain any requested products."
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[850px] border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70">
                        <TableHeader>Product</TableHeader>
                        <TableHeader>SKU</TableHeader>
                        <TableHeader align="right">Quantity</TableHeader>
                        <TableHeader align="right">Unit Cost</TableHeader>
                        <TableHeader align="right">Subtotal</TableHeader>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item, index) => {
                        const unitCost = Number(item.unitCost);
                        const lineSubtotal =
                          Number.isFinite(unitCost) &&
                          unitCost >= 0 &&
                          item.unitCost.trim() !== ""
                            ? item.quantity * unitCost
                            : 0;

                        return (
                          <tr
                            key={item.productId}
                            className="border-b border-slate-100 last:border-b-0"
                          >
                            <td className="px-5 py-4">
                              <p className="text-sm font-semibold text-slate-900">
                                {item.productName}
                              </p>
                              {item.notes && (
                                <p className="mt-0.5 text-xs text-slate-400">
                                  {item.notes}
                                </p>
                              )}
                            </td>
                            <td className="px-5 py-4">
                              <span className="font-mono text-xs font-semibold text-slate-600">
                                {item.sku}
                              </span>
                            </td>
                            <td className="px-5 py-4 text-right">
                              <span className="text-sm font-semibold text-slate-800">
                                {item.quantity}
                              </span>
                              <p className="mt-1 text-xs text-slate-400">
                                {item.unit}
                              </p>
                            </td>
                            <td className="px-5 py-4 text-right">
                              <div className="relative ml-auto w-32">
                                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                                  ₱
                                </span>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={item.unitCost}
                                  onChange={(event) =>
                                    handleUnitCostChange(
                                      index,
                                      event.target.value,
                                    )
                                  }
                                  placeholder="0.00"
                                  disabled={submitting}
                                  className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-7 pr-3 text-right text-sm text-slate-800 outline-none transition focus:border-primary/40 focus:ring-2 focus:ring-primary/10 disabled:bg-slate-50"
                                />
                              </div>
                            </td>
                            <td className="px-5 py-4 text-right">
                              <span className="text-sm font-semibold text-slate-900">
                                {formatCurrency(lineSubtotal)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="border-t border-slate-100 bg-slate-50/50">
                  <div className="ml-auto max-w-sm px-5 py-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-500">
                        Quotation Total
                      </span>
                      <span className="text-lg font-bold text-slate-950">
                        {formatCurrency(subtotal)}
                      </span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>

          {fieldError && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {fieldError}
            </div>
          )}

          <section className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-end">
            <Link
              href="/supplier-quotations"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={
                submitting ||
                loadingReferences ||
                loadingRfq ||
                !selectedRfq ||
                items.length === 0
              }
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Create Supplier Quotation
            </button>
          </section>
        </form>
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
