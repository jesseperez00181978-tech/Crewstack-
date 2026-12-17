(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.CrewStackProfit=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const CATEGORIES=Object.freeze(['labor','materials','travel','equipment','overhead']);
 const finished=new Set(['Complete','Invoiced','Paid']);
 const cents=(v,label)=>{
  if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>999999999999)throw new TypeError(label+' must be a valid non-negative amount.');
  return Math.round((v+Number.EPSILON)*100);
 };
 const margin=(profit,revenue)=>revenue?Math.round(profit/revenue*10000)/100:null;
 function validateActual(costs){
  if(!costs||typeof costs!=='object')throw new TypeError('Enter every actual cost.');
  return Object.fromEntries(CATEGORIES.map(k=>[k,cents(costs[k],k)/100]));
 }
 function jobResult(job,revenue,estimateCost){
  const rev=cents(revenue,'Revenue'),est=cents(estimateCost,'Estimated cost');
  let cost=null;
  if(finished.has(job.status)&&job.actualCosts!=null){
   try{const values=validateActual(job.actualCosts);cost=CATEGORIES.reduce((n,k)=>n+cents(values[k],k),0)}catch{}
  }
  return {status:job.status,sample:!!job.sample,revenue:rev/100,estimatedCost:est/100,estimatedProfit:(rev-est)/100,recorded:cost!==null,actualCost:cost===null?null:cost/100,profit:cost===null?null:(rev-cost)/100,margin:cost===null?null:margin(rev-cost,rev),costVariance:cost===null?null:(cost-est)/100};
 }
 function summarize(results){
  let completedRevenue=0,costedRevenue=0,actualCost=0,paidRevenue=0,unpaidRevenue=0,unbilledRevenue=0,costedJobs=0,missingCosts=0;
  for(const r of results){
   if(r.sample||!finished.has(r.status))continue;
   const rev=cents(r.revenue,'Revenue');completedRevenue+=rev;
   if(r.status==='Paid')paidRevenue+=rev;
   if(r.status==='Invoiced')unpaidRevenue+=rev;
   if(r.status==='Complete')unbilledRevenue+=rev;
   if(!r.recorded){missingCosts++;continue}
   costedJobs++;costedRevenue+=rev;actualCost+=cents(r.actualCost,'Actual cost');
  }
  const profit=costedRevenue-actualCost;
  return {completedRevenue:completedRevenue/100,costedRevenue:costedRevenue/100,actualCost:actualCost/100,profit:costedJobs?profit/100:null,margin:margin(profit,costedRevenue),paidRevenue:paidRevenue/100,unpaidRevenue:unpaidRevenue/100,unbilledRevenue:unbilledRevenue/100,costedJobs,missingCosts};
 }
 return {CATEGORIES,validateActual,jobResult,summarize,isFinished:s=>finished.has(s)};
});
