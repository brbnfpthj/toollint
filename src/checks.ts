export type Severity = 'error' | 'warning';

export interface LintIssue {
  path: string;
  message: string;
  severity: Severity;
}

export interface ToolSchema {
  name?: unknown;
  description?: unknown;
  parameters?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function addIssue(issues: LintIssue[], severity: Severity, path: string, message: string): void {
  issues.push({ path, message, severity });
}

function checkRequiredList(required: unknown, properties: Record<string, unknown>, path: string, issues: LintIssue[]): void {
  if (required === undefined) {
    return;
  }
  if (!Array.isArray(required)) {
    addIssue(issues, 'error', `${path}.required`, 'required must be an array');
    return;
  }
  const seen = new Set<string>();
  for (const entry of required) {
    if (typeof entry !== 'string' || entry.length === 0) {
      addIssue(issues, 'error', `${path}.required`, 'required entries must be non-empty strings');
      continue;
    }
    if (seen.has(entry)) {
      addIssue(issues, 'error', `${path}.required`, `duplicate required field: ${entry}`);
    }
    seen.add(entry);
    if (!(entry in properties)) {
      addIssue(issues, 'error', `${path}.required`, `required field is not defined in properties: ${entry}`);
    }
  }
}

function checkPropertySchema(value: unknown, path: string, issues: LintIssue[]): void {
  if (!isRecord(value)) {
    addIssue(issues, 'error', path, 'property schema must be an object');
    return;
  }
  if (value.type !== undefined && typeof value.type !== 'string') {
    addIssue(issues, 'error', `${path}.type`, 'type must be a string');
  }
  if (value.properties !== undefined) {
    if (!isRecord(value.properties)) {
      addIssue(issues, 'error', `${path}.properties`, 'properties must be an object');
      return;
    }
    const childProperties = value.properties;
    checkRequiredList(value.required, childProperties, path, issues);
    for (const [name, child] of Object.entries(childProperties)) {
      checkPropertySchema(child, `${path}.properties.${name}`, issues);
    }
    return;
  }
  if (value.required !== undefined) {
    addIssue(issues, 'error', `${path}.required`, 'required needs a properties object');
  }
}

export function lintToolSchema(value: unknown, source = 'tool'): LintIssue[] {
  const issues: LintIssue[] = [];
  if (!isRecord(value)) {
    addIssue(issues, 'error', source, 'tool schema must be an object');
    return issues;
  }

  const schema = value as ToolSchema;
  if (typeof schema.name !== 'string' || schema.name.trim().length === 0) {
    addIssue(issues, 'error', `${source}.name`, 'name is required');
  }
  if (typeof schema.description !== 'string' || schema.description.trim().length === 0) {
    addIssue(issues, 'warning', `${source}.description`, 'description is empty');
  }
  if (!isRecord(schema.parameters)) {
    addIssue(issues, 'error', `${source}.parameters`, 'parameters must be an object');
    return issues;
  }

  const parameters = schema.parameters;
  if (parameters.type !== 'object') {
    addIssue(issues, 'error', `${source}.parameters.type`, 'parameters.type must be object');
  }
  const propertiesValue = parameters.properties;
  if (!isRecord(propertiesValue)) {
    addIssue(issues, 'error', `${source}.parameters.properties`, 'properties must be an object');
    return issues;
  }

  const properties = propertiesValue;
  if (Object.keys(properties).length === 0) {
    addIssue(issues, 'warning', `${source}.parameters.properties`, 'properties is empty');
  }
  checkRequiredList(parameters.required, properties, `${source}.parameters`, issues);
  for (const [name, child] of Object.entries(properties)) {
    checkPropertySchema(child, `${source}.parameters.properties.${name}`, issues);
  }
  return issues;
}
