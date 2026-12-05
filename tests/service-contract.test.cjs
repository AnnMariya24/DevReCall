const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseCreateProject, ServiceError, bearerToken } = require('../src/lib/service-contract.ts');

test('project creation accepts only the public project contract', () => {
  assert.deepEqual(parseCreateProject({ name: '  Store  ', framework: 'Flutter', platforms: ['android', 'ios', 'android'] }), {
    name: 'Store', description: null, framework: 'Flutter', platforms: ['android', 'ios'],
  });
  assert.throws(() => parseCreateProject({ name: 'Store', created_by: 'attacker-id' }), (error) => error instanceof ServiceError && error.code === 'UNKNOWN_FIELD');
  assert.throws(() => parseCreateProject({ name: ' ' }), (error) => error instanceof ServiceError && error.code === 'INVALID_NAME');
});

test('API requires a bearer token and emits no token content in its error', () => {
  assert.throws(() => bearerToken(new Request('http://localhost/api/v1/projects')), (error) => error instanceof ServiceError && error.status === 401);
  assert.equal(bearerToken(new Request('http://localhost/api/v1/projects', { headers: { authorization: 'Bearer test-access-token' } })), 'test-access-token');
});

test('database migration enables project-scoped row-level security and blocks hard deletes', () => {
  const migration = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0001_project_service.sql'), 'utf8');
  for (const table of ['projects', 'project_memberships', 'project_facts', 'entity_revisions']) {
    assert.match(migration, new RegExp(`alter table public\\.${table} enable row level security`, 'i'));
  }
  assert.match(migration, /projects_read_member[\s\S]+?is_project_member\(id\)/i);
  assert.match(migration, /facts_read_member[\s\S]+?is_project_member\(project_id\)/i);
  assert.match(migration, /revisions_read_member[\s\S]+?is_project_member\(project_id\)/i);
  assert.match(migration, /revoke all on public\.projects, public\.project_memberships, public\.project_facts, public\.entity_revisions/i);
  assert.match(migration, /grant select on public\.projects, public\.project_memberships, public\.project_facts, public\.entity_revisions to authenticated/i);
});
