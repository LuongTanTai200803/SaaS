import { describe, expect, it } from 'vitest';
import { getDocumentTypeLabel } from './documentTypeLabel';

describe('getDocumentTypeLabel', () => {
  it('converts a document type code to its Vietnamese display label', () => {
    expect(getDocumentTypeLabel('BAO_CAO')).toBe('Báo cáo');
  });

  it('preserves labels and unknown values', () => {
    expect(getDocumentTypeLabel('Báo cáo')).toBe('Báo cáo');
    expect(getDocumentTypeLabel('CUSTOM_TYPE')).toBe('CUSTOM_TYPE');
  });
});
