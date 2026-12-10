import { useEffect, useRef, useState } from 'react';

export default function SearchBar({ value = '', onSearch }) {
  const [inputValue, setInputValue] = useState(value);
  const lastNotifiedRef = useRef(value.trim());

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
          id="book-search-input"
          type="text"
          className="text-input"
          placeholder="Search Dune, George Orwell, Clean Code..."
          value={inputValue}
          onChange={(event) => setInputValue(event.target.value)}
        />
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
