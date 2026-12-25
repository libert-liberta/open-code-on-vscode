const {test}=require('node:test');
const assert=require('node:assert/strict');
const {activePath,matches}=require('../dist/workspace');
const root='C:\\Projects\\テスト';
test('relative names preserve Unicode and spaces',()=>{
  assert.equal(activePath(root,root+'\\src\\main 日本語.ts'),'src/main 日本語.ts');
});
test('no paths outside the root or common credential files',()=>{
  for(const name of ['..\\other.ts','.git/config','sub/.env.prod','id_rsa','.npmrc','cert.pem','credentials.json']) {
    assert.equal(activePath(root,root+'\\'+name),undefined);
  }
  for(const name of [undefined,'relative','D:\\file.txt',root+'-other\\file.txt']) assert.equal(activePath(root,name),undefined);
});
test('only a valid session in the exact directory may be linked',()=>{
  const s={id:'ses_test',location:{directory:root.toLowerCase()}};
  assert.ok(matches(s,root));
  assert.ok(!matches(s,root+'\\src'));
  assert.ok(!matches({...s,id:'ses_x/other'},root));
  assert.ok(!matches({...s,time:{archived:1}},root));
});
