const test=require('node:test'),assert=require('node:assert/strict');
const p=require('../src/core/job-profit.js');
const costs={labor:120,materials:60,travel:10,equipment:10,overhead:20};
test('actual profit uses recorded costs not estimate markup',()=>{
 const r=p.jobResult({status:'Paid',actualCosts:costs},350,200);
 assert.equal(r.actualCost,220);assert.equal(r.profit,130);assert.equal(r.margin,37.14);assert.equal(r.estimatedProfit,150);assert.equal(r.costVariance,20);
});
test('unknown costs stay unknown, explicit zero allowed',()=>{
 assert.equal(p.jobResult({status:'Complete'},100,20).profit,null);
 assert.equal(p.jobResult({status:'Complete',actualCosts:{labor:0}},100,20).profit,null);
 assert.equal(p.jobResult({status:'Complete',actualCosts:Object.fromEntries(p.CATEGORIES.map(k=>[k,0]))},100,20).profit,100);
 assert.throws(()=>p.validateActual({...costs,labor:null}));assert.throws(()=>p.validateActual({...costs,travel:-1}));
});
test('losses and zero revenue',()=>{
 const r=p.jobResult({status:'Complete',actualCosts:costs},0,200);
 assert.equal(r.profit,-220);assert.equal(r.margin,null);
});
test('excludes samples and open work; separates collected and owed and uses weighted margin',()=>{
 const results=[p.jobResult({status:'Paid',actualCosts:costs},350,200),p.jobResult({status:'Invoiced'},100,50),p.jobResult({status:'Complete',actualCosts:costs},250,200),p.jobResult({status:'Estimate',actualCosts:costs},500,100),p.jobResult({status:'Paid',sample:true,actualCosts:costs},800,100)];
 assert.deepEqual(p.summarize(results),{completedRevenue:700,costedRevenue:600,actualCost:440,profit:160,margin:26.67,paidRevenue:350,unpaidRevenue:100,unbilledRevenue:250,costedJobs:2,missingCosts:1});
 assert.equal(p.summarize([]).profit,null);
});
