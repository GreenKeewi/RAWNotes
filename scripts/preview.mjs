import { context } from 'esbuild'

// Serve only the compiled directory, never the repository root.
const server = await context({ outdir: 'dist', write: false })
const { port } = await server.serve({
  servedir: 'dist',
  host: '127.0.0.1',
  port: Number(process.env.PORT || process.env.npm_config_port || 4173),
})
console.log('RAWNotes is running at http://127.0.0.1:' + port)
