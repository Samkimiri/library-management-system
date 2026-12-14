import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import BookCover from '../components/BookCover';

const API_URL = import.meta.env.VITE_API_URL;

export default function BookDetail() {
  const { id } = useParams();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!API_URL) {
      setLoading(false);
      setError('VITE_API_URL is not configured.');
      return;
    }

    const controller = new AbortController();

    async function fetchBookDetail() {
      setLoading(true);
      setNotFound(false);
      setError(null);

      try {
        const response = await fetch(
          `${API_URL}/books/${encodeURIComponent(id)}`,
          { signal: controller.signal },
        );

        if (response.status === 404) {
          setNotFound(true);
          setBook(null);
          return;
        }

        if (!response.ok) {
          throw new Error(
            `Unable to load book details (status ${response.status}).`,
          );
        }

        const data = await response.json();
        setBook(data);
      } catch (err) {
        if (err.name === 'AbortError') {
          return;
        }
        setError(
          err.message ||
            'An unexpected error occurred while loading book details.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchBookDetail();

    return () => {
      controller.abort();
    };
  }, [id, retryCount]);

  return (
    <div>
      <Link to="/" className="back-link">
        &larr; Back to Catalog
      </Link>

      {loading && (
        <section className="detail-card" role="status">
          <p className="loading-banner">Loading book details...</p>
          <div className="skeleton-line skeleton-badge" />
          <div className="skeleton-line skeleton-title" />
          <div className="skeleton-line skeleton-author" />
          <div className="skeleton-line skeleton-text" />
          <div className="skeleton-line skeleton-text skeleton-text-short" />
        </section>
      )}

      {!loading && notFound && (
        <section className="status-card" role="status">
          <h1 className="status-title">Book not found</h1>
          <p className="status-message">
            We could not find a book matching ID &ldquo;{id}&rdquo; in the
            catalog.
          </p>
          <Link to="/" className="button button-primary">
            Back to Catalog
          </Link>
        </section>
      )}

      {!loading && !notFound && error && (
        <section className="status-card status-card-error" role="alert">
          <h1 className="status-title">Could not load book</h1>
          <p className="status-message">{error}</p>
          <button
            type="button"
            className="button button-primary"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Try Again
          </button>
        </section>
      )}

      {!loading && !notFound && !error && book && (
        <article className="detail-card">
          <div className="detail-hero">
            <BookCover book={book} variant="detail" />

            <header className="detail-header">
              <span className="genre-badge">
                {book.genre?.name || 'Uncategorized'}
              </span>
              <h1 className="detail-title">{book.title}</h1>
              <p className="detail-author">by {book.author}</p>
            </header>
          </div>

          <dl className="detail-meta-grid">
            <div className="detail-meta-item">
              <dt>ISBN</dt>
              <dd>{book.isbn}</dd>
            </div>
            <div className="detail-meta-item">
              <dt>Genre</dt>
              <dd>{book.genre?.name || 'Uncategorized'}</dd>
            </div>
            <div className="detail-meta-item">
              <dt>Publication Year</dt>
              <dd>
                {book.publishedYear !== null && book.publishedYear !== undefined
                  ? book.publishedYear
                  : 'Not specified'}
              </dd>
            </div>
            <div className="detail-meta-item">
              <dt>Total Copies</dt>
              <dd>
                {book.totalCopies !== null && book.totalCopies !== undefined
                  ? book.totalCopies
                  : 'Not specified'}
              </dd>
            </div>
          </dl>

          <section>
            <h2 className="detail-section-title">Description</h2>
            <p className="detail-description">
              {book.description && book.description.trim()
                ? book.description
                : 'No description is currently available for this book.'}
            </p>
          </section>

          {book.genre?.description && (
            <section className="detail-genre-note">
              <h2 className="detail-section-title">
                About the {book.genre.name} Genre
              </h2>
              <p className="detail-description">{book.genre.description}</p>
            </section>
          )}
        </article>
      )}
    </div>
  );
}
