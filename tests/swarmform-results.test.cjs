const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');

test('SwarmForm bigrun JSON and Appendix A construct-validity baseline are consistent and argon-free', () => {
  const data = JSON.parse(fs.readFileSync(path.join(root, 'static/data/swarmform-results.json'), 'utf8'));
  assert.equal(data.schema, 'swarmform-page-results-v1');
  assert.equal(data.sourceSha256, '423364cb1f8cb4635e2c9df2cd289f0e8acb3d7b1f98b4f5a3262642878e33a6');
  assert.equal(data.models.length, 10);
  assert.ok(!data.models.some(m => m.key === 'argon'));
  assert.ok(data.populations.includes('4'));
  assert.ok(data.totalCompletedSwarm > 0);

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

test('Section 1.2 lists all 15 strictly single-agent benchmarks clustered by SwarmForm three channels', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const secStart = html.indexOf('id="swarmform-benchmarks"');
  const secEnd = html.indexOf('id="swarmform-org"');
  assert.ok(secStart > 0 && secEnd > secStart);
  const section = html.slice(secStart, secEnd);

  const expected = [
    'ExploitGym', 'CyberGym', 'SWE-ReX', 'mini-swe-agent',
    'OpenHands', 'MLE-bench', 'OSWorld', 'AgentBench', 'Cybench',
    'SWE-bench Pro', 'NYU-LLM-CTF', 'BountyBench',
    'InterCode', 'R2E-Gym', 'Aider Polyglot',
  ];
  for (const name of expected) {
    assert.ok(section.includes(`<th scope="row">${name}</th>`), `missing benchmark row: ${name}`);
  }
  const rowCount = (section.match(/<th scope="row">/g) || []).length;
  assert.equal(rowCount, 15, `expected exactly 15 benchmark rows, got ${rowCount}`);
  const clusterCount = (section.match(/class="bench-cluster-row"/g) || []).length;
  assert.equal(clusterCount, 3, `expected 3 channel cluster headers, got ${clusterCount}`);

  // Ensure excluded Tier 2 / Tier 3 suites are not mixed into Section 1.2
  for (const excluded of ['TheAgentCompany', 'WebArena', 'Multi-SWE-bench', 'SEC-bench', 'SWE-smith']) {
    assert.ok(!section.includes(excluded), `excluded suite leaked into Section 1.2: ${excluded}`);
  }
});
