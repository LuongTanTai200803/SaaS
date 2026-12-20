import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderPdfToImages } from './pdfRenderer';

const pdfjs = vi.hoisted(() => ({ getDocument: vi.fn(), GlobalWorkerOptions: { workerSrc: '' } }));
vi.mock('pdfjs-dist', () => pdfjs);
vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({ default: '/mock-worker.mjs' }));

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

describe('renderPdfToImages', () => {
  it('renders each page in order at scale 2 and converts it to PNG', async () => {
    const context = {};
    const canvases: Array<{ width: number; height: number }> = [];
    vi.stubGlobal('document', {
      createElement: vi.fn(() => {
        const canvas = {
          width: 0,
          height: 0,
          getContext: vi.fn(() => context),
          toBlob: (callback: (blob: Blob) => void, type: string) => callback(new Blob(['image'], { type })),
        };
        canvases.push(canvas);
        return canvas;
      }),
    });
    const pages = [1, 2].map(index => ({
      getViewport: vi.fn(() => ({ width: index * 100, height: index * 200 })),
      render: vi.fn(() => ({ promise: Promise.resolve() })),
    }));
    const getPage = vi.fn(async (index: number) => pages[index - 1]);
    pdfjs.getDocument.mockReturnValue({ promise: Promise.resolve({ numPages: 2, getPage }) });

    const result = await renderPdfToImages(new File(['fixture'], 'scan.pdf'));

    expect(getPage.mock.calls).toEqual([[1], [2]]);
    expect(result.map(page => page.pageIndex)).toEqual([1, 2]);
    expect(result.map(page => page.image.type)).toEqual(['image/png', 'image/png']);
    expect(pages[0].getViewport).toHaveBeenCalledWith({ scale: 2 });
    expect(pages[0].render).toHaveBeenCalledWith({
      canvasContext: context, viewport: { width: 100, height: 200 },
    });
    expect(canvases.map(({ width, height }) => [width, height])).toEqual([[100, 200], [200, 400]]);
  });

  it('rejects when the canvas context is unavailable', async () => {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
    pdfjs.getDocument.mockReturnValue({
      promise: Promise.resolve({
        numPages: 1,
        getPage: async () => ({ getViewport: () => ({ width: 1, height: 1 }) }),
      }),
    });
    await expect(renderPdfToImages(new File(['fixture'], 'scan.pdf')))
      .rejects.toThrow('Không tạo được canvas context');
  });

  it('rejects when a page cannot be converted to an image', async () => {
    vi.stubGlobal('document', {
      createElement: () => ({ getContext: () => ({}), toBlob: (callback: (blob: null) => void) => callback(null) }),
    });
    pdfjs.getDocument.mockReturnValue({
      promise: Promise.resolve({
        numPages: 1,
        getPage: async () => ({
          getViewport: () => ({ width: 1, height: 1 }),
          render: () => ({ promise: Promise.resolve() }),
        }),
      }),
    });
    await expect(renderPdfToImages(new File(['fixture'], 'scan.pdf')))
      .rejects.toThrow('Không tạo được ảnh trang 1');
  });
});
