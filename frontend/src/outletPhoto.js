// Pictures in frontend/public/images. A link saved in the admin dashboard replaces them.
const FILES = {
  charlos: 'pickup-charlos restaurant.png',
  glory: 'pickup-glory-cafe.png',
  mimshack: 'pickup-mimshack.png',
  shalom: 'pickup-shalom-hotel.png',
  shirikisho: 'pickup-shirikisho hotel.png'
};

export function outletPhoto(outlet) {
  if (outlet.photo) return outlet.photo;
  const key = Object.keys(FILES).find(k => outlet.name.toLowerCase().includes(k));
  return key ? encodeURI(`/images/${FILES[key]}`) : '';
}