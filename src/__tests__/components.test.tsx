import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { SlideGenres } from '../components/stories/SlideGenres';
import { SlideArchetype } from '../components/stories/SlideArchetype';
import { BookDetailModal } from '../components/catalog/BookDetailModal';
import { BookSearchModal } from '../components/catalog/BookSearchModal';
import { CatalogTab } from '../components/catalog/CatalogTab';
import { ManualBookForm } from '../components/catalog/ManualBookForm';
import { CsvDropzone } from '../components/uploader/CsvDropzone';
import { ProgressBar } from '../components/uploader/ProgressBar';
import { BookDto, WrappedPayload } from '../api/wrappedClient';

const fullWrapped: WrappedPayload = {
  userId: '11111111-1111-1111-1111-111111111111',
  year: 2026,
  shareToken: 'rw_2026_abc999',
  summary: {
    totalBooks: 20,
    totalPages: 6400,
    averagePagesPerDay: 17.5,
    averageRatingGiven: 4.4,
  },
  seasonality: {
    topMonth: 'JULY',
    booksPerMonth: [1, 2, 1, 2, 1, 2, 5, 2, 1, 1, 1, 1],
    longestStreakMonths: 12,
  },
  preferences: {
    topGenres: [
      { genre: 'Science Fiction', count: 8, percentage: 40 },
      { genre: 'Fantasy', count: 5, percentage: 25 },
      { genre: 'Horror', count: 3, percentage: 15 },
      { genre: 'Mystery', count: 2, percentage: 10 },
      { genre: 'Non-Fiction', count: 2, percentage: 10 },
    ],
    topAuthors: [
      { author: 'Ursula K. Le Guin', booksRead: 4, totalPages: 1200 },
      { author: 'Isaac Asimov', booksRead: 3, totalPages: 980 },
      { author: 'Mariana Enriquez', booksRead: 3, totalPages: 910 },
      { author: 'Frank Herbert', booksRead: 2, totalPages: 1100 },
      { author: 'Ted Chiang', booksRead: 2, totalPages: 520 },
    ],
  },
  archetype: {
    code: 'ECLECTIC_EXPLORER',
    title: 'Explorador Ecléctico',
    description: 'Navegaste por múltiples géneros.',
  },
};

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Componentes Frontend — Testing Library', () => {
  const validSession = {
    userId: '11111111-1111-1111-1111-111111111111',
    signedGuestId: '11111111-1111-1111-1111-111111111111.sig',
    token: 'h.p.s',
    expiresInSeconds: 2592000,
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  };

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('rw_guest_session_v1', JSON.stringify(validSession));
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('SlideGenres traduce el mes pico al español y muestra hasta 5 géneros y 5 autores', () => {
    render(<SlideGenres data={fullWrapped} />);

    expect(screen.getByText(/Mes pico: Julio/i)).toBeInTheDocument();
    expect(screen.getByText('Science Fiction')).toBeInTheDocument();
    expect(screen.getByText('Non-Fiction')).toBeInTheDocument();
    expect(screen.getByText('#1 Ursula K. Le Guin')).toBeInTheDocument();
    expect(screen.getByText('#5 Ted Chiang')).toBeInTheDocument();
  });

  it('SlideArchetype en vista compartida no llama a POST /share y muestra CTA a /', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    render(
      <SlideArchetype
        data={fullWrapped}
        isSharedView
        onExportImage={vi.fn().mockResolvedValue(undefined)}
      />
    );

    const ctaLink = screen.getByRole('link', {
      name: /Crea tu propio Reading Wrapped/i,
    });
    expect(ctaLink).toHaveAttribute('href', '/');

    fireEvent.click(
      screen.getByRole('button', { name: /Copiar enlace público/i })
    );

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        expect.stringContaining('/share/rw_2026_abc999')
      );
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('BookSearchModal carga recientes al abrir (q="") y permite seleccionar un libro existente', async () => {
    const sampleBook: BookDto = {
      id: 'book-1',
      isbn13: '9789878433127',
      title: 'Nuestra parte de noche',
      author: 'Mariana Enriquez',
      genres: ['Horror'],
      pageCount: 672,
      needsEnrichment: false,
      source: 'COMMUNITY',
    };

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(mockJsonResponse([sampleBook]));

    const onSelectBook = vi.fn();

    render(
      <BookSearchModal
        onClose={vi.fn()}
        onSelectBook={onSelectBook}
        onCreateNewBook={vi.fn()}
      />
    );

    const bookButton = await screen.findByText('Nuestra parte de noche');
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/catalog/books/search?q=',
      expect.anything()
    );

    fireEvent.click(bookButton);
    expect(onSelectBook).toHaveBeenCalledWith(sampleBook);
  });

  it('CsvDropzone rechaza archivos vacíos (0 bytes) vía Drag & Drop', () => {
    render(<CsvDropzone onOpenWrapped={vi.fn()} />);

    const dropLabel = screen.getByText(/Arrastra o sube tu historial/i).closest('label');
    expect(dropLabel).not.toBeNull();

    const emptyCsv = new File([], 'empty.csv', { type: 'text/csv' });
    fireEvent.drop(dropLabel!, {
      dataTransfer: { files: [emptyCsv] },
    });

    expect(screen.getByText(/está vacío \(0 bytes\)/i)).toBeInTheDocument();
  });

  it('ProgressBar tolera un error transitorio de red y completa cuando el job llega a COMPLETED', async () => {
    const onCompleted = vi.fn();
    const onFailed = vi.fn();

    vi.spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(
        mockJsonResponse({
          jobId: 'job-123',
          status: 'COMPLETED',
          totalRows: 10,
          processedRows: 10,
          failedRows: 0,
          progressPercentage: 100,
          errors: [],
          createdAt: new Date().toISOString(),
        })
      );

    render(
      <ProgressBar
        jobId="job-123"
        onCompleted={onCompleted}
        onFailed={onFailed}
      />
    );

    expect(
      await screen.findByText(/Conexión inestable\. Reintentando consulta \(1\/3\)/i)
    ).toBeInTheDocument();

    await waitFor(
      () => {
        expect(onCompleted).toHaveBeenCalledWith(
          expect.objectContaining({ status: 'COMPLETED', processedRows: 10 })
        );
      },
      { timeout: 3500 }
    );
    expect(onFailed).not.toHaveBeenCalled();
  });

  it('ManualBookForm permite eliminar un libro propio tras confirmar y llama a onDeleted', async () => {
    const ownedBook: BookDto = {
      id: 'book-owned-1',
      isbn13: 'SYNTH-123456',
      title: 'Fanzine Local',
      author: 'Autor Indie',
      genres: ['Indie'],
      pageCount: 120,
      needsEnrichment: false,
      source: 'COMMUNITY',
      createdByUserId: validSession.userId,
    };

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const onDeleted = vi.fn();

    render(
      <ManualBookForm
        initialBook={ownedBook}
        currentUserId={validSession.userId}
        onClose={vi.fn()}
        onCreated={vi.fn()}
        onDeleted={onDeleted}
      />
    );

    const deleteTrigger = screen.getByRole('button', {
      name: /Eliminar libro del catálogo/i,
    });
    fireEvent.click(deleteTrigger);

    expect(
      screen.getByRole('alertdialog', {
        name: /Confirmar eliminación del libro/i,
      })
    ).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Sí, eliminar/i }));

    await waitFor(() => {
      expect(onDeleted).toHaveBeenCalledWith('book-owned-1');
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/catalog/books/book-owned-1',
      expect.objectContaining({ method: 'DELETE' })
    );
  });

  it('ManualBookForm oculta el botón de eliminar si el libro fue creado por otro usuario', () => {
    const otherUserBook: BookDto = {
      id: 'book-other-2',
      isbn13: '9789878433127',
      title: 'Libro de Otro Usuario',
      author: 'Alguien Más',
      genres: ['Fiction'],
      needsEnrichment: false,
      source: 'COMMUNITY',
      createdByUserId: '99999999-9999-9999-9999-999999999999',
    };

    render(
      <ManualBookForm
        initialBook={otherUserBook}
        currentUserId={validSession.userId}
        onClose={vi.fn()}
        onCreated={vi.fn()}
        onDeleted={vi.fn()}
      />
    );

    expect(
      screen.queryByRole('button', { name: /Eliminar libro del catálogo/i })
    ).not.toBeInTheDocument();
  });

  it('ManualBookForm bloquea el envío ante un ISBN inválido y normaliza uno válido con guiones', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const onCreated = vi.fn();

    render(
      <ManualBookForm
        onClose={vi.fn()}
        onCreated={onCreated}
      />
    );

    fireEvent.change(
      screen.getByPlaceholderText(/Nuestra parte de noche/i),
      { target: { value: 'Mi Libro Indie' } }
    );
    fireEvent.change(
      screen.getByPlaceholderText(/Mariana Enriquez/i),
      { target: { value: 'Autor Prueba' } }
    );
    const isbnInput = screen.getByLabelText(/ISBN \(Opcional\)/i);
    fireEvent.change(isbnInput, { target: { value: 'cualquier cosa 123' } });

    fireEvent.click(screen.getByRole('button', { name: /Guardar Libro/i }));

    expect(
      await screen.findByText(/Revisá el ISBN ingresado antes de guardar/i)
    ).toBeInTheDocument();
    expect(isbnInput).toHaveAttribute('aria-invalid', 'true');
    expect(fetchSpy).not.toHaveBeenCalled();

    const createdBook: BookDto = {
      id: 'book-new-1',
      isbn13: '9789878433127',
      title: 'Mi Libro Indie',
      author: 'Autor Prueba',
      genres: ['Fiction', 'Indie'],
      needsEnrichment: false,
      source: 'COMMUNITY',
      createdByUserId: validSession.userId,
    };

    fetchSpy.mockResolvedValueOnce(mockJsonResponse(createdBook, 201));

    fireEvent.change(isbnInput, { target: { value: '978-987-8433-12-7' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar Libro/i }));

    await waitFor(() => {
      expect(onCreated).toHaveBeenCalledWith(createdBook, true);
    });

    const postCall = fetchSpy.mock.calls.find(
      ([url, init]) =>
        url === '/api/v1/catalog/books' && (init as RequestInit)?.method === 'POST'
    );
    expect(postCall).toBeDefined();
    const sentBody = JSON.parse(String((postCall![1] as RequestInit).body));
    expect(sentBody.isbn).toBe('9789878433127');
  });

  it('CatalogTab despliega las 5 opciones de estado inline sin abrir el formulario', async () => {
    const sampleBook: BookDto = {
      id: 'book-status-1',
      isbn13: 'SYNTH-123456',
      title: 'Nuestra parte de noche',
      author: 'Mariana Enriquez',
      genres: ['Terror'],
      pageCount: 680,
      needsEnrichment: false,
      source: 'COMMUNITY',
      userReadingStatus: 'READ',
    };

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(mockJsonResponse([sampleBook]))
      .mockResolvedValueOnce(
        mockJsonResponse({ ...sampleBook, userReadingStatus: 'READING' })
      );

    const onSelectBook = vi.fn();
    const onStatusChanged = vi.fn();

    render(
      <CatalogTab
        onSelectBook={onSelectBook}
        onCreateNewBook={vi.fn()}
        onStatusChanged={onStatusChanged}
      />
    );

    const statusTrigger = await screen.findByRole('button', {
      name: /Estado de lectura de Nuestra parte de noche/i,
    });
    expect(statusTrigger).toHaveTextContent('Leído');

    fireEvent.click(statusTrigger);
    expect(onSelectBook).not.toHaveBeenCalled();

    // Verifica que las 4 opciones solicitadas estén visibles (sin "Terminado")
    for (const label of ['Por leer', 'Leyendo', 'Leído', 'Abandonado']) {
      expect(screen.getByRole('menuitemradio', { name: label })).toBeInTheDocument();
    }
    expect(screen.queryByRole('menuitemradio', { name: 'Terminado' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Leyendo' }));

    await waitFor(() => {
      expect(onStatusChanged).toHaveBeenCalledWith(
        expect.objectContaining({ userReadingStatus: 'READING' }),
        'Estado actualizado a "Leyendo".'
      );
    });
    expect(onSelectBook).not.toHaveBeenCalled();
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/catalog/books/book-status-1/status',
      expect.objectContaining({ method: 'PATCH' })
    );
  });

  it('ManualBookForm bloquea todos los metadatos del libro cuando ya existe en el catálogo', () => {
    const existingBook: BookDto = {
      id: 'book-locked-1',
      isbn13: 'SYNTH-123456',
      title: 'Nuestra parte de noche',
      author: 'Mariana Enriquez',
      description: 'Sinopsis original',
      pageCount: 680,
      publishYear: 2019,
      genres: ['Terror'],
      needsEnrichment: false,
      source: 'COMMUNITY',
      userReadingStatus: 'TO_READ',
    };

    render(
      <ManualBookForm
        initialBook={existingBook}
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />
    );

    expect(screen.getByDisplayValue('Nuestra parte de noche')).toHaveAttribute('readonly');
    expect(screen.getByDisplayValue('Mariana Enriquez')).toHaveAttribute('readonly');
    expect(screen.getByDisplayValue('680')).toHaveAttribute('readonly');
    expect(screen.getByDisplayValue('2019')).toHaveAttribute('readonly');
    expect(screen.getByDisplayValue('Terror')).toHaveAttribute('readonly');
    expect(screen.getByDisplayValue('Sinopsis original')).toHaveAttribute('readonly');
    expect(screen.queryByText(/Subir portada/i)).not.toBeInTheDocument();
  });

  it('BookDetailModal muestra ficha de solo lectura sin inputs de edición y permite guardar estado', async () => {
    const existingBook: BookDto = {
      id: 'book-detail-1',
      isbn13: 'SYNTH-123456',
      title: 'Nuestra parte de noche',
      author: 'Mariana Enriquez',
      description: 'Sinopsis completa del libro',
      pageCount: 680,
      publishYear: 2019,
      genres: ['Terror'],
      needsEnrichment: false,
      source: 'COMMUNITY',
      userReadingStatus: 'TO_READ',
    };

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        mockJsonResponse({ ...existingBook, userReadingStatus: 'READ' })
      );
    const onUpdated = vi.fn();

    render(
      <BookDetailModal
        book={existingBook}
        onClose={vi.fn()}
        onUpdated={onUpdated}
        onRemoved={vi.fn()}
      />
    );

    expect(screen.getByText('Nuestra parte de noche')).toBeInTheDocument();
    expect(screen.getByText('Sinopsis completa del libro')).toBeInTheDocument();
    // No hay inputs editables de metadatos del libro
    expect(screen.queryByPlaceholderText(/Nuestra parte de noche/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Leído' }));
    fireEvent.click(screen.getByRole('button', { name: /Guardar en mi biblioteca/i }));

    await waitFor(() => {
      expect(onUpdated).toHaveBeenCalledWith(
        expect.objectContaining({ userReadingStatus: 'READ' }),
        true,
        'Estado guardado: "Leído".'
      );
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/catalog/books/book-detail-1/status',
      expect.objectContaining({ method: 'PATCH' })
    );
  });

  it('CatalogTab muestra solo la card compacta de fecha/calificación al elegir Leído sin abrir el formulario', async () => {
    const sampleBook: BookDto = {
      id: 'book-read-card-1',
      isbn13: 'SYNTH-123456',
      title: 'Nuestra parte de noche',
      author: 'Mariana Enriquez',
      genres: ['Terror'],
      pageCount: 680,
      needsEnrichment: false,
      source: 'COMMUNITY',
      userReadingStatus: null,
    };

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(mockJsonResponse([sampleBook]))
      .mockResolvedValueOnce(
        mockJsonResponse({
          ...sampleBook,
          userReadingStatus: 'READ',
          userRating: 4,
        })
      );

    const onSelectBook = vi.fn();
    const onStatusChanged = vi.fn();

    render(
      <CatalogTab
        onSelectBook={onSelectBook}
        onCreateNewBook={vi.fn()}
        onStatusChanged={onStatusChanged}
      />
    );

    fireEvent.click(
      await screen.findByRole('button', {
        name: /Estado de lectura de Nuestra parte de noche/i,
      })
    );
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Leído' }));

    // Aparece solo la card compacta (fecha + calificación), sin abrir el formulario ni mostrar textarea de sinopsis
    expect(screen.getByLabelText('Fecha de lectura')).toBeInTheDocument();
    expect(screen.getByLabelText('Tu calificación')).toBeInTheDocument();
    expect(document.querySelector('textarea')).toBeNull();
    expect(onSelectBook).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Tu calificación'), {
      target: { value: '4' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Guardar lectura/i }));

    await waitFor(() => {
      expect(onStatusChanged).toHaveBeenCalledWith(
        expect.objectContaining({ userReadingStatus: 'READ', userRating: 4 }),
        'Estado actualizado a "Leído".'
      );
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/catalog/books/book-read-card-1/status',
      expect.objectContaining({ method: 'PATCH' })
    );
  });
});
