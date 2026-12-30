/** The one word that says how a business stands, with its colour. */
export const statusOf = (user, profile) => {
  if (user?.active === 0) return ['Blocked', 'is-red'];
  const status = String(profile?.status || '').toUpperCase();
  if (status === 'VERIFIED') return ['KYC approved', 'is-green'];
  if (status === 'UNDER_REVIEW' || status === 'SUBMITTED') return ['KYC to check', 'is-amber'];
  if (status === 'REJECTED') return ['KYC sent back', 'is-red'];
  return ['KYC not done', ''];
};
