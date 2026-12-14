import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import AdminBorrowRequestsPage from './AdminBorrowRequestsPage';

describe('AdminBorrowRequestsPage due-date display', () => {
  beforeEach(() => {
    localStorage.setItem('access_token', 'librarian-token');
    localStorage.setItem(
      'user',
      JSON.stringify({ id: 'l1', name: 'Lib', email: 'l@x.com', role: 'LIBRARIAN' }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('shows the saved calendar due date without a one-day shift', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve([
              {
                id: 'br-1',
                status: 'APPROVED',
                createdAt: '2026-12-10T09:00:00.000Z',
                dueDate: '2026-12-25T23:59:59.000Z',
                returnedAt: null,
                fineAmount: 0,
                user: { name: 'Patron', email: 'p@x.com' },
                books: [{ id: 'b1', title: 'Dune' }],
              },
            ]),
        }),
      ),
    );

    render(
      <AuthProvider>
        <MemoryRouter>
          <AdminBorrowRequestsPage />
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(await screen.findByText('25 Dec 2026')).toBeInTheDocument();
    expect(screen.queryByText('26 Dec 2026')).not.toBeInTheDocument();
  });
});
