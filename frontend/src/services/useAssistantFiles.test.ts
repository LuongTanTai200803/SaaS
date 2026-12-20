import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SetStateAction } from 'react';
import type { UploadingFile } from './fileUpload';
import type { FileCategory } from './useAssistantFiles';
import { uploadFileToServer } from './fileUpload';
import { useAssistantFiles } from './useAssistantFiles';
import { fileApi } from '../api/fileApi';

type FilesMap = Record<FileCategory, UploadingFile[]>;
const state = vi.hoisted(() => ({ value: undefined as FilesMap | undefined }));

vi.mock('react', () => ({
  useState: (initial: FilesMap) => {
    state.value ??= initial;
    return [state.value, (update: SetStateAction<FilesMap>) => {
      state.value = typeof update === 'function' ? update(state.value ?? initial) : update;
    }];
  },
}));

vi.mock('./pdfRenderer', () => ({ renderPdfToImages: vi.fn() }));
vi.mock('../api/fileApi', () => ({
  fileApi: { uploadFiles: vi.fn(), scanDocumentBatch: vi.fn(), getScanStatus: vi.fn() },
}));

vi.mock('./fileUpload', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./fileUpload')>();
  return {
    ...actual,
    uploadFileToServer: vi.fn(),
    deleteFileFromServer: vi.fn(),
  };
});

describe('useAssistantFiles', () => {
  beforeEach(() => {
    state.value = undefined;
    vi.resetAllMocks();
  });

  it('passes the session, field code and working callbacks to upload', async () => {
    vi.mocked(uploadFileToServer).mockImplementation(async (item, _category, _session, _field, progress, status, extraction) => {
      progress(item.id, 50);
      status(item.id, 'SUCCESS', 'server-id');
      extraction?.(item.id, { fileId: 'server-id', extractionStatus: 'EXTRACTED', rawText: 'text' });
    });
    const file = new File(['test'], 'example.pdf', { type: 'application/pdf' });

    useAssistantFiles('session-1').handleUpload('LEGAL', [file]);

    expect(uploadFileToServer).toHaveBeenCalledWith(
      expect.objectContaining({ file }), 'LEGAL', 'session-1', 'LEGAL_BASIS',
      expect.any(Function), expect.any(Function), expect.any(Function),
    );
    const hook = useAssistantFiles('session-1');
    expect(hook.getFiles('LEGAL')).toEqual([expect.objectContaining({
      file, progress: 50, status: 'SUCCESS', backendFileId: 'server-id',
      extractionStatus: 'EXTRACTED', rawText: 'text',
    })]);
    expect(hook.getBackendPayload().LEGAL).toEqual(['server-id']);
  });

  it('uploads outlines as template files with the OUTLINE field code', () => {
    vi.mocked(uploadFileToServer).mockResolvedValue({});
    const file = new File(['test'], 'outline.docx');

    useAssistantFiles('session-1').handleUpload('OUTLINE', [file]);

    expect(uploadFileToServer).toHaveBeenCalledWith(
      expect.objectContaining({ file }), 'TEMPLATE', 'session-1', 'OUTLINE',
      expect.any(Function), expect.any(Function), expect.any(Function),
    );
  });

  it('sends the session and field code through the real upload helper', async () => {
    const actual = await vi.importActual<typeof import('./fileUpload')>('./fileUpload');
    vi.mocked(uploadFileToServer).mockImplementation(actual.uploadFileToServer);
    vi.mocked(fileApi.uploadFiles).mockResolvedValue({
      fileId: 'server-id', extractionStatus: 'EXTRACTED', rawText: 'text',
    } as never);

    useAssistantFiles('session-1').handleUpload('LEGAL', [new File(['test'], 'example.pdf')]);

    await vi.waitFor(() => expect(useAssistantFiles('session-1').getFiles('LEGAL')[0]?.status).toBe('SUCCESS'));
    const formData = vi.mocked(fileApi.uploadFiles).mock.calls[0][0];
    expect(formData.get('sessionUuid')).toBe('session-1');
    expect(formData.get('fieldCode')).toBe('LEGAL_BASIS');
    expect(formData.get('category')).toBe('LEGAL');
  });

  it('reports a missing session without attempting an upload', () => {
    const file = new File(['test'], 'example.pdf');

    useAssistantFiles(null).handleUpload('CONTENT', [file]);

    expect(uploadFileToServer).not.toHaveBeenCalled();
    expect(useAssistantFiles(null).getFiles('CONTENT')).toEqual([expect.objectContaining({
      status: 'FAILED', error: 'Vui lòng chọn hoặc tạo phiên trước khi tải tệp.',
    })]);
  });

  it('handles a rejected upload after the status callback reports failure', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(uploadFileToServer).mockImplementation(async (item, _category, _session, _field, _progress, status) => {
      status(item.id, 'FAILED', undefined, 'network error');
      throw new Error('network error');
    });

    useAssistantFiles('session-1').handleUpload('CONTENT', [new File(['test'], 'example.pdf')]);
    await vi.waitFor(() => expect(log).toHaveBeenCalled());

    expect(useAssistantFiles('session-1').getFiles('CONTENT')).toEqual([expect.objectContaining({
      status: 'FAILED', error: 'network error',
    })]);
    log.mockRestore();
  });
});
