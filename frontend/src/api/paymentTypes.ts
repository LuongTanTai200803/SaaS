export interface PaymentTransaction {
  id: number;
  invoiceId: string;
  externalTransactionId: string | null;
  amount: number | null;
  status: string | null;
  createdAt: string | null;
  userId: string | null;
  memoId: string | null;
}
