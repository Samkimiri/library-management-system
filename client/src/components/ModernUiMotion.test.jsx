import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { ReadingListProvider } from '../context/ReadingListContext';
import { ToastProvider } from '../context/ToastContext';
import HomePage from '../pages/HomePage';
import BookCard from './BookCard';

function jsonResponse(body, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });
}

describe('Modern UI enhancements and cinematic CSS motion', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('filters catalog books via one-click genre pills and focuses search on / shortcut', async () => {
    const fetchMock = vi.fn((url) => {
      if (String(url).includes('/genres')) {
        return jsonResponse([
          { id: 'g-scifi', name: 'Science Fiction' },
          { id: 'g-cs', name: 'Computer Science' },
        ]);
      }
      return jsonResponse({
        data: [],
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 0,
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <ReadingListProvider>
          <MemoryRouter>
            <HomePage />
          </MemoryRouter>
        </ReadingListProvider>
      </AuthProvider>,
    );

    const scifiPill = await screen.findByRole('button', {
      name: 'Science Fiction',
    });
    await user.click(scifiPill);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/\/books\?genreId=g-scifi$/),
        expect.any(Object),
      );
    });

    const searchInput = screen.getByLabelText(/Search by title or author/i);
    expect(document.activeElement).not.toBe(searchInput);
    fireEvent.keyDown(window, { key: '/' });
    expect(document.activeElement).toBe(searchInput);
  });

  it('shows a floating toast notification when adding a book to Reading List', async () => {
    const user = userEvent.setup();
    const book = {
      id: 'b-1',
      title: 'Dune',
      author: 'Frank Herbert',
      isbn: '9780441172719',
      genre: { id: 'g-scifi', name: 'Science Fiction' },
    };

    render(
      <AuthProvider>
        <ReadingListProvider>
          <ToastProvider>
            <MemoryRouter>
              <BookCard book={book} />
            </MemoryRouter>
          </ToastProvider>
        </ReadingListProvider>
      </AuthProvider>,
    );

    await user.click(
      screen.getByRole('button', { name: /Add to Reading List/i }),
    );

    expect(
      await screen.findByText(/Added "Dune" to Reading List/i),
    ).toBeInTheDocument();
  });

  it('defines glassmorphism, cinematic keyframes, and prefers-reduced-motion in index.css', () => {
    const css = readFileSync(
      resolve(process.cwd(), 'src/index.css'),
      'utf8',
    );
    expect(css).toContain('backdrop-filter: blur(12px)');
    expect(css).toContain('@keyframes page-enter');
    expect(css).toContain('@keyframes hero-enter');
    expect(css).toContain('@keyframes card-rise');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
});
