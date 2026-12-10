'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');

test('native HTTP request bodies have a fixed 64 KiB maximum', () => {
  assert.match(source, /const MAX_REQUEST_BODY_BYTES = 64 \* 1024/);
  assert.match(source, /receivedBytes \+= chunk\.length/);
  assert.match(source, /receivedBytes > MAX_REQUEST_BODY_BYTES/);
  assert.match(source, /chunks\.push\(chunk\)/);
  assert.match(source, /Buffer\.concat\(chunks, receivedBytes\)\.toString\("utf8"\)/);
});

test('oversized request streams are stopped and rejected with HTTP 413', () => {
  assert.match(source, /fail\("BODY_TOO_LARGE"/);
  assert.match(source, /req\.resume\(\)/);
  assert.match(source, /error\.code === "BODY_TOO_LARGE"/);
  assert.match(source, /tooLarge \? 413 : 400/);
  assert.match(source, /REQUEST_BODY_TOO_LARGE/);
});

test('malformed JSON and non-object JSON bodies fail closed', () => {
  assert.match(source, /JSON\.parse\(Buffer\.concat\(chunks, receivedBytes\)\.toString\("utf8"\)\)/);
  assert.match(source, /!parsed \|\| typeof parsed !== "object" \|\| Array\.isArray\(parsed\)/);
  assert.match(source, /INVALID_REQUEST_BODY/);
  assert.doesNotMatch(source, /catch \{ resolve\(\{ raw \}\); \}/);
});

test('every native route that reads a request body handles parser errors', () => {
  const reads = source.match(/await readBody\(req\)/g) || [];
  const handled = source.match(/try \{ body = await readBody\(req\); \} catch \(error\) \{ return sendBodyError\(res, error\); \}/g) || [];
  assert.equal(reads.length, 2, 'expected only bookmark and chat JSON body readers');
  assert.equal(handled.length, reads.length, 'every request body read must return a controlled client error');
});
