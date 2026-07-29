import './assets/main.css'
import '@mdi/font/css/materialdesignicons.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community';

import App from './App.vue'
import router from './router'
import vuetify from './plugins/vuetify'

ModuleRegistry.registerModules([AllCommunityModule]);
const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(vuetify)

app.mount('#app')
