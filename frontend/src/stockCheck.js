// Works out which pickup points can supply a cart. stock = [{ productId, outletId, qty }]
export const qtyAt = (stock, outletId, productId) => stock.find(s => s.outletId === outletId && s.productId === productId)?.qty ?? 0;

// The most bunches of one vegetable that any single outlet has.
export const mostAnywhere = (stock, productId) => Math.max(0, ...stock.filter(s => s.productId === productId).map(s => s.qty));

// For one outlet: what is short, and how many of the wanted bunches it can supply.
export function checkOutlet(stock, outletId, basket) {
  const lines = Object.entries(basket).filter(([, wanted]) => wanted > 0)
    .map(([productId, wanted]) => ({ productId, wanted, has: Math.min(wanted, qtyAt(stock, outletId, productId)) }));
  return {
    short: lines.filter(l => l.has < l.wanted),
    supplied: lines.reduce((n, l) => n + l.has, 0),
    full: lines.every(l => l.has === l.wanted)
  };
}