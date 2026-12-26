import {readFileSync,writeFileSync} from 'node:fs'
const read=f=>readFileSync(f,'utf8')
writeFileSync('dist/server/index.js', 'const HTML='+JSON.stringify(read('ui/index.html'))+', JS='+JSON.stringify(read('ui/app.js'))+';\n'+read('worker/index.js'))
