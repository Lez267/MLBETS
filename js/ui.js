/* ============================================================
   ui.js — Motor de Renderizado del Dashboard MLB
   Renderiza todos los componentes visuales usando innerHTML
   y visualizaciones CSS puras (sin canvas ni librerías externas).
   Texto en español.
   ============================================================ */

const UI = {
  selectedDate: new Date().toISOString().split('T')[0],

  getLogoUrl(abbr) {
    var map = {
      'NYY': 'mlb-new-york-yankees-logo-300x300.png',
      'BOS': 'mlb-boston-red-sox-logo-300x300.png',
      'TOR': 'mlb-toronto-blue-jays-logo-300x300.png',
      'BAL': 'mlb-baltimore-orioles-logo-300x300.png',
      'TB': 'mlb-tampa-bay-rays-logo-300x300.png',
      'CLE': 'mlb-cleveland-guardians-logo-300x300.png',
      'MIN': 'mlb-minnesota-twins-logo-300x300.png',
      'CWS': 'mlb-chicago-white-sox-logo-300x300.png',
      'DET': 'mlb-detroit-tigers-logo-300x300.png',
      'KC': 'mlb-kansas-city-royals-logo-300x300.png',
      'HOU': 'mlb-Houston-Astros-Logo-300x300.png',
      'SEA': 'mlb-seattle-mariners-logo-300x300.png',
      'TEX': 'mlb-texas-rangers-logo-300x300.png',
      'LAA': 'mlb-los-angeles-angels-logo-300x300.png',
      'OAK': 'mlb-oakland-athletics-logo-300x300.png',
      'ATL': 'mlb-atlanta-braves-logo-300x300.png',
      'NYM': 'mlb-new-york-mets-logo-300x300.png',
      'PHI': 'mlb-Philadelphia-Phillies-Logo-300x300.png',
      'MIA': 'mlb-miami-marlins-logo-300x300.png',
      'WSH': 'mlb-Washington-Nationals-Logo-300x300.png',
      'MIL': 'mlb-milwaukee-brewers-logo-300x300.png',
      'CHC': 'mlb-chicago-cubs-logo-300x300.png',
      'STL': 'mlb-st-louis-cardinals-logo-300x300.png',
      'CIN': 'mlb-cincinnati-reds-logo-300x300.png',
      'PIT': 'mlb-pittsburgh-pirates-logo-300x300.png',
      'LAD': 'mlb-los-angeles-dodgers-logo-300x300.png',
      'SF': 'mlb-san-francisco-giants-logo-300x300.png',
      'SD': 'mlb-san-diego-padres-logo-300x300.png',
      'COL': 'mlb-colorado-rockies-logo-300x300.png'
    };
    var filename = map[abbr] || 'Major_League_Baseball_MLB_transparent_logo-300x300.png';
    return 'img/logos/' + filename;
  },

  /* -------------------------------------------------------
     TEAM DATA REFERENCE
     ------------------------------------------------------- */
  TEAMS: {
    NYY: { emoji: '⚾', color: '#003087', name: 'Yankees' },
    BOS: { emoji: '🧦', color: '#BD3039', name: 'Red Sox' },
    TOR: { emoji: '🐦', color: '#134A8E', name: 'Blue Jays' },
    BAL: { emoji: '🐦', color: '#DF4601', name: 'Orioles' },
    TB:  { emoji: '😈', color: '#092C5C', name: 'Rays' },
    CLE: { emoji: '⚾', color: '#00385D', name: 'Guardians' },
    MIN: { emoji: '⚾', color: '#002B5C', name: 'Twins' },
    CWS: { emoji: '🧦', color: '#27251F', name: 'White Sox' },
    DET: { emoji: '🐯', color: '#0C2340', name: 'Tigers' },
    KC:  { emoji: '⚾', color: '#004687', name: 'Royals' },
    HOU: { emoji: '⭐', color: '#002D62', name: 'Astros' },
    SEA: { emoji: '⚾', color: '#0C2C56', name: 'Mariners' },
    TEX: { emoji: '⚾', color: '#003278', name: 'Rangers' },
    LAA: { emoji: '😇', color: '#BA0021', name: 'Angels' },
    OAK: { emoji: '🐘', color: '#003831', name: 'Athletics' },
    ATL: { emoji: '⚾', color: '#CE1141', name: 'Braves' },
    NYM: { emoji: '🍎', color: '#002D72', name: 'Mets' },
    PHI: { emoji: '⚾', color: '#E81828', name: 'Phillies' },
    MIA: { emoji: '🐟', color: '#00A3E0', name: 'Marlins' },
    WSH: { emoji: '⚾', color: '#AB0003', name: 'Nationals' },
    MIL: { emoji: '⚾', color: '#FFC52F', name: 'Brewers' },
    CHC: { emoji: '🐻', color: '#0E3386', name: 'Cubs' },
    STL: { emoji: '🐦', color: '#C41E3A', name: 'Cardinals' },
    CIN: { emoji: '⚾', color: '#C6011F', name: 'Reds' },
    PIT: { emoji: '🏴', color: '#27251F', name: 'Pirates' },
    LAD: { emoji: '🏟️', color: '#005A9C', name: 'Dodgers' },
    SF:  { emoji: '🌉', color: '#FD5A1E', name: 'Giants' },
    SD:  { emoji: '🎭', color: '#2F241D', name: 'Padres' },
    ARI: { emoji: '🐍', color: '#A71930', name: 'Diamondbacks' },
    COL: { emoji: '🏔️', color: '#333366', name: 'Rockies' },
  },

  getTeamInfo(abbr) {
    const a = (abbr || '').toUpperCase().replace(/\s+/g, '');
    return this.TEAMS[a] || { emoji: '⚾', color: '#4d9fff', name: abbr || '?'};
  },

  translateSide(side, homeTeam, awayTeam) {
    if (side === 'home') return homeTeam || 'Local';
    if (side === 'away') return awayTeam || 'Visitante';
    if (side === 'over') return 'Altas (Over)';
    if (side === 'under') return 'Bajas (Under)';
    if (side === 'nrfi') return 'NRFI (1ra Ent. sin Carreras)';
    if (side === 'yrfi') return 'YRFI (1ra Ent. con Carreras)';
    return side || '--';
  },

  translateFactor(name) {
    const map = {
      starterERA: 'ERA Abridor',
      starterFIP: 'FIP Abridor',
      teamOPS: 'OPS del Equipo',
      teamERA: 'ERA del Equipo',
      bullpenERA: 'ERA del Bullpen',
      recentForm: 'Racha Reciente (L10)',
      homeAdvantage: 'Ventaja de Localía',
      headToHead: 'Historial H2H',
      parkFactor: 'Factor de Estadio',
      restDays: 'Días de Descanso',
      platoonAdvantage: 'Ventaja Platoon',
      runDifferential: 'Diferencial de Carreras'
   };
    return map[name] || name;
  },

  /* -------------------------------------------------------
     FORMATTING HELPERS
     ------------------------------------------------------- */
  formatPercent(value) {
    if (typeof value !== 'number' || isNaN(value)) return '0.0%';
    return (value * 100).toFixed(1) + '%';
  },

  formatDecimal(value, places) {
    places = places || 3;
    if (typeof value !== 'number' || isNaN(value)) return '0.' + '0'.repeat(places);
    return value.toFixed(places);
  },

  /* -------------------------------------------------------
     UTILITY: CONFIDENCE STARS
     ------------------------------------------------------- */
  createConfidenceStars(count) {
    const c = Math.max(0, Math.min(5, Math.round(count || 0)));
    let html = '';
    for (let i = 0; i < 5; i++) {
      html += i < c
        ? '<span class="star filled">★</span>'
        : '<span class="star empty">☆</span>';
    }
    return `<span class="confidence-stars">${html}</span>`;
  },

  /* -------------------------------------------------------
     UTILITY: STAT COMPARISON BAR
     ------------------------------------------------------- */
  createStatBar(label, homeVal, awayVal, isInverted) {
    const hv = parseFloat(homeVal) || 0;
    const av = parseFloat(awayVal) || 0;
    const total = hv + av || 1;

    let homeBetter, awayBetter;
    if (isInverted) {
      homeBetter = hv < av;
      awayBetter = av < hv;
    } else {
      homeBetter = hv > av;
      awayBetter = av > hv;
    }

    const homeWidth = Math.max(10, Math.min(90, (hv / total) * 100));
    const awayWidth = 100 - homeWidth;

    const homeColor = homeBetter ? 'var(--accent-green)' : 'var(--text-secondary)';
    const awayColor = awayBetter ? 'var(--accent-green)' : 'var(--text-secondary)';

    return `
      <div class="stat-bar-row">
        <span class="stat-val home" style="color:${homeColor}">${typeof homeVal === 'number' ? homeVal.toFixed(3) : homeVal}</span>
        <div class="stat-bar-container">
          <div class="stat-bar-label">${label}</div>
          <div class="stat-bar-track">
            <div class="stat-bar-fill home" style="width:${homeWidth}%;background:${homeBetter ? 'var(--accent-green)' : 'rgba(255,255,255,0.15)'}"></div>
            <div class="stat-bar-fill away" style="width:${awayWidth}%;background:${awayBetter ? 'var(--accent-green)' : 'rgba(255,255,255,0.15)'}"></div>
          </div>
        </div>
        <span class="stat-val away" style="color:${awayColor}">${typeof awayVal === 'number' ? awayVal.toFixed(3) : awayVal}</span>
      </div>`;
  },

  /* -------------------------------------------------------
     UTILITY: LOADING SKELETON
     ------------------------------------------------------- */
  showLoading(containerId) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = `
      <div class="loading-skeleton">
        <div class="skeleton-line wide pulse"></div>
        <div class="skeleton-line medium pulse" style="animation-delay:.1s"></div>
        <div class="skeleton-line narrow pulse" style="animation-delay:.2s"></div>
        <div class="skeleton-line wide pulse" style="animation-delay:.3s"></div>
        <div class="skeleton-line medium pulse" style="animation-delay:.4s"></div>
      </div>`;
  },

  hideLoading(containerId) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const sk = el.querySelector('.loading-skeleton');
    if (sk) sk.remove();
  },

  showError(containerId, message) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = `
      <div class="error-message">
        <span class="error-icon">⚠️</span>
        <p>${message || 'Error al cargar datos'}</p>
      </div>`;
  },

  /* -------------------------------------------------------
     UTILITY: ANIMATE NUMBER
     ------------------------------------------------------- */
  animateNumber(element, from, to, duration, suffix) {
    if (!element) return;
    const start = performance.now();
    duration = duration || 800;
    suffix = suffix || '';

    function tick(now) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = from + (to - from) * eased;
      element.textContent = current.toFixed(1) + suffix;
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  },

  /* -------------------------------------------------------
     TAB SWITCHING
     ------------------------------------------------------- */
  switchGlobalView(viewId) {
    document.querySelectorAll('.global-view').forEach(el => {
      el.classList.remove('active');
      el.style.display = 'none';
    });
    document.querySelectorAll('.global-tab-btn').forEach(btn => btn.classList.remove('active'));

    const viewEl = document.getElementById('view-' + viewId) || document.getElementById(viewId);
    if (viewEl) {
      viewEl.classList.add('active');
      viewEl.style.display = 'block';
    }
    
    const btnEl = document.querySelector(`.global-tab-btn[onclick*="${viewId}"]`);
    if (btnEl) btnEl.classList.add('active');

    if (viewId === 'history' && typeof HistoryManager !== 'undefined') {
      this.renderHistoryView();
    }
  },

  showHistoryTab(tabName) {
    document.querySelectorAll('#view-history .tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
    });
    document.querySelectorAll('#view-history .history-panel').forEach(panel => {
      const isActive = panel.id === `tab-${tabName}`;
      panel.classList.toggle('active', isActive);
      panel.style.display = isActive ? 'block' : 'none';
      if (isActive) {
        panel.style.opacity = '0';
        panel.style.transform = 'translateY(8px)';
        setTimeout(() => {
          panel.style.transition = 'all 0.3s ease';
          panel.style.opacity = '1';
          panel.style.transform = 'translateY(0)';
        }, 10);
      }
    });
  },

  showTab(tabName) {
    this.activeTab = tabName;
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
    });
    document.querySelectorAll('.tab-panel').forEach(panel => {
      const isActive = panel.id === `tab-${tabName}`;
      panel.classList.toggle('active', isActive);
      panel.style.display = isActive ? 'block' : 'none';
      if (isActive) {
        panel.style.opacity = '0';
        panel.style.transform = 'translateY(8px)';
        requestAnimationFrame(() => {
          panel.style.transition = 'opacity .3s ease, transform .3s ease';
          panel.style.opacity = '1';
          panel.style.transform = 'translateY(0)';
        });
      }
    });
  },

  /* ===================================================================
     RENDER: GAMES LIST (sidebar)
     =================================================================== */
  renderGamesList(games, analyses) {
    const container = document.getElementById('games-list');
    if (!container) return;

    if (!games || games.length === 0) {
      container.innerHTML = `
        <div class="empty-state-small">
          <span class="empty-icon">📅</span>
          <p>No hay juegos programados para esta fecha</p>
        </div>`;
      return;
    }

    container.innerHTML = games.map(game => {
      const homeTeamName = (game.teams && game.teams.home && game.teams.home.team)
        ? game.teams.home.team.name : 'Local';
      const awayTeamName = (game.teams && game.teams.away && game.teams.away.team)
        ? game.teams.away.team.name : 'Visitante';
      const homeAbbr = this._extractAbbr(homeTeamName);
      const awayAbbr = this._extractAbbr(awayTeamName);
      const homeInfo = this.getTeamInfo(homeAbbr);
      const awayInfo = this.getTeamInfo(awayAbbr);

      const status = (game.status && game.status.abstractGameState) || 'Preview';
      const isLive = status === 'Live';
      const isFinal = status === 'Final';

      let scoreOrTime = '';
      if (isLive || isFinal) {
        const hs = game.teams && game.teams.home ? (game.teams.home.score || 0) : 0;
        const as = game.teams && game.teams.away ? (game.teams.away.score || 0) : 0;
        scoreOrTime = `<span class="game-score">${as} - ${hs}</span>`;
      } else {
        const gt = game.gameDate ? new Date(game.gameDate) : null;
        const timeStr = gt ? gt.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) : '--:--';
        scoreOrTime = `<span class="game-time">${timeStr}</span>`;
      }

      let statusBadge = '';
      if (isLive) {
        statusBadge = '<span class="status-badge live"><span class="pulse-dot"></span> EN VIVO</span>';
      } else if (isFinal) {
        statusBadge = '<span class="status-badge final">FINAL</span>';
      } else {
        statusBadge = '<span class="status-badge pregame">PRÓXIMO</span>';
      }

      const gamePk = game.gamePk;
      const analysis = analyses ? analyses[gamePk] : null;
      let probBar = '';
      if (analysis && analysis.compositeResult) {
        const hp = analysis.compositeResult.homeWinProb || 0.5;
        const hpPct = (hp * 100).toFixed(0);
        const apPct = ((1 - hp) * 100).toFixed(0);
        probBar = `
          <div class="prob-bar-mini">
            <div class="prob-bar-fill home" style="width:${hpPct}%;background:${homeInfo.color}"></div>
            <div class="prob-bar-fill away" style="width:${apPct}%;background:${awayInfo.color}"></div>
          </div>
          <div class="prob-labels-mini">
            <span>${hpPct}%</span><span>${apPct}%</span>
          </div>`;
      }

      const isSelected = this.selectedGamePk === gamePk;

      return `
        <div class="game-card ${isSelected ? 'selected' : ''} ${isLive ? 'live' : ''}"
             onclick="App.selectGame(${gamePk})" data-gamepk="${gamePk}" data-status="${status}">
          <div class="game-card-header" style="display:flex; justify-content: space-between; align-items:center; margin-bottom: 8px; width:100%;">
            ${statusBadge}
            ${!isLive && !isFinal ? scoreOrTime : ''}
          </div>
          <div class="game-card-teams" style="display:flex;flex-direction:column;gap:12px;margin:12px 0;width:100%;">
            <div style="display:flex;align-items:center;width:100%;">
              <img src="${this.getLogoUrl(awayAbbr)}" width="28" height="28" style="filter: drop-shadow(0 1px 3px rgba(0,0,0,0.5)); margin-right: 12px;">
              <span style="font-size:1.15rem;font-weight:700;color:var(--text-primary);letter-spacing:1px;">${awayAbbr}</span>
              ${isLive || isFinal ? `<span style="font-size:1.4rem;font-weight:800;color:var(--text-primary);margin-left:auto;">${game.teams && game.teams.away && game.teams.away.score !== undefined ? game.teams.away.score : 0}</span>` : ''}
            </div>
            <div style="display:flex;align-items:center;width:100%;">
              <img src="${this.getLogoUrl(homeAbbr)}" width="28" height="28" style="filter: drop-shadow(0 1px 3px rgba(0,0,0,0.5)); margin-right: 12px;">
              <span style="font-size:1.15rem;font-weight:700;color:var(--text-primary);letter-spacing:1px;">${homeAbbr}</span>
              ${isLive || isFinal ? `<span style="font-size:1.4rem;font-weight:800;color:var(--text-primary);margin-left:auto;">${game.teams && game.teams.home && game.teams.home.score !== undefined ? game.teams.home.score : 0}</span>` : ''}
            </div>
          </div>
          ${probBar}
        </div>`;
    }).join('');
  },

  /* ===================================================================
     RENDER: TOP PICKS BANNER
     =================================================================== */
  renderTopPicks(topPicks) {
    const container = document.getElementById('top-picks-banner');
    if (!container) return;

    if (!topPicks || topPicks.length === 0) {
      container.innerHTML = `
        <div class="no-picks-msg">
          <span>📭</span> No hay recomendaciones con valor suficiente hoy
        </div>`;
      return;
    }

    const typeIcons = {
      moneyline: '🎯',
      total: '📊',
      runline: '🎲',
      first5: '5️⃣',
      nrfi: '🛡️',
      first_inning_ou: '1️⃣'
     
};
    container.innerHTML = `
      <h2 style="margin: 0 0 16px 0; font-size: 1.4rem; font-weight: 700; color: var(--text-primary); text-align: center;">🏆 Top Picks del Día</h2>
      <div class="top-picks-scroll">
        ${topPicks.map(pick => {
          const icon = typeIcons[pick.type] || '⚾';
          const glow = pick.stars >= 4 ? 'glow-card' : '';
          return `
            <div class="top-pick-card ${glow}" onclick="App.selectGame(${pick.gamePk})">
              <div class="top-pick-header">
                <span class="pick-icon">${icon}</span>
                <span class="pick-matchup" style="display:flex;align-items:center;">
                  <img src="${this.getLogoUrl(pick.awayAbbr)}" width="18" height="18" style="margin-right:4px;"> 
                  ${pick.awayAbbr || '?'} @ 
                  <img src="${this.getLogoUrl(pick.homeAbbr)}" width="18" height="18" style="margin-left:4px;margin-right:4px;">
                  ${pick.homeAbbr || '?'}
                </span>
              </div>
              <div class="top-pick-body">
                <span class="pick-label">${pick.label}</span>
                <span class="pick-side">${this.translateSide(pick.side, pick.homeAbbr, pick.awayAbbr)}</span>
              </div>
              <div class="top-pick-footer">
                <span class="pick-edge" style="color:${pick.edge > 0.08 ? 'var(--accent-green)' : 'var(--accent-yellow)'}">${Recommender.formatEdge(pick.edge)}</span>
                ${this.createConfidenceStars(pick.stars)}
              </div>
            </div>`;
        }).join('')}
      </div>`;
  },

  /* ===================================================================
     RENDER: GAME DETAIL (main panel)
     =================================================================== */
  renderGameDetail(gamePk, analysis) {
    const detail = document.getElementById('detail-content');
    const empty = document.getElementById('detail-empty-state');
    if (!detail) return;

    if (empty) empty.style.display = 'none';
    detail.style.display = 'block';
    this.selectedGamePk = gamePk;

    if (!analysis) {
      detail.innerHTML = '<div class="error-message"><span class="error-icon">⚠️</span><p>No se pudo cargar el análisis</p></div>';
      return;
    }

    const gi = analysis.gameInfo || {}; 
    const homeAbbr = gi.homeAbbr || 'HOM';
    const awayAbbr = gi.awayAbbr || 'AWY';
    const homeInfo = this.getTeamInfo(homeAbbr);
    const awayInfo = this.getTeamInfo(awayAbbr);
    const homeRecord = gi.homeRecord || '';
    const awayRecord = gi.awayRecord || '';
    const venue = gi.venue || '';
    const weatherStr = analysis.weather ? this._weatherString(analysis.weather) : '';

    detail.innerHTML = `
      <div class="detail-header">
        <div class="matchup-header">
          <div class="matchup-team away" style="display:flex;align-items:center;">
            <img src="${this.getLogoUrl(awayAbbr)}" width="48" height="48" style="margin-right:12px;">
            <div>
              <h2 style="color:${awayInfo.color}">${gi.awayTeam || awayAbbr}</h2>
              <span class="record">${awayRecord}</span>
            </div>
          </div>
          <div class="matchup-vs">
            <span class="vs-text">VS</span>
          </div>
          <div class="matchup-team home" style="display:flex;align-items:center;justify-content:flex-end;">
            <div style="text-align:right">
              <h2 style="color:${homeInfo.color}">${gi.homeTeam || homeAbbr}</h2>
              <span class="record">${homeRecord}</span>
            </div>
            <img src="${this.getLogoUrl(homeAbbr)}" width="48" height="48" style="margin-left:12px;">
          </div>
        </div>
        <div class="matchup-meta">
          ${venue ? `<span>🏟️ ${venue}</span>` : ''}
          ${weatherStr ? `<span>${weatherStr}</span>` : ''}
        </div>
      </div>

      <div class="detail-tabs">
        <button class="tab-btn active" data-tab="analysis" onclick="UI.showTab('analysis')">📊 Análisis</button>
        <button class="tab-btn" data-tab="models" onclick="UI.showTab('models')">🧮 Modelos</button>
        <button class="tab-btn" data-tab="bets" onclick="UI.showTab('bets')">💰 Apuestas</button>
        <button class="tab-btn" data-tab="live" onclick="UI.showTab('live')">🔴 En Vivo</button>
        <button class="tab-btn" data-tab="h2h" onclick="UI.showTab('h2h')">🤝 H2H</button>
      </div>

      <div id="tab-analysis" class="tab-panel active" style="display:block">
        <div id="section-weather-park"></div>
        <div id="section-pitchers"></div>
        <div id="section-team-stats"></div>
        <div id="section-recent-form"></div>
        <div id="section-bullpen"></div>
      </div>
      <div id="tab-models" class="tab-panel" style="display:none">
        <div id="section-composite"></div>
        <div id="section-elo"></div>
        <div id="section-poisson"></div>
        <div id="section-logistic"></div>
      </div>
      <div id="tab-bets" class="tab-panel" style="display:none">
        <div id="section-bets"></div>
        <div id="section-ev-dashboard"></div>
        <div id="section-kelly"></div>
      </div>
      <div id="tab-live" class="tab-panel" style="display:none">
        <div id="section-live"></div>
      </div>
      <div id="tab-h2h" class="tab-panel" style="display:none">
        <div id="section-h2h"></div>
      </div>
    `;

    this.renderWeatherPark(analysis.weather, analysis.parkFactor);
    this.renderPitcherMatchup(analysis.homePitcher, analysis.awayPitcher);
    this.renderTeamStats(analysis.homeStats, analysis.awayStats, analysis);
    this.renderRecentForm(analysis.homeRecent, analysis.awayRecent);
    this.renderBullpenStatus(analysis.homeBullpen, analysis.awayBullpen);

    this.renderCompositeResult(analysis.compositeResult);
    this.renderEloModel(analysis.eloResult);
    this.renderPoissonModel(analysis.poissonResult);
    this.renderLogisticModel(analysis.logisticResult);

    this.renderBetRecommendations(analysis.bets);
    this.renderEVDashboard(analysis.bets);
    const bankrollInput = document.getElementById('bankroll-input');
    const bankroll = bankrollInput ? (parseFloat(bankrollInput.value) || 1000) : 1000;
    this.renderKellyResults(analysis.bets, bankroll);

    this.renderLiveMonitor(analysis.liveData, analysis.compositeResult);
    this.renderH2H(analysis.h2hData);

    this.showTab('analysis');
    this.switchGlobalView('game-detail');
  },

  /* ===================================================================
     ANALYSIS TAB: WEATHER & PARK
     =================================================================== */
  renderWeatherPark(weather, parkFactor) {
    const el = document.getElementById('section-weather-park');
    if (!el) return;

    const w = weather || {};
    const pf = parkFactor || {}; 

    const tempF = w.temp || w.temperature || null;
    const windSpeed = w.wind || w.windSpeed || null;
    const windDir = w.windDirection || '';
    const humidity = w.humidity || null;
    const condition = w.condition || w.sky || 'Desconocido';

    const conditionEmoji = this._weatherEmoji(condition);

    const runFactor = pf.overall || pf.runs || 1.0;
    const hrFactor = pf.hr || 1.0;
    const parkName = pf.name || '';

    let runFactorColor = 'var(--text-secondary)';
    let runFactorLabel = 'Neutral';
    if (runFactor > 1.05) { runFactorColor = 'var(--accent-green)'; runFactorLabel = 'Favorable bateadores'; }
    else if (runFactor < 0.95) { runFactorColor = 'var(--accent-red)'; runFactorLabel = 'Favorable pitchers'; }

    el.innerHTML = `
      <div class="analysis-section">
        <h3 class="section-title">🌤️ Clima y Estadio</h3>
        <div class="weather-park-grid">
          <div class="glass-card weather-card">
            <h4>Condiciones del Juego</h4>
            <div class="weather-details">
              <div class="weather-item">
                <span class="weather-emoji">${conditionEmoji}</span>
                <span class="weather-label">${condition}</span>
              </div>
              ${tempF !== null ? `
              <div class="weather-item">
                <span class="weather-emoji">🌡️</span>
                <span class="weather-value">${tempF}°F</span>
                <span class="weather-label">Temperatura</span>
              </div>` : ''}
              ${windSpeed !== null ? `
              <div class="weather-item">
                <span class="weather-emoji">💨</span>
                <span class="weather-value">${windSpeed} mph ${windDir}</span>
                <span class="weather-label">Viento</span>
              </div>` : ''}
              ${humidity !== null ? `
              <div class="weather-item">
                <span class="weather-emoji">💧</span>
                <span class="weather-value">${humidity}%</span>
                <span class="weather-label">Humedad</span>
              </div>` : ''}
            </div>
          </div>
          <div class="glass-card park-card">
            <h4>🏟️ ${parkName || 'Estadio'}</h4>
            <div class="park-factors">
              <div class="park-factor-item">
                <span class="factor-label">Factor de Carreras</span>
                <span class="factor-value" style="color:${runFactorColor}; font-size:1.5rem;font-weight:700">${runFactor.toFixed(2)}</span>
                <span class="factor-desc" style="color:${runFactorColor}">${runFactorLabel}</span>
              </div>
              <div class="park-factor-item">
                <span class="factor-label">Factor de HR</span>
                <span class="factor-value" style="color:${hrFactor > 1.05 ? 'var(--accent-green)' : hrFactor < 0.95 ? 'var(--accent-red)' : 'var(--text-secondary)'}; font-size:1.5rem;font-weight:700">${hrFactor.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>`;
  },

  _weatherEmoji(condition) {
    const c = (condition || '').toLowerCase();
    if (c.includes('sun') || c.includes('clear') || c.includes('solea')) return '☀️';
    if (c.includes('partly') || c.includes('parcial')) return '🌤️';
    if (c.includes('cloud') || c.includes('nub')) return '⛅';
    if (c.includes('rain') || c.includes('lluv') || c.includes('shower')) return '🌧️';
    if (c.includes('storm') || c.includes('torment')) return '⛈️';
    if (c.includes('snow') || c.includes('nieve')) return '🌨️';
    if (c.includes('fog') || c.includes('niebla')) return '🌫️';
    if (c.includes('dome') || c.includes('roof') || c.includes('tech')) return '🏠';
    return '🌤️';
  },

  _weatherString(weather) {
    if (!weather) return '';
    const parts = [];
    const e = this._weatherEmoji(weather.condition || weather.sky || '');
    if (weather.temp || weather.temperature) parts.push(`${e} ${weather.temp || weather.temperature}°F`);
    if (weather.wind || weather.windSpeed) parts.push(`💨 ${weather.wind || weather.windSpeed}mph`);
    return parts.join(' · ');
  },

  /* ===================================================================
     ANALYSIS TAB: PITCHER MATCHUP
     =================================================================== */
  renderPitcherMatchup(homePitcher, awayPitcher) {
    const el = document.getElementById('section-pitchers');
    if (!el) return;

    const hp = homePitcher || {};
    const ap = awayPitcher || {}; 

    const stats = [
      { label: 'ERA', key: 'era', inv: true },
      { label: 'FIP', key: 'fip', inv: true },
      { label: 'WHIP', key: 'whip', inv: true },
      { label: 'K/9', key: 'k9', inv: false },
      { label: 'BB/9', key: 'bb9', inv: true },
      { label: 'IP', key: 'ip', inv: false },
    ];

    const getVal = (pitcher, key) => {
      const aliases = { era: ['era', 'ERA', 'earnedRunAverage'], fip: ['fip', 'FIP'], whip: ['whip', 'WHIP'], k9: ['k9', 'strikeoutsPer9Inn', 'kPer9'], bb9: ['bb9', 'walksPer9Inn', 'bbPer9'], ip: ['ip', 'inningsPitched', 'IP']};
      const keys = aliases[key] || [key];
      for (const k of keys) {
        if (pitcher[k] !== undefined && pitcher[k] !== null) return parseFloat(pitcher[k]);
      }
      return null;
    };

    el.innerHTML = `
      <div class="analysis-section">
        <h3 class="section-title">⚾ Duelo de Pitchers</h3>
        <div class="pitcher-matchup-grid">
          <div class="glass-card pitcher-card">
            <div class="pitcher-name">${hp.fullName || hp.name || 'Por definir'}</div>
            <div class="pitcher-record">${hp.wins || 0}-${hp.losses || 0}</div>
            <div class="pitcher-stats-grid">
              ${stats.map(s => {
                const v = getVal(hp, s.key);
                return `<div class="pitcher-stat"><span class="stat-label">${s.label}</span><span class="stat-value">${v !== null ? v.toFixed(2) : '--'}</span></div>`;
              }).join('')}
            </div>
          </div>
          <div class="vs-divider">
            <span>VS</span>
          </div>
          <div class="glass-card pitcher-card">
            <div class="pitcher-name">${ap.fullName || ap.name || 'Por definir'}</div>
            <div class="pitcher-record">${ap.wins || 0}-${ap.losses || 0}</div>
            <div class="pitcher-stats-grid">
              ${stats.map(s => {
                const v = getVal(ap, s.key);
                return `<div class="pitcher-stat"><span class="stat-label">${s.label}</span><span class="stat-value">${v !== null ? v.toFixed(2) : '--'}</span></div>`;
              }).join('')}
            </div>
          </div>
        </div>
        <div class="pitcher-comparison-bars">
          ${stats.map(s => {
            const hv = getVal(hp, s.key);
            const av = getVal(ap, s.key);
            if (hv === null && av === null) return '';
            return this.createStatBar(s.label, hv || 0, av || 0, s.inv);
          }).join('')}
        </div>
      </div>`;
  },

  /* ===================================================================
     ANALYSIS TAB: TEAM STATS
     =================================================================== */
  renderTeamStats(homeStats, awayStats, analysis) {
    const el = document.getElementById('section-team-stats');
    if (!el) return;

    const hs = homeStats || {};
    const as = awayStats || {}; 

    const hHit = hs.hitting || hs;
    const aHit = as.hitting || as;
    const hPitch = hs.pitching || hs;
    const aPitch = as.pitching || as;

    const homeTeamName = (analysis && analysis.gameInfo) ? analysis.gameInfo.homeTeam : 'Local';
    const awayTeamName = (analysis && analysis.gameInfo) ? analysis.gameInfo.awayTeam : 'Visitante';

    const statRows = [
      { label: 'AVG', home: hHit.avg || hHit.battingAverage, away: aHit.avg || aHit.battingAverage, inv: false },
      { label: 'OPS', home: hHit.ops || hHit.OPS, away: aHit.ops || aHit.OPS, inv: false },
      { label: 'OBP', home: hHit.obp || hHit.onBasePercentage, away: aHit.obp || aHit.onBasePercentage, inv: false },
      { label: 'SLG', home: hHit.slg || hHit.sluggingPercentage, away: aHit.slg || aHit.sluggingPercentage, inv: false },
      { label: 'R/G', home: hHit.runsPerGame || hHit.rpg, away: aHit.runsPerGame || aHit.rpg, inv: false },
      { label: 'HR/G', home: hHit.hrPerGame || hHit.hrpg, away: aHit.hrPerGame || aHit.hrpg, inv: false },
      { label: 'ERA', home: hPitch.era || hPitch.ERA, away: aPitch.era || aPitch.ERA, inv: true },
      { label: 'WHIP', home: hPitch.whip || hPitch.WHIP, away: aPitch.whip || aPitch.WHIP, inv: true },
    ];

    el.innerHTML = `
      <div class="analysis-section">
        <h3 class="section-title">📊 Comparación de Equipos</h3>
        <div class="glass-card">
          <div class="team-stats-header">
            <span class="header-home">Local (${homeTeamName})</span>
            <span class="header-stat">Estadística</span>
            <span class="header-away">Visitante (${awayTeamName})</span>
          </div>
          <div class="team-stats-bars">
            ${statRows.map(r => {
              const hv = parseFloat(r.home) || 0;
              const av = parseFloat(r.away) || 0;
              return this.createStatBar(r.label, hv, av, r.inv);
            }).join('')}
          </div>
        </div>
      </div>`;
  },

  /* ===================================================================
     ANALYSIS TAB: RECENT FORM
     =================================================================== */
  renderRecentForm(homeRecent, awayRecent) {
    const el = document.getElementById('section-recent-form');
    if (!el) return;

    const renderTeamForm = (recent, teamLabel) => {
      if (!recent || !Array.isArray(recent) || recent.length === 0) {
        return `<div class="glass-card form-card"><h4>${teamLabel}</h4><p class="no-data">Sin datos recientes</p></div>`;
      }

      let wins = 0, losses = 0, runsScored = 0, runsAllowed = 0;
      const dots = recent.slice(0, 10).map(g => {
        const isWin = g.isWinner || g.result === 'W';
        if (isWin) wins++; else losses++;
        runsScored += g.runsScored || g.runs || 0;
        runsAllowed += g.runsAllowed || g.oppRuns || 0;
        return `<span class="form-dot ${isWin ? 'win' : 'loss'}">${isWin ? 'W' : 'L'}</span>`;
      }).join('');

      const totalGames = wins + losses || 1;
      const rsPerGame = (runsScored / totalGames).toFixed(1);
      const raPerGame = (runsAllowed / totalGames).toFixed(1);

      const recent5Wins = recent.slice(0, 5).filter(g => g.isWinner || g.result === 'W').length;
      const older5Wins = recent.slice(5, 10).filter(g => g.isWinner || g.result === 'W').length;
      let trend = '→';
      let trendColor = 'var(--text-secondary)';
      if (recent5Wins > older5Wins + 1) { trend = '↑'; trendColor = 'var(--accent-green)'; }
      else if (recent5Wins < older5Wins - 1) { trend = '↓'; trendColor = 'var(--accent-red)'; }

      return `
        <div class="glass-card form-card">
          <h4>${teamLabel}</h4>
          <div class="form-dots">${dots}</div>
          <div class="form-stats">
            <span class="form-record">${wins}-${losses}</span>
            <span class="form-rs">⚾ ${rsPerGame} CA/J</span>
            <span class="form-ra">🛡️ ${raPerGame} CP/J</span>
            <span class="form-trend" style="color:${trendColor}; font-size:1.4rem">${trend}</span>
          </div>
        </div>`;
     

    };

    el.innerHTML = `
      <div class="analysis-section">
        <h3 class="section-title">📈 Forma Reciente (Últimos 10)</h3>
        <div class="form-grid">
          ${renderTeamForm(homeRecent, 'Local')}
          ${renderTeamForm(awayRecent, 'Visitante')}
        </div>
      </div>`;
  },

  /* ===================================================================
     ANALYSIS TAB: BULLPEN STATUS
     =================================================================== */
  renderBullpenStatus(homeBullpen, awayBullpen) {
    const el = document.getElementById('section-bullpen');
    if (!el) return;

    const renderBullpen = (bp, label) => {
      if (!bp) return `<div class="glass-card bullpen-card"><h4>${label}</h4><p class="no-data">Sin datos de bullpen</p></div>`;

      const era = bp.era || bp.ERA || 4.0;
      const innings3d = bp.inningsLast3Days || bp.recentInnings || 0;

      let fatigueLevel = 'fresh';
      let fatigueLabel = 'Fresco';
      let fatiguePct = 20;
      let fatigueColor = 'var(--accent-green)';
      if (innings3d > 12) {
        fatigueLevel = 'fatigued'; fatigueLabel = 'Fatigado'; fatiguePct = 90; fatigueColor = 'var(--accent-red)';
      } else if (innings3d > 7) {
        fatigueLevel = 'moderate'; fatigueLabel = 'Moderado'; fatiguePct = 55; fatigueColor = 'var(--accent-yellow)';
      } else if (innings3d > 3) {
        fatiguePct = 35; fatigueLabel = 'Listo';
      }

      return `
        <div class="glass-card bullpen-card">
          <h4>${label}</h4>
          <div class="bullpen-stats">
            <div class="bullpen-stat">
              <span class="stat-name">ERA Bullpen</span>
              <span class="stat-number" style="color:${era < 3.5 ? 'var(--accent-green)' : era > 4.5 ? 'var(--accent-red)' : 'var(--text-primary)'}">${era.toFixed(2)}</span>
            </div>
            <div class="bullpen-stat">
              <span class="stat-name">IP Últimos 3 Días</span>
              <span class="stat-number">${innings3d.toFixed(1)}</span>
            </div>
          </div>
          <div class="fatigue-gauge">
            <span class="fatigue-label">Fatiga: <strong style="color:${fatigueColor}">${fatigueLabel}</strong></span>
            <div class="fatigue-bar-track">
              <div class="fatigue-bar-fill" style="width:${fatiguePct}%;background:linear-gradient(90deg, var(--accent-green) 0%, var(--accent-yellow) 50%, var(--accent-red) 100%)"></div>
              <div class="fatigue-marker" style="left:${fatiguePct}%"></div>
            </div>
          </div>
        </div>`;
     

    };
    el.innerHTML = `
      <div class="analysis-section">
        <h3 class="section-title">💪 Estado del Bullpen</h3>
        <div class="bullpen-grid">
          ${renderBullpen(homeBullpen, 'Bullpen Local')}
          ${renderBullpen(awayBullpen, 'Bullpen Visitante')}
        </div>
      </div>`;
  },

  /* ===================================================================
     MODELS TAB: COMPOSITE RESULT
     =================================================================== */
  renderCompositeResult(composite) {
    const el = document.getElementById('section-composite');
    if (!el) return;

    if (!composite) {
      el.innerHTML = '<div class="glass-card"><p class="no-data">Modelo compuesto no disponible</p></div>';
      return;
    }

    const homeProb = composite.homeWinProb || 0.5;
    const awayProb = composite.awayWinProb || (1 - homeProb);
    const confidence = composite.confidence || 0.5;
    const consensus = composite.consensus || 'MODERADO';

    const homeDeg = homeProb * 360;
    const homePercent = (homeProb * 100).toFixed(1);
    const awayPercent = (awayProb * 100).toFixed(1);

    let consensusBadgeColor = 'var(--accent-yellow)';
    let consensusLabel = consensus;
    if (typeof consensus === 'string') {
      const c = consensus.toUpperCase();
      if (c === 'FUERTE' || c === 'STRONG') {
        consensusBadgeColor = 'var(--accent-green)';
        consensusLabel = 'FUERTE';
      } else if (c === 'DIVIDIDO' || c === 'SPLIT') {
        consensusBadgeColor = 'var(--accent-red)';
        consensusLabel = 'DIVIDIDO';
      } else {
        consensusLabel = 'MODERADO';
      }
    } else if (typeof consensus === 'number') {
      if (consensus > 0.7) { consensusBadgeColor = 'var(--accent-green)'; consensusLabel = 'FUERTE'; }
      else if (consensus < 0.4) { consensusBadgeColor = 'var(--accent-red)'; consensusLabel = 'DIVIDIDO'; }
      else { consensusLabel = 'MODERADO'; }
    }

    const stars = Math.round(confidence * 5);

    el.innerHTML = `
      <div class="analysis-section">
        <h3 class="section-title">🎯 Modelo Compuesto (Ensemble)</h3>
        <div class="glass-card composite-card">
          <div class="composite-center">
            <div class="donut-chart" style="background: conic-gradient(var(--accent-green) 0deg ${homeDeg}deg, var(--accent-blue) ${homeDeg}deg 360deg)">
              <div class="donut-hole">
                <span class="donut-value" id="composite-prob-value">${homePercent}%</span>
                <span class="donut-label">Local</span>
              </div>
            </div>
            <div class="composite-probs">
              <div class="prob-item home">
                <span class="prob-label">Local</span>
                <span class="prob-value" style="color:var(--accent-green)">${homePercent}%</span>
              </div>
              <div class="prob-item away">
                <span class="prob-label">Visitante</span>
                <span class="prob-value" style="color:var(--accent-blue)">${awayPercent}%</span>
              </div>
            </div>
          </div>
          <div class="composite-footer">
            <div class="confidence-display">
              <span>Confianza:</span>
              ${this.createConfidenceStars(stars)}
            </div>
            <div class="consensus-badge" style="background:${consensusBadgeColor}20;color:${consensusBadgeColor}; border:1px solid ${consensusBadgeColor}">
              ${consensusLabel}
            </div>
          </div>
        </div>
      </div>`;
  },

  /* ===================================================================
     MODELS TAB: ELO MODEL
     =================================================================== */
  renderEloModel(eloResult) {
    const el = document.getElementById('section-elo');
    if (!el) return;

    if (!eloResult) {
      el.innerHTML = '<div class="glass-card"><p class="no-data">Modelo Elo no disponible</p></div>';
      return;
    }

    const homeRating = eloResult.homeRating || eloResult.homeElo || 1500;
    const awayRating = eloResult.awayRating || eloResult.awayElo || 1500;
    const homeProb = eloResult.homeWinProb || 0.5;
    const awayProb = 1 - homeProb;
    const pitcherAdj = eloResult.pitcherAdjustment || 0;

    const homePct = (homeProb * 100).toFixed(1);
    const awayPct = (awayProb * 100).toFixed(1);

    el.innerHTML = `
      <div class="analysis-section">
        <h3 class="section-title">📈 Modelo Elo</h3>
        <div class="glass-card">
          <div class="elo-ratings">
            <div class="elo-team">
              <span class="elo-label">Local</span>
              <span class="elo-number" style="color:var(--accent-green)">${Math.round(homeRating)}</span>
            </div>
            <div class="elo-vs">ELO</div>
            <div class="elo-team">
              <span class="elo-label">Visitante</span>
              <span class="elo-number" style="color:var(--accent-blue)">${Math.round(awayRating)}</span>
            </div>
          </div>
          <div class="prob-bar-full">
            <div class="prob-bar-segment home" style="width:${homePct}%;background:var(--accent-green)">
              <span>${homePct}%</span>
            </div>
            <div class="prob-bar-segment away" style="width:${awayPct}%;background:var(--accent-blue)">
              <span>${awayPct}%</span>
            </div>
          </div>
          ${pitcherAdj !== 0 ? `
          <div class="pitcher-adj">
            <span>Ajuste por Pitcher: <strong style="color:${pitcherAdj > 0 ? 'var(--accent-green)' : 'var(--accent-red)'}">${pitcherAdj > 0 ? '+' : ''}${pitcherAdj}</strong> pts</span>
          </div>` : ''}
        </div>
      </div>`;
  },

  /* ===================================================================
     MODELS TAB: POISSON MODEL
     =================================================================== */
  renderPoissonModel(poissonResult) {
    const el = document.getElementById('section-poisson');
    if (!el) return;

    if (!poissonResult) {
      el.innerHTML = '<div class="glass-card"><p class="no-data">Modelo Poisson no disponible</p></div>';
      return;
    }

    const homeExp = poissonResult.lambdaHome || 0;
    const awayExp = poissonResult.lambdaAway || 0;
    const totalExp = poissonResult.expectedTotal || (homeExp + awayExp);
    const mostLikely = poissonResult.mostLikelyScore || { home: Math.round(homeExp), away: Math.round(awayExp)  
};
    let gridHTML = '';
    if (poissonResult.scoreGrid && poissonResult.scoreGrid.length) {
      const grid = poissonResult.scoreGrid;
      const maxProb = Math.max(...grid.flat());

      gridHTML = `
        <div class="poisson-grid-container">
          <div class="poisson-grid-label-top">← Carreras Visitante →</div>
          <div class="poisson-grid-wrapper">
            <div class="poisson-grid-label-left">← Carreras Local →</div>
            <table class="poisson-grid">
              <thead>
                <tr>
                  <th></th>
                  ${Array.from({ length: Math.min(grid[0].length, 10) }, (_, i) => `<th>${i}</th>`).join('')}
                </tr>
              </thead>
              <tbody>
                ${grid.slice(0, 10).map((row, h) => `
                  <tr>
                    <th>${h}</th>
                    ${row.slice(0, 10).map((p, a) => {
                      const intensity = maxProb > 0 ? p / maxProb : 0;
                      const alpha = Math.max(0.05, intensity);
                      const isLikely = h === mostLikely.home && a === mostLikely.away;
                      const bg = isLikely
                        ? 'var(--accent-green)'
                        : `rgba(77, 159, 255, ${alpha.toFixed(2)})`;
                      const textColor = intensity > 0.5 || isLikely ? '#fff' : 'var(--text-secondary)';
                      return `<td style="background:${bg}; color:${textColor}" title="${h}-${a}: ${(p * 100).toFixed(1)}%">${(p * 100).toFixed(1)}</td>`;
                    }).join('')}
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>`;
    }

    el.innerHTML = `
      <div class="analysis-section">
        <h3 class="section-title">🎲 Modelo de Poisson</h3>
        <div class="glass-card">
          <div class="poisson-summary">
            <div class="poisson-expected">
              <div class="expected-item">
                <span class="expected-label">Carreras Esperadas Local</span>
                <span class="expected-value" style="color:var(--accent-green)">${homeExp.toFixed(2)}</span>
              </div>
              <div class="expected-item">
                <span class="expected-label">Carreras Esperadas Visitante</span>
                <span class="expected-value" style="color:var(--accent-blue)">${awayExp.toFixed(2)}</span>
              </div>
              <div class="expected-item total">
                <span class="expected-label">Total Esperado</span>
                <span class="expected-value" style="color:var(--accent-yellow)">${totalExp.toFixed(2)}</span>
              </div>
            </div>
            <div class="most-likely-score">
              <span class="mls-label">Marcador Más Probable</span>
              <span class="mls-value">${mostLikely.away || 0} - ${mostLikely.home || 0}</span>
            </div>
          </div>
          ${gridHTML}
        </div>
      </div>`;
  },

  /* ===================================================================
     MODELS TAB: LOGISTIC MODEL
     =================================================================== */
  renderLogisticModel(logisticResult) {
    const el = document.getElementById('section-logistic');
    if (!el) return;

    if (!logisticResult) {
      el.innerHTML = '<div class="glass-card"><p class="no-data">Modelo Logístico no disponible</p></div>';
      return;
    }

    const factors = logisticResult.factorBreakdown || [];
    const sorted = [...factors].sort((a, b) => Math.abs(b.contribution || 0) - Math.abs(a.contribution || 0));

    const maxContribution = sorted.length ? Math.max(...sorted.map(f => Math.abs(f.contribution || 0)), 0.01) : 1;

    el.innerHTML = `
      <div class="analysis-section">
        <h3 class="section-title">🧮 Modelo Logístico (Multi-Factor)</h3>
        <div class="glass-card">
          <div class="logistic-prob">
            <span>Probabilidad Local: </span>
            <strong style="color:var(--accent-green);font-size:1.3rem">${this.formatPercent(logisticResult.homeWinProb || 0.5)}</strong>
          </div>
          <table class="factor-table">
            <thead>
              <tr>
                <th>Factor</th>
                <th>Local</th>
                <th>Visitante</th>
                <th>Ventaja</th>
                <th>Peso</th>
                <th>Contribución</th>
              </tr>
            </thead>
            <tbody>
              ${sorted.map(f => {
                const contribution = f.contribution || 0;
                const absC = Math.abs(contribution);
                const barWidth = maxContribution > 0 ? (absC / maxContribution * 100).toFixed(0) : 0;
                const barColor = contribution > 0 ? 'var(--accent-green)' : 'var(--accent-blue)';
                const arrow = contribution > 0.01 ? '← Local' : contribution < -0.01 ? 'Visitante →' : '—';
                const arrowColor = contribution > 0.01 ? 'var(--accent-green)' : contribution < -0.01 ? 'var(--accent-blue)' : 'var(--text-secondary)';

                const hv = f.homeValue !== undefined ? (typeof f.homeValue === 'number' ? f.homeValue.toFixed(3) : f.homeValue) : '--';
                const av = f.awayValue !== undefined ? (typeof f.awayValue === 'number' ? f.awayValue.toFixed(3) : f.awayValue) : '--';

                return `
                  <tr class="${absC > maxContribution * 0.5 ? 'factor-dominant' : ''}">
                    <td class="factor-name">${this.translateFactor(f.name) || 'Factor'}</td>
                    <td>${hv}</td>
                    <td>${av}</td>
                    <td style="color:${arrowColor}">${arrow}</td>
                    <td>${((f.weight || 0) * 100).toFixed(0)}%</td>
                    <td>
                      <div class="contribution-bar-container">
                        <div class="contribution-bar" style="width:${barWidth}%;background:${barColor}"></div>
                        <span class="contribution-value">${contribution > 0 ? '+' : ''}${(contribution * 100).toFixed(1)}%</span>
                      </div>
                    </td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  },

  /* ===================================================================
     BETS TAB: BET RECOMMENDATIONS
     =================================================================== */
  renderBetRecommendations(bets) {
    const el = document.getElementById('section-bets');
    if (!el) return;

    if (!bets || bets.length === 0) {
      el.innerHTML = `<div class="glass-card"><p class="no-data">No hay apuestas para analizar</p></div>`;
      return;
    }

    const typeIcons = {
      moneyline: '🎯', total: '📊', runline: '🎲',
      first5: '5️⃣', nrfi: '🛡️', first_inning_ou: '1️⃣'
     
};
    el.innerHTML = `
      <div class="analysis-section">
        <h3 class="section-title">💰 Recomendaciones de Apuestas</h3>
        <div class="bets-grid">
          ${bets.map(bet => {
            const icon = typeIcons[bet.type] || '⚾';
            const isRec = bet.recommended;
            const isHighValue = bet.edge > 0.08;

            const edgeColor = bet.edge > 0.05 ? 'var(--accent-green)' : bet.edge > 0.03 ? 'var(--accent-yellow)' : 'var(--text-secondary)';

            return `
              <div class="glass-card bet-card ${isRec ? 'recommended' : 'no-value'} ${isHighValue ? 'high-value' : ''}">
                ${isHighValue ? '<span class="valor-badge">🔥 VALOR ALTO</span>' : ''}
                <div class="bet-header">
                  <span class="bet-icon">${icon}</span>
                  <span class="bet-type-name">${bet.label || bet.type}</span>
                </div>
                <div class="bet-side">${this.translateSide(bet.side, bet.gameInfo ? bet.gameInfo.homeAbbr : 'LOC', bet.gameInfo ? bet.gameInfo.awayAbbr : 'VIS')}</div>
                <div class="bet-model-prob">
                  <span class="prob-big">${this.formatPercent(bet.modelProb)}</span>
                  <span class="prob-label">Prob. Modelo</span>
                </div>
                <div class="bet-market">
                  <span class="market-odds">${bet.odds ? Recommender.formatOdds(bet.odds) : 'N/A'}</span>
                  <span class="market-label">Odds Mercado</span>
                </div>
                <div class="bet-edge" style="color:${edgeColor}">
                  <span class="edge-value">${Recommender.formatEdge(bet.edge)}</span>
                  <span class="edge-label">Ventaja</span>
                </div>
                <div class="bet-ev">
                  <span class="ev-value" style="color:${bet.ev > 0 ? 'var(--accent-green)' : 'var(--accent-red)'}">EV: ${bet.odds === 'S/C' ? 'S/C' : (bet.ev > 0 ? '+' : '') + (bet.ev * 100).toFixed(1) + '%'}</span>
                </div>
                <div class="bet-confidence">
                  ${this.createConfidenceStars(bet.stars)}
                </div>
                ${bet.kellyFraction > 0 ? `
                <div class="bet-kelly">
                  <span class="kelly-label">Kelly:</span>
                  <span class="kelly-value">${(bet.kellyFraction * 100).toFixed(1)}%</span>
                </div>` : ''}
                ${!isRec ? '<div class="no-value-overlay"><span>Sin Valor</span></div>' : ''}
              </div>`;
          }).join('')}
        </div>
      </div>`;
  },

  /* ===================================================================
     BETS TAB: EV DASHBOARD
     =================================================================== */
  renderEVDashboard(bets) {
    const el = document.getElementById('section-ev-dashboard');
    if (!el) return;

    const recBets = (bets || []).filter(b => b.recommended);
    if (recBets.length === 0) {
      el.innerHTML = `<div class="glass-card"><p class="no-data">No hay apuestas con EV positivo para mostrar</p></div>`;
      return;
    }

    el.innerHTML = `
      <div class="analysis-section">
        <h3 class="section-title">📊 Dashboard de Valor Esperado</h3>
        <div class="glass-card">
          <div class="ev-bars">
            ${recBets.map(bet => {
              const modelW = Math.min(95, Math.max(5, bet.modelProb * 100));
              const marketW = Math.min(95, Math.max(5, bet.marketProb * 100));
              const gapW = Math.abs(modelW - marketW);

              return `
                <div class="ev-bar-row">
                  <div class="ev-bar-label">${bet.label}</div>
                  <div class="ev-bar-container">
                    <div class="ev-bar model" style="width:${modelW}%;" title="Modelo: ${this.formatPercent(bet.modelProb)}">
                      <span>${this.formatPercent(bet.modelProb)}</span>
                    </div>
                    <div class="ev-bar market" style="width:${marketW}%;" title="Mercado: ${this.formatPercent(bet.marketProb)}">
                      <span>${this.formatPercent(bet.marketProb)}</span>
                    </div>
                    ${gapW > 2 ? `<div class="ev-gap" style="left:${Math.min(modelW, marketW)}%;width:${gapW}%">
                      <span class="gap-label">${Recommender.formatEdge(bet.edge)}</span>
                    </div>` : ''}
                  </div>
                </div>`;
            }).join('')}
          </div>
          <div class="ev-legend">
            <span class="legend-item"><span class="legend-dot" style="background:var(--accent-green)"></span> Modelo</span>
            <span class="legend-item"><span class="legend-dot" style="background:var(--accent-blue)"></span> Mercado</span>
            <span class="legend-item"><span class="legend-dot" style="background:var(--accent-yellow)"></span> Ventaja</span>
          </div>
        </div>
      </div>`;
  },

  /* ===================================================================
     BETS TAB: KELLY RESULTS
     =================================================================== */
  renderKellyResults(bets, bankroll) {
    const el = document.getElementById('section-kelly');
    if (!el) return;

    bankroll = bankroll || 1000;
    const recBets = (bets || []).filter(b => b.recommended && b.kellyFraction > 0);

    if (recBets.length === 0) {
      el.innerHTML = `<div class="glass-card"><p class="no-data">No hay apuestas recomendadas para Kelly Criterion</p></div>`;
      return;
    }

    let totalExposure = 0;
    const rows = recBets.map(bet => {
      const amount = (bet.kellyFraction * bankroll).toFixed(0);
      const pctStr = (bet.kellyFraction * 100).toFixed(1);
      totalExposure += bet.kellyFraction;
      return `
        <tr>
          <td>${bet.label}</td>
          <td>${this.translateSide(bet.side, bet.gameInfo ? bet.gameInfo.homeAbbr : 'LOC', bet.gameInfo ? bet.gameInfo.awayAbbr : 'VIS')}</td>
          <td>$${amount}</td>
          <td>${pctStr}%</td>
          <td style="color:${bet.ev > 0 ? 'var(--accent-green)' : 'var(--accent-red)'}">
            ${bet.ev > 0 ? '+' : ''}${(bet.ev * 100).toFixed(1)}%
          </td>
        </tr>`;
    }).join('');

    el.innerHTML = `
      <div class="analysis-section">
        <h3 class="section-title">🎰 Kelly Criterion (25% Fraccional)</h3>
        <div class="glass-card">
          <div class="kelly-bankroll">
            <span>Bankroll: <strong>$${bankroll.toLocaleString()}</strong></span>
          </div>
          <table class="kelly-table">
            <thead>
              <tr>
                <th>Apuesta</th>
                <th>Lado</th>
                <th>Monto</th>
                <th>% Bankroll</th>
                <th>EV</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
            <tfoot>
              <tr>
                <td colspan="2"><strong>Exposición Total</strong></td>
                <td><strong>$${(totalExposure * bankroll).toFixed(0)}</strong></td>
                <td><strong>${(totalExposure * 100).toFixed(1)}%</strong></td>
                <td></td>
              </tr>
            </tfoot>
          </table>
          ${totalExposure > 0.2 ? `
          <div class="kelly-warning">
            ⚠️ Exposición alta (>${(totalExposure * 100).toFixed(0)}% del bankroll). Considere reducir posiciones.
          </div>` : ''}
        </div>
      </div>`;
  },

  /* ===================================================================
     LIVE TAB: LIVE MONITOR
     =================================================================== */
  renderLiveMonitor(liveData, initialProbs) {
    const el = document.getElementById('section-live');
    if (!el) return;

    if (!liveData || !liveData.isLive) {
      el.innerHTML = `
        <div class="analysis-section">
          <h3 class="section-title">🔴 Monitor en Vivo</h3>
          <div class="glass-card live-not-started">
            <span class="live-waiting-icon">⏳</span>
            <p>El juego aún no ha comenzado</p>
            <p class="live-hint">Los datos en vivo aparecerán automáticamente cuando inicie el juego</p>
          </div>
        </div>`;
      return;
    }

    const analysis = window.app && window.app.analyses ? window.app.analyses[this.selectedGamePk] : null;
    const homeTeamName = analysis && analysis.gameInfo && analysis.gameInfo.homeTeam ? analysis.gameInfo.homeTeam : 'Local';
    const awayTeamName = analysis && analysis.gameInfo && analysis.gameInfo.awayTeam ? analysis.gameInfo.awayTeam : 'Visitante';
    const homeAbbr = analysis && analysis.gameInfo && analysis.gameInfo.homeAbbr ? analysis.gameInfo.homeAbbr : 'LOC';
    const awayAbbr = analysis && analysis.gameInfo && analysis.gameInfo.awayAbbr ? analysis.gameInfo.awayAbbr : 'VIS';

    const ld = liveData;
    const homeScore = ld.homeScore || 0;
    const awayScore = ld.awayScore || 0;
    const inning = ld.inning || 1;
    const halfInning = ld.isTopInning ? 'Alta' : 'Baja';
    const outs = ld.outs || 0;

    const runners = ld.runners || {}; 
    const r1 = runners.first || false;
    const r2 = runners.second || false;
    const r3 = runners.third || false;

    const currentWinProb = ld.homeWinProb || 0.5;
    const initialWinProb = (initialProbs && initialProbs.homeWinProb) || 0.5;
    const probChange = currentWinProb - initialWinProb;

    let cashOutClass = 'maintain';
    let cashOutIcon = '🟢';
    let cashOutTitle = 'MANTENER - Tu posición es fuerte';
    let cashOutText = 'La probabilidad se mantiene favorable. Continúa con tu posición.';

    if (probChange < -0.30) {
      cashOutClass = 'exit';
      cashOutIcon = '🔴';
      cashOutTitle = 'RETIRAR RECOMENDADO - Riesgo alto';
      cashOutText = `La probabilidad ha bajado ${Math.abs(probChange * 100).toFixed(0)}% desde el inicio. Alto riesgo de pérdida.`;
    } else if (probChange < -0.15) {
      cashOutClass = 'caution';
      cashOutIcon = '⚠️';
      cashOutTitle = 'CONSIDERAR RETIRO - Probabilidad bajando';
      cashOutText = `La probabilidad ha bajado ${Math.abs(probChange * 100).toFixed(0)}%. Evalúa tu posición.`;
    } else if (probChange > 0.20) {
      cashOutTitle = 'MANTENER - Ventaja creciente';
      cashOutText = `La probabilidad ha subido ${(probChange * 100).toFixed(0)}%. Excelente posición.`;
    }

    const momentumHome = homeScore > awayScore;
    const momentumAway = awayScore > homeScore;
    const momentumArrow = momentumHome ? `← ${homeAbbr}` : momentumAway ? `${awayAbbr} →` : '↔ Equilibrado';
    const momentumColor = momentumHome ? 'var(--accent-green)' : momentumAway ? 'var(--accent-blue)' : 'var(--text-secondary)';

    el.innerHTML = `
      <div class="analysis-section">
        <h3 class="section-title">🔴 Monitor ${ld.status === 'Final' ? '(Finalizado)' : 'en Vivo'}</h3>
        <div class="glass-card live-card">
          <div class="live-score-board">
            <div class="live-team away">
              <span class="live-team-name">${awayAbbr}</span>
              <span class="live-score">${awayScore}</span>
            </div>
            <div class="live-inning-info">
              <span class="inning-half">${ld.status === 'Final' ? 'Final' : halfInning}</span>
              <span class="inning-number">${ld.status === 'Final' ? '' : inning + '°'}</span>
            </div>
            <div class="live-team home">
              <span class="live-team-name">${homeAbbr}</span>
              <span class="live-score">${homeScore}</span>
            </div>
          </div>

          <div class="live-details">
            <div class="outs-display">
              <div class="live-outs">
              ${ld.status === 'Final' ? '' : `
                <div class="out-dot ${outs > 0 ? 'active' : ''}"></div>
                <div class="out-dot ${outs > 1 ? 'active' : ''}"></div>
                <div class="out-dot ${outs > 2 ? 'active' : ''}"></div>
              `}
            </div>
            </div>
            ${ld.status === 'Final' ? '' : `
            <div class="bases-display">
              <div class="diamond">
                <div class="base second ${r2 ? 'occupied' : ''}"></div>
                <div class="base third ${r3 ? 'occupied' : ''}"></div>
                <div class="base first ${r1 ? 'occupied' : ''}"></div>
                <div class="base home-plate"></div>
              </div>
            </div>
            `}
          </div>

          <div class="live-win-prob">
            <span class="win-prob-label">Probabilidad de victoria de ${homeTeamName}</span>
            <div class="win-prob-bar">
              <div class="win-prob-fill" style="width:${(currentWinProb * 100).toFixed(0)}%;background:linear-gradient(90deg, var(--accent-green), var(--accent-blue))">
                <span>${(currentWinProb * 100).toFixed(1)}%</span>
              </div>
            </div>
          </div>

          <div class="cashout-advisor ${cashOutClass}">
            <div class="cashout-header">
              <span class="cashout-icon">${cashOutIcon}</span>
              <span class="cashout-title">${cashOutTitle}</span>
            </div>
            <p class="cashout-text">${cashOutText}</p>
          </div>

          <div class="momentum-display">
            <span class="momentum-label">Momentum:</span>
            <span class="momentum-arrow" style="color:${momentumColor}">${momentumArrow}</span>
          </div>
        </div>
      </div>`;
  },

  /* ===================================================================
     H2H TAB
     =================================================================== */
  renderH2H(h2hData) {
    const el = document.getElementById('section-h2h');
    if (!el) return;

    if (!h2hData || (!h2hData.games && !h2hData.record)) {
      el.innerHTML = `
        <div class="analysis-section">
          <h3 class="section-title">🤝 Historial Head-to-Head</h3>
          <div class="glass-card">
            <p class="no-data">No hay datos de enfrentamientos previos disponibles</p>
          </div>
        </div>`;
      return;
    }

    const record = h2hData.record || {}; 
    const homeWins = record.homeWins || 0;
    const awayWins = record.awayWins || 0;
    const games = h2hData.games || [];
    const avgRuns = h2hData.avgRuns || null;
    const ouTrend = h2hData.overUnderTrend || null;

    const gamesList = games.slice(0, 8).map(g => {
      const date = g.date ? new Date(g.date).toLocaleDateString('es-MX', { month: 'short', day: 'numeric' }) : '--';
      const score = `${g.awayScore || 0} - ${g.homeScore || 0}`;
      const wp = g.winningPitcher || '--';
      return `
        <tr>
          <td>${date}</td>
          <td>${score}</td>
          <td>${wp}</td>
        </tr>`;
    }).join('');

    el.innerHTML = `
      <div class="analysis-section">
        <h3 class="section-title">🤝 Historial Head-to-Head</h3>
        <div class="glass-card">
          <div class="h2h-record">
            <span class="h2h-team home" style="color:var(--accent-green)">Local ${homeWins}</span>
            <span class="h2h-separator">—</span>
            <span class="h2h-team away" style="color:var(--accent-blue)">${awayWins} Visitante</span>
          </div>
          ${avgRuns !== null ? `
          <div class="h2h-avg-runs">
            <span>Promedio de carreras H2H: <strong>${typeof avgRuns === 'number' ? avgRuns.toFixed(1) : avgRuns}</strong></span>
          </div>` : ''}
          ${ouTrend !== null ? `
          <div class="h2h-ou-trend">
            <span>Tendencia O/U: <strong>${ouTrend}</strong></span>
          </div>` : ''}
          ${games.length > 0 ? `
          <table class="h2h-games-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Marcador</th>
                <th>Pitcher Ganador</th>
              </tr>
            </thead>
            <tbody>${gamesList}</tbody>
          </table>` : ''}
        </div>
      </div>`;
  },

  renderGlobalDashboard(analyses, topPicks, parlays = []) {
    const parlaysContainer = document.getElementById('parlays-container');
    const topBetsContainer = document.getElementById('top-bets-container');
    if (!parlaysContainer || !topBetsContainer) return;

    // ── PARLAYS ──────────────────────────────────────────────────────────
    if (!parlays || parlays.length === 0) {
      parlaysContainer.innerHTML = '<p style="color:var(--text-secondary); padding:40px; text-align:center;">No hay parlays disponibles aún. Los datos se cargan al analizar los partidos.</p>';
    } else {
      var renderParlayCard = function(parlay) {
        var probPct = (parlay.modelProb * 100).toFixed(1);
        var isNoOdds = parlay.odds === 'S/C';
        var oddsStr = isNoOdds ? 'S/C' : (parlay.odds > 0 ? '+' + parlay.odds : '' + parlay.odds);
        var decOdds = isNoOdds ? 'S/C' : (parlay.decimalOdds ? parlay.decimalOdds.toFixed(2) : 'N/A');
        var legCount = parlay.legs ? parlay.legs.length : 0;
        var probColor = parlay.modelProb > 0.6 ? 'var(--accent-green)' : parlay.modelProb > 0.45 ? 'var(--accent-amber)' : 'var(--text-secondary)';
        var legHTML = (parlay.legs || []).map(function(leg) {
          var legProb = leg.modelProb ? (leg.modelProb * 100).toFixed(1) : '—';
          return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:rgba(255,255,255,0.04);border-radius:8px;margin-bottom:6px;">' +
            '<div><div style="font-size:0.7rem;color:var(--text-tertiary);margin-bottom:2px;display:flex;align-items:center;">' +
            '<img src="' + UI.getLogoUrl(leg.awayAbbr) + '" width="14" height="14" style="margin-right:4px;"> ' + (leg.awayTeam || leg.awayAbbr || '?') + ' @ ' +
            '<img src="' + UI.getLogoUrl(leg.homeAbbr) + '" width="14" height="14" style="margin-left:4px;margin-right:4px;"> ' + (leg.homeTeam || leg.homeAbbr || '?') + '</div>' +
            '<div style="font-weight:600;color:var(--text-primary);font-size:0.9rem;">' + (leg.label || leg.side) + '</div></div>' +
            '<span style="font-size:0.8rem;color:var(--accent-cyan);font-weight:700;white-space:nowrap;margin-left:10px;">' + legProb + '%</span></div>';
        }).join('');
        var themeColors = {
          banker: { bg: 'rgba(34,197,94,0.15)', color: '#4ade80', border: 'rgba(34,197,94,0.4)', icon: '🛡️' },
          early_bird: { bg: 'rgba(99,102,241,0.15)', color: '#818cf8', border: 'rgba(99,102,241,0.4)', icon: '⏰' },
          edge: { bg: 'rgba(251,191,36,0.15)', color: '#fbbf24', border: 'rgba(251,191,36,0.4)', icon: '⚡' },
          chalk: { bg: 'rgba(6,182,212,0.15)', color: '#22d3ee', border: 'rgba(6,182,212,0.4)', icon: '👑' },
          totals: { bg: 'rgba(239,68,68,0.15)', color: '#f87171', border: 'rgba(239,68,68,0.4)', icon: '📊' },
          sgp: { bg: 'rgba(244,63,94,0.15)', color: '#fb7185', border: 'rgba(244,63,94,0.4)', icon: '🔥' },
          standard: { bg: 'rgba(168,85,247,0.15)', color: '#c084fc', border: 'rgba(168,85,247,0.4)', icon: '💎' }
       };
        var t = themeColors[parlay.theme] || themeColors.standard;
        var badgeText = t.icon + ' ' + (parlay.label || 'Parlay VIP ' + legCount + ' Picks');

        return '<div class="glass-card global-pick-card parlay-card" style="border-color:' + t.border + ';">' +
          '<div class="pick-card-header">' +
          '<span class="team-badge" style="background:' + t.bg + ';color:' + t.color + ';border:1px solid ' + t.border + ';">' + badgeText + '</span>' +
          '<span style="color:' + probColor + ';font-weight:700;font-size:0.9rem;">' + probPct + '% prob.</span></div>' +
          '<div style="margin:12px 0;">' + legHTML + '</div>' +
          '<div style="display:flex;justify-content:space-between;align-items:center;padding-top:12px;border-top:1px solid rgba(255,255,255,0.08);">' +
          '<span style="color:var(--text-secondary);font-size:0.8rem;">Cuota americana:</span>' +
          '<strong style="color:var(--accent-green);font-size:1.1rem;font-family:monospace;">' + oddsStr + '</strong>' +
          '<span style="color:var(--text-secondary);font-size:0.8rem;">Decimal:</span>' +
          '<strong style="color:var(--text-primary);font-size:1.05rem;font-family:monospace;">' + decOdds + 'x</strong></div>' + 
          '</div>';
       

      };
      var grouped = {
        sgp: { title: '🔥 SGP Over y Primer Inning', items: [] },
        banker: { title: '🛡️ Parlay más "Seguro"', items: [] },
        early_bird: { title: '⏰ Primer inning', items: [] },
        edge: { title: '⚡ Mix de Valor (Altos Edges)', items: [] },
        chalk: { title: '👑 Favoritos Pesados (Chalk)', items: [] },
        totals: { title: '📊 Doble de Totales', items: [] },
        standard: { title: '💎 Parlays VIP Estándar', items: [] }
       
};
      parlays.forEach(function(p) {
        if (grouped[p.theme]) grouped[p.theme].items.push(p);
        else grouped.standard.items.push(p);
      });

      var sectionsHTML = '';
      for (var key in grouped) {
        if (grouped[key].items.length > 0) {
          sectionsHTML += '<div style="margin-bottom: 32px;">' +
            '<h3 style="margin-bottom:8px;font-size:1.2rem;">' + grouped[key].title + '</h3>' +
            '<div class="picks-list-grid">' + grouped[key].items.map(renderParlayCard).join('') + '</div>' +
            '</div>';
        }
      }

      parlaysContainer.innerHTML = '<div class="global-dashboard-header" style="margin-bottom: 24px; margin-top: 24px;">' +
        '<h2 style="margin:0 0 6px 0;font-size:1.4rem;font-weight:700;">💎 Recomendador de Apuestas (Parlay)</h2></div>' +
        sectionsHTML;
    }

    // ── TOP BETS ──────────────────────────────────────────────────────────
    var betTypeColors = {
      moneyline: { bg: 'rgba(6,182,212,0.15)', color: '#22d3ee', border: 'rgba(6,182,212,0.4)', label: 'Moneyline' },
      runline:   { bg: 'rgba(34,197,94,0.15)',  color: '#4ade80', border: 'rgba(34,197,94,0.4)',  label: 'Línea de Carreras' },
      total:     { bg: 'rgba(251,191,36,0.15)', color: '#fbbf24', border: 'rgba(251,191,36,0.4)', label: 'Total (O/U)' },
      first5:    { bg: 'rgba(168,85,247,0.15)', color: '#c084fc', border: 'rgba(168,85,247,0.4)', label: 'Primeras 5' },
      nrfi:      { bg: 'rgba(239,68,68,0.15)',  color: '#f87171', border: 'rgba(239,68,68,0.4)',  label: 'NRFI/YRFI' },
      first_inning_ou: { bg: 'rgba(99,102,241,0.15)', color: '#818cf8', border: 'rgba(99,102,241,0.4)', label: '1ra Entrada' },
     
};
    var allRecommended = [];
    for (var gamePk in analyses) {
      var a = analyses[gamePk];
      if (a && a.bets) {
        a.bets.forEach(function(b) {
          if (b.recommended) {
            allRecommended.push(Object.assign({}, b, {
              gamePk: gamePk,
              homeAbbr: a.gameInfo ? a.gameInfo.homeAbbr : '?',
              awayAbbr: a.gameInfo ? a.gameInfo.awayAbbr : '?'
            }));
          }
        });
      }
    }

    if (allRecommended.length === 0) {
      topBetsContainer.innerHTML = '<p style="color:var(--text-secondary); padding:40px; text-align:center;">No hay top picks aún. Los picks aparecen una vez analizados los partidos.</p>';
    } else {
      var renderPickCards = function(picks) {
        if (!picks || picks.length === 0) {
          return '<p style="color:var(--text-secondary); font-size: 0.9rem;">No hay recomendaciones con valor suficiente en esta categoría para hoy.</p>';
        }
        return picks.map(function(bet) {
          var tc = betTypeColors[bet.type] || { bg: 'rgba(100,100,100,0.1)', color: 'var(--text-secondary)', border: 'rgba(100,100,100,0.3)', label: bet.type || 'Apuesta'};
          var isNoOdds = bet.odds === 'S/C';
          var edgePct = isNoOdds ? 'S/C' : (bet.edge ? (bet.edge * 100).toFixed(1) : '0.0');
          var probPct = bet.modelProb ? (bet.modelProb * 100).toFixed(1) : '0.0';
          var edgeColor = isNoOdds ? 'var(--text-secondary)' : ((bet.edge || 0) >= 0.1 ? 'var(--accent-green)' : (bet.edge || 0) >= 0.05 ? 'var(--accent-amber)' : 'var(--text-secondary)');
          var numStars = Math.max(0, Math.min(5, bet.stars || 0));
          var stars = '★'.repeat(numStars) + '☆'.repeat(5 - numStars);
          var awayLabel = bet.awayAbbr || (bet.gameInfo && bet.gameInfo.awayAbbr) || '?';
          var homeLabel = bet.homeAbbr || (bet.gameInfo && bet.gameInfo.homeAbbr) || '?';
          var gamePk = bet.gamePk || (bet.gameInfo && bet.gameInfo.gamePk);
          var oddsAmerican = isNoOdds ? 'S/C' : (bet.odds > 0 ? '+' + bet.odds : '' + bet.odds);
          var clickHandler = gamePk ? "App.selectGame(" + gamePk + "); UI.switchGlobalView('game-detail')" : "";
          return '<div class="glass-card global-pick-card" style="cursor:pointer;" onclick="' + clickHandler + '">' +
            '<div class="pick-card-header">' +
            '<div><div style="font-size:0.75rem;color:var(--text-tertiary);margin-bottom:4px;display:flex;align-items:center;">' +
            '<img src="' + UI.getLogoUrl(awayLabel) + '" width="14" height="14" style="margin-right:4px;"> ' + awayLabel + ' @ ' +
            '<img src="' + UI.getLogoUrl(homeLabel) + '" width="14" height="14" style="margin-left:4px;margin-right:4px;"> ' + homeLabel + '</div>' +
            '<span style="background:' + tc.bg + ';color:' + tc.color + ';border:1px solid ' + tc.border + ';padding:3px 8px;border-radius:6px;font-size:0.75rem;font-weight:700;">' + tc.label + '</span></div>' +
            '<span style="color:' + edgeColor + ';font-weight:700;font-size:0.95rem;">' + (isNoOdds ? 'S/C' : '+' + edgePct + '%') + '</span></div>' +
            '<div style="margin:14px 0;">' +
            '<div style="font-size:1.1rem;font-weight:700;color:var(--text-primary);margin-bottom:8px;">' + (bet.label || bet.side) + '</div>' +
            '<div style="color:var(--accent-amber);font-size:1rem;letter-spacing:3px;">' + stars + '</div></div>' +
            '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);">' +
            '<div style="text-align:center;"><div style="font-size:0.65rem;color:var(--text-tertiary);margin-bottom:2px;text-transform:uppercase;">Prob.</div><div style="font-weight:700;color:var(--accent-cyan);">' + probPct + '%</div></div>' +
            '<div style="text-align:center;"><div style="font-size:0.65rem;color:var(--text-tertiary);margin-bottom:2px;text-transform:uppercase;">Edge</div><div style="font-weight:700;color:' + edgeColor + ';">' + (isNoOdds ? 'S/C' : '+' + edgePct + '%') + '</div></div>' +
            '<div style="text-align:center;"><div style="font-size:0.65rem;color:var(--text-tertiary);margin-bottom:2px;text-transform:uppercase;">Cuota</div><div style="font-weight:700;color:var(--text-primary);font-family:monospace;">' + oddsAmerican + '</div></div>' +
            '</div></div>';
        }).join('');
      };
       

      var moneylinePicks = allRecommended.filter(b => b.type === 'moneyline').sort((a, b) => b.modelProb - a.modelProb).slice(0, 3);
      var handicapPicks = allRecommended.filter(b => b.type === 'runline').sort((a, b) => b.modelProb - a.modelProb).slice(0, 3);
      var overPicks = allRecommended.filter(b => b.type === 'total' && b.side === 'over').sort((a, b) => b.modelProb - a.modelProb).slice(0, 3);
      var underPicks = allRecommended.filter(b => b.type === 'total' && b.side === 'under').sort((a, b) => b.modelProb - a.modelProb).slice(0, 3);
      var f5Picks = allRecommended.filter(b => b.type === 'first5').sort((a, b) => b.modelProb - a.modelProb).slice(0, 3);
      var firstInningUnderPicks = allRecommended.filter(b => 
        (b.type === 'nrfi' && b.side === 'nrfi') || 
        (b.type === 'first_inning_ou' && b.side === 'under')
      ).sort((a, b) => b.modelProb - a.modelProb).slice(0, 3);

      topBetsContainer.innerHTML = '<div class="global-dashboard-header" style="margin-bottom: 24px; margin-top: 24px;">' +
        '<h2 style="margin:0 0 6px 0;font-size:1.4rem;font-weight:700;">🎯 Mejores Apuestas del Día</h2>' +
        '<p style="color:var(--text-secondary);margin:0;font-size:0.9rem;">Selecciones con mayor ventaja matemática (Edge) sobre el mercado.</p></div>' +
        
        '<div style="margin-bottom: 32px;">' +
          '<h3 style="margin-bottom:8px;font-size:1.2rem;">🎯 Ganadores más Probables (Moneyline)</h3>' +
          '<div class="picks-list-grid">' + renderPickCards(moneylinePicks) + '</div>' +
        '</div>' +

        '<div style="margin-bottom: 32px;">' +
          '<h3 style="margin-bottom:8px;font-size:1.2rem;">📐 Hándicaps Recomendados (Línea de Carreras)</h3>' +
          '<div class="picks-list-grid">' + renderPickCards(handicapPicks) + '</div>' +
        '</div>' +

        '<div style="margin-bottom: 32px;">' +
          '<h3 style="margin-bottom:8px;font-size:1.2rem;">📊 Altas de Carreras Totales (Over)</h3>' +
          '<div class="picks-list-grid">' + renderPickCards(overPicks) + '</div>' +
        '</div>' +

        '<div style="margin-bottom: 32px;">' +
          '<h3 style="margin-bottom:8px;font-size:1.2rem;">📉 Bajas de Carreras Totales (Under)</h3>' +
          '<div class="picks-list-grid">' + renderPickCards(underPicks) + '</div>' +
        '</div>' +

        '<div style="margin-bottom: 32px;">' +
          '<h3 style="margin-bottom:8px;font-size:1.2rem;">5️⃣ Primeras 5 Entradas (F5)</h3>' +
          '<div class="picks-list-grid">' + renderPickCards(f5Picks) + '</div>' +
        '</div>' +

        '<div style="margin-bottom: 32px;">' +
          '<h3 style="margin-bottom:8px;font-size:1.2rem;">🛡️ 1ra Entrada: Bajas (NRFI)</h3>' +
          '<div class="picks-list-grid">' + renderPickCards(firstInningUnderPicks) + '</div>' +
        '</div>';
    }
  },
  generateBriefExplanation(bet) {
    if (!bet || !bet.gameInfo) return 'Análisis estadístico favorable.';
    const gi = bet.gameInfo;
    const apName = gi.awayPitcher ? (gi.awayPitcher.name || 'Abridor') : 'Abridor';
    const hpEra = gi.homePitcher ? (parseFloat(gi.homePitcher.era) || 4.5) : 4.5;
    const apEra = gi.awayPitcher ? (parseFloat(gi.awayPitcher.era) || 4.5) : 4.5;

    if (bet.type === 'moneyline') {
      const winner = bet.side === 'home' ? gi.homeTeam : gi.awayTeam;
      const favoredPitcher = bet.side === 'home' ? hpName : apName;
      const oppPitcher = bet.side === 'home' ? apName : hpName;
      const favoredEra = bet.side === 'home' ? hpEra : apEra;
      const oppEra = bet.side === 'home' ? apEra : hpEra;

      if (favoredEra < oppEra - 0.75) {
        return `Gran ventaja en pitcheo abridor para ${winner} con ${favoredPitcher} (ERA ${favoredEra.toFixed(2)} vs ${oppEra.toFixed(2)}).`;
      }
      return `${winner} muestra una proyección de probabilidad de victoria de ${this.formatPercent(bet.modelProb)} en nuestros modelos.`;
    }
    
    if (bet.type === 'total') {
      if (bet.side === 'over') {
        return `Estadísticas ofensivas altas combinadas con pitcheo vulnerable de ambos lados proyectan un partido de altas carreras.`;
      } else {
        return `Duelo defensivo proyectado y abridores consistentes (${hpName} y ${apName}) mantendrán el marcador bajo.`;
      }
    }

    if (bet.type === 'runline') {
      const isHome = bet.side === 'home';
      if (isHome) {
        return `Se proyecta una victoria contundente de ${gi.homeTeam} como local por un margen de 2 o más carreras.`;
      } else {
        return `Margen de protección alto para ${gi.awayTeam} (+1.5). Se espera un partido muy cerrado o victoria visitante.`;
      }
    }

    if (bet.type === 'nrfi' || bet.type === 'first_inning_ou') {
      if (bet.side === 'nrfi' || bet.side === 'under') {
        return `Duelo de pitcheo élite en la primera entrada con abridores dominantes (${hpName} y ${apName}).`;
      } else {
        return `Abridores vulnerables temprano en el juego o alineación ofensiva explosiva al bate en el primer inning.`;
      }
    }

    return 'Análisis matemático respaldado por simulación de Poisson y Elo ajustado.';
  },

  /* ===================================================================
     PRIVATE HELPERS
     =================================================================== */
  _extractAbbr(teamName) {
    const map = {
      'yankees': 'NYY', 'red sox': 'BOS', 'blue jays': 'TOR', 'orioles': 'BAL', 'rays': 'TB',
      'guardians': 'CLE', 'twins': 'MIN', 'white sox': 'CWS', 'tigers': 'DET', 'royals': 'KC',
      'astros': 'HOU', 'mariners': 'SEA', 'rangers': 'TEX', 'angels': 'LAA', 'athletics': 'OAK',
      'braves': 'ATL', 'mets': 'NYM', 'phillies': 'PHI', 'marlins': 'MIA', 'nationals': 'WSH',
      'brewers': 'MIL', 'cubs': 'CHC', 'cardinals': 'STL', 'reds': 'CIN', 'pirates': 'PIT',
      'dodgers': 'LAD', 'giants': 'SF', 'padres': 'SD', 'diamondbacks': 'ARI', 'd-backs': 'ARI',
      'rockies': 'COL',
      'new york yankees': 'NYY', 'boston red sox': 'BOS', 'toronto blue jays': 'TOR',
      'baltimore orioles': 'BAL', 'tampa bay rays': 'TB', 'cleveland guardians': 'CLE',
      'minnesota twins': 'MIN', 'chicago white sox': 'CWS', 'detroit tigers': 'DET',
      'kansas city royals': 'KC', 'houston astros': 'HOU', 'seattle mariners': 'SEA',
      'texas rangers': 'TEX', 'los angeles angels': 'LAA', 'oakland athletics': 'OAK',
      'atlanta braves': 'ATL', 'new york mets': 'NYM', 'philadelphia phillies': 'PHI',
      'miami marlins': 'MIA', 'washington nationals': 'WSH', 'milwaukee brewers': 'MIL',
      'chicago cubs': 'CHC', 'st. louis cardinals': 'STL', 'cincinnati reds': 'CIN',
      'pittsburgh pirates': 'PIT', 'los angeles dodgers': 'LAD', 'san francisco giants': 'SF',
      'san diego padres': 'SD', 'arizona diamondbacks': 'ARI', 'colorado rockies': 'COL'
    };
    const lower = (teamName || '').toLowerCase().trim();
    if (map[lower]) return map[lower];
    for (const key of Object.keys(map)) {
      if (lower.includes(key)) return map[key];
    }
    return (teamName || '???').substring(0, 3).toUpperCase();
  },

  /* ===================================================================
     HISTORY RENDERING
     =================================================================== */
  renderHistoryView() {
    if (typeof HistoryManager === 'undefined') return;

    const wonContainer = document.getElementById('history-won-container');
    const lostContainer = document.getElementById('history-lost-container');
    if (!wonContainer || !lostContainer) return;

    let relevantBets = HistoryManager.gradedBets;
    
    if (window.App && window.App.games) {
       const currentGamePks = window.App.games.map(g => String(g.gamePk));
       relevantBets = HistoryManager.gradedBets.filter(b => {
          let pks = b.gamePks || [];
          if (pks.length === 0) {
             if (b.data && b.data.gamePk) pks = [b.data.gamePk];
             if (b.data && b.data.legs) pks = b.data.legs.map(l => l.gamePk);
          }
          return pks.some(pk => currentGamePks.includes(String(pk)));
       });

       if (relevantBets.length === 0) {
           const debugHtml = `<div style="font-size:10px; color:gray; text-align:left; word-break: break-all; padding:10px;">
             <b>DEBUG INFO:</b><br>
             Date: ${window.App.currentDate}<br>
             Current Pks: ${currentGamePks.join(',')}<br>
             Total Graded: ${HistoryManager.gradedBets.length}<br>
             Total Pending: ${HistoryManager.pendingBets.length}<br>
             Sample Graded Pks: ${HistoryManager.gradedBets.slice(0,3).map(b => (b.gamePks||[]).join(',')).join(' | ')}
           </div>`;
           wonContainer.innerHTML = '<div class="no-picks-msg">No hay apuestas ganadas para este día</div>' + debugHtml;
           lostContainer.innerHTML = '<div class="no-picks-msg">No hay apuestas perdidas para este día</div>' + debugHtml;
           return;
       }
    }

    const wonBets = relevantBets.filter(b => b.result === 'won');
    const lostBets = relevantBets.filter(b => b.result === 'lost');

    wonContainer.innerHTML = wonBets.length === 0 ? '<div class="no-picks-msg">No hay apuestas ganadas para este día</div>' : wonBets.map(b => this.renderGradedCard(b)).join('');
    lostContainer.innerHTML = lostBets.length === 0 ? '<div class="no-picks-msg">No hay apuestas perdidas para este día</div>' : lostBets.map(b => this.renderGradedCard(b)).join('');
  },





  renderGradedCard(betObj) {
    const isWon = betObj.result === 'won';
    const statusClass = isWon ? 'won' : 'lost';
    const badgeText = isWon ? '✓ GANADO' : '✗ PERDIDO';
    
    let html = `<div class="graded-card ${statusClass}">`;
    html += `<div class="graded-badge">${badgeText}</div>`;
    
    if (betObj.category === 'pick') {
      const pick = betObj.data;
      const typeIcons = { moneyline: "🎯", total: "📊", runline: "🎲", first5: "5️⃣", nrfi: "🛡️", first_inning_ou: "1️⃣" };
      const icon = typeIcons[pick.type] || '⚾';
      
      html += `
        <div class="graded-header">
          <div class="graded-icon">${icon}</div>
          <div>
            <div class="graded-title" style="display:flex;align-items:center;">
              <img src="${this.getLogoUrl(pick.awayAbbr)}" width="18" height="18" style="margin-right:6px;">
              ${pick.awayAbbr || '?'} @ 
              <img src="${this.getLogoUrl(pick.homeAbbr)}" width="18" height="18" style="margin-left:6px;margin-right:6px;">
              ${pick.homeAbbr || '?'}
            </div>
            <div class="graded-subtitle">${pick.label} &bull; <strong style="color:var(--accent-blue);">${this.translateSide(pick.side, pick.homeAbbr, pick.awayAbbr)}</strong></div>
          </div>
        </div>
      `;
    } else if (betObj.category === 'parlay') {
      const parlay = betObj.data;
      const themeColors = {
        banker: { icon: '🛡️' },
        early_bird: { icon: '🌅' },
        edge: { icon: '⚖️' },
        chalk: { icon: '👑' },
        totals: { icon: '📊' },
        sgp: { icon: '🔥' }
      };
      const theme = themeColors[parlay.theme] || themeColors.edge;
      
      html += `
        <div class="graded-header">
          <div class="graded-icon">${theme.icon}</div>
          <div>
            <div class="graded-title">${parlay.label || 'Parlay VIP'}</div>
            <div class="graded-subtitle">Cuota Total: <span class="graded-leg-odds">${parlay.oddsFormatted}</span></div>
          </div>
        </div>
        <div class="graded-body">
          ${parlay.legs.map(leg => `
            <div class="graded-leg">
              <div>
                <div class="graded-leg-teams" style="display:flex;align-items:center;">
                  <img src="${this.getLogoUrl(leg.awayAbbr)}" width="14" height="14" style="margin-right:4px;">
                  ${leg.awayAbbr} @ 
                  <img src="${this.getLogoUrl(leg.homeAbbr)}" width="14" height="14" style="margin-left:4px;margin-right:4px;">
                  ${leg.homeAbbr}
                </div>
                <div class="graded-leg-pick">${leg.label} &bull; <strong style="color:var(--accent-blue);">${this.translateSide(leg.side, leg.homeAbbr, leg.awayAbbr)}</strong></div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }
    
    html += `</div>`;
    return html;
  },

  /* -------------------------------------------------------
     AI BOT UI METHODS
     ------------------------------------------------------- */
  openAiBot() {
    document.getElementById('ai-modal').style.display = 'flex';
    if (!window.AIBot) return;
    if (window.AIBot.hasKey()) {
      document.getElementById('ai-config-view').style.display = 'none';
      document.getElementById('ai-chat-view').style.display = 'block';
      const out = document.getElementById('ai-chat-output');
      if (!out.innerHTML) {
        out.innerHTML = '<p style="color:var(--text-secondary)">Hola, soy tu Asesor Cuantitativo. Haz clic en el botón de abajo para que analice las apuestas de hoy y te dé mi veredicto.</p>';
      }
    } else {
      document.getElementById('ai-config-view').style.display = 'block';
      document.getElementById('ai-chat-view').style.display = 'none';
    }
  },

  saveAiKey() {
    const input = document.getElementById('ai-api-key-input');
    if (!input || !input.value) return;
    if (window.AIBot) {
      window.AIBot.setApiKey(input.value);
      this.openAiBot();
    }
  },

  async askAiBot() {
    if (!window.AIBot || !window.App) return;
    const btn = document.getElementById('ai-ask-btn');
    const out = document.getElementById('ai-chat-output');
    
    btn.disabled = true;
    btn.innerText = 'Analizando... (Esto toma unos segundos)';
    out.innerHTML = '<p class="pulsing">Analizando variables y calculando Kelly... 🧠<br><small>(Enviando ' + (window.App.topPicks ? window.App.topPicks.length : 0) + ' picks y ' + (window.App.safeParlays ? window.App.safeParlays.length : 0) + ' parlays al modelo)</small></p>';

    try {
      const markdown = await window.AIBot.askAdvice(window.App.topPicks || [], window.App.safeParlays || [], window.App.bankroll || 1000);
      out.innerHTML = this.parseMarkdown(markdown);
    } catch (e) {
      out.innerHTML = `<p style="color:var(--accent-red)">Error: ${e.message}</p>`;
    } finally {
      btn.disabled = false;
      btn.innerText = 'Pedir Análisis del Día';
    }
  },

  parseMarkdown(text) {
    if (!text) return '';
    console.log("🤖 GEMINI OUTPUT:", text);
    return text
      .replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/\*\*(.*?)\*\*/gim, '<strong>$1</strong>')
      .replace(/(^|[^\\])\*(?!\s)(.*?)(?!\s)\*/gim, '$1<em>$2</em>')
      .replace(/### (.*)/gim, '<h3>$1</h3>')
      .replace(/## (.*)/gim, '<h2>$1</h2>')
      .replace(/# (.*)/gim, '<h1>$1</h1>')
      .replace(/\n/gim, '<br>');
  }
};
window.UI = UI;
