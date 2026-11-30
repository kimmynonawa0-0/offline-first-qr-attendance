import { Table } from './ui.jsx';

export function ManagersPage({ account, overview }) {
  const managers = overview?.managers || [];
  return <section className="panel">
    <h1>System administrators</h1>
    <p>These accounts can sign in to the management website and manage rosters, students, organizers, events, attendance, and administrator activity. The primary administrator is configured on the server and cannot be disabled.</p>
    <p className="muted">{managers.length} administrator account{managers.length === 1 ? '' : 's'}.</p>
    <Table headings={['Username', 'Name', 'Status', 'Role']} empty="No administrator accounts found.">
      {managers.map(manager => {
        const roles = [];
        if (manager.is_primary) roles.push('Primary');
        if (manager.id === account?.id) roles.push('You');
        if (!roles.length) roles.push('Administrator');
        const status = manager.enabled ? (manager.must_change_password ? 'Setup pending' : 'Active') : 'Disabled';
        const statusClass = !manager.enabled ? ' off' : manager.must_change_password ? '' : ' on';
        return <tr key={manager.id}>
          <td>{manager.id}</td>
          <td>{manager.name}</td>
          <td><span className={`pill${statusClass}`}>{status}</span></td>
          <td>{roles.join(' · ')}</td>
        </tr>;
      })}
    </Table>
  </section>;
}
