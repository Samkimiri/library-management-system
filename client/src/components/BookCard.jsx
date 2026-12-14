import { Link } from 'react-router-dom';
import { useReadingList } from '../context/ReadingListContext';
import { useToast } from '../context/ToastContext';
import BookCover from './BookCover';

export default function BookCard({ book }) {
  const { readingList, addBook } = useReadingList();
  const { showToast } = useToast();
  const isSaved = readingList.some((item) => item.id === book.id);

  const genreName = book.genre?.name || 'Uncategorized';
  const hasDescription = Boolean(book.description && book.description.trim());
  const hasYear =
    book.publishedYear !== null && book.publishedYear !== undefined;

  return (
    <article className="book-card">
      <BookCover book={book} variant="card" />

      <div className="book-card-top">
        <span className="genre-badge">{genreName}</span>
        {hasYear && <span className="book-year">{book.publishedYear}</span>}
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
        {hasDescription ? book.description : 'No description provided.'}
      </p>

      <div className="book-card-footer">
        <span className="book-isbn">ISBN: {book.isbn}</span>
        <div className="book-card-actions">
          <button
            type="button"
            className={
              isSaved ? 'button-chip button-chip-saved' : 'button-chip'
            }
            onClick={() => {
              addBook(book);
              showToast(`Added "${book.title}" to Reading List`);
            }}
            disabled={isSaved}
          >
            {isSaved ? 'Already Added' : 'Add to Reading List'}
          </button>
          <Link to={`/books/${book.id}`} className="book-card-link">
            View Details
          </Link>
        </div>
      </div>
    </article>
  );
}
