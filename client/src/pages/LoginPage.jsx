import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const DEMO_ACCOUNTS = [
  {
    role: 'PATRON',
    label: 'Patron Demo',
    email: 'patron.demo@libraryhub.edu',
    password: 'DemoPatron123!',
  },
  {
    role: 'LIBRARIAN',
    label: 'Librarian Demo',
    email: 'librarian.demo@libraryhub.edu',
    password: 'DemoLibrarian123!',
  },
];

export function getSafeRedirectTarget(from) {
  if (!from || typeof from.pathname !== 'string') {
    return '/';
  }

  const pathname = from.pathname.trim();
  const search = typeof from.search === 'string' ? from.search : '';

  if (
    !pathname.startsWith('/') ||
    pathname.startsWith('//') ||
    pathname.includes('\\')
  ) {
    return '/';
  }

  return `${pathname}${search}`;
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const state = location.state || {};
  const redirectTarget = getSafeRedirectTarget(state.from);

  const [email, setEmail] = useState(state.registeredEmail || '');
  const [password, setPassword] = useState('');

  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showDemoAccounts, setShowDemoAccounts] = useState(false);

  const handleUseDemoAccount = (account) => {
    setEmail(account.email);
    setPassword(account.password);
    setFieldErrors({});
    setServerError(null);
  };

  const validateForm = () => {
    const errors = {};
    if (!email.trim()) {
      errors.email = 'Email address is required.';
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    }
    return errors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError(null);

    const errors = validateForm();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    if (!API_URL) {
      setServerError('VITE_API_URL is not configured.');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        const apiMessage = Array.isArray(payload.message)
          ? payload.message.join(' ')
          : payload.message;

        if (response.status === 401) {
          setServerError(apiMessage || 'Invalid email or password.');
        } else {
          setServerError(
            apiMessage || `Login failed (status ${response.status}).`,
          );
        }
        return;
      }

      if (!payload.access_token || !payload.user) {
        setServerError('Unexpected response from authentication server.');
        return;
      }

      login(payload.access_token, payload.user);
      setPassword('');
      navigate(redirectTarget, { replace: true });
    } catch {
      setServerError(
        'Network error while connecting to the authentication server.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="form-page" aria-labelledby="login-heading">
      <div className="form-card">
        <h1 id="login-heading" className="form-title">
          Sign In to LibraryHub
        </h1>
        <p className="form-subtitle">
          Access your account reading list and book library study spaces.
        </p>

        <div className="form-demo-notice" role="note">
          <strong>Educational Demonstration Notice:</strong> This is an
          independent student capstone project. Please use a unique demo
          password and never reuse passwords from other services. Credentials
          are submitted only to this application&apos;s own backend API.
        </div>

        {state.successMessage && (
          <div className="form-alert form-alert-success" role="status">
            {state.successMessage}
          </div>
        )}

        {state.from && redirectTarget !== '/' && !state.successMessage && (
          <div className="form-alert form-alert-info" role="status">
            Please sign in to continue to {redirectTarget}.
          </div>
        )}

        {serverError && (
          <div className="form-alert form-alert-error" role="alert">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="auth-form">
          <div className="form-field">
            <label htmlFor="login-email" className="control-label">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              className="text-input"
              placeholder="student@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
            {fieldErrors.email && (
              <p className="field-error" role="alert">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="login-password" className="control-label">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              className="text-input"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
            {fieldErrors.password && (
              <p className="field-error" role="alert">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="button button-primary form-submit-btn"
            disabled={loading}
          >
            {loading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <p className="form-footer-note">
          Need an account?{' '}
          <Link to="/register" className="inline-link">
            Register here
          </Link>
          {' · '}
          <button
            type="button"
            className="inline-link inline-link-btn"
            aria-expanded={showDemoAccounts}
            onClick={() => setShowDemoAccounts((prev) => !prev)}
          >
            Demo Accounts
          </button>
        </p>

        {showDemoAccounts && (
          <section
            className="demo-accounts-panel"
            aria-label="Testing demo accounts"
          >
            <p className="demo-accounts-title">
              Testing Demo Accounts
            </p>
            <div className="demo-accounts-list">
              {DEMO_ACCOUNTS.map((account) => (
                <div key={account.email} className="demo-account-item">
                  <div className="demo-account-info">
                    <span className="demo-account-role">{account.label}</span>
                    <span className="demo-account-cred">
                      {account.email} / <code>{account.password}</code>
                    </span>
                  </div>
                  <button
                    type="button"
                    className="button button-secondary button-sm"
                    onClick={() => handleUseDemoAccount(account)}
                  >
                    Use {account.role === 'LIBRARIAN' ? 'Librarian' : 'Patron'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </section>
  );
}
