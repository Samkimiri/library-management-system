import { useEffect, useMemo, useState } from 'react';
import BookCard from './BookCard';

const API_URL = import.meta.env.VITE_API_URL;
const SKELETON_COUNT = 6;

export default function BookGrid({
  genreId,
  search,
  sortBy = 'default',
  onClearFilters,
}) {
  const filterKey = `${genreId}::${search}`;
  const [pagination, setPagination] = useState({ filterKey, page: 1 });
  const [books, setBooks] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  const currentPage =
    pagination.filterKey === filterKey ? pagination.page : 1;

  useEffect(() => {
    if (!API_URL) {
      setLoading(false);
      setError('VITE_API_URL is not configured.');
      return;
    }

    const controller = new AbortController();

    async function fetchBooks() {
      setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams();
        if (genreId) {
          params.set('genreId', genreId);
        }
        if (search) {
          params.set('search', search);
        }
        if (currentPage > 1) {
          params.set('page', String(currentPage));
        }

        const queryString = params.toString();
        const url = `${API_URL}/books${queryString ? `?${queryString}` : ''}`;

        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(
            `Unable to load books (status ${response.status}).`,
          );
        }

        const payload = await response.json();
        const items = Array.isArray(payload.data) ? payload.data : [];

        setBooks(items);
        setTotal(typeof payload.total === 'number' ? payload.total : items.length);
        setTotalPages(
          typeof payload.totalPages === 'number' ? payload.totalPages : 1,
        );
      } catch (err) {
        if (err.name === 'AbortError') {
          return;
        }
        setError(
          err.message || 'An unexpected error occurred while loading books.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchBooks();

    return () => {
      controller.abort();
    };
  }, [genreId, search, currentPage, retryCount]);

  const sortedBooks = useMemo(() => {
    if (sortBy === 'title') {
      return [...books].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortBy === 'author') {
      return [...books].sort((a, b) => a.author.localeCompare(b.author));
    }
    return books;
  }, [books, sortBy]);

  const hasActiveFilters = Boolean(genreId || search);

  if (loading) {
    return (
      <section aria-label="Book catalog loading">
        <p className="loading-banner" role="status">
          Loading books...
        </p>
        <div className="book-grid" aria-hidden="true">
          {Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <div key={index} className="book-card skeleton-card">
              <div className="skeleton-line skeleton-badge" />
              <div className="skeleton-line skeleton-title" />
              <div className="skeleton-line skeleton-author" />
              <div className="skeleton-line skeleton-text" />
              <div className="skeleton-line skeleton-text" />
              <div className="skeleton-line skeleton-text skeleton-text-short" />
              <div className="skeleton-footer">
                <div className="skeleton-line skeleton-isbn" />
                <div className="skeleton-line skeleton-btn" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="status-card status-card-error" role="alert">
        <h2 className="status-title">Could not load books</h2>
        <p className="status-message">{error}</p>
        <button
          type="button"
          className="button button-primary"
          onClick={() => setRetryCount((count) => count + 1)}
        >
          Try Again
        </button>
      </section>
    );
  }

  if (sortedBooks.length === 0) {
    return (
      <section className="status-card" aria-live="polite">
        <h2 className="status-title">No books found</h2>
        <p className="status-message">
          {hasActiveFilters
            ? 'No books matched your current search or genre filter.'
            : 'There are currently no books in the library catalog.'}
        </p>
        {hasActiveFilters && onClearFilters && (
          <button
            type="button"
            className="button button-secondary"
            onClick={onClearFilters}
          >
            Reset Filters
          </button>
        )}
      </section>
    );
  }

  return (
    <section aria-label="Book catalog results">
      <div className="results-bar">
        <p className="results-count" role="status">
          Showing <strong>{sortedBooks.length}</strong> of{' '}
          <strong>{total}</strong> {total === 1 ? 'book' : 'books'}
        </p>
      </div>

      <div className="book-grid">
        {sortedBooks.map((book) => (
          <BookCard key={book.id} book={book} />
        ))}
      </div>

      {totalPages > 1 && (
        <nav className="pagination-bar" aria-label="Catalog pagination">
          <button
            type="button"
            className="button button-secondary"
            disabled={currentPage <= 1}
            onClick={() =>
              setPagination({ filterKey, page: Math.max(1, currentPage - 1) })
            }
          >
            Previous
          </button>
          <span className="pagination-info">
            Page {currentPage} of {totalPages}
          </span>
          <button
            type="button"
            className="button button-secondary"
            disabled={currentPage >= totalPages}
            onClick={() =>
              setPagination({
                filterKey,
                page: Math.min(totalPages, currentPage + 1),
              })
            }
          >
            Next
          </button>
        </nav>
      )}
    </section>
  );
}
