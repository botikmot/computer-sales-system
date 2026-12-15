import { apiFetch } from "@/lib/api/client";

export type RequestForQuotationStatus =
  "DRAFT" | "SENT" | "RESPONDED" | "CLOSED" | "CANCELLED";

export type RequestForQuotationProduct = {
  id: string;
  sku: string;
  name: string;
  description?: string | null;
  brand?: string | null;
  model?: string | null;
  unit: string;
  defaultSellingPrice?: string | number | null;
  defaultCostPrice?: string | number | null;
  isActive: boolean;
  trackInventory: boolean;
  categoryId?: string | null;
};

export type RequestForQuotationItem = {
  id: string;
  requestForQuotationId: string;
  productId: string;
  quantity: number;
  notes?: string | null;
  product: RequestForQuotationProduct;
};

export type RequestForQuotationBranch = {
  id: string;
  code: string;
  name: string;
};

export type RequestForQuotationSupplier = {
  id: string;
  code: string;
  name: string;
  contactPerson?: string | null;
  contactNumber?: string | null;
  email?: string | null;
  address?: string | null;
  taxId?: string | null;
  isActive: boolean;
};

export type RequestForQuotationPurchaseRequest = {
  id: string;
  requestNo: string;
  branchId: string;
  status: string;
  purpose?: string | null;
  notes?: string | null;
  createdById?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type RequestForQuotation = {
  id: string;
  rfqNo: string;
  branchId: string;
  supplierId: string;
  purchaseRequestId: string;
  status: RequestForQuotationStatus;
  issueDate: string;
  dueDate?: string | null;
  notes?: string | null;
  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
  branch: RequestForQuotationBranch;
  supplier: RequestForQuotationSupplier;
  purchaseRequest: RequestForQuotationPurchaseRequest;
  createdBy?: unknown;
  items: RequestForQuotationItem[];
  supplierQuotation?: {
    id: string;
    quotationNo?: string;
    status?: string;
  } | null;
};

export type RequestForQuotationQuery = {
  page?: number;
  limit?: number;
  search?: string;
  branchId?: string;
  purchaseRequestId?: string;
  status?: RequestForQuotationStatus;
};

export type RequestForQuotationListResponse = {
  data: RequestForQuotation[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export async function getRequestForQuotations(
  query: RequestForQuotationQuery = {},
): Promise<RequestForQuotationListResponse> {
  const params = new URLSearchParams();

  params.set("page", String(query.page ?? 1));
  params.set("limit", String(query.limit ?? 10));

  if (query.search?.trim()) {
    params.set("search", query.search.trim());
  }

  if (query.branchId) {
    params.set("branchId", query.branchId);
  }

  if (query.purchaseRequestId) {
    params.set("purchaseRequestId", query.purchaseRequestId);
  }

  if (query.status) {
    params.set("status", query.status);
  }

  return apiFetch<RequestForQuotationListResponse>(
    `/request-for-quotations?${params.toString()}`,
  );
}

export async function getRequestForQuotation(
  id: string,
): Promise<RequestForQuotation> {
  return apiFetch<RequestForQuotation>(`/request-for-quotations/${id}`);
}

export type CreateRequestForQuotationPayload = {
  branchId: string;
  supplierId: string;
  purchaseRequestId: string;
  dueDate?: string;
  notes?: string;
};

export async function createRequestForQuotation(
  payload: CreateRequestForQuotationPayload,
): Promise<RequestForQuotation> {
  return apiFetch<RequestForQuotation>("/request-for-quotations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}

export async function sendRequestForQuotation(
  id: string,
): Promise<RequestForQuotation> {
  return apiFetch<RequestForQuotation>(`/request-for-quotations/${id}/send`, {
    method: "POST",
  });
}

export async function closeRequestForQuotation(
  id: string,
): Promise<RequestForQuotation> {
  return apiFetch<RequestForQuotation>(`/request-for-quotations/${id}/close`, {
    method: "POST",
  });
}

export async function cancelRequestForQuotation(
  id: string,
): Promise<RequestForQuotation> {
  return apiFetch<RequestForQuotation>(`/request-for-quotations/${id}/cancel`, {
    method: "POST",
  });
}
