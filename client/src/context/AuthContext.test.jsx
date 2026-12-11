import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from './AuthContext';

function AuthTestHarness() {
  const { token, user, isAuthenticated, login, logout } = useAuth();

  return (
    <div>
      <p data-testid="auth-status">
        {isAuthenticated ? 'authenticated' : 'anonymous'}
      </p>
      <p data-testid="auth-token">{token ?? 'none'}</p>
      <p data-testid="auth-user">{user ? `${user.name}:${user.role}` : 'none'}</p>
      <button
        type="button"
        onClick={() =>
          login('jwt-token-123', {
            id: 'user-1',
            name: 'Alice Patron',
            email: 'alice@example.com',
            role: 'PATRON',
            password: 'should-not-be-stored',
          })
        }
      >
        Trigger Login
      </button>
      <button type="button" onClick={logout}>
        Trigger Logout
      </button>
    </div>
  );
}

describe('AuthContext', () => {
  it('starts in an unauthenticated state when localStorage is empty', () => {
    render(
      <AuthProvider>
        <AuthTestHarness />
      </AuthProvider>,
    );

    expect(screen.getByTestId('auth-status')).toHaveTextContent('anonymous');
    expect(screen.getByTestId('auth-token')).toHaveTextContent('none');
    expect(screen.getByTestId('auth-user')).toHaveTextContent('none');
  });

  it('persists token and sanitized user on login and clears them on logout', async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <AuthTestHarness />
      </AuthProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Trigger Login' }));

    expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated');
    expect(screen.getByTestId('auth-token')).toHaveTextContent('jwt-token-123');
    expect(screen.getByTestId('auth-user')).toHaveTextContent(
      'Alice Patron:PATRON',
    );
    expect(localStorage.getItem('access_token')).toBe('jwt-token-123');

    const storedUser = JSON.parse(localStorage.getItem('user'));
    expect(storedUser).toEqual({
      id: 'user-1',
      name: 'Alice Patron',
      email: 'alice@example.com',
      role: 'PATRON',
    });
    expect(storedUser.password).toBeUndefined();

    await user.click(screen.getByRole('button', { name: 'Trigger Logout' }));

    expect(screen.getByTestId('auth-status')).toHaveTextContent('anonymous');
    expect(screen.getByTestId('auth-token')).toHaveTextContent('none');
    expect(screen.getByTestId('auth-user')).toHaveTextContent('none');
    expect(localStorage.getItem('access_token')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });

  it('restores persisted token and librarian role from localStorage on mount', () => {
    localStorage.setItem('access_token', 'persisted-jwt');
    localStorage.setItem(
      'user',
      JSON.stringify({
        id: 'lib-1',
        name: 'Head Librarian',
        email: 'lib@example.com',
        role: 'LIBRARIAN',
        password: 'leaked-password-ignored',
      }),
    );

    render(
      <AuthProvider>
        <AuthTestHarness />
      </AuthProvider>,
    );

    expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated');
    expect(screen.getByTestId('auth-token')).toHaveTextContent('persisted-jwt');
    expect(screen.getByTestId('auth-user')).toHaveTextContent(
      'Head Librarian:LIBRARIAN',
    );
  });

  it('recovers safely from invalid JSON and blank tokens in localStorage', () => {
    localStorage.setItem('access_token', '   ');
    localStorage.setItem('user', '{corrupted-json');

    render(
      <AuthProvider>
        <AuthTestHarness />
      </AuthProvider>,
    );

    expect(screen.getByTestId('auth-status')).toHaveTextContent('anonymous');
    expect(screen.getByTestId('auth-token')).toHaveTextContent('none');
    expect(screen.getByTestId('auth-user')).toHaveTextContent('none');
  });

  it('throws an explicit error when useAuth is called outside AuthProvider', () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    expect(() => render(<AuthTestHarness />)).toThrow(
      'useAuth must be used within an AuthProvider',
    );

    consoleErrorSpy.mockRestore();
  });
});
