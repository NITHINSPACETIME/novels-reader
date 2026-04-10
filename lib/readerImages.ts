export const PLACEHOLDER_COVER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 360'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23232533'/%3E%3Cstop offset='100%25' stop-color='%23161822'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='240' height='360' fill='url(%23g)'/%3E%3Crect x='22' y='28' width='196' height='304' rx='16' fill='none' stroke='%23ffffff' stroke-opacity='0.14' stroke-width='1.5'/%3E%3Cpath d='M92 162h56M92 178h40M92 194h48' stroke='%23b5c4ff' stroke-opacity='0.5' stroke-width='4' stroke-linecap='round'/%3E%3C/svg%3E";

export function recoverCoverImage(img: HTMLImageElement, fallback = PLACEHOLDER_COVER): void {
  if (img.dataset.recovered) return;
  img.dataset.recovered = "1";
  img.src = fallback;
}
