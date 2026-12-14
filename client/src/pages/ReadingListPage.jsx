import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import BookCover from '../components/BookCover';
import { useAuth } from '../context/AuthContext';
import { useReadingList } from '../context/ReadingListContext';
import { useToast } from '../context/ToastContext';

const API_URL = import.meta.env.VITE_API_URL;

export default function ReadingListPage() {
  const { readingList, removeBook, clearList } = useReadingList();
  const { showToast } = useToast();
  const { isAuthenticated, token, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [submittedRequest, setSubmittedRequest] = useState(null);

  const handleSubmitBorrowRequest = async () => {
    setSubmitError(null);
    setSubmittedRequest(null);

    if (!isAuthenticated || !token) {
      navigate('/login', {
        state: {
          from: location,
          infoMessage:
            'Please sign in to submit your reading list as a borrow request.',
        },
      });
      return;
    }

    if (readingList.length === 0 || submitting) {
      return;
    }

    if (!API_URL) {
      setSubmitError('VITE_API_URL is not configured.');
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(`${API_URL}/borrow-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          bookIds: readingList.map((book) => book.id),
        }),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        const apiMessage = Array.isArray(payload.message)
          ? payload.message.join(' ')
          : payload.message;
        setSubmitError(
          apiMessage ||
            `Unable to submit borrow request (status ${response.status}).`,
        );
        return;
      }

      setSubmittedRequest({
        id: payload.id,
        status: payload.status || 'PENDING',
        bookCount: Array.isArray(payload.books)
          ? payload.books.length
          : readingList.length,
      });
      clearList();
      showToast('Borrow request submitted for librarian review');
    } catch {
      setSubmitError(
        'Network error while submitting your borrow request. Your reading list was preserved.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-labelledby="reading-list-heading">
      <div className="page-header-row">
        <div>
          <h1 id="reading-list-heading" className="catalog-title">
            Reading List
          </h1>
          <p className="catalog-subtitle">
            {isAuthenticated && user?.name
              ? `Saved titles for ${user.name}. Submit them together as a borrow request when ready.`
              : 'Saved titles in your browser reading list. Sign in to submit a borrow request.'}
          </p>
        </div>

        <div className="page-header-actions">
          <Link to="/" className="button button-secondary">
            Back to Catalog
          </Link>
          {readingList.length > 0 && (
            <>
              <button
                type="button"
                className="button button-primary"
                onClick={handleSubmitBorrowRequest}
                disabled={submitting}
              >
                {submitting
                  ? 'Submitting Borrow Request...'
                  : 'Submit Borrow Request'}
              </button>
              <button
                type="button"
                className="button button-danger"
                onClick={clearList}
                disabled={submitting}
              >
                Clear Reading List
              </button>
            </>
          )}
        </div>
      </div>

      {submitError && (
        <div className="form-alert form-alert-error" role="alert">
          {submitError}
        </div>
      )}

      {submittedRequest && (
        <div className="form-alert form-alert-success" role="status">
          <p className="alert-heading">Borrow request submitted</p>
          <p className="alert-body">
            Request <strong>{submittedRequest.id}</strong> for{' '}
            <strong>{submittedRequest.bookCount}</strong>{' '}
            {submittedRequest.bookCount === 1 ? 'book' : 'books'} has been
            created with status <strong>{submittedRequest.status}</strong>.
          </p>
        </div>
      )}

      {readingList.length === 0 ? (
        <section className="status-card" aria-live="polite">
          <h2 className="status-title">Your reading list is empty</h2>
          <p className="status-message">
            Browse the library catalog and click &ldquo;Add to Reading
            List&rdquo; on any book to save it here for later.
          </p>
          <Link to="/" className="button button-primary">
            Browse Catalog
          </Link>
        </section>
      ) : (
        <>
          <div className="results-bar">
            <p className="results-count" role="status">
              <strong>{readingList.length}</strong>{' '}
              {readingList.length === 1 ? 'book' : 'books'} saved
            </p>
          </div>

          <div className="book-grid">
            {readingList.map((book) => {
              const genreName = book.genre?.name || 'Uncategorized';
              const hasDescription = Boolean(
                book.description && book.description.trim(),
              );
              const hasYear =
                book.publishedYear !== null && book.publishedYear !== undefined;

              return (
                <article key={book.id} className="book-card">
                  <BookCover book={book} variant="card" />
                  <div className="book-card-top">
                    <span className="genre-badge">{genreName}</span>
                    {hasYear && (
                      <span className="book-year">{book.publishedYear}</span>
                    )}
                  </div>

                  <h2 className="book-title">{book.title}</h2>
                  <p className="book-author">by {book.author}</p>

                  <p
                    className={
                      hasDescription
                        ? 'book-description'
                        : 'book-description book-description-empty'
                    }
                  >
                    {hasDescription
                      ? book.description
                      : 'No description provided.'}
                  </p>

                  <div className="book-card-footer">
                    <span className="book-isbn">ISBN: {book.isbn}</span>
                    <div className="book-card-actions">
                      <button
                        type="button"
                        className="button-chip button-chip-danger"
                        onClick={() => removeBook(book.id)}
                        disabled={submitting}
                      >
                        Remove
                      </button>
                      <Link
                        to={`/books/${book.id}`}
                        className="book-card-link"
                      >
                        View Details
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
