import { useCallback, useEffect, useState } from 'react';
import BookGrid from '../components/BookGrid';
import SearchBar from '../components/SearchBar';

const API_URL = import.meta.env.VITE_API_URL;

export default function HomePage() {
  const [search, setSearch] = useState('');
  const [genreId, setGenreId] = useState('');
  const [sortBy, setSortBy] = useState('default');

  const [genres, setGenres] = useState([]);
  const [genresLoading, setGenresLoading] = useState(true);
  const [genresError, setGenresError] = useState(null);
  const [genresRetry, setGenresRetry] = useState(0);

  useEffect(() => {
    if (!API_URL) {
      setGenresLoading(false);
      setGenresError('VITE_API_URL is not configured.');
      return;
    }

    const controller = new AbortController();

    async function fetchGenres() {
      setGenresLoading(true);
      setGenresError(null);

      try {
        const response = await fetch(`${API_URL}/genres`, {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(
            `Unable to load genres (status ${response.status}).`,
          );
        }

        const data = await response.json();
        setGenres(Array.isArray(data) ? data : []);
      } catch (err) {
        if (err.name === 'AbortError') {
          return;
        }
        setGenresError(
          err.message || 'An unexpected error occurred while loading genres.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setGenresLoading(false);
        }
      }
    }

    fetchGenres();

    return () => {
      controller.abort();
    };
  }, [genresRetry]);

  const handleSearch = useCallback((nextSearch) => {
    setSearch(nextSearch);
  }, []);

  const handleClearFilters = useCallback(() => {
    setSearch('');
    setGenreId('');
    setSortBy('default');
  }, []);

  const hasActiveFilters = Boolean(search || genreId || sortBy !== 'default');

  return (
    <div>
      <section className="catalog-header">
        <h1 className="catalog-title">Library Catalog</h1>
        <p className="catalog-subtitle">
          Browse available titles, filter by genre, or search across titles and
          authors.
        </p>
      </section>

      <section className="controls-panel" aria-label="Catalog filters">
        <div className="controls-row">
          <SearchBar value={search} onSearch={handleSearch} />

          <div className="control-group">
            <label htmlFor="genre-filter-select" className="control-label">
              Filter by genre
            </label>
            <select
              id="genre-filter-select"
              className="select-input"
              value={genreId}
              onChange={(event) => setGenreId(event.target.value)}
              disabled={genresLoading && genres.length === 0}
            >
              <option value="">
                {genresLoading ? 'Loading genres...' : 'All Genres'}
              </option>
              {genres.map((genre) => (
                <option key={genre.id} value={genre.id}>
                  {genre.name}
                </option>
              ))}
            </select>
          </div>

          <div className="control-group">
            <label htmlFor="sort-select" className="control-label">
              Sort books
            </label>
            <select
              id="sort-select"
              className="select-input"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
            >
              <option value="default">Default Order</option>
              <option value="title">Title (A–Z)</option>
              <option value="author">Author (A–Z)</option>
            </select>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              className="button button-secondary"
              onClick={handleClearFilters}
            >
              Clear Filters
            </button>
          )}
        </div>

        {genres.length > 0 && (
          <div className="genre-pills-bar" role="group" aria-label="Quick genre filter">
            <button
              type="button"
              className={
                genreId === ''
                  ? 'genre-pill genre-pill-active'
                  : 'genre-pill'
              }
              onClick={() => setGenreId('')}
            >
              All Genres
            </button>
            {genres.map((genre) => (
              <button
                key={genre.id}
                type="button"
                className={
                  genreId === genre.id
                    ? 'genre-pill genre-pill-active'
                    : 'genre-pill'
                }
                onClick={() => setGenreId(genre.id)}
              >
                {genre.name}
              </button>
            ))}
          </div>
        )}

        {genresError && (
          <div className="inline-alert" role="alert">
            <span>{genresError}</span>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setGenresRetry((count) => count + 1)}
            >
              Retry Genres
            </button>
          </div>
        )}
      </section>

      <BookGrid
        genreId={genreId}
        search={search}
        sortBy={sortBy}
        onClearFilters={handleClearFilters}
      />
    </div>
  );
}
