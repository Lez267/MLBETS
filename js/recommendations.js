/* ============================================================
   recommendations.js — Motor de Recomendaciones de Apuestas MLB
   Genera picks inteligentes comparando probabilidades de modelo
   contra odds implícitas del mercado.
   ============================================================ */

const Recommender = {
  MIN_EDGE: 0.05,
  MIN_STARS: 3,

  /* -------------------------------------------------------
     ODDS CONVERSION UTILITIES
     ------------------------------------------------------- */
  americanToImplied(odds) {
    if (!odds || odds === 0) return 0.5;
    if (odds > 0) return 100 / (odds + 100);
    return Math.abs(odds) / (Math.abs(odds) + 100);
  },

  impliedToAmerican(prob) {
    if (!prob || prob <= 0 || prob >= 1) return 0;
    if (prob >= 0.5) return Math.round(-100 * prob / (1 - prob));
    return Math.round(100 * (1 - prob) / prob);
  },

  americanToDecimal(odds) {
    if (!odds || odds === 0) return 2.0;
    if (odds > 0) return (odds / 100) + 1;
    return (100 / Math.abs(odds)) + 1;
  },

  /**
   * De-vig 2-way markets using Multiplicative Margin Method.
   * Returns the true implied probabilities without sportsbook commission.
   */
  deVig2Way(odds1, odds2) {
    if (!odds1 || !odds2) return { trueProb1: null, trueProb2: null };
    const p1 = this.americanToImplied(odds1);
    const p2 = this.americanToImplied(odds2);
    const overround = p1 + p2;
    return { 
      trueProb1: p1 / overround, 
      trueProb2: p2 / overround 
    };
  },

  formatOdds(americanOdds) {
    if (americanOdds === 'S/C') return 'S/C';
    if (!americanOdds && americanOdds !== 0) return 'N/A';
    const n = Math.round(americanOdds);
    return n > 0 ? `+${n}` : `${n}`;
  },

  formatEdge(edge) {
    if (edge === 'S/C' || edge === null) return 'S/C';
    if (typeof edge !== 'number' || isNaN(edge) || edge === 0) return 'S/C';
    const pct = (edge * 100).toFixed(1);
    return edge >= 0 ? `+${pct}%` : `${pct}%`;
  },

  /* -------------------------------------------------------
     CONFIDENCE STARS
     ------------------------------------------------------- */
  getConfidenceStars(edge, modelConsensus) {
    const absEdge = Math.abs(edge);
    const consensus = typeof modelConsensus === 'number' ? modelConsensus : 0.5;

    if (absEdge >= 0.12 && consensus >= 0.7) return 5;
    if (absEdge >= 0.08 && consensus >= 0.6) return 4;
    if (absEdge >= 0.05 && consensus >= 0.5) return 3;
    if (absEdge >= 0.03 && consensus >= 0.4) return 2;
    return 1;
  },

  /* -------------------------------------------------------
     BUILD A BET OBJECT (helper)
     ------------------------------------------------------- */
  _makeBet(opts) {
    const {
      type, subType, side, label, description,
      modelProb, marketProb, trueMarketProb, marketOdds: odds,
      bankroll, consensus
    } = opts;

    const mProb = odds ? marketProb : null;
    const trueProb = odds ? (trueMarketProb || mProb) : null;
    let edge = odds ? (modelProb - trueProb) : 0;
    const decimalOdds = odds ? this.americanToDecimal(odds) : 0;
    let ev = odds ? ((modelProb * (decimalOdds - 1)) - (1 - modelProb)) : 0;
    
    // Normalize confidence scale (1-5 to 0-1)
    const normalizedConsensus = (consensus && consensus > 1) ? (consensus / 5) : (consensus || 0.5);
    let stars = odds ? this.getConfidenceStars(edge, normalizedConsensus) : this.getConfidenceStars(0.05, normalizedConsensus);

    // SANITY CHECK: Failsafe para anomalías estadísticas extremas
    let isAnomalous = false;
    if (odds && mProb < 0.10) isAnomalous = true;
    if (odds && type === 'runline' && label.includes('+1.5') && mProb < 0.25) isAnomalous = true;

    let kellyFraction = 0;
    if (odds && !isAnomalous) {
      if (typeof Models !== 'undefined' && Models.Composite) {
        kellyFraction = Models.Composite.calculateKelly(modelProb, decimalOdds, bankroll || 1000, 0.15);
      } else {
        const q = 1 - modelProb;
        const b = decimalOdds - 1;
        const full = b > 0 ? ((modelProb * b - q) / b) : 0;
        kellyFraction = Math.max(0, full * 0.15);
      }
    }

    if (isAnomalous) {
       edge = 'ANOMALÍA DATOS';
       ev = 0;
       stars = 0;
       kellyFraction = 0;
    }

    const recommended = !isAnomalous && (odds ? (edge >= this.MIN_EDGE && ev > 0) : (modelProb > 0.55));

    return {
      type,
      subType: subType || type,
      side,
      label,
      description,
      modelProb,
      marketProb: mProb,
      edge,
      ev,
      confidence: normalizedConsensus,
      stars,
      kellyFraction,
      recommended,
      odds: odds || 'S/C',
      decimalOdds
    };
  },

  /* -------------------------------------------------------
     MONEYLINE ANALYSIS
     ------------------------------------------------------- */
  analyzeMoneyline(compositeProb, marketOdds) {
    const homeProb = compositeProb.homeWinProb || compositeProb;
    const awayProb = 1 - homeProb;
    const consensus = compositeProb.confidence || 0.5;

    const homeMarketOdds = marketOdds && marketOdds.home ? marketOdds.home : null;
    const awayMarketOdds = marketOdds && marketOdds.away ? marketOdds.away : null;

    const homeImplied = homeMarketOdds ? this.americanToImplied(homeMarketOdds) : awayProb;
    const awayImplied = awayMarketOdds ? this.americanToImplied(awayMarketOdds) : homeProb;
    
    let trueHomeImplied = homeImplied;
    let trueAwayImplied = awayImplied;
    if (homeMarketOdds && awayMarketOdds) {
       const deVigged = this.deVig2Way(homeMarketOdds, awayMarketOdds);
       trueHomeImplied = deVigged.trueProb1;
       trueAwayImplied = deVigged.trueProb2;
    }

    const homeBet = this._makeBet({
      type: 'moneyline',
      side: 'home',
      label: 'Moneyline Local',
      description: 'Apuesta a que el equipo local gana el juego',
      modelProb: homeProb,
      marketProb: homeImplied,
      trueMarketProb: trueHomeImplied,
      marketOdds: homeMarketOdds,
      consensus,
      bankroll: 1000
    });

    const awayBet = this._makeBet({
      type: 'moneyline',
      side: 'away',
      label: 'Moneyline Visitante',
      description: 'Apuesta a que el equipo visitante gana el juego',
      modelProb: awayProb,
      marketProb: awayImplied,
      trueMarketProb: trueAwayImplied,
      marketOdds: awayMarketOdds,
      consensus,
      bankroll: 1000
    });

    return homeBet.edge > awayBet.edge ? homeBet : awayBet;
  },

  /* -------------------------------------------------------
     OVER / UNDER ANALYSIS
     ------------------------------------------------------- */
  analyzeOverUnder(poissonResult, line, marketOdds) {
    if (!poissonResult) return null;

    const homeLambda = poissonResult.lambdaHome || 4.5;
    const awayLambda = poissonResult.lambdaAway || 4.5;

    if (!poissonResult || !poissonResult.totals) return null;

    const lineKey = line.toFixed(1).replace('.', '_');
    const probs = poissonResult.totals[lineKey];

    if (!probs) return null;

    const overProb = probs.over;
    const underProb = probs.under;

    const overMarketOdds = marketOdds && marketOdds.over ? marketOdds.over : null;
    const underMarketOdds = marketOdds && marketOdds.under ? marketOdds.under : null;

    const overImplied = overMarketOdds ? this.americanToImplied(overMarketOdds) : 0.5;
    const underImplied = underMarketOdds ? this.americanToImplied(underMarketOdds) : 0.5;
    
    let trueOverImplied = overImplied;
    let trueUnderImplied = underImplied;
    if (overMarketOdds && underMarketOdds) {
       const deVigged = this.deVig2Way(overMarketOdds, underMarketOdds);
       trueOverImplied = deVigged.trueProb1;
       trueUnderImplied = deVigged.trueProb2;
    }

    const overBet = this._makeBet({
      type: 'total',
      subType: 'over',
      side: 'over',
      label: `Over ${line}`,
      description: `Más de ${line} carreras en el juego`,
      modelProb: overProb,
      marketProb: overImplied,
      trueMarketProb: trueOverImplied,
      marketOdds: overMarketOdds,
      consensus: poissonResult.confidence || 0.5,
      bankroll: 1000
    });

    const underBet = this._makeBet({
      type: 'total',
      subType: 'under',
      side: 'under',
      label: `Under ${line}`,
      description: `Menos de ${line} carreras en el juego`,
      modelProb: underProb,
      marketProb: underImplied,
      trueMarketProb: trueUnderImplied,
      marketOdds: underMarketOdds,
      consensus: poissonResult.confidence || 0.5,
      bankroll: 1000
    });

    return overBet.edge > underBet.edge ? overBet : underBet;
  },

  /* -------------------------------------------------------
     RUN LINE ANALYSIS  (-1.5 / +1.5)
     ------------------------------------------------------- */
  analyzeRunLine(poissonResult, compositeProb, marketOdds, gameInfo) {
    if (!poissonResult || !poissonResult.runLine) {
      return this._runLineFromComposite(compositeProb, marketOdds, gameInfo);
    }

    const rlProbs = poissonResult.runLine;
    
    // Determine the favorite based on the composite probability
    const homeIsFavorite = typeof compositeProb === 'number' ? compositeProb > 0.5 : (compositeProb.homeWinProb > 0.5);
    
    let homeRL, awayRL;
    let homeLabel, awayLabel;
    let homeDesc, awayDesc;

    const homeName = gameInfo ? gameInfo.homeTeam : 'Local';
    const awayName = gameInfo ? gameInfo.awayTeam : 'Visitante';

    if (homeIsFavorite) {
      // Home is favorite: Home -1.5, Away +1.5
      homeRL = rlProbs.homeMinus15;
      awayRL = rlProbs.awayPlus15;
      homeLabel = `Run Line ${homeName} -1.5`;
      homeDesc = 'El equipo local gana por 2+ carreras';
      awayLabel = `Run Line ${awayName} +1.5`;
      awayDesc = 'El equipo visitante pierde por 1 o gana';
    } else {
      // Away is favorite: Away -1.5, Home +1.5
      homeRL = rlProbs.homePlus15;
      awayRL = rlProbs.awayMinus15;
      homeLabel = `Run Line ${homeName} +1.5`;
      homeDesc = 'El equipo local pierde por 1 o gana';
      awayLabel = `Run Line ${awayName} -1.5`;
      awayDesc = 'El equipo visitante gana por 2+ carreras';
    }

    const homeRLOdds = marketOdds && marketOdds.homeRL ? marketOdds.homeRL : null;
    const awayRLOdds = marketOdds && marketOdds.awayRL ? marketOdds.awayRL : null;
    
    let trueHomeImplied = homeRLOdds ? this.americanToImplied(homeRLOdds) : (1 - homeRL);
    let trueAwayImplied = awayRLOdds ? this.americanToImplied(awayRLOdds) : homeRL;
    if (homeRLOdds && awayRLOdds) {
       const deVigged = this.deVig2Way(homeRLOdds, awayRLOdds);
       trueHomeImplied = deVigged.trueProb1;
       trueAwayImplied = deVigged.trueProb2;
    }

    const homeBet = this._makeBet({
      type: 'runline',
      subType: 'home_rl',
      side: 'home',
      label: homeLabel,
      description: homeDesc,
      modelProb: homeRL,
      marketProb: homeRLOdds ? this.americanToImplied(homeRLOdds) : (1 - homeRL),
      trueMarketProb: trueHomeImplied,
      marketOdds: homeRLOdds,
      consensus: poissonResult.confidence || 0.5,
      bankroll: 1000
    });

    const awayBet = this._makeBet({
      type: 'runline',
      subType: 'away_rl',
      side: 'away',
      label: awayLabel,
      description: awayDesc,
      modelProb: awayRL,
      marketProb: awayRLOdds ? this.americanToImplied(awayRLOdds) : homeRL,
      trueMarketProb: trueAwayImplied,
      marketOdds: awayRLOdds,
      consensus: poissonResult.confidence || 0.5,
      bankroll: 1000
    });

    return homeBet.edge > awayBet.edge ? homeBet : awayBet;
  },

  _runLineFromComposite(compositeProb, marketOdds, gameInfo) {
    const homeWin = typeof compositeProb === 'number' ? compositeProb : (compositeProb.homeWinProb || 0.5);
    const homeIsFavorite = homeWin > 0.5;
    
    // Approximation: Favorite -1.5 hits ~ 40% of the time they win
    let homeRL, awayRL;
    let homeLabel, awayLabel;
    let homeDesc, awayDesc;

    const homeName = gameInfo ? gameInfo.homeTeam : 'Local';
    const awayName = gameInfo ? gameInfo.awayTeam : 'Visitante';
    
    if (homeIsFavorite) {
      homeRL = homeWin * 0.58;
      awayRL = 1 - homeRL;
      homeLabel = `Run Line ${homeName} -1.5`;
      homeDesc = 'El equipo local gana por 2+ carreras';
      awayLabel = `Run Line ${awayName} +1.5`;
      awayDesc = 'El equipo visitante pierde por 1 o gana';
    } else {
      const awayWin = 1 - homeWin;
      awayRL = awayWin * 0.58;
      homeRL = 1 - awayRL;
      homeLabel = `Run Line ${homeName} +1.5`;
      homeDesc = 'El equipo local pierde por 1 o gana';
      awayLabel = `Run Line ${awayName} -1.5`;
      awayDesc = 'El equipo visitante gana por 2+ carreras';
    }

    const homeRLOdds = marketOdds && marketOdds.homeRL ? marketOdds.homeRL : null;
    const awayRLOdds = marketOdds && marketOdds.awayRL ? marketOdds.awayRL : null;

    const homeBet = this._makeBet({
      type: 'runline',
      subType: 'home_rl',
      side: 'home',
      label: homeLabel,
      description: homeDesc,
      modelProb: homeRL,
      marketProb: homeRLOdds ? this.americanToImplied(homeRLOdds) : (1 - homeRL),
      marketOdds: homeRLOdds,
      consensus: 0.4,
      bankroll: 1000
    });

    const awayBet = this._makeBet({
      type: 'runline',
      subType: 'away_rl',
      side: 'away',
      label: awayLabel,
      description: awayDesc,
      modelProb: awayRL,
      marketProb: awayRLOdds ? this.americanToImplied(awayRLOdds) : homeRL,
      marketOdds: awayRLOdds,
      consensus: 0.4,
      bankroll: 1000
    });

    return homeBet.edge > awayBet.edge ? homeBet : awayBet;
  },

  /* -------------------------------------------------------
     FIRST 5 INNINGS ANALYSIS
     ------------------------------------------------------- */
  analyzeFirst5(compositeProb, poissonResult) {
    const homeWin = typeof compositeProb === 'number' ? compositeProb : (compositeProb.homeWinProb || 0.5);
    const consensus = (typeof compositeProb === 'object' ? compositeProb.confidence : 0.5) || 0.5;

    const f5Factor = 0.92;
    const homeF5 = 0.5 + (homeWin - 0.5) * f5Factor;
    const awayF5 = 1 - homeF5;

    const f5HomeBet = this._makeBet({
      type: 'first5',
      subType: 'f5_ml',
      side: 'home',
      label: 'F5 Moneyline Local',
      description: 'Local gana las primeras 5 entradas',
      modelProb: homeF5,
      marketProb: 1 - homeF5,
      marketOdds: null,
      consensus: consensus * 0.9,
      bankroll: 1000
    });

    const f5AwayBet = this._makeBet({
      type: 'first5',
      subType: 'f5_ml',
      side: 'away',
      label: 'F5 Moneyline Visitante',
      description: 'Visitante gana las primeras 5 entradas',
      modelProb: awayF5,
      marketProb: 1 - awayF5,
      marketOdds: null,
      consensus: consensus * 0.9,
      bankroll: 1000
    });

    const bets = [f5HomeBet.edge > f5AwayBet.edge ? f5HomeBet : f5AwayBet];

    if (poissonResult) {
      const homeLambda5 = (poissonResult.lambdaHome || 4.5) * (5 / 9);
      const awayLambda5 = (poissonResult.lambdaAway || 4.5) * (5 / 9);
      const totalLambda5 = homeLambda5 + awayLambda5;

      const f5Lines = [4.5, 5.5];
      for (const line of f5Lines) {
        const overProb = this._poissonOverProb(totalLambda5, line);
        const underProb = 1 - overProb;

        const overBet = this._makeBet({
          type: 'first5',
          subType: 'f5_total',
          side: 'over',
          line: line,
          label: `F5 Over ${line}`,
          description: `Más de ${line} carreras en las primeras 5 entradas`,
          modelProb: overProb,
          marketProb: 0.5,
          marketOdds: null,
          consensus: 0.45,
          bankroll: 1000
        });

        const underBet = this._makeBet({
          type: 'first5',
          subType: 'f5_total',
          side: 'under',
          line: line,
          label: `F5 Under ${line}`,
          description: `Menos de ${line} carreras en las primeras 5 entradas`,
          modelProb: underProb,
          marketProb: 0.5,
          marketOdds: null,
          consensus: 0.45,
          bankroll: 1000
        });

        bets.push(overBet.edge > underBet.edge ? overBet : underBet);
      }
    }

    return bets;
  },

  /* -------------------------------------------------------
     NRFI / YRFI  (No Run First Inning)
     ------------------------------------------------------- */
  analyzeNRFI(poissonResult, homePitcherStats, awayPitcherStats) {
    let homeFirstInningRate = 0.27;
    let awayFirstInningRate = 0.27;

    if (homePitcherStats) {
      const era = homePitcherStats.era || homePitcherStats.ERA || 4.0;
      homeFirstInningRate = Math.min(0.6, Math.max(0.1, era / 15));
    }
    if (awayPitcherStats) {
      const era = awayPitcherStats.era || awayPitcherStats.ERA || 4.0;
      awayFirstInningRate = Math.min(0.6, Math.max(0.1, era / 15));
    }

    if (poissonResult) {
      const homeInningLambda = (poissonResult.lambdaHome || 4.5) / 9;
      const awayInningLambda = (poissonResult.lambdaAway || 4.5) / 9;
      const poissonNoRunHome = Math.exp(-homeInningLambda);
      const poissonNoRunAway = Math.exp(-awayInningLambda);
      homeFirstInningRate = 1 - (poissonNoRunHome * 0.5 + (1 - homeFirstInningRate) * 0.5);
      awayFirstInningRate = 1 - (poissonNoRunAway * 0.5 + (1 - awayFirstInningRate) * 0.5);
    }

    const nrfiProb = (1 - homeFirstInningRate) * (1 - awayFirstInningRate);
    const yrfiProb = 1 - nrfiProb;

    const nrfiBet = this._makeBet({
      type: 'nrfi',
      subType: 'nrfi',
      side: 'nrfi',
      label: 'NRFI',
      description: 'No hay carreras en la primera entrada',
      modelProb: nrfiProb,
      marketProb: 0.5,
      marketOdds: null,
      consensus: 0.45,
      bankroll: 1000
    });

    const yrfiBet = this._makeBet({
      type: 'nrfi',
      subType: 'yrfi',
      side: 'yrfi',
      label: 'YRFI',
      description: 'Sí hay carreras en la primera entrada',
      modelProb: yrfiProb,
      marketProb: 0.5,
      marketOdds: null,
      consensus: 0.45,
      bankroll: 1000
    });

    return nrfiBet.edge > yrfiBet.edge ? nrfiBet : yrfiBet;
  },

  /* -------------------------------------------------------
     FIRST INNING OVER / UNDER
     ------------------------------------------------------- */
  analyzeFirstInningOU(poissonResult) {
    if (!poissonResult) return null;

    const homeLambda1 = (poissonResult.lambdaHome || 4.5) / 9;
    const awayLambda1 = (poissonResult.lambdaAway || 4.5) / 9;
    const totalLambda1 = homeLambda1 + awayLambda1;

    // Under 2.5 = P(0) + P(1) + P(2)
    const p0 = Math.exp(-totalLambda1);
    const p1 = p0 * totalLambda1;
    const p2 = p0 * (totalLambda1 * totalLambda1) / 2;
    const underProb = p0 + p1 + p2;

    const overBet = this._makeBet({
      type: 'first_inning_ou',
      subType: 'fi_over',
      side: 'over',
      line: 2.5,
      label: 'Over 2.5 1ra Entrada',
      description: 'Al menos 3 carreras en la primera entrada',
      modelProb: 1 - underProb,
      marketProb: 0.5,
      marketOdds: null,
      consensus: 0.4,
      bankroll: 1000
    });

    const underBet = this._makeBet({
      type: 'first_inning_ou',
      subType: 'fi_under',
      side: 'under',
      line: 2.5,
      label: 'Under 2.5 1ra Entrada',
      description: 'Menos de 2.5 carreras en la primera entrada',
      modelProb: underProb,
      marketProb: 0.5,
      marketOdds: null,
      consensus: 0.4,
      bankroll: 1000
    });

    return overBet.edge > underBet.edge ? overBet : underBet;
  },

  /* -------------------------------------------------------
     GENERATE ALL BETS FOR A GAME
     ------------------------------------------------------- */
  generateAllBets(compositeResult, poissonResult, marketOdds, gameInfo) {
    const allBets = [];
    const mOdds = marketOdds || {};

    try {
      const ml = this.analyzeMoneyline(compositeResult, {
        home: mOdds.home,
        away: mOdds.away
      });
      if (ml) {
        ml.gameInfo = gameInfo;
        allBets.push(ml);
      }
    } catch (e) { /* silently continue */ }

    try {
      const postedLine = mOdds.totalLine || (poissonResult ? poissonResult.expectedTotal : 9);
      const roundedLine = postedLine ? (Math.round(postedLine * 2) / 2) : 8.5;

      const mainOU = this.analyzeOverUnder(poissonResult, roundedLine, {
        over: mOdds.over,
        under: mOdds.under
      });
      if (mainOU) {
        mainOU.gameInfo = gameInfo;
        allBets.push(mainOU);
      }

      const altLines = [6.5, 7.5, 8.5, 9.5, 10.5].filter(l => Math.abs(l - roundedLine) > 0.25);
      for (const altLine of altLines) {
        try {
          const altOU = this.analyzeOverUnder(poissonResult, altLine, {});
          if (altOU && altOU.recommended) {
            altOU.label = `Alt ${altOU.side === 'over' ? 'Over' : 'Under'} ${altLine}`;
            altOU.subType = 'alt_total';
            altOU.gameInfo = gameInfo;
            allBets.push(altOU);
          }
        } catch (e) { /* skip alt line */ }
      }
    } catch (e) { /* silently continue */ }

    try {
      const rl = this.analyzeRunLine(poissonResult, compositeResult, {
        homeRL: mOdds.homeRL,
        awayRL: mOdds.awayRL
      }, gameInfo);
      if (rl) {
        rl.gameInfo = gameInfo;
        allBets.push(rl);
      }
    } catch (e) { /* silently continue */ }

    try {
      const f5Bets = this.analyzeFirst5(compositeResult, poissonResult);
      if (f5Bets && f5Bets.length) {
        for (const b of f5Bets) {
          b.gameInfo = gameInfo;
          allBets.push(b);
        }
      }
    } catch (e) { /* silently continue */ }

    try {
      const fiOU = this.analyzeFirstInningOU(poissonResult);
      if (fiOU) {
        fiOU.gameInfo = gameInfo;
        allBets.push(fiOU);
      }
    } catch (e) { /* silently continue */ }

    allBets.sort((a, b) => b.edge - a.edge);
    return allBets;
  },

  /* -------------------------------------------------------
     TOP PICKS (across all games)
     ------------------------------------------------------- */
  getTopPicks(allGamesAnalysis, maxPicks) {
    maxPicks = maxPicks || 5;
    const allBets = [];

    for (const gamePk in allGamesAnalysis) {
      const analysis = allGamesAnalysis[gamePk];
      if (!analysis || !analysis.bets) continue;

      for (const bet of analysis.bets) {
        if (bet.recommended) {
          allBets.push({
            ...bet,
            gamePk,
            homeTeam: analysis.gameInfo ? analysis.gameInfo.homeTeam : 'Home',
            awayTeam: analysis.gameInfo ? analysis.gameInfo.awayTeam : 'Away',
            homeAbbr: analysis.gameInfo ? analysis.gameInfo.homeAbbr : 'HOM',
            awayAbbr: analysis.gameInfo ? analysis.gameInfo.awayAbbr : 'AWY',
            homePitcher: analysis.gameInfo && analysis.gameInfo.homePitcher ? analysis.gameInfo.homePitcher.name : 'TBD',
            awayPitcher: analysis.gameInfo && analysis.gameInfo.awayPitcher ? analysis.gameInfo.awayPitcher.name : 'TBD',
            homeForm: (analysis.homeRecent && analysis.homeRecent.length > 0) ? 
              `${analysis.homeRecent.slice(0,10).filter(g=>g.isWinner||g.result==='W').length}-${analysis.homeRecent.slice(0,10).filter(g=>!g.isWinner&&g.result!=='W').length}` : 'N/A',
            awayForm: (analysis.awayRecent && analysis.awayRecent.length > 0) ? 
              `${analysis.awayRecent.slice(0,10).filter(g=>g.isWinner||g.result==='W').length}-${analysis.awayRecent.slice(0,10).filter(g=>!g.isWinner&&g.result!=='W').length}` : 'N/A'
          });
        }
      }
    }

    allBets.sort((a, b) => {
      const aEdge = (a.edge === 'S/C' || !a.edge) ? 0 : a.edge;
      const bEdge = (b.edge === 'S/C' || !b.edge) ? 0 : b.edge;
      if (aEdge === 0 && bEdge === 0) {
        return b.modelProb - a.modelProb;
      }
      const scoreA = aEdge * (a.confidence || 0.5) * a.stars;
      const scoreB = bEdge * (b.confidence || 0.5) * b.stars;
      return scoreB - scoreA;
    });

    const topPicks = allBets.slice(0, maxPicks);

    // Simultaneous Kelly Adjustment
    // Cap total exposure at 25% of bankroll for these top picks
    const totalKelly = topPicks.reduce((sum, bet) => sum + (bet.kellyFraction || 0), 0);
    if (totalKelly > 0.25) {
      const scaleFactor = 0.25 / totalKelly;
      topPicks.forEach(bet => {
        if (bet.kellyFraction) {
          bet.kellyFraction = parseFloat((bet.kellyFraction * scaleFactor).toFixed(4));
        }
      });
    }

    return topPicks;
  },

  /* -------------------------------------------------------
     PARLAY BUILDER (Combinadas)
     ------------------------------------------------------- */
  generateSafeParlays(allGamesAnalysis, maxParlays = 10) {
    const allBets = [];

    // 1. Gather all bets
    for (const gamePk in allGamesAnalysis) {
      const analysis = allGamesAnalysis[gamePk];
      if (!analysis || !analysis.bets) continue;

      for (const bet of analysis.bets) {
        allBets.push({
          ...bet,
          gamePk,
          homeTeam: analysis.gameInfo ? analysis.gameInfo.homeTeam : 'Home',
          awayTeam: analysis.gameInfo ? analysis.gameInfo.awayTeam : 'Away',
          homeAbbr: analysis.gameInfo ? analysis.gameInfo.homeAbbr : 'HOM',
            awayAbbr: analysis.gameInfo ? analysis.gameInfo.awayAbbr : 'AWY',
            homePitcher: analysis.gameInfo && analysis.gameInfo.homePitcher ? analysis.gameInfo.homePitcher.name : 'TBD',
            awayPitcher: analysis.gameInfo && analysis.gameInfo.awayPitcher ? analysis.gameInfo.awayPitcher.name : 'TBD',
            homeForm: (analysis.homeRecent && analysis.homeRecent.length > 0) ? 
              `${analysis.homeRecent.slice(0,10).filter(g=>g.isWinner||g.result==='W').length}-${analysis.homeRecent.slice(0,10).filter(g=>!g.isWinner&&g.result!=='W').length}` : 'N/A',
            awayForm: (analysis.awayRecent && analysis.awayRecent.length > 0) ? 
              `${analysis.awayRecent.slice(0,10).filter(g=>g.isWinner||g.result==='W').length}-${analysis.awayRecent.slice(0,10).filter(g=>!g.isWinner&&g.result!=='W').length}` : 'N/A'
          });
      }
    }

    const parlays = [];

    // Helper to add parlay if valid
    const addParlay = (legs, label, theme) => {
      if (!legs || legs.length < 2) return;
      // Ensure unique games
      const games = new Set(legs.map(l => l.gamePk));
      if (games.size !== legs.length) return;
      
      parlays.push(this._createParlay(legs, label, theme));
    };

    // --- THEME 1: El Seguro (Banker) ---
    // Top 2 highest probability bets overall (> 65%), EXCLUDING First Inning (restricted)
    const safestBets = allBets.filter(b => b.modelProb > 0.65 && b.type !== 'first_inning_ou').sort((a, b) => b.modelProb - a.modelProb);
    if (safestBets.length >= 2) {
      addParlay([safestBets[0], safestBets[1]], 'Parlay más "Seguro"', "banker");
    }

    // THEME 2: Removed (Cannot do pure First Inning cross-game parlays)

    // --- THEME 3: Mix de Valor (Edge Parlay) ---
    // Highest edge bets (edge > 0.05) excluding first inning
    const edgeBets = allBets.filter(b => typeof b.edge === 'number' && b.edge > 0.05 && b.type !== 'first_inning_ou').sort((a, b) => b.edge - a.edge);
    if (edgeBets.length >= 3) {
      addParlay([edgeBets[0], edgeBets[1], edgeBets[2]], "Mix de Valor", "edge");
    } else if (edgeBets.length === 2) {
      addParlay([edgeBets[0], edgeBets[1]], "Mix de Valor", "edge");
    }

    // --- THEME 4: Favoritos Pesados (Chalk) ---
    // Moneyline favorites > 60%
    const chalkBets = allBets.filter(b => b.type === 'moneyline' && b.modelProb > 0.60).sort((a, b) => b.modelProb - a.modelProb);
    if (chalkBets.length >= 3) {
      addParlay([chalkBets[0], chalkBets[1], chalkBets[2]], "Favoritos Pesados", "chalk");
    }

    // --- THEME 5: Totales (Over/Under) ---
    // Best totals bets
    const totalBets = allBets.filter(b => b.type === 'total').sort((a, b) => b.modelProb - a.modelProb);
    if (totalBets.length >= 2) {
      addParlay([totalBets[0], totalBets[1]], "Doble de Totales", "totals");
    }

    // --- THEME: Same Game Parlays (SGP) ---
    const betsByGame = {};
    for (const bet of allBets) {
      if (!betsByGame[bet.gamePk]) betsByGame[bet.gamePk] = [];
      betsByGame[bet.gamePk].push(bet);
    }

    for (const gamePk in betsByGame) {
      const gameBets = betsByGame[gamePk];
      const fiUnder = gameBets.find(b => b.type === 'first_inning_ou' && b.side === 'under');
      
      if (!fiUnder) continue; // Requires NRFI to anchor the SGP

      // 1. SGP: NRFI + Safest Over
      const overs = gameBets.filter(b => (b.type === 'total' || b.subType === 'alt_total') && b.side === 'over');
      overs.sort((a, b) => b.modelProb - a.modelProb);
      const safestOver = overs[0];

      if (safestOver && fiUnder.modelProb > 0.55 && safestOver.modelProb > 0.55) {
        // We push directly to parlays array to bypass the "unique games" check in addParlay
        parlays.push(this._createParlay(
          [fiUnder, safestOver], 
          `SGP: ${fiUnder.awayAbbr} @ ${fiUnder.homeAbbr} (NRFI + Over)`, 
          'sgp'
        ));
      }

      // 2. SGP: NRFI + Run Line Favorite
      const runlines = gameBets.filter(b => b.type === 'runline' && b.label.includes('-1.5'));
      runlines.sort((a, b) => b.modelProb - a.modelProb);
      const safestRL = runlines[0];

      if (safestRL && fiUnder.modelProb > 0.55 && safestRL.modelProb > 0.50) {
        parlays.push(this._createParlay(
          [fiUnder, safestRL], 
          `SGP: ${fiUnder.awayAbbr} @ ${fiUnder.homeAbbr} (NRFI + RL -1.5)`, 
          'sgp'
        ));
      }
    }

    // Fallback: Add standard safe parlays if we need more to reach maxParlays
    // Exclude restricted bets like first inning
    const standardSafe = allBets.filter(b => b.recommended && b.modelProb > 0.55 && b.type !== 'first_inning_ou').sort((a, b) => b.modelProb - a.modelProb);
    let i = 0;
    while (parlays.length < maxParlays && i < standardSafe.length - 1) {
      for (let j = i + 1; j < standardSafe.length; j++) {
        if (standardSafe[i].gamePk !== standardSafe[j].gamePk) {
          addParlay([standardSafe[i], standardSafe[j]], "Parlay VIP", "standard");
          break; // move to next i
        }
      }
      i++;
    }

    // Filter duplicates and return
    const uniqueParlays = [];
    const usedSignatures = new Set();
    
    for (const p of parlays) {
      // Signature based on sorted games and labels
      const sig = p.legs.map(l => l.gamePk + l.label).sort().join('|');
      if (usedSignatures.has(sig)) continue;
      
      uniqueParlays.push(p);
      usedSignatures.add(sig);
      if (uniqueParlays.length >= maxParlays) break;
    }

    return uniqueParlays;
  },

  _createParlay(legs, label, theme) {
    let combinedDecimal = 1.0;
    let combinedProb = 1.0;
    
    for (const leg of legs) {
      combinedDecimal *= leg.decimalOdds;
      combinedProb *= leg.modelProb;
    }
    
    const combinedAmerican = this.decimalToAmerican(combinedDecimal);
    
    return {
      type: 'parlay',
      theme: theme || 'standard',
      legs: legs,
      modelProb: combinedProb,
      decimalOdds: combinedDecimal,
      odds: combinedAmerican,
      label: label || `Parlay VIP de ${legs.length} Selecciones`,
      ev: (combinedProb * (combinedDecimal - 1)) - (1 - combinedProb)
    };
  },

  decimalToAmerican(dec) {
    if (dec >= 2.0) return Math.round((dec - 1) * 100);
    return Math.round(-100 / (dec - 1));
  },

  /* -------------------------------------------------------
     POISSON HELPER
     ------------------------------------------------------- */
  _poissonPmf(lambda, k) {
    if (lambda <= 0) return k === 0 ? 1 : 0;
    if (k < 0) return 0;
    let logP = -lambda + k * Math.log(lambda);
    for (let i = 2; i <= k; i++) logP -= Math.log(i);
    return Math.exp(logP);
  },

  _poissonOverProb(totalLambda, line) {
    let underOrPush = 0;
    const maxK = Math.floor(line);
    for (let k = 0; k <= maxK; k++) {
      underOrPush += this._poissonPmf(totalLambda, k);
    }
    if (line === Math.floor(line)) {
      // Push prob is not added to underOrPush to avoid inflating win probability
      // Push is a refund, neither win nor loss. 
      // Win Prob is strictly P(X > line) for over, P(X < line) for under.
      // So we don't subtract anything from underOrPush here.
    }
    return 1 - underOrPush;
  },
};
