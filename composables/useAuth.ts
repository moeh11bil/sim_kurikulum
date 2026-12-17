export type AuthUser = {
  id: number
  username: string
  name: string
  role: 'ADMIN' | 'KURIKULUM' | 'KEPALA_MADRASAH'
}

export const useAuthUser = () => useState<AuthUser | null>('auth_user', () => null)

export async function fetchAuthUser() {
  const userState = useAuthUser()
  try {
    const res = await $fetch<{ user: AuthUser | null }>('/api/auth/me')
    userState.value = res.user
  } catch {
    userState.value = null
  }
  return userState.value
}

export async function logout() {
  await $fetch('/api/auth/logout', { method: 'POST' }).catch(() => {})
  const userState = useAuthUser()
  userState.value = null
  await navigateTo('/login')
}
