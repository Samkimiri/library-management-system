import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { AuthProvider, useAuth } from './AuthContext';
import {
  GUEST_READING_LIST_KEY,
  ReadingListProvider,
  useReadingList,
} from './ReadingListContext';

const BOOK_A = {
  id: 'book-1',
  title: 'Dune',
  author: 'Frank Herbert',
  isbn: '9780441172719',
  genre: { id: 'g-1', name: 'Science Fiction' },
};

const BOOK_B = {
  id: 'book-2',
  title: 'Clean Code',
  author: 'Robert C. Martin',
  isbn: '9780132350884',
  genre: { id: 'g-2', name: 'Computer Science' },
};

function ReadingListHarness() {
  const { readingList, addBook, removeBook, clearList } = useReadingList();
  const { login, logout } = useAuth();

  return (
    <div>
      <p data-testid="list-count">{readingList.length}</p>
      <ul>
        {readingList.map((book) => (
          <li key={book.id}>
            <span>{book.title}</span>
            <button
              type="button"
              onClick={() => removeBook(book.id)}
              aria-label={`Remove ${book.title}`}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => addBook(BOOK_A)}>
        Add Book A
      </button>
      <button type="button" onClick={() => addBook(BOOK_B)}>
        Add Book B
      </button>
      <button type="button" onClick={clearList}>
        Clear List
      </button>
      <button
        type="button"
        onClick={() =>
          login('jwt-user-42', {
            id: 'user-42',
            name: 'Patron Merge',
            email: 'merge@example.com',
            role: 'PATRON',
          })
        }
      >
        Login User 42
      </button>
      <button type="button" onClick={logout}>
        Logout User
      </button>
    </div>
  );
}

function renderReadingList() {
  return render(
    <AuthProvider>
      <ReadingListProvider>
        <ReadingListHarness />
      </ReadingListProvider>
    </AuthProvider>,
  );
}

describe('ReadingListContext', () => {
  it('supports ADD_BOOK, duplicate prevention, REMOVE_BOOK, CLEAR_LIST, and localStorage persistence', async () => {
    const user = userEvent.setup();
    renderReadingList();

    expect(screen.getByTestId('list-count')).toHaveTextContent('0');

    await user.click(screen.getByRole('button', { name: 'Add Book A' }));
    await user.click(screen.getByRole('button', { name: 'Add Book A' }));
    await user.click(screen.getByRole('button', { name: 'Add Book B' }));

    expect(screen.getByTestId('list-count')).toHaveTextContent('2');
    expect(screen.getByText('Dune')).toBeInTheDocument();
    expect(screen.getByText('Clean Code')).toBeInTheDocument();

    const storedAfterAdd = JSON.parse(
      localStorage.getItem(GUEST_READING_LIST_KEY),
    );
    expect(storedAfterAdd.map((item) => item.id)).toEqual(['book-1', 'book-2']);

    await user.click(screen.getByRole('button', { name: 'Remove Dune' }));

    expect(screen.getByTestId('list-count')).toHaveTextContent('1');
    expect(screen.queryByText('Dune')).not.toBeInTheDocument();
    expect(
      JSON.parse(localStorage.getItem(GUEST_READING_LIST_KEY)).map(
        (item) => item.id,
      ),
    ).toEqual(['book-2']);

    await user.click(screen.getByRole('button', { name: 'Clear List' }));

    expect(screen.getByTestId('list-count')).toHaveTextContent('0');
    expect(JSON.parse(localStorage.getItem(GUEST_READING_LIST_KEY))).toEqual(
      [],
    );
  });

  it('recovers safely from corrupted JSON or non-array values in localStorage', () => {
    localStorage.setItem(GUEST_READING_LIST_KEY, '{broken-json');

    const { unmount } = renderReadingList();
    expect(screen.getByTestId('list-count')).toHaveTextContent('0');
    unmount();

    localStorage.setItem(
      GUEST_READING_LIST_KEY,
      JSON.stringify({ unexpected: 'object' }),
    );
    renderReadingList();
    expect(screen.getByTestId('list-count')).toHaveTextContent('0');
  });

  it('merges guest list into account reading list without duplicates on login and clears guest key', async () => {
    const user = userEvent.setup();

    localStorage.setItem(
      GUEST_READING_LIST_KEY,
      JSON.stringify([BOOK_A, BOOK_B]),
    );
    localStorage.setItem(
      'libraryhub_reading_list_user_user-42',
      JSON.stringify([BOOK_A]),
    );

    renderReadingList();
    expect(screen.getByTestId('list-count')).toHaveTextContent('2');

    await user.click(screen.getByRole('button', { name: 'Login User 42' }));

    expect(screen.getByTestId('list-count')).toHaveTextContent('2');
    expect(screen.getByText('Dune')).toBeInTheDocument();
    expect(screen.getByText('Clean Code')).toBeInTheDocument();

    const mergedAccountList = JSON.parse(
      localStorage.getItem('libraryhub_reading_list_user_user-42'),
    );
    expect(mergedAccountList.map((item) => item.id)).toEqual([
      'book-1',
      'book-2',
    ]);
    expect(localStorage.getItem(GUEST_READING_LIST_KEY)).toBeNull();
  });
});
