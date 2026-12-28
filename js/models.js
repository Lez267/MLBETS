// ============================================================================
// models.js — MLB Betting Intelligence Dashboard Mathematical Models
// ============================================================================
// 1. Elo Rating System (head-to-head win probability)
// 2. Poisson Model (run scoring / totals / run line / NRFI)
// 3. Logistic Scoring Model (multi-factor weighted)
// 4. Composite Ensemble Model (combines all three + edge / Kelly)
// 5. Live Win Probability Model (in-game probability + cash-out advice)
// ============================================================================

const Models = {

  // ==========================================================================
  // 1. ELO RATING SYSTEM
  // ==========================================================================
  Elo: {
    ratings: {},
    K_FACTOR: 6,
    HOME_ADVANTAGE: 24,

    /**
     * Initialize Elo ratings from standings data.
     * Teams with better records get higher Elo.
     * Base rating: 1500. Adjustment: (winPct - 0.500) * 400
     */
    initializeRatings(standings) {
      this.ratings = {};
      if (!standings || !standings.length) return;
      for (const team of standings) {
        const winPct = team.winPct || (team.wins / Math.max(team.wins + team.losses, 1));
        this.ratings[team.teamId] = 1500 + (winPct - 0.500) * 400;
      }
    },

    /**
     * Get the current Elo rating for a team, defaulting to 1500.
     */
    getRating(teamId) {
      return this.ratings[teamId] || 1500;
    },

    /**
     * Adjust team Elo based on starting pitcher quality.
     * Good pitcher (ERA < league avg): positive adjustment
     * Bad pitcher (ERA > league avg): negative adjustment
     * Scale: adjustment = (leagueAvgERA - pitcherERA) * 12, capped at ±50
     */
    adjustForPitcher(baseRating, pitcherStats, leagueAvgERA) {
      if (!pitcherStats || pitcherStats.era == null || pitcherStats.era === 0) {
        return baseRating; // No data → no adjustment
      }
      const era = pitcherStats.era;
      const avgERA = leagueAvgERA || 4.15;
      let adjustment = (avgERA - era) * 12;
      // Clamp to ±50
      adjustment = Math.max(-50, Math.min(50, adjustment));

      // Additionally weight by innings pitched (less trust in small samples)
      const ip = pitcherStats.inningsPitched || 0;
      if (ip < 20) {
        adjustment *= 0.4; // Very small sample — discount heavily
      } else if (ip < 50) {
        adjustment *= 0.7; // Moderate sample
      }
      // If we have FIP, blend it in (FIP is more predictive)
      if (pitcherStats.fip != null && pitcherStats.fip > 0) {
        const fipAdj = (avgERA - pitcherStats.fip) * 12;
        const clampedFip = Math.max(-50, Math.min(50, fipAdj));
        adjustment = adjustment * 0.5 + clampedFip * 0.5;
      }

      return baseRating + adjustment;
    },

    /**
     * Standard Elo probability formula.
     * P(A wins) = 1 / (1 + 10^((Rb - Ra) / 400))
     */
    calculateProbability(ratingA, ratingB) {
      return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
    },

    /**
     * Full Elo prediction for a game.
     * Adjusts for pitchers and home advantage.
     */
    predict(homeTeamId, awayTeamId, homePitcherStats, awayPitcherStats, leagueAvgERA) {
      const avgERA = leagueAvgERA || 4.15;

      let homeElo = this.getRating(homeTeamId);
      let awayElo = this.getRating(awayTeamId);

      // Adjust for starting pitchers
      homeElo = this.adjustForPitcher(homeElo, homePitcherStats, avgERA);
      awayElo = this.adjustForPitcher(awayElo, awayPitcherStats, avgERA);

      // Add home advantage
      homeElo += this.HOME_ADVANTAGE;

      const homeWinProb = this.calculateProbability(homeElo, awayElo);
      const awayWinProb = 1 - homeWinProb;

      // Confidence: how far from 50/50 (scaled 1–5)
      const diff = Math.abs(homeWinProb - 0.5);
      const confidence = Math.min(5, Math.max(1, Math.round(1 + diff * 12)));

      return {
        homeWinProb: parseFloat(homeWinProb.toFixed(4)),
        awayWinProb: parseFloat(awayWinProb.toFixed(4)),
        homeElo: Math.round(homeElo),
        awayElo: Math.round(awayElo),
        eloDiff: Math.round(homeElo - awayElo),
        confidence,
      };
    },

    /**
     * Update Elo ratings after a game result.
     */
    update(winnerTeamId, loserTeamId, isNeutral = false) {
      const rW = this.getRating(winnerTeamId);
      const rL = this.getRating(loserTeamId);
      const expectedW = this.calculateProbability(rW, rL);
      const expectedL = 1 - expectedW;
      this.ratings[winnerTeamId] = rW + this.K_FACTOR * (1 - expectedW);
      this.ratings[loserTeamId] = rL + this.K_FACTOR * (0 - expectedL);
    },
  },

  // ==========================================================================
  // 2. POISSON MODEL (run scoring / totals)
  // ==========================================================================
  Poisson: {
    /**
     * Poisson probability mass function.
     * P(X=k) = (λ^k * e^(-λ)) / k!
     * Implemented in log-space to avoid factorial overflow.
     */
    poissonPMF(lambda, k) {
      if (lambda <= 0) return k === 0 ? 1 : 0;
      if (k < 0) return 0;
      // log P = k*ln(λ) - λ - ln(k!)
      // ln(k!) via Stirling or iterative sum of logs
      let logFact = 0;
      for (let i = 2; i <= k; i++) {
        logFact += Math.log(i);
      }
      const logP = k * Math.log(lambda) - lambda - logFact;
      return Math.exp(logP);
    },

    /**
     * Cumulative Poisson probability P(X <= k).
     */
    poissonCDF(lambda, k) {
      let sum = 0;
      for (let i = 0; i <= k; i++) {
        sum += this.poissonPMF(lambda, i);
      }
      return Math.min(1, sum);
    },

    /**
     * Calculate expected runs (λ) for a team in a matchup.
     * λ = (team_runs_per_game * opp_runs_allowed_per_game / league_avg_runs) * parkFactor
     *
     * This is the "multiplicative" method used by most Poisson baseball models.
     */
    calculateLambda(teamRunsPerGame, oppRunsAllowedPerGame, leagueAvgRuns, parkFactor) {
      const leagueAvg = leagueAvgRuns || 4.40;
      const park = parkFactor || 1.00;
      const teamOff = teamRunsPerGame || leagueAvg;
      const oppPitch = oppRunsAllowedPerGame || leagueAvg;

      return (teamOff * oppPitch / leagueAvg) * park;
    },

    /**
     * Generate probability matrix P(home=i, away=j) for i,j in 0..maxRuns.
     * Assumes independence of scoring between teams.
     */
    generateScoreDistribution(lambdaHome, lambdaAway, maxRuns = 15) {
      const matrix = [];
      for (let h = 0; h <= maxRuns; h++) {
        matrix[h] = [];
        for (let a = 0; a <= maxRuns; a++) {
          matrix[h][a] = this.poissonPMF(lambdaHome, h) * this.poissonPMF(lambdaAway, a);
        }
      }
      return matrix;
    },

    /**
     * Calculate Over / Under probabilities for a given total line.
     */
    calculateTotalsProbability(lambdaHome, lambdaAway, line) {
      const maxRuns = Math.max(20, Math.ceil(line) + 8);
      const dist = this.generateScoreDistribution(lambdaHome, lambdaAway, maxRuns);

      let over = 0, under = 0, push = 0;
      for (let h = 0; h <= maxRuns; h++) {
        for (let a = 0; a <= maxRuns; a++) {
          const total = h + a;
          let prob = dist[h][a];
          
          // Extra Innings Simulation for Totals
          // If the game is tied after 9 innings, it goes to extra innings.
          // On average, extra innings (with ghost runner) add ~1.5 runs to the total.
          let effectiveTotal = total;
          if (h === a) {
            effectiveTotal += 1.5; 
          }
          
          if (effectiveTotal > line) over += prob;
          else if (effectiveTotal < line) under += prob;
          else push += prob; // Exact push on whole-number lines
        }
      }
      // Normalize
      const sum = over + under + push;
      if (sum > 0) {
        over /= sum;
        under /= sum;
        push /= sum;
      }
      return {
        over: parseFloat(over.toFixed(4)),
        under: parseFloat(under.toFixed(4)),
        push: parseFloat(push.toFixed(4)),
      };
    },

    /**
     * Calculate run line (spread) probabilities.
     * Standard run line in MLB is -1.5 for the favorite.
     * spread is from the home team perspective (negative = home favorite).
     */
    calculateRunLineProbability(lambdaHome, lambdaAway, spread = -1.5) {
      const maxRuns = 20;
      const dist = this.generateScoreDistribution(lambdaHome, lambdaAway, maxRuns);

      let homeCovers = 0, awayCovers = 0, push = 0;
      for (let h = 0; h <= maxRuns; h++) {
        for (let a = 0; a <= maxRuns; a++) {
          let margin = h - a; // positive = home wins by this many
          let prob = dist[h][a];
          
          // Extra Innings Simulation for Run Line
          // If tied after 9, someone must win by at least 1.
          // Usually home wins by 1 in bottom of inning (walk-off), or away wins by 1-2 in top of inning.
          if (margin === 0) {
            // Split the tie probability: 52% home wins by 1, 48% away wins by 1.5 (average)
            // Just for evaluating margin vs spread:
            const homeWinExtProb = prob * 0.52;
            const awayWinExtProb = prob * 0.48;
            
            // Home wins by 1 in extra innings: margin = 1
            if (1 + spread > 0) homeCovers += homeWinExtProb;
            else if (1 + spread < 0) awayCovers += homeWinExtProb;
            
            // Away wins by 1 in extra innings: margin = -1
            if (-1 + spread > 0) homeCovers += awayWinExtProb;
            else if (-1 + spread < 0) awayCovers += awayWinExtProb;
            
            continue; // Already processed this probability mass
          }

          // Home covers if (h - a) > -spread (home spread is the line)
          // e.g., spread = -1.5 means home must win by 2+
          if (margin + spread > 0) homeCovers += prob;
          else if (margin + spread < 0) awayCovers += prob;
          else push += prob;
        }
      }
      const sum = homeCovers + awayCovers + push;
      if (sum > 0) {
        homeCovers /= sum;
        awayCovers /= sum;
        push /= sum;
      }
      return {
        homeCovers: parseFloat(homeCovers.toFixed(4)),
        awayCovers: parseFloat(awayCovers.toFixed(4)),
        push: parseFloat(push.toFixed(4)),
      };
    },

    /**
     * NRFI (No Run First Inning) probability.
     * Uses Poisson with first-inning expected run rates.
     * Typical first-inning scoring rate ~0.45 runs per team.
     */
    calculateFirstInningScoring(homeFirstInningRate, awayFirstInningRate) {
      const homeLambda = homeFirstInningRate || 0.45;
      const awayLambda = awayFirstInningRate || 0.45;

      // P(home scores 0 in 1st) * P(away scores 0 in 1st)
      const pHome0 = this.poissonPMF(homeLambda, 0);
      const pAway0 = this.poissonPMF(awayLambda, 0);
      const nrfi = pHome0 * pAway0;

      return {
        nrfi: parseFloat(nrfi.toFixed(4)),
        yrfi: parseFloat((1 - nrfi).toFixed(4)),
        homeFirstInningLambda: homeLambda,
        awayFirstInningLambda: awayLambda,
      };
    },

    /**
     * First 5 innings probabilities.
     * Scale full-game lambda by 5/9 for F5 expected runs.
     */
    calculateFirst5Probability(lambdaHome, lambdaAway, line) {
      const f5Home = lambdaHome * 0.58;
      const f5Away = lambdaAway * 0.58;
      const totalLine = line || (f5Home + f5Away);

      return {
        lambdaHomeF5: parseFloat(f5Home.toFixed(3)),
        lambdaAwayF5: parseFloat(f5Away.toFixed(3)),
        expectedTotalF5: parseFloat((f5Home + f5Away).toFixed(2)),
        totals: this.calculateTotalsProbability(f5Home, f5Away, totalLine),
      };
    },

    /**
     * Calculate a multiplier based on weather (wind and temp).
     */
    calculateWeatherFactor(weather) {
      let factor = 1.0;
      if (!weather) return factor;
      
      if (weather.condition && (weather.condition.toLowerCase().includes('roof closed') || weather.condition.toLowerCase().includes('dome'))) {
         return 1.0; // Climate controlled
      }
      
      if (weather.temp) {
        const temp = parseInt(weather.temp);
        if (!isNaN(temp)) {
           if (temp > 85) factor *= 1.03;
           else if (temp < 60) factor *= 0.97;
        }
      }
      
      if (weather.wind) {
        const windStr = weather.wind.toLowerCase();
        const speedMatch = windStr.match(/(\d+)\s*mph/);
        const speed = speedMatch ? parseInt(speedMatch[1]) : 0;
        
        if (speed >= 5) {
          const windAdjustment = Math.min(0.08, (speed - 4) * 0.005);
          if (windStr.includes('out to') || windStr.includes('r-l') || windStr.includes('l-r')) {
             factor *= (1 + windAdjustment);
          } else if (windStr.includes('in from')) {
             factor *= (1 - windAdjustment);
          }
        }
      }
      
      return parseFloat(factor.toFixed(3));
    },

    /**
     * Full Poisson prediction for a game.
     */
    predict(homeStats, awayStats, parkFactor, leagueAvg, weather = null) {
      const leagueAvgRuns = leagueAvg || 4.40;
      const park = parkFactor || 1.00;
      
      const weatherFactor = this.calculateWeatherFactor(weather);
      const combinedFactor = park * weatherFactor;

      const homeOffense = homeStats?.runsPerGame || leagueAvgRuns;
      const awayOffense = awayStats?.runsPerGame || leagueAvgRuns;
      const homePitching = homeStats?.runsAllowedPerGame || leagueAvgRuns;
      const awayPitching = awayStats?.runsAllowedPerGame || leagueAvgRuns;

      // Calculate lambdas
      // Home team scoring = homeOffense vs awayPitching
      let lambdaHome = this.calculateLambda(homeOffense, awayPitching, leagueAvgRuns, combinedFactor);
      
      // 9th Inning Bias Correction: Home team only bats in bottom 9th if losing or tied.
      // Average innings batted for home is ~8.5 when they win, lowering their run expectancy.
      lambdaHome = lambdaHome * 0.955;
      
      // Away team scoring = awayOffense vs homePitching (park factor applies to venue)
      const lambdaAway = this.calculateLambda(awayOffense, homePitching, leagueAvgRuns, combinedFactor);

      const expectedTotal = lambdaHome + lambdaAway;

      // Score distribution (top likely scores)
      const dist = this.generateScoreDistribution(lambdaHome, lambdaAway, 15);
      const scores = [];
      for (let h = 0; h <= 15; h++) {
        for (let a = 0; a <= 15; a++) {
          scores.push({ home: h, away: a, prob: dist[h][a] });
        }
      }
      scores.sort((a, b) => b.prob - a.prob);
      const top10Scores = scores.slice(0, 10).map(s => ({
        home: s.home,
        away: s.away,
        prob: parseFloat(s.prob.toFixed(4)),
      }));

      const mostLikely = scores[0];

      // Win probability from Poisson
      let homeWinProb = 0, awayWinProb = 0, drawProb = 0;
      for (let h = 0; h <= 15; h++) {
        for (let a = 0; a <= 15; a++) {
          if (h > a) homeWinProb += dist[h][a];
          else if (a > h) awayWinProb += dist[h][a];
          else drawProb += dist[h][a];
        }
      }
      // In MLB there are no draws (extra innings), so distribute draw probability
      // proportionally between home and away
      const totalWin = homeWinProb + awayWinProb;
      if (totalWin > 0) {
        homeWinProb = homeWinProb / totalWin;
        awayWinProb = awayWinProb / totalWin;
      } else {
        homeWinProb = 0.5;
        awayWinProb = 0.5;
      }

      // Totals for common lines
      const commonLines = [7.5, 8.0, 8.5, 9.0, 9.5, 10.0, 10.5];
      const totals = {};
      for (const line of commonLines) {
        const key = line.toFixed(1).replace('.', '_');
        totals[key] = this.calculateTotalsProbability(lambdaHome, lambdaAway, line);
      }

      // Run line (-1.5 standard)
      const rlHomeFav = this.calculateRunLineProbability(lambdaHome, lambdaAway, -1.5);
      const rlAwayFav = this.calculateRunLineProbability(lambdaHome, lambdaAway, 1.5);
      
      const runLine = {
        homeMinus15: rlHomeFav.homeCovers, // Home wins by 2+
        awayPlus15: rlHomeFav.awayCovers,  // Away wins, ties, or loses by 1
        homePlus15: rlAwayFav.homeCovers,  // Home wins, ties, or loses by 1
        awayMinus15: rlAwayFav.awayCovers  // Away wins by 2+
      };

      // NRFI (using first-inning approximation)
      const firstInningRate = leagueAvgRuns / 9; // ~0.49 runs per inning per team
      const nrfiData = this.calculateFirstInningScoring(
        homeOffense / 9 * park,
        awayOffense / 9 * park
      );

      // First 5
      const f5 = this.calculateFirst5Probability(lambdaHome, lambdaAway);

      // Confidence based on how much data we have
      const confidence = Math.min(5, Math.max(1,
        Math.round(3 + (Math.abs(lambdaHome - lambdaAway) > 1.5 ? 1 : 0) +
          (expectedTotal > 6 && expectedTotal < 12 ? 1 : 0))));

      return {
        lambdaHome: parseFloat(lambdaHome.toFixed(3)),
        lambdaAway: parseFloat(lambdaAway.toFixed(3)),
        expectedTotal: parseFloat(expectedTotal.toFixed(2)),
        homeWinProb: parseFloat(homeWinProb.toFixed(4)),
        awayWinProb: parseFloat(awayWinProb.toFixed(4)),
        scoreDistribution: top10Scores,
        scoreGrid: dist,
        totals,
        runLine,
        nrfi: nrfiData,
        firstFive: f5,
        mostLikelyScore: {
          home: mostLikely.home,
          away: mostLikely.away,
          prob: parseFloat(mostLikely.prob.toFixed(4)),
        },
        confidence,
      };
    },
  },

  // ==========================================================================
  // 3. LOGISTIC SCORING MODEL (multi-factor weighted)
  // ==========================================================================
  Logistic: {
    WEIGHTS: {
      starterERA:       0.16,
      starterFIP:       0.07,
      teamOPS:          0.12,
      teamERA:          0.08,
      bullpenERA:       0.06,
      bullpenFatigue:   0.04,
      recentForm:       0.10,
      homeAdvantage:    0.07,
      headToHead:       0.06,
      parkFactor:       0.08,
      restDays:         0.04,
      platoonAdvantage: 0.05,
      runDifferential:  0.07,
    },

    /**
     * Sigmoid function: σ(x) = 1 / (1 + e^(-x))
     */
    sigmoid(x) {
      // Clamp input to avoid overflow
      const clamped = Math.max(-10, Math.min(10, x));
      return 1 / (1 + Math.exp(-clamped));
    },

    /**
     * Normalize a metric to 0–1 range.
     * If invert=true, lower raw values → higher normalized values (e.g., ERA).
     */
    normalizeMetric(value, min, max, invert = false) {
      if (value == null || isNaN(value)) return 0.5;
      const clamped = Math.max(min, Math.min(max, value));
      let normalized = (clamped - min) / (max - min || 1);
      if (invert) normalized = 1 - normalized;
      return normalized;
    },

    /**
     * Calculate the differential advantage for the home team on a single factor.
     * Returns a value between -1 and 1 where positive favors home.
     */
    calculateFactorScore(factorName, homeValue, awayValue) {
      let homeNorm, awayNorm;

      switch (factorName) {
        case 'starterERA':
          // Lower ERA is better → invert
          homeNorm = this.normalizeMetric(homeValue, 1.5, 7.0, true);
          awayNorm = this.normalizeMetric(awayValue, 1.5, 7.0, true);
          break;

        case 'starterFIP':
          // Lower FIP is better → invert
          homeNorm = this.normalizeMetric(homeValue, 2.0, 7.0, true);
          awayNorm = this.normalizeMetric(awayValue, 2.0, 7.0, true);
          break;

        case 'teamOPS':
          // Higher OPS is better
          homeNorm = this.normalizeMetric(homeValue, 0.600, 0.850);
          awayNorm = this.normalizeMetric(awayValue, 0.600, 0.850);
          break;

        case 'teamERA':
          // Lower ERA is better → invert
          homeNorm = this.normalizeMetric(homeValue, 2.5, 6.0, true);
          awayNorm = this.normalizeMetric(awayValue, 2.5, 6.0, true);
          break;

        case 'bullpenERA':
          // Lower bullpen ERA is better → invert
          homeNorm = this.normalizeMetric(homeValue, 2.5, 6.0, true);
          awayNorm = this.normalizeMetric(awayValue, 2.5, 6.0, true);
          break;

        case 'recentForm':
          // Higher win% in last 10 is better
          homeNorm = this.normalizeMetric(homeValue, 0.0, 1.0);
          awayNorm = this.normalizeMetric(awayValue, 0.0, 1.0);
          break;

        case 'homeAdvantage':
          // Binary: home team gets the boost
          return 0.15; // Fixed positive value for home team

        case 'headToHead':
          // homeValue = home team's H2H win%, awayValue = away's
          homeNorm = this.normalizeMetric(homeValue, 0.0, 1.0);
          awayNorm = this.normalizeMetric(awayValue, 0.0, 1.0);
          break;

        case 'parkFactor':
          // Above 1.0 favors hitters (home team may benefit if they hit well)
          // This factor is more about total runs; translate to advantage
          homeNorm = this.normalizeMetric(homeValue, 0.85, 1.30);
          awayNorm = 0.5; // Neutral for away
          break;

        case 'restDays':
          // More rest days is slightly better (fresh bullpen)
          homeNorm = this.normalizeMetric(homeValue, 0, 4);
          awayNorm = this.normalizeMetric(awayValue, 0, 4);
          break;

        case 'platoonAdvantage':
          // 0-1 score based on lineup matchup advantage
          homeNorm = this.normalizeMetric(homeValue, 0, 1);
          awayNorm = this.normalizeMetric(awayValue, 0, 1);
          break;

        case 'runDifferential':
          // Higher run differential is better
          homeNorm = this.normalizeMetric(homeValue, -150, 150);
          awayNorm = this.normalizeMetric(awayValue, -150, 150);
          break;

        case 'bullpenFatigue':
          // Lower IP in last 3 days is better -> invert
          homeNorm = this.normalizeMetric(homeValue, 3, 15, true);
          awayNorm = this.normalizeMetric(awayValue, 3, 15, true);
          break;

        default:
          homeNorm = 0.5;
          awayNorm = 0.5;
      }

      // Differential: positive means home has advantage
      return Math.max(-1, Math.min(1, homeNorm - awayNorm));
    },

    /**
     * Full logistic prediction.
     *
     * homeData / awayData should contain:
     *   starterERA, starterFIP, teamOPS, teamERA, bullpenERA,
     *   last10Record: { wins, losses, runsScored, runsAllowed },
     *   isHome (boolean), h2hRecord: { wins, losses },
     *   parkFactor (number), restDays (number), runDifferential (number)
     */
    predict(homeData, awayData) {
      // Provide sensible defaults for missing data
      const hd = homeData || {};
      const ad = awayData || {};

      const defaults = {
        starterERA: 4.15, starterFIP: 4.15, teamOPS: 0.720,
        teamERA: 4.15, bullpenERA: 4.00,
        last10Record: { wins: 5, losses: 5, runsScored: 45, runsAllowed: 45 },
        h2hRecord: { wins: 0, losses: 0 },
        parkFactor: 1.00, restDays: 1, runDifferential: 0,
      };

      const h = { ...defaults, ...hd };
      const a = { ...defaults, ...ad };

      // Calculate each factor's contribution
      const factorBreakdown = [];
      let weightedSum = 0;

      for (const [factor, weight] of Object.entries(this.WEIGHTS)) {
        let homeVal, awayVal;

        switch (factor) {
          case 'starterERA':
            homeVal = h.starterERA;
            awayVal = a.starterERA;
            break;
          case 'starterFIP':
            homeVal = h.starterFIP;
            awayVal = a.starterFIP;
            break;
          case 'teamOPS':
            homeVal = h.teamOPS;
            awayVal = a.teamOPS;
            break;
          case 'teamERA':
            homeVal = h.teamERA;
            awayVal = a.teamERA;
            break;
          case 'bullpenERA':
            homeVal = h.bullpenERA;
            awayVal = a.bullpenERA;
            break;
          case 'bullpenFatigue':
            homeVal = h.bullpenIP3 || 9.0;
            awayVal = a.bullpenIP3 || 9.0;
            break;
          case 'recentForm':
            homeVal = h.last10Record.wins / Math.max(h.last10Record.wins + h.last10Record.losses, 1);
            awayVal = a.last10Record.wins / Math.max(a.last10Record.wins + a.last10Record.losses, 1);
            break;
          case 'homeAdvantage':
            homeVal = 1;
            awayVal = 0;
            break;
          case 'headToHead':
            homeVal = h.h2hRecord.wins / Math.max(h.h2hRecord.wins + h.h2hRecord.losses, 1) || 0.5;
            awayVal = a.h2hRecord.wins / Math.max(a.h2hRecord.wins + a.h2hRecord.losses, 1) || 0.5;
            break;
          case 'parkFactor':
            homeVal = h.parkFactor;
            awayVal = 1.0;
            break;
          case 'restDays':
            homeVal = h.restDays;
            awayVal = a.restDays;
            break;
          case 'platoonAdvantage':
            homeVal = h.platoonAdvantage || 0.5;
            awayVal = a.platoonAdvantage || 0.5;
            break;
          case 'runDifferential':
            homeVal = h.runDifferential;
            awayVal = a.runDifferential;
            break;
          default:
            homeVal = 0.5;
            awayVal = 0.5;
        }

        const advantage = this.calculateFactorScore(factor, homeVal, awayVal);
        const contribution = advantage * weight;
        weightedSum += contribution;

        factorBreakdown.push({
          name: factor,
          homeValue: homeVal,
          awayValue: awayVal,
          advantage: parseFloat(advantage.toFixed(4)),
          weight,
          contribution: parseFloat(contribution.toFixed(4)),
        });
      }

      // Apply sigmoid to get probability
      // Scale the weighted sum to a useful range for sigmoid
      // The raw sum is typically in [-0.3, 0.3], scale by ~5 to use sigmoid well
      let homeWinProb = this.sigmoid(weightedSum * 5);

      // Clamp to avoid extreme probabilities (min 15%, max 85%)
      homeWinProb = Math.max(0.15, Math.min(0.85, homeWinProb));
      const awayWinProb = 1 - homeWinProb;

      // Sort factors by absolute contribution for dominant factors
      const sorted = [...factorBreakdown].sort((a, b) =>
        Math.abs(b.contribution) - Math.abs(a.contribution)
      );
      const dominantFactors = sorted.slice(0, 3).map(f => ({
        name: f.name,
        contribution: f.contribution,
        favors: f.contribution > 0 ? 'home' : 'away',
      }));

      // Confidence: how decisive are the top factors?
      const topContrib = sorted.slice(0, 3).reduce((s, f) => s + Math.abs(f.contribution), 0);
      const confidence = Math.min(5, Math.max(1, Math.round(1 + topContrib * 20)));

      return {
        homeWinProb: parseFloat(homeWinProb.toFixed(4)),
        awayWinProb: parseFloat(awayWinProb.toFixed(4)),
        rawScore: parseFloat(weightedSum.toFixed(4)),
        factorBreakdown,
        dominantFactors,
        confidence,
      };
    },
  },

  // ==========================================================================
  // 4. COMPOSITE / ENSEMBLE MODEL
  // ==========================================================================
  Composite: {
    WEIGHTS: {
      elo: 0.30,
      poisson: 0.25,
      logistic: 0.45,
    },

    /**
     * Combine predictions from all three models into a single ensemble prediction.
     * Applies calibration to avoid overconfidence.
     */
    combine(eloPrediction, poissonPrediction, logisticPrediction) {
      // Extract home win probabilities from each model
      const eloProb = eloPrediction?.homeWinProb ?? 0.5;
      const poissonProb = poissonPrediction?.homeWinProb ?? 0.5;
      const logisticProb = logisticPrediction?.homeWinProb ?? 0.5;

      // Weighted average
      let rawHomeProb =
        eloProb * this.WEIGHTS.elo +
        poissonProb * this.WEIGHTS.poisson +
        logisticProb * this.WEIGHTS.logistic;

      // Calibration: shrink extreme probabilities toward 50% slightly
      // This reduces overconfidence. Use a softening factor of 0.10.
      const SOFTENING = 0.10;
      let calibratedHomeProb = rawHomeProb * (1 - SOFTENING) + 0.5 * SOFTENING;

      // Final clamp (never more extreme than 85% / 15%)
      calibratedHomeProb = Math.max(0.15, Math.min(0.85, calibratedHomeProb));
      const calibratedAwayProb = 1 - calibratedHomeProb;

      // Consensus: do all models agree on the winner?
      const allPickHome = eloProb > 0.5 && poissonProb > 0.5 && logisticProb > 0.5;
      const allPickAway = eloProb < 0.5 && poissonProb < 0.5 && logisticProb < 0.5;
      const modelsAgreeingHome = [eloProb, poissonProb, logisticProb].filter(p => p > 0.5).length;

      let consensus;
      if (allPickHome || allPickAway) {
        // Check how strongly they agree
        const probs = [eloProb, poissonProb, logisticProb];
        const maxDiff = Math.max(...probs) - Math.min(...probs);
        consensus = maxDiff < 0.10 ? 'strong' : 'moderate';
      } else {
        consensus = 'split';
      }

      // Confidence (1-5 scale) based on model agreement and strength
      let confidenceScore = 0;
      // Agreement component
      if (consensus === 'strong') confidenceScore += 2;
      else if (consensus === 'moderate') confidenceScore += 1;
      // Strength component (how far from 50/50)
      confidenceScore += Math.abs(calibratedHomeProb - 0.5) * 6;
      // Individual model confidences
      const avgModelConf =
        ((eloPrediction?.confidence || 3) +
          (poissonPrediction?.confidence || 3) +
          (logisticPrediction?.confidence || 3)) / 3;
      confidenceScore += (avgModelConf - 3) * 0.5;

      const confidence = Math.min(5, Math.max(1, Math.round(confidenceScore)));

      return {
        homeWinProb: parseFloat(calibratedHomeProb.toFixed(4)),
        awayWinProb: parseFloat(calibratedAwayProb.toFixed(4)),
        rawHomeProb: parseFloat(rawHomeProb.toFixed(4)),
        modelBreakdown: {
          elo: parseFloat(eloProb.toFixed(4)),
          poisson: parseFloat(poissonProb.toFixed(4)),
          logistic: parseFloat(logisticProb.toFixed(4)),
        },
        modelWeights: { ...this.WEIGHTS },
        consensus,
        confidence,
        modelsAgreeingHome,
      };
    },

    /**
     * Calculate betting edge: the difference between the model's probability
     * and the market's implied probability.
     */
    calculateEdge(modelProb, marketImpliedProb, trueMarketProb = null) {
      if (modelProb == null || marketImpliedProb == null) {
        return { edge: 0, edgePct: 0, ev: 0, isValueBet: false, kellyFraction: 0 };
      }

      // Use true probability if provided for a more accurate edge
      const trueProb = trueMarketProb !== null ? trueMarketProb : marketImpliedProb;
      const edge = modelProb - trueProb;
      const edgePct = parseFloat((edge * 100).toFixed(2));

      // Expected Value: EV = (prob_win * payout) - (prob_lose * stake)
      // For a $100 bet at the market odds (which includes vig):
      const decimalOdds = 1 / marketImpliedProb;
      const ev = (modelProb * (decimalOdds - 1)) - (1 - modelProb);

      // A bet has value when model probability exceeds true market probability
      // Require at least 2% edge to flag as a value bet when using true prob
      const isValueBet = edge >= 0.02;

      // Kelly criterion fraction
      const kellyFraction = this.calculateKelly(modelProb, decimalOdds);

      return {
        edge: parseFloat(edge.toFixed(4)),
        edgePct,
        ev: parseFloat(ev.toFixed(4)),
        isValueBet,
        kellyFraction: parseFloat(kellyFraction.toFixed(4)),
        rating: edge >= 0.08 ? 'strong' : edge >= 0.05 ? 'moderate' : edge >= 0.02 ? 'lean' : 'no_edge',
      };
    },

    /**
     * Kelly Criterion for optimal bet sizing.
     * f* = (bp - q) / b
     *   b = decimal odds - 1 (net payout per unit)
     *   p = probability of winning
     *   q = probability of losing (1 - p)
     *
     * Uses fractional Kelly (default 25%) for safety.
     */
    calculateKelly(prob, decimalOdds, bankroll, fractionalKelly = 0.25) {
      if (!prob || !decimalOdds || decimalOdds <= 1) return 0;

      const b = decimalOdds - 1; // Net payout per unit wagered
      const p = prob;
      const q = 1 - p;

      const fullKelly = (b * p - q) / b;

      // If negative, the bet has negative expected value — don't bet
      if (fullKelly <= 0) return 0;

      const fractional = fullKelly * fractionalKelly;

      // Cap at 10% of bankroll maximum
      const cappedFraction = Math.min(0.10, fractional);

      if (bankroll != null && bankroll > 0) {
        return parseFloat((cappedFraction * bankroll).toFixed(2));
      }

      return parseFloat(cappedFraction.toFixed(4));
    },
  },

  // ==========================================================================
  // 5. LIVE WIN PROBABILITY MODEL
  // ==========================================================================
  LiveWinProb: {

    /**
     * Historical base win expectancy rates by inning and score differential.
     * Source: Approximated from historical MLB data (Baseball Reference / Retrosheet).
     * Key: innings remaining (9 - current inning after the half).
     * The home team batting in the bottom half is an advantage.
     */
    WIN_EXPECTANCY_BASE: {
      // After inning completes, leading team's win probability
      // Format: { inningsRemaining: { diff: winProb } }
      9: { 0: 0.500 }, // Start of game
      8: { 0: 0.500, 1: 0.590, 2: 0.670, 3: 0.740, 4: 0.800, 5: 0.855 },
      7: { 0: 0.500, 1: 0.610, 2: 0.695, 3: 0.770, 4: 0.830, 5: 0.880 },
      6: { 0: 0.500, 1: 0.630, 2: 0.720, 3: 0.800, 4: 0.860, 5: 0.905 },
      5: { 0: 0.500, 1: 0.650, 2: 0.745, 3: 0.825, 4: 0.885, 5: 0.925 },
      4: { 0: 0.500, 1: 0.685, 2: 0.790, 3: 0.860, 4: 0.910, 5: 0.945 },
      3: { 0: 0.500, 1: 0.720, 2: 0.830, 3: 0.900, 4: 0.940, 5: 0.965 },
      2: { 0: 0.500, 1: 0.770, 2: 0.875, 3: 0.935, 4: 0.965, 5: 0.980 },
      1: { 0: 0.500, 1: 0.840, 2: 0.930, 3: 0.970, 4: 0.985, 5: 0.993 },
      0: { 0: 0.500, 1: 0.950, 2: 0.985, 3: 0.995, 4: 0.999, 5: 1.000 },
    },

    /**
     * Run expectancy by base-out state (24 states).
     * Approximate values from historical MLB data.
     * Format: runners string (e.g., "100" = runner on 1st) + outs count.
     */
    RUN_EXPECTANCY: {
      '000': { 0: 0.481, 1: 0.254, 2: 0.098 },
      '100': { 0: 0.859, 1: 0.509, 2: 0.224 },
      '010': { 0: 1.100, 1: 0.664, 2: 0.319 },
      '001': { 0: 1.353, 1: 0.950, 2: 0.353 },
      '110': { 0: 1.437, 1: 0.884, 2: 0.429 },
      '101': { 0: 1.798, 1: 1.140, 2: 0.478 },
      '011': { 0: 1.920, 1: 1.352, 2: 0.550 },
      '111': { 0: 2.282, 1: 1.520, 2: 0.752 },
    },

    /**
     * Calculate live win probability during a game.
     *
     * @param {number} inning - Current inning (1-based)
     * @param {string} halfInning - 'Top' or 'Bottom'
     * @param {number} outs - Current number of outs (0, 1, 2)
     * @param {number} homeScore - Home team's current score
     * @param {number} awayScore - Away team's current score
     * @param {object} runners - { first: bool, second: bool, third: bool }
     * @returns {{ homeWinProb: number, awayWinProb: number }}
     */
    calculate(inning, halfInning, outs, homeScore, awayScore, runners) {
      // Handle pre-game
      if (!inning || inning < 1) {
        return { homeWinProb: 0.5, awayWinProb: 0.5 };
      }

      const scoreDiff = homeScore - awayScore; // positive = home leading
      const isTop = halfInning === 'Top' || halfInning === 'top';
      const currentOuts = Math.max(0, Math.min(2, outs || 0));

      // Effective innings remaining
      // In top of Nth inning: home has (9 - N + 1) half-innings remaining on offense
      // In bottom of Nth inning: home has (9 - N) half-innings remaining on offense
      const inningsRemaining = Math.max(0, 9 - inning);

      // Look up base win expectancy from the table
      let baseProb;
      const absDiff = Math.min(Math.abs(scoreDiff), 5);
      const we = this.WIN_EXPECTANCY_BASE[inningsRemaining];
      if (we) {
        baseProb = we[absDiff] !== undefined ? we[absDiff] : we[5] || 0.99;
      } else {
        // Extra innings or unusual state — use inningsRemaining = 0 or 1
        baseProb = absDiff === 0 ? 0.5 : (absDiff >= 3 ? 0.99 : 0.92);
      }

      // If home is trailing, invert
      let homeWinProb;
      if (scoreDiff > 0) {
        homeWinProb = baseProb;
      } else if (scoreDiff < 0) {
        homeWinProb = 1 - baseProb;
      } else {
        // Tied — slight home advantage because home bats last
        homeWinProb = 0.5 + (isTop ? 0.02 : 0.03);
      }

      // Adjust for base-out state (runners/outs affect current half-inning scoring)
      const runnersKey = this._runnersToKey(runners);
      const runExp = this.RUN_EXPECTANCY[runnersKey];
      const expectedRuns = runExp ? (runExp[currentOuts] || 0) : 0;

      // Who benefits from the current base-out state?
      if (isTop) {
        // Away team is batting — runners benefit the away team
        // Adjust home win prob down slightly based on expected runs
        const adjustment = expectedRuns * 0.02 * (inningsRemaining + 1) / 9;
        homeWinProb = Math.max(0.01, homeWinProb - adjustment);
      } else {
        // Home team is batting — runners benefit the home team
        const adjustment = expectedRuns * 0.02 * (inningsRemaining + 1) / 9;
        homeWinProb = Math.min(0.99, homeWinProb + adjustment);
      }

      // Additional adjustment for outs in the inning
      // More outs = less opportunity for current batting team
      if (isTop && currentOuts >= 2 && scoreDiff >= 0) {
        homeWinProb = Math.min(0.99, homeWinProb + 0.01);
      } else if (!isTop && currentOuts >= 2 && scoreDiff <= 0) {
        homeWinProb = Math.max(0.01, homeWinProb - 0.01);
      }

      // Handle game-ending scenarios (bottom 9+, home leading)
      if (inning >= 9 && !isTop && homeScore > awayScore) {
        // Game is over or about to end; home basically wins
        homeWinProb = 0.99;
      }

      // Handle walk-off potential
      if (inning >= 9 && !isTop && scoreDiff === 0 && expectedRuns > 0.5) {
        homeWinProb = Math.min(0.70, homeWinProb + 0.05);
      }

      // For very large differentials (6+), scale more aggressively
      if (Math.abs(scoreDiff) > 5) {
        const extraDiff = Math.abs(scoreDiff) - 5;
        const extraBoost = Math.min(0.05, extraDiff * 0.01);
        if (scoreDiff > 0) homeWinProb = Math.min(0.99, homeWinProb + extraBoost);
        else homeWinProb = Math.max(0.01, homeWinProb - extraBoost);
      }

      // Final clamp
      homeWinProb = Math.max(0.01, Math.min(0.99, homeWinProb));

      return {
        homeWinProb: parseFloat(homeWinProb.toFixed(4)),
        awayWinProb: parseFloat((1 - homeWinProb).toFixed(4)),
      };
    },

    /**
     * Convert runners object to lookup key.
     */
    _runnersToKey(runners) {
      if (!runners) return '000';
      const first = runners.first ? '1' : '0';
      const second = runners.second ? '1' : '0';
      const third = runners.third ? '1' : '0';
      return `${first}${second}${third}`;
    },

    /**
     * Generate cash-out / hold advice based on how the game is going
     * relative to the pre-game prediction.
     *
     * @param {number} initialProb - Pre-game model probability for the bet side
     * @param {number} currentProb - Current live probability for the bet side
     * @returns {{ action: string, reason: string, severity: string, probChange: number }}
     */
    getCashOutAdvice(initialProb, currentProb) {
      if (initialProb == null || currentProb == null) {
        return {
          action: 'hold',
          reason: 'Insufficient data to evaluate position.',
          severity: 'green',
          probChange: 0,
        };
      }

      const change = currentProb - initialProb;
      const changePct = parseFloat((change * 100).toFixed(1));

      // Strong improvement → strong hold
      if (change >= 0.15) {
        return {
          action: 'strong_hold',
          reason: `Win probability improved by ${changePct}%. Position looking excellent.`,
          severity: 'green',
          probChange: changePct,
        };
      }

      // Moderate improvement → hold
      if (change >= 0.05) {
        return {
          action: 'hold',
          reason: `Win probability improved by ${changePct}%. Situation favorable.`,
          severity: 'green',
          probChange: changePct,
        };
      }

      // Minimal change → hold
      if (change >= -0.05) {
        return {
          action: 'hold',
          reason: `Win probability stable (${changePct > 0 ? '+' : ''}${changePct}%). No action needed.`,
          severity: 'green',
          probChange: changePct,
        };
      }

      // Moderate decline → consider cash out
      if (change >= -0.15) {
        return {
          action: 'consider_cashout',
          reason: `Win probability declined by ${Math.abs(changePct)}%. Monitor closely.`,
          severity: 'yellow',
          probChange: changePct,
        };
      }

      // Significant decline → consider cash out strongly
      if (change >= -0.25) {
        return {
          action: 'consider_cashout',
          reason: `Win probability dropped ${Math.abs(changePct)}%. Consider locking in partial value.`,
          severity: 'yellow',
          probChange: changePct,
        };
      }

      // Severe decline → recommend cash out
      return {
        action: 'cashout_recommended',
        reason: `Win probability collapsed by ${Math.abs(changePct)}%. Cash out recommended to minimize losses.`,
        severity: 'red',
        probChange: changePct,
      };
    },

    /**
     * Calculate win probability trajectory from inning-by-inning scores.
     * Returns an array of win probability snapshots.
     */
    getTrajectory(innings, homeTeamId) {
      if (!innings || !innings.length) return [];

      const trajectory = [{ inning: 0, half: 'start', homeWinProb: 0.5, awayWinProb: 0.5, homeScore: 0, awayScore: 0 }];
      let homeScore = 0, awayScore = 0;

      for (const inn of innings) {
        // After top half
        if (inn.awayRuns != null) {
          awayScore += inn.awayRuns;
          const wpTop = this.calculate(inn.num, 'Top', 3, homeScore, awayScore, { first: false, second: false, third: false });
          trajectory.push({
            inning: inn.num,
            half: 'top',
            homeWinProb: wpTop.homeWinProb,
            awayWinProb: wpTop.awayWinProb,
            homeScore,
            awayScore,
          });
        }
        // After bottom half
        if (inn.homeRuns != null) {
          homeScore += inn.homeRuns;
          const wpBot = this.calculate(inn.num, 'Bottom', 3, homeScore, awayScore, { first: false, second: false, third: false });
          trajectory.push({
            inning: inn.num,
            half: 'bottom',
            homeWinProb: wpBot.homeWinProb,
            awayWinProb: wpBot.awayWinProb,
            homeScore,
            awayScore,
          });
        }
      }

      return trajectory;
    },
  },

  // ==========================================================================
  // 5. MACHINE LEARNING (Dynamic Weight Optimization)
  // ==========================================================================
  MachineLearning: {
    // Current optimized weights (default to standard)
    optimizedWeights: {
      elo: 0.30,
      poisson: 0.25,
      logistic: 0.45,
    },
    
    // Learning rate for gradient descent
    alpha: 0.01,
    
    /**
     * Train weights using Gradient Descent on Log-Loss (Cross Entropy).
     * @param {Array} history - Array of { result: 1 or 0 (home win/loss), eloProb, poissonProb, logisticProb }
     */
    trainWeights(history) {
      if (!history || history.length < 10) return this.optimizedWeights;
      
      let w1 = this.optimizedWeights.elo;
      let w2 = this.optimizedWeights.poisson;
      let w3 = this.optimizedWeights.logistic;
      
      // Perform 100 epochs of Gradient Descent
      const epochs = 100;
      for (let e = 0; e < epochs; e++) {
        let gradW1 = 0;
        let gradW2 = 0;
        let gradW3 = 0;
        
        for (const match of history) {
          const y = match.result; // 1 if Home Win, 0 if Away Win
          const p1 = match.eloProb;
          const p2 = match.poissonProb;
          const p3 = match.logisticProb;
          
          // Current prediction
          const y_pred = w1 * p1 + w2 * p2 + w3 * p3;
          // Clamp prediction to avoid log(0)
          const p_clamped = Math.max(0.01, Math.min(0.99, y_pred));
          
          // Gradient of Log-Loss w.r.t weights
          // dLoss/dw_i = (p_clamped - y) / (p_clamped * (1 - p_clamped)) * p_i
          const errorTerm = (p_clamped - y) / (p_clamped * (1 - p_clamped));
          
          gradW1 += errorTerm * p1;
          gradW2 += errorTerm * p2;
          gradW3 += errorTerm * p3;
        }
        
        // Average gradient
        gradW1 /= history.length;
        gradW2 /= history.length;
        gradW3 /= history.length;
        
        // Update weights
        w1 -= this.alpha * gradW1;
        w2 -= this.alpha * gradW2;
        w3 -= this.alpha * gradW3;
        
        // Clamp weights to > 0
        w1 = Math.max(0.05, w1);
        w2 = Math.max(0.05, w2);
        w3 = Math.max(0.05, w3);
        
        // Normalize to sum to 1.0
        const totalW = w1 + w2 + w3;
        w1 /= totalW;
        w2 /= totalW;
        w3 /= totalW;
      }
      
      this.optimizedWeights = {
        elo: parseFloat(w1.toFixed(3)),
        poisson: parseFloat(w2.toFixed(3)),
        logistic: parseFloat(w3.toFixed(3))
      };
      
      // Override Composite model weights automatically
      if (typeof Models !== 'undefined' && Models.Composite) {
        Models.Composite.WEIGHTS = { ...this.optimizedWeights };
      }
      
      return this.optimizedWeights;
    }
  },

  // ==========================================================================
  // UTILITY: Format probabilities for display
  // ==========================================================================
  Utils: {
    /**
     * Format a probability as a percentage string.
     */
    formatPct(prob, decimals = 1) {
      if (prob == null) return '—';
      return (prob * 100).toFixed(decimals) + '%';
    },

    /**
     * Format American odds with sign.
     */
    formatOdds(odds) {
      if (odds == null || odds === 0) return '—';
      return odds > 0 ? `+${odds}` : `${odds}`;
    },

    /**
     * Get a confidence label from a 1-5 score.
     */
    confidenceLabel(score) {
      const labels = { 1: 'Very Low', 2: 'Low', 3: 'Moderate', 4: 'High', 5: 'Very High' };
      return labels[Math.max(1, Math.min(5, Math.round(score)))] || 'Moderate';
    },

    /**
     * Get a color class / hex for confidence level.
     */
    confidenceColor(score) {
      const colors = {
        1: '#ef4444', // red
        2: '#f97316', // orange
        3: '#eab308', // yellow
        4: '#22c55e', // green
        5: '#06b6d4', // cyan
      };
      return colors[Math.max(1, Math.min(5, Math.round(score)))] || '#eab308';
    },

    /**
     * Get a grade for a betting edge percentage.
     */
    edgeGrade(edgePct) {
      if (edgePct >= 8) return { grade: 'A', label: 'Strong Value', color: '#06b6d4' };
      if (edgePct >= 5) return { grade: 'B', label: 'Good Value', color: '#22c55e' };
      if (edgePct >= 3) return { grade: 'C', label: 'Lean Value', color: '#eab308' };
      if (edgePct >= 0) return { grade: 'D', label: 'No Edge', color: '#f97316' };
      return { grade: 'F', label: 'Negative EV', color: '#ef4444' };
    },

    /**
     * Star rating (1–5) as emoji string.
     */
    starRating(score) {
      const n = Math.max(1, Math.min(5, Math.round(score)));
      return '★'.repeat(n) + '☆'.repeat(5 - n);
    },
  },
};
