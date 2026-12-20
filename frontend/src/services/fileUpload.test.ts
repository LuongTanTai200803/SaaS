import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fileApi } from '../api/fileApi';
import { renderPdfToImages } from './pdfRenderer';
import { uploadFileToServer, type UploadingFile } from './fileUpload';

vi.mock('../api/fileApi', () => ({
  fileApi: {
    uploadFiles: vi.fn(),
    scanDocumentBatch: vi.fn(),
    getScanStatus: vi.fn(),
  },
}));

vi.mock('./pdfRenderer', () => ({ renderPdfToImages: vi.fn() }));

const mockedApi = vi.mocked(fileApi);
const renderPages = vi.mocked(renderPdfToImages);

function setupUpload() {
  const file = new File(['pdf fixture'], 'example.pdf', { type: 'application/pdf' });
  const item: UploadingFile = { id: 'local-1', file, status: 'PENDING', progress: 0 };
  const progress = vi.fn();
  const status = vi.fn();
  const extraction = vi.fn();
  const start = () =>
    uploadFileToServer(item, 'TEMPLATE', 'session-1', 'TEMPLATE', progress, status, extraction);
  return { file, progress, status, extraction, start };
}

describe('uploadFileToServer', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sends the file and reports progress without rendering a PDF already extracted by the server', async () => {
    const upload = setupUpload();
    mockedApi.uploadFiles.mockImplementation(async (form, onProgress) => {
      expect(form.get('file')).toBe(upload.file);
      expect(form.get('category')).toBe('TEMPLATE');
      expect(form.get('sessionUuid')).toBe('session-1');
      expect(form.get('fieldCode')).toBe('TEMPLATE');
      onProgress?.({ loaded: 2, total: 4 });
      return { fileId: 'file-1', extractionStatus: 'EXTRACTED', rawText: 'text' } as never;
    });

    await upload.start();

    expect(upload.progress).toHaveBeenCalledWith('local-1', 50);
    expect(upload.status.mock.calls).toEqual([
      ['local-1', 'UPLOADING'],
      ['local-1', 'SUCCESS', 'file-1'],
    ]);
    expect(upload.extraction).toHaveBeenCalledWith('local-1', expect.objectContaining({
      fileId: 'file-1', extractionStatus: 'EXTRACTED', rawText: 'text',
    }));
    expect(renderPages).not.toHaveBeenCalled();
    expect(mockedApi.scanDocumentBatch).not.toHaveBeenCalled();
  });

  it('sends scanned pages in ordered batches of five and polls only after the final batch', async () => {
    const upload = setupUpload();
    mockedApi.uploadFiles.mockResolvedValue({
      fileId: 'file-1', extractionStatus: 'PROCESSING',
    } as never);
    renderPages.mockResolvedValue(Array.from({ length: 7 }, (_, index) => ({
      pageIndex: index + 1,
      image: new Blob([String(index)], { type: 'image/png' }),
    })));
    mockedApi.scanDocumentBatch.mockResolvedValue({} as never);
    mockedApi.getScanStatus.mockResolvedValue({
      extractionStatus: 'EXTRACTED', fullText: 'scanned text',
    } as never);

    await upload.start();

    expect(renderPages).toHaveBeenCalledWith(upload.file);
    expect(mockedApi.scanDocumentBatch).toHaveBeenCalledTimes(2);
    const [first, last] = mockedApi.scanDocumentBatch.mock.calls.map(([form]) => form);
    expect(first.getAll('pageIndexes')).toEqual(['1', '2', '3', '4', '5']);
    expect(last.getAll('pageIndexes')).toEqual(['6', '7']);
    expect(first.get('isLastBatch')).toBe('false');
    expect(last.get('isLastBatch')).toBe('true');
    expect(last.get('fileId')).toBe('file-1');
    expect(last.get('sessionUuid')).toBe('session-1');
    expect(first.getAll('images').map(image => (image as File).name)).toEqual([
      'page-1.png', 'page-2.png', 'page-3.png', 'page-4.png', 'page-5.png',
    ]);
    expect(mockedApi.getScanStatus).toHaveBeenCalledWith('file-1');
    expect(mockedApi.scanDocumentBatch.mock.invocationCallOrder[1])
      .toBeLessThan(mockedApi.getScanStatus.mock.invocationCallOrder[0]);
    expect(upload.status).toHaveBeenLastCalledWith('local-1', 'SUCCESS', 'file-1');
    expect(upload.extraction).toHaveBeenLastCalledWith('local-1', expect.objectContaining({
      extractionStatus: 'EXTRACTED', rawText: 'scanned text',
    }));
  });

  it('polls again after 30 seconds when processing has not finished', async () => {
    vi.useFakeTimers();
    const upload = setupUpload();
    mockedApi.uploadFiles.mockResolvedValue({ fileId: 'file-1', extractionStatus: 'PROCESSING' } as never);
    renderPages.mockResolvedValue([{ pageIndex: 1, image: new Blob(['page']) }]);
    mockedApi.scanDocumentBatch.mockResolvedValue({} as never);
    mockedApi.getScanStatus
      .mockResolvedValueOnce({ extractionStatus: 'PROCESSING' } as never)
      .mockResolvedValueOnce({ extractionStatus: 'EXTRACTED', fullText: 'done' } as never);

    const pending = upload.start();
    await vi.advanceTimersByTimeAsync(29_999);
    expect(mockedApi.getScanStatus).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(mockedApi.getScanStatus).toHaveBeenCalledTimes(2);
    expect(upload.status).toHaveBeenLastCalledWith('local-1', 'SUCCESS', 'file-1');
  });

  it('reports extraction failure and stops polling', async () => {
    const upload = setupUpload();
    mockedApi.uploadFiles.mockResolvedValue({ fileId: 'file-1', extractionStatus: 'PROCESSING' } as never);
    renderPages.mockResolvedValue([{ pageIndex: 1, image: new Blob(['page']) }]);
    mockedApi.scanDocumentBatch.mockResolvedValue({} as never);
    mockedApi.getScanStatus.mockResolvedValue({
      extractionStatus: 'FAILED', extractionError: 'recognition failed',
    } as never);

    await upload.start();

    expect(upload.status).toHaveBeenLastCalledWith('local-1', 'FAILED', 'file-1', 'recognition failed');
    expect(upload.extraction).toHaveBeenLastCalledWith('local-1', expect.objectContaining({
      extractionStatus: 'FAILED', rawText: null, extractionError: 'recognition failed',
    }));
    expect(mockedApi.getScanStatus).toHaveBeenCalledTimes(1);
  });

  it('reports timeout after ten unsuccessful checks', async () => {
    vi.useFakeTimers();
    const upload = setupUpload();
    mockedApi.uploadFiles.mockResolvedValue({ fileId: 'file-1', extractionStatus: 'PROCESSING' } as never);
    renderPages.mockResolvedValue([{ pageIndex: 1, image: new Blob(['page']) }]);
    mockedApi.scanDocumentBatch.mockResolvedValue({} as never);
    mockedApi.getScanStatus.mockResolvedValue({ extractionStatus: 'PROCESSING' } as never);

    const pending = upload.start();
    await vi.runAllTimersAsync();
    await pending;
    expect(mockedApi.getScanStatus).toHaveBeenCalledTimes(10);
    expect(upload.status).toHaveBeenLastCalledWith(
      'local-1', 'FAILED', 'file-1', 'OCR timeout sau 10 lần kiểm tra',
    );
  });

  it('reports a batch request error without polling', async () => {
    const upload = setupUpload();
    mockedApi.uploadFiles.mockResolvedValue({ fileId: 'file-1', extractionStatus: 'PROCESSING' } as never);
    renderPages.mockResolvedValue([{ pageIndex: 1, image: new Blob(['page']) }]);
    mockedApi.scanDocumentBatch.mockRejectedValue({ response: { data: { message: 'batch failed' } } });

    await expect(upload.start()).rejects.toBeDefined();
    expect(upload.status).toHaveBeenLastCalledWith('local-1', 'FAILED', undefined, 'batch failed');
    expect(mockedApi.getScanStatus).not.toHaveBeenCalled();
  });

  it('reports a PDF rendering error without sending scan batches', async () => {
    const upload = setupUpload();
    mockedApi.uploadFiles.mockResolvedValue({ fileId: 'file-1', extractionStatus: 'PROCESSING' } as never);
    renderPages.mockRejectedValue(new Error('invalid PDF'));

    await expect(upload.start()).rejects.toThrow('invalid PDF');
    expect(upload.status).toHaveBeenLastCalledWith('local-1', 'FAILED', undefined, 'invalid PDF');
    expect(mockedApi.scanDocumentBatch).not.toHaveBeenCalled();
    expect(mockedApi.getScanStatus).not.toHaveBeenCalled();
  });

  it('reports a polling request error', async () => {
    const upload = setupUpload();
    mockedApi.uploadFiles.mockResolvedValue({ fileId: 'file-1', extractionStatus: 'PROCESSING' } as never);
    renderPages.mockResolvedValue([{ pageIndex: 1, image: new Blob(['page']) }]);
    mockedApi.scanDocumentBatch.mockResolvedValue({} as never);
    mockedApi.getScanStatus.mockRejectedValue(new Error('status unavailable'));

    await expect(upload.start()).rejects.toThrow('status unavailable');
    expect(upload.status).toHaveBeenLastCalledWith('local-1', 'FAILED', undefined, 'status unavailable');
  });

  it('rejects an upload response without a file identifier', async () => {
    const upload = setupUpload();
    mockedApi.uploadFiles.mockResolvedValue({} as never);
    await expect(upload.start()).rejects.toThrow('Upload response không có fileId');
    expect(upload.status).toHaveBeenLastCalledWith(
      'local-1', 'FAILED', undefined, 'Upload response không có fileId',
    );
  });

  it('reports an initial FAILED extraction without starting OCR', async () => {
    const upload = setupUpload();
    mockedApi.uploadFiles.mockResolvedValue({
      fileId: 'file-1', extractionStatus: 'FAILED', extractionError: 'extract failed',
    } as never);
    await upload.start();
    expect(upload.status).toHaveBeenLastCalledWith('local-1', 'FAILED', 'file-1', 'extract failed');
    expect(upload.extraction).toHaveBeenCalledWith('local-1', expect.objectContaining({
      extractionStatus: 'FAILED', extractionError: 'extract failed',
    }));
    expect(renderPages).not.toHaveBeenCalled();
    expect(mockedApi.scanDocumentBatch).not.toHaveBeenCalled();
    expect(mockedApi.getScanStatus).not.toHaveBeenCalled();
  });

  it('reports a fallback message when the initial failure has no error details', async () => {
    const upload = setupUpload();
    mockedApi.uploadFiles.mockResolvedValue({
      fileId: 'file-1', extractionStatus: 'FAILED',
    } as never);

    await upload.start();

    expect(upload.status).toHaveBeenLastCalledWith(
      'local-1', 'FAILED', 'file-1', 'Không thể trích xuất nội dung file',
    );
    expect(upload.extraction).toHaveBeenCalledWith('local-1', expect.objectContaining({
      extractionStatus: 'FAILED', extractionError: 'Không thể trích xuất nội dung file',
    }));
  });
});
