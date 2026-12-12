import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterPage() {
  const navigate = useNavigate();
  const redirectTimerRef = useRef(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const validateForm = () => {
    const errors = {};
    if (!name.trim()) {
      errors.name = 'Full name is required.';
    }
    if (!email.trim()) {
      errors.email = 'Email address is required.';
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }
    return errors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError(null);
    setSuccessMessage(null);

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
      const response = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
        }),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        const apiMessage = Array.isArray(payload.message)
          ? payload.message.join(' ')
          : payload.message;

        if (response.status === 409) {
          setServerError(
            apiMessage || 'An account with this email already exists.',
          );
        } else {
          setServerError(
            apiMessage ||
              `Registration failed (status ${response.status}). Please check your details.`,
          );
        }
        return;
      }

      const registeredEmail = payload.email || email.trim();
      setSuccessMessage(
        'Registration successful! Redirecting you to the login page...',
      );
      setPassword('');

      redirectTimerRef.current = setTimeout(() => {
        navigate('/login', {
          replace: true,
          state: {
            registeredEmail,
            successMessage: 'Account created successfully. Please sign in.',
          },
        });
      }, 800);
    } catch {
      setServerError(
        'Network error while connecting to the authentication server.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="form-page" aria-labelledby="register-heading">
      <div className="form-card">
        <h1 id="register-heading" className="form-title">
          Create a Patron Account
        </h1>
        <p className="form-subtitle">
          Register with LibraryHub to manage your reading list and access space
          bookings.
        </p>

        <div className="form-demo-notice" role="note">
          <strong>Educational Demonstration Notice:</strong> This is an
          independent student capstone project. Please choose a unique demo
          password and never reuse passwords from other services. Registration
          details are submitted only to this application&apos;s own backend API.
        </div>

        {serverError && (
          <div className="form-alert form-alert-error" role="alert">
            {serverError}
          </div>
        )}

        {successMessage && (
          <div className="form-alert form-alert-success" role="status">
            {successMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="auth-form">
          <div className="form-field">
            <label htmlFor="register-name" className="control-label">
              Full Name
            </label>
            <input
              id="register-name"
              type="text"
              className="text-input"
              placeholder="Student Name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="name"
              required
            />
            {fieldErrors.name && (
              <p className="field-error" role="alert">
                {fieldErrors.name}
              </p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="register-email" className="control-label">
              Email Address
            </label>
            <input
              id="register-email"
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
            <label htmlFor="register-password" className="control-label">
              Password
            </label>
            <input
              id="register-password"
              type="password"
              className="text-input"
              placeholder="At least 6 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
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
            disabled={loading || Boolean(successMessage)}
          >
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="form-footer-note">
          Already have an account?{' '}
          <Link to="/login" className="inline-link">
            Sign in here
          </Link>
        </p>
      </div>
    </section>
  );
}
