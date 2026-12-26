const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'../calculator/index.html'),'utf8'),scope={artifactCalculatorData:{materialRules:[{min:101,max:4501,cost:100,fail:.6}],synthesisCoefficients:{1:1}}};vm.createContext(scope);
const first=html.slice(html.indexOf('    let MATERIAL_TARGET_LEVEL'),html.indexOf('    function updateMaterialEstimate('));
const fees=html.slice(html.indexOf('    const SYNTHESIS_COEFFICIENTS'),html.indexOf('    function syncMaterialBudgetFromSynthesis('));
vm.runInContext(first+fees+`;globalThis.api={run(kind,start,target,use=true){enhancePotionKind=kind;useEnhancePotion=use;MATERIAL_TARGET_LEVEL=target;materialEstimateCache.clear();synthesisEstimateCache.clear();initializeMaterialTables();return{options:enhancementPotionOptions(),gain:enhancementLevelGain(31),materials:getMaterialEstimate(start),fees:getSynthesisEstimate(start,1,0,0)};}};`,scope);
const off=scope.api.run('1',4000,4001,false);assert.ok(Math.abs(off.materials.expected-250)<1e-8);assert.equal(off.fees.expected,6000/.4);
for(const [kind,mult,success,gain] of [['1',1,.6,31],['2:0',1,.6,31],['2:1',2,.7,38],['2:2',3,.8,46]]){
 const result=scope.api.run(kind,4000,4001);assert.ok(Math.abs(result.materials.expected-100*mult/success)<1e-8);
 assert.equal(result.gain,gain);assert.equal(result.materials.potionsExpected,Math.ceil(1/success));assert.ok(Number.isFinite(result.materials.potionsP90));
 assert.ok(Math.abs(result.fees.expected-6000/success)<1e-8,'Extra material sets do not multiply the gold fee');
 assert.equal(result.options.materials,mult);
}
const single=scope.api.run('2:0',4000,4300),triple=scope.api.run('2:2',4000,4300);
assert.ok(triple.materials.potionsExpected<single.materials.potionsExpected);assert.ok(triple.fees.expected<single.fees.expected);
assert.ok(Number.isFinite(triple.materials.expected)&&Number.isFinite(triple.materials.p90));assert.ok(Number.isFinite(triple.fees.p90));
const reset=scope.api.run('2:2',4000,4001,false);assert.equal(reset.materials.expected,off.materials.expected,'OFF restores the original estimator');
scope.artifactCalculatorData.materialRules[0].fail=0;const capped=scope.api.run('2:2',101,102);assert.equal(capped.materials.expected,300);assert.equal(capped.materials.potionsExpected,1,'Success never exceeds 100%');
console.log('Standalone calculator: potion 1/2, all material amounts, success cap inputs, rounded level gains, exact single-step materials/gold/attempts, long-range estimates and OFF restoration passed.');
