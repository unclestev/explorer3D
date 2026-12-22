/* Traffic with stop signs. */
const test=require('node:test'), A=require('assert'), {flows}=require('./town');
test('stop signs: cars keep moving and never overlap',()=>flows({stops:[[140,140],[-140,140],[0,140]]}));
