import './SafetyNotice.css';

const STEPS = [
  { title: 'Before you eat', text: 'Wash vegetables in safe water.',
    icon: ['M24 6C24 6 12 21 12 30a12 12 0 0 0 24 0C36 21 24 6 24 6Z'] },
  { title: 'Cook well', text: 'Cook them thoroughly.',
    icon: ['M10 24h28v10a7 7 0 0 1-7 7H17a7 7 0 0 1-7-7Z', 'M6 24h36', 'M17 17c-3-3 3-6 0-10', 'M24 17c-3-3 3-6 0-10', 'M31 17c-3-3 3-6 0-10'] },
  { title: 'Ongoing stomach pain?', text: 'Visit a health facility for testing.',
    icon: ['M24 6a18 18 0 1 1 0 36 18 18 0 0 1 0-36Z', 'M24 15v18M15 24h18'] }
];

export default function SafetyNotice() {
  return (
    <aside className="safety notice">
      <h2>Food safety notice</h2>
      <ul>
        {STEPS.map(s => (
          <li key={s.title}>
            <svg viewBox="0 0 48 48" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {s.icon.map(d => <path key={d} d={d} />)}
            </svg>
            <div><strong>{s.title}</strong><span>{s.text}</span></div>
          </li>
        ))}
      </ul>
      <p>African Veggies does not treat or prevent <em>H. pylori</em> or any other illness. A trace record only shows what was reported about a batch.</p>
    </aside>
  );
}