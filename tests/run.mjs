import { readdirSync, mkdtempSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const tests = dirname(fileURLToPath(import.meta.url));
const root = dirname(tests);
const available = readdirSync(tests).filter(name => /^test\d*\.mjs$/.test(name))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
let server, worktree, child, interrupted = false;
const stop = () => { interrupted = true; child?.kill(); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

function git(args) {
  const result = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stderr || result.error?.message || 'git failed');
  return result.stdout.trim();
}

try {
  const args = process.argv.slice(2);
  let commit;
  const names = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--at') {
      if (commit || !args[i + 1] || args[i + 1].startsWith('-')) throw new Error('--at needs one commit');
      commit = args[++i];
    } else {
      const name = args[i].replace(/^tests\//, '');
      if (!available.includes(name)) throw new Error(`Unknown test: ${args[i]}`);
      names.push(name);
    }
  }
  let site = join(root, 'site');
  if (commit) {
    const sha = git(['rev-parse', '--verify', `${commit}^{commit}`]);
    const scratch = join(homedir(), 'scratch');
    // A unique path keeps parallel comparisons from deleting each other's checkout.
    mkdirSync(scratch, { recursive: true });
    worktree = mkdtempSync(join(scratch, 'ots-baseline-'));
    git(['worktree', 'add', '--detach', worktree, sha]);
    site = join(worktree, 'site');
    console.log(`Baseline ${sha} in ${worktree}`);
  }
  const port = commit ? 8732 : 8731;
  const base = commit ? `http://127.0.0.1:${port}/a/` : (process.env.BASE || `http://127.0.0.1:${port}/a/`);
  let answering = false;
  try { await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(1000) }); answering = true; } catch {}
  if (commit && answering) throw new Error('Port 8732 is already in use; cannot serve the requested commit');
  if (!answering) {
    server = Bun.serve({
      hostname: '127.0.0.1', port,
      async fetch(request) {
        const pathname = decodeURIComponent(new URL(request.url).pathname);
        const path = resolve(site, '.' + pathname, pathname.endsWith('/') ? 'index.html' : '');
        if (!path.startsWith(site + sep)) return new Response('Forbidden', { status: 403 });
        const file = Bun.file(path);
        return await file.exists() ? new Response(file) : new Response('Not found', { status: 404 });
      },
    });
  }
  let passed = 0, failed = 0;
  for (const name of names.length ? names : available) {
    if (interrupted) break;
    child = Bun.spawn([process.execPath, join(tests, name)], {
      cwd: root, env: { ...process.env, BASE: base }, stdout: 'pipe', stderr: 'pipe',
    });
    const [code, stdout, stderr] = await Promise.all([
      child.exited, new Response(child.stdout).text(), new Response(child.stderr).text(),
    ]);
    child = undefined;
    if (code === 0) { passed++; console.log(`PASS ${name}`); }
    else { failed++; console.log(`FAIL ${name}`); console.error(stdout + stderr); }
  }
  console.log(`${passed} passed, ${failed} failed`);
  process.exitCode = failed || interrupted ? 1 : 0;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  server?.stop(true);
  if (worktree) {
    // No force: unexpected writes in the comparison checkout must be preserved.
    try { git(['worktree', 'remove', worktree]); }
    catch (error) {
      console.error(`Could not remove ${worktree}: ${error.message}`);
      process.exitCode = 1;
    }
  }
  process.off('SIGINT', stop);
  process.off('SIGTERM', stop);
}
