import { useState } from 'react';
import './PickupPicker.css';
import './Availability.css';
import { outletPhoto } from './outletPhoto.js';

export default function PickupPicker({ outlets, selected, favourite, availability, onSelect, onFavourite }) {
  const [search, setSearch] = useState('');
  const [area, setArea] = useState('');
  const areas = [...new Set(outlets.map(o => o.area))];
  const shown = outlets.filter(o => (!area || o.area === area) && `${o.name} ${o.area}`.toLowerCase().includes(search.trim().toLowerCase()));
  const chip = (value, label) => <button type="button" key={value} className="area-chip" aria-pressed={area === value} onClick={() => setArea(value)}>{label}</button>;
  return (
    <section className="pickup">
      <h2>Where will you pick up?</h2>
      <p>Tap ♡ to save a favourite. It is picked for you next time.</p>
      <label className="search">Search pickup points<input type="search" value={search} placeholder="Name or area" onChange={e => setSearch(e.target.value)} /></label>
      <div className="area-chips">
        {chip('', 'All areas')}
        {areas.map(a => chip(a, `${a} (${outlets.filter(o => o.area === a).length})`))}
      </div>
      {areas.filter(a => shown.some(o => o.area === a)).map(a => (
        <div key={a}>
          <h3>{a}</h3>
          <div className="pickup-cards">
            {shown.filter(o => o.area === a).map(o => (
              <article key={o._id} className={`pickup-card${o._id === selected ? ' on' : ''}`}>
                <button type="button" className="pickup-choose" data-sound="select" aria-pressed={o._id === selected} onClick={() => onSelect(o._id)}>
                  {outletPhoto(o) ? <img src={outletPhoto(o)} alt="" /> : <span className="pickup-blank">No picture yet</span>}
                  <strong>{o.name}</strong>
                  <small>{o.location}</small>
                  {availability && <span className={`stock-note${availability(o).full ? ' full' : ''}`}>{availability(o).text}</span>}
                </button>
                <button type="button" className="heart" aria-pressed={o._id === favourite} aria-label={`Favourite ${o.name}`} onClick={() => onFavourite(o._id)}>{o._id === favourite ? '♥' : '♡'}</button>
              </article>
            ))}
          </div>
        </div>
      ))}
      {!shown.length && <p>No pickup point matches that search.</p>}
    </section>
  );
}