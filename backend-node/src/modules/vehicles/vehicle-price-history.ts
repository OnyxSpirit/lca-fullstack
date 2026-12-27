export function vehiclePriceChanged(
  current: { salePrice: number; minimumPrice: number },
  next: { salePrice?: number | null; minimumPrice?: number | null },
) {
  return (next.salePrice != null && next.salePrice !== current.salePrice) ||
    (next.minimumPrice != null && next.minimumPrice !== current.minimumPrice);
}
