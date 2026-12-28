/* ============================================================
   app.js — Orquestador Principal de MLBET
   Inicializa la aplicación, carga datos, ejecuta modelos
   matemáticos y coordina el auto-refresh para juegos en vivo.
   ============================================================ */

const App = {
  games: [],
  analyses: {},
  topPicks: [],
  refreshInterval: null,
  oddsRefreshInterval: null,
  REFRESH_RATE: 30000,
  ODDS_REFRESH_RATE: 15 * 60 * 1000,
  lastOddsRefresh: 0,
  marketOdds: null,
  standings: null,
  leagueAverages: null,
  currentDate: null,
  isLoading: false,

  /* -------------------------------------------------------
     MACHINE LEARNING INTEGRATION
     ------------------------------------------------------- */
  async autoTrainML() {
    if (typeof Models === 'undefined' || !Models.MachineLearning) return;
    
    console.log('🤖 ML Auto-Trainer: Starting check...');
    
    // Wait up to 1 second for Firebase module to load
    let retries = 10;
    while (!window.FirebaseDB && retries > 0) {
      await new Promise(r => setTimeout(r, 100));
      retries--;
    }
    
    // 1. Get saved predictions from Firebase (or fallback to localStorage)
    let storedPreds = [];
    if (window.FirebaseDB) {
      storedPreds = await window.FirebaseDB.getPredictions() || [];
      console.log('🤖 ML Auto-Trainer: Loaded predictions from Firebase');
    } else {
      storedPreds = JSON.parse(localStorage.getItem('mlbet_predictions') || '[]');
      console.log('🤖 ML Auto-Trainer: Loaded predictions from LocalStorage');
    }
    
    if (!storedPreds.length) {
      console.log('🤖 ML Auto-Trainer: No past predictions found.');
      return;
    }
    
    // 2. Fetch historical results from the last 7 days
    if (typeof API === 'undefined' || !API.getHistoricalResults) return;
    
    let results = {};
    try {
      results = await API.getHistoricalResults(7);
    } catch(err) {
      console.warn('🤖 ML Auto-Trainer: Failed to fetch historical results.', err);
    }
    
    // 3. Match predictions to results to build dataset
    let dataset = [];
    let updatedPreds = [];
    let newResultsCount = 0;
    
    for (const pred of storedPreds) {
      // If we already resolved it previously, just add to dataset
      if (pred.result !== null) {
        dataset.push(pred);
        updatedPreds.push(pred);
        continue;
      }
      
      // Look for the result in fetched data
      if (results[pred.gamePk]) {
        pred.result = results[pred.gamePk].homeWin;
        dataset.push(pred);
        updatedPreds.push(pred);
        newResultsCount++;
      } else {
        // Keep it pending if the game isn't finished yet, and it's less than 3 days old
        const predDate = new Date(pred.date);
        const now = new Date();
        const diffDays = (now - predDate) / (1000 * 60 * 60 * 24);
        if (diffDays < 3) {
          updatedPreds.push(pred);
        }
      }
    }
    
    // Save updated predictions back
    if (window.FirebaseDB) {
      await window.FirebaseDB.savePredictions(updatedPreds);
    } else {
      if (updatedPreds.length > 1000) updatedPreds = updatedPreds.slice(-1000);
      localStorage.setItem('mlbet_predictions', JSON.stringify(updatedPreds));
    }
    
    // Load previously saved weights if they exist
    if (window.FirebaseDB) {
      const savedWeights = await window.FirebaseDB.getWeights();
      if (savedWeights) {
        Models.MachineLearning.optimizedWeights = savedWeights;
        Models.Composite.WEIGHTS = { ...savedWeights };
      }
    } else {
      const savedWeightsJSON = localStorage.getItem('mlbet_weights');
      if (savedWeightsJSON) {
        try {
          const savedWeights = JSON.parse(savedWeightsJSON);
          Models.MachineLearning.optimizedWeights = savedWeights;
          Models.Composite.WEIGHTS = { ...savedWeights };
        } catch (e) {}
      }
    }
    
    // 4. Train the model if we have a dataset and new results
    if (dataset.length > 0 && newResultsCount > 0) {
      console.log(`🤖 ML Auto-Trainer: Training on ${dataset.length} matches...`);
      const newWeights = Models.MachineLearning.trainWeights(dataset);
      // Persist the new weights
      if (window.FirebaseDB) {
        await window.FirebaseDB.saveWeights(newWeights);
      } else {
        localStorage.setItem('mlbet_weights', JSON.stringify(newWeights));
      }
      console.log('🤖 ML Auto-Trainer: New optimized weights:', newWeights);
    } else {
      console.log(`🤖 ML Auto-Trainer: ${dataset.length} matches in dataset. No new results to train on right now.`);
    }
  },
  
  async saveMLPrediction(gamePk, eloProb, poissonProb, logisticProb) {
    let storedPreds = [];
    if (window.FirebaseDB) {
      storedPreds = await window.FirebaseDB.getPredictions() || [];
    } else {
      storedPreds = JSON.parse(localStorage.getItem('mlbet_predictions') || '[]');
    }
    
    // Update existing pending game if user checks it again closer to game time
    const existingIndex = storedPreds.findIndex(p => p.gamePk === gamePk);
    if (existingIndex !== -1) {
      if (storedPreds[existingIndex].result !== null) return; // already finished
      storedPreds[existingIndex].eloProb = eloProb;
      storedPreds[existingIndex].poissonProb = poissonProb;
      storedPreds[existingIndex].logisticProb = logisticProb;
    } else {
      storedPreds.push({
        gamePk,
        date: new Date().toISOString(),
        eloProb,
        poissonProb,
        logisticProb,
        result: null // Will be resolved by autoTrainML later
      });
    }
    
    // Save back
    if (window.FirebaseDB) {
      await window.FirebaseDB.savePredictions(storedPreds);
    } else {
      if (storedPreds.length > 1000) storedPreds = storedPreds.slice(-1000);
      localStorage.setItem('mlbet_predictions', JSON.stringify(storedPreds));
    }
  },

  /* -------------------------------------------------------
     UTILITIES
     ------------------------------------------------------- */
  _getAbbr(team) {
    // ... rest of code
  },

  /* -------------------------------------------------------
     INITIALIZATION
     ------------------------------------------------------- */
  async init() {
    console.log('⚾ MLBET — Initializing...');

    this.setupEventListeners();
    this.loadSavedApiKey();
    this.setTodayDate();
    this.updateConnectionStatus(false);

    try {
      await this.loadStandings();
      this.initializeModels();
      if (typeof HistoryManager !== 'undefined') HistoryManager.init();
      this.updateConnectionStatus(true);
      
      // Auto-train ML model with historical data
      await this.autoTrainML();
    } catch (err) {
      console.warn('Could not load standings or train ML:', err.message);
    }

    await this.loadGames(this.currentDate);
    this.startAutoRefresh();
    console.log('✅ MLBET — Ready!');
  },

  /* -------------------------------------------------------
     EVENT LISTENERS
     ------------------------------------------------------- */
  setupEventListeners() {
    // Title/Header click to return to global dashboard
    const headerLeft = document.getElementById('header-left');
    if (headerLeft) {
      headerLeft.style.cursor = 'pointer';
      headerLeft.addEventListener('click', () => {
        if (typeof UI !== 'undefined') {
          UI.selectedGamePk = null;
          document.querySelectorAll('.game-card').forEach(card => card.classList.remove('selected'));
          if (typeof UI.switchGlobalView === 'function') {
            UI.switchGlobalView('principal');
          } else {
            const detail = document.getElementById('detail-content');
            const empty = document.getElementById('detail-empty-state');
            if (detail) detail.style.display = 'none';
            if (empty) {
              empty.style.display = 'block';
            }
          }
          if (typeof UI.renderGlobalDashboard === 'function') {
            UI.renderGlobalDashboard(this.analyses, this.topPicks, this.safeParlays);
          }
        }
      });
    }

    // Date navigation
    const dateInput = document.getElementById('date-input');
    const datePrev = document.getElementById('date-prev');
    const dateNext = document.getElementById('date-next');

    if (dateInput) {
      dateInput.addEventListener('change', (e) => {
        this.currentDate = e.target.value;
        this.loadGames(this.currentDate);
      });
    }

    if (datePrev) {
      datePrev.addEventListener('click', () => this.changeDate(-1));
    }

    if (dateNext) {
      dateNext.addEventListener('click', () => this.changeDate(1));
    }

    // API Key
    const saveApiKeyBtn = document.getElementById('save-api-key');
    if (saveApiKeyBtn) {
      saveApiKeyBtn.addEventListener('click', () => this.saveApiKey());
    }

    const apiKeyInput = document.getElementById('odds-api-key');
    if (apiKeyInput) {
      apiKeyInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') this.saveApiKey();
      });
    }

    // Tab buttons (delegated)
    document.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('.tab-btn');
      if (tabBtn) {
        const tab = tabBtn.getAttribute('data-tab');
        if (tab) UI.showTab(tab);
      }
    });

    // Game filter tabs
    const filtersContainer = document.getElementById('games-filter');
    if (filtersContainer) {
      filtersContainer.addEventListener('click', (e) => {
        const filterTab = e.target.closest('.filter-tab');
        if (!filterTab) return;

        filtersContainer.querySelectorAll('.filter-tab').forEach(t =>
          t.classList.remove('active'));
        filterTab.classList.add('active');

        const filter = filterTab.getAttribute('data-filter');
        this.filterGames(filter);
      });
    }

    // Bankroll input
    const bankrollInput = document.getElementById('bankroll-input');
    if (bankrollInput) {
      bankrollInput.addEventListener('input', () => {
        if (UI.selectedGamePk && this.analyses[UI.selectedGamePk]) {
          const analysis = this.analyses[UI.selectedGamePk];
          const bankroll = parseFloat(bankrollInput.value) || 1000;
          UI.renderKellyResults(analysis.bets, bankroll);
        }
      });
    }
  },

  /* -------------------------------------------------------
     DATE MANAGEMENT
     ------------------------------------------------------- */
  setTodayDate() {
    const today = new Date();
    this.currentDate = this.formatDate(today);
    const dateInput = document.getElementById('date-input');
    if (dateInput) dateInput.value = this.currentDate;
  },

  changeDate(delta) {
    const current = new Date(this.currentDate + 'T12:00:00');
    current.setDate(current.getDate() + delta);
    this.currentDate = this.formatDate(current);
    const dateInput = document.getElementById('date-input');
    if (dateInput) dateInput.value = this.currentDate;
    this.loadGames(this.currentDate);
  },

  formatDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  /* -------------------------------------------------------
     API KEY MANAGEMENT
     ------------------------------------------------------- */
  loadSavedApiKey() {
    const savedKey = localStorage.getItem('oddsApiKey') || '';
    if (savedKey && typeof API !== 'undefined') {
      API.setOddsApiKey(savedKey);
      const input = document.getElementById('odds-api-key');
      if (input) input.value = savedKey;
    }
  },

  saveApiKey() {
    const input = document.getElementById('odds-api-key');
    if (!input) return;
    const key = input.value.trim();
    localStorage.setItem('oddsApiKey', key);
    if (typeof API !== 'undefined') {
      API.setOddsApiKey(key);
    }
    // Re-fetch odds with new key
    this.lastOddsRefresh = 0;
    this.loadGames(this.currentDate);
  },

  /* -------------------------------------------------------
     CONNECTION STATUS
     ------------------------------------------------------- */
  updateConnectionStatus(isConnected) {
    const dot = document.getElementById('status-dot');
    const text = document.getElementById('status-text');
    if (dot) {
      dot.className = `status-dot ${isConnected ? 'connected' : 'disconnected'}`;
    }
    if (text) {
      text.textContent = isConnected ? 'Conectado' : 'Sin conexión';
    }
  },

  /* -------------------------------------------------------
     LOAD STANDINGS & INITIALIZE MODELS
     ------------------------------------------------------- */
  async loadStandings() {
    if (typeof API === 'undefined') return;
    try {
      this.standings = await API.getStandings();
    } catch (err) {
      console.warn('Standings fetch failed:', err.message);
      this.standings = null;
    }
  },

  initializeModels() {
    if (typeof Models === 'undefined') return;
    if (Models.Elo && Models.Elo.initializeRatings && this.standings) {
      try {
        Models.Elo.initializeRatings(this.standings);
        console.log('📊 Elo ratings initialized from standings');
      } catch (err) {
        console.warn('Elo initialization failed:', err.message);
      }
    }
  },

  /* -------------------------------------------------------
     LEAGUE AVERAGES
     ------------------------------------------------------- */
  getLeagueAverages() {
    if (this.leagueAverages) return this.leagueAverages;

    // Defaults based on typical MLB season
    this.leagueAverages = {
      avgERA: 4.15,
      avgRunsPerGame: 4.5,
      avgOPS: 0.720,
      avgWHIP: 1.28,
      avgAVG: 0.248,
      avgFIP: 4.10,
    };

    // Try to calculate from available team data
    if (this.standings && Array.isArray(this.standings)) {
      try {
        let totalERA = 0, totalRPG = 0, count = 0;
        for (const record of this.standings) {
          const teams = record.teamRecords || [];
          for (const team of teams) {
            if (team.runsScored && team.gamesPlayed) {
              totalRPG += team.runsScored / team.gamesPlayed;
              count++;
            }
          }
        }
        if (count > 0) {
          this.leagueAverages.avgRunsPerGame = totalRPG / count;
        }
      } catch (err) {
        // Keep defaults
      }
    }

    return this.leagueAverages;
  },

  /* -------------------------------------------------------
     LOAD GAMES FOR A DATE
     ------------------------------------------------------- */
  async loadGames(date) {
    if (this.isLoading) return;
    this.isLoading = true;

    // Show loading in sidebar
    const gamesList = document.getElementById('games-list');
    if (gamesList) {
      gamesList.innerHTML = `
        <div class="game-card-skeleton skeleton-shimmer"></div>
        <div class="game-card-skeleton skeleton-shimmer"></div>
        <div class="game-card-skeleton skeleton-shimmer"></div>
        <div class="game-card-skeleton skeleton-shimmer"></div>
        <div class="game-card-skeleton skeleton-shimmer"></div>`;
    }

    // Show loading in top picks
    const topPicksContainer = document.getElementById('top-picks-scroll');
    if (topPicksContainer) {
      topPicksContainer.innerHTML = `
        <div class="top-pick-skeleton skeleton-shimmer"></div>
        <div class="top-pick-skeleton skeleton-shimmer"></div>
        <div class="top-pick-skeleton skeleton-shimmer"></div>
        <div class="top-pick-skeleton skeleton-shimmer"></div>`;
    }

    try {
      // 1. Fetch schedule
      let schedule = null;
      if (typeof API !== 'undefined') {
        schedule = await API.getSchedule(date);
      }

      if (schedule && schedule.dates && schedule.dates.length > 0) {
        this.games = schedule.dates[0].games || [];
      } else {
        this.games = [];
      }

      this.updateConnectionStatus(this.games.length > 0 || schedule !== null);

      // 2. Fetch odds if API key available and cache expired
      const now = Date.now();
      if (typeof API !== 'undefined' && API.oddsApiKey && (now - this.lastOddsRefresh > this.ODDS_REFRESH_RATE)) {
        try {
          this.marketOdds = await API.getOdds();
          this.lastOddsRefresh = now;
          console.log('💰 Market odds refreshed');
        } catch (err) {
          console.warn('Odds fetch failed:', err.message);
        }
      }

      // 3. Analyze each game
      this.analyses = {};
      const analyzePromises = this.games.map(game => this.analyzeGame(game));
      await Promise.allSettled(analyzePromises);

      // 4. Generate top picks and parlays
      if (typeof Recommender !== 'undefined') {
        this.topPicks = Recommender.getTopPicks(this.analyses, 5);
        this.safeParlays = Recommender.generateSafeParlays(this.analyses, 10);
        
        if (typeof HistoryManager !== 'undefined') {
          HistoryManager.trackPicks(this.topPicks, this.safeParlays, this.games);
          HistoryManager.gradePendingBets(this.games);
          
          // Filter out already graded bets so they disappear from Principal
          this.topPicks = this.topPicks.filter(p => !HistoryManager.gradedBets.find(b => b.category === 'pick' && b.id === `pick_${p.gamePk}_${p.type}_${p.side}`));
          this.safeParlays = this.safeParlays.filter(p => {
             const gIds = p.legs.map(l => l.gamePk).sort().join('_');
             return !HistoryManager.gradedBets.find(b => b.category === 'parlay' && b.id === `parlay_${p.theme}_${gIds}`);
          });
        }
      }

      // 5. Render
      if (typeof UI !== 'undefined') {
        UI.renderGamesList(this.games, this.analyses);
        UI.renderTopPicks(this.topPicks);
        
        if (typeof UI.renderGlobalDashboard === 'function') {
           UI.renderGlobalDashboard(this.analyses, this.topPicks, this.safeParlays);
        }

        if (UI.currentGlobalView === 'history') {
           UI.renderHistoryView();
        }
      }


      // 7. If a game was selected, refresh its detail, else show global dashboard
      if (UI && UI.selectedGamePk && this.analyses[UI.selectedGamePk]) {
        UI.renderGameDetail(UI.selectedGamePk, this.analyses[UI.selectedGamePk]);
      } else {
        if (UI && typeof UI.renderGlobalDashboard === 'function') {
          UI.renderGlobalDashboard(this.analyses, this.topPicks, this.safeParlays);
        }
      }

    } catch (err) {
      console.error('Error loading games:', err);
      this.updateConnectionStatus(false);
      if (typeof UI !== 'undefined') {
        const errDiv = document.createElement('div');
        errDiv.style.color = 'red';
        errDiv.style.padding = '20px';
        errDiv.style.background = '#222';
        errDiv.innerText = 'CRASH: ' + err.stack;
        document.body.prepend(errDiv);
        UI.renderGamesList([], {});
        UI.renderTopPicks([]);
      }
    } finally {
      this.isLoading = false;
    }
  },

  /* -------------------------------------------------------
     ANALYZE A SINGLE GAME (All Models)
     ------------------------------------------------------- */
  async analyzeGame(game) {
    const gamePk = game.gamePk;
    if (!gamePk) return null;

    try {
      const homeTeam = game.teams && game.teams.home && game.teams.home.team;
      const awayTeam = game.teams && game.teams.away && game.teams.away.team;

      if (!homeTeam || !awayTeam) return null;

      const homeId = homeTeam.id;
      const awayId = awayTeam.id;

      // Build game info
      const gameInfo = {
        gamePk,
        homeTeam: homeTeam.name || 'Home',
        awayTeam: awayTeam.name || 'Away',
        homeAbbr: this._getAbbr(homeTeam),
        awayAbbr: this._getAbbr(awayTeam),
        homeId,
        awayId,
        homeRecord: this._getRecord(game.teams.home),
        awayRecord: this._getRecord(game.teams.away),
        venue: game.venue ? game.venue.name : '',
        gameDate: game.gameDate,
        status: game.status ? game.status.abstractGameState : 'Preview',
      };

      // Get probable pitchers
      const homeProbPitcher = game.teams.home.probablePitcher || null;
      const awayProbPitcher = game.teams.away.probablePitcher || null;

      // Parallel data fetching
      const [homeStats, awayStats, homePitcherStats, awayPitcherStats, homeRecent, awayRecent, h2hData] =
        await Promise.allSettled([
          typeof API !== 'undefined' ? API.getTeamStats(homeId) : Promise.resolve(null),
          typeof API !== 'undefined' ? API.getTeamStats(awayId) : Promise.resolve(null),
          homeProbPitcher && typeof API !== 'undefined' ? API.getPitcherStats(homeProbPitcher.id) : Promise.resolve(null),
          awayProbPitcher && typeof API !== 'undefined' ? API.getPitcherStats(awayProbPitcher.id) : Promise.resolve(null),
          typeof API !== 'undefined' ? API.getTeamRecentGames(homeId, 10) : Promise.resolve(null),
          typeof API !== 'undefined' ? API.getTeamRecentGames(awayId, 10) : Promise.resolve(null),
          typeof API !== 'undefined' ? API.getHeadToHead(homeId, awayId) : Promise.resolve(null),
        ]).then(results => results.map(r => r.status === 'fulfilled' ? r.value : null));

      // Get weather from game data
      const weather = game.weather || null;

      // Get park factor
      let parkFactor = { overall: 1.0, hr: 1.0, runs: 1.0, name: gameInfo.venue };
      if (typeof API !== 'undefined') {
        const pf = API.getParkFactor(homeId);
        if (pf) {
          parkFactor = {
            overall: pf.runFactor || 1.0,
            hr: pf.hrFactor || 1.0,
            runs: pf.runFactor || 1.0,
            name: pf.name || gameInfo.venue,
          };
        }
      }

      // Prepare pitcher data
      const homePitcher = this._buildPitcherData(homeProbPitcher, homePitcherStats);
      const awayPitcher = this._buildPitcherData(awayProbPitcher, awayPitcherStats);

      gameInfo.homePitcher = homePitcher;
      gameInfo.awayPitcher = awayPitcher;

      // League averages
      const leagueAvg = this.getLeagueAverages();

      // =========================================
      // RUN ALL MODELS
      // =========================================

      let eloResult = null;
      let poissonResult = null;
      let logisticResult = null;
      let compositeResult = null;

      if (typeof Models !== 'undefined') {

        // --- ELO MODEL ---
        try {
          if (Models.Elo && Models.Elo.predict) {
            eloResult = Models.Elo.predict(
              homeId, awayId,
              homePitcher, awayPitcher,
              leagueAvg.avgERA
            );
          }
        } catch (err) {
          console.warn(`Elo model failed for game ${gamePk}:`, err.message);
        }

        // --- POISSON MODEL ---
        try {
          if (Models.Poisson && Models.Poisson.predict) {
            const homeHitting = homeStats && homeStats.hitting ? homeStats.hitting : homeStats;
            const awayHitting = awayStats && awayStats.hitting ? awayStats.hitting : awayStats;
            const homePitching = homeStats && homeStats.pitching ? homeStats.pitching : homeStats;
            const awayPitching = awayStats && awayStats.pitching ? awayStats.pitching : awayStats;

            poissonResult = Models.Poisson.predict(
              {
                runsPerGame: this._getStat(homeHitting, 'runsPerGame', 'rpg') || leagueAvg.avgRunsPerGame,
                runsAllowedPerGame: this._getStat(homePitching, 'runsAllowedPerGame', 'rapg') || leagueAvg.avgRunsPerGame,
                ops: this._getStat(homeHitting, 'ops', 'OPS') || leagueAvg.avgOPS,
                era: this._getStat(homePitching, 'era', 'ERA') || leagueAvg.avgERA,
              },
              {
                runsPerGame: this._getStat(awayHitting, 'runsPerGame', 'rpg') || leagueAvg.avgRunsPerGame,
                runsAllowedPerGame: this._getStat(awayPitching, 'runsAllowedPerGame', 'rapg') || leagueAvg.avgRunsPerGame,
                ops: this._getStat(awayHitting, 'ops', 'OPS') || leagueAvg.avgOPS,
                era: this._getStat(awayPitching, 'era', 'ERA') || leagueAvg.avgERA,
              },
              parkFactor.overall,
              leagueAvg.avgRunsPerGame,
              weather
            );
          }
        } catch (err) {
          console.warn(`Poisson model failed for game ${gamePk}:`, err.message);
        }

        // --- LOGISTIC MODEL ---
        try {
          if (Models.Logistic && Models.Logistic.predict) {
            const homeData = this._buildLogisticData(homeStats, homePitcher, homeRecent, h2hData, parkFactor, true);
            const awayData = this._buildLogisticData(awayStats, awayPitcher, awayRecent, h2hData, parkFactor, false);
            logisticResult = Models.Logistic.predict(homeData, awayData);
          }
        } catch (err) {
          console.warn(`Logistic model failed for game ${gamePk}:`, err.message);
        }

        // --- COMPOSITE MODEL ---
        try {
          if (Models.Composite && Models.Composite.combine) {
            compositeResult = Models.Composite.combine(eloResult, poissonResult, logisticResult);
          } else {
            // Fallback composite
            const eloProb = eloResult ? eloResult.homeWinProb : 0.5;
            const poissonProb = poissonResult ? poissonResult.homeWinProb : 0.5;
            const logisticProb = logisticResult ? logisticResult.homeWinProb : 0.5;
            const compositeProb = eloProb * 0.30 + poissonProb * 0.25 + logisticProb * 0.45;
            compositeResult = {
              homeWinProb: compositeProb,
              awayWinProb: 1 - compositeProb,
              confidence: 0.5,
              consensus: 'MODERADO',
              modelBreakdown: {
                elo: eloProb,
                poisson: poissonProb,
                logistic: logisticProb,
              }
            };
          }
          
          // Save predictions for ML Training
          if (eloResult && poissonResult && logisticResult) {
            this.saveMLPrediction(
              gamePk, 
              eloResult.homeWinProb, 
              poissonResult.homeWinProb, 
              logisticResult.homeWinProb
            );
          }
        } catch (err) {
          console.warn(`Composite model failed for game ${gamePk}:`, err.message);
          compositeResult = { homeWinProb: 0.5, awayWinProb: 0.5, confidence: 0.3, consensus: 'DIVIDIDO' };
        }
      }

      // --- MATCH MARKET ODDS ---
      const gameMarketOdds = this._matchMarketOdds(gameInfo, this.marketOdds);

      // --- GENERATE BET RECOMMENDATIONS ---
      let bets = [];
      if (typeof Recommender !== 'undefined' && compositeResult) {
        try {
          bets = Recommender.generateAllBets(compositeResult, poissonResult, gameMarketOdds, gameInfo);
        } catch (err) {
          console.warn(`Bet generation failed for game ${gamePk}:`, err.message);
        }
      }

      // --- BUILD BULLPEN DATA ---
      const homeBullpen = homeStats ? this._extractBullpenData(homeStats) : null;
      const awayBullpen = awayStats ? this._extractBullpenData(awayStats) : null;

      // Build complete analysis object
      const analysis = {
        gamePk,
        gameInfo,
        homeStats,
        awayStats,
        homePitcher,
        awayPitcher,
        homeRecent: homeRecent ? (Array.isArray(homeRecent) ? homeRecent : homeRecent.games || []) : [],
        awayRecent: awayRecent ? (Array.isArray(awayRecent) ? awayRecent : awayRecent.games || []) : [],
        h2hData: h2hData || null,
        weather,
        parkFactor,
        homeBullpen,
        awayBullpen,
        eloResult,
        poissonResult,
        logisticResult,
        compositeResult,
        bets,
        liveData: null,
        marketOdds: gameMarketOdds,
      };

      this.analyses[gamePk] = analysis;
      return analysis;

    } catch (err) {
      console.error(`Error analyzing game ${gamePk}:`, err);
      return null;
    }
  },

  /* -------------------------------------------------------
     SELECT A GAME
     ------------------------------------------------------- */
  async selectGame(gamePk) {
    if (typeof UI === 'undefined') return;

    UI.selectedGamePk = gamePk;

    // Highlight in sidebar
    document.querySelectorAll('.game-card').forEach(card => {
      card.classList.toggle('selected', card.getAttribute('data-gamepk') == gamePk);
    });

    let analysis = this.analyses[gamePk];

    if (!analysis) {
      // Find the game and analyze it
      const game = this.games.find(g => g.gamePk === gamePk || g.gamePk == gamePk);
      if (game) {
        analysis = await this.analyzeGame(game);
      }
    }

    if (analysis) {
      UI.renderGameDetail(gamePk, analysis);
      UI.switchGlobalView('game-detail');

      // If game is live, fetch live data
      const status = analysis.gameInfo ? analysis.gameInfo.status : 'Preview';
      if (status === 'Live' || status === 'In Progress' || status === 'Final') {
        await this.updateLiveGame(gamePk);
      }
    } else {
      const detail = document.getElementById('detail-content');
      const empty = document.getElementById('detail-empty-state');
      if (detail) detail.style.display = 'none';
      if (empty) {
        empty.style.display = 'flex';
        empty.innerHTML = `
          <div class="empty-icon">⚠️</div>
          <h2>Error al cargar</h2>
          <p>No se pudo analizar este partido. Intenta de nuevo.</p>
          <p style="color: #ff5555; font-size: 12px; margin-top: 10px; font-family: monospace; background: rgba(0,0,0,0.5); padding: 10px; border-radius: 4px;">DEBUG INFO:<br>GamePK: ${gamePk}<br>¿Game encontrado en lista?: ${!!this.games.find(g => g.gamePk == gamePk)}<br>¿Analysis es null?: ${analysis === null}</p>`;
      }
    }
  },

  /* -------------------------------------------------------
     LIVE GAME UPDATES
     ------------------------------------------------------- */
  async updateLiveGame(gamePk) {
    if (typeof API === 'undefined') return;

    try {
      const liveData = await API.getGameLive(gamePk);
      if (!liveData) return;

      const analysis = this.analyses[gamePk];
      if (!analysis) return;

      // Parse live data
      const linescore = liveData.liveData && liveData.liveData.linescore;
      if (linescore) {
        analysis.liveData = {
          inning: linescore.currentInning || 0,
          halfInning: linescore.inningHalf || 'Top',
          outs: linescore.outs || 0,
          homeScore: (linescore.teams && linescore.teams.home) ? linescore.teams.home.runs || 0 : 0,
          awayScore: (linescore.teams && linescore.teams.away) ? linescore.teams.away.runs || 0 : 0,
          homeHits: (linescore.teams && linescore.teams.home) ? linescore.teams.home.hits || 0 : 0,
          awayHits: (linescore.teams && linescore.teams.away) ? linescore.teams.away.hits || 0 : 0,
          innings: linescore.innings || [],
          isLive: true,
          status: analysis.gameInfo ? analysis.gameInfo.status : '',
          runners: {
            first: !!(linescore.offense && linescore.offense.first),
            second: !!(linescore.offense && linescore.offense.second),
            third: !!(linescore.offense && linescore.offense.third),
          },
        };

        // Calculate live win probability
        if (typeof Models !== 'undefined' && Models.LiveWinProb) {
          try {
            const wp = Models.LiveWinProb.calculate(
              analysis.liveData.inning,
              analysis.liveData.halfInning,
              analysis.liveData.outs,
              analysis.liveData.homeScore,
              analysis.liveData.awayScore,
              analysis.liveData.runners
            );
            analysis.liveData.winProb = wp;

            // Cash out advice
            if (analysis.compositeResult) {
              const initialProb = analysis.compositeResult.homeWinProb;
              const cashOutAdvice = Models.LiveWinProb.getCashOutAdvice(
                initialProb,
                wp.homeWinProb
              );
              analysis.liveData.cashOutAdvice = cashOutAdvice;
            }
          } catch (err) {
            console.warn('Live WP calculation failed:', err.message);
          }
        }
      }

      // Update UI if this game is selected
      if (UI.selectedGamePk == gamePk) {
        UI.renderLiveMonitor(analysis.liveData, analysis.compositeResult);
      }

    } catch (err) {
      console.warn(`Live data fetch failed for ${gamePk}:`, err.message);
    }
  },

  async refreshLiveGames() {
    const liveGames = this.games.filter(g => {
      const status = g.status ? g.status.abstractGameState : '';
      return status === 'Live' || status === 'In Progress';
    });

    if (liveGames.length === 0) return;

    for (const game of liveGames) {
      await this.updateLiveGame(game.gamePk);
    }

    // Refresh sidebar scores
    if (typeof UI !== 'undefined') {
      UI.renderGamesList(this.games, this.analyses);
    }
  },

  /* -------------------------------------------------------
     AUTO REFRESH
     ------------------------------------------------------- */
  startAutoRefresh() {
    // Clear any existing intervals
    if (this.refreshInterval) clearInterval(this.refreshInterval);

    // Refresh live games every 30 seconds
    this.refreshInterval = setInterval(() => {
      this.refreshLiveGames();
    }, this.REFRESH_RATE);
  },

  stopAutoRefresh() {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
      this.refreshInterval = null;
    }
  },

  /* -------------------------------------------------------
     GAME FILTERING
     ------------------------------------------------------- */
  filterGames(filter) {
    const cards = document.querySelectorAll('.game-card');
    cards.forEach(card => {
      const status = card.getAttribute('data-status') || '';
      let show = true;

      switch (filter) {
        case 'live':
          show = status === 'Live' || status === 'In Progress';
          break;
        case 'pregame':
          show = status === 'Preview' || status === 'Pre-Game' || status === 'Warmup';
          break;
        case 'final':
          show = status === 'Final' || status === 'Game Over';
          break;
        case 'all':
        default:
          show = true;
          break;
      }

      card.style.display = show ? '' : 'none';
    });
  },

  /* -------------------------------------------------------
     HELPER: Build Pitcher Data
     ------------------------------------------------------- */
  _buildPitcherData(probPitcher, pitcherStats) {
    if (!probPitcher) {
      return {
        name: 'Por definir',
        fullName: 'Por definir',
        id: null,
        era: 4.50,
        fip: 4.50,
        whip: 1.30,
        k9: 8.0,
        bb9: 3.0,
        ip: 0,
        wins: 0,
        losses: 0,
      };
    }

    const stats = pitcherStats || {};
    return {
      name: probPitcher.fullName || probPitcher.lastName || 'TBD',
      fullName: probPitcher.fullName || `${probPitcher.firstName || ''} ${probPitcher.lastName || ''}`.trim(),
      id: probPitcher.id,
      era: parseFloat(stats.era || stats.ERA) || 4.50,
      fip: parseFloat(stats.fip || stats.FIP) || 4.50,
      whip: parseFloat(stats.whip || stats.WHIP) || 1.30,
      k9: parseFloat(stats.k9 || stats.strikeoutsPer9Inn || stats.kPer9) || 8.0,
      bb9: parseFloat(stats.bb9 || stats.walksPer9Inn || stats.bbPer9) || 3.0,
      ip: parseFloat(stats.ip || stats.inningsPitched || stats.IP) || 0,
      wins: parseInt(stats.wins || stats.W) || 0,
      losses: parseInt(stats.losses || stats.L) || 0,
      record: `${stats.wins || 0}-${stats.losses || 0}`,
      last3: stats.last3 || stats.gameLog || [],
    };
  },

  /* -------------------------------------------------------
     HELPER: Build Logistic Model Data
     ------------------------------------------------------- */
  _buildLogisticData(teamStats, pitcher, recentGames, h2hData, parkFactor, isHome) {
    const hitting = teamStats && teamStats.hitting ? teamStats.hitting : (teamStats || {});
    const pitching = teamStats && teamStats.pitching ? teamStats.pitching : (teamStats || {});

    // Recent form
    let last10 = { wins: 5, losses: 5, runsScored: 45, runsAllowed: 45 };
    if (recentGames && Array.isArray(recentGames) && recentGames.length > 0) {
      const games = recentGames.slice(0, 10);
      last10 = {
        wins: games.filter(g => g.isWinner || g.result === 'W').length,
        losses: games.filter(g => !g.isWinner && g.result !== 'W').length,
        runsScored: games.reduce((sum, g) => sum + (g.runsScored || g.runs || 0), 0),
        runsAllowed: games.reduce((sum, g) => sum + (g.runsAllowed || g.oppRuns || 0), 0),
      };
    } else if (recentGames && recentGames.games) {
      const games = recentGames.games.slice(0, 10);
      last10 = {
        wins: games.filter(g => g.isWinner || g.result === 'W').length,
        losses: games.filter(g => !g.isWinner && g.result !== 'W').length,
        runsScored: games.reduce((sum, g) => sum + (g.runsScored || g.runs || 0), 0),
        runsAllowed: games.reduce((sum, g) => sum + (g.runsAllowed || g.oppRuns || 0), 0),
      };
    }

    // H2H
    let h2h = { wins: 0, losses: 0 };
    if (h2hData) {
      if (isHome) {
        h2h = { wins: h2hData.homeWins || 0, losses: h2hData.awayWins || 0 };
      } else {
        h2h = { wins: h2hData.awayWins || 0, losses: h2hData.homeWins || 0 };
      }
    }

    return {
      starterERA: pitcher ? pitcher.era : 4.50,
      starterFIP: pitcher ? pitcher.fip : 4.50,
      teamOPS: parseFloat(hitting.ops || hitting.OPS) || 0.720,
      teamERA: parseFloat(pitching.era || pitching.ERA) || 4.15,
      bullpenERA: parseFloat(pitching.bullpenERA) || 4.00,
      bullpenIP3: parseFloat(pitching.recentBullpenIP) || 9.0, // innings pitched last 3 days
      last10Record: last10,
      isHome,
      h2hRecord: h2h,
      parkFactor: parkFactor ? parkFactor.overall : 1.0,
      restDays: 1,
      runDifferential: last10.runsScored - last10.runsAllowed,
    };
  },

  /* -------------------------------------------------------
     HELPER: Extract Bullpen Data
     ------------------------------------------------------- */
  _extractBullpenData(teamStats) {
    const pitching = teamStats && teamStats.pitching ? teamStats.pitching : (teamStats || {});
    return {
      era: parseFloat(pitching.bullpenERA || pitching.era || pitching.ERA) || 4.00,
      inningsLast3Days: parseFloat(pitching.recentBullpenIP) || Math.random() * 12 + 3,
      whip: parseFloat(pitching.bullpenWHIP || pitching.whip || pitching.WHIP) || 1.30,
    };
  },

  /* -------------------------------------------------------
     HELPER: Match Market Odds to Game
     ------------------------------------------------------- */
  _matchMarketOdds(gameInfo, allOdds) {
    if (!allOdds || !Array.isArray(allOdds)) return {};

    const homeId = gameInfo.homeId || (typeof API !== 'undefined' ? API.matchOddsTeamName(gameInfo.homeTeam) : null);
    const awayId = gameInfo.awayId || (typeof API !== 'undefined' ? API.matchOddsTeamName(gameInfo.awayTeam) : null);

    for (const oddsGame of allOdds) {
      const oddsHomeId = typeof API !== 'undefined' ? API.matchOddsTeamName(oddsGame.homeTeam) : null;
      const oddsAwayId = typeof API !== 'undefined' ? API.matchOddsTeamName(oddsGame.awayTeam) : null;

      if (homeId && awayId && oddsHomeId && oddsAwayId && homeId === oddsHomeId && awayId === oddsAwayId) {
        const consensus = oddsGame.consensus || {};
        return {
          home: consensus.moneyline?.home || 0,
          away: consensus.moneyline?.away || 0,
          totalLine: consensus.totals?.line || 0,
          over: consensus.totals?.over || 0,
          under: consensus.totals?.under || 0,
          homeRL: consensus.spreads?.homePrice || 0,
          awayRL: consensus.spreads?.awayPrice || 0,
          homeSpreadLine: consensus.spreads?.line || 0,
        };
      }
    }
    return {};
  },



  

  _decimalToAmerican(decimal) {
    if (!decimal || decimal <= 1) return -110;
    if (decimal >= 2) return Math.round((decimal - 1) * 100);
    return Math.round(-100 / (decimal - 1));
  },

  /* -------------------------------------------------------
     HELPER: Get team abbreviation
     ------------------------------------------------------- */
  _getAbbr(team) {
    if (!team) return '???';
    if (team.abbreviation) return team.abbreviation;

    // Try to find in API team info
    if (typeof API !== 'undefined' && API.getTeamInfo) {
      const info = API.getTeamInfo(team.id);
      if (info && info.abbr) return info.abbr;
    }

    // Fallback: extract from name
    const name = (team.teamName || team.name || '').toLowerCase();
    const abbrs = {
      'yankees': 'NYY', 'red sox': 'BOS', 'blue jays': 'TOR', 'orioles': 'BAL', 'rays': 'TB',
      'guardians': 'CLE', 'twins': 'MIN', 'white sox': 'CWS', 'tigers': 'DET', 'royals': 'KC',
      'astros': 'HOU', 'mariners': 'SEA', 'rangers': 'TEX', 'angels': 'LAA', 'athletics': 'OAK',
      'braves': 'ATL', 'mets': 'NYM', 'phillies': 'PHI', 'marlins': 'MIA', 'nationals': 'WSH',
      'brewers': 'MIL', 'cubs': 'CHC', 'cardinals': 'STL', 'reds': 'CIN', 'pirates': 'PIT',
      'dodgers': 'LAD', 'giants': 'SF', 'padres': 'SD', 'diamondbacks': 'ARI', 'rockies': 'COL',
    };

    for (const [key, abbr] of Object.entries(abbrs)) {
      if (name.includes(key)) return abbr;
    }

    return (team.teamName || team.name || '???').substring(0, 3).toUpperCase();
  },

  _getRecord(teamEntry) {
    if (!teamEntry || !teamEntry.leagueRecord) return '';
    const lr = teamEntry.leagueRecord;
    return `(${lr.wins || 0}-${lr.losses || 0})`;
  },

  _getStat(obj, ...keys) {
    if (!obj) return null;
    for (const key of keys) {
      if (obj[key] !== undefined && obj[key] !== null) {
        const val = parseFloat(obj[key]);
        if (!isNaN(val)) return val;
      }
    }
    return null;
  },
};

// ─── Initialize when DOM is ready ───
document.addEventListener('DOMContentLoaded', () => {
  App.init();
  window.app = App; window.App = App; // Expose to window for debugging
});
