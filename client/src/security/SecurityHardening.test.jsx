import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { AuthProvider } from '../context/AuthContext';
import { getSafeRedirectTarget } from '../pages/LoginPage';

function jsonResponse(body, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });
}

describe('Production security hardening', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it('configures client/vercel.json with /api proxy before SPA fallback and strict security headers', () => {
    const vercelConfigPath = resolve(process.cwd(), 'vercel.json');
    const config = JSON.parse(readFileSync(vercelConfigPath, 'utf8'));

    expect(Array.isArray(config.rewrites)).toBe(true);
    expect(config.rewrites.length).toBeGreaterThanOrEqual(2);
    expect(config.rewrites[0]).toEqual({
      source: '/api/:path*',
      destination: 'https://library-management-system-x3wf.onrender.com/:path*',
    });
    expect(config.rewrites[1]).toEqual({
      source: '/(.*)',
      destination: '/index.html',
    });

    const globalHeadersRule = config.headers?.find(
      (rule) => rule.source === '/(.*)',
    );
    expect(globalHeadersRule).toBeDefined();

    const headerMap = Object.fromEntries(
      globalHeadersRule.headers.map((entry) => [entry.key, entry.value]),
    );

    expect(headerMap['X-Content-Type-Options']).toBe('nosniff');
    expect(headerMap['X-Frame-Options']).toBe('DENY');
    expect(headerMap['Referrer-Policy']).toBe(
      'strict-origin-when-cross-origin',
    );
    expect(headerMap['Permissions-Policy']).toContain('camera=()');
    expect(headerMap['Permissions-Policy']).toContain('microphone=()');
    expect(headerMap['Permissions-Policy']).toContain('geolocation=()');

    const csp = headerMap['Content-Security-Policy'];
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain('upgrade-insecure-requests');
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).not.toContain('*');
  });

  it('validates internal login redirects and rejects external or protocol-relative URLs', () => {
    expect(getSafeRedirectTarget({ pathname: '/space-booking' })).toBe(
      '/space-booking',
    );
    expect(
      getSafeRedirectTarget({
        pathname: '/books/book-1',
        search: '?ref=catalog',
      }),
    ).toBe('/books/book-1?ref=catalog');
    expect(getSafeRedirectTarget({ pathname: '//evil.example.com' })).toBe('/');
    expect(
      getSafeRedirectTarget({ pathname: 'https://evil.example.com/phish' }),
    ).toBe('/');
    expect(getSafeRedirectTarget({ pathname: '/\\evil.example.com' })).toBe('/');
    expect(getSafeRedirectTarget({ pathname: 'javascript:alert(1)' })).toBe('/');
    expect(getSafeRedirectTarget(null)).toBe('/');
  });

  it('submits login to same-origin /api/auth/login, shows demo disclosure, and blocks unsafe redirect state', async () => {
    vi.stubEnv('VITE_API_URL', '/api');
    vi.resetModules();
    const [{ default: LoginPage }, { AuthProvider: FreshAuthProvider }] =
      await Promise.all([
        import('../pages/LoginPage'),
        import('../context/AuthContext'),
      ]);

    const fetchMock = vi.fn(() =>
      jsonResponse({
        access_token: 'jwt-token-1',
        user: {
          id: 'u1',
          name: 'Demo Student',
          email: 'demo@example.com',
          role: 'PATRON',
        },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    render(
      <FreshAuthProvider>
        <MemoryRouter
          initialEntries={[
            {
              pathname: '/login',
              state: { from: { pathname: '//evil.example.com/login' } },
            },
          ]}
        >
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<div>Catalog Home Reached</div>} />
          </Routes>
        </MemoryRouter>
      </FreshAuthProvider>,
    );

    expect(
      screen.getByText(/Educational Demonstration Notice/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/unique demo password/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Email Address/i), 'demo@example.com');
    await user.type(screen.getByLabelText(/Password/i), 'DemoPass123!');
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByText('Catalog Home Reached')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('submits registration to same-origin /api/auth/register and renders educational notice', async () => {
    vi.stubEnv('VITE_API_URL', '/api');
    vi.resetModules();
    const { default: RegisterPage } = await import('../pages/RegisterPage');

    const fetchMock = vi.fn(() =>
      jsonResponse(
        {
          id: 'u2',
          name: 'Demo Patron',
          email: 'new-patron@example.com',
          role: 'PATRON',
        },
        201,
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      screen.getByText(/Educational Demonstration Notice/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/never reuse passwords/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Full Name/i), 'Demo Patron');
    await user.type(
      screen.getByLabelText(/Email Address/i),
      'new-patron@example.com',
    );
    await user.type(screen.getByLabelText(/Password/i), 'UniqueDemo99!');
    await user.click(screen.getByRole('button', { name: /Create Account/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/auth/register',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });

  it('renders accessible educational capstone footer with GitHub link across app routes', async () => {
    const fetchMock = vi.fn((url) => {
      if (String(url).includes('/genres')) {
        return jsonResponse([]);
      }
      return jsonResponse({ data: [], total: 0, page: 1, limit: 10, totalPages: 0 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/No books found/i)).toBeInTheDocument();

    const footer = screen.getByRole('contentinfo', {
      name: /Project information/i,
    });
    expect(footer).toHaveTextContent(/independent student capstone/i);

    const repoLink = screen.getByRole('link', {
      name: /github\.com\/Samkimiri\/library-management-system/i,
    });
    expect(repoLink).toHaveAttribute(
      'href',
      'https://github.com/Samkimiri/library-management-system',
    );
  });

  it('reveals Demo Accounts on LoginPage and populates testing credentials when clicked', async () => {
    vi.resetModules();
    const [{ default: LoginPage }, { AuthProvider: FreshAuthProvider }] =
      await Promise.all([
        import('../pages/LoginPage'),
        import('../context/AuthContext'),
      ]);
    const user = userEvent.setup();

    render(
      <FreshAuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <LoginPage />
        </MemoryRouter>
      </FreshAuthProvider>,
    );

    const demoLink = screen.getByRole('button', { name: /Demo Accounts/i });
    expect(
      screen.queryByText(/patron\.demo@libraryhub\.edu/i),
    ).not.toBeInTheDocument();

    await user.click(demoLink);

    expect(
      screen.getByText(/patron\.demo@libraryhub\.edu/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/librarian\.demo@libraryhub\.edu/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Use Patron/i }));

    expect(screen.getByLabelText(/Email Address/i)).toHaveValue(
      'patron.demo@libraryhub.edu',
    );
    expect(screen.getByLabelText(/Password/i)).toHaveValue('DemoPatron123!');
  });
});
