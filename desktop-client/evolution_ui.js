// evolution_ui.js - Evolution, Moves & Monte Carlo Decision Maker UI (Extracted from app.js)

function renderEvolutionChoicesGrid() {
  return '';
}

function handleEvolveMoveSelection(card) {
  let pName = (card.poketoevolve || card.targetPokemon || card.fullName || '').trim();
  const isInvalidModalName = !pName || /^(pokemon|evolving\s*pokemon|close\s*evolve|evolve|close|cancel|submit)$/i.test(pName);
  if (isInvalidModalName && selectedEvoPoke) {
    pName = (selectedEvoPoke.bestBranch && (selectedEvoPoke.bestBranch.fullName || selectedEvoPoke.bestBranch.name)) || selectedEvoPoke.name || '';
  } else if (!card.isChangeAttackPage && selectedEvoPoke && selectedEvoPoke.name && pName.toLowerCase() === selectedEvoPoke.name.toLowerCase() && selectedEvoPoke.bestBranch) {
    pName = selectedEvoPoke.bestBranch.fullName || selectedEvoPoke.bestBranch.name || pName;
  }
  if (!pName || /^(close\s*evolve|evolve|close|cancel|submit)$/i.test(pName)) {
    pName = (card.sourcePokemon && !/^(close\s*evolve|evolve|close|cancel|submit)$/i.test(card.sourcePokemon.trim()))
      ? card.sourcePokemon.trim()
      : 'Pokemon';
  }
  if ((!card.level || card.level === 50) && selectedEvoPoke && selectedEvoPoke.level) {
    card.level = selectedEvoPoke.level;
  }
  const availableMoves = Array.isArray(card.availableMoves) ? card.availableMoves : [];

  let matchedChangeBoxPoke = null;
  if (card.isChangeAttackPage) {
    const cPokeId = card.pokemonId ? String(card.pokemonId) : '';
    if (cPokeId && Array.isArray(currentCollection)) {
      matchedChangeBoxPoke = currentCollection.find(p => p && String(p.id) === cPokeId) || null;
    }
    if (!matchedChangeBoxPoke && cPokeId && typeof cachedBoxMovesList !== 'undefined' && Array.isArray(cachedBoxMovesList)) {
      matchedChangeBoxPoke = cachedBoxMovesList.find(p => p && String(p.id) === cPokeId) || null;
    }
    if (!matchedChangeBoxPoke && typeof selectedMovesPoke !== 'undefined' && selectedMovesPoke && (!cPokeId || String(selectedMovesPoke.id || '') === cPokeId)) {
      matchedChangeBoxPoke = selectedMovesPoke;
    }
    if (matchedChangeBoxPoke && matchedChangeBoxPoke.name) {
      pName = matchedChangeBoxPoke.name;
      if (matchedChangeBoxPoke.level) card.level = matchedChangeBoxPoke.level;
    }
  }

  let evalResult;
  if (card.isChangeAttackPage && evolutionEngine && typeof evolutionEngine.recommendOptimalMoves === 'function') {
    const targetObj = {
      name: pName,
      variant: (matchedChangeBoxPoke && matchedChangeBoxPoke.variant) || card.variant || '',
      types: (matchedChangeBoxPoke && matchedChangeBoxPoke.types && matchedChangeBoxPoke.types.length > 0)
        ? matchedChangeBoxPoke.types
        : (card.types || [])
    };
    const rec = evolutionEngine.recommendOptimalMoves(
      targetObj,
      card.currentChoices || [],
      currentCollection,
      { availableMoves }
    );
    const resolvedTypes = (rec.types && rec.types.length > 0) ? rec.types : (targetObj.types || []);
    const recMoves = (rec.optimalMoves || []).map(m => ({
      name: m.name,
      type: m.type,
      power: m.power,
      role: m.role,
      isStab: resolvedTypes.some(t => t.toLowerCase() === String(m.type || '').toLowerCase())
    }));
    const recNameSet = new Set(recMoves.map(m => m.name.toLowerCase()));
    const critiqueMap = new Map((rec.moveCritique || []).map(c => [String(c.move || '').toLowerCase(), c.flaw]));
    const dropMoves = (card.currentChoices || [])
      .filter(cName => cName && !recNameSet.has(String(cName).toLowerCase()))
      .map(cName => ({
        name: cName,
        reason: critiqueMap.get(String(cName).toLowerCase()) || 'replaced by stronger attack'
      }));
    evalResult = {
      recommendedMoves: recMoves,
      dropMoves,
      slotOrder: recMoves.map(m => m.name),
      types: resolvedTypes,
      currentChoices: card.currentChoices || [],
      evolutionChoices: [],
      duplicateChoices: [],
      moveCritique: rec.moveCritique || []
    };
  } else {
    evalResult = (evolutionEngine && evolutionEngine.evaluateEvolutionMoveSelection)
      ? evolutionEngine.evaluateEvolutionMoveSelection(pName, {
          currentMoves: card.currentChoices || [],
          evolutionMoves: card.evolutionChoices || []
        }, currentCollection)
      : { recommendedMoves: [], dropMoves: [], slotOrder: [], types: [] };
  }

  card.recommendedMoves = evalResult.recommendedMoves;
  card.dropMoves = evalResult.dropMoves;
  card.slotOrder = evalResult.slotOrder;
  if (evalResult.types && evalResult.types.length > 0) card.types = evalResult.types;

  if (selectedEvoPoke && selectedEvoPoke.bestBranch) {
    selectedEvoPoke.bestBranch.moveAnalysis = evalResult;
  }

  // 1. Update AI Assistant Header Badges
  if (aiBattleOpponentBadge) {
    aiBattleOpponentBadge.textContent = card.isChangeAttackPage ? `Change Moves: ${pName}` : `Evolve Moves: ${pName}`;
    aiBattleOpponentBadge.style.color = '#388bfd';
  }
  if (aiStatusChip) {
    aiStatusChip.textContent = card.isChangeAttackPage ? 'Optimal Relearner Moves' : 'Move Advisor Active';
    aiStatusChip.style.color = '#10b981';
  }

  // 2. Render Tactical Briefing Card
  if (aiTacticalBriefing) {
    const renderMoveItem = (mName) => {
      const isDup = (evalResult.duplicateChoices || []).some(d => d.toLowerCase() === mName.toLowerCase());
      const isRecommended = (evalResult.recommendedMoves || []).some(m => m.name.toLowerCase() === mName.toLowerCase());
      const dupBadge = isDup ? ' <span style="color: #d29922; font-weight: 700; font-size: 7.5px;">[DUP]</span>' : '';
      const checkIcon = isRecommended ? ' <span style="color: #10b981; font-weight: 700; font-size: 8px;">&#10003;</span>' : '';
      return `<div style="font-size: 9px; color: ${isRecommended ? '#e0ecfa' : '#8eaad0'}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 1.5px 0;">&bull; ${escapeHtml(mName)}${checkIcon}${dupBadge}</div>`;
    };

    let choicesGridHtml = '';
    const curList = evalResult.currentChoices || card.currentChoices || [];
    const evoList = evalResult.evolutionChoices || card.evolutionChoices || [];
    if (curList.length > 0 || evoList.length > 0) {
      choicesGridHtml = `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 4px 0; background: #070e1a; border: 1px solid #1a283e; border-radius: 4px; padding: 4px 6px;">
          <div>
            <div style="font-size: 8px; font-weight: 700; color: #8eaad0; text-transform: uppercase; margin-bottom: 2px;">CURRENT (${curList.length})</div>
            ${curList.map(renderMoveItem).join('')}
          </div>
          <div>
            <div style="font-size: 8px; font-weight: 700; color: #388bfd; text-transform: uppercase; margin-bottom: 2px;">EVOLUTION (${evoList.length})</div>
            ${evoList.map(renderMoveItem).join('')}
          </div>
        </div>
        ${(evalResult.duplicateChoices && evalResult.duplicateChoices.length > 0) ? `<div style="font-size: 8.5px; color: #d29922; margin-bottom: 4px; font-weight: 600;">&#9888; Duplicate: ${escapeHtml(evalResult.duplicateChoices.join(', '))} (tick 1 checkbox in form)</div>` : ''}
      `;
    }

    let recListHtml = '';
    evalResult.recommendedMoves.forEach((m, idx) => {
      recListHtml += `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 2px 0; border-top: 1px solid #1a283e;">
          <div style="font-size: 10px; font-weight: 600; color: #e0ecfa;">
            <span style="color: #388bfd; font-weight: 700; margin-right: 4px;">[Slot ${idx + 1}]</span>
            ${escapeHtml(m.name)}
            <span style="font-size: 9px; color: #8eaad0; margin-left: 3px;">(${escapeHtml(m.type)}) [${m.power} Pwr]</span>
          </div>
          <div>
            ${m.isStab ? '<span style="font-size: 8px; font-weight: 700; color: #10b981; padding: 1px 3px; background: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 2px;">STAB</span>' : ''}
          </div>
        </div>
      `;
    });

    let dropListHtml = '';
    if (evalResult.dropMoves && evalResult.dropMoves.length > 0) {
      dropListHtml = `
        <div style="font-size: 8.5px; font-weight: 700; color: #f87171; text-transform: uppercase; margin-top: 5px; margin-bottom: 2px;">ATTACKS TO DROP / UNCHECK</div>
        ${evalResult.dropMoves.map(d => `
          <div style="font-size: 9px; color: #f87171; padding: 1px 0;">
            <span style="font-weight: 700;">&times; Uncheck: ${escapeHtml(d.name)}</span>
            <span style="color: #8eaad0; font-size: 8px; margin-left: 4px;">(${escapeHtml(d.reason || 'weaker move')})</span>
          </div>
        `).join('')}
      `;
    }

    const typeStr = (card.types && card.types.length > 0) ? card.types.join('/') : 'Normal';
    const isInverseModalPoke = Boolean(teamEngine && typeof teamEngine.isNegativePokemon === 'function' && teamEngine.isNegativePokemon(matchedChangeBoxPoke || pName));
    const modeTag = isInverseModalPoke ? ' &bull; <span style="color: #a371f7; font-weight: 700;">Inverse</span>' : '';

    if (card.isChangeAttackPage) {
      let equippedChangeHtml = '';
      (card.currentChoices || []).forEach((mName, idx) => {
        const res = teamEngine.resolveMove(mName);
        const isStab = (card.types || []).some(t => t.toLowerCase() === (res.type || '').toLowerCase());
        const flawObj = (evalResult.moveCritique || []).find(c => c.move.toLowerCase() === String(mName).toLowerCase());
        const pwr = res.power || 0;
        const badge = flawObj
          ? '<span style="font-size: 8px; font-weight: 700; color: #f87171; padding: 1px 3px; background: rgba(248,81,73,0.15); border: 1px solid rgba(248,81,73,0.3); border-radius: 2px;">FLAW</span>'
          : (isStab ? '<span style="font-size: 8px; font-weight: 700; color: #10b981; padding: 1px 3px; background: rgba(16,185,129,0.15); border: 1px solid rgba(16,185,129,0.3); border-radius: 2px;">STAB</span>' : '');
        equippedChangeHtml += `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 2px 0; border-top: 1px solid #1a283e; font-size: 9.5px;">
            <div style="color: ${flawObj ? '#ff7b72' : '#e0ecfa'}; font-weight: 600;">
              <span style="color: #8eaad0; margin-right: 3px;">[Slot ${idx + 1}]</span>
              ${escapeHtml(mName)}
              <span style="font-size: 8.5px; color: #8eaad0; margin-left: 2px;">(${escapeHtml(res.type || 'Normal')} ${pwr} Pwr)</span>
            </div>
            <div>${badge}</div>
          </div>
        `;
      });

      aiTacticalBriefing.innerHTML = `
        <div style="background: #0e1b30; border: 1px solid #1a283e; border-radius: 4px; padding: 6px 8px; box-shadow: none !important;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
            <span style="font-size: 11px; font-weight: 700; color: #e0ecfa;">${escapeHtml(pName)}</span>
            <span style="font-size: 9.5px; color: #8eaad0;">Lv ${card.level || 100} &bull; <span style="color: #388bfd; font-weight: 600;">${escapeHtml(typeStr)}</span>${modeTag}</span>
          </div>
          ${equippedChangeHtml ? `<div style="font-size: 8.5px; font-weight: 700; color: #566e96; text-transform: uppercase; margin-bottom: 2px;">CURRENT EQUIPPED MOVES</div>${equippedChangeHtml}` : ''}
          <div style="font-size: 8.5px; font-weight: 700; color: #566e96; text-transform: uppercase; margin-top: ${equippedChangeHtml ? '5px' : '2px'}; margin-bottom: 2px;">RECOMMENDED 4 ATTACKS</div>
          ${recListHtml}
        </div>
      `;
    } else {
      aiTacticalBriefing.innerHTML = `
        <div style="background: #0e1b30; border: 1px solid #1a283e; border-radius: 4px; padding: 6px 8px; box-shadow: none !important;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
            <span style="font-size: 11px; font-weight: 700; color: #e0ecfa;">${escapeHtml(pName)}</span>
            <span style="font-size: 9.5px; color: #8eaad0;">Lv ${card.level || 50} &bull; <span style="color: #388bfd; font-weight: 600;">${escapeHtml(typeStr)}</span>${modeTag}</span>
          </div>
          ${choicesGridHtml}
          <div style="font-size: 8.5px; font-weight: 700; color: #566e96; text-transform: uppercase; margin-top: 4px; margin-bottom: 2px;">RECOMMENDED 4 ATTACKS (SLOTS 1-4)</div>
          ${recListHtml}
          ${dropListHtml}
        </div>
      `;
    }
  }

  // 3. Render Instant Action Buttons
  if (typeof syncEvoAutoToggleUI === 'function') {
    syncEvoAutoToggleUI();
  }
  if (aiInstantActionSlot) {
    aiInstantActionSlot.innerHTML = '';

    const autoPickBtn = document.createElement('button');
    autoPickBtn.type = 'button';
    autoPickBtn.id = 'aiAutoSelectMovesBtn';
    autoPickBtn.className = 'btn btn-accent';
    autoPickBtn.style.cssText = 'width: 100%; height: 26px; font-size: 10.5px; font-weight: 700; justify-content: center; gap: 6px; box-shadow: none !important;';

    if (card.isChangeAttackPage) {
      autoPickBtn.innerHTML = '&#9876; Auto-Select Best 4 Moves in Game';
      autoPickBtn.addEventListener('click', () => {
        if (delugeView && typeof delugeView.send === 'function') {
          delugeView.send('apply-recommended-moves', {
            recommendedMoves: evalResult.recommendedMoves.map(m => m.name),
            dropMoves: evalResult.dropMoves.map(m => m.name),
            slot1: evalResult.slotOrder[0],
            isChangeAttackPage: true
          });
          updateStatus('Optimal moves applied to DelugeRPG form!', '#238636');
        }
      });
      aiInstantActionSlot.appendChild(autoPickBtn);
    } else {
      const pVarMatch = pName.match(/^(Normal|Shiny|Metallic|Ghostly|Ghost|Dark|Shadow|Mirage|Retro|Chrome|Negative)\s+/i);
      const normPVar = pVarMatch
        ? (pVarMatch[1].toLowerCase() === 'ghost' ? 'Ghostly' : (pVarMatch[1].charAt(0).toUpperCase() + pVarMatch[1].slice(1).toLowerCase()))
        : 'Normal';
      const sourceNameCheck = String(card.sourcePokemon || (selectedEvoPoke && selectedEvoPoke.name) || '').trim();
      const step2Own = (typeof evaluateModalOptionOwnership === 'function')
        ? evaluateModalOptionOwnership({ fullName: pName }, normPVar)
        : { isTargetOwned: false, requiresGmaxChallenge: false };
      const ownedId = (step2Own.own && step2Own.own.bestPoke && step2Own.own.bestPoke.id) ? String(step2Own.own.bestPoke.id) : '';
      const ownedByDifferentId = Boolean(card.pokemonId && ownedId && ownedId !== String(card.pokemonId));
      const isStep2Duplicate = Boolean(
        pName && pName !== 'Pokemon' && pName !== 'Evolving Pokemon' &&
        (ownedByDifferentId || !sourceNameCheck || !isSameEvoBranchTarget(pName, sourceNameCheck)) &&
        (step2Own.isTargetOwned || step2Own.requiresGmaxChallenge)
      );
      if (isStep2Duplicate) {
        if (aiBattleOpponentBadge) {
          aiBattleOpponentBadge.textContent = `Already Owned: ${pName}`;
          aiBattleOpponentBadge.style.color = '#f87171';
        }
        if (aiStatusChip) {
          aiStatusChip.textContent = 'Duplicate Blocked';
          aiStatusChip.style.color = '#f87171';
        }
        autoPickBtn.className = 'btn';
        autoPickBtn.disabled = true;
        autoPickBtn.style.borderColor = '#f87171';
        autoPickBtn.style.color = '#f87171';
        autoPickBtn.style.background = '#2a1215';
        autoPickBtn.innerHTML = `&#9888; Duplicate Blocked: ${escapeHtml(pName)} Already Owned`;
        aiInstantActionSlot.appendChild(autoPickBtn);
        if (typeof activeAutoEvolveCycle !== 'undefined' && activeAutoEvolveCycle && activeAutoEvolveCycle.active) {
          activeAutoEvolveCycle.awaitingPostConfirm = false;
          activeAutoEvolveCycle.pendingTransition = null;
          if (typeof advanceAutoEvolveToNextBoxPokemon === 'function') {
            advanceAutoEvolveToNextBoxPokemon({
              excludeId: card.pokemonId || (selectedEvoPoke && selectedEvoPoke.id) || activeAutoEvolveCycle.pokemonId,
              excludeName: sourceNameCheck || pName,
              closeModalFirst: true,
              dismissBlockedOnQueueEnd: true,
              statusPrefix: `Auto-Evolve: Blocked duplicate ${pName}, next`,
              buttonEl: autoPickBtn
            });
          }
        }
        return;
      }

      const defaultBtnHtml = '&#9876; Apply Best 4 Moves & Confirm Evolve';
      const recNames = (evalResult.recommendedMoves || []).map(m => m.name);
      const dropNamesPayload = (evalResult.dropMoves || []).map(m => m.name);
      const slot1Name = evalResult.slotOrder ? evalResult.slotOrder[0] : null;
      autoPickBtn.innerHTML = defaultBtnHtml;
      autoPickBtn.addEventListener('click', () => {
        if (delugeView && typeof delugeView.send === 'function') {
          if (typeof startAutoEvolveCycle === 'function' && (!activeAutoEvolveCycle || !activeAutoEvolveCycle.active)) {
            startAutoEvolveCycle({
              pokemonId: (selectedEvoPoke && selectedEvoPoke.id) || null,
              name: pName,
              targetBranch: pName,
              level: card.level || 100
            });
          }
          if (typeof activeAutoEvolveCycle !== 'undefined' && activeAutoEvolveCycle && activeAutoEvolveCycle.active) {
            activeAutoEvolveCycle.awaitingPostConfirm = true;
            activeAutoEvolveCycle.postConfirmProbeSent = false;
            activeAutoEvolveCycle.expectedEvolvedName = pName;
            activeAutoEvolveCycle.targetBranch = pName;
            if (typeof armAutoEvolveWatchdog === 'function') armAutoEvolveWatchdog(6800);
          }
          autoPickBtn.innerHTML = '&#9203; Applying Moves & Evolving...';
          autoPickBtn.disabled = true;
          delugeView.send('apply-recommended-moves-and-submit', {
            recommendedMoves: recNames,
            dropMoves: dropNamesPayload,
            slot1: slot1Name,
            targetPokemon: pName
          });
          updateStatus('Optimal moves applied & confirming evolve!', '#10b981');
          if (typeof setTimeout === 'function') {
            setTimeout(() => {
              if (autoPickBtn && autoPickBtn.isConnected && autoPickBtn.disabled) {
                autoPickBtn.disabled = false;
                autoPickBtn.innerHTML = defaultBtnHtml;
              }
            }, 3800);
          }
        }
      });
      aiInstantActionSlot.appendChild(autoPickBtn);

      if (typeof activeAutoEvolveCycle !== 'undefined' && activeAutoEvolveCycle && activeAutoEvolveCycle.active) {
        const autoMatches = (typeof matchesAutoEvolveCyclePokemon === 'function') &&
          (matchesAutoEvolveCyclePokemon(pName, selectedEvoPoke && selectedEvoPoke.id) || matchesAutoEvolveCyclePokemon(card.sourcePokemon, null));
        if (typeof isEvoAutoEnabled === 'function' && !isEvoAutoEnabled()) {
          if (typeof stopAutoEvolveCycle === 'function') stopAutoEvolveCycle('Auto disabled');
        } else if (!autoMatches) {
          if (typeof stopAutoEvolveCycle === 'function') stopAutoEvolveCycle('Different Pokemon move modal');
        } else if (typeof scheduleAutoEvolveStep === 'function') {
          activeAutoEvolveCycle.pendingTransition = null;
          activeAutoEvolveCycle.expectedEvolvedName = pName;
          activeAutoEvolveCycle.targetBranch = pName;
          const stepSig = `moves:${pName}:${recNames.join(',')}`;
          const delayMs = 600 + Math.floor(Math.random() * 350);
          scheduleAutoEvolveStep(stepSig, delayMs, () => {
            if (!delugeView || typeof delugeView.send !== 'function') return;
            activeAutoEvolveCycle.awaitingPostConfirm = true;
            activeAutoEvolveCycle.postConfirmProbeSent = false;
            if (typeof armAutoEvolveWatchdog === 'function') armAutoEvolveWatchdog(6800);
            autoPickBtn.innerHTML = '&#9203; Auto-Applying Moves &amp; Evolving...';
            autoPickBtn.disabled = true;
            delugeView.send('apply-recommended-moves-and-submit', {
              recommendedMoves: recNames,
              dropMoves: dropNamesPayload,
              slot1: slot1Name,
              targetPokemon: pName
            });
            if (typeof updateStatus === 'function') {
              updateStatus(`Auto-Evolve: Applying optimal moves for ${pName}...`, '#10b981');
            }
            if (typeof setTimeout === 'function') {
              setTimeout(() => {
                if (autoPickBtn && autoPickBtn.isConnected && autoPickBtn.disabled) {
                  autoPickBtn.disabled = false;
                  autoPickBtn.innerHTML = defaultBtnHtml;
                }
              }, 4200);
            }
          });
        }
      }
    }
  }

  // 4. Post to AI Chat Stream only ONCE per unique evolve modal signature
  const evolveSig = `${pName}:${(evalResult.recommendedMoves || []).map(m => m.name).join(',')}:${(evalResult.dropMoves || []).map(m => m.name).join(',')}`;
  if (lastAnnouncedEvolveSignature !== evolveSig) {
    lastAnnouncedEvolveSignature = evolveSig;
    const topNames = evalResult.recommendedMoves.map(m => m.name).join(', ');
    const dropNames = evalResult.dropMoves.map(m => m.name).join(', ');
    const dropReason = evalResult.dropMoves.length > 0 ? ` (drop ${evalResult.dropMoves.map(m => `${m.name}: ${m.reason}`).join('; ')})` : '';
    const msg = `Move Recommendation for ${pName}: Keep [${topNames}], and uncheck [${dropNames}]${dropReason}. Put ${evalResult.slotOrder[0] || 'primary attack'} in Slot 1.`;
    appendAiChatMessage('AI', msg);
  }
}

const disregardedEvoPokeIds = new Set();
const disregardedEvoPokeNames = new Set();
let _cachedDupeGroups = [];
let _selectedDupeGroupKey = '';
let _selectedDupePokeId = '';

let activeAutoEvolveCycle = null;
let autoEvolveStepTimer = null;
let autoEvolvePostConfirmTimer = null;
let autoEvolveWatchdogTimer = null;

function getEvoAutoCheckEl() {
  if (typeof evoAutoCheck !== 'undefined' && evoAutoCheck) return evoAutoCheck;
  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    return document.getElementById('evoAutoCheck');
  }
  return null;
}

function getEvoAutoLabelEl() {
  if (typeof evoAutoLabel !== 'undefined' && evoAutoLabel) return evoAutoLabel;
  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    return document.getElementById('evoAutoLabel');
  }
  return null;
}

function isEvoAutoEnabled() {
  if (typeof isUnlockChallengeActive !== 'undefined' && isUnlockChallengeActive) return false;
  if (typeof isCaptchaAlarmActive !== 'undefined' && isCaptchaAlarmActive) return false;
  const chk = getEvoAutoCheckEl();
  return Boolean(chk && chk.checked);
}

function syncEvoAutoToggleUI() {
  const lbl = getEvoAutoLabelEl();
  const chk = getEvoAutoCheckEl();
  const isModalActive = Boolean(typeof activeEvolveCardData !== 'undefined' && activeEvolveCardData && activeEvolveCardData.isOpen && !activeEvolveCardData.isChangeAttackPage);
  const filterMode = (typeof currentEvoFilter === 'string') ? currentEvoFilter : 'UNIQUE';
  const showAuto = Boolean(isModalActive || filterMode === 'UNIQUE');
  if (lbl && lbl.style) {
    lbl.style.display = showAuto ? 'flex' : 'none';
    const checked = Boolean(chk && chk.checked);
    lbl.style.borderColor = checked ? '#388bfd' : '#1a283e';
    lbl.style.color = checked ? '#58a6ff' : '#8eaad0';
  }
}

function normalizeEvoCycleName(name) {
  return String(name || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function stopAutoEvolveCycle(reason) {
  if (autoEvolveStepTimer) {
    if (typeof clearTimeout === 'function') clearTimeout(autoEvolveStepTimer);
    autoEvolveStepTimer = null;
  }
  if (autoEvolvePostConfirmTimer) {
    if (typeof clearTimeout === 'function') clearTimeout(autoEvolvePostConfirmTimer);
    autoEvolvePostConfirmTimer = null;
  }
  if (autoEvolveWatchdogTimer) {
    if (typeof clearTimeout === 'function') clearTimeout(autoEvolveWatchdogTimer);
    autoEvolveWatchdogTimer = null;
  }
  activeAutoEvolveCycle = null;
}

function startAutoEvolveCycle(info) {
  if (!isEvoAutoEnabled()) {
    stopAutoEvolveCycle('Auto disabled');
    return false;
  }
  stopAutoEvolveCycle();
  activeAutoEvolveCycle = {
    active: true,
    pokemonId: info && info.pokemonId ? String(info.pokemonId) : null,
    currentName: String((info && info.name) || '').trim(),
    targetBranch: String((info && info.targetBranch) || '').trim(),
    level: (info && typeof info.level === 'number') ? info.level : 100,
    startedAt: Date.now(),
    lastProgressAt: Date.now(),
    stepCount: 0,
    maxSteps: 12,
    maxTotalPokemon: 2500,
    totalPokemonCount: 1,
    completedOrSkippedIds: new Set(),
    completedOrSkippedNames: new Set(),
    pendingTransition: null,
    lastStepSig: '',
    awaitingPostConfirm: false,
    postConfirmProbeSent: false,
    awaitingEvolveOpen: false,
    awaitingEvolveOpenAt: 0,
    evolveOpenRetryCount: 0,
    expectedEvolvedName: ''
  };
  return true;
}

function armAutoEvolveWatchdog(delayMs) {
  if (autoEvolveWatchdogTimer) {
    if (typeof clearTimeout === 'function') clearTimeout(autoEvolveWatchdogTimer);
    autoEvolveWatchdogTimer = null;
  }
  if (!activeAutoEvolveCycle || !activeAutoEvolveCycle.active || !isEvoAutoEnabled() || typeof setTimeout !== 'function') {
    return;
  }
  const waitMs = Math.max(2600, Number(delayMs) || 5200);
  autoEvolveWatchdogTimer = setTimeout(() => {
    autoEvolveWatchdogTimer = null;
    if (!activeAutoEvolveCycle || !activeAutoEvolveCycle.active || !isEvoAutoEnabled()) return;
    if (typeof delugeView !== 'undefined' && delugeView && typeof delugeView.isLoading === 'function' && delugeView.isLoading()) {
      armAutoEvolveWatchdog(2800);
      return;
    }
    const hasOpenCard = Boolean(typeof activeEvolveCardData !== 'undefined' && activeEvolveCardData && activeEvolveCardData.isOpen);
    if (activeAutoEvolveCycle.awaitingEvolveOpen && !hasOpenCard && (Date.now() - (activeAutoEvolveCycle.awaitingEvolveOpenAt || 0) >= 4800)) {
      retryOrAdvanceStalledAutoEvolveOpen('Watchdog evolve open timeout');
    } else if (activeAutoEvolveCycle.awaitingPostConfirm && !hasOpenCard && (Date.now() - (activeAutoEvolveCycle.lastProgressAt || 0) >= 6500)) {
      if (!activeAutoEvolveCycle.postConfirmProbeSent && typeof delugeView !== 'undefined' && delugeView && typeof delugeView.send === 'function') {
        activeAutoEvolveCycle.postConfirmProbeSent = true;
        delugeView.send('check-evolve-card');
        armAutoEvolveWatchdog(2800);
      } else {
        activeAutoEvolveCycle.postConfirmProbeSent = false;
        continueAutoEvolveAfterFullPageConfirm();
      }
    }
  }, waitMs);
}

function markAutoEvolveAwaitingOpen() {
  if (!activeAutoEvolveCycle || !activeAutoEvolveCycle.active) return;
  activeAutoEvolveCycle.awaitingEvolveOpen = true;
  activeAutoEvolveCycle.awaitingEvolveOpenAt = Date.now();
  activeAutoEvolveCycle.awaitingPostConfirm = false;
  activeAutoEvolveCycle.postConfirmProbeSent = false;
  activeAutoEvolveCycle.lastProgressAt = Date.now();
  armAutoEvolveWatchdog(5200);
}

function retryOrAdvanceStalledAutoEvolveOpen(reason) {
  if (!activeAutoEvolveCycle || !activeAutoEvolveCycle.active || !isEvoAutoEnabled()) return false;
  if ((activeAutoEvolveCycle.evolveOpenRetryCount || 0) < 2 && (activeAutoEvolveCycle.pokemonId || activeAutoEvolveCycle.currentName)) {
    activeAutoEvolveCycle.evolveOpenRetryCount = (activeAutoEvolveCycle.evolveOpenRetryCount || 0) + 1;
    markAutoEvolveAwaitingOpen();
    if (typeof delugeView !== 'undefined' && delugeView && typeof delugeView.send === 'function') {
      delugeView.send('trigger-evolve-pokemon', {
        pokemonId: activeAutoEvolveCycle.pokemonId || null,
        name: activeAutoEvolveCycle.currentName,
        level: activeAutoEvolveCycle.level || 100,
        targetBranch: activeAutoEvolveCycle.targetBranch,
        closeModalFirst: false,
        preferDirectNavigate: true,
        managedByHostAuto: true
      });
    }
    if (typeof updateStatus === 'function') {
      updateStatus(`Auto-Evolve: Retrying ${activeAutoEvolveCycle.currentName || 'Pokemon'} (direct)...`, '#38bdf8');
    }
    return true;
  }
  activeAutoEvolveCycle.awaitingEvolveOpen = false;
  activeAutoEvolveCycle.evolveOpenRetryCount = 0;
  return advanceAutoEvolveToNextBoxPokemon({
    excludeId: activeAutoEvolveCycle.pokemonId,
    excludeName: activeAutoEvolveCycle.currentName,
    closeModalFirst: false,
    statusPrefix: `Auto-Evolve: Skipped unreachable ${activeAutoEvolveCycle.currentName || 'Pokemon'}, next`
  });
}

function matchesAutoEvolveCyclePokemon(candidateName, candidateId) {
  if (!activeAutoEvolveCycle || !activeAutoEvolveCycle.active) return false;
  const now = Date.now();
  const lastProgress = activeAutoEvolveCycle.lastProgressAt || activeAutoEvolveCycle.startedAt || now;
  const maxSteps = activeAutoEvolveCycle.maxSteps || 12;
  if (now - lastProgress > 120000 || (activeAutoEvolveCycle.stepCount || 0) >= maxSteps) {
    stopAutoEvolveCycle('Cycle safety limit reached');
    return false;
  }
  if (activeAutoEvolveCycle.pokemonId && candidateId && String(activeAutoEvolveCycle.pokemonId) === String(candidateId)) {
    return true;
  }
  const cand = normalizeEvoCycleName(candidateName);
  if (!cand) return false;
  const candNoParen = cand.replace(/\s*\([^)]*\)/g, '').trim();
  const targets = [
    activeAutoEvolveCycle.currentName,
    activeAutoEvolveCycle.targetBranch,
    activeAutoEvolveCycle.expectedEvolvedName
  ];
  for (let i = 0; i < targets.length; i++) {
    const t = normalizeEvoCycleName(targets[i]);
    if (!t) continue;
    if (cand === t) return true;
    const tNoParen = t.replace(/\s*\([^)]*\)/g, '').trim();
    if ((cand.includes('(') !== t.includes('(')) && candNoParen && candNoParen === tNoParen) {
      return true;
    }
  }
  return false;
}

function scheduleAutoEvolveStep(stepSig, delayMs, fn) {
  if (!activeAutoEvolveCycle || !activeAutoEvolveCycle.active || !isEvoAutoEnabled()) return false;
  if (stepSig && activeAutoEvolveCycle.lastStepSig === stepSig) return false;
  if ((activeAutoEvolveCycle.stepCount || 0) >= (activeAutoEvolveCycle.maxSteps || 12)) {
    stopAutoEvolveCycle('Max steps reached');
    return false;
  }
  if (autoEvolveStepTimer) {
    if (typeof clearTimeout === 'function') clearTimeout(autoEvolveStepTimer);
    autoEvolveStepTimer = null;
  }
  activeAutoEvolveCycle.stepCount = (activeAutoEvolveCycle.stepCount || 0) + 1;
  activeAutoEvolveCycle.lastStepSig = stepSig || '';
  activeAutoEvolveCycle.lastProgressAt = Date.now();
  if (typeof setTimeout === 'function') {
    autoEvolveStepTimer = setTimeout(() => {
      autoEvolveStepTimer = null;
      if (!activeAutoEvolveCycle || !activeAutoEvolveCycle.active || !isEvoAutoEnabled()) return;
      activeAutoEvolveCycle.lastProgressAt = Date.now();
      fn();
    }, delayMs);
    return true;
  }
  return false;
}

function markAutoEvolveCompletedOrSkipped(id, name) {
  if (!activeAutoEvolveCycle || !activeAutoEvolveCycle.active) return;
  if (!(activeAutoEvolveCycle.completedOrSkippedIds instanceof Set)) {
    activeAutoEvolveCycle.completedOrSkippedIds = new Set();
  }
  if (!(activeAutoEvolveCycle.completedOrSkippedNames instanceof Set)) {
    activeAutoEvolveCycle.completedOrSkippedNames = new Set();
  }
  const cleanId = id ? String(id).trim() : '';
  const cleanName = normalizeEvoCycleName(name);
  if (cleanId) activeAutoEvolveCycle.completedOrSkippedIds.add(cleanId);
  if (cleanName) activeAutoEvolveCycle.completedOrSkippedNames.add(cleanName);
}

function isPendingOutgoingAutoTransition(candidateName, candidateId) {
  if (!activeAutoEvolveCycle || !activeAutoEvolveCycle.active) return false;
  const pt = activeAutoEvolveCycle.pendingTransition;
  if (!pt) return false;
  const candId = candidateId ? String(candidateId).trim() : '';
  const candName = normalizeEvoCycleName(candidateName);
  const toId = pt.toId ? String(pt.toId).trim() : '';
  const toName = normalizeEvoCycleName(pt.toName);
  if (toId && candId && candId === toId) return false;
  if (toName && candName && candName === toName) return false;
  const fromId = pt.fromId ? String(pt.fromId).trim() : '';
  if (fromId && candId && candId === fromId) return true;
  const fromNames = [
    pt.fromName,
    pt.fromNameAlt,
    activeAutoEvolveCycle.currentName,
    activeAutoEvolveCycle.targetBranch,
    activeAutoEvolveCycle.expectedEvolvedName
  ];
  if (candName) {
    for (let i = 0; i < fromNames.length; i++) {
      const f = normalizeEvoCycleName(fromNames[i]);
      if (f && candName === f) return true;
    }
  }
  return false;
}

function advanceAutoEvolveToNextBoxPokemon(opts) {
  const options = opts || {};
  if (!activeAutoEvolveCycle || !activeAutoEvolveCycle.active) return false;
  if (!isEvoAutoEnabled()) {
    stopAutoEvolveCycle('Auto disabled');
    return false;
  }
  const existingPt = activeAutoEvolveCycle.pendingTransition;
  if (existingPt && !existingPt.dispatched) {
    if (options.buttonEl) {
      options.buttonEl.disabled = true;
      options.buttonEl.innerHTML = `&#9203; Auto-Next: ${escapeHtml(existingPt.toName)} &#8594; ${escapeHtml(existingPt.toTarget)}...`;
    }
    return true;
  }
  const excludeId = options.excludeId ? String(options.excludeId) : (activeAutoEvolveCycle.pokemonId ? String(activeAutoEvolveCycle.pokemonId) : '');
  const excludeName = options.excludeName ? String(options.excludeName) : '';
  markAutoEvolveCompletedOrSkipped(excludeId, excludeName);
  if (activeAutoEvolveCycle.pokemonId && activeAutoEvolveCycle.pokemonId !== excludeId) {
    markAutoEvolveCompletedOrSkipped(activeAutoEvolveCycle.pokemonId, '');
  }

  if ((activeAutoEvolveCycle.totalPokemonCount || 1) >= (activeAutoEvolveCycle.maxTotalPokemon || 2500)) {
    stopAutoEvolveCycle('Box safety limit reached');
    if (typeof updateStatus === 'function') {
      updateStatus('Auto-Evolve paused: box safety limit reached.', '#fbbf24');
    }
    return false;
  }

  const nextPoke = (typeof getNextAllowableEvolvePokemon === 'function')
    ? getNextAllowableEvolvePokemon({
        id: excludeId,
        name: excludeName,
        excludeIds: activeAutoEvolveCycle.completedOrSkippedIds,
        excludeNames: activeAutoEvolveCycle.completedOrSkippedNames
      })
    : null;

  if (!nextPoke) {
    stopAutoEvolveCycle('All allowable evolutions complete');
    if (options && options.dismissBlockedOnQueueEnd) {
      activeEvolveCardData = null;
      selectedEvoPoke = null;
      if (typeof delugeView !== 'undefined' && delugeView && typeof delugeView.send === 'function') {
        delugeView.send('close-modal-and-refresh');
      }
      if (typeof clearActiveEvoDecisionPanel === 'function') {
        clearActiveEvoDecisionPanel('No Pending Evolutions', 'All Clear', 'No evolve-ready Pokemon');
      }
      if (typeof renderEvolutionDecisionMakerUI === 'function') {
        renderEvolutionDecisionMakerUI({ skipActiveCardReentry: true });
      }
    }
    if (typeof updateStatus === 'function') {
      updateStatus('Auto-Evolve complete: no more legitimately evolvable Pokemon.', '#10b981');
    }
    return false;
  }

  const nextBranch = nextPoke.bestBranch || (Array.isArray(nextPoke.branches)
    ? nextPoke.branches.find(b => b && !b.isDuplicate && !/\bg-?max\b/i.test(b.fullName || b.name || ''))
    : null);
  const nextTarget = nextBranch ? (nextBranch.fullName || nextBranch.name) : '';
  if (!nextTarget || /\bg-?max\b/i.test(nextTarget)) {
    markAutoEvolveCompletedOrSkipped(nextPoke.id, nextPoke.name);
    stopAutoEvolveCycle('No allowable next target');
    return false;
  }

  activeAutoEvolveCycle.pendingTransition = {
    fromId: excludeId,
    fromName: excludeName || activeAutoEvolveCycle.currentName || '',
    fromNameAlt: options.excludeNameAlt || activeAutoEvolveCycle.currentName || '',
    toId: nextPoke.id ? String(nextPoke.id) : '',
    toName: String(nextPoke.name || '').trim(),
    toTarget: nextTarget,
    dispatched: false
  };
  activeAutoEvolveCycle.stepCount = 0;
  activeAutoEvolveCycle.lastStepSig = '';
  activeAutoEvolveCycle.lastProgressAt = Date.now();
  activeAutoEvolveCycle.awaitingPostConfirm = false;

  if (options.buttonEl) {
    options.buttonEl.disabled = true;
    options.buttonEl.innerHTML = `&#9203; Auto-Next: ${escapeHtml(nextPoke.name)} &#8594; ${escapeHtml(nextTarget)}...`;
  }

  const stepSig = `box-next:${nextPoke.id || nextPoke.name}->${nextTarget}`;
  const delayMs = 850 + Math.floor(Math.random() * 450);
  return scheduleAutoEvolveStep(stepSig, delayMs, () => {
    if (!activeAutoEvolveCycle || !activeAutoEvolveCycle.active) return;
    if (activeAutoEvolveCycle.pendingTransition) {
      activeAutoEvolveCycle.pendingTransition.dispatched = true;
    }
    activeAutoEvolveCycle.pokemonId = nextPoke.id ? String(nextPoke.id) : null;
    activeAutoEvolveCycle.currentName = String(nextPoke.name || '').trim();
    activeAutoEvolveCycle.targetBranch = nextTarget;
    activeAutoEvolveCycle.expectedEvolvedName = '';
    activeAutoEvolveCycle.level = (typeof nextPoke.level === 'number') ? nextPoke.level : 100;
    activeAutoEvolveCycle.stepCount = 0;
    activeAutoEvolveCycle.lastStepSig = '';
    activeAutoEvolveCycle.lastProgressAt = Date.now();
    activeAutoEvolveCycle.totalPokemonCount = (activeAutoEvolveCycle.totalPokemonCount || 1) + 1;
    activeAutoEvolveCycle.awaitingPostConfirm = false;
    if (typeof delugeView === 'undefined' || !delugeView || typeof delugeView.send !== 'function') return;
    if (options.buttonEl) {
      options.buttonEl.disabled = true;
      options.buttonEl.innerHTML = `&#9203; Auto-Next: ${escapeHtml(nextPoke.name)} &#8594; ${escapeHtml(nextTarget)}...`;
    }
    if (typeof selectedEvoPoke !== 'undefined') {
      selectedEvoPoke = nextPoke;
    }
    delugeView.send('trigger-evolve-pokemon', {
      pokemonId: nextPoke.id || null,
      name: nextPoke.name,
      level: nextPoke.level || 100,
      types: nextPoke.types,
      variant: nextPoke.variant,
      targetBranch: nextTarget,
      closeModalFirst: Boolean(options.closeModalFirst),
      managedByHostAuto: true
    });
    activeAutoEvolveCycle.evolveOpenRetryCount = 0;
    markAutoEvolveAwaitingOpen();
    if (typeof updateStatus === 'function') {
      const prefix = options.statusPrefix || 'Auto-Evolve: Next Pokemon';
      updateStatus(`${prefix} ${nextPoke.name} -> ${nextTarget}...`, '#388bfd');
    }
  });
}

function continueAutoEvolveAfterFullPageConfirm() {
  if (!activeAutoEvolveCycle || !activeAutoEvolveCycle.active || !activeAutoEvolveCycle.awaitingPostConfirm) return;
  if (!isEvoAutoEnabled()) {
    stopAutoEvolveCycle('Auto disabled');
    return;
  }
  if (typeof activeEvolveCardData !== 'undefined' && activeEvolveCardData && activeEvolveCardData.isOpen) return;

  activeAutoEvolveCycle.awaitingPostConfirm = false;
  const cycleId = activeAutoEvolveCycle.pokemonId;
  const fallbackName = String(activeAutoEvolveCycle.expectedEvolvedName || activeAutoEvolveCycle.targetBranch || '').trim();
  const prevNameLower = normalizeEvoCycleName(activeAutoEvolveCycle.currentName);
  let evolvedEntry = null;
  if (Array.isArray(currentCollection)) {
    if (cycleId) {
      evolvedEntry = currentCollection.find(p => p && p.id && String(p.id) === String(cycleId)) || null;
    }
    if (!evolvedEntry && prevNameLower) {
      evolvedEntry = currentCollection.find(p => p && normalizeEvoCycleName(p.name) === prevNameLower) || null;
    }
    if (evolvedEntry && fallbackName && normalizeEvoCycleName(fallbackName) !== normalizeEvoCycleName(evolvedEntry.name)) {
      evolvedEntry.name = fallbackName;
      if (evolutionEngine && typeof evolutionEngine.resolvePokemonTypes === 'function') {
        evolvedEntry.types = evolutionEngine.resolvePokemonTypes(fallbackName, currentCollection);
      }
      evolvedEntry.canEvolve = undefined;
      delete evolvedEntry.actualEvoTargets;
      delete evolvedEntry.pokedexCaughtTargets;
      persistCollectionSafely();
      if (typeof syncUserCollectionToGuest === 'function') syncUserCollectionToGuest();
      if (typeof refreshCandidateListsCache === 'function') refreshCandidateListsCache({ resetCursors: false });
      if (typeof updateRosterModeUI === 'function') updateRosterModeUI();
    } else if (!evolvedEntry && fallbackName && !currentCollection.some(p => p && normalizeEvoCycleName(p.name) === normalizeEvoCycleName(fallbackName))) {
      const createdEntry = {
        id: cycleId || '',
        name: fallbackName,
        level: activeAutoEvolveCycle.level || 100,
        types: (evolutionEngine && typeof evolutionEngine.resolvePokemonTypes === 'function')
          ? evolutionEngine.resolvePokemonTypes(fallbackName, currentCollection)
          : []
      };
      currentCollection.push(createdEntry);
      evolvedEntry = createdEntry;
      try {
        fs.writeFileSync(getWritableDataPath('user_collection.json'), JSON.stringify(currentCollection, null, 2), 'utf8');
      } catch (_) {}
      if (typeof syncUserCollectionToGuest === 'function') syncUserCollectionToGuest();
      if (typeof refreshCandidateListsCache === 'function') refreshCandidateListsCache({ resetCursors: false });
      if (typeof updateRosterModeUI === 'function') updateRosterModeUI();
    }
  }
  const evolvedName = (evolvedEntry && evolvedEntry.name) ? evolvedEntry.name : fallbackName;
  const evolvedLevel = (evolvedEntry && typeof evolvedEntry.level === 'number') ? evolvedEntry.level : (activeAutoEvolveCycle.level || 100);
  if (typeof renderEvolutionDecisionMakerUI === 'function') {
    renderEvolutionDecisionMakerUI({ skipActiveCardReentry: true });
  }
  const evolvedNameLower = evolvedName.toLowerCase().trim();
  const refreshedMatch = (cycleId && Array.isArray(cachedEvolveReadyList))
    ? cachedEvolveReadyList.find(p => p && String(p.id) === String(cycleId) && String(p.name || '').toLowerCase().trim() === evolvedNameLower)
    : null;

  const allowableNextBranch = (typeof findAllowableNextEvolutionBranch === 'function')
    ? findAllowableNextEvolutionBranch(evolvedEntry && evolvedEntry.id, evolvedName, evolvedLevel, refreshedMatch, false)
    : null;

  if (!allowableNextBranch) {
    advanceAutoEvolveToNextBoxPokemon({
      excludeId: cycleId || (evolvedEntry && evolvedEntry.id) || '',
      excludeName: evolvedName,
      closeModalFirst: false,
      statusPrefix: evolvedName ? `Auto-Evolve: Completed ${evolvedName}, next` : 'Auto-Evolve: Next Pokemon'
    });
    return;
  }

  const nextTarget = allowableNextBranch.fullName || allowableNextBranch.name;
  activeAutoEvolveCycle.currentName = evolvedName;
  activeAutoEvolveCycle.targetBranch = nextTarget;
  activeAutoEvolveCycle.expectedEvolvedName = '';
  activeAutoEvolveCycle.level = evolvedLevel;
  const stepSig = `postconfirm:${cycleId || evolvedName}:${nextTarget}`;
  scheduleAutoEvolveStep(stepSig, 450 + Math.floor(Math.random() * 250), () => {
    if (typeof delugeView !== 'undefined' && delugeView && typeof delugeView.send === 'function') {
      delugeView.send('trigger-evolve-pokemon', {
        pokemonId: cycleId || (evolvedEntry && evolvedEntry.id) || null,
        name: evolvedName,
        level: evolvedLevel,
        types: evolvedEntry && evolvedEntry.types,
        variant: evolvedEntry && evolvedEntry.variant,
        targetBranch: nextTarget,
        closeModalFirst: false,
        managedByHostAuto: true
      });
      if (activeAutoEvolveCycle && activeAutoEvolveCycle.active) {
        activeAutoEvolveCycle.evolveOpenRetryCount = 0;
        markAutoEvolveAwaitingOpen();
      }
      if (typeof updateStatus === 'function') {
        updateStatus(`Auto-Evolve: Continuing ${evolvedName} -> ${nextTarget}...`, '#388bfd');
      }
    }
  });
}

function handleEvoAutoCycleNavigation(url) {
  if (!activeAutoEvolveCycle || !activeAutoEvolveCycle.active) return;
  try {
    const u = String(url || '');
    const p = u.startsWith('/') ? u.toLowerCase() : new URL(u, 'https://www.delugerpg.com').pathname.toLowerCase();
    if (!p.startsWith('/pokemon')) {
      stopAutoEvolveCycle('Left Pokemon page');
    }
  } catch (_) {
    stopAutoEvolveCycle('Left Pokemon page');
  }
}

function handleEvoAutoCyclePageLoaded(url) {
  if (!activeAutoEvolveCycle || !activeAutoEvolveCycle.active || (!activeAutoEvolveCycle.awaitingPostConfirm && !activeAutoEvolveCycle.awaitingEvolveOpen)) return;
  if (!isEvoAutoEnabled()) {
    stopAutoEvolveCycle('Auto disabled');
    return;
  }
  try {
    const u = String(url || '');
    const p = u.startsWith('/') ? u.toLowerCase() : new URL(u, 'https://www.delugerpg.com').pathname.toLowerCase();
    if (p.startsWith('/pokemon') && p.indexOf('/evolve') === -1) {
      if (autoEvolvePostConfirmTimer) {
        if (typeof clearTimeout === 'function') clearTimeout(autoEvolvePostConfirmTimer);
        autoEvolvePostConfirmTimer = null;
      }
      if (activeAutoEvolveCycle.awaitingPostConfirm) {
        if (typeof setTimeout === 'function') {
          autoEvolvePostConfirmTimer = setTimeout(() => {
            autoEvolvePostConfirmTimer = null;
            continueAutoEvolveAfterFullPageConfirm();
          }, 500);
        }
      } else if (activeAutoEvolveCycle.awaitingEvolveOpen) {
        if (typeof setTimeout === 'function') {
          autoEvolvePostConfirmTimer = setTimeout(() => {
            autoEvolvePostConfirmTimer = null;
            if (activeAutoEvolveCycle && activeAutoEvolveCycle.active && activeAutoEvolveCycle.awaitingEvolveOpen &&
                (typeof activeEvolveCardData === 'undefined' || !activeEvolveCardData || !activeEvolveCardData.isOpen)) {
              retryOrAdvanceStalledAutoEvolveOpen('Bounced back to /pokemon');
            }
          }, 750);
        }
      }
    }
  } catch (_) {}
}

function handleEvoAutoCyclePageSynced(livePokemons) {
  if (!activeAutoEvolveCycle || !activeAutoEvolveCycle.active || !activeAutoEvolveCycle.awaitingPostConfirm) return;
  if (!Array.isArray(livePokemons) || livePokemons.length === 0) return;
  const cid = activeAutoEvolveCycle.pokemonId;
  const matched = cid ? livePokemons.find(p => p && p.id && String(p.id) === String(cid)) : null;
  if (!matched) return;
  const prevLower = normalizeEvoCycleName(activeAutoEvolveCycle.currentName);
  const liveLower = normalizeEvoCycleName(matched.name);
  if (liveLower && liveLower !== prevLower) {
    activeAutoEvolveCycle.expectedEvolvedName = matched.name;
    if (typeof matched.level === 'number') activeAutoEvolveCycle.level = matched.level;
    if (autoEvolvePostConfirmTimer) {
      if (typeof clearTimeout === 'function') clearTimeout(autoEvolvePostConfirmTimer);
      autoEvolvePostConfirmTimer = null;
    }
    if (typeof setTimeout === 'function') {
      autoEvolvePostConfirmTimer = setTimeout(() => {
        autoEvolvePostConfirmTimer = null;
        continueAutoEvolveAfterFullPageConfirm();
      }, 350);
    }
  }
}

function cleanEvolveOptionLabel(rawText) {
  return String(rawText || '')
    .replace(/\s*\(\s*(?:at\s+level\s+\d+|using\b|trade\b|holding\b|with\b|during\b|when\b|if\s+|level\s*up\b|happiness\b|friendship\b|daytime\b|nighttime\b|rain\b|high\b|low\b|(?:male|female)\s+only\b)[^)]*(?:\)|$)\s*/ig, ' ')
    .replace(/\b(?:at\s+level\s+\d+|using\s+[\w\s\-]+|trade\s+[\w\s\-]+|holding\s+[\w\s\-]+|during\s+[\w\s\-]+|when\s+[\w\s\-]+).*$/i, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function isSameEvoBranchTarget(nameA, nameB) {
  const parseSpec = (rawName) => {
    let s = cleanEvolveOptionLabel(rawName).replace(/\s+/g, ' ').trim();
    s = s.replace(/^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i, '').trim();
    const isGmax = /\bg-?max\b/i.test(s);
    if (isGmax) s = s.replace(/\bg-?max\s+/ig, '').trim();
    const isMega = /\bmega\b/i.test(s);
    let megaXY = '';
    if (isMega) {
      s = s.replace(/\bmega\s+/ig, '').trim();
      const xyM = s.match(/\s+([xy])$/i);
      if (xyM) {
        megaXY = xyM[1].toLowerCase();
        s = s.slice(0, -xyM[0].length).trim();
      }
    }
    const regM = s.match(/\b(alolan|galarian|hisuian|paldean)\b/i);
    const regional = regM ? regM[1].toLowerCase() : '';
    if (regional) {
      s = s.replace(/\b(?:alolan|galarian|hisuian|paldean)\b/ig, ' ').replace(/\s+/g, ' ').trim();
    }
    const formeM = s.match(/\(([^)]+)\)/);
    const forme = formeM ? formeM[1].toLowerCase().replace(/[^a-z0-9]/g, '') : '';
    if (formeM) {
      s = s.replace(/\s*\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    }
    const species = s.toLowerCase().replace(/[^a-z0-9]/g, '');
    return { species, regional, isMega, megaXY, isGmax, forme };
  };
  const a = parseSpec(nameA);
  const b = parseSpec(nameB);
  if (!a.species || !b.species) return false;
  if (a.species !== b.species) return false;
  if (a.regional !== b.regional) return false;
  if (a.isMega !== b.isMega) return false;
  if (a.megaXY !== b.megaXY) return false;
  if (a.isGmax !== b.isGmax) return false;
  if (a.forme && b.forme && a.forme !== b.forme) return false;
  return true;
}

function persistCollectionSafely() {
  try {
    if (typeof fs !== 'undefined' && fs && typeof fs.writeFileSync === 'function' && typeof getWritableDataPath === 'function') {
      fs.writeFileSync(getWritableDataPath('user_collection.json'), JSON.stringify(currentCollection, null, 2), 'utf8');
    }
  } catch (_) {}
}

function evaluateModalOptionOwnership(opt, normCardVariant) {
  const optRaw = (opt && (opt.fullName || opt.name)) || '';
  const cleanOptName = cleanEvolveOptionLabel(optRaw);
  const fullTargetName = (normCardVariant !== 'Normal' && !cleanOptName.toLowerCase().startsWith(normCardVariant.toLowerCase() + ' '))
    ? `${normCardVariant} ${cleanOptName}`
    : cleanOptName;
  const own = evolutionEngine ? evolutionEngine.checkEvolutionOwnership(fullTargetName, currentCollection, normCardVariant) : { isOwned: false };
  const isMegaOpt = /\bMega\s+/i.test(cleanOptName);
  const isGmaxOpt = /\bG-Max\b/i.test(cleanOptName);
  const requiresGmaxChallenge = Boolean((opt && opt.requiresGmaxChallenge) || isGmaxOpt || /g[- ]?max\s*challenge/i.test(String((opt && opt.requirement) || '')));
  const isBranchMega = isMegaOpt && /\b[XY]\b/i.test(cleanOptName);
  const isTargetOwnedByBox = isBranchMega ? Boolean(own.hasExactOwned) : (isMegaOpt ? Boolean(own.hasMegaOwned || own.hasExactOwned) : (isGmaxOpt ? Boolean(own.hasGmaxOwned || own.hasExactOwned) : Boolean(own.hasExactOwned)));
  const isTargetOwned = Boolean((opt && (opt.hasCaughtIcon || opt.isOwned)) || isTargetOwnedByBox);
  return { cleanOptName, fullTargetName, own, isMegaOpt, isGmaxOpt, requiresGmaxChallenge, isTargetOwned };
}

function getNextAllowableEvolvePokemon(excludeInfo) {
  if (!Array.isArray(cachedEvolveReadyList) || cachedEvolveReadyList.length === 0) return null;
  const exId = excludeInfo && excludeInfo.id ? String(excludeInfo.id) : '';
  const exName = excludeInfo && excludeInfo.name ? String(excludeInfo.name).toLowerCase().trim() : '';
  const exIds = (excludeInfo && excludeInfo.excludeIds instanceof Set) ? excludeInfo.excludeIds : null;
  const exNames = (excludeInfo && excludeInfo.excludeNames instanceof Set) ? excludeInfo.excludeNames : null;

  const isAllowableItem = (p) => {
    if (!p || !p.hasUnique || p.isBlockedForGmax || p.status === 'DISREGARDED') return false;
    const pId = p.id ? String(p.id) : '';
    const pName = (p.name || '').toLowerCase().trim();
    if (exId && pId && pId === exId) return false;
    if (exName && pName && pName === exName) return false;
    if (exIds && pId && exIds.has(pId)) return false;
    if (exNames && pName && exNames.has(pName)) return false;
    if (pId && typeof disregardedEvoPokeIds !== 'undefined' && disregardedEvoPokeIds.has(pId)) return false;
    if (pName && typeof disregardedEvoPokeNames !== 'undefined' && disregardedEvoPokeNames.has(pName)) return false;
    const targetBranch = p.bestBranch || (Array.isArray(p.branches) ? p.branches.find(b => b && !b.isDuplicate && !/\bg-?max\b/i.test(b.fullName || b.name || '')) : null);
    if (!targetBranch || targetBranch.isDuplicate) return false;
    const targetLabel = targetBranch.fullName || targetBranch.name || '';
    if (!targetLabel || /\bg-?max\b/i.test(targetLabel)) return false;
    return true;
  };

  const candidates = cachedEvolveReadyList.filter(isAllowableItem);
  if (candidates.length === 0) return null;

  const searchQ = (typeof currentEvoSearch === 'string' && currentEvoSearch.trim()) ? currentEvoSearch.trim().toLowerCase() : '';
  if (searchQ) {
    const matchedSearch = candidates.find(p => {
      const pName = (p.name || '').toLowerCase();
      const bName = ((p.bestBranch && (p.bestBranch.fullName || p.bestBranch.name)) || '').toLowerCase();
      return pName.includes(searchQ) || bName.includes(searchQ);
    });
    if (matchedSearch) return matchedSearch;
  }
  return candidates[0];
}

function findAllowableNextEvolutionBranch(evolvedPokeId, evolvedName, evolvedLevel, refreshedReadyMatch, isGmaxComplete) {
  if (isGmaxComplete || !evolvedName) return null;
  if (/\b(?:Mega|Primal)\s+/i.test(evolvedName) || /\bG-Max\b/i.test(evolvedName) || /\bEternamax\b/i.test(evolvedName)) {
    return null;
  }
  if (refreshedReadyMatch) {
    if (!refreshedReadyMatch.hasUnique || refreshedReadyMatch.isBlockedForGmax) return null;
    const readyBranches = Array.isArray(refreshedReadyMatch.branches)
      ? refreshedReadyMatch.branches
      : (refreshedReadyMatch.bestBranch ? [refreshedReadyMatch.bestBranch] : []);
    return readyBranches.find(b => b && !b.isDuplicate && !/\bg-?max\b/i.test(b.fullName || b.name || '')) || null;
  }
  const nextAnalysis = (typeof aiAssistant !== 'undefined' && aiAssistant && typeof aiAssistant.analyzeEvolutionPath === 'function')
    ? aiAssistant.analyzeEvolutionPath(evolvedName, currentCollection)
    : null;
  if (!nextAnalysis || nextAnalysis.isBlockedForGmax || nextAnalysis.requiresGmaxChallenge || !Array.isArray(nextAnalysis.branches)) {
    return null;
  }
  return nextAnalysis.branches.find(b => {
    if (!b || b.isDuplicate || b.isImmediateStage === false) return false;
    const bLabel = String(b.fullName || b.name || '');
    if (/\bg-?max\b/i.test(bLabel)) return false;
    const isActualMega = /\b(?:Mega|Primal)\s+/i.test(bLabel);
    const reqLvl = isActualMega ? 100 : (b.minLevel || 1);
    return (evolvedLevel || 100) >= reqLvl;
  }) || null;
}

function wireNextAllowableEvolveButton(actionBtn, nextPoke, opts) {
  const options = opts || {};
  const nextBranch = nextPoke.bestBranch || (Array.isArray(nextPoke.branches) ? nextPoke.branches.find(b => b && !b.isDuplicate && !b.gmax) : null);
  const nextTargetName = (nextBranch && (nextBranch.fullName || nextBranch.name)) || '';
  const prefix = options.prefix || 'Skip &amp; Evolve';
  const defaultHtml = nextTargetName
    ? `&#10140; ${prefix}: ${escapeHtml(nextPoke.name)} &#8594; ${escapeHtml(nextTargetName)}`
    : `&#10140; ${prefix}: ${escapeHtml(nextPoke.name)}`;

  actionBtn.className = 'btn btn-accent';
  actionBtn.disabled = false;
  actionBtn.style.borderColor = '';
  actionBtn.style.color = '';
  actionBtn.style.background = '';
  actionBtn.innerHTML = defaultHtml;
  if (typeof actionBtn.setAttribute === 'function') {
    actionBtn.setAttribute('data-next-evo-id', String(nextPoke.id || ''));
    actionBtn.setAttribute('data-next-evo-name', String(nextPoke.name || ''));
  }

  actionBtn.addEventListener('click', () => {
    selectedEvoPoke = nextPoke;
    if (evoReadyList) {
      const cards = evoReadyList.querySelectorAll('.evo-item-card');
      cards.forEach(c => {
        const isMatch = c.getAttribute('data-poke-id') === String(nextPoke.id);
        c.style.borderColor = isMatch ? '#388bfd' : '#1a283e';
        c.style.background = isMatch ? '#0c182c' : '#070e1a';
      });
    }
    if (delugeView && typeof delugeView.send === 'function') {
      const autoStarted = (typeof startAutoEvolveCycle === 'function') && startAutoEvolveCycle({
        pokemonId: nextPoke.id,
        name: nextPoke.name,
        targetBranch: nextTargetName,
        level: nextPoke.level
      });
      actionBtn.disabled = true;
      actionBtn.innerHTML = `&#9203; Opening ${escapeHtml(nextPoke.name)}...`;
      delugeView.send('trigger-evolve-pokemon', {
        pokemonId: nextPoke.id,
        name: nextPoke.name,
        level: nextPoke.level,
        types: nextPoke.types,
        variant: nextPoke.variant,
        targetBranch: nextTargetName,
        closeModalFirst: Boolean(options.closeModalFirst),
        managedByHostAuto: Boolean(autoStarted)
      });
      if (autoStarted && typeof markAutoEvolveAwaitingOpen === 'function') {
        markAutoEvolveAwaitingOpen();
      }
      if (typeof updateStatus === 'function') {
        updateStatus(`Proceeding to next allowable evolution: ${nextPoke.name}...`, '#388bfd');
      }
      setTimeout(() => {
        if (actionBtn && actionBtn.isConnected && actionBtn.disabled) {
          actionBtn.disabled = false;
          actionBtn.innerHTML = defaultHtml;
        }
      }, 4500);
    }
  });
}

function handleEvolveCardDetected(card) {
  if (!card) return;
  if (handleEvolveCardDetected._active) return;
  handleEvolveCardDetected._active = true;
  try {
    return handleEvolveCardDetectedImpl(card);
  } finally {
    handleEvolveCardDetected._active = false;
  }
}

function handleEvolveCardDetectedImpl(card) {
  // If active battle is taking place on a battle screen, battle intel has precedence
  const curUrl = (delugeView && delugeView.getURL && delugeView.getURL()) ? delugeView.getURL().toLowerCase() : '';
  const isActuallyInBattle = (curUrl.indexOf('/battle') !== -1 || curUrl.indexOf('/challenge') !== -1) &&
                             activeAiBattleData && activeAiBattleData.isInActiveBattle &&
                             !activeAiBattleData.isVictoryScreen && !activeAiBattleData.isDefeatScreen && !activeAiBattleData.isPostBattleScreen;
  if (isActuallyInBattle) {
    return;
  }
  activeAiBattleData = null;
  activeEvolveCardData = card;
  if (typeof activeAutoEvolveCycle !== 'undefined' && activeAutoEvolveCycle && activeAutoEvolveCycle.active && card && card.isOpen) {
    activeAutoEvolveCycle.awaitingEvolveOpen = false;
    activeAutoEvolveCycle.evolveOpenRetryCount = 0;
    activeAutoEvolveCycle.postConfirmProbeSent = false;
  }

  // Terminal guard: Pokemon already reached max evolution / cannot evolve further
  if (card.cannotEvolveFurther) {
    const deadId = card.pokemonId ? String(card.pokemonId) : '';
    const deadName = String(card.fullName || '').trim();
    const deadLower = deadName.toLowerCase();
    if (Array.isArray(currentCollection) && !/insufficient\s+data/i.test(card.message || '')) {
      let cIdx = deadId ? currentCollection.findIndex(p => p && String(p.id) === deadId) : -1;
      if (cIdx === -1 && deadLower) {
        cIdx = currentCollection.findIndex(p => p && String(p.name || '').trim().toLowerCase() === deadLower);
      }
      if (cIdx !== -1 && currentCollection[cIdx] && currentCollection[cIdx].canEvolve !== false) {
        currentCollection[cIdx].canEvolve = false;
        delete currentCollection[cIdx].actualEvoTargets;
        delete currentCollection[cIdx].pokedexCaughtTargets;
        if (deadName && !currentCollection[cIdx].name) currentCollection[cIdx].name = deadName;
        persistCollectionSafely();
        if (typeof syncUserCollectionToGuest === 'function') syncUserCollectionToGuest();
        if (typeof refreshCandidateListsCache === 'function') {
          refreshCandidateListsCache({ resetCursors: false });
        }
        if (typeof updateRosterModeUI === 'function') updateRosterModeUI();
      }
    }
    if (typeof renderEvolutionDecisionMakerUI === 'function') {
      renderEvolutionDecisionMakerUI({ skipActiveCardReentry: true });
    }
    if (aiBattleOpponentBadge) {
      aiBattleOpponentBadge.textContent = 'Cannot Evolve';
      aiBattleOpponentBadge.style.color = '#fbbf24';
    }
    if (aiStatusChip) {
      aiStatusChip.textContent = 'Max Stage';
      aiStatusChip.style.color = '#fbbf24';
    }
    if (aiTacticalBriefing) {
      aiTacticalBriefing.innerHTML = `
        <div style="background: #2a2012; border: 1px solid #fbbf24; border-radius: 4px; padding: 8px; text-align: center; box-shadow: none !important;">
          <div style="font-size: 11.5px; font-weight: 700; color: #fbbf24;">
            ${escapeHtml(card.message || 'Cannot evolve any further.')}
          </div>
        </div>
      `;
    }
    let deadActionBtn = null;
    if (aiInstantActionSlot) {
      aiInstantActionSlot.innerHTML = '';
      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = 'btn btn-accent';
      actionBtn.style.cssText = 'width: 100%; height: 26px; font-size: 10.5px; font-weight: 700; justify-content: center; gap: 6px; box-shadow: none !important;';
      const nextAllowable = (typeof getNextAllowableEvolvePokemon === 'function')
        ? getNextAllowableEvolvePokemon({ id: deadId, name: deadName })
        : null;
      if (nextAllowable && typeof wireNextAllowableEvolveButton === 'function') {
        wireNextAllowableEvolveButton(actionBtn, nextAllowable, { prefix: 'Next Allowable', closeModalFirst: false });
      } else {
        actionBtn.innerHTML = '&#8617; Return to Pokemon Page';
        actionBtn.addEventListener('click', () => {
          activeEvolveCardData = null;
          if (typeof delugeView !== 'undefined' && delugeView && typeof delugeView.loadURL === 'function') {
            delugeView.loadURL('https://www.delugerpg.com/pokemon').catch(() => {});
          }
          if (typeof renderEvolutionDecisionMakerUI === 'function') renderEvolutionDecisionMakerUI();
        });
      }
      aiInstantActionSlot.appendChild(actionBtn);
      deadActionBtn = actionBtn;
    }
    if (typeof syncEvoAutoToggleUI === 'function') syncEvoAutoToggleUI();
    if (typeof activeAutoEvolveCycle !== 'undefined' && activeAutoEvolveCycle && activeAutoEvolveCycle.active) {
      activeAutoEvolveCycle.awaitingPostConfirm = false;
      if (typeof isEvoAutoEnabled === 'function' && !isEvoAutoEnabled()) {
        if (typeof stopAutoEvolveCycle === 'function') stopAutoEvolveCycle('Auto disabled');
      } else if (typeof isPendingOutgoingAutoTransition === 'function' && isPendingOutgoingAutoTransition(deadName, deadId)) {
        const pt = activeAutoEvolveCycle.pendingTransition;
        if (deadActionBtn && pt) {
          deadActionBtn.disabled = true;
          deadActionBtn.innerHTML = `&#9203; Auto-Next: ${escapeHtml(pt.toName)} &#8594; ${escapeHtml(pt.toTarget)}...`;
        }
      } else {
        const autoMatchesDead = (typeof matchesAutoEvolveCyclePokemon === 'function') &&
          matchesAutoEvolveCyclePokemon(deadName, deadId);
        if (!autoMatchesDead) {
          if (typeof stopAutoEvolveCycle === 'function') stopAutoEvolveCycle('Unrelated cannot-evolve modal');
        } else {
          activeAutoEvolveCycle.pendingTransition = null;
          if (typeof advanceAutoEvolveToNextBoxPokemon === 'function') {
            advanceAutoEvolveToNextBoxPokemon({
              excludeId: deadId || activeAutoEvolveCycle.pokemonId,
              excludeName: deadName,
              closeModalFirst: true,
              dismissBlockedOnQueueEnd: true,
              statusPrefix: `Auto-Evolve: Skipped max-stage ${deadName || 'Pokemon'}, next`,
              buttonEl: deadActionBtn
            });
          }
        }
      }
    }
    return;
  }

  // CASE 0: Evolution Complete (Success Screen)
  if (card.isComplete) {
    const sanitizeEvoName = (s) => String(s || '')
      .split(/[\r\n]+/)[0]
      .replace(/^(?:evolve|close)\s+/i, '')
      .replace(/\s+(?:close|ok|continue)$/i, '')
      .replace(/[!.\s]+$/, '')
      .trim();
    const fromNameClean = sanitizeEvoName(card.fromPokemon || '');
    const evolvedName = sanitizeEvoName(card.toPokemon || card.fullName || '');
    const fromLower = (fromNameClean || (selectedEvoPoke && selectedEvoPoke.name) || '').toLowerCase().trim();

    if (aiBattleOpponentBadge) {
      aiBattleOpponentBadge.textContent = 'Evolution Complete';
      aiBattleOpponentBadge.style.color = '#10b981';
    }
    if (aiStatusChip) {
      aiStatusChip.textContent = 'Success';
      aiStatusChip.style.color = '#10b981';
    }
    if (aiTacticalBriefing) {
      aiTacticalBriefing.innerHTML = `
        <div style="background: #0e1b30; border: 1px solid #10b981; border-radius: 4px; padding: 8px; text-align: center; box-shadow: none !important;">
          <div style="font-size: 12px; font-weight: 700; color: #10b981; margin-bottom: 3px;">
            &#10003; ${escapeHtml(card.message || 'Evolution Complete!')}
          </div>
          <div style="font-size: 9.5px; color: #8eaad0;">
            ${escapeHtml(fromNameClean || '')} &#8594; <strong style="color: #e0ecfa;">${escapeHtml(evolvedName)}</strong>
          </div>
        </div>
      `;
    }

    const cyclePokeId = (typeof activeAutoEvolveCycle !== 'undefined' && activeAutoEvolveCycle && activeAutoEvolveCycle.active && activeAutoEvolveCycle.pokemonId)
      ? String(activeAutoEvolveCycle.pokemonId)
      : '';
    const selBaseMatch = Boolean(
      selectedEvoPoke && selectedEvoPoke.id && fromNameClean &&
      selectedEvoPoke.name &&
      isSameEvoBranchTarget(String(selectedEvoPoke.name).replace(/\s*\([^)]*\)/g, ''), String(fromNameClean).replace(/\s*\([^)]*\)/g, ''))
    );
    const selMatchesFrom = Boolean(
      selectedEvoPoke && selectedEvoPoke.id &&
      (!fromLower || String(selectedEvoPoke.name || '').toLowerCase().trim() === fromLower || selBaseMatch)
    );
    let gmaxMarkedByHost = false;
    if (card.isGmax && typeof markGmaxTargetEvolvedInCollection === 'function') {
      const gmaxTargetId =
        (typeof pendingGmaxLoopRotation !== 'undefined' && pendingGmaxLoopRotation && pendingGmaxLoopRotation.completedTargetId) ||
        (typeof lastRecommendedTeam !== 'undefined' && Array.isArray(lastRecommendedTeam) && lastRecommendedTeam[0] &&
          (lastRecommendedTeam[0].role === 'G-MAX TARGET' || lastRecommendedTeam[0].targetName === 'G-Max Evolution Target') &&
          lastRecommendedTeam[0].id) ||
        (selMatchesFrom ? selectedEvoPoke.id : '') ||
        '';
      gmaxMarkedByHost = Boolean(markGmaxTargetEvolvedInCollection(gmaxTargetId, fromNameClean, evolvedName));
    }
    let pIdx = -1;
    if (Array.isArray(currentCollection)) {
      if (cyclePokeId) {
        pIdx = currentCollection.findIndex(p => p && p.id && String(p.id) === cyclePokeId);
      }
      if (pIdx === -1 && selMatchesFrom) {
        pIdx = currentCollection.findIndex(p => p && p.id && String(p.id) === String(selectedEvoPoke.id));
      }
      if (pIdx === -1 && card.isGmax && fromLower) {
        pIdx = currentCollection.findIndex(p => p && (p.name || '').toLowerCase().trim() === fromLower && (p.level || 0) >= 100 && p.inTeam === true);
        if (pIdx === -1) {
          pIdx = currentCollection.findIndex(p => p && (p.name || '').toLowerCase().trim() === fromLower && (p.level || 0) >= 100);
        }
      }
      if (pIdx === -1 && fromLower) {
        pIdx = currentCollection.findIndex(p => p && (p.name || '').toLowerCase().trim() === fromLower);
      }
      if (pIdx === -1 && card.isGmax && evolvedName) {
        const evLow = evolvedName.toLowerCase().trim();
        pIdx = currentCollection.findIndex(p => p && (p.name || '').toLowerCase().trim() === evLow && (p.level || 0) >= 100);
      }
    }
    let evolvedLevel = (pIdx !== -1 && typeof currentCollection[pIdx].level === 'number')
      ? currentCollection[pIdx].level
      : ((selMatchesFrom && selectedEvoPoke.level) || card.level || 100);
    const evolvedPokeId = (pIdx !== -1 && currentCollection[pIdx] && currentCollection[pIdx].id)
      ? currentCollection[pIdx].id
      : (cyclePokeId || (selMatchesFrom ? selectedEvoPoke.id : null));

    if (pIdx !== -1 && evolvedName && !gmaxMarkedByHost) {
      currentCollection[pIdx].name = evolvedName;
      if (evolutionEngine && typeof evolutionEngine.resolvePokemonTypes === 'function') {
        currentCollection[pIdx].types = evolutionEngine.resolvePokemonTypes(evolvedName, currentCollection);
      }
      currentCollection[pIdx].canEvolve = card.isGmax ? false : undefined;
      delete currentCollection[pIdx].actualEvoTargets;
      delete currentCollection[pIdx].pokedexCaughtTargets;
      if (card.isGmax) currentCollection[pIdx].evolveUrl = null;
      persistCollectionSafely();
      if (typeof syncUserCollectionToGuest === 'function') syncUserCollectionToGuest();
      if (typeof refreshCandidateListsCache === 'function') {
        refreshCandidateListsCache({ resetCursors: false });
      }
      candidateListsCache.gmaxLastDisplayedId = null;
      if (typeof updateRosterModeUI === 'function') {
        updateRosterModeUI();
      }
    } else if (pIdx === -1 && evolvedName && !card.isGmax && !gmaxMarkedByHost && Array.isArray(currentCollection)) {
      const evLow = evolvedName.toLowerCase().trim();
      if (!currentCollection.some(p => p && String(p.name || '').toLowerCase().trim() === evLow)) {
        currentCollection.push({
          id: cyclePokeId || evolvedPokeId || '',
          name: evolvedName,
          level: evolvedLevel,
          types: (evolutionEngine && typeof evolutionEngine.resolvePokemonTypes === 'function')
            ? evolutionEngine.resolvePokemonTypes(evolvedName, currentCollection)
            : []
        });
        try {
          fs.writeFileSync(getWritableDataPath('user_collection.json'), JSON.stringify(currentCollection, null, 2), 'utf8');
        } catch (_) {}
        if (typeof syncUserCollectionToGuest === 'function') syncUserCollectionToGuest();
        if (typeof refreshCandidateListsCache === 'function') {
          refreshCandidateListsCache({ resetCursors: false });
        }
        if (typeof updateRosterModeUI === 'function') {
          updateRosterModeUI();
        }
      }
    } else if (card.isGmax) {
      if (typeof refreshCandidateListsCache === 'function') {
        refreshCandidateListsCache({ resetCursors: false });
      }
      if (typeof candidateListsCache !== 'undefined' && candidateListsCache) {
        candidateListsCache.gmaxLastDisplayedId = null;
      }
      if (typeof updateRosterModeUI === 'function') {
        updateRosterModeUI();
      }
    }
    if (typeof renderEvolutionDecisionMakerUI === 'function') {
      renderEvolutionDecisionMakerUI({ skipActiveCardReentry: true });
    }
    const evolvedNameLower = evolvedName.toLowerCase().trim();
    const refreshedReadyMatch = (evolvedPokeId && Array.isArray(cachedEvolveReadyList))
      ? cachedEvolveReadyList.find(p => p && String(p.id) === String(evolvedPokeId) && String(p.name || '').toLowerCase().trim() === evolvedNameLower)
      : null;
    if (refreshedReadyMatch) {
      selectedEvoPoke = refreshedReadyMatch;
    } else if (selMatchesFrom && pIdx !== -1 && currentCollection[pIdx]) {
      selectedEvoPoke = currentCollection[pIdx];
    }

    const allowableNextBranch = findAllowableNextEvolutionBranch(evolvedPokeId, evolvedName, evolvedLevel, refreshedReadyMatch, card.isGmax);
    const canEvolveFurther = Boolean(allowableNextBranch);

    if (aiInstantActionSlot) {
      aiInstantActionSlot.innerHTML = '';
      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = 'btn btn-accent';
      actionBtn.style.cssText = 'width: 100%; height: 26px; font-size: 10.5px; font-weight: 700; justify-content: center; gap: 6px; box-shadow: none !important;';

      if (card.isGmax) {
        actionBtn.innerHTML = '&#128506; Return to Map';
        actionBtn.addEventListener('click', () => {
          activeEvolveCardData = null;
          if (delugeView && typeof delugeView.loadURL === 'function') {
            delugeView.loadURL('https://www.delugerpg.com/map').catch(() => {});
          }
          renderEvolutionDecisionMakerUI();
        });
      } else if (canEvolveFurther) {
        actionBtn.innerHTML = `&#129516; Proceed to Evolve into ${escapeHtml(allowableNextBranch.fullName || allowableNextBranch.name)}`;
        actionBtn.addEventListener('click', () => {
          if (delugeView) {
            const nextTarget = allowableNextBranch.fullName || allowableNextBranch.name;
            const autoStarted = (typeof startAutoEvolveCycle === 'function') && startAutoEvolveCycle({
              pokemonId: evolvedPokeId || null,
              name: evolvedName,
              targetBranch: nextTarget,
              level: evolvedLevel
            });
            actionBtn.disabled = true;
            delugeView.send('trigger-evolve-pokemon', {
              pokemonId: evolvedPokeId || null,
              name: evolvedName,
              level: evolvedLevel,
              targetBranch: nextTarget,
              closeModalFirst: true,
              managedByHostAuto: Boolean(autoStarted)
            });
            if (autoStarted && typeof markAutoEvolveAwaitingOpen === 'function') {
              markAutoEvolveAwaitingOpen();
            }
          }
          renderEvolutionDecisionMakerUI({ skipActiveCardReentry: true });
        });
      } else {
        const nextAllowable = getNextAllowableEvolvePokemon({
          id: evolvedPokeId,
          name: evolvedName
        });
        if (nextAllowable) {
          wireNextAllowableEvolveButton(actionBtn, nextAllowable, { prefix: 'Next Allowable', closeModalFirst: true });
        } else {
          actionBtn.innerHTML = '&#10003; Evolution Complete (Close Modal)';
          actionBtn.addEventListener('click', () => {
            activeEvolveCardData = null;
            if (delugeView) {
              delugeView.send('close-modal-and-refresh');
            }
            renderEvolutionDecisionMakerUI();
          });
        }
      }
      aiInstantActionSlot.appendChild(actionBtn);

      if (typeof syncEvoAutoToggleUI === 'function') syncEvoAutoToggleUI();
      if (typeof activeAutoEvolveCycle !== 'undefined' && activeAutoEvolveCycle && activeAutoEvolveCycle.active) {
        if (typeof autoEvolvePostConfirmTimer !== 'undefined' && autoEvolvePostConfirmTimer) {
          if (typeof clearTimeout === 'function') clearTimeout(autoEvolvePostConfirmTimer);
          autoEvolvePostConfirmTimer = null;
        }
        activeAutoEvolveCycle.awaitingPostConfirm = false;
        if (card.isGmax || (typeof isEvoAutoEnabled === 'function' && !isEvoAutoEnabled())) {
          if (typeof stopAutoEvolveCycle === 'function') stopAutoEvolveCycle(card.isGmax ? 'G-Max complete' : 'Auto disabled');
          if (typeof updateStatus === 'function' && evolvedName) {
            updateStatus(`Auto-Evolve complete: ${evolvedName}`, '#10b981');
          }
        } else if (typeof isPendingOutgoingAutoTransition === 'function' &&
          (isPendingOutgoingAutoTransition(evolvedName, evolvedPokeId) || isPendingOutgoingAutoTransition(fromNameClean, evolvedPokeId))) {
          const pt = activeAutoEvolveCycle.pendingTransition;
          if (actionBtn && pt) {
            actionBtn.disabled = true;
            actionBtn.innerHTML = `&#9203; Auto-Next: ${escapeHtml(pt.toName)} &#8594; ${escapeHtml(pt.toTarget)}...`;
          }
        } else {
          const matchesCycle = (typeof matchesAutoEvolveCyclePokemon === 'function') &&
            (matchesAutoEvolveCyclePokemon(evolvedName, evolvedPokeId) || matchesAutoEvolveCyclePokemon(fromNameClean, evolvedPokeId));
          if (!matchesCycle) {
            if (typeof stopAutoEvolveCycle === 'function') stopAutoEvolveCycle('Unrelated completion modal');
          } else if (!canEvolveFurther) {
            activeAutoEvolveCycle.pendingTransition = null;
            if (typeof advanceAutoEvolveToNextBoxPokemon === 'function') {
              advanceAutoEvolveToNextBoxPokemon({
                excludeId: evolvedPokeId || activeAutoEvolveCycle.pokemonId,
                excludeName: evolvedName,
                excludeNameAlt: fromNameClean,
                closeModalFirst: true,
                statusPrefix: `Auto-Evolve: Completed ${evolvedName}, next`,
                buttonEl: actionBtn
              });
            } else if (typeof stopAutoEvolveCycle === 'function') {
              stopAutoEvolveCycle('Single-Pokemon cycle complete');
            }
          } else if (typeof scheduleAutoEvolveStep === 'function') {
            activeAutoEvolveCycle.pendingTransition = null;
            const nextTarget = allowableNextBranch.fullName || allowableNextBranch.name;
          if (evolvedPokeId && !activeAutoEvolveCycle.pokemonId) {
            activeAutoEvolveCycle.pokemonId = String(evolvedPokeId);
          }
          activeAutoEvolveCycle.currentName = evolvedName;
          activeAutoEvolveCycle.targetBranch = nextTarget;
          activeAutoEvolveCycle.expectedEvolvedName = '';
          activeAutoEvolveCycle.level = evolvedLevel;
          const stepSig = `complete-next:${evolvedName}->${nextTarget}`;
          const delayMs = 650 + Math.floor(Math.random() * 350);
          scheduleAutoEvolveStep(stepSig, delayMs, () => {
            if (!delugeView || typeof delugeView.send !== 'function') return;
            actionBtn.disabled = true;
            actionBtn.innerHTML = `&#9203; Auto-Advancing to ${escapeHtml(nextTarget)}...`;
            delugeView.send('trigger-evolve-pokemon', {
              pokemonId: evolvedPokeId || null,
              name: evolvedName,
              level: evolvedLevel,
              targetBranch: nextTarget,
              closeModalFirst: true,
              managedByHostAuto: true
            });
            if (activeAutoEvolveCycle && activeAutoEvolveCycle.active) {
              activeAutoEvolveCycle.evolveOpenRetryCount = 0;
              markAutoEvolveAwaitingOpen();
            }
            if (typeof updateStatus === 'function') {
              updateStatus(`Auto-Evolve: Continuing ${evolvedName} -> ${nextTarget}...`, '#388bfd');
            }
          });
        }
      }
    }
    }
    return;
  }

  if (card.isMoveSelection) {
    if (!selectedEvoPoke && Array.isArray(cachedEvolveReadyList) && cachedEvolveReadyList.length > 0) {
      const matchedById = card.pokemonId
        ? cachedEvolveReadyList.find(p => p && p.id && String(p.id) === String(card.pokemonId))
        : null;
      const matchedPoke = matchedById || (() => {
        const cTarget = (card.targetPokemon || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        return cTarget ? cachedEvolveReadyList.find(p => {
          const pClean = (p.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          return pClean === cTarget || cTarget.includes(pClean) || pClean.includes(cTarget);
        }) : null;
      })();
      if (matchedPoke) selectedEvoPoke = matchedPoke;
    }
    handleEvolveMoveSelection(card);
    return;
  }

  const rawName = card.fullName || '';
  const species = card.baseSpecies || (getBaseSpecies ? getBaseSpecies(rawName) : rawName);
  const resolvedTypes = (card.types && card.types.length > 0)
    ? card.types
    : (evolutionEngine && evolutionEngine.resolvePokemonTypes ? evolutionEngine.resolvePokemonTypes(card.fullName || species, currentCollection) : ['Normal']);
  card.types = resolvedTypes;

  const rawCardVariant = String(card.variant || (rawName && (rawName.match(/^(Normal|Shiny|Metallic|Ghostly|Ghost|Dark|Shadow|Mirage|Retro|Chrome|Negative)\s+/i) || ['', 'Normal'])[1]) || 'Normal').trim();
  const normCardVariant = (rawCardVariant.toLowerCase() === 'ghost') ? 'Ghostly' : (rawCardVariant.charAt(0).toUpperCase() + rawCardVariant.slice(1).toLowerCase());

  // If DelugeRPG jumped straight from move confirmation of selectedEvoPoke (e.g. Negative Applin -> Negative Flapple)
  // into the evolved form's modal, update/disregard the prior stage so Next Allowable never loops back to it.
  if (rawName && selectedEvoPoke && selectedEvoPoke.name) {
    const prevNameLower = String(selectedEvoPoke.name).toLowerCase().trim();
    const curNameLower = rawName.toLowerCase().trim();
    const prevBranchName = (selectedEvoPoke.bestBranch && (selectedEvoPoke.bestBranch.fullName || selectedEvoPoke.bestBranch.name) || '').toLowerCase().trim();
    if (prevNameLower && curNameLower !== prevNameLower && prevBranchName && (curNameLower === prevBranchName || curNameLower.endsWith(' ' + prevBranchName) || prevBranchName.endsWith(' ' + curNameLower))) {
      if (selectedEvoPoke.id) disregardedEvoPokeIds.add(String(selectedEvoPoke.id));
      disregardedEvoPokeNames.add(prevNameLower);
      if (Array.isArray(currentCollection)) {
        const prevIdx = currentCollection.findIndex(p => (selectedEvoPoke.id && String(p.id) === String(selectedEvoPoke.id)) || (p.name || '').toLowerCase().trim() === prevNameLower);
        if (prevIdx !== -1) {
          currentCollection[prevIdx].name = rawName;
          if (evolutionEngine && typeof evolutionEngine.resolvePokemonTypes === 'function') {
            currentCollection[prevIdx].types = evolutionEngine.resolvePokemonTypes(rawName, currentCollection);
          }
          currentCollection[prevIdx].canEvolve = undefined;
          delete currentCollection[prevIdx].actualEvoTargets;
          delete currentCollection[prevIdx].pokedexCaughtTargets;
          persistCollectionSafely();
          if (typeof syncUserCollectionToGuest === 'function') syncUserCollectionToGuest();
        }
      }
      if (typeof renderEvolutionDecisionMakerUI === 'function') {
        renderEvolutionDecisionMakerUI({ skipActiveCardReentry: true });
      }
    }
  }

  let matchedReadyId = null;
  if (Array.isArray(cachedEvolveReadyList) && cachedEvolveReadyList.length > 0 && (card.pokemonId || rawName)) {
    const cLower = rawName.toLowerCase().trim();
    const matchedReady = (card.pokemonId ? cachedEvolveReadyList.find(p => p && p.id && String(p.id) === String(card.pokemonId)) : null) ||
      (cLower ? cachedEvolveReadyList.find(p => (p.name || '').toLowerCase().trim() === cLower) : null);
    if (matchedReady) {
      matchedReadyId = matchedReady.id ? String(matchedReady.id) : null;
      selectedEvoPoke = matchedReady;
      if (evoReadyList) {
        const itemCards = evoReadyList.querySelectorAll('.evo-item-card');
        itemCards.forEach(el => {
          const isMatch = el.getAttribute('data-poke-id') === String(matchedReady.id);
          el.style.background = isMatch ? '#0c182c' : '#070e1a';
          el.style.borderColor = isMatch ? '#388bfd' : '#1a283e';
        });
      }
    }
  }
  const resolvedCardPokeId = (card.pokemonId ? String(card.pokemonId) : '') ||
    matchedReadyId ||
    ((typeof activeAutoEvolveCycle !== 'undefined' && activeAutoEvolveCycle && activeAutoEvolveCycle.active && typeof matchesAutoEvolveCyclePokemon === 'function' && matchesAutoEvolveCyclePokemon(rawName, null) && activeAutoEvolveCycle.pokemonId)
      ? String(activeAutoEvolveCycle.pokemonId)
      : '');

  const evoAnalysis = aiAssistant ? aiAssistant.analyzeEvolutionPath(card.fullName || species, currentCollection) : null;
  let bestBranch = evoAnalysis ? evoAnalysis.bestBranch : null;
  if (Array.isArray(card.options) && card.options.length > 0 && evoAnalysis && Array.isArray(evoAnalysis.branches)) {
    const modalMatchedBranches = evoAnalysis.branches.filter(b => card.options.some(opt => {
      return isSameEvoBranchTarget((opt && (opt.fullName || opt.name)) || '', (b && (b.fullName || b.name)) || '');
    }));
    if (modalMatchedBranches.length > 0) {
      bestBranch = modalMatchedBranches.find(b => !b.isDuplicate && !/\bg-?max\b/i.test(b.fullName || b.name || '')) || modalMatchedBranches[0];
    }
  }
  const bestBranchName = bestBranch ? (bestBranch.fullName || bestBranch.name) : '';

  const gmaxPrereq = (evolutionEngine && typeof evolutionEngine.checkGmaxPrerequisite === 'function')
    ? evolutionEngine.checkGmaxPrerequisite(card.fullName || species, currentCollection, normCardVariant)
    : { isBlockedForGmax: false };

  const evaluatedOpts = (Array.isArray(card.options) ? card.options : []).map(opt => Object.assign({ opt }, evaluateModalOptionOwnership(opt, normCardVariant)));
  const isModalOptionOwned = (opt) => Boolean(opt && evaluateModalOptionOwnership(opt, normCardVariant).isTargetOwned);
  const directOpts = evaluatedOpts.filter(e => !e.requiresGmaxChallenge);
  const gmaxOpts = evaluatedOpts.filter(e => e.requiresGmaxChallenge);
  const hasGmaxModalOption = gmaxOpts.length > 0;
  const hasUnownedGmaxOpt = gmaxOpts.some(e => !e.isTargetOwned);
  const isGmaxChallengeOnly = Boolean(card.isGmaxChallengeOnly || (evaluatedOpts.length > 0 && directOpts.length === 0));
  const isBlockedForGmax = Boolean(card.isBlockedForGmax || gmaxPrereq.isBlockedForGmax || (evoAnalysis && evoAnalysis.isBlockedForGmax));
  const gmaxTarget = card.gmaxTarget || (gmaxOpts[0] && gmaxOpts[0].fullTargetName) || gmaxPrereq.gmaxTarget || (evoAnalysis && evoAnalysis.gmaxTarget) || 'G-Max Form';
  const allModalDuplicates = !card.isLevelLocked && evaluatedOpts.length > 0 && evaluatedOpts.every(e => e.isTargetOwned);
  const allDirectDuplicates = !card.isLevelLocked && directOpts.length > 0 && directOpts.every(e => e.isTargetOwned);
  const hasAllowableDirectEvolution = !card.isLevelLocked && !isBlockedForGmax && !isGmaxChallengeOnly && !allModalDuplicates && !allDirectDuplicates && directOpts.some(e => !e.isTargetOwned);

  let metaChanged = false;
  if (!card.isLevelLocked && evaluatedOpts.length > 0 && resolvedCardPokeId && Array.isArray(currentCollection)) {
    const colEntry = currentCollection.find(p => p && p.id && String(p.id) === resolvedCardPokeId);
    if (colEntry && String(colEntry.name || '').toLowerCase().trim() === rawName.toLowerCase().trim()) {
      const nextActual = evaluatedOpts.map(e => e.fullTargetName || e.cleanOptName).filter(Boolean);
      const nextCaught = evaluatedOpts.filter(e => e.opt && e.opt.hasCaughtIcon).map(e => e.fullTargetName || e.cleanOptName).filter(Boolean);
      const prevActualStr = Array.isArray(colEntry.actualEvoTargets) ? colEntry.actualEvoTargets.join('|') : '';
      const prevCaughtStr = Array.isArray(colEntry.pokedexCaughtTargets) ? colEntry.pokedexCaughtTargets.join('|') : '';
      if (nextActual.join('|') !== prevActualStr || nextCaught.join('|') !== prevCaughtStr) {
        colEntry.actualEvoTargets = nextActual;
        colEntry.pokedexCaughtTargets = nextCaught;
        persistCollectionSafely();
        metaChanged = true;
      }
    }
  }

  // Automatically disregard Pokemon from Evolve-Ready box list when the modal confirms no allowable direct evolution
  let listChanged = false;
  if (!hasAllowableDirectEvolution && (resolvedCardPokeId || rawName)) {
    const cLower = rawName.toLowerCase().trim();
    const matchedInList = Array.isArray(cachedEvolveReadyList)
      ? ((resolvedCardPokeId ? cachedEvolveReadyList.find(p => p && p.id && String(p.id) === resolvedCardPokeId) : null) ||
         (cLower ? cachedEvolveReadyList.find(p => (p.name || '').toLowerCase().trim() === cLower) : null))
      : null;
    const disregardId = resolvedCardPokeId || (matchedInList && matchedInList.id ? String(matchedInList.id) : '');
    if (disregardId) {
      if (!disregardedEvoPokeIds.has(disregardId)) {
        disregardedEvoPokeIds.add(disregardId);
        listChanged = Boolean(matchedInList && matchedInList.hasUnique);
      }
    } else if (cLower && !disregardedEvoPokeNames.has(cLower)) {
      disregardedEvoPokeNames.add(cLower);
    }
  }
  if ((listChanged || metaChanged) && typeof renderEvolutionDecisionMakerUI === 'function') {
    renderEvolutionDecisionMakerUI({ skipActiveCardReentry: true });
  }

  // 1. Update AI Assistant Panel Header Badges
  if (aiBattleOpponentBadge) {
    if (card.isLevelLocked) {
      aiBattleOpponentBadge.textContent = `Level Locked: ${card.fullName}`;
      aiBattleOpponentBadge.style.color = '#f87171';
    } else if (allModalDuplicates) {
      aiBattleOpponentBadge.textContent = `Already Owned: ${card.fullName}`;
      aiBattleOpponentBadge.style.color = '#f87171';
    } else if (isGmaxChallengeOnly) {
      aiBattleOpponentBadge.textContent = `G-Max Challenge: ${card.fullName}`;
      aiBattleOpponentBadge.style.color = '#fbbf24';
    } else if (isBlockedForGmax) {
      aiBattleOpponentBadge.textContent = `Hold for G-Max: ${card.fullName}`;
      aiBattleOpponentBadge.style.color = '#fbbf24';
    } else if (allDirectDuplicates) {
      aiBattleOpponentBadge.textContent = hasUnownedGmaxOpt ? `G-Max Challenge: ${card.fullName}` : `Already Owned: ${card.fullName}`;
      aiBattleOpponentBadge.style.color = hasUnownedGmaxOpt ? '#fbbf24' : '#f87171';
    } else {
      aiBattleOpponentBadge.textContent = `Evolve: ${card.fullName}`;
      aiBattleOpponentBadge.style.color = '#388bfd';
    }
  }
  if (aiStatusChip) {
    if (card.isLevelLocked) {
      aiStatusChip.textContent = 'Level Locked';
      aiStatusChip.style.color = '#f87171';
    } else if (allModalDuplicates) {
      aiStatusChip.textContent = 'Duplicate Blocked';
      aiStatusChip.style.color = '#f87171';
    } else if (isGmaxChallengeOnly) {
      aiStatusChip.textContent = 'G-Max Challenge Only';
      aiStatusChip.style.color = '#fbbf24';
    } else if (isBlockedForGmax) {
      aiStatusChip.textContent = 'Hold for G-Max';
      aiStatusChip.style.color = '#fbbf24';
    } else if (allDirectDuplicates) {
      aiStatusChip.textContent = hasUnownedGmaxOpt ? 'G-Max Challenge Only' : 'Duplicate Blocked';
      aiStatusChip.style.color = hasUnownedGmaxOpt ? '#fbbf24' : '#f87171';
    } else {
      aiStatusChip.textContent = 'Evolve Intel Active';
      aiStatusChip.style.color = '#10b981';
    }
  }

  // 2. Render Tactical Briefing Card
  if (aiTacticalBriefing) {
    const borderCol = (card.isLevelLocked || allModalDuplicates) ? '#f87171' : ((isGmaxChallengeOnly || isBlockedForGmax) ? '#fbbf24' : '#1a283e');
    let html = `
      <div style="background: #0e1b30; border: 1px solid ${borderCol}; border-radius: 4px; padding: 6px 8px; box-shadow: none !important;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
          <span style="font-size: 11px; font-weight: 700; color: #e0ecfa;">${escapeHtml(card.fullName)}</span>
          <span style="font-size: 9.5px; color: #8eaad0;">Lv ${card.level || 50} &bull; <span style="color: #388bfd; font-weight: 600;">${escapeHtml(resolvedTypes.join('/'))}</span></span>
        </div>
    `;

    if (card.isLevelLocked) {
      html += `
        <div style="font-size: 9.5px; font-weight: 700; color: #f87171; padding: 4px 6px; background: rgba(248, 81, 73, 0.12); border: 1px solid rgba(248, 81, 73, 0.3); border-radius: 3px; margin-bottom: 6px;">
          &#9888; LEVEL LOCKED: ${escapeHtml(card.levelLockReason || `This Pokemon must reach level ${card.requiredLevel || 'higher'} to evolve.`)}
        </div>
      `;
    } else if (isGmaxChallengeOnly && !allModalDuplicates) {
      html += `
        <div style="font-size: 9.5px; font-weight: 700; color: #fbbf24; padding: 4px 6px; background: rgba(251, 191, 36, 0.12); border: 1px solid rgba(251, 191, 36, 0.3); border-radius: 3px; margin-bottom: 6px;">
          &#9888; G-MAX CHALLENGE REQUIRED: Cannot evolve directly here. Complete G-Max Challenge for ${escapeHtml(gmaxTarget)}.
        </div>
      `;
    } else if (isBlockedForGmax && !allModalDuplicates) {
      html += `
        <div style="font-size: 9.5px; font-weight: 700; color: #fbbf24; padding: 4px 6px; background: rgba(251, 191, 36, 0.12); border: 1px solid rgba(251, 191, 36, 0.3); border-radius: 3px; margin-bottom: 6px;">
          &#9888; HOLD FOR G-MAX: Evolving now consumes your base Pokemon before obtaining ${escapeHtml(gmaxTarget)}.
        </div>
      `;
    }

    html += `<div style="font-size: 8.5px; font-weight: 700; color: #566e96; text-transform: uppercase; margin-bottom: 4px;">TARGET EVOLUTIONS</div>`;

    if (isBlockedForGmax && gmaxTarget && !hasGmaxModalOption) {
      html += `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 3px 0; border-top: 1px solid #1a283e; margin-top: 2px;">
          <div style="font-size: 10px; font-weight: 600; color: #fbbf24;">
            ${escapeHtml(gmaxTarget)}
            <span style="font-size: 9px; color: #8eaad0; margin-left: 3px;">(using G-Max Challenge)</span>
          </div>
          <div style="display: flex; align-items: center;">
            <span style="font-size: 8.5px; font-weight: 700; color: #fbbf24; padding: 1px 4px; background: rgba(251, 191, 36, 0.15); border: 1px solid rgba(251, 191, 36, 0.3); border-radius: 3px;">G-MAX CHALLENGE REQUIRED</span>
          </div>
        </div>
      `;
    }

    if (evaluatedOpts.length > 0) {
      evaluatedOpts.forEach(({ opt, cleanOptName, fullTargetName, own, isMegaOpt, requiresGmaxChallenge, isTargetOwned }) => {
        const optBase = getBaseSpecies ? getBaseSpecies(fullTargetName) : fullTargetName;
        const isBest = !isBlockedForGmax && !requiresGmaxChallenge && !isTargetOwned && Boolean(bestBranchName && (optBase.toLowerCase() === bestBranchName.toLowerCase() || fullTargetName.toLowerCase().includes(bestBranchName.toLowerCase()) || cleanOptName.toLowerCase().includes(bestBranchName.toLowerCase())));

        let badgeHtml = '';
        if (card.isLevelLocked) {
          badgeHtml = `<span style="font-size: 8.5px; font-weight: 700; color: #f87171; padding: 1px 4px; background: rgba(248, 81, 73, 0.15); border: 1px solid rgba(248, 81, 73, 0.3); border-radius: 3px;">LEVEL LOCKED (Lv ${card.requiredLevel || '?'})</span>`;
        } else if (isTargetOwned) {
          if (isMegaOpt && own.hasMegaOwned) {
            badgeHtml = `<span style="font-size: 8.5px; font-weight: 700; color: #ff7b72; padding: 1px 4px; background: rgba(248, 81, 73, 0.15); border: 1px solid rgba(248, 81, 73, 0.4); border-radius: 3px;">&#9888; STOP: MEGA OWNED (Lv ${own.bestLevel})</span>`;
          } else if (own && own.bestPoke && own.hasExactOwned) {
            badgeHtml = `<span style="font-size: 8.5px; font-weight: 700; color: #ff7b72; padding: 1px 4px; background: rgba(248, 81, 73, 0.15); border: 1px solid rgba(248, 81, 73, 0.4); border-radius: 3px;">OWNED (Lv ${own.bestLevel})</span>`;
          } else {
            badgeHtml = `<span style="font-size: 8.5px; font-weight: 700; color: #ff7b72; padding: 1px 4px; background: rgba(248, 81, 73, 0.15); border: 1px solid rgba(248, 81, 73, 0.4); border-radius: 3px;">ALREADY OWNED</span>`;
          }
        } else if (requiresGmaxChallenge) {
          badgeHtml = `<span style="font-size: 8.5px; font-weight: 700; color: #fbbf24; padding: 1px 4px; background: rgba(251, 191, 36, 0.15); border: 1px solid rgba(251, 191, 36, 0.3); border-radius: 3px;">G-MAX CHALLENGE REQUIRED</span>`;
        } else if (isBlockedForGmax) {
          badgeHtml = `<span style="font-size: 8.5px; font-weight: 700; color: #8eaad0; padding: 1px 4px; background: rgba(142, 170, 208, 0.1); border: 1px solid rgba(142, 170, 208, 0.25); border-radius: 3px;">BLOCKED (HOLD FOR G-MAX)</span>`;
        } else {
          badgeHtml = `<span style="font-size: 8.5px; font-weight: 700; color: #10b981; padding: 1px 4px; background: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 3px;">100% UNIQUE</span>`;
        }

        let metaHtml = '';
        if (isBest) {
          metaHtml = `<span style="font-size: 8.5px; font-weight: 700; color: #388bfd; padding: 1px 4px; background: rgba(56, 139, 253, 0.15); border: 1px solid rgba(56, 139, 253, 0.3); border-radius: 3px; margin-left: 4px;">TOP META PATH</span>`;
        }

        html += `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 3px 0; border-top: 1px solid #1a283e; margin-top: 2px;">
            <div style="font-size: 10px; font-weight: 600; color: #e0ecfa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 1; margin-right: 6px;">
              ${escapeHtml(cleanOptName)}
              ${opt.requirement ? `<span style="font-size: 8.5px; color: #8eaad0; margin-left: 3px;">(${escapeHtml(opt.requirement)})</span>` : ''}
            </div>
            <div style="display: flex; align-items: center; flex-shrink: 0;">
              ${badgeHtml}
              ${metaHtml}
            </div>
          </div>
        `;
      });
    } else if (!isBlockedForGmax && !card.isLevelLocked) {
      html += `<div style="font-size: 9.5px; color: #8eaad0; padding: 4px 0;">No evolution targets detected</div>`;
    }

    if (card.isLevelLocked) {
      html += `
        <div style="margin-top: 5px; padding: 3px 6px; background: #2a1215; border: 1px solid #f87171; border-radius: 3px; font-size: 9.5px; color: #f87171; display: flex; justify-content: space-between; align-items: center;">
          <span style="font-weight: 700;">STATUS:</span>
          <span style="font-weight: 700;">Requires Level ${card.requiredLevel || 'Higher'} before Evolving</span>
        </div>
      `;
    } else if ((isGmaxChallengeOnly || isBlockedForGmax) && !allModalDuplicates) {
      html += `
        <div style="margin-top: 5px; padding: 3px 6px; background: #18190c; border: 1px solid #fbbf24; border-radius: 3px; font-size: 9.5px; color: #fbbf24; display: flex; justify-content: space-between; align-items: center;">
          <span style="font-weight: 700;">RECOMMENDED:</span>
          <span style="font-weight: 700;">Complete G-Max Challenge for ${escapeHtml(gmaxTarget)}</span>
        </div>
      `;
    } else if (bestBranchName && !allModalDuplicates && !allDirectDuplicates) {
      html += `
        <div style="margin-top: 5px; padding: 3px 6px; background: #0b1526; border: 1px solid #1a283e; border-radius: 3px; font-size: 9.5px; color: #8eaad0; display: flex; justify-content: space-between; align-items: center;">
          <span style="color: #566e96; font-weight: 700;">RECOMMENDED:</span>
          <span style="color: #388bfd; font-weight: 700;">${escapeHtml(bestBranchName)} (${bestBranch ? bestBranch.types.join('/') : ''})</span>
        </div>
      `;
    }

    html += `</div>`;
    aiTacticalBriefing.innerHTML = html;
  }

  // 3. Render Instant Action Buttons
  if (typeof syncEvoAutoToggleUI === 'function') syncEvoAutoToggleUI();
  if (aiInstantActionSlot) {
    aiInstantActionSlot.innerHTML = '';

    const actionBtn = document.createElement('button');
    actionBtn.type = 'button';
    actionBtn.id = 'aiEvolveActionBtn';
    actionBtn.style.cssText = 'width: 100%; height: 26px; font-size: 10.5px; font-weight: 700; justify-content: center; gap: 6px; box-shadow: none !important;';

    const currentExcludeId = matchedReadyId || (selectedEvoPoke && rawName && String(selectedEvoPoke.name || '').toLowerCase().trim() === rawName.toLowerCase().trim() ? selectedEvoPoke.id : null);
    const nextAllowable = !hasAllowableDirectEvolution
      ? getNextAllowableEvolvePokemon({ id: currentExcludeId, name: rawName })
      : null;

    let activeDirectTargetChoice = null;

    if (!hasAllowableDirectEvolution && nextAllowable) {
      wireNextAllowableEvolveButton(actionBtn, nextAllowable, { prefix: 'Skip &amp; Evolve', closeModalFirst: true });
    } else if (card.isLevelLocked) {
      actionBtn.className = 'btn';
      actionBtn.disabled = true;
      actionBtn.style.borderColor = '#f87171';
      actionBtn.style.color = '#f87171';
      actionBtn.style.background = '#2a1215';
      actionBtn.innerHTML = `&#9888; Level Locked (Requires Lv ${card.requiredLevel || 'Higher'})`;
    } else if (allModalDuplicates) {
      actionBtn.className = 'btn';
      actionBtn.disabled = true;
      actionBtn.style.borderColor = '#f87171';
      actionBtn.style.color = '#f87171';
      actionBtn.style.background = '#2a1215';
      actionBtn.innerHTML = '&#9888; All Evolution Paths Owned (Cannot Proceed)';
    } else if (isGmaxChallengeOnly) {
      actionBtn.className = 'btn';
      actionBtn.disabled = true;
      actionBtn.style.borderColor = '#fbbf24';
      actionBtn.style.color = '#fbbf24';
      actionBtn.style.background = '#2a2012';
      actionBtn.innerHTML = `&#9888; Requires G-Max Challenge (Not Direct Evolve)`;
    } else if (isBlockedForGmax) {
      actionBtn.className = 'btn';
      actionBtn.disabled = true;
      actionBtn.style.borderColor = '#fbbf24';
      actionBtn.style.color = '#fbbf24';
      actionBtn.style.background = '#2a2012';
      actionBtn.innerHTML = `&#9888; Hold for G-Max (${escapeHtml(gmaxTarget)} Not Owned)`;
    } else if (allDirectDuplicates) {
      actionBtn.className = 'btn';
      actionBtn.disabled = true;
      actionBtn.style.borderColor = hasUnownedGmaxOpt ? '#fbbf24' : '#f87171';
      actionBtn.style.color = hasUnownedGmaxOpt ? '#fbbf24' : '#f87171';
      actionBtn.style.background = hasUnownedGmaxOpt ? '#2a2012' : '#2a1215';
      actionBtn.innerHTML = hasUnownedGmaxOpt
        ? '&#9888; Requires G-Max Challenge (Direct Paths Owned)'
        : '&#9888; All Evolution Paths Owned (Cannot Proceed)';
    } else {
      // Multi-branch ranking: Pick strictly from directly evolvable unowned non-G-Max options
      let targetChoice = null;
      const unownedDirect = directOpts.filter(e => !e.isTargetOwned);
      if (unownedDirect.length > 0) {
        if (bestBranchName) {
          const matchedBest = unownedDirect.find(e => isSameEvoBranchTarget(e.fullTargetName || e.cleanOptName || '', bestBranchName));
          targetChoice = matchedBest ? matchedBest.cleanOptName : unownedDirect[0].cleanOptName;
        } else {
          targetChoice = unownedDirect[0].cleanOptName;
        }
      }
      if (!targetChoice && evaluatedOpts.length === 0 && bestBranchName && !/\bg-?max\b/i.test(bestBranchName)) {
        targetChoice = cleanEvolveOptionLabel(bestBranchName);
      }

      if (!targetChoice || /\bg-?max\b/i.test(targetChoice)) {
        const fallbackNext = getNextAllowableEvolvePokemon({ id: currentExcludeId, name: rawName });
        if (fallbackNext) {
          wireNextAllowableEvolveButton(actionBtn, fallbackNext, { prefix: 'Skip &amp; Evolve', closeModalFirst: true });
        } else {
          actionBtn.className = 'btn';
          actionBtn.disabled = true;
          actionBtn.style.borderColor = '#fbbf24';
          actionBtn.style.color = '#fbbf24';
          actionBtn.style.background = '#2a2012';
          actionBtn.innerHTML = '&#9888; Requires G-Max Challenge (Not Direct Evolve)';
        }
      } else {
        activeDirectTargetChoice = targetChoice;
        const defaultEvolveBtnHtml = `&#129516; Confirm Evolve into ${escapeHtml(targetChoice)}`;
        actionBtn.className = 'btn btn-accent';
        actionBtn.innerHTML = defaultEvolveBtnHtml;
        actionBtn.addEventListener('click', () => {
          if (delugeView) {
            if (typeof startAutoEvolveCycle === 'function') {
              startAutoEvolveCycle({
                pokemonId: currentExcludeId || (selectedEvoPoke && selectedEvoPoke.id) || null,
                name: rawName,
                targetBranch: targetChoice,
                level: card.level || 100
              });
            }
            actionBtn.innerHTML = '&#9203; Submitting Evolution...';
            actionBtn.disabled = true;
            delugeView.send('submit-modal-evolve', { targetBranch: targetChoice });
            updateStatus(`Submitting evolution into ${targetChoice}...`, '#388bfd');
            if (typeof setTimeout === 'function') {
              setTimeout(() => {
                if (actionBtn && actionBtn.isConnected && actionBtn.disabled) {
                  actionBtn.disabled = false;
                  actionBtn.innerHTML = defaultEvolveBtnHtml;
                }
              }, 3200);
            }
          }
        });
      }
    }
    aiInstantActionSlot.appendChild(actionBtn);

    if (typeof activeAutoEvolveCycle !== 'undefined' && activeAutoEvolveCycle && activeAutoEvolveCycle.active) {
      activeAutoEvolveCycle.awaitingPostConfirm = false;
      const branchValid = Boolean(hasAllowableDirectEvolution && activeDirectTargetChoice && !/\bg-?max\b/i.test(activeDirectTargetChoice));
      const candidateTrackId = currentExcludeId || matchedReadyId;
      if (typeof isEvoAutoEnabled === 'function' && !isEvoAutoEnabled()) {
        if (typeof stopAutoEvolveCycle === 'function') stopAutoEvolveCycle('Auto disabled');
      } else if (typeof isPendingOutgoingAutoTransition === 'function' && isPendingOutgoingAutoTransition(rawName, candidateTrackId)) {
        const pt = activeAutoEvolveCycle.pendingTransition;
        if (actionBtn && pt) {
          actionBtn.disabled = true;
          actionBtn.innerHTML = `&#9203; Auto-Next: ${escapeHtml(pt.toName)} &#8594; ${escapeHtml(pt.toTarget)}...`;
        }
      } else {
        const matchesCycle = (typeof matchesAutoEvolveCyclePokemon === 'function') && matchesAutoEvolveCyclePokemon(rawName, matchedReadyId);
        if (!matchesCycle) {
          if (typeof stopAutoEvolveCycle === 'function') stopAutoEvolveCycle('Different Pokemon opened');
        } else if (!branchValid) {
          activeAutoEvolveCycle.pendingTransition = null;
          if (typeof advanceAutoEvolveToNextBoxPokemon === 'function') {
            advanceAutoEvolveToNextBoxPokemon({
              excludeId: candidateTrackId || activeAutoEvolveCycle.pokemonId,
              excludeName: rawName,
              closeModalFirst: true,
              dismissBlockedOnQueueEnd: Boolean(!isGmaxChallengeOnly && !isBlockedForGmax && !hasUnownedGmaxOpt && !card.isLevelLocked),
              statusPrefix: `Auto-Evolve: Skipped blocked ${rawName || 'Pokemon'}, next`,
              buttonEl: actionBtn
            });
          } else if (typeof stopAutoEvolveCycle === 'function') {
            stopAutoEvolveCycle('No allowable direct evolution');
          }
        } else if (typeof scheduleAutoEvolveStep === 'function') {
          activeAutoEvolveCycle.pendingTransition = null;
        if (matchedReadyId && !activeAutoEvolveCycle.pokemonId) {
          activeAutoEvolveCycle.pokemonId = String(matchedReadyId);
        }
        activeAutoEvolveCycle.currentName = rawName;
        activeAutoEvolveCycle.targetBranch = activeDirectTargetChoice;
        activeAutoEvolveCycle.expectedEvolvedName = '';
        activeAutoEvolveCycle.level = card.level || activeAutoEvolveCycle.level || 100;
        const chosenBranch = activeDirectTargetChoice;
        const stepSig = `branch:${rawName}->${chosenBranch}`;
        const delayMs = 550 + Math.floor(Math.random() * 300);
        scheduleAutoEvolveStep(stepSig, delayMs, () => {
          if (!delugeView || typeof delugeView.send !== 'function') return;
          actionBtn.innerHTML = `&#9203; Auto-Evolving into ${escapeHtml(chosenBranch)}...`;
          actionBtn.disabled = true;
          delugeView.send('submit-modal-evolve', { targetBranch: chosenBranch });
          if (typeof updateStatus === 'function') {
            updateStatus(`Auto-Evolve: Confirming evolution into ${chosenBranch}...`, '#388bfd');
          }
          if (typeof setTimeout === 'function') {
            setTimeout(() => {
              if (actionBtn && actionBtn.isConnected && actionBtn.disabled) {
                actionBtn.disabled = false;
                actionBtn.innerHTML = `&#129516; Confirm Evolve into ${escapeHtml(chosenBranch)}`;
              }
            }, 4200);
          }
        });
        }
      }
    }
  }
}

function clearActiveEvoDecisionPanel(badgeText, chipText, emptyText) {
  if (typeof syncEvoAutoToggleUI === 'function') syncEvoAutoToggleUI();
  if (aiBattleOpponentBadge) {
    aiBattleOpponentBadge.textContent = badgeText || 'No Pending Evolutions';
    aiBattleOpponentBadge.style.color = '#8eaad0';
  }
  if (aiStatusChip) {
    aiStatusChip.textContent = chipText || 'All Clear';
    aiStatusChip.style.color = '#10b981';
  }
  if (aiTacticalBriefing) {
    aiTacticalBriefing.innerHTML = `<div style="color: #8eaad0; text-align: center; padding: 8px 6px; font-size: 10px; font-weight: 600; background: #0e1b30; border: 1px solid #1a283e; border-radius: 4px; box-shadow: none !important;">${escapeHtml(emptyText || 'No evolve-ready Pokemon')}</div>`;
  }
  if (aiInstantActionSlot) {
    aiInstantActionSlot.innerHTML = '';
    if ((typeof currentEvoFilter !== 'string') || currentEvoFilter === 'UNIQUE') {
      const emptyEvoBtn = document.createElement('button');
      emptyEvoBtn.type = 'button';
      emptyEvoBtn.id = 'aiEvolveActionBtn';
      emptyEvoBtn.className = 'btn';
      emptyEvoBtn.disabled = true;
      emptyEvoBtn.title = 'Disabled: No evolve-ready Pokemon available';
      emptyEvoBtn.style.cssText = 'width: 100%; height: 26px; font-size: 10.5px; font-weight: 700; justify-content: center; gap: 6px; box-shadow: none !important;';
      emptyEvoBtn.innerHTML = '&#129516; Evolve';
      aiInstantActionSlot.appendChild(emptyEvoBtn);
    }
  }
}

function handleEvolveCardClosed() {
  activeEvolveCardData = null;
  lastAnnouncedEvolveSignature = null;
  if (typeof syncEvoAutoToggleUI === 'function') syncEvoAutoToggleUI();
  if (selectedEvoPoke && (!Array.isArray(cachedEvolveReadyList) || !cachedEvolveReadyList.some(p => p && p.hasUnique && p.id === selectedEvoPoke.id && p.name === selectedEvoPoke.name))) {
    selectedEvoPoke = null;
  }
  const isAiPanelOpen = Boolean(typeof aiAssistantModal !== 'undefined' && aiAssistantModal && aiAssistantModal.style.display === 'flex');
  if (isAiPanelOpen) {
    renderEvolutionDecisionMakerUI({ reuseCache: true });
    if (typeof renderAiAssistantUI === 'function') {
      renderAiAssistantUI();
    }
  }
}

// =============================================================================
// EVOLUTION & ATTACK MOVES DECISION MAKER CONTROLLERS
// =============================================================================

function syncDupesTabHighlight(extraCount) {
  if (typeof evoFilterDupesBtn === 'undefined' || !evoFilterDupesBtn || !evoFilterDupesBtn.style) return;
  if (currentEvoFilter !== 'DUPES' && extraCount > 0) {
    evoFilterDupesBtn.style.borderColor = 'rgba(248, 113, 113, 0.45)';
    evoFilterDupesBtn.style.color = '#fca5a5';
  } else {
    evoFilterDupesBtn.style.borderColor = '';
    evoFilterDupesBtn.style.color = '';
  }
}

function setEvoFilter(filterType) {
  currentEvoFilter = filterType;
  if (evoFilterUniqueBtn) {
    evoFilterUniqueBtn.className = filterType === 'UNIQUE' ? 'btn btn-accent' : 'btn';
    evoFilterUniqueBtn.style.fontWeight = filterType === 'UNIQUE' ? '700' : '600';
  }
  if (evoFilterMegasBtn) {
    evoFilterMegasBtn.className = filterType === 'MEGAS' ? 'btn btn-accent' : 'btn';
    evoFilterMegasBtn.style.fontWeight = filterType === 'MEGAS' ? '700' : '600';
  }
  if (evoFilterAllBtn) {
    evoFilterAllBtn.className = filterType === 'ALL' ? 'btn btn-accent' : 'btn';
    evoFilterAllBtn.style.fontWeight = filterType === 'ALL' ? '700' : '600';
  }
  if (evoFilterBlockedBtn) {
    evoFilterBlockedBtn.className = filterType === 'BLOCKED' ? 'btn btn-accent' : 'btn';
    evoFilterBlockedBtn.style.fontWeight = filterType === 'BLOCKED' ? '700' : '600';
  }
  if (typeof evoFilterDupesBtn !== 'undefined' && evoFilterDupesBtn) {
    evoFilterDupesBtn.className = filterType === 'DUPES' ? 'btn btn-accent' : 'btn';
    evoFilterDupesBtn.style.fontWeight = filterType === 'DUPES' ? '700' : '600';
  }
  const extraCount = _cachedDupeGroups.reduce((sum, g) => sum + ((g && g.extraCount) || 0), 0);
  syncDupesTabHighlight(extraCount);
  if (typeof syncEvoAutoToggleUI === 'function') syncEvoAutoToggleUI();
  renderEvolutionDecisionMakerUI({ reuseCache: true });
}

function resetEvoUiScanState() {
  if (typeof disregardedEvoPokeIds !== 'undefined' && disregardedEvoPokeIds && typeof disregardedEvoPokeIds.clear === 'function') {
    disregardedEvoPokeIds.clear();
  }
  if (typeof disregardedEvoPokeNames !== 'undefined' && disregardedEvoPokeNames && typeof disregardedEvoPokeNames.clear === 'function') {
    disregardedEvoPokeNames.clear();
  }
  _evoUiCacheSignature = '';
}

function refreshEvolveBoxList() {
  resetEvoUiScanState();
  if (typeof startUnifiedFullBoxScan === 'function') {
    startUnifiedFullBoxScan('evolution');
    return;
  }
  loadTeamBuilderData();
  if (delugeView) {
    try {
      delugeView.send('check-evolve-card');
    } catch (_) {}
    if (scanStatusDot) scanStatusDot.style.background = '#388bfd';
    if (scanStatusBadge) {
      scanStatusBadge.style.color = '#388bfd';
      scanStatusBadge.textContent = 'Scanning live box...';
    }
    if (refreshEvoBoxBtn) {
      refreshEvoBoxBtn.disabled = true;
      refreshEvoBoxBtn.innerHTML = '&#9203; Scanning...';
    }
    updateStatus('Scanning and analyzing live DelugeRPG box for evolutions & moves...', '#388bfd');
    delugeView.send('start-scan-pokemon');
    return;
  }
  renderEvolutionDecisionMakerUI({ forceRefresh: true });
  updateStatus('Evolve-ready Pokemon box refreshed', '#10b981');
}

function selectEvolvePokemon(poke, branch) {
  if (!poke) return;
  selectedEvoPoke = poke;

  const targetBranch = branch || poke.bestBranch || (poke.branches && poke.branches[0]);
  if (!targetBranch) return;

  const targetName = targetBranch.fullName || targetBranch.name;
  const isDuplicate = Boolean(targetBranch.isDuplicate);

  const openSource = ((activeEvolveCardData && (activeEvolveCardData.sourcePokemon || activeEvolveCardData.fullName)) || '').toLowerCase().trim();
  const openTarget = ((activeEvolveCardData && (activeEvolveCardData.targetPokemon || activeEvolveCardData.fullName)) || '').toLowerCase().trim();
  const pNameLower = (poke.name || '').toLowerCase().trim();
  const branchLower = (targetName || '').toLowerCase().trim();
  const matchesActiveModal = Boolean(activeEvolveCardData && activeEvolveCardData.isOpen && (
    (openSource && (openSource === pNameLower || openSource === branchLower)) ||
    (openTarget && (openTarget === pNameLower || openTarget === branchLower))
  ));

  if (!matchesActiveModal && activeEvolveCardData) {
    activeEvolveCardData = null;
  }

  if (matchesActiveModal && activeEvolveCardData && activeEvolveCardData.isMoveSelection) {
    handleEvolveMoveSelection(activeEvolveCardData);
    return;
  }

  if (matchesActiveModal && activeEvolveCardData && activeEvolveCardData.isOpen && !activeEvolveCardData.isComplete) {
    handleEvolveCardDetected(activeEvolveCardData);
    return;
  }

  if (aiBattleOpponentBadge) {
    if (poke.isBlockedForGmax) {
      aiBattleOpponentBadge.innerHTML = `Hold for G-Max: ${escapeHtml(poke.name)}`;
      aiBattleOpponentBadge.style.color = '#fbbf24';
    } else {
      aiBattleOpponentBadge.innerHTML = escapeHtml(poke.name);
      aiBattleOpponentBadge.style.color = isDuplicate ? '#f87171' : '#10b981';
    }
  }

  if (aiStatusChip) {
    if (poke.isBlockedForGmax) {
      aiStatusChip.textContent = 'Hold for G-Max';
      aiStatusChip.style.color = '#fbbf24';
    } else {
      aiStatusChip.textContent = isDuplicate ? 'Duplicate Blocked' : '100% Unique';
      aiStatusChip.style.color = isDuplicate ? '#f87171' : '#10b981';
    }
  }

  if (aiTacticalBriefing) {
    const liveChoices = (activeEvolveCardData && activeEvolveCardData.isMoveSelection) ? {
        currentMoves: activeEvolveCardData.currentChoices || [],
        evolutionMoves: activeEvolveCardData.evolutionChoices || []
      } : {
        currentMoves: (poke.moves || []).map(m => (typeof m === 'string' ? m : (m && m.name ? m.name : ''))).filter(Boolean),
        evolutionMoves: targetBranch.keyMoves || []
      };

    const moveAnalysis = (activeEvolveCardData && activeEvolveCardData.isMoveSelection)
      ? ((evolutionEngine && typeof evolutionEngine.evaluateEvolutionMoveSelection === 'function')
          ? evolutionEngine.evaluateEvolutionMoveSelection(targetName, liveChoices, currentCollection)
          : { recommendedMoves: [], dropMoves: [], slotOrder: [] })
      : (targetBranch.moveAnalysis || ((evolutionEngine && typeof evolutionEngine.evaluateEvolutionMoveSelection === 'function')
          ? evolutionEngine.evaluateEvolutionMoveSelection(targetName, liveChoices, currentCollection)
          : { recommendedMoves: [], dropMoves: [], slotOrder: [] }));
    targetBranch.moveAnalysis = moveAnalysis;

    let recListHtml = '';
    (moveAnalysis.recommendedMoves || []).forEach((m, idx) => {
      recListHtml += `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 2px 0; border-top: 1px solid #1a283e;">
          <div style="font-size: 10px; font-weight: 600; color: #e0ecfa;">
            <span style="color: #8eaad0; margin-right: 4px;">${idx + 1}.</span>
            ${escapeHtml(m.name)}
            <span style="font-size: 9px; color: #8eaad0; margin-left: 3px;">(${m.power} Pwr)</span>
          </div>
          <div>
            ${m.isStab ? '<span style="font-size: 8px; font-weight: 700; color: #10b981; padding: 1px 3px; background: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 2px;">STAB</span>' : ''}
          </div>
        </div>
      `;
    });

    const typeStr = (targetBranch.types && targetBranch.types.length > 0) ? targetBranch.types.join('/') : 'Normal';

    let gmaxWarningHtml = '';
    if (poke.isBlockedForGmax) {
      gmaxWarningHtml = `
        <div style="font-size: 9.5px; font-weight: 700; color: #fbbf24; padding: 4px 6px; background: rgba(251, 191, 36, 0.12); border: 1px solid rgba(251, 191, 36, 0.3); border-radius: 3px; margin-bottom: 6px;">
          &#9888; HOLD FOR G-MAX: Evolving now consumes your base Pokemon before obtaining ${escapeHtml(poke.gmaxTarget || 'G-Max Form')}.
        </div>
      `;
    }

    aiTacticalBriefing.innerHTML = `
      <div style="background: #0e1b30; border: 1px solid ${poke.isBlockedForGmax ? '#fbbf24' : '#1a283e'}; border-radius: 4px; padding: 6px 8px; box-shadow: none !important;">
        ${gmaxWarningHtml}
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 3px;">
          <span style="font-size: 11px; font-weight: 700; color: #e0ecfa;">${escapeHtml(targetName)}</span>
          <span style="font-size: 9.5px; color: #8eaad0;">${targetBranch.bst ? (targetBranch.bst + ' BST &bull; ') : ''}<span style="color: #388bfd; font-weight: 600;">${escapeHtml(typeStr)}</span></span>
        </div>
        ${recListHtml}
      </div>
    `;
  }

  if (aiInstantActionSlot) {
    aiInstantActionSlot.innerHTML = '';

    if (activeEvolveCardData && activeEvolveCardData.isMoveSelection) {
      const applyBtn = document.createElement('button');
      applyBtn.type = 'button';
      applyBtn.className = 'btn btn-accent';
      applyBtn.style.cssText = 'width: 100%; height: 26px; font-size: 10.5px; font-weight: 700; justify-content: center; gap: 6px; box-shadow: none !important;';
      applyBtn.innerHTML = '&#9876; Auto-Select Best 4 Moves in Game';
      applyBtn.addEventListener('click', () => {
        const moveAnalysis = targetBranch.moveAnalysis;
        if (delugeView && moveAnalysis) {
          delugeView.send('apply-recommended-moves', {
            recommendedMoves: (moveAnalysis.recommendedMoves || []).map(m => m.name),
            dropMoves: (moveAnalysis.dropMoves || []).map(m => m.name),
            slot1: moveAnalysis.slotOrder ? moveAnalysis.slotOrder[0] : null
          });
          updateStatus('Applied recommended 4 moves to game form!', '#10b981');
        }
      });
      aiInstantActionSlot.appendChild(applyBtn);
    } else {
      const triggerBtn = document.createElement('button');
      triggerBtn.type = 'button';
      triggerBtn.style.cssText = 'width: 100%; height: 26px; font-size: 10.5px; font-weight: 700; justify-content: center; gap: 6px; box-shadow: none !important;';

      const isSelectedBlocked = Boolean(poke.isBlockedForGmax || /\bg-?max\b/i.test(targetName) || isDuplicate || !poke.hasUnique);
      const nextAllowableFromSelect = isSelectedBlocked
        ? getNextAllowableEvolvePokemon({ id: poke.id, name: poke.name })
        : null;

      if (isSelectedBlocked && nextAllowableFromSelect) {
        wireNextAllowableEvolveButton(triggerBtn, nextAllowableFromSelect, {
          prefix: 'Next Allowable',
          closeModalFirst: Boolean(activeEvolveCardData && activeEvolveCardData.isOpen)
        });
      } else if (poke.isBlockedForGmax) {
        triggerBtn.className = 'btn';
        triggerBtn.disabled = true;
        triggerBtn.style.borderColor = '#fbbf24';
        triggerBtn.style.color = '#fbbf24';
        triggerBtn.style.background = '#2a2012';
        triggerBtn.innerHTML = `&#9888; Hold for G-Max (${escapeHtml(poke.gmaxTarget || 'G-Max')} Not Owned)`;
      } else if (/\bg-?max\b/i.test(targetName)) {
        triggerBtn.className = 'btn';
        triggerBtn.disabled = true;
        triggerBtn.style.borderColor = '#fbbf24';
        triggerBtn.style.color = '#fbbf24';
        triggerBtn.style.background = '#2a2012';
        triggerBtn.innerHTML = '&#9888; Requires G-Max Challenge (Not Direct Evolve)';
      } else if (isDuplicate || !poke.hasUnique) {
        triggerBtn.className = 'btn';
        triggerBtn.disabled = true;
        triggerBtn.style.borderColor = '#f87171';
        triggerBtn.style.color = '#f87171';
        triggerBtn.style.background = '#2a1215';
        triggerBtn.innerHTML = '&#9888; Evolution Already Owned (Duplicate)';
      } else {
        triggerBtn.className = 'btn btn-accent';
        triggerBtn.innerHTML = `&#129516; Evolve into ${escapeHtml(targetName)}`;
        triggerBtn.addEventListener('click', () => {
          if (delugeView) {
            const autoStarted = (typeof startAutoEvolveCycle === 'function') && startAutoEvolveCycle({
              pokemonId: poke.id,
              name: poke.name,
              targetBranch: targetName,
              level: poke.level
            });
            triggerBtn.disabled = true;
            triggerBtn.innerHTML = '&#9203; Opening Evolve Modal...';
            delugeView.send('trigger-evolve-pokemon', {
              pokemonId: poke.id,
              name: poke.name,
              level: poke.level,
              types: poke.types,
              variant: poke.variant,
              targetBranch: targetName,
              closeModalFirst: Boolean(
                activeEvolveCardData && activeEvolveCardData.isOpen &&
                (activeEvolveCardData.isComplete || (activeEvolveCardData.fullName || '').toLowerCase().trim() !== (poke.name || '').toLowerCase().trim())
              ),
              managedByHostAuto: Boolean(autoStarted)
            });
            if (autoStarted && typeof markAutoEvolveAwaitingOpen === 'function') {
              markAutoEvolveAwaitingOpen();
            }
            updateStatus(`Opening evolve modal for ${poke.name}...`, '#388bfd');
            setTimeout(() => {
              if (triggerBtn && triggerBtn.disabled) {
                triggerBtn.disabled = false;
                triggerBtn.innerHTML = `&#129516; Evolve into ${escapeHtml(targetName)}`;
              }
            }, 6000);
          }
        });
      }
      aiInstantActionSlot.appendChild(triggerBtn);
    }
  }

  // Highlight active item card in list
  if (evoReadyList) {
    const cards = evoReadyList.querySelectorAll('.evo-item-card');
    cards.forEach(c => {
      if (c.getAttribute('data-poke-id') === poke.id) {
        c.style.borderColor = '#388bfd';
        c.style.background = '#0c182c';
      } else {
        c.style.borderColor = '#1a283e';
        c.style.background = '#070e1a';
      }
    });
  }
}

function selectDuplicatePokemon(group, copy) {
  if (!group || !copy) return;
  _selectedDupeGroupKey = group.key || '';
  _selectedDupePokeId = String(copy.id || '');
  if (typeof selectedDupeGroupKey !== 'undefined') selectedDupeGroupKey = _selectedDupeGroupKey;
  if (typeof selectedDupePokeId !== 'undefined') selectedDupePokeId = _selectedDupePokeId;

  if (evoReadyList && typeof evoReadyList.querySelectorAll === 'function') {
    const groupCards = evoReadyList.querySelectorAll('.dupe-group-card');
    groupCards.forEach(gc => {
      const isMatch = gc.getAttribute('data-dupe-key') === _selectedDupeGroupKey;
      gc.style.borderColor = isMatch ? '#388bfd' : '#1a283e';
    });
    const copyRows = evoReadyList.querySelectorAll('.dupe-copy-row');
    copyRows.forEach(cr => {
      const isMatch = cr.getAttribute('data-dupe-key') === _selectedDupeGroupKey && cr.getAttribute('data-poke-id') === _selectedDupePokeId;
      cr.style.borderColor = isMatch ? '#388bfd' : '#1a283e';
      cr.style.background = isMatch ? '#0c182c' : '#0b1526';
    });
  }

  const liveBattleActive = Boolean(typeof activeAiBattleData !== 'undefined' && activeAiBattleData && activeAiBattleData.isInActiveBattle);
  const liveModalOpen = Boolean(typeof activeEvolveCardData !== 'undefined' && activeEvolveCardData && activeEvolveCardData.isOpen);
  if (liveBattleActive || liveModalOpen) return;

  if (aiBattleOpponentBadge) {
    aiBattleOpponentBadge.textContent = `${copy.name}${copy.id ? ' (#' + copy.id + ')' : ''}`;
    aiBattleOpponentBadge.style.color = copy.dupeRole === 'KEEP' ? '#10b981' : '#f87171';
  }
  if (aiStatusChip) {
    if (copy.inTeam) {
      aiStatusChip.textContent = 'In Active Team';
      aiStatusChip.style.color = '#388bfd';
    } else if (copy.dupeRole === 'KEEP') {
      aiStatusChip.textContent = 'Suggested Keep';
      aiStatusChip.style.color = '#10b981';
    } else {
      aiStatusChip.textContent = `Extra Copy (${group.count}x)`;
      aiStatusChip.style.color = '#f87171';
    }
  }

  if (aiInstantActionSlot) {
    aiInstantActionSlot.innerHTML = '';

    const row1 = document.createElement('div');
    row1.style.cssText = 'display: grid; grid-template-columns: 1.25fr 1fr 1.1fr 1fr; gap: 4px; width: 100%;';

    const makeDupeBtn = (id, cls, html, extraStyle, disabled) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.id = id;
      b.className = cls;
      b.disabled = Boolean(disabled);
      b.style.cssText = `height: 26px; font-size: 9.5px; font-weight: 700; padding: 0 3px; justify-content: center; gap: 3px; white-space: nowrap; box-shadow: none !important; ${extraStyle || ''}`;
      b.innerHTML = html;
      return b;
    };

    const locateBtn = makeDupeBtn('dupeLocateBtn', 'btn btn-accent', '&#128269; Locate', '', false);
    locateBtn.addEventListener('click', () => {
      if (typeof delugeView !== 'undefined' && delugeView && typeof delugeView.send === 'function') {
        delugeView.send('trigger-duplicate-box-action', { action: 'locate', pokemonId: copy.id, name: copy.name });
        if (typeof updateStatus === 'function') updateStatus(`Locating ${copy.name} (#${copy.id})...`, '#388bfd');
      }
    });

    const tradeBtn = makeDupeBtn('dupeTradeBtn', 'btn', '&#8644; Trade', '', copy.inTeam);
    tradeBtn.addEventListener('click', () => {
      if (typeof delugeView !== 'undefined' && delugeView && typeof delugeView.send === 'function') {
        delugeView.send('trigger-duplicate-box-action', { action: 'trade', pokemonId: copy.id, name: copy.name });
        if (typeof updateStatus === 'function') updateStatus(`Opening Trade for ${copy.name} (#${copy.id})...`, '#388bfd');
      }
    });

    const qTradeBtn = makeDupeBtn('dupeQuickTradeBtn', 'btn', '&#9889; Q-Trade', '', copy.inTeam);
    qTradeBtn.addEventListener('click', () => {
      if (typeof delugeView !== 'undefined' && delugeView && typeof delugeView.send === 'function') {
        delugeView.send('trigger-duplicate-box-action', { action: 'quicktrade', pokemonId: copy.id, name: copy.name });
        if (typeof updateStatus === 'function') updateStatus(`Opening Quick Trade for ${copy.name} (#${copy.id})...`, '#388bfd');
      }
    });

    const releaseBtn = makeDupeBtn('dupeReleaseBtn', 'btn', '&#128465; Release', 'border-color: rgba(248, 113, 113, 0.45); color: #f87171;', copy.inTeam);
    releaseBtn.addEventListener('click', () => {
      if (typeof delugeView !== 'undefined' && delugeView && typeof delugeView.send === 'function') {
        delugeView.send('trigger-duplicate-box-action', { action: 'release', pokemonId: copy.id, name: copy.name });
        if (typeof updateStatus === 'function') updateStatus(`Opening Release for ${copy.name} (#${copy.id})...`, '#f87171');
      }
    });

    row1.appendChild(locateBtn);
    row1.appendChild(tradeBtn);
    row1.appendChild(qTradeBtn);
    row1.appendChild(releaseBtn);
    aiInstantActionSlot.appendChild(row1);

    const row2 = document.createElement('div');
    row2.style.cssText = 'display: flex; gap: 4px; width: 100%;';

    if (copy.canEvolve) {
      const evoBtn = document.createElement('button');
      evoBtn.type = 'button';
      evoBtn.id = 'dupeEvolveBtn';
      evoBtn.className = 'btn';
      evoBtn.style.cssText = 'flex: 1; height: 24px; font-size: 9.5px; font-weight: 700; justify-content: center; gap: 3px; box-shadow: none !important;';
      evoBtn.innerHTML = '&#129516; Evolve';
      evoBtn.addEventListener('click', () => {
        if (typeof delugeView !== 'undefined' && delugeView && typeof delugeView.send === 'function') {
          delugeView.send('trigger-evolve-pokemon', {
            pokemonId: copy.id,
            name: copy.name,
            level: copy.level || 100,
            types: copy.types || [],
            variant: copy.variant || 'Normal'
          });
          if (typeof updateStatus === 'function') updateStatus(`Opening Evolve for ${copy.name} (#${copy.id})...`, '#388bfd');
        }
      });
      row2.appendChild(evoBtn);
    }

    const movesBtn = document.createElement('button');
    movesBtn.type = 'button';
    movesBtn.id = 'dupeMovesBtn';
    movesBtn.className = 'btn';
    movesBtn.style.cssText = 'flex: 1; height: 24px; font-size: 9.5px; font-weight: 700; justify-content: center; gap: 3px; box-shadow: none !important;';
    movesBtn.innerHTML = '&#9876; Moves';
    movesBtn.addEventListener('click', () => {
      if (typeof delugeView !== 'undefined' && delugeView && typeof delugeView.send === 'function') {
        delugeView.send('trigger-change-attack', {
          pokemonId: copy.id,
          name: copy.name,
          level: copy.level || 100,
          types: copy.types || []
        });
        if (typeof updateStatus === 'function') updateStatus(`Opening Change Moves for ${copy.name} (#${copy.id})...`, '#388bfd');
      }
    });
    row2.appendChild(movesBtn);

    const copyIdBtn = document.createElement('button');
    copyIdBtn.type = 'button';
    copyIdBtn.id = 'dupeCopyIdBtn';
    copyIdBtn.className = 'btn';
    copyIdBtn.style.cssText = 'flex: 1; height: 24px; font-size: 9.5px; font-weight: 700; justify-content: center; gap: 3px; box-shadow: none !important;';
    const defaultCopyIdHtml = `&#128203; #${escapeHtml(copy.id || '--')}`;
    copyIdBtn.innerHTML = defaultCopyIdHtml;
    copyIdBtn.addEventListener('click', () => {
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(String(copy.id || '')).catch(() => {});
        }
      } catch (_) {}
      copyIdBtn.innerHTML = '&#10003; Copied';
      if (typeof setTimeout === 'function') {
        setTimeout(() => {
          if (copyIdBtn && copyIdBtn.isConnected) copyIdBtn.innerHTML = defaultCopyIdHtml;
        }, 1100);
      }
    });
    row2.appendChild(copyIdBtn);

    aiInstantActionSlot.appendChild(row2);
  }

  if (aiTacticalBriefing) {
    const typeStr = (group.types && group.types.length > 0) ? group.types.join('/') : 'Normal';
    aiTacticalBriefing.innerHTML = '';
    const box = document.createElement('div');
    box.style.cssText = 'background: #0e1b30; border: 1px solid #1a283e; border-radius: 4px; padding: 6px 8px; display: flex; flex-direction: column; gap: 4px; box-shadow: none !important;';

    const header = document.createElement('div');
    header.style.cssText = 'display: flex; justify-content: space-between; align-items: center; padding-bottom: 3px; border-bottom: 1px solid #1a283e;';
    header.innerHTML = `
      <span style="font-size: 11px; font-weight: 700; color: #e0ecfa;">${escapeHtml(group.displayName)}</span>
      <span style="font-size: 9px; color: #8eaad0;">${escapeHtml(typeStr)} &bull; ${group.count} Copies</span>
    `;
    box.appendChild(header);

    (group.copies || []).forEach((c, idx) => {
      const isActive = String(c.id || '') === String(copy.id || '');
      const moveNames = (Array.isArray(c.moves) ? c.moves : []).map(m => (typeof m === 'string' ? m : (m && m.name ? m.name : ''))).filter(Boolean).join(', ') || 'No moves';
      const badgeColor = c.inTeam ? '#388bfd' : (c.dupeRole === 'KEEP' ? '#10b981' : '#f87171');
      const badgeBg = c.inTeam ? 'rgba(56, 139, 253, 0.15)' : (c.dupeRole === 'KEEP' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(248, 81, 73, 0.15)');
      const badgeBorder = c.inTeam ? 'rgba(56, 139, 253, 0.35)' : (c.dupeRole === 'KEEP' ? 'rgba(16, 185, 129, 0.35)' : 'rgba(248, 81, 73, 0.35)');
      const badgeText = c.inTeam ? 'IN TEAM' : (c.dupeRole === 'KEEP' ? 'KEEP' : 'EXTRA');

      const row = document.createElement('div');
      row.className = 'dupe-brief-row';
      row.style.cssText = `display: flex; justify-content: space-between; align-items: center; gap: 6px; padding: 4px 6px; border: 1px solid ${isActive ? '#388bfd' : '#1a283e'}; border-radius: 3px; background: ${isActive ? '#0c182c' : '#0b1526'}; cursor: pointer; box-shadow: none !important;`;
      row.innerHTML = `
        <div style="min-width: 0; flex: 1;">
          <div style="font-size: 9.5px; font-weight: 700; color: #e0ecfa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
            #${idx + 1} &bull; Lv ${c.level || 1} &bull; <span style="color: #8eaad0;">ID: ${escapeHtml(c.id || '--')}</span>
          </div>
          <div style="font-size: 8.5px; color: #8eaad0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
            ${escapeHtml(moveNames)}
          </div>
        </div>
        <span style="flex-shrink: 0; font-size: 8px; font-weight: 700; color: ${badgeColor}; padding: 1px 4px; background: ${badgeBg}; border: 1px solid ${badgeBorder}; border-radius: 2px;">${badgeText}</span>
      `;
      row.addEventListener('click', () => selectDuplicatePokemon(group, c));
      box.appendChild(row);
    });

    aiTacticalBriefing.appendChild(box);
  }
}

function renderDuplicateGroupCard(group) {
  const isGroupSelected = group.key === _selectedDupeGroupKey;
  const card = document.createElement('div');
  card.className = 'evo-item-card dupe-group-card';
  card.setAttribute('data-dupe-key', group.key);
  card.style.cssText = `
    background: #070e1a;
    border: 1px solid ${isGroupSelected ? '#388bfd' : '#1a283e'};
    border-radius: 4px;
    padding: 6px 8px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    box-shadow: none !important;
  `;

  const spriteHtml = group.sprite
    ? `<img src="${escapeHtml(group.sprite)}" loading="lazy" style="width: 24px; height: 24px; image-rendering: pixelated; object-fit: contain; flex-shrink: 0;" onerror="this.style.display='none';">`
    : '';
  const typeStr = (group.types && group.types.length > 0) ? group.types.join('/') : 'Normal';

  const hdr = document.createElement('div');
  hdr.style.cssText = 'display: flex; justify-content: space-between; align-items: center; gap: 6px;';
  hdr.innerHTML = `
    <div style="display: flex; align-items: center; gap: 6px; min-width: 0;">
      ${spriteHtml}
      <div style="min-width: 0;">
        <div style="font-size: 10.5px; font-weight: 700; color: #e0ecfa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(group.displayName)}</div>
        <div style="font-size: 8.5px; color: #8eaad0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(typeStr)}</div>
      </div>
    </div>
    <span style="flex-shrink: 0; font-size: 8.5px; font-weight: 700; color: #f87171; padding: 1px 5px; background: rgba(248, 81, 73, 0.15); border: 1px solid rgba(248, 81, 73, 0.35); border-radius: 3px;">x${group.count} (+${group.extraCount})</span>
  `;
  card.appendChild(hdr);

  (group.copies || []).forEach((c, idx) => {
    const isCopySelected = isGroupSelected && String(c.id || '') === _selectedDupePokeId;
    const movePreview = (Array.isArray(c.moves) ? c.moves : []).map(m => (typeof m === 'string' ? m : (m && m.name ? m.name : ''))).filter(Boolean).join(', ') || 'No moves';
    const badgeColor = c.inTeam ? '#388bfd' : (c.dupeRole === 'KEEP' ? '#10b981' : '#f87171');
    const badgeBg = c.inTeam ? 'rgba(56, 139, 253, 0.15)' : (c.dupeRole === 'KEEP' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(248, 81, 73, 0.15)');
    const badgeBorder = c.inTeam ? 'rgba(56, 139, 253, 0.35)' : (c.dupeRole === 'KEEP' ? 'rgba(16, 185, 129, 0.35)' : 'rgba(248, 81, 73, 0.35)');
    const badgeText = c.inTeam ? 'IN TEAM' : (c.dupeRole === 'KEEP' ? 'KEEP' : 'EXTRA');

    const row = document.createElement('div');
    row.className = 'dupe-copy-row';
    row.setAttribute('data-dupe-key', group.key);
    row.setAttribute('data-poke-id', String(c.id || ''));
    row.style.cssText = `
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
      padding: 4px 6px;
      border: 1px solid ${isCopySelected ? '#388bfd' : '#1a283e'};
      border-radius: 3px;
      background: ${isCopySelected ? '#0c182c' : '#0b1526'};
      cursor: pointer;
      box-shadow: none !important;
    `;
    row.innerHTML = `
      <div style="min-width: 0; flex: 1;">
        <div style="font-size: 9.5px; font-weight: 700; color: #e0ecfa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
          #${idx + 1} &bull; Lv ${c.level || 1} &bull; <span style="color: #8eaad0;">#${escapeHtml(c.id || '--')}</span>
        </div>
        <div style="font-size: 8.5px; color: #8eaad0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(movePreview)}</div>
      </div>
      <div style="display: flex; align-items: center; gap: 4px; flex-shrink: 0;">
        <span style="font-size: 8px; font-weight: 700; color: ${badgeColor}; padding: 1px 4px; background: ${badgeBg}; border: 1px solid ${badgeBorder}; border-radius: 2px;">${badgeText}</span>
        <button type="button" class="btn dupe-inline-locate" style="height: 20px; font-size: 8.5px; font-weight: 700; padding: 0 5px; box-shadow: none !important;">Locate</button>
      </div>
    `;
    row.addEventListener('click', () => selectDuplicatePokemon(group, c));
    const locBtn = row.querySelector ? row.querySelector('.dupe-inline-locate') : null;
    if (locBtn) {
      locBtn.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        selectDuplicatePokemon(group, c);
        if (typeof delugeView !== 'undefined' && delugeView && typeof delugeView.send === 'function') {
          delugeView.send('trigger-duplicate-box-action', { action: 'locate', pokemonId: c.id, name: c.name });
        }
      });
    }
    card.appendChild(row);
  });

  return card;
}

function selectPokemonForMoves(poke) {
  if (!poke) return;
  selectedMegaPoke = poke;
  selectedMovesPoke = poke;

  const isLookup = Boolean(poke.isLookup);
  const flawsCount = poke.moveCritique ? poke.moveCritique.length : 0;
  const isFlawed = poke.moveStatus === 'NEEDS_OPTIMIZATION' || flawsCount > 0;
  const isCanImprove = poke.moveStatus === 'CAN_IMPROVE';

  if (aiBattleOpponentBadge) {
    if (isLookup) {
      aiBattleOpponentBadge.innerHTML = `${escapeHtml(poke.name)} [Strategy Lookup]`;
      aiBattleOpponentBadge.style.color = '#388bfd';
    } else {
      aiBattleOpponentBadge.innerHTML = `${escapeHtml(poke.name)} [Lv ${poke.level || 100}]`;
      aiBattleOpponentBadge.style.color = isFlawed ? '#f87171' : (isCanImprove ? '#d29922' : '#10b981');
    }
  }

  if (aiStatusChip) {
    if (isLookup) {
      aiStatusChip.textContent = 'Species Lookup';
      aiStatusChip.style.color = '#388bfd';
    } else if (isFlawed) {
      aiStatusChip.textContent = 'Flawed Moves';
      aiStatusChip.style.color = '#f87171';
    } else if (isCanImprove) {
      aiStatusChip.textContent = 'Can Improve';
      aiStatusChip.style.color = '#d29922';
    } else {
      aiStatusChip.textContent = 'Optimal Moves';
      aiStatusChip.style.color = '#10b981';
    }
  }

  if (aiTacticalBriefing) {
    let equippedHtml = '';
    if (Array.isArray(poke.currentMoves) && poke.currentMoves.length > 0) {
      poke.currentMoves.forEach((mName, idx) => {
        const flawObj = (poke.moveCritique || []).find(c => c.move.toLowerCase() === mName.toLowerCase());
        const res = teamEngine.resolveMove(mName);
        const isStab = (poke.types || []).some(t => t.toLowerCase() === (res.type || '').toLowerCase());
        const pwr = res.power || 0;
        const flawTag = flawObj
          ? `<span style="font-size: 8px; font-weight: 700; color: #f87171; padding: 1px 3px; background: rgba(248,81,73,0.15); border: 1px solid rgba(248,81,73,0.3); border-radius: 2px;">FLAW</span>`
          : (isStab ? `<span style="font-size: 8px; font-weight: 700; color: #10b981; padding: 1px 3px; background: rgba(16,185,129,0.15); border: 1px solid rgba(16,185,129,0.3); border-radius: 2px;">STAB</span>` : '');

        equippedHtml += `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 2px 0; border-top: 1px solid #1a283e; font-size: 9.5px;">
            <div style="color: ${flawObj ? '#ff7b72' : '#e0ecfa'}; font-weight: 600;">
              <span style="color: #8eaad0; margin-right: 3px;">[Slot ${idx + 1}]</span>
              ${escapeHtml(mName)}
              <span style="font-size: 8.5px; color: #8eaad0; margin-left: 2px;">(${escapeHtml(res.type || 'Normal')} ${pwr} Pwr)</span>
            </div>
            <div>${flawTag}</div>
          </div>
        `;
      });
    }

    let recListHtml = '';
    (poke.optimalMoves || []).forEach((m, idx) => {
      const isStab = (poke.types || []).some(t => t.toLowerCase() === (m.type || '').toLowerCase());
      recListHtml += `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 2px 0; border-top: 1px solid #1a283e;">
          <div style="font-size: 10px; font-weight: 600; color: #e0ecfa;">
            <span style="color: #388bfd; font-weight: 700; margin-right: 4px;">[Slot ${idx + 1}]</span>
            ${escapeHtml(m.name)}
            <span style="font-size: 9px; color: #8eaad0; margin-left: 3px;">(${escapeHtml(m.type)}) [${m.power} Pwr]</span>
          </div>
          <div>
            ${isStab ? '<span style="font-size: 8px; font-weight: 700; color: #10b981; padding: 1px 3px; background: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 2px;">STAB</span>' : ''}
          </div>
        </div>
      `;
    });

    const typeStr = (poke.types && poke.types.length > 0) ? poke.types.join('/') : 'Normal';
    const isInversePoke = Boolean(teamEngine && typeof teamEngine.isNegativePokemon === 'function' && teamEngine.isNegativePokemon(poke));
    const modeTag = isInversePoke ? ' &bull; <span style="color: #a371f7; font-weight: 700;">Inverse</span>' : '';
    const headerSub = isLookup
      ? `<span style="color: #388bfd; font-weight: 600;">${escapeHtml(typeStr)}</span>${modeTag}`
      : `Lv ${poke.level || 100} &bull; <span style="color: #388bfd; font-weight: 600;">${escapeHtml(typeStr)}</span>${modeTag}`;

    const equippedSection = equippedHtml
      ? `<div style="font-size: 8.5px; font-weight: 700; color: #566e96; text-transform: uppercase; margin-bottom: 2px;">CURRENT EQUIPPED MOVES</div>${equippedHtml}`
      : '';

    aiTacticalBriefing.innerHTML = `
      <div style="background: #0e1b30; border: 1px solid #1a283e; border-radius: 4px; padding: 6px 8px; box-shadow: none !important;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
          <span style="font-size: 11px; font-weight: 700; color: #e0ecfa;">${escapeHtml(poke.name)}</span>
          <span style="font-size: 9.5px; color: #8eaad0;">${headerSub}</span>
        </div>
        ${equippedSection}
        <div style="font-size: 8.5px; font-weight: 700; color: #566e96; text-transform: uppercase; margin-top: ${equippedHtml ? '5px' : '2px'}; margin-bottom: 2px;">RECOMMENDED 4 ATTACKS</div>
        ${recListHtml}
      </div>
    `;
  }

  if (aiInstantActionSlot) {
    aiInstantActionSlot.innerHTML = '';

    if (activeEvolveCardData && activeEvolveCardData.isMoveSelection) {
      const applyBtn = document.createElement('button');
      applyBtn.type = 'button';
      applyBtn.className = 'btn btn-accent';
      applyBtn.style.cssText = 'width: 100%; height: 26px; font-size: 10.5px; font-weight: 700; justify-content: center; gap: 6px; box-shadow: none !important;';
      applyBtn.innerHTML = '&#9876; Auto-Select Best 4 Moves in Game';
      applyBtn.addEventListener('click', () => {
        if (delugeView && poke.optimalMoves) {
          const top4Names = poke.optimalMoves.map(m => m.name);
          const dropNames = (poke.currentMoves || []).filter(m => !top4Names.map(x => x.toLowerCase()).includes(m.toLowerCase()));
          delugeView.send('apply-recommended-moves', {
            recommendedMoves: top4Names,
            dropMoves: dropNames,
            slot1: top4Names[0] || null,
            isChangeAttackPage: !!(activeEvolveCardData && activeEvolveCardData.isChangeAttackPage)
          });
          updateStatus('Applied recommended 4 moves to game form!', '#10b981');
        }
      });
      aiInstantActionSlot.appendChild(applyBtn);
    } else if (poke.id) {
      const changeBtn = document.createElement('button');
      changeBtn.type = 'button';
      changeBtn.className = 'btn btn-accent';
      changeBtn.style.cssText = 'width: 100%; height: 26px; font-size: 10.5px; font-weight: 700; justify-content: center; gap: 6px; box-shadow: none !important;';
      changeBtn.innerHTML = `&#9876; Change Moves in Game (${escapeHtml(poke.name)})`;
      changeBtn.addEventListener('click', () => {
        if (delugeView) {
          delugeView.send('trigger-change-attack', {
            pokemonId: poke.id,
            name: poke.name,
            level: poke.level || 100,
            types: poke.types || []
          });
          updateStatus(`Opening Change Moves for ${poke.name}...`, '#388bfd');
        }
      });
      aiInstantActionSlot.appendChild(changeBtn);
    }
  }

  if (evoReadyList) {
    const cards = evoReadyList.querySelectorAll('.evo-item-card');
    cards.forEach(c => {
      if (c.getAttribute('data-poke-id') === poke.id) {
        c.style.borderColor = '#388bfd';
        c.style.background = '#0c182c';
      } else {
        c.style.borderColor = '#1a283e';
        c.style.background = '#070e1a';
      }
    });
  }
}

const selectMegaPokemon = selectPokemonForMoves;

function renderMoveItemCard(item) {
  const isSelected = Boolean(selectedMovesPoke && selectedMovesPoke.id === item.id);
  const card = document.createElement('div');
  card.className = 'evo-item-card';
  card.setAttribute('data-poke-id', item.id);
  card.style.cssText = `
    background: ${isSelected ? '#0c182c' : '#070e1a'};
    border: 1px solid ${isSelected ? '#388bfd' : '#1a283e'};
    border-radius: 4px;
    padding: 6px 8px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    cursor: pointer;
    box-shadow: none !important;
    transition: border-color 0.12s ease;
  `;

  let statusBadgeHtml = '';
  if (item.moveStatus === 'NEEDS_OPTIMIZATION') {
    const fCount = item.flawsCount || (item.moveCritique ? item.moveCritique.length : 1);
    statusBadgeHtml = `<span style="font-size: 8.5px; font-weight: 700; color: #f87171; padding: 1px 4px; background: rgba(248, 81, 73, 0.15); border: 1px solid rgba(248, 81, 73, 0.3); border-radius: 3px;">&#9888; ${fCount} FLAWS</span>`;
  } else if (item.moveStatus === 'CAN_IMPROVE') {
    statusBadgeHtml = `<span style="font-size: 8.5px; font-weight: 700; color: #d29922; padding: 1px 4px; background: rgba(210, 153, 34, 0.15); border: 1px solid rgba(210, 153, 34, 0.3); border-radius: 3px;">CAN IMPROVE</span>`;
  } else {
    statusBadgeHtml = `<span style="font-size: 8.5px; font-weight: 700; color: #10b981; padding: 1px 4px; background: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 3px;">OPTIMAL</span>`;
  }

  const spriteHtml = item.sprite
    ? `<img src="${escapeHtml(item.sprite)}" loading="lazy" style="width: 24px; height: 24px; image-rendering: pixelated; object-fit: contain; flex-shrink: 0;" onerror="this.style.display='none';">`
    : '';

  const movesPreview = (item.currentMoves || []).slice(0, 3).join(', ');

  card.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px;">
      <div style="display: flex; align-items: center; gap: 6px; min-width: 0;">
        ${spriteHtml}
        <div style="min-width: 0;">
          <div style="font-size: 10.5px; font-weight: 700; color: #e0ecfa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
            ${escapeHtml(item.name)}
          </div>
          <div style="font-size: 9px; color: #8eaad0;">
            Lv ${item.level || 100} &bull; <span style="color: #388bfd;">${escapeHtml((item.types || []).join('/'))}</span>
          </div>
        </div>
      </div>
      <div style="flex-shrink: 0; text-align: right;">
        ${statusBadgeHtml}
      </div>
    </div>
    <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 3px; border-top: 1px solid #142033; font-size: 9px;">
      <div style="color: #8eaad0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 58%; font-size: 8.5px;" title="${escapeHtml((item.currentMoves || []).join(', '))}">
        ${escapeHtml(movesPreview)}${(item.currentMoves || []).length > 3 ? '...' : ''}
      </div>
      <div style="display: flex; gap: 3px;">
        <button type="button" class="btn btn-inspect-moves" style="height: 20px; font-size: 9px; font-weight: 600; padding: 0 6px; box-shadow: none !important;">Moves</button>
        <button type="button" class="btn btn-accent btn-action-change-moves" style="height: 20px; font-size: 9px; font-weight: 700; padding: 0 6px; box-shadow: none !important;">Change</button>
      </div>
    </div>
  `;

  card.addEventListener('click', (e) => {
    if (e.target && e.target.classList.contains('btn-action-change-moves')) {
      e.stopPropagation();
      selectPokemonForMoves(item);
      if (delugeView && item.id) {
        delugeView.send('trigger-change-attack', {
          pokemonId: item.id,
          name: item.name,
          level: item.level || 100,
          types: item.types || []
        });
        updateStatus(`Opening Change Moves for ${item.name}...`, '#388bfd');
      }
      return;
    }
    selectPokemonForMoves(item);
  });

  const movesBtn = card.querySelector('.btn-inspect-moves');
  if (movesBtn) {
    movesBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      selectPokemonForMoves(item);
    });
  }

  return card;
}

let _evoUiCacheSignature = '';
let cachedFlawedList = [];
const EVO_LIST_PAGE_SIZE = 80;

function computeEvoCollectionSignature(col) {
  if (!Array.isArray(col) || col.length === 0) return 'empty';
  const parts = [String(col.length), String(disregardedEvoPokeIds.size), String(disregardedEvoPokeNames.size)];
  for (let i = 0; i < col.length; i++) {
    const p = col[i];
    if (!p) continue;
    const moves = Array.isArray(p.moves) ? p.moves : [];
    const movesSig = moves.map(m => (typeof m === 'string' ? m : (m && m.name ? m.name : ''))).join(',');
    parts.push(`${p.id || ''}|${p.name || ''}|${p.variant || ''}|${p.level || 1}|${p.inTeam ? '1' : '0'}|${p.canEvolve === false ? '0' : '1'}|${movesSig}|${Array.isArray(p.actualEvoTargets) ? p.actualEvoTargets.join(',') : ''}|${Array.isArray(p.pokedexCaughtTargets) ? p.pokedexCaughtTargets.join(',') : ''}`);
  }
  return parts.join(';');
}

function appendPaginatedCards(container, items, renderCardFn, tailNode) {
  if (!container) return;
  let renderedCount = 0;
  const renderBatch = () => {
    const end = Math.min(renderedCount + EVO_LIST_PAGE_SIZE, items.length);
    const useFrag = typeof document !== 'undefined' && typeof document.createDocumentFragment === 'function';
    const target = useFrag ? document.createDocumentFragment() : container;
    for (let i = renderedCount; i < end; i++) {
      target.appendChild(renderCardFn(items[i]));
    }
    if (useFrag) container.appendChild(target);
    renderedCount = end;

    if (renderedCount < items.length) {
      const remaining = items.length - renderedCount;
      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'btn';
      moreBtn.style.cssText = 'width: 100%; height: 24px; font-size: 10px; font-weight: 700; justify-content: center; margin-top: 4px; box-shadow: none !important;';
      moreBtn.textContent = `Show More (${remaining} remaining)`;
      moreBtn.addEventListener('click', () => {
        if (moreBtn.parentNode) moreBtn.parentNode.removeChild(moreBtn);
        renderBatch();
      });
      container.appendChild(moreBtn);
    } else if (tailNode) {
      container.appendChild(tailNode);
    }
  };
  renderBatch();
}

function renderEvolutionDecisionMakerUI(opts) {
  if (!evolutionEngine || typeof evolutionEngine.getEvolveReadyPokemon !== 'function') return;
  if (typeof syncEvoAutoToggleUI === 'function') syncEvoAutoToggleUI();

  const hasWarmCache = cachedEvolveReadyList.length > 0 || cachedBoxMovesList.length > 0;
  const wantReuse = Boolean(opts && opts.reuseCache && hasWarmCache && !(opts && opts.forceRefresh));
  const nextSig = wantReuse ? _evoUiCacheSignature : computeEvoCollectionSignature(currentCollection);

  let readyList = cachedEvolveReadyList;
  let boxMovesList = cachedBoxMovesList;
  let megaList = cachedMegaList;
  let flawedList = cachedFlawedList;

  if (!wantReuse && (!hasWarmCache || (opts && opts.forceRefresh) || nextSig !== _evoUiCacheSignature)) {
    const rawReadyList = evolutionEngine.getEvolveReadyPokemon(currentCollection);
    readyList = rawReadyList.map(item => {
      const idKey = item && item.id ? String(item.id) : '';
      const nameKey = item && item.name ? String(item.name).toLowerCase().trim() : '';
      if ((idKey && disregardedEvoPokeIds.has(idKey)) || (nameKey && disregardedEvoPokeNames.has(nameKey))) {
        return Object.assign({}, item, { hasUnique: false, status: 'DISREGARDED' });
      }
      return item;
    });
    cachedEvolveReadyList = readyList;

    boxMovesList = (typeof evolutionEngine.getBoxPokemonMovesCollection === 'function')
      ? evolutionEngine.getBoxPokemonMovesCollection(currentCollection)
      : [];
    cachedBoxMovesList = boxMovesList;

    megaList = boxMovesList.filter(p => teamEngine.isActualMegaEvolution(p.name) || teamEngine.isAlreadyGmax(p));
    cachedMegaList = megaList;

    flawedList = boxMovesList.filter(p => p.moveStatus === 'NEEDS_OPTIMIZATION');
    cachedFlawedList = flawedList;

    _cachedDupeGroups = (typeof evolutionEngine.getDuplicatePokemonGroups === 'function')
      ? evolutionEngine.getDuplicatePokemonGroups(currentCollection)
      : [];
    if (typeof cachedDuplicateGroups !== 'undefined') cachedDuplicateGroups = _cachedDupeGroups;
    _evoUiCacheSignature = nextSig;
  }

  const uniqueCount = readyList.filter(p => p.hasUnique).length;
  const megaCount = megaList.length;
  const allCount = boxMovesList.length;
  const flawedCount = flawedList.length;
  const totalExtraDupes = _cachedDupeGroups.reduce((sum, g) => sum + ((g && g.extraCount) || 0), 0);

  if (evoCountUnique) evoCountUnique.textContent = String(uniqueCount);
  if (evoCountMegas) evoCountMegas.textContent = String(megaCount);
  if (evoCountAll) evoCountAll.textContent = String(allCount);
  if (evoCountBlocked) evoCountBlocked.textContent = String(flawedCount);
  if (typeof evoCountDupes !== 'undefined' && evoCountDupes) evoCountDupes.textContent = String(totalExtraDupes);
  syncDupesTabHighlight(totalExtraDupes);

  // If in DUPES mode
  if (currentEvoFilter === 'DUPES') {
    if (evoListHeaderTitle) evoListHeaderTitle.textContent = 'Duplicate Box Pokemon';
    let filteredGroups = _cachedDupeGroups.slice();
    if (currentEvoSearch) {
      const q = currentEvoSearch.toLowerCase();
      filteredGroups = filteredGroups.filter(g => {
        if ((g.displayName || '').toLowerCase().includes(q)) return true;
        if ((g.variant || '').toLowerCase().includes(q)) return true;
        if ((g.types || []).join(' ').toLowerCase().includes(q)) return true;
        return (g.copies || []).some(c => {
          if (String(c.id || '').toLowerCase().includes(q)) return true;
          const mStr = (Array.isArray(c.moves) ? c.moves : []).map(m => (typeof m === 'string' ? m : (m && m.name ? m.name : ''))).join(' ').toLowerCase();
          return mStr.includes(q);
        });
      });
    }

    const shownExtra = filteredGroups.reduce((s, g) => s + ((g && g.extraCount) || 0), 0);
    if (evoReadyCountBadge) {
      evoReadyCountBadge.textContent = shownExtra > 0 ? `${shownExtra} Extra (${filteredGroups.length} Groups)` : '0 Duplicates';
      evoReadyCountBadge.style.color = shownExtra > 0 ? '#f87171' : '#10b981';
    }

    if (!evoReadyList) return;
    evoReadyList.innerHTML = '';

    if (filteredGroups.length === 0) {
      _selectedDupeGroupKey = '';
      _selectedDupePokeId = '';
      if (typeof selectedDupeGroupKey !== 'undefined') selectedDupeGroupKey = '';
      if (typeof selectedDupePokeId !== 'undefined') selectedDupePokeId = '';
      const emptyNotice = document.createElement('div');
      emptyNotice.style.cssText = 'color: #566e96; text-align: center; padding: 16px 8px; font-size: 10px; font-weight: 600;';
      emptyNotice.textContent = 'No duplicate Pokemon in box';
      evoReadyList.appendChild(emptyNotice);
      if (!activeEvolveCardData || !activeEvolveCardData.isOpen) {
        clearActiveEvoDecisionPanel('No Duplicates Found', '100% Unique', 'No duplicate Pokemon in box');
      }
      return;
    }

    let selGroup = filteredGroups.find(g => g.key === _selectedDupeGroupKey) || null;
    let selCopy = selGroup ? (selGroup.copies || []).find(c => String(c.id || '') === _selectedDupePokeId) : null;
    if (!selGroup || !selCopy) {
      selGroup = filteredGroups[0];
      selCopy = (selGroup.copies && (selGroup.copies[1] || selGroup.copies[0])) || null;
      _selectedDupeGroupKey = selGroup.key;
      _selectedDupePokeId = selCopy ? String(selCopy.id || '') : '';
    }

    appendPaginatedCards(evoReadyList, filteredGroups, renderDuplicateGroupCard);
    if (selGroup && selCopy) {
      selectDuplicatePokemon(selGroup, selCopy);
    }
    return;
  }

  // If in MOVES modes (MEGAS, ALL, BLOCKED)
  if (currentEvoFilter === 'MEGAS' || currentEvoFilter === 'ALL' || currentEvoFilter === 'BLOCKED') {
    let displayedMoves = boxMovesList;
    let sectionTitle = 'Box Pokemon Movesets';
    let badgeSuffix = 'Box Moves';

    if (currentEvoFilter === 'MEGAS') {
      displayedMoves = megaList;
      sectionTitle = 'Mega Pokemon & Movesets';
      badgeSuffix = 'Megas';
    } else if (currentEvoFilter === 'BLOCKED') {
      displayedMoves = flawedList;
      sectionTitle = 'Flawed Box Movesets';
      badgeSuffix = 'Flawed';
    }

    if (evoListHeaderTitle) evoListHeaderTitle.textContent = sectionTitle;

    if (currentEvoSearch) {
      const q = currentEvoSearch.toLowerCase();
      displayedMoves = displayedMoves.filter(p => {
        const pName = (p.name || '').toLowerCase();
        const pVariant = (p.variant || '').toLowerCase();
        const pTypes = (p.types || []).join(' ').toLowerCase();
        const pMoves = (p.currentMoves || []).join(' ').toLowerCase();
        return pName.includes(q) || pVariant.includes(q) || pTypes.includes(q) || pMoves.includes(q);
      });
    }

    if (evoReadyCountBadge) {
      evoReadyCountBadge.textContent = `${displayedMoves.length} ${badgeSuffix}`;
      evoReadyCountBadge.style.color = currentEvoFilter === 'BLOCKED' ? '#f87171' : '#388bfd';
    }

    if (!evoReadyList) return;
    evoReadyList.innerHTML = '';

    let lookupTailNode = null;
    // On-demand species lookup card when searching
    if (currentEvoSearch && currentEvoSearch.trim().length >= 2) {
      const query = currentEvoSearch.trim();
      const exactInDisplayed = displayedMoves.some(p => p.name.toLowerCase() === query.toLowerCase());
      if (!exactInDisplayed) {
        const rec = evolutionEngine.recommendOptimalMoves(query, [], currentCollection);
        if (rec && rec.optimalMoves && rec.optimalMoves.length > 0) {
          const lookupCard = document.createElement('div');
          lookupCard.className = 'evo-item-card lookup-item-card';
          lookupCard.style.cssText = `
            background: #071526;
            border: 1px dashed #388bfd;
            border-radius: 4px;
            padding: 6px 8px;
            display: flex;
            flex-direction: column;
            gap: 4px;
            cursor: pointer;
            box-shadow: none !important;
            margin-top: 4px;
          `;
          const lookupTypes = rec.types || ['Normal'];
          const pwrPreview = rec.optimalMoves.slice(0, 3).map(m => m.name).join(', ');
          lookupCard.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px;">
              <div style="min-width: 0;">
                <div style="font-size: 10.5px; font-weight: 700; color: #58a6ff;">
                  &#128269; ${escapeHtml(query.toUpperCase())}
                </div>
                <div style="font-size: 9px; color: #8eaad0;">
                  Species Strategy &bull; <span style="color: #388bfd;">${escapeHtml(lookupTypes.join('/'))}</span>
                </div>
              </div>
              <div style="flex-shrink: 0;">
                <span style="font-size: 8.5px; font-weight: 700; color: #58a6ff; padding: 1px 4px; background: rgba(56, 139, 253, 0.15); border: 1px solid rgba(56, 139, 253, 0.3); border-radius: 3px;">SPECIES LOOKUP</span>
              </div>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 3px; border-top: 1px solid #142033; font-size: 8.5px; color: #8eaad0;">
              <div style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 75%;">
                ${escapeHtml(pwrPreview)}...
              </div>
              <button type="button" class="btn btn-accent" style="height: 20px; font-size: 9px; font-weight: 700; padding: 0 6px; box-shadow: none !important;">Analyze</button>
            </div>
          `;
          const lookupPoke = {
            name: query.charAt(0).toUpperCase() + query.slice(1),
            types: lookupTypes,
            currentMoves: [],
            optimalMoves: rec.optimalMoves,
            moveCritique: [],
            moveStatus: 'OPTIMAL',
            isLookup: true
          };
          lookupCard.addEventListener('click', () => {
            selectPokemonForMoves(lookupPoke);
          });
          lookupTailNode = lookupCard;
          if (displayedMoves.length === 0) {
            evoReadyList.appendChild(lookupCard);
            selectPokemonForMoves(lookupPoke);
            return;
          }
        }
      }
    }

    appendPaginatedCards(evoReadyList, displayedMoves, renderMoveItemCard, lookupTailNode);

    if (displayedMoves.length === 0) {
      const emptyNotice = document.createElement('div');
      emptyNotice.style.cssText = 'color: #566e96; text-align: center; padding: 16px 8px; font-size: 10px; font-weight: 600;';
      emptyNotice.textContent = currentEvoFilter === 'BLOCKED'
        ? 'No flawed movesets found'
        : 'No Pokemon found';
      evoReadyList.appendChild(emptyNotice);
      if (!activeEvolveCardData || !activeEvolveCardData.isOpen) {
        selectedMovesPoke = null;
        clearActiveEvoDecisionPanel(
          currentEvoFilter === 'BLOCKED' ? 'No Flawed Movesets' : 'No Matches',
          'All Clear',
          currentEvoFilter === 'BLOCKED' ? 'No flawed movesets found' : 'No Pokemon found'
        );
      }
      return;
    }

    if (displayedMoves.length > 0 && (!activeEvolveCardData || !activeEvolveCardData.isOpen)) {
      const prevMoveId = selectedMovesPoke && selectedMovesPoke.id ? String(selectedMovesPoke.id) : '';
      const prevMoveName = selectedMovesPoke && selectedMovesPoke.name ? String(selectedMovesPoke.name).toLowerCase().trim() : '';
      const freshMoveMatch = selectedMovesPoke
        ? displayedMoves.find(p => (prevMoveId && p.id && String(p.id) === prevMoveId) || (!prevMoveId && prevMoveName && String(p.name || '').toLowerCase().trim() === prevMoveName))
        : null;
      if (!selectedMovesPoke || !freshMoveMatch || (opts && opts.forceRefresh)) {
        selectedMovesPoke = freshMoveMatch || displayedMoves[0];
        selectPokemonForMoves(selectedMovesPoke);
      }
    }
    return;
  }

  // Otherwise: UNIQUE EVOLVE MODE
  if (evoListHeaderTitle) evoListHeaderTitle.textContent = 'Evolve-Ready Box Pokemon';
  let displayed = currentEvoSearch ? readyList.slice() : readyList.filter(p => p.hasUnique);

  if (currentEvoSearch) {
    const q = currentEvoSearch.toLowerCase();
    displayed = displayed.filter(p => {
      const pName = (p.name || '').toLowerCase();
      const pVariant = (p.variant || '').toLowerCase();
      const pTypes = (p.types || []).join(' ').toLowerCase();
      const branchNames = (p.branches || []).map(b => (b.fullName || b.name || '').toLowerCase()).join(' ');
      return pName.includes(q) || pVariant.includes(q) || pTypes.includes(q) || branchNames.includes(q);
    });
  }

  if (evoReadyCountBadge) {
    evoReadyCountBadge.textContent = `${displayed.length} Available`;
    evoReadyCountBadge.style.color = '#10b981';
  }

  if (!evoReadyList) return;
  evoReadyList.innerHTML = '';

  const buildEvolveReadyCard = (item) => {
    const isSelected = Boolean(selectedEvoPoke && selectedEvoPoke.id === item.id);
    const card = document.createElement('div');
    card.className = 'evo-item-card';
    card.setAttribute('data-poke-id', item.id);
    card.style.cssText = `
      background: ${isSelected ? '#0c182c' : '#070e1a'};
      border: 1px solid ${isSelected ? '#388bfd' : '#1a283e'};
      border-radius: 4px;
      padding: 6px 8px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      cursor: pointer;
      box-shadow: none !important;
      transition: border-color 0.12s ease;
    `;

    const branch = item.bestBranch || (item.branches && item.branches[0]);
    const branchName = branch ? (branch.fullName || branch.name) : 'Unknown';
    const isBranchDup = branch ? branch.isDuplicate : !item.hasUnique;

    const spriteHtml = item.sprite
      ? `<img src="${escapeHtml(item.sprite)}" loading="lazy" style="width: 24px; height: 24px; image-rendering: pixelated; object-fit: contain; flex-shrink: 0;" onerror="this.style.display='none';">`
      : '';

    const isBlockedForGmax = Boolean(item.isBlockedForGmax);

    let statusPillHtml = '';
    if (isBlockedForGmax) {
      statusPillHtml = '<span style="font-size: 8.5px; font-weight: 700; color: #fbbf24; padding: 1px 5px; background: rgba(251, 191, 36, 0.15); border: 1px solid rgba(251, 191, 36, 0.3); border-radius: 3px;">Hold for G-Max</span>';
    } else if (isBranchDup) {
      statusPillHtml = '<span style="font-size: 8.5px; font-weight: 700; color: #f87171; padding: 1px 5px; background: rgba(248, 81, 73, 0.15); border: 1px solid rgba(248, 81, 73, 0.3); border-radius: 3px;">Owned</span>';
    } else {
      statusPillHtml = '<span style="font-size: 8.5px; font-weight: 700; color: #10b981; padding: 1px 5px; background: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 3px;">Ready</span>';
    }

    const branchSubtitleHtml = isBlockedForGmax
      ? `<span style="color: #fbbf24;">&#8594; Hold for ${escapeHtml(item.gmaxTarget || 'G-Max')}</span>`
      : `<span style="color: ${isBranchDup ? '#f87171' : '#388bfd'};">&#8594; ${escapeHtml(branchName)}</span>`;

    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
        <div style="display: flex; align-items: center; gap: 6px; min-width: 0;">
          ${spriteHtml}
          <div style="min-width: 0;">
            <div style="font-size: 10.5px; font-weight: 700; color: #e0ecfa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
              ${escapeHtml(item.name)}
            </div>
            <div style="font-size: 9px; color: #8eaad0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
              Lv ${item.level} &bull; ${branchSubtitleHtml}
            </div>
          </div>
        </div>
        <div style="flex-shrink: 0; display: flex; align-items: center; gap: 6px;">
          ${statusPillHtml}
        </div>
      </div>
    `;

    card.addEventListener('click', () => {
      selectEvolvePokemon(item, item.bestBranch);
    });

    const movesBtn = card.querySelector('.btn-inspect-evo');
    if (movesBtn) {
      movesBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectEvolvePokemon(item, item.bestBranch);
      });
    }

    return card;
  };

  let uniqueLookupTail = null;
  // On-demand species lookup card when searching in Unique mode
  if (currentEvoSearch && currentEvoSearch.trim().length >= 2) {
    const query = currentEvoSearch.trim();
    const exactInDisplayed = displayed.some(p => p.name.toLowerCase() === query.toLowerCase());
    if (!exactInDisplayed) {
      const rec = evolutionEngine.recommendOptimalMoves(query, [], currentCollection);
      if (rec && rec.optimalMoves && rec.optimalMoves.length > 0) {
        const lookupCard = document.createElement('div');
        lookupCard.className = 'evo-item-card lookup-item-card';
        lookupCard.style.cssText = `
          background: #071526;
          border: 1px dashed #388bfd;
          border-radius: 4px;
          padding: 6px 8px;
          display: flex;
          flex-direction: column;
          gap: 4px;
          cursor: pointer;
          box-shadow: none !important;
          margin-top: 4px;
        `;
        const lookupTypes = rec.types || ['Normal'];
        const pwrPreview = rec.optimalMoves.slice(0, 3).map(m => m.name).join(', ');
        lookupCard.innerHTML = `
          <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px;">
            <div style="min-width: 0;">
              <div style="font-size: 10.5px; font-weight: 700; color: #58a6ff;">
                &#128269; ${escapeHtml(query.toUpperCase())}
              </div>
              <div style="font-size: 9px; color: #8eaad0;">
                Species Strategy &bull; <span style="color: #388bfd;">${escapeHtml(lookupTypes.join('/'))}</span>
              </div>
            </div>
            <div style="flex-shrink: 0;">
              <span style="font-size: 8.5px; font-weight: 700; color: #58a6ff; padding: 1px 4px; background: rgba(56, 139, 253, 0.15); border: 1px solid rgba(56, 139, 253, 0.3); border-radius: 3px;">SPECIES LOOKUP</span>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 3px; border-top: 1px solid #142033; font-size: 8.5px; color: #8eaad0;">
            <div style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 75%;">
              ${escapeHtml(pwrPreview)}...
            </div>
            <button type="button" class="btn btn-accent" style="height: 20px; font-size: 9px; font-weight: 700; padding: 0 6px; box-shadow: none !important;">Analyze</button>
          </div>
        `;
        const lookupPoke = {
          name: query.charAt(0).toUpperCase() + query.slice(1),
          types: lookupTypes,
          currentMoves: [],
          optimalMoves: rec.optimalMoves,
          moveCritique: [],
          moveStatus: 'OPTIMAL',
          isLookup: true
        };
        lookupCard.addEventListener('click', () => {
          selectPokemonForMoves(lookupPoke);
        });
        uniqueLookupTail = lookupCard;
        if (displayed.length === 0) {
          evoReadyList.appendChild(lookupCard);
          selectPokemonForMoves(lookupPoke);
          return;
        }
      }
    }
  }

  appendPaginatedCards(evoReadyList, displayed, buildEvolveReadyCard, uniqueLookupTail);

  if (displayed.length === 0) {
    const emptyNotice = document.createElement('div');
    emptyNotice.style.cssText = 'color: #566e96; text-align: center; padding: 16px 8px; font-size: 10px; font-weight: 600;';
    emptyNotice.textContent = 'No evolve-ready Pokemon found';
    evoReadyList.appendChild(emptyNotice);
    if (activeEvolveCardData && activeEvolveCardData.isOpen) {
      if (!handleEvolveCardDetected._active && !(opts && opts.skipActiveCardReentry)) {
        handleEvolveCardDetected(activeEvolveCardData);
      }
      return;
    }
    selectedEvoPoke = null;
    clearActiveEvoDecisionPanel('No Pending Evolutions', 'All Clear', 'No evolve-ready Pokemon');
    return;
  }

  if (activeEvolveCardData && activeEvolveCardData.isOpen) {
    if (!handleEvolveCardDetected._active && !(opts && opts.skipActiveCardReentry)) {
      handleEvolveCardDetected(activeEvolveCardData);
    }
    return;
  }

  const freshEvoMatch = selectedEvoPoke
    ? displayed.find(p => p.id === selectedEvoPoke.id && p.name === selectedEvoPoke.name)
    : null;
  selectedEvoPoke = freshEvoMatch || displayed[0] || null;
  if (selectedEvoPoke) {
    selectEvolvePokemon(selectedEvoPoke, selectedEvoPoke.bestBranch);
  }
}

function handleRunMonteCarloSimulation() {
  appendAiChatMessage('USER', 'Simulate (1,000x Rollouts)');
  if (aiStatusChip) {
    aiStatusChip.textContent = 'Simulating...';
    aiStatusChip.style.color = '#388bfd';
  }
  const selectedTrainerOpt = (typeof teamTrainerSelect !== 'undefined' && teamTrainerSelect && teamTrainerSelect.options && teamTrainerSelect.selectedIndex >= 0)
    ? teamTrainerSelect.options[teamTrainerSelect.selectedIndex]
    : null;
  const selectedTrainerText = selectedTrainerOpt
    ? String(selectedTrainerOpt.textContent || selectedTrainerOpt.text || '').replace(/^[^A-Za-z0-9]+/, '').split('(')[0].trim()
    : '';
  const trainerQuery = (activeAiBattleData && activeAiBattleData.trainerName) || selectedTrainerText || 'Surge';
  if (!aiAssistant) return;

  aiAssistant.runMonteCarloSimulation(trainerQuery).then(res => {
    if (aiStatusChip) {
      aiStatusChip.textContent = 'Observing Battle';
      aiStatusChip.style.color = '#10b981';
    }
    if (aiSimResultStrip && res && res.win_rate !== undefined) {
      aiSimResultStrip.style.display = 'block';
      if (aiSimWinRateBadge) {
        aiSimWinRateBadge.textContent = `${res.win_rate}% Win`;
        aiSimWinRateBadge.style.color = res.win_rate >= 80 ? '#238636' : '#d29922';
      }
      if (aiSimHpVal) aiSimHpVal.textContent = `${res.avg_hp_pct}%`;
      if (aiSimScoreVal) aiSimScoreVal.textContent = String(res.ml_score || '--');
    }
    const topCarry = res.top_carry || 'Selected Counter';
    const msg = `Monte Carlo simulation complete across 1,000 rollouts for ${res.trainer || trainerQuery}: Predicted Win Rate is ${res.win_rate}%, Average Surviving HP is ${res.avg_hp_pct}%. Optimal policy carry: ${topCarry}.`;
    appendAiChatMessage('AI', msg);
  }).catch(err => {
    if (aiStatusChip) {
      aiStatusChip.textContent = 'Ready';
      aiStatusChip.style.color = '#10b981';
    }
    appendAiChatMessage('AI', `Simulation error: ${err.message || err}`);
  });
}

if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
  const _evoAutoChkEl = document.getElementById('evoAutoCheck');
  if (_evoAutoChkEl && typeof _evoAutoChkEl.addEventListener === 'function') {
    _evoAutoChkEl.addEventListener('change', () => {
      syncEvoAutoToggleUI();
      if (!_evoAutoChkEl.checked) {
        stopAutoEvolveCycle('Auto disabled by user');
      }
    });
  }
}
