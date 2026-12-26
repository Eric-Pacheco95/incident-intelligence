#!/usr/bin/env node
import {parseArgs} from 'node:util';
import {prepare, rerank} from './sources.js';

try {
  const {values, positionals} = parseArgs({allowPositionals:true, options:{
    file:{type:'string'}, service:{type:'string'}, ollama:{type:'string'},
    json:{type:'boolean'}, help:{type:'boolean'}
  }});
  if (values.help) {
    console.log('node cli.js "question" [--service NAME] [--file records.json] [--ollama MODEL] [--json]');
  } else {
    const query = positionals.join(' ') || 'missing export delivery queue';
    const search = await prepare(values.file);
    let result = search(query, {service:values.service});
    if (values.ollama !== undefined) result = await rerank(query, result, values.ollama);
    if (values.json) console.log(JSON.stringify(result, null, 2));
    else if (!result.evidence.length) console.log('Insufficient evidence. Check the service or add source records.');
    else for (const hit of result.evidence)
      console.log('[' + hit.id + '] ' + hit.title + '  /  ' + hit.service + '\n' + hit.body + '\n');
    if (!result.evidence.length) process.exitCode = 1;
  }
} catch (err) {
  console.error(err.message);
  process.exitCode = 2;
}
