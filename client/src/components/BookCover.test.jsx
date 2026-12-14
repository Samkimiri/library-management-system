import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ReadingListProvider } from '../context/ReadingListContext';
import { AuthProvider } from '../context/AuthContext';
import BookCard from './BookCard';
import BookCover from './BookCover';
import { getBookCoverData, resolveBookCoverTheme } from '../utils/bookCover';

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

  it('renders an inline SVG cover inside BookCard with accessible title and author', () => {
    const book = {
      id: 'book-mystery',
      title: 'Gone Girl',
      author: 'Gillian Flynn',
      isbn: '9780307588371',
      publishedYear: 2012,
      description: 'Psychological thriller.',
      genre: { id: 'g-mystery', name: 'Mystery & Thriller' },
    };

    const data = getBookCoverData(book);
    expect(data.genreLabel).toBe('Mystery & Thriller');

    render(
      <AuthProvider>
        <ReadingListProvider>
          <MemoryRouter>
            <BookCard book={book} />
          </MemoryRouter>
        </ReadingListProvider>
      </AuthProvider>,
    );

    const coverSvg = screen.getByRole('img', {
      name: /Cover art for Gone Girl by Gillian Flynn/i,
    });
    expect(coverSvg.tagName.toLowerCase()).toBe('svg');
    expect(coverSvg).toHaveTextContent('Gone Girl');
    expect(coverSvg).toHaveTextContent('Gillian Flynn');
    expect(coverSvg).toHaveTextContent('MYSTERY & THRILLER');
  });

  it('renders special characters safely inside inline SVG covers', () => {
    render(
      <BookCover
        book={{
          title: 'Algorithms & Data <Structures>',
          author: "O'Reilly & Sons",
          isbn: '9780000000099',
        }}
      />,
    );

    const coverSvg = screen.getByRole('img', {
      name: /Cover art for Algorithms & Data <Structures>/i,
    });
    expect(coverSvg).toHaveTextContent("O'Reilly & Sons");
  });
});
