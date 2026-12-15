import type { Prisma } from '@computer-sales/database';

export type RequestForQuotationWithRelations =
  Prisma.RequestForQuotationGetPayload<{
    include: {
      branch: true;
      supplier: true;
      purchaseRequest: true;
      createdBy: true;
      items: {
        include: {
          product: true;
        };
      };
      supplierQuotation: true;
    };
  }>;

export type RequestForQuotationRecord =
  Prisma.RequestForQuotationGetPayload<{}>;

export type RequestForQuotationListResponse = {
  data: RequestForQuotationWithRelations[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};
