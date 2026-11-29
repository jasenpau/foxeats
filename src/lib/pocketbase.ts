import PocketBase from 'pocketbase'

// Same-origin: Vite proxies /api to PocketBase in dev, and Nginx (to PocketBase) serves both in production.
export const pb = new PocketBase('/')
