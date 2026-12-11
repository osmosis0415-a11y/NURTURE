import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const storage = new Map();
const ctx = {window:{addEventListener(){}},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},alert(){}};
vm.runInNewContext(readFileSync(new URL('../site/pos.js',import.meta.url),'utf8'),ctx);
const pos=ctx.window.NurturePOS;
test('GST exclusive calculation and rounding',()=>{
 const t=pos.totals({items:[{price:100,qty:2}],discount:{type:'pct',value:10}},{gstRate:5,pointValue:1});
 assert.equal(t.sub,200);assert.equal(t.disc,20);assert.equal(t.cgst,4.5);assert.equal(t.sgst,4.5);assert.equal(t.total,189);
});
test('inclusive tax and capped discount',()=>{
 const t=pos.totals({items:[{price:105,qty:1}]},{gstRate:5,pricesIncludeGst:true});
 assert.equal(t.base,100);assert.equal(t.total,105);
 assert.equal(pos.totals({items:[{price:100,qty:1}],discount:{type:'flat',value:200}},{gstRate:5}).total,0);
});
test('venue data isolation and storage failure reporting',()=>{
 const a={id:'a'},b={id:'b'};const db=pos.loadPos(a);db.seq=7;
 assert.equal(pos.savePos(a,db),true);assert.equal(pos.loadPos(a).seq,7);assert.equal(pos.loadPos(b).seq,0);
 const original=ctx.localStorage.setItem;ctx.localStorage.setItem=()=>{throw Error('quota')};
 try{assert.equal(pos.savePos(a,db),false)}finally{ctx.localStorage.setItem=original}
});
test('table ranges and duplicates',()=>assert.deepEqual(Array.from(pos.parseTables('T1-T3,T2,P1')),['T1','T2','T3','P1']));
