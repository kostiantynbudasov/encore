#!/usr/bin/env node
/**
 * REGULATION rule 4: one-way doors wait for a human.
 *
 * A PreToolUse hook. It reads the tool call from stdin and, when the call looks
 * irreversible, answers "ask", so a person must approve it in the permission prompt.
 * Everything else passes through silently.
 */
import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();

/** Shell commands, matched anywhere in the command line (pipes and `&&` chains included). */
const COMMANDS = [
  [/\bgit\s+(commit|push|tag|merge|rebase|cherry-pick|revert)\b/, 'changes git history'],
  [
    /\bgit\s+(reset\s+--hard|clean\b|checkout\s+--|restore\b|stash\s+(drop|clear)|branch\s+-D)/,
    'discards work in git',
  ],
  [/\bgh\s+(pr\s+(merge|create|close)|release|repo\s+(delete|create))\b/, 'acts on GitHub'],
  [
    /(^|[\s;&|(])(rm|rmdir|unlink|shred)\s/,
    'deletes files (nothing is committed yet, so they cannot be restored)',
  ],
  [/\bfind\b.*\s-delete\b/, 'deletes files'],
  [/\bprisma\s+(migrate\s+reset|db\s+push\b.*--force-reset)|db:reset\b/, 'resets a database'],
  [/\b(DROP\s+(DATABASE|TABLE|SCHEMA)|TRUNCATE)\b/i, 'drops or empties database data'],
  [
    /\bdocker\s+(compose\s+down\b.*(-v|--volumes)|volume\s+(rm|prune)|system\s+prune)/,
    'deletes Docker volumes or data',
  ],
  [/\b(npm|pnpm|yarn)\s+publish\b/, 'publishes a package'],
  [
    /\bcurl\b.*(-X\s*(POST|PUT|PATCH|DELETE)|--data|-d\s)(?!.*\b(localhost|127\.0\.0\.1)\b)/,
    'sends data to a remote service',
  ],
  [
    /check-escape-hatches\.mjs\s+--update/,
    'accepts new escape hatches into the baseline (REGULATION rule 5)',
  ],
];

/** Files whose change needs a human: applied migrations, the guard rails themselves. */
function guardedFile(path) {
  const rel = relative(root, isAbsolute(path) ? path : resolve(root, path));
  if (
    /^apps\/api\/prisma\/migrations\/[^/]+\/migration\.sql$/.test(rel) &&
    existsSync(resolve(root, rel))
  ) {
    return 'edits a migration that may already be applied (create a new one instead)';
  }
  if (rel === 'escape-hatches.json') return 'changes the escape-hatch baseline (REGULATION rule 5)';
  if (/^\.claude\/(settings[^/]*\.json|hooks\/)/.test(rel)) return 'changes the agent guard rails';
  if (rel === 'docs/agents/REGULATION.md') return 'changes the agent regulation';
  return null;
}

/** MCP tools that send, publish or delete something outside this machine. */
const MCP_ACTION =
  /^mcp__.+__(send|forward|reply|publish|post|delete|trash|remove|merge|pay|transfer|create_draft)/i;

function reasonFor(input) {
  const { tool_name: tool, tool_input: args = {} } = input;
  if (tool === 'Bash' && typeof args.command === 'string') {
    for (const [pattern, why] of COMMANDS) if (pattern.test(args.command)) return why;
  }
  if (['Write', 'Edit', 'NotebookEdit'].includes(tool) && typeof args.file_path === 'string') {
    return guardedFile(args.file_path);
  }
  if (typeof tool === 'string' && MCP_ACTION.test(tool)) return 'acts outside this machine';
  return null;
}

let raw = '';
try {
  raw = readFileSync(0, 'utf8');
} catch {
  process.exit(0);
}
const input = JSON.parse(raw || '{}');
const why = reasonFor(input);
if (why) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: `One-way door: this ${why}. A human must approve it (docs/agents/REGULATION.md, rule 4).`,
      },
    }),
  );
}
