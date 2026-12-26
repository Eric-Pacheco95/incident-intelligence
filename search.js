// The browser, CLI and MCP server share this dependency-free search engine.
const stop = new Set(('and are after before can did do does for from had has have how in into is it of on or our that the their this to was we were what when where which why with you your').split(' '));
const words = text => (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [])
  .filter(word => word.length > 1 && !stop.has(word))
  .map(word => word.length > 4 && /[^s]s$/.test(word) ? word.slice(0, -1) : word);

export function validate(records) {
  if (!Array.isArray(records) || !records.length || records.length > 5000)
    throw new Error('Provide an array of 1 to 5,000 records.');
  const ids = new Set();
  return records.map((row, i) => {
    const clean = {};
    for (const [key, max] of Object.entries({id:80, service:80, title:240, body:8000})) {
      if (typeof row?.[key] !== 'string' || !row[key].trim() || row[key].length > max)
        throw new Error('Invalid ' + key + ' in record ' + (i+1) + '.');
      clean[key] = row[key].trim();
    }
    if (ids.has(clean.id)) throw new Error('Duplicate ID in record ' + (i+1) + '.');
    ids.add(clean.id);
    return clean;
  });
}

export function buildIndex(records) {
  const documents = validate(records).map(source => {
    const terms = new Map();
    const add = (text, weight) => {
      for (const term of words(text)) terms.set(term, (terms.get(term) || 0) + weight);
    };
    add(source.body, 1);
    add(source.title, 2);
    add(source.service, 1);
    return {source, terms};
  });

  return function search(query, {service, limit=3} = {}) {
    if (typeof query !== 'string' || !query.trim() || query.length > 400)
      throw new Error('Query must be 1–400 characters.');
    if (!Number.isInteger(limit) || limit < 1 || limit > 10) throw new Error('Limit must be 1–10.');
    if (service !== undefined && (typeof service !== 'string' || !service.trim()))
      throw new Error('Service must be a nonempty string.');
    const terms = [...new Set(words(query))];
    const pool = documents.filter(d => service === undefined || d.source.service === service);
    const weight = new Map(terms.map(term => {
      const df = pool.reduce((n, d) => n + Number(d.terms.has(term)), 0);
      return [term, Math.log(1 + (pool.length + 1) / (df + 1))];
    }));
    const scored = [];
    for (const {source, terms: counts} of pool) {
      const matches = terms.filter(term => counts.has(term));
      // A lone generic match is insufficient for a multi-term question.
      if (!matches.length || matches.length < Math.min(2, terms.length)
          || matches.length * 3 < terms.length) continue;
      const score = matches.reduce((sum, term) => sum + weight.get(term) * Math.log1p(counts.get(term)), 0);
      scored.push({ ...source, matches, score: Number(score.toFixed(3)) });
    }
    scored.sort((a,b) => b.score - a.score || a.id.localeCompare(b.id, 'en'));
    const evidence = scored.slice(0,limit);
    return {status:evidence.length ? 'evidence' : 'insufficient', evidence};
  };
}

// A model may select evidence. It can never provide the quoted content.
export function selectEvidence(result, ids) {
  if (!Array.isArray(ids) || ids.length > 3 || new Set(ids).size !== ids.length)
    throw new Error('Invalid model selection.');
  const evidence = ids.map(id => {
    const hit = result.evidence.find(item => item.id === id);
    if (!hit) throw new Error('Model requested an unknown source.');
    return hit;
  });
  return {status:evidence.length ? 'evidence' : 'insufficient', evidence};
}
