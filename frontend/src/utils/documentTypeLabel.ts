const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  NGHI_QUYET: 'Nghị quyết',
  QUYET_DINH: 'Quyết định',
  CHI_THI: 'Chỉ thị',
  BAO_CAO: 'Báo cáo',
  KE_HOACH: 'Kế hoạch',
  KET_LUAN: 'Kết luận',
};

export function getDocumentTypeLabel(value?: string | null): string {
  if (!value) return '';

  return DOCUMENT_TYPE_LABELS[value.trim().toUpperCase()] ?? value;
}
