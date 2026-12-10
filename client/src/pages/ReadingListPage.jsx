import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useReadingList } from '../context/ReadingListContext';

export default function ReadingListPage() {
  const { readingList, removeBook, clearList } = useReadingList();
  const { isAuthenticated, user } = useAuth();

  return (
    <section aria-labelledby="reading-list-heading">
      <div className="page-header-row">
        <div>
          <h1 id="reading-list-heading" className="catalog-title">
            Reading List
          </h1>
          <p className="catalog-subtitle">
            {isAuthenticated && user?.name
              ? `Saved titles for ${user.name}. Stored locally in this browser.`
              : 'Saved titles in your browser reading list. Sign in to merge them into your browser account list.'}
          </p>
        </div>

        <div className="page-header-actions">
          <Link to="/" className="button button-secondary">
            Back to Catalog
          </Link>
          {readingList.length > 0 && (
            <button
              type="button"
              className="button button-danger"
              onClick={clearList}
            >
              Clear Reading List
            </button>
          )}
        </div>
      </div>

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
