export default defineNuxtRouteMiddleware(async (to) => {
  const user = useAuthUser()

  // Try to hydrate user on first navigation
  if (user.value === null) {
    try {
      const res = await $fetch<{ user: any }>('/api/auth/me', {
        headers: import.meta.server ? useRequestHeaders(['cookie']) : undefined,
      })
      user.value = res.user
    } catch {
      user.value = null
    }
  }

  if (!user.value && to.path !== '/login') {
    return navigateTo('/login')
  }

  if (user.value && to.path === '/login') {
    return navigateTo('/')
  }
})
