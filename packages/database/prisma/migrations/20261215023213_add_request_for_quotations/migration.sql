/*
  Warnings:

  - A unique constraint covering the columns `[requestForQuotationId]` on the table `SupplierQuotation` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "RequestForQuotationStatus" AS ENUM ('DRAFT', 'SENT', 'RESPONDED', 'CLOSED', 'CANCELLED');

-- AlterTable
ALTER TABLE "SupplierQuotation" ADD COLUMN     "requestForQuotationId" TEXT;

-- CreateTable
CREATE TABLE "RequestForQuotation" (
    "id" TEXT NOT NULL,
    "rfqNo" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "purchaseRequestId" TEXT NOT NULL,
    "status" "RequestForQuotationStatus" NOT NULL DEFAULT 'DRAFT',
    "issueDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueDate" TIMESTAMP(3),
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RequestForQuotation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequestForQuotationItem" (
    "id" TEXT NOT NULL,
    "requestForQuotationId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "notes" TEXT,

    CONSTRAINT "RequestForQuotationItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RequestForQuotation_rfqNo_key" ON "RequestForQuotation"("rfqNo");

-- CreateIndex
CREATE INDEX "RequestForQuotation_branchId_idx" ON "RequestForQuotation"("branchId");

-- CreateIndex
CREATE INDEX "RequestForQuotation_supplierId_idx" ON "RequestForQuotation"("supplierId");

-- CreateIndex
CREATE INDEX "RequestForQuotation_purchaseRequestId_idx" ON "RequestForQuotation"("purchaseRequestId");

-- CreateIndex
CREATE INDEX "RequestForQuotation_status_idx" ON "RequestForQuotation"("status");

-- CreateIndex
CREATE INDEX "RequestForQuotation_createdAt_idx" ON "RequestForQuotation"("createdAt");

-- CreateIndex
CREATE INDEX "RequestForQuotationItem_requestForQuotationId_idx" ON "RequestForQuotationItem"("requestForQuotationId");

-- CreateIndex
CREATE INDEX "RequestForQuotationItem_productId_idx" ON "RequestForQuotationItem"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "RequestForQuotationItem_requestForQuotationId_productId_key" ON "RequestForQuotationItem"("requestForQuotationId", "productId");

-- CreateIndex
CREATE UNIQUE INDEX "SupplierQuotation_requestForQuotationId_key" ON "SupplierQuotation"("requestForQuotationId");

-- AddForeignKey
ALTER TABLE "RequestForQuotation" ADD CONSTRAINT "RequestForQuotation_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestForQuotation" ADD CONSTRAINT "RequestForQuotation_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestForQuotation" ADD CONSTRAINT "RequestForQuotation_purchaseRequestId_fkey" FOREIGN KEY ("purchaseRequestId") REFERENCES "PurchaseRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestForQuotation" ADD CONSTRAINT "RequestForQuotation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestForQuotationItem" ADD CONSTRAINT "RequestForQuotationItem_requestForQuotationId_fkey" FOREIGN KEY ("requestForQuotationId") REFERENCES "RequestForQuotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestForQuotationItem" ADD CONSTRAINT "RequestForQuotationItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierQuotation" ADD CONSTRAINT "SupplierQuotation_requestForQuotationId_fkey" FOREIGN KEY ("requestForQuotationId") REFERENCES "RequestForQuotation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
