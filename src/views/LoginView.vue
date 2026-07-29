<template>
  <div class="login-container">
    <div class="login-form">
      <h2>Authorization</h2>
      <form @submit.prevent="handleLogin">
        <div class="form-group">
          <label for="username">Login:</label>
          <input
            id="username"
            v-model="loginForm.username"
            type="text"
            required
            :disabled="store.loading"
            placeholder="Enter your login"
          />
        </div>

        <div class="form-group">
          <label for="password">Password:</label>
          <input
            id="password"
            v-model="loginForm.password"
            type="password"
            required
            :disabled="store.loading"
            placeholder="Enter your password"
          />
        </div>

        <div v-if="errorMessage" class="error-message">
          {{ errorMessage }}
        </div>

        <button type="submit" :disabled="store.loading || !isFormValid" class="login-btn">
          <span v-if="store.loading">Signing in...</span>
          <span v-else>Sign In</span>
        </button>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '@/stores/app'

const store = useAppStore()
const router = useRouter()

const loginForm = ref({
  username: '',
  password: '',
})
const errorMessage = ref('')

const isFormValid = computed(() => {
  return loginForm.value.username.trim() && loginForm.value.password.trim()
})

async function handleLogin() {
  errorMessage.value = ''
  const error = await store.login(loginForm.value.username, loginForm.value.password)
  if (error) {
    errorMessage.value = error
  } else {
    router.push('/home')
  }
}

// F2 — быстрый вход admin/admin
function handleKeyDown(event: KeyboardEvent) {
  if (event.key === 'F2') {
    event.preventDefault()
    store.login('admin', 'admin').then((error) => {
      if (!error) router.push('/home')
    })
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeyDown)
})
</script>

<style scoped>
.login-container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  background-color: #eee;
}

.login-form {
  background: white;
  padding: 2rem;
  border-radius: 10px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);
  width: 100%;
  max-width: 400px;
}

h2 {
  text-align: center;
  margin-bottom: 1.5rem;
  color: #333;
}

.form-group {
  margin-bottom: 1.5rem;
}

label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 600;
  color: #555;
}

input {
  width: 100%;
  padding: 0.75rem;
  border: 2px solid #e1e5e9;
  border-radius: 5px;
  box-sizing: border-box;
  font-size: 1rem;
  transition: border-color 0.3s;
}

input:focus {
  outline: none;
  border-color: #667eea;
}

input:disabled {
  background-color: #f8f9fa;
  cursor: not-allowed;
}

.login-btn {
  width: 100%;
  padding: 0.75rem;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  border-radius: 5px;
  cursor: pointer;
  font-size: 1rem;
  font-weight: 600;
  transition: transform 0.2s;
}

.login-btn:hover:not(:disabled) {
  transform: translateY(-2px);
}

.login-btn:disabled {
  background: #6c757d;
  cursor: not-allowed;
  transform: none;
}

.error-message {
  color: #dc3545;
  margin-bottom: 1rem;
  padding: 0.75rem;
  background: #f8d7da;
  border-radius: 5px;
  text-align: center;
}
</style>
