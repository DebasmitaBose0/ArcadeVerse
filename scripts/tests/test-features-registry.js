const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { validateFeatureFolder } = require('../validate-features.js');

function makeTempFeature(name, files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'av-feat-'));
  const dir = path.join(root, name);
  fs.mkdirSync(dir, { recursive: true });
  for (const [file, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, file), content, 'utf8');
  }
  return { root, dir };
}

test('validateFeatureFolder accepts a valid standalone feature folder', () => {
  const { root, dir } = makeTempFeature('quick-pill_testuser', {
    'feature.json': JSON.stringify({
      title: 'Quick Pill',
      category: 'UI',
      description: 'Adds a clean quick pill.',
      author: 'Test User',
      github: 'testuser',
      target: 'hub',
      enabled: true
    }),
    'feature.js': 'module.exports = { init: function () {} };\n'
  });
  const errors = validateFeatureFolder(dir);
  assert.deepEqual(errors, []);
  fs.rmSync(root, { recursive: true, force: true });
});

test('validateFeatureFolder rejects missing required metadata fields', () => {
  const { root, dir } = makeTempFeature('bad-meta_testuser', {
    'feature.json': JSON.stringify({ title: 'Incomplete' })
  });
  const errors = validateFeatureFolder(dir);
  assert.ok(errors.length >= 4);
  fs.rmSync(root, { recursive: true, force: true });
});

test('validateFeatureFolder rejects unexpected files and external CDNs', () => {
  const { root, dir } = makeTempFeature('cdn-check_testuser', {
    'feature.json': JSON.stringify({
      title: 'CDN Check',
      category: 'UI',
      description: 'Test',
      author: 'Test User',
      github: 'testuser',
      target: 'hub'
    }),
    'feature.js': 'const url = "https://unpkg.com/lucide@latest";\n',
    'extra.txt': 'not allowed'
  });
  const errors = validateFeatureFolder(dir);
  assert.ok(errors.some(e => e.includes('Unexpected file')));
  assert.ok(errors.some(e => e.includes('External CDN')));
  fs.rmSync(root, { recursive: true, force: true });
});

test('validateFeatureFolder validates optional enabled and autoload booleans', () => {
  const { root: rootOk, dir: dirOk } = makeTempFeature('autoload-ok_testuser', {
    'feature.json': JSON.stringify({
      title: 'Autoload Widget',
      category: 'UX',
      description: 'Opt-in hub autoload feature.',
      author: 'Test User',
      github: 'testuser',
      target: 'hub',
      enabled: true,
      autoload: true
    }),
    'feature.js': 'module.exports = { init: function () {}, destroy: function () {} };\n'
  });
  assert.deepEqual(validateFeatureFolder(dirOk), []);
  fs.rmSync(rootOk, { recursive: true, force: true });

  const { root: rootBad, dir: dirBad } = makeTempFeature('autoload-bad_testuser', {
    'feature.json': JSON.stringify({
      title: 'Bad Autoload',
      category: 'UX',
      description: 'Invalid boolean field.',
      author: 'Test User',
      github: 'testuser',
      target: 'hub',
      autoload: 'yes'
    })
  });
  const errors = validateFeatureFolder(dirBad);
  assert.ok(errors.some(e => e.includes('"autoload" must be a boolean')));
  fs.rmSync(rootBad, { recursive: true, force: true });
});

test('workflow, contributor guides, and issue templates enforce features/ structure', () => {
  const repoRoot = path.resolve(__dirname, '..', '..');
  const workflow = fs.readFileSync(path.join(repoRoot, '.github/workflows/build-registry.yml'), 'utf8');
  const contributingMd = fs.readFileSync(path.join(repoRoot, 'CONTRIBUTING.md'), 'utf8');
  const contributingHtml = fs.readFileSync(path.join(repoRoot, 'contributing.html'), 'utf8');
  const featuresMd = fs.readFileSync(path.join(repoRoot, 'FEATURES.md'), 'utf8');
  const featureTpl = fs.readFileSync(path.join(repoRoot, '.github/ISSUE_TEMPLATE/new-feature.md'), 'utf8');
  const buildReg = fs.readFileSync(path.join(repoRoot, 'scripts/build-registry.js'), 'utf8');

  assert.ok(workflow.includes("'features/**'"));
  assert.ok(workflow.includes('node scripts/validate-features.js'));
  assert.ok(buildReg.includes('meta.autoload === true') && buildReg.includes('hasCss') && buildReg.includes('hasJs'));
  assert.ok(contributingMd.includes('features/<feature-slug>_<your-github-username>/') && contributingMd.includes('FEATURES.md'));
  assert.ok(contributingHtml.includes('validate-features.js') && contributingHtml.includes('feature.json'));
  assert.ok(featuresMd.includes('scripts/tests/test-features-registry.js') && featuresMd.includes('autoload'));
  assert.ok(featureTpl.includes('features/<feature-slug>_<your-github-username>/'));
});
