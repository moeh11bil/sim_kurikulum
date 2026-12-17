<script setup lang="ts">
const username = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)
const user = useAuthUser()

async function handleLogin() {
  error.value = ''
  loading.value = true
  try {
    const res = await $fetch<{ id: number; username: string; name: string; role: 'ADMIN' | 'KURIKULUM' | 'KEPALA_MADRASAH' }>('/api/auth/login', {
      method: 'POST',
      body: { username: username.value, password: password.value },
    })
    user.value = res
    await navigateTo('/')
  } catch (err: any) {
    error.value = err?.data?.statusMessage || 'Login gagal'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-light-surface flex items-center justify-center px-4 py-10">
    <div class="w-full max-w-md">
      <div class="mb-8 text-center">
        <div class="w-12 h-12 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center mx-auto mb-4">
          <span class="material-symbols-outlined text-[24px]" aria-hidden="true">menu_book</span>
        </div>
        <p class="font-body text-[11px] font-semibold tracking-[0.12em] text-light-primary uppercase">SIM Kurikulum</p>
        <h1 class="font-headline text-[28px] leading-9 font-semibold text-light-on-surface mt-2">Masuk</h1>
        <p class="font-body text-sm text-light-on-surface-variant mt-2">MA Al Ikhlas Kabupaten Karawang</p>
      </div>

      <div class="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-md p-6">
        <form class="space-y-4" @submit.prevent="handleLogin">
          <div class="space-y-1.5">
            <label for="username" class="block font-body text-sm font-medium text-light-on-surface">Username</label>
            <input id="username" v-model="username" type="text" autocomplete="username" required class="w-full px-3 py-2.5 font-body text-sm text-light-on-surface bg-light-surface-container-lowest border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary focus:border-light-primary" placeholder="Username" />
          </div>
          <div class="space-y-1.5">
            <label for="password" class="block font-body text-sm font-medium text-light-on-surface">Password</label>
            <input id="password" v-model="password" type="password" autocomplete="current-password" required class="w-full px-3 py-2.5 font-body text-sm text-light-on-surface bg-light-surface-container-lowest border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary focus:border-light-primary" placeholder="Password" />
          </div>

          <p v-if="error" class="text-sm text-light-error bg-light-error-container/40 border border-light-error/20 rounded px-3 py-2" role="alert">{{ error }}</p>

          <button type="submit" :disabled="loading" class="w-full inline-flex items-center justify-center px-4 py-2.5 font-body text-sm font-semibold text-light-on-primary bg-light-primary rounded hover:bg-light-primary-container transition-colors disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2">
            {{ loading ? 'Memproses...' : 'Masuk' }}
          </button>
        </form>
      </div>

      <p class="mt-5 text-center font-body text-xs text-light-on-surface-variant">Tahun ajaran 2026/2027</p>
    </div>
  </div>
</template>
