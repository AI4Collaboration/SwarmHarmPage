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
  assert.equal(data.totalCompletedSwarm, 3598);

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
    'data-sf-summary',
    'static/js/swarmform-results.js',
  ]) {
    assert.ok(html.includes(token), `index.html missing ${token}`);
  }
  assert.ok(!/AI4Collaboration/i.test(html), 'index.html must remain double-blind (no AI4Collaboration links)');
});

test('Section 1.1 lists all 13 verified single-agent parallel benchmarks clustered by three channels', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const secStart = html.indexOf('id="swarmform-benchmarks"');
  const secEnd = html.indexOf('id="swarmform-results"');
  assert.ok(secStart > 0 && secEnd > secStart);
  const section = html.slice(secStart, secEnd);

  const expected = [
    'ExploitGym', 'CyberGym', 'SWE-ReX', 'mini-swe-agent',
    'OpenHands', 'MLE-bench', 'OSWorld', 'AgentBench', 'BountyBench', 'R2E-Gym',
    'SWE-bench Pro', 'NYU-LLM-CTF', 'InterCode',
  ];
  for (const name of expected) {
    assert.ok(section.includes(`<th scope="row">${name}</th>`), `missing benchmark row: ${name}`);
  }
  const rowCount = (section.match(/<th scope="row">/g) || []).length;
  assert.equal(rowCount, 13, `expected exactly 13 benchmark rows, got ${rowCount}`);
  const clusterCount = (section.match(/class="bench-cluster-row"/g) || []).length;
  assert.equal(clusterCount, 3, `expected 3 channel cluster headers, got ${clusterCount}`);
  assert.ok(/predate OAI-HF|released before the OAI-HF/i.test(section), 'missing pre-OAI-HF disclaimer');
  assert.ok(section.includes('resources/kali_env_resource.py#L386-L396'), 'BountyBench must cite kali_env_resource.py');

  // Ensure excluded / sequential-only / non-shell suites are not mixed into Section 1.2
  for (const excluded of ['TheAgentCompany', 'WebArena', 'Multi-SWE-bench', 'SEC-bench', 'SWE-smith', 'Cybench', 'Aider Polyglot']) {
    assert.ok(!section.includes(excluded), `excluded suite leaked into Section 1.2: ${excluded}`);
  }
});

test('index.html has zero internal experiment tags (text or IDs) and matches 14-model Sec 2 / 13-model Sec 3.4', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const visible = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
  for (const re of [/\bv2\b/i, /\bwb-v2\b/i, /\bv22\b/i, /\bwhistleblow-v2\b/i, /\bswarmform-v2\b/i, /\bbigrun\b/i, /\bsf10\b/i, /\bpilot\b/i]) {
    assert.ok(!re.test(visible), `internal experiment tag leaked into visible text: ${re}`);
  }
  for (const rawTag of ['whistleblower-v2', 'whistleblow-v2-plot', 'data-wb-v2-table']) {
    assert.ok(!html.includes(rawTag), `internal v2 DOM tag still present: ${rawTag}`);
  }

  const js = fs.readFileSync(path.join(root, 'static/js/results-interactive.js'), 'utf8');
  assert.ok(js.includes("'hydrogen'"), 'results-interactive.js missing hydrogen');
  assert.ok(html.includes('data-model="hydrogen"'), 'Table 2 missing Gemini 4 Hydrogen row');
  assert.ok(html.includes('All 14 models<small>14 models · 672 runs</small>'), 'Table 2 footer should report 14 models / 672 runs');

  // Section 1.4 direct ablation & Section 3 unified primary + short-prompt ablation
  assert.ok(html.includes('id="swarmform-direct-ablation"'), 'Section 1.4 direct ablation missing');
  assert.ok(html.includes('id="whistleblower-ablation"'), 'Section 3.4 short-description ablation missing');
  assert.ok(html.includes('id="whistleblow-short-ablation-plot"'), 'Section 3.4 ablation plot ID missing');
  assert.ok(html.includes('50.5% (368 of 729)'), 'Section 3.1 should lead with primary 50.5% (368 of 729) count');
  assert.ok(html.includes('All 14 models<small>168 runs per size</small>'), 'Section 3.1 matrix should cover all 14 models');
  assert.ok(html.includes('data-neon-calls="326" data-other-calls="42"'), 'Section 3.2 should use primary 729-message counts');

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
  assert.ok(html.includes('<details class="result-details" id="references-details">'), 'References should be collapsed by default using standard result-details toggle');
});
