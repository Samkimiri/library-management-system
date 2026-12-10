import { Link } from 'react-router-dom';

export default function BookCard({ book }) {
  const genreName = book.genre?.name || 'Uncategorized';
  const hasDescription = Boolean(book.description && book.description.trim());
  const hasYear =
    book.publishedYear !== null && book.publishedYear !== undefined;

  return (
    <article className="book-card">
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
        <Link to={`/books/${book.id}`} className="book-card-link">
          View Details
        </Link>
      </div>
    </article>
  );
}
