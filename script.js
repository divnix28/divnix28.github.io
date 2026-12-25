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
    themeLabelEl.textContent = theme.label;
    themeCycleBtn.setAttribute('aria-label', `Current theme: ${theme.label}. Click to switch theme.`);
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', theme.backdrop);
    }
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
    
  }
  
  const HOME_ABS = '/home/divyanshu';
  const PORTFOLIO_ABS = '/home/divyanshu/portfolio';
  const PROJECTS_ABS = '/home/divyanshu/portfolio/projects';

  const sessionStart = Date.now();
  let cwdAbs = PORTFOLIO_ABS;
  const history = [];
  let historyIndex = -1;
  let draftInput = '';
  let typingTimer = null;
  let typingFlagTimer = null;
  let activeAutoExec = false;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function formatPromptDir(absPath = cwdAbs) {
    if (absPath.startsWith(HOME_ABS)) {
      return `~${absPath.slice(HOME_ABS.length)}` || '~';
    }
    return absPath;
  }

  function setCwd(absPath) {
    cwdAbs = absPath;
    if (promptDirEl) {
      promptDirEl.textContent = formatPromptDir(cwdAbs);
    }
  }

  function stripQuotes(s) {
    if (s.length >= 2) {
      const first = s[0];
      const last = s[s.length - 1];
      if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
        return s.slice(1, -1);
      }
    }
    return s;
  }

  function resolvePath(rawPath, base = cwdAbs) {
    let p = stripQuotes(rawPath.trim());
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

  
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function scrollToBottom() {
    requestAnimationFrame(() => {
      terminalBody.scrollTop = terminalBody.scrollHeight;
    });
  }

  function cmdChip(cmd, label = cmd) {
    return `<button type="button" class="cmd-chip" data-command="${escapeHtml(cmd)}">${escapeHtml(label)}</button>`;
  }

  function cliLink(cmd, label = cmd, extraClass = '') {
    const cls = extraClass ? `cli-link ${extraClass}` : 'cli-link';
    return `<button type="button" class="${cls}" data-command="${escapeHtml(cmd)}">${escapeHtml(label)}</button>`;
  }

  function setActiveNav(canonicalCmd) {
    navButtons.forEach((btn) => {
      const btnCmd = btn.getAttribute('data-command');
      const isActive = canonicalCmd && canonicalCmd !== 'clear' && btnCmd === canonicalCmd;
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
    scrollToBottom();
  }

  
  function getSuggestion(value) {
    if (!value) return '';
    const lower = value.toLowerCase();
    const match = AUTOCOMPLETE_COMMANDS.find(
      (cmd) => cmd.toLowerCase().startsWith(lower) && cmd.length > value.length
    );
    return match || '';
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
        cmds: [
          'whoami',
          'ls projects/',
          'cat ~/.config/setup.conf',
          'cat ~/.zshrc',
          'cat skills.txt',
          'cat ~/logs.txt',
          'cat ~/roadmap.md',
          'cat contact.txt'
        ]
      },
      {
        label: 'terminal',
        cmds: ['fastfetch', 'theme', 'clear']
      },
      {
        label: 'shell',
        cmds: ['ls', 'cd projects/', 'pwd', 'uname -a', 'history', 'man divyanshu', 'date', 'uptime', 'echo hello']
      },
      {
        label: 'extras',
        cmds: ['nvim', 'nf']
      }
    ];

    const rows = groups.map((g) => `
      <div class="help-cli-row">
        <span class="help-cli-label">${escapeHtml(g.label)}</span>
        <div class="help-cli-cmds">${g.cmds.map((c) => cliLink(c)).join('')}</div>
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

  function renderProjects() {
    const items = PROJECTS.map((p) => {
      const gitClass = p.git.includes('*') ? 'eza-git status-mod' : 'eza-git';
      return `
        <article class="eza-entry">
          <div class="eza-line">
            <span class="eza-perms"><span class="perm-d">d</span><span class="perm-r">r</span><span class="perm-w">w</span><span class="perm-x">x</span><span class="perm-r">r</span>-<span class="perm-x">x</span><span class="perm-r">r</span>-<span class="perm-x">x</span></span>
            <span class="${gitClass}">${escapeHtml(p.git)}</span>
            <a class="eza-name" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">
              <span class="eza-icon">${projectIcon(p.kind)}</span>
              <span>${escapeHtml(p.name)}/</span>
            </a>
          </div>
          <p class="eza-desc">${escapeHtml(p.desc)}</p>
          <div class="eza-footer">
            <span class="eza-tag">${escapeHtml(p.lang)}</span>
            <a class="term-link" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">↗ ${escapeHtml(p.urlLabel)}</a>
          </div>
        </article>
      `;
    }).join('');

    return `
      <div class="eza-meta">$ eza --icons --git -l projects/ &nbsp;·&nbsp; ${PROJECTS.length} directories</div>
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
        <p class="log-detail" style="margin-top:4px;"><span class="log-fix">Fix:</span> ${escapeHtml(log.fix)}</p>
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
          <a class="term-link" href="https://github.com/divnix28" target="_blank" rel="noopener noreferrer">github.com/divnix28</a>
        </div>
        <div class="contact-row">
          <span class="contact-label">LinkedIn</span>
          <a class="term-link" href="https://www.linkedin.com/in/divyanshu28" target="_blank" rel="noopener noreferrer">www.linkedin.com/in/divyanshu28</a>
        </div>
        <div class="contact-row">
          <span class="contact-label">Personal Email</span>
          <a class="term-link" href="mailto:divyanshukumar3740@tutamail.com">divyanshukumar3740@tutamail.com</a>
        </div>
        <div class="contact-row">
          <span class="contact-label">College Email</span>
          <a class="term-link" href="mailto:divyanshu.25bce11365@vitbhopal.ac.in">divyanshu.25bce11365@vitbhopal.ac.in</a>
        </div>
      </div>
    `;
  }

  function renderHistory() {
    if (history.length === 0) {
      return `<div class="c-muted">No commands in history yet.</div>`;
    }
    const rows = history.map((cmd, idx) => `
      <div class="history-row">
        <span class="history-num">${idx + 1}</span>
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
              ${cliLink('whoami')}
              ${cliLink('ls projects/')}
              ${cliLink('cat ~/.zshrc')}
              ${cliLink('cat contact.txt')}
            </div>
          </div>
        </div>
        <div class="man-bar" style="margin-top:12px;">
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

  function renderThemePicker(message = '') {
    const buttons = THEMES.map((t, idx) => `
      <button
        type="button"
        class="theme-option${idx === currentThemeIndex ? ' is-active' : ''}"
        data-theme-id="${escapeHtml(t.id)}"
      >
        <span class="theme-swatch-dot" style="background:${t.swatch}"></span>
        <span>${escapeHtml(t.label)}</span>
        <span class="theme-mode-tag">${escapeHtml(t.mode)}</span>
      </button>
    `).join('');

    return `
      <div class="info-panel">
        <div class="section-label">Color Themes</div>
        ${message ? `<div class="c-green" style="margin-bottom:6px;">${escapeHtml(message)}</div>` : ''}
        <div class="theme-picker">${buttons}</div>
      </div>
    `;
  }

  
  const VFS_DIRS = new Set([
    '/',
    HOME_ABS,
    `${HOME_ABS}/.config`,
    PORTFOLIO_ABS,
    PROJECTS_ABS
  ]);

  const VFS_FILES = {
    [`${HOME_ABS}/.zshrc`]: { canonical: 'cat ~/.zshrc', render: renderZshrc },
    [`${HOME_ABS}/.config/setup.conf`]: { canonical: 'cat ~/.config/setup.conf', render: renderConfig },
    [`${HOME_ABS}/logs.txt`]: { canonical: 'cat ~/logs.txt', render: renderLogs },
    [`${HOME_ABS}/roadmap.md`]: { canonical: 'cat ~/roadmap.md', render: renderRoadmap },
    [`${PORTFOLIO_ABS}/skills.txt`]: { canonical: 'cat skills.txt', render: renderSkills },
    [`${PORTFOLIO_ABS}/contact.txt`]: { canonical: 'cat contact.txt', render: renderContact },
    [`${PORTFOLIO_ABS}/logs.txt`]: { canonical: 'cat ~/logs.txt', render: renderLogs },
    [`${PORTFOLIO_ABS}/roadmap.md`]: { canonical: 'cat ~/roadmap.md', render: renderRoadmap }
  };

  const DIR_ENTRIES = {
    [HOME_ABS]: [
      { name: '.config/', cmd: 'ls ~/.config', perms: 'drwxr-xr-x', size: '4.0K', kind: 'dir', hidden: true },
      { name: '.zshrc', cmd: 'cat ~/.zshrc', perms: '-rw-r--r--', size: '1.2K', kind: 'file', hidden: true },
      { name: 'logs.txt', cmd: 'cat ~/logs.txt', perms: '-rw-r--r--', size: '1.1K', kind: 'file', hidden: false },
      { name: 'roadmap.md', cmd: 'cat ~/roadmap.md', perms: '-rw-r--r--', size: '240B', kind: 'file', hidden: false },
      { name: 'portfolio/', cmd: 'cd ~', perms: 'drwxr-xr-x', size: '4.0K', kind: 'dir', hidden: false }
    ],
    [`${HOME_ABS}/.config`]: [
      { name: 'setup.conf', cmd: 'cat ~/.config/setup.conf', perms: '-rw-r--r--', size: '512B', kind: 'file', hidden: false }
    ],
    [PORTFOLIO_ABS]: [
      { name: '.', cmd: 'ls', perms: 'drwxr-xr-x', size: '4.0K', kind: 'dir', hidden: true },
      { name: '..', cmd: 'cd ~', perms: 'drwxr-xr-x', size: '4.0K', kind: 'dir', hidden: true },
      { name: '.config/', cmd: 'ls ~/.config', perms: 'drwxr-xr-x', size: '4.0K', kind: 'dir', hidden: true },
      { name: '.zshrc', cmd: 'cat ~/.zshrc', perms: '-rw-r--r--', size: '1.2K', kind: 'file', hidden: true },
      { name: 'projects/', cmd: 'cd projects/', perms: 'drwxr-xr-x', size: '4.0K', kind: 'dir', hidden: false },
      { name: 'skills.txt', cmd: 'cat skills.txt', perms: '-rw-r--r--', size: '380B', kind: 'file', hidden: false },
      { name: 'logs.txt', cmd: 'cat ~/logs.txt', perms: '-rw-r--r--', size: '1.1K', kind: 'file', hidden: false },
      { name: 'roadmap.md', cmd: 'cat ~/roadmap.md', perms: '-rw-r--r--', size: '240B', kind: 'file', hidden: false },
      { name: 'contact.txt', cmd: 'cat contact.txt', perms: '-rw-r--r--', size: '210B', kind: 'file', hidden: false }
    ]
  };

  function renderDirEntries(entries, { showAll = false, long = false } = {}) {
    const visible = entries.filter((e) => showAll || !e.hidden);
    if (visible.length === 0) return '';

    if (long) {
      const rows = visible.map((e) => {
        const cls = e.hidden ? 'is-hidden' : e.kind === 'dir' ? 'is-dir' : 'is-file';
        return `
          <div class="ls-long-row">
            <span class="ls-meta">${e.perms}</span>
            <span class="ls-meta ls-owner">divyanshu</span>
            <span class="ls-meta">${e.size}</span>
            <span>${cliLink(e.cmd, e.name, cls)}</span>
          </div>
        `;
      }).join('');
      return `<div class="ls-long">${rows}</div>`;
    }

    return `<div class="ls-row">${visible.map((e) => {
      const cls = e.hidden ? 'is-hidden' : e.kind === 'dir' ? 'is-dir' : 'is-file';
      return cliLink(e.cmd, e.name, cls);
    }).join('')}</div>`;
  }

  
  function handleLs(args, cmdName) {
    let showAll = false;
    let long = cmdName === 'll';
    const targets = [];

    for (const token of args) {
      if (token.startsWith('-') && token.length > 1) {
        if (token.includes('a')) showAll = true;
        if (token.includes('l')) long = true;
      } else {
        targets.push(token);
      }
    }

    
    if (targets.length === 0) {
      if (cwdAbs === PROJECTS_ABS) {
        setActiveNav('ls projects/');
        return renderProjects();
      }
      if (cmdName === 'll' && cwdAbs === PORTFOLIO_ABS && !showAll) {
        setActiveNav('ls projects/');
        return renderProjects();
      }
      return renderDirEntries(DIR_ENTRIES[cwdAbs] || [], { showAll, long });
    }

    const rawTarget = targets[0];
    const resolved = resolvePath(rawTarget);

    if (resolved === PROJECTS_ABS) {
      setActiveNav('ls projects/');
      return renderProjects();
    }

    if (resolved === '/') {
      return `<div class="msg-error">ls: cannot open directory '/': Permission denied</div>`;
    }

    if (VFS_DIRS.has(resolved)) {
      return renderDirEntries(DIR_ENTRIES[resolved] || [], { showAll, long });
    }

    if (VFS_FILES[resolved]) {
      const baseName = rawTarget.split('/').filter(Boolean).pop() || rawTarget;
      return `<div>${escapeHtml(baseName)}</div>`;
    }

    return `<div class="msg-error">ls: cannot access '<span class="err-cmd">${escapeHtml(rawTarget)}</span>': No such file or directory</div>`;
  }

  function handleCat(args) {
    if (args.length === 0) {
      return `<div class="msg-error">usage: cat &lt;file&gt;</div>`;
    }

    const rawTarget = args[0];
    const resolved = resolvePath(rawTarget);

    if (VFS_DIRS.has(resolved)) {
      if (resolved === `${HOME_ABS}/.config`) {
        return `<div class="msg-error">cat: <span class="err-cmd">${escapeHtml(rawTarget)}</span>: Is a directory<br/><span class="c-muted">Try</span> ${cliLink('cat ~/.config/setup.conf')} <span class="c-muted">or</span> ${cliLink('ls ~/.config')}</div>`;
      }
      return `<div class="msg-error">cat: <span class="err-cmd">${escapeHtml(rawTarget)}</span>: Is a directory</div>`;
    }

    const file = VFS_FILES[resolved];
    if (file) {
      if (file.canonical) setActiveNav(file.canonical);
      return file.render();
    }

    return `<div class="msg-error">cat: <span class="err-cmd">${escapeHtml(rawTarget)}</span>: No such file or directory</div>`;
  }

  function handleCd(args, originAbs) {
    if (args.length === 0 || args[0] === '~' || args[0] === '~/') {
      setCwd(PORTFOLIO_ABS);
      setActiveNav(null);
      return '';
    }

    const rawTarget = args[0];
    const resolved = resolvePath(rawTarget, originAbs);

    if (resolved === '/') {
      return `<div class="msg-error">cd: /: Permission denied</div>`;
    }

    if (resolved === PORTFOLIO_ABS) {
      setCwd(PORTFOLIO_ABS);
      setActiveNav(null);
      return '';
    }

    if (resolved === PROJECTS_ABS) {
      setCwd(PROJECTS_ABS);
      setActiveNav('ls projects/');
      return renderProjects();
    }

    if (VFS_FILES[resolved]) {
      return `<div class="msg-error">cd: not a directory: <span class="err-cmd">${escapeHtml(rawTarget)}</span></div>`;
    }

    if (VFS_DIRS.has(resolved)) {
      // Allow returning to portfolio cleanly without wandering out of sandbox
      if (resolved === HOME_ABS) {
        setCwd(PORTFOLIO_ABS);
        setActiveNav(null);
        return '';
      }
      return `<div class="msg-error">cd: permission denied: <span class="err-cmd">${escapeHtml(rawTarget)}</span></div>`;
    }

    return `<div class="msg-error">cd: no such file or directory: <span class="err-cmd">${escapeHtml(rawTarget)}</span></div>`;
  }

  function handleEcho(rawAfterEcho) {
    if (!rawAfterEcho) {
      return `<div class="echo-line">&nbsp;</div>`;
    }

    let text = rawAfterEcho;
    let expandVars = true;

    if (text.length >= 2 && text.startsWith("'") && text.endsWith("'")) {
      text = text.slice(1, -1);
      expandVars = false;
    } else if (text.length >= 2 && text.startsWith('"') && text.endsWith('"')) {
      text = text.slice(1, -1);
    }

    if (expandVars) {
      const vars = {
        SHELL: '/usr/bin/zsh',
        USER: 'divyanshu',
        HOME: HOME_ABS,
        PWD: cwdAbs
      };
      text = text.replace(/\$(SHELL|USER|HOME|PWD)\b/g, (_, name) => vars[name]);
    }

    return `<div class="echo-line">${escapeHtml(text) || '&nbsp;'}</div>`;
  }

  function handleThemeCommand(args) {
    const arg = args.trim().toLowerCase();
    if (!arg) {
      const next = cycleTheme();
      return renderThemePicker(`Switched theme to ${next.label}.`);
    }
    if (arg === 'list') {
      return renderThemePicker(`Active theme: ${THEMES[currentThemeIndex].label}`);
    }
    const found = THEMES.find(
      (t) => t.id === arg || t.label.toLowerCase() === arg || t.aliases.includes(arg)
    );
    if (!found) {
      return `<div class="msg-error">theme: unknown theme <span class="err-cmd">${escapeHtml(args)}</span>. Run ${cmdChip('theme list')} to see available themes.</div>`;
    }
    const applied = applyTheme(found.id);
    return renderThemePicker(`Switched theme to ${applied.label}.`);
  }

  const READ_ONLY_CMDS = new Set(['touch', 'mkdir', 'rm', 'mv', 'cp', 'chmod']);

  const SIMPLE_COMMANDS = {
    help: { canonical: null, run: renderHelp },
    whoami: { canonical: 'whoami', run: renderWhoami },
    projects: { canonical: 'ls projects/', run: renderProjects },
    setup: { canonical: 'cat ~/.config/setup.conf', run: renderConfig },
    zshrc: { canonical: 'cat ~/.zshrc', run: renderZshrc },
    skills: { canonical: 'cat skills.txt', run: renderSkills },
    logs: { canonical: 'cat ~/logs.txt', run: renderLogs },
    roadmap: { canonical: 'cat ~/roadmap.md', run: renderRoadmap },
    fastfetch: { canonical: null, run: renderFastfetch },
    history: { canonical: null, run: renderHistory },
    date: { canonical: null, run: () => `<div class="pre-line">${escapeHtml(formatLinuxDate(new Date()))}</div>` },
    uptime: { canonical: null, run: renderUptime },
    clear: { canonical: 'clear', clear: true },
    cls: { canonical: 'clear', clear: true },
    contact: {
      canonical: null,
      run: () => `<div class="msg-error">zsh: command not found: <span class="err-cmd">contact</span> <span class="c-muted">(did you mean</span> ${cliLink('cat contact.txt')}<span class="c-muted">?)</span></div>`
    },

    // Easter Eggs
    nvim: {
      canonical: null,
      run: () => `<div class="msg-splash">Neovim opened. Type <span class="c-cyan">:q!</span> to escape... just kidding, type ${cliLink('help')} to keep exploring.</div>`
    },
    vim: {
      canonical: null,
      run: () => `<div class="msg-splash">Neovim opened. Type <span class="c-cyan">:q!</span> to escape... just kidding, type ${cliLink('help')} to keep exploring.</div>`
    },
    nf: {
      canonical: null,
      run: () => `<div class="msg-splash">Fuzzy-finding portfolio files with fzf + batcat preview... Found: everything you need under ${cliLink('help')}.</div>`
    },
    sweep: {
      canonical: null,
      run: () => `<div class="msg-splash">Sweeping stray compiled binaries... <span class="c-green">0 executables deleted</span> (nice try).</div>`
    },
    xx: {
      canonical: null,
      run: () => `<div class="msg-splash">Session closed... just kidding. Reload or type ${cliLink('help')} to stay.</div>`
    },
    exit: {
      canonical: null,
      run: () => `<div class="msg-splash">Session closed... just kidding. Reload or type ${cliLink('help')} to stay.</div>`
    }
  };

  
  const AUTOCOMPLETE_COMMANDS = [
    'help',
    'whoami',
    'ls',
    'ls -la',
    'ls projects/',
    'ls ~/.config',
    'cd projects/',
    'cd ..',
    'cd ~',
    'll',
    'pwd',
    'uname -a',
    'history',
    'man divyanshu',
    'date',
    'uptime',
    'echo $SHELL',
    'cat ~/.config/setup.conf',
    'cat ~/.zshrc',
    'cat skills.txt',
    'cat ~/logs.txt',
    'cat ~/roadmap.md',
    'cat contact.txt',
    'setup',
    'logs',
    'roadmap',
    'fastfetch',
    'theme',
    'theme list',
    'theme tokyo',
    'theme catppuccin',
    'theme gruvbox',
    'theme latte',
    'theme gruvbox-light',
    'clear',
    'cls',
    'nvim',
    'vim',
    'nf',
    'sweep',
    'sudo rm -rf /',
    'xx',
    'exit'
  ];

  
  function executeCommand(rawInput) {
    const trimmed = rawInput.trim();
    const originDir = formatPromptDir(cwdAbs);
    const originAbs = cwdAbs;

    
    if (!trimmed) {
      appendBlock('', '', { echo: true, dir: originDir });
      return;
    }

    if (history[history.length - 1] !== trimmed) {
      history.push(trimmed);
    }
    historyIndex = history.length;
    draftInput = '';

    const normalized = trimmed.replace(/\s+/g, ' ').toLowerCase();
    const tokens = trimmed.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) || [];
    const cmd = (tokens[0] || '').toLowerCase();
    const args = tokens.slice(1);

    
    if (normalized === 'sudo rm -rf /' || normalized === 'sudo rm -rf /*') {
      appendBlock(trimmed, `<div class="msg-splash"><span class="c-red c-bold">Permission denied:</span> nice try, not breaking my portfolio.</div>`, { dir: originDir });
      return;
    }

    
    if (cmd === 'sudo') {
      if (args.length === 0) {
        appendBlock(trimmed, `<div class="msg-error">usage: sudo &lt;command&gt;</div>`, { dir: originDir });
      } else {
        appendBlock(trimmed, `<div class="msg-error">divyanshu is not in the sudoers file. This incident will be reported.</div>`, { dir: originDir });
      }
      return;
    }

    // Read-only filesystem commands
    if (READ_ONLY_CMDS.has(cmd)) {
      const target = args.find((a) => !a.startsWith('-'));
      if (!target) {
        appendBlock(trimmed, `<div class="msg-error">${escapeHtml(cmd)}: missing file operand</div>`, { dir: originDir });
      } else {
        appendBlock(trimmed, `<div class="msg-error">${escapeHtml(cmd)}: cannot modify '<span class="err-cmd">${escapeHtml(stripQuotes(target))}</span>': Read-only file system</div>`, { dir: originDir });
      }
      return;
    }

    // Simple direct commands
    const simple = SIMPLE_COMMANDS[normalized];
    if (simple) {
      if (simple.clear) {
        terminalOutput.innerHTML = '';
        setActiveNav(null);
        scrollToBottom();
        return;
      }
      appendBlock(trimmed, simple.run(), { dir: originDir });
      if (simple.canonical) setActiveNav(simple.canonical);
      return;
    }

    // Dynamic shell commands
    if (cmd === 'ls' || cmd === 'll') {
      appendBlock(trimmed, handleLs(args, cmd), { dir: originDir });
      return;
    }

    if (cmd === 'cat') {
      appendBlock(trimmed, handleCat(args), { dir: originDir });
      return;
    }

    if (cmd === 'cd') {
      appendBlock(trimmed, handleCd(args, originAbs), { dir: originDir });
      return;
    }

    if (cmd === 'pwd') {
      appendBlock(trimmed, `<div>${escapeHtml(cwdAbs)}</div>`, { dir: originDir });
      return;
    }

    if (cmd === 'uname') {
      if (args.includes('-a') || args.includes('--all')) {
        appendBlock(
          trimmed,
          `<div class="pre-line">Linux divyanshu-hp 7.0.0-56-generic #56-Ubuntu SMP PREEMPT_DYNAMIC ${escapeHtml(formatLinuxDate(new Date()))} x86_64 GNU/Linux</div>`,
          { dir: originDir }
        );
      } else {
        appendBlock(trimmed, `<div>Linux</div>`, { dir: originDir });
      }
      return;
    }

    if (cmd === 'man') {
      if (args.length === 0) {
        appendBlock(trimmed, `<div class="msg-error">What manual page do you want? Try ${cliLink('man divyanshu')}.</div>`, { dir: originDir });
      } else if (args[0].toLowerCase() === 'divyanshu') {
        appendBlock(trimmed, renderManDivyanshu(), { dir: originDir });
      } else {
        appendBlock(trimmed, `<div class="msg-error">No manual entry for <span class="err-cmd">${escapeHtml(stripQuotes(args[0]))}</span></div>`, { dir: originDir });
      }
      return;
    }

    if (cmd === 'echo') {
      const afterEcho = trimmed.length > 4 ? trimmed.slice(4).trimStart() : '';
      appendBlock(trimmed, handleEcho(afterEcho), { dir: originDir });
      return;
    }

    if (cmd === 'theme') {
      const arg = trimmed.length > 5 ? trimmed.slice(5).trim() : '';
      appendBlock(trimmed, handleThemeCommand(arg), { dir: originDir });
      return;
    }

    // Fallback unknown command
    appendBlock(
      trimmed,
      `<div class="msg-error">zsh: command not found: <span class="err-cmd">${escapeHtml(cmd)}</span>. Type ${cliLink('help')} to see available commands.</div>`,
      { dir: originDir }
    );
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
    const stepDelay = command.length > 14 ? 16 : 24;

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
        }, 110);
      }
    }

    typeNext();
  }

  // ------------------------------------------------------------
  // Autocomplete Helpers
  // ------------------------------------------------------------
  function getMatches(value) {
    if (!value) return [];
    const lower = value.toLowerCase();
    return AUTOCOMPLETE_COMMANDS.filter((c) => c.toLowerCase().startsWith(lower));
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

  commandInput.addEventListener('input', () => {
    cancelTyping();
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
    // Tab autocomplete
    if (e.key === 'Tab') {
      e.preventDefault();
      cancelTyping();
      const val = commandInput.value;
      if (!val.trim()) {
        const publicList = ['whoami', 'ls projects/', 'cat ~/.config/setup.conf', 'cat ~/.zshrc', 'cat skills.txt', 'cat ~/logs.txt', 'cat ~/roadmap.md', 'cat contact.txt', 'fastfetch', 'theme', 'clear'];
        appendBlock('', `<div class="autocomplete-list">${publicList.map((c) => cliLink(c)).join('')}</div>`, { echo: false });
        return;
      }

      const matches = getMatches(val);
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
            `<div class="autocomplete-list">${matches.map((m) => cliLink(m)).join('')}</div>`
          );
        }
      }
      return;
    }

    // Right Arrow: accept zsh-autosuggestions ghost text when caret is at end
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

    // ArrowUp: previous history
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

    // ArrowDown: next history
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

    // Ctrl+L: clear terminal (real Zsh shortcut)
    if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      cancelTyping();
      terminalOutput.innerHTML = '';
      setActiveNav(null);
      syncPromptDisplay();
      return;
    }

    // Ctrl+C: cancel current line
    if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      if (window.getSelection().toString().length > 0) return;
      e.preventDefault();
      cancelTyping();
      const partial = commandInput.value;
      commandInput.value = '';
      syncPromptDisplay();
      appendBlock(`${partial}^C`, '');
    }
  });

  // Focus input when clicking anywhere inside terminal body (never hijack drag-selection or links)
  terminalBody.addEventListener('click', (e) => {
    const clickedInteractive = e.target.closest('a, button, .cmd-chip, .cli-link');
    if (clickedInteractive) return;
    if (window.getSelection().toString().length > 0) return;
    commandInput.focus({ preventScroll: true });
  });

  // Delegated clicks for inline clickable commands and theme picker buttons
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
    let cmd = chip.getAttribute('data-command');
    if (cmd && cwdAbs === PROJECTS_ABS && e.target.closest('.help-cli, .man-page')) {
      if (cmd === 'cat skills.txt') cmd = 'cat ../skills.txt';
      else if (cmd === 'cat contact.txt') cmd = 'cat ../contact.txt';
    }
    if (cmd) runWithBridge(cmd);
  });

  // Top navigation buttons (Smart Bridge)
  navButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      let cmd = btn.getAttribute('data-command');
      if (!cmd) return;
      if (cwdAbs === PROJECTS_ABS) {
        if (cmd === 'cat skills.txt') cmd = 'cat ../skills.txt';
        else if (cmd === 'cat contact.txt') cmd = 'cat ../contact.txt';
      }
      runWithBridge(cmd);
    });
  });

  // Theme switcher pill in titlebar
  themeCycleBtn.addEventListener('click', () => {
    cycleTheme();
    if (window.innerWidth >= 768) {
      commandInput.focus({ preventScroll: true });
    }
  });

  // Interactive top-bar close button
  closeEggBtn.addEventListener('click', () => {
    appendBlock(
      'exit',
      `<div class="msg-splash">Nice try—this session is immortal. Type ${cliLink('xx')} if you really want to leave.</div>`
    );
    if (window.innerWidth >= 768) {
      commandInput.focus({ preventScroll: true });
    }
  });

  // ------------------------------------------------------------
  // Initial Boot
  // ------------------------------------------------------------
  appendBlock('fastfetch', renderFastfetch());
  syncPromptDisplay();
  if (window.innerWidth >= 768) {
    commandInput.focus({ preventScroll: true });
  }
})();
