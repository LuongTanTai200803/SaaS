import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PaymentHistory } from './PaymentHistory';

describe('PaymentHistory', () => {
  it('shows transactions newest first with their amount and status', () => {
    const html = renderToStaticMarkup(<PaymentHistory loading={false} error={null} onRetry={vi.fn()} transactions={[
      { id: 1, invoiceId: 'invoice-old', externalTransactionId: null, amount: 100000, status: 'PAID', createdAt: '2026-01-01T10:00:00', userId: 'user-a', memoId: 'memo-a' },
      { id: 2, invoiceId: 'invoice-new', externalTransactionId: 'payment-new', amount: 250000, status: 'FAILED', createdAt: '2026-02-01T10:00:00', userId: 'user-b', memoId: 'memo-b' },
    ]} />);

    expect(html.indexOf('invoice-new')).toBeLessThan(html.indexOf('invoice-old'));
    expect(html).toContain('payment-new');
    expect(html).toContain('250.000 VND');
    expect(html).toContain('Thành công');
    expect(html).toContain('Thất bại');
  });

  it('shows user and memo details to administrators', () => {
    const html = renderToStaticMarkup(<PaymentHistory loading={false} error={null} onRetry={vi.fn()} dark transactions={[
      { id: 1, invoiceId: 'invoice-a', externalTransactionId: null, amount: 100000, status: 'PAID', createdAt: null, userId: 'user-a', memoId: 'memo-a' },
    ]} />);
    expect(html).toContain('user-a');
    expect(html).toContain('memo-a');
  });

  it('distinguishes loading, empty and failed requests', () => {
    const render = (loading: boolean, error: string | null) =>
      renderToStaticMarkup(<PaymentHistory loading={loading} error={error} transactions={[]} onRetry={vi.fn()} />);
    expect(render(true, null)).toContain('Đang tải lịch sử giao dịch');
    expect(render(false, null)).toContain('Chưa có giao dịch thanh toán');
    expect(render(false, 'Không thể tải')).toContain('Thử lại');
  });
});
