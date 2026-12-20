import axios, { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axiosClient, { getApiErrorMessage } from './axiosClient';
import { aiApi } from './aiApi';
import { fileApi } from './fileApi';
import { sessionApi } from './sessionAPi';
import { userApi } from './userApi';
import { adminApi } from './adminApi';

const originalAdapter = axiosClient.defaults.adapter;
let token: string | null;
let dispatchEvent: ReturnType<typeof vi.fn>;
let alert: ReturnType<typeof vi.fn>;

beforeEach(() => {
  token = 'test-token-only';
  dispatchEvent = vi.fn();
  alert = vi.fn();
  vi.stubGlobal('localStorage', {
    getItem: vi.fn((key: string) => key === 'access_token' ? token : null),
    removeItem: vi.fn((key: string) => { if (key === 'access_token') token = null; }),
  });
  vi.stubGlobal('window', { dispatchEvent, location: { pathname: '/', href: '' } });
  vi.stubGlobal('alert', alert);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  axiosClient.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function respondWith(data: unknown, capture: (config: InternalAxiosRequestConfig) => void): AxiosAdapter {
  return async config => {
    capture(config);
    return { data, status: 200, statusText: 'OK', headers: {}, config };
  };
}

describe('API clients with an in-memory Axios adapter', () => {
  it('requests payment transactions from the user and admin endpoints', async () => {
    const requests: InternalAxiosRequestConfig[] = [];
    const payload = { success: true, data: [{ id: 1, invoiceId: 'invoice-1', amount: 125000 }] };
    axiosClient.defaults.adapter = respondWith(payload, config => requests.push(config));

    expect(await userApi.getPaymentTransactions()).toEqual(payload);
    expect(await adminApi.getPaymentTransactions()).toEqual(payload);
    expect(requests.map(request => request.url)).toEqual([
      '/users/transactions', '/admin/payment/transactions',
    ]);
    expect(requests.every(request => request.headers.get('Authorization') === 'Bearer test-token-only')).toBe(true);
  });

  it('requests a PDF export as an authenticated blob', async () => {
    const pdf = new Blob(['%PDF-test'], { type: 'application/pdf' });
    const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: pdf });

    await fileApi.exportWordDraft({ sessionUuid: 'session-1', exportFormat: 'PDF' });

    expect(post).toHaveBeenCalledWith(
      expect.stringMatching(/\/export\/download$/),
      { sessionUuid: 'session-1', exportFormat: 'PDF' },
      expect.objectContaining({
        responseType: 'blob',
        headers: { Authorization: 'Bearer test-token-only' },
      }),
    );
  });

  it('sends an authenticated upload and returns the response body', async () => {
    const form = new FormData();
    form.append('sessionUuid', 'session-1');
    let request: InternalAxiosRequestConfig | undefined;
    axiosClient.defaults.adapter = respondWith({ fileId: 'file-1' }, config => { request = config; });

    const response = await fileApi.uploadFiles(form);

    expect(response).toEqual({ fileId: 'file-1' });
    expect(request?.method).toBe('post');
    expect(request?.url).toBe('/files/upload');
    expect(request?.data).toBe(form);
    expect(request?.headers.get('Authorization')).toBe('Bearer test-token-only');
  });

  it('sends template selection and session draft requests with their payloads', async () => {
    const requests: InternalAxiosRequestConfig[] = [];
    axiosClient.defaults.adapter = respondWith({ success: true }, config => requests.push(config));
    const template = { sessionUuid: 'session-1', topicCode: 'BAO_CAO', templateCode: 'TEMPLATE_1' };
    const draft = { sessionUuid: 'session-1', editorText: 'draft', formData: {}, fieldCode: 'MAIN_CONTENT' };

    await aiApi.selectTemplate(template);
    await sessionApi.saveDraft(draft);

    expect(requests.map(request => [request.method, request.url])).toEqual([
      ['post', '/ai/templates/select'], ['put', '/drafts'],
    ]);
    expect(JSON.parse(requests[0].data)).toEqual(template);
    expect(JSON.parse(requests[1].data)).toEqual(draft);
  });

  it('clears authentication and propagates a 401 error', async () => {
    axiosClient.defaults.adapter = async config => {
      throw new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, undefined, {
        data: { message: 'expired' }, status: 401, statusText: 'Unauthorized', headers: {}, config,
      });
    };

    await expect(aiApi.getTemplates('BAO_CAO')).rejects.toMatchObject({
      response: { status: 401, data: { message: 'expired' } },
    });
    expect(token).toBeNull();
    expect(dispatchEvent).toHaveBeenCalledOnce();
    expect(dispatchEvent.mock.calls[0][0].type).toBe('auth-changed');
  });

  it('alerts on a server error and preserves the backend message', async () => {
    axiosClient.defaults.adapter = async config => {
      throw new AxiosError('Server error', 'ERR_BAD_RESPONSE', config, undefined, {
        data: { message: 'server failed' }, status: 500, statusText: 'Error', headers: {}, config,
      });
    };
    let receivedError: unknown;
    try {
      await fileApi.getScanStatus('file-1');
    } catch (error) {
      receivedError = error;
    }
    expect(receivedError).toBeDefined();
    expect(getApiErrorMessage(receivedError)).toBe('server failed');
    expect(alert).toHaveBeenCalledOnce();
  });
});
