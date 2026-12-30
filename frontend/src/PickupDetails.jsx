import { useState } from 'react';
import './PickupDetails.css';

export default function PickupDetails({ outlet, photo, slots, selected, formatDay, disabled, onPickTime, onBack, summary }) {
  const days = [...new Set(slots.map(s => s.slice(0, 10)))];
  const [chosenDay, setDay] = useState(selected.slice(0, 10));
  const day = days.includes(chosenDay) ? chosenDay : days[0];

  return (
    <div className="card pd">
      {photo && <img className="pd-photo" src={photo} alt={outlet.name} />}
      <div className="pd-body">
        <h3>{outlet.name}</h3>
        <p>{outlet.location}. Open {outlet.opens}:00 to {outlet.closes}:00.<br />
          Support: <a href={`tel:${outlet.phone}`}>{outlet.phone}</a></p>
        {slots.length ? (
          <>
            <label>Pickup day
              <select value={day} onChange={e => setDay(e.target.value)}>
                {days.map(d => <option key={d} value={d}>{formatDay(`${d}T12:00:00+03:00`)}</option>)}
              </select>
            </label>
            <p id="pd-time">Tap a time to see your order summary</p>
            <div className="pd-times" role="group" aria-labelledby="pd-time">
              {slots.filter(s => s.startsWith(day)).map(s => (
                <button type="button" key={s} disabled={disabled} onClick={() => onPickTime(s)}>{s.slice(11)}</button>
              ))}
            </div>
          </>
        ) : <p role="status">No pickup times left here. Choose another pickup point.</p>}
        <div className="pd-foot">
          <button type="button" onClick={onBack}>Back</button>
          <span>{summary}</span>
        </div>
      </div>
    </div>
  );
}