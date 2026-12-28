// ============================================================================
// api.js — MLB Betting Intelligence Dashboard Data Layer
// ============================================================================
// MLB Stats API  – FREE, no key needed
//   Base: https://statsapi.mlb.com/api/v1
//
// The Odds API – FREE tier (500 req/month), needs API key
//   Base: https://api.the-odds-api.com/v4
// ============================================================================

const API = {

  // ──────────────────────────────────────────────────────────────────────────
  // Configuration
  // ──────────────────────────────────────────────────────────────────────────
  oddsApiKey: localStorage.getItem('oddsApiKey') || '',
  cache: {},
  CACHE_TTL: 5 * 60 * 1000, // 5 minutes

  MLB_BASE: 'https://statsapi.mlb.com/api/v1',
  ODDS_BASE: 'https://api.the-odds-api.com/v4',
  CURRENT_SEASON: new Date().getFullYear(),

  // ──────────────────────────────────────────────────────────────────────────
  // API Key Management
  // ──────────────────────────────────────────────────────────────────────────
  setOddsApiKey(key) {
    this.oddsApiKey = key;
    localStorage.setItem('oddsApiKey', key);
  },

  // ──────────────────────────────────────────────────────────────────────────
  // Cache Utility
  // ──────────────────────────────────────────────────────────────────────────
  async getCachedOrFetch(cacheKey, fetchFn, ttl) {
    const now = Date.now();
    const ttlMs = ttl || this.CACHE_TTL;
    const entry = this.cache[cacheKey];
    if (entry && (now - entry.timestamp) < ttlMs) {
      return entry.data;
    }
    try {
      const data = await fetchFn();
      this.cache[cacheKey] = { data, timestamp: now };
      return data;
    } catch (err) {
      console.error(`[API] Fetch failed for "${cacheKey}":`, err);
      // Return stale cache if available, otherwise null
      if (entry) return entry.data;
      return null;
    }
  },

  clearCache() {
    this.cache = {};
  },

  // ──────────────────────────────────────────────────────────────────────────
  // Odds Conversion Utilities
  // ──────────────────────────────────────────────────────────────────────────
  americanToImpliedProb(odds) {
    if (odds === 0 || odds == null) return 0.5;
    if (odds < 0) {
      return Math.abs(odds) / (Math.abs(odds) + 100);
    }
    return 100 / (odds + 100);
  },

  impliedProbToAmerican(prob) {
    if (prob <= 0 || prob >= 1) return 0;
    if (prob >= 0.5) {
      return Math.round(-100 * prob / (1 - prob));
    }
    return Math.round(100 * (1 - prob) / prob);
  },

  americanToDecimal(odds) {
    if (odds === 0 || odds == null) return 2.0;
    if (odds < 0) return 1 + (100 / Math.abs(odds));
    return 1 + (odds / 100);
  },

  // ──────────────────────────────────────────────────────────────────────────
  // MLB Stats API — Schedule
  // ──────────────────────────────────────────────────────────────────────────
  async getSchedule(date) {
    const dateStr = date || this._formatDate(new Date());
    const cacheKey = `schedule_${dateStr}`;
    return this.getCachedOrFetch(cacheKey, async () => {
      const url = `${this.MLB_BASE}/schedule?sportId=1&date=${dateStr}` +
        `&hydrate=team,probablePitcher(note),linescore,weather,venue`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`MLB API ${resp.status}`);
      const json = await resp.json();
      return json;
    }, this.CACHE_TTL);
  },

  _parseScheduleGame(g) {
    const home = g.teams?.home || {};
    const away = g.teams?.away || {};
    return {
      gamePk: g.gamePk,
      gameDate: g.gameDate,
      status: g.status?.detailedState || g.status?.abstractGameState || 'Unknown',
      statusCode: g.status?.statusCode || '',
      venue: g.venue?.name || '',
      venueId: g.venue?.id || null,
      weather: g.weather || null,
      home: {
        teamId: home.team?.id,
        name: home.team?.name || '',
        abbreviation: home.team?.abbreviation || '',
        record: { wins: home.leagueRecord?.wins || 0, losses: home.leagueRecord?.losses || 0 },
        score: home.score ?? null,
        probablePitcher: home.probablePitcher ? {
          id: home.probablePitcher.id,
          fullName: home.probablePitcher.fullName,
          note: home.probablePitcher.note || '',
        } : null,
      },
      away: {
        teamId: away.team?.id,
        name: away.team?.name || '',
        abbreviation: away.team?.abbreviation || '',
        record: { wins: away.leagueRecord?.wins || 0, losses: away.leagueRecord?.losses || 0 },
        score: away.score ?? null,
        probablePitcher: away.probablePitcher ? {
          id: away.probablePitcher.id,
          fullName: away.probablePitcher.fullName,
          note: away.probablePitcher.note || '',
        } : null,
      },
      linescore: g.linescore || null,
    };
  },

  // ──────────────────────────────────────────────────────────────────────────
  // MLB Stats API — Historical Results
  // ──────────────────────────────────────────────────────────────────────────
  async getHistoricalResults(daysBack = 7) {
    const endDate = new Date();
    endDate.setDate(endDate.getDate() - 1); // Yesterday
    
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysBack - 1);
    
    const endStr = this._formatDate(endDate);
    const startStr = this._formatDate(startDate);
    
    const cacheKey = `history_${startStr}_${endStr}`;
    return this.getCachedOrFetch(cacheKey, async () => {
      const url = `${this.MLB_BASE}/schedule?sportId=1&startDate=${startStr}&endDate=${endStr}`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`MLB API ${resp.status}`);
      const json = await resp.json();
      
      const results = {};
      if (json.dates) {
        for (const dateObj of json.dates) {
          for (const game of dateObj.games) {
            if (game.status?.statusCode === 'F' || game.status?.statusCode === 'O') { // Final
              const homeScore = game.teams?.home?.score ?? 0;
              const awayScore = game.teams?.away?.score ?? 0;
              results[game.gamePk] = {
                homeScore,
                awayScore,
                homeWin: homeScore > awayScore ? 1 : 0
              };
            }
          }
        }
      }
      return results;
    }, 60 * 60 * 1000); // 1-hour cache instead of 12 hours for late games
  },

  // ──────────────────────────────────────────────────────────────────────────
  // MLB Stats API — Live Game Feed
  // ──────────────────────────────────────────────────────────────────────────
  async getGameLive(gamePk) {
    const cacheKey = `live_${gamePk}`;
    // Shorter TTL for live data
    return this.getCachedOrFetch(cacheKey, async () => {
      const url = `https://statsapi.mlb.com/api/v1.1/game/${gamePk}/feed/live`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`MLB API ${resp.status}`);
      const json = await resp.json();
      return json;
    }, 30 * 1000); // 30-second cache for live games
  },

  _parseLiveGame(json) {
    const liveData = json.liveData || {};
    const linescore = liveData.linescore || {};
    const boxscore = liveData.boxscore || {};
    const plays = liveData.plays || {};
    const gameData = json.gameData || {};

    const currentPlay = plays.currentPlay || {};
    const count = currentPlay.count || {};

    return {
      gamePk: gameData.game?.pk,
      status: gameData.status?.detailedState || '',
      statusCode: gameData.status?.statusCode || '',
      weather: gameData.weather || null,
      venue: gameData.venue?.name || '',

      // Linescore
      inning: linescore.currentInning || 0,
      inningHalf: linescore.inningHalf || '',    // 'Top' or 'Bottom'
      isTopInning: linescore.isTopInning ?? true,
      outs: linescore.outs || 0,

      homeScore: linescore.teams?.home?.runs ?? 0,
      awayScore: linescore.teams?.away?.runs ?? 0,
      homeHits: linescore.teams?.home?.hits ?? 0,
      awayHits: linescore.teams?.away?.hits ?? 0,
      homeErrors: linescore.teams?.home?.errors ?? 0,
      awayErrors: linescore.teams?.away?.errors ?? 0,

      // Runners
      runners: {
        first: !!(linescore.offense?.first),
        second: !!(linescore.offense?.second),
        third: !!(linescore.offense?.third),
      },

      // Current count
      balls: count.balls || 0,
      strikes: count.strikes || 0,

      // Inning-by-inning scores
      innings: (linescore.innings || []).map(inn => ({
        num: inn.num,
        homeRuns: inn.home?.runs ?? null,
        awayRuns: inn.away?.runs ?? null,
      })),

      // Teams
      homeTeam: {
        id: gameData.teams?.home?.id,
        name: gameData.teams?.home?.name || '',
        abbreviation: gameData.teams?.home?.abbreviation || '',
      },
      awayTeam: {
        id: gameData.teams?.away?.id,
        name: gameData.teams?.away?.name || '',
        abbreviation: gameData.teams?.away?.abbreviation || '',
      },

      // Pitchers
      currentPitcher: linescore.defense?.pitcher ? {
        id: linescore.defense.pitcher.id,
        fullName: linescore.defense.pitcher.fullName,
      } : null,
      currentBatter: linescore.offense?.batter ? {
        id: linescore.offense.batter.id,
        fullName: linescore.offense.batter.fullName,
      } : null,

      // Boxscore summary
      boxscore: this._parseBoxscoreSummary(boxscore),
    };
  },

  _parseBoxscoreSummary(boxscore) {
    if (!boxscore.teams) return null;
    const extractPitchers = (team) => {
      return (team.pitchers || []).map(id => {
        const player = team.players?.[`ID${id}`];
        if (!player) return null;
        const stats = player.stats?.pitching || {};
        return {
          id,
          name: player.person?.fullName || '',
          ip: stats.inningsPitched || '0',
          hits: stats.hits || 0,
          runs: stats.runs || 0,
          er: stats.earnedRuns || 0,
          bb: stats.baseOnBalls || 0,
          k: stats.strikeOuts || 0,
        };
      }).filter(Boolean);
    };
    return {
      homePitchers: extractPitchers(boxscore.teams.home || {}),
      awayPitchers: extractPitchers(boxscore.teams.away || {}),
    };
  },

  // ──────────────────────────────────────────────────────────────────────────
  // MLB Stats API — Team Season Stats
  // ──────────────────────────────────────────────────────────────────────────
  async getTeamStats(teamId) {
    const cacheKey = `teamstats_${teamId}_${this.CURRENT_SEASON}`;
    return this.getCachedOrFetch(cacheKey, async () => {
      const url = `${this.MLB_BASE}/teams/${teamId}/stats?stats=season&group=hitting,pitching&season=${this.CURRENT_SEASON}`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`MLB API ${resp.status}`);
      const json = await resp.json();
      return this._parseTeamStats(json);
    }, 15 * 60 * 1000); // 15-min cache for season stats
  },

  _parseTeamStats(json) {
    const stats = { hitting: {}, pitching: {} };
    for (const group of (json.stats || [])) {
      const split = group.splits?.[0]?.stat || {};
      const groupName = group.group?.displayName?.toLowerCase() || '';
      if (groupName === 'hitting') {
        stats.hitting = {
          avg: parseFloat(split.avg) || 0,
          obp: parseFloat(split.obp) || 0,
          slg: parseFloat(split.slg) || 0,
          ops: parseFloat(split.ops) || 0,
          runs: parseInt(split.runs) || 0,
          homeRuns: parseInt(split.homeRuns) || 0,
          rbi: parseInt(split.rbi) || 0,
          stolenBases: parseInt(split.stolenBases) || 0,
          strikeOuts: parseInt(split.strikeOuts) || 0,
          baseOnBalls: parseInt(split.baseOnBalls) || 0,
          hits: parseInt(split.hits) || 0,
          atBats: parseInt(split.atBats) || 0,
          gamesPlayed: parseInt(split.gamesPlayed) || 0,
          plateAppearances: parseInt(split.plateAppearances) || 0,
        };
      } else if (groupName === 'pitching') {
        stats.pitching = {
          era: parseFloat(split.era) || 0,
          whip: parseFloat(split.whip) || 0,
          strikeOuts: parseInt(split.strikeOuts) || 0,
          baseOnBalls: parseInt(split.baseOnBalls) || 0,
          inningsPitched: parseFloat(split.inningsPitched) || 0,
          hits: parseInt(split.hits) || 0,
          runs: parseInt(split.runs) || 0,
          earnedRuns: parseInt(split.earnedRuns) || 0,
          homeRuns: parseInt(split.homeRuns) || 0,
          hitBatsmen: parseInt(split.hitBatsmen) || 0,
          gamesPlayed: parseInt(split.gamesPlayed) || 0,
          saves: parseInt(split.saves) || 0,
          blownSaves: parseInt(split.blownSaves) || 0,
          holds: parseInt(split.holds) || 0,
        };
      }
    }

    // Derived stats
    const gp = stats.hitting.gamesPlayed || 1;
    stats.runsPerGame = stats.hitting.runs / gp;
    stats.runsAllowedPerGame = stats.pitching.runs / (stats.pitching.gamesPlayed || gp);
    stats.hitting.runsPerGame = stats.runsPerGame;
    stats.pitching.runsAllowedPerGame = stats.runsAllowedPerGame;
    stats.hitting.hrPerGame = (stats.hitting.homeRuns || 0) / gp;

    // Calculate FIP for team pitching
    const p = stats.pitching;
    const ip = p.inningsPitched || 1;
    stats.pitching.fip = ((13 * (p.homeRuns || 0) + 3 * ((p.baseOnBalls || 0) + (p.hitBatsmen || 0)) - 2 * (p.strikeOuts || 0)) / ip) + 3.10;
    stats.pitching.kPer9 = ((p.strikeOuts || 0) / ip) * 9;
    stats.pitching.bbPer9 = ((p.baseOnBalls || 0) / ip) * 9;

    return stats;
  },

  // ──────────────────────────────────────────────────────────────────────────
  // MLB Stats API — Team Recent Games (Last N)
  // ──────────────────────────────────────────────────────────────────────────
  async getTeamRecentGames(teamId, limit = 10) {
    const cacheKey = `recent_${teamId}_${limit}`;
    return this.getCachedOrFetch(cacheKey, async () => {
      const endDate = this._formatDate(new Date());
      const start = new Date();
      start.setDate(start.getDate() - 45); // Look back 45 days to find 10 games
      const startDate = this._formatDate(start);

      const url = `${this.MLB_BASE}/schedule?sportId=1&teamId=${teamId}` +
        `&startDate=${startDate}&endDate=${endDate}&gameType=R&hydrate=linescore`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`MLB API ${resp.status}`);
      const json = await resp.json();

      const completed = [];
      for (const d of (json.dates || [])) {
        for (const g of (d.games || [])) {
          if (g.status?.statusCode === 'F' || g.status?.abstractGameState === 'Final') {
            completed.push(g);
          }
        }
      }

      // Sort by date descending, take last N
      completed.sort((a, b) => new Date(b.gameDate) - new Date(a.gameDate));
      const recent = completed.slice(0, limit);

      // Compute summary
      let wins = 0, losses = 0, runsScored = 0, runsAllowed = 0;
      const games = recent.map(g => {
        const isHome = g.teams?.home?.team?.id === teamId;
        const teamSide = isHome ? g.teams.home : g.teams.away;
        const oppSide = isHome ? g.teams.away : g.teams.home;
        const scored = teamSide.score || 0;
        const allowed = oppSide.score || 0;
        const won = (teamSide.isWinner === true) || (scored > allowed);

        if (won) wins++; else losses++;
        runsScored += scored;
        runsAllowed += allowed;

        return {
          gamePk: g.gamePk,
          date: g.gameDate,
          opponent: oppSide.team?.name || '',
          opponentId: oppSide.team?.id,
          isHome,
          scored,
          allowed,
          won,
          isWinner: won,
          runsScored: scored,
          runsAllowed: allowed,
        };
      });

      return {
        games,
        summary: {
          wins,
          losses,
          runsScored,
          runsAllowed,
          avgRunsScored: games.length ? runsScored / games.length : 0,
          avgRunsAllowed: games.length ? runsAllowed / games.length : 0,
          winPct: games.length ? wins / games.length : 0.5,
        },
      };
    }, 10 * 60 * 1000); // 10-min cache
  },

  // ──────────────────────────────────────────────────────────────────────────
  // MLB Stats API — Pitcher Stats
  // ──────────────────────────────────────────────────────────────────────────
  async getPitcherStats(playerId) {
    if (!playerId) return null;
    const cacheKey = `pitcher_${playerId}_${this.CURRENT_SEASON}`;
    return this.getCachedOrFetch(cacheKey, async () => {
      const url = `${this.MLB_BASE}/people/${playerId}/stats?stats=season,gameLog&group=pitching&season=${this.CURRENT_SEASON}`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`MLB API ${resp.status}`);
      const json = await resp.json();
      return this._parsePitcherStats(json, playerId);
    }, 15 * 60 * 1000);
  },

  _parsePitcherStats(json, playerId) {
    let season = {};
    let gameLog = [];

    for (const statGroup of (json.stats || [])) {
      const type = statGroup.type?.displayName || '';
      if (type === 'season' || type === 'statsSingleSeason') {
        season = statGroup.splits?.[0]?.stat || {};
      } else if (type === 'gameLog') {
        gameLog = (statGroup.splits || []).map(s => ({
          date: s.date,
          opponent: s.opponent?.name || '',
          opponentId: s.opponent?.id,
          isHome: s.isHome,
          stat: s.stat || {},
        }));
      }
    }

    const ip = parseFloat(season.inningsPitched) || 0;
    const hr = parseInt(season.homeRuns) || 0;
    const bb = parseInt(season.baseOnBalls) || 0;
    const hbp = parseInt(season.hitBatsmen) || 0;
    const k = parseInt(season.strikeOuts) || 0;

    // FIP = ((13*HR + 3*(BB+HBP) - 2*K) / IP) + 3.10
    const fip = ip > 0 ? ((13 * hr + 3 * (bb + hbp) - 2 * k) / ip) + 3.10 : null;

    // Last 3 starts
    const last3 = gameLog.slice(0, 3).map(g => ({
      date: g.date,
      opponent: g.opponent,
      ip: g.stat.inningsPitched || '0',
      hits: g.stat.hits || 0,
      er: g.stat.earnedRuns || 0,
      bb: g.stat.baseOnBalls || 0,
      k: g.stat.strikeOuts || 0,
      pitchCount: g.stat.numberOfPitches || 0,
    }));

    return {
      playerId,
      era: parseFloat(season.era) || 0,
      fip: fip !== null ? parseFloat(fip.toFixed(2)) : null,
      whip: parseFloat(season.whip) || 0,
      kPer9: ip > 0 ? parseFloat(((k / ip) * 9).toFixed(2)) : 0,
      bbPer9: ip > 0 ? parseFloat(((bb / ip) * 9).toFixed(2)) : 0,
      inningsPitched: ip,
      wins: parseInt(season.wins) || 0,
      losses: parseInt(season.losses) || 0,
      homeRuns: hr,
      hits: parseInt(season.hits) || 0,
      earnedRuns: parseInt(season.earnedRuns) || 0,
      strikeOuts: k,
      baseOnBalls: bb,
      hitBatsmen: hbp,
      gamesStarted: parseInt(season.gamesStarted) || 0,
      gamesPlayed: parseInt(season.gamesPlayed) || 0,
      saves: parseInt(season.saves) || 0,
      qualityStarts: parseInt(season.qualityStarts) || 0,
      last3Starts: last3,
      gameLog,
    };
  },

  // ──────────────────────────────────────────────────────────────────────────
  // MLB Stats API — Head-to-Head
  // ──────────────────────────────────────────────────────────────────────────
  async getHeadToHead(teamId1, teamId2) {
    const cacheKey = `h2h_${Math.min(teamId1, teamId2)}_${Math.max(teamId1, teamId2)}_${this.CURRENT_SEASON}`;
    return this.getCachedOrFetch(cacheKey, async () => {
      // Get team1's full schedule and filter for matchups vs team2
      const start = `${this.CURRENT_SEASON}-02-01`;
      const endDate = this._formatDate(new Date());
      const url = `${this.MLB_BASE}/schedule?sportId=1&teamId=${teamId1}` +
        `&startDate=${start}&endDate=${endDate}&gameType=R&hydrate=linescore`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`MLB API ${resp.status}`);
      const json = await resp.json();

      const matchups = [];
      let team1Wins = 0, team2Wins = 0;
      let team1Runs = 0, team2Runs = 0;

      for (const d of (json.dates || [])) {
        for (const g of (d.games || [])) {
          const homeId = g.teams?.home?.team?.id;
          const awayId = g.teams?.away?.team?.id;
          if (!((homeId === teamId1 && awayId === teamId2) ||
                (homeId === teamId2 && awayId === teamId1))) continue;
          if (g.status?.abstractGameState !== 'Final') continue;

          const homeScore = g.teams.home.score || 0;
          const awayScore = g.teams.away.score || 0;
          const t1IsHome = homeId === teamId1;
          const t1Score = t1IsHome ? homeScore : awayScore;
          const t2Score = t1IsHome ? awayScore : homeScore;

          if (t1Score > t2Score) team1Wins++;
          else team2Wins++;
          team1Runs += t1Score;
          team2Runs += t2Score;

          matchups.push({
            gamePk: g.gamePk,
            date: g.gameDate,
            homeId,
            awayId,
            homeScore,
            awayScore,
            team1Score: t1Score,
            team2Score: t2Score,
          });
        }
      }

      const totalGames = matchups.length || 1;
      const avgRuns = (team1Runs + team2Runs) / totalGames;
      return {
        team1Id: teamId1,
        team2Id: teamId2,
        team1Wins,
        team2Wins,
        homeWins: team1Wins,
        awayWins: team2Wins,
        record: {
          homeWins: team1Wins,
          awayWins: team2Wins,
        },
        totalGames: matchups.length,
        team1RunsPerGame: team1Runs / totalGames,
        team2RunsPerGame: team2Runs / totalGames,
        avgRuns: avgRuns,
        overUnderTrend: avgRuns > 9 ? 'Over' : 'Under',
        games: matchups,
      };
    }, 30 * 60 * 1000); // 30-min cache
  },

  // ──────────────────────────────────────────────────────────────────────────
  // MLB Stats API — Team Roster
  // ──────────────────────────────────────────────────────────────────────────
  async getTeamRoster(teamId) {
    const cacheKey = `roster_${teamId}_${this.CURRENT_SEASON}`;
    return this.getCachedOrFetch(cacheKey, async () => {
      const url = `${this.MLB_BASE}/teams/${teamId}/roster?rosterType=active&season=${this.CURRENT_SEASON}`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`MLB API ${resp.status}`);
      const json = await resp.json();
      return (json.roster || []).map(p => ({
        id: p.person?.id,
        fullName: p.person?.fullName || '',
        jerseyNumber: p.jerseyNumber || '',
        position: p.position?.abbreviation || '',
        positionType: p.position?.type || '',
        status: p.status?.description || '',
      }));
    }, 60 * 60 * 1000); // 1-hour cache
  },

  // ──────────────────────────────────────────────────────────────────────────
  // MLB Stats API — Standings
  // ──────────────────────────────────────────────────────────────────────────
  async getStandings() {
    const cacheKey = `standings_${this.CURRENT_SEASON}`;
    return this.getCachedOrFetch(cacheKey, async () => {
      const url = `${this.MLB_BASE}/standings?leagueId=103,104&season=${this.CURRENT_SEASON}&standingsTypes=regularSeason&hydrate=team`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`MLB API ${resp.status}`);
      const json = await resp.json();

      const standings = [];
      for (const record of (json.records || [])) {
        const division = record.division?.name || '';
        const league = record.league?.name || '';
        for (const tr of (record.teamRecords || [])) {
          standings.push({
            teamId: tr.team?.id,
            teamName: tr.team?.name || '',
            wins: tr.wins || 0,
            losses: tr.losses || 0,
            winPct: parseFloat(tr.winningPercentage) || 0,
            divisionRank: parseInt(tr.divisionRank) || 0,
            gamesBack: tr.gamesBack || '-',
            runsScored: tr.runsScored || 0,
            runsAllowed: tr.runsAllowed || 0,
            runDifferential: tr.runDifferential || 0,
            streak: tr.streak?.streakCode || '',
            lastTen: tr.records?.splitRecords?.find(r => r.type === 'lastTen') || null,
            division,
            league,
            homeRecord: tr.records?.splitRecords?.find(r => r.type === 'home') || null,
            awayRecord: tr.records?.splitRecords?.find(r => r.type === 'away') || null,
          });
        }
      }
      return standings;
    }, 15 * 60 * 1000);
  },

  // ──────────────────────────────────────────────────────────────────────────
  // The Odds API — Odds
  // ──────────────────────────────────────────────────────────────────────────
  async getOdds() {
    if (!this.oddsApiKey) return null;
    const cacheKey = 'odds_mlb';
    return this.getCachedOrFetch(cacheKey, async () => {
      const url = `${this.ODDS_BASE}/sports/baseball_mlb/odds` +
        `?apiKey=${this.oddsApiKey}` +
        `&regions=us` +
        `&markets=h2h,totals,spreads` +
        `&oddsFormat=american`;
      const resp = await fetch(url);
      if (!resp.ok) {
        if (resp.status === 401) console.error('[API] Invalid Odds API key');
        if (resp.status === 429) console.error('[API] Odds API rate limit reached');
        throw new Error(`Odds API ${resp.status}`);
      }
      const json = await resp.json();
      return this._parseOddsData(json);
    }, this.CACHE_TTL);
  },

  _parseOddsData(events) {
    if (!Array.isArray(events)) return [];
    return events.map(evt => {
      const odds = {
        id: evt.id,
        homeTeam: evt.home_team,
        awayTeam: evt.away_team,
        commenceTime: evt.commence_time,
        bookmakers: [],
        consensus: { moneyline: {}, totals: {}, spreads: {} },
      };

      const mlHome = [], mlAway = [];
      const totalsOver = [], totalsUnder = [], totalsPoints = [];
      const spreadHome = [], spreadAway = [], spreadPoints = [];

      for (const bk of (evt.bookmakers || [])) {
        const bookmaker = { key: bk.key, title: bk.title, markets: {} };

        for (const mkt of (bk.markets || [])) {
          if (mkt.key === 'h2h') {
            const homeOutcome = mkt.outcomes?.find(o => o.name === evt.home_team);
            const awayOutcome = mkt.outcomes?.find(o => o.name === evt.away_team);
            bookmaker.markets.moneyline = {
              home: homeOutcome?.price || 0,
              away: awayOutcome?.price || 0,
            };
            if (homeOutcome) mlHome.push(homeOutcome.price);
            if (awayOutcome) mlAway.push(awayOutcome.price);
          } else if (mkt.key === 'totals') {
            const over = mkt.outcomes?.find(o => o.name === 'Over');
            const under = mkt.outcomes?.find(o => o.name === 'Under');
            bookmaker.markets.totals = {
              line: over?.point || 0,
              over: over?.price || 0,
              under: under?.price || 0,
            };
            if (over) {
              totalsOver.push(over.price);
              totalsPoints.push(over.point);
            }
            if (under) totalsUnder.push(under.price);
          } else if (mkt.key === 'spreads') {
            const homeSpread = mkt.outcomes?.find(o => o.name === evt.home_team);
            const awaySpread = mkt.outcomes?.find(o => o.name === evt.away_team);
            bookmaker.markets.spreads = {
              homeLine: homeSpread?.point || 0,
              homePrice: homeSpread?.price || 0,
              awayLine: awaySpread?.point || 0,
              awayPrice: awaySpread?.price || 0,
            };
            if (homeSpread) {
              spreadHome.push(homeSpread.price);
              spreadPoints.push(homeSpread.point);
            }
            if (awaySpread) spreadAway.push(awaySpread.price);
          }
        }
        odds.bookmakers.push(bookmaker);
      }

      // Calculate consensus (average of all bookmakers)
      const avg = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
      const median = arr => {
        if (!arr.length) return 0;
        const sorted = [...arr].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
      };

      const formatOdds = (val) => {
        if (!val) return 0;
        // If API accidentally returns decimal odds (like 1.91 or 2.0)
        if (val > 1 && val < 50) {
           if (val >= 2.0) return Math.round((val - 1) * 100);
           return Math.round(-100 / (val - 1));
        }
        // If somehow it returned negative decimal? Not a thing, but just in case
        return Math.round(val);
      };

      odds.consensus.moneyline = {
        home: formatOdds(avg(mlHome)),
        away: formatOdds(avg(mlAway)),
        homeImplied: mlHome.length ? this.americanToImpliedProb(formatOdds(avg(mlHome))) : null,
        awayImplied: mlAway.length ? this.americanToImpliedProb(formatOdds(avg(mlAway))) : null,
      };
      odds.consensus.totals = {
        line: median(totalsPoints),
        over: formatOdds(avg(totalsOver)),
        under: formatOdds(avg(totalsUnder)),
      };
      odds.consensus.spreads = {
        line: median(spreadPoints),
        homePrice: formatOdds(avg(spreadHome)),
        awayPrice: formatOdds(avg(spreadAway)),
      };

      return odds;
    });
  },

  // ──────────────────────────────────────────────────────────────────────────
  // Utility Helpers
  // ──────────────────────────────────────────────────────────────────────────
  _formatDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  getTeamInfo(teamId) {
    return this.TEAM_INFO[teamId] || { abbr: '???', name: 'Unknown', fullName: 'Unknown', league: '', division: '', primaryColor: '#666', emoji: '⚾' };
  },

  getParkFactor(teamIdOrVenue) {
    // Try by team ID first
    const byTeam = this.PARK_FACTORS_BY_TEAM[teamIdOrVenue];
    if (byTeam) return byTeam;
    // Try by venue name substring
    for (const pf of Object.values(this.PARK_FACTORS_BY_TEAM)) {
      if (pf.name.toLowerCase().includes(String(teamIdOrVenue).toLowerCase())) {
        return pf;
      }
    }
    // Default neutral park
    return { name: 'Unknown', team: '???', runFactor: 1.00, hrFactor: 1.00 };
  },

  getLeagueAvgERA() {
    // Approximate 2025 league average ERA
    return 4.15;
  },

  getLeagueAvgRunsPerGame() {
    // Approximate 2025 league average runs per team per game
    return 4.40;
  },

  // ──────────────────────────────────────────────────────────────────────────
  // Park Factors — All 30 MLB Stadiums (indexed by home team ID)
  //   runFactor / hrFactor relative to 1.00 (league average)
  // ──────────────────────────────────────────────────────────────────────────
  PARK_FACTORS_BY_TEAM: {
    109: { name: 'Chase Field',              team: 'ARI',  runFactor: 1.06, hrFactor: 1.09 },
    144: { name: 'Truist Park',              team: 'ATL',  runFactor: 0.99, hrFactor: 1.02 },
    110: { name: 'Oriole Park at Camden Yards', team: 'BAL', runFactor: 1.02, hrFactor: 1.07 },
    111: { name: 'Fenway Park',              team: 'BOS',  runFactor: 1.07, hrFactor: 0.96 },
    112: { name: 'Wrigley Field',            team: 'CHC',  runFactor: 1.05, hrFactor: 1.08 },
    145: { name: 'Guaranteed Rate Field',    team: 'CWS',  runFactor: 1.04, hrFactor: 1.10 },
    113: { name: 'Great American Ball Park', team: 'CIN',  runFactor: 1.10, hrFactor: 1.18 },
    114: { name: 'Progressive Field',        team: 'CLE',  runFactor: 0.96, hrFactor: 0.94 },
    115: { name: 'Coors Field',              team: 'COL',  runFactor: 1.28, hrFactor: 1.39 },
    116: { name: 'Comerica Park',            team: 'DET',  runFactor: 0.97, hrFactor: 0.93 },
    117: { name: 'Minute Maid Park',         team: 'HOU',  runFactor: 1.03, hrFactor: 1.05 },
    118: { name: 'Kauffman Stadium',          team: 'KC',   runFactor: 1.01, hrFactor: 0.90 },
    108: { name: 'Angel Stadium',            team: 'LAA',  runFactor: 0.97, hrFactor: 0.98 },
    119: { name: 'Dodger Stadium',           team: 'LAD',  runFactor: 0.97, hrFactor: 0.99 },
    146: { name: 'loanDepot park',           team: 'MIA',  runFactor: 0.90, hrFactor: 0.85 },
    158: { name: 'American Family Field',    team: 'MIL',  runFactor: 1.02, hrFactor: 1.06 },
    142: { name: 'Target Field',             team: 'MIN',  runFactor: 1.01, hrFactor: 1.03 },
    121: { name: 'Citi Field',               team: 'NYM',  runFactor: 0.95, hrFactor: 0.97 },
    147: { name: 'Yankee Stadium',           team: 'NYY',  runFactor: 1.05, hrFactor: 1.15 },
    133: { name: 'Oakland Coliseum',         team: 'OAK',  runFactor: 0.93, hrFactor: 0.88 },
    143: { name: 'Citizens Bank Park',       team: 'PHI',  runFactor: 1.05, hrFactor: 1.10 },
    134: { name: 'PNC Park',                 team: 'PIT',  runFactor: 0.95, hrFactor: 0.90 },
    135: { name: 'Petco Park',               team: 'SD',   runFactor: 0.94, hrFactor: 0.88 },
    137: { name: 'Oracle Park',              team: 'SF',   runFactor: 0.92, hrFactor: 0.83 },
    136: { name: 'T-Mobile Park',            team: 'SEA',  runFactor: 0.95, hrFactor: 0.93 },
    138: { name: 'Busch Stadium',            team: 'STL',  runFactor: 0.98, hrFactor: 0.95 },
    139: { name: 'Tropicana Field',          team: 'TB',   runFactor: 0.96, hrFactor: 0.95 },
    140: { name: 'Globe Life Field',         team: 'TEX',  runFactor: 1.04, hrFactor: 1.07 },
    141: { name: 'Rogers Centre',            team: 'TOR',  runFactor: 1.03, hrFactor: 1.08 },
    120: { name: 'Nationals Park',           team: 'WSH',  runFactor: 1.00, hrFactor: 1.02 },
  },

  // ──────────────────────────────────────────────────────────────────────────
  // Team Information — All 30 MLB Teams
  //   Key is the official MLB Stats API team ID
  // ──────────────────────────────────────────────────────────────────────────
  TEAM_INFO: {
    109: { abbr: 'ARI', name: 'D-backs',       fullName: 'Arizona Diamondbacks',       league: 'NL', division: 'West',    primaryColor: '#A71930', secondaryColor: '#E3D4AD', emoji: '🐍' },
    144: { abbr: 'ATL', name: 'Braves',         fullName: 'Atlanta Braves',             league: 'NL', division: 'East',    primaryColor: '#CE1141', secondaryColor: '#13274F', emoji: '🪓' },
    110: { abbr: 'BAL', name: 'Orioles',        fullName: 'Baltimore Orioles',          league: 'AL', division: 'East',    primaryColor: '#DF4601', secondaryColor: '#27251F', emoji: '🐦' },
    111: { abbr: 'BOS', name: 'Red Sox',        fullName: 'Boston Red Sox',             league: 'AL', division: 'East',    primaryColor: '#BD3039', secondaryColor: '#0C2340', emoji: '🧦' },
    112: { abbr: 'CHC', name: 'Cubs',           fullName: 'Chicago Cubs',               league: 'NL', division: 'Central', primaryColor: '#0E3386', secondaryColor: '#CC3433', emoji: '🐻' },
    145: { abbr: 'CWS', name: 'White Sox',      fullName: 'Chicago White Sox',          league: 'AL', division: 'Central', primaryColor: '#27251F', secondaryColor: '#C4CED4', emoji: '🧦' },
    113: { abbr: 'CIN', name: 'Reds',           fullName: 'Cincinnati Reds',            league: 'NL', division: 'Central', primaryColor: '#C6011F', secondaryColor: '#27251F', emoji: '🔴' },
    114: { abbr: 'CLE', name: 'Guardians',      fullName: 'Cleveland Guardians',        league: 'AL', division: 'Central', primaryColor: '#00385D', secondaryColor: '#E50022', emoji: '⚔️' },
    115: { abbr: 'COL', name: 'Rockies',        fullName: 'Colorado Rockies',           league: 'NL', division: 'West',    primaryColor: '#33006F', secondaryColor: '#C4CED4', emoji: '🏔️' },
    116: { abbr: 'DET', name: 'Tigers',         fullName: 'Detroit Tigers',             league: 'AL', division: 'Central', primaryColor: '#0C2340', secondaryColor: '#FA4616', emoji: '🐯' },
    117: { abbr: 'HOU', name: 'Astros',         fullName: 'Houston Astros',             league: 'AL', division: 'West',    primaryColor: '#002D62', secondaryColor: '#EB6E1F', emoji: '🚀' },
    118: { abbr: 'KC',  name: 'Royals',         fullName: 'Kansas City Royals',         league: 'AL', division: 'Central', primaryColor: '#004687', secondaryColor: '#BD9B60', emoji: '👑' },
    108: { abbr: 'LAA', name: 'Angels',         fullName: 'Los Angeles Angels',         league: 'AL', division: 'West',    primaryColor: '#BA0021', secondaryColor: '#003263', emoji: '😇' },
    119: { abbr: 'LAD', name: 'Dodgers',        fullName: 'Los Angeles Dodgers',        league: 'NL', division: 'West',    primaryColor: '#005A9C', secondaryColor: '#EF3E42', emoji: '💙' },
    146: { abbr: 'MIA', name: 'Marlins',        fullName: 'Miami Marlins',              league: 'NL', division: 'East',    primaryColor: '#00A3E0', secondaryColor: '#EF3340', emoji: '🐟' },
    158: { abbr: 'MIL', name: 'Brewers',        fullName: 'Milwaukee Brewers',          league: 'NL', division: 'Central', primaryColor: '#FFC52F', secondaryColor: '#12284B', emoji: '🍺' },
    142: { abbr: 'MIN', name: 'Twins',          fullName: 'Minnesota Twins',            league: 'AL', division: 'Central', primaryColor: '#002B5C', secondaryColor: '#D31145', emoji: '🔴' },
    121: { abbr: 'NYM', name: 'Mets',           fullName: 'New York Mets',              league: 'NL', division: 'East',    primaryColor: '#002D72', secondaryColor: '#FF5910', emoji: '🍎' },
    147: { abbr: 'NYY', name: 'Yankees',        fullName: 'New York Yankees',           league: 'AL', division: 'East',    primaryColor: '#003087', secondaryColor: '#C4CED4', emoji: '⚾' },
    133: { abbr: 'OAK', name: 'Athletics',      fullName: 'Oakland Athletics',          league: 'AL', division: 'West',    primaryColor: '#003831', secondaryColor: '#EFB21E', emoji: '🐘' },
    143: { abbr: 'PHI', name: 'Phillies',       fullName: 'Philadelphia Phillies',      league: 'NL', division: 'East',    primaryColor: '#E81828', secondaryColor: '#002D72', emoji: '🔔' },
    134: { abbr: 'PIT', name: 'Pirates',        fullName: 'Pittsburgh Pirates',         league: 'NL', division: 'Central', primaryColor: '#27251F', secondaryColor: '#FDB827', emoji: '🏴‍☠️' },
    135: { abbr: 'SD',  name: 'Padres',         fullName: 'San Diego Padres',           league: 'NL', division: 'West',    primaryColor: '#2F241D', secondaryColor: '#FFC425', emoji: '⚡' },
    137: { abbr: 'SF',  name: 'Giants',         fullName: 'San Francisco Giants',       league: 'NL', division: 'West',    primaryColor: '#FD5A1E', secondaryColor: '#27251F', emoji: '🧡' },
    136: { abbr: 'SEA', name: 'Mariners',       fullName: 'Seattle Mariners',           league: 'AL', division: 'West',    primaryColor: '#0C2C56', secondaryColor: '#005C5C', emoji: '🚢' },
    138: { abbr: 'STL', name: 'Cardinals',      fullName: 'St. Louis Cardinals',        league: 'NL', division: 'Central', primaryColor: '#C41E3A', secondaryColor: '#0C2340', emoji: '🐦' },
    139: { abbr: 'TB',  name: 'Rays',           fullName: 'Tampa Bay Rays',             league: 'AL', division: 'East',    primaryColor: '#092C5C', secondaryColor: '#8FBCE6', emoji: '☀️' },
    140: { abbr: 'TEX', name: 'Rangers',        fullName: 'Texas Rangers',              league: 'AL', division: 'West',    primaryColor: '#003278', secondaryColor: '#C0111F', emoji: '🤠' },
    141: { abbr: 'TOR', name: 'Blue Jays',      fullName: 'Toronto Blue Jays',          league: 'AL', division: 'East',    primaryColor: '#134A8E', secondaryColor: '#1D2D5C', emoji: '🐦‍⬛' },
    120: { abbr: 'WSH', name: 'Nationals',      fullName: 'Washington Nationals',       league: 'NL', division: 'East',    primaryColor: '#AB0003', secondaryColor: '#14225A', emoji: '🇺🇸' },
  },

  // ──────────────────────────────────────────────────────────────────────────
  // Convenience: find team by abbreviation
  // ──────────────────────────────────────────────────────────────────────────
  getTeamIdByAbbr(abbr) {
    const upper = abbr.toUpperCase();
    for (const [id, info] of Object.entries(this.TEAM_INFO)) {
      if (info.abbr === upper) return parseInt(id);
    }
    return null;
  },

  // ──────────────────────────────────────────────────────────────────────────
  // Match Odds API team names to MLB API team IDs
  // ──────────────────────────────────────────────────────────────────────────
  matchOddsTeamName(oddsName) {
    if (!oddsName) return null;
    const lower = oddsName.toLowerCase();
    for (const [id, info] of Object.entries(this.TEAM_INFO)) {
      if (info.fullName.toLowerCase() === lower) return parseInt(id);
      if (lower.includes(info.name.toLowerCase())) return parseInt(id);
      if (lower.includes(info.abbr.toLowerCase())) return parseInt(id);
    }
    // Partial matches for common Odds API naming conventions
    const ALIASES = {
      'arizona diamondbacks': 109, 'atlanta braves': 144, 'baltimore orioles': 110,
      'boston red sox': 111, 'chicago cubs': 112, 'chicago white sox': 145,
      'cincinnati reds': 113, 'cleveland guardians': 114, 'colorado rockies': 115,
      'detroit tigers': 116, 'houston astros': 117, 'kansas city royals': 118,
      'los angeles angels': 108, 'los angeles dodgers': 119, 'miami marlins': 146,
      'milwaukee brewers': 158, 'minnesota twins': 142, 'new york mets': 121,
      'new york yankees': 147, 'oakland athletics': 133, 'philadelphia phillies': 143,
      'pittsburgh pirates': 134, 'san diego padres': 135, 'san francisco giants': 137,
      'seattle mariners': 136, 'st. louis cardinals': 138, 'tampa bay rays': 139,
      'texas rangers': 140, 'toronto blue jays': 141, 'washington nationals': 120,
    };
    return ALIASES[lower] || null;
  },
};
