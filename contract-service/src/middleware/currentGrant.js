export async function currentGrant(req, facilityId) {
  const { data, status } = await req.core.get('/auth/financial-access', {
    timeout: 4000, maxRedirects: 0,
  });
  if (status !== 200 || data?.actorId !== req.user.id || data?.facilityId !== String(facilityId)) return 'none';
  return ['editor','viewer'].includes(data.access) ? data.access : 'none';
}
