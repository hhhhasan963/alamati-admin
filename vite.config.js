import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' مهم: الملفات تُحمَّل بمسارات نسبية، فيعمل الموقع من أي مجلد/دومين وداخل WebView (Capacitor) لاحقاً.
// والتنقل بين الصفحات بـ hash (#/messages) فلا يحتاج الخادم أي إعادة توجيه.
export default defineConfig({
  base: './',
  plugins: [react()],
});
