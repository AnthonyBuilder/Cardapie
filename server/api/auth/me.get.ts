export default defineEventHandler(async (event) => {
  const identity = await getSessionIdentity(event)
  const user = identity ? await getUserById(identity.uid) : null
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return { user: user ? { email: user.email } : null, needsRestaurant: !!identity && !user }
})
