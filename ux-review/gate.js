#!/usr/bin/env node
/* Stops a page from being published until the UI/UX reviewer has approved that exact file.
   hook:    reads a tool call on stdin (see .claude/settings.json)
   approve: node ux-review/gate.js approve <report.json> "<one-line verdict>" [--accept "why the errors left are fine"]
   skip:    node ux-review/gate.js skip "<reason>"    lets the next publish through once; only when the person asks */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const DIR = path.join(__dirname, 'reports'), OK = path.join(DIR, 'approved.json'), SKIP = path.join(DIR, 'skip-once');
const sha = b => crypto.createHash('sha256').update(b).digest('hex'), load = () => { try { return JSON.parse(fs.readFileSync(OK)); } catch { return {}; } };
const [cmd, ...a] = process.argv.slice(2);

if (cmd === 'approve') {
  const i = a.indexOf('--accept'), why = i >= 0 ? a[i + 1] : '', [rep, verdict] = a;
  if (!rep || !verdict || verdict.startsWith('--')) { console.error('Give the report and a one-line verdict'); process.exit(2); }
  const r = JSON.parse(fs.readFileSync(rep)); if (!r.sha) { console.error('That report is for a live site; there is no file to approve'); process.exit(2); }
  if (sha(fs.readFileSync(r.target)) !== r.sha) { console.error('The page has changed since this report. Run the audit again'); process.exit(1); }
  if (r.errors && !why) { console.error(`${r.errors} errors are still open. Fix them, or explain each with --accept`); process.exit(1); }
  fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(OK, JSON.stringify({ ...load(), [r.sha]: { file: r.target, verdict, accepted: why || undefined, when: new Date().toISOString() } }, null, 1)); console.log('Approved ' + r.target);
} else if (cmd === 'skip') {
  if (!a[0]) { console.error('Give the reason'); process.exit(2); } fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(SKIP, a[0]); console.log('The next publish will go through without a review');
} else {
  let c; try { c = JSON.parse(fs.readFileSync(0, 'utf8')); } catch { process.exit(0); }
  const t = c.tool_input || {}, tool = String(c.tool_name || '').split('__').pop(), page = p => /\.(html?|css|m?js)$/i.test(p || '');
  const deny = m => { console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: m } })); process.exit(0); };
  const how = 'Run the ui-ux-master agent on the file, fix what it finds, and publish again once it approves. If the person asked to skip the review, run: node ux-review/gate.js skip "<reason>"';
  let need = [];
  if (tool === 'publish_files') need = (t.files || []).filter(f => page(f.as) || page(f.path)).map(f => [f.path, null]);
  else if (tool === 'publish_version') need = [['the page in this call', t.content || '']];
  else if (tool === 'Artifact') need = page(t.file_path) ? [[t.file_path, null]] : [];
  else if (tool !== 'edit_version') process.exit(0);
  if (tool !== 'edit_version' && !need.length) process.exit(0);
  if (fs.existsSync(SKIP)) { fs.unlinkSync(SKIP); process.exit(0); }
  if (tool === 'edit_version') deny('This edits a live page directly, so the UI/UX review can’t see the result. Make the change in the page’s file instead. ' + how);
  const ok = load(), bad = need.filter(([p, body]) => { try { return !ok[sha(body ?? fs.readFileSync(path.resolve(c.cwd || '.', p)))]; } catch { return true; } });
  if (bad.length) deny(`No UI/UX approval for: ${bad.map(b => b[0]).join(', ')}. ${how}`);
}
