import { RequestForQuotationForm } from "@/features/purchasing/request-for-quotations/request-for-quotation-form";

type NewRequestForQuotationPageProps = {
  searchParams: Promise<{
    purchaseRequestId?: string;
  }>;
};

export default async function NewRequestForQuotationPage({
  searchParams,
}: NewRequestForQuotationPageProps) {
  const params = await searchParams;

  return (
    <RequestForQuotationForm
      initialPurchaseRequestId={params.purchaseRequestId ?? ""}
    />
  );
}
