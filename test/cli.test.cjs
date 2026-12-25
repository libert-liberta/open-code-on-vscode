const test = require('node:test');
const assert = require('node:assert/strict');
const {localLink, executable} = require('../dist/cli');
test('chooses the local pairing link from multiline output', () => {
  const link = 'http://127.0.0.1:31234/auth/connect/test-only';
  assert.equal(localLink('https://example.org/auth/connect/demo\r\n  '+link+'\r\n').href, link);
});
test('rejects remote or malformed links', () => {
  for (const host of ['example.org','127.0.0.1.example.org','127.0.0.1:123@localhost','0.0.0.0']) {
    assert.throws(()=>localLink(`http://${host}:28894/auth/connect/demo`));
  }
  for (const token of ['', '..', 'a"', 'a/b', 'a?next=external']) {
    assert.throws(()=>localLink('http://127.0.0.1:28894/auth/connect/'+token));
  }
});
test('explicit executable must be absolute', () => assert.throws(()=>executable('opencode.exe')));
