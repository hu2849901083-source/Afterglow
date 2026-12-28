const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
for (const script of ['build.cjs', ...fs.readdirSync(path.join(__dirname,'tests')).filter(name=>name.endsWith('.cjs')).map(name=>'tests/'+name)]) {
  execFileSync(process.execPath,[script],{cwd:__dirname,stdio:'inherit'});
}
