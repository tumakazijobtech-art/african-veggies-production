import { useState } from 'react';
import './VegInfo.css';

// The words shown for each vegetable. Edit them here.
const INFO = {
  managu: {
    about: 'African nightshade: tender dark leaves with a pleasantly bitter taste.',
    cook: ['Pick the leaves and soft stems, then wash well in safe water.', 'Fry onion and tomato in a little oil.', 'Add the leaves with a splash of water, cover and cook for 10–15 minutes.', 'For a milder taste, stir in some milk and simmer for 5 minutes more.'],
    more: 'Cook the leaves before eating. Remove any berries, as unripe nightshade berries are poisonous. Goes well with ugali.',
  },
  terere: {
    about: 'Amaranth leaves: soft, mild and quick to cook.',
    cook: ['Wash well and chop roughly.', 'Fry onion and tomato in a little oil.', 'Add the leaves and stir.', 'Cover and cook for 5–8 minutes, until soft. Add salt to taste.'],
    more: 'A good first choice if you find other greens too bitter. It mixes well with managu.',
  },
  saget: {
    about: 'Spider plant: leafy greens with a distinct, slightly bitter flavour.',
    cook: ['Pick the leaves and tender shoots, then wash well.', 'Boil in a little water for about 15 minutes.', 'Fry onion and tomato, then add the greens.', 'Stir in milk or cream and simmer until it thickens.'],
    more: 'Milk softens the bitterness. Some people cook it the night before and warm it thoroughly the next day; keep it in the fridge.',
  },
  kunde: {
    about: 'Cowpea leaves: hearty greens with an earthy taste.',
    cook: ['Remove tough stalks and wash the leaves well.', 'Boil in a little water for 10–15 minutes.', 'Fry onion and tomato in a little oil.', 'Add the greens and cook for 5 minutes. Groundnut paste is a tasty addition.'],
    more: 'These are the leaves of the same plant that gives us cowpeas. Often cooked together with mrenda.',
  },
  mrenda: {
    about: 'Jute mallow: small leaves that cook into a silky, slippery stew.',
    cook: ['Pick the leaves off the stems and wash well.', 'Bring a little water to the boil with a small pinch of bicarbonate of soda.', 'Add the leaves and cook for 5–10 minutes, stirring.', 'Add salt, and tomato or other greens if you like.'],
    more: 'The slippery texture is natural. It is a favourite with ugali.',
  },
};

export default function VegInfo({ id }) {
  const [panel, setPanel] = useState(null); // 'cook', 'more' or closed
  const info = INFO[id];
  if (!info) return null;

  const tab = (name, label) => (
    <button type="button" aria-expanded={panel === name} onClick={() => setPanel(panel === name ? null : name)}>{label}</button>
  );

  return (
    <div className="veg-info">
      <p>{info.about}</p>
      <div className="veg-info-buttons">{tab('cook', '🍲 How to cook')}{tab('more', 'Learn more')}</div>
      {panel === 'cook' && <ol>{info.cook.map(step => <li key={step}>{step}</li>)}</ol>}
      {panel === 'more' && <p className="veg-info-more">{info.more}</p>}
    </div>
  );
}