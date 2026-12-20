import type { PaymentTransaction } from '../api/paymentTypes';

interface PaymentHistoryProps {
  transactions: PaymentTransaction[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  dark?: boolean;
}

export function PaymentHistory({ transactions, loading, error, onRetry, dark = false }: PaymentHistoryProps) {
  const muted = dark ? 'text-slate-400' : 'text-slate-500';
  const rows = [...transactions].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
  const statusLabel = (status: string | null) => {
    switch (status?.toUpperCase()) {
      case 'PAID':
      case 'SUCCESS': return 'Thành công';
      case 'PENDING': return 'Đang chờ';
      case 'FAILED': return 'Thất bại';
      default: return status || 'Chưa rõ';
    }
  };
  const formatDate = (value: string | null) => {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString('vi-VN');
  };

  if (loading) return <p className={`p-5 text-sm ${muted}`}>Đang tải lịch sử giao dịch...</p>;
  if (error) return (
    <div role="alert" className="p-5 text-sm text-red-500">
      {error} <button type="button" className="underline" onClick={onRetry}>Thử lại</button>
    </div>
  );
  if (rows.length === 0) return <p className={`p-5 text-sm ${muted}`}>Chưa có giao dịch thanh toán.</p>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className={muted}>
          <tr>
            <th className="px-4 py-3">Mã giao dịch</th>
            {dark && <th className="px-4 py-3">Người dùng</th>}
            <th className="px-4 py-3">Mã hóa đơn</th>
            {dark && <th className="px-4 py-3">Mã Memo</th>}
            <th className="px-4 py-3">Số tiền</th>
            <th className="px-4 py-3">Thời gian</th>
            <th className="px-4 py-3">Trạng thái</th>
          </tr>
        </thead>
        <tbody className={dark ? 'text-slate-200' : 'text-slate-800'}>
          {rows.map(transaction => (
            <tr key={transaction.id} className={dark ? 'border-t border-slate-800' : 'border-t border-gray-100'}>
              <td className="px-4 py-3">{transaction.externalTransactionId || transaction.id}</td>
              {dark && <td className="px-4 py-3">{transaction.userId || '—'}</td>}
              <td className="px-4 py-3">{transaction.invoiceId}</td>
              {dark && <td className="px-4 py-3">{transaction.memoId || '—'}</td>}
              <td className="px-4 py-3">
                {transaction.amount == null ? '—' : `${transaction.amount.toLocaleString('vi-VN')} VND`}
              </td>
              <td className="px-4 py-3">{formatDate(transaction.createdAt)}</td>
              <td className="px-4 py-3">{statusLabel(transaction.status)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
