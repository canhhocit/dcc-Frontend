import { describe, expect, it, vi } from 'vitest';
import { apiClient, ApiClientError, buildApiUrl } from '@/lib/api-client';

describe('apiClient', () => {
  it('builds URLs with query parameters and omits empty params', () => {
    const url = buildApiUrl('/api/v1/audit', { page: 0, size: 25, action: '', status: 'SUCCESS' });
    expect(url).toContain('/api/v1/audit?page=0&size=25&status=SUCCESS');
    expect(url).not.toContain('action=');
  });

  it('unwraps successful ApiResponse envelope', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          data: { status: 'UP', version: '0.1.0', uptimeSeconds: 42, timestamp: '2026-01-01T00:00:00Z' },
          error: null,
          timestamp: '2026-01-01T00:00:00Z',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    const health = await apiClient.getSystemHealth();
    expect(health.status).toBe('UP');
    expect(health.uptimeSeconds).toBe(42);
  });

  it('throws ApiClientError with server code and message on HTTP error response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: false,
          data: null,
          error: {
            code: 'DOCKER_UNAVAILABLE',
            message: 'Docker daemon is not running',
            details: { cli: 'docker' },
          },
          timestamp: '2026-01-01T00:00:00Z',
        }),
        { status: 503, headers: { 'content-type': 'application/json' } },
      ),
    );

    await expect(apiClient.getContainers()).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 503,
      code: 'DOCKER_UNAVAILABLE',
      message: 'Docker daemon is not running',
    });
  });

  it('throws ApiClientError with NETWORK_ERROR when fetch rejects', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));

    try {
      await apiClient.getSystemHealth();
      expect.fail('Expected request to throw');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiClientError);
      expect((err as ApiClientError).code).toBe('NETWORK_ERROR');
      expect((err as ApiClientError).status).toBe(0);
    }
  });

  it('throws ApiClientError when success=false even on HTTP 200', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: false,
          data: null,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid container ID' },
          timestamp: '2026-01-01T00:00:00Z',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    await expect(apiClient.startContainer('bad;id')).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Invalid container ID',
    });
  });
});
