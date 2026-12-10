import test from 'node:test';
import assert from 'node:assert/strict';
import { lintToolSchema } from '../src/checks.ts';
import { loadSchemasFromText } from '../src/schema-lint.ts';

const validSchema = {
  name: 'create_dns_record',
  description: 'Create a DNS record in a zone',
  parameters: {
    type: 'object',
    properties: {
      zone: { type: 'string' },
      name: { type: 'string' },
      type: { type: 'string' }
    },
    required: ['zone', 'name', 'type']
  }
};

test('valid dns record tool passes', () => {
  const issues = lintToolSchema(validSchema, 'dns');
  const errors = issues.filter((issue) => issue.severity === 'error');
  assert.equal(errors.length, 0);
});

test('missing name is an error', () => {
  const issues = lintToolSchema({ description: 'x', parameters: validSchema.parameters }, 'dns');
  assert.ok(issues.some((issue) => issue.path === 'dns.name' && issue.severity === 'error'));
});

test('required field must exist in properties', () => {
  const schema = {
    ...validSchema,
    parameters: { ...validSchema.parameters, required: ['zone', 'ttl'] }
  };
  const issues = lintToolSchema(schema, 'dns');
  assert.ok(issues.some((issue) => issue.message.includes('ttl')));
});

test('duplicate required entries are reported', () => {
  const schema = {
    ...validSchema,
    parameters: { ...validSchema.parameters, required: ['zone', 'zone'] }
  };
  const issues = lintToolSchema(schema, 'dns');
  assert.ok(issues.some((issue) => issue.message.includes('duplicate')));
});

test('non object parameters are rejected', () => {
  const issues = lintToolSchema({ name: 'x', description: 'x', parameters: [] }, 'dns');
  assert.ok(issues.some((issue) => issue.path === 'dns.parameters' && issue.severity === 'error'));
});

test('jsonl text loads one schema per line', () => {
  const text = `${JSON.stringify(validSchema)}\n${JSON.stringify({ ...validSchema, name: 'list_dns_records' })}\n`;
  const tools = loadSchemasFromText(text, 'tools.jsonl');
  assert.equal(tools.length, 2);
});
