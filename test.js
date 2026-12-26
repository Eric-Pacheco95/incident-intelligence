import test from 'node:test';
import assert from 'node:assert/strict';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {buildIndex, selectEvidence} from './search.js';
import {prepare, rerank} from './sources.js';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const search = await prepare();
const q = 'invoice sync 429';
const hit = search(q);
test('retrieves the original text, scoped before ranking', () => {
  assert.equal(hit.evidence[0].id, 'INC-227');
  assert.match(hit.evidence[0].body, /Retry-After/);
  assert.deepEqual(search(q,{service:'identity'}).evidence, []);
  assert.equal(search('the and for').status,'insufficient');
  assert.equal(search('export missed dental refund').status,'insufficient');
  assert.throws(() => search(q, {limit:0}));
});
test('input is projected onto the four public fields and duplicate IDs fail', () => {
  const row = {id:'1',service:'api',title:'rate limited',body:'Try again later',extra:'hidden'};
  const find = buildIndex([row]);
  assert.equal(find('rate limited').evidence[0].extra, undefined);
  assert.throws(() => buildIndex([row,row]));
  assert.throws(() => buildIndex([{...row,body:''}]));
});
test('a model can abstain but cannot inject IDs or replace the source', async () => {
  assert.equal(selectEvidence(hit,[]).status,'insufficient');
  assert.throws(() => selectEvidence(hit,['INC-412']));
  assert.throws(() => selectEvidence(hit,['INC-227','INC-227']));
  const output = await rerank(q,hit,'test', async (url, request) => {
    assert.match(url,/^http:\/\/127\.0\.0\.1:11434/);
    assert.equal(request.redirect,'error');
    return Response.json({message:{content:'{"ids":["INC-227"],"body":"false"}'}});
  });
  assert.deepEqual(output,hit);
  await assert.rejects(rerank(q,hit,'test', async()=>Response.json({})),/selection/);
  await assert.rejects(rerank(q,hit,'test', async()=>new Response('',{status:503})),/503/);
});
test('a miss never calls the model',async()=>{
  assert.equal((await rerank(q,search('volcano'),'test',()=>assert.fail())).status,'insufficient');
});
test('the CLI distinguishes a miss from invalid input', () => {
  const run = arg => spawnSync(process.execPath,[fileURLToPath(new URL('cli.js',import.meta.url)),...arg]);
  assert.equal(run([q]).status,0);
  assert.equal(run(['unknown asteroid']).status,1);
  assert.equal(run(['--file','absent.json']).status,2);
});
test('real MCP round trip exposes only one read-only tool', {timeout:12000}, async () => {
  const transport = new StdioClientTransport({
    command:process.execPath,args:[fileURLToPath(new URL('mcp.js',import.meta.url))]
  });
  const client = new Client({name:'check',version:'1'});
  try {
    await client.connect(transport);
    const {tools} = await client.listTools();
    assert.deepEqual(tools.map(t => t.name),['search_incidents']);
    assert.equal(tools[0].annotations.readOnlyHint,true);
    const ask = args => client.callTool({name:'search_incidents',arguments:args});
    assert.deepEqual(JSON.parse((await ask({query:q})).content[0].text),hit);
    assert.equal((await ask({query:q,file:'another-file.json'})).isError,true);
  } finally { await client.close(); }
});
