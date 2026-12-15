import {
  IsDateString,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class CreateRequestForQuotationDto {
  @IsUUID()
  branchId!: string;

  @IsUUID()
  supplierId!: string;

  @IsUUID()
  purchaseRequestId!: string;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}
