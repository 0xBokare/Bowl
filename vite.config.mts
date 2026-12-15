import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({root:'src/renderer',base:'./',plugins:[tailwindcss()],build:{outDir:'../renderer-dist',emptyOutDir:true,sourcemap:false,target:'es2022'},server:{host:'127.0.0.1',strictPort:true}});
