import { cp, mkdir } from 'node:fs/promises'
await mkdir('dist', { recursive: true })
await cp('public', 'dist', { recursive: true })
const font = 'node_modules/@fontsource-variable/inter/'
await cp(font + 'files/inter-latin-wght-normal.woff2', 'dist/font.woff2')
await cp(font + 'LICENSE', 'dist/Inter-LICENSE.txt')
