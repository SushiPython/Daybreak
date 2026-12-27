const assert=require('assert'),fs=require('fs'),p=require('path')
const {plan,validate}=require('./daybreak')
const manual={name:'Desktop',custom:true},doc={apps:[manual],env:{keep:'me'}}
const g={id:'sample',name:'Sample',target:p.resolve('sample.exe'),proof:p.resolve('absent.exe')}
const yes={sample:true}
assert.deepStrictEqual(plan(doc,{},[g],{}).doc,doc)
const first=plan(doc,{},[g],yes)
assert.equal(first.doc.apps.length,2)
assert.deepStrictEqual(plan(first.doc,first.next,[g],yes).doc,first.doc)
assert.deepStrictEqual(plan(first.doc,first.next,[],yes).doc,doc)
assert.deepStrictEqual(plan(first.doc,first.next,[g],{sample:false}).doc,doc)
assert.equal(plan(first.doc,first.next,[{...g,name:'Renamed'}],yes).changes[0],'UPDATE Renamed')
const edited=JSON.parse(JSON.stringify(first.doc))
edited.apps[1].custom=true
assert.deepStrictEqual(plan(edited,first.next,[],yes).doc,edited)
assert.throws(()=>validate({apps:{}}))
assert.deepStrictEqual(plan(doc,{},[{...g,name:'Desktop'}],yes).doc,doc)
console.log('Plan tests passed')
