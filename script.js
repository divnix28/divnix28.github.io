/* ============================================================
   Terminal Portfolio — script.js
   Dark:  Tokyo Night · Catppuccin Mocha · Gruvbox
   Light: Catppuccin Latte · Gruvbox Light
   Author: Divyanshu Kumar (github.com/divnix28)
   Vanilla JS · Zero dependencies · GitHub Pages ready
   ============================================================ */

(() => {
  'use strict';

  // ------------------------------------------------------------
  // DOM References
  // ------------------------------------------------------------
  const rootEl = document.documentElement;
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  const terminalBody = document.getElementById('terminal-body');
  const terminalOutput = document.getElementById('terminal-output');
  const promptForm = document.getElementById('prompt-form');
  const promptDirEl = document.getElementById('prompt-dir');
  const titlePathEl = document.getElementById('title-path') || document.querySelector('.title-path');
  const inputWrapper = document.getElementById('input-wrapper');
  const commandInput = document.getElementById('command-input');
  const mirrorBefore = document.getElementById('mirror-before');
  const mirrorAfter = document.getElementById('mirror-after');
  const blockCursor = document.getElementById('block-cursor');
  const ghostSuffix = document.getElementById('ghost-suffix');
  const navButtons = Array.from(document.querySelectorAll('.nav-btn'));
  const themeCycleBtn = document.getElementById('btn-theme-cycle');
  const themeLabelEl = document.getElementById('theme-label');
  const closeEggBtn = document.getElementById('btn-close-egg');

  // ------------------------------------------------------------
  // Themes (3 dark + 2 light)
  // ------------------------------------------------------------
  const THEMES = [
    { id: 'tokyo', label: 'Tokyo Night', mode: 'dark', swatch: '#7aa2f7', backdrop: '#13141c', aliases: ['tokyo', 'tokyo-night', 'tokyonight', 'tn'] },
    { id: 'catppuccin', label: 'Catppuccin Mocha', mode: 'dark', swatch: '#cba6f7', backdrop: '#11111b', aliases: ['catppuccin', 'catppuccin-mocha', 'mocha', 'ctp'] },
    { id: 'gruvbox', label: 'Gruvbox', mode: 'dark', swatch: '#fabd2f', backdrop: '#141617', aliases: ['gruvbox', 'gruvbox-dark', 'gv'] },
    { id: 'catppuccin-latte', label: 'Catppuccin Latte', mode: 'light', swatch: '#eff1f5', backdrop: '#dce0e8', aliases: ['latte', 'catppuccin-latte', 'ctp-latte'] },
    { id: 'gruvbox-light', label: 'Gruvbox Light', mode: 'light', swatch: '#fbf1c7', backdrop: '#ebdbb2', aliases: ['gruvbox-light', 'gv-light', 'light'] }
  ];
  const THEME_STORAGE_KEY = 'divnix_portfolio_theme';
  let currentThemeIndex = 0;

  function applyTheme(themeId, { persist = true } = {}) {
    const idx = THEMES.findIndex((t) => t.id === themeId);
    if (idx === -1) return null;
    currentThemeIndex = idx;
    const theme = THEMES[idx];
    rootEl.setAttribute('data-theme', theme.id);
    if (themeLabelEl) themeLabelEl.textContent = theme.label;
    if (themeCycleBtn) {
      themeCycleBtn.setAttribute('aria-label', `Current theme: ${theme.label}. Click to switch theme.`);
    }
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', theme.backdrop);
    }
    // Keep any already-rendered theme picker buttons in sync
    terminalOutput.querySelectorAll('.theme-option[data-theme-id]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-theme-id') === theme.id);
    });
    if (persist) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, theme.id);
      } catch {
        // Ignore storage errors in restricted browsing modes
      }
    }
    return theme;
  }

  function cycleTheme() {
    const next = THEMES[(currentThemeIndex + 1) % THEMES.length];
    return applyTheme(next.id);
  }

  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved) applyTheme(saved, { persist: false });
  } catch {
    // Ignore storage errors
  }

  // ------------------------------------------------------------
  // Filesystem Constants & Session State
  // ------------------------------------------------------------
  const HOME_ABS = '/home/divyanshu';
  const PORTFOLIO_ABS = '/home/divyanshu/portfolio';
  const PROJECTS_ABS = '/home/divyanshu/portfolio/projects';
  const PAGE_TITLE_SUFFIX = 'Divyanshu Kumar';
  const MAX_INPUT_LENGTH = 2048;
  const MAX_COMMAND_SEGMENTS = 20;
  const MAX_HISTORY_ENTRIES = 200;
  const MAX_OUTPUT_BLOCKS = 150;

  const sessionStart = Date.now();
  let cwdAbs = PORTFOLIO_ABS;
  let oldPwdAbs = null;
  const history = [];
  let historyIndex = 0;
  let draftInput = '';
  let typingTimer = null;
  let typingFlagTimer = null;
  let activeAutoExec = false;

  const prefersReducedMotion = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;

  // ------------------------------------------------------------
  // Sanitisation & Path Utilities
  // ------------------------------------------------------------
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  // Strip non-printable ASCII/C1 control chars and Unicode Bidi override/isolate chars
  const CONTROL_AND_BIDI_RE = /[\u0000-\u001F\u007F-\u009F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]+/g;

  function sanitizeTerminalInput(str) {
    return String(str ?? '').replace(CONTROL_AND_BIDI_RE, '');
  }

  function safeHref(url, { allowMailto = false } = {}) {
    // Strip ASCII/C1 control chars (e.g. tab/CR/LF) and trim whitespace before URL parsing
    const cleaned = String(url ?? '')
      .replace(/[\u0000-\u001F\u007F-\u009F]+/g, '')
      .trim();
    if (!cleaned) return '#';
    try {
      const parsed = new URL(cleaned);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.href;
      }
      if (allowMailto && parsed.protocol === 'mailto:') {
        return parsed.href;
      }
    } catch {
      return '#';
    }
    return '#';
  }

  function formatDataAttrs(attrs) {
    return Object.entries(attrs)
      .filter(([k]) => /^[a-z0-9-]+$/i.test(k))
      .map(([k, v]) => ` data-${k}="${escapeHtml(v)}"`)
      .join('');
  }

  function pushHistory(cmd) {
    if (history[history.length - 1] !== cmd) {
      history.push(cmd);
      if (history.length > MAX_HISTORY_ENTRIES) {
        history.splice(0, history.length - MAX_HISTORY_ENTRIES);
      }
    }
    historyIndex = history.length;
    draftInput = '';
  }

  function stripQuotes(s) {
    const str = String(s);
    if (str.length >= 2) {
      const first = str[0];
      const last = str[str.length - 1];
      if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
        return str.slice(1, -1);
      }
    }
    return str;
  }

  function isWithinHome(absPath) {
    return absPath === HOME_ABS || absPath.startsWith(`${HOME_ABS}/`);
  }

  function parentDir(absPath) {
    if (!absPath || absPath === '/') return '/';
    const idx = absPath.lastIndexOf('/');
    if (idx <= 0) return '/';
    return absPath.slice(0, idx);
  }

  function baseNameOf(absPath) {
    if (!absPath || absPath === '/') return '/';
    const idx = absPath.lastIndexOf('/');
    return absPath.slice(idx + 1);
  }

  function resolvePath(inputPath, cwd = cwdAbs) {
    const base = cwd || PORTFOLIO_ABS;
    let p = stripQuotes(String(inputPath ?? '').trim());
    if (!p) return base;

    if (p === '~') return HOME_ABS;
    if (p.startsWith('~/')) {
      p = `${HOME_ABS}/${p.slice(2)}`;
    } else if (!p.startsWith('/')) {
      p = `${base}/${p}`;
    }

    const parts = p.split('/');
    const stack = [];
    for (const part of parts) {
      if (!part || part === '.') continue;
      if (part === '..') {
        if (stack.length > 0) stack.pop();
      } else {
        stack.push(part);
      }
    }
    return `/${stack.join('/')}`;
  }

  function formatPromptDir(absPath = cwdAbs) {
    if (absPath === HOME_ABS) return '~';
    if (absPath.startsWith(`${HOME_ABS}/`)) {
      return `~${absPath.slice(HOME_ABS.length)}`;
    }
    return absPath || '/';
  }

  function formatPathForCwd(targetAbs, cwd = cwdAbs, { isDir = false } = {}) {
    const suffix = isDir && targetAbs !== '/' ? '/' : '';
    if (targetAbs === cwd) return '.';
    if (parentDir(targetAbs) === cwd) {
      return `${baseNameOf(targetAbs)}${suffix}`;
    }
    const cwdParent = parentDir(cwd);
    if (isWithinHome(cwdParent) && parentDir(targetAbs) === cwdParent) {
      return `../${baseNameOf(targetAbs)}${suffix}`;
    }
    if (cwd === HOME_ABS && targetAbs.startsWith(`${HOME_ABS}/`)) {
      return `${targetAbs.slice(HOME_ABS.length + 1)}${suffix}`;
    }
    return `${formatPromptDir(targetAbs)}${suffix}`;
  }

  function syncTitleAndPrompt() {
    const displayDir = formatPromptDir(cwdAbs);
    if (promptDirEl) {
      promptDirEl.textContent = displayDir;
    }
    if (titlePathEl) {
      titlePathEl.textContent = displayDir;
    }
    document.title = `zsh — ${displayDir} | ${PAGE_TITLE_SUFFIX}`;
  }

  function setCwd(absPath, { recordOld = true } = {}) {
    if (recordOld && absPath !== cwdAbs) {
      oldPwdAbs = cwdAbs;
    }
    cwdAbs = absPath;
    syncTitleAndPrompt();
  }

  // ------------------------------------------------------------
  // Content Data
  // ------------------------------------------------------------
  const MINT_LOGO = [
    '  ████████████████████████████  ',
    ' ██                          ██ ',
    '██   ████   █████   █████     ██',
    '██    ██     ██  ███  ██      ██',
    '██    ██     ██   █   ██      ██',
    '██    ██     ██       ██      ██',
    '██    ██     ██       ██      ██',
    '██    ██████ ██       ██      ██',
    '██     █████████████████      ██',
    '██                            ██',
    ' ██                          ██ ',
    '  ████████████████████████████  '
  ].join('\n');

  const FASTFETCH_SPECS = [
    ['Base', 'VIT Bhopal'],
    ['OS', 'Linux Mint 27 (Adrien) · Cinnamon on Wayland'],
    ['Terminal', 'Tilix'],
    ['Shell', 'Zsh + Starship'],
    ['Editor / TUI', 'Neovim'],
    ['Languages', 'C, C++, Java, Python, MySQL, HTML, CSS, JavaScript'],
    ['CLI Stack', 'fzf, fd, rg, bat, eza, zoxide, yazi, lazygit']
  ];

  const PROJECTS = [
    {
      name: 'Mind-Mate',
      git: 'clean',
      lang: 'NLP · Python',
      desc: 'NLP-based mental health risk screening and human-in-the-loop referral system for higher education students. Non-diagnostic.',
      url: 'https://github.com/divnix28/Mind-Mate',
      urlLabel: 'github.com/divnix28/Mind-Mate',
      kind: 'folder'
    },
    {
      name: 'AarogyaMitra',
      git: 'clean',
      lang: 'Chatbot · Health',
      desc: 'A health chatbot that checks user messages for emergency and risks.',
      url: 'https://github.com/divnix28/AarogyaMitra',
      urlLabel: 'github.com/divnix28/AarogyaMitra',
      kind: 'folder'
    },
    {
      name: 'dotfiles',
      git: 'main*',
      lang: 'Zsh · Lua · TOML',
      desc: 'My personal Zsh (~/.zshrc), Starship, and Neovim workflow configs, including custom functions like nf (fzf + bat + nvim), y (yazi cwd wrapper), and sweep (compiled binary cleaner).',
      url: 'https://github.com/divnix28/dotfiles',
      urlLabel: 'github.com/divnix28/dotfiles',
      kind: 'config'
    }
  ];

  const ZSHRC_LINES = [
    { ln: 1,  html: `<span class="tok-com"># ~/.zshrc — curated workflow highlights (Divyanshu Kumar)</span>` },
    { ln: 2,  html: `` },
    { ln: 3,  html: `<span class="tok-com"># Fuzzy-find files with fzf + batcat preview and open directly in Neovim</span>` },
    { ln: 4,  html: `<span class="tok-fn">nf</span>() { <span class="tok-cmd">local</span> f; f=$(<span class="tok-cmd">fzf</span> --preview <span class="tok-str">'batcat --color=always {}'</span>) && <span class="tok-cmd">nvim</span> <span class="tok-str">"</span><span class="tok-var">$f</span><span class="tok-str">"</span>; }` },
    { ln: 5,  html: `` },
    { ln: 6,  html: `<span class="tok-com"># Launch yazi file manager and cd into the last visited directory on exit</span>` },
    { ln: 7,  html: `<span class="tok-fn">y</span>() { <span class="tok-cmd">local</span> tmp=<span class="tok-str">"$(mktemp -t yazi-cwd.XXXXXX)"</span>; <span class="tok-cmd">yazi</span> --cwd-file=<span class="tok-str">"</span><span class="tok-var">$tmp</span><span class="tok-str">"</span> && <span class="tok-cmd">cd</span> <span class="tok-str">"$(cat "$tmp")"</span>; }` },
    { ln: 8,  html: `` },
    { ln: 9,  html: `<span class="tok-com"># Jump to a project via zoxide (z) and open it straight in Neovim</span>` },
    { ln: 10, html: `<span class="tok-fn">work</span>() { <span class="tok-cmd">z</span> <span class="tok-str">"</span><span class="tok-var">$1</span><span class="tok-str">"</span> && <span class="tok-cmd">nvim</span> .; }` },
    { ln: 11, html: `` },
    { ln: 12, html: `<span class="tok-com"># One-command compile-and-run helpers for C++17 and Java</span>` },
    { ln: 13, html: `<span class="tok-fn">cppc</span>() { <span class="tok-cmd">g++</span> -std=c++17 -O2 -Wall <span class="tok-str">"</span><span class="tok-var">$1</span><span class="tok-str">"</span> -o <span class="tok-str">"</span><span class="tok-var">\${1%.cpp}</span><span class="tok-str">"</span> && ./<span class="tok-str">"</span><span class="tok-var">\${1%.cpp}</span><span class="tok-str">"</span>; }` },
    { ln: 14, html: `<span class="tok-fn">jvv</span>()  { <span class="tok-cmd">javac</span> <span class="tok-str">"</span><span class="tok-var">$1</span><span class="tok-str">"</span> && <span class="tok-cmd">java</span> <span class="tok-str">"</span><span class="tok-var">\${1%.java}</span><span class="tok-str">"</span>; }` },
    { ln: 15, html: `` },
    { ln: 16, html: `<span class="tok-com"># Find and delete extensionless compiled binaries in the current directory</span>` },
    { ln: 17, html: `<span class="tok-fn">sweep</span>() { <span class="tok-cmd">find</span> . -maxdepth 1 -type f -executable ! -name <span class="tok-str">'*.*'</span> -delete; }` },
    { ln: 18, html: `` },
    { ln: 19, html: `<span class="tok-com"># Quick archive extractor for .tar.*, .zip, .gz, .bz2, .xz, etc.</span>` },
    { ln: 20, html: `<span class="tok-fn">extract</span>() { <span class="tok-kw">case</span> <span class="tok-var">$1</span> <span class="tok-kw">in</span> *.tar.*) <span class="tok-cmd">tar</span> xf <span class="tok-str">"</span><span class="tok-var">$1</span><span class="tok-str">"</span>;; *.zip) <span class="tok-cmd">unzip</span> <span class="tok-str">"</span><span class="tok-var">$1</span><span class="tok-str">"</span>;; <span class="tok-kw">esac</span>; }` },
    { ln: 21, html: `` },
    { ln: 22, html: `<span class="tok-com"># Quick Git add, commit, and push wrappers</span>` },
    { ln: 23, html: `<span class="tok-fn">gcommit</span>() { <span class="tok-cmd">git</span> add -A && <span class="tok-cmd">git</span> commit -m <span class="tok-str">"</span><span class="tok-var">$1</span><span class="tok-str">"</span>; }` },
    { ln: 24, html: `<span class="tok-fn">gpush</span>()   { <span class="tok-cmd">gcommit</span> <span class="tok-str">"</span><span class="tok-var">\${1:-update}</span><span class="tok-str">"</span> && <span class="tok-cmd">git</span> push; }` }
  ];

  // TODO: Edit with your exact personal troubleshooting logs if desired.
  const LOGS = [
    {
      tag: 'WAYLAND',
      title: 'Cinnamon on Wayland + Xwayland scaling quirks',
      body: 'Switched to the experimental Cinnamon Wayland session on Linux Mint 27 (Adrien) and noticed blurry rendering in a few legacy Xwayland apps.',
      fix: 'Fixed by auditing app flags for native Wayland support and tuning fractional/DPI scaling cleanly inside Tilix and GTK settings.'
    },
    {
      tag: 'ZSH / FZF',
      title: 'Wiring fzf + fd + batcat previews without breaking shell startup',
      body: 'Default Ubuntu/Mint packages install bat as batcat and fd as fdfind, which caused preview commands and custom keybindings in ~/.zshrc to fail silently.',
      fix: 'Mapped clean shell aliases and pointed FZF_DEFAULT_COMMAND to fdfind with batcat --color=always previews.'
    },
    {
      tag: 'NEOVIM / GIT',
      title: 'Neovim plugin break & Git SSH auth cleanup',
      body: 'After updating Neovim plugin specs, a conflict threw startup errors while pushing dotfiles kept falling back to HTTPS prompts.',
      fix: 'Pinned and cleaned the conflicting spec in Neovim, then switched the remote to SSH with ssh-agent configured cleanly.'
    }
  ];

  const ROADMAP = [
    { done: true,  text: 'Zsh scripting, modern CLI tooling & Neovim workflows' },
    { done: true,  text: 'C, C++, Java, Python, Data Structures' },
    { done: false, text: 'Docker & containerisation basics' },
    { done: false, text: 'Networking fundamentals (SSH, ports, firewalls)' }
  ];

  // ------------------------------------------------------------
  // Rendering & UI Helpers
  // ------------------------------------------------------------
  function scrollToBottom() {
    requestAnimationFrame(() => {
      if (typeof terminalBody.scrollTo === 'function') {
        terminalBody.scrollTo({
          top: terminalBody.scrollHeight,
          behavior: prefersReducedMotion ? 'auto' : 'smooth'
        });
      } else {
        terminalBody.scrollTop = terminalBody.scrollHeight;
      }
    });
  }

  function cmdChip(cmd, label = cmd, attrs = {}) {
    const extra = formatDataAttrs(attrs);
    return `<button type="button" class="cmd-chip" data-command="${escapeHtml(cmd)}"${extra}>${escapeHtml(label)}</button>`;
  }

  function cliLink(cmd, label = cmd, extraClass = '', attrs = {}) {
    const cls = extraClass ? `cli-link ${extraClass}` : 'cli-link';
    const extra = formatDataAttrs(attrs);
    return `<button type="button" class="${cls}" data-command="${escapeHtml(cmd)}"${extra}>${escapeHtml(label)}</button>`;
  }

  function setActiveNav(navKey) {
    navButtons.forEach((btn) => {
      const btnKey = btn.getAttribute('data-nav');
      const isActive = Boolean(navKey && navKey !== 'clear' && btnKey === navKey);
      btn.classList.toggle('is-active', isActive);
    });
  }

  function appendBlock(commandText, outputHtml, { echo = true, dir = formatPromptDir(cwdAbs) } = {}) {
    const block = document.createElement('section');
    block.className = 'cmd-block';

    if (echo) {
      const echoRow = document.createElement('div');
      echoRow.className = 'cmd-echo';
      echoRow.innerHTML = `
        <span class="prompt-prefix" aria-hidden="true">
          <span class="prompt-dir">${escapeHtml(dir)}</span>
          <span class="prompt-symbol">❯</span>
        </span>
        <span class="cmd-echo-text">${escapeHtml(commandText)}</span>
      `;
      block.appendChild(echoRow);
    }

    if (outputHtml) {
      const out = document.createElement('div');
      out.className = 'cmd-output';
      out.innerHTML = outputHtml;
      block.appendChild(out);
    }

    terminalOutput.appendChild(block);
    while (terminalOutput.children.length > MAX_OUTPUT_BLOCKS) {
      terminalOutput.removeChild(terminalOutput.firstElementChild);
    }
    scrollToBottom();
  }

  // ------------------------------------------------------------
  // Section Renderers
  // ------------------------------------------------------------
  function renderFastfetch() {
    const rows = FASTFETCH_SPECS.map(
      ([k, v]) => `
        <div class="spec-row">
          <span class="spec-key">${escapeHtml(k)}</span>
          <span class="spec-val">${escapeHtml(v)}</span>
        </div>`
    ).join('');

    return `
      <div class="fastfetch-grid">
        <pre class="mint-ascii" aria-label="Linux Mint ASCII logo">${escapeHtml(MINT_LOGO)}</pre>
        <div class="specs-panel">
          <div class="specs-header">divyanshu<span class="at">@</span><span class="host">linux-mint</span></div>
          <div class="specs-divider">────────────────────────</div>
          ${rows}
        </div>
      </div>
    `;
  }

  function renderHelp() {
    const groups = [
      {
        label: 'portfolio',
        items: [
          { label: 'whoami', cmd: 'whoami', nav: 'about' },
          { label: 'ls projects/', cmd: 'ls projects/', nav: 'projects' },
          { label: 'cat ~/.config/setup.conf', cmd: 'cat ~/.config/setup.conf', nav: 'setup' },
          { label: 'cat ~/.zshrc', cmd: 'cat ~/.zshrc', nav: 'zshrc' },
          { label: 'cat skills.txt', cmd: 'cat skills.txt', nav: 'skills' },
          { label: 'cat ~/logs.txt', cmd: 'cat ~/logs.txt', nav: 'logs' },
          { label: 'cat ~/roadmap.md', cmd: 'cat ~/roadmap.md', nav: 'roadmap' },
          { label: 'cat contact.txt', cmd: 'cat contact.txt', nav: 'contact' }
        ]
      },
      {
        label: 'terminal',
        items: [
          { label: 'fastfetch', cmd: 'fastfetch' },
          { label: 'theme', cmd: 'theme' },
          { label: 'clear', cmd: 'clear', nav: 'clear' }
        ]
      },
      {
        label: 'shell',
        items: [
          { label: 'ls', cmd: 'ls' },
          { label: 'cd projects/', cmd: 'cd projects/', vfsVerb: 'cd', vfsTarget: PROJECTS_ABS },
          { label: 'pwd', cmd: 'pwd' },
          { label: 'uname -a', cmd: 'uname -a' },
          { label: 'history', cmd: 'history' },
          { label: 'man divyanshu', cmd: 'man divyanshu' },
          { label: 'date', cmd: 'date' },
          { label: 'uptime', cmd: 'uptime' },
          { label: 'echo hello', cmd: 'echo hello' }
        ]
      },
      {
        label: 'extras',
        items: [
          { label: 'nvim', cmd: 'nvim' },
          { label: 'nf', cmd: 'nf' }
        ]
      }
    ];

    const rows = groups.map((g) => `
      <div class="help-cli-row">
        <span class="help-cli-label">${escapeHtml(g.label)}</span>
        <div class="help-cli-cmds">${g.items.map((item) => {
          const attrs = {};
          if (item.nav) attrs['nav-action'] = item.nav;
          if (item.vfsVerb && item.vfsTarget) {
            attrs['vfs-verb'] = item.vfsVerb;
            attrs['vfs-target'] = item.vfsTarget;
          }
          return cliLink(item.cmd, item.label, '', attrs);
        }).join('')}</div>
      </div>
    `).join('');

    return `<div class="help-cli">${rows}</div>`;
  }

  function renderWhoami() {
    return `
      <div class="bio-card">
        <div class="bio-meta">
          <span class="bio-name">Divyanshu Kumar</span>
          <span class="c-dim">·</span>
          <span class="bio-college">VIT Bhopal · 2nd Year · CSE Branch</span>
        </div>
        <p class="bio-text">
          I'm Divyanshu, a student who lives in the terminal—customising Zsh workflows, configuring Neovim, and replacing legacy tools with faster modern CLI utilities.
        </p>
      </div>
    `;
  }

  function projectIcon(kind) {
    if (kind === 'config') {
      return `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M2 4.5C2 3.67 2.67 3 3.5 3h3l1.3 1.5h4.7c.83 0 1.5.67 1.5 1.5v6c0 .83-.67 1.5-1.5 1.5h-9A1.5 1.5 0 0 1 2 12V4.5Z" stroke="var(--purple)" stroke-width="1.3" fill="color-mix(in srgb, var(--purple) 15%, transparent)"/>
        <circle cx="8" cy="9" r="1.6" stroke="var(--purple)" stroke-width="1.2"/>
      </svg>`;
    }
    return `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2 4.5C2 3.67 2.67 3 3.5 3h3l1.3 1.5h4.7c.83 0 1.5.67 1.5 1.5v6c0 .83-.67 1.5-1.5 1.5h-9A1.5 1.5 0 0 1 2 12V4.5Z" stroke="var(--blue)" stroke-width="1.3" fill="color-mix(in srgb, var(--blue) 15%, transparent)"/>
    </svg>`;
  }

  function renderProjectCard(p) {
    const gitClass = p.git.includes('*') ? 'eza-git status-mod' : 'eza-git';
    return `
      <article class="eza-entry">
        <div class="eza-line">
          <span class="eza-perms"><span class="perm-d">d</span><span class="perm-r">r</span><span class="perm-w">w</span><span class="perm-x">x</span><span class="perm-r">r</span>-<span class="perm-x">x</span><span class="perm-r">r</span>-<span class="perm-x">x</span></span>
          <span class="${gitClass}">${escapeHtml(p.git)}</span>
          <a class="eza-name" href="${escapeHtml(safeHref(p.url))}" target="_blank" rel="noopener noreferrer">
            <span class="eza-icon">${projectIcon(p.kind)}</span>
            <span>${escapeHtml(p.name)}/</span>
          </a>
        </div>
        <p class="eza-desc">${escapeHtml(p.desc)}</p>
        <div class="eza-footer">
          <span class="eza-tag">${escapeHtml(p.lang)}</span>
          <a class="term-link" href="${escapeHtml(safeHref(p.url))}" target="_blank" rel="noopener noreferrer">↗ ${escapeHtml(p.urlLabel)}</a>
        </div>
      </article>
    `;
  }

  function renderProjects({ showAll = false } = {}) {
    const items = PROJECTS.map(renderProjectCard).join('');
    const hiddenRow = showAll
      ? `<div class="ls-row ls-row-spaced">
           ${cliLink('ls', './', 'is-hidden', { 'vfs-verb': 'ls', 'vfs-target': PROJECTS_ABS })}
           ${cliLink('cd ..', '../', 'is-hidden', { 'vfs-verb': 'cd', 'vfs-target': PORTFOLIO_ABS })}
         </div>`
      : '';

    return `
      <div class="eza-meta">$ eza --icons --git -l projects/ &nbsp;·&nbsp; ${PROJECTS.length} directories</div>
      ${hiddenRow}
      <div class="eza-list">${items}</div>
    `;
  }

  function renderConfig() {
    const rows = [
      ['Distro', 'Linux Mint 27 (Adrien)'],
      ['Desktop / Session', 'Cinnamon on Wayland'],
      ['Terminal Emulator', 'Tilix'],
      ['Shell & Prompt', 'Zsh + Starship'],
      ['Editor / TUI', 'Neovim'],
      ['Modern CLI Stack', 'fzf, fd, rg, bat, eza, zoxide, yazi, lazygit']
    ].map(([k, v]) => `
      <div class="kv-row">
        <span class="kv-key">${escapeHtml(k)}</span>
        <span class="kv-val">${escapeHtml(v)}</span>
      </div>
    `).join('');

    return `
      <div class="info-panel">
        <div class="section-label">~/.config/setup.conf — Linux Environment</div>
        <div class="kv-table">${rows}</div>
      </div>
    `;
  }

  function renderZshrc() {
    const lines = ZSHRC_LINES.map(
      (l) => `<div class="bat-line"><span class="bat-ln">${l.ln}</span><span class="bat-content">${l.html || ' '}</span></div>`
    ).join('');

    return `
      <div class="bat-window" role="region" aria-label="Curated ~/.zshrc file preview">
        <div class="bat-header">
          <span class="bat-file">File: ~/.zshrc</span>
          <span class="bat-meta">batcat · zsh · ${ZSHRC_LINES.length} lines</span>
        </div>
        <div class="bat-code">${lines}</div>
      </div>
    `;
  }

  function renderSkills() {
    const langs = ['C', 'C++', 'Java', 'Python', 'MySQL', 'HTML', 'CSS', 'JavaScript', 'Data Structures'];
    const tools = ['git', 'lazygit', 'rg', 'fd', 'fzf', 'zoxide', 'yazi', 'bat', 'eza'];
    const env = ['Linux Mint 27 (Adrien)', 'Zsh', 'Starship', 'Neovim', 'Tilix'];

    const chips = (arr, cls) => arr.map((x) => `<span class="skill-chip ${cls}">${escapeHtml(x)}</span>`).join('');

    return `
      <div class="info-panel">
        <div class="skills-group">
          <div class="section-label">Languages, Web &amp; Core</div>
          <div class="chip-list">${chips(langs, 'lang')}</div>
        </div>
        <div class="skills-group">
          <div class="section-label">Linux &amp; Modern CLI Tools</div>
          <div class="chip-list">${chips(tools, 'tool')}</div>
        </div>
        <div class="skills-group">
          <div class="section-label">Daily Driver Environment</div>
          <div class="chip-list">${chips(env, 'env')}</div>
        </div>
      </div>
    `;
  }

  function renderLogs() {
    const items = LOGS.map((log) => `
      <div class="log-item">
        <div class="log-head">
          <span class="log-tag">${escapeHtml(log.tag)}</span>
          <span class="log-title">${escapeHtml(log.title)}</span>
        </div>
        <p class="log-detail">${escapeHtml(log.body)}</p>
        <p class="log-detail log-detail-fix"><span class="log-fix">Fix:</span> ${escapeHtml(log.fix)}</p>
      </div>
    `).join('');

    return `
      <div class="section-label">Things I Broke &amp; Fixed — ~/logs.txt</div>
      <div class="log-list">${items}</div>
    `;
  }

  function renderRoadmap() {
    const items = ROADMAP.map((item) => `
      <div class="roadmap-item">
        <span class="rm-box ${item.done ? 'done' : 'todo'}">${item.done ? '[x]' : '[ ]'}</span>
        <span class="${item.done ? '' : 'c-muted'}">${escapeHtml(item.text)}</span>
      </div>
    `).join('');

    return `
      <div class="info-panel">
        <div class="section-label"># Currently Learning — ~/roadmap.md</div>
        <div class="roadmap-list">${items}</div>
      </div>
    `;
  }

  function renderContact() {
    return `
      <div class="contact-list">
        <div class="contact-row">
          <span class="contact-label">GitHub</span>
          <a class="term-link" href="${escapeHtml(safeHref('https://github.com/divnix28'))}" target="_blank" rel="noopener noreferrer">github.com/divnix28</a>
        </div>
        <div class="contact-row">
          <span class="contact-label">LinkedIn</span>
          <a class="term-link" href="${escapeHtml(safeHref('https://www.linkedin.com/in/divyanshu28'))}" target="_blank" rel="noopener noreferrer">www.linkedin.com/in/divyanshu28</a>
        </div>
        <div class="contact-row">
          <span class="contact-label">Personal Email</span>
          <a class="term-link" href="${escapeHtml(safeHref('mailto:divyanshukumar3740@tutamail.com', { allowMailto: true }))}">divyanshukumar3740@tutamail.com</a>
        </div>
        <div class="contact-row">
          <span class="contact-label">College Email</span>
          <a class="term-link" href="${escapeHtml(safeHref('mailto:divyanshu.25bce11365@vitbhopal.ac.in', { allowMailto: true }))}">divyanshu.25bce11365@vitbhopal.ac.in</a>
        </div>
      </div>
    `;
  }

  function renderHistory(limit = null) {
    if (history.length === 0) {
      return `<div class="c-muted">No commands in history yet.</div>`;
    }
    const start = limit !== null && limit >= 0
      ? Math.max(0, history.length - limit)
      : 0;
    const rows = history.slice(start).map((cmd, idx) => `
      <div class="history-row">
        <span class="history-num">${start + idx + 1}</span>
        <span>${escapeHtml(cmd)}</span>
      </div>
    `).join('');
    return `<div class="history-list">${rows}</div>`;
  }

  function renderManDivyanshu() {
    return `
      <article class="man-page" aria-label="Manual page for divyanshu">
        <div class="man-bar">
          <span>DIVYANSHU(1)</span>
          <span>User Manual</span>
          <span>DIVYANSHU(1)</span>
        </div>
        <div class="man-section">
          <div class="man-heading">NAME</div>
          <div class="man-body"><strong>divyanshu</strong> — 2nd-year CSE student &amp; terminal tinkerer</div>
        </div>
        <div class="man-section">
          <div class="man-heading">SYNOPSIS</div>
          <div class="man-body"><strong>divyanshu</strong> [--shell zsh] [--editor nvim] [--os linux-mint-27-adrien]</div>
        </div>
        <div class="man-section">
          <div class="man-heading">DESCRIPTION</div>
          <div class="man-body">
            Student at VIT Bhopal who lives in the terminal—customising Zsh workflows, tuning Neovim, and swapping legacy CLI utilities for faster modern tools like <strong>fzf</strong>, <strong>fd</strong>, <strong>rg</strong>, <strong>bat</strong>, <strong>eza</strong>, <strong>zoxide</strong>, <strong>yazi</strong>, and <strong>lazygit</strong>.
          </div>
        </div>
        <div class="man-section">
          <div class="man-heading">SEE ALSO</div>
          <div class="man-body">
            <div class="help-cli-cmds">
              ${cliLink('whoami', 'whoami', '', { 'nav-action': 'about' })}
              ${cliLink('ls projects/', 'ls projects/', '', { 'nav-action': 'projects' })}
              ${cliLink('cat ~/.zshrc', 'cat ~/.zshrc', '', { 'nav-action': 'zshrc' })}
              ${cliLink('cat contact.txt', 'cat contact.txt', '', { 'nav-action': 'contact' })}
            </div>
          </div>
        </div>
        <div class="man-bar man-bar-footer">
          <span>VIT Bhopal</span>
          <span>December 2026</span>
          <span>DIVYANSHU(1)</span>
        </div>
      </article>
    `;
  }

  function formatLinuxDate(d) {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const pad = (n) => String(n).padStart(2, '0');
    let tz = '';
    try {
      const parts = new Intl.DateTimeFormat(undefined, { timeZoneName: 'short' }).formatToParts(d);
      const tzPart = parts.find((p) => p.type === 'timeZoneName');
      if (tzPart && tzPart.value) tz = tzPart.value;
    } catch {
      tz = '';
    }
    if (!tz) {
      const tzMatch = d.toTimeString().match(/\(([^)]+)\)/);
      tz = tzMatch && tzMatch[1]
        ? tzMatch[1].split(' ').map((w) => w[0]).join('').toUpperCase()
        : 'LOCAL';
    }
    return `${days[d.getDay()]} ${months[d.getMonth()]} ${String(d.getDate()).padStart(2, ' ')} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${tz} ${d.getFullYear()}`;
  }

  function renderUptime() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const elapsedSec = Math.max(0, Math.floor((Date.now() - sessionStart) / 1000));
    const hours = Math.floor(elapsedSec / 3600);
    const mins = Math.floor((elapsedSec % 3600) / 60);
    const secs = elapsedSec % 60;
    const upStr = hours > 0
      ? `${hours}:${pad(mins)}`
      : mins > 0
        ? `${mins} min`
        : `${secs} sec`;
    const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    return `<div class="pre-line"> ${timeStr} up ${upStr},  1 user,  load average: 0.08, 0.05, 0.01</div>`;
  }

  function renderThemePicker(message = '', { isError = false } = {}) {
    const buttons = THEMES.map((t, idx) => `
      <button
        type="button"
        class="theme-option${idx === currentThemeIndex ? ' is-active' : ''}"
        data-theme-id="${escapeHtml(t.id)}"
      >
        <span class="theme-swatch-dot"></span>
        <span>${escapeHtml(t.label)}</span>
        <span class="theme-mode-tag">${escapeHtml(t.mode)}</span>
      </button>
    `).join('');

    const msgClass = isError ? 'msg-error' : 'c-green';
    return `
      <div class="info-panel">
        <div class="section-label">Color Themes (dark &amp; light)</div>
        ${message ? `<div class="${msgClass} theme-option-msg">${escapeHtml(message)}</div>` : ''}
        <div class="theme-picker">${buttons}</div>
      </div>
    `;
  }

  // ------------------------------------------------------------
  // Virtual Filesystem Tree (Single Source of Truth)
  // ------------------------------------------------------------
  const VFS = Object.assign(Object.create(null), {
    '/': { type: 'dir', perms: 'drwxr-xr-x', size: '4.0K', protected: true, children: ['home'] },
    '/home': { type: 'dir', perms: 'drwxr-xr-x', size: '4.0K', protected: true, children: ['divyanshu'] },
    [HOME_ABS]: {
      type: 'dir',
      perms: 'drwxr-xr-x',
      size: '4.0K',
      children: ['.config', '.zshrc', 'logs.txt', 'roadmap.md', 'portfolio']
    },
    [`${HOME_ABS}/.config`]: {
      type: 'dir',
      perms: 'drwxr-xr-x',
      size: '4.0K',
      children: ['setup.conf']
    },
    [`${HOME_ABS}/.config/setup.conf`]: {
      type: 'file',
      perms: '-rw-r--r--',
      size: '512B',
      nav: 'setup',
      render: renderConfig
    },
    [`${HOME_ABS}/.zshrc`]: {
      type: 'file',
      perms: '-rw-r--r--',
      size: '1.2K',
      nav: 'zshrc',
      render: renderZshrc
    },
    [`${HOME_ABS}/logs.txt`]: {
      type: 'file',
      perms: '-rw-r--r--',
      size: '1.1K',
      nav: 'logs',
      render: renderLogs
    },
    [`${HOME_ABS}/roadmap.md`]: {
      type: 'file',
      perms: '-rw-r--r--',
      size: '240B',
      nav: 'roadmap',
      render: renderRoadmap
    },
    [PORTFOLIO_ABS]: {
      type: 'dir',
      perms: 'drwxr-xr-x',
      size: '4.0K',
      children: ['projects', 'skills.txt', 'logs.txt', 'roadmap.md', 'contact.txt']
    },
    [`${PORTFOLIO_ABS}/skills.txt`]: {
      type: 'file',
      perms: '-rw-r--r--',
      size: '380B',
      nav: 'skills',
      render: renderSkills
    },
    [`${PORTFOLIO_ABS}/logs.txt`]: {
      type: 'file',
      perms: '-rw-r--r--',
      size: '1.1K',
      nav: 'logs',
      render: renderLogs
    },
    [`${PORTFOLIO_ABS}/roadmap.md`]: {
      type: 'file',
      perms: '-rw-r--r--',
      size: '240B',
      nav: 'roadmap',
      render: renderRoadmap
    },
    [`${PORTFOLIO_ABS}/contact.txt`]: {
      type: 'file',
      perms: '-rw-r--r--',
      size: '210B',
      nav: 'contact',
      render: renderContact
    },
    [PROJECTS_ABS]: {
      type: 'dir',
      perms: 'drwxr-xr-x',
      size: '4.0K',
      nav: 'projects',
      children: PROJECTS.map((p) => p.name)
    }
  });

  PROJECTS.forEach((p) => {
    const dirPath = `${PROJECTS_ABS}/${p.name}`;
    VFS[dirPath] = {
      type: 'dir',
      perms: 'drwxr-xr-x',
      size: '4.0K',
      nav: 'projects',
      children: ['README.md']
    };
    VFS[`${dirPath}/README.md`] = {
      type: 'file',
      perms: '-rw-r--r--',
      size: '320B',
      nav: 'projects',
      render: () => renderProjectCard(p)
    };
  });

  function resolveNavCommand(navKey, cwd = cwdAbs) {
    switch (navKey) {
      case 'about':
        return 'whoami';
      case 'projects':
        if (cwd === PROJECTS_ABS) return 'ls';
        if (cwd === PORTFOLIO_ABS) return 'ls projects/';
        return 'ls ~/portfolio/projects/';
      case 'setup':
        return `cat ${formatPathForCwd(`${HOME_ABS}/.config/setup.conf`, cwd)}`;
      case 'zshrc':
        return `cat ${formatPathForCwd(`${HOME_ABS}/.zshrc`, cwd)}`;
      case 'skills':
        return `cat ${formatPathForCwd(`${PORTFOLIO_ABS}/skills.txt`, cwd)}`;
      case 'logs':
        return hasOwn(VFS, `${cwd}/logs.txt`) ? 'cat logs.txt' : 'cat ~/logs.txt';
      case 'roadmap':
        return hasOwn(VFS, `${cwd}/roadmap.md`) ? 'cat roadmap.md' : 'cat ~/roadmap.md';
      case 'contact':
        return `cat ${formatPathForCwd(`${PORTFOLIO_ABS}/contact.txt`, cwd)}`;
      case 'clear':
        return 'clear';
      default:
        return null;
    }
  }

  function renderDirEntries(dirAbs, { showAll = false, long = false } = {}) {
    const node = VFS[dirAbs];
    if (!node || node.type !== 'dir') return '';

    const entries = [];
    if (showAll) {
      entries.push({
        name: '.',
        abs: dirAbs,
        verb: 'ls',
        perms: 'drwxr-xr-x',
        size: '4.0K',
        kind: 'dir',
        hidden: true
      });
      entries.push({
        name: '..',
        abs: parentDir(dirAbs),
        verb: 'cd',
        perms: 'drwxr-xr-x',
        size: '4.0K',
        kind: 'dir',
        hidden: true
      });
    }

    for (const childName of node.children) {
      const childAbs = dirAbs === '/' ? `/${childName}` : `${dirAbs}/${childName}`;
      const childNode = VFS[childAbs];
      if (!childNode) continue;
      const hidden = childName.startsWith('.');
      if (!showAll && hidden) continue;
      const isDir = childNode.type === 'dir';
      entries.push({
        name: isDir ? `${childName}/` : childName,
        abs: childAbs,
        verb: isDir ? 'cd' : 'cat',
        perms: childNode.perms,
        size: childNode.size,
        kind: childNode.type,
        hidden
      });
    }

    if (entries.length === 0) return '';

    const buildEntryLink = (e) => {
      const cls = e.hidden ? 'is-hidden' : e.kind === 'dir' ? 'is-dir' : 'is-file';
      const targetStr = e.name === '.'
        ? '.'
        : e.name === '..'
          ? '..'
          : formatPathForCwd(e.abs, cwdAbs, { isDir: e.kind === 'dir' });
      const cmd = e.verb === 'ls' ? 'ls' : `${e.verb} ${targetStr}`;
      return cliLink(cmd, e.name, cls, {
        'vfs-verb': e.verb,
        'vfs-target': e.abs
      });
    };

    if (long) {
      const rows = entries.map((e) => `
        <div class="ls-long-row">
          <span class="ls-meta">${escapeHtml(e.perms)}</span>
          <span class="ls-meta ls-owner">divyanshu</span>
          <span class="ls-meta">${escapeHtml(e.size)}</span>
          <span>${buildEntryLink(e)}</span>
        </div>
      `).join('');
      return `<div class="ls-long">${rows}</div>`;
    }

    return `<div class="ls-row">${entries.map(buildEntryLink).join('')}</div>`;
  }

  // ------------------------------------------------------------
  // Shell Lexer & Operator Parser
  // ------------------------------------------------------------
  function findHtmlTagEnd(input, ltIndex, maxGtIndex) {
    // Only treat as an HTML/XML tag if '<' is immediately followed by a letter, '!', or '/'
    if (ltIndex >= maxGtIndex) return -1;
    const next = input[ltIndex + 1];
    if (!next || !/[a-zA-Z!/]/.test(next)) return -1;
    let quote = null;
    for (let i = ltIndex + 1; i <= maxGtIndex; i++) {
      const ch = input[i];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '<') {
        return -1;
      } else if (ch === '>') {
        return i;
      }
    }
    return -1;
  }

  function parseShellLine(rawInput) {
    const trimmed = String(rawInput ?? '').trim();
    if (!trimmed) return { segments: [], error: null, unsupported: null };

    // Pre-scan for HTML tag closing '>' indices outside quotes so
    // `echo <script>alert(1)</script>` and `echo <b>test</b>` stay literal text
    const literalGtIndices = new Set();
    const lastGtIndex = trimmed.lastIndexOf('>');
    if (lastGtIndex !== -1) {
      let scanQuote = null;
      for (let i = 0; i < lastGtIndex; i++) {
        const ch = trimmed[i];
        if (scanQuote) {
          if (scanQuote === '"' && ch === '\\' && i + 1 < trimmed.length) {
            i += 1;
          } else if (ch === scanQuote) {
            scanQuote = null;
          }
          continue;
        }
        if (ch === '\\' && i + 1 < trimmed.length) {
          i += 1;
          continue;
        }
        if (ch === '"' || ch === "'") {
          scanQuote = ch;
          continue;
        }
        if (ch === '<') {
          const gtIdx = findHtmlTagEnd(trimmed, i, lastGtIndex);
          if (gtIdx !== -1) {
            literalGtIndices.add(gtIdx);
          }
        }
      }
    }

    const segments = [];
    let tokens = [];
    let current = null; // { value: string, quote: 'none' | 'single' | 'double', parts: Array<{text, expand}> }
    let inQuote = null;

    function startToken() {
      if (!current) {
        current = { value: '', parts: [] };
      }
    }

    function pushPart(text, expand) {
      startToken();
      current.value += text;
      const last = current.parts[current.parts.length - 1];
      if (last && last.expand === expand) {
        last.text += text;
      } else {
        current.parts.push({ text, expand });
      }
    }

    function flushToken() {
      if (current !== null) {
        tokens.push(current);
        current = null;
      }
    }

    function flushSegment(op) {
      flushToken();
      if (tokens.length === 0) {
        if (op === '&&') {
          return `zsh: parse error near '&&'`;
        }
        return null;
      }
      segments.push({ tokens, op });
      tokens = [];
      return null;
    }

    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i];

      if (inQuote === "'") {
        if (ch === "'") {
          inQuote = null;
        } else {
          pushPart(ch, false);
        }
        continue;
      }

      if (inQuote === '"') {
        if (ch === '\\' && i + 1 < trimmed.length) {
          const next = trimmed[i + 1];
          if (next === '"' || next === '\\' || next === '$' || next === '`') {
            pushPart(next, false);
            i += 1;
          } else {
            pushPart(ch, true);
          }
        } else if (ch === '"') {
          inQuote = null;
        } else {
          pushPart(ch, true);
        }
        continue;
      }

      // Unquoted context
      if (ch === '\\' && i + 1 < trimmed.length) {
        pushPart(trimmed[i + 1], false);
        i += 1;
        continue;
      }

      if (ch === "'" || ch === '"') {
        startToken();
        inQuote = ch;
        continue;
      }

      if (/\s/.test(ch)) {
        flushToken();
        continue;
      }

      if (ch === ';') {
        const err = flushSegment(';');
        if (err) return { segments: [], error: err, unsupported: null };
        continue;
      }

      if (ch === '&' && trimmed[i + 1] === '&') {
        const err = flushSegment('&&');
        if (err) return { segments: [], error: err, unsupported: null };
        i += 1;
        continue;
      }

      if (ch === '|') {
        const op = trimmed[i + 1] === '|' ? '||' : '|';
        return { segments: [], error: null, unsupported: op };
      }

      if (ch === '>' && !literalGtIndices.has(i)) {
        const op = trimmed[i + 1] === '>' ? '>>' : '>';
        return { segments: [], error: null, unsupported: op };
      }

      pushPart(ch, true);
    }

    if (inQuote) {
      return { segments: [], error: `zsh: parse error: unmatched ${inQuote}`, unsupported: null };
    }

    flushToken();
    if (tokens.length > 0) {
      segments.push({ tokens, op: null });
    } else if (segments.length > 0 && segments[segments.length - 1].op === '&&') {
      return { segments: [], error: `zsh: parse error near '&&'`, unsupported: null };
    }

    return { segments, error: null, unsupported: null };
  }

  function expandEnvVars(str) {
    const vars = Object.assign(Object.create(null), {
      SHELL: '/usr/bin/zsh',
      USER: 'divyanshu',
      HOME: HOME_ABS,
      PWD: cwdAbs,
      OLDPWD: oldPwdAbs || cwdAbs
    });
    return str.replace(/\$(SHELL|USER|HOME|PWD|OLDPWD)\b/g, (_, name) => (hasOwn(vars, name) ? vars[name] : ''));
  }

  // ------------------------------------------------------------
  // Command Handlers (return { ok: boolean, html: string, clear?: boolean, nav?: string | null })
  // ------------------------------------------------------------
  function handleLs(args, cmdName) {
    let showAll = false;
    let long = cmdName === 'll';
    let endOfFlags = false;
    const targets = [];

    for (const token of args) {
      if (!endOfFlags && token === '--') {
        endOfFlags = true;
        continue;
      }
      if (!endOfFlags && token === '--all') {
        showAll = true;
        continue;
      }
      if (!endOfFlags && token === '--long') {
        long = true;
        continue;
      }
      if (!endOfFlags && token.startsWith('-') && token.length > 1) {
        for (const flag of token.slice(1)) {
          if (flag === 'a') showAll = true;
          else if (flag === 'l') long = true;
          else if (flag === 'h' || flag === 'F' || flag === '1') {
            // Accepted harmless formatting flags
          } else {
            return {
              ok: false,
              html: `<div class="msg-error">ls: invalid option -- '<span class="err-cmd">${escapeHtml(flag)}</span>'</div>`
            };
          }
        }
      } else {
        targets.push(token);
      }
    }

    function renderSingleTarget(resolved, rawLabel) {
      if (!isWithinHome(resolved)) {
        if (VFS[resolved]) {
          return {
            ok: false,
            html: `<div class="msg-error">ls: cannot open directory '<span class="err-cmd">${escapeHtml(rawLabel)}</span>': Permission denied</div>`
          };
        }
        return {
          ok: false,
          html: `<div class="msg-error">ls: cannot access '<span class="err-cmd">${escapeHtml(rawLabel)}</span>': No such file or directory</div>`
        };
      }

      const node = VFS[resolved];
      if (!node) {
        return {
          ok: false,
          html: `<div class="msg-error">ls: cannot access '<span class="err-cmd">${escapeHtml(rawLabel)}</span>': No such file or directory</div>`
        };
      }

      if (resolved === PROJECTS_ABS) {
        return {
          ok: true,
          nav: 'projects',
          html: renderProjects({ showAll })
        };
      }

      if (node.type === 'dir') {
        return {
          ok: true,
          nav: node.nav || undefined,
          html: renderDirEntries(resolved, { showAll, long })
        };
      }

      // Single file target
      const fileLabel = baseNameOf(resolved);
      const targetStr = formatPathForCwd(resolved, cwdAbs);
      const link = cliLink(`cat ${targetStr}`, fileLabel, 'is-file', {
        'vfs-verb': 'cat',
        'vfs-target': resolved
      });

      if (long) {
        return {
          ok: true,
          html: `<div class="ls-long"><div class="ls-long-row">
            <span class="ls-meta">${escapeHtml(node.perms)}</span>
            <span class="ls-meta ls-owner">divyanshu</span>
            <span class="ls-meta">${escapeHtml(node.size)}</span>
            <span>${link}</span>
          </div></div>`
        };
      }
      return { ok: true, html: `<div class="ls-row">${link}</div>` };
    }

    if (targets.length === 0) {
      return renderSingleTarget(cwdAbs, '.');
    }

    if (targets.length === 1) {
      const resolved = resolvePath(targets[0]);
      return renderSingleTarget(resolved, targets[0]);
    }

    let allOk = true;
    const chunks = targets.map((rawTarget) => {
      const resolved = resolvePath(rawTarget);
      const res = renderSingleTarget(resolved, rawTarget);
      if (!res.ok) {
        allOk = false;
        return res.html;
      }
      if (VFS[resolved] && VFS[resolved].type === 'dir') {
        return `<div class="c-muted ls-target-header">${escapeHtml(rawTarget)}:</div>${res.html}`;
      }
      return res.html;
    });

    return { ok: allOk, html: chunks.join('') };
  }

  function handleCat(args) {
    let endOfFlags = false;
    const targets = [];

    for (const token of args) {
      if (!endOfFlags && token === '--') {
        endOfFlags = true;
        continue;
      }
      if (!endOfFlags && token.startsWith('-') && token.length > 1) {
        // Gracefully ignore standard read-only display flags like -n, -b, -s, -A, -E, -T
        continue;
      }
      targets.push(token);
    }

    if (targets.length === 0) {
      return { ok: false, html: `<div class="msg-error">usage: cat &lt;file&gt;</div>` };
    }

    let allOk = true;
    let lastNav;
    const parts = [];

    for (const rawTarget of targets) {
      const resolved = resolvePath(rawTarget);
      const node = VFS[resolved];

      if (!isWithinHome(resolved)) {
        allOk = false;
        if (node) {
          parts.push(`<div class="msg-error">cat: <span class="err-cmd">${escapeHtml(rawTarget)}</span>: Permission denied</div>`);
        } else {
          parts.push(`<div class="msg-error">cat: <span class="err-cmd">${escapeHtml(rawTarget)}</span>: No such file or directory</div>`);
        }
        continue;
      }

      if (!node) {
        allOk = false;
        parts.push(`<div class="msg-error">cat: <span class="err-cmd">${escapeHtml(rawTarget)}</span>: No such file or directory</div>`);
        continue;
      }

      if (node.type === 'dir') {
        allOk = false;
        if (resolved === `${HOME_ABS}/.config`) {
          const confCmd = `cat ${formatPathForCwd(`${HOME_ABS}/.config/setup.conf`, cwdAbs)}`;
          const lsCmd = `ls ${formatPathForCwd(resolved, cwdAbs, { isDir: true })}`;
          parts.push(`<div class="msg-error">cat: <span class="err-cmd">${escapeHtml(rawTarget)}</span>: Is a directory<br/><span class="c-muted">Try</span> ${cliLink(confCmd, confCmd, '', { 'nav-action': 'setup' })} <span class="c-muted">or</span> ${cliLink(lsCmd, lsCmd, '', { 'vfs-verb': 'ls', 'vfs-target': resolved })}</div>`);
        } else {
          parts.push(`<div class="msg-error">cat: <span class="err-cmd">${escapeHtml(rawTarget)}</span>: Is a directory</div>`);
        }
        continue;
      }

      if (node.nav) lastNav = node.nav;
      parts.push(node.render());
    }

    return { ok: allOk, nav: lastNav, html: parts.join('<div class="cat-spacer"></div>') };
  }

  function handleCd(args, originAbs) {
    if (args.length > 1) {
      return { ok: false, html: `<div class="msg-error">cd: too many arguments</div>` };
    }

    if (args.length === 0 || args[0] === '~' || args[0] === '~/') {
      setCwd(HOME_ABS);
      return { ok: true, nav: null, html: '' };
    }

    const rawTarget = args[0];

    if (rawTarget === '-') {
      if (!oldPwdAbs) {
        return { ok: false, html: `<div class="msg-error">cd: OLDPWD not set</div>` };
      }
      const nextDir = oldPwdAbs;
      setCwd(nextDir);
      return { ok: true, nav: null, html: `<div class="c-muted">${escapeHtml(formatPromptDir(nextDir))}</div>` };
    }

    const resolved = resolvePath(rawTarget, originAbs);

    if (!isWithinHome(resolved)) {
      return {
        ok: false,
        html: `<div class="msg-error">cd: permission denied: <span class="err-cmd">${escapeHtml(rawTarget)}</span></div>`
      };
    }

    const node = VFS[resolved];
    if (!node) {
      return {
        ok: false,
        html: `<div class="msg-error">cd: no such file or directory: <span class="err-cmd">${escapeHtml(rawTarget)}</span></div>`
      };
    }

    if (node.type === 'file') {
      return {
        ok: false,
        html: `<div class="msg-error">cd: not a directory: <span class="err-cmd">${escapeHtml(rawTarget)}</span></div>`
      };
    }

    setCwd(resolved);
    return { ok: true, nav: null, html: '' };
  }

  function handleEcho(argTokens) {
    if (argTokens.length === 0) {
      return { ok: true, html: `<div class="echo-line">&nbsp;</div>` };
    }
    const rendered = argTokens
      .map((tok) => tok.parts.map((p) => (p.expand ? expandEnvVars(p.text) : p.text)).join(''))
      .join(' ');
    return { ok: true, html: `<div class="echo-line">${escapeHtml(rendered) || '&nbsp;'}</div>` };
  }

  function handleThemeCommand(args) {
    const rawArg = args.join(' ').trim();
    const arg = rawArg.toLowerCase();

    if (!arg || arg === 'list') {
      return {
        ok: true,
        html: renderThemePicker(`Active theme: ${THEMES[currentThemeIndex].label}`)
      };
    }

    const found = THEMES.find(
      (t) => t.id === arg || t.label.toLowerCase() === arg || t.aliases.includes(arg)
    );
    if (!found) {
      return {
        ok: false,
        html: renderThemePicker(`theme: unknown theme '${rawArg}'. Pick one below:`, { isError: true })
      };
    }

    const applied = applyTheme(found.id);
    return {
      ok: true,
      html: renderThemePicker(`Switched theme to ${applied.label}.`)
    };
  }

  function handleUname(args) {
    const showAll = args.includes('-a') || args.includes('--all');
    if (args.length === 0) {
      return { ok: true, html: `<div>Linux</div>` };
    }
    if (showAll) {
      return {
        ok: true,
        html: `<div class="pre-line">Linux divyanshu-hp 7.0.0-56-generic #56-Ubuntu SMP PREEMPT_DYNAMIC ${escapeHtml(formatLinuxDate(new Date()))} x86_64 GNU/Linux</div>`
      };
    }

    const flags = new Set();
    for (const arg of args) {
      if (arg.startsWith('-') && arg.length > 1) {
        if (arg === '--kernel-release') {
          flags.add('r');
        } else if (arg === '--kernel-name') {
          flags.add('s');
        } else if (arg === '--nodename') {
          flags.add('n');
        } else if (arg === '--machine') {
          flags.add('m');
        } else if (arg === '--operating-system') {
          flags.add('o');
        } else if (arg === '--kernel-version') {
          flags.add('v');
        } else if (arg.startsWith('--')) {
          return { ok: false, html: `<div class="msg-error">uname: unrecognized option '<span class="err-cmd">${escapeHtml(arg)}</span>'</div>` };
        } else {
          for (const ch of arg.slice(1)) {
            if (!'srnmova'.includes(ch)) {
              return { ok: false, html: `<div class="msg-error">uname: invalid option -- '<span class="err-cmd">${escapeHtml(ch)}</span>'</div>` };
            }
            flags.add(ch);
          }
        }
      }
    }

    if (flags.has('a')) {
      return {
        ok: true,
        html: `<div class="pre-line">Linux divyanshu-hp 7.0.0-56-generic #56-Ubuntu SMP PREEMPT_DYNAMIC ${escapeHtml(formatLinuxDate(new Date()))} x86_64 GNU/Linux</div>`
      };
    }

    const out = [];
    if (flags.has('s')) out.push('Linux');
    if (flags.has('n')) out.push('divyanshu-hp');
    if (flags.has('r')) out.push('7.0.0-56-generic');
    if (flags.has('v')) out.push(`#56-Ubuntu SMP PREEMPT_DYNAMIC ${formatLinuxDate(new Date())}`);
    if (flags.has('m')) out.push('x86_64');
    if (flags.has('o')) out.push('GNU/Linux');

    return { ok: true, html: `<div class="pre-line">${escapeHtml(out.join(' ') || 'Linux')}</div>` };
  }

  function handleHistory(args) {
    if (args.includes('-c') || args.includes('--clear')) {
      history.length = 0;
      historyIndex = 0;
      draftInput = '';
      return { ok: true, html: `<div class="c-muted">History cleared.</div>`, skipHistory: true };
    }
    if (args.length > 0 && /^\d+$/.test(args[0])) {
      return { ok: true, html: renderHistory(parseInt(args[0], 10)) };
    }
    return { ok: true, html: renderHistory() };
  }

  const READ_ONLY_CMDS = new Set(['touch', 'mkdir', 'rm', 'mv', 'cp', 'chmod', 'chown']);

  const SIMPLE_COMMANDS = Object.assign(Object.create(null), {
    help: { nav: null, run: renderHelp },
    whoami: { nav: 'about', run: renderWhoami },
    projects: { nav: 'projects', run: () => renderProjects() },
    setup: { nav: 'setup', run: renderConfig },
    zshrc: { nav: 'zshrc', run: renderZshrc },
    skills: { nav: 'skills', run: renderSkills },
    logs: { nav: 'logs', run: renderLogs },
    roadmap: { nav: 'roadmap', run: renderRoadmap },
    fastfetch: { nav: null, run: renderFastfetch },
    date: { nav: null, run: () => `<div class="pre-line">${escapeHtml(formatLinuxDate(new Date()))}</div>` },
    uptime: { nav: null, run: renderUptime },
    clear: { nav: 'clear', clear: true },
    cls: { nav: 'clear', clear: true },
    contact: {
      nav: null,
      ok: false,
      run: () => {
        const contactCmd = resolveNavCommand('contact', cwdAbs);
        return `<div class="msg-error">zsh: command not found: <span class="err-cmd">contact</span> <span class="c-muted">(did you mean</span> ${cliLink(contactCmd, contactCmd, '', { 'nav-action': 'contact' })}<span class="c-muted">?)</span></div>`;
      }
    },

    // Easter Eggs
    nvim: {
      nav: null,
      run: () => `<div class="msg-splash">Neovim opened. Type <span class="c-cyan">:q!</span> to escape... just kidding, type ${cliLink('help')} to keep exploring.</div>`
    },
    vim: {
      nav: null,
      run: () => `<div class="msg-splash">Neovim opened. Type <span class="c-cyan">:q!</span> to escape... just kidding, type ${cliLink('help')} to keep exploring.</div>`
    },
    nf: {
      nav: null,
      run: () => `<div class="msg-splash">Fuzzy-finding portfolio files with fzf + batcat preview... Found: everything you need under ${cliLink('help')}.</div>`
    },
    sweep: {
      nav: null,
      run: () => `<div class="msg-splash">Sweeping stray compiled binaries... <span class="c-green">0 executables deleted</span> (nice try).</div>`
    },
    xx: {
      nav: null,
      run: () => `<div class="msg-splash">Session closed... just kidding. Reload or type ${cliLink('help')} to stay.</div>`
    },
    exit: {
      nav: null,
      run: () => `<div class="msg-splash">Session closed... just kidding. Reload or type ${cliLink('help')} to stay.</div>`
    }
  });

  function runSingleSegment(tokens) {
    const cmd = (tokens[0]?.value || '').toLowerCase();
    const argTokens = tokens.slice(1);
    const args = argTokens.map((t) => t.value);
    const originAbs = cwdAbs;

    // Easter egg: sudo rm -rf / (any variation of flags & trailing slash/star)
    if (cmd === 'sudo' && args[0] === 'rm') {
      const hasRf = args.some((a) => a.startsWith('-') && (a.includes('r') || a.includes('R')))
        && args.some((a) => a.startsWith('-') && a.includes('f'));
      const targetsRoot = args.some((a) => a === '/' || a === '/*');
      if (hasRf && targetsRoot) {
        return {
          ok: false,
          html: `<div class="msg-splash"><span class="c-red c-bold">Permission denied:</span> nice try, not breaking my portfolio.</div>`
        };
      }
    }

    if (cmd === 'sudo') {
      if (args.length === 0) {
        return { ok: false, html: `<div class="msg-error">usage: sudo &lt;command&gt;</div>` };
      }
      return { ok: false, html: `<div class="msg-error">divyanshu is not in the sudoers file. This incident will be reported.</div>` };
    }

    if (READ_ONLY_CMDS.has(cmd)) {
      const target = args.find((a) => !a.startsWith('-'));
      if (!target) {
        return { ok: false, html: `<div class="msg-error">${escapeHtml(cmd)}: missing file operand</div>` };
      }
      return {
        ok: false,
        html: `<div class="msg-error">${escapeHtml(cmd)}: cannot modify '<span class="err-cmd">${escapeHtml(target)}</span>': Read-only file system</div>`
      };
    }

    if (cmd === 'history') return handleHistory(args);
    if (cmd === 'ls' || cmd === 'll') return handleLs(args, cmd);
    if (cmd === 'cat') return handleCat(args);
    if (cmd === 'cd') return handleCd(args, originAbs);
    if (cmd === 'pwd') return { ok: true, html: `<div>${escapeHtml(cwdAbs)}</div>` };
    if (cmd === 'uname') return handleUname(args);
    if (cmd === 'echo') return handleEcho(argTokens);
    if (cmd === 'theme') return handleThemeCommand(args);

    if (cmd === 'man') {
      if (args.length === 0) {
        return { ok: false, html: `<div class="msg-error">What manual page do you want? Try ${cliLink('man divyanshu')}.</div>` };
      }
      if (args[0].toLowerCase() === 'divyanshu') {
        return { ok: true, html: renderManDivyanshu() };
      }
      return { ok: false, html: `<div class="msg-error">No manual entry for <span class="err-cmd">${escapeHtml(args[0])}</span></div>` };
    }

    const simple = hasOwn(SIMPLE_COMMANDS, cmd) ? SIMPLE_COMMANDS[cmd] : null;
    if (simple) {
      if (simple.clear) {
        return { ok: true, clear: true, nav: null, html: '' };
      }
      return {
        ok: simple.ok !== false,
        nav: simple.nav,
        html: simple.run()
      };
    }

    return {
      ok: false,
      html: `<div class="msg-error">zsh: command not found: <span class="err-cmd">${escapeHtml(tokens[0]?.value || '')}</span>. Type ${cliLink('help')} to see available commands.</div>`
    };
  }

  function executeCommand(rawInput) {
    const rawStr = String(rawInput ?? '');
    const originDir = formatPromptDir(cwdAbs);

    if (rawStr.length > MAX_INPUT_LENGTH) {
      const preview = sanitizeTerminalInput(rawStr.slice(0, 120)).trim();
      appendBlock(
        `${preview}…`,
        `<div class="msg-error">zsh: input too long (max ${MAX_INPUT_LENGTH} characters).</div>`,
        { dir: originDir }
      );
      return;
    }

    const trimmed = sanitizeTerminalInput(rawStr).trim();

    if (!trimmed) {
      appendBlock('', '', { echo: true, dir: originDir });
      return;
    }

    const parsed = parseShellLine(trimmed);

    if (parsed.unsupported) {
      pushHistory(trimmed);
      appendBlock(
        trimmed,
        `<div class="msg-error">zsh: unsupported shell operator '<span class="err-cmd">${escapeHtml(parsed.unsupported)}</span>' — pipes and redirects are not supported in this interactive terminal.</div>`,
        { dir: originDir }
      );
      return;
    }

    if (parsed.error) {
      pushHistory(trimmed);
      appendBlock(trimmed, `<div class="msg-error">${escapeHtml(parsed.error)}</div>`, { dir: originDir });
      return;
    }

    const segments = parsed.segments;
    if (segments.length === 0) {
      appendBlock('', '', { echo: true, dir: originDir });
      return;
    }

    if (segments.length > MAX_COMMAND_SEGMENTS) {
      pushHistory(trimmed);
      appendBlock(
        trimmed,
        `<div class="msg-error">zsh: too many chained commands (max ${MAX_COMMAND_SEGMENTS}).</div>`,
        { dir: originDir }
      );
      return;
    }

    // Track history unless single segment is `history -c`
    const isHistoryClear = segments.length === 1
      && (segments[0].tokens[0]?.value || '').toLowerCase() === 'history'
      && (segments[0].tokens.slice(1).some((t) => t.value === '-c' || t.value === '--clear'));

    if (!isHistoryClear) {
      pushHistory(trimmed);
    }

    let cleared = false;
    let outputs = [];
    let lastNav;

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const res = runSingleSegment(seg.tokens);

      if (res.clear) {
        terminalOutput.innerHTML = '';
        outputs = [];
        cleared = true;
        setActiveNav(null);
      } else {
        if (res.html) outputs.push(res.html);
        if (res.nav !== undefined) lastNav = res.nav;
      }

      if (seg.op === '&&' && !res.ok) {
        break;
      }
    }

    if (lastNav !== undefined) {
      setActiveNav(lastNav);
    }

    if (cleared && outputs.length === 0) {
      scrollToBottom();
      return;
    }

    appendBlock(trimmed, outputs.join('<div class="cmd-spacer"></div>'), {
      echo: !cleared,
      dir: cleared ? formatPromptDir(cwdAbs) : originDir
    });
  }

  // ------------------------------------------------------------
  // Smart Bridge Typing Animation (for nav buttons & inline links)
  // ------------------------------------------------------------
  function cancelTyping() {
    if (typingTimer !== null) {
      clearTimeout(typingTimer);
      typingTimer = null;
    }
    activeAutoExec = false;
  }

  function runWithBridge(command) {
    cancelTyping();

    if (prefersReducedMotion) {
      commandInput.value = '';
      syncPromptDisplay();
      executeCommand(command);
      return;
    }

    activeAutoExec = true;
    commandInput.value = '';
    syncPromptDisplay();
    if (window.innerWidth >= 768) {
      commandInput.focus({ preventScroll: true });
    }
    scrollToBottom();

    let idx = 0;
    const stepDelay = command.length > 14 ? 15 : 22;

    function typeNext() {
      if (!activeAutoExec) return;
      idx += 1;
      commandInput.value = command.slice(0, idx);
      syncPromptDisplay({ markTyping: true });
      if (idx < command.length) {
        typingTimer = setTimeout(typeNext, stepDelay);
      } else {
        typingTimer = setTimeout(() => {
          if (!activeAutoExec) return;
          activeAutoExec = false;
          typingTimer = null;
          commandInput.value = '';
          syncPromptDisplay();
          executeCommand(command);
        }, 100);
      }
    }

    typeNext();
  }

  // ------------------------------------------------------------
  // CWD-Aware Autocomplete (Commands, Themes, Man, VFS Paths)
  // ------------------------------------------------------------
  const COMMAND_NAMES = [
    'help', 'whoami', 'ls', 'll', 'cd', 'cat', 'pwd', 'uname', 'history',
    'man', 'date', 'uptime', 'echo', 'fastfetch', 'theme', 'clear', 'cls',
    'projects', 'setup', 'zshrc', 'skills', 'logs', 'roadmap', 'contact',
    'nvim', 'vim', 'nf', 'sweep', 'exit', 'xx', 'sudo',
    'touch', 'mkdir', 'rm', 'mv', 'cp', 'chmod', 'chown'
  ];

  const PATH_COMMANDS = new Set([
    'cd', 'ls', 'll', 'cat', 'nvim', 'vim', 'touch', 'mkdir', 'rm', 'mv', 'cp', 'chmod', 'chown'
  ]);

  function getCompletions(rawValue) {
    const val = String(rawValue ?? '');
    if (!val) return { prefix: '', matches: [], display: [] };

    // Only complete within the segment after the last `;` or `&&` (linear scan, no ReDoS)
    let splitEnd = 0;
    for (let i = 0; i < val.length; i++) {
      if (val[i] === ';') {
        splitEnd = i + 1;
      } else if (val[i] === '&' && val[i + 1] === '&') {
        splitEnd = i + 2;
        i += 1;
      }
    }
    while (splitEnd < val.length && /\s/.test(val[splitEnd])) {
      splitEnd += 1;
    }
    const chainPrefix = val.slice(0, splitEnd);
    const active = val.slice(splitEnd);

    // Leading spaces without command
    if (/^\s*$/.test(active)) {
      return { prefix: chainPrefix, matches: [], display: [] };
    }

    const firstSpaceIdx = active.search(/\s/);
    if (firstSpaceIdx === -1) {
      // Completing command name
      const lower = active.toLowerCase();
      const matches = COMMAND_NAMES
        .filter((c) => c.startsWith(lower))
        .map((c) => `${chainPrefix}${c}`);
      return {
        prefix: chainPrefix,
        matches,
        display: matches.map((m) => m.slice(chainPrefix.length))
      };
    }

    // Completing an argument
    const cmdName = active.slice(0, firstSpaceIdx).trim().toLowerCase();
    const afterCmd = active.slice(firstSpaceIdx);
    let lastSpaceIdx = -1;
    for (let i = afterCmd.length - 1; i >= 0; i--) {
      if (/\s/.test(afterCmd[i])) {
        lastSpaceIdx = i;
        break;
      }
    }
    if (lastSpaceIdx === -1) return { prefix: '', matches: [], display: [] };

    const beforeArg = `${chainPrefix}${active.slice(0, firstSpaceIdx)}${afterCmd.slice(0, lastSpaceIdx + 1)}`;
    const partial = afterCmd.slice(lastSpaceIdx + 1);

    if (cmdName === 'theme') {
      const options = ['list', ...THEMES.map((t) => t.id), 'latte', 'mocha'];
      const unique = Array.from(new Set(options));
      const lower = partial.toLowerCase();
      const matched = unique.filter((o) => o.toLowerCase().startsWith(lower));
      return {
        prefix: beforeArg,
        matches: matched.map((o) => `${beforeArg}${o}`),
        display: matched
      };
    }

    if (cmdName === 'man') {
      const matched = ['divyanshu'].filter((m) => m.startsWith(partial.toLowerCase()));
      return {
        prefix: beforeArg,
        matches: matched.map((m) => `${beforeArg}${m}`),
        display: matched
      };
    }

    if (!PATH_COMMANDS.has(cmdName)) {
      return { prefix: '', matches: [], display: [] };
    }

    // Don't path-complete option flags
    if (partial.startsWith('-') && partial !== '-') {
      return { prefix: '', matches: [], display: [] };
    }

    const dirsOnly = cmdName === 'cd';
    const slashIdx = partial.lastIndexOf('/');
    const dirPart = slashIdx === -1 ? '' : partial.slice(0, slashIdx + 1);
    const basePart = slashIdx === -1 ? partial : partial.slice(slashIdx + 1);

    // Special case: `cd ~`
    if (dirsOnly && partial === '~') {
      return {
        prefix: beforeArg,
        matches: [`${beforeArg}~/`],
        display: ['~/']
      };
    }

    const dirAbs = dirPart ? resolvePath(dirPart, cwdAbs) : cwdAbs;
    if (!isWithinHome(dirAbs)) {
      return { prefix: '', matches: [], display: [] };
    }

    const node = VFS[dirAbs];
    if (!node || node.type !== 'dir') {
      return { prefix: '', matches: [], display: [] };
    }

    const includeHidden = basePart.startsWith('.');
    const baseLower = basePart.toLowerCase();

    const candidates = node.children
      .filter((name) => includeHidden || !name.startsWith('.'))
      .map((name) => {
        const childAbs = dirAbs === '/' ? `/${name}` : `${dirAbs}/${name}`;
        const childNode = VFS[childAbs];
        if (!childNode) return null;
        if (dirsOnly && childNode.type !== 'dir') return null;
        return childNode.type === 'dir' ? `${name}/` : name;
      })
      .filter(Boolean);

    const exactCase = candidates.filter((c) => c.startsWith(basePart));
    const filtered = exactCase.length > 0
      ? exactCase
      : candidates.filter((c) => c.toLowerCase().startsWith(baseLower));

    return {
      prefix: `${beforeArg}${dirPart}`,
      matches: filtered.map((name) => `${beforeArg}${dirPart}${name}`),
      display: filtered
    };
  }

  function getSuggestion(value) {
    if (!value) return '';
    const { matches } = getCompletions(value);
    const first = matches.find((m) => m.length > value.length);
    return first || '';
  }

  function longestCommonPrefix(list) {
    if (list.length === 0) return '';
    let prefix = list[0];
    for (let i = 1; i < list.length; i++) {
      while (!list[i].toLowerCase().startsWith(prefix.toLowerCase())) {
        prefix = prefix.slice(0, -1);
        if (!prefix) return '';
      }
    }
    return prefix;
  }

  function syncPromptDisplay({ markTyping = false } = {}) {
    const val = commandInput.value;
    const caretPos = typeof commandInput.selectionStart === 'number'
      ? commandInput.selectionStart
      : val.length;

    mirrorBefore.textContent = val.slice(0, caretPos);
    mirrorAfter.textContent = val.slice(caretPos);

    const suggestion = getSuggestion(val);
    const ghostText = suggestion && caretPos === val.length
      ? suggestion.slice(val.length)
      : '';
    ghostSuffix.textContent = ghostText;
    blockCursor.classList.toggle('has-char', caretPos < val.length || ghostText.length > 0);

    if (markTyping) {
      inputWrapper.classList.add('is-typing');
      clearTimeout(typingFlagTimer);
      typingFlagTimer = setTimeout(() => {
        inputWrapper.classList.remove('is-typing');
      }, 450);
    }
  }

  function acceptSuggestion() {
    const val = commandInput.value;
    const suggestion = getSuggestion(val);
    if (!suggestion) return false;
    commandInput.value = suggestion;
    const end = suggestion.length;
    commandInput.setSelectionRange(end, end);
    syncPromptDisplay({ markTyping: true });
    return true;
  }

  // ------------------------------------------------------------
  // Event Listeners
  // ------------------------------------------------------------
  promptForm.addEventListener('submit', (e) => {
    e.preventDefault();
    cancelTyping();
    const val = commandInput.value;
    commandInput.value = '';
    syncPromptDisplay();
    executeCommand(val);
  });

  commandInput.addEventListener('paste', (e) => {
    const pastedRaw = e.clipboardData ? e.clipboardData.getData('text/plain') : null;
    if (pastedRaw === null) return;
    e.preventDefault();
    cancelTyping();

    const current = commandInput.value;
    const start = typeof commandInput.selectionStart === 'number'
      ? commandInput.selectionStart
      : current.length;
    const end = typeof commandInput.selectionEnd === 'number'
      ? commandInput.selectionEnd
      : start;

    const before = sanitizeTerminalInput(current.slice(0, start));
    const after = sanitizeTerminalInput(current.slice(end));
    const remaining = Math.max(0, MAX_INPUT_LENGTH - (before.length + after.length));
    // Cap pre-sanitisation slice so huge pastes (e.g. 100 KB+) never stall the tab
    const cleanedPaste = sanitizeTerminalInput(pastedRaw.slice(0, MAX_INPUT_LENGTH * 4)).slice(0, remaining);

    const nextValue = `${before}${cleanedPaste}${after}`.slice(0, MAX_INPUT_LENGTH);
    const nextCaret = Math.min(before.length + cleanedPaste.length, nextValue.length);
    commandInput.value = nextValue;
    commandInput.setSelectionRange(nextCaret, nextCaret);
    syncPromptDisplay({ markTyping: true });
  });

  commandInput.addEventListener('input', () => {
    cancelTyping();
    const raw = commandInput.value;
    const cleaned = sanitizeTerminalInput(raw).slice(0, MAX_INPUT_LENGTH);
    if (cleaned !== raw) {
      const caret = typeof commandInput.selectionStart === 'number'
        ? commandInput.selectionStart
        : raw.length;
      const nextPos = Math.min(sanitizeTerminalInput(raw.slice(0, caret)).length, cleaned.length);
      commandInput.value = cleaned;
      commandInput.setSelectionRange(nextPos, nextPos);
    }
    syncPromptDisplay({ markTyping: true });
  });

  commandInput.addEventListener('focus', () => {
    inputWrapper.classList.add('is-focused');
    syncPromptDisplay();
  });

  commandInput.addEventListener('blur', () => {
    inputWrapper.classList.remove('is-focused', 'is-typing');
  });

  ['click', 'select', 'keyup'].forEach((evt) => {
    commandInput.addEventListener(evt, () => {
      syncPromptDisplay();
    });
  });

  commandInput.addEventListener('keydown', (e) => {
    // Tab autocomplete (commands & CWD-aware paths)
    if (e.key === 'Tab') {
      e.preventDefault();
      cancelTyping();
      const val = commandInput.value;
      if (!val.trim()) {
        const publicList = [
          { label: 'whoami', nav: 'about' },
          { label: 'ls projects/', nav: 'projects' },
          { label: 'cat ~/.config/setup.conf', nav: 'setup' },
          { label: 'cat ~/.zshrc', nav: 'zshrc' },
          { label: 'cat skills.txt', nav: 'skills' },
          { label: 'cat ~/logs.txt', nav: 'logs' },
          { label: 'cat ~/roadmap.md', nav: 'roadmap' },
          { label: 'cat contact.txt', nav: 'contact' },
          { label: 'fastfetch' },
          { label: 'theme' },
          { label: 'clear', nav: 'clear' }
        ];
        appendBlock(
          '',
          `<div class="autocomplete-list">${publicList.map((item) => cliLink(item.label, item.label, '', item.nav ? { 'nav-action': item.nav } : {})).join('')}</div>`,
          { echo: false }
        );
        return;
      }

      const { matches, display } = getCompletions(val);
      if (matches.length === 1) {
        commandInput.value = matches[0];
        const end = matches[0].length;
        commandInput.setSelectionRange(end, end);
        syncPromptDisplay({ markTyping: true });
      } else if (matches.length > 1) {
        const lcp = longestCommonPrefix(matches);
        if (lcp.length > val.length) {
          commandInput.value = lcp;
          const end = lcp.length;
          commandInput.setSelectionRange(end, end);
          syncPromptDisplay({ markTyping: true });
        } else {
          appendBlock(
            val,
            `<div class="autocomplete-list">${display.map((d, i) => cliLink(matches[i], d)).join('')}</div>`
          );
        }
      }
      return;
    }

    // Right Arrow: accept inline ghost suggestion when caret is at end
    if (e.key === 'ArrowRight') {
      const val = commandInput.value;
      const atEnd = commandInput.selectionStart === val.length && commandInput.selectionEnd === val.length;
      if (atEnd && acceptSuggestion()) {
        e.preventDefault();
      } else {
        requestAnimationFrame(() => syncPromptDisplay({ markTyping: true }));
      }
      return;
    }

    if (e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
      requestAnimationFrame(() => syncPromptDisplay({ markTyping: true }));
      return;
    }

    // ArrowUp: previous history (preserving draft)
    if (e.key === 'ArrowUp') {
      if (history.length === 0) return;
      e.preventDefault();
      cancelTyping();
      if (historyIndex === history.length) {
        draftInput = commandInput.value;
      }
      if (historyIndex > 0) {
        historyIndex -= 1;
        commandInput.value = history[historyIndex];
        requestAnimationFrame(() => {
          const end = commandInput.value.length;
          commandInput.setSelectionRange(end, end);
          syncPromptDisplay({ markTyping: true });
        });
      }
      return;
    }

    // ArrowDown: next history (restoring draft)
    if (e.key === 'ArrowDown') {
      if (history.length === 0) return;
      e.preventDefault();
      cancelTyping();
      if (historyIndex < history.length - 1) {
        historyIndex += 1;
        commandInput.value = history[historyIndex];
      } else {
        historyIndex = history.length;
        commandInput.value = draftInput;
      }
      requestAnimationFrame(() => {
        const end = commandInput.value.length;
        commandInput.setSelectionRange(end, end);
        syncPromptDisplay({ markTyping: true });
      });
      return;
    }

    // Ctrl+L: clear terminal without losing cwd or history
    if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      cancelTyping();
      terminalOutput.innerHTML = '';
      setActiveNav(null);
      syncPromptDisplay();
      return;
    }

    // Ctrl+U: clear current input line
    if (e.ctrlKey && e.key.toLowerCase() === 'u') {
      e.preventDefault();
      cancelTyping();
      commandInput.value = '';
      draftInput = '';
      historyIndex = history.length;
      syncPromptDisplay();
      return;
    }

    // Ctrl+C: cancel current line (preserve copy when text is selected)
    if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      const sel = window.getSelection();
      if (sel && sel.toString().length > 0) return;
      e.preventDefault();
      cancelTyping();
      const partial = commandInput.value;
      commandInput.value = '';
      draftInput = '';
      historyIndex = history.length;
      syncPromptDisplay();
      appendBlock(`${partial}^C`, '');
    }
  });

  // Safe focus: clicking terminal focuses input only when no text is selected
  terminalBody.addEventListener('click', (e) => {
    const clickedInteractive = e.target.closest('a, button, .cmd-chip, .cli-link');
    if (clickedInteractive) return;
    const sel = window.getSelection();
    if (sel && sel.toString().length > 0) return;
    commandInput.focus({ preventScroll: true });
  });

  // Delegated clicks for inline commands and theme picker buttons (always CWD-aware)
  terminalOutput.addEventListener('click', (e) => {
    const themeBtn = e.target.closest('[data-theme-id]');
    if (themeBtn) {
      const id = themeBtn.getAttribute('data-theme-id');
      const applied = applyTheme(id);
      if (applied) {
        appendBlock(`theme ${applied.id}`, renderThemePicker(`Switched theme to ${applied.label}.`));
      }
      return;
    }

    const chip = e.target.closest('[data-command]');
    if (!chip) return;

    const navAction = chip.getAttribute('data-nav-action');
    if (navAction) {
      const resolvedCmd = resolveNavCommand(navAction, cwdAbs);
      if (resolvedCmd) {
        runWithBridge(resolvedCmd);
        return;
      }
    }

    const vfsVerb = chip.getAttribute('data-vfs-verb');
    const vfsTarget = chip.getAttribute('data-vfs-target');
    if (vfsVerb && vfsTarget) {
      const isDir = VFS[vfsTarget]?.type === 'dir';
      if (vfsVerb === 'ls' && vfsTarget === cwdAbs) {
        runWithBridge('ls');
      } else {
        const pathArg = formatPathForCwd(vfsTarget, cwdAbs, { isDir });
        runWithBridge(`${vfsVerb} ${pathArg}`);
      }
      return;
    }

    const cmd = chip.getAttribute('data-command');
    if (cmd) runWithBridge(cmd);
  });

  // Top navigation buttons (always CWD-aware Smart Bridge)
  navButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const navKey = btn.getAttribute('data-nav');
      const cmd = resolveNavCommand(navKey, cwdAbs) || btn.getAttribute('data-command');
      if (cmd) runWithBridge(cmd);
    });
  });

  // Theme switcher pill in titlebar
  if (themeCycleBtn) {
    themeCycleBtn.addEventListener('click', () => {
      cycleTheme();
      if (window.innerWidth >= 768) {
        commandInput.focus({ preventScroll: true });
      }
    });
  }

  // Interactive top-bar close button
  if (closeEggBtn) {
    closeEggBtn.addEventListener('click', () => {
      appendBlock(
        'exit',
        `<div class="msg-splash">Nice try—this session is immortal. Type ${cliLink('xx')} if you really want to leave.</div>`
      );
      if (window.innerWidth >= 768) {
        commandInput.focus({ preventScroll: true });
      }
    });
  }

  // ------------------------------------------------------------
  // Initial Boot
  // ------------------------------------------------------------
  syncTitleAndPrompt();
  appendBlock('fastfetch', renderFastfetch());
  syncPromptDisplay();
  if (window.innerWidth >= 768) {
    commandInput.focus({ preventScroll: true });
  }
})();
