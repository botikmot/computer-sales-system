"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Building2,
  CalendarDays,
  CheckCircle2,
  //Clock3,
  //Download,
  FileText,
  Loader2,
  Package,
  Printer,
  Send,
  UserRound,
  XCircle,
} from "lucide-react";

import { AppShell } from "@/components/layout/app-shell";
import {
  cancelRequestForQuotation,
  closeRequestForQuotation,
  getRequestForQuotation,
  sendRequestForQuotation,
  type RequestForQuotation,
  type RequestForQuotationStatus,
} from "@/features/purchasing/request-for-quotations-api";

function formatDate(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-PH", {
    year: "numeric",
    month: "long",
    day: "2-digit",
  }).format(date);
}

function getStatusClass(status: RequestForQuotationStatus) {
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

export default function RequestForQuotationDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [rfq, setRfq] = useState<RequestForQuotation | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadRfq() {
      if (!id) return;

      try {
        const result = await getRequestForQuotation(id);

        if (cancelled) return;

        setRfq(result);
        setError("");
      } catch (err) {
        if (cancelled) return;

        setError(getErrorMessage(err, "Unable to load request for quotation."));
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadRfq();

    return () => {
      cancelled = true;
    };
  }, [id]);

  async function reloadRfq() {
    if (!id) return;

    const result = await getRequestForQuotation(id);
    setRfq(result);
  }

  async function handleAction(action: "send" | "close" | "cancel") {
    if (!rfq) return;

    const message =
      action === "send"
        ? `Send RFQ ${rfq.rfqNo}?`
        : action === "close"
          ? `Close RFQ ${rfq.rfqNo}?`
          : `Cancel RFQ ${rfq.rfqNo}? This action cannot be undone.`;

    if (!window.confirm(message)) return;

    try {
      setActionLoading(true);
      setActionError("");
      setSuccessMessage("");

      if (action === "send") {
        await sendRequestForQuotation(rfq.id);
      } else if (action === "close") {
        await closeRequestForQuotation(rfq.id);
      } else {
        await cancelRequestForQuotation(rfq.id);
      }

      await reloadRfq();

      setSuccessMessage(
        action === "send"
          ? "RFQ sent successfully."
          : action === "close"
            ? "RFQ closed successfully."
            : "RFQ cancelled successfully.",
      );
    } catch (err) {
      setActionError(
        getErrorMessage(err, "Unable to update request for quotation."),
      );
    } finally {
      setActionLoading(false);
    }
  }

  function handlePrint() {
    window.print();
  }

  const canSend = rfq?.status === "DRAFT";
  const canClose = rfq?.status === "SENT" || rfq?.status === "RESPONDED";
  const canCancel = rfq?.status === "DRAFT" || rfq?.status === "SENT";

  return (
    <AppShell>
      <div className="space-y-6 pb-10">
        <div className="print:hidden">
          <Link
            href="/request-for-quotations"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Request for Quotations
          </Link>
        </div>

        {loading && (
          <div className="flex min-h-[420px] items-center justify-center rounded-2xl border bg-white print:hidden">
            <div className="flex items-center gap-3 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin" />
              Loading request for quotation...
            </div>
          </div>
        )}

        {!loading && error && (
          <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-700 print:hidden">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">
                Unable to load request for quotation
              </p>
              <p className="mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {!loading && !error && rfq && (
          <>
            {/* SCREEN HEADER */}
            <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between print:hidden">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-primary">Purchasing</p>

                <div className="mt-1 flex flex-wrap items-center gap-3">
                  <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                    {rfq.rfqNo}
                  </h1>

                  <span
                    className={`inline-flex rounded-full px-3 py-1.5 text-xs font-bold ${getStatusClass(rfq.status)}`}
                  >
                    {rfq.status}
                  </span>
                </div>

                <p className="mt-1 text-sm text-slate-500">
                  Review RFQ information and prepare the supplier copy.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
                >
                  <Printer className="h-4 w-4" />
                  Print / Save PDF
                </button>

                {canSend && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => void handleAction("send")}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
                  >
                    {actionLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Send RFQ
                  </button>
                )}

                {canClose && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => void handleAction("close")}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Close RFQ
                  </button>
                )}

                {canCancel && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => void handleAction("cancel")}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    <Ban className="h-4 w-4" />
                    Cancel
                  </button>
                )}
              </div>
            </section>

            {successMessage && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 print:hidden">
                <CheckCircle2 className="h-4 w-4" />
                {successMessage}
              </div>
            )}

            {actionError && (
              <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 print:hidden">
                <XCircle className="h-4 w-4" />
                {actionError}
              </div>
            )}

            {/* SCREEN SUMMARY */}
            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 print:hidden">
              <SummaryCard
                label="Supplier"
                value={rfq.supplier.name}
                icon={<UserRound className="h-4 w-4" />}
              />

              <SummaryCard
                label="Purchase Request"
                value={rfq.purchaseRequest.requestNo}
                icon={<FileText className="h-4 w-4" />}
                href={`/purchase-requests/${rfq.purchaseRequest.id}`}
              />

              <SummaryCard
                label="Branch"
                value={rfq.branch.name}
                icon={<Building2 className="h-4 w-4" />}
              />

              <SummaryCard
                label="Requested Items"
                value={String(rfq.items.length)}
                icon={<Package className="h-4 w-4" />}
              />
            </section>

            {/* RFQ DETAILS */}
            <section className="rounded-2xl border border-slate-200 bg-white shadow-sm print:hidden">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="text-sm font-bold text-slate-900">
                  RFQ Information
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  General information and supplier details.
                </p>
              </div>

              <div className="grid gap-0 sm:grid-cols-2 lg:grid-cols-4">
                <DetailItem label="RFQ Number" value={rfq.rfqNo} />
                <DetailItem
                  label="Purchase Request"
                  value={rfq.purchaseRequest.requestNo}
                />
                <DetailItem
                  label="Issue Date"
                  value={formatDate(rfq.issueDate)}
                  icon={<CalendarDays className="h-4 w-4" />}
                />
                <DetailItem
                  label="Due Date"
                  value={formatDate(rfq.dueDate)}
                  icon={<CalendarDays className="h-4 w-4" />}
                />
                <DetailItem label="Supplier Code" value={rfq.supplier.code} />
                <DetailItem
                  label="Supplier Contact"
                  value={rfq.supplier.contactPerson || "—"}
                />
                <DetailItem
                  label="Contact Number"
                  value={rfq.supplier.contactNumber || "—"}
                />
                <DetailItem
                  label="Supplier Email"
                  value={rfq.supplier.email || "—"}
                />
              </div>
            </section>

            {/* ITEMS */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm print:hidden">
              <div className="border-b border-slate-100 px-5 py-4">
                <div className="flex items-center gap-3">
                  <Package className="h-5 w-5 text-slate-500" />
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Requested Products
                    </h2>
                    <p className="text-xs text-slate-400">
                      Products and quantities requested from this supplier.
                    </p>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] border-collapse">
                  <thead>
                    <tr className="border-b bg-slate-50">
                      <TableHeader>Product</TableHeader>
                      <TableHeader>SKU</TableHeader>
                      <TableHeader align="right">Quantity</TableHeader>
                      <TableHeader>Unit</TableHeader>
                      <TableHeader>Notes</TableHeader>
                    </tr>
                  </thead>

                  <tbody>
                    {rfq.items.map((item) => (
                      <tr key={item.id} className="border-b last:border-0">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {item.product.name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400">
                            {[item.product.brand, item.product.model]
                              .filter(Boolean)
                              .join(" • ")}
                          </p>
                        </td>
                        <td className="px-5 py-4 font-mono text-xs">
                          {item.product.sku}
                        </td>
                        <td className="px-5 py-4 text-right font-semibold">
                          {item.quantity}
                        </td>
                        <td className="px-5 py-4 text-sm">
                          {item.product.unit}
                        </td>
                        <td className="px-5 py-4 text-sm text-slate-500">
                          {item.notes || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* LINKED SUPPLIER QUOTATION */}
            {rfq.supplierQuotation && (
              <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 print:hidden">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-emerald-900">
                      Supplier Quotation Received
                    </h2>
                    <p className="mt-1 text-sm text-emerald-800">
                      {rfq.supplierQuotation.quotationNo ||
                        "Supplier quotation linked"}
                      {" · "}
                      {rfq.supplierQuotation.status || "—"}
                    </p>
                  </div>

                  <Link
                    href={`/supplier-quotations/${rfq.supplierQuotation.id}`}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
                  >
                    <FileText className="h-4 w-4" />
                    View Supplier Quotation
                  </Link>
                </div>
              </section>
            )}

            {/* NOTES */}
            {rfq.notes && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print:hidden">
                <h2 className="text-sm font-bold text-slate-900">RFQ Notes</h2>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                  {rfq.notes}
                </p>
              </section>
            )}

            {/* PRINTABLE SUPPLIER DOCUMENT */}
            <section
              id="rfq-print"
              className="hidden bg-white text-black print:block"
            >
              <div className="mx-auto max-w-full">
                <div className="border-b-2 border-black pb-4 text-center">
                  <h1 className="text-xl font-bold uppercase tracking-wide">
                    {rfq.branch.name}
                  </h1>
                  <p className="mt-1 text-xs">{rfq.branch.code}</p>
                  <h2 className="mt-5 text-2xl font-bold tracking-wider">
                    REQUEST FOR QUOTATION
                  </h2>
                  <p className="mt-1 text-sm font-semibold">SUPPLIER COPY</p>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
                  <div>
                    <p className="font-bold uppercase text-xs">RFQ Number</p>
                    <p className="mt-1 font-semibold">{rfq.rfqNo}</p>
                  </div>
                  <div>
                    <p className="font-bold uppercase text-xs">
                      Purchase Request
                    </p>
                    <p className="mt-1">{rfq.purchaseRequest.requestNo}</p>
                  </div>
                  <div>
                    <p className="font-bold uppercase text-xs">Issue Date</p>
                    <p className="mt-1">{formatDate(rfq.issueDate)}</p>
                  </div>
                  <div>
                    <p className="font-bold uppercase text-xs">
                      Submission Deadline
                    </p>
                    <p className="mt-1">{formatDate(rfq.dueDate)}</p>
                  </div>
                </div>

                <div className="mt-6 border border-black p-3 text-sm">
                  <h3 className="mb-2 font-bold uppercase">
                    Supplier Information
                  </h3>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2">
                    <p>
                      <strong>Supplier:</strong> {rfq.supplier.name}
                    </p>
                    <p>
                      <strong>Supplier Code:</strong> {rfq.supplier.code}
                    </p>
                    <p>
                      <strong>Contact Person:</strong>{" "}
                      {rfq.supplier.contactPerson || "________________"}
                    </p>
                    <p>
                      <strong>Contact Number:</strong>{" "}
                      {rfq.supplier.contactNumber || "________________"}
                    </p>
                    <p className="col-span-2">
                      <strong>Address:</strong>{" "}
                      {rfq.supplier.address ||
                        "________________________________________"}
                    </p>
                    <p className="col-span-2">
                      <strong>Email:</strong>{" "}
                      {rfq.supplier.email ||
                        "________________________________________"}
                    </p>
                  </div>
                </div>

                <div className="mt-6 text-sm leading-6">
                  Please provide your best quotation for the following requested
                  products. Kindly indicate your unit price, availability, and
                  other relevant terms.
                </div>

                <table className="mt-4 w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100">
                      <PrintHeader>No.</PrintHeader>
                      <PrintHeader>Product / Description</PrintHeader>
                      <PrintHeader align="right">Quantity</PrintHeader>
                      <PrintHeader>Unit</PrintHeader>
                      <PrintHeader align="right">Unit Price</PrintHeader>
                      <PrintHeader align="right">Amount</PrintHeader>
                    </tr>
                  </thead>
                  <tbody>
                    {rfq.items.map((item, index) => (
                      <tr key={item.id}>
                        <PrintCell>{index + 1}</PrintCell>
                        <PrintCell>
                          <p className="font-semibold">{item.product.name}</p>
                          <p className="mt-0.5 text-[10px]">
                            SKU: {item.product.sku}
                          </p>
                          {(item.product.brand || item.product.model) && (
                            <p className="text-[10px]">
                              {[item.product.brand, item.product.model]
                                .filter(Boolean)
                                .join(" • ")}
                            </p>
                          )}
                          {item.notes && (
                            <p className="mt-1 italic">Note: {item.notes}</p>
                          )}
                        </PrintCell>
                        <PrintCell align="right">{item.quantity}</PrintCell>
                        <PrintCell>{item.product.unit}</PrintCell>
                        <PrintCell align="right">
                          &nbsp;
                          <div className="h-6" />
                        </PrintCell>
                        <PrintCell align="right">
                          &nbsp;
                          <div className="h-6" />
                        </PrintCell>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="mt-4 ml-auto w-64 border border-black p-3 text-sm">
                  <div className="flex justify-between font-bold">
                    <span>Total Quotation Amount:</span>
                    <span>________________</span>
                  </div>
                </div>

                <div className="mt-7 space-y-4 text-sm">
                  <h3 className="font-bold uppercase">
                    Supplier Quotation Details
                  </h3>

                  <div className="grid grid-cols-2 gap-x-8 gap-y-4">
                    <div>
                      <p className="font-semibold">Quotation Validity</p>
                      <p className="mt-2">____________________________</p>
                    </div>
                    <div>
                      <p className="font-semibold">Delivery Lead Time</p>
                      <p className="mt-2">____________________________</p>
                    </div>
                    <div>
                      <p className="font-semibold">Warranty</p>
                      <p className="mt-2">____________________________</p>
                    </div>
                    <div>
                      <p className="font-semibold">Payment Terms</p>
                      <p className="mt-2">____________________________</p>
                    </div>
                  </div>
                </div>

                {rfq.notes && (
                  <div className="mt-6 border border-black p-3 text-sm">
                    <p className="font-bold">Additional Instructions</p>
                    <p className="mt-2 whitespace-pre-wrap">{rfq.notes}</p>
                  </div>
                )}

                <div className="mt-8 grid grid-cols-2 gap-10 text-sm">
                  <div>
                    <p className="font-bold">Prepared By</p>
                    <div className="mt-12 border-t border-black pt-2">
                      Authorized Representative
                    </div>
                  </div>
                  <div>
                    <p className="font-bold">Supplier Confirmation</p>
                    <div className="mt-12 border-t border-black pt-2">
                      Supplier Representative / Signature
                    </div>
                    <p className="mt-3">Date: _______________________</p>
                  </div>
                </div>

                <div className="mt-8 border-t border-black pt-3 text-center text-[10px]">
                  Please return the completed quotation to the requesting branch
                  before the submission deadline.
                </div>
              </div>
            </section>
          </>
        )}

        <style jsx global>{`
          @page {
            size: A4 portrait;
            margin: 14mm;
          }

          @media print {
            html,
            body {
              background: #ffffff !important;
              margin: 0 !important;
              padding: 0 !important;
            }

            body * {
              visibility: hidden !important;
            }

            #rfq-print,
            #rfq-print * {
              visibility: visible !important;
            }

            #rfq-print {
              display: block !important;
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              max-width: none !important;
              color: #000000 !important;
              background: #ffffff !important;
            }

            #rfq-print table {
              width: 100% !important;
              border-collapse: collapse !important;
            }

            #rfq-print th,
            #rfq-print td {
              border: 1px solid #000000 !important;
              padding: 7px !important;
              vertical-align: top !important;
            }

            #rfq-print tr {
              break-inside: avoid;
            }

            #rfq-print h1,
            #rfq-print h2,
            #rfq-print h3 {
              color: #000000 !important;
            }

            * {
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
          }
        `}</style>
      </div>
    </AppShell>
  );
}

function SummaryCard({
  label,
  value,
  icon,
  href,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  href?: string;
}) {
  const content = (
    <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          {label}
        </span>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
          {icon}
        </span>
      </div>
      <p className="mt-3 truncate text-sm font-bold text-slate-900">{value}</p>
    </div>
  );

  return href ? (
    <Link href={href} className="block transition hover:-translate-y-0.5">
      {content}
    </Link>
  ) : (
    content
  );
}

function DetailItem({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="border-b border-slate-100 px-5 py-4">
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <div className="mt-1.5 flex items-center gap-2">
        {icon && <span className="text-slate-400">{icon}</span>}
        <span className="text-sm font-semibold text-slate-800">{value}</span>
      </div>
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
      className={`px-5 py-3 text-[11px] font-bold uppercase tracking-wide text-slate-400 ${
        align === "right" ? "text-right" : "text-left"
      }`}
    >
      {children}
    </th>
  );
}

function PrintHeader({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "right";
}) {
  return (
    <th
      className={`border border-black px-2 py-2 font-bold ${
        align === "right" ? "text-right" : "text-left"
      }`}
    >
      {children}
    </th>
  );
}

function PrintCell({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "right";
}) {
  return (
    <td
      className={`border border-black px-2 py-2 ${
        align === "right" ? "text-right" : "text-left"
      }`}
    >
      {children}
    </td>
  );
}
