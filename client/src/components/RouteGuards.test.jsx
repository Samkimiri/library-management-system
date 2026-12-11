import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import AdminRoute from './AdminRoute';
import ProtectedRoute from './ProtectedRoute';

function LoginDestinationProbe() {
  const location = useLocation();
  const redirectFrom = location.state?.from?.pathname ?? 'none';

  return (
    <div>
      <h1>Login Page</h1>
      <p data-testid="redirect-from">{redirectFrom}</p>
    </div>
  );
}

function renderWithRouter(initialEntry) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/login" element={<LoginDestinationProbe />} />
          <Route
            path="/space-booking"
            element={
              <ProtectedRoute>
                <h1>Protected Space Booking</h1>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/bookings"
            element={
              <AdminRoute>
                <h1>Librarian Bookings Dashboard</h1>
              </AdminRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('ProtectedRoute and AdminRoute', () => {
  it('redirects unauthenticated users from ProtectedRoute to /login while preserving destination', () => {
    renderWithRouter('/space-booking');

    expect(
      screen.getByRole('heading', { name: 'Login Page' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('redirect-from')).toHaveTextContent(
      '/space-booking',
    );
  });

  it('redirects unauthenticated users from AdminRoute to /login while preserving destination', () => {
    renderWithRouter('/admin/bookings');

    expect(
      screen.getByRole('heading', { name: 'Login Page' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('redirect-from')).toHaveTextContent(
      '/admin/bookings',
    );
  });

  it('allows an authenticated PATRON to access ProtectedRoute pages', () => {
    localStorage.setItem('access_token', 'patron-token');
    localStorage.setItem(
      'user',
      JSON.stringify({ id: 'u1', name: 'Patron', role: 'PATRON' }),
    );

    renderWithRouter('/space-booking');

    expect(
      screen.getByRole('heading', { name: 'Protected Space Booking' }),
    ).toBeInTheDocument();
  });

  it('blocks PATRON users from AdminRoute pages with an accessible alert', () => {
    localStorage.setItem('access_token', 'patron-token');
    localStorage.setItem(
      'user',
      JSON.stringify({ id: 'u1', name: 'Patron', role: 'PATRON' }),
    );

    renderWithRouter('/admin/bookings');

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Librarian Access Required',
    );
    expect(
      screen.getByRole('link', { name: 'Back to Catalog' }),
    ).toHaveAttribute('href', '/');
    expect(
      screen.queryByRole('heading', { name: 'Librarian Bookings Dashboard' }),
    ).not.toBeInTheDocument();
  });

  it('allows authenticated LIBRARIAN users to access AdminRoute pages', () => {
    localStorage.setItem('access_token', 'librarian-token');
    localStorage.setItem(
      'user',
      JSON.stringify({ id: 'u2', name: 'Librarian', role: 'LIBRARIAN' }),
    );

    renderWithRouter('/admin/bookings');

    expect(
      screen.getByRole('heading', { name: 'Librarian Bookings Dashboard' }),
    ).toBeInTheDocument();
  });
});
