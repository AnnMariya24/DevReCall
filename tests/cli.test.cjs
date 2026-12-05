const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { scanProject } = require('../src/cli/detectors.ts');

test('Flutter scan detects platform identifiers and records evidence paths', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devrecall-flutter-'));
  try {
    fs.writeFileSync(path.join(root, 'pubspec.yaml'), 'name: sample_store\ndependencies:\n  flutter:\n    sdk: flutter\n');
    fs.mkdirSync(path.join(root, 'android', 'app'), { recursive: true });
    fs.mkdirSync(path.join(root, 'ios', 'Runner.xcodeproj'), { recursive: true });
    fs.writeFileSync(path.join(root, 'android', 'app', 'build.gradle'), "android { namespace 'com.example.store'; defaultConfig { applicationId 'com.example.store'; compileSdk 35 } }");
    fs.writeFileSync(path.join(root, 'ios', 'Runner.xcodeproj', 'project.pbxproj'), 'PRODUCT_BUNDLE_IDENTIFIER = com.example.store.ios;\nIPHONEOS_DEPLOYMENT_TARGET = 15.0;');
    const result = scanProject(root);
    assert.equal(result.framework, 'Flutter');
    assert.deepEqual(result.platforms, ['Android', 'iOS']);
    assert.ok(result.facts.some((fact) => fact.key === 'Application ID' && fact.value === 'com.example.store' && fact.source === 'android/app/build.gradle'));
    assert.ok(result.facts.some((fact) => fact.key === 'Bundle identifier' && fact.value === 'com.example.store.ios'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('web package scan detects framework and package name without reading environment files', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devrecall-web-'));
  try {
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'demo-web', dependencies: { next: '15.0.0', react: '19.0.0' } }));
    fs.writeFileSync(path.join(root, '.env'), 'API_TOKEN=secret-value');
    const result = scanProject(root);
    assert.equal(result.framework, 'Next.js');
    assert.ok(result.platforms.includes('Web'));
    assert.ok(result.facts.some((fact) => fact.key === 'Package name' && fact.value === 'demo-web'));
    assert.equal(JSON.stringify(result).includes('secret-value'), false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('unsupported project leaves platform unknown with an explanatory note', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devrecall-empty-'));
  try {
    const result = scanProject(root);
    assert.equal(result.framework, 'Unknown');
    assert.deepEqual(result.platforms, []);
    assert.ok(result.warnings.length > 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
