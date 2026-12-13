import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  ApiProblemError,
  deleteCommunityBook,
  ensureGuestSession,
  fetchWrappedByYear,
  requestCsvPresignedUrl,
  searchCatalogBooks,
} from '../api/wrappedClient';

function mockJsonResponse(
  body: unknown,
  status = 200,
  contentType = 'application/json'
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': contentType },
  });
}

describe('wrappedClient — sesión firmada, 401 retry, 409 Conflict y RFC 7807', () => {
  const futureExpiry = new Date(Date.now() + 86_400_000).toISOString();
  const sampleSession = {
    userId: '11111111-1111-1111-1111-111111111111',
    signedGuestId: '11111111-1111-1111-1111-111111111111.sig-abc',
    token: 'header.payload.signature-v1',
    expiresInSeconds: 2592000,
    expiresAt: futureExpiry,
  };

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('obtiene sesión firmada mediante POST /api/v1/auth/guest-session preservando el UUID legacy', async () => {
    localStorage.setItem(
      'rw_anonymous_user_id',
      '11111111-1111-1111-1111-111111111111'
    );

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(mockJsonResponse(sampleSession, 201));

    const session = await ensureGuestSession();

    expect(session).toEqual(sampleSession);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/auth/guest-session',
      expect.objectContaining({
        method: 'POST',
        headers: { 'X-User-Id': '11111111-1111-1111-1111-111111111111' },
      })
    );
    expect(localStorage.getItem('rw_guest_session_v1')).toContain(
      'header.payload.signature-v1'
    );
  });

  it('reintenta POST /api/v1/auth/guest-session sin X-User-Id si el backend estricto rechaza con 401 un UUID sin firma', async () => {
    localStorage.setItem(
      'rw_anonymous_user_id',
      'unsigned-legacy-uuid'
    );

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        mockJsonResponse(
          {
            title: 'No autorizado',
            status: 401,
            detail:
              'Sesión no firmada rechazada: se requiere un JWT o Guest UUID firmado',
          },
          401,
          'application/problem+json'
        )
      )
      .mockResolvedValueOnce(mockJsonResponse(sampleSession, 201));

    const session = await ensureGuestSession();

    expect(session).toEqual(sampleSession);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/v1/auth/guest-session',
      expect.objectContaining({
        method: 'POST',
        headers: {},
      })
    );
  });

  it('renueva la sesión automáticamente ante 401 Unauthorized y reintenta la petición una vez', async () => {
    localStorage.setItem('rw_guest_session_v1', JSON.stringify(sampleSession));

    const refreshedSession = {
      ...sampleSession,
      token: 'header.payload.signature-v2',
      signedGuestId: '11111111-1111-1111-1111-111111111111.sig-def',
    };

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      // 1ra llamada a /wrapped/2026 devuelve 401
      .mockResolvedValueOnce(
        mockJsonResponse(
          {
            title: 'No autorizado',
            status: 401,
            detail: 'El token JWT ha expirado',
          },
          401,
          'application/problem+json'
        )
      )
      // Renovación vía /auth/guest-session
      .mockResolvedValueOnce(mockJsonResponse(refreshedSession, 201))
      // Reintento exitoso con el token nuevo
      .mockResolvedValueOnce(
        mockJsonResponse({
          userId: sampleSession.userId,
          year: 2026,
          shareToken: 'rw_2026_abc123',
          summary: {
            totalBooks: 5,
            totalPages: 1500,
            averagePagesPerDay: 4.1,
            averageRatingGiven: 4.5,
          },
          seasonality: {
            topMonth: 'JULY',
            booksPerMonth: [0, 0, 0, 0, 0, 0, 5, 0, 0, 0, 0, 0],
            longestStreakMonths: 1,
          },
          preferences: { topGenres: [], topAuthors: [] },
          archetype: {
            code: 'ECLECTIC_EXPLORER',
            title: 'Explorador Ecléctico',
            description: 'Test',
          },
        })
      );

    const wrapped = await fetchWrappedByYear(2026);

    expect(wrapped.year).toBe(2026);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const retryInit = fetchMock.mock.calls[2][1] as RequestInit;
    expect(retryInit.headers).toMatchObject({
      Authorization: 'Bearer header.payload.signature-v2',
      'X-User-Id': refreshedSession.signedGuestId,
    });
  });

  it('maneja 409 Conflict en requestCsvPresignedUrl con uploadUrl: null', async () => {
    localStorage.setItem('rw_guest_session_v1', JSON.stringify(sampleSession));

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockJsonResponse(
        {
          jobId: '22222222-2222-2222-2222-222222222222',
          uploadUrl: null,
          s3Key: 'uploads/u/j.csv',
          expiresInSeconds: 0,
          status: 'PROCESSING',
        },
        409
      )
    );

    const result = await requestCsvPresignedUrl({
      fileName: 'export.csv',
      fileSha256: 'a'.repeat(64),
      fileSizeBytes: 1024,
      sourceFormat: 'AUTO',
    });

    expect(result.conflict).toBe(true);
    expect(result.data.jobId).toBe('22222222-2222-2222-2222-222222222222');
    expect(result.data.uploadUrl).toBeNull();
  });

  it('parsea errores RFC 7807 ProblemDetail incluyendo fieldErrors en ApiProblemError', async () => {
    localStorage.setItem('rw_guest_session_v1', JSON.stringify(sampleSession));

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockJsonResponse(
        {
          title: 'Bad Request - Validation Error',
          status: 400,
          detail: 'Error de validación en los parámetros de entrada',
          fieldErrors: {
            title: 'El título es obligatorio',
            pageCount: 'must be greater than 0',
          },
        },
        400,
        'application/problem+json'
      )
    );

    await expect(searchCatalogBooks('dune')).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(ApiProblemError);
      const apiErr = err as ApiProblemError;
      expect(apiErr.status).toBe(400);
      expect(apiErr.title).toBe('Bad Request - Validation Error');
      expect(apiErr.fieldErrors).toEqual({
        title: 'El título es obligatorio',
        pageCount: 'must be greater than 0',
      });
      return true;
    });
  });

  it('deleteCommunityBook envía DELETE /api/v1/catalog/books/{id} autenticado y acepta 204 No Content', async () => {
    localStorage.setItem('rw_guest_session_v1', JSON.stringify(sampleSession));

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    await expect(deleteCommunityBook('book-123')).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/catalog/books/book-123',
      expect.objectContaining({
        method: 'DELETE',
        headers: expect.objectContaining({
          Authorization: `Bearer ${sampleSession.token}`,
          'X-User-Id': sampleSession.signedGuestId,
        }),
      })
    );
  });

  it('deleteCommunityBook propaga ApiProblemError ante 403/409 del backend', async () => {
    localStorage.setItem('rw_guest_session_v1', JSON.stringify(sampleSession));

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockJsonResponse(
        {
          title: 'Forbidden',
          status: 403,
          detail: 'Solo el creador puede eliminar este libro',
        },
        403,
        'application/problem+json'
      )
    );

    await expect(deleteCommunityBook('book-999')).rejects.toSatisfy(
      (err: unknown) => {
        expect(err).toBeInstanceOf(ApiProblemError);
        const apiErr = err as ApiProblemError;
        expect(apiErr.status).toBe(403);
        expect(apiErr.detail).toBe('Solo el creador puede eliminar este libro');
        return true;
      }
    );
  });
});
