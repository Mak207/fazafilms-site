import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
const root=dirname(fileURLToPath(import.meta.url));
const require=createRequire(import.meta.url);
const sibling=join(root,'../../v15-quality/authoring');
const {build}=require(require.resolve('esbuild',{paths:[root,sibling]}));
const shared={bundle:true,minify:true,format:'iife',target:'es2020',legalComments:'inline',nodePaths:[join(sibling,'node_modules')]};
await build({...shared,entryPoints:[join(root,'src/main.js')],outfile:join(root,'dist/taif-viewer.bundle.js')});
await build({...shared,entryPoints:[join(root,'src/movie.js')],outfile:join(root,'../movie-v16.js')});
console.log('Bundled v16 viewer and film from shared sources');

