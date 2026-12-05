import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// HTTPS é obrigatório para o celular liberar o microfone fora do localhost.
export default defineConfig({
  plugins: [react(), basicSsl()],
  base: './',
});
