import {createRequire} from 'module';import fs from 'fs';
const require=createRequire(import.meta.url);
const I=require('../app/arena-institute-campus.js');
const m=I.buildModel();const v=I.validateModel(m);
if(!v.ok){console.error(v);process.exit(1);}
fs.writeFileSync(new URL('../app/arena-institute-campus.json',import.meta.url),JSON.stringify(m,null,1)+'\n');
console.log('campus model',m.model_hash,m.counts);
