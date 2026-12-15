import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';

import { UserRole } from '@computer-sales/database';

import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

import type { AuthenticatedUser } from '../auth/types/authenticated-user.js';

import { CreateRequestForQuotationDto } from './dto/create-request-for-quotation.dto.js';
import { RequestForQuotationQueryDto } from './dto/request-for-quotation-query.dto.js';

import type {
  RequestForQuotationListResponse,
  RequestForQuotationRecord,
  RequestForQuotationWithRelations,
} from './request-for-quotation.types.js';

import { RequestForQuotationService } from './request-for-quotation.service.js';

@Controller('request-for-quotations')
export class RequestForQuotationController {
  constructor(
    private readonly requestForQuotationService: RequestForQuotationService,
  ) {}

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.PURCHASING)
  @Post()
  create(
    @Body() dto: CreateRequestForQuotationDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<RequestForQuotationWithRelations> {
    return this.requestForQuotationService.create(dto, user);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.PURCHASING)
  @Get()
  findAll(
    @Query() query: RequestForQuotationQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<RequestForQuotationListResponse> {
    return this.requestForQuotationService.findAll(query, user);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.PURCHASING)
  @Get(':id')
  findOne(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<RequestForQuotationWithRelations> {
    return this.requestForQuotationService.findOne(id, user);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.PURCHASING)
  @Post(':id/send')
  send(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<RequestForQuotationRecord> {
    return this.requestForQuotationService.send(id, user);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.PURCHASING)
  @Post(':id/close')
  close(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<RequestForQuotationRecord> {
    return this.requestForQuotationService.close(id, user);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.PURCHASING)
  @Post(':id/cancel')
  cancel(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<RequestForQuotationRecord> {
    return this.requestForQuotationService.cancel(id, user);
  }
}
