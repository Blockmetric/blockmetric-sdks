// Marks dist/cjs as CommonJS (the package itself is "type": "module"), so require('blockmetric') loads the files that
// tsconfig.cjs.json emitted. Run by `npm run build` after both compiler passes.
import fs from 'node:fs'

fs.mkdirSync(new URL('./dist/cjs/', import.meta.url), { recursive: true })
fs.writeFileSync(new URL('./dist/cjs/package.json', import.meta.url), '{ "type": "commonjs" }\n')
