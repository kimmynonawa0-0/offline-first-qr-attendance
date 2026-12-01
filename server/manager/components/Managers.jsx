import { useState } from 'react';
import { api } from '../api.js';
import { CopyBox, Status, Table } from './ui.jsx';

export function ManagersPage({ token, account, overview, refresh, notify }) {
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [credential, setCredential] = useState(null);
  const managers = overview?.managers || [];

  async function create(event) {
    event.preventDefault();
    if (busy) return;
    if (!username.trim() || !name.trim()) {
      setError('Enter the administrator username and full name.');
      return;
    }
    setBusy('create');
    setError('');
    try {
      const result = await api('/management/managers', {
        token,
        method: 'POST',
        body: { username: username.trim(), name: name.trim() },
      });
      setCredential({
        id: result.manager.id,
        name: result.manager.name,
        password: result.temporaryPassword,
      });
      setUsername('');
      setName('');
      await refresh();
      notify(`Administrator account created for ${result.manager.name}. Copy the temporary password now.`);
    } catch (createError) {
      setError(createError.message);
    } finally {
      setBusy('');
    }
  }

  async function setAccess(manager, enabled) {
    if (busy) return;
    if (!enabled && !window.confirm(`Disable administrator access for ${manager.name} (${manager.id})? Their active sessions will be revoked.`)) return;
    setBusy(`access:${manager.id}`);
    setError('');
    try {
      await api(`/management/managers/${encodeURIComponent(manager.id)}`, {
        token,
        method: 'PATCH',
        body: { enabled },
      });
      await refresh();
      notify(enabled
        ? `Administrator access enabled for ${manager.name}.`
        : `Administrator access disabled for ${manager.name}. Their sessions were revoked.`);
    } catch (accessError) {
      setError(accessError.message);
    } finally {
      setBusy('');
    }
  }

  async function resetPassword(manager) {
    if (busy) return;
    if (!window.confirm(`Reset the password for ${manager.name} (${manager.id})? Their active sessions will be revoked and they must set a new password at next sign-in.`)) return;
    setBusy(`reset:${manager.id}`);
    setError('');
    try {
      const result = await api(`/management/managers/${encodeURIComponent(manager.id)}/password-reset`, {
        token,
        method: 'POST',
        body: {},
      });
      setCredential({
        id: result.manager.id,
        name: result.manager.name,
        password: result.temporaryPassword,
      });
      await refresh();
      notify(`Password reset for ${manager.name}. Copy the temporary password now.`);
    } catch (resetError) {
      setError(resetError.message);
    } finally {
      setBusy('');
    }
  }

  return <section className="panel">
    <h1>System administrators</h1>
    <p>These accounts can sign in to the management website and manage rosters, students, organizers, events, attendance, and administrator activity. The primary administrator is configured on the server and cannot be disabled.</p>
    <p className="muted">{managers.length} administrator account{managers.length === 1 ? '' : 's'}.</p>

    {credential && <div className="panel inset">
      <h2>Temporary password for {credential.name}</h2>
      <p>Give the username and temporary password to the new administrator. This password is shown only once. They must choose a private password at first sign-in.</p>
      <p><strong>{credential.id}</strong></p>
      <CopyBox value={credential.password} label="temporary password" />
    </div>}

    <h2>Create administrator</h2>
    <p>Create a separate account for each university official. The username is permanent and is used to sign in at <code>/manager</code>.</p>
    <form onSubmit={create}>
      <div className="grid">
        <div>
          <label htmlFor="administrator-username">Username</label>
          <input id="administrator-username" value={username} onChange={event => setUsername(event.target.value)} autoComplete="off" maxLength={100} required />
        </div>
        <div>
          <label htmlFor="administrator-name">Full name</label>
          <input id="administrator-name" value={name} onChange={event => setName(event.target.value)} autoComplete="off" maxLength={200} required />
        </div>
      </div>
      <p className="muted">Usernames can use letters, numbers, dots, underscores, @, and hyphens. They are case-sensitive.</p>
      <div className="toolbar"><button type="submit" disabled={busy}>{busy === 'create' ? 'Creating…' : 'Create administrator'}</button></div>
    </form>
    <Status message={error ? { text: error, error: true } : null} />

    <h2>Administrator accounts</h2>
    <Table headings={['Username', 'Name', 'Status', 'Role', 'Action']} empty="No administrator accounts found.">
      {managers.map(manager => {
        const roles = [];
        if (manager.is_primary) roles.push('Primary');
        if (manager.id === account?.id) roles.push('You');
        if (!roles.length) roles.push('Administrator');
        const status = manager.enabled ? (manager.must_change_password ? 'Setup pending' : 'Active') : 'Disabled';
        const statusClass = !manager.enabled ? ' off' : manager.must_change_password ? '' : ' on';
        const accessBusy = busy === `access:${manager.id}`;
        const resetBusy = busy === `reset:${manager.id}`;
        return <tr key={manager.id}>
          <td>{manager.id}</td>
          <td>{manager.name}</td>
          <td><span className={`pill${statusClass}`}>{status}</span></td>
          <td>{roles.join(' · ')}</td>
          <td>
            {manager.is_primary
              ? <span className="muted">Protected</span>
              : manager.id === account?.id
                ? <span className="muted">Current account</span>
                : <div className="row-actions">
                  <button
                    type="button"
                    className={manager.enabled ? 'danger' : undefined}
                    disabled={busy}
                    onClick={() => setAccess(manager, !manager.enabled)}
                  >{accessBusy ? 'Updating…' : manager.enabled ? 'Disable' : 'Enable'}</button>
                  <button type="button" className="secondary" disabled={busy} onClick={() => resetPassword(manager)}>{resetBusy ? 'Resetting…' : 'Reset password'}</button>
                </div>}
          </td>
        </tr>;
      })}
    </Table>
  </section>;
}
