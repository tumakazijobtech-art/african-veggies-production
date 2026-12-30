// Each dashboard gets its own tools in the coming steps.
const DASHBOARDS = {
  admin: ['Admin dashboard', 'Outlets, staff, prices, stock approval, orders and payments to outlets.'],
  outlet: ['Outlet dashboard', 'Orders to prepare, marking them received, stock and earnings.'],
  farmer: ['Farmer dashboard', 'Recording harvests and following their approval.'],
  innovator: ['Innovator dashboard', 'Product ideas, customer interest and testing progress.']
};

export default function Dashboard({ user }) {
  const [title, coming] = DASHBOARDS[user.role];
  return (
    <main className="wrap" id="view">
      <h1>{title}</h1>
      <p>Signed in as {user.name}.</p>
      <p>Coming next: {coming}</p>
    </main>
  );
}
