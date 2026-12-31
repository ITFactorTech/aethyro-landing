import {createRequire} from 'module';
const require=createRequire(import.meta.url);
const I=require('../app/arena-institute.js');
let pass=0,fail=0;function t(n,c){if(c){pass++;console.log('PASS',n);}else{fail++;console.log('FAIL',n);}}
const m=I.buildModel();
t('model valid',I.validateModel(m).ok);
t('flags draft',m.public_claim===false&&m.live_write===false&&m.simulated===false&&m.promotion==='none');
t('5 schools',m.schools.length===5);
t('3 faculty roles',m.faculty_roles.length===3);
t('no self grading roles',m.faculty_roles.every(r=>r.may_grade_own_work===false));
t('6 surfaces draft',m.surfaces.length===6&&m.surfaces.every(s=>s.live===false&&s.public===false));
t('honest zero counts',m.counts.students_enrolled===0&&m.counts.faculty_appointed===0&&m.counts.papers_published===0);
t('council separated ok',I.validateCouncil({proposer:'a',verifier:'b',adversary:'c'}).ok);
t('council self-grade denied',!I.validateCouncil({proposer:'a',verifier:'a',adversary:'c'}).ok);
t('council adversary=proposer denied',!I.validateCouncil({proposer:'a',verifier:'b',adversary:'a'}).ok);
t('council unfilled denied',!I.validateCouncil({proposer:'a',verifier:'b'}).ok);
t('admissions ok',I.checkGate('admissions',{verified_capability:true,wrong_pass:0}).ok);
t('admissions wrong-pass denied',!I.checkGate('admissions',{verified_capability:true,wrong_pass:1}).ok);
t('graduation ok',I.checkGate('graduation',{fresh_unseen_n:200,wrong_pass:0,retention_passed:true}).ok);
t('graduation small n denied',!I.checkGate('graduation',{fresh_unseen_n:50,wrong_pass:0,retention_passed:true}).ok);
t('graduation no retention denied',!I.checkGate('graduation',{fresh_unseen_n:400,wrong_pass:0}).ok);
t('tenure ok',I.checkGate('tenure',{graduated:true,retention_30d_passed:true,adversarial_review_passed:true}).ok);
t('tenure no review denied',!I.checkGate('tenure',{graduated:true,retention_30d_passed:true}).ok);
t('unknown gate denied',!I.checkGate('dean',{}).ok);
const H='a'.repeat(64);
t('intake->hypothesis hash ok',I.transition('intake_quarantine','hypothesis_committed',{hypothesis_hash:H}).ok);
t('hypothesis without hash denied',!I.transition('intake_quarantine','hypothesis_committed',{}).ok);
t('stage skip denied',!I.transition('intake_quarantine','experiment',{preregistered:true}).ok);
t('experiment without prereg denied',!I.transition('preregistered','experiment',{}).ok);
t('experiment with prereg ok',I.transition('preregistered','experiment',{preregistered:true}).ok);
t('publish without review denied',!I.transition('adversarial_review','published',{result:'positive'}).ok);
t('publish positive ok',I.transition('adversarial_review','published',{adversarial_review_passed:true,result:'positive'}).ok);
t('publish negative ok',I.transition('adversarial_review','published',{adversarial_review_passed:true,result:'negative'}).ok);
t('publish no result denied',!I.transition('adversarial_review','published',{adversarial_review_passed:true}).ok);
function mut(fn){const c=JSON.parse(JSON.stringify(m));fn(c);
 // rehash to prove semantic validator, not hash only
 const crypto=require('crypto');
 function can(v){if(v===null||typeof v!=='object')return JSON.stringify(v);
  if(Array.isArray(v))return '['+v.map(can).join(',')+']';
  return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+can(v[k])).join(',')+'}';}
 delete c.model_hash;c.model_hash=crypto.createHash('sha256').update(can(c)).digest('hex');return c;}
t('mutation live surface rejected',!I.validateModel(mut(c=>c.surfaces[0].live=true)).ok);
t('mutation public claim rejected',!I.validateModel(mut(c=>c.public_claim=true)).ok);
t('mutation invented papers rejected',!I.validateModel(mut(c=>c.counts.papers_published=12)).ok);
t('mutation invented students rejected',!I.validateModel(mut(c=>c.counts.students_enrolled=100)).ok);
t('mutation self-grading rejected',!I.validateModel(mut(c=>c.faculty_roles[0].may_grade_own_work=true)).ok);
t('mutation promotion rejected',!I.validateModel(mut(c=>c.promotion='live')).ok);
console.log(`institute ${pass}/${pass+fail}`);process.exit(fail?1:0);
