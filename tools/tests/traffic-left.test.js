/* Traffic without signs, where they drive on the left. */
const test=require('node:test'), A=require('assert'), {flows}=require('./town');
test('no signs, on the left: cars keep moving and never overlap',()=>flows({side:-1}));
