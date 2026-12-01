import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import AuthStage, { AuthField } from '../components/AuthStage.jsx';
import { api } from '../lib/api.js';

// Surface: 08 Register, at /register.
export default function RegisterPage({ onSignIn }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', studentId: '', password: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving) return;
    const name = form.name.trim();
    const email = form.email.trim();
    const studentId = form.studentId.trim();
    if (!name || !email || !studentId || !form.password) {
      setError('Fill in every field.');
      return;
    }
    if (!email.includes('@')) {
      setError('Enter an email address.');
      return;
    }
    if (form.password.length < 8) {
      setError('Use a password of at least 8 characters.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const session = await api('/api/auth/register', {
        method: 'POST', body: { name, email, studentId, password: form.password },
      });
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
      title="Register"
      hint="Create an account to book a study room."
      links={<><Link to="/sign-in">Sign in</Link><Link to="/">Back to today</Link></>}
    >
      <form noValidate onSubmit={handleSubmit} autoComplete="off">
        <AuthField id="name" name="name" label="Name" type="text" autoComplete="name" placeholder="Lara Haddad" value={form.name} onChange={handleChange} />
        <AuthField id="email" name="email" label="Email" type="email" autoComplete="email" placeholder="lara.haddad@lau.edu" value={form.email} onChange={handleChange} aria-invalid={Boolean(error)} aria-describedby={error ? 'register-error' : undefined} />
        <AuthField id="studentId" name="studentId" label="Student ID" type="text" inputMode="numeric" autoComplete="off" placeholder="202301184" value={form.studentId} onChange={handleChange} />
        <AuthField id="password" name="password" label="Password" type="password" autoComplete="new-password" placeholder="••••••••" note="At least 8 characters." value={form.password} onChange={handleChange} />
        {error && <p id="register-error" className="error" role="alert">{error}</p>}
        <div className="submit">
          <div className="drop" />
          <button type="submit" disabled={saving}>{saving ? 'Creating account…' : 'Create account'}</button>
        </div>
      </form>
    </AuthStage>
  );
}
