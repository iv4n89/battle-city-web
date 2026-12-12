import {defineConfig} from 'vite'
export default defineConfig(({mode})=>mode==='pages'?{
  base:'./',publicDir:false,build:{outDir:'pages-dist'}
}:{})
