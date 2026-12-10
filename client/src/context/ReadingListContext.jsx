import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react';
import { useAuth } from './AuthContext';

export const GUEST_READING_LIST_KEY = 'libraryhub_reading_list';
const SET_LIST_ACTION = 'SET_LIST';

export const ReadingListContext = createContext(null);

function getAccountReadingListKey(userId) {
  return `libraryhub_reading_list_user_${userId}`;
}

function sanitizeBook(book) {
  if (!book || typeof book !== 'object' || !book.id) {
    return null;
  }

  return {
    id: book.id,
    title: book.title,
    author: book.author,
    isbn: book.isbn,
    description: book.description ?? null,
    publishedYear: book.publishedYear ?? null,
    totalCopies: book.totalCopies ?? null,
    genreId: book.genreId ?? book.genre?.id ?? null,
    genre: book.genre
      ? {
          id: book.genre.id,
          name: book.genre.name,
        }
      : null,
  };
}

function deduplicateBooks(list) {
  if (!Array.isArray(list)) {
    return [];
  }

  const seenIds = new Set();
  const result = [];

  for (const item of list) {
    const clean = sanitizeBook(item);
    if (!clean || seenIds.has(clean.id)) {
      continue;
    }
    seenIds.add(clean.id);
    result.push(clean);
  }

  return result;
}

function readStoredList(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? deduplicateBooks(parsed) : [];
  } catch {
    return [];
  }
}

function writeStoredList(storageKey, list) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(list));
  } catch {
    // Ignore storage quota/availability errors.
  }
}

export function readingListReducer(state, action) {
  switch (action.type) {
    case 'ADD_BOOK': {
      const book = sanitizeBook(action.payload);
      if (!book) {
        return state;
      }
      if (state.some((item) => item.id === book.id)) {
        return state;
      }
      return [...state, book];
    }

    case 'REMOVE_BOOK': {
      const targetId =
        typeof action.payload === 'string'
          ? action.payload
          : action.payload?.id;
      if (!targetId) {
        return state;
      }
      return state.filter((item) => item.id !== targetId);
    }

    case 'CLEAR_LIST':
      return [];

    case SET_LIST_ACTION:
      return deduplicateBooks(action.payload);

    default:
      return state;
  }
}

export function ReadingListProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const activeStorageKey = userId
    ? getAccountReadingListKey(userId)
    : GUEST_READING_LIST_KEY;

  const [readingList, dispatch] = useReducer(
    readingListReducer,
    activeStorageKey,
    (initialKey) => readStoredList(initialKey),
  );

  const prevUserIdRef = useRef(userId);
  const lastLoadedKeyRef = useRef(activeStorageKey);

  useEffect(() => {
    const previousUserId = prevUserIdRef.current;
    if (previousUserId === userId) {
      return;
    }
    prevUserIdRef.current = userId;

    if (userId) {
      const accountKey = getAccountReadingListKey(userId);
      const guestList = readStoredList(GUEST_READING_LIST_KEY);
      const accountList = readStoredList(accountKey);
      const mergedList = deduplicateBooks([...accountList, ...guestList]);

      writeStoredList(accountKey, mergedList);
      try {
        localStorage.removeItem(GUEST_READING_LIST_KEY);
      } catch {
        // Ignore storage errors.
      }

      lastLoadedKeyRef.current = accountKey;
      dispatch({ type: SET_LIST_ACTION, payload: mergedList });
    } else {
      const guestList = readStoredList(GUEST_READING_LIST_KEY);
      lastLoadedKeyRef.current = GUEST_READING_LIST_KEY;
      dispatch({ type: SET_LIST_ACTION, payload: guestList });
    }
  }, [userId]);

  useEffect(() => {
    if (lastLoadedKeyRef.current !== activeStorageKey) {
      return;
    }
    writeStoredList(activeStorageKey, readingList);
  }, [readingList, activeStorageKey]);

  const addBook = useCallback((book) => {
    dispatch({ type: 'ADD_BOOK', payload: book });
  }, []);

  const removeBook = useCallback((bookId) => {
    dispatch({ type: 'REMOVE_BOOK', payload: bookId });
  }, []);

  const clearList = useCallback(() => {
    dispatch({ type: 'CLEAR_LIST' });
  }, []);

  const value = useMemo(
    () => ({
      readingList,
      addBook,
      removeBook,
      clearList,
    }),
    [readingList, addBook, removeBook, clearList],
  );

  return (
    <ReadingListContext.Provider value={value}>
      {children}
    </ReadingListContext.Provider>
  );
}

export function useReadingList() {
  const context = useContext(ReadingListContext);
  if (!context) {
    throw new Error('useReadingList must be used within a ReadingListProvider');
  }
  return context;
}
