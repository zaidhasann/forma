// SPDX-License-Identifier: AGPL-3.0-or-later
export function buildUpiUrl(
  upiId: string,
  upiName: string,
  amount?: number | string | null
): string {
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: upiName.trim() || 'Forma',
    cu: 'INR',
    tn: 'Forma support',
  });

  if (amount !== undefined && amount !== null && amount !== '') {
    const num = typeof amount === 'number' ? amount : Number(amount);
    if (Number.isInteger(num) && num >= 1 && num <= 100000) {
      params.set('am', String(num));
    }
  }

  return `upi://pay?${params.toString().replace(/\+/g, '%20')}`;
}
