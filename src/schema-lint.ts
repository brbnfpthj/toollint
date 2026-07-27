import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { lintToolSchema, type LintIssue } from './checks.ts';

interface CliOptions {
  json: boolean;
  strict: boolean;
  paths: string[];
  help: boolean;
}

interface FileResult {
  file: string;
  tools: number;
  issues: LintIssue[];
}

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = { json: false, strict: false, paths: [], help: false };
  for (const arg of argv) {
    if (arg === '--json') {
      options.json = true;
    } else if (arg === '--strict') {
      options.strict = true;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg.startsWith('-')) {
      throw new Error(`unknown flag: ${arg}`);
    } else {
      options.paths.push(arg);
    }
  }
  return options;
}

function normalizeParsed(parsed: unknown): unknown[] {
  if (Array.isArray(parsed)) {
    return parsed;
  }
  if (parsed !== null && typeof parsed === 'object') {
    const maybe = parsed as { tools?: unknown };
    if (Array.isArray(maybe.tools)) {
      return maybe.tools;
    }
  }
  return [parsed];
}

export function loadSchemasFromText(text: string, file: string): unknown[] {
  if (text.trim().length === 0) {
    return [];
  }
  if (file.endsWith('.jsonl')) {
    const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
    return lines.map((line, index) => {
      try {
        return JSON.parse(line) as unknown;
      } catch (error) {
        throw new Error(`${file}:${index + 1}: ${(error as Error).message}`);
      }
    });
  }
  try {
    const parsed = JSON.parse(text) as unknown;
    return normalizeParsed(parsed);
  } catch (error) {
    throw new Error(`${file}: ${(error as Error).message}`);
  }
}

function formatIssue(issue: LintIssue): string {
  return `${issue.path}: ${issue.severity}: ${issue.message}`;
}

export function runCli(argv: string[]): number {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }

  if (options.help) {
    console.log('Usage: toollint [--json] [--strict] tools/*.json');
    return 0;
  }
  if (options.paths.length === 0) {
    console.error('Usage: toollint [--json] [--strict] tools/*.json');
    return 2;
  }

  const results: FileResult[] = [];
  for (const file of options.paths) {
    let text: string;
    try {
      text = readFileSync(file, 'utf8');
    } catch (error) {
      console.error(`${file}: ${(error as Error).message}`);
      return 2;
    }

    let tools: unknown[];
    try {
      tools = loadSchemasFromText(text, file);
    } catch (error) {
      console.error((error as Error).message);
      return 2;
    }

    const issues: LintIssue[] = [];
    for (let index = 0; index < tools.length; index += 1) {
      const toolPath = `${file}#${index + 1}`;
      issues.push(...lintToolSchema(tools[index], toolPath));
    }
    results.push({ file, tools: tools.length, issues });
  }

  const allIssues = results.flatMap((result) => result.issues);
  const hasError = allIssues.some((issue) => issue.severity === 'error');
  const hasWarning = allIssues.some((issue) => issue.severity === 'warning');
  const failed = hasError || (options.strict && hasWarning);

  if (options.json) {
    console.log(JSON.stringify({ ok: !failed, files: results }, null, 2));
  } else {
    for (const result of results) {
      if (result.issues.length === 0) {
        console.log(`${result.file}: ok (${result.tools} tool${result.tools === 1 ? '' : 's'})`);
        continue;
      }
      for (const issue of result.issues) {
        console.log(formatIssue(issue));
      }
    }
  }
  return failed ? 1 : 0;
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) {
  process.exitCode = runCli(process.argv.slice(2));
}
