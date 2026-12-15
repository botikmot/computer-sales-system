import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import { UserRole, Prisma } from '@computer-sales/database';

import { BranchAccessService } from '../auth/branch-access.service.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.js';
import { PrismaService } from '../database/prisma.service.js';

import { CreateSupplierQuotationDto } from './dto/create-supplier-quotation.dto.js';
import { SupplierQuotationQueryDto } from './dto/supplier-quotation-query.dto.js';
import type { PurchaseRequestListResponse } from './purchase-request.types.js';

import type {
  SupplierQuotationListResponse,
  SupplierQuotationRecord,
  SupplierQuotationWithRelations,
} from './supplier-quotation.types.js';

@Injectable()
export class SupplierQuotationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly branchAccessService: BranchAccessService,
  ) {}

  private generateQuotationNo(): string {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');

    const suffix = randomUUID().slice(0, 6).toUpperCase();

    return `SQ-${date}-${suffix}`;
  }

  private validateUniqueProducts(productIds: string[]): void {
    const uniqueProductIds = new Set(productIds);

    if (productIds.length !== uniqueProductIds.size) {
      throw new BadRequestException(
        'Duplicate products are not allowed in a supplier quotation.',
      );
    }
  }

  async create(
    dto: CreateSupplierQuotationDto,
    user: AuthenticatedUser,
  ): Promise<SupplierQuotationWithRelations> {
    this.validateUniqueProducts(dto.items.map((item) => item.productId));

    const rfq = await this.prisma.requestForQuotation.findUnique({
      where: {
        id: dto.requestForQuotationId,
      },
      include: {
        branch: true,
        supplier: true,
        supplierQuotation: true,
        purchaseRequest: {
          include: {
            items: true,
          },
        },
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!rfq) {
      throw new NotFoundException('Request for quotation not found.');
    }

    this.branchAccessService.assertCanAccessBranch(user, rfq.branchId);

    if (rfq.status !== 'SENT') {
      throw new BadRequestException(
        'Only sent RFQs can receive supplier quotations.',
      );
    }

    if (!rfq.supplier.isActive) {
      throw new BadRequestException('The RFQ supplier is inactive.');
    }

    if (rfq.purchaseRequest.status !== 'APPROVED') {
      throw new BadRequestException(
        'The purchase request must be approved before receiving supplier quotations.',
      );
    }

    if (rfq.items.length === 0) {
      throw new BadRequestException(
        'The RFQ does not contain any requested items.',
      );
    }

    if (rfq.supplierQuotation) {
      throw new ConflictException(
        'A supplier quotation already exists for this RFQ.',
      );
    }

    const rfqProductIds = new Set(rfq.items.map((item) => item.productId));

    const submittedProductIds = new Set(
      dto.items.map((item) => item.productId),
    );

    if (
      rfqProductIds.size !== submittedProductIds.size ||
      [...rfqProductIds].some((id) => !submittedProductIds.has(id))
    ) {
      throw new BadRequestException(
        'Quotation items must exactly match the products requested in the RFQ.',
      );
    }

    const inactiveProducts = rfq.items.filter((item) => !item.product.isActive);

    if (inactiveProducts.length > 0) {
      throw new BadRequestException('One or more RFQ products are inactive.');
    }

    const quotationItems = rfq.items.map((rfqItem) => {
      const submittedItem = dto.items.find(
        (item) => item.productId === rfqItem.productId,
      );

      if (!submittedItem) {
        throw new BadRequestException(
          `Missing supplier cost for product ${rfqItem.product.name}.`,
        );
      }

      return {
        productId: rfqItem.productId,
        quantity: rfqItem.quantity,
        unitCost: submittedItem.unitCost,
        subtotal: rfqItem.quantity * submittedItem.unitCost,
      };
    });

    const subtotal = quotationItems.reduce(
      (total, item) => total + item.subtotal,
      0,
    );

    try {
      return await this.prisma.$transaction(async (tx) => {
        const quotation = await tx.supplierQuotation.create({
          data: {
            quotationNo: this.generateQuotationNo(),

            branchId: rfq.branchId,
            supplierId: rfq.supplierId,
            purchaseRequestId: rfq.purchaseRequestId,
            requestForQuotationId: rfq.id,

            status: 'DRAFT',

            quotationDate: dto.quotationDate
              ? new Date(dto.quotationDate)
              : new Date(),

            validUntil: dto.validUntil ? new Date(dto.validUntil) : undefined,

            notes: dto.notes,

            subtotal,
            discount: 0,
            tax: 0,
            total: subtotal,

            items: {
              create: quotationItems,
            },
          },

          include: {
            branch: true,
            supplier: true,
            purchaseRequest: true,
            items: {
              include: {
                product: true,
              },
            },
          },
        });

        await tx.requestForQuotation.update({
          where: {
            id: rfq.id,
          },
          data: {
            status: 'RESPONDED',
          },
        });

        return quotation;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A supplier quotation already exists for this RFQ.',
        );
      }

      throw error;
    }
  }

  async findOne(
    id: string,
    user: AuthenticatedUser,
  ): Promise<SupplierQuotationWithRelations> {
    const quotation = await this.prisma.supplierQuotation.findUnique({
      where: {
        id,
      },
      include: {
        branch: true,
        supplier: true,
        purchaseRequest: true,

        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!quotation) {
      throw new NotFoundException('Supplier quotation not found.');
    }

    this.branchAccessService.assertCanAccessBranch(user, quotation.branchId);

    return quotation;
  }

  async findAll(
    query: SupplierQuotationQueryDto,
    user: AuthenticatedUser,
  ): Promise<SupplierQuotationListResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    this.branchAccessService.assertCanAccessOptionalBranch(
      user,
      user.role === UserRole.ADMIN ? query.branchId : user.branchId,
    );

    const where: Prisma.SupplierQuotationWhereInput = {};

    if (query.search?.trim()) {
      const search = query.search.trim();

      where.OR = [
        {
          quotationNo: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          notes: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          supplier: {
            name: {
              contains: search,
              mode: 'insensitive',
            },
          },
        },
        {
          supplier: {
            code: {
              contains: search,
              mode: 'insensitive',
            },
          },
        },
        {
          purchaseRequest: {
            requestNo: {
              contains: search,
              mode: 'insensitive',
            },
          },
        },
      ];
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.purchaseRequestId) {
      where.purchaseRequestId = query.purchaseRequestId;
    }

    if (user.role === UserRole.ADMIN) {
      if (query.branchId) {
        where.branchId = query.branchId;
      }
    } else {
      where.branchId = user.branchId!;
    }

    const allowedSortFields = [
      'quotationNo',
      'quotationDate',
      'validUntil',
      'status',
      'total',
      'createdAt',
    ] as const;

    const sortBy = allowedSortFields.includes(
      query.sortBy as (typeof allowedSortFields)[number],
    )
      ? query.sortBy!
      : 'createdAt';

    const sortOrder = query.sortOrder ?? 'desc';

    const orderBy: Prisma.SupplierQuotationOrderByWithRelationInput = {
      [sortBy]: sortOrder,
    };

    const [data, total] = await Promise.all([
      this.prisma.supplierQuotation.findMany({
        where,
        orderBy,
        skip,
        take: limit,

        include: {
          branch: true,
          supplier: true,
          purchaseRequest: true,

          items: {
            include: {
              product: true,
            },
          },
        },
      }),

      this.prisma.supplierQuotation.count({
        where,
      }),
    ]);

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async receive(
    id: string,
    user: AuthenticatedUser,
  ): Promise<SupplierQuotationRecord> {
    const quotation = await this.findOne(id, user);

    if (quotation.status !== 'DRAFT') {
      throw new BadRequestException(
        'Only draft supplier quotations can be received.',
      );
    }

    return this.prisma.supplierQuotation.update({
      where: {
        id,
      },

      data: {
        status: 'RECEIVED',
      },
    });
  }

  async accept(
    id: string,
    user: AuthenticatedUser,
  ): Promise<SupplierQuotationRecord> {
    const quotation = await this.findOne(id, user);

    if (quotation.status !== 'RECEIVED') {
      throw new BadRequestException(
        'Only received supplier quotations can be accepted.',
      );
    }

    return this.prisma.supplierQuotation.update({
      where: {
        id,
      },

      data: {
        status: 'ACCEPTED',
      },
    });
  }

  async reject(
    id: string,
    user: AuthenticatedUser,
  ): Promise<SupplierQuotationRecord> {
    const quotation = await this.findOne(id, user);

    if (quotation.status !== 'RECEIVED') {
      throw new BadRequestException(
        'Only received supplier quotations can be rejected.',
      );
    }

    return this.prisma.supplierQuotation.update({
      where: {
        id,
      },

      data: {
        status: 'REJECTED',
      },
    });
  }

  async cancel(
    id: string,
    user: AuthenticatedUser,
  ): Promise<SupplierQuotationRecord> {
    const quotation = await this.findOne(id, user);

    if (quotation.status !== 'DRAFT' && quotation.status !== 'RECEIVED') {
      throw new BadRequestException(
        'Only draft or received supplier quotations can be cancelled.',
      );
    }

    return this.prisma.supplierQuotation.update({
      where: {
        id,
      },

      data: {
        status: 'CANCELLED',
      },
    });
  }

  async findAwaitingPurchaseRequests(
    query: SupplierQuotationQueryDto,
    user: AuthenticatedUser,
  ): Promise<PurchaseRequestListResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    this.branchAccessService.assertCanAccessOptionalBranch(
      user,
      user.role === UserRole.ADMIN ? query.branchId : user.branchId,
    );

    const where: Prisma.PurchaseRequestWhereInput = {
      status: 'APPROVED',
    };

    if (query.search?.trim()) {
      const search = query.search.trim();

      where.OR = [
        {
          requestNo: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          purpose: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          notes: {
            contains: search,
            mode: 'insensitive',
          },
        },
      ];
    }

    if (user.role === UserRole.ADMIN) {
      if (query.branchId) {
        where.branchId = query.branchId;
      }
    } else {
      where.branchId = user.branchId!;
    }

    const [data, total] = await Promise.all([
      this.prisma.purchaseRequest.findMany({
        where,
        orderBy: {
          createdAt: 'desc',
        },
        skip,
        take: limit,
        include: {
          branch: true,
          items: {
            include: {
              product: true,
            },
          },
        },
      }),

      this.prisma.purchaseRequest.count({
        where,
      }),
    ]);

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}
