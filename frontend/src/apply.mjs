// Usage: node apply.mjs path/to/Shop.jsx
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const file = process.argv[2];
if (!file) throw new Error('Usage: node apply.mjs path/to/Shop.jsx');
const original = readFileSync(file, 'utf8');
if (original.includes('VegCard.css')) throw new Error('This update is already applied.');
let code = original;
const swap = (label, find, make) => {
  if (!find.test(code)) throw new Error(`Could not find ${label}. Nothing was changed.`);
  code = code.replace(find, make);
};

swap('the cart.css import', /import '\.\/cart\.css';/, m => `${m}\nimport './VegCard.css';`);

swap('the search handler spot', /const matches = data\?\.products\.filter\([^\n]*\n/, m => `${m}  // Enter or the search button goes to the best match.
  const findVeg = e => {
    e.preventDefault();
    const term = search.trim().toLowerCase();
    if (!term || !matches.length) return;
    const names = v => [v.name, v.english].map(t => String(t ?? '').toLowerCase());
    const hit = matches.find(v => names(v).includes(term)) ?? matches.find(v => names(v).some(t => t.startsWith(term))) ?? matches[0];
    e.currentTarget.querySelector('input').blur(); // closes the phone keyboard
    setSearch('');
    requestAnimationFrame(() => choose(hit._id));
  };
`);

swap('the search box', /<div className="veg-search">[\s\S]*?<\/div>/, () => `<form className="veg-search" role="search" onSubmit={findVeg}>
  <input type="search" enterKeyHint="search" value={search} aria-label="Search vegetables" placeholder="Search vegetables"
    onChange={e => setSearch(e.target.value)} />
  {search && <button type="button" aria-label="Clear search" onClick={() => setSearch('')}>×</button>}
  <button type="submit" className="go" aria-label="Search">
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
    </svg>
  </button>
</form>
{search.trim() && !matches.length && <p className="search-none" role="status">No vegetable matches that search. Check the spelling or try another name.</p>}`);

// Remove emoji from the pickup point messages.
code = code.replace(/'[^'A-Za-z\n]*Has everything'/, "'Has everything'").replace(/`[^`A-Za-z\n]*Has \$\{/, '`Has ${');

writeFileSync(`${file}.bak`, original);
writeFileSync(file, code);
copyFileSync(join(dirname(fileURLToPath(import.meta.url)), 'VegCard.css'), join(dirname(file), 'VegCard.css'));
console.log('Done. Updated Shop.jsx, added VegCard.css and saved a .bak copy.');