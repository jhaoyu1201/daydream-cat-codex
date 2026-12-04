import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 讓 dist/index.html 可以直接雙擊用瀏覽器開（file://）：
// 瀏覽器不允許 file:// 載入 ES module，所以輸出成一般腳本（IIFE）並拿掉 type="module" / crossorigin。
const fileProtocolFriendly = () => ({
  name: 'file-protocol-friendly',
  apply: 'build',
  enforce: 'post',
  transformIndexHtml(html) {
    return html
      .replace(/<script type="module" crossorigin/g, '<script defer')
      .replace(/ crossorigin(?=[ >])/g, '')
  },
})

export default defineConfig({
  plugins: [react(), fileProtocolFriendly()],
  base: './',
  build: {
    modulePreload: false,
    rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } },
  },
})
