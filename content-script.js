(() => {
  const DEBUG = false;
  const log = (...args) => {
    if (DEBUG) console.log('[Acculi]', ...args);
  };

  const API_TEMPLATE = 'https://lichess.org/api/user/{username}/perf/{perf}';
  const cache = new Map();
  const CACHE_TTL_MS = 5 * 60 * 1000;
  let activeHover = null;
  let powerTipObserver = null;
  let requestQueue = Promise.resolve();
  let blockedUntil = 0;
  const PROFILE_PERFS = new Set([
    'ultraBullet',
    'bullet',
    'blitz',
    'rapid',
    'classical',
    'correspondence',
    'chess960',
    'crazyhouse',
    'kingOfTheHill',
    'threeCheck',
    'antichess',
    'atomic',
    'horde',
    'racingKings'
  ]);

  function parseUsername(dataHref) {
    if (!dataHref) return null;
    const match = dataHref.match(/^\/@\/([^/?#]+)$/);
    if (!match) return null;
    return decodeURIComponent(match[1]);
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function enqueueRequest(task) {
    requestQueue = requestQueue.then(async () => {
      const now = Date.now();
      if (blockedUntil > now) {
        await sleep(blockedUntil - now);
      }
      return task();
    });
    return requestQueue;
  }

  function isVisible(el) {
    if (!el) return false;
    if (!el.isConnected) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      return false;
    }
    return el.getClientRects().length > 0;
  }

  function popupMatchesUsername(popup, username) {
    if (!popup || !username) return false;
    const lower = username.toLowerCase();
    const dataMatch =
      popup.getAttribute('data-uid') ||
      popup.getAttribute('data-user') ||
      popup.getAttribute('data-username') ||
      popup.getAttribute('data-userid');
    if (dataMatch && dataMatch.toLowerCase() === lower) return true;

    const href = `/@/${username}`;
    if (popup.querySelector(`[data-href="${href}"]`)) return true;
    if (popup.querySelector(`a[href="${href}"]`)) return true;

    const nameNode = popup.querySelector('.user-link, .user-name, .user-link__name');
    if (nameNode && nameNode.textContent?.trim().toLowerCase() === lower) return true;
    return false;
  }

  function findPopupContainer(anchor, username) {
    if (anchor) {
      const local = anchor.closest(
        '.user-popup, .user-popup__content, .user-popup__body, .upt, .upt__content, .upt__body'
      );
      if (local) return local;
    }

    const popups = Array.from(
      document.querySelectorAll(
        '.user-popup, .user-popup__content, .user-popup__body, .upt, .upt__content, .upt__body'
      )
    ).filter(isVisible);

    for (const popup of popups) {
      if (popupMatchesUsername(popup, username)) return popup;
    }

    if (popups.length === 1) return popups[0];
    return null;
  }

  function findAnyPopup() {
    const popups = Array.from(
      document.querySelectorAll(
        '.user-popup, .user-popup__content, .user-popup__body, .upt, .upt__content, .upt__body'
      )
    ).filter(isVisible);
    return popups[0] ?? null;
  }

  function describeElement(el) {
    if (!el) return 'null';
    const id = el.id ? `#${el.id}` : '';
    const className = el.className && typeof el.className === 'string' ? `.${el.className}` : '';
    return `${el.tagName.toLowerCase()}${id}${className}`;
  }

  function findPopupByHeuristics(username) {
    const selectors = [
      '#powerTip',
      '.powertip',
      '[role="tooltip"]',
      '.tooltip',
      '.user-popup',
      '.upt',
      '.user-popup__content',
      '.upt__content'
    ];
    const nodes = selectors
      .flatMap((sel) => Array.from(document.querySelectorAll(sel)))
      .filter(isVisible);

    const lower = username.toLowerCase();
    const withName = nodes.filter((node) => node.textContent?.toLowerCase().includes(lower));
    if (withName.length) return withName[0];
    if (nodes.length) return nodes[0];

    const candidates = Array.from(document.querySelectorAll('body *'))
      .filter(isVisible)
      .filter((node) => {
        if (node === document.body || node === document.documentElement) return false;
        const text = node.textContent?.toLowerCase() || '';
        return text.includes(lower);
      });

    if (candidates.length) {
      candidates.sort((a, b) => a.textContent.length - b.textContent.length);
      return candidates[0];
    }

    return null;
  }

  function guessCheater(count) {
    const total = Number(count?.all ?? 0);
    const wins = Number(count?.win ?? 0);
    const losses = Number(count?.loss ?? 0);
    const draws = Number(count?.draw ?? 0);
    const games = total || wins + losses + draws;

    if (games < 20) {
      return { label: 'Insufficient data', level: 'unknown' };
    }

    const winRate = wins / Math.max(1, games);
    const lossRate = losses / Math.max(1, games);

    if (winRate >= 0.75 && lossRate <= 0.1) {
      return { label: 'High', level: 'high' };
    }
    if (winRate >= 0.65 && lossRate <= 0.15) {
      return { label: 'Moderate', level: 'medium' };
    }
    return { label: 'Low', level: 'low' };
  }

  function levelSymbol(level) {
    switch (level) {
      case 'low':
        return '✓';
      case 'medium':
        return '△';
      case 'high':
        return '✕';
      default:
        return '?';
    }
  }

  function createBlock(username) {
    const block = document.createElement('div');
    block.className = 'acculi-block';
    block.dataset.username = username;
    block.innerHTML =
      '<div class="acculi-title">Correspondence</div>' +
      '<div class="acculi-row"><span>Total games</span><span class="acculi-value">…</span></div>' +
      '<div class="acculi-row"><span>Victories</span><span class="acculi-value">…</span></div>' +
      '<div class="acculi-row"><span>Draws</span><span class="acculi-value">…</span></div>' +
      '<div class="acculi-row"><span>Losses</span><span class="acculi-value">…</span></div>' +
      '<div class="acculi-row acculi-guess"><span>Cheater likelihood</span><span class="acculi-value">…</span></div>';
    return block;
  }

  function createIndicator(username, label = 'C') {
    const indicator = document.createElement('span');
    indicator.className = 'acculi-indicator acculi-indicator--loading';
    indicator.dataset.username = username;
    indicator.dataset.label = label;
    indicator.textContent = `${label} …`;
    indicator.title = `${label} stats: loading`;
    return indicator;
  }

  function updateIndicator(indicator, data, label = 'C', titlePrefix = 'Correspondence') {
    if (!indicator) return;
    const count = data?.stat?.count ?? {};
    const total = Number(count.all ?? 0);
    const wins = Number(count.win ?? 0);
    const draws = Number(count.draw ?? 0);
    const losses = Number(count.loss ?? 0);
    const games = total || wins + draws + losses;
    const winRate = games ? Math.round((wins / games) * 100) : 0;
    const guess = guessCheater(count);
    const symbol = levelSymbol(guess.level);

    indicator.classList.remove(
      'acculi-indicator--loading',
      'acculi-indicator--low',
      'acculi-indicator--medium',
      'acculi-indicator--high',
      'acculi-indicator--unknown'
    );
    indicator.classList.add(`acculi-indicator--${guess.level}`);
    indicator.textContent = `${label} ${winRate}% ${symbol}`;
    indicator.title = `${titlePrefix} W/D/L: ${wins}/${draws}/${losses}`;
  }

  function setIndicatorError(indicator, label = 'C', titlePrefix = 'Correspondence') {
    if (!indicator) return;
    indicator.classList.remove('acculi-indicator--loading');
    indicator.classList.add('acculi-indicator--unknown');
    indicator.textContent = `${label} ? ?`;
    indicator.title = `${titlePrefix} stats unavailable`;
  }

  function reportBlockState(block, popup, label) {
    if (!block) return;
    const rect = block.getBoundingClientRect();
    const style = window.getComputedStyle(block);
    log(
      label,
      'connected',
      block.isConnected,
      'display',
      style.display,
      'visibility',
      style.visibility,
      'opacity',
      style.opacity,
      'rect',
      {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        w: Math.round(rect.width),
        h: Math.round(rect.height)
      },
      'popup',
      describeElement(popup)
    );
  }

  function findInsertTarget(popup) {
    if (!popup) return null;
    const preferred = popup.querySelector(
      '.upt__body, .user-popup__body, .user-popup__content, .upt__content, .upt, .user-popup'
    );
    return preferred || popup;
  }

  function renderData(block, data) {
    const count = data?.stat?.count ?? {};
    const total = Number(count.all ?? 0);
    const wins = Number(count.win ?? 0);
    const draws = Number(count.draw ?? 0);
    const losses = Number(count.loss ?? 0);
    const guess = guessCheater(count);
    const symbol = levelSymbol(guess.level);

    const values = block.querySelectorAll('.acculi-value');
    if (values.length >= 5) {
      values[0].textContent = total.toLocaleString();
      values[1].textContent = wins.toLocaleString();
      values[2].textContent = draws.toLocaleString();
      values[3].textContent = losses.toLocaleString();
      values[4].textContent = `${guess.label} ${symbol}`;
    }

    const guessRow = block.querySelector('.acculi-guess');
    if (guessRow) {
      guessRow.classList.remove(
        'acculi-guess--low',
        'acculi-guess--medium',
        'acculi-guess--high',
        'acculi-guess--unknown'
      );
      guessRow.classList.add(`acculi-guess--${guess.level}`);
    }
  }

  function renderError(block) {
    const values = block.querySelectorAll('.acculi-value');
    values.forEach((node, index) => {
      node.textContent = index === values.length - 1 ? 'Unavailable' : '—';
    });
  }

  async function fetchStats(username, perf = 'correspondence') {
    const now = Date.now();
    const cacheKey = `${username}:${perf}`;
    const cached = cache.get(cacheKey);
    if (cached?.data && now - cached.ts < CACHE_TTL_MS) {
      log('cache hit', username, perf);
      return cached.data;
    }
    if (cached?.promise) {
      log('cache pending', username, perf);
      return cached.promise;
    }

    const url = API_TEMPLATE.replace('{username}', encodeURIComponent(username)).replace(
      '{perf}',
      encodeURIComponent(perf)
    );
    log('fetch', url);
    const promise = enqueueRequest(async () => {
      const res = await fetch(url, { credentials: 'omit' });
      if (res.status === 429) {
        blockedUntil = Date.now() + 60_000;
        throw new Error('Rate limited');
      }
      if (!res.ok) throw new Error('Request failed');
      return res.json();
    })
      .then((data) => {
        cache.set(cacheKey, { data, ts: Date.now() });
        return data;
      })
      .catch((err) => {
        cache.delete(cacheKey);
        log('fetch error', username, err);
        throw err;
      });

    cache.set(cacheKey, { promise, ts: now });
    return promise;
  }

  function ensureInjected(anchor, popupOverride = null) {
    if (!anchor) return;

    const username = parseUsername(anchor.getAttribute('data-href'));
    if (!username) return;

    const popup = popupOverride || findPopupContainer(anchor, username);
    if (!popup) {
      log('no popup for', username);
      return;
    }

    const insertTarget = findInsertTarget(popup);
    if (!insertTarget) {
      log('no insert target for', username);
      return;
    }

    const existing = insertTarget.querySelector('.acculi-block');
    if (existing) {
      if (existing.dataset.username === username) return;
      existing.remove();
    }

    const block = createBlock(username);
    insertTarget.appendChild(block);
    log('injected', username, 'into', describeElement(insertTarget));
    reportBlockState(block, insertTarget, 'after inject');
    requestAnimationFrame(() => reportBlockState(block, insertTarget, 'raf'));
    setTimeout(() => reportBlockState(block, insertTarget, 't+200ms'), 200);

    fetchStats(username)
      .then((data) => renderData(block, data))
      .catch(() => renderError(block));
  }

  function ensureIndicator(anchor) {
    if (!anchor) return;
    const username = parseUsername(anchor.getAttribute('data-href'));
    if (!username) return;
    const row = anchor.closest('tr');
    const table = anchor.closest('table');
    if (!row || !table) return;

    let indicator = anchor.querySelector('.acculi-indicator');
    if (!indicator) {
      indicator = createIndicator(username, 'C');
      anchor.appendChild(document.createTextNode(' '));
      anchor.appendChild(indicator);
      log('indicator added', username);
    }

    fetchStats(username, 'correspondence')
      .then((data) => updateIndicator(indicator, data, 'C', 'Correspondence'))
      .catch(() => setIndicatorError(indicator, 'C', 'Correspondence'));
  }

  function getProfileUsername() {
    const match = window.location.pathname.match(/^\/@\/([^/]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  }

  function getPerfTypeFromLink(link) {
    const href = link.getAttribute('href');
    if (!href) return null;
    const match = href.match(/\/perf\/([^/?#]+)/);
    if (!match) return null;
    const perf = match[1];
    if (!PROFILE_PERFS.has(perf)) return null;
    return perf;
  }

  function getPerfLabel(perf) {
    const map = {
      ultraBullet: 'UB',
      bullet: 'B',
      blitz: 'BZ',
      rapid: 'R',
      classical: 'CL',
      correspondence: 'C',
      chess960: '960',
      crazyhouse: 'CH',
      kingOfTheHill: 'KOTH',
      threeCheck: '3C',
      antichess: 'A',
      atomic: 'AT',
      horde: 'H',
      racingKings: 'RK'
    };
    return map[perf] || perf.slice(0, 2).toUpperCase();
  }

  function getPerfTitle(perf) {
    const spaced = perf.replace(/([a-z])([A-Z])/g, '$1 $2');
    return spaced.replace(/^\w/, (c) => c.toUpperCase());
  }

  function ensureProfileIndicator() {
    const username = getProfileUsername();
    if (!username) return;

    const perfLinks = Array.from(
      document.querySelectorAll(`a[href^="/@/${username}/perf/"]`)
    );
    if (!perfLinks.length) return;

    perfLinks.forEach((perfLink) => {
      const perf = getPerfTypeFromLink(perfLink);
      if (!perf) return;
      let indicator = perfLink.querySelector('.acculi-indicator');
      const label = getPerfLabel(perf);
      const title = getPerfTitle(perf);

      if (!indicator) {
        indicator = createIndicator(username, label);
        indicator.classList.add('acculi-indicator--profile');
        indicator.dataset.perf = perf;
        const heading = perfLink.querySelector('h3');
        if (heading && heading.parentElement) {
          heading.appendChild(document.createTextNode(' '));
          heading.appendChild(indicator);
        } else {
          perfLink.appendChild(document.createTextNode(' '));
          perfLink.appendChild(indicator);
        }
        log('profile indicator added', username, perf);
      }

      fetchStats(username, perf)
        .then((data) => updateIndicator(indicator, data, label, title))
        .catch(() => setIndicatorError(indicator, label, title));
    });
  }

  function tryInjectWithRetries(anchor, username, attempt = 0) {
    if (!anchor || !username) return;
    if (activeHover?.anchor !== anchor) return;
    if (attempt > 12) {
      log('giving up popup for', username);
      return;
    }

    const powerTip = document.querySelector('#powerTip');
    if (powerTip) {
      log('popup candidate', describeElement(powerTip));
      ensureInjected(anchor, powerTip);
      return;
    }

    const popup =
      findPopupContainer(anchor, username) || findAnyPopup() || findPopupByHeuristics(username);
    if (popup) {
      log('popup candidate', describeElement(popup));
      ensureInjected(anchor);
      return;
    }

    setTimeout(() => tryInjectWithRetries(anchor, username, attempt + 1), attempt === 0 ? 0 : 100);
  }

  function onHoverAnchor(anchor) {
    if (!anchor) return;
    const username = parseUsername(anchor.getAttribute('data-href'));
    if (!username) return;
    activeHover = { anchor, username, ts: Date.now() };
    log('hover', username);
    tryInjectWithRetries(anchor, username, 0);
  }

  function startPowerTipObserver() {
    const powerTip = document.querySelector('#powerTip');
    if (!powerTip) return;
    if (powerTipObserver) return;
    powerTipObserver = new MutationObserver(() => {
      if (!activeHover) return;
      tryInjectWithRetries(activeHover.anchor, activeHover.username, 0);
    });
    powerTipObserver.observe(powerTip, { childList: true, subtree: true });
    log('powerTip observer started');
  }

  function scan(root) {
    const anchors = root.querySelectorAll ? root.querySelectorAll('[data-href^="/@/"]') : [];
    if (anchors.length) log('scan found', anchors.length, 'anchors');
    anchors.forEach((anchor) => {
      ensureIndicator(anchor);
      ensureInjected(anchor);
    });

    if (root === document || root === document.documentElement) {
      ensureProfileIndicator();
    }
  }

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        if (
          node.matches?.(
            '.user-popup, .user-popup__content, .user-popup__body, .upt, .upt__content, .upt__body'
          )
        ) {
          if (activeHover) {
            log('popup added', activeHover.username);
            tryInjectWithRetries(activeHover.anchor, activeHover.username, 0);
          }
        }
        if (node.matches?.('#powerTip, .powertip, [role="tooltip"], .tooltip')) {
          log('tooltip added', describeElement(node));
          startPowerTipObserver();
          if (activeHover) {
            setTimeout(() => {
              tryInjectWithRetries(activeHover.anchor, activeHover.username, 0);
            }, 0);
          }
        }
        if (node.matches?.('[data-href^="/@/"]')) {
          ensureIndicator(node);
          ensureInjected(node);
        }
        scan(node);
      });
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => scan(document));
  } else {
    scan(document);
  }

  document.addEventListener(
    'mouseover',
    (event) => {
      const anchor = event.target?.closest?.('[data-href^="/@/"]');
      if (anchor) onHoverAnchor(anchor);
    },
    true
  );

  log('observer start');
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
