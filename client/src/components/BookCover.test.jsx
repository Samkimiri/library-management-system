import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ReadingListProvider } from '../context/ReadingListContext';
import { AuthProvider } from '../context/AuthContext';
import BookCard from './BookCard';
import BookCover from './BookCover';
import { buildBookCoverDataUri, resolveBookCoverTheme } from '../utils/bookCover';

describe('BookCover and bespoke book artwork', () => {
  it('assigns distinct book-specific themes for seeded books and deterministic fallback for new books', () => {
    const duneTheme = resolveBookCoverTheme({
      title: 'Dune',
      isbn: '9780441172719',
      genre: { name: 'Science Fiction' },
    });
    const cleanCodeTheme = resolveBookCoverTheme({
      title: 'Clean Code',
      isbn: '9780132350884',
      genre: { name: 'Computer Science' },
    });
    const customTheme = resolveBookCoverTheme({
      title: 'Distributed Systems & Algorithms',
      author: 'A. Author',
      isbn: '9780000000001',
      genre: { name: 'Computer Science' },
    });

    expect(duneTheme.motif).toBe('dune');
    expect(cleanCodeTheme.motif).toBe('code');
    expect(duneTheme.bgTop).not.toBe(cleanCodeTheme.bgTop);
    expect(customTheme.motif).toBe('code');
  });

  it('produces a valid data:image/svg+xml URI and renders accessible cover img inside BookCard', () => {
    const book = {
      id: 'book-dune',
      title: 'Dune',
      author: 'Frank Herbert',
      isbn: '9780441172719',
      publishedYear: 1965,
      description: 'Desert planet Arrakis.',
      genre: { id: 'g-scifi', name: 'Science Fiction' },
    };

    const uri = buildBookCoverDataUri(book);
    expect(uri.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    expect(decodeURIComponent(uri)).toContain('Dune');
    expect(decodeURIComponent(uri)).toContain('Frank Herbert');

    render(
      <AuthProvider>
        <ReadingListProvider>
          <MemoryRouter>
            <BookCard book={book} />
          </MemoryRouter>
        </ReadingListProvider>
      </AuthProvider>,
    );

    const img = screen.getByRole('img', {
      name: /Cover art for Dune by Frank Herbert/i,
    });
    expect(img).toHaveAttribute('src', uri);
  });

  it('escapes XML special characters safely in generated cover SVG', () => {
    render(
      <BookCover
        book={{
          title: 'Algorithms & Data <Structures>',
          author: 'O\'Reilly & Sons',
          isbn: '9780000000099',
        }}
      />,
    );

    const img = screen.getByRole('img', {
      name: /Cover art for Algorithms & Data <Structures>/i,
    });
    const decoded = decodeURIComponent(img.getAttribute('src'));
    expect(decoded).toContain('Algorithms &amp; Data');
    expect(decoded).toContain('O&#39;Reilly &amp; Sons');
  });
});
