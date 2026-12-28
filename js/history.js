const HistoryManager = {
  pendingBets: [],
  gradedBets: [],

  init() {
    this.loadFromStorage();
    
    // Patch to regrade incorrectly graded bets
    if (localStorage.getItem('mlb_hist_v') !== '10') {
      const todayStart = new Date();
      todayStart.setHours(0,0,0,0);
      const wrongGraded = this.gradedBets.filter(b => b.gradedAt > todayStart.getTime());
      this.gradedBets = this.gradedBets.filter(b => b.gradedAt <= todayStart.getTime());
      this.pendingBets.push(...wrongGraded);
      localStorage.setItem('mlb_hist_v', '10');
      this.saveToStorage();
    }
    
    
    this.purgeOldBets();

    // TEMPORARY: Inject fake bets for testing if empty
    if (this.gradedBets.length === 0) {
      const today = new Date();
      const yesterday = new Date();
      yesterday.setDate(today.getDate() - 1); // 15/06 or 14/06 depending on timezone
      
      // We will inject based on window.App.games for the 14th if possible, or just hardcode some Pks
      // Actually, we can just use 823368 which was in the user's debug info for 14/06!
      
      this.gradedBets.push({
        id: 'test_yesterday',
        category: 'pick',
        result: 'won',
        gradedAt: Date.now(),
        gamePks: [823368], // from user screenshot for 14/06
        data: {
          type: 'moneyline', side: 'home', gamePk: 823368, awayAbbr: 'TEST', homeAbbr: 'YEST', label: 'Test Ayer'
        }
      });
      
      this.saveToStorage();
    }

  },

  loadFromStorage() {
    try {
      const p = localStorage.getItem('mlb_pending_bets');
      if (p) this.pendingBets = JSON.parse(p);
      const g = localStorage.getItem('mlb_graded_bets');
      if (g) this.gradedBets = JSON.parse(g);
    } catch (e) {
      console.error("Error loading history from storage", e);
    }
  },

  saveToStorage() {
    try {
      localStorage.setItem('mlb_pending_bets', JSON.stringify(this.pendingBets));
      localStorage.setItem('mlb_graded_bets', JSON.stringify(this.gradedBets));
    } catch (e) {
      console.warn('LocalStorage full! Purging old data...', e);
      // Auto-recover from QuotaExceededError by slicing arrays
      if (this.pendingBets.length > 50) this.pendingBets = this.pendingBets.slice(-50);
      if (this.gradedBets.length > 50) this.gradedBets = this.gradedBets.slice(-50);
      try {
        localStorage.setItem('mlb_pending_bets', JSON.stringify(this.pendingBets));
        localStorage.setItem('mlb_graded_bets', JSON.stringify(this.gradedBets));
      } catch (err) {
        localStorage.clear(); // Nuclear option if still failing
      }
    }
  },

  purgeOldBets() {
    const now = Date.now();
    const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

    const initialGradedLen = this.gradedBets.length;
    this.gradedBets = this.gradedBets.filter(b => (now - (b.gradedAt || now)) < SEVEN_DAYS);

    const initialPendingLen = this.pendingBets.length;
    this.pendingBets = this.pendingBets.filter(b => (now - (b.createdAt || now)) < SEVEN_DAYS);

    if (this.gradedBets.length !== initialGradedLen || this.pendingBets.length !== initialPendingLen) {
      this.saveToStorage();
    }
  },



  trackPicks(topPicks, parlays, gamesCache) {
    let addedNew = false;
    const now = Date.now();

    const isScheduled = (pk) => {
       if (!gamesCache) return true;
       const g = gamesCache.find(x => x && String(x.gamePk) === String(pk));
       if (!g || !g.status) return true;
       const s = (typeof g.status === 'string') ? g.status.toLowerCase() : '';
       return s.includes('scheduled') || s.includes('pre-game') || s.includes('warmup');
    };

    // Track Top Picks
    if (topPicks && topPicks.length > 0) {
      topPicks.forEach(pick => {
        if (!isScheduled(pick.gamePk)) return; // No trackear en vivo

        const id = `pick_${pick.gamePk}_${pick.type}_${pick.side}`;
        if (!this.pendingBets.find(b => b.id === id) && !this.gradedBets.find(b => b.id === id)) {
          this.pendingBets.push({
            id: id,
            category: 'pick',
            createdAt: now,
            data: pick,
            gamePks: [pick.gamePk]
          });
          addedNew = true;
        }
      });
    }

    // Track Parlays
    if (parlays && parlays.length > 0) {
      parlays.forEach(parlay => {
        const allScheduled = parlay.legs.every(l => isScheduled(l.gamePk));
        if (!allScheduled) return; // No trackear parlays si algún juego ya inició

        const gameIds = parlay.legs.map(l => l.gamePk).sort().join('_');
        const id = `parlay_${parlay.theme}_${gameIds}`;
        if (!this.pendingBets.find(b => b.id === id) && !this.gradedBets.find(b => b.id === id)) {
          this.pendingBets.push({
            id: id,
            category: 'parlay',
            createdAt: now,
            data: parlay,
            gamePks: parlay.legs.map(l => l.gamePk)
          });
          addedNew = true;
        }
      });
    }

    if (addedNew) {
      this.saveToStorage();
    }
  },



  async gradePendingBets(gamesCache) {
    if (!this.pendingBets.length) return;

    let gradedAny = false;
    const now = Date.now();
    const stillPending = [];

    // Process bets sequentially to avoid API spam
    for (const betObj of this.pendingBets) {
      const games = [];
      
      for (const pk of betObj.gamePks) {
        let g = gamesCache.find(cached => cached && String(cached.gamePk) === String(pk));
        
        let isFinal = false;
        if (g && g.status) {
           const s = (typeof g.status === 'string') ? g.status : (g.status.detailedState || g.status.abstractGameState || '');
           const lowerS = s.toLowerCase();
           isFinal = lowerS.includes('final') || lowerS.includes('game over') || lowerS.includes('completed');
        }

        // If not found in cache or not final, fetch from API
        if (!g || !isFinal) {
           if (typeof API !== 'undefined') {
              try {
                const rawLive = await API.getGameLive(pk);
                if (rawLive) {
                  const parsedLive = API._parseLiveGame(rawLive);
                  
                  // Construct the game object expected by _gradeSingleBet
                  // Note: _gradeSingleBet expects a game object similar to schedule games
                  // which has game.linescore
                  g = {
                    gamePk: pk,
                    status: parsedLive.status,
                    linescore: rawLive.liveData && rawLive.liveData.linescore ? rawLive.liveData.linescore : null
                  };
                  
                  const lowerS = (g.status || '').toLowerCase();
                  isFinal = lowerS.includes('final') || lowerS.includes('game over') || lowerS.includes('completed');
                }
              } catch(e) {
                console.warn('Failed to fetch live game for grading', pk);
              }
           }
        }
        
        // Add to games array regardless so it can fail the allFinal check if still missing
        games.push(g);
      }
      
      const allFinal = games.every(g => {
        if (!g || !g.status) return false;
        const s = (typeof g.status === 'string') ? g.status : (g.status.detailedState || g.status.abstractGameState || '');
        const lowerS = s.toLowerCase();
        return lowerS.includes('final') || lowerS.includes('game over') || lowerS.includes('completed');
      });
      
      if (!allFinal) {
        stillPending.push(betObj);
        continue;
      }

      try {
        let result = null;

        if (betObj.category === 'pick') {
          const game = games[0];
          result = this._gradeSingleBet(betObj.data, game);
        } else if (betObj.category === 'parlay') {
          let allWon = true;
          for (const leg of betObj.data.legs) {
            const game = games.find(g => g && String(g.gamePk) === String(leg.gamePk));
            const legResult = this._gradeSingleBet(leg, game);
            if (legResult !== 'won') {
              allWon = false;
              break;
            }
          }
          result = allWon ? 'won' : 'lost';
        }

        if (result === 'won' || result === 'lost') {
          betObj.result = result;
          betObj.gradedAt = now;
          this.gradedBets.push(betObj);
          gradedAny = true;
        } else {
          stillPending.push(betObj);
        }
      } catch (e) {
        console.error("Error grading bet", betObj, e);
        stillPending.push(betObj);
      }
    }

    if (gradedAny) {
      this.gradedBets.sort((a, b) => b.gradedAt - a.gradedAt);
      this.pendingBets = stillPending;
      this.saveToStorage();
      
      if (typeof UI !== 'undefined' && UI.currentGlobalView === 'history') {
        UI.renderHistoryView();
      }
    }
    
    let debugBox = document.getElementById('hist-debug');
    if (debugBox) {
      debugBox.remove();
    }
  },



  _gradeSingleBet(bet, game) {
    if (!game || !game.linescore) return null;
    
    const ls = game.linescore;
    const hs = ls.teams?.home?.runs ?? 0;
    const as = ls.teams?.away?.runs ?? 0;

    let won = false;

    switch (bet.type) {
      case 'moneyline':
        if (bet.side === 'home') won = hs > as;
        if (bet.side === 'away') won = as > hs;
        break;
      case 'runline':
        const line = bet.line || 0;
        if (bet.side === 'home') won = (hs + line) > as;
        if (bet.side === 'away') won = (as + line) > hs;
        break;
      case 'total':
        const totalLine = bet.line || 0;
        if (bet.side === 'over') won = (hs + as) > totalLine;
        if (bet.side === 'under') won = (hs + as) < totalLine;
        break;
      case 'first_inning_ou':
        const inn1 = ls.innings && ls.innings.length > 0 ? ls.innings[0] : null;
        if (!inn1) { return null; }
        const inn1Runs = (inn1.away?.runs || 0) + (inn1.home?.runs || 0);
        
        let fLine = bet.line;
        if (fLine === undefined) {
           if (bet.label && bet.label.includes('2.5')) fLine = 2.5;
           else fLine = 0.5;
        }
        
        if (bet.side === 'over') won = inn1Runs > fLine;
        if (bet.side === 'under') won = inn1Runs < fLine;
        break;
      case 'nrfi':
        const innN = ls.innings && ls.innings.length > 0 ? ls.innings[0] : null;
        if (!innN) { return null; } // If innings data isn't available yet, stay pending
        const runs = (innN.away?.runs || 0) + (innN.home?.runs || 0);
        if (bet.side === 'yrfi') {
           won = runs > 0;
        } else {
           won = runs === 0;
        }
        break;
      case 'first5':
        let f5_hs = 0;
        let f5_as = 0;
        if (ls.innings) {
           for (let i = 0; i < 5 && i < ls.innings.length; i++) {
              f5_as += ls.innings[i].away?.runs || 0;
              f5_hs += ls.innings[i].home?.runs || 0;
           }
        }
        if (bet.side === 'home') won = f5_hs > f5_as;
        else if (bet.side === 'away') won = f5_as > f5_hs;
        else if (bet.side === 'over') won = (f5_hs + f5_as) > (bet.line || 4.5);
        else if (bet.side === 'under') won = (f5_hs + f5_as) < (bet.line || 4.5);
        else return null; // unknown side
        break;
      default:
        // By default if we don't know the type, do not grade it (return null)
        return null; 
    }

    return won ? 'won' : 'lost';
  }
};
