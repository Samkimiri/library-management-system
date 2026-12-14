import { buildBookCoverDataUri } from '../utils/bookCover';

export default function BookCover({ book, variant = 'card' }) {
  const title = book?.title || 'Book';
  const author = book?.author ? ` by ${book.author}` : '';
  const src = buildBookCoverDataUri(book);

  return (
    <div className={`book-cover-frame book-cover-${variant}`}>
      <img
        src={src}
        alt={`Cover art for ${title}${author}`}
        className="book-cover-img"
        loading="lazy"
      />
    </div>
  );
}
