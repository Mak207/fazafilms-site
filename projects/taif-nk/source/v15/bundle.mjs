import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root=dirname(fileURLToPath(import.meta.url));
await build({entryPoints:[join(root,'src/main.js')],outfile:join(root,'dist/taif-viewer.bundle.js'),bundle:true,minify:true,format:'iife',target:'es2020',legalComments:'inline'});
console.log('Bundled Three.js, GLTFLoader and OrbitControls into dist/taif-viewer.bundle.js');
