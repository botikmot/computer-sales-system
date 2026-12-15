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

import { CreateRequestForQuotationDto } from './dto/create-request-for-quotation.dto.js';
import { RequestForQuotationQueryDto } from './dto/request-for-quotation-query.dto.js';

import type {
  RequestForQuotationListResponse,
  RequestForQuotationRecord,
  RequestForQuotationWithRelations,
} from './request-for-quotation.types.js';

@Injectable()
export class RequestForQuotationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly branchAccessService: BranchAccessService,
  ) {}

  private generateRfqNo(): string {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const suffix = randomUUID().slice(0, 6).toUpperCase();

    return `RFQ-${date}-${suffix}`;
  }

  private readonly includeRelations = {
    branch: true,
    supplier: true,
    purchaseRequest: true,
    createdBy: true,
    items: {
      include: {
        product: true,
      },
    },
    supplierQuotation: true,
  } satisfies Prisma.RequestForQuotationInclude;

  async create(
    dto: CreateRequestForQuotationDto,
    user: AuthenticatedUser,
  ): Promise<RequestForQuotationWithRelations> {
    // Verify access to the requested branch.
    this.branchAccessService.assertCanAccessBranch(user, dto.branchId);

    const [branch, supplier, purchaseRequest] = await Promise.all([
      this.prisma.branch.findUnique({
        where: {
          id: dto.branchId,
        },
      }),

      this.prisma.supplier.findUnique({
        where: {
          id: dto.supplierId,
        },
      }),

      this.prisma.purchaseRequest.findUnique({
        where: {
          id: dto.purchaseRequestId,
        },
        include: {
          items: {
            include: {
              product: true,
            },
          },
        },
      }),
    ]);

    if (!branch) {
      throw new NotFoundException('Branch not found.');
    }

    if (!supplier || !supplier.isActive) {
      throw new NotFoundException('Supplier not found or inactive.');
    }

    if (!purchaseRequest) {
      throw new NotFoundException('Purchase request not found.');
    }

    if (purchaseRequest.branchId !== dto.branchId) {
      throw new BadRequestException(
        'Purchase request does not belong to the selected branch.',
      );
    }

    // Defense-in-depth branch access validation.
    this.branchAccessService.assertCanAccessBranch(
      user,
      purchaseRequest.branchId,
    );

    if (purchaseRequest.status !== 'APPROVED') {
      throw new BadRequestException(
        'Only approved purchase requests can generate RFQs.',
      );
    }

    if (purchaseRequest.items.length === 0) {
      throw new BadRequestException(
        'Cannot generate an RFQ without purchase request items.',
      );
    }

    // Prevent another active RFQ for the same supplier and PR.
    const existingRfq = await this.prisma.requestForQuotation.findFirst({
      where: {
        supplierId: dto.supplierId,
        purchaseRequestId: dto.purchaseRequestId,
        status: {
          not: 'CANCELLED',
        },
      },
      select: {
        id: true,
        rfqNo: true,
      },
    });

    if (existingRfq) {
      throw new ConflictException(
        `An RFQ (${existingRfq.rfqNo}) already exists for this supplier and purchase request.`,
      );
    }

    try {
      return await this.prisma.requestForQuotation.create({
        data: {
          rfqNo: this.generateRfqNo(),

          branchId: dto.branchId,
          supplierId: dto.supplierId,
          purchaseRequestId: dto.purchaseRequestId,

          status: 'DRAFT',

          issueDate: new Date(),
          dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,

          notes: dto.notes?.trim() || undefined,

          items: {
            create: purchaseRequest.items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              notes: item.notes,
            })),
          },
        },

        include: this.includeRelations,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'An RFQ with the generated reference already exists.',
        );
      }

      throw error;
    }
  }

  async findOne(
    id: string,
    user: AuthenticatedUser,
  ): Promise<RequestForQuotationWithRelations> {
    const rfq = await this.prisma.requestForQuotation.findUnique({
      where: {
        id,
      },
      include: this.includeRelations,
    });

    if (!rfq) {
      throw new NotFoundException('Request for quotation not found.');
    }

    this.branchAccessService.assertCanAccessBranch(user, rfq.branchId);

    return rfq;
  }

  async findAll(
    query: RequestForQuotationQueryDto,
    user: AuthenticatedUser,
  ): Promise<RequestForQuotationListResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    this.branchAccessService.assertCanAccessOptionalBranch(
      user,
      user.role === UserRole.ADMIN ? query.branchId : user.branchId,
    );

    const where: Prisma.RequestForQuotationWhereInput = {};

    if (query.search?.trim()) {
      const search = query.search.trim();

      where.OR = [
        {
          rfqNo: {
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
      'rfqNo',
      'issueDate',
      'dueDate',
      'status',
      'createdAt',
    ] as const;

    const sortBy = allowedSortFields.includes(
      query.sortBy as (typeof allowedSortFields)[number],
    )
      ? query.sortBy!
      : 'createdAt';

    const sortOrder = query.sortOrder ?? 'desc';

    const orderBy: Prisma.RequestForQuotationOrderByWithRelationInput = {
      [sortBy]: sortOrder,
    };

    const [data, total] = await Promise.all([
      this.prisma.requestForQuotation.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: this.includeRelations,
      }),

      this.prisma.requestForQuotation.count({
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

  async send(
    id: string,
    user: AuthenticatedUser,
  ): Promise<RequestForQuotationRecord> {
    const rfq = await this.findOne(id, user);

    if (rfq.status !== 'DRAFT') {
      throw new BadRequestException('Only draft RFQs can be sent.');
    }

    return this.prisma.requestForQuotation.update({
      where: {
        id,
      },
      data: {
        status: 'SENT',
      },
    });
  }

  async close(
    id: string,
    user: AuthenticatedUser,
  ): Promise<RequestForQuotationRecord> {
    const rfq = await this.findOne(id, user);

    if (rfq.status !== 'SENT' && rfq.status !== 'RESPONDED') {
      throw new BadRequestException(
        'Only sent or responded RFQs can be closed.',
      );
    }

    return this.prisma.requestForQuotation.update({
      where: {
        id,
      },
      data: {
        status: 'CLOSED',
      },
    });
  }

  async cancel(
    id: string,
    user: AuthenticatedUser,
  ): Promise<RequestForQuotationRecord> {
    const rfq = await this.findOne(id, user);

    if (rfq.status !== 'DRAFT' && rfq.status !== 'SENT') {
      throw new BadRequestException(
        'Only draft or sent RFQs can be cancelled.',
      );
    }

    return this.prisma.requestForQuotation.update({
      where: {
        id,
      },
      data: {
        status: 'CANCELLED',
      },
    });
  }
}
