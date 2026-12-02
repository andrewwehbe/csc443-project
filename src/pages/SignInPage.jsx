import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import AuthStage, { AuthField } from '../components/AuthStage.jsx';
import { api } from '../lib/api.js';

// Surface: 08 Sign in, at /sign-in.
export default function SignInPage({ onSignIn }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving) return;
    const email = form.email.trim();
    if (!email || !form.password) {
      setError('Enter your email and password.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const session = await api('/api/auth/login', { method: 'POST', body: { email, password: form.password } });
      onSignIn(session);
      navigate('/my-bookings');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AuthStage
      title="Sign in"
      hint="Sign in to manage your bookings."
      links={<><Link to="/register">Register</Link><Link to="/">Back to today</Link></>}
    >
      <form noValidate onSubmit={handleSubmit} autoComplete="off">
        <AuthField id="email" name="email" label="Email" type="email" autoComplete="email" placeholder="lara.haddad@lau.edu" value={form.email} onChange={handleChange} aria-invalid={Boolean(error)} aria-describedby={error ? 'sign-in-error' : undefined} />
        <AuthField id="password" name="password" label="Password" type="password" autoComplete="current-password" placeholder="••••••••" value={form.password} onChange={handleChange} />
        {error && <p id="sign-in-error" className="error" role="alert">{error}</p>}
        <div className="submit">
          <div className="drop" />
          <button type="submit" disabled={saving}>{saving ? 'Signing in…' : 'Sign in'}</button>
        </div>
      </form>
    </AuthStage>
  );
}
