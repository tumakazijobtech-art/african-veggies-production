// Institutions and areas are managed on the admin dashboard.
export const NO_INSTITUTION = "I'm not at an institution";

// Areas around one institution. People without one can choose from all areas.
export function areasFor(list, institution) {
  if (!institution) return [];
  const match = list.find(i => i.name === institution);
  return match ? match.areas : [...new Set(list.flatMap(i => i.areas))].sort();
}

// Pickup points in the customer's area, otherwise those around their institution.
export function nearbyPickups(outlets, user, institutions = []) {
  const inArea = outlets.filter(o => user?.area && o.area === user.area);
  if (inArea.length) return inArea;
  const around = institutions.find(i => i.name === user?.institution)?.areas ?? [];
  return outlets.filter(o => around.includes(o.area));
}