import { useEffect, useRef, useState } from 'react';

export default function SearchBar({ value = '', onSearch }) {
  const [inputValue, setInputValue] = useState(value);
  const lastNotifiedRef = useRef(value.trim());
  const inputRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const tag = event.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        return;
      }
      event.preventDefault();
      inputRef.current?.focus();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (value === '') {
      setInputValue('');
      lastNotifiedRef.current = '';
    }
  }, [value]);

  useEffect(() => {
    const trimmed = inputValue.trim();
    if (trimmed === lastNotifiedRef.current) {
      return;
    }

    const timeoutId = setTimeout(() => {
      lastNotifiedRef.current = trimmed;
      onSearch(trimmed);
    }, 350);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [inputValue, onSearch]);

  const handleClear = () => {
    setInputValue('');
    lastNotifiedRef.current = '';
    onSearch('');
  };

  return (
    <div className="control-group">
      <label htmlFor="book-search-input" className="control-label">
        Search by title or author
      </label>
      <div className="search-input-wrap">
        <input
          ref={inputRef}
          id="book-search-input"
          type="text"
          className="text-input"
          placeholder="Search Dune, George Orwell, Clean Code..."
          value={inputValue}
          onChange={(event) => setInputValue(event.target.value)}
        />
        {!inputValue && (
          <kbd className="search-shortcut-hint" aria-hidden="true">
            /
          </kbd>
        )}
        {inputValue && (
          <button
            type="button"
            className="clear-input-btn"
            onClick={handleClear}
            aria-label="Clear search"
            title="Clear search"
          >
            &times;
          </button>
        )}
      </div>
    </div>
  );
}
