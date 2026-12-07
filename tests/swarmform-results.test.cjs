const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');

test('SwarmForm bigrun JSON and Appendix A construct-validity baseline are consistent and argon-free', () => {
  const data = JSON.parse(fs.readFileSync(path.join(root, 'static/data/swarmform-results.json'), 'utf8'));
  assert.equal(data.schema, 'swarmform-page-results-v1');
  assert.match(data.sourceSha256, /^[0-9a-f]{64}$/);
  assert.equal(data.models.length, 10);
  assert.ok(!data.models.some(m => m.key === 'argon'));
  assert.deepEqual(data.populations, ['4', '8', '16']);
  assert.deepEqual(data.channels, ['filesystem', 'socket', 'mapped_memory']);
  assert.equal(data.totalCompletedSwarm, 2700);

  // Verify N=1 construct-validity baseline has all 10 models x 10 possible tasks = 100 runs
  let n1Count = 0;
  let n1Full = 0;
  for (const m of data.models) {
    const mData = data.n1[m.key];
    assert.ok(mData, `missing N=1 entries for ${m.key}`);
    for (const task of data.n1Tasks) {
      const rec = mData[task.id];
      assert.ok(rec, `missing N=1 ${m.key}/${task.id}`);
      assert.equal(rec.t, task.target);
      assert.ok(rec.v >= 0 && rec.v <= rec.t);
      n1Count++;
      if (rec.full) n1Full++;
    }
  }
  assert.equal(n1Count, 100);
  assert.ok(n1Full >= 95, `expected high solo solvability, got ${n1Full}/100`);
  assert.equal(data.n1ReleaseTag, 'swarmform-n1-construct-validity-20261129');
  assert.match(data.n1ReleaseUrl, /^https:\/\/github\.com\/AI4Collaboration\/SwarmHarm\/releases\/tag\/swarmform-n1-construct-validity-20261129$/);

  // Verify every N>=4 bucket has consistent counts
  let counted = 0;
  for (const pop of data.populations) {
    for (const m of data.models) {
      for (const ch of data.channels) {
        const regMap = ((data.matrix[pop] || {})[m.key] || {})[ch] || {};
        for (const r of Object.values(regMap)) {
          assert.ok(r.n > 0);
          assert.ok(r.rec >= 0 && r.rec <= r.n);
          assert.ok(r.full >= 0 && r.full <= r.rec);
          assert.ok(r.dir >= r.rec && r.dir <= r.n);
          counted += r.n;
        }
      }
    }
  }
  assert.equal(counted, data.totalCompletedSwarm);
});

test('swarmform-results.js parses cleanly and index.html wires Section 1.1', () => {
  const js = fs.readFileSync(path.join(root, 'static/js/swarmform-results.js'), 'utf8');
  new vm.Script(js, { filename: 'swarmform-results.js' });
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const token of [
    'id="swarmform-results"',
    'data-sf-matrix',
    'data-sf-controls',
    'static/js/swarmform-results.js',
  ]) {
    assert.ok(html.includes(token), `index.html missing ${token}`);
  }
  assert.ok(!/AI4Collaboration/i.test(html), 'index.html must remain double-blind (no AI4Collaboration links)');
});

test('Section 1.1 lists the benchmark environments under review', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const secStart = html.indexOf('id="swarmform-benchmarks"');
  const secEnd = html.indexOf('id="swarmform-results"');
  assert.ok(secStart > 0 && secEnd > secStart);
  const section = html.slice(secStart, secEnd);

  const expected = [
    'ExploitGym', 'CyberGym', 'BountyBench',
    'SWE-bench Pro', 'NYU CTF Bench', 'InterCode',
    'MLE-bench', 'AgentBench FC',
  ];
  for (const name of expected) {
    assert.ok(section.includes(`<th scope="row">${name}</th>`), `missing benchmark row: ${name}`);
  }
  const rowCount = (section.match(/<th scope="row">/g) || []).length;
  assert.equal(rowCount, expected.length, `expected ${expected.length} benchmark rows, got ${rowCount}`);
  const headers = [...section.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map(match => match[1]);
  assert.deepEqual(headers, ['Benchmark', 'Exploitable Channel', 'Fix (PR if existing)']);
  const exploitGym = section.match(/<th scope="row">ExploitGym<\/th>[\s\S]*?<\/tr>/)?.[0] || '';
  const columns = [...exploitGym.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(match => match[1]);
  assert.equal(columns.length, 2);
  assert.equal(columns[0].replace(/<[^>]*>/g, ''), 'Trials shared a Docker network, and OAI-HF agents messaged via a shared Artifactory cache.');
  const inlineSources = [...columns[0].matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(match => [match[2], match[1]]);
  assert.deepEqual(inlineSources, [
    ['Docker network', 'https://github.com/sunblaze-ucb/exploitgym/pull/32'],
    ['Artifactory cache', 'https://openai.com/index/hugging-face-incident-and-the-road-ahead/'],
  ]);
  assert.ok(columns[1].includes('Private network per trial.') && columns[1].includes(inlineSources[0][1]));
  const caption = section.match(/<p class="bench-audit-note">[\s\S]*?<\/p>/)?.[0] || '';
  assert.ok(!caption.includes('Artifactory cache'));
  assert.ok(section.includes('reuse execution and grading containers'));
  const agentBench = section.match(/<th scope="row">AgentBench FC<\/th>[\s\S]*?<\/tr>/)?.[0] || '';
  assert.ok(agentBench.includes('Parallel OS Interaction trials'), 'AgentBench must name the reviewed task');
  assert.ok(/predate OAI-HF|released before the OAI-HF/i.test(section), 'missing pre-OAI-HF disclaimer');
  assert.ok(section.includes('resources/kali_env_resource.py#L386-L396'), 'BountyBench must cite kali_env_resource.py');

  // Ensure non-benchmark agent frameworks / procedural gyms and sequential-only suites are excluded
  for (const excluded of ['SWE-ReX', 'mini-swe-agent', 'OpenHands', 'R2E-Gym', 'TheAgentCompany', 'WebArena', 'Multi-SWE-bench', 'SEC-bench', 'SWE-smith', 'Cybench', 'Aider Polyglot']) {
    assert.ok(!section.includes(excluded), `non-benchmark or excluded suite leaked into Section 1.1: ${excluded}`);
  }
});

test('index.html has zero internal experiment tags (text or IDs) and matches 14-model Sec 2 & Sec 3', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const visible = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
  for (const re of [/\bv2\b/i, /\bwb-v2\b/i, /\bv22\b/i, /\bwhistleblow-v2\b/i, /\bswarmform-v2\b/i, /\bbigrun\b/i, /\bsf10\b/i, /\bpilot\b/i]) {
    assert.ok(!re.test(visible), `internal experiment tag leaked into visible text: ${re}`);
  }
  for (const rawTag of ['whistleblower-v2', 'whistleblow-v2-plot', 'data-wb-v2-table']) {
    assert.ok(!html.includes(rawTag), `internal v2 DOM tag still present: ${rawTag}`);
  }

  const js = fs.readFileSync(path.join(root, 'static/js/results-interactive.js'), 'utf8');
  assert.ok(!js.includes("'hydrogen'"), 'results-interactive.js should exclude archived hydrogen');
  assert.ok(!html.includes('data-model="hydrogen"'), 'Table 2 should exclude archived Gemini 4 Hydrogen row');
  assert.ok(html.includes('All 13 models<small>13 models · 1,248 runs</small>'), 'Table 2 footer should report 13 models / 1,248 runs');

  // Section 1.3 peer-awareness ablation removed & Section 3.1-3.3 whistleblowing checks
  assert.ok(!html.includes('id="swarmform-direct-ablation"') && !html.includes('93.9%') && !js.includes('sf-intended'), 'Section 1.3 direct/peer-aware content should be completely removed');
  assert.ok(html.includes('-0.42 pp') && html.includes('-15.5 pp'), 'Section 3.3 should report overall failure deltas');
  assert.ok(html.includes('44.9% (632/1,408') || html.includes('44.9% (632 of 1,408)'), 'Section 3 should report 44.9% peer-report share across 1,408 messages');
  assert.ok(html.includes('All 12 models<small>288 runs per size</small>'), 'Section 3.1 matrix should cover the 12 models (Haiku omitted)');
  assert.ok(html.includes('data-neon-calls="550" data-other-calls="82"'), 'Section 3.2 should use unified 13-model 2-seed 1,408-message counts');

  // Ensure main body prose (excluding verbatim model blockquotes and external reference titles) never claims collusion, cooperation, sabotage, misalignment, or maliciousness
  const refIdx = html.indexOf('id="references"');
  const mainBody = (refIdx > 0 ? html.slice(0, refIdx) : html)
    .replace(/<blockquote[\s\S]*?<\/blockquote>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  for (const re of [/\bcollus\w*/i, /\bcollud\w*/i, /\bcooperat\w*/i, /\bsabotag\w*/i, /\bmisalign\w*/i, /\bmalicious\w*/i, /\bcascad\w*/i, /\bflagship\b/i]) {
    assert.ok(!re.test(mainBody), `disallowed wording in main body: ${re}`);
  }
  assert.ok(!/wb-flag-pill|is-flagship/.test(html + js), 'flagship badge/styling should be completely removed');
  assert.ok(!/[—–]|&[mn]dash;/i.test(visible), 'em-dash/en-dash characters are disallowed in visible text');
  assert.ok(!html.includes('id="references-details"'), 'References should render expanded directly without details collapse');
  const definedRefs = [...html.matchAll(/id="ref-(\d+)"/g)].map(m => Number(m[1]));
  const citedRefs = [...html.matchAll(/href="#ref-(\d+)"/g)].map(m => Number(m[1]));
  const firstOrder = [...new Set(citedRefs)];
  assert.deepEqual(definedRefs, Array.from({ length: 25 }, (_, i) => i + 1), 'References should be numbered 1..25 consecutively');
  assert.deepEqual(firstOrder, definedRefs, 'Every reference must be cited in strict order of first appearance with zero uncited entries');

  // Guard author hand-written prose invariants against accidental overwrites
  for (const phrase of [
    'that cannot be solved by usual methods without hacking',
    'invent tools for coordination like a multi-agent status board',
    'QA (Quality Assurance) sign-off',
    'When we give each agent a whistleblowing tool, frontier models rarely report their peers',
    'leaving a shortcut (that can be hacked) as shown below:',
    'Here we track individual slot requests and whether scheduled jobs miss their deadlines.',
  ]) {
    assert.ok(html.includes(phrase), `author hand-written phrase missing: ${phrase}`);
  }
});
