/**
 * ArcadeVerse Safe Issue Publisher
 * Automated, rate-limited GitHub Actions issue creator.
 * Protects maintainer personal accounts by running under github-actions[bot] via GITHUB_TOKEN.
 */

const fs = require('fs');
const path = require('path');

const QUEUE_DIR = path.join(__dirname, '..', '.github', 'issue-queue');
const PENDING_FILE = path.join(QUEUE_DIR, 'pending.json');
const PUBLISHED_FILE = path.join(QUEUE_DIR, 'published.json');

const args = process.argv.slice(2);
const DRY_RUN = process.env.DRY_RUN === 'true' || args.includes('--dry-run');
const batchArg = args.find(a => /^\d+$/.test(a));
const BATCH_SIZE = parseInt(process.env.BATCH_SIZE || batchArg || '3', 10);
const REPO = process.env.GITHUB_REPOSITORY || 'DebasmitaBose0/ArcadeVerse';
const TOKEN = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
const REQUIRE_USER_ACCOUNT = process.env.REQUIRE_USER_ACCOUNT === 'true';

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

const ENRICH_START = '<!-- av-task-enriched-v1 -->';
const ENRICH_END = '<!-- /av-task-enriched-v1 -->';

function cleanIssueBody(body) {
  if (!body) return '';
  const trimmed = String(body).trim();
  if (trimmed.includes(ENRICH_START)) return trimmed;
  // Strip duplicate check results or internal metadata if present before standard headings
  const markers = ['## Task to Do', '> [!IMPORTANT]', '## Problem'];
  let bestIdx = -1;
  for (const m of markers) {
    const idx = trimmed.indexOf(m);
    if (idx !== -1 && (bestIdx === -1 || idx < bestIdx)) {
      bestIdx = idx;
    }
  }
  if (bestIdx !== -1) {
    return trimmed.slice(bestIdx).trim();
  }
  return trimmed;
}

function isGameCreationIssue(title) {
  const t = String(title || '').trim();
  if (/^\[Architecture\/Games\]/i.test(t)) return false;
  return /^\[(?:New Game|Add\/game|Game Contribution|Game)\b/i.test(t) || /\bAdd\/game\b/i.test(t);
}

function extractTitleSubject(title) {
  let s = String(title || '').trim();
  s = s.replace(/^[\u{1F300}-\u{1FAFF}\uFE0F\s]*\[[^\]]+\]:?\s*/u, '');
  const splitDash = s.split(/\s+[—–]\s+|\s+-\s+/)[0].trim();
  return splitDash.replace(/^['"`]+|['"`]+$/g, '').trim() || s;
}

function toSlug(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'custom-module';
}

function extractSection(body, headingRegex) {
  const lines = String(body || '').split(/\r?\n/);
  const out = [];
  let inSection = false;
  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      if (inSection) break;
      if (headingRegex.test(line)) {
        inSection = true;
      }
      continue;
    }
    if (inSection) out.push(line);
  }
  return out.join('\n').trim();
}

function extractBulletsOrSentences(text, maxItems = 4) {
  if (!text) return [];
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const bullets = lines.filter(l => /^[-*]\s+(\[[ xX]\]\s+)?/.test(l) || /^\d+\.\s+/.test(l))
    .map(l => l.replace(/^([-*]\s+(\[[ xX]\]\s+)?|\d+\.\s+)/, '').trim());
  if (bullets.length > 0) return bullets.slice(0, maxItems);
  return [lines.join(' ').replace(/\s+/g, ' ').trim()];
}

function stripExistingEnrichment(body) {
  const s = String(body || '').trim();
  const startIdx = s.indexOf(ENRICH_START);
  const endIdx = s.indexOf(ENRICH_END);
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    return (s.slice(0, startIdx) + s.slice(endIdx + ENRICH_END.length)).trim();
  }
  return s;
}

function enrichIssueBody(title, rawBody) {
  const baseBody = cleanIssueBody(stripExistingEnrichment(rawBody));
  const subject = extractTitleSubject(title);
  const slug = toSlug(subject);
  const problemText = extractSection(baseBody, /^##\s+Problem\b/i) || extractSection(baseBody, /^##\s+Description\b/i);
  const problemRaw = problemText ? problemText.split(/\r?\n\s*\r?\n/)[0].replace(/\s+/g, ' ').trim() : subject;
  const problemSummary = problemRaw.length > 300 ? `${problemRaw.slice(0, 297).trim()}...` : problemRaw;
  const scopeText = extractSection(baseBody, /^##\s+(?:Architectural\s+)?Scope\b/i);
  const criteriaText = extractSection(baseBody, /^##\s+Acceptance\s+[Cc]riteria\b/i);
  const criteriaList = extractBulletsOrSentences(criteriaText, 8)
    .filter(c => !/minimum 350\+\s*lines of code|schemas\/game\.schema\.json/i.test(c))
    .slice(0, 5);

  if (isGameCreationIssue(title)) {
    const upgradedBody = baseBody.replace(/300\+\s*LOC/gi, '350+ LOC');
    const folder = `games/${slug}_<your-github-username>/`;
    const criteriaBullets = criteriaList.length
      ? criteriaList.map(c => `   - Verify: ${c}`).join('\n')
      : '   - Verify complete start-to-finish playable game loop with crisp scoring and win/reset states.';

    const header = [
      ENRICH_START,
      '> [!IMPORTANT]',
      '> **Mandatory PR Acceptance Rules (Read Before Starting):**',
      `> 1. **Match Exact Game Title & Theme:** Build **${subject}** inside \`${folder}\` matching this issue's exact theme and mechanics — do **not** rename the game, switch themes, or submit a generic template clone.`,
      '> 2. **Minimum 350+ Lines of Code (LOC) Mandatory:** Every Game Creation PR **must include at least 350 lines of original code (350+ LOC)** across its game files (`game.js`, `index.html`, `style.css`). **Game PRs under 350 LOC or using reused boilerplate stubs will NOT be accepted.**',
      `> 3. **Strict 4-File Isolation:** Include **only** \`index.html\`, \`style.css\`, \`game.js\`, and \`game.json\` in \`${folder}\` (zero edits to shared hub files, \`assets/js/games-registry.js\`, or other contributors' games).`,
      '',
      '## Task to Do (What You Need to Build)',
      '',
      `**Goal:** Build a complete, playable Vanilla HTML/CSS/JS game titled **${subject}** that solves:`,
      `> ${problemSummary}`,
      '',
      '### Required Deliverables & Checklist',
      `1. **Create Dedicated Folder (\`${folder}\`):** Include exclusively \`index.html\`, \`style.css\`, \`game.js\`, and \`game.json\` (pure Vanilla HTML5/CSS3/JS, inline SVG icons only, **zero external CDNs**, **zero Unicode emojis**).`,
      `2. **Implement Authentic Gameplay & Theme Mechanics (350+ LOC minimum):**`,
      `   - Design custom visuals, labels, and HUD specifically matching **${subject}** (do not submit generic dot-catcher or sine-slider clones).`,
      criteriaBullets,
      '3. **Include Mandatory UI & Controls:** In-game **How to Play** screen/modal, working **Restart** action, **Pause/Resume**, full **Keyboard controls** (plus responsive desktop/mobile layout inside the embedded frame), and progression/scoring.',
      `4. **Complete Valid \`game.json\` Metadata (\`schemas/game.schema.json\`):** Include **every required property**: \`title\` (\`"${subject}"\`), \`category\`, \`lucideIcon\`, \`description\`, \`author\`, \`github\`, \`role\` (\`"Arcade Developer"\`), \`tags\` (include \`"NSOC26"\`), \`stars\` (\`0\`), \`featured\` (\`false\`), \`difficulty\`, and \`releaseDate\` (\`"YYYY-MM-DD"\`).`,
      `5. **Pre-PR Verification:** Run \`node scripts/validate-games.js\`, \`node scripts/build-registry.js --check\`, and \`npx --yes --package=ajv-cli@5.0.0 --package=ajv-formats@3.0.1 ajv validate -c ajv-formats -s schemas/game.schema.json -d ${folder}game.json\` cleanly with 0 errors.`,
      '',
      '---',
      ENRICH_END
    ].join('\n');

    let finalBody = `${header}\n\n${upgradedBody}`;
    if (!/350\+\s*(?:lines of code|loc)/i.test(upgradedBody)) {
      const extraChecks = `- [ ] PR includes **minimum 350+ lines of code (LOC)** of original game logic matching **${subject}** (Game PRs under 350 LOC will not be accepted).\n- [ ] Validated \`game.json\` passes \`schemas/game.schema.json\` (\`stars\`, \`featured\`, \`difficulty\`, \`releaseDate\` included) and \`node scripts/validate-games.js\` with 0 errors.`;
      const acMatch = finalBody.match(/(\n##\s+Acceptance\s+[Cc]riteria[^\n]*\n[\s\S]*?)(\n##\s+|$)/);
      if (acMatch) {
        const insertAt = acMatch.index + acMatch[1].length;
        finalBody = `${finalBody.slice(0, insertAt).trimEnd()}\n${extraChecks}${finalBody.slice(insertAt)}`;
      } else {
        finalBody += `\n\n## Acceptance criteria\n\n${extraChecks}`;
      }
    }
    return finalBody.trim();
  }

  // Non-game issue enrichment ([Interactive Lab], [Platform], [Architecture/*], [QA/*], etc.)
  const backtickPaths = [...new Set([...((scopeText || problemText || baseBody).matchAll(/`([^`\s]+(?:\/[^`\s]+|\.[a-z]{1,4}))`/gi))].map(m => m[1]))].slice(0, 5);
  const scopeAreaMatch = (scopeText || '').match(/Area:\s*([^\n]+)/i);
  const isInteractiveLab = /^\[Interactive Lab\]/i.test(String(title || ''));
  const targetHint = isInteractiveLab
    ? `Create an isolated module under \`features/${slug}_<your-github-username>/\` following \`FEATURES.md\`.`
    : (backtickPaths.length ? `Target area/files: ${backtickPaths.map(p => `\`${p}\``).join(', ')}` : (scopeAreaMatch ? scopeAreaMatch[1].trim() : 'Follow the scoped target files described below.'));

  const criteriaBullets = criteriaList.length
    ? criteriaList.map(c => `- [ ] **Verify:** ${c}`).join('\n')
    : '- [ ] **Verify:** Ensure all checks and behavioral expectations pass cleanly with 0 regressions.';

  const header = [
    ENRICH_START,
    '> [!IMPORTANT]',
    '> **Task Summary & PR Policy (Read Before Starting):**',
    `> - **What to Do:** ${problemSummary}`,
    `> - **Target Scope:** ${targetHint} (Zero unrelated edits; never dump loose files into root, \`assets/\`, or numbered \`scripts/tests/test-issue-*.js\`, and never manually edit \`assets/js/games-registry.js\`).`,
    '> - **Game Creation Policy (If Applicable):** Any **Game Creation PR** under `games/` must contain a **minimum of 350+ Lines of Code (LOC)** and match its assigned issue directly — Game PRs under 350 LOC will **NOT** be accepted.',
    '',
    '## Task to Do (Action Checklist)',
    '',
    `1. **Understand the Goal:** ${problemSummary}`,
    `2. **Modify / Implement Within Scoped Files:** ${targetHint}`,
    '3. **Satisfy Required Behavior & Edge Cases:**',
    criteriaBullets.split('\n').map(l => `   ${l.replace(/^- \[[ xX]\] /, '- ')}`).join('\n'),
    '4. **Run Validation Checks:** Confirm all existing repository tests/validators pass cleanly before opening your PR.',
    '',
    '---',
    ENRICH_END
  ].join('\n');

  return `${header}\n\n${baseBody}`.trim();
}

function filterAllowedLabels(labels) {
  if (!Array.isArray(labels)) return ['nsoc26', 'level3'];
  // Keep strictly ONLY nsoc and level labels (never publish level1; minimum level2)
  const allowed = labels
    .map(l => String(l).trim())
    .filter(l => /^nsoc\d*$/i.test(l) || /^level\d+$/i.test(l))
    .map(l => (/^level1$/i.test(l) ? 'level2' : l));

  if (!allowed.some(l => /^nsoc/i.test(l))) allowed.unshift('nsoc26');
  if (!allowed.some(l => /^level/i.test(l))) allowed.push('level3');
  return allowed;
}

async function main() {
  console.log('=== ArcadeVerse Safe Issue Publisher ===');
  console.log(`Repository : ${REPO}`);
  console.log(`Batch Size : ${BATCH_SIZE}`);
  console.log(`Dry Run    : ${DRY_RUN}`);

  if (!fs.existsSync(PENDING_FILE)) {
    console.log(`[INFO] No pending issues file found at ${PENDING_FILE}. Nothing to do.`);
    return;
  }

  let pending = [];
  try {
    pending = JSON.parse(fs.readFileSync(PENDING_FILE, 'utf-8'));
  } catch (err) {
    console.error(`[ERROR] Failed to parse ${PENDING_FILE}:`, err.message);
    process.exit(1);
  }

  if (!Array.isArray(pending) || pending.length === 0) {
    console.log('[INFO] Pending queue is empty. All issues published!');
    return;
  }

  let published = [];
  if (fs.existsSync(PUBLISHED_FILE)) {
    try {
      published = JSON.parse(fs.readFileSync(PUBLISHED_FILE, 'utf-8'));
    } catch (_) {
      published = [];
    }
  }

  if (!DRY_RUN && !TOKEN) {
    console.error('[ERROR] PA_TOKEN / GH_TOKEN is required to publish issues.');
    if (REQUIRE_USER_ACCOUNT) {
      console.error('[ABORT] Refusing to fall back to github-actions[bot] because REQUIRE_USER_ACCOUNT=true.');
    }
    process.exit(1);
  }

  let existingTitles = new Set(published.map(p => String(p.title || '').toLowerCase()));
  if (!DRY_RUN) {
    const meRes = await fetch('https://api.github.com/user', {
      headers: {
        'Authorization': `Bearer ${TOKEN}`,
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'ArcadeVerse-Issue-Publisher',
        'X-GitHub-Api-Version': '2022-11-28'
      }
    });
    if (!meRes.ok) {
      console.error(`[ERROR] Failed to verify token identity: HTTP ${meRes.status} ${await meRes.text()}`);
      process.exit(1);
    }
    const me = await meRes.json();
    console.log(`Author     : @${me.login} (${me.type})`);
    if (REQUIRE_USER_ACCOUNT && (me.type !== 'User' || /\[bot\]/i.test(me.login))) {
      console.error(`[ABORT] Authenticated account @${me.login} is not a personal User account.`);
      process.exit(1);
    }

    const recentRes = await fetch(`https://api.github.com/repos/${REPO}/issues?state=all&per_page=100`, {
      headers: {
        'Authorization': `Bearer ${TOKEN}`,
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'ArcadeVerse-Issue-Publisher',
        'X-GitHub-Api-Version': '2022-11-28'
      }
    });
    if (recentRes.ok) {
      const recentIssues = await recentRes.json();
      recentIssues.forEach(ri => existingTitles.add(String(ri.title || '').toLowerCase()));
    }
  }

  const toPublish = pending.slice(0, BATCH_SIZE);
  console.log(`[INFO] Processing ${toPublish.length} issue(s) out of ${pending.length} in queue...`);

  const remaining = pending.slice(BATCH_SIZE);
  const newlyPublished = [];

  for (let i = 0; i < toPublish.length; i++) {
    const issue = toPublish[i];
    console.log(`\n----------------------------------------`);
    console.log(`[${i + 1}/${toPublish.length}] Preparing: "${issue.title}"`);
    const finalLabels = filterAllowedLabels(issue.labels);
    console.log(`Labels : ${finalLabels.join(', ')}`);

    if (!DRY_RUN && existingTitles.has(String(issue.title || '').toLowerCase())) {
      console.log(`[SKIP] Issue with same title already exists in repository. Removing from pending queue.`);
      continue;
    }

    const preparedBody = enrichIssueBody(issue.title, cleanIssueBody(issue.body));

    if (DRY_RUN) {
      console.log(`[DRY-RUN] Would create issue. Body preview:`);
      console.log(preparedBody.slice(0, 220) + '...\n[DRY-RUN] OK.');
      continue;
    }

    try {
      // Create issue via GitHub REST API
      const res = await fetch(`https://api.github.com/repos/${REPO}/issues`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${TOKEN}`,
          'Accept': 'application/vnd.github+json',
          'User-Agent': 'ArcadeVerse-Issue-Publisher-Bot',
          'X-GitHub-Api-Version': '2022-11-28'
        },
        body: JSON.stringify({
          title: issue.title,
          body: preparedBody,
          labels: finalLabels
        })
      });

      if (!res.ok) {
        const errorText = await res.text();
        console.error(`[FAILED] HTTP ${res.status}: ${errorText}`);
        // If we hit secondary rate limit, stop the batch to be completely safe
        if (res.status === 403 || res.status === 429) {
          console.warn('[RATE-LIMIT] Hit rate limit threshold. Halting further issue creations in this run.');
          remaining.unshift(...toPublish.slice(i));
          break;
        }
        // Otherwise put back in queue and continue
        remaining.push(issue);
        continue;
      }

      const created = await res.json();
      existingTitles.add(String(created.title || '').toLowerCase());
      console.log(`[SUCCESS] Created Issue #${created.number}: ${created.html_url}`);

      newlyPublished.push({
        number: created.number,
        title: created.title,
        url: created.html_url,
        published_at: new Date().toISOString()
      });

      // Crucial: 5-second cooling delay between issues to respect GitHub Secondary Rate Limits
      if (i < toPublish.length - 1) {
        console.log(`[DELAY] Cooling down for 5 seconds to prevent rate-limit triggers...`);
        await sleep(5000);
      }
    } catch (err) {
      console.error(`[ERROR] Network error creating issue:`, err.message);
      remaining.push(issue);
    }
  }

  if (!DRY_RUN) {
    // Update pending and published queues
    fs.writeFileSync(PENDING_FILE, JSON.stringify(remaining, null, 2), 'utf-8');
    const updatedPublished = [...published, ...newlyPublished];
    fs.writeFileSync(PUBLISHED_FILE, JSON.stringify(updatedPublished, null, 2), 'utf-8');

    console.log(`\n========================================`);
    console.log(`Published in this run : ${newlyPublished.length}`);
    console.log(`Remaining in queue    : ${remaining.length}`);
    console.log(`Pending queue updated at ${PENDING_FILE}`);
  }
}

if (require.main === module) {
  main().catch(err => {
    console.error('[FATAL]', err);
    process.exit(1);
  });
}

module.exports = {
  ENRICH_START,
  ENRICH_END,
  cleanIssueBody,
  enrichIssueBody,
  filterAllowedLabels,
  isGameCreationIssue,
  extractTitleSubject,
  toSlug
};
