import { createApp } from 'vue'
import { createPinia } from 'pinia'
import '@fontsource/unbounded/cyrillic-500.css'
import '@fontsource/unbounded/cyrillic-600.css'
import '@fontsource/unbounded/latin-500.css'
import '@fontsource/unbounded/latin-600.css'
import '@fontsource/golos-text/cyrillic-400.css'
import '@fontsource/golos-text/cyrillic-500.css'
import '@fontsource/golos-text/cyrillic-600.css'
import '@fontsource/golos-text/latin-400.css'
import '@fontsource/golos-text/latin-500.css'
import '@fontsource/golos-text/latin-600.css'
import './styles/main.css'
import App from './App.vue'
import { router } from './router'
import { useAuthStore } from './stores/auth'
import { useAuthForApi } from './api/http'

const app = createApp(App)
app.use(createPinia())
useAuthForApi(useAuthStore())
app.use(router)
app.mount('#app')
