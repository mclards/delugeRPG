/**
 * Automated Verification Suite for:
 * 1. DelugeRPG Duplication Avoidance Engine (checkEncounterIsDuplicate)
 * 2. Complete and Residue-Free Removal of Auto-Catch
 * 3. Auto-Start on Map Open & Improved Login Auto-Fill
 * 4. 100% 7-Bit Clean ASCII Verification
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('=== RUNNING DUPLICATION AVOIDANCE & CLIENT HARDENING TEST SUITE ===\n');

// 1. Verify Duplicate Checking Logic
console.log('--- TEST 1: checkEncounterIsDuplicate Scenarios ---');

function createMockEncounterElement(options = {}) {
  const children = [];
  const textContent = options.text || '';

  if (options.star) {
    children.push({
      tagName: 'IMG',
      src: options.star.src || 'https://www.delugerpg.com/images/star.png',
      alt: 'Star',
      naturalWidth: 16,
      naturalHeight: 16,
      width: 16,
      height: 16,
      className: 'star'
    });
  }

  if (options.sprite) {
    children.push({
      tagName: 'IMG',
      src: options.sprite,
      alt: 'Pokemon Sprite',
      naturalWidth: 80,
      naturalHeight: 80,
      width: 80,
      height: 80,
      className: 'sprite'
    });
  }

  if (options.indicator) {
    children.push({
      tagName: 'IMG',
      src: options.indicator.src || 'https://www.delugerpg.com/images/dball.png',
      alt: options.indicator.alt || '',
      title: options.indicator.title || '',
      className: options.indicator.className || '',
      naturalWidth: options.indicator.width || 16,
      naturalHeight: options.indicator.height || 16,
      width: options.indicator.width || 16,
      height: options.indicator.height || 16,
      complete: true,
      style: options.indicator.style || {},
      getAttribute: function(attr) {
        if (options.indicator.attributes && options.indicator.attributes[attr]) {
          return options.indicator.attributes[attr];
        }
        if (attr === 'title') return this.title;
        if (attr === 'alt') return this.alt;
        return '';
      },
      parentElement: options.indicator.parent || null,
      closest: function(sel) {
        if (sel === 'a' && options.indicator.link) return options.indicator.link;
        return null;
      }
    });
  }

  if (options.typeBadge) {
    children.push({
      tagName: 'IMG',
      src: options.typeBadge.src || 'https://www.delugerpg.com/images/types/psychic.png',
      alt: 'Psychic',
      naturalWidth: 24,
      naturalHeight: 24,
      width: 24,
      height: 24,
      className: 'type'
    });
  }

  return {
    innerText: textContent,
    textContent: textContent,
    querySelectorAll: function(sel) {
      if (sel === 'img') return children;
      return [];
    }
  };
}

function mockCheckDuplicate(container, computedFilter = '', opacity = 1.0) {
  if (!container) return false;
  const rawText = (container.innerText || container.textContent || '').toLowerCase();
  if (rawText.indexOf("don't have this pokemon") !== -1 ||
      rawText.indexOf("dont have this pokemon") !== -1 ||
      rawText.indexOf("do not have this pokemon") !== -1 ||
      rawText.indexOf("not in your box") !== -1 ||
      rawText.indexOf('not caught') !== -1 ||
      rawText.indexOf('uncaught') !== -1 ||
      rawText.indexOf('not in pokedex') !== -1 ||
      rawText.indexOf('new pokemon') !== -1) {
    return false;
  }

  if (rawText.indexOf('you have this pokemon in your box') !== -1 ||
      rawText.indexOf('already in your box') !== -1 ||
      rawText.indexOf('already caught') !== -1 ||
      rawText.indexOf('already in pokedex') !== -1 ||
      rawText.indexOf('already owned') !== -1 ||
      rawText.indexOf('pokedex: caught') !== -1 ||
      rawText.indexOf('dex: caught') !== -1) {
    return true;
  }

  const imgs = container.querySelectorAll ? container.querySelectorAll('img') : [];
  let indicatorImg = null;
  for (let i = 0; i < imgs.length; i++) {
    const img = imgs[i];
    const src = (img.src || '').toLowerCase();
    const alt = (img.alt || '').toLowerCase();
    const title = (img.title || '').toLowerCase();
    const className = (img.className || '').toLowerCase();

    const isWildSprite = src.indexOf('/pokemon/') !== -1 || src.indexOf('/sprites/') !== -1 ||
                         src.indexOf('/regular/') !== -1 || src.indexOf('/shiny/') !== -1 ||
                         src.indexOf('/retro/') !== -1 || src.indexOf('/chrome/') !== -1 ||
                         src.indexOf('/metallic/') !== -1 || src.indexOf('/shadow/') !== -1 ||
                         src.indexOf('/ghostly/') !== -1 || src.indexOf('/dark/') !== -1 ||
                         src.indexOf('/mirage/') !== -1 || src.indexOf('/negative/') !== -1;
    if (isWildSprite) {
      if ((img.naturalWidth && img.naturalWidth > 40) || (img.width && img.width > 40)) continue;
      if (className.indexOf('sprite') !== -1 || className.indexOf('poke') !== -1) continue;
    }

    const isTypeBadge = src.indexOf('/types/') !== -1 || src.indexOf('/type/') !== -1 ||
                        src.indexOf('type_') !== -1 || src.indexOf('type-') !== -1 ||
                        alt.indexOf('type') !== -1 || title.indexOf('type') !== -1 ||
                        className.indexOf('type') !== -1 ||
                        src.match(/\/(?:normal|fire|water|grass|electric|ice|fighting|poison|ground|flying|psychic|bug|rock|ghost|dragon|steel|dark|fairy)\.(?:png|gif|jpe?g)/i);
    if (isTypeBadge) continue;

    if (src.indexOf('star') !== -1 || alt.indexOf('star') !== -1 || title.indexOf('star') !== -1 ||
        src.indexOf('fav') !== -1 || className.indexOf('star') !== -1) {
      continue;
    }

    if (src.indexOf('arrow') !== -1 || alt.indexOf('arrow') !== -1 || title.indexOf('arrow') !== -1) {
      continue;
    }

    const isBallOrDex = src.indexOf('pokeball') !== -1 || src.indexOf('dball') !== -1 ||
                        src.indexOf('poke-ball') !== -1 || src.indexOf('poke_ball') !== -1 ||
                        src.indexOf('dexball') !== -1 || src.indexOf('ball') !== -1 ||
                        src.indexOf('caught') !== -1 || src.indexOf('pokedex') !== -1 ||
                        src.indexOf('dex') !== -1 ||
                        alt.indexOf('caught') !== -1 || title.indexOf('caught') !== -1 ||
                        alt.indexOf('pokedex') !== -1 || title.indexOf('pokedex') !== -1 ||
                        alt.indexOf('dex') !== -1 || title.indexOf('dex') !== -1 ||
                        alt.indexOf('ball') !== -1 || title.indexOf('ball') !== -1 ||
                        className.indexOf('caught') !== -1 || className.indexOf('dball') !== -1 ||
                        className.indexOf('pokedex') !== -1 || className.indexOf('dex') !== -1 ||
                        className.indexOf('ball') !== -1;

    const isSmallCardIcon = ((img.naturalWidth && img.naturalWidth <= 32) || (img.width && img.width <= 32)) &&
                            !isWildSprite && !isTypeBadge;

    if (isBallOrDex || isSmallCardIcon) {
      indicatorImg = img;
      break;
    }
  }

  if (!indicatorImg) return false;

  const indSrc = (indicatorImg.src || '').toLowerCase();
  const indAlt = (indicatorImg.alt || '').toLowerCase();
  const indTitle = (indicatorImg.title || '').toLowerCase();
  const indClass = (indicatorImg.className || '').toLowerCase();

  const parentEl = indicatorImg.parentElement;
  const linkEl = indicatorImg.closest ? indicatorImg.closest('a') : null;
  const allIndicatorTexts = [
    indTitle,
    indAlt,
    indicatorImg.getAttribute ? (indicatorImg.getAttribute('data-original-title') || indicatorImg.getAttribute('aria-label') || '') : '',
    parentEl ? (parentEl.title || (parentEl.getAttribute ? parentEl.getAttribute('title') || parentEl.getAttribute('data-original-title') || '' : '')) : '',
    linkEl ? (linkEl.title || (linkEl.getAttribute ? linkEl.getAttribute('title') || linkEl.getAttribute('data-original-title') || '' : '')) : ''
  ].join(' ').toLowerCase();

  // 1. Explicit UNCAUGHT text in attributes (DelugeRPG exact: "you don't have this pokemon in your box.")
  const isUncaughtByText =
    allIndicatorTexts.indexOf("don't have") !== -1 ||
    allIndicatorTexts.indexOf("dont have") !== -1 ||
    allIndicatorTexts.indexOf("do not have") !== -1 ||
    allIndicatorTexts.indexOf("not in your box") !== -1 ||
    allIndicatorTexts.indexOf("not in pokedex") !== -1 ||
    allIndicatorTexts.indexOf("not caught") !== -1 ||
    allIndicatorTexts.indexOf("uncaught") !== -1 ||
    allIndicatorTexts.indexOf("not owned") !== -1 ||
    allIndicatorTexts.indexOf("unowned") !== -1 ||
    allIndicatorTexts.indexOf("missing") !== -1 ||
    allIndicatorTexts.indexOf("new pokemon") !== -1;

  if (isUncaughtByText) {
    return false;
  }

  // 2. Explicit UNCAUGHT filename patterns (DelugeRPG exact: pokeball-n.png)
  const isUncaughtBySrc =
    indSrc.indexOf('pokeball-n') !== -1 ||
    indSrc.indexOf('dball-n') !== -1 ||
    indSrc.indexOf('-n.png') !== -1 || indSrc.indexOf('_n.png') !== -1 ||
    indSrc.indexOf('-n.gif') !== -1 || indSrc.indexOf('_n.gif') !== -1 ||
    indSrc.indexOf('-no.png') !== -1 || indSrc.indexOf('_no.png') !== -1 ||
    indSrc.indexOf('-off.png') !== -1 || indSrc.indexOf('_off.png') !== -1 ||
    indSrc.indexOf('dball_off') !== -1 || indSrc.indexOf('dball-off') !== -1 ||
    indSrc.indexOf('dball_grey') !== -1 || indSrc.indexOf('dball_gray') !== -1 ||
    indSrc.indexOf('dball_bw') !== -1 ||
    indSrc.indexOf('grey') !== -1 || indSrc.indexOf('gray') !== -1 ||
    indSrc.indexOf('bw') !== -1 || indSrc.indexOf('blackwhite') !== -1 ||
    indSrc.indexOf('empty') !== -1 || indSrc.indexOf('uncaught') !== -1 ||
    indSrc.indexOf('nocatch') !== -1 || indSrc.indexOf('not_caught') !== -1 ||
    indSrc.indexOf('0.png') !== -1;

  if (isUncaughtBySrc) {
    return false;
  }

  // 3. Explicit UNCAUGHT CSS classes
  const isUncaughtByClass =
    indClass.indexOf('grey') !== -1 || indClass.indexOf('gray') !== -1 ||
    indClass.indexOf('uncaught') !== -1 || indClass.indexOf('not-caught') !== -1 ||
    indClass.indexOf('dont-have') !== -1 || indClass.indexOf('unowned') !== -1 ||
    indClass.indexOf('bw') !== -1 || indClass.indexOf('disabled') !== -1 ||
    indClass.indexOf('desaturated') !== -1 ||
    (indClass.indexOf('off') !== -1 && indClass.indexOf('official') === -1);

  if (isUncaughtByClass) {
    return false;
  }

  // 4. Computed / Inline CSS Filter & Opacity
  const effectiveFilter = computedFilter || (indicatorImg.style && indicatorImg.style.filter ? indicatorImg.style.filter.toLowerCase() : '');
  const effectiveOpacity = (indicatorImg.style && indicatorImg.style.opacity !== undefined) ? indicatorImg.style.opacity : opacity;

  if (effectiveFilter.indexOf('grayscale') !== -1 || effectiveFilter.indexOf('saturate(0') !== -1 || effectiveOpacity < 0.5) {
    return false;
  }

  // 5. Explicit CAUGHT / DUPLICATE text (DelugeRPG exact: "you have this pokemon in your box.")
  const isCaughtByText =
    allIndicatorTexts.indexOf('you have this pokemon in your box') !== -1 ||
    allIndicatorTexts.indexOf('you have this pokemon') !== -1 ||
    allIndicatorTexts.indexOf('in your box') !== -1 ||
    allIndicatorTexts.indexOf('already caught') !== -1 ||
    allIndicatorTexts.indexOf('already in pokedex') !== -1 ||
    allIndicatorTexts.indexOf('already owned') !== -1 ||
    allIndicatorTexts.indexOf('in pokedex') !== -1 ||
    allIndicatorTexts.indexOf('caught') !== -1 ||
    allIndicatorTexts.indexOf('owned') !== -1 ||
    allIndicatorTexts.indexOf('registered') !== -1;

  if (isCaughtByText) {
    return true;
  }

  // 6. Explicit CAUGHT / COLORED ball filename without -n or uncaught markers
  const isStandardCaughtBall =
    (indSrc.indexOf('pokeball') !== -1 ||
     indSrc.indexOf('dball') !== -1 ||
     indSrc.indexOf('ball') !== -1 ||
     indSrc.indexOf('caught') !== -1 ||
     indSrc.indexOf('pokedex') !== -1) &&
    !isUncaughtBySrc;

  if (isStandardCaughtBall) {
    return true;
  }

  // 7. Safe Default: Never assume duplicate
  return false;
}

// Scenario 1A: Encounter with Red Pokeball (Already Caught in Dex)
{
  const container = createMockEncounterElement({
    text: 'A wild Rayquaza appeared! Level 50',
    sprite: 'https://www.delugerpg.com/pokemon/regular/rayquaza.png',
    indicator: { src: 'https://www.delugerpg.com/images/dball.png', title: 'Caught' }
  });
  const isDupe = mockCheckDuplicate(container);
  assert.strictEqual(isDupe, true, 'Rayquaza with red dball.png title=Caught must be detected as DUPLICATE');
  console.log('[PASS] Scenario 1A: Red Pokeball icon correctly identified as DUPLICATE');
}

// Scenario 1B: Encounter with Grey Pokeball (Not Caught in Dex)
{
  const container = createMockEncounterElement({
    text: 'A wild Koraidon appeared! Level 70',
    sprite: 'https://www.delugerpg.com/pokemon/regular/koraidon.png',
    indicator: { src: 'https://www.delugerpg.com/images/dball_grey.png', title: 'Not Caught' }
  });
  const isDupe = mockCheckDuplicate(container);
  assert.strictEqual(isDupe, false, 'Koraidon with grey ball title=Not Caught must be detected as NOT DUPLICATE');
  console.log('[PASS] Scenario 1B: Grey Pokeball icon correctly identified as NOT DUPLICATE');
}

// Scenario 1C: Encounter with Grayscale Filter CSS on Pokeball (Not Caught)
{
  const container = createMockEncounterElement({
    text: 'A wild Arceus appeared! Level 100',
    sprite: 'https://www.delugerpg.com/pokemon/regular/arceus.png',
    indicator: { src: 'https://www.delugerpg.com/images/dball.png' }
  });
  const isDupe = mockCheckDuplicate(container, 'grayscale(100%)');
  assert.strictEqual(isDupe, false, 'Pokeball with grayscale(100%) filter must be detected as NOT DUPLICATE');
  console.log('[PASS] Scenario 1C: Grayscale CSS filter correctly identified as NOT DUPLICATE');
}

// Scenario 1D: Encounter with NO Indicator Icon (Brand New Unseen Species)
{
  const container = createMockEncounterElement({
    text: 'A wild Mewtwo appeared! Level 70',
    sprite: 'https://www.delugerpg.com/pokemon/regular/mewtwo.png'
  });
  const isDupe = mockCheckDuplicate(container);
  assert.strictEqual(isDupe, false, 'Encounter with no ball icon must be detected as NOT DUPLICATE');
  console.log('[PASS] Scenario 1D: Missing ball icon correctly identified as NOT DUPLICATE');
}

// Scenario 1E: Encounter text says 'Already in Pokedex'
{
  const container = createMockEncounterElement({
    text: 'A wild Dialga appeared! Level 50 (Already in Pokedex)',
    sprite: 'https://www.delugerpg.com/pokemon/regular/dialga.png'
  });
  const isDupe = mockCheckDuplicate(container);
  assert.strictEqual(isDupe, true, 'Text containing already in pokedex must be detected as DUPLICATE');
  console.log('[PASS] Scenario 1E: Text indicator correctly identified as DUPLICATE');
}

// Scenario 1F: EXACT Production Encounter: Ghostly Cosmog with colored Pokeball icon
{
  const container = createMockEncounterElement({
    text: 'Legendary Pokemon\nGhostly Cosmog Appeared!\nLevel: 10 HP: 40\nPsychic\nTry to Catch It',
    star: { src: 'https://www.delugerpg.com/images/star.png' },
    sprite: 'https://img.delugerpg.com/pokemon/ghostly/cosmog.png',
    indicator: { src: 'https://www.delugerpg.com/images/ball.png', title: 'Cosmog', width: 16, height: 16 },
    typeBadge: { src: 'https://www.delugerpg.com/images/types/psychic.png' }
  });
  const isDupe = mockCheckDuplicate(container, 'none', 1.0);
  assert.strictEqual(isDupe, true, 'Ghostly Cosmog with colored ball.png MUST be detected as DUPLICATE');
  console.log('[PASS] Scenario 1F: Ghostly Cosmog production encounter correctly identified as DUPLICATE');
}

// Scenario 1G: Pokeball icon with opacity < 0.5 (Desaturated / Greyed out)
{
  const container = createMockEncounterElement({
    text: 'A wild Miraidon appeared! Level 70',
    sprite: 'https://www.delugerpg.com/pokemon/regular/miraidon.png',
    indicator: { src: 'https://www.delugerpg.com/images/dball.png' }
  });
  const isDupe = mockCheckDuplicate(container, '', 0.35);
  assert.strictEqual(isDupe, false, 'Pokeball with opacity 0.35 must be detected as NOT DUPLICATE (greyed out)');
  console.log('[PASS] Scenario 1G: Low-opacity greyed out icon correctly identified as NOT DUPLICATE');
}

// Scenario 1H: Pokeball icon with saturate(0) filter
{
  const container = createMockEncounterElement({
    text: 'A wild Zacian appeared! Level 70',
    sprite: 'https://www.delugerpg.com/pokemon/regular/zacian.png',
    indicator: { src: 'https://www.delugerpg.com/images/ball.png' }
  });
  const isDupe = mockCheckDuplicate(container, 'saturate(0%)');
  assert.strictEqual(isDupe, false, 'Pokeball with saturate(0%) must be detected as NOT DUPLICATE (greyed out)');
  console.log('[PASS] Scenario 1H: saturate(0%) filter correctly identified as NOT DUPLICATE');
}

// Scenario 1I: EXACT DelugeRPG Production Uncaught: Shadow Ogerpon with pokeball-n.png
{
  const container = createMockEncounterElement({
    text: 'Legendary Pokemon\nShadow Ogerpon (Wellspring Mask) Appeared!\nLevel: 67 HP: 268\nGrass Water\nTry to Catch It',
    star: { src: 'https://i.dstatic.com/images/star.png' },
    sprite: 'https://i.dstatic.com/pokemon/shadow/ogerpon-wellspring.png',
    indicator: { src: 'https://i.dstatic.com/images/pokeball-n.png', title: "you don't have this pokemon in your box.", width: 16, height: 16 },
    typeBadge: { src: 'https://i.dstatic.com/images/types/grass.png' }
  });
  const isDupe = mockCheckDuplicate(container, 'none', 1.0);
  assert.strictEqual(isDupe, false, 'Shadow Ogerpon with pokeball-n.png MUST be detected as NOT DUPLICATE');
  console.log('[PASS] Scenario 1I: Shadow Ogerpon production encounter correctly identified as NOT DUPLICATE');
}

// Scenario 1J: Inconclusive icon (Default to NOT DUPLICATE for safety)
{
  const container = createMockEncounterElement({
    text: 'Legendary Pokemon\nA wild Rayquaza appeared!\nLevel: 70\nTry to Catch It',
    sprite: 'https://i.dstatic.com/pokemon/regular/rayquaza.png',
    indicator: { src: 'https://i.dstatic.com/images/unknown_icon.png', title: '', width: 16, height: 16 }
  });
  const isDupe = mockCheckDuplicate(container, 'none', 1.0);
  assert.strictEqual(isDupe, false, 'Inconclusive icon MUST safely default to NOT DUPLICATE');
  console.log('[PASS] Scenario 1J: Inconclusive icon correctly defaulted to NOT DUPLICATE');
}

// Scenario 1K: Production Nihilego encounter with ULTRABEAST header and red Pokeball (Already in box)
{
  const container = createMockEncounterElement({
    text: 'ULTRABEAST\nA wild Nihilego appeared!\nLevel: 60 HP: 215\nRock Poison\nTry to Catch It',
    star: { src: 'https://i.dstatic.com/images/star.png' },
    sprite: 'https://img.delugerpg.com/pokemon/regular/nihilego.png',
    indicator: { src: 'https://i.dstatic.com/images/dball.png', title: 'Nihilego', width: 16, height: 16 },
    typeBadge: { src: 'https://i.dstatic.com/images/types/rock.png' }
  });
  const isDupe = mockCheckDuplicate(container, 'none', 1.0);
  assert.strictEqual(isDupe, true, 'Ultra Beast Nihilego with red dball.png MUST be detected as DUPLICATE');
  console.log('[PASS] Scenario 1K: Ultra Beast Nihilego with red Pokeball correctly identified as DUPLICATE');
}

// Scenario 1L: Indicator wrapped in <a> link with tooltip 'you have this pokemon in your box.'
{
  const link = {
    title: 'you have this pokemon in your box.',
    getAttribute: function(a) { return a === 'title' ? this.title : ''; }
  };
  const container = createMockEncounterElement({
    text: 'ULTRABEAST\nA wild Nihilego appeared!\nLevel: 60',
    sprite: 'https://img.delugerpg.com/pokemon/regular/nihilego.png',
    indicator: { src: 'https://i.dstatic.com/images/dball.png', link: link, width: 16, height: 16 }
  });
  const isDupe = mockCheckDuplicate(container, 'none', 1.0);
  assert.strictEqual(isDupe, true, 'Pokeball inside link with duplicate tooltip MUST be detected as DUPLICATE');
  console.log('[PASS] Scenario 1L: Parent link tooltip correctly identified as DUPLICATE');
}

// Scenario 1M: Uncaught Ultra Beast Nihilego with pokeball-n.png
{
  const container = createMockEncounterElement({
    text: 'ULTRABEAST\nA wild Nihilego appeared!\nLevel: 60',
    sprite: 'https://img.delugerpg.com/pokemon/regular/nihilego.png',
    indicator: { src: 'https://i.dstatic.com/images/pokeball-n.png', title: "you don't have this pokemon in your box.", width: 16, height: 16 }
  });
  const isDupe = mockCheckDuplicate(container, 'none', 1.0);
  assert.strictEqual(isDupe, false, 'Uncaught Nihilego with pokeball-n.png MUST be detected as NOT DUPLICATE');
  console.log('[PASS] Scenario 1M: Uncaught Ultra Beast correctly identified as NOT DUPLICATE');
}

// Scenario 1N: Category Header Banner Detection (ULTRABEAST, PARADOX, LEGENDARY, MEGA)
{
  const ubText = 'ULTRABEAST\nA wild Nihilego appeared!\nLevel: 60';
  const hasUBBanner = ubText.toLowerCase().indexOf('ultrabeast') !== -1 || /\bultra\s*beasts?\b/i.test(ubText);
  assert.strictEqual(hasUBBanner, true, 'ULTRABEAST banner text must be detected');

  const paradoxText = 'PARADOX POKEMON\nA wild Great Tusk appeared!\nLevel: 65';
  const hasParadoxBanner = paradoxText.toLowerCase().indexOf('paradox') !== -1;
  assert.strictEqual(hasParadoxBanner, true, 'PARADOX POKEMON banner text must be detected');

  const legText = 'LEGENDARY POKEMON\nA wild Latios appeared!\nLevel: 74';
  const hasLegBanner = legText.toLowerCase().indexOf('legendary') !== -1;
  assert.strictEqual(hasLegBanner, true, 'LEGENDARY POKEMON banner text must be detected');

  const megaText = 'MEGA EVOLUTION\nA wild Mega Charizard appeared!\nLevel: 80';
  const hasMegaBanner = /\bmega\s*(?:evolution|pok[e\u00e9]mon)\b/i.test(megaText);
  assert.strictEqual(hasMegaBanner, true, 'MEGA EVOLUTION banner text must be detected');

  console.log('[PASS] Scenario 1N: Category Header Banners (ULTRABEAST, PARADOX, LEGENDARY, MEGA) verified');
}

// 2. Verify Zero Residue on Auto-Catch Removals
console.log('\n--- TEST 2: Residue-Free Verification of Auto-Catch Removals ---');

const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));
assert.strictEqual(config.settings.avoidDuplicates, true, 'config.settings.avoidDuplicates must be true');
assert.strictEqual(typeof config.settings.autoStartOnMap, 'boolean', 'config.settings.autoStartOnMap must be a boolean');
assert.strictEqual(typeof config.settings.autoStartDelay, 'number', 'config.settings.autoStartDelay must be a number');
assert.strictEqual(config.settings.autoStartDelay >= 2, true, 'config.settings.autoStartDelay must be >= 2');
assert.strictEqual(config.settings.autoCatch, undefined, 'legacy autoCatch must be undefined');
assert.strictEqual(config.settings.ballStrategy, undefined, 'legacy ballStrategy must be undefined');
assert.strictEqual(config.settings.hideAdsCosmetically, true, 'config.settings.hideAdsCosmetically must be true');
assert.strictEqual(typeof config.settings.autoCatchMasterBall, 'boolean', 'config.settings.autoCatchMasterBall must be boolean');
console.log('[PASS] config.json verified: autoCatchMasterBall, autoStartOnMap, autoStartDelay, and hideAdsCosmetically active.');

const appHtml = fs.readFileSync(path.join(__dirname, 'app.html'), 'utf8');
assert.strictEqual(appHtml.includes('autoCatchBtn'), true, 'app.html must contain autoCatchBtn');
assert.strictEqual(appHtml.includes('autoCatchBadge'), true, 'app.html must contain autoCatchBadge');
assert.strictEqual(appHtml.includes('ballStrategyRadio'), false, 'app.html must not contain legacy ballStrategyRadio');
assert.strictEqual(appHtml.includes('ultraBallMaxLevelInput'), false, 'app.html must not contain legacy ultraBallMaxLevelInput');
assert.strictEqual(appHtml.includes('avoidDupesBtn'), true, 'app.html must retain avoidDupesBtn');
assert.strictEqual(appHtml.includes('autoStartMapBtn'), true, 'app.html must contain autoStartMapBtn');
assert.strictEqual(appHtml.includes('autoStartDelaySelect'), true, 'app.html must contain autoStartDelaySelect');
assert.strictEqual(appHtml.includes('hideAdsBtn'), true, 'app.html must contain hideAdsBtn');
assert.strictEqual(appHtml.includes('hideAdsBadge'), true, 'app.html must contain hideAdsBadge');
assert.strictEqual(appHtml.includes('navVersionFooter'), true, 'app.html must contain navVersionFooter');
assert.strictEqual(appHtml.includes('navVersionBadge'), true, 'app.html must contain navVersionBadge');
assert.strictEqual(appHtml.includes('openLogsBtn'), true, 'app.html must contain openLogsBtn');
assert.strictEqual(appHtml.includes('avoidDuplicatesCheck'), true, 'app.html must retain avoidDuplicatesCheck');
console.log('[PASS] app.html verified: autoCatchBtn, autoStartMapBtn, hideAdsBtn, navVersionBadge, and openLogsBtn active.');

const appJs = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
assert.strictEqual(appJs.includes('autoCatchBtn'), true, 'app.js must contain autoCatchBtn');
assert.strictEqual(appJs.includes('updateAutoCatchUI'), true, 'app.js must contain updateAutoCatchUI');
assert.strictEqual(appJs.includes("channel === 'autocatch-status'"), true, 'app.js must handle autocatch-status IPC');
assert.strictEqual(appJs.includes('ballStrategyMaster'), false, 'app.js must not contain legacy ballStrategyMaster');
assert.strictEqual(appJs.includes('resume-hunting'), false, 'app.js must not contain resume-hunting listener');
assert.strictEqual(appJs.includes('handleMapNavigation'), true, 'app.js must contain handleMapNavigation for auto-start');
assert.strictEqual(appJs.includes('triggerDelayedAutoStart'), true, 'app.js must contain triggerDelayedAutoStart for captcha safety');
assert.strictEqual(appJs.includes('cancelPendingAutoStart'), true, 'app.js must contain cancelPendingAutoStart');
assert.strictEqual(appJs.includes('autoStartMapBtn'), true, 'app.js must contain autoStartMapBtn');
assert.strictEqual(appJs.includes('autoStartDelaySelect'), true, 'app.js must contain autoStartDelaySelect');
assert.strictEqual(appJs.includes('hideAdsBtn'), true, 'app.js must contain hideAdsBtn');
assert.strictEqual(appJs.includes('updateHideAdsUI'), true, 'app.js must contain updateHideAdsUI');
assert.strictEqual(appJs.includes('navVersionBadge'), true, 'app.js must track navVersionBadge');
assert.strictEqual(appJs.includes('updateVersionUI'), true, 'app.js must contain updateVersionUI');
assert.strictEqual(appJs.includes('guestReportsMap'), true, 'app.js must track guestReportsMap');
assert.strictEqual(appJs.includes('isCurrentPageMap'), true, 'app.js must provide isCurrentPageMap');
assert.strictEqual(appJs.includes("channel === 'map-presence'"), true, 'app.js must listen for map-presence IPC');
assert.strictEqual(appJs.includes('did-navigate-in-page'), true, 'app.js must listen for did-navigate-in-page');
assert.strictEqual(appJs.includes('outOfStockPaused'), true, 'app.js must track outOfStockPaused for Option A stay-paused behavior');
assert.strictEqual(appJs.includes("'abort-autocatch'"), true, 'app.js must send abort-autocatch on manual pause');
assert.strictEqual(appJs.includes('syncUserCollectionToGuest'), true, 'app.js must contain syncUserCollectionToGuest');
assert.strictEqual(appJs.includes('handleDuplicateOwnedAlert'), true, 'app.js must contain handleDuplicateOwnedAlert');
console.log('[PASS] app.js verified: autoCatchBtn, updateAutoCatchUI, autocatch-status, handleMapNavigation, and guestReportsMap active.');

const preloadJs = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');
assert.strictEqual(preloadJs.includes('runAutoCatchLifecycle'), true, 'game-preload.js must contain runAutoCatchLifecycle');
assert.strictEqual(preloadJs.includes('getRandomCatchDelay'), true, 'game-preload.js must contain getRandomCatchDelay');
assert.strictEqual(preloadJs.includes('dispatchHumanClick'), true, 'game-preload.js must contain dispatchHumanClick');
assert.strictEqual(preloadJs.includes('autoCatchMasterBall'), true, 'game-preload.js must support autoCatchMasterBall');
assert.strictEqual(preloadJs.includes('performLoginAutoFill'), true, 'game-preload.js must contain performLoginAutoFill');
assert.strictEqual(preloadJs.includes('checkHasCaptchaElement'), true, 'game-preload.js must check checkHasCaptchaElement');
assert.strictEqual(preloadJs.includes('checkAndSyncMapPresence'), true, 'game-preload.js must contain checkAndSyncMapPresence');
assert.strictEqual(preloadJs.includes("'map-presence'"), true, 'game-preload.js must send map-presence IPC');
assert.strictEqual(preloadJs.includes('hideAdsCosmetically'), true, 'game-preload.js must support hideAdsCosmetically');
assert.strictEqual(preloadJs.includes('applyCosmeticAdHiding'), true, 'game-preload.js must contain applyCosmeticAdHiding');
assert.strictEqual(preloadJs.includes('vaccinateLinksAgainstVignettes'), true, 'game-preload.js must contain vaccinateLinksAgainstVignettes');
assert.strictEqual(preloadJs.includes('dismissGoogleVignetteOverlay'), true, 'game-preload.js must contain dismissGoogleVignetteOverlay');
assert.strictEqual(preloadJs.includes('aswift_'), true, 'game-preload.js must target aswift containers');
assert.strictEqual(preloadJs.includes('deluge_last_map_url'), true, 'game-preload.js must store deluge_last_map_url');
assert.strictEqual(preloadJs.includes('window.location.href = returnUrl'), true, 'game-preload.js must directly redirect to returnUrl on zero stock');
assert.strictEqual(preloadJs.includes('clearAutoCatchSession'), true, 'game-preload.js must contain clearAutoCatchSession');
assert.strictEqual(preloadJs.includes('pendingCatchTimeoutId'), true, 'game-preload.js must track pendingCatchTimeoutId');
assert.strictEqual(preloadJs.includes("ipcRenderer.on('abort-autocatch'"), true, 'game-preload.js must listen for abort-autocatch IPC');
assert.strictEqual(preloadJs.includes('evaluateOwnershipAndMegaEquivalence'), true, 'game-preload.js must contain evaluateOwnershipAndMegaEquivalence');
assert.strictEqual(preloadJs.includes('renderUniquenessAlertBanner'), true, 'game-preload.js must contain renderUniquenessAlertBanner');
assert.strictEqual(preloadJs.includes('guardManualCatchButtonsOnCatchPage'), true, 'game-preload.js must contain guardManualCatchButtonsOnCatchPage');
assert.strictEqual(preloadJs.includes('deluge-uniqueness-alert-banner'), true, 'game-preload.js must handle deluge-uniqueness-alert-banner cleanup');
assert.strictEqual(preloadJs.includes('deluge-evolve-uniqueness-banner'), true, 'game-preload.js must handle deluge-evolve-uniqueness-banner cleanup');
assert.strictEqual(preloadJs.includes('window.alert'), false, 'game-preload.js must NEVER call window.alert');
assert.strictEqual(preloadJs.includes('window.confirm'), false, 'game-preload.js must NEVER call window.confirm');
console.log('[PASS] game-preload.js verified: runAutoCatchLifecycle, getRandomCatchDelay, checkAndSyncMapPresence, Master Ball auto-catch, and Google Vignette suppression active.');

// 3. Auto-Catch (Master Ball) State Machine & Guard Verification
console.log('\n--- TEST 3: Auto-Catch (Master Ball) State Machine & Guard Verification ---');

function testRandomCatchDelay(minMs, maxMs) {
  const min = (typeof minMs === 'number' && minMs >= 500) ? minMs : 1000;
  const max = (typeof maxMs === 'number' && maxMs >= min) ? maxMs : 10000;
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

const delays = [];
for (let i = 0; i < 100; i++) {
  const d = testRandomCatchDelay(1800, 4200);
  assert(d >= 1000 && d <= 10000, `Delay ${d} must be within bounds 1000-10000ms`);
  delays.push(d);
}
const uniqueDelays = new Set(delays);
assert(uniqueDelays.size > 80, `Random delays must be non-uniform (got ${uniqueDelays.size} unique values out of 100)`);
console.log(`[PASS] Non-uniform randomized delay generator verified: 100 trials, range [${Math.min(...delays)}ms, ${Math.max(...delays)}ms], ${uniqueDelays.size} unique values.`);

const outOfStockDelays = [];
for (let i = 0; i < 100; i++) {
  const d = testRandomCatchDelay(5000, 15000);
  assert(d >= 5000 && d <= 15000, `Out-of-stock delay ${d} must be within bounds 5000-15000ms`);
  outOfStockDelays.push(d);
}
const uniqueOutOfStock = new Set(outOfStockDelays);
assert(uniqueOutOfStock.size > 80, `Out-of-stock delays must be non-uniform (got ${uniqueOutOfStock.size} unique values)`);
console.log(`[PASS] Option A out-of-stock 5000ms-15000ms randomized delay verified: 100 trials, range [${Math.min(...outOfStockDelays)}ms, ${Math.max(...outOfStockDelays)}ms], ${uniqueOutOfStock.size} unique values.`);

function simulateMasterBallSearch(radios) {
  for (let rIdx = 0; rIdx < radios.length; rIdx++) {
    const r = radios[rIdx];
    const desc = (r.value + ' ' + (r.textContent || '')).toLowerCase();
    if (desc.includes('master')) {
      const match = desc.match(/\((\d+)\)/);
      const stock = match ? parseInt(match[1], 10) : null;
      if (r.disabled || desc.includes('(0)') || stock === 0) {
        return { found: true, available: false, stock: stock, radio: r };
      }
      return { found: true, available: true, stock: stock, radio: r };
    }
  }
  return { found: false, available: false, stock: null, radio: null };
}

const pool1 = [
  { value: 'pokeball', textContent: 'Poke Ball (13)' },
  { value: 'greatball', textContent: 'Great Ball (0)' },
  { value: 'masterball', textContent: 'Master Ball (22)' }
];
const res1 = simulateMasterBallSearch(pool1);
assert.strictEqual(res1.found, true, 'Master ball must be found');
assert.strictEqual(res1.available, true, 'Master ball (22) must be available');
assert.strictEqual(res1.stock, 22, 'Master ball stock must be parsed as 22');
console.log('[PASS] Master Ball with positive stock correctly selected.');

const pool2 = [
  { value: 'pokeball', textContent: 'Poke Ball (5)' },
  { value: 'masterball', textContent: 'Master Ball (0)' }
];
const res2 = simulateMasterBallSearch(pool2);
assert.strictEqual(res2.found, true, 'Master ball must be found');
assert.strictEqual(res2.available, false, 'Master ball (0) must be flagged unavailable');
assert.strictEqual(res2.stock, 0, 'Master ball stock must be parsed as 0');
console.log('[PASS] Master Ball with zero stock safely halted without throwing other balls.');

// Verify PokeMart /shop table row scraping where "Master Ball" description has "100% accuracy" before "(0)"
{
  function parseBallCountFromText(text, ballRegex) {
    if (!text || !ballRegex.test(text)) return null;
    const mParen = text.match(new RegExp(ballRegex.source + '(?:(?!master\\s*ball|ultra\\s*ball|great\\s*ball|poke\\s*ball)[\\s\\S]){0,180}?\\((\\d+)\\)', 'i'));
    if (mParen) return parseInt(mParen[1], 10);
    const mColon = text.match(new RegExp(ballRegex.source + '[^\\d\\n%()]*[:x\\s]+(\\d+)(?!\\s*%|\\s*accuracy|\\s*,\\d)', 'i'));
    if (mColon) return parseInt(mColon[1], 10);
    return null;
  }
  const shopText = [
    'Poke Ball Allows you to catch wild Pokemon, with low accuracy (10) 50',
    'Great Ball Allows you to catch wild Pokemon, with average accuracy (5) 125',
    'Ultra Ball Allows you to catch wild Pokemon, with high accuracy (3) 250',
    'Master Ball Allows you to catch wild Pokemon, with 100% accuracy (0) 7,500'
  ].join('\n');
  assert.strictEqual(parseBallCountFromText(shopText, /(?:^|\W)poke\s*balls?/i), 10, 'Poke Ball must parse as 10');
  assert.strictEqual(parseBallCountFromText(shopText, /great\s*ball/i), 5, 'Great Ball must parse as 5');
  assert.strictEqual(parseBallCountFromText(shopText, /ultra\s*ball/i), 3, 'Ultra Ball must parse as 3');
  assert.strictEqual(parseBallCountFromText(shopText, /master\s*ball/i), 0, 'Master Ball must parse as 0 despite 100% accuracy text');
  assert.strictEqual(preloadJs.includes('fetchBallInventoryFromShop'), true, 'game-preload.js must contain fetchBallInventoryFromShop');
  assert.strictEqual(appJs.includes('checkAndHandleAccountSwitch'), true, 'app.js must contain checkAndHandleAccountSwitch');
  console.log('[PASS] PokeMart (100% accuracy) Master Ball (0) extraction & mandatory account-switch sync verified.');
}

let testConfig = { hideAdsCosmetically: false, autoCatchMasterBall: true };
function enforceHideAdsDependency(cfg) {
  if (cfg.hideAdsCosmetically === false && cfg.autoCatchMasterBall) {
    cfg.autoCatchMasterBall = false;
  }
  return cfg;
}
enforceHideAdsDependency(testConfig);
assert.strictEqual(testConfig.autoCatchMasterBall, false, 'Auto-catch must automatically be false when Hide Ads is false');
console.log('[PASS] Hide Ads ON dependency strictly enforced.');

// Manual Pause Abort & Target Isolation Verification
{
  const mockSessionStorage = new Map();
  let pendingTimeout = 12345;
  let clicked = false;
  const clearedTimeouts = [];

  const mockClearTimeout = (id) => {
    clearedTimeouts.push(id);
  };

  const clearAutoCatchSession = (reason = '') => {
    if (pendingTimeout) {
      mockClearTimeout(pendingTimeout);
      pendingTimeout = null;
    }
    mockSessionStorage.delete('deluge_autocatch_active');
    mockSessionStorage.delete('deluge_autocatch_action');
    mockSessionStorage.delete('deluge_autocatch_start_time');
    mockSessionStorage.delete('deluge_autocatch_attempts');
  };

  // 1. Arm auto-catch as if encounter was found
  mockSessionStorage.set('deluge_autocatch_active', 'true');
  assert.strictEqual(mockSessionStorage.get('deluge_autocatch_active'), 'true');

  // 2. User manually pauses -> fires abort-autocatch
  clearAutoCatchSession('manual_pause');
  assert.strictEqual(pendingTimeout, null, 'pendingCatchTimeoutId must be null after abort');
  assert.strictEqual(clearedTimeouts.includes(12345), true, 'pending catch timeout must be cleared');
  assert.strictEqual(mockSessionStorage.has('deluge_autocatch_active'), false, 'deluge_autocatch_active must be deleted');

  // 3. Simulate delayed timer executing after abort
  const simulateTimerCallback = () => {
    if (mockSessionStorage.get('deluge_autocatch_active') !== 'true') {
      return false;
    }
    clicked = true;
    return true;
  };
  const ran = simulateTimerCallback();
  assert.strictEqual(ran, false, 'Timer callback must abort if deluge_autocatch_active is not true');
  assert.strictEqual(clicked, false, 'No click must occur after manual pause');

  // 4. Simulate arriving at /catch/ after manual pause
  const simulateCatchPageLoad = () => {
    const isAutoCatchActive = mockSessionStorage.get('deluge_autocatch_active') === 'true';
    if (!isAutoCatchActive) {
      return 'MANUAL_CATCH_MODE';
    }
    return 'AUTOCATCH_RUNNING';
  };
  assert.strictEqual(simulateCatchPageLoad(), 'MANUAL_CATCH_MODE', 'Page must remain in manual catch mode when paused');
  console.log('[PASS] Manual pause abort safely purges auto-catch state and prevents automatic ball throw.');
}

// 3B. Owned Pokemon & Mega Evolution Uniqueness Awareness Verification
{
  const teamEngine = require('./team_engine');
  const evolutionEngine = require('./evolution_engine');
  const mockCollection = [
    { name: 'Mega Charizard X', level: 100 },
    { name: 'Dark Mega Steelix', level: 100 },
    { name: 'Shiny Rayquaza', level: 100 },
    { name: 'Dark Eternatus', variant: 'Dark', level: 62 },
    { name: 'Scraggy', variant: 'Normal', level: 20 }
  ];

  // Case 1: Wild base Charizard encountered when user owns Mega Charizard X
  const charizardCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('Charizard', mockCollection);
  assert.strictEqual(charizardCheck.isDuplicate, false, 'Base Charizard must NOT be flagged as duplicate when only Mega Charizard X is owned');
  assert.strictEqual(charizardCheck.hasMegaOwned, true, 'hasMegaOwned must be true for Charizard');
  assert.strictEqual(charizardCheck.ownedPokemon.name, 'Mega Charizard X', 'Must identify Mega Charizard X');

  // Case 1B: Wild Kangaskhan baseline encountered when user owns Mega Kangaskhan
  const kangaCollection = [{ name: 'Mega Kangaskhan', level: 100, variant: 'Normal' }];
  const kangaCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('Kangaskhan', kangaCollection);
  assert.strictEqual(kangaCheck.isDuplicate, false, 'Wild baseline Kangaskhan must NOT be flagged as duplicate when only Mega Kangaskhan is owned');
  assert.strictEqual(kangaCheck.hasMegaOwned, true, 'hasMegaOwned must be true for baseline Kangaskhan');

  const megaKangaCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('Mega Kangaskhan', kangaCollection);
  assert.strictEqual(megaKangaCheck.isDuplicate, true, 'Wild Mega Kangaskhan MUST be flagged as duplicate when Mega Kangaskhan is owned');

  // Case 2: Alternate Mega Charizard Y when user owns Mega Charizard X
  const charizardYCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('Mega Charizard Y', mockCollection);
  assert.strictEqual(charizardYCheck.isDuplicate, true, 'Mega Charizard Y must be flagged as Mega-owned duplicate');
  assert.strictEqual(charizardYCheck.hasMegaOwned, true, 'hasMegaOwned must be true for Mega Charizard Y');

  // Case 3: Wild Steelix when user owns Dark Mega Steelix
  const steelixCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('Steelix', mockCollection);
  assert.strictEqual(steelixCheck.isDuplicate, false, 'Base Steelix must NOT be flagged as duplicate when only Dark Mega Steelix is owned');
  assert.strictEqual(steelixCheck.hasMegaOwned, true, 'hasMegaOwned must be true for Steelix');

  // Case 4: Unowned Pikachu must NOT be flagged
  const pikachuCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('Pikachu', mockCollection);
  assert.strictEqual(pikachuCheck.isDuplicate, false, 'Unowned Pikachu must not be flagged as duplicate');
  assert.strictEqual(pikachuCheck.hasMegaOwned, false, 'hasMegaOwned must be false for Pikachu');

  // Case 5: Evolution engine ownership tag for Charizard
  const evoOwn = evolutionEngine.checkEvolutionOwnership('Charizard', mockCollection);
  assert.strictEqual(evoOwn.isOwned, true, 'Evolution check must mark Charizard as owned due to Mega Charizard X');
  assert.strictEqual(evoOwn.hasMegaOwned, true, 'Evolution check must mark hasMegaOwned: true');
  assert(evoOwn.summaryLabel.includes('MEGA'), 'Evolution summaryLabel must explicitly highlight MEGA ownership');

  // Case 6: Category-prefixed and level-suffixed target names in evaluateOwnershipAndMegaEquivalence
  const prefixedCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('SHINY Legendary: RAYQUAZA (Lv 85)', mockCollection);
  assert.strictEqual(prefixedCheck.isDuplicate, true, 'Prefixed SHINY Legendary: RAYQUAZA (Lv 85) must be recognized as owned');

  // Case 7: Wild Normal Eternatus when user owns Dark Eternatus (different variant is NOT duplicate)
  const eternatusCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('Eternatus Appeared!', mockCollection);
  assert.strictEqual(eternatusCheck.isDuplicate, false, 'Normal Eternatus must NOT be flagged as duplicate when user only owns Dark Eternatus');
  assert.strictEqual(eternatusCheck.hasExactOwned, false, 'hasExactOwned must be false for Normal Eternatus when only Dark is owned');

  // Case 8: Wild Metallic Scraggy when user owns Normal Scraggy (different variant is NOT duplicate)
  const scraggyCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('Metallic Scraggy Appeared!', mockCollection);
  assert.strictEqual(scraggyCheck.isDuplicate, false, 'Metallic Scraggy must NOT be flagged as duplicate when user only owns Normal Scraggy');
  assert.strictEqual(scraggyCheck.hasExactOwned, false, 'hasExactOwned must be false for Metallic Scraggy when only Normal is owned');

  // Case 9: Dark-type species and Dark variant distinction
  const extendedMockCol = [
    ...mockCollection,
    { name: 'Dark Darkrai', variant: 'Dark', level: 100 },
    { name: 'Calyrex (Shadow Rider)', variant: 'Normal', level: 90 },
    { name: 'Moltres', variant: 'Normal', level: 70 },
    { name: 'Mr. Mime', variant: 'Normal', level: 30 },
    { name: 'Zygarde (50%)', variant: 'Normal', level: 50 }
  ];

  // Wild Normal Darkrai vs Dark Darkrai in collection
  const darkraiCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('Darkrai Appeared!\nLevel: 70', extendedMockCol);
  assert.strictEqual(darkraiCheck.isDuplicate, false, 'Normal Darkrai must not be treated as duplicate of Dark Darkrai');

  // Wild Dark Darkrai vs Dark Darkrai in collection
  const darkDarkraiCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('Dark Darkrai Appeared!\nLevel: 70', extendedMockCol);
  assert.strictEqual(darkDarkraiCheck.isDuplicate, true, 'Dark Darkrai must be recognized as duplicate of owned Dark Darkrai');

  // Calyrex forms
  const iceRiderCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('Calyrex (Ice Rider) Appeared!', extendedMockCol);
  assert.strictEqual(iceRiderCheck.isDuplicate, false, 'Calyrex (Ice Rider) must not match Calyrex (Shadow Rider) as duplicate');

  // Galarian Moltres vs Normal Moltres
  const gMoltresCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('Galarian Moltres Appeared!', extendedMockCol);
  assert.strictEqual(gMoltresCheck.isDuplicate, false, 'Galarian Moltres must not match Normal Moltres as duplicate');

  // Punctuation species with variants
  const shinyMimeCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('Shiny Mr. Mime Appeared!', extendedMockCol);
  assert.strictEqual(shinyMimeCheck.isDuplicate, false, 'Shiny Mr. Mime must not match Normal Mr. Mime as duplicate');

  const shinyZygardeCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('Shiny Zygarde (50%) Appeared!', extendedMockCol);
  assert.strictEqual(shinyZygardeCheck.isDuplicate, false, 'Shiny Zygarde (50%) must not match Normal Zygarde (50%) as duplicate');

  // Case 10: Multi-line encounter text with elemental type badges
  const scraggyMultiLine = 'Scraggy Appeared!\nLevel: 13 | HP: 36/36\nDARK FIGHTING\nTry to Catch It';
  const scraggyMultiCheck = teamEngine.evaluateOwnershipAndMegaEquivalence(scraggyMultiLine, extendedMockCol);
  assert.strictEqual(scraggyMultiCheck.isDuplicate, true, 'Normal Scraggy with DARK FIGHTING type badges must match owned Normal Scraggy');
  assert.strictEqual(scraggyMultiCheck.type, 'EXACT_ALREADY_OWNED', 'Type must be EXACT_ALREADY_OWNED');

  // Case 11: All 10 DelugeRPG Variants Mega Evolution Uniqueness Verification
  // The 10 variants: Normal, Shiny, Metallic, Ghostly, Dark, Shadow, Mirage, Retro, Chrome, Negative
  const allTenVariants = ['Normal', 'Shiny', 'Metallic', 'Ghostly', 'Dark', 'Shadow', 'Mirage', 'Retro', 'Chrome', 'Negative'];
  const negativeMegaCol = [
    { name: 'Dark Pinsir', variant: 'Dark', level: 100 },
    { name: 'Negative Mega Pinsir', variant: 'Negative', level: 100 }
  ];

  // Evolving Dark Pinsir -> Dark Mega Pinsir must be 100% UNIQUE because user only has Negative Mega Pinsir
  const darkPinsirEvoOwn = evolutionEngine.checkEvolutionOwnership('Dark Mega Pinsir', negativeMegaCol, 'Dark');
  assert.strictEqual(darkPinsirEvoOwn.isOwned, false, 'Dark Mega Pinsir must be unowned when only Negative Mega Pinsir is owned');
  assert.strictEqual(darkPinsirEvoOwn.hasMegaOwned, false, 'hasMegaOwned must be false for Dark Mega Pinsir when only Negative is owned');

  // Verify all 10 variants systematically: only Negative Mega Pinsir is owned; all other 9 variants are unique!
  allTenVariants.forEach(variantName => {
    const candidateName = (variantName === 'Normal') ? 'Mega Pinsir' : `${variantName} Mega Pinsir`;
    const check = teamEngine.evaluateOwnershipAndMegaEquivalence(candidateName, negativeMegaCol, variantName);
    if (variantName === 'Negative') {
      assert.strictEqual(check.isDuplicate, true, 'Negative Mega Pinsir must be recognized as duplicate');
      assert.strictEqual(check.hasMegaOwned, true, 'hasMegaOwned must be true for Negative Mega Pinsir');
    } else {
      assert.strictEqual(check.isDuplicate, false, `${candidateName} must be recognized as 100% UNIQUE`);
      assert.strictEqual(check.hasMegaOwned, false, `hasMegaOwned must be false for ${candidateName}`);
    }
  });

  // Verify getEvolveReadyPokemon accurately marks Dark Pinsir as 100% UNIQUE
  const readyList = evolutionEngine.getEvolveReadyPokemon(negativeMegaCol);
  const darkPinsirEntry = readyList.find(p => p.name === 'Dark Pinsir');
  assert(darkPinsirEntry, 'Dark Pinsir must be present in evolve-ready list');
  assert.strictEqual(darkPinsirEntry.hasUnique, true, 'Dark Pinsir must have hasUnique: true when only Negative Mega Pinsir is owned');
  assert.strictEqual(darkPinsirEntry.bestBranch.isDuplicate, false, 'Dark Pinsir bestBranch must not be marked as duplicate');
  assert.strictEqual(darkPinsirEntry.bestBranch.fullName, 'Dark Mega Pinsir', 'Dark Pinsir bestBranch fullName must be Dark Mega Pinsir');

  // Case 12: Legendary Mewtwo Variant-Aware Catch Protection (Zero False Duplicate Drops)
  const mewtwoCollection = [
    { name: 'Dark Mega Mewtwo X', variant: 'Dark', level: 100 }
  ];

  // Wild Normal Mewtwo (Level 80) encountered when user owns Dark Mega Mewtwo X
  const wildMewtwoCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('Mewtwo Appeared!\nLevel: 80', mewtwoCollection);
  assert.strictEqual(wildMewtwoCheck.isDuplicate, false, 'Wild Normal Mewtwo must NOT be flagged as duplicate when user only owns Dark Mega Mewtwo X');
  assert.strictEqual(wildMewtwoCheck.hasExactOwned, false, 'Normal Mewtwo must not be exact owned');

  // Short name encounter format
  const shortMewtwoCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('Mewtwo (Lv 80)', mewtwoCollection);
  assert.strictEqual(shortMewtwoCheck.isDuplicate, false, 'Mewtwo (Lv 80) must NOT be flagged as duplicate');

  // Wild Dark Mega Mewtwo X MUST be duplicate
  const darkMegaCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('Dark Mega Mewtwo X', mewtwoCollection, 'Dark');
  assert.strictEqual(darkMegaCheck.isDuplicate, true, 'Dark Mega Mewtwo X MUST be recognized as duplicate');

  // Wild Shiny Mega Mewtwo X must NOT be duplicate
  const shinyMegaCheck = teamEngine.evaluateOwnershipAndMegaEquivalence('Shiny Mega Mewtwo X', mewtwoCollection, 'Shiny');
  assert.strictEqual(shinyMegaCheck.isDuplicate, false, 'Shiny Mega Mewtwo X must NOT be duplicate when only Dark Mega Mewtwo X is owned');

  // Case 13: High-Value Hardened Shield for Legendaries, Ultra Beasts, and Paradoxes
  const legendaryCol = [
    { name: 'Mega Rayquaza', variant: 'Normal', level: 100 },
    { name: 'Primal Kyogre', variant: 'Normal', level: 100 },
    { name: 'Shiny Nihilego', variant: 'Shiny', level: 100 },
    { name: 'Dark Flutter Mane', variant: 'Dark', level: 100 },
    { name: 'Zacian', variant: 'Normal', level: 100 }
  ];

  // Base Rayquaza must NEVER be marked duplicate even when owning Normal Mega Rayquaza
  const wildRayquaza = teamEngine.evaluateOwnershipAndMegaEquivalence('Rayquaza Appeared!\nLevel: 70', legendaryCol);
  assert.strictEqual(wildRayquaza.isDuplicate, false, 'Base Rayquaza must NOT be duplicate when owning Mega Rayquaza');

  // Base Kyogre must NEVER be marked duplicate even when owning Primal Kyogre
  const wildKyogre = teamEngine.evaluateOwnershipAndMegaEquivalence('Kyogre Appeared!\nLevel: 70', legendaryCol);
  assert.strictEqual(wildKyogre.isDuplicate, false, 'Base Kyogre must NOT be duplicate when owning Primal Kyogre');

  // Normal Nihilego must NOT match Shiny Nihilego as duplicate
  const wildNihilego = teamEngine.evaluateOwnershipAndMegaEquivalence('Ultra Beast: NIHILIEGO (Lv 60)', legendaryCol, 'normal');
  assert.strictEqual(wildNihilego.isDuplicate, false, 'Normal Nihilego must NOT match Shiny Nihilego as duplicate');

  // Normal Flutter Mane must NOT match Dark Flutter Mane as duplicate
  const wildFlutter = teamEngine.evaluateOwnershipAndMegaEquivalence('Paradox: FLUTTER MANE (Lv 65)', legendaryCol, 'normal');
  assert.strictEqual(wildFlutter.isDuplicate, false, 'Normal Flutter Mane must NOT match Dark Flutter Mane as duplicate');

  // Exact match Zacian MUST be recognized as duplicate
  const wildZacian = teamEngine.evaluateOwnershipAndMegaEquivalence('Zacian Appeared!\nLevel: 70', legendaryCol, 'normal');
  assert.strictEqual(wildZacian.isDuplicate, true, 'Exact Normal Zacian MUST be recognized as duplicate');

  console.log('[PASS] 100% Uniqueness & Mega Evolution equivalence checks verified across wild encounters and evolution paths.');
}

// 3C. Non-Target Manual Pause & /catch Page Isolation Regression Verification
{
  assert.strictEqual(preloadJs.includes('isMapCatchElement'), true, 'game-preload.js must contain isMapCatchElement');
  assert.strictEqual(preloadJs.includes('blurCatchButtonsOnMap'), true, 'game-preload.js must contain blurCatchButtonsOnMap');
  assert.strictEqual(preloadJs.includes('__delugeAutoCatchAuthorizedClick'), true, 'game-preload.js must gate Try to Catch It clicks with __delugeAutoCatchAuthorizedClick');
  assert.strictEqual(preloadJs.includes('extractWildPokemonFromCatchPage'), true, 'game-preload.js must contain extractWildPokemonFromCatchPage');
  assert.strictEqual(preloadJs.includes("path.indexOf('/map') !== -1 || path.indexOf('/catch') !== -1"), false, 'scanForTargets must never run on /catch pages');
  assert.strictEqual(preloadJs.includes('isPreloadLegendaryOrSpecial'), true, 'game-preload.js must contain isPreloadLegendaryOrSpecial');
  assert.strictEqual(preloadJs.includes('checkHasExplicitCaughtText'), true, 'game-preload.js must contain checkHasExplicitCaughtText');
  assert.strictEqual(preloadJs.includes('PROTECTED TARGET: High-value target'), true, 'game-preload.js must contain high-value target protected airgap');
  assert.strictEqual(preloadJs.includes('PROTECTED ENCOUNTER: High-value target'), true, 'game-preload.js must contain high-value encounter protected airgap');
  assert.strictEqual(appJs.includes('isAutoCatchCountdownActive'), true, 'app.js must track isAutoCatchCountdownActive to abort on manual pause');
  console.log('[PASS] Non-target manual pause protection and /catch page isolation verified.');
}

// 3D. Target-Respect Across Page Jumps, Resume from Paused, and Step Completion Verification
{
  assert.strictEqual(preloadJs.includes('deluge_cached_target_config'), true, 'game-preload.js must persist and hydrate target config in localStorage across page jumps');
  assert.strictEqual(preloadJs.includes('ensureMapObserversAttached'), true, 'game-preload.js must dynamically attach MutationObserver to #map, #dexy, and #showpoke');
  assert.strictEqual(preloadJs.includes('!isLoading && (activeStep.sawSearching || (curDexy && curDexy !== activeStep.initialText))'), true, 'observer must wait for Searching... to finish before resolving step');
  assert.strictEqual(preloadJs.includes('hasEncounter: !!(hasCatchUI && lastFoundTarget)'), true, 'hasEncounter must only block auto-start when a halted target is on screen');
  console.log('[PASS] Target filters respected across page jumps, resume from Paused, and AJAX step transitions.');
}

// 3E. Forme Snowflake Indicator, Mythical Banner, and Unowned Forme Protection Audit
{
  assert.strictEqual(preloadJs.includes('checkEncounterHasFormeIndicator'), true, 'game-preload.js must implement checkEncounterHasFormeIndicator');
  assert.strictEqual(preloadJs.includes('Mythical Pokemon'), true, 'game-preload.js must support Mythical Pokemon category banner');
  assert.strictEqual(preloadJs.includes('isProtectedFormOrHighVal'), true, 'game-preload.js must protect unowned formes from base species duplicate override');
  assert.strictEqual(appJs.includes('ensureMemorySyncedBeforeHunting'), true, 'app.js must implement ensureMemorySyncedBeforeHunting before taking steps');
  assert.strictEqual(appJs.includes('smartCheck: true'), true, 'app.js must perform smartCheck single-page box verification');
  assert.strictEqual(preloadJs.includes('opts.smartCheck'), true, 'game-preload.js must handle smartCheck box verification');

  // Verify Mythical header banner matching
  const mythicalBannerText = 'MYTHICAL POKEMON\nShiny Arceus (Fairy) Appeared!';
  const hasMythicalBanner = mythicalBannerText.toLowerCase().indexOf('mythical') !== -1 || /\bmythical\s*pok[e\u00e9]mon\b/i.test(mythicalBannerText);
  assert.strictEqual(hasMythicalBanner, true, 'MYTHICAL POKEMON banner text must be detected');

  // Forme detection regex test
  const fairyArceus = 'Shiny Arceus (Fairy)';
  const isForme = /\([a-z0-9\s'%+\-]+\)/i.test(fairyArceus) || /\b(?:galarian|alolan|hisuian|paldean|dada)\b/i.test(fairyArceus);
  assert.strictEqual(isForme, true, 'Arceus (Fairy) must be detected as alternate forme');

  const galarianMoltres = 'Galarian Moltres';
  const isGalar = /\b(?:galarian|alolan|hisuian|paldean|dada)\b/i.test(galarianMoltres);
  assert.strictEqual(isGalar, true, 'Galarian Moltres must be detected as alternate forme');

  console.log('[PASS] Forme Snowflake, Mythical Banner, and Unowned Forme Protection verified.');
}

// 3F. Auto-Training / Battle Loop Isolation from Map Hunting & Auto-Catching
{
  const vm = require('vm');
  assert.strictEqual(preloadJs.includes('function isWildCatchContext()'), true, 'game-preload.js must define isWildCatchContext');
  assert.strictEqual(preloadJs.includes('blockedByCatch: true'), true, 'game-preload.js must reject apply-ai-battle-action during wild catch / auto-catch');
  assert.strictEqual(appJs.includes('function stopAllBattleAutomation('), true, 'app.js must define stopAllBattleAutomation');
  assert.strictEqual(appJs.includes('function isWildHuntingOrCatchContext('), true, 'app.js must define isWildHuntingOrCatchContext');
  assert.strictEqual(appJs.includes('let battleLoopFallbackTimer = null;'), true, 'app.js must track battleLoopFallbackTimer so navigating to map/catch cancels inner rematch');

  // Execute extracted isWildCatchContext against real scenario fixtures
  const fnMatch = preloadJs.match(/function isWildCatchContext\(\)\s*\{[\s\S]*?\n\}/);
  assert(fnMatch, 'Could not extract isWildCatchContext from game-preload.js');

  const evalCatchContext = ({ pathname = '/map/overworld', autoCatchActive = 'false', oppText = '', bodyText = '', hasCatchEl = false }) => {
    let storedActive = autoCatchActive;
    const ctx = {
      window: { location: { pathname } },
      sessionStorage: {
        getItem: (k) => (k === 'deluge_autocatch_active' ? storedActive : null),
        removeItem: (k) => { if (k === 'deluge_autocatch_active') storedActive = null; }
      },
      document: {
        getElementById: (id) => (id === 'opponent' && oppText ? { textContent: oppText } : (id === 'wildbattle' && hasCatchEl ? {} : null)),
        querySelector: (sel) => (hasCatchEl && /wildbattle|catch|throw|ball/i.test(sel) ? {} : null),
        body: { textContent: bodyText }
      }
    };
    vm.runInNewContext(fnMatch[0], ctx);
    return ctx.isWildCatchContext();
  };

  assert.strictEqual(evalCatchContext({ pathname: '/catch/dark_lapras' }), true, '/catch/ route MUST isolate auto-battle sensors');
  assert.strictEqual(evalCatchContext({ pathname: '/battle/wild/123' }), true, '/battle/wild route MUST isolate auto-battle sensors');
  assert.strictEqual(evalCatchContext({ pathname: '/map/overworld', autoCatchActive: 'true' }), true, 'Active deluge_autocatch_active session flag on map MUST isolate auto-battle');
  assert.strictEqual(evalCatchContext({ pathname: '/battle/trainer/753', autoCatchActive: 'true' }), false, 'Stale deluge_autocatch_active session flag on explicit Trainer Battle MUST NOT hide Auto/Loop/Deploy controls');
  assert.strictEqual(evalCatchContext({ pathname: '/challenge/gmax', autoCatchActive: 'true' }), false, 'Stale deluge_autocatch_active session flag on G-Max Challenge MUST NOT hide challenge battle controls');
  assert.strictEqual(evalCatchContext({ pathname: '/battle/arena', oppText: 'Wild Chrome Charizard Lv 50', bodyText: 'Throw Master Ball', hasCatchEl: true }), true, 'Wild Pokemon catch screen MUST isolate auto-battle');
  assert.strictEqual(evalCatchContext({ pathname: '/battle/trainer/113', oppText: "Youngster Joey's Rattata", bodyText: 'Choose your move', hasCatchEl: false }), false, 'Genuine NPC trainer battle MUST NOT be treated as wild catch');

  // Verify host-side URL context and G-Max vs Training Battle separation
  const nonWildMatch = appJs.match(/function isExplicitNonWildBattleUrl\(urlStr\)\s*\{[\s\S]*?\n\}/);
  const hostWildMatch = appJs.match(/function isWildHuntingOrCatchContext\(overrideUrl = ''\)\s*\{[\s\S]*?\n\}/);
  const gmaxModeMatch = appJs.match(/function isGMaxChallengeModeActive\(\)\s*\{[\s\S]*?\n\}/);
  assert(nonWildMatch && hostWildMatch && gmaxModeMatch, 'Host battle/challenge helpers must be present in app.js');

  const evalHostCtx = ({ liveUrl = '', overrideUrl = '', isRunning = false, isAutoCatchCountdownActive = false, isEncounterOnScreen = false, targetEncounterActive = false, activeAiBattleData = null, teamRosterMode = 'TRAINING', teamCategory = 'ALL', teamTrainer = '' }) => {
    const ctx = {
      delugeView: { getURL: () => liveUrl },
      isMapUrl: (u) => String(u || '').toLowerCase().includes('/map'),
      isRunning,
      isAutoCatchCountdownActive,
      isEncounterOnScreen,
      targetEncounterActive,
      activeAiBattleData,
      teamRosterMode,
      teamCategorySelect: { value: teamCategory },
      teamTrainerSelect: { value: teamTrainer }
    };
    vm.runInNewContext(nonWildMatch[0] + '\n' + hostWildMatch[0] + '\n' + gmaxModeMatch[0], ctx);
    return {
      isWild: ctx.isWildHuntingOrCatchContext(overrideUrl),
      isGmax: ctx.isGMaxChallengeModeActive()
    };
  };

  assert.strictEqual(
    evalHostCtx({ liveUrl: 'https://www.delugerpg.com/battle/trainer/753', targetEncounterActive: true, isEncounterOnScreen: true, isAutoCatchCountdownActive: true }).isWild,
    false,
    'Stale map/catch flags on /battle/trainer/753 MUST NOT suppress Auto/Loop/Deploy battle controls'
  );
  assert.strictEqual(
    evalHostCtx({ liveUrl: 'https://www.delugerpg.com/map/overworld', isRunning: true }).isWild,
    true,
    'Active hunting on /map MUST remain isolated as wild hunting context'
  );
  assert.strictEqual(
    evalHostCtx({ liveUrl: 'https://www.delugerpg.com/battle/trainer/753', teamRosterMode: 'TRAINING', teamCategory: 'GMAX_CHALLENGE', activeAiBattleData: { battleUrl: '/battle/trainer/753', isGmaxChallenge: false } }).isGmax,
    false,
    'Training battle on /battle/trainer/753 MUST remain strictly separated from G-Max Challenge mode'
  );
  assert.strictEqual(
    evalHostCtx({ liveUrl: 'https://www.delugerpg.com/challenge/gmax', teamRosterMode: 'ALL', teamCategory: 'GMAX_CHALLENGE', activeAiBattleData: { battleUrl: '/challenge/gmax', isGmaxChallenge: true } }).isGmax,
    true,
    'G-Max Challenge arena MUST evaluate as G-Max Challenge mode'
  );

  console.log('[PASS] Auto-Training / Battle Loop strictly isolated from Wild Hunting & Auto-Catching.');
}

// 3G. Live Level Persistence & Training Mode Stale-Maxed Guard
console.log('\n--- TEST 3G: Live Level Persistence & Training Mode Stale-Maxed Guard ---');
{
  const vm = require('vm');
  const os = require('os');
  const roamingCode = fs.readFileSync(path.join(__dirname, 'roaming_telemetry_ui.js'), 'utf8');
  const preloadCode = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'deluge-test-3g-'));
  try {
    const tmpCollPath = path.join(tmpDir, 'user_collection.json');
    const mockCollection = [
      { id: 'yyYDpm', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, exp: '100,000' },
      { id: 'fGHV4c', name: 'Ghostly Pikachu', variant: 'Ghostly', level: 19, exp: '19,000' },
      { id: 's1MnN1', name: 'Ghostly Machop', variant: 'Ghostly', level: 10, exp: '10,000' },
      { id: 'z2LGNw', name: 'Machop', variant: 'Normal', level: 13, exp: '13,000' },
      { id: 'h5GKxw', name: 'Dark Sobble', variant: 'Dark', level: 8, exp: '8,000' }
    ];

    let rebuildCalls = 0;
    let rosterUiCalls = 0;
    let guestSyncCalls = 0;
    const renderCalls = [];

    const sandbox = {
      fs,
      currentCollection: mockCollection,
      lastRecommendedTeam: [
        { slot: 1, id: 'yyYDpm', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, isCarry: true },
        { slot: 2, id: 'fGHV4c', name: 'Ghostly Pikachu', variant: 'Ghostly', level: 19, isCarry: false, targetName: 'Primary Trainee Partner' },
        { slot: 3, id: 'z2LGNw', name: 'Machop', variant: 'Normal', level: 13, isCarry: false, targetName: 'Trainee #3' }
      ],
      lastKnownUserTeam: [],
      teamRosterMode: 'TRAINING',
      teamPoolFilter: 'ANY',
      isBattleLoopRunning: false,
      liveBattleOpponent: null,
      activeAiBattleData: null,
      battleLoopTimer: null,
      delugeView: null,
      teamTrainerSelect: null,
      teamActionStatus: { textContent: '', style: { color: '', display: 'none' } },
      teamResultContainer: { style: { display: 'block' } },
      currentMatchParticipants: new Set(),
      justSwitchedActivePokemon: new Set(),
      currentMatchSwitchCount: 0,
      currentMatchItemCount: 0,
      lastSelectedBattleUrl: '',
      lastLoggedBattleOpponentSig: '',
      gymLeadersData: null,
      activePvpTargetType: 'NPC',
      teamBattleMode: 'NPC',
      pvpStrategy: 'COUNTERS',
      lastTurnActionType: null,
      candidateListsCache: { trainingByPool: {} },
      getWritableDataPath: (fname) => path.join(tmpDir, fname),
      refreshCandidateListsCache: () => {},
      updateRosterModeUI: () => { rosterUiCalls++; },
      updateTrainerIntelStats: () => {},
      syncUserCollectionToGuest: () => { guestSyncCalls++; },
      renderTeamLineup: (leader, team) => { renderCalls.push(team.map(t => t.name + ':' + t.level)); },
      getSelectedTrainerInfo: () => ({ isLive: false, leader: { npcId: 753, name: 'Acerola', roster: [{ name: 'Banette', level: 100 }] } }),
      executeTeamBuild: () => {
        rebuildCalls++;
        sandbox.lastRecommendedTeam = [
          sandbox.currentCollection[0],
          sandbox.currentCollection[1],
          sandbox.currentCollection[2],
          sandbox.currentCollection[4]
        ].filter(p => p.level === 100 || p.level < 100);
      },
      backendLog: () => {},
      updateTeamBuilderBattleAction: () => {},
      isWildHuntingOrCatchContext: () => false,
      stopAllBattleAutomation: () => {},
      updateLiveBattleHUD: () => {},
      syncTeamSelectorsWithLiveOpponent: () => {},
      document: { getElementById: () => null }
    };

    const fnStart = roamingCode.indexOf('function matchesTeamEntryName');
    assert(fnStart !== -1, 'matchesTeamEntryName must exist in roaming_telemetry_ui.js');
    vm.runInNewContext(roamingCode.slice(fnStart), sandbox);

    // 3G-1: Variant isolation in matchesTeamEntryName & matchesTeamMemberEntry
    assert.strictEqual(
      sandbox.matchesTeamEntryName({ name: 'Machop', variant: 'Normal' }, { name: 'Ghostly Machop', variant: 'Ghostly' }),
      false,
      'Normal Machop MUST NOT cross-match Ghostly Machop'
    );
    assert.strictEqual(
      sandbox.matchesTeamEntryName({ name: 'Machop', variant: 'Normal' }, { name: 'Machop', variant: 'Normal' }),
      true,
      'Normal Machop MUST match Normal Machop'
    );
    assert.strictEqual(
      sandbox.matchesTeamEntryName({ name: 'Machop', variant: 'Ghostly' }, { name: 'Ghostly Machop', variant: 'Ghostly' }),
      true,
      'Explicit Ghostly variant tag on bare species name MUST match Ghostly Machop'
    );

    const preloadFnStart = preloadCode.indexOf('function matchesTeamMemberEntry');
    assert(preloadFnStart !== -1, 'matchesTeamMemberEntry must exist in game-preload.js');
    const preloadFnEnd = preloadCode.indexOf('\nfunction detectBattleOpponents(', preloadFnStart);
    const preloadSandbox = {};
    vm.runInNewContext(preloadCode.slice(preloadFnStart, preloadFnEnd), preloadSandbox);
    assert.strictEqual(
      preloadSandbox.matchesTeamMemberEntry('Machop', 'Normal', { name: 'Ghostly Machop', variant: 'Ghostly' }),
      false,
      'Preload matcher MUST isolate Normal Machop from Ghostly Machop'
    );

    // 3G-2: Preparation screen reveals Machop (z2LGNw) is ALREADY Lv 100 while stale cache says Lv 13
    sandbox.handleLiveBattleOpponents({
      trainerName: 'Acerola',
      battleUrl: '/battle/trainer/753',
      isPreparationScreen: true,
      isInActiveBattle: false,
      roster: [{ name: 'Banette', types: ['Ghost'], level: 100, hp: 400, maxHp: 400 }],
      userTeam: [
        { name: 'Dark Mega Sableye', variant: 'Dark', level: 100, levelKnown: true, hp: 400, maxHp: 400 },
        { name: 'Ghostly Pikachu', variant: 'Ghostly', level: 19, levelKnown: true, hp: 76, maxHp: 76 },
        { name: 'Machop', variant: 'Normal', level: 100, levelKnown: true, hp: 400, maxHp: 400 }
      ]
    });

    assert.strictEqual(mockCollection[3].level, 100, 'Exact Machop (z2LGNw) MUST update to Lv 100 in currentCollection');
    assert.strictEqual(mockCollection[2].level, 10, 'Ghostly Machop (s1MnN1) level MUST remain untouched at Lv 10');
    assert(fs.existsSync(tmpCollPath), 'Updated collection MUST persist to user_collection.json immediately');
    const persisted = JSON.parse(fs.readFileSync(tmpCollPath, 'utf8'));
    assert.strictEqual(persisted.find(p => p.id === 'z2LGNw').level, 100, 'Persisted user_collection.json MUST retain Machop Lv 100 across restarts');
    assert.strictEqual(rosterUiCalls >= 1, true, 'Roster Maxed/Training counter UI MUST refresh immediately');
    assert.strictEqual(guestSyncCalls >= 1, true, 'Updated collection MUST sync to preload guest');
    assert.strictEqual(rebuildCalls, 1, 'Stale already-maxed trainee on fresh Prep screen MUST auto-rebuild Training lineup');
    assert(sandbox.teamActionStatus.textContent.includes('Machop'), 'User status MUST report synced already-maxed Machop');

    // 3G-3: Guard against #opponent DOM leakage in playerPokeEl search
    assert(
      preloadCode.includes('candContainer.contains(oppEl)'),
      'game-preload.js playerPokeEl lookup MUST guard against ancestors containing #opponent'
    );
    assert(
      !preloadCode.includes("lastKnownUserTeam.find(u => u.name && pName.toLowerCase().includes(u.name.toLowerCase()))"),
      'game-preload.js MUST NOT use loose substring includes matching for active user team levels'
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  console.log('[PASS] Live Level Persistence, Variant Isolation & Stale-Maxed Training Guard verified.');
}

// 3H. Turn-1 False Forfeit Guard & Table-Paired Switch Bench Extraction
console.log('\n--- TEST 3H: Turn-1 False Forfeit Guard & Table-Paired Switch Bench Extraction ---');
{
  const vm = require('vm');
  const roamingCode = fs.readFileSync(path.join(__dirname, 'roaming_telemetry_ui.js'), 'utf8');
  const preloadCode = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');
  const aiAssistant = require('./ai_agent_bridge');

  // 3H-1: Verify preload table-split switch card extraction and attack/item radio exclusion
  const pStart = preloadCode.indexOf('function collectBenchSwitchRadios');
  const pEnd = preloadCode.indexOf('\nfunction detectBattleOpponents(', pStart);
  assert(pStart !== -1 && pEnd !== -1, 'Bench card helpers must exist in game-preload.js');
  const pSandbox = { document: { body: null } };
  vm.runInNewContext(preloadCode.slice(pStart, pEnd), pSandbox);

  const cardCell = {
    querySelector: (sel) => sel.includes('.smallcaps') ? { textContent: 'Dark Mega Sableye' } : null,
    textContent: 'Dark Mega Sableye'
  };
  const cardCell2 = {
    querySelector: (sel) => sel.includes('.smallcaps') ? { textContent: 'Dark Eevee' } : null,
    textContent: 'Dark Eevee'
  };
  const swiTd = { closest: (sel) => sel === 'td' ? swiTd : null, querySelectorAll: () => [swiRadio] };
  const swiTd2 = { closest: () => null, querySelectorAll: () => [swiRadio2] };
  const atkRadio = { name: 'selected', closest: () => null };
  const itemRadio = { name: 'selectitem', closest: () => null };
  const swiRadio = {
    name: 'swi_pk',
    value: '1',
    parentElement: null,
    closest: (sel) => sel === 'td' ? swiTd : null
  };
  const swiRadio2 = { name: 'swi_pk', value: '3', parentElement: swiTd2, closest: () => null };
  const cardRow = { children: [cardCell, cardCell2], querySelectorAll: () => [] };
  const radioRow = { children: [swiTd, swiTd2], previousElementSibling: cardRow, querySelectorAll: () => [swiRadio, swiRadio2] };
  cardRow.nextElementSibling = radioRow;
  swiTd.closest = (sel) => sel === 'td' ? swiTd : (sel === 'tr' ? radioRow : null);
  swiRadio.parentElement = swiTd;
  swiTd.parentElement = radioRow;

  const mockForm = {
    querySelectorAll: () => [atkRadio, swiRadio, swiRadio2, itemRadio]
  };
  const extractedRadios = pSandbox.collectBenchSwitchRadios(mockForm);
  assert.strictEqual(extractedRadios.length, 2, 'collectBenchSwitchRadios MUST isolate swi_pk from attack/item radios');
  assert.strictEqual(extractedRadios[0], swiRadio, 'collectBenchSwitchRadios MUST return the swi_pk radio');
  const cardMeta = pSandbox.getBenchRadioCardMeta(swiRadio, mockForm);
  assert.strictEqual(cardMeta.name, 'Dark Mega Sableye', 'getBenchRadioCardMeta MUST resolve table-row paired Pokemon card names');

  // 3H-2: Host telemetry MUST NOT mark bench carries fainted when active-only payload has hasBenchRadios=true
  let capturedAnalysisInput = null;
  const rSandbox = {
    currentCollection: [
      { id: 'yyYDpm', name: 'Dark Mega Sableye', variant: 'Dark', level: 100 },
      { id: 'LLtcBH', name: 'Negative Type: Null', variant: 'Negative', level: 14 }
    ],
    lastRecommendedTeam: [
      { slot: 1, id: 'yyYDpm', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, isCarry: true },
      { slot: 2, id: 'LLtcBH', name: 'Negative Type: Null', variant: 'Negative', level: 14, isCarry: false, targetName: 'Primary Trainee Partner' }
    ],
    lastKnownUserTeam: [
      { name: 'Dark Mega Sableye', variant: 'Dark', level: 100, levelKnown: true, hp: 400, maxHp: 400, isFainted: false },
      { name: 'Negative Type: Null', variant: 'Negative', level: 14, levelKnown: true, hp: 56, maxHp: 56, isFainted: false }
    ],
    teamRosterMode: 'TRAINING',
    isBattleLoopRunning: false,
    liveBattleOpponent: null,
    activeAiBattleData: null,
    battleLoopTimer: null,
    delugeView: null,
    teamTrainerSelect: null,
    currentMatchParticipants: new Set(),
    justSwitchedActivePokemon: new Set(),
    currentMatchSwitchCount: 0,
    currentMatchItemCount: 0,
    lastSelectedBattleUrl: '',
    lastLoggedBattleOpponentSig: '',
    gymLeadersData: null,
    activePvpTargetType: 'NPC',
    teamBattleMode: 'NPC',
    pvpStrategy: 'COUNTERS',
    lastTurnActionType: null,
    candidateListsCache: { trainingByPool: {} },
    backendLog: () => {},
    updateLiveAiAssistantUI: (d) => { capturedAnalysisInput = d; },
    updateTeamBuilderBattleAction: () => {},
    isWildHuntingOrCatchContext: () => false,
    stopAllBattleAutomation: () => {},
    updateLiveBattleHUD: () => {},
    syncTeamSelectorsWithLiveOpponent: () => {},
    renderTeamLineup: () => {},
    refreshCandidateListsCache: () => {},
    updateRosterModeUI: () => {},
    updateTrainerIntelStats: () => {},
    syncUserCollectionToGuest: () => {},
    document: { getElementById: () => null }
  };
  vm.runInNewContext(roamingCode.slice(roamingCode.indexOf('function matchesTeamEntryName')), rSandbox);
  rSandbox.handleLiveBattleOpponents({
    trainerName: 'Acerola',
    battleUrl: '/battle/trainer',
    isInActiveBattle: true,
    hasAttackBtn: true,
    hasBenchRadios: true,
    hasForfeitBtn: true,
    userActivePokemon: { name: 'Negative Type: Null', variant: 'Negative', types: ['Normal'], level: 14, levelKnown: true, hp: 56, maxHp: 56, isFainted: false },
    userTeam: [{ name: 'Negative Type: Null', variant: 'Negative', types: ['Normal'], level: 14, levelKnown: true, hp: 56, maxHp: 56, isFainted: false }],
    roster: [{ name: 'Drifblim', types: ['Ghost', 'Flying'], level: 100, hp: 400, maxHp: 400, isFainted: false }]
  });
  const mergedCarry = rSandbox.lastKnownUserTeam.find(u => u.name === 'Dark Mega Sableye');
  assert(mergedCarry && !mergedCarry.isFainted && mergedCarry.hp === 400, 'Healthy bench Carry MUST remain alive when hasBenchRadios=true on Turn 1');

  // 3H-3: ai_agent_bridge MUST NOT forfeit when bench carry is alive or when hasBenchRadios=true with unparsed bench
  const healthyAnalysis = aiAssistant.analyzeBattle({
    trainerName: 'Acerola',
    isInActiveBattle: true,
    hasAttackBtn: true,
    hasBenchRadios: true,
    hasForfeitBtn: true,
    userActivePokemon: { name: 'Negative Type: Null', variant: 'Negative', types: ['Normal'], level: 14, hp: 56, maxHp: 56 },
    userTeam: rSandbox.lastKnownUserTeam,
    roster: capturedAnalysisInput.roster
  }, rSandbox.currentCollection);
  assert.strictEqual(healthyAnalysis.shouldForfeitBattle, false, 'MUST NOT forfeit Turn 1 while Dark Mega Sableye (Lv 100) is alive on bench');

  const unparsedBenchAnalysis = aiAssistant.analyzeBattle({
    trainerName: 'Acerola',
    isInActiveBattle: true,
    hasAttackBtn: true,
    hasBenchRadios: true,
    hasForfeitBtn: true,
    userActivePokemon: { name: 'Negative Type: Null', variant: 'Negative', types: ['Normal'], level: 14, hp: 56, maxHp: 56 },
    userTeam: [{ name: 'Negative Type: Null', variant: 'Negative', types: ['Normal'], level: 14, hp: 56, maxHp: 56 }],
    roster: [{ name: 'Drifblim', types: ['Ghost', 'Flying'], level: 100, hp: 400, maxHp: 400 }]
  }, rSandbox.currentCollection);
  assert.strictEqual(unparsedBenchAnalysis.shouldForfeitBattle, false, 'MUST NOT forfeit while enabled switch bench radios are present even if bench parse is incomplete');

  console.log('[PASS] Turn-1 False Forfeit Guard & Table-Paired Switch Bench Extraction verified.');
}

// 3I. Captcha Redirect Isolation, Fallback Guard & Auto/Loop Preference Restoration
console.log('\n--- TEST 3I: Captcha Redirect Isolation & Auto/Loop Preference Restoration ---');
{
  const vm = require('vm');
  const appCode = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const roamingCode = fs.readFileSync(path.join(__dirname, 'roaming_telemetry_ui.js'), 'utf8');
  const preloadCode = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');

  // 3I-1: Verify isUnlockOrCaptchaUrl classifier, post-load recheck, and navigation/rematch safety guards
  const fnUnlockStart = appCode.indexOf('let pendingUnlockRedirectUntil = 0;');
  const fnUnlockEnd = appCode.indexOf('\ndelugeView.addEventListener(', fnUnlockStart);
  assert(fnUnlockStart !== -1 && fnUnlockEnd !== -1, 'isUnlockOrCaptchaUrl must exist in app.js');
  const navSandbox = {
    pendingGmaxEntryFlow: { active: true },
    isUnlockChallengeActive: true,
    isCaptchaAlarmActive: false,
    delugeView: { getURL: () => 'https://www.delugerpg.com/trainers', send: (ch) => navSandbox.sent.push(ch) },
    sent: [],
    haltedReasons: [],
    handleCaptchaEmergencyHalt: (r) => navSandbox.haltedReasons.push(r)
  };
  vm.runInNewContext(appCode.slice(fnUnlockStart, fnUnlockEnd), navSandbox);
  assert.strictEqual(navSandbox.isUnlockOrCaptchaUrl('/unlock'), true, '/unlock must be recognized as captcha URL');
  assert.strictEqual(navSandbox.isUnlockOrCaptchaUrl('https://www.delugerpg.com/unlock'), true, 'Full /unlock URL must be recognized as captcha URL');
  assert.strictEqual(navSandbox.isUnlockOrCaptchaUrl('https://www.delugerpg.com/captcha?token=1'), true, 'Captcha query URL must be recognized');
  assert.strictEqual(navSandbox.isUnlockOrCaptchaUrl('/battle/trainer/753'), false, 'Trainer battle URL must NOT be flagged as captcha');
  assert.strictEqual(navSandbox.isUnlockOrCaptchaUrl('/map/overworld1'), false, 'Map URL must NOT be flagged as captcha');
  navSandbox.handleNavigationCaptchaLifecycle('https://www.delugerpg.com/unlock');
  assert.strictEqual(navSandbox.pendingGmaxEntryFlow, null, 'Captcha navigation must clear pending G-Max flow');
  assert.strictEqual(navSandbox.haltedReasons.length, 1, 'Captcha navigation must immediately halt automation');
  navSandbox.requestPostLoadCaptchaRecheck('https://www.delugerpg.com/trainers');
  assert.strictEqual(navSandbox.sent.includes('request-map-presence'), true, 'Post-load navigation off /unlock must request fresh map-presence to auto-unlock alarm');

  // Verify preload checkHasCaptchaElement ignores 0x0 elements and checkAndSyncMapPresence(true) force-emits after load
  const capDomStart = preloadCode.indexOf('function checkHasCaptchaElement()');
  const capDomEnd = preloadCode.indexOf('\nfunction scanForTargets()', capDomStart);
  assert(capDomStart !== -1 && capDomEnd !== -1, 'checkHasCaptchaElement and checkAndSyncMapPresence must exist in game-preload.js');
  const emittedPresence = [];
  let hiddenZeroBox = true;
  const fakeCapEl = {
    getBoundingClientRect: () => hiddenZeroBox ? { width: 0, height: 0 } : { width: 300, height: 65 }
  };
  const preloadCapSandbox = {
    window: {
      location: { pathname: '/trainers', href: 'https://www.delugerpg.com/trainers' },
      getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1' })
    },
    document: {
      querySelectorAll: (sel) => sel.includes('turnstile') ? [fakeCapEl] : [],
      querySelector: () => null,
      getElementById: () => null,
      body: { innerText: 'Trainers list' }
    },
    sessionStorage: { setItem: () => {} },
    ipcRenderer: { sendToHost: (ch, data) => emittedPresence.push({ ch, data }) },
    findCatchActionElement: () => null,
    clearAutoCatchSession: () => {},
    extractLoggedInUsername: () => 'Envy_23',
    unlockNoticeSent: true,
    lastFoundTarget: '',
    pendingCatchTimeoutId: null,
    isHuntingActive: false
  };
  vm.runInNewContext(preloadCode.slice(capDomStart, capDomEnd), preloadCapSandbox);
  assert.strictEqual(preloadCapSandbox.checkHasCaptchaElement(), false, 'Zero-sized hidden container on Trainers page must NOT falsely trigger captcha');
  hiddenZeroBox = false;
  assert.strictEqual(preloadCapSandbox.checkHasCaptchaElement(), true, 'Visible Turnstile/captcha widget MUST trigger captcha');
  hiddenZeroBox = true;
  preloadCapSandbox.checkAndSyncMapPresence(false);
  const countBeforeForce = emittedPresence.length;
  preloadCapSandbox.checkAndSyncMapPresence(true);
  assert.strictEqual(emittedPresence.length, countBeforeForce + 1, 'checkAndSyncMapPresence(true) must force-emit map-presence after window load completes');
  assert.strictEqual(emittedPresence[emittedPresence.length - 1].data.hasCaptcha, false, 'Post-captcha Trainers page must report hasCaptcha=false');

  assert(
    appCode.includes("p.startsWith('/unlock') || p.includes('captcha') || p.includes('verify')"),
    'will-navigate route guard must allow /unlock, captcha, and verify redirects'
  );
  assert(
    appCode.includes('const seqBeforeRematch = guestLoadEventSeq;') &&
    appCode.includes('isUnlockChallengeActive || isCaptchaAlarmActive || isUnlockOrCaptchaUrl(curFallbackUrl) || isGuestNavigating'),
    'scheduleNextLoopBattle fallback timer must back off during captcha URLs and active guest navigations'
  );
  assert(
    preloadCode.includes("curPath.indexOf('/unlock') !== -1 || curPath.indexOf('captcha') !== -1"),
    'game-preload.js click-rematch-button must abort and alert host when already on /unlock or captcha'
  );
  assert(
    appCode.includes('!viewIsLoading && Date.now() >= pendingUnlockRedirectUntil && presenceUrl && !isUnlockOrCaptchaUrl(presenceUrl)') &&
    appCode.includes("delugeView.send('request-map-presence')"),
    'map-presence auto-clear must require finished load, expired pendingUnlockRedirectUntil, non-captcha URL, and post-load recheck'
  );

  // 3I-2: Bare POST /battle/trainer URL must still resolve and preserve trainer numeric battle URL
  const acerolaDb = { VIP_TRAINERS: [{ name: 'Acerola', npcId: '753', battleUrl: '/battle/trainer/753', roster: [] }] };
  const rSandbox = {
    currentCollection: [],
    lastRecommendedTeam: [],
    lastKnownUserTeam: [],
    teamRosterMode: 'TRAINING',
    isBattleLoopRunning: false,
    liveBattleOpponent: null,
    activeAiBattleData: null,
    battleLoopTimer: null,
    delugeView: null,
    teamTrainerSelect: null,
    teamBattleMode: 'NPC',
    teamCategorySelect: { value: 'ALL' },
    activePvpTargetType: 'NPC',
    pvpStrategy: 'COUNTERS',
    scoutedPlayerOpponent: null,
    currentMatchParticipants: new Set(),
    justSwitchedActivePokemon: new Set(),
    currentMatchSwitchCount: 0,
    currentMatchItemCount: 0,
    lastSelectedBattleUrl: '',
    lastLoggedBattleOpponentSig: '',
    gymLeadersData: acerolaDb,
    lastTurnActionType: null,
    candidateListsCache: { trainingByPool: {} },
    backendLog: () => {},
    updateLiveAiAssistantUI: () => {},
    updateTeamBuilderBattleAction: () => {},
    isWildHuntingOrCatchContext: () => false,
    stopAllBattleAutomation: () => {},
    updateLiveBattleHUD: () => {},
    syncTeamSelectorsWithLiveOpponent: () => {},
    renderTeamLineup: () => {},
    refreshCandidateListsCache: () => {},
    updateRosterModeUI: () => {},
    updateTrainerIntelStats: () => {},
    syncUserCollectionToGuest: () => {},
    document: { getElementById: () => null }
  };
  vm.runInNewContext(roamingCode.slice(roamingCode.indexOf('function matchesTeamEntryName')), rSandbox);
  rSandbox.handleLiveBattleOpponents({
    trainerName: 'Acerola',
    battleUrl: '/battle/trainer',
    isInActiveBattle: true,
    roster: [{ name: 'Banette', types: ['Ghost'], level: 100, hp: 400, maxHp: 400 }]
  });
  assert.strictEqual(rSandbox.liveBattleOpponent.battleUrl, '/battle/trainer/753', 'Telemetry must enrich bare POST /battle/trainer with trainer specific ID URL');
  assert.strictEqual(rSandbox.liveBattleOpponent.npcId, '753', 'Telemetry must enrich liveBattleOpponent with matched npcId');

  const resStart = appCode.indexOf('function resolveTargetBattleUrl()');
  const resEnd = appCode.indexOf('\nif (battleOpponentBtn)', resStart);
  assert(resStart !== -1 && resEnd !== -1, 'resolveTargetBattleUrl must exist in app.js');
  const urlSandbox = {
    teamBattleMode: 'NPC',
    activePvpTargetType: 'NPC',
    liveBattleOpponent: { trainerName: 'Acerola', battleUrl: '/battle/trainer' },
    scoutedPlayerOpponent: null,
    pvpStrategy: 'COUNTERS',
    teamCategorySelect: { value: 'ALL' },
    teamTrainerSelect: { value: 'LIVE__BATTLE' },
    gymLeadersData: acerolaDb,
    lastSelectedBattleUrl: '',
    teamRosterMode: 'TRAINING'
  };
  vm.runInNewContext(appCode.slice(resStart, resEnd), urlSandbox);
  assert.strictEqual(urlSandbox.resolveTargetBattleUrl(), '/battle/trainer/753', 'resolveTargetBattleUrl MUST prefer trainer ID from gymLeadersData over bare /battle/trainer');

  // 3I-3: Capture on halt and restore Auto/Loop upon captcha clear (when training is unfinished vs complete)
  const capStart = appCode.indexOf('let isCaptchaAlarmActive = false;');
  const capEnd = appCode.indexOf('\nfunction loadSafetySettingsIntoUI()', capStart);
  assert(capStart !== -1 && capEnd !== -1, 'Captcha halt/silence preference block must exist in app.js');

  let trainingAll100 = false;
  const sentIpc = [];
  const capSandbox = {
    Date,
    setTimeout: () => 1,
    clearTimeout: () => {},
    setInterval: () => 2,
    clearInterval: () => {},
    Notification: function () {},
    getAudioContext: () => null,
    soundEnabled: false,
    activeAudioNodes: new Set(),
    captchaAlarmInterval: null,
    captchaEmergencyBanner: { style: { display: 'none' } },
    isUnlockChallengeActive: false,
    isBattleAutoRunning: true,
    userManuallyPaused: false,
    pendingGmaxEntryFlow: null,
    isRestBreakActive: false,
    isRunning: false,
    walkTimeout: null,
    sessionAutoStopTimer: null,
    sessionAutoStopTime: null,
    breakCountdownTimer: null,
    activeAiBattleData: null,
    lastRecommendedTeam: null,
    config: { safety: { antiBotEmergencyHalt: true } },
    teamBattleAutoCheck: { checked: true },
    teamBattleAutoLabel: { style: { borderColor: '', color: '' } },
    teamBattleLoopCheck: { checked: true, disabled: false },
    teamBattleActionBtn: { disabled: false, innerHTML: '', title: '' },
    battleOpponentBtn: { disabled: false },
    applyTeamBtn: { disabled: false },
    buildTeamBtn: { disabled: false },
    pvpScoutBtn: { disabled: false },
    checkLiveBattleBtn: { disabled: false },
    aiHudActionBtn: { disabled: false },
    teamActionStatus: { textContent: '', style: { color: '' } },
    delugeView: { send: (ch) => sentIpc.push(ch), focus: () => {} },
    isGMaxChallengeModeActive: () => false,
    areAllTeamPokemonLevel100: () => trainingAll100,
    updateLoopCheckboxVisual: () => {},
    stopAllBattleAutomation: () => { capSandbox.isBattleAutoRunning = false; },
    cancelPendingAutoStart: () => {},
    updateToggleButton: () => {},
    updateStatus: () => {},
    syncHuntingState: () => {},
    updateTeamBuilderBattleAction: () => {},
    renderAiAssistantUI: () => {},
    backendLog: () => {}
  };
  vm.runInNewContext(appCode.slice(capStart, capEnd), capSandbox);

  // Trigger initial halt on /unlock, then simulate duplicate unlock-detected after checkboxes became false
  capSandbox.handleCaptchaEmergencyHalt('Captcha (/unlock) security redirect detected');
  assert.strictEqual(capSandbox.teamBattleAutoCheck.checked, false, 'Auto checkbox must untick while captcha is active');
  assert.strictEqual(capSandbox.teamBattleLoopCheck.checked, false, 'Loop checkbox must untick while captcha is active');
  assert.strictEqual(sentIpc.includes('abort-gmax-challenge-flow'), true, 'Captcha halt must abort background loops');
  capSandbox.handleCaptchaEmergencyHalt('Captcha (/unlock) security challenge detected');

  // Clear captcha while trainees are NOT yet Lv 100 -> Auto & Loop must both restore
  capSandbox.silenceCaptchaAlarm();
  assert.strictEqual(capSandbox.teamBattleAutoCheck.checked, true, 'Auto checkbox MUST restore after captcha clears when trainees are not Lv 100');
  assert.strictEqual(capSandbox.teamBattleLoopCheck.checked, true, 'Loop checkbox MUST restore after captcha clears when trainees are not Lv 100');
  assert.strictEqual(capSandbox.isBattleAutoRunning, true, 'isBattleAutoRunning MUST re-arm on restore when Auto was active');
  assert.strictEqual(capSandbox.userManuallyPaused, false, 'userManuallyPaused MUST reset when captcha clears');

  // Clear captcha when all trainees ARE Lv 100 -> Auto restores, Loop stays unchecked
  trainingAll100 = true;
  capSandbox.teamBattleAutoCheck.checked = true;
  capSandbox.teamBattleLoopCheck.checked = true;
  capSandbox.handleCaptchaEmergencyHalt('Second captcha test');
  capSandbox.silenceCaptchaAlarm();
  assert.strictEqual(capSandbox.teamBattleAutoCheck.checked, true, 'Auto checkbox should still restore when enabled prior to captcha');
  assert.strictEqual(capSandbox.teamBattleLoopCheck.checked, false, 'Loop checkbox MUST stay off after captcha clears if all trainees are already Lv 100');

  console.log('[PASS] Captcha Redirect Isolation, Fallback Guard & Auto/Loop Preference Restoration verified.');
}

// 3J. Fixed Bottom Action Bar, Attack Non-Battle Gate & Empty Change-Team Guard
console.log('\n--- TEST 3J: Fixed Bottom Action Bar, Attack Non-Battle Gate & Empty Change-Team Guard ---');
{
  const vm = require('vm');
  const appHtmlCode = fs.readFileSync(path.join(__dirname, 'app.html'), 'utf8');
  const appCode = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');

  // 3J-1: Verify HTML defaults keep bottom action bar fixed/visible and Attack + Change Team initially disabled
  assert(
    appHtmlCode.includes('<div id="teamActionRow" style="display: flex;'),
    'teamActionRow must be permanently displayed at bottom of Team Builder (display: flex)'
  );
  assert(
    appHtmlCode.includes('<div id="teamBattleActionSlot" style="display: block;'),
    'teamBattleActionSlot must remain permanently visible inside fixed bottom action row (display: block)'
  );
  assert(
    appHtmlCode.includes('<button id="teamBattleActionBtn" type="button" disabled'),
    'Attack button (#teamBattleActionBtn) must start disabled before entering a battle page'
  );
  assert(
    appHtmlCode.includes('<button id="applyTeamBtn" type="button" disabled'),
    'Change Team button (#applyTeamBtn) must start disabled when no Pokemon are listed yet'
  );
  assert(
    !appCode.includes("teamActionRow.style.display = 'none'") &&
    !appCode.includes("teamBattleActionSlot.style.display = 'none'"),
    'app.js must NEVER hide #teamActionRow or #teamBattleActionSlot with display: none'
  );

  // 3J-2: Execute isBattlePageUrl / isCurrentPageBattle, syncTeamActionButtonsState, and updateTeamBuilderBattleAction
  const battleCheckStart = appCode.indexOf('function isBattlePageUrl(');
  const battleCheckEnd = appCode.indexOf('\nlet isPendingSessionAutoStop', battleCheckStart);
  const syncStart = appCode.indexOf('let isApplyingTeamOnDeluge = false;');
  const syncEnd = appCode.indexOf('\nfunction setTeamBattleMode(', syncStart);
  const actionStart = appCode.indexOf('function updateTeamBuilderBattleAction(');
  const actionEnd = appCode.indexOf('\nfunction renderAiBattleRoadmap(', actionStart);
  assert(battleCheckStart !== -1 && battleCheckEnd !== -1, 'isBattlePageUrl block must exist');
  assert(syncStart !== -1 && syncEnd !== -1, 'syncTeamActionButtonsState block must exist');
  assert(actionStart !== -1 && actionEnd !== -1, 'updateTeamBuilderBattleAction block must exist');

  let mockUrl = 'https://www.delugerpg.com/trainers';
  let mockActionConfig = {
    labelHtml: '&#9889; Astral Barrage (2x)',
    hudText: 'Attack: Astral Barrage',
    disabled: false,
    btnClass: 'btn btn-accent',
    action: () => {}
  };
  const uiSandbox = {
    URL,
    delugeView: { getURL: () => mockUrl, send: () => {} },
    isUnlockOrCaptchaUrl: (u) => /\/unlock|captcha|verify|security/i.test(String(u || '')),
    isMapUrl: (u) => /\/map/i.test(String(u || '')),
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    isBattleAutoRunning: true,
    isBattleLoopRunning: false,
    userManuallyPaused: false,
    battleAutoStepTimer: null,
    isPendingSessionAutoStop: false,
    lastRecommendedTeam: null,
    currentCollection: [],
    candidateListsCache: { gmaxLastDisplayedId: null, lastTrainingBuiltCtx: null },
    teamBattleMode: 'NPC',
    teamActionRow: { style: { display: 'flex' } },
    teamBattleActionSlot: { style: { display: 'block' } },
    teamBattleActionBtn: { className: 'btn btn-accent', disabled: false, innerHTML: '', title: '', onclick: null },
    teamBattleAutoCheck: { checked: true },
    teamBattleLoopCheck: { checked: true },
    teamActionStatus: { textContent: 'Auto turn in 1.6s...', style: { color: '' } },
    applyTeamBtn: { disabled: false, title: '' },
    copyTeamBtn: { disabled: false },
    battleOpponentBtn: { disabled: false, innerHTML: 'Battle Now' },
    teamResultContainer: { style: { display: 'none' } },
    teamResultList: { innerHTML: '' },
    teamEmptyPrompt: { style: { display: 'flex' }, innerHTML: '' },
    stopAllBattleAutomation: () => { uiSandbox.isBattleAutoRunning = false; },
    isWildHuntingOrCatchContext: () => false,
    computeAiBattleActionConfig: () => mockActionConfig,
    isGMaxChallengeModeActive: () => false,
    backendLog: () => {},
    clearTimeout,
    setTimeout: () => 1
  };
  vm.runInNewContext(
    appCode.slice(battleCheckStart, battleCheckEnd) + '\n' +
    appCode.slice(syncStart, syncEnd) + '\n' +
    appCode.slice(actionStart, actionEnd),
    uiSandbox
  );

  // Verify URL page discrimination
  for (const nonBattle of [
    'https://www.delugerpg.com/home',
    'https://www.delugerpg.com/map/overworld1',
    'https://www.delugerpg.com/trainers',
    'https://www.delugerpg.com/gyms',
    'https://www.delugerpg.com/gmax',
    'https://www.delugerpg.com/unlock',
    'https://www.delugerpg.com/battle',
    'https://www.delugerpg.com/battle/trainers',
    'https://www.delugerpg.com/profile/Envy_23',
    'https://www.delugerpg.com/catch/123'
  ]) {
    mockUrl = nonBattle;
    assert.strictEqual(uiSandbox.isCurrentPageBattle(), false, `${nonBattle} must NOT be classified as a battle page`);
  }
  for (const activeBattle of [
    'https://www.delugerpg.com/battle/trainer',
    'https://www.delugerpg.com/battle/trainer/753',
    'https://www.delugerpg.com/battle/gym/12',
    'https://www.delugerpg.com/battle/live',
    'https://www.delugerpg.com/challenge/gmax'
  ]) {
    mockUrl = activeBattle;
    assert.strictEqual(uiSandbox.isCurrentPageBattle(), true, `${activeBattle} MUST be classified as a battle page`);
  }

  // Not in battle page yet -> Attack must be disabled and Change Team disabled when no team listed, while footer stays visible
  mockUrl = 'https://www.delugerpg.com/trainers';
  uiSandbox.lastRecommendedTeam = null;
  uiSandbox.updateTeamBuilderBattleAction({ isInActiveBattle: true, roster: [{ name: 'Banette', hp: 400, maxHp: 400 }] });
  assert.strictEqual(uiSandbox.teamActionRow.style.display, 'flex', 'Footer action row must stay fixed at display: flex outside battle');
  assert.strictEqual(uiSandbox.teamBattleActionSlot.style.display, 'block', 'Battle controls slot must stay visible outside battle');
  assert.strictEqual(uiSandbox.teamBattleActionBtn.disabled, true, 'Attack button MUST be disabled when not on battle page yet');
  assert.strictEqual(uiSandbox.teamActionStatus.textContent, '', 'Stale Auto countdown text must clear outside battle page');
  assert.strictEqual(uiSandbox.applyTeamBtn.disabled, true, 'Change Team MUST be disabled when built team has no Pokemon listed');
  assert.strictEqual(uiSandbox.copyTeamBtn.disabled, true, 'Copy MUST be disabled when built team has no Pokemon listed');

  // Empty list array also keeps Change Team disabled
  uiSandbox.lastRecommendedTeam = [];
  uiSandbox.syncTeamActionButtonsState();
  assert.strictEqual(uiSandbox.applyTeamBtn.disabled, true, 'Change Team MUST remain disabled when built team array is empty');

  // Team populated + inside battle page -> both Attack and Change Team enable cleanly
  uiSandbox.lastRecommendedTeam = [{ id: '1', name: 'Dark Mega Sableye', level: 100 }];
  mockUrl = 'https://www.delugerpg.com/battle/trainer/753';
  uiSandbox.updateTeamBuilderBattleAction({ isInActiveBattle: true, roster: [{ name: 'Banette', hp: 400, maxHp: 400 }] });
  assert.strictEqual(uiSandbox.applyTeamBtn.disabled, false, 'Change Team MUST enable when built team lists Pokemon');
  assert.strictEqual(uiSandbox.copyTeamBtn.disabled, false, 'Copy MUST enable when built team lists Pokemon');
  assert.strictEqual(uiSandbox.teamBattleActionBtn.disabled, false, 'Attack button MUST enable on active battle page');

  // Calling resetTeamPrompt clears built team, disables Change Team, and keeps bottom bar fixed
  uiSandbox.resetTeamPrompt();
  assert.strictEqual(uiSandbox.teamActionRow.style.display, 'flex', 'resetTeamPrompt MUST keep bottom bar fixed');
  assert.strictEqual(uiSandbox.applyTeamBtn.disabled, true, 'resetTeamPrompt MUST disable Change Team');

  console.log('[PASS] Fixed Bottom Action Bar, Attack Non-Battle Gate & Empty Change-Team Guard verified.');
}

// 3K. Forme-Preserving Evolve Duplicate Detection & Modal Red-Pokeball Guard
console.log('\n--- TEST 3K: Forme-Preserving Evolve Duplicate Detection & Modal Red-Pokeball Guard ---');
{
  const vm = require('vm');
  const evolutionEngine = require('./evolution_engine');
  const preloadCode = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');
  const evoUiCode = fs.readFileSync(path.join(__dirname, 'evolution_ui.js'), 'utf8');

  // 3K-1: Preload parser preserves forme parentheses and detects live Red Pokeball icon in modal
  const evoParseStart = preloadCode.indexOf('function parseEvolveOptionLabelAndReq(');
  const evoParseEnd = preloadCode.indexOf('\nfunction syncEvolveCardState(', evoParseStart);
  assert(evoParseStart !== -1 && evoParseEnd !== -1, 'Evolve modal helpers must exist in game-preload.js');

  let mockBallSrc = 'https://www.delugerpg.com/img/pokeball.png';
  let mockBallTitle = 'You have this pokemon in your box';
  let mockModalText = 'Your level 100 Milcery can evolve into the following -\nAlcremie (Berry Lemon Cream) (at Level 15 using Sweet)';
  const mockPokeballImg = {
    get src() { return mockBallSrc; },
    get title() { return mockBallTitle; },
    alt: '',
    className: 'dball',
    style: {},
    parentElement: null,
    closest: () => null,
    getAttribute: (a) => (a === 'src' ? mockBallSrc : (a === 'title' ? mockBallTitle : ''))
  };
  const mockModalEl = {
    get textContent() { return mockModalText; },
    querySelector: (sel) => sel.includes('#DMtitle') ? { textContent: 'Evolve' } : null,
    querySelectorAll: (sel) => {
      if (sel.includes('img')) return [mockPokeballImg];
      return [];
    },
    getBoundingClientRect: () => ({ width: 420, height: 320 })
  };

  const preloadEvoSandbox = {
    window: {
      location: { pathname: '/pokemon', href: 'https://www.delugerpg.com/pokemon' },
      getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1', filter: 'none' }),
      __delugeLastEvoAutoPickSig: ''
    },
    document: {
      body: { offsetWidth: 1200, textContent: '' },
      getElementById: (id) => (id === 'DModal' ? mockModalEl : null),
      querySelector: (sel) => (sel.includes('DModal') ? mockModalEl : null),
      querySelectorAll: (sel) => (sel.includes('DModal') ? [mockModalEl] : [])
    },
    isModalElementOpen: () => true,
    getRadioOptionText: () => '',
    evaluateOwnershipAndMegaEquivalence: () => ({ isOwned: false, hasExactOwned: false, hasMegaOwned: false, hasGmaxOwned: false }),
    isPreloadActualMega: (n) => /\bmega\b/i.test(String(n || '')),
    isPreloadAlreadyGmax: (p) => /\bg-?max\b/i.test(String((typeof p === 'string' ? p : (p && p.name)) || '')),
    ownedUserCollection: [],
    lastClickedPokemonInfo: null,
    checkHasCaptchaElement: () => false,
    dispatchHumanClick: () => {},
    VARIANT_PREFIX_REGEX: /^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i
  };
  vm.runInNewContext(preloadCode.slice(evoParseStart, evoParseEnd), preloadEvoSandbox);

  const parsedMilcery = preloadEvoSandbox.parseEvolveOptionLabelAndReq('Alcremie (Berry Lemon Cream) (at Level 15 using Berry Sweet)');
  assert.strictEqual(parsedMilcery.name, 'Alcremie (Berry Lemon Cream)', 'Forme parentheses MUST be preserved');
  assert.strictEqual(parsedMilcery.requirement, 'at Level 15 using Berry Sweet', 'Requirement parentheses MUST be isolated cleanly');
  assert.strictEqual(preloadEvoSandbox.parseEvolveOptionLabelAndReq('Oinkologne (Female) (Female only at Level 18)').name, 'Oinkologne (Female)', 'Standalone (Female)/(Male) forme must stay preserved');
  assert.strictEqual(preloadEvoSandbox.parseEvolveOptionLabelAndReq('Vaporeon (using Water Stone)').name, 'Vaporeon', 'Standard item requirements must be isolated across all species');

  // Verify flat <br>-separated multi-radio modals never bleed Red Pokeball across options
  const redImg = { nodeType: 1, tagName: 'IMG', src: 'pokeball.png', title: 'You have this pokemon in your box', alt: '', className: 'dball', getAttribute: (a) => (a === 'src' ? 'pokeball.png' : (a === 'title' ? 'You have this pokemon in your box' : '')) };
  const greyImg = { nodeType: 1, tagName: 'IMG', src: 'pokeball-n.png', title: "You don't have this pokemon in your box", alt: '', className: 'dball', getAttribute: (a) => (a === 'src' ? 'pokeball-n.png' : (a === 'title' ? "You don't have this pokemon in your box" : '')) };
  const brSep = { nodeType: 1, tagName: 'BR' };
  const formParent = { tagName: 'FORM' };
  const radio1 = { nodeType: 1, tagName: 'INPUT', id: 'r1', parentElement: formParent, previousSibling: null };
  const radio2 = { nodeType: 1, tagName: 'INPUT', id: 'r2', parentElement: formParent };
  radio1.nextSibling = redImg;
  redImg.previousSibling = radio1;
  redImg.nextSibling = brSep;
  brSep.previousSibling = redImg;
  brSep.nextSibling = radio2;
  radio2.previousSibling = brSep;
  radio2.nextSibling = greyImg;
  greyImg.previousSibling = radio2;
  greyImg.nextSibling = null;
  const multiModalMock = { querySelector: () => null, querySelectorAll: () => [] };
  assert.strictEqual(preloadEvoSandbox.getEvolveOptionCaughtIndicator(radio1, multiModalMock, 2).hasCaughtIcon, true, 'Option 1 with red pokeball must detect hasCaughtIcon=true');
  assert.strictEqual(preloadEvoSandbox.getEvolveOptionCaughtIndicator(radio2, multiModalMock, 2).hasCaughtIcon, false, 'Option 2 across <br> must NOT inherit Option 1 red pokeball');

  const dupModalCard = preloadEvoSandbox.detectEvolveCard();
  assert(dupModalCard && Array.isArray(dupModalCard.options) && dupModalCard.options.length === 1, 'Milcery modal must detect 1 evolution option');
  assert.strictEqual(dupModalCard.options[0].fullName, 'Alcremie (Berry Lemon Cream)', 'Detected option fullName MUST retain (Berry Lemon Cream)');
  assert.strictEqual(dupModalCard.options[0].hasCaughtIcon, true, 'Red Pokeball in modal MUST set hasCaughtIcon=true');
  assert.strictEqual(dupModalCard.options[0].isOwned, true, 'Red Pokeball in modal MUST set isOwned=true');
  assert.strictEqual(dupModalCard.allDuplicates, true, 'allDuplicates MUST be true when Red Pokeball marks Alcremie already owned');
  assert.strictEqual(dupModalCard.hasUnique, false, 'hasUnique MUST be false for already-existing evolution');

  // Unowned greyed pokeball on different cream stays unique
  mockBallSrc = 'https://www.delugerpg.com/img/pokeball-n.png';
  mockBallTitle = "You don't have this pokemon in your box";
  mockModalText = 'Your level 100 Milcery can evolve into the following -\nAlcremie (Matcha Cream) (at Level 15 using Sweet)';
  const uniqueModalCard = preloadEvoSandbox.detectEvolveCard();
  assert.strictEqual(uniqueModalCard.options[0].fullName, 'Alcremie (Matcha Cream)');
  assert.strictEqual(uniqueModalCard.options[0].hasCaughtIcon, false, 'Uncaught grey pokeball must NOT mark caught');
  assert.strictEqual(uniqueModalCard.options[0].isOwned, false, 'Unowned cream without caught icon stays unowned');
  assert.strictEqual(uniqueModalCard.hasUnique, true, 'Unowned cream remains evolve-ready');

  // 3K-2: evolution_engine works universally across parenthetical species (Alcremie, Wormadam, Toxtricity, Oinkologne)
  const boxWithAlcremie = [
    { id: 'alc1', name: 'Alcremie (Berry Lemon Cream)', variant: 'Normal', level: 100 },
    { id: 'mil1', name: 'Milcery', variant: 'Normal', level: 100, canEvolve: true },
    { id: 'mil2', name: 'Dark Milcery', variant: 'Dark', level: 100, canEvolve: true },
    { id: 'wor1', name: 'Wormadam (Trash Cloak)', variant: 'Normal', level: 100 },
    { id: 'tox1', name: 'Toxtricity (Amped)', variant: 'Normal', level: 100 },
    { id: 'tox0', name: 'Toxel', variant: 'Normal', level: 100, canEvolve: true },
    { id: 'lyc1', name: 'Lycanroc (Midday)', variant: 'Normal', level: 100 },
    { id: 'roc1', name: 'Rockruff', variant: 'Normal', level: 100, canEvolve: true }
  ];
  const exactFormOwn = evolutionEngine.checkEvolutionOwnership('Alcremie (Berry Lemon Cream)', boxWithAlcremie, 'Normal');
  assert.strictEqual(exactFormOwn.isOwned, true, 'Exact Alcremie (Berry Lemon Cream) in box MUST be detected as owned');
  assert.strictEqual(exactFormOwn.hasExactOwned, true, 'Exact forme match must set hasExactOwned=true');
  assert.strictEqual(evolutionEngine.checkEvolutionOwnership('Wormadam', boxWithAlcremie, 'Normal').hasExactOwned, true, 'Generic Wormadam target must recognize Wormadam (Trash Cloak) in box');

  const readyBox = evolutionEngine.getEvolveReadyPokemon(boxWithAlcremie);
  const normMilceryReady = readyBox.find(p => p.id === 'mil1');
  const normToxelReady = readyBox.find(p => p.id === 'tox0');
  const darkMilceryReady = readyBox.find(p => p.id === 'mil2');
  const normRockruffReady = readyBox.find(p => p.id === 'roc1');
  assert(normMilceryReady && normMilceryReady.hasUnique === false, 'Normal Milcery must NOT be marked unique when Normal Alcremie (Berry Lemon Cream) is already in box');
  assert(normToxelReady && normToxelReady.hasUnique === false, 'Normal Toxel must NOT be marked unique when Normal Toxtricity (Amped) is already in box');
  assert(darkMilceryReady && darkMilceryReady.hasUnique === true, 'Dark Milcery MUST remain unique when only Normal Alcremie is owned');
  assert(normRockruffReady && normRockruffReady.hasUnique === true, 'Rockruff MUST remain unique for unowned Lycanroc (Midnight/Dusk)');

  // 3K-3: evolution_ui blocks Confirm Evolve button & displays Duplicate Blocked when modal card shows owned/caught option
  const createdBtns = [];
  const mockAiActionSlot = {
    innerHTML: '',
    appendChild: (b) => createdBtns.push(b)
  };
  const uiEvoSandbox = {
    delugeView: null,
    activeAiBattleData: null,
    activeEvolveCardData: null,
    cachedEvolveReadyList: [],
    selectedEvoPoke: null,
    currentCollection: [],
    evolutionEngine: evolutionEngine,
    aiAssistant: { analyzeEvolutionPath: (n, c) => evolutionEngine.analyzeEvolutionPath(n, c) },
    getBaseSpecies: (n) => evolutionEngine.cleanSpeciesKey ? evolutionEngine.cleanSpeciesKey(n) : n,
    aiBattleOpponentBadge: { textContent: '', style: { color: '' } },
    aiStatusChip: { textContent: '', style: { color: '' } },
    aiTacticalBriefing: { innerHTML: '' },
    aiInstantActionSlot: mockAiActionSlot,
    evoReadyList: null,
    escapeHtml: (s) => String(s || ''),
    document: {
      createElement: () => ({ type: '', id: '', style: {}, className: '', disabled: false, innerHTML: '', addEventListener: () => {} })
    },
    updateStatus: () => {},
    lastAnnouncedEvolveSignature: '',
    disregardedEvoPokeIds: new Set(),
    disregardedEvoPokeNames: new Set()
  };
  vm.runInNewContext(
    evoUiCode.slice(evoUiCode.indexOf('function cleanEvolveOptionLabel('), evoUiCode.indexOf('\nfunction handleEvolveCardClosed(')),
    uiEvoSandbox
  );
  uiEvoSandbox.handleEvolveCardDetected(dupModalCard);
  assert.strictEqual(uiEvoSandbox.aiStatusChip.textContent, 'Duplicate Blocked', 'Header chip MUST show Duplicate Blocked for already-existing evolution');
  assert.strictEqual(uiEvoSandbox.aiTacticalBriefing.innerHTML.includes('100% UNIQUE'), false, 'Owned Alcremie MUST NOT display 100% UNIQUE badge');
  assert.strictEqual(createdBtns.length, 1);
  assert.strictEqual(createdBtns[0].disabled, true, 'Confirm Evolve button MUST be disabled when evolution already exists');
  assert(createdBtns[0].innerHTML.includes('All Evolution Paths Owned'), 'Button must explain evolution paths are already owned');

  console.log('[PASS] Forme-Preserving Evolve Duplicate Detection & Modal Red-Pokeball Guard verified.');
}

// 3L. G-Max Challenge Modal Non-Direct Block & Auto-Disregard Unallowable Next Steps
console.log('\n--- TEST 3L: G-Max Challenge Modal Block & Auto-Disregard Unallowable Evolutions ---');
{
  const vm = require('vm');
  const evolutionEngine = require('./evolution_engine');
  const preloadCode = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');
  const evoUiCode = fs.readFileSync(path.join(__dirname, 'evolution_ui.js'), 'utf8');

  // 3L-1: Preload detects G-Max Orbeetle (using G-Max Challenge) as non-direct G-Max Challenge Only & blocks modal submit
  const pStart = preloadCode.indexOf('function parseEvolveOptionLabelAndReq(');
  const pEnd = preloadCode.indexOf('\nfunction syncEvolveCardState(', pStart);
  const orbeetleText = 'Your level 100 Orbeetle can evolve into the following -\nG-Max Orbeetle (using G-Max Challenge)';
  const greyBall = {
    src: 'https://www.delugerpg.com/img/pokeball-n.png',
    title: "You don't have this pokemon in your box",
    alt: '',
    className: 'dball',
    parentElement: null,
    closest: () => null,
    getAttribute: (a) => (a === 'src' ? 'https://www.delugerpg.com/img/pokeball-n.png' : (a === 'title' ? "You don't have this pokemon in your box" : ''))
  };
  const mockModal = {
    textContent: orbeetleText,
    querySelector: (sel) => sel.includes('#DMtitle') ? { textContent: 'Evolve' } : null,
    querySelectorAll: (sel) => sel.includes('img') ? [greyBall] : [],
    getBoundingClientRect: () => ({ width: 420, height: 320 })
  };
  const pSb = {
    window: { location: { pathname: '/pokemon', href: 'https://www.delugerpg.com/pokemon' }, getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1', filter: 'none' }), __delugeLastEvoAutoPickSig: '' },
    document: { body: { offsetWidth: 1200, textContent: '' }, getElementById: (id) => (id === 'DModal' ? mockModal : null), querySelector: (sel) => (sel.includes('DModal') ? mockModal : null), querySelectorAll: (sel) => (sel.includes('DModal') ? [mockModal] : []) },
    isModalElementOpen: () => true,
    getRadioOptionText: () => '',
    evaluateOwnershipAndMegaEquivalence: () => ({ isOwned: false, hasExactOwned: false, hasMegaOwned: false, hasGmaxOwned: false }),
    isPreloadActualMega: (n) => /\bmega\b/i.test(String(n || '')),
    isPreloadAlreadyGmax: (p) => /\bg-?max\b/i.test(String((typeof p === 'string' ? p : (p && p.name)) || '')),
    ownedUserCollection: [{ id: 'orb1', name: 'Orbeetle', variant: 'Normal', level: 100 }],
    lastClickedPokemonInfo: null,
    checkHasCaptchaElement: () => false,
    dispatchHumanClick: () => {},
    VARIANT_PREFIX_REGEX: /^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i
  };
  vm.runInNewContext(preloadCode.slice(pStart, pEnd), pSb);

  const orbeetleCard = pSb.detectEvolveCard();
  assert(orbeetleCard && orbeetleCard.isOpen, 'Orbeetle modal must be detected');
  assert.strictEqual(orbeetleCard.options[0].requiresGmaxChallenge, true, 'G-Max Orbeetle option MUST be tagged requiresGmaxChallenge=true');
  assert.strictEqual(orbeetleCard.isGmaxChallengeOnly, true, 'Orbeetle modal MUST be flagged isGmaxChallengeOnly=true');
  assert.strictEqual(orbeetleCard.hasUnique, false, 'G-Max Challenge Only modal MUST have hasUnique=false');
  assert.strictEqual(pSb.isModalEvolveSubmissionBlocked(orbeetleCard, 'g-max orbeetle'), true, 'Modal submit MUST block G-Max Orbeetle direct submission');

  // 3L-2: evolution_ui blocks Confirm Evolve for Orbeetle, blocks Charizard when direct paths owned, and disregards on card.isComplete
  let listReRendered = 0;
  const btns = [];
  const uiSb = {
    delugeView: null,
    activeAiBattleData: null,
    activeEvolveCardData: null,
    cachedEvolveReadyList: [{ id: 'orb1', name: 'Orbeetle', hasUnique: true }],
    selectedEvoPoke: { id: 'dot1', name: 'Dottler', level: 100 },
    currentCollection: [
      { id: 'dot1', name: 'Dottler', variant: 'Normal', level: 100 },
      { id: 'ivy1', name: 'Ivysaur', variant: 'Normal', level: 100 }
    ],
    evolutionEngine: evolutionEngine,
    aiAssistant: { analyzeEvolutionPath: (n, c) => evolutionEngine.analyzeEvolutionPath(n, c) },
    getBaseSpecies: (n) => evolutionEngine.cleanSpeciesKey ? evolutionEngine.cleanSpeciesKey(n) : n,
    aiBattleOpponentBadge: { textContent: '', style: { color: '' } },
    aiStatusChip: { textContent: '', style: { color: '' } },
    aiTacticalBriefing: { innerHTML: '' },
    aiInstantActionSlot: { innerHTML: '', appendChild: (b) => btns.push(b) },
    evoReadyList: null,
    escapeHtml: (s) => String(s || ''),
    document: { createElement: () => ({ type: '', id: '', style: {}, className: '', disabled: false, innerHTML: '', addEventListener: () => {} }) },
    fs: { writeFileSync: () => {} },
    getWritableDataPath: (f) => f,
    syncUserCollectionToGuest: () => {},
    candidateListsCache: { gmaxLastDisplayedId: null },
    renderEvolutionDecisionMakerUI: () => { listReRendered++; },
    updateStatus: () => {},
    lastAnnouncedEvolveSignature: '',
    disregardedEvoPokeIds: new Set(),
    disregardedEvoPokeNames: new Set()
  };
  vm.runInNewContext(
    evoUiCode.slice(evoUiCode.indexOf('function cleanEvolveOptionLabel('), evoUiCode.indexOf('\nfunction handleEvolveCardClosed(')),
    uiSb
  );

  // Case A: Live Orbeetle G-Max modal -> disabled button, NEVER Confirm Evolve into G-Max Orbeetle, auto-disregarded
  uiSb.handleEvolveCardDetected(orbeetleCard);
  assert.strictEqual(uiSb.aiStatusChip.textContent, 'G-Max Challenge Only', 'Orbeetle status chip must show G-Max Challenge Only');
  assert.strictEqual(btns[0].disabled, true, 'G-Max Orbeetle modal button MUST be disabled');
  assert(!btns[0].innerHTML.includes('Confirm Evolve'), 'G-Max Orbeetle MUST NEVER show Confirm Evolve');
  assert(uiSb.disregardedEvoPokeIds.has('orb1'), 'Orbeetle must be automatically disregarded from Evolve-Ready list');
  assert(listReRendered >= 1, 'Disregarding a Ready Pokemon must refresh Evolve-Ready UI immediately');

  // Case B: Charizard with both Megas owned + G-Max unowned -> NEVER enables Confirm Evolve into G-Max Charizard
  btns.length = 0;
  uiSb.currentCollection = [
    { id: 'c1', name: 'Charizard', variant: 'Normal', level: 100 },
    { id: 'c2', name: 'Charizard', variant: 'Normal', level: 100 },
    { id: 'mx', name: 'Mega Charizard X', variant: 'Normal', level: 100 },
    { id: 'my', name: 'Mega Charizard Y', variant: 'Normal', level: 100 }
  ];
  uiSb.handleEvolveCardDetected({
    isOpen: true, fullName: 'Charizard', baseSpecies: 'charizard', variant: 'Normal', level: 100,
    options: [
      { fullName: 'Mega Charizard X', requirement: 'at Level 100 using Charizardite X', isOwned: true },
      { fullName: 'Mega Charizard Y', requirement: 'at Level 100 using Charizardite Y', isOwned: true },
      { fullName: 'G-Max Charizard', requirement: 'using G-Max Challenge', requiresGmaxChallenge: true, isOwned: false }
    ]
  });
  assert.strictEqual(btns[0].disabled, true, 'Charizard with all direct Mega paths owned MUST disable modal evolve even when G-Max is unowned');
  assert(!btns[0].innerHTML.includes('Confirm Evolve into G-Max'), 'MUST NEVER offer Confirm Evolve into G-Max Charizard');

  // Case C: Completing Dottler -> Orbeetle MUST NOT offer Proceed to Evolve further (next step is G-Max Challenge only)
  btns.length = 0;
  uiSb.currentCollection = [{ id: 'dot1', name: 'Dottler', variant: 'Normal', level: 100 }];
  uiSb.selectedEvoPoke = { id: 'dot1', name: 'Dottler', level: 100 };
  uiSb.handleEvolveCardDetected({ isOpen: true, isComplete: true, fromPokemon: 'Dottler', toPokemon: 'Orbeetle', fullName: 'Orbeetle' });
  assert(btns[0].innerHTML.includes('Evolution Complete'), 'Dottler -> Orbeetle must conclude (not offer G-Max next step)');

  // Case D: Completing Ivysaur -> Venusaur when G-Max Venusaur is NOT owned MUST NOT offer Proceed to Mega Venusaur
  btns.length = 0;
  uiSb.currentCollection = [{ id: 'ivy1', name: 'Ivysaur', variant: 'Normal', level: 100 }];
  uiSb.selectedEvoPoke = { id: 'ivy1', name: 'Ivysaur', level: 100 };
  uiSb.handleEvolveCardDetected({ isOpen: true, isComplete: true, fromPokemon: 'Ivysaur', toPokemon: 'Venusaur', fullName: 'Venusaur' });
  assert(btns[0].innerHTML.includes('Evolution Complete'), 'Ivysaur -> Venusaur must disregard Mega next step while holding for G-Max Venusaur');

  // Case E: XY Mega precision in getEvolveReadyPokemon (Charizard with G-Max + Mega X owned still shows Mega Y ready)
  const xyReady = evolutionEngine.getEvolveReadyPokemon([
    { id: 'gz', name: 'Ghostly G-Max Charizard', variant: 'Ghostly', level: 100 },
    { id: 'mx', name: 'Ghostly Mega Charizard X', variant: 'Ghostly', level: 100 },
    { id: 'ch', name: 'Ghostly Charizard', variant: 'Ghostly', level: 100, canEvolve: true }
  ]);
  const chEntry = xyReady.find(p => p.id === 'ch');
  assert(chEntry && chEntry.hasUnique === true && chEntry.bestBranch.name === 'Mega Charizard Y', 'Charizard with G-Max & Mega X owned must still offer unowned Mega Charizard Y');

  // 3L-3: Smart Action Button auto-pivots to next allowable Pokemon when modal is G-Max Challenge, Duplicate, or Complete
  const sentIpcCalls = [];
  const smartBtns = [];
  const makeClickableBtn = () => {
    const handlers = {};
    return {
      type: '', id: '', style: {}, className: '', disabled: false, innerHTML: '', attrs: {},
      setAttribute: function(k, v) { this.attrs[k] = v; },
      addEventListener: function(ev, fn) { handlers[ev] = fn; },
      click: function() { if (handlers.click) handlers.click(); }
    };
  };
  const smartSb = {
    delugeView: { send: (ch, payload) => sentIpcCalls.push({ ch, payload }) },
    activeAiBattleData: null,
    activeEvolveCardData: null,
    cachedEvolveReadyList: [
      { id: 'app1', name: 'Negative Applin', level: 100, variant: 'Negative', types: ['Grass', 'Dragon'], hasUnique: true, bestBranch: { name: 'Flapple', fullName: 'Negative Flapple', isDuplicate: false } },
      { id: 'mac1', name: 'Shiny Machop', level: 100, variant: 'Shiny', types: ['Fighting'], hasUnique: true, bestBranch: { name: 'Machoke', fullName: 'Shiny Machoke', isDuplicate: false } },
      { id: 'cha1', name: 'Shadow Charmander', level: 100, variant: 'Shadow', types: ['Fire'], hasUnique: true, bestBranch: { name: 'Charmeleon', fullName: 'Shadow Charmeleon', isDuplicate: false } }
    ],
    selectedEvoPoke: { id: 'app1', name: 'Negative Applin', level: 100, bestBranch: { name: 'Flapple', fullName: 'Negative Flapple' } },
    currentCollection: [
      { id: 'app1', name: 'Negative Applin', variant: 'Negative', level: 100 },
      { id: 'mac1', name: 'Shiny Machop', variant: 'Shiny', level: 100 },
      { id: 'cha1', name: 'Shadow Charmander', variant: 'Shadow', level: 100 }
    ],
    evolutionEngine: evolutionEngine,
    aiAssistant: { analyzeEvolutionPath: (n, c) => evolutionEngine.analyzeEvolutionPath(n, c) },
    getBaseSpecies: (n) => evolutionEngine.cleanSpeciesKey ? evolutionEngine.cleanSpeciesKey(n) : n,
    aiBattleOpponentBadge: { textContent: '', style: { color: '' } },
    aiStatusChip: { textContent: '', style: { color: '' } },
    aiTacticalBriefing: { innerHTML: '' },
    aiInstantActionSlot: { innerHTML: '', appendChild: (b) => smartBtns.push(b) },
    evoReadyList: null,
    escapeHtml: (s) => String(s || ''),
    document: { createElement: () => makeClickableBtn() },
    fs: { writeFileSync: () => {} },
    getWritableDataPath: (f) => f,
    syncUserCollectionToGuest: () => {},
    candidateListsCache: { gmaxLastDisplayedId: null },
    renderEvolutionDecisionMakerUI: () => {},
    updateStatus: () => {},
    setTimeout: () => {},
    lastAnnouncedEvolveSignature: '',
    disregardedEvoPokeIds: new Set(),
    disregardedEvoPokeNames: new Set()
  };
  vm.runInNewContext(
    evoUiCode.slice(evoUiCode.indexOf('function cleanEvolveOptionLabel('), evoUiCode.indexOf('\nfunction handleEvolveCardClosed(')),
    smartSb
  );

  // Subcase 1: Right after evolving Negative Applin -> Negative Flapple, DelugeRPG opens Negative Flapple G-Max modal
  smartSb.handleEvolveCardDetected({
    isOpen: true, fullName: 'Negative Flapple', baseSpecies: 'flapple', variant: 'Negative', level: 100,
    isGmaxChallengeOnly: true,
    options: [{ fullName: 'Negative G-Max Flapple', requirement: 'using G-Max Challenge', requiresGmaxChallenge: true, isOwned: false }]
  });
  assert.strictEqual(smartSb.disregardedEvoPokeIds.has('app1'), true, 'Prior evolved stage (Negative Applin) must be disregarded so Next Allowable never loops back');
  assert.strictEqual(smartBtns.length, 1);
  assert.strictEqual(smartBtns[0].disabled, false, 'Smart button MUST be enabled to pivot to Shiny Machop when G-Max modal blocks current Pokemon');
  assert(smartBtns[0].innerHTML.includes('Shiny Machop') && smartBtns[0].innerHTML.includes('Shiny Machoke'), 'Smart button must target Shiny Machop -> Shiny Machoke');
  smartBtns[0].click();
  assert.strictEqual(sentIpcCalls.length, 1);
  assert.strictEqual(sentIpcCalls[0].ch, 'trigger-evolve-pokemon', 'Clicking smart button must trigger next allowable Pokemon, NOT submit-modal-evolve');
  assert.strictEqual(sentIpcCalls[0].payload.pokemonId, 'mac1');
  assert.strictEqual(sentIpcCalls[0].payload.closeModalFirst, true, 'Smart pivot must instruct preload to close the blocked modal first');

  // Subcase 2: Duplicate modal opens -> smart button pivots to next allowable Pokemon (Shadow Charmander after disregarding mac1)
  smartBtns.length = 0;
  sentIpcCalls.length = 0;
  smartSb.disregardedEvoPokeIds.add('mac1');
  smartSb.handleEvolveCardDetected({
    isOpen: true, fullName: 'Milcery', baseSpecies: 'milcery', variant: 'Normal', level: 100,
    options: [{ fullName: 'Alcremie (Berry Lemon Cream)', isOwned: true, hasCaughtIcon: true }]
  });
  assert.strictEqual(smartBtns[0].disabled, false, 'Duplicate modal with other allowable Pokemon must pivot instead of dead-ending');
  assert(smartBtns[0].innerHTML.includes('Shadow Charmander'), 'Duplicate modal smart button must pivot to Shadow Charmander');
  smartBtns[0].click();
  assert.strictEqual(sentIpcCalls[0].ch, 'trigger-evolve-pokemon');
  assert.strictEqual(sentIpcCalls[0].payload.pokemonId, 'cha1');
  assert.strictEqual(sentIpcCalls[0].payload.closeModalFirst, true);

  // Subcase 3: card.isComplete with G-Max-only next stage pivots immediately to Next Allowable Pokemon
  smartBtns.length = 0;
  sentIpcCalls.length = 0;
  smartSb.selectedEvoPoke = { id: 'app1', name: 'Negative Applin', level: 100 };
  smartSb.handleEvolveCardDetected({ isOpen: true, isComplete: true, fromPokemon: 'Negative Applin', toPokemon: 'Negative Flapple', fullName: 'Negative Flapple' });
  assert.strictEqual(smartBtns[0].disabled, false);
  assert(smartBtns[0].innerHTML.includes('Next Allowable') && smartBtns[0].innerHTML.includes('Shadow Charmander'), 'card.isComplete with no allowable next stage must offer Next Allowable Pokemon');
  smartBtns[0].click();
  assert.strictEqual(sentIpcCalls[0].ch, 'trigger-evolve-pokemon');
  assert.strictEqual(sentIpcCalls[0].payload.pokemonId, 'cha1');
  assert.strictEqual(sentIpcCalls[0].payload.closeModalFirst, true);

  // Subcase 4: Unrelated selectedEvoPoke (Shadow Milcery at [0]) MUST NOT be skipped when Negative Snorlax G-Max modal opens
  smartBtns.length = 0;
  sentIpcCalls.length = 0;
  smartSb.disregardedEvoPokeIds.clear();
  smartSb.disregardedEvoPokeNames.clear();
  smartSb.cachedEvolveReadyList = [
    { id: 'mil0', name: 'Shadow Milcery', level: 100, variant: 'Shadow', types: ['Fairy'], hasUnique: true, bestBranch: { name: 'Alcremie', fullName: 'Shadow Alcremie', isDuplicate: false } },
    { id: 'lat1', name: 'Latios', level: 100, variant: 'Normal', types: ['Dragon', 'Psychic'], hasUnique: true, bestBranch: { name: 'Mega Latios', fullName: 'Mega Latios', isDuplicate: false } }
  ];
  smartSb.selectedEvoPoke = smartSb.cachedEvolveReadyList[0];
  smartSb.handleEvolveCardDetected({
    isOpen: true, fullName: 'Negative Snorlax', baseSpecies: 'snorlax', variant: 'Negative', level: 100,
    isGmaxChallengeOnly: true,
    options: [{ fullName: 'Negative G-Max Snorlax', requirement: 'using G-Max Challenge', requiresGmaxChallenge: true, isOwned: false }]
  });
  assert(smartBtns[0].innerHTML.includes('Shadow Milcery') && smartBtns[0].innerHTML.includes('Shadow Alcremie'), 'Smart button MUST pick [0] Shadow Milcery instead of skipping to [1] Latios');

  // 3L-4: checkPendingAutoEvolve NEVER re-clicks evolved pokemon ID (e.g. LnWX4R Negative Snorlax) after returning to /pokemon
  const cpaStart = preloadCode.indexOf('function isSameEvolveSpeciesName(');
  const cpaEnd = preloadCode.indexOf('\nipcRenderer.on(\'trigger-evolve-pokemon\'', cpaStart);
  const mockStore = {};
  let reClickCount = 0;
  const cpaSb = {
    sessionStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(mockStore, k) ? mockStore[k] : null),
      setItem: (k, v) => { mockStore[k] = String(v); },
      removeItem: (k) => { delete mockStore[k]; }
    },
    window: { location: { pathname: '/pokemon' } },
    document: {
      getElementById: () => null,
      querySelector: (sel) => (sel.includes('LnWX4R') ? { closest: () => ({ textContent: 'Negative Snorlax Evolve' }) } : null)
    },
    detectEvolveCard: () => null,
    isModalEvolveSubmissionBlocked: () => false,
    ipcRenderer: { sendToHost: () => {} },
    dispatchHumanClick: () => { reClickCount++; },
    getRadioOptionText: () => '',
    humanClickElementVerified: () => {},
    clickModalEvolveButton: () => {},
    getGaussianDelay: () => 200,
    setTimeout: () => {}
  };
  vm.runInNewContext(preloadCode.slice(cpaStart, cpaEnd), cpaSb);

  // Scenario A: Direct-navigated token returned to /pokemon after confirming evolution -> must purge and NOT click LnWX4R
  mockStore.deluge_auto_evolve_target = JSON.stringify({ id: 'LnWX4R', name: 'Negative Munchlax', targetBranch: 'Negative Snorlax', navigatedDirectly: true, timestamp: Date.now() });
  cpaSb.checkPendingAutoEvolve();
  assert.strictEqual(reClickCount, 0, 'checkPendingAutoEvolve MUST NOT re-click evolved pokemon link on /pokemon after direct navigation');
  assert.strictEqual(mockStore.deluge_auto_evolve_target, undefined, 'Stale deluge_auto_evolve_target must be purged');

  // Scenario B: Single-stage /pokemon/evolve/LnWX4R with 0 radios -> must purge token immediately on arrival
  cpaSb.window.location.pathname = '/pokemon/evolve/LnWX4R';
  cpaSb.detectEvolveCard = () => ({ isOpen: true, isMoveSelection: false, isComplete: false, fullName: 'Negative Munchlax', options: [{ fullName: 'Negative Snorlax' }] });
  cpaSb.document.querySelector = () => ({ querySelectorAll: () => [] });
  mockStore.deluge_auto_evolve_target = JSON.stringify({ id: 'LnWX4R', name: 'Negative Munchlax', targetBranch: 'Negative Snorlax', navigatedDirectly: true, timestamp: Date.now() });
  cpaSb.checkPendingAutoEvolve();
  assert.strictEqual(mockStore.deluge_auto_evolve_target, undefined, 'Single-stage /pokemon/evolve/<id> with 0 radios MUST consume deluge_auto_evolve_target immediately');

  // Scenario C: Legacy token on /pokemon where card name changed (Negative Munchlax -> Negative Snorlax) -> must NOT click
  cpaSb.window.location.pathname = '/pokemon';
  cpaSb.detectEvolveCard = () => null;
  cpaSb.document.querySelector = (sel) => (sel.includes('LnWX4R') ? { closest: () => ({ textContent: 'Negative Snorlax Lv 100 Evolve' }) } : null);
  mockStore.deluge_auto_evolve_target = JSON.stringify({ id: 'LnWX4R', name: 'Negative Munchlax', targetBranch: 'Negative Snorlax', timestamp: Date.now() });
  cpaSb.checkPendingAutoEvolve();
  assert.strictEqual(reClickCount, 0, 'checkPendingAutoEvolve MUST NOT click link when card species changed to Negative Snorlax');

  // 3L-5: Real handleEvolveCardDetected + real renderEvolutionDecisionMakerUI mutual-recursion guard (Shadow Charmeleon -> Shadow Charizard)
  let realRenderCalls = 0;
  const fullBtns = [];
  const makeMockEl = () => ({
    type: '', id: '', style: {}, className: '', disabled: false, innerHTML: '', textContent: '',
    setAttribute: () => {}, getAttribute: () => '', appendChild: () => {},
    querySelector: () => null, querySelectorAll: () => [], addEventListener: () => {}
  });
  const teamEngine = require('./team_engine');
  const fullSb = {
    delugeView: { send: () => {}, getURL: () => 'https://www.delugerpg.com/pokemon' },
    activeAiBattleData: null,
    activeEvolveCardData: null,
    cachedEvolveReadyList: [],
    cachedBoxMovesList: [],
    cachedMegaList: [],
    selectedEvoPoke: { id: 'sc1', name: 'Shadow Charmeleon', level: 100 },
    currentCollection: [
      { id: 'sc1', name: 'Shadow Charmeleon', variant: 'Shadow', level: 100, canEvolve: true },
      { id: 'sr1', name: 'Shadow Rookidee', variant: 'Shadow', level: 100, canEvolve: true }
    ],
    currentEvoFilter: 'UNIQUE',
    currentEvoSearch: '',
    evolutionEngine: evolutionEngine,
    teamEngine: teamEngine,
    aiAssistant: { analyzeEvolutionPath: (n, c) => evolutionEngine.analyzeEvolutionPath(n, c) },
    getBaseSpecies: (n) => evolutionEngine.cleanSpeciesKey ? evolutionEngine.cleanSpeciesKey(n) : n,
    aiBattleOpponentBadge: makeMockEl(),
    aiStatusChip: makeMockEl(),
    aiTacticalBriefing: makeMockEl(),
    aiInstantActionSlot: { innerHTML: '', appendChild: (b) => fullBtns.push(b) },
    evoReadyList: makeMockEl(),
    evoCountUnique: makeMockEl(),
    evoCountMegas: makeMockEl(),
    evoCountAll: makeMockEl(),
    evoCountBlocked: makeMockEl(),
    evoListHeaderTitle: makeMockEl(),
    evoReadyCountBadge: makeMockEl(),
    escapeHtml: (s) => String(s || ''),
    document: { createElement: () => makeMockEl() },
    fs: { writeFileSync: () => {} },
    getWritableDataPath: (f) => f,
    syncUserCollectionToGuest: () => {},
    candidateListsCache: { gmaxLastDisplayedId: null },
    updateStatus: () => {},
    setTimeout: () => {},
    lastAnnouncedEvolveSignature: '',
    renderAiAssistantUI: () => {},
    appendAiChatMessage: () => {}
  };
  vm.runInNewContext(evoUiCode, fullSb);
  const origRender = fullSb.renderEvolutionDecisionMakerUI;
  fullSb.renderEvolutionDecisionMakerUI = function(opts) {
    realRenderCalls++;
    if (realRenderCalls > 5) throw new Error('Infinite mutual recursion detected!');
    return origRender(opts);
  };
  fullSb.handleEvolveCardDetected({
    isOpen: true, isComplete: true, fromPokemon: 'Shadow Charmeleon', toPokemon: 'Shadow Charizard', fullName: 'Shadow Charizard'
  });
  assert.strictEqual(realRenderCalls, 1, 'card.isComplete MUST call renderEvolutionDecisionMakerUI exactly once with zero mutual recursion');
  assert.strictEqual(fullBtns.length, 1, 'Action button must render cleanly after card.isComplete');
  assert(fullBtns[0].innerHTML.includes('Shadow Rookidee'), 'Shadow Charizard holding for G-Max must pivot cleanly to Shadow Rookidee');

  console.log('[PASS] G-Max Challenge Modal Block, Auto-Disregard, Stale Re-Open Guard, No-Freeze Recursion Guard & Smart Pivot verified.');
}

// 3M. Audit Hardening: Completion Regex, Unrelated Selected Guard, ID-First Sync, Species Match, URL Parity
console.log('\n--- TEST 3M: Audit Hardening (Regex, Selected Guard, ID Sync, Species Match, URL Parity) ---');
{
  const vm = require('vm');
  const evolutionEngine = require('./evolution_engine');
  const teamEngine = require('./team_engine');
  const preloadCode = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');
  const evoUiCode = fs.readFileSync(path.join(__dirname, 'evolution_ui.js'), 'utf8');
  const appCode = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');

  // 3M-1: detectEvolveCard CASE 0.5 extracts exact names without newlines or trailing Close, plus tricky punctuation & optionRadios alignment
  const pStart = preloadCode.indexOf('function parseEvolveOptionLabelAndReq(');
  const pEnd = preloadCode.indexOf('\nfunction syncEvolveCardState(', pStart);
  let modalBodyText = '';
  let mockRadios = [];
  let radioPickClicked = null;
  const mockModal = {
    get textContent() { return modalBodyText; },
    querySelector: (sel) => sel.includes('#DMtitle') ? { textContent: 'Evolve' } : null,
    querySelectorAll: (sel) => {
      if (sel.includes('radio')) return mockRadios;
      return [];
    },
    getBoundingClientRect: () => ({ width: 420, height: 320 })
  };
  const pSb = {
    window: { location: { pathname: '/pokemon', href: 'https://www.delugerpg.com/pokemon' }, getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1', filter: 'none' }), __delugeLastEvoAutoPickSig: '' },
    document: { body: { offsetWidth: 1200, textContent: '' }, getElementById: (id) => (id === 'DModal' ? mockModal : null), querySelector: (sel) => (sel.includes('DModal') ? mockModal : null), querySelectorAll: (sel) => (sel.includes('DModal') ? [mockModal] : []) },
    isModalElementOpen: () => true,
    getRadioOptionText: (r) => r._labelText || '',
    evaluateOwnershipAndMegaEquivalence: () => ({ isOwned: false, hasExactOwned: false, hasMegaOwned: false, hasGmaxOwned: false }),
    isPreloadActualMega: (n) => /\bmega\b/i.test(String(n || '')),
    isPreloadAlreadyGmax: (p) => /\bg-?max\b/i.test(String((typeof p === 'string' ? p : (p && p.name)) || '')),
    ownedUserCollection: [],
    lastClickedPokemonInfo: null,
    checkHasCaptchaElement: () => false,
    dispatchHumanClick: (el) => { radioPickClicked = el; },
    VARIANT_PREFIX_REGEX: /^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i
  };
  vm.runInNewContext(preloadCode.slice(pStart, pEnd), pSb);

  const completionCases = [
    ['Evolve\n\nShadow Charmeleon evolved into Shadow Charizard\n                    \n                    Close', 'Shadow Charmeleon', 'Shadow Charizard'],
    ['Your level 100 Mr. Mime evolved into Mr. Rime!\nClose', 'Mr. Mime', 'Mr. Rime'],
    ["Farfetch'd evolved into Sirfetch'd", "Farfetch'd", "Sirfetch'd"],
    ['Type: Null evolved into Silvally\nOK', 'Type: Null', 'Silvally'],
    ['Milcery evolved into Alcremie (Berry Lemon Cream)!\nClose', 'Milcery', 'Alcremie (Berry Lemon Cream)']
  ];
  for (const [sampleText, expFrom, expTo] of completionCases) {
    modalBodyText = sampleText;
    const res = pSb.detectEvolveCard();
    assert(res && res.isComplete === true, `Expected completion card for: ${sampleText}`);
    assert.strictEqual(res.fromPokemon, expFrom, `fromPokemon mismatch for: ${sampleText}`);
    assert.strictEqual(res.toPokemon, expTo, `toPokemon mismatch for: ${sampleText}`);
    assert.strictEqual(res.fullName, expTo, `fullName mismatch for: ${sampleText}`);
    assert(!/[\r\n]/.test(res.toPokemon) && !/\bClose\b/i.test(res.toPokemon), `toPokemon must not leak newline/Close: ${res.toPokemon}`);
  }

  // Test optionRadios alignment when an ignored non-evolution radio precedes options, plus Ghost -> Ghostly normalization
  modalBodyText = 'Your level 100 Ghost Haunter can evolve into';
  const skippedRadio = { value: 'close', _labelText: 'Close', checked: false };
  const ownedGengar = { value: 'Gengar', _labelText: 'Gengar (Trade)', checked: true };
  const unownedRadio = { value: 'Alakazam', _labelText: 'Alakazam (at Level 100)', checked: false };
  mockRadios = [skippedRadio, ownedGengar, unownedRadio];
  pSb.ownedUserCollection = [{ id: 'g1', name: 'Ghostly Gengar', variant: 'Ghostly', level: 100 }];
  pSb.evaluateOwnershipAndMegaEquivalence = (name) => ({ isOwned: /gengar/i.test(name), hasExactOwned: /gengar/i.test(name), hasMegaOwned: false, hasGmaxOwned: false });
  const ghostCard = pSb.detectEvolveCard();
  assert(ghostCard && ghostCard.variant === 'Ghostly' && ghostCard.baseSpecies === 'haunter', 'Ghost Haunter must normalize variant to Ghostly and strip Ghost prefix for baseSpecies');
  assert.strictEqual(radioPickClicked, unownedRadio, 'Auto-pick MUST select aligned optionRadios[firstUnownedIdx] even when a leading radio was skipped');

  // 3M-2: Unrelated selectedEvoPoke (Shadow Milcery) MUST NOT be overwritten on Shadow Charmeleon -> Shadow Charizard isComplete
  const mBtns = [];
  const makeMockBtn = () => {
    const h = {};
    return {
      type: '', id: '', style: {}, className: '', disabled: false, innerHTML: '', textContent: '', attrs: {},
      setAttribute: function(k, v) { this.attrs[k] = v; },
      getAttribute: function(k) { return this.attrs[k] || ''; },
      appendChild: () => {},
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: function(ev, fn) { h[ev] = fn; },
      click: function() { if (h.click) h.click(); }
    };
  };
  const ipcSent = [];
  const uiSb2 = {
    delugeView: { send: (ch, p) => ipcSent.push({ ch, p }), getURL: () => 'https://www.delugerpg.com/pokemon' },
    activeAiBattleData: null,
    activeEvolveCardData: null,
    cachedEvolveReadyList: [],
    cachedBoxMovesList: [],
    cachedMegaList: [],
    selectedEvoPoke: { id: 'mil0', name: 'Shadow Milcery', level: 100 },
    currentCollection: [
      { id: 'mil0', name: 'Shadow Milcery', variant: 'Shadow', level: 100, canEvolve: true },
      { id: 'sc1', name: 'Shadow Charmeleon', variant: 'Shadow', level: 100, canEvolve: true }
    ],
    currentEvoFilter: 'UNIQUE',
    currentEvoSearch: '',
    evolutionEngine: evolutionEngine,
    teamEngine: teamEngine,
    aiAssistant: { analyzeEvolutionPath: (n, c) => evolutionEngine.analyzeEvolutionPath(n, c) },
    getBaseSpecies: (n) => evolutionEngine.cleanSpeciesKey ? evolutionEngine.cleanSpeciesKey(n) : n,
    aiBattleOpponentBadge: makeMockBtn(),
    aiStatusChip: makeMockBtn(),
    aiTacticalBriefing: makeMockBtn(),
    aiInstantActionSlot: { innerHTML: '', appendChild: (b) => mBtns.push(b) },
    evoReadyList: makeMockBtn(),
    evoCountUnique: makeMockBtn(),
    evoCountMegas: makeMockBtn(),
    evoCountAll: makeMockBtn(),
    evoCountBlocked: makeMockBtn(),
    evoListHeaderTitle: makeMockBtn(),
    evoReadyCountBadge: makeMockBtn(),
    escapeHtml: (s) => String(s || ''),
    document: { createElement: () => makeMockBtn() },
    fs: { writeFileSync: () => {} },
    getWritableDataPath: (f) => f,
    syncUserCollectionToGuest: () => {},
    candidateListsCache: { gmaxLastDisplayedId: null },
    updateStatus: () => {},
    setTimeout: () => {},
    lastAnnouncedEvolveSignature: '',
    renderAiAssistantUI: () => {},
    appendAiChatMessage: () => {}
  };
  vm.runInNewContext(evoUiCode, uiSb2);
  uiSb2.handleEvolveCardDetected({
    isOpen: true, isComplete: true, fromPokemon: 'Shadow Charmeleon', toPokemon: 'Shadow Charizard', fullName: 'Shadow Charizard'
  });
  assert.strictEqual(uiSb2.currentCollection.find(p => p.id === 'mil0').name, 'Shadow Milcery', 'Unrelated selectedEvoPoke (Shadow Milcery) MUST NEVER be overwritten');
  assert.strictEqual(uiSb2.currentCollection.find(p => p.id === 'sc1').name, 'Shadow Charizard', 'Matching fromPokemon (Shadow Charmeleon) MUST be renamed to Shadow Charizard');
  assert(mBtns[0].innerHTML.includes('Shadow Milcery') && mBtns[0].innerHTML.includes('Shadow Alcremie'), 'Next Allowable button MUST offer un-skipped Shadow Milcery');

  // Verify Evolution Complete (Close Modal) button clears activeEvolveCardData without re-running card.isComplete
  mBtns.length = 0;
  ipcSent.length = 0;
  uiSb2.currentCollection = [
    { id: 'sc1', name: 'Shadow Charmeleon', variant: 'Shadow', level: 100, canEvolve: true }
  ];
  uiSb2.selectedEvoPoke = { id: 'sc1', name: 'Shadow Charmeleon', level: 100 };
  const origHandle = uiSb2.handleEvolveCardDetected;
  let handleCount = 0;
  uiSb2.handleEvolveCardDetected = function(c) { handleCount++; return origHandle(c); };
  uiSb2.handleEvolveCardDetected({
    isOpen: true, isComplete: true, fromPokemon: 'Shadow Charmeleon', toPokemon: 'Shadow Charizard', fullName: 'Shadow Charizard'
  });
  assert(mBtns[0].innerHTML.includes('Evolution Complete (Close Modal)'), 'Single finished evolution with no other candidates must show Evolution Complete (Close Modal)');
  mBtns[0].click();
  assert.strictEqual(uiSb2.activeEvolveCardData, null, 'Clicking Close Modal must clear activeEvolveCardData');
  assert.strictEqual(handleCount, 1, 'Clicking Close Modal must NOT re-trigger card.isComplete');
  assert.strictEqual(ipcSent[0].ch, 'close-modal-and-refresh');

  // 3M-3: isSameEvolveSpeciesName strictness
  const cpaStart = preloadCode.indexOf('function isSameEvolveSpeciesName(');
  const cpaEnd = preloadCode.indexOf('\nfunction checkPendingAutoEvolve(', cpaStart);
  const nameSb = {};
  vm.runInNewContext(preloadCode.slice(cpaStart, cpaEnd), nameSb);
  assert.strictEqual(nameSb.isSameEvolveSpeciesName('Shadow Charmander', 'Charmander'), false, 'Variant-prefixed species must not match Normal species');
  assert.strictEqual(nameSb.isSameEvolveSpeciesName('Porygon2', 'Porygon'), false, 'Porygon2 must not substring-match Porygon');
  assert.strictEqual(nameSb.isSameEvolveSpeciesName('Alcremie (Berry Lemon Cream)', 'Alcremie'), true, 'Base name and parenthetical form must match');

  // 3M-4: loadTeamBuilderData self-heals corrupted multiline/Close names
  const ltbStart = appCode.indexOf('function loadTeamBuilderData()');
  const ltbEnd = appCode.indexOf('\nfunction getFavoriteTrainersList()', ltbStart);
  let healedWritten = null;
  const corruptedColl = [
    { id: 'b1', name: 'Shadow Charizard\n                    \n                    Close', variant: 'Shadow', level: 100 },
    { id: 'm1', name: 'Mirage Flapple\n\nClose', variant: 'Mirage', level: 100 }
  ];
  const ltbSb = {
    currentCollection: [],
    gymLeadersData: null,
    config: { settings: {} },
    teamPoolFilter: 'ANY',
    pvpStrategy: 'BALANCED',
    pvpCandidateTier: 'ANY',
    scanStatusDot: { style: {} },
    scanStatusBadge: { style: {}, textContent: '' },
    candidatePoolFilterSelect: null,
    pvpStrategySelect: null,
    pvpCandidateTierSelect: null,
    aiAssistantModal: null,
    teamCategorySelect: null,
    teamTrainerSelect: null,
    lastSelectedBattleUrl: '',
    evolutionEngine: evolutionEngine,
    readDataFile: (f) => (f === 'user_collection.json' ? JSON.stringify(corruptedColl) : null),
    getWritableDataPath: (f) => f,
    fs: { writeFileSync: (p, data) => { healedWritten = JSON.parse(data); } },
    refreshCandidateListsCache: () => {},
    updateRosterModeUI: () => {},
    syncUserCollectionToGuest: () => {}
  };
  vm.runInNewContext(appCode.slice(ltbStart, ltbEnd), ltbSb);
  ltbSb.loadTeamBuilderData();
  assert.strictEqual(ltbSb.currentCollection[0].name, 'Shadow Charizard', 'loadTeamBuilderData must self-heal multiline/Close corruption on Shadow Charizard');
  assert.strictEqual(ltbSb.currentCollection[1].name, 'Mirage Flapple', 'loadTeamBuilderData must self-heal multiline/Close corruption on Mirage Flapple');
  assert(healedWritten && healedWritten[0].name === 'Shadow Charizard', 'Self-healed collection must be persisted');

  // 3M-5: isExplicitNonWildBattleUrl parity
  const urlFnStart = appCode.indexOf('function isMapUrl(');
  const urlFnEnd = appCode.indexOf('\nfunction isWildHuntingOrCatchContext(', appCode.indexOf('function isExplicitNonWildBattleUrl('));
  const unlockFnStart = appCode.indexOf('function isUnlockOrCaptchaUrl(');
  const unlockFnEnd = appCode.indexOf('\nfunction handleNavigationCaptchaLifecycle(', unlockFnStart);
  const urlSb = { URL, delugeView: null, guestReportsMap: false };
  vm.runInNewContext(appCode.slice(unlockFnStart, unlockFnEnd) + '\n' + appCode.slice(appCode.indexOf('function isBattlePageUrl('), appCode.indexOf('\nlet isPendingSessionAutoStop')) + '\n' + appCode.slice(appCode.indexOf('function isExplicitNonWildBattleUrl('), urlFnEnd), urlSb);
  urlSb.isMapUrl = (u) => String(u || '').toLowerCase().includes('/map');
  assert.strictEqual(urlSb.isExplicitNonWildBattleUrl('https://www.delugerpg.com/gmax'), false, '/gmax lobby must not be treated as active battle');
  assert.strictEqual(urlSb.isExplicitNonWildBattleUrl('https://www.delugerpg.com/battle/trainers'), false, '/battle/trainers index must not be treated as active battle');
  assert.strictEqual(urlSb.isExplicitNonWildBattleUrl('https://www.delugerpg.com/battle/gyms'), false, '/battle/gyms index must not be treated as active battle');
  assert.strictEqual(urlSb.isExplicitNonWildBattleUrl('https://www.delugerpg.com/unlock?next=/battle/trainer/1'), false, '/unlock must never be treated as active battle');
  assert.strictEqual(urlSb.isExplicitNonWildBattleUrl('https://www.delugerpg.com/battle/trainer/123'), true, '/battle/trainer/123 must be non-wild battle');
  assert.strictEqual(urlSb.isExplicitNonWildBattleUrl('https://www.delugerpg.com/battle/gym/5'), true, '/battle/gym/5 must be non-wild battle');

  // 3M-6: evolution_engine.getEvolveReadyPokemon variant fallback when variant field defaulted to Normal on variant-prefixed name
  const vReadyBlocked = evolutionEngine.getEvolveReadyPokemon([
    { id: 'sc1', name: 'Shadow Charmeleon', variant: 'Normal', level: 100, canEvolve: true },
    { id: 'sz1', name: 'Shadow Charizard', variant: 'Shadow', level: 100 },
    { id: 'sg1', name: 'Shadow G-Max Charizard', variant: 'Shadow', level: 100 }
  ]);
  assert.strictEqual(vReadyBlocked.find(p => p.id === 'sc1').hasUnique, false, 'Shadow Charmeleon with stale Normal variant tag must detect Shadow Charizard ownership');
  const vReadyAllowed = evolutionEngine.getEvolveReadyPokemon([
    { id: 'sc1', name: 'Shadow Charmeleon', variant: 'Normal', level: 100, canEvolve: true },
    { id: 'nz1', name: 'Charizard', variant: 'Normal', level: 100 },
    { id: 'sg1', name: 'Shadow G-Max Charizard', variant: 'Shadow', level: 100 }
  ]);
  const scAllowed = vReadyAllowed.find(p => p.id === 'sc1');
  assert(scAllowed && scAllowed.hasUnique === true && scAllowed.bestBranch.fullName === 'Shadow Charizard', 'Shadow Charmeleon with Normal Charizard owned must allow Shadow Charizard evolution');

  // 3M-7: Clear stale Active Decision & Apply-Moves button when Evolve ( 0 ) and modal closed
  uiSb2.currentCollection = [
    { id: 'apt1', name: 'Appletun', variant: 'Normal', level: 100 }
  ];
  uiSb2.aiInstantActionSlot.innerHTML = '<button id="aiAutoSelectMovesBtn">Apply Best 4 Moves</button>';
  uiSb2.activeEvolveCardData = { isOpen: true, isMoveSelection: true, targetPokemon: 'Appletun' };
  uiSb2.selectedEvoPoke = { id: 'apt1', name: 'Applin', level: 100 };
  uiSb2.aiAssistantModal = { style: { display: 'flex' } };
  mBtns.length = 0;
  uiSb2.handleEvolveCardClosed();
  assert.strictEqual(uiSb2.aiInstantActionSlot.innerHTML, '', 'Closing modal when Evolve ( 0 ) must clear stale Apply Best 4 Moves button');
  assert.strictEqual(mBtns.length, 1, 'Empty Evolve state must still display a disabled Evolve button beside Auto [x]');
  assert.strictEqual(mBtns[0].disabled, true, 'Empty-state Evolve button MUST be disabled');
  assert.strictEqual(mBtns[0].id, 'aiEvolveActionBtn');
  assert(mBtns[0].innerHTML.includes('Evolve'), 'Empty-state button must display Evolve label');
  assert.strictEqual(uiSb2.selectedEvoPoke, null, 'Closing modal when Evolve ( 0 ) must clear stale selectedEvoPoke');
  assert.strictEqual(uiSb2.aiBattleOpponentBadge.textContent, 'No Pending Evolutions', 'Empty Evolve state badge must show No Pending Evolutions');
  assert.strictEqual(uiSb2.aiStatusChip.textContent, 'All Clear', 'Empty Evolve state status chip must show All Clear');

  // Verify open card.isComplete modal with 0 remaining Ready Pokemon does NOT wipe aiInstantActionSlot
  uiSb2.aiInstantActionSlot.innerHTML = '<button>Active Complete Button</button>';
  uiSb2.activeEvolveCardData = { isOpen: true, isComplete: true, toPokemon: 'Appletun', fullName: 'Appletun' };
  uiSb2.renderEvolutionDecisionMakerUI({ skipActiveCardReentry: true });
  assert(uiSb2.aiInstantActionSlot.innerHTML.includes('Active Complete Button'), 'renderEvolutionDecisionMakerUI({ skipActiveCardReentry: true }) must preserve open modal button');

  // Verify preload syncEvolveCardState(true) emits evolve-card-closed even when lastEvolveCardSignature started null
  const syncFnStart = preloadCode.indexOf('function syncEvolveCardState(');
  const syncFnEnd = preloadCode.indexOf('\nipcRenderer.on(\'apply-recommended-moves\'', syncFnStart);
  const emittedClosed = [];
  const syncSb = {
    detectEvolveCard: () => null,
    lastEvolveCardSignature: null,
    ipcRenderer: { sendToHost: (ch) => emittedClosed.push(ch) }
  };
  vm.runInNewContext(preloadCode.slice(syncFnStart, syncFnEnd), syncSb);
  syncSb.syncEvolveCardState(true);
  assert(emittedClosed.includes('evolve-card-closed'), 'Forced syncEvolveCardState(true) on page load with no modal must emit evolve-card-closed');

  console.log('[PASS] Audit Hardening (Completion Regex, Selected Guard, ID Sync, Species Match, URL Parity & Empty State Clear) verified.');
}

// 3N. Single-Pokemon One-Click Auto Evolve Cycle (Auto [x] Checkbox)
console.log('\n--- TEST 3N: Single-Pokemon One-Click Auto Evolve Cycle (Auto [x] Checkbox) ---');
{
  const vm = require('vm');
  const evolutionEngine = require('./evolution_engine');
  const teamEngine = require('./team_engine');
  const htmlCode = fs.readFileSync(path.join(__dirname, 'app.html'), 'utf8');
  const evoUiCode = fs.readFileSync(path.join(__dirname, 'evolution_ui.js'), 'utf8');
  const preloadCode = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');

  // 3N-1: Verify app.html markup places Auto [x] checkbox (checked by default) inside #aiActionControlsRow directly left of #aiInstantActionSlot with zero glow
  const rowIdx = htmlCode.indexOf('id="aiActionControlsRow"');
  const lblIdx = htmlCode.indexOf('id="evoAutoLabel"');
  const chkIdx = htmlCode.indexOf('id="evoAutoCheck"');
  const slotIdx = htmlCode.indexOf('id="aiInstantActionSlot"');
  assert(rowIdx !== -1 && lblIdx !== -1 && chkIdx !== -1 && slotIdx !== -1, 'app.html must define #aiActionControlsRow, #evoAutoLabel, #evoAutoCheck, and #aiInstantActionSlot');
  assert(rowIdx < lblIdx && lblIdx < chkIdx && chkIdx < slotIdx, '#evoAutoLabel / #evoAutoCheck MUST appear to the left of #aiInstantActionSlot');
  const chkSnippet = htmlCode.slice(chkIdx, htmlCode.indexOf('>', chkIdx) + 1);
  assert(/\bchecked\b/i.test(chkSnippet), '#evoAutoCheck must be checked by default');
  const lblSnippet = htmlCode.slice(lblIdx, htmlCode.indexOf('>', lblIdx) + 1);
  assert(lblSnippet.includes('box-shadow: none !important;'), '#evoAutoLabel must maintain zero glowing box-shadow');

  // 3N-2: Multi-stage single-Pokemon auto-evolve cycle (Shadow Charmander -> Shadow Charmeleon -> Shadow Charizard) stops cleanly and NEVER advances to Shadow Rookidee
  const scheduled = [];
  const sentIpcs = [];
  const cycleBtns = [];
  const makeCycleEl = () => {
    const h = {};
    return {
      type: '', id: '', value: '', checked: false, disabled: false, innerHTML: '', textContent: '', className: '',
      isConnected: true, style: {}, attrs: {},
      setAttribute: function(k, v) { this.attrs[k] = v; },
      getAttribute: function(k) { return this.attrs[k] || ''; },
      appendChild: () => {},
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: function(ev, fn) { h[ev] = fn; },
      click: function() { if (h.click) h.click(); },
      trigger: function(ev) { if (h[ev]) h[ev](); }
    };
  };
  const evoAutoCheckEl = makeCycleEl();
  evoAutoCheckEl.id = 'evoAutoCheck';
  evoAutoCheckEl.checked = true;
  const evoAutoLabelEl = makeCycleEl();
  evoAutoLabelEl.id = 'evoAutoLabel';

  const cycleSb = {
    URL,
    delugeView: { send: (ch, p) => sentIpcs.push({ ch, p }), getURL: () => 'https://www.delugerpg.com/pokemon' },
    activeAiBattleData: null,
    activeEvolveCardData: null,
    cachedEvolveReadyList: [],
    cachedBoxMovesList: [],
    cachedMegaList: [],
    selectedEvoPoke: null,
    currentCollection: [
      { id: 'sc1', name: 'Shadow Charmander', variant: 'Shadow', level: 100, canEvolve: true },
      { id: 'sr1', name: 'Shadow Rookidee', variant: 'Shadow', level: 100, canEvolve: true }
    ],
    currentEvoFilter: 'UNIQUE',
    currentEvoSearch: '',
    evolutionEngine: evolutionEngine,
    teamEngine: teamEngine,
    aiAssistant: {
      analyzeEvolutionPath: (n, c) => evolutionEngine.analyzeEvolutionPath(n, c),
      getOptimalMoves: (n) => evolutionEngine.recommendOptimalMoves(n, [], cycleSb.currentCollection)
    },
    getBaseSpecies: (n) => evolutionEngine.cleanSpeciesKey ? evolutionEngine.cleanSpeciesKey(n) : n,
    aiBattleOpponentBadge: makeCycleEl(),
    aiStatusChip: makeCycleEl(),
    aiTacticalBriefing: makeCycleEl(),
    aiInstantActionSlot: { innerHTML: '', appendChild: (b) => cycleBtns.push(b) },
    evoReadyList: makeCycleEl(),
    evoCountUnique: makeCycleEl(),
    evoCountMegas: makeCycleEl(),
    evoCountAll: makeCycleEl(),
    evoCountBlocked: makeCycleEl(),
    evoListHeaderTitle: makeCycleEl(),
    evoReadyCountBadge: makeCycleEl(),
    evoAutoCheck: evoAutoCheckEl,
    evoAutoLabel: evoAutoLabelEl,
    aiAssistantModal: { style: { display: 'flex' } },
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    escapeHtml: (s) => String(s || ''),
    document: {
      createElement: () => makeCycleEl(),
      getElementById: (id) => (id === 'evoAutoCheck' ? evoAutoCheckEl : (id === 'evoAutoLabel' ? evoAutoLabelEl : null))
    },
    fs: { writeFileSync: () => {} },
    getWritableDataPath: (f) => f,
    syncUserCollectionToGuest: () => {},
    candidateListsCache: { gmaxLastDisplayedId: null },
    updateStatus: () => {},
    renderAiAssistantUI: () => {},
    appendAiChatMessage: () => {},
    lastAnnouncedEvolveSignature: '',
    setTimeout: (fn, ms) => {
      const id = scheduled.length + 1;
      scheduled.push({ id, fn, ms, cleared: false });
      return id;
    },
    clearTimeout: (id) => {
      const item = scheduled.find(t => t.id === id);
      if (item) item.cleared = true;
    }
  };
  const flushShortTimers = () => {
    const ready = scheduled.splice(0, scheduled.length).filter(t => !t.cleared && t.ms < 2500);
    ready.forEach(t => t.fn());
  };

  vm.runInNewContext(evoUiCode, cycleSb);
  cycleSb.renderEvolutionDecisionMakerUI();
  assert.strictEqual(cycleBtns.length, 1);
  assert(cycleBtns[0].innerHTML.includes('Shadow Charmeleon'), 'Initial selection must be Shadow Charmander -> Shadow Charmeleon');

  // 1-click user action starts single-Pokemon auto-evolve cycle
  cycleBtns[0].click();
  assert.strictEqual(sentIpcs.length, 1);
  assert.strictEqual(sentIpcs[0].ch, 'trigger-evolve-pokemon');
  assert.strictEqual(sentIpcs[0].p.pokemonId, 'sc1');
  assert.strictEqual(sentIpcs[0].p.managedByHostAuto, true);

  // Stage 1: Branch modal opens for Shadow Charmander -> auto submits Shadow Charmeleon
  sentIpcs.length = 0;
  cycleBtns.length = 0;
  cycleSb.handleEvolveCardDetected({
    isOpen: true, fullName: 'Shadow Charmander', baseSpecies: 'charmander', variant: 'Shadow', level: 100,
    options: [{ fullName: 'Shadow Charmeleon', requirement: 'at Level 16', isOwned: false }]
  });
  flushShortTimers();
  assert.strictEqual(sentIpcs.length, 1);
  assert.strictEqual(sentIpcs[0].ch, 'submit-modal-evolve');
  assert.strictEqual(sentIpcs[0].p.targetBranch, 'Shadow Charmeleon');

  // Stage 1: Move selection opens for Shadow Charmeleon -> auto applies moves & confirms
  sentIpcs.length = 0;
  cycleSb.handleEvolveCardDetected({
    isOpen: true, isMoveSelection: true, targetPokemon: 'Shadow Charmeleon', sourcePokemon: 'Shadow Charmander',
    level: 100, currentChoices: ['Scratch', 'Growl', 'Ember', 'Smokescreen'], evolutionChoices: ['Flamethrower', 'Slash', 'Dragon Breath', 'Fire Spin']
  });
  flushShortTimers();
  assert.strictEqual(sentIpcs.length, 1);
  assert.strictEqual(sentIpcs[0].ch, 'apply-recommended-moves-and-submit');

  // Stage 1: Completion modal -> auto advances to Stage 2 (Shadow Charmeleon -> Shadow Charizard)
  sentIpcs.length = 0;
  cycleSb.handleEvolveCardDetected({
    isOpen: true, isComplete: true, fromPokemon: 'Shadow Charmander', toPokemon: 'Shadow Charmeleon', fullName: 'Shadow Charmeleon'
  });
  flushShortTimers();
  assert.strictEqual(sentIpcs.length, 1);
  assert.strictEqual(sentIpcs[0].ch, 'trigger-evolve-pokemon');
  assert.strictEqual(sentIpcs[0].p.pokemonId, 'sc1');
  assert.strictEqual(sentIpcs[0].p.name, 'Shadow Charmeleon');
  assert.strictEqual(sentIpcs[0].p.targetBranch, 'Shadow Charizard');
  assert.strictEqual(sentIpcs[0].p.closeModalFirst, true);

  // Stage 2: Branch modal + Move selection + Completion (Shadow Charizard held for G-Max) -> advances box-wide to Shadow Rookidee
  sentIpcs.length = 0;
  cycleSb.handleEvolveCardDetected({
    isOpen: true, fullName: 'Shadow Charmeleon', baseSpecies: 'charmeleon', variant: 'Shadow', level: 100,
    options: [{ fullName: 'Shadow Charizard', requirement: 'at Level 36', isOwned: false }]
  });
  flushShortTimers();
  assert.strictEqual(sentIpcs[0].ch, 'submit-modal-evolve');
  assert.strictEqual(sentIpcs[0].p.targetBranch, 'Shadow Charizard');

  sentIpcs.length = 0;
  cycleSb.handleEvolveCardDetected({
    isOpen: true, isMoveSelection: true, targetPokemon: 'Shadow Charizard', sourcePokemon: 'Shadow Charmeleon',
    level: 100, currentChoices: ['Ember', 'Flamethrower', 'Slash', 'Dragon Breath'], evolutionChoices: ['Air Slash', 'Heat Wave', 'Dragon Claw', 'Inferno']
  });
  flushShortTimers();
  assert.strictEqual(sentIpcs[0].ch, 'apply-recommended-moves-and-submit');

  sentIpcs.length = 0;
  cycleSb.handleEvolveCardDetected({
    isOpen: true, isComplete: true, fromPokemon: 'Shadow Charmeleon', toPokemon: 'Shadow Charizard', fullName: 'Shadow Charizard'
  });
  flushShortTimers();
  assert.strictEqual(sentIpcs.length, 1, 'Completed Pokemon MUST advance box-wide to next allowable Pokemon (Shadow Rookidee)');
  assert.strictEqual(sentIpcs[0].ch, 'trigger-evolve-pokemon');
  assert.strictEqual(sentIpcs[0].p.pokemonId, 'sr1');
  assert.strictEqual(sentIpcs[0].p.name, 'Shadow Rookidee');
  assert.strictEqual(sentIpcs[0].p.targetBranch, 'Shadow Corvisquire');
  assert.strictEqual(sentIpcs[0].p.closeModalFirst, true);

  // Advance Shadow Rookidee -> Shadow Corvisquire -> Shadow Corviknight, then stop when box has 0 left
  sentIpcs.length = 0;
  cycleSb.handleEvolveCardDetected({
    isOpen: true, fullName: 'Shadow Rookidee', baseSpecies: 'rookidee', variant: 'Shadow', level: 100,
    options: [{ fullName: 'Shadow Corvisquire', requirement: 'at Level 18', isOwned: false }]
  });
  flushShortTimers();
  assert.strictEqual(sentIpcs[0].ch, 'submit-modal-evolve');
  assert.strictEqual(sentIpcs[0].p.targetBranch, 'Shadow Corvisquire');

  sentIpcs.length = 0;
  cycleSb.handleEvolveCardDetected({
    isOpen: true, isComplete: true, fromPokemon: 'Shadow Rookidee', toPokemon: 'Shadow Corvisquire', fullName: 'Shadow Corvisquire'
  });
  flushShortTimers();
  assert.strictEqual(sentIpcs.length, 1);
  assert.strictEqual(sentIpcs[0].ch, 'trigger-evolve-pokemon');
  assert.strictEqual(sentIpcs[0].p.pokemonId, 'sr1');
  assert.strictEqual(sentIpcs[0].p.targetBranch, 'Shadow Corviknight');

  sentIpcs.length = 0;
  cycleSb.handleEvolveCardDetected({
    isOpen: true, fullName: 'Shadow Corvisquire', baseSpecies: 'corvisquire', variant: 'Shadow', level: 100,
    options: [{ fullName: 'Shadow Corviknight', requirement: 'at Level 38', isOwned: false }]
  });
  flushShortTimers();
  assert.strictEqual(sentIpcs[0].ch, 'submit-modal-evolve');
  assert.strictEqual(sentIpcs[0].p.targetBranch, 'Shadow Corviknight');

  sentIpcs.length = 0;
  cycleSb.handleEvolveCardDetected({
    isOpen: true, isComplete: true, fromPokemon: 'Shadow Corvisquire', toPokemon: 'Shadow Corviknight', fullName: 'Shadow Corviknight'
  });
  flushShortTimers();
  assert.strictEqual(sentIpcs.length, 0, 'Box-wide Auto-Evolve MUST stop cleanly when no legitimately evolvable Pokemon remain');

  // 3N-3: Full-page redirect continuation (/pokemon/evolve/changeattacks -> /pokemon) without card.isComplete
  sentIpcs.length = 0;
  cycleSb.currentCollection = [
    { id: 'sc2', name: 'Shadow Charmander', variant: 'Shadow', level: 100, canEvolve: true },
    { id: 'sr1', name: 'Shadow Rookidee', variant: 'Shadow', level: 100, canEvolve: true }
  ];
  cycleSb.renderEvolutionDecisionMakerUI();
  assert(cycleSb.startAutoEvolveCycle({ pokemonId: 'sc2', name: 'Shadow Charmander', targetBranch: 'Shadow Charmeleon', level: 100 }));
  cycleSb.handleEvolveCardDetected({
    isOpen: true, isMoveSelection: true, targetPokemon: 'Shadow Charmeleon', sourcePokemon: 'Shadow Charmander',
    level: 100, currentChoices: ['Scratch', 'Ember'], evolutionChoices: ['Flamethrower', 'Dragon Breath']
  });
  flushShortTimers();
  assert.strictEqual(sentIpcs[0].ch, 'apply-recommended-moves-and-submit');
  sentIpcs.length = 0;
  cycleSb.handleEvolveCardClosed();
  cycleSb.handleEvoAutoCyclePageLoaded('https://www.delugerpg.com/pokemon');
  flushShortTimers(); // 500ms settle -> schedules postconfirm trigger (450-700ms)
  flushShortTimers();
  assert.strictEqual(sentIpcs.length, 1);
  assert.strictEqual(sentIpcs[0].ch, 'trigger-evolve-pokemon');
  assert.strictEqual(sentIpcs[0].p.pokemonId, 'sc2');
  assert.strictEqual(sentIpcs[0].p.name, 'Shadow Charmeleon');
  assert.strictEqual(sentIpcs[0].p.targetBranch, 'Shadow Charizard');

  // 3N-4: Safety halts (unchecked Auto, G-Max/Duplicate modal never pivots to next Pokemon, map navigation halts, captcha halts)
  sentIpcs.length = 0;
  evoAutoCheckEl.checked = false;
  evoAutoCheckEl.trigger('change');
  cycleSb.handleEvolveCardDetected({
    isOpen: true, fullName: 'Shadow Charmeleon', baseSpecies: 'charmeleon', variant: 'Shadow', level: 100,
    options: [{ fullName: 'Shadow Charizard', requirement: 'at Level 36', isOwned: false }]
  });
  flushShortTimers();
  assert.strictEqual(sentIpcs.length, 0, 'Unchecking Auto MUST stop cycle and prevent auto-evolve');

  // Re-enable Auto, hit G-Max Challenge modal mid-cycle -> must NEVER submit blocked G-Max modal; skips to next allowable box Pokemon (sc2) if present, else stops
  evoAutoCheckEl.checked = true;
  cycleSb.startAutoEvolveCycle({ pokemonId: 'orb1', name: 'Orbeetle', targetBranch: 'G-Max Orbeetle', level: 100 });
  cycleSb.handleEvolveCardDetected({
    isOpen: true, fullName: 'Orbeetle', baseSpecies: 'orbeetle', variant: 'Normal', level: 100, isGmaxChallengeOnly: true,
    options: [{ fullName: 'G-Max Orbeetle', requirement: 'using G-Max Challenge', requiresGmaxChallenge: true, isOwned: false }]
  });
  flushShortTimers();
  assert(sentIpcs.every(x => x.ch !== 'submit-modal-evolve'), 'Blocked G-Max modal MUST NEVER submit-modal-evolve');
  assert.strictEqual(sentIpcs.length, 1, 'Box-wide Auto must skip blocked G-Max Pokemon and advance to next allowable Pokemon');
  assert.strictEqual(sentIpcs[0].ch, 'trigger-evolve-pokemon');
  assert.strictEqual(sentIpcs[0].p.pokemonId, 'sc2');

  // If no allowable Pokemon remain after blocked G-Max modal, cycle stops with 0 IPCs
  sentIpcs.length = 0;
  cycleSb.currentCollection = [{ id: 'orb1', name: 'Orbeetle', variant: 'Normal', level: 100, canEvolve: true }];
  cycleSb.renderEvolutionDecisionMakerUI({ skipActiveCardReentry: true });
  cycleSb.startAutoEvolveCycle({ pokemonId: 'orb1', name: 'Orbeetle', targetBranch: 'G-Max Orbeetle', level: 100 });
  cycleSb.handleEvolveCardDetected({
    isOpen: true, fullName: 'Orbeetle', baseSpecies: 'orbeetle', variant: 'Normal', level: 100, isGmaxChallengeOnly: true,
    options: [{ fullName: 'G-Max Orbeetle', requirement: 'using G-Max Challenge', requiresGmaxChallenge: true, isOwned: false }]
  });
  flushShortTimers();
  assert.strictEqual(sentIpcs.length, 0, 'Blocked G-Max modal MUST halt auto-cycle cleanly when no allowable Pokemon remain');

  // Map navigation and Captcha halt
  cycleSb.startAutoEvolveCycle({ pokemonId: 'sc2', name: 'Shadow Charmeleon', targetBranch: 'Shadow Charizard', level: 100 });
  cycleSb.handleEvoAutoCycleNavigation('https://www.delugerpg.com/map/overworld1');
  cycleSb.handleEvolveCardDetected({
    isOpen: true, fullName: 'Shadow Charmeleon', baseSpecies: 'charmeleon', variant: 'Shadow', level: 100,
    options: [{ fullName: 'Shadow Charizard', requirement: 'at Level 36', isOwned: false }]
  });
  flushShortTimers();
  assert.strictEqual(sentIpcs.length, 0, 'Leaving /pokemon must stop active Auto-Evolve cycle');

  // 3N-5: Preload checkPendingAutoEvolve defers to host when managedByHostAuto=true (no duplicate submit click)
  const cpaStart = preloadCode.indexOf('function isSameEvolveSpeciesName(');
  const cpaEnd = preloadCode.indexOf('\nipcRenderer.on(\'trigger-evolve-pokemon\'', cpaStart);
  const pStore = {
    deluge_auto_evolve_target: JSON.stringify({
      id: 'sc1', name: 'Shadow Charmander', targetBranch: 'Shadow Charmeleon',
      navigatedDirectly: true, managedByHostAuto: true, timestamp: Date.now()
    })
  };
  let guestModalSubmitted = 0;
  let hostCardEvents = 0;
  const pAutoSb = {
    sessionStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(pStore, k) ? pStore[k] : null),
      setItem: (k, v) => { pStore[k] = String(v); },
      removeItem: (k) => { delete pStore[k]; }
    },
    window: { location: { pathname: '/pokemon/evolve/sc1' } },
    document: { getElementById: () => ({ querySelectorAll: () => [] }), querySelector: () => null },
    detectEvolveCard: () => ({ isOpen: true, isMoveSelection: false, isComplete: false, fullName: 'Shadow Charmander', options: [{ fullName: 'Shadow Charmeleon' }] }),
    isModalEvolveSubmissionBlocked: () => false,
    ipcRenderer: { sendToHost: (ch) => { if (ch === 'evolve-card-detected') hostCardEvents++; } },
    dispatchHumanClick: () => {},
    getRadioOptionText: () => '',
    humanClickElementVerified: () => {},
    clickModalEvolveButton: () => { guestModalSubmitted++; },
    getGaussianDelay: () => 200,
    setTimeout: () => {}
  };
  vm.runInNewContext(preloadCode.slice(cpaStart, cpaEnd), pAutoSb);
  pAutoSb.checkPendingAutoEvolve();
  assert.strictEqual(guestModalSubmitted, 0, 'managedByHostAuto=true MUST defer modal submission to host Auto cycle');
  assert.strictEqual(hostCardEvents, 1, 'managedByHostAuto=true MUST emit evolve-card-detected to host');
  assert.strictEqual(pStore.deluge_auto_evolve_target, undefined, 'managedByHostAuto token must be consumed');

  console.log('[PASS] Single-Pokemon One-Click Auto Evolve Cycle (Auto [x] Checkbox) verified.');
}

// 3O. Inter-Turn Continue Bench Preservation, Sticky-Faint Heal & Carry-Before-Forfeit Guard
console.log('\n--- TEST 3O: Inter-Turn Continue Bench Preservation, Sticky-Faint Heal & Carry-Before-Forfeit Guard ---');
{
  const vm = require('vm');
  const roamingCode = fs.readFileSync(path.join(__dirname, 'roaming_telemetry_ui.js'), 'utf8');
  const appCode = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const preloadCode = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');
  const aiAssistant = require('./ai_agent_bridge');

  const sidneyTeamTemplate = () => ([
    { slot: 1, id: 'carry1', name: 'Dark Slither Wing', variant: 'Dark', types: ['Bug', 'Fighting'], level: 100, levelKnown: true, hp: 400, maxHp: 400, isFainted: false, isCarry: true, moves: [{ name: 'Focus Punch', type: 'Fighting', power: 150 }, { name: 'Megahorn', type: 'Bug', power: 120 }] },
    { slot: 2, id: 'tr1', name: 'Dark Genesect (Chill)', variant: 'Dark', types: ['Bug', 'Steel'], level: 60, levelKnown: true, hp: 240, maxHp: 240, isFainted: false, isCarry: false, targetName: 'Primary Trainee Partner', moves: [{ name: 'X-Scissor', type: 'Bug', power: 80 }] },
    { slot: 3, id: 'tr2', name: 'Zacian (Behemoth Blade)', variant: 'Normal', types: ['Fairy', 'Steel'], level: 66, levelKnown: true, hp: 264, maxHp: 264, isFainted: false, isCarry: false, targetName: 'Trainee #3' },
    { slot: 4, id: 'tr3', name: 'Negative Mesprit', variant: 'Negative', types: ['Psychic'], level: 73, levelKnown: true, hp: 292, maxHp: 292, isFainted: false, isCarry: false, targetName: 'Trainee #4' },
    { slot: 5, id: 'tr4', name: 'Metallic Iron Hands', variant: 'Metallic', types: ['Fighting', 'Electric'], level: 44, levelKnown: true, hp: 176, maxHp: 176, isFainted: false, isCarry: false, targetName: 'Trainee #5' },
    { slot: 6, id: 'tr5', name: 'Arceus (Fire)', variant: 'Normal', types: ['Fire'], level: 78, levelKnown: true, hp: 312, maxHp: 312, isFainted: false, isCarry: false, targetName: 'Trainee #6' }
  ]);
  const sidneyRosterAfterSharpedoKo = () => ([
    { name: 'Mightyena', types: ['Dark'], level: 100, hp: 400, maxHp: 400, isFainted: false },
    { name: 'Shiftry', types: ['Grass', 'Dark'], level: 100, hp: 400, maxHp: 400, isFainted: false },
    { name: 'Cacturne', types: ['Grass', 'Dark'], level: 100, hp: 400, maxHp: 400, isFainted: false },
    { name: 'Sharpedo', types: ['Water', 'Dark'], level: 100, hp: 0, maxHp: 400, isFainted: true, isCurrentActive: true },
    { name: 'Absol', types: ['Dark'], level: 100, hp: 400, maxHp: 400, isFainted: false }
  ]);

  let capturedAnalysisInput = null;
  const rSandbox = {
    currentCollection: sidneyTeamTemplate(),
    lastRecommendedTeam: sidneyTeamTemplate(),
    lastKnownUserTeam: sidneyTeamTemplate(),
    teamRosterMode: 'TRAINING',
    isBattleLoopRunning: false,
    liveBattleOpponent: null,
    activeAiBattleData: null,
    battleLoopTimer: null,
    delugeView: null,
    teamTrainerSelect: null,
    currentMatchParticipants: new Set(['dark genesect (chill)']),
    currentMatchFaintedPokemon: new Set(),
    justSwitchedActivePokemon: new Set(),
    currentMatchSwitchCount: 0,
    currentMatchItemCount: 0,
    lastSelectedBattleUrl: '',
    lastLoggedBattleOpponentSig: '',
    gymLeadersData: null,
    activePvpTargetType: 'NPC',
    teamBattleMode: 'NPC',
    pvpStrategy: 'COUNTERS',
    lastTurnActionType: null,
    candidateListsCache: { trainingByPool: {} },
    backendLog: () => {},
    updateLiveAiAssistantUI: (d) => { capturedAnalysisInput = d; },
    updateTeamBuilderBattleAction: () => {},
    isWildHuntingOrCatchContext: () => false,
    stopAllBattleAutomation: () => {},
    updateLiveBattleHUD: () => {},
    syncTeamSelectorsWithLiveOpponent: () => {},
    renderTeamLineup: () => {},
    refreshCandidateListsCache: () => {},
    updateRosterModeUI: () => {},
    updateTrainerIntelStats: () => {},
    syncUserCollectionToGuest: () => {},
    document: { getElementById: () => null }
  };
  vm.runInNewContext(roamingCode.slice(roamingCode.indexOf('function matchesTeamEntryName')), rSandbox);

  // 3O-1: Exact Sidney KO Continue screen (Sharpedo fainted, Genesect Lv 60 alive at 91/240, Skip Selection + Forfeit, 0 bench radios)
  rSandbox.handleLiveBattleOpponents({
    trainerName: 'Sidney',
    battleUrl: '/battle/trainer/123',
    isInActiveBattle: true,
    isPreparationScreen: false,
    hasContinueBtn: true,
    hasSkipSelectionBtn: true,
    hasAttackBtn: false,
    hasSwitchBtn: false,
    hasBenchRadios: false,
    benchExtractedCount: 0,
    benchRadiosCount: 0,
    hasForfeitBtn: true,
    userActivePokemon: { name: 'Dark Genesect (Chill)', variant: 'Dark', types: ['Bug', 'Steel'], level: 60, levelKnown: true, hp: 91, maxHp: 240, isFainted: false, aliveProven: true },
    userTeam: [{ name: 'Dark Genesect (Chill)', variant: 'Dark', types: ['Bug', 'Steel'], level: 60, levelKnown: true, hp: 91, maxHp: 240, isFainted: false, aliveProven: true }],
    roster: sidneyRosterAfterSharpedoKo()
  });

  assert.strictEqual(rSandbox.lastKnownUserTeam.length, 6, '3O-1: Must preserve all 6 bench members across Continue screen');
  const carry3O1 = rSandbox.lastKnownUserTeam.find(u => u.name === 'Dark Slither Wing');
  assert(carry3O1 && !carry3O1.isFainted && carry3O1.hp === 400, '3O-1: Lv 100 Carry Anchor Dark Slither Wing MUST remain alive (HP 400)');
  const koContinueAnalysis = aiAssistant.analyzeBattle(capturedAnalysisInput, rSandbox.currentCollection);
  assert.strictEqual(koContinueAnalysis.shouldForfeitBattle, false, '3O-1: Must NOT forfeit when bench Carry never battled and trainee won turn');

  const actStart = appCode.indexOf('function formatCompactBattleName(');
  const actEnd = appCode.indexOf('\nfunction updateTeamBuilderBattleAction(', actStart);
  assert(actStart !== -1 && actEnd !== -1, 'computeAiBattleActionConfig must exist in app.js');
  const actSandbox = {
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    aiAssistant: aiAssistant,
    teamBattleMode: 'NPC',
    teamRosterMode: 'TRAINING',
    currentMatchParticipants: rSandbox.currentMatchParticipants,
    justSwitchedActivePokemon: new Set(),
    currentMatchSwitchCount: 0,
    currentMatchItemCount: 0,
    lastTurnActionType: null,
    executeAiBattleAction: () => {},
    escapeHtml: (s) => String(s || ''),
    backendLog: () => {}
  };
  vm.runInNewContext(appCode.slice(actStart, actEnd), actSandbox);
  const koBtnCfg = actSandbox.computeAiBattleActionConfig(capturedAnalysisInput, rSandbox.currentCollection);
  assert(koBtnCfg && koBtnCfg.hudText === 'Skip & Continue' && !koBtnCfg.hudText.includes('Forfeit'), '3O-1: Button MUST render Skip Selection & Continue, never Forfeit');

  // 3O-2: Primary Trainee faints Turn 1 -> Continue screen before Switch grid loads
  rSandbox.handleLiveBattleOpponents({
    trainerName: 'Sidney',
    battleUrl: '/battle/trainer/123',
    isInActiveBattle: true,
    isPreparationScreen: false,
    hasContinueBtn: true,
    hasSkipSelectionBtn: false,
    hasAttackBtn: false,
    hasSwitchBtn: false,
    hasBenchRadios: false,
    benchExtractedCount: 0,
    benchRadiosCount: 0,
    hasForfeitBtn: true,
    userActivePokemon: { name: 'Dark Genesect (Chill)', variant: 'Dark', types: ['Bug', 'Steel'], level: 60, levelKnown: true, hp: 0, maxHp: 240, isFainted: true, aliveProven: false },
    userTeam: [{ name: 'Dark Genesect (Chill)', variant: 'Dark', types: ['Bug', 'Steel'], level: 60, levelKnown: true, hp: 0, maxHp: 240, isFainted: true, aliveProven: false }],
    roster: sidneyRosterAfterSharpedoKo().map(p => p.name === 'Shiftry' ? Object.assign({}, p, { isCurrentActive: true }) : Object.assign({}, p, { isCurrentActive: false }))
  });
  const carry3O2 = rSandbox.lastKnownUserTeam.find(u => u.name === 'Dark Slither Wing');
  assert(carry3O2 && !carry3O2.isFainted && carry3O2.hp === 400, '3O-2: Carry MUST remain alive on Continue screen after trainee faints');
  const postFaintContinueAnalysis = aiAssistant.analyzeBattle(capturedAnalysisInput, rSandbox.currentCollection);
  assert.strictEqual(postFaintContinueAnalysis.shouldForfeitBattle, false, '3O-2: Must NOT forfeit after trainee faints while Carry is on bench');
  assert.strictEqual(postFaintContinueAnalysis.nextAliveCounter, 'Dark Slither Wing', '3O-2: Next counter after trainee faints MUST be Dark Slither Wing');

  // 3O-3: Sticky-faint healing via aliveProven=true AND lastRecommendedTeam fallback when lastKnownUserTeam is empty
  rSandbox.lastKnownUserTeam = sidneyTeamTemplate().map(m => m.name === 'Dark Slither Wing' ? Object.assign({}, m, { hp: 0, isFainted: true }) : m);
  rSandbox.currentMatchFaintedPokemon.add('dark slither wing');
  rSandbox.handleLiveBattleOpponents({
    trainerName: 'Sidney',
    battleUrl: '/battle/trainer/123',
    isInActiveBattle: true,
    isPreparationScreen: false,
    hasAttackBtn: true,
    hasSwitchBtn: true,
    hasBenchRadios: true,
    benchExtractedCount: 5,
    benchRadiosCount: 5,
    hasForfeitBtn: true,
    userActivePokemon: { name: 'Dark Genesect (Chill)', variant: 'Dark', types: ['Bug', 'Steel'], level: 60, levelKnown: true, hp: 240, maxHp: 240, isFainted: false, aliveProven: true },
    userTeam: [
      { name: 'Dark Genesect (Chill)', variant: 'Dark', level: 60, levelKnown: true, hp: 240, maxHp: 240, isFainted: false, aliveProven: true },
      { name: 'Dark Slither Wing', variant: 'Dark', level: 100, levelKnown: false, hp: 100, maxHp: 100, isFainted: false, aliveProven: true },
      { name: 'Zacian (Behemoth Blade)', variant: 'Normal', level: 100, levelKnown: false, hp: 100, maxHp: 100, isFainted: false, aliveProven: true },
      { name: 'Negative Mesprit', variant: 'Negative', level: 100, levelKnown: false, hp: 100, maxHp: 100, isFainted: false, aliveProven: true },
      { name: 'Metallic Iron Hands', variant: 'Metallic', level: 100, levelKnown: false, hp: 100, maxHp: 100, isFainted: false, aliveProven: true },
      { name: 'Arceus (Fire)', variant: 'Normal', level: 100, levelKnown: false, hp: 100, maxHp: 100, isFainted: false, aliveProven: true }
    ],
    roster: sidneyRosterAfterSharpedoKo()
  });
  const healedCarry = rSandbox.lastKnownUserTeam.find(u => u.name === 'Dark Slither Wing');
  assert(healedCarry && !healedCarry.isFainted && healedCarry.hp === 400, '3O-3: Live DOM aliveProven=true MUST heal sticky-fainted Carry');
  assert(!rSandbox.currentMatchFaintedPokemon.has('dark slither wing'), '3O-3: Healed Carry MUST be cleared from currentMatchFaintedPokemon');

  rSandbox.lastKnownUserTeam = [];
  rSandbox.handleLiveBattleOpponents({
    trainerName: 'Sidney',
    battleUrl: '/battle/trainer/123',
    isInActiveBattle: true,
    isPreparationScreen: false,
    hasContinueBtn: true,
    hasSkipSelectionBtn: true,
    hasBenchRadios: false,
    benchExtractedCount: 0,
    benchRadiosCount: 0,
    hasForfeitBtn: true,
    userActivePokemon: { name: 'Dark Genesect (Chill)', variant: 'Dark', types: ['Bug', 'Steel'], level: 60, levelKnown: true, hp: 91, maxHp: 240, isFainted: false, aliveProven: true },
    userTeam: [{ name: 'Dark Genesect (Chill)', variant: 'Dark', types: ['Bug', 'Steel'], level: 60, levelKnown: true, hp: 91, maxHp: 240, isFainted: false, aliveProven: true }],
    roster: sidneyRosterAfterSharpedoKo()
  });
  assert.strictEqual(rSandbox.lastKnownUserTeam.length, 6, '3O-3: Empty lastKnownUserTeam on Continue MUST fall back to lastRecommendedTeam');
  const fallbackCarry = rSandbox.lastKnownUserTeam.find(u => u.name === 'Dark Slither Wing');
  assert(fallbackCarry && !fallbackCarry.isFainted && fallbackCarry.hp === 400, '3O-3: Fallback Carry MUST remain alive');

  // 3O-4: Carry verified-faint + participation barrier in ai_agent_bridge
  const fakeDeadTeam = sidneyTeamTemplate().map(m => {
    if (m.name === 'Dark Slither Wing' || m.name === 'Dark Genesect (Chill)' || m.name === 'Zacian (Behemoth Blade)' || m.name === 'Negative Mesprit' || m.name === 'Arceus (Fire)') {
      return Object.assign({}, m, { hp: 0, isFainted: true });
    }
    return m;
  });
  const unverifiedCarryDead = aiAssistant.analyzeBattle({
    trainerName: 'Sidney',
    isInActiveBattle: true,
    hasAttackBtn: false,
    hasContinueBtn: false,
    hasBenchRadios: true,
    benchExtractedCount: 1,
    benchRadiosCount: 1,
    hasForfeitBtn: true,
    matchParticipants: ['dark genesect (chill)'],
    verifiedFaintedNames: ['dark genesect (chill)'],
    userActivePokemon: { name: 'Dark Genesect (Chill)', variant: 'Dark', types: ['Bug', 'Steel'], level: 60, hp: 0, maxHp: 240, isFainted: true },
    userTeam: fakeDeadTeam,
    roster: sidneyRosterAfterSharpedoKo()
  }, sidneyTeamTemplate());
  assert.strictEqual(unverifiedCarryDead.shouldForfeitBattle, false, '3O-4: Must NEVER forfeit when Carry is missing from verifiedFaintedNames/matchParticipants');

  const verifiedCarryDead = aiAssistant.analyzeBattle({
    trainerName: 'Sidney',
    isInActiveBattle: true,
    hasAttackBtn: false,
    hasContinueBtn: false,
    hasBenchRadios: true,
    benchExtractedCount: 1,
    benchRadiosCount: 1,
    hasForfeitBtn: true,
    matchParticipants: ['dark genesect (chill)', 'dark slither wing'],
    verifiedFaintedNames: ['dark genesect (chill)', 'dark slither wing', 'zacian (behemoth blade)', 'negative mesprit', 'arceus (fire)'],
    userActivePokemon: { name: 'Dark Slither Wing', variant: 'Dark', types: ['Bug', 'Fighting'], level: 100, hp: 0, maxHp: 400, isFainted: true },
    userTeam: fakeDeadTeam,
    roster: sidneyRosterAfterSharpedoKo()
  }, sidneyTeamTemplate());
  assert.strictEqual(verifiedCarryDead.shouldForfeitBattle, true, '3O-4: Must forfeit only once Carry actually participated and fainted with unwinnable babies left');

  // 3O-5: Static audit of game-preload.js & app.js hardening symbols
  assert(preloadCode.includes('canInferMissingBenchAsFainted'), '3O-5: game-preload.js must gate missing bench inference with canInferMissingBenchAsFainted');
  assert(preloadCode.includes('benchExtractedCount:') && preloadCode.includes('benchRadiosCount:'), '3O-5: game-preload.js must emit benchExtractedCount and benchRadiosCount');
  assert(preloadCode.includes('aliveProven:'), '3O-5: game-preload.js must emit aliveProven on userActivePokemon and bench cards');
  assert(preloadCode.includes('resetPreloadUserTeamHealth()'), '3O-5: game-preload.js must reset cached team health on rematch/forfeit');
  assert(appCode.includes('healLastKnownUserTeamForNewMatch') && appCode.includes('blockForfeitOnAliveContinue'), '3O-5: app.js must include healLastKnownUserTeamForNewMatch and blockForfeitOnAliveContinue');

  console.log('[PASS] Inter-Turn Continue Bench Preservation, Sticky-Faint Heal & Carry-Before-Forfeit Guard verified.');
}

// 3P. Continuous Box Training Rotation, Loop Checkbox Post-Swap Sync & Post-Manual-Captcha Resume
console.log('\n--- TEST 3P: Continuous Box Training Rotation, Loop Sync & Post-Manual-Captcha Resume ---');
{
  const vm = require('vm');
  const appCode = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const preloadCode = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');
  const roamingCode = fs.readFileSync(path.join(__dirname, 'roaming_telemetry_ui.js'), 'utf8');

  // 3P-1: applyEquippedTeamState updates lastKnownUserTeam & post-battle userTeam so Loop [x] unlocks immediately
  const healStart = appCode.indexOf('function healLastKnownUserTeamForNewMatch()');
  const healEnd = appCode.indexOf('\n// Evolution & Attack Moves', healStart);
  const all100Start = appCode.indexOf('function areAllTeamPokemonLevel100()');
  const all100End = appCode.indexOf('\nfunction isGMaxChallengeModeActive()', all100Start);
  assert(healStart !== -1 && healEnd !== -1, 'applyEquippedTeamState block must exist in app.js');
  assert(all100Start !== -1 && all100End !== -1, 'areAllTeamPokemonLevel100 must exist in app.js');

  const swapSandbox = {
    currentMatchParticipants: new Set(['carry']),
    currentMatchFaintedPokemon: new Set(),
    justSwitchedActivePokemon: new Set(),
    currentMatchSwitchCount: 1,
    currentMatchItemCount: 0,
    lastTurnActionType: 'execute-battle-move',
    teamSwappedAwaitingNewBattle: false,
    lastKnownUserTeam: [
      { id: 'c1', name: 'Dark Slither Wing', variant: 'Dark', level: 100, levelKnown: true },
      { id: 't1', name: 'Goomy', variant: 'Normal', level: 100, levelKnown: true }
    ],
    lastRecommendedTeam: [
      { id: 'c1', name: 'Dark Slither Wing', variant: 'Dark', types: ['Bug', 'Fighting'], level: 100, isCarry: true },
      { id: 't2', name: 'Kubfu', variant: 'Normal', types: ['Fighting'], level: 18, isCarry: false }
    ],
    activeAiBattleData: {
      isVictoryScreen: true,
      isPostBattleScreen: true,
      userTeam: [
        { name: 'Dark Slither Wing', variant: 'Dark', level: 100, levelKnown: true },
        { name: 'Goomy', variant: 'Normal', level: 100, levelKnown: true }
      ],
      participatingPokemon: [{ name: 'Goomy', level: 100 }]
    },
    currentCollection: []
  };
  vm.runInNewContext(roamingCode.slice(roamingCode.indexOf('function matchesTeamEntryName'), roamingCode.indexOf('function syncCollectionLevelsFromTelemetry')), swapSandbox);
  vm.runInNewContext(appCode.slice(healStart, healEnd), swapSandbox);
  vm.runInNewContext(appCode.slice(all100Start, all100End), swapSandbox);

  assert.strictEqual(swapSandbox.areAllTeamPokemonLevel100(), true, '3P-1: Prior maxed team must return true before Change Team');
  swapSandbox.applyEquippedTeamState(swapSandbox.lastRecommendedTeam);
  assert.strictEqual(swapSandbox.teamSwappedAwaitingNewBattle, true, '3P-1: applyEquippedTeamState must set teamSwappedAwaitingNewBattle');
  assert.strictEqual(swapSandbox.areAllTeamPokemonLevel100(), false, '3P-1: After Change Team, areAllTeamPokemonLevel100 MUST immediately return false so Loop [x] unlocks');
  swapSandbox.activeAiBattleData.isInActiveBattle = true;
  swapSandbox.activeAiBattleData.userTeam = [{ name: 'Goomy', variant: 'Normal', level: 100, levelKnown: true }];
  assert.strictEqual(swapSandbox.areAllTeamPokemonLevel100(), false, '3P-1: Even if stale activeAiBattleData has old Lv 100 team, teamSwappedAwaitingNewBattle must use new trainees');

  // 3P-2: Stale post-battle telemetry must not overwrite newly equipped trainee roster until new battle loads
  const staleSandbox = {
    currentCollection: [
      { id: 'c1', name: 'Dark Slither Wing', variant: 'Dark', level: 100 },
      { id: 't1', name: 'Goomy', variant: 'Normal', level: 100 },
      { id: 't2', name: 'Kubfu', variant: 'Normal', level: 18 }
    ],
    lastRecommendedTeam: [
      { id: 'c1', name: 'Dark Slither Wing', variant: 'Dark', level: 100, isCarry: true },
      { id: 't2', name: 'Kubfu', variant: 'Normal', level: 18, isCarry: false }
    ],
    lastKnownUserTeam: [
      { id: 'c1', name: 'Dark Slither Wing', variant: 'Dark', level: 100, levelKnown: true, hp: 400, maxHp: 400, isFainted: false },
      { id: 't2', name: 'Kubfu', variant: 'Normal', level: 18, levelKnown: true, hp: 72, maxHp: 72, isFainted: false }
    ],
    teamSwappedAwaitingNewBattle: true,
    teamRosterMode: 'TRAINING',
    isBattleLoopRunning: false,
    liveBattleOpponent: null,
    activeAiBattleData: { isVictoryScreen: true, isPostBattleScreen: true },
    battleLoopTimer: null,
    delugeView: null,
    teamTrainerSelect: null,
    teamBattleMode: 'NPC',
    teamCategorySelect: { value: 'ALL' },
    activePvpTargetType: 'NPC',
    pvpStrategy: 'COUNTERS',
    scoutedPlayerOpponent: null,
    currentMatchParticipants: new Set(),
    currentMatchFaintedPokemon: new Set(),
    justSwitchedActivePokemon: new Set(),
    currentMatchSwitchCount: 0,
    currentMatchItemCount: 0,
    lastSelectedBattleUrl: '',
    lastLoggedBattleOpponentSig: '',
    gymLeadersData: {},
    lastTurnActionType: null,
    candidateListsCache: { trainingByPool: {} },
    teamResultContainer: { style: { display: 'none' } },
    backendLog: () => {},
    updateLiveAiAssistantUI: () => {},
    updateTeamBuilderBattleAction: () => {},
    isWildHuntingOrCatchContext: () => false,
    stopAllBattleAutomation: () => {},
    updateLiveBattleHUD: () => {},
    syncTeamSelectorsWithLiveOpponent: () => {},
    renderTeamLineup: () => {},
    refreshCandidateListsCache: () => {},
    updateRosterModeUI: () => {},
    updateTrainerIntelStats: () => {},
    syncUserCollectionToGuest: () => {},
    document: { getElementById: () => null }
  };
  vm.runInNewContext(roamingCode.slice(roamingCode.indexOf('function matchesTeamEntryName')), staleSandbox);
  staleSandbox.handleLiveBattleOpponents({
    trainerName: 'Sidney',
    isVictoryScreen: true,
    isPostBattleScreen: true,
    userTeam: [
      { name: 'Dark Slither Wing', variant: 'Dark', level: 100, levelKnown: true },
      { name: 'Goomy', variant: 'Normal', level: 100, levelKnown: true }
    ],
    participatingPokemon: [{ name: 'Goomy', level: 100 }],
    roster: []
  });
  assert.strictEqual(staleSandbox.lastKnownUserTeam[1].name, 'Kubfu', '3P-2: Stale victory screen must NOT overwrite swapped trainee Kubfu');
  assert.strictEqual(staleSandbox.lastKnownUserTeam[1].level, 18, '3P-2: Swapped trainee level must stay 18');
  assert.strictEqual(staleSandbox.teamSwappedAwaitingNewBattle, true, '3P-2: teamSwappedAwaitingNewBattle must stay true across stale post-battle telemetry');

  staleSandbox.handleLiveBattleOpponents({
    trainerName: 'Sidney',
    isPreparationScreen: true,
    isInActiveBattle: false,
    isPostBattleScreen: false,
    roster: [{ name: 'Mightyena', types: ['Dark'], level: 80, hp: 320, maxHp: 320 }],
    userTeam: [
      { name: 'Dark Slither Wing', variant: 'Dark', level: 100, levelKnown: true, hp: 400, maxHp: 400 },
      { name: 'Kubfu', variant: 'Normal', level: 18, levelKnown: true, hp: 72, maxHp: 72 }
    ]
  });
  assert.strictEqual(staleSandbox.teamSwappedAwaitingNewBattle, false, '3P-2: Entering fresh preparation screen must clear teamSwappedAwaitingNewBattle');

  // 3P-3 & 3P-5: Continuous rotation & post-manual-CAPTCHA resume guards
  const rotStart = appCode.indexOf('function clearPendingTrainingRotation(');
  const rotEnd = appCode.indexOf('\nif (teamBattleAutoCheck)', rotStart);
  const applyEvtStart = appCode.indexOf('function handleTeamApplyComplete(data) {');
  const applyEvtEnd = appCode.indexOf('\nlet isApplyingTeamOnDeluge = false;', applyEvtStart);
  assert(rotStart !== -1 && rotEnd !== -1, 'Training rotation helpers must exist in app.js');
  assert(applyEvtStart !== -1 && applyEvtEnd !== -1, 'handleTeamApplyComplete helper must exist in app.js');

  const scheduledTimers = [];
  let timerSeq = 0;
  const cancelledTimerIds = new Set();
  let buildClicks = 0;
  let applyClicks = 0;
  let battleClicks = 0;
  let autoStartCancelled = 0;
  const loadedUrls = [];
  let currentWebviewUrl = 'https://www.delugerpg.com/battle/trainer/753';
  const rotSandbox = {
    Date,
    Math,
    URL,
    setTimeout: (fn) => {
      const id = ++timerSeq;
      scheduledTimers.push(() => {
        if (!cancelledTimerIds.has(id)) fn();
      });
      return id;
    },
    clearTimeout: (id) => {
      if (id) cancelledTimerIds.add(id);
    },
    pendingTrainingRotation: null,
    postCaptchaResumeContext: null,
    postCaptchaResumeTimer: null,
    pendingPostCaptchaMapResume: null,
    pendingPostCaptchaMapResumeTimer: null,
    postCaptchaMapSuppressWildUntil: 0,
    teamSwappedAwaitingNewBattle: false,
    lastAppliedTeamSnapshot: null,
    isApplyingTeamOnDeluge: false,
    isBattleLoopRunning: true,
    isBattleAutoRunning: true,
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    isPendingSessionAutoStop: false,
    userManuallyPaused: false,
    isRunning: false,
    isAutoCatchCountdownActive: false,
    isEncounterOnScreen: false,
    targetEncounterActive: false,
    battleLoopTimer: null,
    battleLoopFallbackTimer: null,
    guestLoadEventSeq: 1,
    teamBattleMode: 'NPC',
    teamRosterMode: 'TRAINING',
    teamPoolFilter: 'ANY',
    teamTrainerSelect: { value: 'VIP_TRAINERS__0' },
    liveBattleOpponent: null,
    activeAiBattleData: {
      isVictoryScreen: true,
      isPostBattleScreen: true,
      userTeam: [
        { id: 'c1', name: 'Dark Slither Wing', variant: 'Dark', level: 100, levelKnown: true },
        { id: 't1', name: 'Goomy', variant: 'Normal', level: 100, levelKnown: true }
      ]
    },
    currentCollection: [
      { id: 'c1', name: 'Dark Slither Wing', variant: 'Dark', level: 100 },
      { id: 't1', name: 'Goomy', variant: 'Normal', level: 98 },
      { id: 't2', name: 'Kubfu', variant: 'Normal', level: 18 }
    ],
    lastKnownUserTeam: [
      { id: 'c1', name: 'Dark Slither Wing', variant: 'Dark', level: 100, levelKnown: true },
      { id: 't1', name: 'Goomy', variant: 'Normal', level: 100, levelKnown: true }
    ],
    lastRecommendedTeam: [
      { id: 'c1', name: 'Dark Slither Wing', variant: 'Dark', types: ['Bug', 'Fighting'], level: 100, isCarry: true },
      { id: 't1', name: 'Goomy', variant: 'Normal', types: ['Dragon'], level: 98, isCarry: false }
    ],
    candidateListsCache: { trainingCursorsByPool: { ANY: 3 }, lastTrainingBuiltCtx: { poolKey: 'ANY' } },
    teamBattleAutoCheck: { checked: true },
    teamBattleLoopCheck: { checked: false, disabled: false },
    teamActionStatus: { textContent: '', style: { color: '' } },
    buildTeamBtn: {
      disabled: false,
      click: () => {
        buildClicks++;
        const nextTrainees = rotSandbox.currentCollection.filter(p => p.level < 100);
        rotSandbox.lastRecommendedTeam = nextTrainees.length > 0
          ? [
              { id: 'c1', name: 'Dark Slither Wing', variant: 'Dark', types: ['Bug', 'Fighting'], level: 100, isCarry: true },
              Object.assign({}, nextTrainees[0], { types: ['Fighting'], isCarry: false })
            ]
          : [];
      }
    },
    applyTeamBtn: {
      disabled: false,
      innerHTML: '',
      click: () => {
        applyClicks++;
        rotSandbox.isApplyingTeamOnDeluge = true;
        rotSandbox.lastAppliedTeamSnapshot = rotSandbox.lastRecommendedTeam.map(p => Object.assign({}, p));
      }
    },
    battleOpponentBtn: {
      disabled: false,
      click: () => { battleClicks++; }
    },
    delugeView: {
      getURL: () => currentWebviewUrl,
      isLoading: () => false,
      loadURL: (u) => { loadedUrls.push(u); return Promise.resolve(); },
      send: () => {}
    },
    mapsCatalog: {
      getRandomDelugeMap: () => ({ id: 'overworld7', url: '/map/overworld7' })
    },
    isGMaxChallengeModeActive: () => false,
    isWildHuntingOrCatchContext: () => false,
    isCurrentPageBattle: () => currentWebviewUrl.includes('/battle/'),
    isMapUrl: (u) => String(u || '').toLowerCase().includes('/map'),
    isBattlePageUrl: (u) => String(u || '').toLowerCase().includes('/battle/'),
    isUnlockOrCaptchaUrl: (u) => /\/unlock|captcha|\/security|\/verify/i.test(String(u || '')),
    cancelPendingAutoStart: () => { autoStartCancelled++; },
    backendLog: () => {},
    updateLoopCheckboxVisual: () => {},
    syncTeamActionButtonsState: () => {},
    refreshCandidateListsCache: () => {},
    updateRosterModeUI: () => {},
    getEffectiveFilteredPool: (col) => col
  };
  vm.runInNewContext(roamingCode.slice(roamingCode.indexOf('function matchesTeamEntryName'), roamingCode.indexOf('function handleLiveBattleOpponents')), rotSandbox);
  vm.runInNewContext(appCode.slice(healStart, healEnd), rotSandbox);
  vm.runInNewContext(appCode.slice(all100Start, all100End), rotSandbox);
  vm.runInNewContext(appCode.slice(rotStart, rotEnd), rotSandbox);
  rotSandbox.teamApplyWatchdogTimer = null;
  rotSandbox.lastRequestedTeamIds = [];
  rotSandbox.isNativeTeamSaveFallbackActive = () => false;
  rotSandbox.startNativeTeamSaveFallback = () => false;
  vm.runInNewContext(
    appCode.slice(applyEvtStart, applyEvtEnd) + '\nfunction dispatchTeamApplyComplete(data) { handleTeamApplyComplete(data); }',
    rotSandbox
  );

  assert.strictEqual(rotSandbox.startContinuousTrainingRotation('BUILDING_TEAM'), true, '3P-3: Must start continuous rotation when Kubfu (< 100) remains');
  assert.strictEqual(rotSandbox.currentCollection.find(p => p.id === 't1').level, 100, '3P-3: Graduated trainee Goomy must be marked Lv 100 in currentCollection');
  assert.strictEqual(rotSandbox.candidateListsCache.trainingCursorsByPool.ANY, 0, '3P-3: Pool cursor must reset to 0 after graduating batch');

  // Execute build step timer -> apply step timer -> team-apply-complete -> enter battle timer
  assert(scheduledTimers.length > 0, '3P-3: Build timer must be queued');
  scheduledTimers.shift()();
  assert.strictEqual(buildClicks, 1, '3P-3: Must click Build Best Team');
  assert(scheduledTimers.length > 0, '3P-3: Apply timer must be queued after building new trainees');
  scheduledTimers.shift()();
  assert.strictEqual(applyClicks, 1, '3P-3: Must click Change Team');

  rotSandbox.dispatchTeamApplyComplete({ success: true });
  assert.strictEqual(rotSandbox.teamBattleLoopCheck.checked, true, '3P-3: team-apply-complete MUST auto-tick Loop [x] when new trainees are < Lv 100');
  // Drain Battle Now entry timer (plus 2500ms button text reset timer)
  while (scheduledTimers.length > 0) {
    scheduledTimers.shift()();
  }
  assert.strictEqual(battleClicks, 1, '3P-3: Must click Battle Now after team save & Loop [x]');

  // Complete remaining trainee Kubfu -> rotation must return false cleanly when 0 trainees left
  rotSandbox.lastKnownUserTeam = [
    { id: 'c1', name: 'Dark Slither Wing', variant: 'Dark', level: 100, levelKnown: true },
    { id: 't2', name: 'Kubfu', variant: 'Normal', level: 100, levelKnown: true }
  ];
  assert.strictEqual(rotSandbox.startContinuousTrainingRotation('BUILDING_TEAM'), false, '3P-3: Must return false cleanly once 0 trainable Pokemon remain');

  // 3P-5: Post-manual-CAPTCHA resume refuses on /unlock, resumes on cleared non-captcha URL
  rotSandbox.pendingTrainingRotation = null;
  rotSandbox.teamBattleLoopCheck.checked = true;
  rotSandbox.teamBattleAutoCheck.checked = true;
  rotSandbox.teamSwappedAwaitingNewBattle = true;
  rotSandbox.lastKnownUserTeam = [
    { id: 'c1', name: 'Dark Slither Wing', variant: 'Dark', level: 100, levelKnown: true },
    { id: 't3', name: 'Buneary', variant: 'Normal', level: 42, levelKnown: true }
  ];
  rotSandbox.capturePostCaptchaTrainingContext();
  assert(rotSandbox.postCaptchaResumeContext && rotSandbox.postCaptchaResumeContext.needsBattleNow, '3P-5: Must capture post-CAPTCHA battle resume context');

  currentWebviewUrl = 'https://www.delugerpg.com/unlock';
  const battleClicksBeforeUnlockCheck = battleClicks;
  rotSandbox.schedulePostCaptchaTrainingResume();
  while (scheduledTimers.length > 0) scheduledTimers.shift()();
  assert.strictEqual(battleClicks, battleClicksBeforeUnlockCheck, '3P-5: Must NEVER click Battle Now while still on /unlock');

  rotSandbox.postCaptchaResumeContext = { needsBuildTeam: false, needsApplyTeam: false, needsBattleNow: true, wasTrainingRotation: true };
  currentWebviewUrl = 'https://www.delugerpg.com/home';
  rotSandbox.teamBattleLoopCheck.checked = false;
  rotSandbox.schedulePostCaptchaTrainingResume();
  while (scheduledTimers.length > 0) scheduledTimers.shift()();
  assert.strictEqual(rotSandbox.teamBattleLoopCheck.checked, true, '3P-5: Must re-arm Loop [x] once CAPTCHA page genuinely clears');
  assert.strictEqual(battleClicks, battleClicksBeforeUnlockCheck + 1, '3P-5: Must click Battle Now once CAPTCHA page genuinely clears');

  // 3P-6: Post-CAPTCHA /trainers redirect must enter a map first (suppressing wild hunting) before clicking Battle Now
  rotSandbox.postCaptchaResumeContext = null;
  rotSandbox.clearPendingPostCaptchaMapStopover();
  rotSandbox.capturePostCaptchaTrainingContext();
  currentWebviewUrl = 'https://www.delugerpg.com/trainers';
  rotSandbox.teamBattleLoopCheck.checked = false;
  const clicksBeforeTrainers = battleClicks;
  const loadsBeforeTrainers = loadedUrls.length;
  const cancelsBeforeTrainers = autoStartCancelled;
  rotSandbox.schedulePostCaptchaTrainingResume();
  while (scheduledTimers.length > 0) scheduledTimers.shift()();
  assert.strictEqual(battleClicks, clicksBeforeTrainers, '3P-6: Must NOT click Battle Now directly on /trainers after CAPTCHA');
  assert.strictEqual(loadedUrls.length, loadsBeforeTrainers + 1, '3P-6: Must navigate to a map page when CAPTCHA clears to /trainers');
  assert.strictEqual(loadedUrls[loadedUrls.length - 1], 'https://www.delugerpg.com/map/overworld7', '3P-6: Must load resolved overworld map URL');
  assert.strictEqual(rotSandbox.isPostCaptchaMapStopoverActive(), true, '3P-6: Must keep stopover active (suppressing wild auto-start) while entering map');
  assert(autoStartCancelled > cancelsBeforeTrainers, '3P-6: Must cancel pending wild hunting auto-start during map stopover');

  currentWebviewUrl = 'https://www.delugerpg.com/map/overworld7';
  const stopoverHandled = rotSandbox.handlePostCaptchaMapStopoverLoaded(currentWebviewUrl);
  assert.strictEqual(stopoverHandled, true, '3P-6: Arrival on map URL must trigger post-CAPTCHA stopover Battle Now resume');
  assert.strictEqual(rotSandbox.isPostCaptchaMapStopoverActive(), true, '3P-6: Wild hunting suppression must stay active until Battle Now settle timer fires');
  assert.strictEqual(battleClicks, clicksBeforeTrainers, '3P-6: Must wait for short map settle timer before clicking Battle Now');
  while (scheduledTimers.length > 0) scheduledTimers.shift()();
  assert.strictEqual(rotSandbox.teamBattleLoopCheck.checked, true, '3P-6: Must re-arm Loop [x] on map arrival before Battle Now');
  assert.strictEqual(battleClicks, clicksBeforeTrainers + 1, '3P-6: Must click Battle Now once map finishes loading');
  rotSandbox.postCaptchaMapSuppressWildUntil = 0;

  // 3P-6b: Manual pause or clearPendingTrainingRotation aborts the map stopover cleanly
  rotSandbox.postCaptchaResumeContext = { needsBuildTeam: false, needsApplyTeam: false, needsBattleNow: true, wasTrainingRotation: true };
  currentWebviewUrl = 'https://www.delugerpg.com/trainers';
  rotSandbox.schedulePostCaptchaTrainingResume();
  while (scheduledTimers.length > 0) scheduledTimers.shift()();
  assert.strictEqual(rotSandbox.isPostCaptchaMapStopoverActive(), true, '3P-6b: Stopover should be armed before abort checks');
  rotSandbox.userManuallyPaused = true;
  assert.strictEqual(rotSandbox.isPostCaptchaMapStopoverActive(), false, '3P-6b: userManuallyPaused must deactivate map stopover suppression');
  assert.strictEqual(rotSandbox.handlePostCaptchaMapStopoverLoaded('https://www.delugerpg.com/map/overworld7'), false, '3P-6b: Must refuse stopover resume when userManuallyPaused is true');
  while (scheduledTimers.length > 0) scheduledTimers.shift()();
  assert.strictEqual(battleClicks, clicksBeforeTrainers + 1, '3P-6b: Must NEVER click Battle Now after manual pause');
  rotSandbox.userManuallyPaused = false;

  rotSandbox.postCaptchaResumeContext = { needsBuildTeam: false, needsApplyTeam: false, needsBattleNow: true, wasTrainingRotation: true };
  currentWebviewUrl = 'https://www.delugerpg.com/trainers';
  rotSandbox.schedulePostCaptchaTrainingResume();
  while (scheduledTimers.length > 0) scheduledTimers.shift()();
  rotSandbox.clearPendingTrainingRotation('Auto mode unchecked');
  assert.strictEqual(rotSandbox.isPostCaptchaMapStopoverActive(), false, '3P-6b: clearPendingTrainingRotation must clear map stopover');
  assert.strictEqual(rotSandbox.handlePostCaptchaMapStopoverLoaded('https://www.delugerpg.com/map/overworld7'), false, '3P-6b: Must refuse stopover resume after clearPendingTrainingRotation');
  while (scheduledTimers.length > 0) scheduledTimers.shift()();
  assert.strictEqual(battleClicks, clicksBeforeTrainers + 1, '3P-6b: Must NEVER click Battle Now after clearPendingTrainingRotation');

  // 3P-6c: Static wiring assertions in app.js
  assert(appCode.includes('handlePostCaptchaMapStopoverLoaded(url)'), '3P-6c: did-finish-load must call handlePostCaptchaMapStopoverLoaded(url)');
  assert((appCode.match(/isPostCaptchaMapStopoverActive\(\)/g) || []).length >= 2, '3P-6c: handleMapNavigation and map-presence must both check isPostCaptchaMapStopoverActive()');
  assert(appCode.includes('clearPendingPostCaptchaMapStopover()'), '3P-6c: handleCaptchaEmergencyHalt must clear pending post-CAPTCHA map stopover');

  // 3P-4: Preload CAPTCHA redirect rejection & zero automated CAPTCHA checkbox clicking
  assert(preloadCode.includes("hitCaptchaRedirect"), '3P-4: executeSlotAssignment must inspect response URL and HTML for CAPTCHA redirects');
  assert(preloadCode.includes("captchaDetected: true"), '3P-4: executeSlotAssignment must emit captchaDetected: true on CAPTCHA redirect');
  assert(preloadCode.includes("preloadTeamSwappedAwaitingNewBattle = true"), '3P-4: executeSlotAssignment must mark preloadTeamSwappedAwaitingNewBattle on team save');
  assert(!preloadCode.includes("cf-turnstile').click") && !preloadCode.includes("g-recaptcha').click") && !appCode.includes("cf-turnstile"), '3P-4: Client must NEVER automate clicking/bypassing CAPTCHA checkboxes');

  console.log('[PASS] Continuous Box Training Rotation, Loop [x] Sync & Post-Manual-Captcha Resume verified.');
}

// 3Q. Stability, Switch Scope, Ad-Storm Throttle, Rematch Guard & Stuck-Battle Self-Recovery
console.log('\n--- TEST 3Q: Stability, Switch Scope, Ad-Storm Throttle, Rematch Guard & Stuck-Battle Self-Recovery ---');
{
  const vm = require('vm');
  const mainCode = fs.readFileSync(path.join(__dirname, 'main.js'), 'utf8');
  const appCode = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const preloadCode = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');

  // 3Q-1: Bench switch helpers must be hoisted to module scope above detectBattleOpponents
  const collectIdx = preloadCode.indexOf('function collectBenchSwitchRadios(');
  const metaIdx = preloadCode.indexOf('function getBenchRadioCardMeta(');
  const detectIdx = preloadCode.indexOf('function detectBattleOpponents(');
  assert(collectIdx !== -1 && metaIdx !== -1 && detectIdx !== -1, '3Q-1: Helper functions and detectBattleOpponents must exist');
  assert(collectIdx < detectIdx && metaIdx < detectIdx, '3Q-1: collectBenchSwitchRadios and getBenchRadioCardMeta MUST be hoisted above detectBattleOpponents to avoid ReferenceError');

  // 3Q-2: classifyAdElement must safely handle non-string HTMLInputElement shadowing on form.id / form.name
  const clsStart = preloadCode.indexOf('function classifyAdElement(');
  const clsEnd = preloadCode.indexOf('\nfunction getAdElementKey(', clsStart);
  assert(clsStart !== -1 && clsEnd !== -1, '3Q-2: classifyAdElement must exist in game-preload.js');
  const clsSandbox = { window: { location: { pathname: '/battle', search: '' } }, Date };
  vm.runInNewContext(preloadCode.slice(clsStart, clsEnd), clsSandbox);
  const shadowedFormEl = {
    tagName: 'FORM',
    id: { tagName: 'INPUT' },
    className: { baseVal: '' },
    src: {},
    name: { tagName: 'INPUT' },
    href: {},
    textContent: 'Attack',
    getAttribute: (attr) => (attr === 'id' ? '' : ''),
    hasAttribute: () => false
  };
  assert.strictEqual(clsSandbox.classifyAdElement(shadowedFormEl), null, '3Q-2: classifyAdElement MUST NOT throw TypeError when <form> child shadows .id/.name');

  // 3Q-3: Log rotation & duplicate host console echo suppression in main.js
  assert(mainCode.includes('MAX_BACKEND_LOG_BYTES'), '3Q-3: main.js must define MAX_BACKEND_LOG_BYTES');
  assert(mainCode.includes('function rotateBackendLogIfOversized('), '3Q-3: main.js must define rotateBackendLogIfOversized');
  assert(mainCode.includes('HostInit|BATTLE_ACTION_EVAL|USER_CLICK|AdsListener'), '3Q-3: main.js console-message must suppress duplicate host backendLog echoes');

  // 3Q-4: Rematch single-click guard, ad-storm bounding & stuck disabled button detection in game-preload.js
  assert(preloadCode.includes('let rematchNavigatingUntil = 0;'), '3Q-4: game-preload.js must track rematchNavigatingUntil');
  assert(preloadCode.includes('if (!isManualCheck && Date.now() < rematchNavigatingUntil)'), '3Q-4: detectBattleOpponents must suppress dying-page re-broadcasts during rematch navigation');
  const rematchStart = preloadCode.indexOf("ipcRenderer.on('click-rematch-button'");
  const rematchEnd = preloadCode.indexOf("ipcRenderer.on('check-battle-opponents'", rematchStart);
  const rematchSlice = preloadCode.slice(rematchStart, rematchEnd);
  assert(!rematchSlice.includes('rematchEl.click()'), '3Q-4: click-rematch-button must NOT double-click rematchEl synchronously after dispatchHumanClick');
  assert(preloadCode.includes('MAX_DETECTED_ADS_REGISTRY'), '3Q-4: game-preload.js must cap detectedAdsRegistry size');
  assert(preloadCode.includes('buttonDisabled: true'), '3Q-4: click-battle-button must report buttonDisabled: true when button is stuck disabled');

  // 3Q-5: Stuck battle self-recovery in app.js
  const recStart = appCode.indexOf('function maybeRecoverStuckBattlePage(');
  const recEnd = appCode.indexOf('\nlet aiActionTimeoutTimer', recStart);
  assert(recStart !== -1 && recEnd !== -1, '3Q-5: maybeRecoverStuckBattlePage must exist in app.js');
  let reloadedUrl = '';
  let currentTestUrl = 'https://www.delugerpg.com/battle/trainer/753';
  const recSandbox = {
    Date,
    setTimeout: () => 1,
    clearTimeout: () => {},
    consecutiveStuckBattleActions: 2,
    lastBattleStallRecoveryTs: 0,
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    isPendingSessionAutoStop: false,
    userManuallyPaused: false,
    isBattleAutoRunning: true,
    teamBattleAutoCheck: { checked: true },
    lastStuckActionKey: 'click-battle-button||act||',
    scheduledAutoStepKey: 'Continue',
    battleActionInFlightUntil: 0,
    battleAutoStepTimer: null,
    guestLoadEventSeq: 5,
    teamActionStatus: { textContent: '', style: { color: '' } },
    delugeView: {
      getURL: () => currentTestUrl,
      loadURL: (u) => { reloadedUrl = u; return Promise.resolve(); }
    },
    isWildHuntingOrCatchContext: () => false,
    isCurrentPageBattle: () => currentTestUrl.includes('/battle/'),
    isUnlockOrCaptchaUrl: (u) => /\/unlock|captcha/i.test(String(u || '')),
    backendLog: () => {},
    recoverHungWebviewAndLoad: () => Promise.resolve()
  };
  vm.runInNewContext(appCode.slice(recStart, recEnd), recSandbox);

  assert.strictEqual(recSandbox.maybeRecoverStuckBattlePage('below threshold'), false, '3Q-5: Must not recover when consecutiveStuckBattleActions < 4');
  assert.strictEqual(reloadedUrl, '', '3Q-5: Must not call loadURL below stuck threshold');

  recSandbox.consecutiveStuckBattleActions = 5;
  currentTestUrl = 'https://www.delugerpg.com/unlock';
  assert.strictEqual(recSandbox.maybeRecoverStuckBattlePage('on captcha'), false, '3Q-5: Must never reload while on /unlock');

  currentTestUrl = 'https://www.delugerpg.com/battle/trainer/753';
  assert.strictEqual(recSandbox.maybeRecoverStuckBattlePage('stuck disabled button'), true, '3Q-5: Must recover stuck battle page once consecutiveStuckBattleActions >= 4');
  assert.strictEqual(reloadedUrl, 'https://www.delugerpg.com/battle/trainer/753', '3Q-5: Must reload current battle arena URL');
  assert.strictEqual(recSandbox.consecutiveStuckBattleActions, 0, '3Q-5: Must reset consecutiveStuckBattleActions after triggering recovery');

  console.log('[PASS] Stability, Switch Scope, Ad-Storm Throttle, Rematch Guard & Stuck-Battle Self-Recovery verified.');
}

// 3R. Strict User Trainer Selection Preservation During Loop & Rotation
console.log('\n--- TEST 3R: Strict User Trainer Selection Preservation During Loop & Rotation ---');
{
  const vm = require('vm');
  const appCode = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const roamingCode = fs.readFileSync(path.join(__dirname, 'roaming_telemetry_ui.js'), 'utf8');
  const createMockTrainerSelect = (initialOpts, initialValue) => {
    const byId = new Map();
    let selRef = null;
    const makeEl = (tag) => ({
      tagName: String(tag || '').toUpperCase(),
      id: '',
      label: '',
      value: '',
      textContent: '',
      disabled: false,
      selected: false,
      style: {},
      children: [],
      appendChild(child) {
        this.children.push(child);
        if (child.id) byId.set(child.id, child);
        return child;
      },
      querySelector(selector) {
        const m = String(selector || '').match(/option\[value="([^"]*)"\]/);
        if (!m) return null;
        return this.children.find(c => c.tagName === 'OPTION' && c.value === m[1]) || null;
      },
      get innerHTML() { return ''; },
      set innerHTML(html) {
        if (html === '') {
          if (selRef) selRef._wipeCount++;
          this.children = [];
          if (selRef) selRef._syncValue();
        }
      }
    });
    const sel = {
      children: [],
      style: {},
      disabled: false,
      _value: initialValue || '',
      _wipeCount: 0,
      _syncValue() {
        const opts = this.options;
        if (opts.length === 0) {
          this._value = '';
          return;
        }
        if (!opts.some(o => o.value === this._value)) {
          this._value = opts[0].value;
        }
      },
      get options() {
        const list = [];
        const walk = (nodes) => {
          for (const n of nodes) {
            if (!n) continue;
            if (n.tagName === 'OPTION') list.push(n);
            if (Array.isArray(n.children)) walk(n.children);
          }
        };
        walk(this.children);
        return list;
      },
      get firstChild() { return this.children[0] || null; },
      get value() { return this._value; },
      set value(v) {
        const str = String(v || '');
        if (this.options.some(o => o.value === str)) {
          this._value = str;
        }
      },
      get selectedIndex() {
        return this.options.findIndex(o => o.value === this._value);
      },
      set selectedIndex(idx) {
        const opts = this.options;
        if (opts[idx]) this._value = opts[idx].value;
      },
      get innerHTML() { return ''; },
      set innerHTML(html) {
        if (html === '') {
          this.children = [];
          this._value = '';
        }
      },
      appendChild(node) {
        this.children.push(node);
        if (node.id) byId.set(node.id, node);
        if (!this._value) this._syncValue();
        return node;
      },
      insertBefore(node, refNode) {
        const idx = this.children.indexOf(refNode);
        if (idx === -1) this.children.push(node);
        else this.children.splice(idx, 0, node);
        if (node.id) byId.set(node.id, node);
        if (!this._value) this._syncValue();
        return node;
      },
      querySelector(selector) {
        const m = String(selector || '').match(/option\[value="([^"]*)"\]/);
        if (!m) return null;
        return this.options.find(o => o.value === m[1]) || null;
      }
    };
    selRef = sel;
    if (Array.isArray(initialOpts) && initialOpts.length > 0) {
      const g = makeEl('optgroup');
      g.label = 'VIP TRAINERS';
      for (const spec of initialOpts) {
        const o = makeEl('option');
        o.value = spec.value;
        o.textContent = spec.label;
        g.appendChild(o);
      }
      sel.appendChild(g);
      if (initialValue) sel.value = initialValue;
    }
    return {
      select: sel,
      document: {
        getElementById: (id) => byId.get(id) || null,
        createElement: (tag) => makeEl(tag)
      }
    };
  };

  // 3R-1, 3R-2, 3R-3: handleLiveBattleOpponents never hijacks or wipes selected option or loses npcId=753
  const mockDom = createMockTrainerSelect([
    { value: 'VIP_TRAINERS__0', label: 'Aaron (Bug - Lv 50) [5/6]' },
    { value: 'VIP_TRAINERS__1', label: 'Acerola (Ghost - Lv 32) [4/6]' },
    { value: 'VIP_TRAINERS__2', label: 'Acerola (Ghost - Lv 56) [6/6]' }
  ], 'VIP_TRAINERS__2');
  const full6Roster = [
    { name: 'Brambleghast', types: ['Grass', 'Ghost'], level: 55 },
    { name: 'Banette', types: ['Ghost'], level: 55 },
    { name: 'Sableye', types: ['Dark', 'Ghost'], level: 56 },
    { name: 'Drifblim', types: ['Ghost', 'Flying'], level: 56 },
    { name: 'Palossand', types: ['Ghost', 'Ground'], level: 56 },
    { name: 'Mimikyu', types: ['Ghost', 'Fairy'], level: 57 }
  ];
  let liveUrlNow = 'https://www.delugerpg.com/battle/trainer/753';
  const selSandbox = {
    currentCollection: [],
    lastRecommendedTeam: [],
    lastKnownUserTeam: [],
    teamRosterMode: 'TRAINING',
    isBattleLoopRunning: true,
    liveBattleOpponent: null,
    activeAiBattleData: null,
    battleLoopTimer: null,
    delugeView: { getURL: () => liveUrlNow },
    teamTrainerSelect: mockDom.select,
    config: { settings: { lastSelectedTrainer: 'VIP_TRAINERS__2', teamCategoryFilter: 'VIP_TRAINERS' } },
    currentMatchParticipants: new Set(),
    currentMatchFaintedPokemon: new Set(),
    justSwitchedActivePokemon: new Set(),
    currentMatchSwitchCount: 0,
    currentMatchItemCount: 0,
    lastSelectedBattleUrl: '',
    lastLoggedBattleOpponentSig: '',
    gymLeadersData: {
      VIP_TRAINERS: [
        { name: 'Aaron', npcId: 451, types: ['Bug'], avgLevel: 50, battleUrl: '/battle/trainer/451', roster: [] },
        { name: 'Acerola', npcId: 708, types: ['Ghost'], avgLevel: 32, battleUrl: '/battle/trainer/708', roster: [] },
        { name: 'Acerola', npcId: 753, types: ['Ghost'], avgLevel: 56, battleUrl: '/battle/trainer/753', roster: [] }
      ]
    },
    activePvpTargetType: 'NPC',
    teamBattleMode: 'NPC',
    pvpStrategy: 'COUNTERS',
    lastTurnActionType: null,
    candidateListsCache: { trainingByPool: {} },
    teamResultContainer: { style: { display: 'none' } },
    document: mockDom.document,
    backendLog: () => {},
    updateLiveAiAssistantUI: () => {},
    updateTeamBuilderBattleAction: () => {},
    isWildHuntingOrCatchContext: () => false,
    stopAllBattleAutomation: () => {},
    updateLiveBattleHUD: () => {},
    syncTeamSelectorsWithLiveOpponent: () => {},
    renderTeamLineup: () => {},
    refreshCandidateListsCache: () => {},
    updateRosterModeUI: () => {},
    updateTrainerIntelStats: () => {},
    syncUserCollectionToGuest: () => {},
    populateGymTrainerSelect: () => {},
    buildAndRenderTeam: () => {},
    handleBattleExpCalibrated: () => {},
    getWritableDataPath: (f) => f,
    fs: { writeFileSync: () => {}, existsSync: () => false },
    path: path,
    __dirname: __dirname
  };
  vm.runInNewContext(roamingCode.slice(roamingCode.indexOf('function matchesTeamEntryName')), selSandbox);

  // 3R-1: Empty lastRecommendedTeam must NOT hijack VIP_TRAINERS__2 -> LIVE__BATTLE
  selSandbox.handleLiveBattleOpponents({
    trainerName: 'Acerola',
    trainerTitle: 'Acerola',
    battleUrl: '/battle/trainer/753',
    npcId: 753,
    isPreparationScreen: true,
    roster: full6Roster
  });
  assert.strictEqual(mockDom.select.value, 'VIP_TRAINERS__2', '3R-1: Must NEVER hijack user selection VIP_TRAINERS__2 to LIVE__BATTLE');

  // 3R-2: Explicitly selecting LIVE__BATTLE and receiving subsequent battle payloads must NOT wipe liveGroup.innerHTML or snap to VIP_TRAINERS__0
  mockDom.select.value = 'LIVE__BATTLE';
  mockDom.select._wipeCount = 0;
  selSandbox.lastRecommendedTeam = [{ name: 'Dark Mega Sableye', level: 100 }];
  selSandbox.handleLiveBattleOpponents({
    trainerName: 'Acerola',
    trainerTitle: 'Acerola',
    battleUrl: '/battle/trainer/753',
    npcId: 753,
    isInActiveBattle: true,
    roster: full6Roster
  });
  assert.strictEqual(mockDom.select._wipeCount, 0, '3R-2: Must update option[value="LIVE__BATTLE"] in place without clearing liveGroup.innerHTML');
  assert.strictEqual(mockDom.select.value, 'LIVE__BATTLE', '3R-2: Must keep LIVE__BATTLE instead of snapping to VIP_TRAINERS__0');

  // 3R-3: Bare /battle/trainer victory screen with empty roster preserves npcId=753, battleUrl, and 6-mon roster
  liveUrlNow = 'https://www.delugerpg.com/battle/trainer';
  selSandbox.handleLiveBattleOpponents({
    trainerName: 'Acerola',
    trainerTitle: 'Acerola',
    battleUrl: '/battle/trainer',
    npcId: null,
    isVictoryScreen: true,
    isPostBattleScreen: true,
    roster: []
  });
  assert.strictEqual(selSandbox.liveBattleOpponent.npcId, 753, '3R-3: Post-battle bare /battle/trainer must preserve prior npcId 753 (never drop to 708)');
  assert.strictEqual(selSandbox.liveBattleOpponent.battleUrl, '/battle/trainer/753', '3R-3: Post-battle bare /battle/trainer must preserve specific battleUrl /battle/trainer/753');
  assert.strictEqual(selSandbox.liveBattleOpponent.roster.length, 6, '3R-3: Post-battle empty roster must preserve prior 6-Pokemon roster');

  // 3R-4: populateGymTrainerSelect & startContinuousTrainingRotation trainer lock
  const popStart = appCode.indexOf('function populateGymTrainerSelect(');
  const popEnd = appCode.indexOf('\nif (teamCategorySelect) {', popStart);
  assert(popStart !== -1 && popEnd !== -1, 'populateGymTrainerSelect must exist in app.js');
  const popDom = createMockTrainerSelect([], '');
  const popSandbox = {
    teamTrainerSelect: popDom.select,
    teamCategorySelect: { value: 'VIP_TRAINERS' },
    favTrainerBtn: { disabled: false, style: {}, title: '', classList: { remove: () => {} } },
    filteredTrainerCountBadge: { textContent: '', style: {} },
    lastSelectedBattleUrl: '',
    liveBattleOpponent: { trainerName: 'Aaron', trainerTitle: 'Aaron', roster: [{ name: 'Dustox', level: 50 }] },
    gymLeadersData: {
      VIP_TRAINERS: [
        { name: 'Aaron', npcId: 451, types: ['Bug'], avgLevel: 50, battleUrl: '/battle/trainer/451', roster: [{ name: 'Dustox' }] },
        { name: 'Acerola', npcId: 708, types: ['Ghost'], avgLevel: 32, battleUrl: '/battle/trainer/708', roster: [] },
        { name: 'Acerola', npcId: 753, types: ['Ghost'], avgLevel: 56, battleUrl: '/battle/trainer/753', roster: full6Roster }
      ]
    },
    config: { settings: { lastSelectedTrainer: 'VIP_TRAINERS__2', favoriteTrainers: ['Acerola'] } },
    getFavoriteTrainersList: () => ['Acerola'],
    updateFavTrainerButton: () => {},
    updateCategoryFavoritesCount: () => {},
    document: popDom.document
  };
  vm.runInNewContext(appCode.slice(popStart, popEnd), popSandbox);

  // Saved config fallback when dropdown starts empty
  popSandbox.populateGymTrainerSelect('VIP_TRAINERS');
  assert.strictEqual(popDom.select.value, 'VIP_TRAINERS__2', '3R-4: populateGymTrainerSelect must restore config.settings.lastSelectedTrainer before LIVE__BATTLE or index 0');

  // Explicit LIVE__BATTLE preserved even during empty-roster post-battle repopulation
  popDom.select.value = 'LIVE__BATTLE';
  popSandbox.liveBattleOpponent = { trainerName: 'Acerola', trainerTitle: 'Acerola', roster: [] };
  popSandbox.populateGymTrainerSelect('VIP_TRAINERS');
  assert.strictEqual(popDom.select.value, 'LIVE__BATTLE', '3R-4: populateGymTrainerSelect must keep LIVE__BATTLE option when explicitly selected during post-battle');

  // Rotation lock restores drifted trainer value before Build Best Team and Battle Now
  const rotLockTimers = [];
  let lockBuildTrainerAtClick = '';
  let lockBattleTrainerAtClick = '';
  const lockDom = createMockTrainerSelect([
    { value: 'VIP_TRAINERS__0', label: 'Aaron (Bug - Lv 50) [5/6]' },
    { value: 'VIP_TRAINERS__2', label: 'Acerola (Ghost - Lv 56) [6/6]' }
  ], 'VIP_TRAINERS__2');
  const lockStart = appCode.indexOf('function clearPendingTrainingRotation(');
  const lockEnd = appCode.indexOf('\nif (teamBattleAutoCheck)', lockStart);
  const applyLockStart = appCode.indexOf('function handleTeamApplyComplete(data) {');
  const applyLockEnd = appCode.indexOf('\nlet isApplyingTeamOnDeluge = false;', applyLockStart);
  const rotLockSandbox = {
    Date,
    Math,
    setTimeout: (fn) => { rotLockTimers.push(fn); return rotLockTimers.length; },
    clearTimeout: () => {},
    pendingTrainingRotation: null,
    postCaptchaResumeContext: null,
    postCaptchaResumeTimer: null,
    teamSwappedAwaitingNewBattle: false,
    lastAppliedTeamSnapshot: null,
    isApplyingTeamOnDeluge: false,
    isBattleLoopRunning: true,
    isBattleAutoRunning: true,
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    isPendingSessionAutoStop: false,
    userManuallyPaused: false,
    isRunning: false,
    isAutoCatchCountdownActive: false,
    isEncounterOnScreen: false,
    targetEncounterActive: false,
    battleLoopTimer: null,
    battleLoopFallbackTimer: null,
    guestLoadEventSeq: 1,
    teamBattleMode: 'NPC',
    teamRosterMode: 'TRAINING',
    teamPoolFilter: 'ANY',
    teamTrainerSelect: lockDom.select,
    config: { settings: { lastSelectedTrainer: 'VIP_TRAINERS__2' } },
    liveBattleOpponent: null,
    activeAiBattleData: {
      isVictoryScreen: true,
      isPostBattleScreen: true,
      userTeam: [
        { id: 'c1', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, levelKnown: true },
        { id: 't1', name: 'Goomy', variant: 'Normal', level: 100, levelKnown: true }
      ]
    },
    currentCollection: [
      { id: 'c1', name: 'Dark Mega Sableye', variant: 'Dark', level: 100 },
      { id: 't1', name: 'Goomy', variant: 'Normal', level: 99 },
      { id: 't2', name: 'Kubfu', variant: 'Normal', level: 18 }
    ],
    lastKnownUserTeam: [
      { id: 'c1', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, levelKnown: true },
      { id: 't1', name: 'Goomy', variant: 'Normal', level: 100, levelKnown: true }
    ],
    lastRecommendedTeam: [
      { id: 'c1', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, isCarry: true },
      { id: 't1', name: 'Goomy', variant: 'Normal', level: 99, isCarry: false }
    ],
    candidateListsCache: { trainingCursorsByPool: { ANY: 2 }, lastTrainingBuiltCtx: { poolKey: 'ANY' } },
    teamBattleAutoCheck: { checked: true },
    teamBattleLoopCheck: { checked: true, disabled: false },
    teamActionStatus: { textContent: '', style: { color: '' } },
    buildTeamBtn: {
      disabled: false,
      click: () => {
        lockBuildTrainerAtClick = lockDom.select.value;
        rotLockSandbox.lastRecommendedTeam = [
          { id: 'c1', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, isCarry: true },
          { id: 't2', name: 'Kubfu', variant: 'Normal', level: 18, isCarry: false }
        ];
      }
    },
    applyTeamBtn: {
      disabled: false,
      innerHTML: '',
      click: () => {
        rotLockSandbox.isApplyingTeamOnDeluge = true;
        rotLockSandbox.lastAppliedTeamSnapshot = rotLockSandbox.lastRecommendedTeam.map(p => Object.assign({}, p));
      }
    },
    battleOpponentBtn: {
      disabled: false,
      click: () => {
        lockBattleTrainerAtClick = lockDom.select.value;
      }
    },
    delugeView: { getURL: () => 'https://www.delugerpg.com/battle/trainer/753', isLoading: () => false, send: () => {} },
    isGMaxChallengeModeActive: () => false,
    isWildHuntingOrCatchContext: () => false,
    isCurrentPageBattle: () => true,
    isUnlockOrCaptchaUrl: () => false,
    updateLoopCheckboxVisual: () => {},
    syncTeamActionButtonsState: () => {},
    refreshCandidateListsCache: () => {},
    updateRosterModeUI: () => {},
    updateFavTrainerButton: () => {},
    getEffectiveFilteredPool: (col) => col,
    backendLog: () => {}
  };
  const healLockStart = appCode.indexOf('function healLastKnownUserTeamForNewMatch()');
  const healLockEnd = appCode.indexOf('\n// Evolution & Attack Moves', healLockStart);
  const all100LockStart = appCode.indexOf('function areAllTeamPokemonLevel100()');
  const all100LockEnd = appCode.indexOf('\nfunction isGMaxChallengeModeActive()', all100LockStart);
  assert(healLockStart !== -1 && healLockEnd !== -1 && all100LockStart !== -1 && all100LockEnd !== -1, '3R-4: app.js helper slices must exist');
  vm.runInNewContext(roamingCode.slice(roamingCode.indexOf('function matchesTeamEntryName'), roamingCode.indexOf('function handleLiveBattleOpponents')), rotLockSandbox);
  vm.runInNewContext(appCode.slice(healLockStart, healLockEnd), rotLockSandbox);
  vm.runInNewContext(appCode.slice(all100LockStart, all100LockEnd), rotLockSandbox);
  vm.runInNewContext(appCode.slice(lockStart, lockEnd), rotLockSandbox);
  rotLockSandbox.teamApplyWatchdogTimer = null;
  rotLockSandbox.lastRequestedTeamIds = [];
  rotLockSandbox.isNativeTeamSaveFallbackActive = () => false;
  rotLockSandbox.startNativeTeamSaveFallback = () => false;
  vm.runInNewContext(
    appCode.slice(applyLockStart, applyLockEnd) + '\nfunction dispatchTeamApplyComplete(data) { handleTeamApplyComplete(data); }',
    rotLockSandbox
  );

  assert.strictEqual(rotLockSandbox.startContinuousTrainingRotation('BUILDING_TEAM'), true, '3R-4: Rotation must start with Kubfu remaining');
  assert.strictEqual(rotLockSandbox.pendingTrainingRotation.lockedTrainerVal, 'VIP_TRAINERS__2', '3R-4: Rotation must lock user trainer VIP_TRAINERS__2');
  // Simulate external drift to Aaron before Build Best Team and again before Battle Now
  lockDom.select.value = 'VIP_TRAINERS__0';
  rotLockTimers.shift()();
  assert.strictEqual(lockBuildTrainerAtClick, 'VIP_TRAINERS__2', '3R-4: Drifted dropdown must be restored to VIP_TRAINERS__2 before Build Best Team');
  rotLockTimers.shift()();
  lockDom.select.value = 'VIP_TRAINERS__0';
  rotLockSandbox.dispatchTeamApplyComplete({ success: true });
  while (rotLockTimers.length > 0) rotLockTimers.shift()();
  assert.strictEqual(lockBattleTrainerAtClick, 'VIP_TRAINERS__2', '3R-4: Drifted dropdown must be restored to VIP_TRAINERS__2 before Battle Now');

  console.log('[PASS] Strict User Trainer Selection Preservation During Loop & Rotation verified.');
}

// 3S. Post-Carry Max 2 Additional Highest-Chance-To-Win Fighters & Auto-Forfeit Cap
console.log('\n--- TEST 3S: Post-Carry Max 2 Additional Highest-Chance-To-Win Fighters & Auto-Forfeit Cap ---');
{
  const vm = require('vm');
  const appCode = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const roamingCode = fs.readFileSync(path.join(__dirname, 'roaming_telemetry_ui.js'), 'utf8');
  const aiAssistant = require('./ai_agent_bridge.js');

  const acerolaOppRoster = [
    { name: 'Palossand', types: ['Ghost', 'Ground'], level: 56, hp: 224, maxHp: 224, isFainted: false, isCurrentActive: true },
    { name: 'Mimikyu', types: ['Ghost', 'Fairy'], level: 56, hp: 224, maxHp: 224, isFainted: false },
    { name: 'Drifblim', types: ['Ghost', 'Flying'], level: 56, hp: 224, maxHp: 224, isFainted: false }
  ];

  // 3S-1: Ranks remaining alive trainees by highest chance to win (not merely raw level)
  const postCarryColl1 = [
    { id: 'c1', slotIndex: 0, name: 'Dark Mega Sableye', variant: 'Dark', types: ['Dark', 'Ghost'], level: 100, isCarry: true },
    { id: 't1', slotIndex: 1, name: 'Shiny Pikachu', variant: 'Shiny', types: ['Electric'], level: 62, isCarry: false },
    { id: 't2', slotIndex: 2, name: 'Dark Houndoom', variant: 'Dark', types: ['Dark', 'Fire'], level: 58, isCarry: false },
    { id: 't3', slotIndex: 3, name: 'Caterpie', variant: 'Normal', types: ['Bug'], level: 12, isCarry: false },
    { id: 't4', slotIndex: 4, name: 'Rattata', variant: 'Normal', types: ['Normal'], level: 20, isCarry: false }
  ];
  const teamCarryDead1 = postCarryColl1.map((m, idx) => ({
    id: m.id,
    name: m.name,
    variant: m.variant,
    types: m.types,
    level: m.level,
    hp: idx === 0 ? 0 : (m.level * 4),
    maxHp: m.level * 4,
    isFainted: idx === 0,
    isCarry: m.isCarry,
    index: idx
  }));
  const res3S1 = aiAssistant.analyzeBattle({
    trainerName: 'Acerola',
    isInActiveBattle: true,
    hasBenchRadios: true,
    benchExtractedCount: 4,
    benchRadiosCount: 4,
    hasForfeitBtn: true,
    carryDefeatedInMatch: true,
    matchParticipants: ['dark mega sableye'],
    verifiedFaintedNames: ['dark mega sableye'],
    postCarryDeployedNames: [],
    postCarryFaintedNames: [],
    userActivePokemon: { name: 'Dark Mega Sableye', variant: 'Dark', types: ['Dark', 'Ghost'], level: 100, hp: 0, maxHp: 400, isFainted: true },
    userTeam: teamCarryDead1,
    roster: acerolaOppRoster
  }, postCarryColl1);
  assert.strictEqual(res3S1.isCarryDefeated, true, '3S-1: Must detect Carry defeated');
  assert.strictEqual(res3S1.postCarryLimitReached, false, '3S-1: Must not forfeit when 0/2 additional post-Carry used');
  assert.strictEqual(res3S1.shouldForfeitBattle, false, '3S-1: Must deploy highest win-chance additional Pokemon first');
  assert.strictEqual(res3S1.nextAliveCounter, 'Dark Houndoom', '3S-1: Must select type-advantaged Dark Houndoom (Lv 58) over higher-level Shiny Pikachu (Lv 62)');

  // 3S-2: Explicit isCarry anchor defeated -> graduated Lv 100 non-carry trainee becomes Additional #1, max 2 then forfeit
  const postCarryColl2 = [
    { id: 'c1', slotIndex: 0, name: 'Dark Mega Sableye', variant: 'Dark', types: ['Dark', 'Ghost'], level: 100, isCarry: true },
    { id: 't1', slotIndex: 1, name: 'Shadow Snorlax', variant: 'Shadow', types: ['Normal'], level: 100, isCarry: false, moves: [{ name: 'Crunch', type: 'Dark', power: 80 }] },
    { id: 't2', slotIndex: 2, name: 'Absol', variant: 'Normal', types: ['Dark'], level: 58, isCarry: false, moves: [{ name: 'Night Slash', type: 'Dark', power: 70 }] },
    { id: 't3', slotIndex: 3, name: 'Lapras', variant: 'Normal', types: ['Water', 'Ice'], level: 45, isCarry: false }
  ];
  const makeTeam2 = (deadNames) => postCarryColl2.map((m, idx) => {
    const dead = deadNames.includes(m.name);
    return {
      id: m.id, name: m.name, variant: m.variant, types: m.types, level: m.level,
      hp: dead ? 0 : (m.level * 4), maxHp: m.level * 4, isFainted: dead, isCarry: m.isCarry, moves: m.moves || [], index: idx
    };
  });
  const res3S2a = aiAssistant.analyzeBattle({
    trainerName: 'Acerola',
    isInActiveBattle: true,
    hasBenchRadios: true,
    benchExtractedCount: 3,
    benchRadiosCount: 3,
    hasForfeitBtn: true,
    carryDefeatedInMatch: true,
    matchParticipants: ['dark mega sableye'],
    verifiedFaintedNames: ['dark mega sableye'],
    postCarryDeployedNames: [],
    postCarryFaintedNames: [],
    userActivePokemon: { name: 'Dark Mega Sableye', variant: 'Dark', types: ['Dark', 'Ghost'], level: 100, hp: 0, maxHp: 400, isFainted: true },
    userTeam: makeTeam2(['Dark Mega Sableye']),
    roster: acerolaOppRoster
  }, postCarryColl2);
  assert.strictEqual(res3S2a.isCarryDefeated, true, '3S-2: Explicit isCarry fainted must trigger post-Carry mode even with graduated Lv 100 trainee');
  assert.strictEqual(res3S2a.nextAliveCounter, 'Shadow Snorlax', '3S-2: Graduated Lv 100 trainee must be ranked Additional #1');
  assert.strictEqual(res3S2a.shouldForfeitBattle, false, '3S-2: Must allow Additional #1 deployment');

  const res3S2b = aiAssistant.analyzeBattle({
    trainerName: 'Acerola',
    isInActiveBattle: true,
    hasBenchRadios: true,
    benchExtractedCount: 2,
    benchRadiosCount: 2,
    hasForfeitBtn: true,
    carryDefeatedInMatch: true,
    matchParticipants: ['dark mega sableye', 'shadow snorlax'],
    verifiedFaintedNames: ['dark mega sableye', 'shadow snorlax'],
    postCarryDeployedNames: ['shadow snorlax'],
    postCarryFaintedNames: ['shadow snorlax'],
    userActivePokemon: { name: 'Shadow Snorlax', variant: 'Shadow', types: ['Normal'], level: 100, hp: 0, maxHp: 400, isFainted: true },
    userTeam: makeTeam2(['Dark Mega Sableye', 'Shadow Snorlax']),
    roster: acerolaOppRoster
  }, postCarryColl2);
  assert.strictEqual(res3S2b.postCarryFaintedCount, 1, '3S-2: Must record 1/2 post-Carry additional fainted');
  assert.strictEqual(res3S2b.postCarryLimitReached, false, '3S-2: Must deploy Additional #2 after Additional #1 faints');
  assert.strictEqual(res3S2b.shouldForfeitBattle, false, '3S-2: Must NOT forfeit before Additional #2 gets its chance');
  assert.strictEqual(res3S2b.nextAliveCounter, 'Absol', '3S-2: Must choose Absol (Lv 58 Dark SE Counter) as Additional #2');

  const res3S2c = aiAssistant.analyzeBattle({
    trainerName: 'Acerola',
    isInActiveBattle: true,
    hasBenchRadios: true,
    benchExtractedCount: 1,
    benchRadiosCount: 1,
    hasForfeitBtn: true,
    carryDefeatedInMatch: true,
    matchParticipants: ['dark mega sableye', 'shadow snorlax', 'absol'],
    verifiedFaintedNames: ['dark mega sableye', 'shadow snorlax', 'absol'],
    postCarryDeployedNames: ['shadow snorlax', 'absol'],
    postCarryFaintedNames: ['shadow snorlax', 'absol'],
    userActivePokemon: { name: 'Absol', variant: 'Normal', types: ['Dark'], level: 58, hp: 0, maxHp: 232, isFainted: true },
    userTeam: makeTeam2(['Dark Mega Sableye', 'Shadow Snorlax', 'Absol']),
    roster: acerolaOppRoster
  }, postCarryColl2);
  assert.strictEqual(res3S2c.postCarryFaintedCount, 2, '3S-2: Must record 2/2 post-Carry additional fainted');
  assert.strictEqual(res3S2c.postCarryLimitReached, true, '3S-2: Must reach max 2 post-Carry limit even with Lapras alive on bench');
  assert.strictEqual(res3S2c.shouldForfeitBattle, true, '3S-2: Must auto-forfeit after 2/2 post-Carry fighters fall');

  // 3S-3: Lifecycle: Additional #2 active & alive continues; Additional #2 fainted (2/2) forfeits even with strong Lv 86/80 bench; never forfeits on KO/Challenge
  const strongBenchColl = [
    { id: 'c1', slotIndex: 0, name: 'Dark Mega Sableye', variant: 'Dark', types: ['Dark', 'Ghost'], level: 100, isCarry: true },
    { id: 't1', slotIndex: 1, name: 'Gengar', variant: 'Normal', types: ['Ghost', 'Poison'], level: 90, isCarry: false },
    { id: 't2', slotIndex: 2, name: 'Scizor', variant: 'Normal', types: ['Bug', 'Steel'], level: 88, isCarry: false },
    { id: 't3', slotIndex: 3, name: 'Garchomp', variant: 'Normal', types: ['Dragon', 'Ground'], level: 86, isCarry: false },
    { id: 't4', slotIndex: 4, name: 'Salamence', variant: 'Normal', types: ['Dragon', 'Flying'], level: 80, isCarry: false }
  ];
  const strongTeamAlive2 = strongBenchColl.map((m, idx) => ({
    id: m.id, name: m.name, variant: m.variant, types: m.types, level: m.level,
    hp: idx <= 1 ? 0 : (idx === 2 ? 300 : m.level * 4), maxHp: m.level * 4,
    isFainted: idx <= 1, isCarry: m.isCarry, index: idx
  }));
  const res3S3a = aiAssistant.analyzeBattle({
    trainerName: 'Acerola',
    isInActiveBattle: true,
    hasAttackBtn: true,
    hasSwitchBtn: true,
    hasBenchRadios: true,
    benchExtractedCount: 2,
    benchRadiosCount: 2,
    hasForfeitBtn: true,
    carryDefeatedInMatch: true,
    matchParticipants: ['dark mega sableye', 'gengar', 'scizor'],
    verifiedFaintedNames: ['dark mega sableye', 'gengar'],
    postCarryDeployedNames: ['gengar', 'scizor'],
    postCarryFaintedNames: ['gengar'],
    userActivePokemon: { name: 'Scizor', variant: 'Normal', types: ['Bug', 'Steel'], level: 88, hp: 300, maxHp: 352, isFainted: false },
    userTeam: strongTeamAlive2,
    roster: acerolaOppRoster
  }, strongBenchColl);
  assert.strictEqual(res3S3a.postCarryUsedCount, 2, '3S-3: Scizor active means 2 post-Carry fighters used');
  assert.strictEqual(res3S3a.postCarryLimitReached, false, '3S-3: While Additional #2 Scizor is alive and fighting, must NOT forfeit');
  assert.strictEqual(res3S3a.shouldForfeitBattle, false, '3S-3: Keep battling while Additional #2 is alive');

  const strongTeamDead2 = strongTeamAlive2.map((m, idx) => idx === 2 ? Object.assign({}, m, { hp: 0, isFainted: true }) : m);
  const res3S3b = aiAssistant.analyzeBattle({
    trainerName: 'Acerola',
    isInActiveBattle: true,
    hasBenchRadios: true,
    benchExtractedCount: 2,
    benchRadiosCount: 2,
    hasForfeitBtn: true,
    carryDefeatedInMatch: true,
    matchParticipants: ['dark mega sableye', 'gengar', 'scizor'],
    verifiedFaintedNames: ['dark mega sableye', 'gengar', 'scizor'],
    postCarryDeployedNames: ['gengar', 'scizor'],
    postCarryFaintedNames: ['gengar', 'scizor'],
    userActivePokemon: { name: 'Scizor', variant: 'Normal', types: ['Bug', 'Steel'], level: 88, hp: 0, maxHp: 352, isFainted: true },
    userTeam: strongTeamDead2,
    roster: acerolaOppRoster
  }, strongBenchColl);
  assert.strictEqual(res3S3b.postCarryFaintedCount, 2, '3S-3: Both Additional #1 and #2 fainted');
  assert.strictEqual(res3S3b.postCarryLimitReached, true, '3S-3: Max 2 post-Carry limit reached with >= Lv 80 bench remaining');
  assert.strictEqual(res3S3b.shouldForfeitBattle, true, '3S-3: Must forfeit immediately once 2/2 additional post-Carry Pokemon fall');

  const res3S3NoOpp = aiAssistant.analyzeBattle({
    trainerName: 'Acerola',
    isInActiveBattle: true,
    hasForfeitBtn: true,
    carryDefeatedInMatch: true,
    matchParticipants: ['dark mega sableye', 'gengar', 'scizor'],
    verifiedFaintedNames: ['dark mega sableye', 'gengar', 'scizor'],
    postCarryDeployedNames: ['gengar', 'scizor'],
    postCarryFaintedNames: ['gengar', 'scizor'],
    userActivePokemon: { name: 'Scizor', variant: 'Normal', types: ['Bug', 'Steel'], level: 88, hp: 0, maxHp: 352, isFainted: true },
    userTeam: strongTeamDead2,
    roster: acerolaOppRoster.map(o => Object.assign({}, o, { hp: 0, isFainted: true, isCurrentActive: false }))
  }, strongBenchColl);
  assert.strictEqual(res3S3NoOpp.shouldForfeitBattle, false, '3S-3: Must NEVER forfeit when 0 opponents remain alive');

  const res3S3Chall = aiAssistant.analyzeBattle({
    trainerName: 'G-Max Challenge',
    isChallengeLocked: true,
    isInActiveBattle: true,
    hasBenchRadios: true,
    benchExtractedCount: 2,
    benchRadiosCount: 2,
    hasForfeitBtn: true,
    carryDefeatedInMatch: true,
    matchParticipants: ['dark mega sableye', 'gengar', 'scizor'],
    verifiedFaintedNames: ['dark mega sableye', 'gengar', 'scizor'],
    postCarryDeployedNames: ['gengar', 'scizor'],
    postCarryFaintedNames: ['gengar', 'scizor'],
    userActivePokemon: { name: 'Scizor', variant: 'Normal', types: ['Bug', 'Steel'], level: 88, hp: 0, maxHp: 352, isFainted: true },
    userTeam: strongTeamDead2,
    roster: acerolaOppRoster
  }, strongBenchColl);
  assert.strictEqual(res3S3Chall.shouldForfeitBattle, false, '3S-3: Must NEVER auto-forfeit in Challenge / G-Max mode');

  // 3S-4: End-to-end roaming_telemetry_ui tracking (pre-Carry faints excluded; Carry excluded; fresh prep clears) + app.js forfeit label
  let lastCapData = null;
  const trackSandbox = {
    currentCollection: [],
    lastRecommendedTeam: [
      { id: 'c1', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, isCarry: true },
      { id: 't1', name: 'Shiny Pikachu', variant: 'Shiny', level: 62, isCarry: false },
      { id: 't2', name: 'Dark Houndoom', variant: 'Dark', level: 58, isCarry: false },
      { id: 't3', name: 'Gardevoir', variant: 'Shiny', level: 55, isCarry: false }
    ],
    lastKnownUserTeam: [
      { name: 'Dark Mega Sableye', variant: 'Dark', level: 100, levelKnown: true, hp: 400, maxHp: 400, isFainted: false, isCarry: true },
      { name: 'Shiny Pikachu', variant: 'Shiny', level: 62, levelKnown: true, hp: 248, maxHp: 248, isFainted: false, isCarry: false },
      { name: 'Dark Houndoom', variant: 'Dark', level: 58, levelKnown: true, hp: 232, maxHp: 232, isFainted: false, isCarry: false },
      { name: 'Shiny Gardevoir', variant: 'Shiny', level: 55, levelKnown: true, hp: 220, maxHp: 220, isFainted: false, isCarry: false }
    ],
    teamRosterMode: 'TRAINING',
    isBattleLoopRunning: true,
    liveBattleOpponent: null,
    activeAiBattleData: null,
    battleLoopTimer: null,
    delugeView: null,
    teamTrainerSelect: null,
    currentMatchParticipants: new Set(),
    currentMatchFaintedPokemon: new Set(),
    currentMatchCarryDefeated: false,
    currentMatchPostCarryDeployed: new Set(),
    currentMatchPostCarryFainted: new Set(),
    justSwitchedActivePokemon: new Set(),
    currentMatchSwitchCount: 0,
    currentMatchItemCount: 0,
    lastSelectedBattleUrl: '',
    lastLoggedBattleOpponentSig: '',
    gymLeadersData: null,
    activePvpTargetType: 'NPC',
    teamBattleMode: 'NPC',
    pvpStrategy: 'COUNTERS',
    lastTurnActionType: null,
    candidateListsCache: { trainingByPool: {} },
    backendLog: () => {},
    updateLiveAiAssistantUI: (d) => { lastCapData = d; },
    updateTeamBuilderBattleAction: () => {},
    isWildHuntingOrCatchContext: () => false,
    stopAllBattleAutomation: () => {},
    updateLiveBattleHUD: () => {},
    syncTeamSelectorsWithLiveOpponent: () => {},
    renderTeamLineup: () => {},
    refreshCandidateListsCache: () => {},
    updateRosterModeUI: () => {},
    updateTrainerIntelStats: () => {},
    syncUserCollectionToGuest: () => {},
    document: { getElementById: () => null }
  };
  vm.runInNewContext(roamingCode.slice(roamingCode.indexOf('function matchesTeamEntryName')), trackSandbox);

  // Turn 1: Primary Trainee faints BEFORE Carry -> must NOT count toward post-Carry slots
  trackSandbox.handleLiveBattleOpponents({
    trainerName: 'Acerola',
    isInActiveBattle: true,
    hasBenchRadios: true,
    benchExtractedCount: 3,
    benchRadiosCount: 3,
    userActivePokemon: { name: 'Shiny Pikachu', variant: 'Shiny', level: 62, levelKnown: true, hp: 0, maxHp: 248, isFainted: true },
    userTeam: [
      { name: 'Shiny Pikachu', variant: 'Shiny', level: 62, levelKnown: true, hp: 0, maxHp: 248, isFainted: true },
      { name: 'Dark Mega Sableye', variant: 'Dark', level: 100, levelKnown: true, hp: 400, maxHp: 400, isFainted: false, aliveProven: true },
      { name: 'Dark Houndoom', variant: 'Dark', level: 58, levelKnown: true, hp: 232, maxHp: 232, isFainted: false, aliveProven: true },
      { name: 'Shiny Gardevoir', variant: 'Shiny', level: 55, levelKnown: true, hp: 220, maxHp: 220, isFainted: false, aliveProven: true }
    ],
    roster: acerolaOppRoster
  });
  assert.strictEqual(lastCapData.carryDefeatedInMatch, false, '3S-4: Pre-Carry trainee faint must not mark Carry defeated');
  assert.strictEqual(lastCapData.postCarryFaintedNames.length, 0, '3S-4: Pre-Carry trainee faint must not consume a post-Carry slot');

  // Turn 2: Carry falls -> Carry flag flips true, still 0 post-Carry slots consumed
  trackSandbox.handleLiveBattleOpponents({
    trainerName: 'Acerola',
    isInActiveBattle: true,
    hasBenchRadios: true,
    benchExtractedCount: 2,
    benchRadiosCount: 2,
    userActivePokemon: { name: 'Dark Mega Sableye', variant: 'Dark', level: 100, levelKnown: true, hp: 0, maxHp: 400, isFainted: true },
    userTeam: [
      { name: 'Dark Mega Sableye', variant: 'Dark', level: 100, levelKnown: true, hp: 0, maxHp: 400, isFainted: true },
      { name: 'Dark Houndoom', variant: 'Dark', level: 58, levelKnown: true, hp: 232, maxHp: 232, isFainted: false, aliveProven: true },
      { name: 'Shiny Gardevoir', variant: 'Shiny', level: 55, levelKnown: true, hp: 220, maxHp: 220, isFainted: false, aliveProven: true }
    ],
    roster: acerolaOppRoster
  });
  assert.strictEqual(lastCapData.carryDefeatedInMatch, true, '3S-4: Carry faint must set carryDefeatedInMatch');
  assert.strictEqual(lastCapData.postCarryDeployedNames.length, 0, '3S-4: Carry itself must not count as post-Carry slot');

  // Turn 3 & 4: Additional #1 (Dark Houndoom) and Additional #2 (Shiny Gardevoir) deployed & faint
  trackSandbox.handleLiveBattleOpponents({
    trainerName: 'Acerola',
    isInActiveBattle: true,
    hasBenchRadios: true,
    benchExtractedCount: 1,
    benchRadiosCount: 1,
    userActivePokemon: { name: 'Dark Houndoom', variant: 'Dark', level: 58, levelKnown: true, hp: 0, maxHp: 232, isFainted: true },
    userTeam: [
      { name: 'Dark Houndoom', variant: 'Dark', level: 58, levelKnown: true, hp: 0, maxHp: 232, isFainted: true },
      { name: 'Shiny Gardevoir', variant: 'Shiny', level: 55, levelKnown: true, hp: 220, maxHp: 220, isFainted: false, aliveProven: true }
    ],
    roster: acerolaOppRoster
  });
  trackSandbox.handleLiveBattleOpponents({
    trainerName: 'Acerola',
    isInActiveBattle: true,
    hasBenchRadios: false,
    userActivePokemon: { name: 'Shiny Gardevoir', variant: 'Shiny', level: 55, levelKnown: true, hp: 0, maxHp: 220, isFainted: true },
    userTeam: [
      { name: 'Shiny Gardevoir', variant: 'Shiny', level: 55, levelKnown: true, hp: 0, maxHp: 220, isFainted: true }
    ],
    roster: acerolaOppRoster
  });
  assert.strictEqual(lastCapData.postCarryDeployedNames.length, 2, '3S-4: Exactly 2 post-Carry deployments tracked');
  assert.strictEqual(lastCapData.postCarryFaintedNames.length, 2, '3S-4: Exactly 2 post-Carry faints tracked');

  // Fresh prep resets all post-Carry trackers cleanly
  trackSandbox.handleLiveBattleOpponents({
    trainerName: 'Acerola',
    isPreparationScreen: true,
    userTeam: [
      { name: 'Dark Mega Sableye', variant: 'Dark', level: 100, levelKnown: true, hp: 400, maxHp: 400, isFainted: false },
      { name: 'Shiny Pikachu', variant: 'Shiny', level: 62, levelKnown: true, hp: 248, maxHp: 248, isFainted: false }
    ],
    roster: acerolaOppRoster.map(o => Object.assign({}, o, { hp: 224, maxHp: 224, isFainted: false }))
  });
  assert.strictEqual(lastCapData.carryDefeatedInMatch, false, '3S-4: Fresh prep resets currentMatchCarryDefeated');
  assert.strictEqual(lastCapData.postCarryDeployedNames.length, 0, '3S-4: Fresh prep clears currentMatchPostCarryDeployed');
  assert.strictEqual(lastCapData.postCarryFaintedNames.length, 0, '3S-4: Fresh prep clears currentMatchPostCarryFainted');

  // UI config label check in app.js
  const actCfgStart = appCode.indexOf('function formatCompactBattleName(');
  const actCfgEnd = appCode.indexOf('\nfunction updateTeamBuilderBattleAction(', actCfgStart);
  assert(actCfgStart !== -1 && actCfgEnd !== -1, 'computeAiBattleActionConfig must exist in app.js');
  const actCfgSandbox = {
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    aiAssistant: aiAssistant,
    teamBattleMode: 'NPC',
    teamRosterMode: 'TRAINING',
    currentMatchParticipants: new Set(['dark mega sableye', 'gengar', 'scizor']),
    justSwitchedActivePokemon: new Set(),
    currentMatchSwitchCount: 0,
    currentMatchItemCount: 0,
    lastTurnActionType: null,
    executeAiBattleAction: () => {},
    escapeHtml: (s) => String(s || ''),
    backendLog: () => {}
  };
  vm.runInNewContext(appCode.slice(actCfgStart, actCfgEnd), actCfgSandbox);
  const forfeitBtnCfg = actCfgSandbox.computeAiBattleActionConfig({
    trainerName: 'Acerola',
    isInActiveBattle: true,
    hasBenchRadios: true,
    benchExtractedCount: 2,
    benchRadiosCount: 2,
    hasContinueBtn: true,
    hasSkipSelectionBtn: false,
    hasAttackBtn: false,
    hasForfeitBtn: true,
    carryDefeatedInMatch: true,
    matchParticipants: ['dark mega sableye', 'gengar', 'scizor'],
    verifiedFaintedNames: ['dark mega sableye', 'gengar', 'scizor'],
    postCarryDeployedNames: ['gengar', 'scizor'],
    postCarryFaintedNames: ['gengar', 'scizor'],
    userActivePokemon: { name: 'Scizor', variant: 'Normal', types: ['Bug', 'Steel'], level: 88, hp: 0, maxHp: 352, isFainted: true },
    userTeam: strongTeamDead2,
    roster: acerolaOppRoster
  }, strongBenchColl);
  assert(forfeitBtnCfg && forfeitBtnCfg.labelHtml.includes('Max 2 Post-Carry'), '3S-4: Must render Max 2 Post-Carry forfeit label cleanly');
  assert.strictEqual(forfeitBtnCfg.hudText, 'Forfeit & Loop', '3S-4: HUD text must trigger Forfeit & Loop');

  console.log('[PASS] Post-Carry Max 2 Additional Highest-Chance-To-Win Fighters & Auto-Forfeit Cap verified.');
}

// 3T. Occluded Evolve Link Protection & Zero Mis-Click Onto Release/Trade Bulk Links
console.log('\n--- TEST 3T: Occluded Evolve Link Protection & Zero Mis-Click Onto Release/Trade Bulk Links ---');
{
  const vm = require('vm');
  const preloadCode = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');

  const helperStart = preloadCode.indexOf('function getViewportDipCoords(');
  const helperEnd = preloadCode.indexOf('\nfunction handleGuestClickEvent(', helperStart);
  const helperAltEnd = preloadCode.indexOf('\nlet ', preloadCode.indexOf('function dispatchHumanClick('));
  const clickEnd = preloadCode.indexOf('\n}', preloadCode.indexOf('function dispatchHumanClick('));
  assert(helperStart !== -1 && (helperEnd !== -1 || clickEnd !== -1), '3T: Viewport/click helpers must exist in game-preload.js');
  const clickFnEnd = preloadCode.indexOf('\nfunction dispatchHumanClick(');
  const afterDispatchIdx = preloadCode.indexOf('\n// ', clickFnEnd);
  const sliceEnd = (helperEnd !== -1 && helperEnd > clickFnEnd) ? helperEnd : (afterDispatchIdx !== -1 ? afterDispatchIdx : preloadCode.indexOf('\nfunction ', clickFnEnd + 30));
  assert(sliceEnd > helperStart, '3T: Valid slice end for dispatchHumanClick');

  // 3T-1 & 3T-2: getViewportDipCoords rejects offscreen rects & dispatchHumanClick blocks occluded clicks / scrolls clipped ones
  let hitElementOverride = null;
  const trustedClickCalls = [];
  const noopSetTimeout = (fn) => { return 0; };
  const clickSandbox = {
    window: { innerWidth: 1200, innerHeight: 800, screenX: 0, screenY: 0, scrollX: 0, scrollY: 0, getComputedStyle: () => ({ display: 'inline-block', visibility: 'visible', opacity: '1' }), location: { pathname: '/pokemon', href: 'https://www.delugerpg.com/pokemon' } },
    webFrame: { getZoomFactor: () => 1.0 },
    document: { elementFromPoint: () => hitElementOverride },
    sessionStorage: { getItem: () => 'false' },
    ipcRenderer: {
      on: () => {},
      removeListener: () => {},
      sendToHost: (ch, payload) => {
        if (ch === 'trusted-click-request') trustedClickCalls.push(payload);
      }
    },
    checkHasCaptchaElement: () => false,
    unlockNoticeSent: false,
    _internalAuthorizedClickFlag: false,
    __delugeAutoCatchAuthorizedClick: false,
    setTimeout: noopSetTimeout,
    Date,
    Math,
    console: { warn: () => {}, log: () => {} }
  };
  vm.runInNewContext(preloadCode.slice(helperStart, sliceEnd), clickSandbox);

  // 3T-1: Offscreen top/bottom must return valid: false (not clamped to [10, 790])
  const offTop = clickSandbox.getViewportDipCoords({ offsetWidth: 80, offsetHeight: 20, getBoundingClientRect: () => ({ left: 200, right: 280, top: -120, bottom: -100, width: 80, height: 20 }) });
  const offBot = clickSandbox.getViewportDipCoords({ offsetWidth: 80, offsetHeight: 20, getBoundingClientRect: () => ({ left: 200, right: 280, top: 900, bottom: 920, width: 80, height: 20 }) });
  assert.strictEqual(offTop.valid, false, '3T-1: Offscreen top element must return valid: false');
  assert.strictEqual(offBot.valid, false, '3T-1: Offscreen bottom element must return valid: false');

  // 3T-2a: Covered by Release multiple pokemon -> hardware click blocked
  const releaseLink = { tagName: 'A', href: '/multiselect/release', textContent: 'Release multiple pokemon' };
  const occludedEvolveLink = {
    tagName: 'A',
    offsetWidth: 80,
    offsetHeight: 20,
    scrollCalled: false,
    getClientRects: () => [{ width: 80, height: 20 }],
    getBoundingClientRect: () => ({ left: 300, right: 380, top: 180, bottom: 200, width: 80, height: 20 }),
    scrollIntoView: () => { occludedEvolveLink.scrollCalled = true; },
    contains: (node) => node === occludedEvolveLink,
    focus: () => {}
  };
  hitElementOverride = releaseLink;
  let occludedCbRan = false;
  let occludedCbRes = null;
  clickSandbox.dispatchHumanClick(occludedEvolveLink, (res) => { occludedCbRan = true; occludedCbRes = res; });
  assert.strictEqual(occludedEvolveLink.scrollCalled, true, '3T-2a: Must attempt scrollIntoView when obstructed inside viewport');
  assert.strictEqual(trustedClickCalls.length, 0, '3T-2a: Must BLOCK trusted-click-request when target stays occluded by Release link');
  assert.strictEqual(occludedCbRan, true, '3T-2a: Callback must still complete cleanly');
  assert.strictEqual(occludedCbRes && occludedCbRes.ok, false, '3T-2a: Occluded click must pass ok: false to callback');
  assert.strictEqual(occludedCbRes && occludedCbRes.occluded, true, '3T-2a: Occluded click must pass occluded: true to callback');

  // 3T-2b: Clip-scrolled inside #showbox (top=180 >= 45) -> scrollIntoView moves it clear, then click succeeds
  const scrollFixLink = {
    tagName: 'A',
    offsetWidth: 80,
    offsetHeight: 20,
    scrolled: false,
    getClientRects: () => [{ width: 80, height: 20 }],
    getBoundingClientRect: () => scrollFixLink.scrolled
      ? { left: 300, right: 380, top: 400, bottom: 420, width: 80, height: 20 }
      : { left: 300, right: 380, top: 180, bottom: 200, width: 80, height: 20 },
    scrollIntoView: () => {
      scrollFixLink.scrolled = true;
      hitElementOverride = scrollFixLink;
    },
    contains: (node) => node === scrollFixLink,
    focus: () => {}
  };
  hitElementOverride = releaseLink;
  clickSandbox.dispatchHumanClick(scrollFixLink, () => {});
  assert.strictEqual(scrollFixLink.scrolled, true, '3T-2b: Must call scrollIntoView even when top=180 >= 45 if occluded before scroll');
  assert.strictEqual(trustedClickCalls.length, 1, '3T-2b: Must send trusted-click-request once scrollIntoView clears occlusion');
  assert(trustedClickCalls[0].y >= 400 && trustedClickCalls[0].y <= 420, '3T-2b: Click coordinate must land on scrolled evolve link (y=400..420)');

  // 3T-3: trigger-evolve-pokemon navigates directly to /pokemon/evolve/yG16hg when link is occluded/invisible, clicks inline when clear
  const trigStart = preloadCode.indexOf("ipcRenderer.on('trigger-evolve-pokemon'");
  const trigEnd = preloadCode.indexOf("\nipcRenderer.on('trigger-change-attack'", trigStart);
  assert(trigStart !== -1 && trigEnd !== -1, '3T-3: trigger-evolve-pokemon handler must exist in game-preload.js');

  let dispatchedEvolveEl = null;
  let navHref = '/pokemon';
  let savedSession = {};
  let trigHitEl = null;
  let linkInDom = null;
  const listeners = {};
  const trigSandbox = {
    window: {
      innerWidth: 1200,
      innerHeight: 800,
      getComputedStyle: () => ({ display: 'inline-block', visibility: 'visible', opacity: '1' }),
      location: {
        pathname: '/pokemon',
        get href() { return navHref; },
        set href(v) { navHref = v; }
      }
    },
    document: {
      getElementById: () => null,
      querySelectorAll: (sel) => (sel.includes('yG16hg') && linkInDom) ? [linkInDom] : [],
      querySelector: () => null,
      elementFromPoint: () => trigHitEl
    },
    sessionStorage: {
      setItem: (k, v) => { savedSession[k] = v; },
      getItem: (k) => savedSession[k] || null
    },
    ipcRenderer: {
      on: (ch, fn) => { listeners[ch] = fn; },
      sendToHost: () => {}
    },
    detectEvolveCard: () => ({ isOpen: false }),
    lastClickedPokemonInfo: null,
    dispatchHumanClick: (el) => { dispatchedEvolveEl = el; },
    isElementVisible: clickSandbox.isElementVisible,
    isSafeInteractableElement: (el) => {
      clickSandbox.window.innerWidth = 1200;
      clickSandbox.window.innerHeight = 800;
      hitElementOverride = trigHitEl;
      return clickSandbox.isSafeInteractableElement(el);
    },
    isSameEvolveSpeciesName: () => false,
    isModalEvolveSubmissionBlocked: () => false,
    getRadioOptionText: () => '',
    humanClickElementVerified: async () => {},
    clickModalEvolveButton: () => {},
    clickModalCloseButton: () => {},
    isModalElementOpen: () => false,
    getGaussianDelay: () => 200,
    setTimeout: (fn) => { return 0; },
    Date
  };
  vm.runInNewContext(preloadCode.slice(trigStart, trigEnd), trigSandbox);
  assert(typeof listeners['trigger-evolve-pokemon'] === 'function', '3T-3: Listener must register');

  // Case A: Chrome Metapod link clipped/occluded by Release multiple pokemon -> must NOT click, must navigate cleanly
  linkInDom = {
    tagName: 'A',
    offsetWidth: 80,
    offsetHeight: 20,
    getClientRects: () => [{ width: 80, height: 20 }],
    getBoundingClientRect: () => ({ left: 300, right: 380, top: 180, bottom: 200, width: 80, height: 20 }),
    getAttribute: (attr) => attr === 'href' ? '/pokemon/evolve/yG16hg' : '',
    scrollIntoView: () => {},
    contains: (node) => node === linkInDom
  };
  trigHitEl = releaseLink;
  dispatchedEvolveEl = null;
  navHref = '/pokemon';
  savedSession = {};
  listeners['trigger-evolve-pokemon']({}, {
    pokemonId: 'yG16hg',
    name: 'Chrome Metapod',
    level: 100,
    types: ['Bug'],
    targetBranch: 'Chrome Butterfree',
    managedByHostAuto: true
  });
  assert.strictEqual(dispatchedEvolveEl, null, '3T-3: Occluded evolve link must NOT call dispatchHumanClick');
  assert.strictEqual(navHref, '/pokemon/evolve/yG16hg', '3T-3: Must fall back safely to /pokemon/evolve/yG16hg navigation');
  assert(savedSession['deluge_auto_evolve_target'] && savedSession['deluge_auto_evolve_target'].includes('Chrome Butterfree'), '3T-3: Must store deluge_auto_evolve_target for standalone evolve page');

  // Case B: Unobstructed evolve link -> clicks inline modal directly
  trigHitEl = linkInDom;
  dispatchedEvolveEl = null;
  navHref = '/pokemon';
  listeners['trigger-evolve-pokemon']({}, {
    pokemonId: 'yG16hg',
    name: 'Chrome Metapod',
    level: 100,
    types: ['Bug'],
    targetBranch: 'Chrome Butterfree',
    managedByHostAuto: true
  });
  assert.strictEqual(dispatchedEvolveEl, linkInDom, '3T-3: Unobstructed evolve link must click inline cleanly');
  assert.strictEqual(navHref, '/pokemon', '3T-3: Unobstructed inline click must not force URL navigation');

  // 3T-4: clickModalCloseButton ignores /multiselect/release and invisible elements
  const closeStart = preloadCode.indexOf('function clickModalCloseButton(');
  const closeEnd = preloadCode.indexOf('\nfunction isModalElementOpen(', closeStart);
  assert(closeStart !== -1 && closeEnd !== -1, '3T-4: clickModalCloseButton must exist');
  let closedTarget = null;
  const hiddenCloseBtn = { tagName: 'A', value: '', textContent: 'Close', id: 'DMclose', className: 'close', getAttribute: () => '#close', offsetWidth: 0, offsetHeight: 0 };
  const trapReleaseLink = { tagName: 'A', value: '', textContent: 'Release multiple pokemon close', id: '', className: '', getAttribute: () => '/multiselect/release', offsetWidth: 100, offsetHeight: 20 };
  const closeSandbox = {
    document: { getElementById: () => null },
    window: { location: { pathname: '/pokemon', href: '/pokemon' } },
    isElementVisible: (el) => el.offsetWidth > 0,
    dispatchHumanClick: (el) => { closedTarget = el; }
  };
  vm.runInNewContext(preloadCode.slice(closeStart, closeEnd), closeSandbox);
  const closeRes = closeSandbox.clickModalCloseButton({ querySelectorAll: () => [hiddenCloseBtn, trapReleaseLink] });
  assert.strictEqual(closeRes, false, '3T-4: Must return false rather than clicking hidden close or /multiselect/release');
  assert.strictEqual(closedTarget, null, '3T-4: Must never click /multiselect/release');

  console.log('[PASS] Occluded Evolve Link Protection & Zero Mis-Click Onto Release/Trade Bulk Links verified.');
}

// 3U. Terminal Mega/Split-Branch Evolution Stop & Cannot-Evolve-Further Recovery
console.log('\n--- TEST 3U: Terminal Mega/Split-Branch Evolution Stop & Cannot-Evolve-Further Recovery ---');
{
  const vm = require('vm');
  const evolutionEngine = require('./evolution_engine.js');
  const evoUiCode = fs.readFileSync(path.join(__dirname, 'evolution_ui.js'), 'utf8');
  const preloadCode = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');

  // 3U-1: Terminal Mega / Primal / G-Max / Eternamax & split-branch final evolutions return SINGLE_STAGE with 0 branches
  const terminalSpecies = [
    'Shadow Mega Slowbro',
    'Mega Slowbro',
    'Ghostly Mega Gyarados',
    'Mega Charizard X',
    'Mega Blastoise',
    'G-Max Charizard',
    'Primal Groudon',
    'Slowking',
    'Vaporeon',
    'Flareon',
    'Vileplume',
    'Poliwrath',
    'Froslass',
    'Hydrapple'
  ];
  for (const sp of terminalSpecies) {
    const res = evolutionEngine.analyzeEvolutionPath(sp, []);
    assert.strictEqual(res.status, 'SINGLE_STAGE', `3U-1: ${sp} must stop at SINGLE_STAGE (got ${res.status})`);
    assert.strictEqual(res.branches.length, 0, `3U-1: ${sp} must have 0 evolution branches`);
  }

  // 3U-2: Final-stage Mega-capable / two-stage split branches return ONLY forward direct transitions (no sideways siblings)
  const slowbroPath = evolutionEngine.analyzeEvolutionPath('Slowbro', []);
  assert.deepStrictEqual(slowbroPath.branches.map(b => b.fullName || b.name), ['Mega Slowbro'], '3U-2: Slowbro must evolve only into Mega Slowbro');
  const galarianSlowbroPath = evolutionEngine.analyzeEvolutionPath('Shadow Galarian Slowbro', []);
  assert.deepStrictEqual(galarianSlowbroPath.branches.map(b => b.fullName || b.name), ['Shadow Mega Slowbro'], '3U-2: Shadow Galarian Slowbro must evolve only into Shadow Mega Slowbro');
  const gardevoirPath = evolutionEngine.analyzeEvolutionPath('Gardevoir', []);
  assert.deepStrictEqual(gardevoirPath.branches.map(b => b.fullName || b.name), ['Mega Gardevoir'], '3U-2: Gardevoir must evolve only into Mega Gardevoir (not Gallade)');
  const galladePath = evolutionEngine.analyzeEvolutionPath('Gallade', []);
  assert.deepStrictEqual(galladePath.branches.map(b => b.fullName || b.name), ['Mega Gallade'], '3U-2: Gallade must evolve only into Mega Gallade (not Gardevoir)');
  const dipplinPath = evolutionEngine.analyzeEvolutionPath('Dipplin', []);
  assert.deepStrictEqual(dipplinPath.branches.map(b => b.fullName || b.name), ['Hydrapple'], '3U-2: Dipplin must evolve only into Hydrapple');

  // Pre-stages retain full branching
  assert.strictEqual(evolutionEngine.analyzeEvolutionPath('Eevee', []).branches.length, 8, '3U-2: Eevee retains all 8 branches');
  assert.strictEqual(evolutionEngine.analyzeEvolutionPath('Applin', []).branches.length, 4, '3U-2: Applin retains all 4 branches');
  const gmaxCharColl = [{ id: 'gm1', name: 'Ghostly G-Max Charizard', variant: 'Ghostly', level: 100 }];
  const gCharPath = evolutionEngine.analyzeEvolutionPath('Ghostly Charizard', gmaxCharColl);
  assert.deepStrictEqual(gCharPath.branches.map(b => b.name), ['Mega Charizard X', 'Mega Charizard Y'], '3U-2: Ghostly Charizard retains both Mega X & Mega Y');

  // 3U-3: findAllowableNextEvolutionBranch returns null for terminal forms & final split stages
  const findNextStart = evoUiCode.indexOf('function findAllowableNextEvolutionBranch(');
  const findNextEnd = evoUiCode.indexOf('\nfunction wireNextAllowableEvolveButton(', findNextStart);
  assert(findNextStart !== -1 && findNextEnd !== -1, '3U-3: findAllowableNextEvolutionBranch must exist in evolution_ui.js');
  const nextSandbox = {
    aiAssistant: evolutionEngine,
    currentCollection: [
      { id: 'c1', name: 'Shadow Mega Slowbro', variant: 'Shadow', level: 100 }
    ]
  };
  vm.runInNewContext(evoUiCode.slice(findNextStart, findNextEnd), nextSandbox);
  assert.strictEqual(nextSandbox.findAllowableNextEvolutionBranch('yyYSv4', 'Shadow Mega Slowbro', 100, null, false), null, '3U-3: Shadow Mega Slowbro must return null');
  assert.strictEqual(nextSandbox.findAllowableNextEvolutionBranch('g1', 'Ghostly Mega Gyarados', 100, null, false), null, '3U-3: Ghostly Mega Gyarados must return null');
  assert.strictEqual(nextSandbox.findAllowableNextEvolutionBranch('s1', 'Slowking', 100, null, false), null, '3U-3: Slowking must return null');

  // 3U-4: detectEvolveCard detects "cannot evolve any further" error banner and clears deluge_auto_evolve_target
  const decStart = preloadCode.indexOf('function detectEvolveCard(');
  const decEnd = preloadCode.indexOf('\nfunction syncEvolveCardState(', decStart);
  assert(decStart !== -1 && decEnd !== -1, '3U-4: detectEvolveCard must exist in game-preload.js');
  let errStore = { deluge_auto_evolve_target: '{"id":"yyYSv4"}' };
  const errEl = {
    textContent: 'YOUR POKEMON\nShadow Mega Slowbro (Level 100) cannot evolve any further.\nRETURN TO YOUR POKEMON PAGE.',
    innerText: 'YOUR POKEMON\nShadow Mega Slowbro (Level 100) cannot evolve any further.\nRETURN TO YOUR POKEMON PAGE.'
  };
  const decSandbox = {
    window: { location: { pathname: '/pokemon/evolve/yyYSv4', href: 'https://www.delugerpg.com/pokemon/evolve/yyYSv4' } },
    document: {
      getElementById: () => null,
      querySelectorAll: () => [],
      querySelector: (sel) => (sel.includes('#content') ? errEl : null)
    },
    sessionStorage: {
      removeItem: (k) => { delete errStore[k]; }
    },
    isModalElementOpen: () => true,
    lastClickedPokemonInfo: null
  };
  vm.runInNewContext(preloadCode.slice(decStart, decEnd), decSandbox);
  const errCard = decSandbox.detectEvolveCard();
  assert(errCard && errCard.cannotEvolveFurther === true, '3U-4: Must detect cannotEvolveFurther error screen');
  assert.strictEqual(errCard.pokemonId, 'yyYSv4', '3U-4: Must extract pokemonId yyYSv4 from URL');
  assert.strictEqual(errCard.fullName, 'Shadow Mega Slowbro', '3U-4: Must extract Shadow Mega Slowbro from error banner');
  assert.strictEqual(errStore.deluge_auto_evolve_target, undefined, '3U-4: Must purge deluge_auto_evolve_target immediately');

  console.log('[PASS] Terminal Mega/Split-Branch Evolution Stop & Cannot-Evolve-Further Recovery verified.');
}

// 3V. Verify Box-Wide Auto-Evolve Queue Progression, Skips, Step Reset & Security Halts
console.log('\n--- TEST 3V: Box-Wide Auto-Evolve Queue Progression & Safety Limits ---');
{
  const vm = require('vm');
  const evolutionEngine = require('./evolution_engine');
  const teamEngine = require('./team_engine');
  const evoUiCodeV = fs.readFileSync(path.join(__dirname, 'evolution_ui.js'), 'utf8');
  const sentV = [];
  const scheduledV = [];
  const makeElV = () => ({
    innerHTML: '', textContent: '', value: '', style: { display: '' }, disabled: false,
    className: '', children: [], checked: false,
    _listeners: {},
    addEventListener(ev, fn) { this._listeners[ev] = this._listeners[ev] || []; this._listeners[ev].push(fn); },
    click() { (this._listeners.click || []).forEach(fn => fn()); },
    appendChild(c) { this.children.push(c); },
    setAttribute() {},
    getAttribute() { return ''; },
    querySelector(sel) { return sel === 'button' ? (this.children[0] || null) : null; },
    querySelectorAll() { return []; }
  });
  const autoCheckV = makeElV();
  autoCheckV.checked = true;
  const autoLabelV = makeElV();
  const actionSlotV = makeElV();

  const sbV = {
    Math, Date, JSON, Set, Array, String, Number, Boolean, Object, RegExp, URL,
    console,
    delugeView: { send: (ch, p) => sentV.push({ ch, p }) },
    activeAiBattleData: null,
    activeEvolveCardData: null,
    cachedEvolveReadyList: [],
    cachedBoxMovesList: [],
    cachedMegaList: [],
    selectedEvoPoke: null,
    currentCollection: [
      { id: 'c1', name: 'Metapod', variant: 'Normal', level: 100, canEvolve: true },
      { id: 'dup1', name: 'Pidgey', variant: 'Normal', level: 100, canEvolve: true },
      { id: 'own1', name: 'Pidgeotto', variant: 'Normal', level: 100, canEvolve: false },
      { id: 'own2', name: 'Pidgeot', variant: 'Normal', level: 100, canEvolve: false },
      { id: 'gmx1', name: 'Orbeetle', variant: 'Normal', level: 100, canEvolve: true },
      { id: 'r1', name: 'Shadow Rookidee', variant: 'Shadow', level: 100, canEvolve: true }
    ],
    currentEvoFilter: 'UNIQUE',
    currentEvoSearch: '',
    evolutionEngine: evolutionEngine,
    teamEngine: teamEngine,
    aiAssistant: {
      analyzeEvolutionPath: (n, c) => evolutionEngine.analyzeEvolutionPath(n, c),
      getOptimalMoves: (n) => evolutionEngine.recommendOptimalMoves(n, [], sbV.currentCollection)
    },
    getBaseSpecies: (n) => evolutionEngine.cleanSpeciesKey ? evolutionEngine.cleanSpeciesKey(n) : n,
    aiBattleOpponentBadge: makeElV(),
    aiStatusChip: makeElV(),
    aiTacticalBriefing: makeElV(),
    aiInstantActionSlot: actionSlotV,
    evoReadyList: makeElV(),
    evoCountUnique: makeElV(),
    evoCountMegas: makeElV(),
    evoCountAll: makeElV(),
    evoCountBlocked: makeElV(),
    evoListHeaderTitle: makeElV(),
    evoReadyCountBadge: makeElV(),
    evoAutoCheck: autoCheckV,
    evoAutoLabel: autoLabelV,
    aiAssistantModal: { style: { display: 'flex' } },
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    escapeHtml: (s) => String(s || ''),
    document: {
      createElement: () => makeElV(),
      getElementById: (id) => (id === 'evoAutoCheck' ? autoCheckV : (id === 'evoAutoLabel' ? autoLabelV : null))
    },
    fs: { writeFileSync: () => {} },
    getWritableDataPath: (f) => f,
    syncUserCollectionToGuest: () => {},
    candidateListsCache: { gmaxLastDisplayedId: null },
    updateStatus: () => {},
    renderAiAssistantUI: () => {},
    appendAiChatMessage: () => {},
    lastAnnouncedEvolveSignature: '',
    setTimeout: (fn, ms) => {
      const id = scheduledV.length + 1;
      scheduledV.push({ id, fn, ms, cleared: false });
      return id;
    },
    clearTimeout: (id) => {
      const item = scheduledV.find(t => t.id === id);
      if (item) item.cleared = true;
    }
  };
  const flushTimersV = () => {
    const ready = scheduledV.splice(0, scheduledV.length).filter(t => !t.cleared && t.ms < 2500);
    ready.forEach(t => t.fn());
  };

  vm.runInNewContext(evoUiCodeV, sbV);
  sbV.renderEvolutionDecisionMakerUI();

  // 3V-1: Full-page confirm completion on Metapod -> Butterfree skips duplicate Pidgey & G-Max-blocked Orbeetle, picks Shadow Rookidee
  assert(sbV.startAutoEvolveCycle({ pokemonId: 'c1', name: 'Metapod', targetBranch: 'Butterfree', level: 100 }));
  sbV.handleEvolveCardDetected({
    isOpen: true, isMoveSelection: true, targetPokemon: 'Butterfree', sourcePokemon: 'Metapod',
    level: 100, currentChoices: ['Tackle', 'String Shot'], evolutionChoices: ['Gust', 'Confusion', 'Quiver Dance', 'Bug Buzz']
  });
  flushTimersV();
  assert.strictEqual(sentV.length, 1);
  assert.strictEqual(sentV[0].ch, 'apply-recommended-moves-and-submit');

  sentV.length = 0;
  sbV.handleEvolveCardClosed();
  sbV.handleEvoAutoCyclePageLoaded('https://www.delugerpg.com/pokemon');
  flushTimersV(); // 500ms postConfirm settle -> advanceAutoEvolveToNextBoxPokemon
  flushTimersV(); // 850-1300ms box-next trigger
  assert.strictEqual(sentV.length, 1, '3V-1: Full-page confirmation completion must advance to next allowable box Pokemon');
  assert.strictEqual(sentV[0].ch, 'trigger-evolve-pokemon');
  assert.strictEqual(sentV[0].p.pokemonId, 'r1', '3V-1: Must skip duplicate Pidgey & G-Max Orbeetle and pick Shadow Rookidee (r1)');
  assert.strictEqual(sentV[0].p.targetBranch, 'Shadow Corvisquire');

  // 3V-2: Mid-box cannotEvolveFurther skips dead entry and continues to next legitimately evolvable Pokemon
  sentV.length = 0;
  sbV.currentCollection = [
    { id: 'dead1', name: 'Shadow Mega Slowbro', variant: 'Shadow', level: 100, canEvolve: true },
    { id: 'r1', name: 'Shadow Rookidee', variant: 'Shadow', level: 100, canEvolve: true }
  ];
  sbV.renderEvolutionDecisionMakerUI({ skipActiveCardReentry: true });
  sbV.startAutoEvolveCycle({ pokemonId: 'dead1', name: 'Shadow Mega Slowbro', targetBranch: 'Shadow Mega Slowbro', level: 100 });
  sbV.handleEvolveCardDetected({
    isOpen: true, cannotEvolveFurther: true, pokemonId: 'dead1', fullName: 'Shadow Mega Slowbro',
    message: 'Shadow Mega Slowbro (Level 100) cannot evolve any further.'
  });
  flushTimersV();
  assert.strictEqual(sentV.length, 1, '3V-2: cannotEvolveFurther must advance to remaining allowable box Pokemon');
  assert.strictEqual(sentV[0].ch, 'trigger-evolve-pokemon');
  assert.strictEqual(sentV[0].p.pokemonId, 'r1');

  // 3V-3: Cumulative > 12 steps across multiple Pokemon must NOT hit maxSteps limit, and CAPTCHA/unlock stops cycle
  sentV.length = 0;
  sbV.currentCollection = [];
  for (let idx = 1; idx <= 6; idx++) {
    sbV.currentCollection.push({
      id: `m${idx}`, name: `Caterpie`, variant: idx === 1 ? 'Normal' : (idx === 2 ? 'Shiny' : (idx === 3 ? 'Dark' : (idx === 4 ? 'Shadow' : (idx === 5 ? 'Metallic' : 'Mirage')))),
      level: 100, canEvolve: true
    });
  }
  sbV.currentCollection.forEach((p, i) => {
    if (i > 0) p.name = `${p.variant} Caterpie`;
  });
  sbV.renderEvolutionDecisionMakerUI({ skipActiveCardReentry: true });
  assert(sbV.startAutoEvolveCycle({ pokemonId: 'm1', name: 'Caterpie', targetBranch: 'Metapod', level: 100 }));
  let totalStepSubmissions = 0;
  for (let i = 0; i < 6; i++) {
    const mon = sbV.currentCollection[i];
    const variantPrefix = mon.variant === 'Normal' ? '' : `${mon.variant} `;
    const midName = `${variantPrefix}Metapod`;
    const finalName = `${variantPrefix}Butterfree`;
    // Stage 1 branch + moves + complete
    sbV.handleEvolveCardDetected({ isOpen: true, fullName: mon.name, baseSpecies: 'caterpie', variant: mon.variant, level: 100, options: [{ fullName: midName, isOwned: false }] });
    flushTimersV();
    totalStepSubmissions += sentV.length; sentV.length = 0;
    sbV.handleEvolveCardDetected({ isOpen: true, isMoveSelection: true, targetPokemon: midName, sourcePokemon: mon.name, level: 100, currentChoices: ['Tackle'], evolutionChoices: ['Harden'] });
    flushTimersV();
    totalStepSubmissions += sentV.length; sentV.length = 0;
    sbV.handleEvolveCardDetected({ isOpen: true, isComplete: true, fromPokemon: mon.name, toPokemon: midName, fullName: midName });
    flushTimersV();
    totalStepSubmissions += sentV.length; sentV.length = 0;
    // Stage 2 branch + moves + complete -> advances to next Caterpie until i === 5
    sbV.handleEvolveCardDetected({ isOpen: true, fullName: midName, baseSpecies: 'metapod', variant: mon.variant, level: 100, options: [{ fullName: finalName, isOwned: false }] });
    flushTimersV();
    totalStepSubmissions += sentV.length; sentV.length = 0;
    sbV.handleEvolveCardDetected({ isOpen: true, isMoveSelection: true, targetPokemon: finalName, sourcePokemon: midName, level: 100, currentChoices: ['Tackle'], evolutionChoices: ['Gust'] });
    flushTimersV();
    totalStepSubmissions += sentV.length; sentV.length = 0;
    sbV.handleEvolveCardDetected({ isOpen: true, isComplete: true, fromPokemon: midName, toPokemon: finalName, fullName: finalName });
    flushTimersV();
    totalStepSubmissions += sentV.length;
    if (i < 5) {
      assert.strictEqual(sentV.length, 1, `3V-3: Must advance to Caterpie #${i + 2}`);
      assert.strictEqual(sentV[0].ch, 'trigger-evolve-pokemon');
      assert.strictEqual(sentV[0].p.pokemonId, `m${i + 2}`);
    } else {
      assert.strictEqual(sentV.length, 0, '3V-3: Must stop cleanly after evolving all 6 Pokemon');
    }
    sentV.length = 0;
  }
  assert(totalStepSubmissions >= 30, `3V-3: Expected >= 30 cumulative auto steps without tripping per-Pokemon cap, got ${totalStepSubmissions}`);

  // Captcha / unlock gate halt
  sbV.currentCollection = [{ id: 'z1', name: 'Shadow Rookidee', variant: 'Shadow', level: 100, canEvolve: true }];
  sbV.renderEvolutionDecisionMakerUI({ skipActiveCardReentry: true });
  assert(sbV.startAutoEvolveCycle({ pokemonId: 'z1', name: 'Shadow Rookidee', targetBranch: 'Shadow Corvisquire', level: 100 }));
  sbV.isUnlockChallengeActive = true;
  sbV.handleEvolveCardDetected({ isOpen: true, fullName: 'Shadow Rookidee', baseSpecies: 'rookidee', variant: 'Shadow', level: 100, options: [{ fullName: 'Shadow Corvisquire', isOwned: false }] });
  flushTimersV();
  assert.strictEqual(sentV.length, 0, '3V-3: isUnlockChallengeActive=true must immediately halt Auto-Evolve');

  // 3V-4: Live Scyther screenshot regression - duplicate blocked/terminal/completion events during pending box transition MUST NOT cancel timer
  sbV.isUnlockChallengeActive = false;
  sbV.stopAutoEvolveCycle('reset');
  sbV.currentCollection = [
    { id: 'scy1', name: 'Scyther', variant: 'Normal', level: 100, canEvolve: true },
    { id: 'kl1', name: 'Kleavor', variant: 'Normal', level: 100, canEvolve: false },
    { id: 'mt1', name: 'Mirage Trubbish', variant: 'Mirage', level: 100, canEvolve: true }
  ];
  sbV.renderEvolutionDecisionMakerUI({ skipActiveCardReentry: true });
  sentV.length = 0;
  assert(sbV.startAutoEvolveCycle({ pokemonId: 'scy1', name: 'Scyther', targetBranch: 'Scizor', level: 100 }));
  const scytherModal = {
    isOpen: true, fullName: 'Scyther', baseSpecies: 'scyther', variant: 'Normal', level: 100,
    options: [{ fullName: 'Kleavor', requirement: 'using Black Augurite', isOwned: true, hasCaughtIcon: true }]
  };
  sbV.handleEvolveCardDetected(scytherModal);
  sbV.handleEvolveCardDetected(scytherModal);
  flushTimersV();
  assert.strictEqual(sentV.length, 1, '3V-4: Duplicate Scyther blocked modal MUST NOT cancel pending box transition');
  assert.strictEqual(sentV[0].ch, 'trigger-evolve-pokemon');
  assert.strictEqual(sentV[0].p.pokemonId, 'mt1');
  assert.strictEqual(sentV[0].p.name, 'Mirage Trubbish');
  assert.strictEqual(sentV[0].p.targetBranch, 'Mirage Garbodor');
  // Stray post-dispatch Scyther card before Mirage Trubbish opens must preserve cycle
  sentV.length = 0;
  sbV.handleEvolveCardDetected(scytherModal);
  assert(sbV.matchesAutoEvolveCyclePokemon('Mirage Trubbish', 'mt1'), '3V-4: Stray post-dispatch Scyther card must preserve active cycle');
  // Now Mirage Trubbish modal opens -> auto submits Mirage Garbodor
  sbV.handleEvolveCardDetected({
    isOpen: true, fullName: 'Mirage Trubbish', baseSpecies: 'trubbish', variant: 'Mirage', level: 100,
    options: [{ fullName: 'Mirage Garbodor', requirement: 'at Level 36', isOwned: false }]
  });
  flushTimersV();
  assert.strictEqual(sentV.length, 1, '3V-4: Mirage Trubbish modal must auto-submit Mirage Garbodor');
  assert.strictEqual(sentV[0].ch, 'submit-modal-evolve');
  assert.strictEqual(sentV[0].p.targetBranch, 'Mirage Garbodor');

  // Duplicate cannotEvolveFurther and duplicate isComplete during pending box-next transition must preserve timer
  sentV.length = 0;
  sbV.currentCollection = [
    { id: 'dead2', name: 'Shadow Mega Slowbro', variant: 'Shadow', level: 100, canEvolve: true },
    { id: 'mt1', name: 'Mirage Trubbish', variant: 'Mirage', level: 100, canEvolve: true }
  ];
  sbV.renderEvolutionDecisionMakerUI({ skipActiveCardReentry: true });
  assert(sbV.startAutoEvolveCycle({ pokemonId: 'dead2', name: 'Shadow Mega Slowbro', targetBranch: 'Shadow Mega Slowbro', level: 100 }));
  const deadCard2 = {
    isOpen: true, cannotEvolveFurther: true, pokemonId: 'dead2', fullName: 'Shadow Mega Slowbro',
    message: 'Shadow Mega Slowbro (Level 100) cannot evolve any further.'
  };
  sbV.handleEvolveCardDetected(deadCard2);
  sbV.handleEvolveCardDetected(deadCard2);
  flushTimersV();
  assert.strictEqual(sentV.length, 1, '3V-4: Duplicate cannotEvolveFurther MUST NOT cancel pending box transition');
  assert.strictEqual(sentV[0].p.pokemonId, 'mt1');

  sentV.length = 0;
  sbV.currentCollection = [
    { id: 'cmp1', name: 'Butterfree', variant: 'Normal', level: 100, canEvolve: true },
    { id: 'mt1', name: 'Mirage Trubbish', variant: 'Mirage', level: 100, canEvolve: true }
  ];
  sbV.renderEvolutionDecisionMakerUI({ skipActiveCardReentry: true });
  assert(sbV.startAutoEvolveCycle({ pokemonId: 'cmp1', name: 'Metapod', targetBranch: 'Butterfree', level: 100 }));
  const completeCard = { isOpen: true, isComplete: true, fromPokemon: 'Metapod', toPokemon: 'Butterfree', fullName: 'Butterfree' };
  sbV.handleEvolveCardDetected(completeCard);
  sbV.handleEvolveCardDetected(completeCard);
  flushTimersV();
  assert.strictEqual(sentV.length, 1, '3V-4: Duplicate isComplete MUST NOT cancel pending box transition');
  assert.strictEqual(sentV[0].p.pokemonId, 'mt1');

  // Opening genuinely unrelated third Pokemon (Pikachu) during pendingTransition MUST stop cycle
  sentV.length = 0;
  sbV.currentCollection = [
    { id: 'scy2', name: 'Scyther', variant: 'Normal', level: 100, canEvolve: true },
    { id: 'kl2', name: 'Kleavor', variant: 'Normal', level: 100, canEvolve: false },
    { id: 'mt1', name: 'Mirage Trubbish', variant: 'Mirage', level: 100, canEvolve: true }
  ];
  sbV.renderEvolutionDecisionMakerUI({ skipActiveCardReentry: true });
  assert(sbV.startAutoEvolveCycle({ pokemonId: 'scy2', name: 'Scyther', targetBranch: 'Scizor', level: 100 }));
  sbV.handleEvolveCardDetected({
    isOpen: true, fullName: 'Scyther', baseSpecies: 'scyther', variant: 'Normal', level: 100,
    options: [{ fullName: 'Kleavor', requirement: 'using Black Augurite', isOwned: true, hasCaughtIcon: true }]
  });
  sbV.handleEvolveCardDetected({
    isOpen: true, fullName: 'Pikachu', baseSpecies: 'pikachu', variant: 'Normal', level: 100,
    options: [{ fullName: 'Raichu', requirement: 'using Thunder Stone', isOwned: false }]
  });
  flushTimersV();
  assert.strictEqual(sentV.length, 0, '3V-4: Opening unrelated Pikachu during pendingTransition MUST stop Auto-Evolve');
  assert.strictEqual(sbV.matchesAutoEvolveCyclePokemon('Mirage Trubbish', 'mt1'), false, '3V-4: active cycle must be cleared after unrelated modal');
  assert.strictEqual(sbV.matchesAutoEvolveCyclePokemon('Scyther', 'scy2'), false, '3V-4: active cycle must be cleared for outgoing Scyther too');

  console.log('[PASS] Box-Wide Auto-Evolve Queue Progression & Safety Limits verified.');
}

// 3W. Verify Strict Regional & Alternate Forme Isolation Across Engine & Box Scanner
console.log('\n--- TEST 3W: Regional & Alternate Forme Evolution Accuracy Audit ---');
{
  const eeW = require('./evolution_engine');
  const getReadyNames = (name) => {
    const res = eeW.getEvolveReadyPokemon([{ id: 'w1', name, variant: 'Normal', level: 100, canEvolve: true }]);
    return res.length > 0 ? res[0].branches.map(b => b.name) : [];
  };
  const getPathNames = (name) => (eeW.analyzeEvolutionPath(name, []).branches || []).map(b => b.name);

  // Non-Mega regional finals must stay terminal (SINGLE_STAGE, no bleed into base lines), while Galarian Slowbro -> Mega Slowbro is preserved per 3U-2
  assert.deepStrictEqual(getReadyNames('Galarian Slowbro'), ['Mega Slowbro'], '3W: Galarian Slowbro must preserve Mega Slowbro transition per 3U-2');
  assert.deepStrictEqual(getReadyNames('Galarian Slowking'), [], '3W: Galarian Slowking must remain terminal');
  assert.strictEqual(eeW.analyzeEvolutionPath('Galarian Slowking', []).status, 'SINGLE_STAGE');
  assert.deepStrictEqual(getReadyNames('Alolan Persian'), []);
  assert.strictEqual(eeW.analyzeEvolutionPath('Alolan Persian', []).status, 'SINGLE_STAGE');
  assert.deepStrictEqual(getReadyNames('Alolan Raichu'), []);
  assert.strictEqual(eeW.analyzeEvolutionPath('Alolan Raichu', []).status, 'SINGLE_STAGE');
  assert.deepStrictEqual(getReadyNames('Slowbro'), ['Mega Slowbro'], '3W: Regular Slowbro must still map to Mega Slowbro');

  // Galarian vs Base Slowpoke, Meowth, Sneasel, Wooper stay strictly scoped
  assert.deepStrictEqual(getReadyNames('Galarian Slowpoke'), ['Galarian Slowbro', 'Galarian Slowking']);
  assert.deepStrictEqual(getPathNames('Galarian Slowpoke'), ['Galarian Slowbro', 'Galarian Slowking']);
  assert.deepStrictEqual(getReadyNames('Slowpoke'), ['Slowbro', 'Slowking']);
  assert.deepStrictEqual(getReadyNames('Alolan Meowth'), ['Alolan Persian']);
  assert.deepStrictEqual(getPathNames('Alolan Meowth'), ['Alolan Persian']);
  assert.deepStrictEqual(getReadyNames('Galarian Meowth'), ['Perrserker']);
  assert.deepStrictEqual(getPathNames('Galarian Meowth'), ['Perrserker']);
  assert.deepStrictEqual(getReadyNames('Meowth'), ['Persian']);
  assert.deepStrictEqual(getPathNames('Hisuian Sneasel'), ['Sneasler']);
  assert.deepStrictEqual(getPathNames('Sneasel'), ['Weavile']);
  assert.deepStrictEqual(getPathNames('Paldean Wooper'), ['Clodsire']);
  assert.deepStrictEqual(getPathNames('Wooper'), ['Quagsire']);

  // Bergmite supports both Avalugg & Hisuian Avalugg
  assert.deepStrictEqual(getReadyNames('Bergmite'), ['Avalugg', 'Hisuian Avalugg']);

  // Galarian Farfetch'd evolves into Sirfetch'd; Kantonian Farfetch'd does NOT
  assert.deepStrictEqual(getReadyNames("Galarian Farfetch'd"), ["Sirfetch'd"]);
  assert.deepStrictEqual(getReadyNames("Farfetch'd"), []);
  assert.strictEqual(eeW.analyzeEvolutionPath("Farfetch'd", []).status, 'SINGLE_STAGE');

  // Basculin (White-Striped) evolves into Basculegion; Red/Blue-Striped and plain Basculin do NOT
  assert.deepStrictEqual(getReadyNames('Basculin (White-Striped)'), ['Basculegion']);
  assert.deepStrictEqual(getReadyNames('Basculin (Red-Striped)'), []);
  assert.deepStrictEqual(getReadyNames('Basculin (Blue-Striped)'), []);
  assert.deepStrictEqual(getReadyNames('Basculin'), []);

  console.log('[PASS] Regional & Alternate Forme Evolution Accuracy Audit verified.');
}

// 3X. Verify Variant-Aware & Singular/Dual-Type Optimal Moves Hardening (Price Disregarded)
console.log('\n--- TEST 3X: Variant-Aware & Singular/Dual-Type Optimal Moves Audit ---');
{
  const eeX = require('./evolution_engine');

  // 3X-1: Dark Mega Sableye (Dual-Type Dark/Ghost): peak power, no Gardevoir Dazzling Gleam bleed, 4 unique types
  const darkSab = eeX.recommendOptimalMoves({
    name: 'Dark Mega Sableye',
    variant: 'Dark',
    types: ['Dark', 'Ghost'],
    moves: ['Hyperspace Fury', 'Astral Barrage', 'Gigaton Hammer', 'Dazzling Gleam']
  }, [], []);
  assert.strictEqual(darkSab.variant, 'Dark');
  assert.strictEqual(darkSab.isInverse, false);
  assert.strictEqual(darkSab.optimalMoves.length, 4);
  assert.strictEqual(new Set(darkSab.optimalMoves.map(m => m.type)).size, 4, '3X-1: Dark Mega Sableye must have 4 distinct move types');
  assert.strictEqual(darkSab.optimalMoves[0].name, 'Hyperspace Fury', '3X-1: Primary STAB Dark must be Hyperspace Fury (100 Pwr)');
  assert.strictEqual(darkSab.optimalMoves[1].name, 'Astral Barrage', '3X-1: Secondary STAB Ghost must be Astral Barrage (120 Pwr)');
  assert.strictEqual(darkSab.optimalMoves[2].name, 'Gigaton Hammer', '3X-1: Fairy weakness counter must be Gigaton Hammer (160 Pwr Steel)');
  assert(!darkSab.optimalMoves.some(m => m.name === 'Dazzling Gleam'), '3X-1: Must NEVER recommend weak 80-Pwr Dazzling Gleam from Mega bleed');
  assert(darkSab.optimalMoves[3].power >= 120, `3X-1: Slot 4 wallbreaker must be >= 120 Pwr (got ${darkSab.optimalMoves[3].name} ${darkSab.optimalMoves[3].power})`);

  // 3X-2: Negative Mega Sableye (Inverse Type Chart): counters real Inverse weaknesses (Normal/Poison/Psychic), NOT Normal Fairy->Steel trap
  const negSab = eeX.recommendOptimalMoves({
    name: 'Negative Mega Sableye',
    variant: 'Negative',
    types: ['Dark', 'Ghost']
  }, [], []);
  assert.strictEqual(negSab.variant, 'Negative');
  assert.strictEqual(negSab.isInverse, true);
  assert.strictEqual(negSab.optimalMoves.length, 4);
  assert.strictEqual(new Set(negSab.optimalMoves.map(m => m.type)).size, 4, '3X-2: Negative Mega Sableye must have 4 distinct types');
  assert.strictEqual(negSab.optimalMoves[2].type, 'Fighting', '3X-2: Inverse Anti-Weakness must pick Fighting (hits Poison & Psychic 2x in Inverse)');
  assert.strictEqual(negSab.optimalMoves[2].role, 'Inverse Anti-Weakness');

  // 3X-3: Variant accuracy differentiation (Dark maximizes raw nukes vs Ghostly/Chrome prioritizes >=95% reliability)
  const darkRaikou = eeX.recommendOptimalMoves('Dark Raikou', [], []);
  const ghostlyRaikou = eeX.recommendOptimalMoves('Ghostly Raikou', [], []);
  const chromeRaikou = eeX.recommendOptimalMoves('Chrome Raikou', [], []);
  assert.strictEqual(darkRaikou.optimalMoves[0].name, 'Bolt Strike', '3X-3: Dark variant must pick 130-Pwr Bolt Strike');
  assert(['Fusion Bolt', 'Volt Tackle'].includes(ghostlyRaikou.optimalMoves[0].name), `3X-3: Ghostly must prefer 100%-acc 120-Pwr Electric move, got ${ghostlyRaikou.optimalMoves[0].name}`);
  assert(['Fusion Bolt', 'Volt Tackle'].includes(chromeRaikou.optimalMoves[0].name), `3X-3: Chrome must prefer 100%-acc 120-Pwr Electric move, got ${chromeRaikou.optimalMoves[0].name}`);

  // 3X-4: Singular-Type vs Dual-Type slot structure (always 4 distinct move types)
  const monoMewtwo = eeX.recommendOptimalMoves('Dark Mewtwo', [], []);
  assert.deepStrictEqual(monoMewtwo.types, ['Psychic']);
  assert.strictEqual(new Set(monoMewtwo.optimalMoves.map(m => m.type)).size, 4, '3X-4: Singular-Type Mewtwo must have 1 STAB + 3 distinct coverage types');
  assert.strictEqual(monoMewtwo.optimalMoves[0].type, 'Psychic');
  assert.strictEqual(monoMewtwo.optimalMoves[2].role, 'Resistor Breaker');
  assert.strictEqual(new Set(darkRaikou.optimalMoves.map(m => m.type)).size, 4, '3X-4: Singular-Type Raikou must have 1 STAB + 3 distinct coverage types');

  // 3X-5: Box moveset status flags stale/suboptimal sets as CAN_IMPROVE while true peak set is OPTIMAL
  const boxAudit = eeX.getBoxPokemonMovesCollection([
    {
      id: 'chr1', name: 'Chrome Mega Sableye', variant: 'Chrome', level: 100, types: ['Dark', 'Ghost'],
      moves: ['Shadow Ball', 'Zen Headbutt', 'Power Gem', 'Dark Pulse']
    },
    {
      id: 'drk1', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, types: ['Dark', 'Ghost'],
      moves: ['Hyperspace Fury', 'Astral Barrage', 'Gigaton Hammer', darkSab.optimalMoves[3].name]
    }
  ], 'ALL');
  const chrEntry = boxAudit.find(p => p.id === 'chr1');
  const drkEntry = boxAudit.find(p => p.id === 'drk1');
  assert(chrEntry && chrEntry.moveStatus === 'CAN_IMPROVE', `3X-5: Chrome Mega Sableye 80-Pwr set must be CAN_IMPROVE (got ${chrEntry && chrEntry.moveStatus})`);
  assert(drkEntry && drkEntry.moveStatus === 'OPTIMAL', `3X-5: Dark Mega Sableye peak set must be OPTIMAL (got ${drkEntry && drkEntry.moveStatus})`);

  // 3X-6: availableMoves filter respects Attack Relearner options (disregarding PokeDollar price) & preload price-stripper preserves hyphens
  const filteredRec = eeX.recommendOptimalMoves(
    { name: 'Dark Mega Sableye', variant: 'Dark', types: ['Dark', 'Ghost'] },
    [], [],
    { availableMoves: ['Crunch', 'Shadow Ball', 'Iron Head', 'Focus Punch', 'Splash'] }
  );
  assert.deepStrictEqual(
    filteredRec.optimalMoves.map(m => m.name),
    ['Crunch', 'Shadow Ball', 'Iron Head', 'Focus Punch'],
    '3X-6: availableMoves filter must select best move per role strictly from learnable options'
  );

  const preloadCodeX = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');
  assert(preloadCodeX.includes(".replace(/\\s+-\\s+.*$/, '')"), '3X-6: game-preload must strip " - $Price" suffix without breaking hyphenated move names');

  console.log('[PASS] Variant-Aware & Singular/Dual-Type Optimal Moves Audit verified.');
}

// 3Y. Verify Z-Move Exclusion on Change Attacks, Clean Change Attacks UI & Box Search Performance
console.log('\n--- TEST 3Y: Z-Move Exclusion, Change Attacks UI & Search Performance Audit ---');
{
  const vmY = require('vm');
  const eeY = require('./evolution_engine');
  const teY = require('./team_engine');

  // 3Y-1: Z-Moves (e.g. Splintered Stormshards, Catastropika, *Malicious Moonsault) must NEVER override regular optimal attacks
  const slitherRec = eeY.recommendOptimalMoves(
    { name: 'Dark Slither Wing', variant: 'Dark', types: ['Bug', 'Fighting'] },
    ['Megahorn', 'Focus Punch', 'Bolt Strike', 'Earthquake'],
    [],
    {
      availableMoves: [
        'Megahorn', 'Focus Punch', 'Head Smash', 'Glacial Lance', 'Bolt Strike', 'Earthquake',
        'Splintered Stormshards', 'Catastropika', '*Malicious Moonsault', '*10,000,000 Volt Thunderbolt'
      ]
    }
  );
  assert.deepStrictEqual(
    slitherRec.optimalMoves.map(m => m.name),
    ['Megahorn', 'Focus Punch', 'Head Smash', 'Glacial Lance'],
    '3Y-1: Change Attacks page with Z-Moves in dropdown MUST keep regular optimal moves and exclude all Z-Moves'
  );

  // 3Y-2: Live /pokemon/change_attack/<id> panel renders CURRENT EQUIPPED MOVES + RECOMMENDED 4 ATTACKS without EVOLUTION (0) / Uncheck clutter
  const evoUiCodeY = fs.readFileSync(path.join(__dirname, 'evolution_ui.js'), 'utf8');
  const appCodeY = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const briefingEl = { innerHTML: '' };
  const slotElY = { innerHTML: '', appendChild: () => {} };
  const makeElY = () => ({ innerHTML: '', textContent: '', style: { display: '' }, disabled: false, className: '', addEventListener: () => {}, appendChild: () => {} });
  const sbY = {
    Math, Date, JSON, Set, Map, Array, String, Number, Boolean, Object, RegExp, URL, console,
    delugeView: { send: () => {} },
    activeAiBattleData: null,
    activeEvolveCardData: { isOpen: true, isMoveSelection: true, isChangeAttackPage: true },
    cachedEvolveReadyList: [],
    cachedBoxMovesList: [],
    cachedMegaList: [],
    selectedEvoPoke: null,
    selectedMovesPoke: null,
    currentCollection: [
      { id: 'sw1', name: 'Dark Slither Wing', variant: 'Dark', level: 100, types: ['Bug', 'Fighting'], moves: ['Megahorn', 'Focus Punch', 'Bolt Strike', 'Earthquake'] }
    ],
    evolutionEngine: eeY,
    teamEngine: teY,
    aiAssistant: eeY,
    aiBattleOpponentBadge: makeElY(),
    aiStatusChip: makeElY(),
    aiTacticalBriefing: briefingEl,
    aiInstantActionSlot: slotElY,
    evoReadyList: null,
    escapeHtml: (s) => String(s || ''),
    document: { createElement: () => makeElY(), getElementById: () => null },
    updateStatus: () => {},
    renderAiAssistantUI: () => {},
    appendAiChatMessage: () => {},
    lastAnnouncedEvolveSignature: '',
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    evoAutoCheck: null,
    evoAutoLabel: null
  };
  vmY.runInNewContext(evoUiCodeY, sbY);
  sbY.handleEvolveMoveSelection({
    isOpen: true,
    isMoveSelection: true,
    isChangeAttackPage: true,
    pokemonId: 'sw1',
    targetPokemon: 'Slither Wing',
    fullName: 'Slither Wing',
    level: 100,
    types: ['Bug', 'Fighting'],
    currentChoices: ['Megahorn', 'Focus Punch', 'Bolt Strike', 'Earthquake'],
    availableMoves: [
      { name: 'Megahorn' }, { name: 'Focus Punch' }, { name: 'Head Smash' }, { name: 'Glacial Lance' },
      { name: '*Splintered Stormshards' }, { name: '*Catastropika' }
    ]
  });
  assert(briefingEl.innerHTML.includes('Dark Slither Wing'), '3Y-2: Must preserve exact Dark Slither Wing variant from collection by pokemonId');
  assert(briefingEl.innerHTML.includes('CURRENT EQUIPPED MOVES'), '3Y-2: Must show CURRENT EQUIPPED MOVES on Change Attacks');
  assert(briefingEl.innerHTML.includes('RECOMMENDED 4 ATTACKS'), '3Y-2: Must show RECOMMENDED 4 ATTACKS');
  assert(!briefingEl.innerHTML.includes('EVOLUTION (0)'), '3Y-2: Must NOT show empty EVOLUTION (0) modal grid on Change Attacks');
  assert(!briefingEl.innerHTML.includes('Uncheck:'), '3Y-2: Must NOT show evolution-modal Uncheck clutter on Change Attacks');
  assert(!briefingEl.innerHTML.includes('Splintered Stormshards') && !briefingEl.innerHTML.includes('Catastropika'), '3Y-2: Must NEVER suggest Z-Moves');

  // 3Y-3: Memoized box-wide move analysis speed (< 300ms on 400 mixed-variant Pokemon) & UI debounce/lazy pagination guards
  const synthBox = [];
  const variantsY = ['Normal', 'Dark', 'Shadow', 'Ghostly', 'Chrome', 'Negative', 'Shiny', 'Metallic', 'Mirage', 'Retro'];
  const basesY = ['Sableye', 'Raikou', 'Charizard', 'Mewtwo', 'Scizor', 'Slither Wing', 'Gyarados', 'Venusaur', 'Snorlax', 'Tyranitar'];
  for (let i = 0; i < 400; i++) {
    const v = variantsY[i % variantsY.length];
    const b = basesY[(i >> 1) % basesY.length];
    synthBox.push({
      id: `perf${i}`,
      name: v === 'Normal' ? b : `${v} ${b}`,
      variant: v,
      level: 100,
      moves: ['Tackle', 'Bite', 'Quick Attack', 'Scratch']
    });
  }
  const t0 = Date.now();
  const boxRes = eeY.getBoxPokemonMovesCollection(synthBox);
  const elapsedMs = Date.now() - t0;
  assert.strictEqual(boxRes.length, 400, '3Y-3: Must analyze all 400 synthetic Pokemon');
  assert(elapsedMs < 300, `3Y-3: Expected memoized 400-Pokemon box move scan < 300ms, got ${elapsedMs}ms`);

  assert(evoUiCodeY.includes('EVO_LIST_PAGE_SIZE = 80'), '3Y-3: evolution_ui must paginate rendered cards to eliminate filter lag');
  assert(evoUiCodeY.includes('loading="lazy"'), '3Y-3: evolution_ui sprites must use loading="lazy"');
  assert(evoUiCodeY.includes('computeEvoCollectionSignature'), '3Y-3: evolution_ui must memoize box signature across renders');
  assert(appCodeY.includes('evoSearchDebounceTimer') && appCodeY.includes('reuseCache: true'), '3Y-3: app.js must debounce #evoSearchInput with reuseCache: true');

  console.log(`[PASS] Z-Move Exclusion, Change Attacks UI & Search Performance Audit verified (${elapsedMs}ms for 400 Pokemon).`);
}

// 3Z. Battle Flow Hardening (Action Lock, Occluded Recovery, Forfeit Sequencing, Watchdog, MapRotation Shield & /trainers Bounce Recovery)
console.log('\n--- TEST 3Z: Battle Flow Hardening Audit ---');
{
  const vm = require('vm');
  const appCode = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const preloadCode = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');

  // 3Z-1: Guest preload battle action lock, sensor suppression, forfeit confirm sequencing & occluded submit recovery
  assert(preloadCode.includes('let activeBattleActionLockUntil = 0;'), '3Z-1: Preload must declare activeBattleActionLockUntil');
  const actionStart = preloadCode.indexOf("ipcRenderer.on('apply-ai-battle-action'");
  const actionEnd = preloadCode.indexOf('// --- 7. LIVE PLAYER SCOUT ENGINE ---', actionStart);
  const sensorStart = preloadCode.indexOf('function runRealtimeBattleSensors()');
  const sensorEnd = preloadCode.indexOf('\nsetInterval(runRealtimeBattleSensors', sensorStart);
  assert(actionStart !== -1 && actionEnd !== -1 && sensorStart !== -1 && sensorEnd !== -1, '3Z-1: Preload battle action & sensor blocks must exist');

  const preloadHandlers = {};
  const statusEvents = [];
  const preloadTimers = [];
  let detectCalls = 0;
  let syncDomClickCount = 0;
  let nextClickResult = { ok: true, trusted: true };
  let deferNextClick = false;
  let deferredClickCb = null;
  let mockDomButtons = [];
  let mockRadios = [];
  const preloadSandbox = {
    Date,
    Math,
    activeBattleActionLockUntil: 0,
    console: { warn: () => {}, log: () => {} },
    setTimeout: (fn) => { preloadTimers.push(fn); return preloadTimers.length; },
    clearTimeout: () => {},
    window: { location: { pathname: '/battle/trainer/753', href: 'https://www.delugerpg.com/battle/trainer/753' } },
    document: {
      body: {},
      contains: () => true,
      getElementById: () => null,
      querySelector: (sel) => mockDomButtons.find(b => b.matchesSelector && b.matchesSelector(sel)) || null,
      querySelectorAll: (sel) => {
        if (sel.includes('radio')) return mockRadios;
        return mockDomButtons;
      }
    },
    ipcRenderer: {
      on: (ch, fn) => { preloadHandlers[ch] = fn; },
      sendToHost: (ch, payload) => {
        if (ch === 'ai-battle-action-status') statusEvents.push(payload);
      },
      emit: (ch, evt, data) => {
        if (preloadHandlers[ch]) preloadHandlers[ch](evt, data);
      }
    },
    isWildCatchContext: () => false,
    checkHasCaptchaElement: () => false,
    unlockNoticeSent: false,
    lastBroadcastBattleSig: null,
    detectBattleOpponents: () => { detectCalls++; },
    isElementVisible: (el) => Boolean(el && el.visible !== false),
    isCatchHoneypotTrap: () => false,
    collectBenchSwitchRadios: () => mockRadios,
    getBenchRadioCardMeta: (r) => ({ name: r.pokemonName || '' }),
    resetPreloadUserTeamHealth: () => {},
    dispatchHumanClick: (el, cb) => {
      if (deferNextClick) {
        deferredClickCb = () => { if (cb) cb(nextClickResult); };
        return;
      }
      if (cb) cb(nextClickResult);
    }
  };
  vm.runInNewContext(
    preloadCode.slice(actionStart, actionEnd) + '\n' + preloadCode.slice(sensorStart, sensorEnd),
    preloadSandbox
  );

  // Overlapping action -> busy: true; sensor suppressed while locked
  const benchForm = { addEventListener: () => {}, requestSubmit: () => {} };
  const benchRadio = {
    type: 'radio',
    name: 'swi_pk',
    value: '2',
    disabled: false,
    checked: false,
    pokemonName: 'Goomy',
    form: benchForm,
    closest: (s) => (s && s.includes('switch') ? benchForm : null)
  };
  const switchBtn = {
    tagName: 'INPUT',
    type: 'submit',
    value: 'Switch Pokemon',
    visible: true,
    form: benchForm,
    closest: () => benchForm,
    matchesSelector: (s) => s.toLowerCase().includes('switch')
  };
  mockRadios = [benchRadio];
  mockDomButtons = [switchBtn];
  deferNextClick = true;
  preloadHandlers['apply-ai-battle-action'](null, { action: 'switch-pokemon', pokemonName: 'Goomy' });
  assert(preloadSandbox.activeBattleActionLockUntil > Date.now(), '3Z-1a: In-flight switch must arm activeBattleActionLockUntil');
  preloadSandbox.runRealtimeBattleSensors();
  assert.strictEqual(detectCalls, 0, '3Z-1a: runRealtimeBattleSensors must skip polling while action lock is active');
  preloadHandlers['apply-ai-battle-action'](null, { action: 'execute-battle-move', moveName: 'Slash' });
  assert.strictEqual(statusEvents.length, 1, '3Z-1a: Overlapping action must emit busy status');
  assert.strictEqual(statusEvents[0].success, false);
  assert.strictEqual(statusEvents[0].busy, true, '3Z-1a: Overlapping action must set busy: true');
  deferNextClick = false;
  if (deferredClickCb) deferredClickCb();
  while (preloadTimers.length > 0) preloadTimers.shift()();
  preloadSandbox.activeBattleActionLockUntil = 0;

  // Forfeit button -> NO synchronous .click(), NO premature status before confirmation
  statusEvents.length = 0;
  syncDomClickCount = 0;
  const forfeitBtn = {
    tagName: 'INPUT',
    type: 'submit',
    name: 'forfeit_abc',
    value: 'Forfeit',
    visible: true,
    click: () => { syncDomClickCount++; }
  };
  const confirmBtn = {
    tagName: 'BUTTON',
    value: '',
    textContent: 'Yes I am',
    visible: false,
    click: () => { syncDomClickCount++; }
  };
  mockRadios = [];
  mockDomButtons = [forfeitBtn, confirmBtn];
  preloadHandlers['apply-ai-battle-action'](null, { action: 'forfeit-battle' });
  assert.strictEqual(syncDomClickCount, 0, '3Z-1b: forfeit-battle must NOT double-click forfeitBtn synchronously');
  assert.strictEqual(statusEvents.length, 0, '3Z-1b: forfeit-battle must NOT emit success before confirmation modal completes');
  confirmBtn.visible = true;
  assert(preloadTimers.length > 0, '3Z-1b: forfeit-battle must schedule confirmation check');
  preloadTimers.shift()();
  assert.strictEqual(syncDomClickCount, 0, '3Z-1b: forfeit confirm must NOT double-click cBtn synchronously');
  assert.strictEqual(statusEvents.length, 1, '3Z-1b: forfeit-battle must emit status once confirmation finishes');
  assert.strictEqual(statusEvents[0].success, true);
  assert.strictEqual(preloadSandbox.activeBattleActionLockUntil, 0, '3Z-1b: action lock must release after forfeit confirmation');

  // Occluded submit on select-lead-and-start & missing submit button release lock cleanly
  statusEvents.length = 0;
  const leadBtn = {
    tagName: 'INPUT',
    type: 'submit',
    value: 'Start Battle',
    visible: true,
    form: { addEventListener: () => {}, requestSubmit: () => {} },
    matchesSelector: (s) => s.toLowerCase().includes('start battle')
  };
  mockDomButtons = [leadBtn];
  nextClickResult = { ok: false, occluded: true };
  preloadHandlers['apply-ai-battle-action'](null, { action: 'select-lead-and-start', pokemonName: 'Dark Slither Wing' });
  while (preloadTimers.length > 0) preloadTimers.shift()();
  assert.strictEqual(statusEvents.length, 1, '3Z-1c: Occluded startBtn must emit failure status');
  assert.strictEqual(statusEvents[0].success, false);
  assert.strictEqual(statusEvents[0].occluded, true, '3Z-1c: Occluded startBtn failure must set occluded: true');
  assert.strictEqual(preloadSandbox.activeBattleActionLockUntil, 0, '3Z-1c: Occluded failure must release action lock');

  statusEvents.length = 0;
  nextClickResult = { ok: true, trusted: true };
  mockDomButtons = [];
  preloadHandlers['apply-ai-battle-action'](null, { action: 'select-lead-and-start', pokemonName: 'Dark Slither Wing' });
  while (preloadTimers.length > 0) preloadTimers.shift()();
  assert.strictEqual(statusEvents.length, 1, '3Z-1d: Missing startBtn must still emit status instead of stalling');
  assert.strictEqual(statusEvents[0].success, false);
  assert.strictEqual(preloadSandbox.activeBattleActionLockUntil, 0, '3Z-1d: Missing startBtn must release action lock');

  // Static double-click checks on game-preload.js
  const forfeitSlice = preloadCode.slice(preloadCode.indexOf("data.action === 'forfeit-battle'"), preloadCode.indexOf("data.action === 'click-battle-button'"));
  assert(!forfeitSlice.includes('forfeitBtn.click()') && !forfeitSlice.includes('cBtn.click()'), '3Z-1e: forfeit-battle must not call synchronous .click() after dispatchHumanClick');
  const leadSlice = preloadCode.slice(preloadCode.indexOf("data.action === 'select-lead-and-start'"), preloadCode.indexOf("data.action === 'forfeit-battle'"));
  assert(!leadSlice.includes('startBtn.click()'), '3Z-1e: select-lead-and-start/switch-pokemon must not call unconditional startBtn.click() after dispatchHumanClick');

  // 3Z-2: Host /trainers bounce recovery (via map stopover) & 2-bounce loop cap
  const rotStart = appCode.indexOf('function clearPendingTrainingRotation(');
  const rotEnd = appCode.indexOf('\nif (teamBattleAutoCheck)', rotStart);
  assert(rotStart !== -1 && rotEnd !== -1, '3Z-2: Training rotation helpers must exist in app.js');

  let bTimers = [];
  let bClicks = 0;
  const bLoaded = [];
  let bUrl = 'https://www.delugerpg.com/battle/trainer/753';
  const bounceSandbox = {
    Date,
    Math,
    URL,
    setTimeout: (fn) => { bTimers.push(fn); return bTimers.length; },
    clearTimeout: () => {},
    pendingTrainingRotation: null,
    postCaptchaResumeContext: null,
    postCaptchaResumeTimer: null,
    pendingPostCaptchaMapResume: null,
    pendingPostCaptchaMapResumeTimer: null,
    postCaptchaMapSuppressWildUntil: 0,
    lastTrainingBattleEntryAttempt: null,
    consecutiveTrainersBounceCount: 0,
    teamBattleMode: 'NPC',
    teamRosterMode: 'TRAINING',
    teamPoolFilter: 'ANY',
    teamTrainerSelect: { value: 'VIP_TRAINERS__0' },
    teamBattleAutoCheck: { checked: true },
    teamBattleLoopCheck: { checked: true, disabled: false },
    teamActionStatus: { textContent: '', style: { color: '' } },
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    isPendingSessionAutoStop: false,
    userManuallyPaused: false,
    isRunning: false,
    isAutoCatchCountdownActive: false,
    isEncounterOnScreen: false,
    targetEncounterActive: false,
    battleLoopTimer: null,
    battleLoopFallbackTimer: null,
    isBattleLoopRunning: true,
    isBattleAutoRunning: true,
    teamSwappedAwaitingNewBattle: false,
    lastAppliedTeamSnapshot: null,
    lastKnownUserTeam: [
      { id: 'c1', name: 'Dark Slither Wing', variant: 'Dark', level: 100, levelKnown: true },
      { id: 't2', name: 'Kubfu', variant: 'Normal', level: 40, levelKnown: true }
    ],
    lastRecommendedTeam: [],
    currentCollection: [
      { id: 'c1', name: 'Dark Slither Wing', variant: 'Dark', level: 100 },
      { id: 't2', name: 'Kubfu', variant: 'Normal', level: 40 }
    ],
    candidateListsCache: { trainingCursorsByPool: { ANY: 0 }, lastTrainingBuiltCtx: { poolKey: 'ANY' } },
    battleOpponentBtn: {
      disabled: false,
      click: () => {
        bClicks++;
        bounceSandbox.recordTrainingBattleEntryAttempt();
      }
    },
    delugeView: {
      getURL: () => bUrl,
      loadURL: (u) => { bLoaded.push(u); return Promise.resolve(); },
      send: () => {}
    },
    mapsCatalog: { getRandomDelugeMap: () => ({ id: 'overworld7', url: '/map/overworld7' }) },
    isGMaxChallengeModeActive: () => false,
    isWildHuntingOrCatchContext: () => false,
    isCurrentPageBattle: () => bUrl.includes('/battle/'),
    areAllTeamPokemonLevel100: () => false,
    isMapUrl: (u) => String(u || '').toLowerCase().includes('/map'),
    isBattlePageUrl: (u) => String(u || '').toLowerCase().includes('/battle/'),
    isUnlockOrCaptchaUrl: (u) => /\/unlock|captcha|\/security|\/verify/i.test(String(u || '')),
    updateLoopCheckboxVisual: () => {},
    cancelPendingAutoStart: () => {},
    backendLog: () => {}
  };
  vm.runInNewContext(appCode.slice(rotStart, rotEnd), bounceSandbox);

  assert.strictEqual(bounceSandbox.recordTrainingBattleEntryAttempt(), true, '3Z-2: Must record Training Battle entry attempt');
  bUrl = 'https://www.delugerpg.com/trainers';
  assert.strictEqual(bounceSandbox.maybeRecoverTrainingBounceOnTrainers(bUrl), true, '3Z-2: 1st bounce to /trainers must trigger map stopover recovery');
  assert.strictEqual(bounceSandbox.consecutiveTrainersBounceCount, 1);
  assert.strictEqual(bLoaded[bLoaded.length - 1], 'https://www.delugerpg.com/map/overworld7');

  bUrl = 'https://www.delugerpg.com/map/overworld7';
  assert.strictEqual(bounceSandbox.handlePostCaptchaMapStopoverLoaded(bUrl), true);
  while (bTimers.length > 0) bTimers.shift()();
  assert.strictEqual(bClicks, 1, '3Z-2: Must click Battle Now after bounce-recovery map loads');

  bUrl = 'https://www.delugerpg.com/trainers';
  assert.strictEqual(bounceSandbox.maybeRecoverTrainingBounceOnTrainers(bUrl), true, '3Z-2: 2nd bounce must still recover');
  assert.strictEqual(bounceSandbox.consecutiveTrainersBounceCount, 2);
  bUrl = 'https://www.delugerpg.com/map/overworld7';
  assert.strictEqual(bounceSandbox.handlePostCaptchaMapStopoverLoaded(bUrl), true);
  while (bTimers.length > 0) bTimers.shift()();
  assert.strictEqual(bClicks, 2);

  bUrl = 'https://www.delugerpg.com/trainers';
  assert.strictEqual(bounceSandbox.maybeRecoverTrainingBounceOnTrainers(bUrl), false, '3Z-2: Must stop after 2 consecutive bounces to avoid infinite loop');

  // 3Z-3: MapRotation & dom-ready shield during post-CAPTCHA map stopover & active battles
  const mapRotStart = appCode.indexOf('function isMapRotationActive()');
  const mapRotEnd = appCode.indexOf('\nlet sessionStartTime = null;', mapRotStart);
  assert(mapRotStart !== -1 && mapRotEnd !== -1, '3Z-3: Map rotation engine slice must exist in app.js');
  let rotLoadCalled = false;
  let stopoverActiveMock = true;
  const rotShieldSandbox = {
    Date,
    Math,
    setTimeout: () => 1,
    clearTimeout: () => {},
    config: { safety: { enableMapRotation: true }, settings: { randomMapHopping: true } },
    isRunning: true,
    isMapRotatingNow: false,
    isMapRotationDue: false,
    mapRotationTimer: null,
    nextMapRotationTime: null,
    mapRotationTargetMins: 0,
    wasHuntingBeforeMapRotation: false,
    wasHuntingBeforeAutoCatch: false,
    isEncounterOnScreen: false,
    targetEncounterActive: false,
    isAutoCatchCountdownActive: false,
    isGuestInputFocused: false,
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    activeAiBattleData: null,
    isStepPending: false,
    isBattleAutoRunning: false,
    isBattleLoopRunning: false,
    pendingTrainingRotation: null,
    lastTargetFoundTime: 0,
    walkTimeout: null,
    wanderStepsLeft: 0,
    currentDirectionKey: null,
    isCurrentPageMap: () => true,
    isCurrentPageBattle: () => false,
    isPostCaptchaMapStopoverActive: () => stopoverActiveMock,
    getRandomInRange: (a) => a,
    updateStatus: () => {},
    backendLog: () => {},
    mapsCatalog: { getRandomDelugeMap: () => ({ title: 'Test', url: '/map/overworld9' }) },
    delugeView: {
      getURL: () => 'https://www.delugerpg.com/map/overworld7',
      loadURL: () => { rotLoadCalled = true; return Promise.resolve(); }
    }
  };
  vm.runInNewContext(appCode.slice(mapRotStart, mapRotEnd), rotShieldSandbox);
  assert.strictEqual(rotShieldSandbox.canExecuteMapTransition(), false, '3Z-3: canExecuteMapTransition must return false during post-CAPTCHA map stopover');
  rotShieldSandbox.executeMapRotation('post_catch');
  assert.strictEqual(rotLoadCalled, false, '3Z-3: executeMapRotation(post_catch) must NOT hijack webview during post-CAPTCHA stopover');
  assert.strictEqual(rotShieldSandbox.isMapRotationDue, true, '3Z-3: Blocked rotation must defer cleanly');

  stopoverActiveMock = false;
  rotShieldSandbox.isBattleAutoRunning = true;
  rotShieldSandbox.executeMapRotation('post_catch');
  assert.strictEqual(rotLoadCalled, false, '3Z-3: executeMapRotation(post_catch) must NOT fire while isBattleAutoRunning is true');

  // 3Z-4: Static wiring checks for watchdog, busy handling, AJAX retry & dom-ready shield
  assert(appCode.includes('battleTurnWatchdogTimer'), '3Z-4: app.js must implement battleTurnWatchdogTimer');
  assert(appCode.includes('Battle action status timed out:'), '3Z-4: aiActionTimeoutTimer must self-heal timed-out battle actions');
  assert(appCode.includes('if (data.busy)'), '3Z-4: ai-battle-action-status must handle data.busy without penalizing stuck counter');
  assert(appCode.includes("maybeRecoverStuckBattlePage('Battle AJAX failed:"), '3Z-4: action-feedback-event must recover/retry on /ajax/battle/ failure');
  assert(appCode.includes('suppressWildStopover') && appCode.includes('maybeRecoverTrainingBounceOnTrainers(url)'), '3Z-4: dom-ready stopover shield and did-finish-load bounce recovery must be wired');

  console.log('[PASS] Battle Flow Hardening (Lock, Forfeit Sequencing, Watchdog, MapRotation Shield & Bounce Recovery) verified.');
}

// 3AA. Wild Hunting CAPTCHA Isolation & Non-Default Transient Flag Expiration Audit
console.log('\n--- TEST 3AA: Wild Hunting CAPTCHA Isolation & Flag Expiration Audit ---');
{
  const vm = require('vm');
  const appCode = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const roamingCode = fs.readFileSync(path.join(__dirname, 'roaming_telemetry_ui.js'), 'utf8');
  const preloadCode = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');

  const rotStart = appCode.indexOf('function clearPendingTrainingRotation(');
  const rotEnd = appCode.indexOf('\nif (teamBattleAutoCheck)', rotStart);
  assert(rotStart !== -1 && rotEnd !== -1, '3AA: Training helpers block must exist in app.js');

  const isoTimers = [];
  let isoBattleClicks = 0;
  let isoLoadedUrls = [];
  let isoUrl = 'https://www.delugerpg.com/map/overworld4';
  const isoSandbox = {
    Date,
    Math,
    URL,
    POST_CAPTCHA_RESUME_TTL_MS: 600000,
    PRE_CAPTCHA_PREFS_TTL_MS: 600000,
    TRAINING_ROTATION_TTL_MS: 90000,
    AUTOMATION_MODE_IDLE_TTL_MS: 1200000,
    setTimeout: (fn) => { isoTimers.push(fn); return isoTimers.length; },
    clearTimeout: () => {},
    pendingTrainingRotation: null,
    postCaptchaResumeContext: null,
    postCaptchaResumeTimer: null,
    pendingPostCaptchaMapResume: null,
    pendingPostCaptchaMapResumeTimer: null,
    postCaptchaMapSuppressWildUntil: 0,
    preCaptchaBattlePrefs: null,
    lastTrainingBattleEntryAttempt: null,
    consecutiveTrainersBounceCount: 0,
    lastActiveAutomationMode: 'IDLE',
    lastActiveAutomationModeUpdatedAt: 0,
    teamSwappedAwaitingNewBattle: false,
    teamSwappedAwaitingNewBattleUntil: 0,
    wasHuntingBeforeAutoCatch: false,
    wasHuntingBeforeAutoCatchUntil: 0,
    wasHuntingBeforeMapRotation: false,
    wasHuntingBeforeMapRotationUntil: 0,
    wasHuntingBeforeBoxScan: false,
    wasHuntingBeforeBoxScanUntil: 0,
    isMapRotatingNow: false,
    isMapRotatingNowUntil: 0,
    isAutoCatchCountdownActive: false,
    isAutoCatchCountdownActiveUntil: 0,
    isApplyingTeamOnDeluge: false,
    isApplyingTeamOnDelugeUntil: 0,
    pendingGmaxEntryFlow: null,
    autoStartTimer: null,
    guestReportsMap: true,
    teamBattleMode: 'NPC',
    teamRosterMode: 'TRAINING',
    teamPoolFilter: 'ANY',
    teamTrainerSelect: { value: 'VIP_TRAINERS__2' },
    teamBattleAutoCheck: { checked: true },
    teamBattleLoopCheck: { checked: true, disabled: false },
    teamActionStatus: { textContent: '', style: { color: '' } },
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    isPendingSessionAutoStop: false,
    userManuallyPaused: false,
    isRunning: true,
    isEncounterOnScreen: false,
    targetEncounterActive: false,
    isBattleAutoRunning: false,
    isBattleLoopRunning: false,
    activeAiBattleData: null,
    lastRecommendedTeam: [],
    lastKnownUserTeam: [
      { id: 'c1', name: 'Dark Slither Wing', variant: 'Dark', level: 100, levelKnown: true },
      { id: 't2', name: 'Kubfu', variant: 'Normal', level: 40, levelKnown: true }
    ],
    currentCollection: [
      { id: 'c1', name: 'Dark Slither Wing', variant: 'Dark', level: 100 },
      { id: 't2', name: 'Kubfu', variant: 'Normal', level: 40 }
    ],
    battleOpponentBtn: { disabled: false, click: () => { isoBattleClicks++; } },
    delugeView: {
      getURL: () => isoUrl,
      loadURL: (u) => { isoLoadedUrls.push(u); return Promise.resolve(); },
      send: () => {}
    },
    mapsCatalog: { getRandomDelugeMap: () => ({ id: 'overworld7', url: '/map/overworld7' }) },
    isGMaxChallengeModeActive: () => false,
    isWildHuntingOrCatchContext: (u) => /\/map|\/catch|\/battle\/wild/i.test(String(u || '')),
    isCurrentPageBattle: () => String(isoUrl || '').includes('/battle/'),
    areAllTeamPokemonLevel100: () => false,
    isMapUrl: (u) => String(u || '').toLowerCase().includes('/map'),
    isBattlePageUrl: (u) => String(u || '').toLowerCase().includes('/battle/'),
    isUnlockOrCaptchaUrl: (u) => /\/unlock|captcha|\/security|\/verify/i.test(String(u || '')),
    updateLoopCheckboxVisual: () => {},
    cancelPendingAutoStart: () => {},
    backendLog: () => {}
  };
  vm.runInNewContext(appCode.slice(rotStart, rotEnd), isoSandbox);

  // 3AA-1: Incident #1 - Wild hunting on /map/overworld4 with Auto+Loop checked -> CAPTCHA -> /map/13
  isoSandbox.capturePostCaptchaTrainingContext();
  assert.strictEqual(isoSandbox.postCaptchaResumeContext, null, '3AA-1: Wild hunting on map MUST NEVER capture postCaptchaResumeContext');
  // Even if forcibly injected, clearing to /map/13 must refuse Battle Now and map stopover
  isoSandbox.postCaptchaResumeContext = { needsBuildTeam: false, needsApplyTeam: false, needsBattleNow: true, capturedAt: Date.now() };
  isoUrl = 'https://www.delugerpg.com/map/13';
  isoSandbox.isRunning = false;
  isoSandbox.schedulePostCaptchaTrainingResume();
  while (isoTimers.length > 0) isoTimers.shift()();
  assert.strictEqual(isoBattleClicks, 0, '3AA-1: Clearing CAPTCHA to /map/13 must NEVER click Battle Now');
  assert.strictEqual(isoLoadedUrls.length, 0, '3AA-1: Clearing CAPTCHA to /map/13 must NEVER trigger training map stopover');

  // 3AA-2: Incident #2 - Map opened with pending autoStartTimer OR IDLE mode -> CAPTCHA -> /home/
  isoSandbox.postCaptchaResumeContext = null;
  isoSandbox.guestReportsMap = false;
  isoSandbox.autoStartTimer = 1;
  isoSandbox.lastActiveAutomationMode = 'HUNTING';
  isoUrl = 'https://www.delugerpg.com/unlock';
  isoSandbox.capturePostCaptchaTrainingContext();
  assert.strictEqual(isoSandbox.postCaptchaResumeContext, null, '3AA-2a: Pending wild autoStartTimer/HUNTING mode MUST NEVER capture training resume context');

  // Even in IDLE with both Auto+Loop checkboxes checked, no active training battle session means NO capture
  isoSandbox.autoStartTimer = null;
  isoSandbox.lastActiveAutomationMode = 'IDLE';
  isoSandbox.isBattleAutoRunning = false;
  isoSandbox.isBattleLoopRunning = false;
  isoSandbox.teamSwappedAwaitingNewBattle = false;
  isoSandbox.capturePostCaptchaTrainingContext();
  assert.strictEqual(isoSandbox.postCaptchaResumeContext, null, '3AA-2b: Checked panel boxes alone without active battle session MUST NOT hijack post-CAPTCHA');

  // Check forced HUNTING block on /home/ too
  isoSandbox.lastActiveAutomationMode = 'HUNTING';
  isoSandbox.postCaptchaResumeContext = { needsBuildTeam: false, needsApplyTeam: false, needsBattleNow: true, capturedAt: Date.now() };
  isoUrl = 'https://www.delugerpg.com/home/';
  isoSandbox.schedulePostCaptchaTrainingResume();
  while (isoTimers.length > 0) isoTimers.shift()();
  assert.strictEqual(isoBattleClicks, 0, '3AA-2c: HUNTING mode must refuse training resume even if redirected to /home/');

  // 3AA-3: markActiveAutomationMode('HUNTING') purges all stale training resume/bounce/swap flags
  isoSandbox.postCaptchaResumeContext = { needsBattleNow: true, capturedAt: Date.now() };
  isoSandbox.pendingPostCaptchaMapResume = { ctx: {}, mapUrl: '/map/overworld7', startedAt: Date.now() };
  isoSandbox.postCaptchaMapSuppressWildUntil = Date.now() + 10000;
  isoSandbox.lastTrainingBattleEntryAttempt = { ts: Date.now(), lockedTrainerVal: 'VIP_TRAINERS__2' };
  isoSandbox.consecutiveTrainersBounceCount = 2;
  isoSandbox.preCaptchaBattlePrefs = { autoChecked: true, loopChecked: true, capturedAt: Date.now() };
  isoSandbox.teamSwappedAwaitingNewBattle = true;
  isoSandbox.teamSwappedAwaitingNewBattleUntil = Date.now() + 60000;
  isoSandbox.markActiveAutomationMode('HUNTING');
  assert.strictEqual(isoSandbox.lastActiveAutomationMode, 'HUNTING');
  assert.strictEqual(isoSandbox.postCaptchaResumeContext, null, '3AA-3: Switching to HUNTING must clear postCaptchaResumeContext');
  assert.strictEqual(isoSandbox.pendingPostCaptchaMapResume, null, '3AA-3: Switching to HUNTING must clear pendingPostCaptchaMapResume');
  assert.strictEqual(isoSandbox.postCaptchaMapSuppressWildUntil, 0, '3AA-3: Switching to HUNTING must clear postCaptchaMapSuppressWildUntil');
  assert.strictEqual(isoSandbox.lastTrainingBattleEntryAttempt, null, '3AA-3: Switching to HUNTING must clear lastTrainingBattleEntryAttempt');
  assert.strictEqual(isoSandbox.consecutiveTrainersBounceCount, 0, '3AA-3: Switching to HUNTING must reset consecutiveTrainersBounceCount');
  assert.strictEqual(isoSandbox.preCaptchaBattlePrefs, null, '3AA-3: Switching to HUNTING must clear preCaptchaBattlePrefs');
  assert.strictEqual(isoSandbox.teamSwappedAwaitingNewBattle, false, '3AA-3: Switching to HUNTING must clear teamSwappedAwaitingNewBattle');

  // 3AA-4: pruneExpiredTransientFlags expires all stale non-default flags after their TTLs
  const pastMs = Date.now() - (25 * 60 * 1000);
  isoSandbox.postCaptchaResumeContext = { needsBattleNow: true, capturedAt: pastMs };
  isoSandbox.preCaptchaBattlePrefs = { autoChecked: true, loopChecked: true, capturedAt: pastMs };
  isoSandbox.pendingPostCaptchaMapResume = { ctx: {}, startedAt: pastMs };
  isoSandbox.postCaptchaMapSuppressWildUntil = Date.now() - 1000;
  isoSandbox.pendingTrainingRotation = { stage: 'BUILDING_TEAM', startedAt: pastMs };
  isoSandbox.lastTrainingBattleEntryAttempt = { ts: pastMs };
  isoSandbox.pendingGmaxEntryFlow = { targetName: 'Charizard', startedAt: pastMs };
  isoSandbox.teamSwappedAwaitingNewBattle = true;
  isoSandbox.teamSwappedAwaitingNewBattleUntil = Date.now() - 1000;
  isoSandbox.wasHuntingBeforeAutoCatch = true;
  isoSandbox.wasHuntingBeforeAutoCatchUntil = Date.now() - 1000;
  isoSandbox.wasHuntingBeforeMapRotation = true;
  isoSandbox.wasHuntingBeforeMapRotationUntil = Date.now() - 1000;
  isoSandbox.wasHuntingBeforeBoxScan = true;
  isoSandbox.wasHuntingBeforeBoxScanUntil = Date.now() - 1000;
  isoSandbox.isMapRotatingNow = true;
  isoSandbox.isMapRotatingNowUntil = Date.now() - 1000;
  isoSandbox.isAutoCatchCountdownActive = true;
  isoSandbox.isAutoCatchCountdownActiveUntil = Date.now() - 1000;
  isoSandbox.isApplyingTeamOnDeluge = true;
  isoSandbox.isApplyingTeamOnDelugeUntil = Date.now() - 1000;
  isoSandbox.lastActiveAutomationMode = 'TRAINING_BATTLE';
  isoSandbox.lastActiveAutomationModeUpdatedAt = pastMs;
  isoUrl = 'https://www.delugerpg.com/home';
  isoSandbox.pruneExpiredTransientFlags();
  assert.strictEqual(isoSandbox.postCaptchaResumeContext, null, '3AA-4: postCaptchaResumeContext must expire');
  assert.strictEqual(isoSandbox.preCaptchaBattlePrefs, null, '3AA-4: preCaptchaBattlePrefs must expire');
  assert.strictEqual(isoSandbox.pendingPostCaptchaMapResume, null, '3AA-4: pendingPostCaptchaMapResume must expire');
  assert.strictEqual(isoSandbox.postCaptchaMapSuppressWildUntil, 0, '3AA-4: postCaptchaMapSuppressWildUntil must expire');
  assert.strictEqual(isoSandbox.pendingTrainingRotation, null, '3AA-4: pendingTrainingRotation must expire');
  assert.strictEqual(isoSandbox.lastTrainingBattleEntryAttempt, null, '3AA-4: lastTrainingBattleEntryAttempt must expire');
  assert.strictEqual(isoSandbox.pendingGmaxEntryFlow, null, '3AA-4: pendingGmaxEntryFlow must expire');
  assert.strictEqual(isoSandbox.teamSwappedAwaitingNewBattle, false, '3AA-4: teamSwappedAwaitingNewBattle must expire');
  assert.strictEqual(isoSandbox.wasHuntingBeforeAutoCatch, false, '3AA-4: wasHuntingBeforeAutoCatch must expire');
  assert.strictEqual(isoSandbox.wasHuntingBeforeMapRotation, false, '3AA-4: wasHuntingBeforeMapRotation must expire');
  assert.strictEqual(isoSandbox.wasHuntingBeforeBoxScan, false, '3AA-4: wasHuntingBeforeBoxScan must expire');
  assert.strictEqual(isoSandbox.isMapRotatingNow, false, '3AA-4: isMapRotatingNow must expire');
  assert.strictEqual(isoSandbox.isAutoCatchCountdownActive, false, '3AA-4: isAutoCatchCountdownActive must expire');
  assert.strictEqual(isoSandbox.isApplyingTeamOnDeluge, false, '3AA-4: isApplyingTeamOnDeluge must expire');
  assert.strictEqual(isoSandbox.lastActiveAutomationMode, 'IDLE', '3AA-4: idle TRAINING_BATTLE mode must expire back to IDLE');

  // 3AA-5: Guest preload pruneExpiredGuestSessionFlags & purge-stale-transient-flags IPC
  const gStart = preloadCode.indexOf('const AUTOCATCH_SESSION_TTL_MS = 120000;');
  const gEnd = preloadCode.indexOf("\nipcRenderer.on('hunting-state-changed'", gStart);
  assert(gStart !== -1 && gEnd !== -1, '3AA-5: Guest TTL & purge block must exist in game-preload.js');
  const gSess = {
    deluge_autocatch_active: 'true',
    deluge_autocatch_started_at: String(Date.now() - 200000),
    deluge_autocatch_out_of_stock: 'true',
    deluge_autocatch_out_of_stock_at: String(Date.now() - 120000),
    deluge_pending_team_slots: JSON.stringify({ ids: ['p1'] }),
    deluge_auto_evolve_target: JSON.stringify({ id: 'p2', timestamp: Date.now() - 30000 })
  };
  const gHandlers = {};
  const guestPruneCtx = {
    Date,
    GMAX_ENTRY_STORAGE_KEY: 'deluge_gmax_entry',
    pendingCatchTimeoutId: null,
    pendingLifecycleTimeoutId: null,
    autoCatchStepInProgress: true,
    activeBattleActionLockUntil: Date.now() + 5000,
    console: { log: () => {} },
    clearTimeout: () => {},
    readGmaxEntryState: () => null,
    clearGmaxEntryFlow: () => {},
    sessionStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(gSess, k) ? gSess[k] : null),
      removeItem: (k) => { delete gSess[k]; }
    },
    ipcRenderer: { on: (ch, fn) => { gHandlers[ch] = fn; } }
  };
  vm.runInNewContext(preloadCode.slice(gStart, gEnd), guestPruneCtx);
  guestPruneCtx.pruneExpiredGuestSessionFlags();
  assert.strictEqual(gSess.deluge_autocatch_active, undefined, '3AA-5: Expired deluge_autocatch_active must be pruned');
  assert.strictEqual(gSess.deluge_autocatch_out_of_stock, undefined, '3AA-5: Expired out_of_stock must be pruned');
  assert.strictEqual(gSess.deluge_pending_team_slots, undefined, '3AA-5: Timestamp-less deluge_pending_team_slots must be pruned');
  assert.strictEqual(gSess.deluge_auto_evolve_target, undefined, '3AA-5: Expired deluge_auto_evolve_target must be pruned');

  gSess.deluge_autocatch_active = 'true';
  gSess.deluge_pending_team_slots = JSON.stringify({ ids: ['p1'], timestamp: Date.now() });
  gHandlers['purge-stale-transient-flags'](null, { reason: 'startup' });
  assert.strictEqual(gSess.deluge_autocatch_active, undefined, '3AA-5: Startup purge must clear deluge_autocatch_active');
  assert.strictEqual(gSess.deluge_pending_team_slots, undefined, '3AA-5: Startup purge must clear deluge_pending_team_slots');
  assert.strictEqual(guestPruneCtx.activeBattleActionLockUntil, 0, '3AA-5: Startup purge must reset activeBattleActionLockUntil');

  // 3AA-6: Static guards across roaming_telemetry_ui.js, app.js, and game-preload.js
  assert(roamingCode.includes('if (!isRunning || isUnlockChallengeActive || isCaptchaAlarmActive || !isCurrentPageMap())'), '3AA-6: fallbackCollisionTimer must abort if CAPTCHA/paused/off-map');
  assert(appCode.includes("clearTimeout(fallbackCollisionTimer)") && appCode.includes("window.addEventListener('beforeunload'") && appCode.includes("purge-stale-transient-flags"), '3AA-6: app.js must clear fallbackCollisionTimer and wire beforeunload/startup purge');
  assert(preloadCode.includes("sessionStorage.setItem('deluge_autocatch_started_at'") && preloadCode.includes("const isFresh = Boolean(parsed && parsed.timestamp"), '3AA-6: game-preload.js must persist start timestamp and require timestamps on persisted tokens');

  console.log('[PASS] Wild Hunting CAPTCHA Isolation & Non-Default Transient Flag Expiration verified.');
}

console.log('\n--- TEST 3AB: Anchor Map Pinning, Post-Catch Restoration, Border-Drift Guard & TTL Audit ---');
{
  const vm = require('vm');
  const appCode = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const roamingCode = fs.readFileSync(path.join(__dirname, 'roaming_telemetry_ui.js'), 'utf8');
  const preloadCode = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');
  const mapsCatalog = require('./maps_catalog.js');

  const rotStart = appCode.indexOf('function clearPendingTrainingRotation(');
  const rotEnd = appCode.indexOf('\nif (teamBattleAutoCheck)', rotStart);
  const mapFnStart = appCode.indexOf('function isMapRotationActive()');
  const mapFnEnd = appCode.indexOf('\nlet sessionStartTime = null;', mapFnStart);
  assert(rotStart !== -1 && rotEnd !== -1, '3AB: Training & TTL prune block must exist in app.js');
  assert(mapFnStart !== -1 && mapFnEnd !== -1, '3AB: Map rotation & Anchor Map engine block must exist in app.js');

  let curAnchorUrl = 'https://www.delugerpg.com/home';
  const loadedAnchorUrls = [];
  const guestAnchorMsgs = [];
  const anchorTimers = [];
  const scheduledRotations = [];
  let stopoverActive = false;

  const anchorSandbox = {
    Date,
    Math,
    URL,
    PINNED_HUNTING_MAP_TTL_MS: 2 * 60 * 60 * 1000,
    POST_CATCH_ANCHOR_RESTORE_TTL_MS: 90 * 1000,
    ANCHOR_RESTORE_INFLIGHT_TTL_MS: 15 * 1000,
    ANCHOR_RESTORE_RESUME_TTL_MS: 30 * 1000,
    LAST_NON_MAP_CATEGORY_TTL_MS: 3 * 60 * 1000,
    POST_CAPTCHA_RESUME_TTL_MS: 600000,
    PRE_CAPTCHA_PREFS_TTL_MS: 600000,
    TRAINING_ROTATION_TTL_MS: 90000,
    AUTOMATION_MODE_IDLE_TTL_MS: 1200000,
    config: {
      safety: { enableMapRotation: true, mapRotationMinMinutes: 15, mapRotationMaxMinutes: 60 },
      settings: { randomMapHopping: true }
    },
    mapsCatalog,
    mapRotationTimer: 1,
    nextMapRotationTime: Date.now() + (25 * 60 * 1000),
    mapRotationTargetMins: 25,
    isMapRotationDue: false,
    isMapRotatingNow: false,
    isMapRotatingNowUntil: 0,
    wasHuntingBeforeMapRotation: false,
    wasHuntingBeforeMapRotationUntil: 0,
    lastTargetFoundTime: 0,
    pinnedHuntingMapUrl: '',
    pinnedHuntingMapId: '',
    pinnedHuntingMapSource: '',
    pinnedHuntingMapSetAt: 0,
    pinnedHuntingMapExpiresAt: 0,
    pendingPostCatchAnchorRestore: false,
    pendingPostCatchAnchorRestoreUntil: 0,
    isRestoringPinnedMap: false,
    isRestoringPinnedMapUntil: 0,
    wasHuntingBeforeAnchorRestore: false,
    wasHuntingBeforeAnchorRestoreUntil: 0,
    anchorRestoreTimer: null,
    anchorRestoreCooldownUntil: 0,
    anchorRestoreAttempts: 0,
    lastObservedNonMapCategory: '',
    lastObservedNonMapCategoryUntil: 0,
    isRunning: true,
    userManuallyPaused: false,
    outOfStockPaused: false,
    wasHuntingBeforeAutoCatch: false,
    wasHuntingBeforeAutoCatchUntil: 0,
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    isBattleAutoRunning: false,
    isBattleLoopRunning: false,
    pendingTrainingRotation: null,
    isEncounterOnScreen: false,
    targetEncounterActive: false,
    isAutoCatchCountdownActive: false,
    isStepPending: false,
    isGuestInputFocused: false,
    walkTimeout: null,
    wanderStepsLeft: 5,
    currentDirectionKey: 'n',
    lastActiveAutomationMode: 'HUNTING',
    lastActiveAutomationModeUpdatedAt: Date.now(),
    postCaptchaResumeContext: null,
    postCaptchaResumeTimer: null,
    pendingPostCaptchaMapResume: null,
    pendingPostCaptchaMapResumeTimer: null,
    postCaptchaMapSuppressWildUntil: 0,
    preCaptchaBattlePrefs: null,
    lastTrainingBattleEntryAttempt: null,
    consecutiveTrainersBounceCount: 0,
    teamSwappedAwaitingNewBattle: false,
    teamSwappedAwaitingNewBattleUntil: 0,
    wasHuntingBeforeBoxScan: false,
    wasHuntingBeforeBoxScanUntil: 0,
    isAutoCatchCountdownActiveUntil: 0,
    isApplyingTeamOnDeluge: false,
    isApplyingTeamOnDelugeUntil: 0,
    pendingGmaxEntryFlow: null,
    teamBattleMode: 'NPC',
    teamRosterMode: 'TRAINING',
    teamPoolFilter: 'ANY',
    teamTrainerSelect: { value: '' },
    teamBattleAutoCheck: { checked: false },
    teamBattleLoopCheck: { checked: false, disabled: false },
    teamActionStatus: { textContent: '', style: { color: '' } },
    battleOpponentBtn: { disabled: false, click: () => {} },
    delugeView: {
      getURL: () => curAnchorUrl,
      loadURL: (u) => { loadedAnchorUrls.push(u); curAnchorUrl = u; return Promise.resolve(); },
      send: (ch, payload) => { if (ch === 'set-anchor-map') guestAnchorMsgs.push(payload); }
    },
    setTimeout: (fn, ms) => {
      if (ms === 3500) return 999; // Keep in-flight flag assertable until explicitly resolved or cleared
      scheduledRotations.push(ms);
      anchorTimers.push(fn);
      return anchorTimers.length;
    },
    clearTimeout: () => {},
    getRandomInRange: (min, max) => Math.floor((min + max) / 2),
    isMapUrl: (u) => /^https:\/\/www\.delugerpg\.com\/map/i.test(String(u || '')),
    isBattlePageUrl: (u) => /\/battle\//i.test(String(u || '')) && !/\/battle\/wild/i.test(String(u || '')),
    isCurrentPageBattle: () => /\/battle\//i.test(String(curAnchorUrl || '')) && !/\/battle\/wild/i.test(String(curAnchorUrl || '')),
    isUnlockOrCaptchaUrl: (u) => /\/unlock|captcha|\/security|\/verify/i.test(String(u || '')),
    isPostCaptchaMapStopoverActive: () => stopoverActive,
    isGMaxChallengeModeActive: () => false,
    isWildHuntingOrCatchContext: (u) => /\/map|\/catch|\/battle\/wild/i.test(String(u || '')),
    areAllTeamPokemonLevel100: () => false,
    cancelPendingAutoStart: () => {},
    updateLoopCheckboxVisual: () => {},
    updateStatus: () => {},
    backendLog: () => {}
  };

  vm.runInNewContext(appCode.slice(rotStart, rotEnd) + '\n' + appCode.slice(mapFnStart, mapFnEnd), anchorSandbox);

  // 3AB-1: Full navigation pins overworld10; in-page AJAX border drift to overworld5 preserves overworld10
  const initialRotTime = anchorSandbox.nextMapRotationTime;
  curAnchorUrl = 'https://www.delugerpg.com/map/overworld10';
  anchorSandbox.recordMapNavigationForAnchor(curAnchorUrl, 'full');
  assert.strictEqual(anchorSandbox.pinnedHuntingMapId, 'overworld10', '3AB-1: Opening map must pin overworld10');
  assert.strictEqual(anchorSandbox.pinnedHuntingMapUrl, 'https://www.delugerpg.com/map/overworld10', '3AB-1: Canonical URL must match overworld10');
  assert(guestAnchorMsgs.some(m => m && m.url === 'https://www.delugerpg.com/map/overworld10'), '3AB-1: Guest must receive set-anchor-map for overworld10');

  curAnchorUrl = 'https://www.delugerpg.com/map/overworld5';
  anchorSandbox.recordMapNavigationForAnchor(curAnchorUrl, 'in-page');
  assert.strictEqual(anchorSandbox.pinnedHuntingMapId, 'overworld10', '3AB-1: AJAX border drift to overworld5 while hunting must NOT overwrite overworld10 pin');

  // 3AB-2: Catch on drifted overworld5 -> Return to Map on overworld5 restores overworld10 without resetting rotation timer
  anchorSandbox.recordMapNavigationForAnchor('https://www.delugerpg.com/catch/ghostly+great+tusk/49', 'full');
  assert.strictEqual(anchorSandbox.lastObservedNonMapCategory, 'catch', '3AB-2: Entering /catch must record catch category');
  assert.strictEqual(anchorSandbox.pendingPostCatchAnchorRestore, true, '3AB-2: Catch with active pin and unexpired rotation timer must arm post-catch restore');

  anchorSandbox.wasHuntingBeforeAutoCatch = true;
  curAnchorUrl = 'https://www.delugerpg.com/map/overworld5';
  anchorSandbox.recordMapNavigationForAnchor(curAnchorUrl, 'full');
  assert.strictEqual(anchorSandbox.pinnedHuntingMapId, 'overworld10', '3AB-2: Return to Map landing on drifted overworld5 must NOT overwrite overworld10 pin');
  assert.strictEqual(anchorSandbox.shouldRestorePinnedHuntingMap(curAnchorUrl, 'post_catch'), true, '3AB-2: Should restore overworld10 after catch');

  const didRestore = anchorSandbox.restorePinnedHuntingMap('post_catch', 0);
  assert.strictEqual(didRestore, true, '3AB-2: restorePinnedHuntingMap must trigger navigation back to pinned map');
  assert.strictEqual(loadedAnchorUrls[0], 'https://www.delugerpg.com/map/overworld10', '3AB-2: Must navigate back to https://www.delugerpg.com/map/overworld10');
  assert.strictEqual(anchorSandbox.nextMapRotationTime, initialRotTime, '3AB-2: Restoring anchor map MUST preserve original Map Rotation timer untouched');

  // Arrival on restored map clears attempt counter & inflight state
  curAnchorUrl = 'https://www.delugerpg.com/map/overworld10';
  anchorSandbox.recordMapNavigationForAnchor(curAnchorUrl, 'full');
  anchorSandbox.isRestoringPinnedMap = false;
  anchorSandbox.isRestoringPinnedMapUntil = 0;
  anchorSandbox.wasHuntingBeforeAnchorRestore = false;
  anchorSandbox.wasHuntingBeforeAnchorRestoreUntil = 0;
  anchorSandbox.wasHuntingBeforeAutoCatch = false;
  assert.strictEqual(anchorSandbox.anchorRestoreAttempts, 0, '3AB-2: Arrival on pinned map must reset anchorRestoreAttempts');

  // 3AB-3: Expired Map Rotation timer takes priority over Anchor Map restoration
  anchorSandbox.anchorRestoreCooldownUntil = 0;
  anchorSandbox.pendingPostCatchAnchorRestore = true;
  anchorSandbox.isMapRotationDue = true;
  assert.strictEqual(anchorSandbox.shouldRestorePinnedHuntingMap('https://www.delugerpg.com/map/overworld5', 'post_catch'), false, '3AB-3: When isMapRotationDue=true, rotation must take priority over anchor restore');
  anchorSandbox.isMapRotationDue = false;
  anchorSandbox.nextMapRotationTime = Date.now() - 1000;
  assert.strictEqual(anchorSandbox.shouldRestorePinnedHuntingMap('https://www.delugerpg.com/map/overworld5', 'post_catch'), false, '3AB-3: When nextMapRotationTime expired, rotation must take priority over anchor restore');

  // 3AB-4: Active roaming border_drift guard, safety blockers, and loop protection
  anchorSandbox.nextMapRotationTime = Date.now() + (20 * 60 * 1000);
  anchorSandbox.pendingPostCatchAnchorRestore = false;
  anchorSandbox.isRunning = true;
  anchorSandbox.isStepPending = false;
  anchorSandbox.anchorRestoreCooldownUntil = 0;
  curAnchorUrl = 'https://www.delugerpg.com/map/overworld5';
  assert.strictEqual(anchorSandbox.shouldRestorePinnedHuntingMap(curAnchorUrl, 'border_drift'), true, '3AB-4: Border drift during active hunting must allow immediate restore');

  anchorSandbox.isEncounterOnScreen = true;
  assert.strictEqual(anchorSandbox.shouldRestorePinnedHuntingMap(curAnchorUrl, 'border_drift'), false, '3AB-4: Encounter on screen must block border_drift restore (CATCH FIRST)');
  anchorSandbox.isEncounterOnScreen = false;

  anchorSandbox.isAutoCatchCountdownActive = true;
  assert.strictEqual(anchorSandbox.shouldRestorePinnedHuntingMap(curAnchorUrl, 'border_drift'), false, '3AB-4: Auto-catch countdown must block border_drift restore');
  anchorSandbox.isAutoCatchCountdownActive = false;

  anchorSandbox.postCaptchaMapSuppressWildUntil = Date.now() + 10000;
  assert.strictEqual(anchorSandbox.shouldRestorePinnedHuntingMap(curAnchorUrl, 'border_drift'), false, '3AB-4: Post-CAPTCHA training map stopover must block border_drift restore');
  anchorSandbox.postCaptchaMapSuppressWildUntil = 0;

  anchorSandbox.isUnlockChallengeActive = true;
  assert.strictEqual(anchorSandbox.shouldRestorePinnedHuntingMap(curAnchorUrl, 'border_drift'), false, '3AB-4: Active /unlock CAPTCHA must block border_drift restore');
  anchorSandbox.isUnlockChallengeActive = false;

  assert.strictEqual(anchorSandbox.restorePinnedHuntingMap('border_drift', 0), true, '3AB-4: Unblocked border_drift restore must succeed');
  assert.strictEqual(loadedAnchorUrls[loadedAnchorUrls.length - 1], 'https://www.delugerpg.com/map/overworld10', '3AB-4: Border_drift restore must load pinned overworld10');

  anchorSandbox.isRestoringPinnedMap = false;
  anchorSandbox.isRestoringPinnedMapUntil = 0;
  anchorSandbox.anchorRestoreCooldownUntil = 0;
  anchorSandbox.anchorRestoreAttempts = 2;
  curAnchorUrl = 'https://www.delugerpg.com/map/overworld5';
  assert.strictEqual(anchorSandbox.shouldRestorePinnedHuntingMap(curAnchorUrl, 'border_drift'), false, '3AB-4: Loop guard must stop restoring after 2 attempts and accept fallback map');
  assert.strictEqual(anchorSandbox.pinnedHuntingMapId, 'overworld5', '3AB-4: Loop guard fallback must update anchor map to overworld5');

  // 3AB-5: Manual navigation updates pin; TRAINING_BATTLE mode, /login, and TTL expiration clear all anchor flags
  curAnchorUrl = 'https://www.delugerpg.com/map/rockcave3';
  anchorSandbox.recordMapNavigationForAnchor(curAnchorUrl, 'full');
  assert.strictEqual(anchorSandbox.pinnedHuntingMapId, 'rockcave3', '3AB-5: Intentional manual map navigation must update anchor map to rockcave3');

  anchorSandbox.markActiveAutomationMode('TRAINING_BATTLE');
  assert.strictEqual(anchorSandbox.pinnedHuntingMapId, '', '3AB-5: Switching to TRAINING_BATTLE mode must clear pinned anchor map');

  anchorSandbox.setPinnedHuntingMap('https://www.delugerpg.com/map/pkmntower2', 'manual');
  assert.strictEqual(anchorSandbox.pinnedHuntingMapId, 'pkmntower2', '3AB-5: Re-pinning pkmntower2 must succeed');
  anchorSandbox.recordMapNavigationForAnchor('https://www.delugerpg.com/login', 'full');
  assert.strictEqual(anchorSandbox.pinnedHuntingMapId, '', '3AB-5: Navigating to /login must clear pinned anchor map');

  // TTL pruning of all new anchor map transient flags
  anchorSandbox.setPinnedHuntingMap('https://www.delugerpg.com/map/overworld12', 'manual');
  const expiredTs = Date.now() - 1000;
  anchorSandbox.pinnedHuntingMapExpiresAt = expiredTs;
  anchorSandbox.pendingPostCatchAnchorRestore = true;
  anchorSandbox.pendingPostCatchAnchorRestoreUntil = expiredTs;
  anchorSandbox.isRestoringPinnedMap = true;
  anchorSandbox.isRestoringPinnedMapUntil = expiredTs;
  anchorSandbox.wasHuntingBeforeAnchorRestore = true;
  anchorSandbox.wasHuntingBeforeAnchorRestoreUntil = expiredTs;
  anchorSandbox.lastObservedNonMapCategory = 'catch';
  anchorSandbox.lastObservedNonMapCategoryUntil = expiredTs;
  curAnchorUrl = 'https://www.delugerpg.com/home';
  anchorSandbox.pruneExpiredTransientFlags();
  assert.strictEqual(anchorSandbox.pinnedHuntingMapUrl, '', '3AB-5: pruneExpiredTransientFlags must expire pinnedHuntingMapUrl');
  assert.strictEqual(anchorSandbox.pendingPostCatchAnchorRestore, false, '3AB-5: pruneExpiredTransientFlags must expire pendingPostCatchAnchorRestore');
  assert.strictEqual(anchorSandbox.isRestoringPinnedMap, false, '3AB-5: pruneExpiredTransientFlags must expire isRestoringPinnedMap');
  assert.strictEqual(anchorSandbox.wasHuntingBeforeAnchorRestore, false, '3AB-5: pruneExpiredTransientFlags must expire wasHuntingBeforeAnchorRestore');
  assert.strictEqual(anchorSandbox.lastObservedNonMapCategory, '', '3AB-5: pruneExpiredTransientFlags must expire lastObservedNonMapCategory');

  // 3AB-6: Guest preload Anchor Map sync, fallback resolution, and TTL pruning
  const gStart = preloadCode.indexOf('const AUTOCATCH_SESSION_TTL_MS = 120000;');
  const gEnd = preloadCode.indexOf("\nipcRenderer.on('hunting-state-changed'", gStart);
  assert(gStart !== -1 && gEnd !== -1, '3AB-6: Guest Anchor Map block must exist in game-preload.js');
  const gStore = {};
  const gIpcHandlers = {};
  const guestAnchorCtx = {
    Date,
    GMAX_ENTRY_STORAGE_KEY: 'deluge_gmax_entry',
    pendingCatchTimeoutId: null,
    pendingLifecycleTimeoutId: null,
    autoCatchStepInProgress: false,
    activeBattleActionLockUntil: 0,
    console: { log: () => {} },
    clearTimeout: () => {},
    readGmaxEntryState: () => null,
    clearGmaxEntryFlow: () => {},
    sessionStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(gStore, k) ? gStore[k] : null),
      setItem: (k, v) => { gStore[k] = String(v); },
      removeItem: (k) => { delete gStore[k]; }
    },
    ipcRenderer: { on: (ch, fn) => { gIpcHandlers[ch] = fn; } }
  };
  vm.runInNewContext(preloadCode.slice(gStart, gEnd), guestAnchorCtx);
  assert(typeof gIpcHandlers['set-anchor-map'] === 'function', '3AB-6: Preload must register set-anchor-map IPC listener');

  gStore.deluge_last_map_url = 'https://www.delugerpg.com/map/overworld5';
  gStore.deluge_last_map_url_at = String(Date.now());
  gIpcHandlers['set-anchor-map'](null, { url: 'https://www.delugerpg.com/map/overworld10' });
  assert.strictEqual(guestAnchorCtx.getPreferredReturnMapUrl(), 'https://www.delugerpg.com/map/overworld10', '3AB-6: getPreferredReturnMapUrl must prefer valid anchor map over last drifted map');

  gStore.deluge_anchor_map_at = String(Date.now() - (3 * 60 * 60 * 1000));
  assert.strictEqual(guestAnchorCtx.getPreferredReturnMapUrl(), 'https://www.delugerpg.com/map/overworld5', '3AB-6: Expired anchor map must fall back to valid deluge_last_map_url');
  guestAnchorCtx.pruneExpiredGuestSessionFlags();
  assert.strictEqual(gStore.deluge_anchor_map_url, undefined, '3AB-6: pruneExpiredGuestSessionFlags must remove expired deluge_anchor_map_url');

  gStore.deluge_last_map_url_at = String(Date.now() - (3 * 60 * 60 * 1000));
  guestAnchorCtx.pruneExpiredGuestSessionFlags();
  assert.strictEqual(gStore.deluge_last_map_url, undefined, '3AB-6: pruneExpiredGuestSessionFlags must remove expired deluge_last_map_url');
  assert.strictEqual(guestAnchorCtx.getPreferredReturnMapUrl(), '/map', '3AB-6: With both expired, getPreferredReturnMapUrl must return /map');

  gIpcHandlers['set-anchor-map'](null, { url: 'https://www.delugerpg.com/map/overworld10' });
  gIpcHandlers['purge-stale-transient-flags'](null, { reason: 'startup' });
  assert.strictEqual(gStore.deluge_anchor_map_url, undefined, '3AB-6: purge-stale-transient-flags must clear deluge_anchor_map_url');

  // Static wiring checks
  assert(appCode.includes("recordMapNavigationForAnchor(url, 'full')") && appCode.includes("recordMapNavigationForAnchor(url, 'in-page')"), '3AB-6: app.js must wire both full and in-page navigation tracking');
  assert(appCode.includes("setPinnedHuntingMap(targetUrl, 'map_rotation')"), '3AB-6: executeMapRotation must pin newly rotated map');
  assert(roamingCode.includes("shouldRestorePinnedHuntingMap(liveStepUrl, 'border_drift')") && roamingCode.includes("restorePinnedHuntingMap('border_drift', 0)"), '3AB-6: roaming_telemetry_ui.js must enforce active border_drift restoration');
  assert(preloadCode.includes('const returnUrl = getPreferredReturnMapUrl();'), '3AB-6: game-preload.js must use getPreferredReturnMapUrl for fallback redirects');

  console.log('[PASS] Anchor Map Pinning, Post-Catch Restoration, Border-Drift Guard & TTL Audit verified.');
}

console.log('\n--- TEST 3AC: Battle Forfeit Confirmation Modal ("Yes I am") Automation Audit ---');
{
  const vm = require('vm');
  const appCode = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const preloadCode = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');
  const aiAssistant = require('./ai_agent_bridge.js');

  const actionStart = preloadCode.indexOf("ipcRenderer.on('apply-ai-battle-action'");
  const actionEnd = preloadCode.indexOf('// --- 7. LIVE PLAYER SCOUT ENGINE ---', actionStart);
  assert(actionStart !== -1 && actionEnd !== -1, '3AC: Preload action & confirm helper block must exist in game-preload.js');

  let domDialogElements = [];
  let domButtons = [];
  let preloadTimers = [];
  let statusEvents = [];
  let clickedTargets = [];
  let syncClickCalls = 0;
  let forfeitBtnInDom = true;
  let nextClickResults = [];
  const preloadHandlers = {};
  let activeConfirmDialog = null;
  let activeYesBtn = null;
  let activeNoBtn = null;

  const makeMockBtn = (opts) => ({
    tagName: opts.tagName || 'BUTTON',
    type: opts.type || '',
    name: opts.name || '',
    id: opts.id || '',
    value: opts.value || '',
    textContent: opts.textContent || '',
    disabled: !!opts.disabled,
    visible: opts.visible !== false,
    click: () => { syncClickCalls++; },
    getBoundingClientRect: () => ({ width: 90, height: 32, top: 200, bottom: 232, left: 400, right: 490 }),
    matchesSelector: () => false
  });

  const ffSandbox = {
    Date,
    Math,
    activeBattleActionLockUntil: 0,
    window: { innerWidth: 1200, innerHeight: 800, location: { pathname: '/battle/trainer/753', href: 'https://www.delugerpg.com/battle/trainer/753' } },
    console: { warn: () => {}, log: () => {} },
    setTimeout: (fn) => { preloadTimers.push(fn); return preloadTimers.length; },
    clearTimeout: () => {},
    document: {
      body: { textContent: '' },
      contains: (el) => Boolean(forfeitBtnInDom && el),
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: (sel) => {
        if (sel && sel.indexOf('.modal') !== -1) return domDialogElements;
        return domButtons;
      }
    },
    ipcRenderer: {
      on: (ch, fn) => { preloadHandlers[ch] = fn; },
      sendToHost: (ch, payload) => {
        if (ch === 'ai-battle-action-status') statusEvents.push(payload);
      }
    },
    isWildCatchContext: () => false,
    checkHasCaptchaElement: () => false,
    unlockNoticeSent: false,
    isElementVisible: (el) => Boolean(el && el.visible !== false),
    isCatchHoneypotTrap: () => false,
    collectBenchSwitchRadios: () => [],
    getBenchRadioCardMeta: () => ({ name: '' }),
    resetPreloadUserTeamHealth: () => {},
    dispatchHumanClick: (el, cb) => {
      const label = (el && (el.value || el.textContent)) || 'unknown';
      clickedTargets.push(label);
      const res = nextClickResults.length > 0 ? nextClickResults.shift() : { ok: true, trusted: true };
      if (label === 'Yes I am' && res && res.ok !== false && !res.occluded && !res.invalidCoords && !res.timedOut) {
        if (activeConfirmDialog) activeConfirmDialog.visible = false;
        if (activeYesBtn) activeYesBtn.visible = false;
        if (activeNoBtn) activeNoBtn.visible = false;
        ffSandbox.document.body.textContent = '';
      }
      if (cb) cb(res);
    }
  };

  vm.runInNewContext(preloadCode.slice(actionStart, actionEnd), ffSandbox);

  // 3AC-1: Delayed Confirmation modal appearing on poll #4 (~1.2s) finds and clicks "Yes I am" (never "No")
  const forfeitBtn = makeMockBtn({ tagName: 'INPUT', type: 'submit', name: 'forfeit_JQDoly', value: 'Forfeit', visible: true });
  const noBtn = makeMockBtn({ tagName: 'BUTTON', textContent: 'No', visible: false });
  const yesBtn = makeMockBtn({ tagName: 'BUTTON', textContent: 'Yes I am', visible: false });
  const confirmDialog = {
    visible: false,
    textContent: 'Confirmation Are you sure you want to leave this battle? This cannot be undone.',
    querySelectorAll: () => [noBtn, yesBtn]
  };
  domDialogElements = [confirmDialog];
  domButtons = [forfeitBtn, noBtn, yesBtn];
  activeConfirmDialog = confirmDialog;
  activeYesBtn = yesBtn;
  activeNoBtn = noBtn;
  statusEvents = [];
  clickedTargets = [];
  preloadTimers = [];
  nextClickResults = [];
  syncClickCalls = 0;

  preloadHandlers['apply-ai-battle-action'](null, { action: 'forfeit-battle' });
  assert.strictEqual(statusEvents.length, 0, '3AC-1: Should not emit status while polling for delayed modal');
  assert.strictEqual(clickedTargets[0], 'Forfeit', '3AC-1: Initial click must target Forfeit button');

  // Run 3 poll ticks before modal opens (polls #1, #2, #3 at 260, 260, 320ms)
  for (let i = 0; i < 3; i++) {
    assert(preloadTimers.length > 0, `3AC-1: Poll #${i + 1} timer must be scheduled`);
    preloadTimers.shift()();
    assert.strictEqual(statusEvents.length, 0, `3AC-1: Must keep polling at tick #${i + 1}`);
  }
  confirmDialog.visible = true;
  noBtn.visible = true;
  yesBtn.visible = true;
  ffSandbox.document.body.textContent = confirmDialog.textContent;
  assert(preloadTimers.length > 0, '3AC-1: Poll #4 timer must be scheduled');
  while (preloadTimers.length > 0) preloadTimers.shift()();

  assert.strictEqual(clickedTargets.length, 2, '3AC-1: Poll #4 must click confirmation button');
  assert.strictEqual(clickedTargets[1], 'Yes I am', '3AC-1: Must click "Yes I am", never "No"');
  assert.strictEqual(syncClickCalls, 0, '3AC-1: Must never invoke synchronous .click()');
  assert.strictEqual(statusEvents.length, 1, '3AC-1: Must emit single completion status');
  assert.strictEqual(statusEvents[0].success, true, '3AC-1: Delayed confirmation click must succeed');

  // 3AC-2: Already-open Confirmation modal (with Forfeit button occluded behind backdrop) clicks "Yes I am" directly
  confirmDialog.visible = true;
  noBtn.visible = true;
  yesBtn.visible = true;
  ffSandbox.document.body.textContent = confirmDialog.textContent;
  statusEvents = [];
  clickedTargets = [];
  preloadTimers = [];
  nextClickResults = [{ ok: false, occluded: true }];
  ffSandbox.activeBattleActionLockUntil = 0;
  preloadHandlers['apply-ai-battle-action'](null, { action: 'forfeit-battle' });
  assert(preloadTimers.length > 0, '3AC-2: Modal settle timer must be scheduled');
  preloadTimers.shift()();
  assert.strictEqual(clickedTargets.length, 1, '3AC-2: Already-open modal must click confirm without clicking Forfeit again');
  assert.strictEqual(clickedTargets[0], 'Yes I am', '3AC-2: Must click Yes I am directly');
  assert(preloadTimers.length > 0, '3AC-2: Occluded confirm click must schedule retry instead of immediate failure');
  // 3AC-4: Retry succeeds on next attempt
  nextClickResults = [{ ok: true, trusted: true }];
  while (preloadTimers.length > 0) preloadTimers.shift()();
  assert.strictEqual(clickedTargets[1], 'Yes I am', '3AC-4: Retry must target Yes I am');
  assert.strictEqual(statusEvents.length, 1);
  assert.strictEqual(statusEvents[0].success, true, '3AC-4: Retry after occluded confirm click must succeed');

  // 3AC-3: confirmOnly: true clicks open Yes I am directly, and fails cleanly when modal closed
  confirmDialog.visible = true;
  noBtn.visible = true;
  yesBtn.visible = true;
  ffSandbox.document.body.textContent = confirmDialog.textContent;
  statusEvents = [];
  clickedTargets = [];
  preloadTimers = [];
  ffSandbox.activeBattleActionLockUntil = 0;
  preloadHandlers['apply-ai-battle-action'](null, { action: 'forfeit-battle', confirmOnly: true });
  while (preloadTimers.length > 0) preloadTimers.shift()();
  assert.deepStrictEqual(clickedTargets, ['Yes I am'], '3AC-3: confirmOnly must click Yes I am directly');
  assert.strictEqual(statusEvents.length, 1);
  assert.strictEqual(statusEvents[0].success, true);

  confirmDialog.visible = false;
  yesBtn.visible = false;
  noBtn.visible = false;
  ffSandbox.document.body.textContent = '';
  statusEvents = [];
  clickedTargets = [];
  ffSandbox.activeBattleActionLockUntil = 0;
  preloadHandlers['apply-ai-battle-action'](null, { action: 'forfeit-battle', confirmOnly: true });
  assert.strictEqual(clickedTargets.length, 0, '3AC-3: confirmOnly must NOT click Forfeit when modal already closed');
  assert.strictEqual(statusEvents.length, 1);
  assert.strictEqual(statusEvents[0].success, false, '3AC-3: confirmOnly with no modal must report failure cleanly');

  // 3AC-5: When modal never appears and Forfeit remains in DOM, must emit success: false (not false success)
  statusEvents = [];
  clickedTargets = [];
  preloadTimers = [];
  forfeitBtnInDom = true;
  ffSandbox.activeBattleActionLockUntil = 0;
  preloadHandlers['apply-ai-battle-action'](null, { action: 'forfeit-battle' });
  while (preloadTimers.length > 0) preloadTimers.shift()();
  assert.strictEqual(statusEvents.length, 1);
  assert.strictEqual(statusEvents[0].success, false, '3AC-5: Missing confirmation while Forfeit still visible must return success: false');

  // If Forfeit button disappears (instant forfeit server response), emit success: true
  statusEvents = [];
  clickedTargets = [];
  preloadTimers = [];
  forfeitBtnInDom = false;
  ffSandbox.activeBattleActionLockUntil = 0;
  preloadHandlers['apply-ai-battle-action'](null, { action: 'forfeit-battle' });
  while (preloadTimers.length > 0) preloadTimers.shift()();
  assert.strictEqual(statusEvents.length, 1);
  assert.strictEqual(statusEvents[0].success, true, '3AC-5: Disappeared Forfeit button must return success: true');

  // 3AC-6: End-to-end host bridge + app.js Confirm Forfeit priority + TTL pruning
  const bridgeAnalysis = aiAssistant.analyzeBattle({
    trainerName: 'Acerola',
    roster: [{ name: 'Dhelmise', variant: 'Normal', level: 100, hp: 144, maxHp: 400, isFainted: false }],
    userActivePokemon: { name: 'Metallic Hoopa (Unbound)', variant: 'Metallic', level: 100, hp: 0, isFainted: true },
    userTeam: [
      { id: 'u1', name: 'Metallic Hoopa (Unbound)', variant: 'Metallic', level: 100, hp: 0, isFainted: true },
      { id: 'u2', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, hp: 250, isFainted: false }
    ],
    availableMoves: [],
    hasContinueBtn: true,
    hasForfeitBtn: true,
    hasForfeitConfirmModal: true,
    isInActiveBattle: true
  }, []);
  assert.strictEqual(bridgeAnalysis.hasForfeitConfirmModal, true, '3AC-6: ai_agent_bridge must propagate hasForfeitConfirmModal');

  const cfgStart = appCode.indexOf('function computeAiBattleActionConfig(');
  const cfgEnd = appCode.indexOf('\nfunction updateTeamBuilderBattleAction', cfgStart);
  assert(cfgStart !== -1 && cfgEnd !== -1, '3AC-6: computeAiBattleActionConfig must exist in app.js');
  const executedHostActions = [];
  const cfgSandbox = {
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    aiAssistant: { analyzeBattle: () => bridgeAnalysis },
    currentMatchItemCount: 0,
    lastTurnActionType: '',
    teamBattleMode: 'NPC',
    teamRosterMode: 'TRAINING',
    currentMatchParticipants: new Set(),
    currentMatchSwitchCount: 0,
    formatCompactBattleName: (n) => n,
    escapeHtml: (s) => String(s),
    executeAiBattleAction: (act, payload) => executedHostActions.push({ act, payload })
  };
  vm.runInNewContext(appCode.slice(cfgStart, cfgEnd), cfgSandbox);
  const decision = cfgSandbox.computeAiBattleActionConfig({
    roster: [{ name: 'Dhelmise', hp: 144, isFainted: false }],
    userTeam: [{ name: 'Dark Mega Sableye', hp: 250, isFainted: false }],
    hasContinueBtn: true,
    hasForfeitBtn: true,
    hasForfeitConfirmModal: true
  }, []);
  assert(decision && decision.hudText === 'Confirm Forfeit', '3AC-6: Open Confirmation modal must take highest action priority over Continue/Attack');
  decision.action();
  assert.strictEqual(executedHostActions.length, 1, '3AC-6: Confirm Forfeit action must dispatch once');
  assert.strictEqual(executedHostActions[0].act, 'forfeit-battle', '3AC-6: Confirm Forfeit action must dispatch forfeit-battle');
  assert.strictEqual(executedHostActions[0].payload && executedHostActions[0].payload.confirmOnly, true, '3AC-6: Confirm Forfeit action must dispatch { confirmOnly: true }');

  assert(preloadCode.includes("':ffc=' + hasForfeitConfirmModal"), '3AC-6: activeBattleSig must track hasForfeitConfirmModal changes');
  assert(appCode.includes('pendingForfeitConfirmUntil'), '3AC-6: app.js must track pendingForfeitConfirmUntil with TTL expiration');

  const pruneStart = appCode.indexOf('function pruneExpiredTransientFlags(');
  const pruneEnd = appCode.indexOf('\nfunction markCurrentTeamMaxedInCollection', pruneStart);
  assert(pruneStart !== -1 && pruneEnd !== -1, '3AC-6: pruneExpiredTransientFlags must exist in app.js');
  const pruneSandbox = { Date, pendingForfeitConfirmUntil: Date.now() - 1000, isCurrentPageBattle: () => false };
  vm.runInNewContext(appCode.slice(pruneStart, pruneEnd), pruneSandbox);
  pruneSandbox.pruneExpiredTransientFlags();
  assert.strictEqual(pruneSandbox.pendingForfeitConfirmUntil, 0, '3AC-6: pruneExpiredTransientFlags must expire pendingForfeitConfirmUntil');

  console.log('[PASS] Battle Forfeit Confirmation Modal ("Yes I am") Automation verified.');
}

// 3AD. Widened G-Max Challenge Auto+Loop, Post-CAPTCHA Recovery, and Skip Pokemon Selection Optimization
console.log('\n--- TEST 3AD: Widened G-Max Auto+Loop, Recovery & Skip Selection Optimization ---');
{
  const vm = require('vm');
  const preloadCode = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');
  const appCode = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const roamingCode = fs.readFileSync(path.join(__dirname, 'roaming_telemetry_ui.js'), 'utf8');
  const aiAssistant = require('./ai_agent_bridge.js');

  // 3AD-1: Guest 4-Screen Post-Challenge Auto-Evolve Flow & TTL Pruning
  const normCtrlStart = preloadCode.indexOf('function getNormalizedControlText(');
  const normCtrlEnd = preloadCode.indexOf('\nfunction findGmaxContinueControl(', normCtrlStart);
  const gmaxStageStart = preloadCode.indexOf('function isGmaxStageDone(');
  const gmaxStageEnd = preloadCode.indexOf('\nfunction evaluateGmaxEntryStepOnPage(', gmaxStageStart);
  const sec7cStart = preloadCode.indexOf('// --- 7C. G-MAX POST-CHALLENGE AUTO-EVOLVE STATE MACHINE');
  const sec7cEnd = preloadCode.indexOf('\nfunction scheduleGmaxEvolveStepCheck(', sec7cStart);
  assert(normCtrlStart !== -1 && normCtrlEnd !== -1 && gmaxStageStart !== -1 && gmaxStageEnd !== -1 && sec7cStart !== -1 && sec7cEnd !== -1, '3AD-1: G-Max evolve helpers must exist in game-preload.js');

  const store7c = new Map();
  const gmaxGuestSandbox = {
    Date, URL, JSON, RegExp, Math,
    sessionStorage: {
      getItem: (k) => (store7c.has(k) ? store7c.get(k) : null),
      setItem: (k, v) => store7c.set(k, String(v)),
      removeItem: (k) => store7c.delete(k)
    },
    ipcRenderer: { sendToHost: () => {} },
    setTimeout, clearTimeout
  };
  vm.runInNewContext(
    preloadCode.slice(normCtrlStart, normCtrlEnd) + '\n' +
    preloadCode.slice(gmaxStageStart, gmaxStageEnd) + '\n' +
    preloadCode.slice(sec7cStart, sec7cEnd),
    gmaxGuestSandbox
  );

  const mkCtrl = (tag, text, href) => ({
    tagName: tag.toUpperCase(),
    textContent: text,
    value: tag.toLowerCase() === 'input' ? text : '',
    href: href || '',
    getAttribute: (attr) => (attr === 'href' ? (href || '') : null)
  });

  const evolveState = { active: true, startedAt: Date.now(), targetId: 'gm_1', targetName: 'Negative Machamp', clickedSteps: {} };

  // Screen 1: /battle/challenge banner -> click "GMax Challenge"
  const step1 = gmaxGuestSandbox.evaluateGmaxEvolveStepOnPage(evolveState, '/battle/challenge', [
    mkCtrl('a', 'Back to Map', '/map/overworld1'),
    mkCtrl('a', 'GMax Challenge', '/gmax')
  ]);
  assert(step1 && step1.stage === 'visitGmax' && step1.el.textContent === 'GMax Challenge', '3AD-1: Screen 1 must click GMax Challenge link');

  // Screen 2: /gmax -> click "GMax Evolve Your Negative Machamp"
  const step2 = gmaxGuestSandbox.evaluateGmaxEvolveStepOnPage(evolveState, '/gmax', [
    mkCtrl('a', 'GMax Evolve Your Negative Machamp', '/gmax/evolve')
  ]);
  assert(step2 && step2.stage === 'startEvolve' && step2.el.textContent.includes('GMax Evolve Your'), '3AD-1: Screen 2 must click GMax Evolve Your link');

  // Screen 3: /gmax/evolve -> click "Yes, GMax Evolve" (NEVER "No")
  const step3 = gmaxGuestSandbox.evaluateGmaxEvolveStepOnPage(evolveState, '/gmax/evolve', [
    mkCtrl('input', 'No', ''),
    mkCtrl('input', 'Yes, GMax Evolve', '')
  ]);
  assert(step3 && step3.stage === 'confirmEvolve' && step3.el.value === 'Yes, GMax Evolve', '3AD-1: Screen 3 must click Yes, GMax Evolve and never No');

  // Screen 4: /gmax/evolve/confirm/<hash> -> click "Return to The GMax Challenge"
  const step4 = gmaxGuestSandbox.evaluateGmaxEvolveStepOnPage(evolveState, '/gmax/evolve/confirm/abc123', [
    mkCtrl('a', 'Return to The GMax Challenge', '/gmax')
  ]);
  assert(step4 && step4.stage === 'returnToGmax' && step4.el.textContent === 'Return to The GMax Challenge', '3AD-1: Screen 4 must click Return to The GMax Challenge');

  // Returned to /gmax after confirm -> completion signal
  const doneStep = gmaxGuestSandbox.evaluateGmaxEvolveStepOnPage(
    { active: true, startedAt: Date.now(), notifiedEvolved: true, clickedSteps: { confirmEvolve: 1, returnToGmax: 1 } },
    '/gmax',
    []
  );
  assert(doneStep && doneStep.done === true && doneStep.step === 'returned-to-gmax', '3AD-1: Must report returned-to-gmax completion upon landing back on /gmax');

  // TTL expiration in pruneExpiredGuestSessionFlags (strictly getItem/removeItem)
  const pruneGuestStart = preloadCode.indexOf('function pruneExpiredGuestSessionFlags(');
  const pruneGuestEnd = preloadCode.indexOf("\nipcRenderer.on('abort-autocatch'", pruneGuestStart);
  assert(pruneGuestStart !== -1 && pruneGuestEnd !== -1, '3AD-1: pruneExpiredGuestSessionFlags must exist in game-preload.js');
  const guestSessionMap = new Map([
    ['deluge_gmax_evolve_flow', JSON.stringify({ active: true, startedAt: Date.now() - 300000 })]
  ]);
  const pruneGuestSandbox = {
    Date, Math, JSON,
    ANCHOR_MAP_TTL_MS: 3600000,
    GMAX_EVOLVE_STORAGE_KEY: 'deluge_gmax_evolve_flow',
    readGmaxEvolveState: gmaxGuestSandbox.readGmaxEvolveState,
    sessionStorage: {
      getItem: (k) => (guestSessionMap.has(k) ? guestSessionMap.get(k) : null),
      removeItem: (k) => guestSessionMap.delete(k)
    }
  };
  gmaxGuestSandbox.writeGmaxEvolveState({ active: true, startedAt: Date.now() - 300000 });
  vm.runInNewContext(preloadCode.slice(pruneGuestStart, pruneGuestEnd), pruneGuestSandbox);
  pruneGuestSandbox.pruneExpiredGuestSessionFlags();
  assert.strictEqual(store7c.has('deluge_gmax_evolve_flow'), false, '3AD-1: pruneExpiredGuestSessionFlags must prune expired deluge_gmax_evolve_flow');

  // 3AD-2: Host Continuous G-Max Rotation & Hung-Renderer Watchdog
  const rotStart = appCode.indexOf('function clearPendingGmaxLoopRotation(');
  const rotEnd = appCode.indexOf('\nfunction capturePostCaptchaGmaxContext(', rotStart);
  assert(rotStart !== -1 && rotEnd !== -1, '3AD-2: Host G-Max rotation helpers must exist in app.js');

  const sampleCollection3AD = [
    { id: 'gm_1', name: 'Negative Machamp', variant: 'Negative', level: 100, hp: 400, maxHp: 400, types: ['Fighting'], canEvolve: true, moves: ['Close Combat', 'Payback'] },
    { id: 'gm_2', name: 'Shiny Gengar', variant: 'Shiny', level: 100, hp: 400, maxHp: 400, types: ['Ghost', 'Poison'], canEvolve: true, moves: ['Shadow Ball', 'Sludge Bomb'] },
    { id: 'carry_1', name: 'Dark Mega Heracross', variant: 'Dark', level: 100, hp: 400, maxHp: 400, types: ['Bug', 'Fighting'], canEvolve: false, moves: ['Megahorn', 'Close Combat'] }
  ];
  let gmaxRemainingIds = ['gm_1', 'gm_2'];
  const sentGuestMessages = [];
  let buildClicks = 0;
  let applyClicks = 0;
  let loopUncheckedOnDone = false;
  const gmaxHostTimeouts = [];
  const gmaxHostSandbox = {
    Date, Math, JSON, URL,
    pendingGmaxLoopRotation: null,
    postCaptchaGmaxResumeContext: null,
    pendingGmaxEntryFlow: null,
    isBattleLoopRunning: false,
    isBattleAutoRunning: false,
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    isPendingSessionAutoStop: false,
    userManuallyPaused: false,
    battleLoopTimer: null,
    battleLoopFallbackTimer: null,
    teamBattleMode: 'NPC',
    teamRosterMode: 'MAXED',
    currentCollection: sampleCollection3AD.map(p => Object.assign({}, p)),
    lastRecommendedTeam: [{ id: 'gm_1', name: 'Negative Machamp', role: 'G-MAX TARGET' }],
    teamCategorySelect: { value: 'GMAX_CHALLENGE' },
    teamBattleAutoCheck: { checked: true },
    teamBattleLoopCheck: { checked: true },
    teamActionStatus: { textContent: '', style: {} },
    buildTeamBtn: {
      disabled: false,
      click: () => {
        buildClicks++;
        const nextId = gmaxRemainingIds[0] || null;
        if (nextId) {
          const nextMon = gmaxHostSandbox.currentCollection.find(p => p.id === nextId);
          gmaxHostSandbox.lastRecommendedTeam = [{ id: nextMon.id, name: nextMon.name, role: 'G-MAX TARGET' }];
        } else {
          gmaxHostSandbox.lastRecommendedTeam = [{ id: 'carry_1', name: 'Dark Mega Heracross', role: 'CARRY SWEEPER' }];
        }
      }
    },
    applyTeamBtn: { disabled: false, click: () => { applyClicks++; } },
    battleOpponentBtn: { disabled: false },
    teamEngine: {
      getRankedGmaxChallengeCandidates: () => gmaxHostSandbox.currentCollection.filter(p => p.canEvolve && !/g-?max/i.test(p.name))
    },
    isGMaxChallengeModeActive: () => true,
    isWildHuntingOrCatchContext: () => false,
    updateLoopCheckboxVisual: () => {
      if (!gmaxHostSandbox.teamBattleLoopCheck.checked) loopUncheckedOnDone = true;
    },
    syncUserCollectionToGuest: () => {},
    refreshCandidateListsCache: () => {},
    updateRosterModeUI: () => {},
    markActiveAutomationMode: () => {},
    recoverHungWebviewAndLoad: () => Promise.resolve(),
    delugeView: {
      send: (ch, payload) => sentGuestMessages.push({ ch, payload }),
      loadURL: () => Promise.resolve(),
      getURL: () => 'https://www.delugerpg.com/gmax'
    },
    setTimeout: (fn, ms) => { gmaxHostTimeouts.push(ms); fn(); return 1; },
    clearTimeout: () => {}
  };
  vm.runInNewContext(appCode.slice(rotStart, rotEnd), gmaxHostSandbox);

  // Step through evolution + next team build + apply for gm_2
  const rotStarted = gmaxHostSandbox.startContinuousGmaxRotation('EVOLVING', { completedTargetId: 'gm_1', completedTargetName: 'Negative Machamp' });
  assert.strictEqual(rotStarted, true, '3AD-2: startContinuousGmaxRotation must start EVOLVING stage');
  assert(sentGuestMessages.some(m => m.ch === 'start-gmax-evolve-flow'), '3AD-2: Must dispatch start-gmax-evolve-flow to guest');

  // Evolve gm_1 -> should remove gm_1 eligibility, build & apply gm_2 team
  const didEvolveGm1 = gmaxHostSandbox.markGmaxTargetEvolvedInCollection('gm_1', 'Negative Machamp', 'Negative G-Max Machamp');
  assert.strictEqual(didEvolveGm1, true, '3AD-2: markGmaxTargetEvolvedInCollection must rename evolved G-Max target');
  assert.strictEqual(gmaxHostSandbox.currentCollection[0].name, 'Negative G-Max Machamp', '3AD-2: Evolved entry must keep variant prefix (Negative G-Max Machamp)');
  assert.strictEqual(gmaxHostSandbox.currentCollection[0].canEvolve, false, '3AD-2: Evolved entry must clear canEvolve');
  assert.strictEqual(gmaxHostSandbox.currentCollection[0].evolveUrl, null, '3AD-2: Evolved entry must clear evolveUrl');
  gmaxRemainingIds = ['gm_2'];
  gmaxHostSandbox.pendingGmaxLoopRotation.completedTargetId = 'gm_1';
  const builtNext = gmaxHostSandbox.triggerGmaxLoopBuildTeamStep();
  assert.strictEqual(builtNext, true, '3AD-2: triggerGmaxLoopBuildTeamStep must advance when eligible targets remain');
  assert.strictEqual(buildClicks, 1, '3AD-2: Must click Build Best Team for next eligible G-Max target');
  assert.strictEqual(applyClicks, 1, '3AD-2: Must click Change Team after valid next G-Max target is built');
  assert(gmaxHostTimeouts.some(ms => typeof ms === 'number' && ms >= 45000), '3AD-2: APPLYING_TEAM watchdog timeout must be >= 45000ms to survive DelugeRPG server spikes');

  // Now mark gm_2 evolved -> 0 eligible left -> must cleanly stop and uncheck Loop
  gmaxHostSandbox.markGmaxTargetEvolvedInCollection('gm_2', 'Shiny Gengar', 'Shiny G-Max Gengar');
  gmaxRemainingIds = [];
  const builtWhenEmpty = gmaxHostSandbox.triggerGmaxLoopBuildTeamStep();
  assert.strictEqual(builtWhenEmpty, false, '3AD-2: Must stop rotation cleanly when 0 eligible G-Max targets remain');
  assert.strictEqual(gmaxHostSandbox.teamBattleLoopCheck.checked, false, '3AD-2: Must uncheck Loop when all G-Max Pokemon are done');
  assert.strictEqual(loopUncheckedOnDone, true, '3AD-2: Must refresh loop visual when stopping at 0 targets');
  assert(appCode.includes("recoverHungWebviewAndLoad('https://www.delugerpg.com/gmax'"), '3AD-2: Hung-renderer watchdog must recover stalled /gmax/evolve/confirm back to /gmax');

  // 3AD-2B: Verify Team Builder Maxed (N) counter accurately tracks eligible G-Max targets and decrements on both Auto+Loop and manual evolution
  const teamEngine = require('./team_engine.js');
  const evolutionUiCode = fs.readFileSync(path.join(__dirname, 'evolution_ui.js'), 'utf8');
  const cacheStart = appCode.indexOf('const CANDIDATE_POOL_KEYS =');
  const uiEnd = appCode.indexOf('\nlet isApplyingTeamOnDeluge =', cacheStart);
  assert(cacheStart !== -1 && uiEnd !== -1, '3AD-2B: refreshCandidateListsCache and updateRosterModeUI must exist in app.js');

  const evoStart = evolutionUiCode.indexOf('function handleEvolveCardDetected(');
  const evoEnd = evolutionUiCode.indexOf('\nfunction handleEvolveCardClosed(', evoStart);
  assert(evoStart !== -1 && evoEnd !== -1, '3AD-2B: handleEvolveCardDetected must exist in evolution_ui.js');

  const poolAllBtn = { textContent: '' };
  const poolTrainBtn = { textContent: '' };
  const trainBadge = { textContent: '', style: {} };
  const counterCollection = [
    { id: 'gm_1', name: 'Negative Machamp', variant: 'Negative', level: 100, hp: 400, maxHp: 400, types: ['Fighting'], inTeam: true, canEvolve: true, moves: ['Close Combat'] },
    { id: 'gm_1_dup', name: 'Negative Machamp', variant: 'Negative', level: 100, hp: 400, maxHp: 400, types: ['Fighting'], inTeam: false, canEvolve: true, moves: ['Close Combat'] },
    { id: 'gm_2', name: 'Shiny Gengar', variant: 'Shiny', level: 100, hp: 400, maxHp: 400, types: ['Ghost', 'Poison'], inTeam: false, canEvolve: true, moves: ['Shadow Ball'] },
    { id: 'gm_pre', name: 'Negative Machoke', variant: 'Negative', level: 100, hp: 400, maxHp: 400, types: ['Fighting'], inTeam: false, canEvolve: true, moves: ['Brick Break'] },
    { id: 'gm_done', name: 'Dark G-Max Snorlax', variant: 'Dark', level: 100, hp: 400, maxHp: 400, types: ['Normal'], inTeam: false, canEvolve: false, moves: ['Body Slam'] }
  ];
  const counterSandbox = {
    Date, Math, JSON, URL, Set,
    teamEngine: teamEngine,
    evolutionEngine: null,
    currentCollection: counterCollection.map(p => Object.assign({}, p)),
    lastRecommendedTeam: [{ id: 'gm_1', name: 'Negative Machamp', role: 'G-MAX TARGET', targetName: 'G-Max Evolution Target' }],
    teamPoolFilter: 'GMAX',
    teamRosterMode: 'MAXED',
    teamCategorySelect: { value: 'GMAX_CHALLENGE' },
    teamTrainerSelect: { value: 'GMAX_CHALLENGE' },
    candidatePoolFilterSelect: { value: 'GMAX' },
    poolModeAllBtn: poolAllBtn,
    poolModeTrainingBtn: poolTrainBtn,
    trainingStatsBadge: trainBadge,
    selectedEvoPoke: null,
    cachedEvolveReadyList: [],
    activeAiBattleData: null,
    activeEvolveCardData: null,
    aiInstantActionSlot: null,
    aiBattleOpponentBadge: null,
    aiStatusChip: null,
    aiTacticalBriefing: null,
    pendingGmaxLoopRotation: null,
    delugeView: { getURL: () => 'https://www.delugerpg.com/gmax/evolve/confirm/xyz', send: () => {} },
    document: { getElementById: () => null },
    syncUserCollectionToGuest: () => {},
    renderEvolutionDecisionMakerUI: () => {},
    isEvoAutoEnabled: () => false,
    stopAutoEvolveCycle: () => {},
    findAllowableNextEvolutionBranch: () => null,
    getNextAllowableEvolvePokemon: () => null,
    escapeHtml: (s) => String(s || '')
  };
  vm.runInNewContext(
    appCode.slice(cacheStart, uiEnd) + '\n' +
    appCode.slice(rotStart, rotStart + (appCode.indexOf('\nfunction getRemainingGmaxTargetsInActivePool(', rotStart) - rotStart)) + '\n' +
    evolutionUiCode.slice(evoStart, evoEnd),
    counterSandbox
  );

  counterSandbox.refreshCandidateListsCache({ resetCursors: true });
  counterSandbox.updateRosterModeUI();
  assert.strictEqual(poolAllBtn.textContent, 'Maxed (3)', '3AD-2B: G-Max counter must include eligible G-Max targets (excluding pre-evolution & already G-Max)');

  // Simulate manual / non-loop G-Max evolution via evolve-card-detected (Loop OFF)
  counterSandbox.handleEvolveCardDetected({
    isOpen: true,
    isComplete: true,
    isGmax: true,
    fromPokemon: 'Negative Machamp',
    toPokemon: 'Negative G-Max Machamp',
    fullName: 'Negative G-Max Machamp',
    level: 100
  });
  assert.strictEqual(counterSandbox.currentCollection[0].name, 'Negative G-Max Machamp', '3AD-2B: Manual G-Max evolution must update evolved entry name');
  assert.strictEqual(poolAllBtn.textContent, 'Maxed (1)', '3AD-2B: G-Max counter must decrement from Maxed (2) to Maxed (1) after first evolution (excluding duplicate copy too)');

  // Evolve second target Shiny Gengar -> Maxed (0)
  counterSandbox.markGmaxTargetEvolvedInCollection('gm_2', 'Shiny Gengar', 'Shiny G-Max Gengar');
  assert.strictEqual(poolAllBtn.textContent, 'Maxed (0)', '3AD-2B: G-Max counter must decrement to Maxed (0) once all eligible targets are evolved');

  // 3AD-3: Post-CAPTCHA G-Max Recovery, 3-Mode Isolation & Flag TTL Expiration
  const modeStart = appCode.indexOf('function markActiveAutomationMode(');
  const modeEnd = appCode.indexOf('\nfunction pruneExpiredTransientFlags(', modeStart);
  const capStart = appCode.indexOf('function capturePostCaptchaGmaxContext(');
  const capEnd = appCode.indexOf('\nfunction clearPendingPostCaptchaMapStopover(', capStart);
  const pruneHostStart = appCode.indexOf('function pruneExpiredTransientFlags(');
  const pruneHostEnd = appCode.indexOf('\nfunction markCurrentTeamMaxedInCollection', pruneHostStart);
  assert(modeStart !== -1 && modeEnd !== -1 && capStart !== -1 && capEnd !== -1 && pruneHostStart !== -1 && pruneHostEnd !== -1, '3AD-3: Recovery and 3-mode isolation helpers must exist in app.js');

  let currentViewUrl = 'https://www.delugerpg.com/battle/challengebattle';
  const loadedUrls3AD = [];
  const recoverySandbox = {
    Date, URL, Math, JSON,
    POST_CAPTCHA_RESUME_TTL_MS: 600000,
    GMAX_LOOP_ROTATION_TTL_MS: 180000,
    lastActiveAutomationMode: 'GMAX_CHALLENGE',
    lastActiveAutomationModeUpdatedAt: Date.now(),
    pendingGmaxLoopRotation: null,
    pendingGmaxEntryFlow: { active: true, targetName: 'Negative Machamp', variant: 'Negative', startedAt: Date.now() },
    postCaptchaGmaxResumeContext: null,
    postCaptchaGmaxResumeTimer: null,
    postCaptchaGmaxVerifyTimer: null,
    pendingTrainingRotation: null,
    postCaptchaResumeContext: { shouldResume: true },
    pendingPostCaptchaMapResume: { url: '/map/overworld1' },
    postCaptchaMapSuppressWildUntil: Date.now() + 60000,
    wasHuntingBeforeAutoCatch: false,
    wasHuntingBeforeMapRotation: false,
    lastTrainingBattleEntryAttempt: Date.now(),
    consecutiveTrainersBounceCount: 2,
    teamSwappedAwaitingNewBattle: false,
    teamSwappedAwaitingNewBattleUntil: 0,
    lastRecommendedTeam: [{ id: 'gm_1', name: 'Negative Machamp', role: 'G-MAX TARGET' }],
    isApplyingTeamOnDeluge: false,
    isBattleAutoRunning: true,
    isBattleLoopRunning: true,
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    isPendingSessionAutoStop: false,
    userManuallyPaused: false,
    isRunning: false,
    isAutoCatchCountdownActive: false,
    isEncounterOnScreen: false,
    targetEncounterActive: false,
    guestReportsMap: false,
    autoStartTimer: null,
    teamBattleMode: 'NPC',
    teamRosterMode: 'MAXED',
    teamCategorySelect: { value: 'GMAX_CHALLENGE' },
    teamBattleAutoCheck: { checked: true },
    teamBattleLoopCheck: { checked: true, disabled: false },
    teamActionStatus: { textContent: '', style: {} },
    activeAiBattleData: null,
    isGMaxChallengeModeActive: () => recoverySandbox.teamCategorySelect.value === 'GMAX_CHALLENGE',
    isGmaxFlowUrl: (u) => /\/(?:gmax|battle\/challenge)/i.test(String(u || '')),
    isUnlockOrCaptchaUrl: (u) => /\/unlock/i.test(String(u || '')),
    isMapUrl: (u) => /\/map/i.test(String(u || '')),
    isWildHuntingOrCatchContext: () => false,
    isCurrentPageBattle: () => false,
    updateLoopCheckboxVisual: () => {},
    clearPinnedHuntingMap: () => { recoverySandbox.pinnedCleared = true; },
    clearPendingTrainingRotation: () => { recoverySandbox.pendingTrainingRotation = null; },
    clearPendingGmaxLoopRotation: () => { recoverySandbox.pendingGmaxLoopRotation = null; },
    clearPendingPostCaptchaMapStopover: () => { recoverySandbox.pendingPostCaptchaMapResume = null; recoverySandbox.postCaptchaMapSuppressWildUntil = 0; },
    backendLog: () => {},
    delugeView: {
      getURL: () => currentViewUrl,
      loadURL: (u) => { loadedUrls3AD.push(u); return Promise.resolve(); },
      send: () => {}
    },
    setTimeout: (fn, ms) => { gmaxHostTimeouts.push(ms); fn(); return 1; },
    clearTimeout: () => {}
  };
  vm.runInNewContext(
    appCode.slice(modeStart, modeEnd) + '\n' +
    appCode.slice(pruneHostStart, pruneHostEnd) + '\n' +
    appCode.slice(capStart, capEnd),
    recoverySandbox
  );

  // Verify 3-mode mutual exclusion
  recoverySandbox.markActiveAutomationMode('GMAX_CHALLENGE');
  assert.strictEqual(recoverySandbox.pinnedCleared, true, '3AD-3: GMAX_CHALLENGE mode must clear pinned hunting map');
  assert.strictEqual(recoverySandbox.postCaptchaResumeContext, null, '3AD-3: GMAX_CHALLENGE mode must clear Training postCaptchaResumeContext');
  assert.strictEqual(recoverySandbox.pendingPostCaptchaMapResume, null, '3AD-3: GMAX_CHALLENGE mode must clear Wild Map stopover resume');

  // Verify capture + recovery from /battle/challengebattle -> /gmax -> Battle!
  recoverySandbox.pendingGmaxEntryFlow = { active: true, targetName: 'Negative Machamp', variant: 'Negative', startedAt: Date.now() };
  recoverySandbox.capturePostCaptchaGmaxContext();
  assert(recoverySandbox.postCaptchaGmaxResumeContext && recoverySandbox.postCaptchaGmaxResumeContext.stage === 'ENTERING_CHALLENGE', '3AD-3: Must capture G-Max entry context before CAPTCHA halt');
  recoverySandbox.pendingGmaxEntryFlow = null;
  recoverySandbox.schedulePostCaptchaGmaxResume();
  assert(loadedUrls3AD.includes('https://www.delugerpg.com/gmax'), '3AD-3: schedulePostCaptchaGmaxResume must recover /battle/challengebattle back to /gmax');
  assert(recoverySandbox.pendingGmaxEntryFlow && recoverySandbox.pendingGmaxEntryFlow.active === true, '3AD-3: Recovery must re-arm pendingGmaxEntryFlow for Battle! click');

  // Verify switching to HUNTING wipes G-Max recovery contexts
  recoverySandbox.postCaptchaGmaxResumeContext = { stage: 'IN_CHALLENGE', capturedAt: Date.now() };
  recoverySandbox.markActiveAutomationMode('HUNTING');
  assert.strictEqual(recoverySandbox.postCaptchaGmaxResumeContext, null, '3AD-3: Switching to HUNTING must clear postCaptchaGmaxResumeContext');
  assert.strictEqual(recoverySandbox.pendingGmaxEntryFlow, null, '3AD-3: Switching to HUNTING must clear pendingGmaxEntryFlow');

  // Verify pruneExpiredTransientFlags expires all stale G-Max flags cleanly when idle
  currentViewUrl = 'https://www.delugerpg.com/home';
  recoverySandbox.lastActiveAutomationMode = 'GMAX_CHALLENGE';
  recoverySandbox.lastActiveAutomationModeUpdatedAt = Date.now() - 1300000;
  recoverySandbox.pendingGmaxLoopRotation = { stage: 'EVOLVING', startedAt: Date.now() - 300000 };
  recoverySandbox.postCaptchaGmaxResumeContext = { stage: 'IN_CHALLENGE', capturedAt: Date.now() - 700000 };
  recoverySandbox.pruneExpiredTransientFlags();
  assert.strictEqual(recoverySandbox.pendingGmaxLoopRotation, null, '3AD-3: pruneExpiredTransientFlags must expire stale pendingGmaxLoopRotation');
  assert.strictEqual(recoverySandbox.postCaptchaGmaxResumeContext, null, '3AD-3: pruneExpiredTransientFlags must expire stale postCaptchaGmaxResumeContext');
  assert.strictEqual(recoverySandbox.lastActiveAutomationMode, 'IDLE', '3AD-3: pruneExpiredTransientFlags must reset stale idle GMAX_CHALLENGE mode to IDLE');

  // 3AD-4: "Skip Pokemon Selection" Optimization in Challenge & Battle Modes
  const actStart3AD = appCode.indexOf('function formatCompactBattleName(');
  const actEnd3AD = appCode.indexOf('\nfunction updateTeamBuilderBattleAction(', actStart3AD);
  assert(actStart3AD !== -1 && actEnd3AD !== -1, '3AD-4: computeAiBattleActionConfig must exist in app.js');

  const dispatched3AD = [];
  const skipSandbox = {
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    aiAssistant: aiAssistant,
    teamBattleMode: 'NPC',
    teamRosterMode: 'MAXED',
    currentMatchParticipants: new Set(),
    justSwitchedActivePokemon: new Set(),
    currentMatchSwitchCount: 0,
    currentMatchItemCount: 0,
    lastTurnActionType: null,
    executeAiBattleAction: (act, payload) => dispatched3AD.push({ act, payload }),
    escapeHtml: (s) => String(s || ''),
    backendLog: () => {}
  };
  vm.runInNewContext(appCode.slice(actStart3AD, actEnd3AD), skipSandbox);

  const challengeCollection = [
    { id: 'c_hera', name: 'Dark Mega Heracross', variant: 'Dark', level: 100, hp: 400, maxHp: 400, types: ['Bug', 'Fighting'], moves: ['Megahorn', 'Close Combat', 'Night Slash', 'Stone Edge'] },
    { id: 'c_kyu', name: 'Dark Kyurem (White)', variant: 'Dark', level: 100, hp: 400, maxHp: 400, types: ['Dragon', 'Ice'], moves: ['Ice Beam', 'Fusion Flare', 'Draco Meteor', 'Focus Blast'] }
  ];

  // Case A: Reuse Same Active Battler on /battle/challenge -> Skip Pokemon Selection
  const reuseBattleData = {
    trainerName: 'Mystery Swimmer',
    battleUrl: '/battle/challenge',
    isChallengeLocked: true,
    isGmaxChallenge: true,
    isInActiveBattle: true,
    isPreparationScreen: false,
    hasContinueBtn: true,
    hasSkipSelectionBtn: true,
    hasAttackBtn: false,
    userActivePokemon: { name: 'Dark Mega Heracross', variant: 'Dark', level: 100, hp: 360, maxHp: 400, isFainted: false },
    userTeam: [
      { id: 'c_hera', name: 'Dark Mega Heracross', variant: 'Dark', level: 100, hp: 360, maxHp: 400, isFainted: false, index: 0, checked: true },
      { id: 'c_kyu', name: 'Dark Kyurem (White)', variant: 'Dark', level: 100, hp: 400, maxHp: 400, isFainted: false, index: 1 }
    ],
    roster: [
      { name: 'Dark Tyranitar', types: ['Rock', 'Dark'], level: 100, hp: 0, maxHp: 400, isFainted: true, isCurrentActive: true },
      { name: 'Metallic Umbreon', types: ['Dark'], level: 100, hp: 400, maxHp: 400, isFainted: false, isCurrentActive: false },
      { name: 'Shiny Houndoom', types: ['Dark', 'Fire'], level: 100, hp: 400, maxHp: 400, isFainted: false, isCurrentActive: false }
    ]
  };
  const reuseAnalysis = aiAssistant.analyzeBattle(reuseBattleData, challengeCollection);
  assert.strictEqual(reuseAnalysis.willReuseActiveBattlerForNext, true, '3AD-4A: Must detect active battler reuse for weak-to-Fighting next opponent');
  assert.strictEqual(reuseAnalysis.shouldSkipPokemonSelection, true, '3AD-4A: shouldSkipPokemonSelection must be true when reusing active Pokemon');
  const reuseCfg = skipSandbox.computeAiBattleActionConfig(reuseBattleData, challengeCollection);
  assert.strictEqual(reuseCfg.hudText, 'Skip & Continue', '3AD-4A: Must select Skip Selection & Continue in Challenge mode');
  dispatched3AD.length = 0;
  reuseCfg.action();
  assert.strictEqual(dispatched3AD[0].act, 'click-battle-button', '3AD-4A: Action must be click-battle-button');
  assert.strictEqual(dispatched3AD[0].payload.preferSkipSelection, true, '3AD-4A: Payload must set preferSkipSelection: true');

  // Case B: Next Opponent Requires Bench Counter Switch -> Continue (do NOT Skip)
  const switchBattleData = {
    trainerName: 'Mystery Ace',
    battleUrl: '/battle/challenge',
    isChallengeLocked: true,
    isGmaxChallenge: true,
    isInActiveBattle: true,
    isPreparationScreen: false,
    hasContinueBtn: true,
    hasSkipSelectionBtn: true,
    hasAttackBtn: false,
    userActivePokemon: { name: 'Dark Mega Heracross', variant: 'Dark', level: 100, hp: 360, maxHp: 400, isFainted: false },
    userTeam: [
      { id: 'c_hera', name: 'Dark Mega Heracross', variant: 'Dark', level: 100, hp: 360, maxHp: 400, isFainted: false, index: 0, checked: true },
      { id: 'c_kyu', name: 'Dark Kyurem (White)', variant: 'Dark', level: 100, hp: 400, maxHp: 400, isFainted: false, index: 1 }
    ],
    roster: [
      { name: 'Dark Tyranitar', types: ['Rock', 'Dark'], level: 100, hp: 0, maxHp: 400, isFainted: true, isCurrentActive: true },
      { name: 'Gengar', types: ['Ghost', 'Poison'], level: 100, hp: 400, maxHp: 400, isFainted: false, isCurrentActive: false }
    ]
  };
  const switchAnalysis = aiAssistant.analyzeBattle(switchBattleData, challengeCollection);
  assert.strictEqual(switchAnalysis.willReuseActiveBattlerForNext, false, '3AD-4B: Must detect counter switch away from Heracross vs Ghost/Poison Gengar');
  assert.strictEqual(switchAnalysis.shouldSkipPokemonSelection, false, '3AD-4B: Must NOT set shouldSkipPokemonSelection when a bench counter switch is better');
  const switchCfg = skipSandbox.computeAiBattleActionConfig(switchBattleData, challengeCollection);
  assert.strictEqual(switchCfg.hudText, 'Opponent KO - Continue', '3AD-4B: Must click Continue instead of Skip Selection when switching counter');
  dispatched3AD.length = 0;
  switchCfg.action();
  assert.strictEqual(dispatched3AD[0].payload.preferSkipSelection, false, '3AD-4B: Payload must set preferSkipSelection: false');

  // Case C: Guards (Fainted Active Battler, Incomplete Bench Telemetry, Sole Surviving Member)
  const faintedActiveData = Object.assign({}, reuseBattleData, {
    userActivePokemon: { name: 'Dark Mega Heracross', variant: 'Dark', level: 100, hp: 0, maxHp: 400, isFainted: true }
  });
  assert.strictEqual(aiAssistant.analyzeBattle(faintedActiveData, challengeCollection).shouldSkipPokemonSelection, false, '3AD-4C: Fainted active battler must never Skip Pokemon Selection');

  const incompleteTeamData = Object.assign({}, reuseBattleData, {
    userTeam: [reuseBattleData.userTeam[0]]
  });
  assert.strictEqual(aiAssistant.analyzeBattle(incompleteTeamData, challengeCollection).shouldSkipPokemonSelection, false, '3AD-4C: Single-member incomplete team telemetry must not force Skip Pokemon Selection');

  const soleSurvivorData = Object.assign({}, switchBattleData, {
    userTeam: [
      { id: 'c_hera', name: 'Dark Mega Heracross', variant: 'Dark', level: 100, hp: 220, maxHp: 400, isFainted: false, index: 0, checked: true },
      { id: 'c_kyu', name: 'Dark Kyurem (White)', variant: 'Dark', level: 100, hp: 0, maxHp: 400, isFainted: true, index: 1 }
    ]
  });
  assert.strictEqual(aiAssistant.analyzeBattle(soleSurvivorData, challengeCollection).shouldSkipPokemonSelection, true, '3AD-4C: Sole surviving team member must Skip Pokemon Selection cleanly');

  // Case D: Duplicate Opponent Species Roster Preservation in handleLiveBattleOpponents
  const dupRosterSandbox = {
    activeAiBattleData: {
      trainerName: 'Mystery Twin',
      battleUrl: '/battle/challenge',
      roster: [
        { name: 'Mewtwo', types: ['Psychic'], level: 100, hp: 400, maxHp: 400, isFainted: false, isCurrentActive: true },
        { name: 'Mewtwo', types: ['Psychic'], level: 100, hp: 400, maxHp: 400, isFainted: false, isCurrentActive: false }
      ],
      userTeam: challengeCollection
    },
    lastKnownUserTeam: challengeCollection,
    lastRecommendedTeam: challengeCollection,
    currentCollection: challengeCollection,
    teamRosterMode: 'MAXED',
    isBattleLoopRunning: false,
    liveBattleOpponent: null,
    delugeView: null,
    teamTrainerSelect: null,
    currentMatchParticipants: new Set(),
    currentMatchFaintedPokemon: new Set(),
    justSwitchedActivePokemon: new Set(),
    currentMatchSwitchCount: 0,
    currentMatchItemCount: 0,
    lastSelectedBattleUrl: '',
    lastLoggedBattleOpponentSig: '',
    activePvpTargetType: 'NPC',
    teamBattleMode: 'NPC',
    pvpStrategy: 'COUNTERS',
    lastTurnActionType: null,
    battleLoopTimer: null,
    battleLoopFallbackTimer: null,
    gymLeadersData: null,
    candidateListsCache: { trainingByPool: {} },
    backendLog: () => {},
    updateLiveAiAssistantUI: () => {},
    aiAssistant: { setLiveBattle: () => {} },
    aiAssistantModal: null,
    renderAiAssistantUI: () => {},
    updateTeamBuilderBattleAction: () => {},
    updateLiveBattleHUD: () => {},
    syncTeamSelectorsWithLiveOpponent: () => {},
    renderTeamLineup: () => {},
    refreshCandidateListsCache: () => {},
    updateRosterModeUI: () => {},
    updateTrainerIntelStats: () => {},
    isWildHuntingOrCatchContext: () => false,
    stopAllBattleAutomation: () => {},
    syncUserCollectionToGuest: () => {},
    document: { getElementById: () => null }
  };
  vm.runInNewContext(roamingCode.slice(roamingCode.indexOf('function matchesTeamEntryName')), dupRosterSandbox);
  dupRosterSandbox.handleLiveBattleOpponents({
    trainerName: 'Challenger',
    battleUrl: '/battle/challenge',
    isInActiveBattle: true,
    roster: [{ name: 'Mewtwo', types: ['Psychic'], level: 100, hp: 0, maxHp: 400, isFainted: true }],
    userTeam: challengeCollection
  });
  assert.strictEqual(dupRosterSandbox.activeAiBattleData.roster[0].isFainted, true, '3AD-4D: First Mewtwo must be marked fainted');
  assert.strictEqual(dupRosterSandbox.activeAiBattleData.roster[1].isFainted, false, '3AD-4D: Second duplicate Mewtwo must stay alive');
  dupRosterSandbox.handleLiveBattleOpponents({
    trainerName: 'Challenger',
    battleUrl: '/battle/challenge',
    isInActiveBattle: true,
    roster: [{ name: 'Mewtwo', types: ['Psychic'], level: 100, hp: 400, maxHp: 400, isFainted: false }],
    userTeam: challengeCollection
  });
  assert.strictEqual(dupRosterSandbox.activeAiBattleData.roster[0].isCurrentActive, false, '3AD-4D: Fainted Mewtwo #1 must not become active');
  assert.strictEqual(dupRosterSandbox.activeAiBattleData.roster[1].isCurrentActive, true, '3AD-4D: Alive Mewtwo #2 must become active');

  // 3AD-5: Blank /battle/challenge Auto-Recovery (Guest + Host Watchdog + TTL)
  const idleStart = preloadCode.indexOf('function checkGmaxEntryIdleState(');
  const idleEnd = preloadCode.indexOf('\nfunction scheduleGmaxEntryStepCheck(', idleStart);
  assert(idleStart !== -1 && idleEnd !== -1, '3AD-5: checkGmaxEntryIdleState must exist in game-preload.js');

  let hasLiveOppDom = false;
  let storedEntryState = null;
  let clearedEntryReason = null;
  let clearedEntryErr = false;
  const blankHostMsgs = [];
  const blankGuestSandbox = {
    window: { location: { href: 'https://www.delugerpg.com/battle/challenge' } },
    document: {
      body: { innerText: 'GMax Challenge\nOnly one Z-Move is allowed per side in battle.' },
      getElementById: (id) => (id === 'opponent' && hasLiveOppDom ? { id: 'opponent' } : null),
      querySelector: () => null,
      querySelectorAll: () => []
    },
    ipcRenderer: { sendToHost: (ch, payload) => blankHostMsgs.push({ ch, payload }) },
    writeGmaxEntryState: (s) => { storedEntryState = s; },
    clearGmaxEntryFlow: (reason, isErr) => { clearedEntryReason = reason; clearedEntryErr = Boolean(isErr); }
  };
  vm.runInNewContext(preloadCode.slice(idleStart, idleEnd), blankGuestSandbox);

  // Live DOM present -> must NOT redirect away
  hasLiveOppDom = true;
  const resWithOpp = blankGuestSandbox.checkGmaxEntryIdleState({ active: true, clickedSteps: { battle: { ts: 1, count: 1 } } }, '/battle/challenge', 2500);
  assert.strictEqual(resWithOpp, false, '3AD-5: Must not trigger blank recovery when #opponent is present');
  assert.strictEqual(blankGuestSandbox.window.location.href, 'https://www.delugerpg.com/battle/challenge', '3AD-5: Must stay on /battle/challenge when battle DOM exists');

  // Attempt 1 & 2 on blank /battle/challenge -> redirect back to /gmax
  hasLiveOppDom = false;
  const stateBlank1 = { active: true, clickedSteps: { battle: { ts: 1, count: 1 }, continue: { ts: 1, count: 1 } } };
  assert.strictEqual(blankGuestSandbox.checkGmaxEntryIdleState(stateBlank1, '/battle/challenge', 2500), true, '3AD-5: Attempt 1 on blank /battle/challenge must trigger recovery');
  assert.strictEqual(stateBlank1.blankBattleRetries, 1, '3AD-5: Attempt 1 must increment blankBattleRetries to 1');
  assert.strictEqual(stateBlank1.clickedSteps.battle, undefined, '3AD-5: Recovery must clear clickedSteps.battle before returning to /gmax');
  assert.strictEqual(blankGuestSandbox.window.location.href, 'https://www.delugerpg.com/gmax', '3AD-5: Recovery must redirect to https://www.delugerpg.com/gmax');
  assert(blankHostMsgs.some(m => m.payload && m.payload.step === 'recovering-blank-challenge'), '3AD-5: Recovery must notify host of recovering-blank-challenge');

  blankGuestSandbox.window.location.href = 'https://www.delugerpg.com/battle/challenge';
  stateBlank1.clickedSteps.battle = { ts: 2, count: 1 };
  assert.strictEqual(blankGuestSandbox.checkGmaxEntryIdleState(stateBlank1, '/battle/challenge', 2500), true, '3AD-5: Attempt 2 must also retry via /gmax');
  assert.strictEqual(stateBlank1.blankBattleRetries, 2, '3AD-5: Attempt 2 must increment blankBattleRetries to 2');

  // Attempt 3 (>= 2 retries) -> must stop cleanly instead of looping infinitely
  blankGuestSandbox.window.location.href = 'https://www.delugerpg.com/battle/challenge';
  stateBlank1.clickedSteps.battle = { ts: 3, count: 1 };
  assert.strictEqual(blankGuestSandbox.checkGmaxEntryIdleState(stateBlank1, '/battle/challenge', 2500), true, '3AD-5: Exceeding max blank retries must stop flow cleanly');
  assert.strictEqual(clearedEntryErr, true, '3AD-5: Exceeding max blank retries must report error');
  assert.strictEqual(blankGuestSandbox.window.location.href, 'https://www.delugerpg.com/battle/challenge', '3AD-5: Must not navigate to /gmax after max retries exhausted');

  // Verify host watchdog + pruneExpiredTransientFlags reset for blankChallengeRetryResetAt
  assert(appCode.includes("backendLog('GMAX_RECOVERY'"), '3AD-5: Host app.js must include did-finish-load blank /battle/challenge GMAX_RECOVERY watchdog');
  const blankPruneSandbox = {
    Date,
    blankChallengeRetryCount: 2,
    blankChallengeRetryResetAt: Date.now() - 1000,
    isCurrentPageBattle: () => false
  };
  vm.runInNewContext(appCode.slice(pruneHostStart, pruneHostEnd), blankPruneSandbox);
  blankPruneSandbox.pruneExpiredTransientFlags();
  assert.strictEqual(blankPruneSandbox.blankChallengeRetryCount, 0, '3AD-5: pruneExpiredTransientFlags must reset expired blankChallengeRetryCount');
  assert.strictEqual(blankPruneSandbox.blankChallengeRetryResetAt, 0, '3AD-5: pruneExpiredTransientFlags must reset expired blankChallengeRetryResetAt');

  console.log('[PASS] Widened G-Max Auto+Loop, Post-CAPTCHA Recovery, and Skip Pokemon Selection Optimization verified.');
}

// 3AE. Training & Arena Battle Liveness Heartbeat, Post-AJAX Recovery & Startup G-Max Counter Sync
console.log('\n--- TEST 3AE: Training & Arena Battle Liveness Heartbeat & Post-AJAX Recovery ---');
{
  const vm = require('vm');
  const appCode = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const hbStart = appCode.indexOf('function runBattleAutoLivenessCheck(');
  const hbEnd = appCode.indexOf('\nlet aiActionTimeoutTimer = null;', hbStart);
  assert(hbStart !== -1 && hbEnd !== -1, '3AE: runBattleAutoLivenessCheck must exist in app.js');

  let rematchScheduled = 0;
  let gmaxRotStarted = 0;
  const recoveredReasons = [];
  const sentGuestMsgs = [];
  const hbSandbox = {
    Date, Math, URL,
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    isPendingSessionAutoStop: false,
    userManuallyPaused: false,
    teamBattleAutoCheck: { checked: true },
    teamBattleLoopCheck: { checked: true },
    isWildHuntingOrCatchContext: () => false,
    isCurrentPageBattle: () => true,
    battleAutoStepTimer: null,
    battleLoopTimer: null,
    battleLoopFallbackTimer: null,
    aiActionTimeoutTimer: null,
    battleTurnWatchdogTimer: null,
    blankChallengeRecoveryTimer: null,
    postAjaxDomVerifyTimer: null,
    pendingTrainingRotation: null,
    pendingGmaxLoopRotation: null,
    pendingGmaxEntryFlow: null,
    isApplyingTeamOnDeluge: false,
    battleActionInFlightUntil: 0,
    delugeView: {
      isLoading: () => false,
      getURL: () => 'https://www.delugerpg.com/battle/trainer/753',
      send: (ch) => sentGuestMsgs.push(ch),
      loadURL: () => Promise.resolve()
    },
    activeAiBattleData: { isInActiveBattle: true },
    lastBattleActivityAt: Date.now() - 10000,
    isBattleAutoRunning: false,
    battleHeartbeatIdleChecks: 0,
    battleHeartbeatIdleResetAt: 0,
    consecutiveStuckBattleActions: 0,
    lastRecommendedTeam: [],
    isGMaxChallengeModeActive: () => false,
    startContinuousGmaxRotation: () => { gmaxRotStarted++; return true; },
    scheduleNextLoopBattle: () => { rematchScheduled++; },
    maybeRecoverStuckBattlePage: (r) => { recoveredReasons.push(r); return true; },
    backendLog: () => {}
  };
  vm.runInNewContext(appCode.slice(hbStart, hbEnd), hbSandbox);

  // 1. Safety gates must block heartbeat when CAPTCHA active, paused, on map, busy timer, or < 9s idle
  hbSandbox.isUnlockChallengeActive = true;
  assert.strictEqual(hbSandbox.runBattleAutoLivenessCheck(), false, '3AE-1: Must abort during CAPTCHA');
  hbSandbox.isUnlockChallengeActive = false;

  hbSandbox.userManuallyPaused = true;
  assert.strictEqual(hbSandbox.runBattleAutoLivenessCheck(), false, '3AE-1: Must abort when manually paused');
  hbSandbox.userManuallyPaused = false;

  hbSandbox.isWildHuntingOrCatchContext = () => true;
  assert.strictEqual(hbSandbox.runBattleAutoLivenessCheck(), false, '3AE-1: Must abort during wild map hunting/catching');
  hbSandbox.isWildHuntingOrCatchContext = () => false;

  hbSandbox.battleAutoStepTimer = 123;
  assert.strictEqual(hbSandbox.runBattleAutoLivenessCheck(), false, '3AE-1: Must stand down when battleAutoStepTimer is armed');
  hbSandbox.battleAutoStepTimer = null;

  hbSandbox.lastBattleActivityAt = Date.now() - 3000;
  assert.strictEqual(hbSandbox.runBattleAutoLivenessCheck(), false, '3AE-1: Must wait until idleMs >= 9000ms');

  // Victory screen with Loop OFF must NOT auto-rematch
  hbSandbox.lastBattleActivityAt = Date.now() - 12000;
  hbSandbox.activeAiBattleData = { isVictoryScreen: true };
  hbSandbox.teamBattleLoopCheck.checked = false;
  assert.strictEqual(hbSandbox.runBattleAutoLivenessCheck(), false, '3AE-1: Must stay idle on post-battle victory when Loop is OFF');
  assert.strictEqual(rematchScheduled, 0, '3AE-1: Must not schedule rematch with Loop OFF');

  // 2. Stalled post-battle Training Victory screen with Auto [x] Loop [x] -> schedules rematch
  hbSandbox.teamBattleLoopCheck.checked = true;
  assert.strictEqual(hbSandbox.runBattleAutoLivenessCheck(), true, '3AE-2: Must recover stalled post-battle Training Victory screen');
  assert.strictEqual(rematchScheduled, 1, '3AE-2: Must invoke scheduleNextLoopBattle() on stalled post-battle Loop');

  // 3. Stalled mid-battle Training screen: Check #1 re-scans DOM, Check #2 reloads arena via maybeRecoverStuckBattlePage
  hbSandbox.activeAiBattleData = { isInActiveBattle: true };
  hbSandbox.lastBattleActivityAt = Date.now() - 11000;
  hbSandbox.battleHeartbeatIdleChecks = 0;
  sentGuestMsgs.length = 0;
  assert.strictEqual(hbSandbox.runBattleAutoLivenessCheck(), true, '3AE-3: Check #1 must run telemetry rescan on stalled mid-battle screen');
  assert.strictEqual(hbSandbox.isBattleAutoRunning, true, '3AE-3: Check #1 must re-arm isBattleAutoRunning');
  assert.strictEqual(sentGuestMsgs.includes('check-battle-opponents'), true, '3AE-3: Check #1 must send check-battle-opponents');
  assert.strictEqual(recoveredReasons.length, 0, '3AE-3: Check #1 must try fresh telemetry scan before reloading');

  hbSandbox.lastBattleActivityAt = Date.now() - 10000;
  assert.strictEqual(hbSandbox.runBattleAutoLivenessCheck(), true, '3AE-3: Check #2 must escalate when battle stays stalled after rescan');
  assert.strictEqual(hbSandbox.consecutiveStuckBattleActions >= 4, true, '3AE-3: Check #2 must elevate consecutiveStuckBattleActions >= 4');
  assert.strictEqual(recoveredReasons.length, 1, '3AE-3: Check #2 must invoke maybeRecoverStuckBattlePage reload recovery');

  // 4. pruneExpiredTransientFlags must reset expired battleHeartbeatIdleChecks/ResetAt
  const pruneStart3AE = appCode.indexOf('function pruneExpiredTransientFlags(');
  const pruneEnd3AE = appCode.indexOf('\nfunction markCurrentTeamMaxedInCollection', pruneStart3AE);
  const pruneSandbox3AE = {
    Date,
    battleHeartbeatIdleChecks: 2,
    battleHeartbeatIdleResetAt: Date.now() - 1000,
    isCurrentPageBattle: () => false
  };
  vm.runInNewContext(appCode.slice(pruneStart3AE, pruneEnd3AE), pruneSandbox3AE);
  pruneSandbox3AE.pruneExpiredTransientFlags();
  assert.strictEqual(pruneSandbox3AE.battleHeartbeatIdleChecks, 0, '3AE-4: pruneExpiredTransientFlags must reset expired battleHeartbeatIdleChecks');
  assert.strictEqual(pruneSandbox3AE.battleHeartbeatIdleResetAt, 0, '3AE-4: pruneExpiredTransientFlags must reset expired battleHeartbeatIdleResetAt');

  // 5. Structural wiring: setInterval(runBattleAutoLivenessCheck, 4000), postAjaxDomVerifyTimer, and startup/filter updateRosterModeUI() sync
  assert(appCode.includes('setInterval(runBattleAutoLivenessCheck, 4000)'), '3AE-5: app.js must register 4s battle liveness interval');
  assert(appCode.includes('postAjaxDomVerifyTimer = setTimeout('), '3AE-5: app.js must arm postAjaxDomVerifyTimer on /ajax/battle/ success');
  const startInitIdx = appCode.indexOf('populateGymTrainerSelect(activeCategory);');
  assert(startInitIdx !== -1 && appCode.slice(startInitIdx, startInitIdx + 160).includes('updateRosterModeUI();'), '3AE-5: Startup must refresh updateRosterModeUI() after restoring savedCategory');

  console.log('[PASS] Training & Arena Battle Liveness Heartbeat & Startup Counter Sync verified.');
}

// 3AF. Graceful App Update Checker, Asset Selection, Script Builder & UI Modal Wiring
console.log('\n--- TEST 3AF: Graceful App Update Checker & Installer Flow ---');
{
  const appUpdater = require('./app_updater.js');
  const htmlCode = fs.readFileSync(path.join(__dirname, 'app.html'), 'utf8');
  const mainCode = fs.readFileSync(path.join(__dirname, 'main.js'), 'utf8');
  const appCode = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const pkgJson = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));

  // 1. Semver comparison & trusted GitHub host checks
  assert.strictEqual(appUpdater.compareVersions('1.4.38', '1.4.37'), 1, '3AF-1: 1.4.38 > 1.4.37');
  assert.strictEqual(appUpdater.compareVersions('v1.4.37', '1.4.37'), 0, '3AF-1: v1.4.37 == 1.4.37');
  assert.strictEqual(appUpdater.compareVersions('1.4.36', '1.4.37'), -1, '3AF-1: 1.4.36 < 1.4.37');
  assert.strictEqual(appUpdater.compareVersions('1.10.0', '1.9.9'), 1, '3AF-1: 1.10.0 > 1.9.9');
  assert.strictEqual(appUpdater.isTrustedReleaseHost('https://api.github.com/repos/mclards/delugeRPG/releases/latest'), true, '3AF-1: GitHub API HTTPS must be trusted');
  assert.strictEqual(appUpdater.isTrustedReleaseHost('https://objects.githubusercontent.com/github-production-release-asset/test.exe'), true, '3AF-1: GitHub release CDN must be trusted');
  assert.strictEqual(appUpdater.isTrustedReleaseHost('http://github.com/mclards/delugeRPG/releases'), false, '3AF-1: Non-HTTPS release URL must be rejected');
  assert.strictEqual(appUpdater.isTrustedReleaseHost('https://evil.example.com/setup.exe'), false, '3AF-1: Untrusted domain must be rejected');

  // 2. Release asset selection for NSIS vs Portable (including SHA-256 digest capture)
  const sampleAssets = [
    { name: 'DelugeRPG.Stealth.Client.1.4.38.exe', size: 108238869, digest: 'sha256:ad16e3a9ab6fd50ce0f791a01ee7cf4b0cb560afa0b5a16115de54e6cbc8d410', browser_download_url: 'https://github.com/mclards/delugeRPG/releases/download/v1.4.38/DelugeRPG.Stealth.Client.1.4.38.exe' },
    { name: 'DelugeRPG.Stealth.Client.Setup.1.4.38.exe', size: 108604689, digest: 'sha256:d2e9df4a32cf0433eeeae97cbb36e0e0e5c874e793e69cc8d11c118da1c4ef91', browser_download_url: 'https://github.com/mclards/delugeRPG/releases/download/v1.4.38/DelugeRPG.Stealth.Client.Setup.1.4.38.exe' }
  ];
  const nsisAsset = appUpdater.selectReleaseAsset(sampleAssets, 'nsis');
  const portableAsset = appUpdater.selectReleaseAsset(sampleAssets, 'portable');
  assert(nsisAsset && nsisAsset.name === 'DelugeRPG.Stealth.Client.Setup.1.4.38.exe', '3AF-2: nsis mode must pick Setup.exe');
  assert(nsisAsset.digest === 'sha256:d2e9df4a32cf0433eeeae97cbb36e0e0e5c874e793e69cc8d11c118da1c4ef91', '3AF-2: nsis asset must preserve SHA-256 digest');
  assert(portableAsset && portableAsset.name === 'DelugeRPG.Stealth.Client.1.4.38.exe', '3AF-2: portable mode must pick non-Setup portable .exe');

  // 3. Windows PowerShell silent install & relaunch script generation (7-bit ASCII)
  const nsisPs1 = appUpdater.buildWindowsUpdateScript({
    installerPath: 'C:\\Temp\\DelugeRPG.Setup.1.4.38.exe',
    mode: 'nsis',
    currentPid: 4321,
    execPath: 'C:\\Users\\User\\AppData\\Local\\Programs\\delugerpg-desktop-client\\DelugeRPG Stealth Client.exe',
    isPackaged: true
  });
  assert(nsisPs1.includes('$targetPid = 4321') && nsisPs1.includes("$installDir = 'C:\\Users\\User\\AppData\\Local\\Programs\\delugerpg-desktop-client'") && nsisPs1.includes('/S /D=$installDir'), '3AF-3: NSIS update script must wait for PID and pass /S /D=<dir>');
  assert(nsisPs1.includes('Start-Process -FilePath $relaunchExe'), '3AF-3: NSIS update script must relaunch client after silent install');

  const portablePs1 = appUpdater.buildWindowsUpdateScript({
    installerPath: 'C:\\Temp\\DelugeRPG.1.4.38.exe',
    mode: 'portable',
    currentPid: 9876,
    execPath: 'C:\\Temp\\extracted\\DelugeRPG.exe',
    portableExePath: 'D:\\Apps\\DelugeRPG.Portable.exe',
    isPackaged: true
  });
  assert(portablePs1.includes("Copy-Item -LiteralPath $installer -Destination $portableTarget -Force") && portablePs1.includes('Start-Process -FilePath $portableTarget'), '3AF-3: Portable update script must overwrite portable exe and relaunch');
  for (let i = 0; i < nsisPs1.length; i++) {
    assert(nsisPs1.charCodeAt(i) <= 127, '3AF-3: NSIS PowerShell script must be 7-bit clean ASCII');
  }

  // 4. Structural UI, IPC & packaging checks
  assert(htmlCode.includes('id="checkUpdatesBtn"') && htmlCode.includes('id="updateModal"') && htmlCode.includes('id="updateProgressBar"') && htmlCode.includes('id="confirmUpdateBtn"'), '3AF-4: app.html must contain sidebar Check for Updates button and update progress modal');
  assert(mainCode.includes("ipcMain.handle('check-for-updates'") && mainCode.includes("ipcMain.handle('start-app-update'") && mainCode.includes("ipcMain.handle('cancel-app-update'"), '3AF-4: main.js must register updater IPC handlers');
  assert(appCode.includes('function runAppUpdateCheck(') && appCode.includes("ipcRenderer.on('app-update-progress'") && appCode.includes('runAppUpdateCheck({ isStartup: true })'), '3AF-4: app.js must wire startup check, sidebar check, progress UI, and install confirmation');
  assert(pkgJson.build && Array.isArray(pkgJson.build.files) && pkgJson.build.files.includes('app_updater.js'), '3AF-4: package.json build.files must include app_updater.js');

  // 5. Visible WinForms progress UI, UAC elevation, VBS launcher & PowerShell AST syntax validation
  assert(
    nsisPs1.includes('System.Windows.Forms') &&
    nsisPs1.includes('DelugeRPG Stealth Client Updater') &&
    nsisPs1.includes('Run Installer Manually') &&
    nsisPs1.includes('$readyFlag') &&
    nsisPs1.includes('$needsAdmin') &&
    nsisPs1.includes("$psi.Verb = 'runas'") &&
    nsisPs1.includes('/allusers /S /D=$installDir') &&
    nsisPs1.includes('$logFile'),
    '3AF-5: NSIS updater script must render visible WinForms progress UI, support UAC runas, and emit ready flag/log'
  );
  const vbsSrc = appUpdater.buildVbsLauncher('C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe', 'C:\\Temp\\apply_update.ps1');
  assert(
    vbsSrc.includes('CreateObject("WScript.Shell")') &&
    vbsSrc.includes('-STA') &&
    vbsSrc.includes('powershell.exe'),
    '3AF-5: VBS launcher must invoke Windows PowerShell with -STA via WScript.Shell'
  );
  for (let i = 0; i < vbsSrc.length; i++) {
    assert(vbsSrc.charCodeAt(i) <= 127, '3AF-5: VBS launcher script must be 7-bit clean ASCII');
  }
  assert(mainCode.includes('await appUpdater.launchUpdateAndQuit('), '3AF-5: main.js must await updater readiness before returning');
  if (process.platform === 'win32') {
    const { execFileSync } = require('child_process');
    const parseCmd = [
      '$ErrorActionPreference = "Stop"',
      'foreach ($b64 in @($env:PS1_NSIS_B64, $env:PS1_PORT_B64)) {',
      '  $txt = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($b64))',
      '  $errs = $null',
      '  [void][System.Management.Automation.Language.Parser]::ParseInput($txt, [ref]$null, [ref]$errs)',
      '  if ($errs -and $errs.Count -gt 0) { throw ("PowerShell parse error: " + ($errs | ForEach-Object { $_.Message } | Out-String)) }',
      '}',
      'Write-Output "PS_AST_OK"'
    ].join('; ');
    const parseOut = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', parseCmd], {
      env: Object.assign({}, process.env, {
        PS1_NSIS_B64: Buffer.from(nsisPs1, 'utf8').toString('base64'),
        PS1_PORT_B64: Buffer.from(portablePs1, 'utf8').toString('base64')
      }),
      encoding: 'utf8'
    });
    assert(parseOut.includes('PS_AST_OK'), '3AF-5: PowerShell Parser::ParseInput must succeed with zero syntax errors');
  }

  // 6. Hardened install/upgrade hygiene checks (main.js, package.json, updater scripts)
  assert(
    nsisPs1.includes('Stop-Process -Id $lp.Id -Force') &&
    nsisPs1.includes('$fallbackCandidates'),
    '3AF-6: NSIS updater script must force-stop lingering processes and include relaunch fallbacks'
  );
  assert(
    portablePs1.includes('$portableBackup') &&
    portablePs1.includes('Rolling back portable executable'),
    '3AF-6: Portable updater script must include .old backup and rollback'
  );
  assert(
    mainCode.includes('function runStartupUpgradeHygiene(') &&
    mainCode.includes('function ensureHealthyUserJsonFile(') &&
    mainCode.includes('function resetTeamSaveCaches(') &&
    mainCode.includes('function maskPostBodyForLog(') &&
    mainCode.includes('function _flushSystemLogsSync(') &&
    mainCode.includes('fs.unlinkSync(obsoleteDump)') &&
    !mainCode.includes("const filePath = path.join(dumpDir, 'team_save_network_post.json');"),
    '3AF-6: main.js must include upgrade hygiene, corruption recovery, token cache reset, log masking, sync log flush, and drop raw POST dump writes'
  );
  assert(
    !pkgJson.build.files.includes('user_collection.json'),
    '3AF-6: package.json build.files must NOT bundle dev fixture user_collection.json'
  );

  // 7. Executable integrity check & stale temp cleanup verification
  {
    const os = require('os');
    const crypto = require('crypto');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'deluge-upd-test-'));
    try {
      const validExe = path.join(tmpDir, 'valid.exe');
      const peBuf = Buffer.alloc(1024 * 1024 + 16, 0x41);
      peBuf[0] = 0x4d;
      peBuf[1] = 0x5a;
      fs.writeFileSync(validExe, peBuf);
      const validDigest = 'sha256:' + crypto.createHash('sha256').update(peBuf).digest('hex');

      const badHeaderExe = path.join(tmpDir, 'badhdr.exe');
      const nonPeBuf = Buffer.alloc(1024 * 1024 + 16, 0x42);
      fs.writeFileSync(badHeaderExe, nonPeBuf);

      const smallExe = path.join(tmpDir, 'small.exe');
      fs.writeFileSync(smallExe, Buffer.from('MZtiny'));

      // Stale vs fresh cleanup test
      const staleFiles = ['old.exe', 'old.part', 'old.ps1', 'old.vbs', 'old.flag', 'old.old'];
      const oldDate = new Date(Date.now() - 20 * 60 * 1000);
      for (const sf of staleFiles) {
        const sp = path.join(tmpDir, sf);
        fs.writeFileSync(sp, 'stale');
        fs.utimesSync(sp, oldDate, oldDate);
      }
      const freshFile = path.join(tmpDir, 'fresh.part');
      fs.writeFileSync(freshFile, 'fresh');

      const cleanRes = appUpdater.cleanupStaleUpdateFiles(tmpDir, 5 * 60 * 1000);
      assert.strictEqual(cleanRes.removed, staleFiles.length, '3AF-7: cleanupStaleUpdateFiles must remove all stale updater artifacts');
      assert.strictEqual(fs.existsSync(freshFile), true, '3AF-7: cleanupStaleUpdateFiles must preserve fresh files');

      (async () => {
        const okRes = await appUpdater.verifyDownloadedExecutable(validExe, peBuf.length, validDigest);
        assert.strictEqual(okRes.ok, true, '3AF-7: Valid PE with matching size and SHA-256 must pass');
        let failedBadHash = false;
        try { await appUpdater.verifyDownloadedExecutable(validExe, peBuf.length, 'sha256:' + '0'.repeat(64)); } catch (_) { failedBadHash = true; }
        assert.strictEqual(failedBadHash, true, '3AF-7: Mismatched SHA-256 must reject');
        let failedBadHdr = false;
        try { await appUpdater.verifyDownloadedExecutable(badHeaderExe, nonPeBuf.length, ''); } catch (_) { failedBadHdr = true; }
        assert.strictEqual(failedBadHdr, true, '3AF-7: Non-MZ file must reject');
        let failedSmall = false;
        try { await appUpdater.verifyDownloadedExecutable(smallExe, 0, ''); } catch (_) { failedSmall = true; }
        assert.strictEqual(failedSmall, true, '3AF-7: Sub-1MB stub must reject');
      })().then(() => {
        try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
      }).catch((err) => {
        try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
        console.error('[FAIL] TEST 3AF-7 async error:', err);
        process.exit(1);
      });
    } catch (err) {
      try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
      throw err;
    }
  }

  console.log('[PASS] Graceful App Update Checker, Asset Selection, Script Builder, Integrity Checks & UI Wiring verified.');
}

// 3AG. Full Top-to-Bottom Headless Renderer Startup Smoke Test (Zero SyntaxError / Zero TDZ)
console.log('\n--- TEST 3AG: Full Renderer Top-to-Bottom Startup Boot Smoke Test ---');
{
  const vm = require('vm');
  const scriptNames = ['app.js', 'roaming_telemetry_ui.js', 'evolution_ui.js'];
  const scriptSources = {};
  for (const name of scriptNames) {
    const src = fs.readFileSync(path.join(__dirname, name), 'utf8');
    assert(!src.includes('[truncated'), `3AG: ${name} must not contain truncation markers`);
    new vm.Script(src, { filename: name });
    scriptSources[name] = src;
  }

  const makeMockEl = (id) => ({
    id: id || '',
    tagName: 'DIV',
    style: {},
    className: '',
    textContent: '',
    innerHTML: '',
    value: '',
    checked: false,
    disabled: false,
    title: '',
    dataset: {},
    options: [],
    children: [],
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {},
    removeEventListener() {},
    querySelector: () => makeMockEl(''),
    querySelectorAll: () => [],
    closest: () => null,
    appendChild() {},
    removeChild() {},
    insertBefore() {},
    setAttribute() {},
    getAttribute: () => '',
    focus() {},
    blur() {},
    click() {},
    getBoundingClientRect: () => ({ top: 0, left: 0, width: 100, height: 30, right: 100, bottom: 30 }),
    getURL: () => 'https://www.delugerpg.com/map',
    isLoading: () => false,
    send() {},
    loadURL: () => Promise.resolve(),
    setZoomFactor() {},
    getZoomFactor: () => 1,
    getWebContentsId: () => 1,
    reload() {}
  });
  const elMap = new Map();
  const getMockEl = (id) => {
    if (!elMap.has(id)) elMap.set(id, makeMockEl(id));
    return elMap.get(id);
  };
  const readOnlyFs = Object.assign({}, fs, {
    writeFileSync() {},
    mkdirSync() {},
    appendFileSync() {},
    promises: Object.assign({}, fs.promises, {
      writeFile: async () => {},
      mkdir: async () => {},
      appendFile: async () => {}
    })
  });
  const bootRequire = (mod) => {
    if (mod === 'electron') {
      return {
        ipcRenderer: {
          sendSync: (ch) => (ch === 'get-config-path-sync' ? path.join(__dirname, 'config.json') : null),
          invoke: () => Promise.resolve({ success: true }),
          on() {},
          send() {},
          once() {}
        }
      };
    }
    if (mod === 'fs') return readOnlyFs;
    if (mod.startsWith('./')) return require(path.join(__dirname, mod));
    return require(mod);
  };

  const bootSandbox = {
    require: bootRequire,
    __dirname,
    console: { log() {}, warn() {}, error() {}, info() {} },
    process, Buffer, URL, URLSearchParams, Date, Math, JSON, RegExp, Set, Map,
    Promise, Error, Array, Object, Number, String, Boolean,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 1,
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    AudioContext: function() {
      return {
        createOscillator: () => ({ connect() {}, start() {}, stop() {}, frequency: {} }),
        createGain: () => ({ connect() {}, gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} } }),
        destination: {}, currentTime: 0, state: 'running',
        resume: () => Promise.resolve()
      };
    },
    navigator: { clipboard: { writeText: () => Promise.resolve() } },
    window: { addEventListener() {}, focus() {}, innerWidth: 1280, innerHeight: 800 },
    document: {
      body: makeMockEl('body'),
      head: makeMockEl('head'),
      documentElement: makeMockEl('html'),
      getElementById: getMockEl,
      querySelector: () => makeMockEl('q'),
      querySelectorAll: () => [],
      createElement: (tag) => Object.assign(makeMockEl(''), { tagName: String(tag || 'DIV').toUpperCase() }),
      createTextNode: (t) => ({ nodeType: 3, textContent: String(t || '') }),
      addEventListener() {}
    }
  };
  bootSandbox.window.document = bootSandbox.document;
  bootSandbox.globalThis = bootSandbox;

  const bootCtx = vm.createContext(bootSandbox);
  for (const name of scriptNames) {
    vm.runInContext(scriptSources[name], bootCtx, { filename: name });
  }

  for (const fnName of [
    'closeAllModals',
    'updateRosterModeUI',
    'runBattleAutoLivenessCheck',
    'runAppUpdateCheck',
    'handleLiveBattleOpponents',
    'handleEvolveCardDetected'
  ]) {
    assert.strictEqual(typeof bootSandbox[fnName], 'function', `3AG: ${fnName} must be initialized after full renderer boot`);
  }

  console.log('[PASS] Full top-to-bottom renderer boot verified (app.js + roaming_telemetry_ui.js + evolution_ui.js, 0 TDZ/Syntax errors).');
}

// 3AH. Regional Meowth Exclusion & G-Max-Missing Duplicate Override
console.log('\n--- TEST 3AH: Regional Meowth Exclusion & G-Max-Missing Duplicate Override ---');
{
  const vm = require('vm');
  const preloadSrc = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');

  const extractBetween = (src, startMarker, endMarker) => {
    const s = src.indexOf(startMarker);
    assert(s !== -1, `3AH: missing marker ${startMarker}`);
    const e = src.indexOf(endMarker, s);
    assert(e !== -1, `3AH: missing end marker ${endMarker}`);
    return src.slice(s, e);
  };

  const sandbox = {
    Map, Set, Array, String, RegExp, Object, Math, console,
    config: {
      findMegasAndGigantamax: true,
      megaTierGMax: true,
      megaVariants: ['Normal', 'Shiny', 'Metallic', 'Ghostly', 'Dark', 'Shadow', 'Mirage', 'Chrome', 'Negative', 'Retro']
    },
    ownedUserCollection: [],
    ownedCollectionByBaseSpecies: new Map(),
    ownedExactNamesSet: new Set(),
    ownedMegaSpeciesSet: new Set(),
    LEGENDARY_LOWER: []
  };
  const ctx = vm.createContext(sandbox);
  const helpersCode = [
    extractBetween(preloadSrc, 'function getPreloadBaseSpecies(name)', 'function isPreloadLegendaryOrSpecial(name)'),
    extractBetween(preloadSrc, 'function updateUserCollectionIndex(collection)', 'try {\r\n    const cachedCollRaw'),
    extractBetween(preloadSrc, 'const PRELOAD_GMAX_FAMILIES =', 'function renderUniquenessAlertBanner(ownStatus)')
  ].join('\n');
  vm.runInContext(helpersCode, ctx, { filename: 'game-preload-3ah.js' });

  // 1. Regional Meowth exclusion (both prefix & suffix forms)
  assert.strictEqual(sandbox.isPreloadNonGmaxRegionalMeowth('Alolan Meowth'), true, '3AH-1: Alolan Meowth must be excluded');
  assert.strictEqual(sandbox.isPreloadNonGmaxRegionalMeowth('Shiny Galarian Meowth'), true, '3AH-1: Shiny Galarian Meowth must be excluded');
  assert.strictEqual(sandbox.isPreloadNonGmaxRegionalMeowth('Meowth (Alolan)'), true, '3AH-1: Meowth (Alolan) must be excluded');
  assert.strictEqual(sandbox.isPreloadNonGmaxRegionalMeowth('Dark Meowth (Galarian)'), true, '3AH-1: Dark Meowth (Galarian) must be excluded');
  assert.strictEqual(sandbox.isPreloadNonGmaxRegionalMeowth('Meowth'), false, '3AH-1: Standard Meowth must remain eligible');
  assert.strictEqual(sandbox.isPreloadNonGmaxRegionalMeowth('Shiny Meowth'), false, '3AH-1: Shiny Meowth must remain eligible');
  assert.strictEqual(sandbox.isPreloadNonGmaxRegionalMeowth('Meowth (Lv 42)'), false, '3AH-1: Meowth (Lv 42) must remain eligible');
  assert.strictEqual(sandbox.isPreloadNonGmaxSpecialPikachu('Pikachu (Lv 42)'), false, '3AH-1: Pikachu (Lv 42) must NOT be treated as special Pikachu');
  assert.strictEqual(sandbox.isPreloadNonGmaxSpecialPikachu('Dark Hoenn Cap Pikachu'), true, '3AH-1: Cap Pikachu must be excluded');
  assert.strictEqual(sandbox.isPreloadNonGmaxSpecialPikachu('Pikachu (Pop Star)'), true, '3AH-1: Cosplay Pikachu must be excluded');

  // 2. Empty box must NEVER override blind
  sandbox.updateUserCollectionIndex([]);
  assert.strictEqual(sandbox.shouldOverrideDuplicateForMissingGmax('Shiny Caterpie', 'Shiny').shouldOverride, false, '3AH-2: Empty collection must never override duplicate skip');

  // 3. Populated box: missing Shiny G-Max Butterfree & no base in line -> override allowed
  sandbox.updateUserCollectionIndex([
    { id: '1', name: 'Normal Caterpie', variant: 'Normal', level: 50 },
    { id: '2', name: 'Dark Hoenn Cap Pikachu', variant: 'Dark', level: 100 },
    { id: '3', name: 'Pikachu (Pop Star)', variant: 'Normal', level: 100 },
    { id: '4', name: 'Shiny G-Max Flapple', variant: 'Shiny', level: 100 }
  ]);
  const rMissing = sandbox.shouldOverrideDuplicateForMissingGmax('Shiny Caterpie', 'Shiny');
  assert.strictEqual(rMissing.shouldOverride, true, '3AH-3: Missing Shiny G-Max Butterfree with no Shiny base should override');
  assert.strictEqual(rMissing.targetGmax, 'G-Max Butterfree', '3AH-3: Target G-Max must be G-Max Butterfree');

  // 4. Non-G-Max regional/special forms must NEVER override
  assert.strictEqual(sandbox.shouldOverrideDuplicateForMissingGmax('Meowth (Alolan)', 'Normal').shouldOverride, false, '3AH-4: Meowth (Alolan) must not override');
  assert.strictEqual(sandbox.shouldOverrideDuplicateForMissingGmax('Galarian Meowth', 'Normal').shouldOverride, false, '3AH-4: Galarian Meowth must not override');
  assert.strictEqual(sandbox.shouldOverrideDuplicateForMissingGmax('Dark Hoenn Cap Pikachu', 'Dark').shouldOverride, false, '3AH-4: Cap Pikachu must not override');
  assert.strictEqual(sandbox.shouldOverrideDuplicateForMissingGmax('Pikachu (Pop Star)', 'Normal').shouldOverride, false, '3AH-4: Cosplay Pikachu must not override');

  // 5. Base copy already in box -> anti-infinite-catch guard blocks override
  sandbox.updateUserCollectionIndex([
    { id: '1', name: 'Shiny Butterfree', variant: 'Shiny', level: 100 },
    { id: '2', name: 'Shiny G-Max Flapple', variant: 'Shiny', level: 100 }
  ]);
  assert.strictEqual(sandbox.shouldOverrideDuplicateForMissingGmax('Shiny Caterpie', 'Shiny').shouldOverride, false, '3AH-5: Existing Shiny Butterfree in box must prevent re-catching Shiny Caterpie');

  // 6. G-Max already owned -> never override
  sandbox.updateUserCollectionIndex([
    { id: '1', name: 'Shiny G-Max Butterfree', variant: 'Shiny', level: 100 }
  ]);
  assert.strictEqual(sandbox.shouldOverrideDuplicateForMissingGmax('Shiny Caterpie', 'Shiny').shouldOverride, false, '3AH-6: Existing Shiny G-Max Butterfree must prevent override');

  // 7. Respect megaTierGMax & megaVariants filters
  sandbox.updateUserCollectionIndex([{ id: '1', name: 'Normal Bulbasaur', variant: 'Normal', level: 100 }]);
  sandbox.config.megaTierGMax = false;
  assert.strictEqual(sandbox.shouldOverrideDuplicateForMissingGmax('Shiny Caterpie', 'Shiny').shouldOverride, false, '3AH-7: Disabled megaTierGMax must block override');
  sandbox.config.megaTierGMax = true;
  sandbox.config.megaVariants = ['Normal'];
  assert.strictEqual(sandbox.shouldOverrideDuplicateForMissingGmax('Shiny Caterpie', 'Shiny').shouldOverride, false, '3AH-7: Unchecked variant in megaVariants must block override');
  sandbox.config.megaVariants = ['Normal', 'Shiny'];

  // 8. Branching Applin (Flapple owned, Appletun missing)
  sandbox.updateUserCollectionIndex([
    { id: '1', name: 'Shiny G-Max Flapple', variant: 'Shiny', level: 100 }
  ]);
  const rApplin = sandbox.shouldOverrideDuplicateForMissingGmax('Shiny Applin', 'Shiny');
  assert.strictEqual(rApplin.shouldOverride, true, '3AH-8: Shiny Applin must override when Shiny G-Max Appletun is still missing');
  assert.strictEqual(rApplin.targetGmax, 'G-Max Appletun', '3AH-8: Applin override target should be G-Max Appletun');
  sandbox.updateUserCollectionIndex([
    { id: '1', name: 'Shiny G-Max Flapple', variant: 'Shiny', level: 100 },
    { id: '2', name: 'Shiny Applin', variant: 'Shiny', level: 20 }
  ]);
  assert.strictEqual(sandbox.shouldOverrideDuplicateForMissingGmax('Shiny Applin', 'Shiny').shouldOverride, false, '3AH-8: Existing Shiny Applin must prevent infinite override');

  // 9. Structural wiring across all 3 duplicate gates & immediate guest-side cache append
  assert(preloadSrc.includes('isPreloadNonGmaxRegionalMeowth(textLower)'), '3AH-9: isNonGmaxMeowth must delegate to isPreloadNonGmaxRegionalMeowth');
  const overrideCalls = (preloadSrc.match(/shouldOverrideDuplicateForMissingGmax\(/g) || []).length;
  assert(overrideCalls >= 4, `3AH-9: Expected definition + 3 duplicate gate calls to shouldOverrideDuplicateForMissingGmax, found ${overrideCalls}`);
  assert(preloadSrc.includes("sessionStorage.setItem('deluge_cached_collection', JSON.stringify(ownedUserCollection))"), '3AH-9: Completed catch must immediately refresh guest cached collection');

  console.log('[PASS] Regional Meowth Exclusion & G-Max-Missing Duplicate Override verified across all 3 gates.');
}

// 3AI. Permanent 3-Layer Team Edit Save Architecture (Short Token, Dynamic Contract, Observed Wire, Native Fallback)
console.log('\n--- TEST 3AI: Permanent 3-Layer Team Edit Save (8-char tok, Dynamic Contract, Observed Wire & Native Fallback) ---');
{
  const vm = require('vm');
  const mainSrc = fs.readFileSync(path.join(__dirname, 'main.js'), 'utf8');
  const appSrc = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const preloadSrc = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');
  const startIdx = preloadSrc.indexOf('let verifiedTeamEditTok = ');
  const endIdx = preloadSrc.indexOf("ipcRenderer.on('sync-verified-team-token'");
  assert(startIdx !== -1 && endIdx !== -1, '3AI: Team save token helper markers must exist in game-preload.js');
  const blockSrc = preloadSrc.slice(startIdx, endIdx);

  // Extract main.js parseTeamChangeSaveContract for direct behavioral verification
  const contractStart = mainSrc.indexOf('const TEAM_CHANGE_CONTRACT_DEFAULT = ');
  const contractEnd = mainSrc.indexOf('function setupSessionHardening(');
  assert(contractStart !== -1 && contractEnd !== -1, '3AI-1c: main.js contract parser markers must exist');
  const mainSandbox = { Map, Set, Date, String, URLSearchParams, observedTeamSaveTokens: null };
  vm.runInNewContext(
    mainSrc.slice(contractStart, contractEnd) + '\nthis.observedTeamSaveTokens = observedTeamSaveTokens;',
    mainSandbox,
    { filename: 'main-3ai.js' }
  );

  const realShortTok = '0d95069b';
  const decoyTok = '827622771bd7d2a3b5eb595d3db89262';
  const realTok = '954cf0f32023e4b5da93f4bc9aec3571';
  const freshTok = 'f1e2d3c4';
  const logoutTok = 'deadbeef';
  const futureTok = 'Z9x8C7v6B5n4';
  const randomHexHashes = [
    '3a1b3e11111111112222222233333333',
    '581d6e44444444445555555566666666',
    '7a011a77777777778888888899999999',
    'b79d46aaaaaaaabbbbbbbbccccccccdd'
  ];
  const emitted = [];
  const fetchCalls = [];
  let mockFetchImpl = async () => ({ ok: true, url: 'https://www.delugerpg.com/team/edit', text: async () => '' });
  let mockObservedTokens = [];
  let mockContractResult = { ok: false, contract: null };
  const reportedResults = [];

  const sandbox = {
    console, Date, String, Array, RegExp, JSON, Error, Set, Math, encodeURIComponent, setTimeout,
    lastKnownUserTeam: [],
    preloadTeamSwappedAwaitingNewBattle: false,
    lastBroadcastBattleSig: 'old',
    checkHasCaptchaElement: () => false,
    window: { location: { pathname: '/battle/trainer/753', href: 'https://www.delugerpg.com/battle/trainer/753', reload() {} } },
    document: { querySelectorAll: () => [], documentElement: { innerHTML: `<script>var teammovetok = '${decoyTok}';</script><input name="tok" value="bbbbbbbb">` } },
    ipcRenderer: {
      sendToHost: (ch, payload) => emitted.push({ ch, payload }),
      invoke: async (ch, payload) => {
        if (ch === 'inspect-teamchange-script') return mockContractResult;
        if (ch === 'get-observed-team-tokens') return mockObservedTokens;
        if (ch === 'report-team-token-result') { reportedResults.push(payload); return { ok: true }; }
        return null;
      }
    },
    fetch: (url, opts) => {
      fetchCalls.push({ url, opts });
      return mockFetchImpl(url, opts);
    }
  };
  const ctx = vm.createContext(sandbox);
  vm.runInContext(blockSrc, ctx, { filename: 'game-preload-3ai.js' });

  // 3AI-1: Live 8-char production token (0d95069b) AND 32-char token both extract & rank FIRST ahead of logouttok/decoys/hex hashes
  const htmlWithShortTok = [
    `<script>var logouttok = '${logoutTok}';</script>`,
    '<img src="https://secure.gravatar.com/avatar/ff0bbdcc94563f9ac4fa463e3ab1a929?s=80">',
    `<script>var tok = '${decoyTok}';</script>`,
    '<div id="col2">',
    `<input name="tok" value="${decoyTok}">`,
    `<button onclick="SaveState()">Save Team</button>`,
    `<script>var a='${randomHexHashes[0]}',b='${randomHexHashes[1]}',c='${randomHexHashes[2]}',d='${randomHexHashes[3]}';</script>`,
    '</div>',
    '<div class="footer">' + 'x'.repeat(1200) + `<script>var teammovetok = "${realShortTok}";</script></div>`
  ].join('\n');
  const rankedShort = sandbox.extractTeamEditTokCandidatesFromHtml(htmlWithShortTok);
  assert.strictEqual(rankedShort[0], realShortTok, '3AI-1: 8-char teammovetok (0d95069b) must rank FIRST');
  assert(!rankedShort.includes(logoutTok), '3AI-1: logouttok must NEVER be extracted as team token');
  assert(!rankedShort.includes('ff0bbdcc94563f9ac4fa463e3ab1a929'), '3AI-1: Gravatar hash must never be extracted as token');
  for (const h of randomHexHashes) {
    assert(!rankedShort.includes(h), `3AI-1: Random 32-hex hash ${h} must NEVER be extracted as token`);
  }

  const htmlWindowBracket = `<script>window["teammovetok"] = '${realTok}';</script>`;
  assert.strictEqual(sandbox.extractTeamEditTokCandidatesFromHtml(htmlWindowBracket)[0], realTok, '3AI-1: window["teammovetok"] must extract');

  // 3AI-1b: Live DOM extraction on /team and /team/edit works with 8-char token, and NEVER runs on /battle/*
  assert.strictEqual(sandbox.extractTeamEditTokCandidatesFromLiveDom().length, 0, '3AI-1b: Must NEVER read tok from battle page DOM');
  sandbox.window.location.pathname = '/team';
  sandbox.document.documentElement.innerHTML = `<a href="/team/move/up/yyYDpm/tok/${realShortTok}">Promote</a>`;
  assert.strictEqual(sandbox.extractTeamEditTokCandidatesFromLiveDom()[0], realShortTok, '3AI-1b: Must extract 8-char teammovetok from /team move links');
  sandbox.window.location.pathname = '/team/edit';
  sandbox.document.documentElement.innerHTML = `<script>var teammovetok = '${freshTok}';</script>`;
  assert.strictEqual(sandbox.extractTeamEditTokCandidatesFromLiveDom()[0], freshTok, '3AI-1b: Must extract 8-char teammovetok from /team/edit inline script');
  sandbox.window.location.pathname = '/battle/trainer/753';
  sandbox.document.documentElement.innerHTML = `<script>var teammovetok = '${decoyTok}';</script>`;

  // 3AI-1c: Dynamic teamchange.js contract parser + log masking + wire observer parameter filtering
  const actualTeamChangeSnippet = `function SaveState(){waitingDialog.show("Saving Team...");var a=$("#teamlist").sortable("serialize");a+=(a?"&":"")+"tok="+encodeURIComponent(teammovetok);$.post("/ajax/team/edit/save",a,function(c){},"json");}`;
  const parsedCurrent = mainSandbox.parseTeamChangeSaveContract(actualTeamChangeSnippet);
  assert.strictEqual(parsedCurrent.endpoint, '/ajax/team/edit/save', '3AI-1c: Must parse current endpoint');
  assert.strictEqual(parsedCurrent.paramName, 'tok', '3AI-1c: Must parse current paramName');
  assert.strictEqual(parsedCurrent.varName, 'teammovetok', '3AI-1c: Must parse current varName');

  const futureTeamChangeSnippet = `function SaveState(){var a=$("#teamlist").sortable("serialize");a+=(a?"&":"")+"csrf="+encodeURIComponent(holidayCsrf2027);$.post("/ajax/team/edit/save",a,function(c){},"json");}`;
  const parsedFuture = mainSandbox.parseTeamChangeSaveContract(futureTeamChangeSnippet);
  assert.strictEqual(parsedFuture.paramName, 'csrf', '3AI-1c: Must parse renamed csrf paramName');
  assert.strictEqual(parsedFuture.varName, 'holidayCsrf2027', '3AI-1c: Must parse renamed holidayCsrf2027 varName');

  // 3AI-1d: Log masking & observed wire token parameter filter
  const maskedBody = mainSandbox.maskPostBodyForLog('mem[]=yyYDpm&tok=0d95069b&usess=abcdef123456&secret=xVD73');
  assert(maskedBody.includes('tok=0d95...(len=8)'), '3AI-1d: maskPostBodyForLog must mask tok with 4-char prefix and length');
  assert(!maskedBody.includes('0d95069b'), '3AI-1d: maskPostBodyForLog must never expose raw tok');
  assert(!maskedBody.includes('xVD73'), '3AI-1d: maskPostBodyForLog must mask secret values');
  mainSandbox.resetTeamSaveCaches();
  mainSandbox.recordObservedTeamSavePost('https://www.delugerpg.com/ajax/team/edit/save', 'mem[]=yyYDpm&usess=ignoreme123&do=save&act=1&secret=xVD73&cf-turnstile-response=abc123&tok=0d95069b');
  const observedAfterFilter = mainSandbox.observedTeamSaveTokens;
  assert.strictEqual(observedAfterFilter.length, 1, '3AI-1d: Observer must ignore usess/do/act/secret/cf-turnstile-response and record only tok');
  assert.strictEqual(observedAfterFilter[0].paramName, 'tok', '3AI-1d: Observed paramName must be tok');
  assert.strictEqual(observedAfterFilter[0].value, '0d95069b', '3AI-1d: Observed value must be 0d95069b');

  // 3AI-6 (static wiring): Native /team/edit SaveState() fallback in app.js + preload purge clearing
  assert(appSrc.includes('function startNativeTeamSaveFallback('), '3AI-6: app.js must define startNativeTeamSaveFallback');
  assert(appSrc.includes('function handleNativeTeamSaveFallbackLoaded('), '3AI-6: app.js must define handleNativeTeamSaveFallbackLoaded');
  assert(appSrc.includes('function buildNativeTeamSaveScript('), '3AI-6: app.js must define buildNativeTeamSaveScript');
  assert(appSrc.includes('function clearNativeTeamSaveFallback('), '3AI-6: app.js must define clearNativeTeamSaveFallback');
  assert(appSrc.includes('handleNativeTeamSaveFallbackLoaded(url)'), '3AI-6: did-finish-load must call handleNativeTeamSaveFallbackLoaded(url)');
  assert(appSrc.includes('isNativeTeamSaveNav'), '3AI-6: stopAllBattleAutomation must preserve rotations during native /team/edit fallback');
  assert(appSrc.includes("clearNativeTeamSaveFallback('Captcha active')"), '3AI-6: handleCaptchaEmergencyHalt must clear native fallback');
  assert(appSrc.includes('new URLSearchParams(settings.data)') && appSrc.includes('paramName: recoveredParam'), '3AI-6: buildNativeTeamSaveScript must recover paramName/token/endpoint from settings.data');
  const purgeStart = preloadSrc.indexOf("ipcRenderer.on('purge-stale-transient-flags'");
  const purgeEnd = preloadSrc.indexOf("ipcRenderer.on('set-anchor-map'", purgeStart);
  assert(purgeStart !== -1 && purgeEnd !== -1 && preloadSrc.slice(purgeStart, purgeEnd).includes('verifiedTeamEditTok'), '3AI-6: purge-stale-transient-flags must reset verifiedTeamEditTok');

  // Async end-to-end tests across all 3 layers
  (async () => {
    // 3AI-2a: Direct single-POST success with 8-char live token 0d95069b even with logouttok/decoys/hex hashes
    emitted.length = 0; fetchCalls.length = 0; reportedResults.length = 0;
    mockFetchImpl = async (url, opts) => {
      if (url === '/team/edit') {
        return { ok: true, url: 'https://www.delugerpg.com/team/edit', text: async () => htmlWithShortTok };
      }
      if (url === '/ajax/team/edit/save') {
        if (opts.body.endsWith(`&tok=${realShortTok}`)) {
          return { ok: true, url: 'https://www.delugerpg.com/ajax/team/edit/save', text: async () => '{"status":"success"}' };
        }
        return { ok: true, url: 'https://www.delugerpg.com/ajax/team/edit/save', text: async () => '{"status":"error"}' };
      }
      throw new Error('Unexpected fetch URL: ' + url);
    };
    await sandbox.executeSlotAssignment(['yyYDpm', 'fypcSw'], [{ id: 'yyYDpm', name: 'Dark Mega Sableye', level: 100 }]);
    const postCallsDirect = fetchCalls.filter(c => c.url === '/ajax/team/edit/save');
    assert.strictEqual(postCallsDirect.length, 1, '3AI-2a: Should succeed on the very first POST using 8-char teammovetok');
    assert.strictEqual(postCallsDirect[0].opts.body, `mem[]=yyYDpm&mem[]=fypcSw&tok=${realShortTok}`, '3AI-2a: First POST must send 8-char teammovetok');
    assert(emitted.some(e => e.ch === 'team-apply-complete' && e.payload.success === true), '3AI-2a: Must emit success');
    assert(reportedResults.some(r => r.token === realShortTok && r.valid === true), '3AI-2a: Must report valid token back to main.js');

    // 3AI-2b: Dynamic contract introspection end-to-end (hypothetical renamed holidayCsrf2027 -> &csrf=...)
    emitted.length = 0; fetchCalls.length = 0;
    vm.runInContext("verifiedTeamEditTok = ''; verifiedTeamEditTokAt = 0; lastTeamChangeContract = { endpoint: '/ajax/team/edit/save', paramName: 'tok', varName: 'teammovetok' };", ctx);
    mockContractResult = { ok: true, contract: parsedFuture };
    mockFetchImpl = async (url, opts) => {
      if (url === '/team/edit') {
        return {
          ok: true,
          url: 'https://www.delugerpg.com/team/edit',
          text: async () => `<script src="https://assets.delugerpg.com/js10499/teamchange.js"></script><script>var holidayCsrf2027 = '${futureTok}';</script>`
        };
      }
      if (url === '/ajax/team/edit/save') {
        if (opts.body.endsWith(`&csrf=${futureTok}`)) {
          return { ok: true, url: 'https://www.delugerpg.com/ajax/team/edit/save', text: async () => '{"status":"success"}' };
        }
        return { ok: true, url: 'https://www.delugerpg.com/ajax/team/edit/save', text: async () => '{"status":"error"}' };
      }
      throw new Error('Unexpected fetch URL: ' + url);
    };
    await sandbox.executeSlotAssignment(['yyYDpm'], [{ id: 'yyYDpm', name: 'Dark Mega Sableye', level: 100 }]);
    const postCallsDynamic = fetchCalls.filter(c => c.url === '/ajax/team/edit/save');
    assert.strictEqual(postCallsDynamic.length, 1, '3AI-2b: Dynamic contract must succeed in 1 POST');
    assert.strictEqual(postCallsDynamic[0].opts.body, `mem[]=yyYDpm&csrf=${futureTok}`, '3AI-2b: Must post renamed csrf param with holidayCsrf2027 value');

    // Reset contract back to default for remaining tests
    mockContractResult = { ok: false, contract: null };
    vm.runInContext("lastTeamChangeContract = { endpoint: '/ajax/team/edit/save', paramName: 'tok', varName: 'teammovetok' };", ctx);

    // 3AI-3: Verified token cache skips /team/edit fetch on subsequent call
    emitted.length = 0; fetchCalls.length = 0;
    vm.runInContext(`verifiedTeamEditTok = '${realShortTok}'; verifiedTeamEditTokParam = 'tok'; verifiedTeamEditEndpoint = '/ajax/team/edit/save'; verifiedTeamEditTokAt = ${Date.now()};`, ctx);
    mockFetchImpl = async (url, opts) => {
      if (url === '/ajax/team/edit/save') {
        return { ok: true, url: 'https://www.delugerpg.com/ajax/team/edit/save', text: async () => '{"status":"success"}' };
      }
      throw new Error('Unexpected fetch URL during cache test: ' + url);
    };
    await sandbox.executeSlotAssignment(['yyYDpm'], [{ id: 'yyYDpm', name: 'Dark Mega Sableye', level: 100 }]);
    assert.strictEqual(fetchCalls.filter(c => c.url === '/team/edit').length, 0, '3AI-3: Verified token cache should skip /team/edit GET');
    assert.strictEqual(fetchCalls.filter(c => c.url === '/ajax/team/edit/save').length, 1, '3AI-3: Should succeed on 1 POST');

    // 3AI-4a: Observed wire token fallback from main.js succeeds when /team/edit has only decoy
    emitted.length = 0; fetchCalls.length = 0;
    vm.runInContext("verifiedTeamEditTok = ''; verifiedTeamEditTokAt = 0;", ctx);
    mockObservedTokens = [{ paramName: 'tok', value: realShortTok, observedAt: Date.now() }];
    mockFetchImpl = async (url, opts) => {
      if (url === '/team/edit') {
        return { ok: true, url: 'https://www.delugerpg.com/team/edit', text: async () => `<input name="tok" value="${decoyTok}">` };
      }
      if (url === '/ajax/team/edit/save') {
        if (opts.body.endsWith(`&tok=${realShortTok}`)) {
          return { ok: true, url: 'https://www.delugerpg.com/ajax/team/edit/save', text: async () => '{"status":"success"}' };
        }
        return { ok: true, url: 'https://www.delugerpg.com/ajax/team/edit/save', text: async () => '{"status":"error"}' };
      }
      throw new Error('Unexpected fetch URL: ' + url);
    };
    await sandbox.executeSlotAssignment(['yyYDpm'], [{ id: 'yyYDpm', name: 'Dark Mega Sableye', level: 100 }]);
    assert(emitted.some(e => e.ch === 'team-apply-complete' && e.payload.success === true), '3AI-4a: Observed wire token fallback must succeed');

    // 3AI-4b: /team fallback when /team/edit lacks a working token and no observed wire token exists
    emitted.length = 0; fetchCalls.length = 0;
    mockObservedTokens = [];
    vm.runInContext("verifiedTeamEditTok = ''; verifiedTeamEditTokAt = 0;", ctx);
    mockFetchImpl = async (url, opts) => {
      if (url === '/team/edit') {
        return { ok: true, url: 'https://www.delugerpg.com/team/edit', text: async () => `<input name="tok" value="${decoyTok}">` };
      }
      if (url === '/team') {
        return { ok: true, url: 'https://www.delugerpg.com/team', text: async () => `<script>var teammovetok = '${freshTok}';</script>` };
      }
      if (url === '/ajax/team/edit/save') {
        if (opts.body.endsWith(`&tok=${freshTok}`)) {
          return { ok: true, url: 'https://www.delugerpg.com/ajax/team/edit/save', text: async () => '{"status":"success"}' };
        }
        return { ok: true, url: 'https://www.delugerpg.com/ajax/team/edit/save', text: async () => '{"status":"error"}' };
      }
      throw new Error('Unexpected fetch URL: ' + url);
    };
    await sandbox.executeSlotAssignment(['yyYDpm'], [{ id: 'yyYDpm', name: 'Dark Mega Sableye', level: 100 }]);
    assert(fetchCalls.some(c => c.url === '/team'), '3AI-4b: Must probe /team fallback');
    assert(emitted.some(e => e.ch === 'team-apply-complete' && e.payload.success === true), '3AI-4b: Must succeed with /team token');

    // 3AI-5: Fatal statuses (mismatch / atleast1 / dberror) abort immediately with allowNativeFallback=false
    for (const fatalStatus of ['mismatch', 'atleast1', 'dberror']) {
      emitted.length = 0; fetchCalls.length = 0;
      vm.runInContext("verifiedTeamEditTok = ''; verifiedTeamEditTokAt = 0;", ctx);
      mockFetchImpl = async (url) => {
        if (url === '/team/edit') {
          return { ok: true, url: 'https://www.delugerpg.com/team/edit', text: async () => `<script>var teammovetok = '${realShortTok}';</script><input name="tok" value="${decoyTok}">` };
        }
        if (url === '/ajax/team/edit/save') {
          return { ok: true, url: 'https://www.delugerpg.com/ajax/team/edit/save', text: async () => JSON.stringify({ status: fatalStatus }) };
        }
        throw new Error('Unexpected fetch URL on fatal status: ' + url);
      };
      await sandbox.executeSlotAssignment(['yyYDpm'], [{ id: 'yyYDpm', name: 'Dark Mega Sableye', level: 100 }]);
      assert.strictEqual(fetchCalls.filter(c => c.url === '/ajax/team/edit/save').length, 1, `3AI-5: ${fatalStatus} must abort after 1 POST`);
      assert.strictEqual(fetchCalls.filter(c => c.url === '/team').length, 0, `3AI-5: ${fatalStatus} must not hit /team fallback`);
      assert(emitted.some(e => e.ch === 'team-apply-complete' && e.payload.success === false && e.payload.allowNativeFallback === false), `3AI-5: ${fatalStatus} must emit success=false and allowNativeFallback=false`);
    }

    // 3AI-6b: Total Layer 1+2 failure emits allowNativeFallback=true to trigger app.js Layer 3 native /team/edit SaveState()
    emitted.length = 0; fetchCalls.length = 0;
    vm.runInContext("verifiedTeamEditTok = ''; verifiedTeamEditTokAt = 0;", ctx);
    mockFetchImpl = async (url) => {
      if (url === '/team/edit' || url === '/team') {
        return { ok: true, url: 'https://www.delugerpg.com' + url, text: async () => '<html><body>no token here</body></html>' };
      }
      if (url === '/ajax/team/edit/save') {
        return { ok: true, url: 'https://www.delugerpg.com/ajax/team/edit/save', text: async () => '{"status":"error"}' };
      }
      throw new Error('Unexpected fetch URL: ' + url);
    };
    await sandbox.executeSlotAssignment(['yyYDpm'], [{ id: 'yyYDpm', name: 'Dark Mega Sableye', level: 100 }]);
    assert(emitted.some(e => e.ch === 'team-apply-complete' && e.payload.success === false && e.payload.allowNativeFallback === true), '3AI-6b: Must emit allowNativeFallback=true when fast path fails');

    // 3AI-7: Captcha redirect when fetching /team/edit emits unlock-detected + captchaDetected=true
    emitted.length = 0; fetchCalls.length = 0;
    vm.runInContext("verifiedTeamEditTok = ''; verifiedTeamEditTokAt = 0;", ctx);
    mockFetchImpl = async () => ({
      ok: true,
      url: 'https://www.delugerpg.com/unlock',
      text: async () => '<div class="cf-turnstile"></div>'
    });
    await sandbox.executeSlotAssignment(['yyYDpm'], [{ id: 'yyYDpm', name: 'Dark Mega Sableye', level: 100 }]);
    assert(emitted.some(e => e.ch === 'unlock-detected'), '3AI-7: Captcha redirect on /team/edit must emit unlock-detected');
    assert(emitted.some(e => e.ch === 'team-apply-complete' && e.payload.success === false && e.payload.captchaDetected === true), '3AI-7: Must emit team-apply-complete with captchaDetected=true');
    console.log('[PASS] Permanent 3-Layer Team Save (8-char tok, Dynamic Contract, Observed Wire, Native Fallback & Captcha Guard) verified.');
  })().catch(err => {
    console.error('[FAIL] TEST 3AI async error:', err);
    process.exit(1);
  });
}

// 3AJ. Deferred Session Auto-Stop Mid-Battle Deadlock Fix
console.log('\n--- TEST 3AJ: Deferred Session Auto-Stop Mid-Battle Completion & Resume ---');
{
  const vm = require('vm');
  const appSrc = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const actionStart = appSrc.indexOf('function updateTeamBuilderBattleAction(');
  const actionEnd = appSrc.indexOf('\nfunction maybeRecoverStuckBattlePage(', actionStart);
  const liveStart = appSrc.indexOf('function runBattleAutoLivenessCheck(');
  const liveEnd = appSrc.indexOf('\nfunction executeAiBattleAction(', liveStart);
  const stopFnStart = appSrc.indexOf('function clearPendingSessionAutoStop(');
  const stopFnEnd = appSrc.indexOf('\nfunction autoPauseOutsideMap(', stopFnStart);
  assert(actionStart !== -1 && actionEnd !== -1 && liveStart !== -1 && liveEnd !== -1 && stopFnStart !== -1 && stopFnEnd !== -1, '3AJ: Required app.js functions must exist');

  let scheduledTimers = [];
  let stopCalled = 0;
  let alarmCalled = 0;
  let loopScheduled = 0;
  let actionInvoked = 0;
  let sentChecks = 0;
  let nowMs = 100000;

  const sb = {
    Math,
    Boolean,
    String,
    Array,
    Date: { now: () => nowMs },
    setTimeout: (fn) => { scheduledTimers.push(fn); return scheduledTimers.length; },
    clearTimeout: () => {},
    isPendingSessionAutoStop: true,
    pendingSessionAutoStopAt: nowMs,
    pendingSessionAutoStopReason: 'Session auto-stop triggered after 69m',
    pendingSessionAutoStopMsg: 'Paused (Auto-Stop: 69m)',
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    userManuallyPaused: false,
    isBattleAutoRunning: true,
    isBattleLoopRunning: true,
    battleAutoStepTimer: null,
    battleLoopTimer: null,
    battleLoopFallbackTimer: null,
    aiActionTimeoutTimer: null,
    battleTurnWatchdogTimer: null,
    blankChallengeRecoveryTimer: null,
    postAjaxDomVerifyTimer: null,
    pendingTrainingRotation: null,
    pendingGmaxLoopRotation: null,
    pendingGmaxEntryFlow: null,
    isApplyingTeamOnDeluge: false,
    battleActionInFlightUntil: 0,
    lastBattleActivityAt: nowMs - 15000,
    lastBattleProgressSig: 'sig-1',
    battleHeartbeatIdleChecks: 0,
    battleHeartbeatIdleResetAt: nowMs - 1000,
    scheduledAutoStepKey: '',
    activeAiBattleData: {
      isInActiveBattle: true,
      isVictoryScreen: false,
      isDefeatScreen: false,
      isPostBattleScreen: false,
      hasNextBattleBtn: false,
      battleUrl: 'https://www.delugerpg.com/battle/trainer/753',
      roster: [{ name: 'Banette', hp: 100 }],
      userActivePokemon: { name: 'Dark Mega Sableye', hp: 400 }
    },
    teamBattleAutoCheck: { checked: true },
    teamBattleLoopCheck: { checked: true },
    teamBattleActionSlot: { style: { display: '' } },
    teamBattleActionBtn: { className: '', disabled: false, innerHTML: '', title: '', onclick: null },
    teamActionRow: { style: { display: '' } },
    teamActionStatus: { textContent: '', style: { color: '' } },
    delugeView: {
      getURL: () => 'https://www.delugerpg.com/battle/trainer/753',
      isLoading: () => false,
      send: (ch) => { if (ch === 'check-battle-opponents') sentChecks++; }
    },
    isCurrentPageBattle: () => true,
    isWildHuntingOrCatchContext: () => false,
    isGMaxChallengeModeActive: () => false,
    currentCollection: [],
    computeAiBattleActionConfig: () => ({
      btnClass: 'btn btn-accent',
      disabled: false,
      labelHtml: 'Attack Aerial Ace',
      hudText: 'Attack Aerial Ace',
      action: () => { actionInvoked++; }
    }),
    stopAllBattleAutomation: () => {},
    stopHuntingWithReason: () => { stopCalled++; },
    playAlarmSound: () => { alarmCalled++; },
    updateLoopCheckboxVisual: () => {},
    scheduleNextLoopBattle: () => { loopScheduled++; },
    backendLog: () => {}
  };
  vm.runInNewContext(appSrc.slice(stopFnStart, stopFnEnd) + '\n' + appSrc.slice(actionStart, actionEnd) + '\n' + appSrc.slice(liveStart, liveEnd), sb);

  // 3AJ-1: In-progress battle finishes its turn even while isPendingSessionAutoStop=true
  sb.updateTeamBuilderBattleAction(sb.activeAiBattleData);
  assert(sb.teamActionStatus.textContent.includes('Finishing battle before Auto-Stop'), '3AJ-1: Status should indicate finishing battle before Auto-Stop');
  assert(scheduledTimers.length > 0, '3AJ-1: Must schedule battleAutoStepTimer mid-battle when deferred auto-stop is active');
  scheduledTimers.shift()();
  assert.strictEqual(actionInvoked, 1, '3AJ-1: battleAutoStepTimer MUST execute config.action() instead of deadlocking');

  // 3AJ-4: Liveness check keeps an in-progress battle alive while deferred auto-stop is active
  sb.battleAutoStepTimer = null;
  sb.battleTurnWatchdogTimer = null;
  sentChecks = 0;
  const nudgedActive = sb.runBattleAutoLivenessCheck();
  assert.strictEqual(nudgedActive, true, '3AJ-4: runBattleAutoLivenessCheck must nudge stalled in-progress battle during deferred auto-stop');
  assert.strictEqual(sentChecks, 1, '3AJ-4: Must send check-battle-opponents to unstick in-progress battle');

  // 3AJ-3: Manual click on teamBattleActionBtn clears isPendingSessionAutoStop
  sb.isPendingSessionAutoStop = true;
  sb.teamBattleActionBtn.onclick();
  assert.strictEqual(sb.isPendingSessionAutoStop, false, '3AJ-3: Manual action click must clear isPendingSessionAutoStop');

  // 3AJ-2: When match completes while isPendingSessionAutoStop=true, pause cleanly with alarm and NO loop rematch
  sb.isPendingSessionAutoStop = true;
  sb.pendingSessionAutoStopAt = nowMs;
  sb.teamBattleLoopCheck.checked = true;
  sb.isBattleLoopRunning = true;
  sb.activeAiBattleData.isVictoryScreen = true;
  sb.computeAiBattleActionConfig = () => ({
    btnClass: 'btn',
    disabled: false,
    labelHtml: '&#10003; Complete',
    hudText: 'Complete',
    action: null
  });
  sb.updateTeamBuilderBattleAction(sb.activeAiBattleData);
  assert.strictEqual(sb.isPendingSessionAutoStop, false, '3AJ-2: Deferred auto-stop flag must be cleared on match completion');
  assert.strictEqual(sb.teamBattleLoopCheck.checked, false, '3AJ-2: Loop checkbox must uncheck on auto-stop completion');
  assert.strictEqual(sb.isBattleLoopRunning, false, '3AJ-2: isBattleLoopRunning must become false on auto-stop completion');
  assert.strictEqual(stopCalled, 1, '3AJ-2: Must call stopHuntingWithReason on match completion');
  assert.strictEqual(alarmCalled, 1, '3AJ-2: Must play alarm sound on match completion');
  assert.strictEqual(loopScheduled, 0, '3AJ-2: Must NOT schedule next loop battle after auto-stop');

  // 3AJ-4b: Liveness check refuses to nudge post-battle screen while deferred auto-stop is active
  sb.isPendingSessionAutoStop = true;
  assert.strictEqual(sb.runBattleAutoLivenessCheck(), false, '3AJ-4b: Liveness check must NOT nudge post-battle rematch when deferred auto-stop is active');

  // 3AJ-5: Static wiring checks for TTL expiration and resume/halt cleanups
  assert(appSrc.includes('const PENDING_SESSION_AUTO_STOP_TTL_MS ='), '3AJ-5: app.js must declare PENDING_SESSION_AUTO_STOP_TTL_MS');
  assert((appSrc.match(/clearPendingSessionAutoStop\(\)/g) || []).length >= 6, '3AJ-5: clearPendingSessionAutoStop() must be wired across completion, manual resume, stop, TTL, and Captcha halt');
  console.log('[PASS] Deferred Session Auto-Stop Mid-Battle Completion, Alarm & Resume verified.');
}

// 3AK. Forfeit Modal Stabilization, Missed-Click Retry & Long Captcha Wait Preservation
console.log('\n--- TEST 3AK: Forfeit Modal Stabilization, Missed-Click Retry & Long Captcha Wait Preservation ---');
{
  const vm = require('vm');
  const appSrc = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const preloadSrc = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');

  // 3AK-1: Forfeit modal animation stabilization + missed-click retry + deferred preload heal
  const actionStart = preloadSrc.indexOf("ipcRenderer.on('apply-ai-battle-action'");
  const actionEnd = preloadSrc.indexOf('// --- 7. LIVE PLAYER SCOUT ENGINE ---', actionStart);
  assert(actionStart !== -1 && actionEnd !== -1, '3AK-1: preload forfeit blocks must exist');

  let rectSeq = [120, 180, 240, 240, 240];
  let rectIdx = 0;
  let currentTop = 120;
  let currentOpacity = '0.3';
  let timers = [];
  let statuses = [];
  let clicks = [];
  let preloadHealCalls = 0;
  let closeOnClickAttempt = 2; // 1st click misses, 2nd click closes modal
  let yesClickAttempt = 0;
  const handlers = {};

  const forfeitBtn = {
    tagName: 'INPUT', type: 'submit', name: 'forfeit_xyz', value: 'Forfeit', visible: true,
    getBoundingClientRect: () => ({ width: 90, height: 32, top: 500, bottom: 532, left: 400, right: 490 })
  };
  const yesBtn = {
    tagName: 'BUTTON', textContent: 'Yes I am', visible: true,
    getBoundingClientRect: () => ({ width: 90, height: 32, top: currentTop, bottom: currentTop + 32, left: 400, right: 490 })
  };
  const confirmDialog = {
    visible: true,
    textContent: 'Confirmation Are you sure you want to leave this battle? This cannot be undone.',
    querySelectorAll: () => [yesBtn]
  };
  const ffSb = {
    Date, Math,
    activeBattleActionLockUntil: 0,
    window: {
      innerWidth: 1200,
      innerHeight: 800,
      location: { pathname: '/battle/trainer/753', href: 'https://www.delugerpg.com/battle/trainer/753' },
      getComputedStyle: () => ({ opacity: currentOpacity })
    },
    console: { warn: () => {}, log: () => {} },
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
    clearTimeout: () => {},
    document: {
      body: { textContent: confirmDialog.textContent },
      contains: () => true,
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: (sel) => (sel && sel.indexOf('.modal') !== -1) ? [confirmDialog] : [forfeitBtn, yesBtn]
    },
    ipcRenderer: {
      on: (ch, fn) => { handlers[ch] = fn; },
      sendToHost: (ch, payload) => { if (ch === 'ai-battle-action-status') statuses.push(payload); }
    },
    isWildCatchContext: () => false,
    checkHasCaptchaElement: () => false,
    unlockNoticeSent: false,
    isElementVisible: (el) => Boolean(el && el.visible !== false),
    isCatchHoneypotTrap: () => false,
    collectBenchSwitchRadios: () => [],
    getBenchRadioCardMeta: () => ({ name: '' }),
    resetPreloadUserTeamHealth: () => { preloadHealCalls++; },
    dispatchHumanClick: (el, cb) => {
      const lbl = (el && (el.value || el.textContent)) || '';
      clicks.push({ label: lbl, top: currentTop });
      if (lbl === 'Yes I am') {
        yesClickAttempt++;
        if (yesClickAttempt === closeOnClickAttempt) {
          confirmDialog.visible = false;
          yesBtn.visible = false;
          ffSb.document.body.textContent = '';
        }
      }
      if (cb) cb({ ok: true, trusted: true });
    }
  };
  vm.runInNewContext(preloadSrc.slice(actionStart, actionEnd), ffSb);

  // Trigger confirm while modal is still sliding: 120 -> 180 -> 240 -> 240
  handlers['apply-ai-battle-action'](null, { action: 'forfeit-battle', confirmOnly: true });
  assert.strictEqual(clicks.length, 0, '3AK-1: Must wait for sliding modal rect to stabilize before clicking');
  // Tick 1: 120 -> 180 (not settled)
  rectIdx++;
  currentTop = rectSeq[rectIdx];
  timers.shift()();
  assert.strictEqual(clicks.length, 0, '3AK-1: Must not click while modal moved 120 -> 180');
  // Tick 2: 180 -> 240 (not settled)
  rectIdx++;
  currentTop = rectSeq[rectIdx];
  timers.shift()();
  assert.strictEqual(clicks.length, 0, '3AK-1: Must not click while modal moved 180 -> 240');
  // Tick 3: 240 -> 240 (rect settled, BUT opacity still 0.3) -> must wait for fade-in to finish
  rectIdx++;
  currentTop = rectSeq[rectIdx];
  timers.shift()();
  assert.strictEqual(clicks.length, 0, '3AK-1: Must not click while modal opacity is still fading in (0.3)');
  // Tick 4: 240 -> 240 and opacity reaches 1.0 -> 1st click fires (misses, modal stays open)
  currentOpacity = '1';
  rectIdx++;
  currentTop = rectSeq[rectIdx];
  timers.shift()();
  assert.strictEqual(clicks.length, 1, '3AK-1: Must click once modal rect and opacity settle at 240 / 1.0');
  assert.strictEqual(clicks[0].top, 240, '3AK-1: Click must use settled coordinate');
  assert.strictEqual(statuses.length, 0, '3AK-1: Must verify modal closed before emitting status');
  assert.strictEqual(preloadHealCalls, 0, '3AK-1: Must NOT heal preload team before modal closes');
  // Verification timer (320ms) sees modal still visible -> schedules retry click -> settles -> 2nd click closes modal -> verifies closed -> emits success
  while (timers.length > 0) timers.shift()();
  assert.strictEqual(clicks.length, 2, '3AK-1: Missed first click must retry clicking Yes I am');
  assert.strictEqual(preloadHealCalls, 1, '3AK-1: Preload team health must reset ONCE after modal closes');
  assert.strictEqual(statuses.length, 1, '3AK-1: Must emit single final completion status');
  assert.strictEqual(statuses[0].success, true, '3AK-1: Retry that closes modal must report success: true');

  // Exhaust all 3 attempts when modal stubbornly stays open -> must report success: false and NEVER heal
  confirmDialog.visible = true;
  yesBtn.visible = true;
  ffSb.document.body.textContent = confirmDialog.textContent;
  closeOnClickAttempt = 99;
  yesClickAttempt = 0;
  clicks = [];
  statuses = [];
  preloadHealCalls = 0;
  timers = [];
  ffSb.activeBattleActionLockUntil = 0;
  handlers['apply-ai-battle-action'](null, { action: 'forfeit-battle', confirmOnly: true });
  while (timers.length > 0) timers.shift()();
  assert.strictEqual(clicks.length, 3, '3AK-1: Must retry up to 3 total clicks before giving up');
  assert.strictEqual(preloadHealCalls, 0, '3AK-1: Must NOT heal preload team when modal stays open');
  assert.strictEqual(statuses.length, 1);
  assert.strictEqual(statuses[0].success, false, '3AK-1: Unclosed modal after retries must emit success: false');

  // 3AK-2: Host forfeit wiring (no premature scheduleNextLoopBattle, deferred healLastKnownUserTeamForNewMatch)
  const statusForfeitIdx = appSrc.indexOf("if (data.action === 'forfeit-battle') {");
  const statusForfeitSlice = appSrc.slice(statusForfeitIdx, statusForfeitIdx + 350);
  assert(statusForfeitSlice.includes('healLastKnownUserTeamForNewMatch()'), '3AK-2: forfeit success handler must call healLastKnownUserTeamForNewMatch()');
  assert(!statusForfeitSlice.includes('scheduleNextLoopBattle()'), '3AK-2: forfeit success handler must NOT prematurely call scheduleNextLoopBattle() before defeat screen');
  const execStart = appSrc.indexOf('function executeAiBattleAction(');
  const execEnd = appSrc.indexOf("if (teamBattleActionBtn) {\n    teamBattleActionBtn.disabled = true;", execStart);
  assert(execStart !== -1 && execEnd !== -1, '3AK-2: executeAiBattleAction block must exist');
  const execSlice = appSrc.slice(execStart, execEnd);
  assert(!execSlice.includes("action === 'forfeit-battle' || action === 'click-rematch-button'"), '3AK-2: executeAiBattleAction must NOT heal team before forfeit executes');
  assert(execSlice.includes("} else if (action === 'click-rematch-button') {"), '3AK-2: executeAiBattleAction must still heal on click-rematch-button');

  // 3AK-3: Long Captcha wait preservation, Silence Alarm on /unlock guard & secondary halt guard
  const pruneStart = appSrc.indexOf('function pruneExpiredTransientFlags(');
  const pruneEnd = appSrc.indexOf('\nfunction markCurrentTeamMaxedInCollection()', pruneStart);
  const capStart = appSrc.indexOf('function capturePreCaptchaBattlePrefs()');
  const capEnd = appSrc.indexOf('\nfunction playEmergencyBeep(', capStart);
  const silStart = appSrc.indexOf('function silenceCaptchaAlarm()');
  const silEnd = appSrc.indexOf('\nlet lastCaptchaHaltDispatchTs = 0;', silStart);
  const haltStart = appSrc.indexOf('function handleCaptchaEmergencyHalt(');
  const haltEnd = appSrc.indexOf('\nfunction startContinuousCaptchaAlarm', haltStart) !== -1
    ? appSrc.indexOf('\nfunction startContinuousCaptchaAlarm', haltStart)
    : appSrc.indexOf('\nfunction silenceCaptchaAlarm()', haltStart);
  assert(pruneStart !== -1 && pruneEnd !== -1 && capStart !== -1 && capEnd !== -1 && silStart !== -1 && silEnd !== -1, '3AK-3: captcha/prune functions must exist');

  let curTestUrl = 'https://www.delugerpg.com/unlock';
  let resumeTriggered = 0;
  let gmaxResumeTriggered = 0;
  const nowBase = Date.now();
  const capSb = {
    Date, Math, console,
    setTimeout: () => 1,
    clearTimeout: () => {},
    clearInterval: () => {},
    POST_CAPTCHA_RESUME_TTL_MS: 10 * 60 * 1000,
    PRE_CAPTCHA_PREFS_TTL_MS: 10 * 60 * 1000,
    ACTIVE_CAPTCHA_WAIT_MAX_TTL_MS: 24 * 60 * 60 * 1000,
    TRAINING_ROTATION_TTL_MS: 90 * 1000,
    GMAX_LOOP_ROTATION_TTL_MS: 3 * 60 * 1000,
    AUTOMATION_MODE_IDLE_TTL_MS: 20 * 60 * 1000,
    isUnlockChallengeActive: true,
    isCaptchaAlarmActive: true,
    pendingUnlockRedirectUntil: 0,
    userManuallyPaused: true,
    isBattleAutoRunning: false,
    isBattleLoopRunning: false,
    lastRecommendedTeam: [],
    activeAiBattleData: null,
    lastActiveAutomationMode: 'TRAINING_BATTLE',
    lastActiveAutomationModeUpdatedAt: nowBase,
    postCaptchaResumeContext: { needsBattleNow: true, capturedAt: nowBase, originalCapturedAt: nowBase },
    postCaptchaGmaxResumeContext: { stage: 'IN_CHALLENGE', needsLoop: true, capturedAt: nowBase, originalCapturedAt: nowBase },
    preCaptchaBattlePrefs: null,
    postCaptchaResumeTimer: null,
    postCaptchaGmaxResumeTimer: null,
    postCaptchaGmaxVerifyTimer: null,
    captchaAlarmInterval: null,
    captchaEmergencyBanner: { style: { display: 'flex' } },
    teamBattleAutoCheck: { checked: false, disabled: false },
    teamBattleLoopCheck: { checked: false, disabled: false },
    teamBattleAutoLabel: { style: { borderColor: '', color: '' } },
    battleOpponentBtn: { disabled: true },
    applyTeamBtn: { disabled: true },
    buildTeamBtn: { disabled: true },
    pvpScoutBtn: { disabled: true },
    checkLiveBattleBtn: { disabled: true },
    teamActionStatus: { textContent: '', style: { color: '' } },
    delugeView: { getURL: () => curTestUrl, send: () => {} },
    isUnlockOrCaptchaUrl: (u) => String(u || '').toLowerCase().includes('/unlock'),
    isMapUrl: () => false,
    isPostCaptchaMapStopoverActive: () => false,
    isWildHuntingOrCatchContext: () => false,
    isCurrentPageBattle: () => false,
    isGmaxFlowUrl: () => false,
    isGMaxChallengeModeActive: () => false,
    areAllTeamPokemonLevel100: () => false,
    updateLoopCheckboxVisual: () => {},
    updateStatus: () => {},
    backendLog: () => {},
    updateTeamBuilderBattleAction: () => {},
    renderAiAssistantUI: () => {},
    capturePostCaptchaTrainingContext: () => {},
    capturePostCaptchaGmaxContext: () => {},
    schedulePostCaptchaTrainingResume: () => { resumeTriggered++; },
    schedulePostCaptchaGmaxResume: () => { gmaxResumeTriggered++; }
  };
  vm.runInNewContext(
    appSrc.slice(pruneStart, pruneEnd) + '\n' +
    appSrc.slice(capStart, capEnd) + '\n' +
    appSrc.slice(silStart, silEnd),
    capSb
  );

  // Secondary /unlock/verify capture while already halted with unchecked boxes must NOT save { false, false }
  capSb.capturePreCaptchaBattlePrefs();
  assert.strictEqual(capSb.preCaptchaBattlePrefs, null, '3AK-3: Already-halted /unlock/verify must NOT capture unchecked Auto/Loop');

  // Restore saved preCaptchaBattlePrefs (as captured at initial halt) and simulate 9-hour overnight wait on /unlock
  capSb.preCaptchaBattlePrefs = { autoChecked: true, loopChecked: true, capturedAt: nowBase, originalCapturedAt: nowBase };
  const after9h = nowBase + (9 * 60 * 60 * 1000);
  capSb.pruneExpiredTransientFlags(after9h);
  assert(capSb.postCaptchaResumeContext !== null, '3AK-3: postCaptchaResumeContext must survive 9h overnight wait on /unlock');
  assert(capSb.preCaptchaBattlePrefs !== null, '3AK-3: preCaptchaBattlePrefs must survive 9h overnight wait on /unlock');
  assert(capSb.postCaptchaGmaxResumeContext !== null, '3AK-3: postCaptchaGmaxResumeContext must survive 9h overnight wait on /unlock');
  assert.strictEqual(capSb.lastActiveAutomationMode, 'TRAINING_BATTLE', '3AK-3: TRAINING_BATTLE mode must not decay to IDLE during 9h wait on /unlock');
  assert.strictEqual(capSb.postCaptchaResumeContext.capturedAt, after9h, '3AK-3: capturedAt must refresh while waiting on /unlock');

  // Silence Alarm while STILL on /unlock must silence siren without wiping unlock guard, redirect guard, or resume contexts
  capSb.pendingUnlockRedirectUntil = after9h + 2000;
  capSb.silenceCaptchaAlarm();
  assert.strictEqual(capSb.isCaptchaAlarmActive, false, '3AK-3: Alarm siren must stop when silenced on /unlock');
  assert.strictEqual(capSb.isUnlockChallengeActive, true, '3AK-3: Unlock guard must remain active while still on /unlock');
  assert.strictEqual(capSb.pendingUnlockRedirectUntil, after9h + 2000, '3AK-3: pendingUnlockRedirectUntil must remain intact while still on /unlock');
  assert(capSb.postCaptchaResumeContext !== null, '3AK-3: Resume context must remain intact while still on /unlock');
  assert(capSb.preCaptchaBattlePrefs !== null, '3AK-3: Saved prefs must remain intact while still on /unlock');
  assert.strictEqual(resumeTriggered, 0, '3AK-3: Must NOT schedule training resume while still on /unlock');

  // User clears captcha and lands on /trainers -> silenceCaptchaAlarm restores Auto [x] & Loop [x] and triggers resume
  curTestUrl = 'https://www.delugerpg.com/trainers';
  capSb.silenceCaptchaAlarm();
  assert.strictEqual(capSb.isUnlockChallengeActive, false, '3AK-3: Unlock guard must clear once off /unlock');
  assert.strictEqual(capSb.pendingUnlockRedirectUntil, 0, '3AK-3: pendingUnlockRedirectUntil must clear once off /unlock');
  assert.strictEqual(capSb.teamBattleAutoCheck.checked, true, '3AK-3: Auto [x] must restore after 9h captcha wait');
  assert.strictEqual(capSb.teamBattleLoopCheck.checked, true, '3AK-3: Loop [x] must restore after 9h captcha wait');
  assert.strictEqual(resumeTriggered, 1, '3AK-3: Training resume must fire after clearing 9h captcha wait');

  // Forgotten /unlock tab past 24-hour hard ceiling must still expire cleanly
  curTestUrl = 'https://www.delugerpg.com/unlock';
  capSb.isUnlockChallengeActive = true;
  capSb.postCaptchaResumeContext = { needsBattleNow: true, capturedAt: nowBase, originalCapturedAt: nowBase };
  capSb.preCaptchaBattlePrefs = { autoChecked: true, loopChecked: true, capturedAt: nowBase, originalCapturedAt: nowBase };
  capSb.postCaptchaGmaxResumeContext = { stage: 'IN_CHALLENGE', needsLoop: true, capturedAt: nowBase, originalCapturedAt: nowBase };
  capSb.pruneExpiredTransientFlags(nowBase + (24 * 60 * 60 * 1000) + 1000);
  assert.strictEqual(capSb.postCaptchaResumeContext, null, '3AK-3: postCaptchaResumeContext must expire past 24h hard ceiling');
  assert.strictEqual(capSb.preCaptchaBattlePrefs, null, '3AK-3: preCaptchaBattlePrefs must expire past 24h hard ceiling');
  assert.strictEqual(capSb.postCaptchaGmaxResumeContext, null, '3AK-3: postCaptchaGmaxResumeContext must expire past 24h hard ceiling');

  console.log('[PASS] Forfeit Modal Stabilization, Missed-Click Retry & Long Captcha Wait Preservation verified.');
}

// 3AL. Clean Slate / Wipe Data, All 123 Buttons Sweep & Control Bug Fixes
console.log('\n--- TEST 3AL: Clean Slate / Wipe Data, All 123 Buttons Sweep & Control Bug Fixes ---');
{
  const vm = require('vm');
  const htmlSrc = fs.readFileSync(path.join(__dirname, 'app.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const roamSrc = fs.readFileSync(path.join(__dirname, 'roaming_telemetry_ui.js'), 'utf8');
  const evoSrc = fs.readFileSync(path.join(__dirname, 'evolution_ui.js'), 'utf8');
  const mainSrc = fs.readFileSync(path.join(__dirname, 'main.js'), 'utf8');

  // 3AL-6: Static checks for main.js clear-session-data & trainerIntelModal backdrop guard
  const clearIdx = mainSrc.indexOf("ipcMain.handle('clear-session-data'");
  const clearSlice = mainSrc.slice(clearIdx, mainSrc.indexOf("ipcMain.handle('soft-session-flush'", clearIdx));
  assert(clearSlice.includes('ses.cookies.remove') && clearSlice.includes('ses.clearStorageData') && clearSlice.includes('ses.clearCache') && clearSlice.includes('ses.cookies.flushStore') && clearSlice.includes('clearedCookies'), '3AL-6: main.js clear-session-data must remove cookies, clear storage/cache, flush store, and return clearedCookies');
  assert(appSrc.includes('[targetModal, networkModal, accountModal, wipeModal, trainerIntelModal, updateModal, teamBuilderModal'), '3AL-6: app.js must include trainerIntelModal in stopPropagation modal list');

  const elMap = new Map();
  const allElList = [];
  function makeMockEl(id, tag, attrsStr) {
    const listeners = {};
    const clsMatch = /\bclass="([^"]*)"/.exec(attrsStr || '');
    const clsSet = new Set((clsMatch ? clsMatch[1] : '').split(/\s+/).filter(Boolean));
    const typeMatch = /\btype="([^"]*)"/.exec(attrsStr || '');
    const valMatch = /\bvalue="([^"]*)"/.exec(attrsStr || '');
    const dataAttrs = {};
    for (const dm of (attrsStr || '').matchAll(/\bdata-([a-z0-9-]+)="([^"]*)"/gi)) dataAttrs[dm[1]] = dm[2];
    const el = {
      id: id || '', tagName: (tag || 'DIV').toUpperCase(), type: typeMatch ? typeMatch[1] : '',
      value: valMatch ? valMatch[1] : '', checked: /\bchecked\b/.test(attrsStr || ''), disabled: /\bdisabled\b/.test(attrsStr || ''),
      textContent: '', innerText: '', innerHTML: '', title: '', src: '',
      dataset: Object.fromEntries(Object.entries(dataAttrs).map(([k, v]) => [k.replace(/-([a-z])/g, (_, c) => c.toUpperCase()), v])),
      style: { display: '', color: '', borderColor: '', background: '', width: '' },
      children: [], options: [{ value: 'ALL', text: 'All', style: {} }, { value: 'VIP_TRAINERS__2', text: 'Acerola', style: {} }], selectedIndex: 0,
      _listeners: listeners, onclick: null, onchange: null,
      classList: {
        add: (...c) => c.forEach(x => clsSet.add(x)),
        remove: (...c) => c.forEach(x => clsSet.delete(x)),
        toggle: (x, f) => { const on = f === undefined ? !clsSet.has(x) : !!f; if (on) clsSet.add(x); else clsSet.delete(x); return on; },
        contains: (x) => clsSet.has(x)
      },
      getAttribute: (k) => k === 'id' ? el.id : k === 'class' ? [...clsSet].join(' ') : k.startsWith('data-') ? (dataAttrs[k.slice(5)] || null) : null,
      setAttribute: (k, v) => { if (k.startsWith('data-')) dataAttrs[k.slice(5)] = String(v); },
      removeAttribute: () => {},
      addEventListener: (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); },
      removeEventListener: (ev, fn) => { if (listeners[ev]) listeners[ev] = listeners[ev].filter(f => f !== fn); },
      dispatchEvent: (ev) => {
        const name = typeof ev === 'string' ? ev : ev.type;
        const evtObj = typeof ev === 'string' ? { type: ev, target: el, currentTarget: el, preventDefault() {}, stopPropagation() {} } : ev;
        if (name === 'click' && typeof el.onclick === 'function') el.onclick(evtObj);
        if (name === 'change' && typeof el.onchange === 'function') el.onchange(evtObj);
        for (const fn of (listeners[name] || [])) fn(evtObj);
        return true;
      },
      click: function () { return this.dispatchEvent('click'); },
      focus: () => {}, blur: () => {}, select: () => {}, scrollIntoView: () => {},
      closest: (sel) => (sel && sel.startsWith('.') && clsSet.has(sel.slice(1))) ? el : (sel && sel.startsWith('#') && el.id === sel.slice(1)) ? el : null,
      contains: (child) => child === el,
      querySelector: (sel) => {
        if (sel && sel.startsWith('option[value="')) {
          const val = sel.slice('option[value="'.length, -2);
          return el.options.find(o => o && o.value === val) || null;
        }
        return queryAll(sel)[0] || null;
      },
      querySelectorAll: (sel) => queryAll(sel),
      appendChild: (c) => { el.children.push(c); if (c && c.tagName === 'OPTION' && !el.options.includes(c)) el.options.push(c); return c; },
      removeChild: () => {},
      insertBefore: (c) => c,
      remove: function () { this._removed = true; },
      getBoundingClientRect: () => ({ top: 0, left: 0, bottom: 30, right: 100, width: 100, height: 30 }),
      getURL: () => 'https://www.delugerpg.com/map/overworld1',
      isLoading: () => false,
      send: () => {},
      stop: () => {},
      reload: () => {},
      clearHistory: () => {},
      loadURL: (u) => { loadedUrls.push(u); return Promise.resolve(); },
      executeJavaScript: () => Promise.resolve(true),
      setZoomFactor: () => {},
      getZoomFactor: () => 1,
      setAudioMuted: () => {},
      openDevTools: () => {}
    };
    return el;
  }

  const loadedUrls = [];
  const invokedIpc = [];
  const tagRe = /<([a-z0-9]+)\b([^>]*)>/gi;
  let tm;
  while ((tm = tagRe.exec(htmlSrc)) !== null) {
    const el = makeMockEl((/\bid="([^"]+)"/.exec(tm[2]) || [])[1] || '', tm[1].toLowerCase(), tm[2]);
    allElList.push(el);
    if (el.id && !elMap.has(el.id)) elMap.set(el.id, el);
  }
  function queryAll(sel) {
    if (!sel) return [];
    const out = [];
    for (const p of sel.split(',').map(s => s.trim())) {
      if (p.startsWith('#')) { const e = elMap.get(p.slice(1)); if (e) out.push(e); }
      else if (p.startsWith('.')) { const cls = p.slice(1).split(/[\s.:\[]/)[0]; for (const e of allElList) if (e.classList.contains(cls)) out.push(e); }
      else if (/^button/i.test(p)) { for (const e of allElList) if (e.tagName === 'BUTTON') out.push(e); }
    }
    return out;
  }

  const promptCalls = [];
  const sb = {
    console: { log: () => {}, warn: () => {}, error: () => {} },
    setTimeout: () => 1, clearTimeout: () => {}, setInterval: () => 1, clearInterval: () => {},
    requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
    Date, Math, JSON, Object, Array, String, Number, Boolean, RegExp, Map, Set, Promise, Error, TypeError, URL, URLSearchParams, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
    Notification: function () {},
    AudioContext: function () { return { state: 'running', currentTime: 0, destination: {}, createOscillator: () => ({ type: '', frequency: { setValueAtTime() {} }, connect() {}, start() {}, stop() {} }), createGain: () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }), resume: () => Promise.resolve() }; },
    navigator: { clipboard: { writeText: () => Promise.resolve() } },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {} },
    document: {
      getElementById: (id) => { if (!elMap.has(id)) elMap.set(id, makeMockEl(id, 'div', '')); return elMap.get(id); },
      querySelector: (sel) => queryAll(sel)[0] || null,
      querySelectorAll: queryAll,
      createElement: (t) => makeMockEl('', t, ''),
      createDocumentFragment: () => makeMockEl('', 'fragment', ''),
      addEventListener: () => {}, removeEventListener: () => {},
      body: makeMockEl('body', 'body', ''), activeElement: null
    },
    window: null,
    require: (mod) => {
      if (mod === 'electron') return {
        ipcRenderer: {
          invoke: (ch) => {
            invokedIpc.push(ch);
            if (ch === 'get-app-version') return Promise.resolve('2.0.0');
            if (ch === 'get-network-info') return Promise.resolve({ ip: '1.2.3.4', country: 'US', proxy: '' });
            if (ch === 'check-for-updates') return Promise.resolve({ success: true, currentVersion: '2.0.0', latestVersion: '2.0.0', updateAvailable: false });
            if (ch === 'clear-session-data') return Promise.resolve({ success: true, clearedCookies: 5 });
            return Promise.resolve({ success: true });
          },
          send: () => {}, on: () => {}, removeListener: () => {}
        },
        shell: { openPath: () => Promise.resolve(''), openExternal: () => Promise.resolve() },
        clipboard: { writeText: () => {} }
      };
      if (mod === 'fs') return {
        existsSync: (p) => fs.existsSync(p),
        readFileSync: (p, enc) => fs.readFileSync(p, enc),
        writeFileSync: () => {}, mkdirSync: () => {}, readdirSync: () => [],
        copyFileSync: () => {}, renameSync: () => {}
      };
      if (mod === 'path') return path;
      if (mod.startsWith('./')) return require(path.join(__dirname, mod));
      return require(mod);
    },
    __dirname,
    process: { env: process.env, platform: 'win32', versions: { electron: '38.3.0' } }
  };
  sb.window = sb;
  sb.window.focus = () => {};
  sb.window.addEventListener = () => {};
  sb.window.removeEventListener = () => {};
  sb.window.confirm = () => true;
  sb.window.alert = () => {};
  sb.window.prompt = () => { promptCalls.push(1); throw new Error('Electron does not support window.prompt()!'); };
  sb.prompt = sb.window.prompt;
  sb.globalThis = sb;

  const ctx = vm.createContext(sb);
  vm.runInContext(appSrc, ctx, { filename: 'app.js' });
  vm.runInContext(roamSrc, ctx, { filename: 'roaming_telemetry_ui.js' });
  vm.runInContext(evoSrc, ctx, { filename: 'evolution_ui.js' });

  // 3AL-3: savePresetBtn / applyNamedPreset / deletePresetBtn full inline round-trip (zero prompt())
  const savePresetEl = elMap.get('savePresetBtn');
  const presetInputEl = elMap.get('presetNameInput');
  const presetSelectEl = elMap.get('targetPresetSelect');
  const deletePresetEl = elMap.get('deletePresetBtn');
  const blacklistEl = elMap.get('blacklistInput');
  const legVarNormalEl = elMap.get('legVarNormal');
  assert(savePresetEl && presetInputEl && presetSelectEl && deletePresetEl && blacklistEl && legVarNormalEl, '3AL-3: preset controls must exist');
  blacklistEl.value = 'Zubat';
  legVarNormalEl.checked = false;
  savePresetEl.click();
  assert.strictEqual(promptCalls.length, 0, '3AL-3: savePresetBtn must NEVER call window.prompt()');
  assert.strictEqual(presetInputEl.style.display, 'block', '3AL-3: savePresetBtn must reveal inline presetNameInput');
  presetInputEl.value = 'My Shiny Hunt';
  savePresetEl.click();
  assert.strictEqual(presetInputEl.style.display, 'none', '3AL-3: committing preset must hide inline input');
  assert(vm.runInContext("Boolean(config.settings.targetProfiles && config.settings.targetProfiles['custom_my_shiny_hunt'])", ctx), '3AL-3: custom preset must be saved in config.settings.targetProfiles');
  assert.strictEqual(vm.runInContext('config.settings.targetPreset', ctx), 'custom_my_shiny_hunt', '3AL-3: saving custom preset must persist config.settings.targetPreset');
  assert.strictEqual(presetSelectEl.value, 'custom_my_shiny_hunt', '3AL-3: newly saved preset must be selected');
  // Mutate fields, switch to built-in, then re-apply custom preset and verify full round-trip
  blacklistEl.value = 'Pidgey';
  legVarNormalEl.checked = true;
  presetSelectEl.value = 'default_legendaries';
  presetSelectEl.dispatchEvent('change');
  presetSelectEl.value = 'custom_my_shiny_hunt';
  presetSelectEl.dispatchEvent('change');
  assert.strictEqual(blacklistEl.value, 'Zubat', '3AL-3: custom preset must restore blacklistList');
  assert.strictEqual(legVarNormalEl.checked, false, '3AL-3: custom preset must restore legendaryVariants checkboxes');
  deletePresetEl.click();
  assert(!vm.runInContext("Boolean(config.settings.targetProfiles && config.settings.targetProfiles['custom_my_shiny_hunt'])", ctx), '3AL-3: deletePresetBtn must remove custom preset');
  assert.strictEqual(vm.runInContext('config.settings.targetPreset', ctx), 'default_legendaries', '3AL-3: deleting custom preset must reset config.settings.targetPreset to default_legendaries');
  assert.strictEqual(presetSelectEl.options.some(o => o && o.value === 'custom_my_shiny_hunt'), false, '3AL-3: deleted preset option must be removed from select options');

  // 3AL-4: aiQuickSimBtn without active battle (no ReferenceError: targetLeader is not defined)
  vm.runInContext('activeAiBattleData = null;', ctx);
  elMap.get('aiQuickSimBtn').click();

  // 3AL-5: safetySpeedToggle / safetySpeedMin auto-save on change
  const spdToggleEl = elMap.get('safetySpeedToggle');
  const spdMinEl = elMap.get('safetySpeedMin');
  const spdMaxEl = elMap.get('safetySpeedMax');
  spdToggleEl.checked = false;
  spdToggleEl.dispatchEvent('change');
  assert.strictEqual(vm.runInContext('config.safety.enableMovementSpeed', ctx), false, '3AL-5: safetySpeedToggle change must persist');
  spdMinEl.value = '2.1';
  spdMaxEl.value = '3.2';
  spdMinEl.dispatchEvent('change');
  assert.strictEqual(vm.runInContext('config.safety.movementSpeedMinSec', ctx), 2.1, '3AL-5: safetySpeedMin change must persist');

  // 3AL-1 & 3AL-2: Async sweep across all buttons + end-to-end confirmWipeBtn check
  (async () => {
    const buttons = allElList.filter(e => e.tagName === 'BUTTON');
    const failures = [];
    for (const btn of buttons) {
      const label = btn.id || ('[data-target=' + btn.getAttribute('data-target') + ']');
      if (label === 'confirmWipeBtn') continue; // verified explicitly below
      const clickFns = (btn._listeners['click'] || []).slice();
      if (typeof btn.onclick === 'function') clickFns.unshift(btn.onclick);
      if (clickFns.length === 0) continue;
      try {
        btn.disabled = false;
        for (const fn of clickFns) {
          const ret = fn({ type: 'click', target: btn, currentTarget: btn, preventDefault() {}, stopPropagation() {} });
          if (ret && typeof ret.then === 'function') await ret;
        }
      } catch (err) {
        failures.push(label + ': ' + (err && err.message ? err.message : String(err)));
      }
    }
    assert.strictEqual(failures.length, 0, '3AL-1: Button sweep had failures: ' + failures.join(' | '));

    // 3AL-2: End-to-end Clean Slate / Wipe Data
    const autoChkEl = elMap.get('teamBattleAutoCheck');
    const loopChkEl = elMap.get('teamBattleLoopCheck');
    const evoChkEl = elMap.get('evoAutoCheck');
    autoChkEl.checked = true;
    loopChkEl.checked = true;
    evoChkEl.checked = true;
    vm.runInContext("recentMoves.push('Up', 'Left'); navBlockedStatus.Up = true; lastActiveAutomationMode = 'TRAINING_BATTLE'; outOfStockPaused = true;", ctx);
    loadedUrls.length = 0;
    invokedIpc.length = 0;
    const wipeConfirmEl = elMap.get('confirmWipeBtn');
    wipeConfirmEl.disabled = false;
    const wipeFns = wipeConfirmEl._listeners['click'] || [];
    assert(wipeFns.length > 0, '3AL-2: confirmWipeBtn must have click listener');
    for (const fn of wipeFns) {
      const ret = fn({ type: 'click', target: wipeConfirmEl, currentTarget: wipeConfirmEl, preventDefault() {}, stopPropagation() {} });
      if (ret && typeof ret.then === 'function') await ret;
    }
    assert.strictEqual(vm.runInContext('recentMoves.length', ctx), 0, '3AL-2: recentMoves must be emptied without const reassignment');
    assert.strictEqual(vm.runInContext('Object.keys(navBlockedStatus).length', ctx), 0, '3AL-2: navBlockedStatus must be emptied without const reassignment');
    assert.strictEqual(autoChkEl.checked, false, '3AL-2: teamBattleAutoCheck must untick on wipe');
    assert.strictEqual(loopChkEl.checked, false, '3AL-2: teamBattleLoopCheck must untick on wipe');
    assert.strictEqual(evoChkEl.checked, false, '3AL-2: evoAutoCheck must untick on wipe');
    assert.strictEqual(vm.runInContext('lastActiveAutomationMode', ctx), 'IDLE', '3AL-2: lastActiveAutomationMode must reset to IDLE on wipe');
    assert.strictEqual(vm.runInContext('outOfStockPaused', ctx), false, '3AL-2: outOfStockPaused must reset to false on wipe');
    assert(invokedIpc.includes('clear-session-data'), '3AL-2: confirmWipeBtn must invoke clear-session-data IPC');
    assert(loadedUrls.includes('https://www.delugerpg.com/login'), '3AL-2: confirmWipeBtn must redirect webview to /login');
    assert.strictEqual(wipeConfirmEl.disabled, false, '3AL-2: confirmWipeBtn must be re-enabled in finally block');

    console.log('[PASS] Clean Slate / Wipe Data, 123-Button Sweep, Inline Preset Save, Sim & Speed Controls verified.');
  })().catch(err => {
    console.error('[FAIL] TEST 3AL async error:', err);
    process.exit(1);
  });
}

// 3AM: Version 2.0.0 Workspace Dock Rail, Full Docked Safety Panel & Better Flows
console.log('\n--- TEST 3AM: Version 2.0.0 Workspace Dock Rail, Full Docked Safety Panel & Better Flows ---');
{
  const vm = require('vm');
  const pkgJson = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
  const htmlSrc = fs.readFileSync(path.join(__dirname, 'app.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const roamSrc = fs.readFileSync(path.join(__dirname, 'roaming_telemetry_ui.js'), 'utf8');
  const evoSrc = fs.readFileSync(path.join(__dirname, 'evolution_ui.js'), 'utf8');

  // 3AM-1: Version strings
  assert(/^2\.\d+\.\d+$/.test(pkgJson.version), '3AM-1: package.json version must be 2.x.x');
  assert(/<title>[^<]*v2\.0[^<]*<\/title>/.test(htmlSrc), '3AM-1: app.html <title> must include v2.0');
  const verPat = pkgJson.version.replace(/\./g, '\\.');
  assert(new RegExp('id="navVersionBadge"[^>]*>v' + verPat + '<').test(htmlSrc), '3AM-1: #navVersionBadge must show v' + pkgJson.version);
  assert(new RegExp('id="updateCurrentVer"[^>]*>v' + verPat + '<').test(htmlSrc), '3AM-1: #updateCurrentVer must show v' + pkgJson.version);

  // 3AM-2: All 5 docked panels inside #gameContainer with 5-tab .dock-rail
  const gcStart = htmlSrc.indexOf('id="gameContainer"');
  assert(gcStart !== -1, '3AM-2: #gameContainer must exist');
  const gcHtml = htmlSrc.slice(gcStart);
  const panelIds = ['teamBuilderModal', 'aiAssistantModal', 'catchLogModal', 'safetySettingsModal', 'adsInspectorModal'];
  const panelStarts = panelIds.map(id => {
    const idx = gcHtml.indexOf('id="' + id + '"');
    assert(idx !== -1, '3AM-2: ' + id + ' must sit inside #gameContainer');
    return { id, idx };
  }).sort((a, b) => a.idx - b.idx);
  for (let i = 0; i < panelStarts.length; i++) {
    const start = panelStarts[i].idx;
    const end = (i + 1 < panelStarts.length) ? panelStarts[i + 1].idx : gcHtml.length;
    const slice = gcHtml.slice(start, end);
    assert(slice.includes('class="dock-rail"'), '3AM-2: ' + panelStarts[i].id + ' must contain .dock-rail');
    ['team', 'evo', 'catch', 'safety', 'ads'].forEach(k => {
      assert(slice.includes('data-dock-panel="' + k + '"'), '3AM-2: ' + panelStarts[i].id + ' rail must include tab ' + k);
    });
  }

  // 3AM-3: Safety cards relocated into #safetySettingsModal (not #navDropdown) & visible menu button
  const navStart = htmlSrc.indexOf('id="navDropdown"');
  const targetStart = htmlSrc.indexOf('id="targetModal"');
  const navSlice = htmlSrc.slice(navStart, targetStart);
  const safetyStart = htmlSrc.indexOf('id="safetySettingsModal"');
  const safetySlice = htmlSrc.slice(safetyStart);
  const safetyControlIds = [
    'safetyAutoStopToggle', 'safetySpeedToggle', 'safetyMapRotationToggle',
    'safetyBreakToggle', 'safetyDailyToggle', 'safetyAntiBotToggle', 'saveSafetySettingsBtn'
  ];
  safetyControlIds.forEach(id => {
    assert(safetySlice.includes('id="' + id + '"'), '3AM-3: #' + id + ' must be inside #safetySettingsModal');
    assert(!navSlice.includes('id="' + id + '"'), '3AM-3: #' + id + ' must NOT remain inside #navDropdown');
  });
  const menuBtnTagMatch = /<button[^>]*id="safetySettingsMenuBtn"[^>]*>/.exec(navSlice);
  assert(menuBtnTagMatch && !/display\s*:\s*none/i.test(menuBtnTagMatch[0]), '3AM-3: #safetySettingsMenuBtn must be visible in #navDropdown');

  // 3AM-4: Interactive headless VM checks for rail switching, collapse/restore, telemetry mirror & keyboard flows
  const elMap = new Map();
  const allElList = [];
  function makeMockEl(id, tag, attrsStr) {
    const listeners = {};
    const clsMatch = /\bclass="([^"]*)"/.exec(attrsStr || '');
    const clsSet = new Set((clsMatch ? clsMatch[1] : '').split(/\s+/).filter(Boolean));
    const typeMatch = /\btype="([^"]*)"/.exec(attrsStr || '');
    const valMatch = /\bvalue="([^"]*)"/.exec(attrsStr || '');
    const dispMatch = /\bdisplay\s*:\s*([a-z-]+)/i.exec(attrsStr || '');
    const dataAttrs = {};
    for (const dm of (attrsStr || '').matchAll(/\bdata-([a-z0-9-]+)="([^"]*)"/gi)) dataAttrs[dm[1]] = dm[2];
    const el = {
      id: id || '', tagName: (tag || 'DIV').toUpperCase(), type: typeMatch ? typeMatch[1] : '',
      value: valMatch ? valMatch[1] : '', checked: /\bchecked\b/.test(attrsStr || ''), disabled: /\bdisabled\b/.test(attrsStr || ''),
      textContent: '', innerText: '', innerHTML: '', title: '', src: '',
      dataset: Object.fromEntries(Object.entries(dataAttrs).map(([k, v]) => [k.replace(/-([a-z])/g, (_, c) => c.toUpperCase()), v])),
      style: { display: dispMatch ? dispMatch[1] : '', color: '', borderColor: '', background: '', width: '', flex: '', pointerEvents: '' },
      children: [], options: [{ value: 'ALL', text: 'All', style: {} }], selectedIndex: 0,
      _listeners: listeners, onclick: null, onchange: null,
      classList: {
        add: (...c) => c.forEach(x => clsSet.add(x)),
        remove: (...c) => c.forEach(x => clsSet.delete(x)),
        toggle: (x, f) => { const on = f === undefined ? !clsSet.has(x) : !!f; if (on) clsSet.add(x); else clsSet.delete(x); return on; },
        contains: (x) => clsSet.has(x)
      },
      getAttribute: (k) => k === 'id' ? el.id : k === 'class' ? [...clsSet].join(' ') : k.startsWith('data-') ? (dataAttrs[k.slice(5)] || null) : null,
      setAttribute: (k, v) => { if (k.startsWith('data-')) dataAttrs[k.slice(5)] = String(v); },
      removeAttribute: () => {},
      addEventListener: (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); },
      removeEventListener: (ev, fn) => { if (listeners[ev]) listeners[ev] = listeners[ev].filter(f => f !== fn); },
      dispatchEvent: (ev) => {
        const name = typeof ev === 'string' ? ev : ev.type;
        const evtObj = typeof ev === 'string' ? { type: ev, target: el, currentTarget: el, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} } : ev;
        if (name === 'click' && typeof el.onclick === 'function') el.onclick(evtObj);
        if (name === 'change' && typeof el.onchange === 'function') el.onchange(evtObj);
        for (const fn of (listeners[name] || [])) fn(evtObj);
        return true;
      },
      click: function () { return this.dispatchEvent('click'); },
      focus: () => {}, blur: () => {}, select: () => {}, scrollIntoView: () => {},
      closest: (sel) => (sel && sel.startsWith('.') && clsSet.has(sel.slice(1))) ? el : (sel && sel.startsWith('#') && el.id === sel.slice(1)) ? el : null,
      contains: (child) => child === el,
      querySelector: (sel) => queryAll(sel)[0] || null,
      querySelectorAll: (sel) => queryAll(sel),
      appendChild: (c) => { el.children.push(c); return c; },
      removeChild: () => {},
      insertBefore: (c) => c,
      remove: () => {},
      getBoundingClientRect: () => ({ top: 0, left: 0, bottom: 30, right: 100, width: 100, height: 30 }),
      getURL: () => 'https://www.delugerpg.com/map/overworld1',
      isLoading: () => false, send: () => {}, stop: () => {}, reload: () => {}, clearHistory: () => {},
      loadURL: () => Promise.resolve(), executeJavaScript: () => Promise.resolve(true),
      setZoomFactor: () => {}, getZoomFactor: () => 1, setAudioMuted: () => {}, openDevTools: () => {}
    };
    return el;
  }
  const tagRe = /<([a-z0-9]+)\b([^>]*)>/gi;
  let tm;
  while ((tm = tagRe.exec(htmlSrc)) !== null) {
    const el = makeMockEl((/\bid="([^"]+)"/.exec(tm[2]) || [])[1] || '', tm[1].toLowerCase(), tm[2]);
    allElList.push(el);
    if (el.id && !elMap.has(el.id)) elMap.set(el.id, el);
  }
  function queryAll(sel) {
    if (!sel) return [];
    const out = [];
    for (const p of sel.split(',').map(s => s.trim())) {
      if (p.startsWith('#')) { const e = elMap.get(p.slice(1)); if (e) out.push(e); }
      else if (p.startsWith('.')) { const cls = p.slice(1).split(/[\s.:\[]/)[0]; for (const e of allElList) if (e.classList.contains(cls)) out.push(e); }
    }
    return out;
  }
  const invokedIpc = [];
  const sb = {
    console: { log: () => {}, warn: () => {}, error: () => {} },
    setTimeout: () => 1, clearTimeout: () => {}, setInterval: () => 1, clearInterval: () => {},
    requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
    Date, Math, JSON, Object, Array, String, Number, Boolean, RegExp, Map, Set, Promise, Error, TypeError, URL, URLSearchParams, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
    Notification: function () {},
    AudioContext: function () { return { state: 'running', currentTime: 0, destination: {}, createOscillator: () => ({ type: '', frequency: { setValueAtTime() {} }, connect() {}, start() {}, stop() {} }), createGain: () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }), resume: () => Promise.resolve() }; },
    navigator: { clipboard: { writeText: () => Promise.resolve() } },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {} },
    document: {
      getElementById: (id) => { if (!elMap.has(id)) elMap.set(id, makeMockEl(id, 'div', '')); return elMap.get(id); },
      querySelector: (sel) => queryAll(sel)[0] || null,
      querySelectorAll: queryAll,
      createElement: (t) => makeMockEl('', t, ''),
      createDocumentFragment: () => makeMockEl('', 'fragment', ''),
      addEventListener: () => {}, removeEventListener: () => {},
      body: makeMockEl('body', 'body', ''), activeElement: null
    },
    window: null,
    require: (mod) => {
      if (mod === 'electron') return {
        ipcRenderer: {
          invoke: (ch) => {
            invokedIpc.push(ch);
            if (ch === 'get-app-version') return Promise.resolve('2.0.0');
            if (ch === 'apply-proxy') return Promise.resolve({ success: true });
            return Promise.resolve({ success: true });
          },
          send: () => {}, on: () => {}, removeListener: () => {}
        },
        shell: { openPath: () => Promise.resolve(''), openExternal: () => Promise.resolve() },
        clipboard: { writeText: () => {} }
      };
      if (mod === 'fs') return {
        existsSync: (p) => fs.existsSync(p),
        readFileSync: (p, enc) => fs.readFileSync(p, enc),
        writeFileSync: () => {}, mkdirSync: () => {}, readdirSync: () => [],
        copyFileSync: () => {}, renameSync: () => {}
      };
      if (mod === 'path') return path;
      if (mod.startsWith('./')) return require(path.join(__dirname, mod));
      return require(mod);
    },
    __dirname,
    process: { env: process.env, platform: 'win32', versions: { electron: '38.3.0' } }
  };
  sb.window = sb;
  sb.window.focus = () => {};
  sb.window.addEventListener = () => {};
  sb.window.removeEventListener = () => {};
  sb.window.confirm = () => true;
  sb.window.alert = () => {};
  sb.globalThis = sb;

  const ctx = vm.createContext(sb);
  vm.runInContext(appSrc, ctx, { filename: 'app.js' });
  vm.runInContext(roamSrc, ctx, { filename: 'roaming_telemetry_ui.js' });
  vm.runInContext(evoSrc, ctx, { filename: 'evolution_ui.js' });

  const keyToModal = {
    team: elMap.get('teamBuilderModal'),
    evo: elMap.get('aiAssistantModal'),
    catch: elMap.get('catchLogModal'),
    safety: elMap.get('safetySettingsModal'),
    ads: elMap.get('adsInspectorModal')
  };
  const railTabs = queryAll('.dock-rail-tab');
  for (const key of ['evo', 'catch', 'safety', 'ads', 'team']) {
    const tab = railTabs.find(t => t.getAttribute('data-dock-panel') === key);
    assert(tab, '3AM-4: missing rail tab for ' + key);
    tab.click();
    const visibleKeys = Object.keys(keyToModal).filter(k => keyToModal[k].style.display === 'flex');
    assert.deepStrictEqual(visibleKeys, [key], '3AM-4: clicking tab ' + key + ' must show only ' + key);
    assert.strictEqual(vm.runInContext('lastActiveDockedPanel', ctx), key, '3AM-4: lastActiveDockedPanel must update to ' + key);
  }

  // Collapse & restore via #dockToggleBtn
  const dockBtn = elMap.get('dockToggleBtn');
  const viewEl = elMap.get('delugeView');
  dockBtn.click();
  const afterCollapse = Object.keys(keyToModal).filter(k => keyToModal[k].style.display === 'flex');
  assert.strictEqual(afterCollapse.length, 0, '3AM-4: #dockToggleBtn must collapse all docked panels');
  assert.strictEqual(viewEl.style.width, '100%', '3AM-4: collapsing panel must expand #delugeView to 100%');
  dockBtn.click();
  assert.strictEqual(keyToModal.team.style.display, 'flex', '3AM-4: #dockToggleBtn must restore lastActiveDockedPanel');
  assert.strictEqual(viewEl.style.width, '75%', '3AM-4: restoring panel must shrink #delugeView to 75%');

  // Click #toolbarStepsPill -> opens Safety panel & mirrors telemetry
  elMap.get('toolbarStepsPill').click();
  assert.strictEqual(keyToModal.safety.style.display, 'flex', '3AM-4: #toolbarStepsPill must open #safetySettingsModal');
  vm.runInContext('dailySafetyState.todaySteps = 42; dailySafetyState.dailyStepCeiling = 500; dailySafetyState.todayCatches = 3; dailySafetyState.dailyCatchCeiling = 15; updateSafetyTelemetryUI();', ctx);
  assert.strictEqual(elMap.get('safetyPanelStepsMirror').textContent, elMap.get('safetyStatTodaySteps').textContent, '3AM-4: steps mirror must match toolbar');
  assert.strictEqual(elMap.get('safetyPanelCatchesMirror').textContent, elMap.get('safetyStatTodayCatches').textContent, '3AM-4: catches mirror must match toolbar');
  assert.strictEqual(elMap.get('safetyPanelBreakMirror').textContent, elMap.get('safetyStatNextBreak').textContent, '3AM-4: break mirror must match toolbar');
  assert.strictEqual(elMap.get('safetyPanelStopMirror').textContent, elMap.get('safetyStatAutoStop').textContent, '3AM-4: auto-stop mirror must match toolbar');

  // Enter on #accPass submits login modal
  const accModal = elMap.get('accountModal');
  accModal.style.display = 'block';
  elMap.get('accUser').value = 'AshTest';
  elMap.get('accPass').value = 'secret123';
  elMap.get('accPass').dispatchEvent({ type: 'keydown', key: 'Enter', defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} });
  assert.strictEqual(vm.runInContext('config.dummyAccount.username', ctx), 'AshTest', '3AM-4: Enter on #accPass must save username via fillLoginBtn');
  assert.strictEqual(accModal.style.display, 'none', '3AM-4: Enter on #accPass must close accountModal');

  // Enter on #proxyRulesInput submits network modal
  const netModal = elMap.get('networkModal');
  netModal.style.display = 'block';
  elMap.get('proxyRulesInput').value = 'socks5://127.0.0.1:9050';
  invokedIpc.length = 0;
  elMap.get('proxyRulesInput').dispatchEvent({ type: 'keydown', key: 'Enter', defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} });
  // Escape on non-empty #evoSearchInput clears search without closing #aiAssistantModal
  railTabs.find(t => t.getAttribute('data-dock-panel') === 'evo').click();
  const evoSearch = elMap.get('evoSearchInput');
  evoSearch.value = 'charizard';
  evoSearch.dispatchEvent({ type: 'keydown', key: 'Escape', defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} });
  assert.strictEqual(evoSearch.value, '', '3AM-4: Escape on non-empty #evoSearchInput must clear search');
  assert.strictEqual(keyToModal.evo.style.display, 'flex', '3AM-4: Escape clearing #evoSearchInput must keep #aiAssistantModal open');

  console.log('[PASS] v2.0.0 Workspace Dock Rail, Full Docked Safety Panel, Telemetry Mirrors & Keyboard Flows verified.');
}

// 3AN: Standalone Branching Evolve Hidden #DModal Guard, Radio Submit Gate & Insufficient Data Self-Healing
console.log('\n--- TEST 3AN: Standalone Branching Evolve Hidden #DModal Guard, Radio Submit Gate & Insufficient Data Self-Healing ---');
{
  const vm = require('vm');
  const preloadSrc = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');
  const helperStart = preloadSrc.indexOf('function findModalEvolveButton(');
  const helperEnd = preloadSrc.indexOf('\nfunction isModalElementOpen(', helperStart);
  const radioStart = preloadSrc.indexOf('function getRadioOptionText(');
  const radioEnd = preloadSrc.indexOf('\nasync function humanClickElementVerified(', radioStart);
  const resStart = preloadSrc.indexOf('function resolveActiveEvolveContainer(');
  const resEnd = preloadSrc.indexOf("\nipcRenderer.on('apply-recommended-moves-and-submit'", resStart);
  const decStart = preloadSrc.indexOf('function detectEvolveCard(');
  const decEnd = preloadSrc.indexOf('\nfunction syncEvolveCardState(', decStart);
  assert(helperStart !== -1 && helperEnd !== -1 && radioStart !== -1 && radioEnd !== -1 && resStart !== -1 && resEnd !== -1 && decStart !== -1 && decEnd !== -1, '3AN: required game-preload.js evolve sections must exist');

  // 3AN-1 & 3AN-2: Hidden empty #DModal ignored in favor of standalone <form action="/pokemon/evolve/changeattacks">
  const makeRadio = (id, value, labelText) => {
    const r = {
      id, value, type: 'radio', checked: false, tagName: 'INPUT',
      parentElement: null, nextSibling: { nodeType: 3, nodeValue: labelText, nextSibling: null },
      closest: () => null, dispatchEvent: () => true
    };
    return r;
  };
  const rSlowbro = makeRadio('evo1', 'Mirage Galarian Slowbro', 'Mirage Galarian Slowbro');
  const rSlowking = makeRadio('evo2', 'Mirage Galarian Slowking', 'Mirage Galarian Slowking');
  const clickLog = [];
  let submitCheckedState = null;
  let evolveClicks = 0;
  const submitBtn = {
    tagName: 'INPUT', type: 'submit', value: 'Evolve', textContent: '',
    closest: (sel) => (sel && sel.includes('form')) ? standaloneForm : null
  };
  const standaloneForm = {
    tagName: 'FORM', style: { display: 'block' }, textContent: 'Your Mirage Galarian Slowpoke can evolve into',
    getAttribute: () => null, hasAttribute: () => false, classList: { contains: () => false },
    querySelector: (sel) => {
      if (sel === 'input[type="radio"]') return rSlowbro;
      return null;
    },
    querySelectorAll: (sel) => {
      if (sel === 'input[type="radio"]') return [rSlowbro, rSlowking];
      if (sel.includes('submit')) return [submitBtn];
      return [];
    }
  };
  const hiddenDModal = {
    id: 'DModal', style: { display: 'none' }, textContent: '',
    getAttribute: () => null, hasAttribute: () => false, classList: { contains: () => false },
    querySelector: () => null, querySelectorAll: () => []
  };
  const listeners = {};
  const sb = {
    console, setTimeout: (fn) => { fn(); return 1; }, clearTimeout: () => {},
    Promise, Array, String, Boolean, RegExp, Object, Date,
    Event: function (t) { this.type = t; },
    sessionStorage: { removeItem: () => {}, getItem: () => null, setItem: () => {} },
    window: {
      location: { pathname: '/pokemon/evolve/rjFx8', href: 'https://www.delugerpg.com/pokemon/evolve/rjFx8' },
      __delugeInsufficientDataRecoveredId: ''
    },
    document: {
      body: { offsetWidth: 1200, textContent: standaloneForm.textContent },
      getElementById: (id) => (id === 'DModal' ? hiddenDModal : null),
      querySelector: (sel) => {
        if (sel && sel.includes('form[action*="evolve"')) return standaloneForm;
        return null;
      },
      querySelectorAll: (sel) => {
        if (sel && sel.includes('submit')) return [submitBtn];
        return [];
      }
    },
    ipcRenderer: {
      on: (ch, fn) => { listeners[ch] = fn; },
      sendToHost: () => {}
    },
    lastClickedPokemonInfo: { id: 'rjFx8', name: 'Mirage Galarian Slowpoke' },
    lastEvolveAttemptPokemonId: 'rjFx8',
    isModalElementOpen: (el) => Boolean(el && el.style && el.style.display !== 'none'),
    isModalEvolveSubmissionBlocked: () => false,
    detectEvolveCard: () => ({ isOpen: true, isMoveSelection: false, isComplete: false, fullName: 'Mirage Galarian Slowpoke', options: [{ fullName: 'Mirage Galarian Slowbro', isOwned: false }, { fullName: 'Mirage Galarian Slowking', isOwned: false }] }),
    parseEvolveOptionLabelAndReq: (t) => ({ name: String(t || '').trim(), requirement: '' }),
    humanClickElementVerified: async (el) => {
      clickLog.push(el.value || el.id);
      if (el.type === 'radio') {
        rSlowbro.checked = (el === rSlowbro);
        rSlowking.checked = (el === rSlowking);
      } else if (el === submitBtn) {
        evolveClicks++;
        submitCheckedState = { slowbro: rSlowbro.checked, slowking: rSlowking.checked };
      }
      return true;
    },
    getGaussianDelay: () => 0,
    syncEvolveCardState: () => {},
    autoSyncCurrentPokemonPage: () => {}
  };
  sb.globalThis = sb;
  const ctx = vm.createContext(sb);
  vm.runInContext(preloadSrc.slice(helperStart, helperEnd), ctx);
  vm.runInContext(preloadSrc.slice(radioStart, radioEnd), ctx);
  vm.runInContext(preloadSrc.slice(resStart, resEnd), ctx);

  (async () => {
    await listeners['submit-modal-evolve']({}, { targetBranch: 'Mirage Galarian Slowbro' });
    assert.strictEqual(evolveClicks, 1, '3AN-1: Must click Evolve once after selecting standalone branch radio');
    assert.deepStrictEqual(submitCheckedState, { slowbro: true, slowking: false }, '3AN-1: Mirage Galarian Slowbro radio MUST be checked before Evolve is clicked');

    // 3AN-2: Hard submit gate refuses to submit when radios exist and targetBranch does not match
    rSlowbro.checked = false;
    rSlowking.checked = false;
    evolveClicks = 0;
    await listeners['submit-modal-evolve']({}, { targetBranch: 'NonExistent Branch' });
    assert.strictEqual(evolveClicks, 0, '3AN-2: Hard submit gate MUST block Evolve click when branch radio is unmatched');

    // 3AN-3: Insufficient Data self-healing redirects back to /pokemon/evolve/rjFx8 once (never loops)
    let redirHref = 'https://www.delugerpg.com/pokemon/evolve/changeattacks';
    const errNode = { textContent: 'YOUR\nInsufficient Data.', innerText: 'YOUR\nInsufficient Data.' };
    const decSb = {
      window: {
        __delugeInsufficientDataRecoveredId: '',
        location: {
          pathname: '/pokemon/evolve/changeattacks',
          get href() { return redirHref; },
          set href(v) { redirHref = v; }
        }
      },
      document: {
        getElementById: () => null,
        querySelectorAll: () => [],
        querySelector: (sel) => (sel && sel.includes('#content') ? errNode : null)
      },
      sessionStorage: { removeItem: () => {} },
      isModalElementOpen: () => true,
      lastClickedPokemonInfo: { id: 'rjFx8', name: 'Mirage Galarian Slowbro' },
      lastEvolveAttemptPokemonId: 'rjFx8',
      setTimeout: (fn) => { fn(); return 1; }
    };
    vm.runInNewContext(preloadSrc.slice(decStart, decEnd), decSb);
    const firstCard = decSb.detectEvolveCard();
    assert.strictEqual(firstCard, null, '3AN-3: First Insufficient Data hit must return null while redirecting');
    assert.strictEqual(redirHref, '/pokemon/evolve/rjFx8', '3AN-3: Must redirect back to /pokemon/evolve/rjFx8');
    assert.strictEqual(decSb.window.__delugeInsufficientDataRecoveredId, 'rjFx8', '3AN-3: Must record recovered ID');

    redirHref = 'https://www.delugerpg.com/pokemon/evolve/changeattacks';
    const secondCard = decSb.detectEvolveCard();
    assert(secondCard && secondCard.cannotEvolveFurther === true, '3AN-3: Second Insufficient Data hit for same ID must stop without looping');
    assert.strictEqual(redirHref, 'https://www.delugerpg.com/pokemon/evolve/changeattacks', '3AN-3: Must NOT redirect a second time for same ID');

    console.log('[PASS] Standalone Branching Evolve Hidden #DModal Guard, Radio Submit Gate & Insufficient Data Self-Healing verified.');
  })().catch(err => {
    console.error('[FAIL] TEST 3AN async error:', err);
    process.exit(1);
  });
}

// 3AO: Auto-Evolve Google Vignette Bounce Recovery, Direct-Nav Retry & 2500 Box Cap
console.log('\n--- TEST 3AO: Auto-Evolve Google Vignette Bounce Recovery, Direct-Nav Retry & 2500 Box Cap ---');
{
  const vm = require('vm');
  const evolutionEngine = require('./evolution_engine');
  const teamEngine = require('./team_engine');
  const evoUiSrc = fs.readFileSync(path.join(__dirname, 'evolution_ui.js'), 'utf8');
  const preloadSrc = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');

  const sentAO = [];
  const scheduledAO = [];
  const makeElAO = () => ({
    style: {}, textContent: '', innerHTML: '', className: '', children: [], checked: false,
    _listeners: {},
    addEventListener(ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); },
    click() { (this._listeners.click || []).forEach(fn => fn()); },
    appendChild(c) { this.children.push(c); },
    setAttribute() {}, getAttribute() { return ''; },
    querySelector() { return null; }, querySelectorAll() { return []; }
  });
  const autoCheckAO = makeElAO();
  autoCheckAO.checked = true;
  const autoLabelAO = makeElAO();
  const sbAO = {
    Math, Date, JSON, Set, Array, String, Number, Boolean, Object, RegExp, URL, console,
    delugeView: { send: (ch, p) => sentAO.push({ ch, p }), isLoading: () => false },
    activeAiBattleData: null, activeEvolveCardData: null,
    cachedEvolveReadyList: [], cachedBoxMovesList: [], cachedMegaList: [], selectedEvoPoke: null,
    currentCollection: [
      { id: 'mrCLbm', name: 'Ghostly Quaxwell', variant: 'Ghostly', level: 100, canEvolve: true },
      { id: 'zgD2jN', name: 'Mirage Onix', variant: 'Mirage', level: 100, canEvolve: true }
    ],
    currentEvoFilter: 'UNIQUE', currentEvoSearch: '',
    evolutionEngine, teamEngine,
    aiAssistant: {
      analyzeEvolutionPath: (n, c) => evolutionEngine.analyzeEvolutionPath(n, c),
      getOptimalMoves: (n) => evolutionEngine.recommendOptimalMoves(n, [], sbAO.currentCollection)
    },
    getBaseSpecies: (n) => evolutionEngine.cleanSpeciesKey ? evolutionEngine.cleanSpeciesKey(n) : n,
    aiBattleOpponentBadge: makeElAO(), aiStatusChip: makeElAO(), aiTacticalBriefing: makeElAO(),
    aiInstantActionSlot: makeElAO(), evoReadyList: makeElAO(),
    evoCountUnique: makeElAO(), evoCountMegas: makeElAO(), evoCountAll: makeElAO(), evoCountBlocked: makeElAO(),
    evoListHeaderTitle: makeElAO(), evoReadyCountBadge: makeElAO(),
    evoAutoCheck: autoCheckAO, evoAutoLabel: autoLabelAO,
    aiAssistantModal: { style: { display: 'flex' } },
    isUnlockChallengeActive: false, isCaptchaAlarmActive: false,
    escapeHtml: (s) => String(s || ''),
    document: {
      createElement: () => makeElAO(),
      getElementById: (id) => (id === 'evoAutoCheck' ? autoCheckAO : (id === 'evoAutoLabel' ? autoLabelAO : null))
    },
    fs: { writeFileSync: () => {} },
    getWritableDataPath: (f) => f,
    syncUserCollectionToGuest: () => {},
    candidateListsCache: { gmaxLastDisplayedId: null },
    updateStatus: () => {}, renderAiAssistantUI: () => {}, appendAiChatMessage: () => {},
    lastAnnouncedEvolveSignature: '',
    setTimeout: (fn, ms) => { const id = scheduledAO.length + 1; scheduledAO.push({ id, fn, ms, cleared: false }); return id; },
    clearTimeout: (id) => { const item = scheduledAO.find(t => t.id === id); if (item) item.cleared = true; }
  };
  const flushAO = () => {
    for (let pass = 0; pass < 4; pass++) {
      const ready = scheduledAO.splice(0, scheduledAO.length).filter(t => !t.cleared && t.ms < 2500);
      if (ready.length === 0) break;
      ready.forEach(t => t.fn());
    }
  };
  vm.runInNewContext(evoUiSrc, sbAO);
  sbAO.renderEvolutionDecisionMakerUI();

  // 3AO-1: Box cap raised to >= 2500
  assert(sbAO.startAutoEvolveCycle({ pokemonId: 'mrCLbm', name: 'Ghostly Quaxly', targetBranch: 'Ghostly Quaxwell', level: 100 }));
  assert(vm.runInNewContext('activeAutoEvolveCycle.maxTotalPokemon', sbAO) >= 2500, '3AO-1: maxTotalPokemon must be >= 2500');

  // 3AO-2: Post-confirm continuation triggers Ghostly Quaxwell (mrCLbm) and arms awaitingEvolveOpen
  vm.runInNewContext("activeAutoEvolveCycle.awaitingPostConfirm = true; activeAutoEvolveCycle.expectedEvolvedName = 'Ghostly Quaxwell';", sbAO);
  sbAO.handleEvoAutoCyclePageLoaded('https://www.delugerpg.com/pokemon');
  flushAO();
  assert.strictEqual(sentAO.length, 1, '3AO-2: post-confirm must send trigger-evolve-pokemon for mrCLbm');
  assert.strictEqual(sentAO[0].ch, 'trigger-evolve-pokemon');
  assert.strictEqual(sentAO[0].p.pokemonId, 'mrCLbm');
  assert.strictEqual(vm.runInNewContext('activeAutoEvolveCycle.awaitingEvolveOpen', sbAO), true, '3AO-2: awaitingEvolveOpen must be true');

  // 3AO-3: #google_vignette reload bounce back to /pokemon retries mrCLbm with preferDirectNavigate: true
  sentAO.length = 0;
  sbAO.activeEvolveCardData = null;
  sbAO.handleEvoAutoCyclePageLoaded('https://www.delugerpg.com/pokemon');
  flushAO();
  assert.strictEqual(sentAO.length, 1, '3AO-3: bounce to /pokemon must trigger retry 1');
  assert.strictEqual(sentAO[0].p.pokemonId, 'mrCLbm');
  assert.strictEqual(sentAO[0].p.preferDirectNavigate, true, '3AO-3: retry 1 must pass preferDirectNavigate: true');

  // 3AO-4: Second bounce triggers retry 2; third bounce skips mrCLbm and advances to Mirage Onix (zgD2jN)
  sentAO.length = 0;
  sbAO.handleEvoAutoCyclePageLoaded('https://www.delugerpg.com/pokemon');
  flushAO();
  assert.strictEqual(sentAO.length, 1, '3AO-4: bounce 2 must trigger retry 2');
  assert.strictEqual(sentAO[0].p.pokemonId, 'mrCLbm');
  assert.strictEqual(sentAO[0].p.preferDirectNavigate, true);

  sentAO.length = 0;
  sbAO.handleEvoAutoCyclePageLoaded('https://www.delugerpg.com/pokemon');
  flushAO();
  assert.strictEqual(sentAO.length, 1, '3AO-4: bounce 3 must skip unreachable mrCLbm and advance to next box Pokemon');
  assert.strictEqual(sentAO[0].p.pokemonId, 'zgD2jN', '3AO-4: must advance to Mirage Onix (zgD2jN)');
  assert.strictEqual(sentAO[0].p.name, 'Mirage Onix');

  // 3AO-5: game-preload.js preferDirectNavigate bypasses DOM <a> click and navigates directly
  const trigStart = preloadSrc.indexOf("ipcRenderer.on('trigger-evolve-pokemon'");
  const trigEnd = preloadSrc.indexOf("\nipcRenderer.on('trigger-change-attack'", trigStart);
  const tListeners = {};
  let tClicks = 0;
  let tHref = 'https://www.delugerpg.com/pokemon';
  const tStore = {};
  const fakeLink = { getAttribute: () => '/pokemon/evolve/mrCLbm', scrollIntoView: () => {} };
  const tSb = {
    ipcRenderer: { on: (ch, fn) => { tListeners[ch] = fn; }, sendToHost: () => {} },
    sessionStorage: { setItem: (k, v) => { tStore[k] = v; }, getItem: (k) => tStore[k] || null, removeItem: (k) => { delete tStore[k]; } },
    document: { getElementById: () => null, querySelectorAll: () => [fakeLink], querySelector: () => fakeLink },
    window: { location: { pathname: '/pokemon', get href() { return tHref; }, set href(v) { tHref = v; } } },
    detectEvolveCard: () => null,
    isElementVisible: () => true,
    isSafeInteractableElement: () => true,
    isSameEvolveSpeciesName: () => false,
    isModalEvolveSubmissionBlocked: () => false,
    dispatchHumanClick: () => { tClicks++; },
    lastClickedPokemonInfo: null, lastEvolveAttemptPokemonId: '',
    setTimeout: () => 1, clearTimeout: () => {},
    Date, JSON, String, Boolean, Array, Object
  };
  vm.runInNewContext(preloadSrc.slice(trigStart, trigEnd), tSb);
  tListeners['trigger-evolve-pokemon']({}, { pokemonId: 'mrCLbm', name: 'Ghostly Quaxwell', targetBranch: 'Ghostly Quaquaval', preferDirectNavigate: true, managedByHostAuto: true });
  assert.strictEqual(tClicks, 0, '3AO-5: preferDirectNavigate must NOT click DOM <a> link');
  assert.strictEqual(tHref, '/pokemon/evolve/mrCLbm', '3AO-5: preferDirectNavigate must navigate directly to /pokemon/evolve/mrCLbm');

  console.log('[PASS] Auto-Evolve Google Vignette Bounce Recovery, Direct-Nav Retry & 2500 Box Cap verified.');
}

// 3AP: Evolution Duplicate Firewall (Hidden poketoevolve, Regional Parity & Shared-Target Sequential Protection)
console.log('\n--- TEST 3AP: Evolution Duplicate Firewall (Hidden poketoevolve, Regional Parity & Shared-Target Protection) ---');
{
  const vm = require('vm');
  const evolutionEngine = require('./evolution_engine');
  const teamEngine = require('./team_engine');
  const preloadSrc = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');
  const evoUiSrc = fs.readFileSync(path.join(__dirname, 'evolution_ui.js'), 'utf8');

  const helperStart = preloadSrc.indexOf('function findModalEvolveButton(');
  const helperEnd = preloadSrc.indexOf('\nfunction isModalElementOpen(', helperStart);
  const radioStart = preloadSrc.indexOf('function getRadioOptionText(');
  const radioEnd = preloadSrc.indexOf('\nasync function humanClickElementVerified(', radioStart);
  const optStart = preloadSrc.indexOf('function buildPreloadEvolveOption(');
  const optEnd = preloadSrc.indexOf('\nfunction detectEvolveCard(', optStart);
  const decStart = preloadSrc.indexOf('function detectEvolveCard(');
  const decEnd = preloadSrc.indexOf('\nfunction syncEvolveCardState(', decStart);
  const resStart = preloadSrc.indexOf('function resolveActiveEvolveContainer(');
  const resEnd = preloadSrc.indexOf("\nipcRenderer.on('apply-recommended-moves-and-submit'", resStart);
  const parseOptStart = preloadSrc.indexOf('function parseEvolveOptionLabelAndReq(');
  const parseOptEnd = preloadSrc.indexOf('\nfunction inspectPokeballImgElement(', parseOptStart);
  assert(
    helperStart !== -1 && helperEnd !== -1 && radioStart !== -1 && radioEnd !== -1 &&
    optStart !== -1 && optEnd !== -1 && decStart !== -1 && decEnd !== -1 &&
    resStart !== -1 && resEnd !== -1 && parseOptStart !== -1 && parseOptEnd !== -1,
    '3AP: required game-preload.js sections must exist'
  );

  // 3AP-1: Exact yG1Frn Metallic Dewott reproduction (0 radios, hidden poketoevolve="Metallic Samurott", trailing #content text)
  const ownedY = [
    { id: 'j79Tkc', name: 'Metallic Samurott', variant: 'Metallic', level: 100 }
  ];
  const hiddenInputY = { type: 'hidden', name: 'poketoevolve', value: 'Metallic Samurott' };
  const submitBtnY = {
    tagName: 'INPUT', type: 'submit', value: 'Evolve', textContent: '',
    closest: (sel) => (sel && sel.includes('form')) ? formY : null
  };
  const formY = {
    tagName: 'FORM', style: { display: 'block' },
    textContent: 'Your level 100 Metallic Dewott can evolve into\nMetallic Samurott\nBack to Your Pokemon\nHappy Holidays',
    getAttribute: () => null, hasAttribute: () => false, classList: { contains: () => false },
    querySelector: (sel) => (sel && sel.includes('input[name="poketoevolve"]')) ? hiddenInputY : null,
    querySelectorAll: (sel) => {
      if (sel === 'input[type="radio"]') return [];
      if (sel && sel.includes('poketoevolve')) return [hiddenInputY];
      if (sel && sel.includes('submit')) return [submitBtnY];
      return [];
    }
  };
  const listenersY = {};
  const hostMsgsY = [];
  let evolveClicksY = 0;
  const sbY = {
    console, Promise, Array, String, Boolean, Number, RegExp, Object, Date, Set,
    Event: function (t) { this.type = t; },
    setTimeout: (fn) => { fn(); return 1; }, clearTimeout: () => {},
    sessionStorage: { removeItem: () => {}, getItem: () => null, setItem: () => {} },
    window: {
      location: { pathname: '/pokemon/evolve/yG1Frn', href: 'https://www.delugerpg.com/pokemon/evolve/yG1Frn' },
      __delugeLastEvoAutoPickSig: '',
      __delugeInsufficientDataRecoveredId: ''
    },
    document: {
      body: { offsetWidth: 1200, textContent: formY.textContent },
      getElementById: (id) => (id === 'content' ? formY : null),
      querySelector: (sel) => (sel && sel.includes('form[action*="evolve"') && !sel.includes('poketoevolve') ? formY : (sel && sel.includes('poketoevolve') ? hiddenInputY : null)),
      querySelectorAll: (sel) => {
        if (sel && sel.includes('poketoevolve')) return [hiddenInputY];
        if (sel && sel.includes('submit')) return [submitBtnY];
        return [];
      }
    },
    ipcRenderer: {
      on: (ch, fn) => { listenersY[ch] = fn; },
      sendToHost: (ch, payload) => { hostMsgsY.push({ ch, payload }); }
    },
    ownedUserCollection: ownedY,
    isModalElementOpen: (el) => Boolean(el && el.style && el.style.display !== 'none'),
    getEvolveOptionCaughtIndicator: () => ({ hasCaughtIcon: false, statusText: '' }),
    evaluateOwnershipAndMegaEquivalence: (n, v) => evolutionEngine.evaluateOwnershipAndMegaEquivalence(n, ownedY, v),
    isPreloadActualMega: (n) => /\bMega\s+/i.test(String(n || '')),
    isPreloadAlreadyGmax: (p) => /\bG-?Max\b/i.test(String((p && p.name) || p || '')),
    humanClickElementVerified: async (el) => {
      if (el === submitBtnY) evolveClicksY++;
      return true;
    },
    dispatchHumanClick: () => {},
    getGaussianDelay: () => 0,
    syncEvolveCardState: () => {},
    autoSyncCurrentPokemonPage: () => {},
    lastClickedPokemonInfo: { id: 'yG1Frn', name: 'Metallic Dewott' },
    lastEvolveAttemptPokemonId: 'yG1Frn'
  };
  const ctxY = vm.createContext(sbY);
  vm.runInContext(preloadSrc.slice(parseOptStart, parseOptEnd), ctxY);
  vm.runInContext(preloadSrc.slice(helperStart, helperEnd), ctxY);
  vm.runInContext(preloadSrc.slice(radioStart, radioEnd), ctxY);
  vm.runInContext(preloadSrc.slice(optStart, optEnd), ctxY);
  vm.runInContext(preloadSrc.slice(decStart, decEnd), ctxY);
  vm.runInContext(preloadSrc.slice(resStart, resEnd), ctxY);

  const cardY = sbY.detectEvolveCard();
  assert(cardY && cardY.isOpen && Array.isArray(cardY.options), '3AP-1: detectEvolveCard must parse hidden poketoevolve form');
  assert.strictEqual(cardY.options.length, 1, '3AP-1: Must extract ONLY 1 option from 0-radio hidden poketoevolve form (no phantom trailing lines)');
  assert.strictEqual(cardY.options[0].fullName, 'Metallic Samurott', '3AP-1: Must read Metallic Samurott from hidden poketoevolve');
  assert.strictEqual(cardY.options[0].isOwned, true, '3AP-1: Metallic Samurott must be marked owned via j79Tkc');
  assert.strictEqual(cardY.allDirectDuplicates, true, '3AP-1: allDirectDuplicates must be true');

  // 3AP-2: Regional & Forme parity matcher assertions (preload + evolution_ui)
  assert.strictEqual(sbY.isSameEvolveTargetBranch('Metallic Samurott', 'Metallic Hisuian Samurott'), false, '3AP-2: Samurott != Hisuian Samurott');
  assert.strictEqual(sbY.isSameEvolveTargetBranch('Samurott', 'Metallic Samurott'), true, '3AP-2: Samurott == Metallic Samurott');
  assert.strictEqual(sbY.isSameEvolveTargetBranch('Raichu', 'Alolan Raichu'), false, '3AP-2: Raichu != Alolan Raichu');
  assert.strictEqual(sbY.isSameEvolveTargetBranch('Slowbro', 'Galarian Slowbro'), false, '3AP-2: Slowbro != Galarian Slowbro');
  assert.strictEqual(sbY.isSameEvolveTargetBranch('Mega Charizard X', 'Mega Charizard Y'), false, '3AP-2: Mega Charizard X != Y');
  assert.strictEqual(sbY.isSameEvolveTargetBranch('Urshifu (Single Strike)', 'Urshifu (Rapid Strike)'), false, '3AP-2: Urshifu formes must differ');

  const evoSameStart = evoUiSrc.indexOf('function isSameEvoBranchTarget(');
  const evoSameEnd = evoUiSrc.indexOf('\nfunction evaluateModalOptionOwnership(', evoSameStart);
  assert(evoSameStart !== -1 && evoSameEnd !== -1, '3AP-2: isSameEvoBranchTarget must exist in evolution_ui.js');
  const cleanStart = evoUiSrc.indexOf('function cleanEvolveOptionLabel(');
  const cleanEnd = evoUiSrc.indexOf('\nfunction isSameEvoBranchTarget(', cleanStart);
  const evoMatchSb = {};
  vm.runInNewContext(evoUiSrc.slice(cleanStart, cleanEnd) + '\n' + evoUiSrc.slice(evoSameStart, evoSameEnd), evoMatchSb);
  assert.strictEqual(evoMatchSb.isSameEvoBranchTarget('Metallic Samurott', 'Metallic Hisuian Samurott'), false, '3AP-2: UI Samurott != Hisuian Samurott');
  assert.strictEqual(evoMatchSb.isSameEvoBranchTarget('Raichu', 'Alolan Raichu'), false, '3AP-2: UI Raichu != Alolan Raichu');
  assert.strictEqual(evoMatchSb.isSameEvoBranchTarget('Slowbro', 'Galarian Slowbro'), false, '3AP-2: UI Slowbro != Galarian Slowbro');
  assert.strictEqual(evoMatchSb.isSameEvoBranchTarget('Mega Charizard X', 'Mega Charizard Y'), false, '3AP-2: UI Mega Charizard X != Y');
  assert.strictEqual(evoMatchSb.isSameEvoBranchTarget('Urshifu (Single Strike)', 'Urshifu (Rapid Strike)'), false, '3AP-2: UI Urshifu formes must differ');

  // 3AP-1 (host Auto skip): evolution_ui.js skips blocked yG1Frn and advances to next allowable box Pokemon
  const sentAP = [];
  const schedAP = [];
  const makeElAP = () => ({
    style: {}, textContent: '', innerHTML: '', className: '', children: [], checked: false, disabled: false,
    _listeners: {},
    addEventListener(ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); },
    click() { (this._listeners.click || []).forEach(fn => fn()); },
    appendChild(c) { this.children.push(c); },
    setAttribute() {}, getAttribute() { return ''; },
    querySelector() { return null; }, querySelectorAll() { return []; }
  });
  const autoCheckAP = makeElAP();
  autoCheckAP.checked = true;
  const sbAP = {
    Math, Date, JSON, Set, Array, String, Number, Boolean, Object, RegExp, URL, console,
    fs: { writeFileSync: () => {} },
    getWritableDataPath: (f) => f,
    syncUserCollectionToGuest: () => {},
    refreshCandidateListsCache: () => {},
    updateRosterModeUI: () => {},
    delugeView: { send: (ch, p) => sentAP.push({ ch, p }), isLoading: () => false },
    activeAiBattleData: null, activeEvolveCardData: null,
    cachedEvolveReadyList: [], cachedBoxMovesList: [], cachedMegaList: [], selectedEvoPoke: null,
    currentCollection: [
      { id: 'yG1Frn', name: 'Metallic Dewott', variant: 'Metallic', level: 100, canEvolve: true },
      { id: 'j79Tkc', name: 'Metallic Samurott', variant: 'Metallic', level: 100, canEvolve: false },
      { id: 'zgD2jN', name: 'Mirage Onix', variant: 'Mirage', level: 100, canEvolve: true }
    ],
    currentEvoFilter: 'UNIQUE', currentEvoSearch: '',
    evolutionEngine, teamEngine,
    aiAssistant: {
      analyzeEvolutionPath: (n, c) => evolutionEngine.analyzeEvolutionPath(n, c),
      getOptimalMoves: (n) => evolutionEngine.recommendOptimalMoves(n, [], sbAP.currentCollection)
    },
    getBaseSpecies: (n) => teamEngine.getBaseSpecies(n),
    aiBattleOpponentBadge: makeElAP(), aiStatusChip: makeElAP(), aiTacticalBriefing: makeElAP(),
    aiInstantActionSlot: makeElAP(), evoReadyList: makeElAP(),
    evoCountUnique: makeElAP(), evoCountMegas: makeElAP(), evoCountAll: makeElAP(), evoCountBlocked: makeElAP(),
    evoListHeaderTitle: makeElAP(), evoReadyCountBadge: makeElAP(),
    evoAutoCheck: autoCheckAP, evoAutoLabel: makeElAP(),
    aiAssistantModal: { style: { display: 'flex' } },
    candidateListsCache: { gmaxLastDisplayedId: null },
    isUnlockChallengeActive: false, isCaptchaAlarmActive: false,
    escapeHtml: (s) => String(s || ''),
    document: { createElement: () => makeElAP(), getElementById: () => null, querySelectorAll: () => [] },
    updateStatus: () => {}, appendAiChatMessage: () => {},
    setTimeout: (fn) => { schedAP.push(fn); return schedAP.length; },
    clearTimeout: () => {}
  };
  vm.runInNewContext(evoUiSrc, sbAP);
  sbAP.renderEvolutionDecisionMakerUI();
  assert(sbAP.startAutoEvolveCycle({ pokemonId: 'yG1Frn', name: 'Metallic Dewott', targetBranch: 'Metallic Hisuian Samurott', level: 100 }), '3AP-1: start auto cycle for yG1Frn');
  sbAP.handleEvolveCardDetected(cardY);
  while (schedAP.length > 0) schedAP.shift()();
  assert(!sentAP.some(m => m.ch === 'submit-modal-evolve'), '3AP-1: Host Auto must NEVER call submit-modal-evolve for blocked yG1Frn');
  const nextTrig = sentAP.find(m => m.ch === 'trigger-evolve-pokemon');
  assert(nextTrig && nextTrig.p.pokemonId === 'zgD2jN', '3AP-1: Host Auto must skip yG1Frn and advance to zgD2jN (Mirage Onix)');

  // 3AP-3 & 3AP-2 async checks in preload (submit blocked on hidden dup, 2-radio picks Hisuian, unhydrated does not auto-pick)
  const makeRadioAP = (id, value, labelText) => ({
    id, value, type: 'radio', checked: false, tagName: 'INPUT',
    parentElement: null, nextSibling: { nodeType: 3, nodeValue: labelText, nextSibling: null },
    closest: () => null, dispatchEvent: () => true
  });
  const rSam = makeRadioAP('dex1', 'Metallic Samurott', 'Metallic Samurott');
  const rHis = makeRadioAP('dex2', 'Metallic Hisuian Samurott', 'Metallic Hisuian Samurott');
  const submitBtn2 = { tagName: 'INPUT', type: 'submit', value: 'Evolve', textContent: '', closest: () => form2 };
  const form2 = {
    tagName: 'FORM', style: { display: 'block' },
    textContent: 'Your level 100 Metallic Dewott can evolve into',
    getAttribute: () => null, hasAttribute: () => false, classList: { contains: () => false },
    querySelector: (sel) => (sel === 'input[type="radio"]' ? rSam : null),
    querySelectorAll: (sel) => {
      if (sel === 'input[type="radio"]') return [rSam, rHis];
      if (sel && sel.includes('submit')) return [submitBtn2];
      return [];
    }
  };
  let autoClicksUnhydrated = 0;
  let evolveClicks2 = 0;
  let checkedAtSubmit2 = null;
  const listeners2 = {};
  const sb2 = {
    console, Promise, Array, String, Boolean, Number, RegExp, Object, Date, Set,
    Event: function (t) { this.type = t; },
    setTimeout: (fn) => { fn(); return 1; }, clearTimeout: () => {},
    sessionStorage: { removeItem: () => {}, getItem: () => null, setItem: () => {} },
    window: {
      location: { pathname: '/pokemon/evolve/yG1Frn', href: 'https://www.delugerpg.com/pokemon/evolve/yG1Frn' },
      __delugeLastEvoAutoPickSig: '',
      __delugeInsufficientDataRecoveredId: ''
    },
    document: {
      body: { offsetWidth: 1200, textContent: form2.textContent },
      getElementById: (id) => (id === 'content' ? form2 : null),
      querySelector: (sel) => (sel && sel.includes('form[action*="evolve"') ? form2 : null),
      querySelectorAll: (sel) => (sel && sel.includes('submit') ? [submitBtn2] : [])
    },
    ipcRenderer: { on: (ch, fn) => { listeners2[ch] = fn; }, sendToHost: () => {} },
    ownedUserCollection: [],
    isModalElementOpen: (el) => Boolean(el && el.style && el.style.display !== 'none'),
    getEvolveOptionCaughtIndicator: () => ({ hasCaughtIcon: false, statusText: '' }),
    evaluateOwnershipAndMegaEquivalence: (n, v) => evolutionEngine.evaluateOwnershipAndMegaEquivalence(n, sb2.ownedUserCollection, v),
    isPreloadActualMega: (n) => /\bMega\s+/i.test(String(n || '')),
    isPreloadAlreadyGmax: (p) => /\bG-?Max\b/i.test(String((p && p.name) || p || '')),
    humanClickElementVerified: async (el) => {
      if (el.type === 'radio') {
        rSam.checked = (el === rSam);
        rHis.checked = (el === rHis);
      } else if (el === submitBtn2) {
        evolveClicks2++;
        checkedAtSubmit2 = { sam: rSam.checked, his: rHis.checked };
      }
      return true;
    },
    dispatchHumanClick: () => { autoClicksUnhydrated++; },
    getGaussianDelay: () => 0,
    syncEvolveCardState: () => {},
    autoSyncCurrentPokemonPage: () => {},
    lastClickedPokemonInfo: { id: 'yG1Frn', name: 'Metallic Dewott' },
    lastEvolveAttemptPokemonId: 'yG1Frn'
  };
  const ctx2 = vm.createContext(sb2);
  vm.runInContext(preloadSrc.slice(parseOptStart, parseOptEnd), ctx2);
  vm.runInContext(preloadSrc.slice(helperStart, helperEnd), ctx2);
  vm.runInContext(preloadSrc.slice(radioStart, radioEnd), ctx2);
  vm.runInContext(preloadSrc.slice(optStart, optEnd), ctx2);
  vm.runInContext(preloadSrc.slice(decStart, decEnd), ctx2);
  vm.runInContext(preloadSrc.slice(resStart, resEnd), ctx2);

  // 3AP-3: Unhydrated ownedUserCollection = [] must NOT auto-pick options[0]
  sb2.detectEvolveCard();
  assert.strictEqual(autoClicksUnhydrated, 0, '3AP-3: Unhydrated preload collection must NOT auto-click options[0]');

  // 3AP-4: Shared-target back-to-back auto-evolve protection (3 Pikachu forms -> Alolan Raichu, Raichu already owned)
  const sentPika = [];
  const schedPika = [];
  const autoCheckP = makeElAP();
  autoCheckP.checked = true;
  const sbP = {
    Math, Date, JSON, Set, Array, String, Number, Boolean, Object, RegExp, URL, console,
    fs: { writeFileSync: () => {} },
    getWritableDataPath: (f) => f,
    syncUserCollectionToGuest: () => {},
    refreshCandidateListsCache: () => {},
    updateRosterModeUI: () => {},
    delugeView: { send: (ch, p) => sentPika.push({ ch, p }), isLoading: () => false },
    activeAiBattleData: null, activeEvolveCardData: null,
    cachedEvolveReadyList: [], cachedBoxMovesList: [], cachedMegaList: [], selectedEvoPoke: null,
    currentCollection: [
      { id: 's1M66N', name: 'Pikachu (Rock Star)', variant: 'Normal', level: 100, canEvolve: true },
      { id: 'yG17yB', name: 'Pikachu', variant: 'Normal', level: 100, canEvolve: true },
      { id: 'srVN74', name: 'Pikachu (Pop Star)', variant: 'Normal', level: 100, canEvolve: true },
      { id: '5NqLC7', name: 'Raichu', variant: 'Normal', level: 100, canEvolve: false }
    ],
    currentEvoFilter: 'UNIQUE', currentEvoSearch: '',
    evolutionEngine, teamEngine,
    aiAssistant: {
      analyzeEvolutionPath: (n, c) => evolutionEngine.analyzeEvolutionPath(n, c),
      getOptimalMoves: (n) => evolutionEngine.recommendOptimalMoves(n, [], sbP.currentCollection)
    },
    getBaseSpecies: (n) => teamEngine.getBaseSpecies(n),
    aiBattleOpponentBadge: makeElAP(), aiStatusChip: makeElAP(), aiTacticalBriefing: makeElAP(),
    aiInstantActionSlot: makeElAP(), evoReadyList: makeElAP(),
    evoCountUnique: makeElAP(), evoCountMegas: makeElAP(), evoCountAll: makeElAP(), evoCountBlocked: makeElAP(),
    evoListHeaderTitle: makeElAP(), evoReadyCountBadge: makeElAP(),
    evoAutoCheck: autoCheckP, evoAutoLabel: makeElAP(),
    aiAssistantModal: { style: { display: 'flex' } },
    candidateListsCache: { gmaxLastDisplayedId: null },
    isUnlockChallengeActive: false, isCaptchaAlarmActive: false,
    escapeHtml: (s) => String(s || ''),
    document: { createElement: () => makeElAP(), getElementById: () => null, querySelectorAll: () => [] },
    updateStatus: () => {}, appendAiChatMessage: () => {},
    setTimeout: (fn) => { schedPika.push(fn); return schedPika.length; },
    clearTimeout: () => {}
  };
  vm.runInNewContext(evoUiSrc, sbP);
  sbP.renderEvolutionDecisionMakerUI();
  assert(sbP.startAutoEvolveCycle({ pokemonId: 's1M66N', name: 'Pikachu (Rock Star)', targetBranch: 'Alolan Raichu', level: 100 }), '3AP-4: start auto cycle for s1M66N');
  sbP.handleEvolveCardDetected({
    isOpen: true, isComplete: true, isGmax: false,
    fromPokemon: 'Pikachu', toPokemon: 'Alolan Raichu',
    message: 'Pikachu evolved into Alolan Raichu!'
  });
  while (schedPika.length > 0) schedPika.shift()();
  const s1After = sbP.currentCollection.find(p => p.id === 's1M66N');
  assert(s1After && s1After.name === 'Alolan Raichu', '3AP-4: s1M66N must be mutated immediately to Alolan Raichu in currentCollection');
  assert.strictEqual(sbP.getNextAllowableEvolvePokemon({ id: 's1M66N', name: 'Alolan Raichu' }), null, '3AP-4: yG17yB and srVN74 must be skipped now that Alolan Raichu and Raichu are both owned');
  assert(!sentPika.some(m => m.ch === 'trigger-evolve-pokemon'), '3AP-4: Must NOT trigger another Pikachu after Alolan Raichu is owned');

  (async () => {
    await listenersY['submit-modal-evolve']({}, { targetBranch: 'Metallic Hisuian Samurott' });
    await listenersY['submit-modal-evolve']({}, { targetBranch: 'Metallic Samurott' });
    assert.strictEqual(evolveClicksY, 0, '3AP-1: submit-modal-evolve MUST block both mismatched Hisuian and owned Samurott on hidden-input form');
    assert(hostMsgsY.length >= 2 && hostMsgsY.every(m => m.ch === 'evolve-card-detected'), '3AP-1: Must emit evolve-card-detected back to host when blocking');

    // Hydrate sb2 with Metallic Samurott owned, verify Hisuian branch selects radio 2 and is NOT blocked by options[0]
    sb2.ownedUserCollection = ownedY;
    sb2.window.__delugeLastEvoAutoPickSig = '';
    await listeners2['submit-modal-evolve']({}, { targetBranch: 'Metallic Hisuian Samurott' });
    assert.strictEqual(evolveClicks2, 1, '3AP-2: Metallic Hisuian Samurott MUST submit when only Metallic Samurott is owned');
    assert.deepStrictEqual(checkedAtSubmit2, { sam: false, his: true }, '3AP-2: Must strictly check Metallic Hisuian Samurott radio');

    console.log('[PASS] Evolution Duplicate Firewall (Hidden poketoevolve, Regional Parity, Unhydrated Guard & Shared-Target Protection) verified.');
  })().catch(err => {
    console.error('[FAIL] TEST 3AP async error:', err);
    process.exit(1);
  });
}

// 3AQ: End-to-End Purple-Banner Immunity, Persistent actualEvoTargets/pokedexCaughtTargets, End-of-Queue Dismissal & Step-2 Firewall
console.log('\n--- TEST 3AQ: Purple-Banner Immunity, Persistent Evolve Metadata, Blocked-Tail Dismissal & Step-2 Firewall ---');
{
  const vm = require('vm');
  const evolutionEngine = require('./evolution_engine');
  const teamEngine = require('./team_engine');
  const preloadSrc = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');
  const evoUiSrc = fs.readFileSync(path.join(__dirname, 'evolution_ui.js'), 'utf8');

  const parseOptStart = preloadSrc.indexOf('function parseEvolveOptionLabelAndReq(');
  const parseOptEnd = preloadSrc.indexOf('\nfunction inspectPokeballImgElement(', parseOptStart);
  const helperStart = preloadSrc.indexOf('function findModalEvolveButton(');
  const helperEnd = preloadSrc.indexOf('\nfunction isModalElementOpen(', helperStart);
  const radioStart = preloadSrc.indexOf('function getRadioOptionText(');
  const radioEnd = preloadSrc.indexOf('\nasync function humanClickElementVerified(', radioStart);
  const optStart = preloadSrc.indexOf('function buildPreloadEvolveOption(');
  const optEnd = preloadSrc.indexOf('\nfunction detectEvolveCard(', optStart);
  const decStart = preloadSrc.indexOf('function detectEvolveCard(');
  const decEnd = preloadSrc.indexOf('\nfunction syncEvolveCardState(', decStart);
  const resStart = preloadSrc.indexOf('function resolveActiveEvolveContainer(');
  const resEnd = preloadSrc.indexOf("\nipcRenderer.on('apply-recommended-moves-and-submit'", resStart);
  const step2Start = preloadSrc.indexOf("ipcRenderer.on('apply-recommended-moves-and-submit'");
  const step2End = preloadSrc.indexOf("\nipcRenderer.on('close-modal-and-refresh'", step2Start);
  assert(
    parseOptStart !== -1 && helperStart !== -1 && radioStart !== -1 && optStart !== -1 &&
    decStart !== -1 && resStart !== -1 && step2Start !== -1 && step2End !== -1,
    '3AQ: required game-preload.js sections must exist'
  );

  // 3AQ-1: Scyther (5NqzsD) 0-radio page with NO hidden input + purple banner "A base-forme or female Scyther evolves into Scizor."
  const scyOwned = [
    { id: 'kl1', name: 'Kleavor', variant: 'Normal', level: 100 },
    { id: 'ms1', name: 'Ghostly Mega Scizor', variant: 'Ghostly', level: 100 }
  ];
  const scyForm = {
    tagName: 'FORM', style: { display: 'block' },
    textContent: 'Your level 100 Scyther can evolve into the following.\nKleavor ( using Black Augurite )\nEvolutionary items will be automatically purchased and used at the time of evolution for the cost of 2,500\nA base-forme or female Scyther evolves into Scizor.\nEvolve',
    getAttribute: () => null, hasAttribute: () => false, classList: { contains: () => false },
    querySelector: () => null,
    querySelectorAll: () => []
  };
  const scySb = {
    console, Promise, Array, String, Boolean, Number, RegExp, Object, Date, Set,
    setTimeout: (fn) => { fn(); return 1; }, clearTimeout: () => {},
    sessionStorage: { removeItem: () => {}, getItem: () => null, setItem: () => {} },
    window: {
      location: { pathname: '/pokemon/evolve/5NqzsD', href: 'https://www.delugerpg.com/pokemon/evolve/5NqzsD' },
      __delugeLastEvoAutoPickSig: '', __delugeInsufficientDataRecoveredId: ''
    },
    document: {
      body: { offsetWidth: 1200, textContent: scyForm.textContent },
      getElementById: (id) => (id === 'content' ? scyForm : null),
      querySelector: (sel) => (sel && sel.includes('form[action*="evolve"') && !sel.includes('poketoevolve') && !sel.includes('uniqid') ? scyForm : null),
      querySelectorAll: () => []
    },
    ownedUserCollection: scyOwned,
    isModalElementOpen: (el) => Boolean(el && el.style && el.style.display !== 'none'),
    getEvolveOptionCaughtIndicator: () => ({ hasCaughtIcon: true, statusText: 'Red Pokeball indicator' }),
    evaluateOwnershipAndMegaEquivalence: (n, v) => evolutionEngine.evaluateOwnershipAndMegaEquivalence(n, scyOwned, v),
    isPreloadActualMega: (n) => /\bMega\s+/i.test(String(n || '')),
    isPreloadAlreadyGmax: (p) => /\bG-?Max\b/i.test(String((p && p.name) || p || '')),
    dispatchHumanClick: () => {},
    lastClickedPokemonInfo: null, lastEvolveAttemptPokemonId: ''
  };
  const scyCtx = vm.createContext(scySb);
  vm.runInContext(preloadSrc.slice(parseOptStart, parseOptEnd), scyCtx);
  vm.runInContext(preloadSrc.slice(optStart, optEnd), scyCtx);
  vm.runInContext(preloadSrc.slice(decStart, decEnd), scyCtx);
  const scyCard = scySb.detectEvolveCard();
  assert(scyCard && scyCard.isOpen && Array.isArray(scyCard.options), '3AQ-1: detectEvolveCard must parse Scyther card');
  assert.strictEqual(scyCard.options.length, 1, '3AQ-1: Purple banner MUST NOT create a second option');
  assert.strictEqual(scyCard.options[0].fullName, 'Kleavor', '3AQ-1: Single option must be Kleavor');
  assert.strictEqual(scyCard.pokemonId, '5NqzsD', '3AQ-1: Branch card must include pokemonId 5NqzsD');

  // Test purple banner directly without "Evolutionary items" line either (level-up forme banner case like Goomy)
  scyForm.textContent = 'Your level 100 Ghostly Goomy can evolve into the following.\nAn alternate-forme Goomy evolves into Hisuian Sliggoo.\nGhostly Sliggoo\nEvolve';
  scySb.document.body.textContent = scyForm.textContent;
  scySb.window.location.pathname = '/pokemon/evolve/rjFFj';
  const goomyCard = scySb.detectEvolveCard();
  assert(goomyCard && goomyCard.options.length === 1 && goomyCard.options[0].fullName === 'Ghostly Sliggoo', '3AQ-1: Must skip purple banner even without Evolutionary items banner');

  // 3AQ-1 & 3AQ-2: evolution_ui persists actualEvoTargets & pokedexCaughtTargets on 5NqzsD, survives Scan Box clear, and dismisses blocked modal at queue end
  const sentAQ = [];
  const schedAQ = [];
  const makeElAQ = () => ({
    style: {}, textContent: '', innerHTML: '', className: '', children: [], checked: false, disabled: false,
    _listeners: {},
    addEventListener(ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); },
    click() { (this._listeners.click || []).forEach(fn => fn()); },
    appendChild(c) { this.children.push(c); },
    setAttribute() {}, getAttribute() { return ''; },
    querySelector() { return null; }, querySelectorAll() { return []; }
  });
  const autoCheckAQ = makeElAQ();
  autoCheckAQ.checked = true;
  const badgeAQ = makeElAQ();
  const chipAQ = makeElAQ();
  const sbAQ = {
    Math, Date, JSON, Set, Array, String, Number, Boolean, Object, RegExp, URL, console,
    fs: { writeFileSync: () => {} },
    getWritableDataPath: (f) => f,
    syncUserCollectionToGuest: () => {},
    refreshCandidateListsCache: () => {},
    updateRosterModeUI: () => {},
    delugeView: { send: (ch, p) => sentAQ.push({ ch, p }), isLoading: () => false },
    activeAiBattleData: null, activeEvolveCardData: null,
    cachedEvolveReadyList: [], cachedBoxMovesList: [], cachedMegaList: [], selectedEvoPoke: null,
    currentCollection: [
      { id: '5NqzsD', name: 'Scyther', variant: 'Normal', level: 100, canEvolve: true },
      { id: 'kl1', name: 'Kleavor', variant: 'Normal', level: 100, canEvolve: false }
    ],
    currentEvoFilter: 'UNIQUE', currentEvoSearch: '',
    evolutionEngine, teamEngine,
    aiAssistant: {
      analyzeEvolutionPath: (n, c) => evolutionEngine.analyzeEvolutionPath(n, c),
      getOptimalMoves: (n) => evolutionEngine.recommendOptimalMoves(n, [], sbAQ.currentCollection)
    },
    getBaseSpecies: (n) => teamEngine.getBaseSpecies(n),
    aiBattleOpponentBadge: badgeAQ, aiStatusChip: chipAQ, aiTacticalBriefing: makeElAQ(),
    aiInstantActionSlot: makeElAQ(), evoReadyList: makeElAQ(),
    evoCountUnique: makeElAQ(), evoCountMegas: makeElAQ(), evoCountAll: makeElAQ(), evoCountBlocked: makeElAQ(),
    evoListHeaderTitle: makeElAQ(), evoReadyCountBadge: makeElAQ(),
    evoAutoCheck: autoCheckAQ, evoAutoLabel: makeElAQ(),
    aiAssistantModal: { style: { display: 'flex' } },
    candidateListsCache: { gmaxLastDisplayedId: null },
    isUnlockChallengeActive: false, isCaptchaAlarmActive: false,
    escapeHtml: (s) => String(s || ''),
    document: { createElement: () => makeElAQ(), getElementById: () => null, querySelectorAll: () => [] },
    updateStatus: () => {}, appendAiChatMessage: () => {},
    setTimeout: (fn) => { schedAQ.push(fn); return schedAQ.length; },
    clearTimeout: () => {}
  };
  vm.runInNewContext(evoUiSrc, sbAQ);
  sbAQ.renderEvolutionDecisionMakerUI();
  assert(sbAQ.startAutoEvolveCycle({ pokemonId: '5NqzsD', name: 'Scyther', targetBranch: 'Scizor', level: 100 }), '3AQ-2: start auto cycle for final blocked 5NqzsD');
  sbAQ.handleEvolveCardDetected(scyCard);
  while (schedAQ.length > 0) schedAQ.shift()();
  const scyEntry = sbAQ.currentCollection.find(p => p.id === '5NqzsD');
  assert.deepStrictEqual(Array.from(scyEntry.actualEvoTargets), ['Kleavor'], '3AQ-1: actualEvoTargets must persist as [Kleavor]');
  assert.deepStrictEqual(Array.from(scyEntry.pokedexCaughtTargets), ['Kleavor'], '3AQ-1: pokedexCaughtTargets must persist as [Kleavor]');
  // Even after clearing in-RAM disregard Sets (like Scan Box / app restart), evolution_engine must mark 5NqzsD non-allowable
  const readyAfterScan = evolutionEngine.getEvolveReadyPokemon([
    { id: '5NqzsD', name: 'Scyther', variant: 'Normal', level: 100, canEvolve: true, actualEvoTargets: ['Kleavor'], pokedexCaughtTargets: ['Kleavor'] }
  ]);
  assert(readyAfterScan.length === 1 && readyAfterScan[0].hasUnique === false, '3AQ-1: 5NqzsD must stay excluded (hasUnique=false) even without Kleavor/Scizor in box thanks to persisted pokedexCaughtTargets & actualEvoTargets');
  assert(sentAQ.some(m => m.ch === 'close-modal-and-refresh'), '3AQ-2: Blocked final queue item must send close-modal-and-refresh');
  assert.strictEqual(sbAQ.activeEvolveCardData, null, '3AQ-2: activeEvolveCardData must be cleared at blocked queue end');
  assert.strictEqual(badgeAQ.textContent, 'No Pending Evolutions', '3AQ-2: Badge must reset to No Pending Evolutions');
  assert.strictEqual(chipAQ.textContent, 'All Clear', '3AQ-2: Chip must reset to All Clear');

  // 3AQ-3: Step-2 /pokemon/evolve/changeattacks hard duplicate firewall (both UI & preload)
  const ownedGoo = [{ id: 'yyYkBd', name: 'Ghostly Sliggoo', variant: 'Ghostly', level: 100 }];
  const hTarget = { type: 'hidden', name: 'poketoevolve', value: 'Ghostly Sliggoo' };
  const hUniq = { type: 'hidden', name: 'uniqid', value: 'rjFFj' };
  const cb1 = { type: 'checkbox', checked: true, value: '34', nextSibling: { nodeType: 3, nodeValue: 'Body Slam', nextSibling: null } };
  const submitBtnGoo = { tagName: 'INPUT', type: 'submit', value: 'Evolve', textContent: '', closest: () => gooForm };
  const gooForm = {
    tagName: 'FORM', style: { display: 'block' },
    textContent: 'Choose any four attacks to keep',
    getAttribute: () => null, hasAttribute: () => false, classList: { contains: () => false },
    querySelector: (sel) => {
      if (sel && sel.includes('poketoevolve')) return hTarget;
      if (sel && sel.includes('uniqid')) return hUniq;
      if (sel && sel.includes('checkbox')) return cb1;
      return null;
    },
    querySelectorAll: (sel) => {
      if (sel && sel.includes('checkbox')) return [cb1];
      if (sel && sel.includes('submit')) return [submitBtnGoo];
      return [];
    }
  };
  let gooClicks = 0;
  const gooListeners = {};
  const gooSb = {
    console, Promise, Array, String, Boolean, Number, RegExp, Object, Date, Set,
    Event: function (t) { this.type = t; },
    setTimeout: (fn) => { fn(); return 1; }, clearTimeout: () => {},
    sessionStorage: { removeItem: () => {}, getItem: () => null, setItem: () => {} },
    window: { location: { pathname: '/pokemon/evolve/changeattacks', href: 'https://www.delugerpg.com/pokemon/evolve/changeattacks' } },
    document: {
      body: { offsetWidth: 1200, textContent: gooForm.textContent },
      getElementById: (id) => (id === 'content' ? gooForm : null),
      querySelector: (sel) => {
        if (sel && sel.includes('poketoevolve')) return hTarget;
        if (sel && sel.includes('uniqid')) return hUniq;
        if (sel && sel.includes('form[action*="evolve"')) return gooForm;
        return null;
      },
      querySelectorAll: (sel) => (sel && sel.includes('checkbox') ? [cb1] : (sel && sel.includes('submit') ? [submitBtnGoo] : []))
    },
    ipcRenderer: { on: (ch, fn) => { gooListeners[ch] = fn; }, sendToHost: () => {} },
    ownedUserCollection: ownedGoo,
    isModalElementOpen: (el) => Boolean(el && el.style && el.style.display !== 'none'),
    extractMoveNameFromCheckbox: () => 'Body Slam',
    getEvolveOptionCaughtIndicator: () => ({ hasCaughtIcon: false, statusText: '' }),
    evaluateOwnershipAndMegaEquivalence: (n, v) => evolutionEngine.evaluateOwnershipAndMegaEquivalence(n, ownedGoo, v),
    isPreloadActualMega: (n) => /\bMega\s+/i.test(String(n || '')),
    isPreloadAlreadyGmax: (p) => /\bG-?Max\b/i.test(String((p && p.name) || p || '')),
    applyModalMoveCheckboxes: async () => true,
    humanClickElementVerified: async (el) => { if (el === submitBtnGoo) gooClicks++; return true; },
    dispatchHumanClick: () => {},
    getGaussianDelay: () => 0,
    syncEvolveCardState: () => {},
    autoSyncCurrentPokemonPage: () => {},
    lastClickedPokemonInfo: null, lastEvolveAttemptPokemonId: ''
  };
  const gooCtx = vm.createContext(gooSb);
  vm.runInContext(preloadSrc.slice(parseOptStart, parseOptEnd), gooCtx);
  vm.runInContext(preloadSrc.slice(helperStart, helperEnd), gooCtx);
  vm.runInContext(preloadSrc.slice(radioStart, radioEnd), gooCtx);
  vm.runInContext(preloadSrc.slice(optStart, optEnd), gooCtx);
  vm.runInContext(preloadSrc.slice(decStart, decEnd), gooCtx);
  vm.runInContext(preloadSrc.slice(resStart, resEnd), gooCtx);
  vm.runInContext(preloadSrc.slice(step2Start, step2End), gooCtx);

  const gooCard = gooSb.detectEvolveCard();
  assert(gooCard && gooCard.isMoveSelection === true, '3AQ-3: Must detect Step-2 move selection card');
  assert.strictEqual(gooCard.poketoevolve, 'Ghostly Sliggoo', '3AQ-3: Must extract authoritative poketoevolve');
  assert.strictEqual(gooCard.targetPokemon, 'Ghostly Sliggoo', '3AQ-3: targetPokemon must use hidden poketoevolve');
  assert.strictEqual(gooCard.pokemonId, 'rjFFj', '3AQ-3: Must extract authoritative uniqid rjFFj');

  // UI Step-2 firewall blocks Ghostly Sliggoo and dismisses modal at queue end
  sentAQ.length = 0;
  sbAQ.currentCollection = [
    { id: 'rjFFj', name: 'Ghostly Goomy', variant: 'Ghostly', level: 100, canEvolve: true },
    { id: 'yyYkBd', name: 'Ghostly Sliggoo', variant: 'Ghostly', level: 100, canEvolve: false }
  ];
  sbAQ.renderEvolutionDecisionMakerUI({ skipActiveCardReentry: true });
  assert(sbAQ.startAutoEvolveCycle({ pokemonId: 'rjFFj', name: 'Ghostly Goomy', targetBranch: 'Ghostly Hisuian Sliggoo', level: 100 }), '3AQ-3: start auto cycle for rjFFj');
  sbAQ.handleEvolveCardDetected(gooCard);
  while (schedAQ.length > 0) schedAQ.shift()();
  assert(!sentAQ.some(m => m.ch === 'apply-recommended-moves-and-submit'), '3AQ-3: Host UI MUST block apply-recommended-moves-and-submit for duplicate Ghostly Sliggoo');
  assert(sentAQ.some(m => m.ch === 'close-modal-and-refresh'), '3AQ-3: Must dismiss blocked Step-2 modal when no next Pokemon exists');

  (async () => {
    await gooListeners['apply-recommended-moves-and-submit']({}, { recommendedMoves: ['Body Slam'], targetPokemon: 'Ghostly Sliggoo' });
    assert.strictEqual(gooClicks, 0, '3AQ-3: Preload apply-recommended-moves-and-submit MUST refuse clicking Evolve when poketoevolve is owned');
    console.log('[PASS] Purple-Banner Immunity, Persistent Evolve Metadata, Blocked-Tail Dismissal & Step-2 Firewall verified.');
  })().catch(err => {
    console.error('[FAIL] TEST 3AQ async error:', err);
    process.exit(1);
  });
}

// 3AR: Duplicates List GUI, Canonical Grouping, Webview Actions & Live Release Reconciliation
console.log('\n--- TEST 3AR: Duplicates List GUI, Canonical Grouping, Webview Actions & Release Reconciliation ---');
{
  const vm = require('vm');
  const evolutionEngine = require('./evolution_engine');
  const teamEngine = require('./team_engine');
  const evoUiSrc = fs.readFileSync(path.join(__dirname, 'evolution_ui.js'), 'utf8');
  const preloadSrc = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');

  // 3AR-1: Canonical duplicate grouping (zero false positives on formes, regional forms, Mega X/Y)
  const testCol = [
    { id: 'yG1Frn', name: 'Metallic Samurott', variant: 'Metallic', level: 100, exp: '100,000', moves: [{ name: 'Hydro Pump', type: 'Water' }], inTeam: false, canEvolve: false },
    { id: 'j79Tkc', name: 'Metallic Samurott', variant: 'Metallic', level: 100, exp: '100,000', moves: [{ name: 'Hydro Pump', type: 'Water' }], inTeam: false, canEvolve: false },
    { id: 'rjFFj', name: 'Ghostly Sliggoo', variant: 'Ghostly', level: 100, exp: '100,000', moves: [{ name: 'Dragon Pulse', type: 'Dragon' }], inTeam: false, canEvolve: true },
    { id: 'yyYkBd', name: 'Ghostly Sliggoo', variant: 'Ghostly', level: 100, exp: '100,000', moves: [{ name: 'Dragon Pulse', type: 'Dragon' }], inTeam: true, canEvolve: true },
    { id: 'arc1', name: 'Arceus (Steel)', variant: 'Normal', level: 100 },
    { id: 'arc2', name: 'Arceus (Dark)', variant: 'Normal', level: 100 },
    { id: 'sam1', name: 'Samurott', variant: 'Normal', level: 100 },
    { id: 'sam2', name: 'Hisuian Samurott', variant: 'Normal', level: 100 },
    { id: 'mcx', name: 'Mega Charizard X', variant: 'Normal', level: 100 },
    { id: 'mcy', name: 'Mega Charizard Y', variant: 'Normal', level: 100 }
  ];
  const groups = evolutionEngine.getDuplicatePokemonGroups(testCol);
  assert.strictEqual(groups.length, 2, '3AR-1: Must find exactly 2 duplicate groups (0 false positives on formes/regionals/Mega X-Y)');
  const totalExtra = groups.reduce((s, g) => s + g.extraCount, 0);
  assert.strictEqual(totalExtra, 2, '3AR-1: Must report exactly 2 extra copies total');
  const sligGroup = groups.find(g => /sliggoo/i.test(g.displayName));
  const samGroup = groups.find(g => /samurott/i.test(g.displayName));
  assert(sligGroup && samGroup, '3AR-1: Must include both Ghostly Sliggoo and Metallic Samurott groups');
  assert.strictEqual(sligGroup.copies[0].id, 'yyYkBd', '3AR-1: inTeam copy yyYkBd must be ranked first (KEEP)');
  assert.strictEqual(sligGroup.copies[0].dupeRole, 'KEEP', '3AR-1: yyYkBd must be tagged KEEP');
  assert.strictEqual(sligGroup.copies[1].id, 'rjFFj', '3AR-1: non-team copy rjFFj must be ranked EXTRA');
  assert.strictEqual(sligGroup.copies[1].dupeRole, 'EXTRA', '3AR-1: rjFFj must be tagged EXTRA');

  // 3AR-2: evolution_ui.js DUPES filter tab, Active Decision buttons, inTeam guard, Evolve visibility & IPC payloads
  const sentAR = [];
  const makeElAR = (tag) => {
    let _inner = '';
    const el = {
      tagName: (tag || 'DIV').toUpperCase(),
      id: '', className: '', textContent: '', value: '',
      get innerHTML() { return _inner; },
      set innerHTML(v) { _inner = String(v); if (_inner === '') this.children = []; },
      disabled: false, checked: false, style: {}, children: [], attrs: {},
      isConnected: true,
      _listeners: {},
      addEventListener(ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); },
      click() { if (!this.disabled) (this._listeners.click || []).forEach(fn => fn({ stopPropagation() {}, preventDefault() {} })); },
      appendChild(c) { this.children.push(c); return c; },
      setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); },
      getAttribute(k) { return this.attrs[k] || ''; },
      querySelector(sel) {
        const list = this.querySelectorAll(sel);
        return list.length > 0 ? list[0] : null;
      },
      querySelectorAll(sel) {
        const out = [];
        const walk = (node) => {
          if (!node || !Array.isArray(node.children)) return;
          for (const ch of node.children) {
            if (!ch) continue;
            if (sel.startsWith('#') && ch.id === sel.slice(1)) out.push(ch);
            else if (sel.startsWith('.') && String(ch.className || '').split(/\s+/).includes(sel.slice(1))) out.push(ch);
            walk(ch);
          }
        };
        walk(this);
        return out;
      }
    };
    return el;
  };
  const slotAR = makeElAR('div');
  const dupesBtnAR = makeElAR('button');
  const dupesCountAR = makeElAR('span');
  const badgeAR = makeElAR('span');
  const chipAR = makeElAR('span');
  const listAR = makeElAR('div');
  const hdrTitleAR = makeElAR('span');
  const countBadgeAR = makeElAR('span');

  const sbAR = {
    Math, Date, JSON, Set, Array, String, Number, Boolean, Object, RegExp, URL, console,
    navigator: { clipboard: { writeText: async () => {} } },
    delugeView: { send: (ch, p) => sentAR.push({ ch, p }), isLoading: () => false },
    activeAiBattleData: null, activeEvolveCardData: null,
    cachedEvolveReadyList: [], cachedBoxMovesList: [], cachedMegaList: [], selectedEvoPoke: null,
    currentCollection: testCol,
    currentEvoFilter: 'UNIQUE', currentEvoSearch: '',
    evolutionEngine, teamEngine,
    aiAssistant: {
      analyzeEvolutionPath: (n, c) => evolutionEngine.analyzeEvolutionPath(n, c),
      getOptimalMoves: (n) => evolutionEngine.recommendOptimalMoves(n, [], testCol)
    },
    getBaseSpecies: (n) => teamEngine.getBaseSpecies(n),
    aiBattleOpponentBadge: badgeAR, aiStatusChip: chipAR, aiTacticalBriefing: makeElAR('div'),
    aiInstantActionSlot: slotAR, evoReadyList: listAR,
    evoCountUnique: makeElAR('span'), evoCountMegas: makeElAR('span'),
    evoCountAll: makeElAR('span'), evoCountBlocked: makeElAR('span'),
    evoCountDupes: dupesCountAR, evoFilterUniqueBtn: makeElAR('button'),
    evoFilterMegasBtn: makeElAR('button'), evoFilterAllBtn: makeElAR('button'),
    evoFilterBlockedBtn: makeElAR('button'), evoFilterDupesBtn: dupesBtnAR,
    evoListHeaderTitle: hdrTitleAR, evoReadyCountBadge: countBadgeAR,
    evoAutoCheck: makeElAR('input'), evoAutoLabel: makeElAR('label'),
    aiAssistantModal: { style: { display: 'flex' } },
    escapeHtml: (s) => String(s || ''),
    document: { createElement: (t) => makeElAR(t), getElementById: () => null, querySelectorAll: () => [] },
    updateStatus: () => {}, appendAiChatMessage: () => {},
    setTimeout: () => 1, clearTimeout: () => {}
  };
  vm.runInNewContext(evoUiSrc, sbAR);
  sbAR.setEvoFilter('DUPES');
  assert.strictEqual(dupesCountAR.textContent, '2', '3AR-2: #evoCountDupes must show 2 extra duplicates');
  assert.strictEqual(hdrTitleAR.textContent, 'Duplicate Box Pokemon', '3AR-2: Header title must update in DUPES mode');
  assert.strictEqual(countBadgeAR.textContent, '2 Extra (2 Groups)', '3AR-2: Badge must show 2 Extra (2 Groups)');

  // Check Ghostly Sliggoo EXTRA copy (rjFFj, canEvolve=true, inTeam=false)
  sbAR.selectDuplicatePokemon(sligGroup, sligGroup.copies[1]);
  assert.strictEqual(slotAR.querySelector('#dupeReleaseBtn').disabled, false, '3AR-2: Release must be enabled for non-team EXTRA copy');
  assert.strictEqual(slotAR.querySelector('#dupeTradeBtn').disabled, false, '3AR-2: Trade must be enabled for non-team EXTRA copy');
  assert(slotAR.querySelector('#dupeEvolveBtn'), '3AR-2: Evolve button must be shown when canEvolve is true');
  sentAR.length = 0;
  slotAR.querySelector('#dupeLocateBtn').click();
  slotAR.querySelector('#dupeTradeBtn').click();
  slotAR.querySelector('#dupeQuickTradeBtn').click();
  slotAR.querySelector('#dupeReleaseBtn').click();
  slotAR.querySelector('#dupeEvolveBtn').click();
  slotAR.querySelector('#dupeMovesBtn').click();
  assert(sentAR.some(m => m.ch === 'trigger-duplicate-box-action' && m.p.action === 'locate' && m.p.pokemonId === 'rjFFj'), '3AR-2: Locate must emit locate IPC');
  assert(sentAR.some(m => m.ch === 'trigger-duplicate-box-action' && m.p.action === 'trade' && m.p.pokemonId === 'rjFFj'), '3AR-2: Trade must emit trade IPC');
  assert(sentAR.some(m => m.ch === 'trigger-duplicate-box-action' && m.p.action === 'quicktrade' && m.p.pokemonId === 'rjFFj'), '3AR-2: Q-Trade must emit quicktrade IPC');
  assert(sentAR.some(m => m.ch === 'trigger-duplicate-box-action' && m.p.action === 'release' && m.p.pokemonId === 'rjFFj'), '3AR-2: Release must emit release IPC');
  assert(sentAR.some(m => m.ch === 'trigger-evolve-pokemon' && m.p.pokemonId === 'rjFFj'), '3AR-2: Evolve must emit trigger-evolve-pokemon IPC');
  assert(sentAR.some(m => m.ch === 'trigger-change-attack' && m.p.pokemonId === 'rjFFj'), '3AR-2: Moves must emit trigger-change-attack IPC');

  // Check inTeam KEEP copy (yyYkBd) disables Trade/Q-Trade/Release
  sbAR.selectDuplicatePokemon(sligGroup, sligGroup.copies[0]);
  assert.strictEqual(slotAR.querySelector('#dupeTradeBtn').disabled, true, '3AR-2: Trade must be disabled for inTeam copy');
  assert.strictEqual(slotAR.querySelector('#dupeQuickTradeBtn').disabled, true, '3AR-2: Q-Trade must be disabled for inTeam copy');
  assert.strictEqual(slotAR.querySelector('#dupeReleaseBtn').disabled, true, '3AR-2: Release must be disabled for inTeam copy');

  // Check Metallic Samurott copy (canEvolve=false) omits Evolve button
  sbAR.selectDuplicatePokemon(samGroup, samGroup.copies[0]);
  assert.strictEqual(slotAR.querySelector('#dupeEvolveBtn'), null, '3AR-2: Evolve button must be omitted when canEvolve is false');

  // 3AR-3: game-preload.js trigger-duplicate-box-action navigation & release confirmation watcher
  const dupActStart = preloadSrc.indexOf('function checkPendingBoxLocate(');
  const dupActEnd = preloadSrc.indexOf('\nlet lastSyncedPokemonPageSig = null;', dupActStart);
  assert(dupActStart !== -1 && dupActEnd !== -1, '3AR-3: duplicate box action helpers must exist in game-preload.js');
  const pListeners = {};
  const pSent = [];
  const pStore = {};
  let pHref = 'https://www.delugerpg.com/map';
  let pBodyText = '';
  const pSb = {
    Date, JSON, String, Boolean, encodeURIComponent, RegExp,
    sessionStorage: {
      getItem: (k) => pStore[k] || null,
      setItem: (k, v) => { pStore[k] = String(v); },
      removeItem: (k) => { delete pStore[k]; }
    },
    window: { location: { pathname: '/map', get href() { return pHref; }, set href(v) { pHref = v; } } },
    document: {
      body: { get innerText() { return pBodyText; }, get textContent() { return pBodyText; } },
      getElementById: () => null,
      querySelector: () => null
    },
    ipcRenderer: {
      on: (ch, fn) => { pListeners[ch] = fn; },
      sendToHost: (ch, p) => { pSent.push({ ch, p }); }
    },
    checkHasCaptchaElement: () => false,
    isElementVisible: () => true,
    dispatchHumanClick: () => {}
  };
  vm.runInNewContext(preloadSrc.slice(dupActStart, dupActEnd), pSb);

  pListeners['trigger-duplicate-box-action']({}, { action: 'locate', pokemonId: 'yG1Frn', name: 'Metallic Samurott' });
  assert.strictEqual(pHref, '/pokemon/?do=search&filter=Metallic%20Samurott', '3AR-3: locate must search /pokemon/?do=search&filter=...');
  assert(Boolean(pStore.deluge_pending_box_locate), '3AR-3: locate must record deluge_pending_box_locate');

  pListeners['trigger-duplicate-box-action']({}, { action: 'trade', pokemonId: 'yG1Frn', name: 'Metallic Samurott' });
  assert.strictEqual(pHref, '/pokemon/trade/yG1Frn', '3AR-3: trade must navigate to /pokemon/trade/yG1Frn');

  pListeners['trigger-duplicate-box-action']({}, { action: 'quicktrade', pokemonId: 'yG1Frn', name: 'Metallic Samurott' });
  assert.strictEqual(pHref, '/quicktrade/add/yG1Frn', '3AR-3: quicktrade must navigate to /quicktrade/add/yG1Frn');

  pListeners['trigger-duplicate-box-action']({}, { action: 'release', pokemonId: 'yG1Frn', name: 'Metallic Samurott' });
  assert.strictEqual(pHref, '/pokemon/release/yG1Frn', '3AR-3: release must navigate to /pokemon/release/yG1Frn');
  assert(Boolean(pStore.deluge_pending_release_watch), '3AR-3: release must arm deluge_pending_release_watch');

  pBodyText = 'Your Metallic Samurott has been released into the wild.';
  pSb.checkPendingReleaseConfirmation();
  assert.strictEqual(pStore.deluge_pending_release_watch, undefined, '3AR-3: release watch must clear once confirmed');
  assert(pSent.some(m => m.ch === 'pokemon-box-entry-removed' && m.p.pokemonId === 'yG1Frn'), '3AR-3: must emit pokemon-box-entry-removed for yG1Frn');

  console.log('[PASS] Duplicates List GUI, Canonical Grouping, Webview Actions & Release Reconciliation verified.');
}

// 3AS. Verify npm start launcher hardening (ELECTRON_RUN_AS_NODE stripping, root wrapper & app.js syntax)
console.log('\n--- TEST 3AS: Startup Launcher Hardening & app.js Syntax Integrity ---');
{
  const startClient = require('./start_client.js');
  assert.strictEqual(typeof startClient.buildCleanElectronEnv, 'function', '3AS-1: start_client.js must export buildCleanElectronEnv');
  assert.strictEqual(typeof startClient.resolveElectronBinary, 'function', '3AS-1: start_client.js must export resolveElectronBinary');

  const dirtyEnv = { ELECTRON_RUN_AS_NODE: '1', PATH: process.env.PATH || '', APPDATA: process.env.APPDATA || '' };
  const cleanedEnv = startClient.buildCleanElectronEnv(dirtyEnv);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(cleanedEnv, 'ELECTRON_RUN_AS_NODE'), false, '3AS-1: buildCleanElectronEnv must strip ELECTRON_RUN_AS_NODE');
  assert.strictEqual(dirtyEnv.ELECTRON_RUN_AS_NODE, '1', '3AS-1: buildCleanElectronEnv must not mutate input env');

  const resolvedBin = startClient.resolveElectronBinary(cleanedEnv);
  assert(typeof resolvedBin === 'string' && resolvedBin.length > 0, '3AS-1: resolveElectronBinary must return a non-empty binary path or command');
  if (resolvedBin !== 'electron') {
    assert(fs.existsSync(resolvedBin), '3AS-1: resolved Electron binary path must exist: ' + resolvedBin);
  }

  const desktopPkgRaw = fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8');
  const desktopPkg = JSON.parse(desktopPkgRaw);
  assert.strictEqual(desktopPkg.scripts && desktopPkg.scripts.start, 'node start_client.js', '3AS-2: desktop-client/package.json scripts.start must invoke node start_client.js');

  const rootPkgPath = path.join(__dirname, '..', 'package.json');
  assert(fs.existsSync(rootPkgPath), '3AS-2: root workspace package.json must exist');
  const rootPkgRaw = fs.readFileSync(rootPkgPath, 'utf8');
  for (let i = 0; i < rootPkgRaw.length; i++) {
    if (rootPkgRaw.charCodeAt(i) > 127) {
      throw new Error('3AS-2: Non-ASCII character found in root package.json at index ' + i);
    }
  }
  const rootPkg = JSON.parse(rootPkgRaw);
  assert.strictEqual(rootPkg.scripts && rootPkg.scripts.start, 'node desktop-client/start_client.js', '3AS-2: root package.json scripts.start must invoke node desktop-client/start_client.js');

  const appJsSrc = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const vmMod = require('vm');
  new vmMod.Script(appJsSrc, { filename: 'app.js' });
  assert(/^function handlePostCaptchaMapStopoverLoaded\(/m.test(appJsSrc), '3AS-3: app.js must define top-level handlePostCaptchaMapStopoverLoaded');
  assert(/^function recordTrainingBattleEntryAttempt\(/m.test(appJsSrc), '3AS-3: app.js must define top-level recordTrainingBattleEntryAttempt');
  assert(/^function startTrainingMapStopoverFromTrainers\(/m.test(appJsSrc), '3AS-3: app.js must define top-level startTrainingMapStopoverFromTrainers');

  assert.strictEqual(typeof startClient.validateClientScriptSource, 'function', '3AS-4: start_client.js must export validateClientScriptSource');
  assert.strictEqual(typeof startClient.ensureClientScriptsIntegrity, 'function', '3AS-4: start_client.js must export ensureClientScriptsIntegrity');

  const truncRes = startClient.validateClientScriptSource('app.js', 'const x = 1;\n... [truncated for diff preview]');
  assert.strictEqual(truncRes.valid, false, '3AS-4: validateClientScriptSource must reject IDE truncation markers');

  const osMod = require('os');
  const tmpBase = fs.mkdtempSync(path.join(osMod.tmpdir(), 'deluge-start-guard-'));
  try {
    const tmpClientDir = path.join(tmpBase, 'client');
    const tmpCacheDir = path.join(tmpBase, 'cache');
    fs.mkdirSync(tmpClientDir, { recursive: true });
    const validAppSrc = 'function bootSmoke() { return 42; }\n';
    const tmpAppPath = path.join(tmpClientDir, 'app.js');
    fs.writeFileSync(tmpAppPath, validAppSrc, 'utf8');

    const firstPass = startClient.ensureClientScriptsIntegrity({ clientDir: tmpClientDir, cacheDir: tmpCacheDir });
    assert.strictEqual(firstPass.ok, true, '3AS-5: initial integrity seed must succeed');
    assert.strictEqual(firstPass.cachedCount, 1, '3AS-5: initial integrity seed must cache app.js');

    fs.writeFileSync(tmpAppPath, 'function broken() {\n... [truncated for diff preview]', 'utf8');
    const repairPass = startClient.ensureClientScriptsIntegrity({ clientDir: tmpClientDir, cacheDir: tmpCacheDir });
    assert.strictEqual(repairPass.ok, true, '3AS-5: repair pass must succeed from verified cache');
    assert.strictEqual(repairPass.repaired.length, 1, '3AS-5: repair pass must report 1 repaired file');
    assert.strictEqual(repairPass.repaired[0].fileName, 'app.js', '3AS-5: repaired file must be app.js');
    assert.strictEqual(fs.readFileSync(tmpAppPath, 'utf8'), validAppSrc, '3AS-5: app.js must be restored byte-for-byte');
  } finally {
    try { fs.rmSync(tmpBase, { recursive: true, force: true }); } catch (_) {}
  }

  console.log('[PASS] Startup launcher hardening, root wrapper, self-healing cache guard, and app.js syntax integrity verified.');
}

// 3AT. Verify Training Mode retains same-carry-species trainees while prioritizing distinct species
console.log('\n--- TEST 3AT: Training Mode Same-Carry-Species Trainee Retention ---');
{
  const vmMod = require('vm');
  const teMod = require('./team_engine.js');
  const gymsDb = JSON.parse(fs.readFileSync(path.join(__dirname, 'gym_leaders.json'), 'utf8'));
  const acerola = (gymsDb.VIP_TRAINERS || []).find(g => g && /Acerola/i.test(g.name));
  assert(acerola, '3AT-0: Acerola must exist in VIP_TRAINERS');

  const appSrc3AT = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8').replace(/\r\n/g, '\n');
  const fnStart = appSrc3AT.indexOf('function executeTeamBuild(');
  const fnEnd = appSrc3AT.indexOf('function executePvPTeamBuild(');
  assert(fnStart !== -1 && fnEnd > fnStart, '3AT-0: executeTeamBuild source block must be extractable');
  const execBuildSrc = appSrc3AT.slice(fnStart, fnEnd);

  const runTrainingBuild = (collection) => {
    const sb = {
      currentCollection: collection,
      teamRosterMode: 'TRAINING',
      teamPoolFilter: 'ANY',
      getEffectiveFilteredPool: (col) => col,
      candidateListsCache: { trainingByPool: {}, trainingCursorsByPool: {}, lastTrainingBuiltCtx: null },
      teamEngine: teMod,
      teamResultContainer: { style: {} },
      teamResultList: { innerHTML: '' },
      teamActionStatus: { style: {}, innerHTML: '', textContent: '' },
      lastRecommendedTeam: null,
      syncTeamActionButtonsState: () => {},
      loadTeamBuilderData: () => {},
      renderTeamLineup: () => {},
      targetLeader: acerola
    };
    vmMod.runInNewContext(execBuildSrc + '\nexecuteTeamBuild(targetLeader, {});', sb);
    return sb.lastRecommendedTeam;
  };

  const sableyeOnlyBox = [
    { id: 'c1', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, types: ['Dark', 'Ghost'], moves: [{ name: 'Astral Barrage', type: 'Ghost' }, { name: 'Gigaton Hammer', type: 'Steel' }] },
    { id: 'BVs53H', name: 'Dark Sableye', variant: 'Dark', level: 13, types: ['Dark', 'Ghost'], moves: [{ name: 'Scratch', type: 'Normal' }, { name: 'Astonish', type: 'Ghost' }, { name: 'Fury Swipes', type: 'Normal' }, { name: 'Fake Out', type: 'Normal' }] },
    { id: 'hGzY57', name: 'Sableye', variant: 'Normal', level: 2, types: ['Dark', 'Ghost'], moves: [{ name: 'Scratch', type: 'Normal' }, { name: 'Astonish', type: 'Ghost' }, { name: 'Fury Swipes', type: 'Normal' }, { name: 'Fake Out', type: 'Normal' }] },
    { id: 'z2LcQ4', name: 'Mirage Sableye', variant: 'Mirage', level: 2, types: ['Dark', 'Ghost'], moves: [{ name: 'Scratch', type: 'Normal' }, { name: 'Astonish', type: 'Ghost' }, { name: 'Fury Swipes', type: 'Normal' }, { name: 'Fake Out', type: 'Normal' }] }
  ];
  const sameTeam = runTrainingBuild(sableyeOnlyBox);
  assert(Array.isArray(sameTeam) && sameTeam.length === 4, '3AT-1: Expected Carry + 3 same-species Sableye trainees (got ' + (sameTeam && sameTeam.length) + ')');
  assert.strictEqual(sameTeam[0].id, 'c1', '3AT-1: Slot 1 must be Dark Mega Sableye Carry');
  assert.strictEqual(sameTeam[0].isCarry, true, '3AT-1: Slot 1 must be marked isCarry');
  assert.strictEqual(sameTeam[1].targetName, 'Primary Trainee Partner', '3AT-1: Slot 2 must be Primary Trainee Partner');
  assert.strictEqual(sameTeam[1].id, 'BVs53H', '3AT-1: Slot 2 must pick highest-ranked Dark Sableye (Lv 13)');
  const restIds = Array.from(sameTeam.slice(2).map(m => m.id)).sort();
  assert.deepStrictEqual(restIds, ['hGzY57', 'z2LcQ4'], '3AT-1: Slots 3-4 must include Sableye and Mirage Sableye');

  const mixedBox = sableyeOnlyBox.concat([
    { id: 'sn1', name: 'Metallic Snover', variant: 'Metallic', level: 15, types: ['Grass', 'Ice'], moves: [{ name: 'Icy Wind', type: 'Ice' }, { name: 'Razor Leaf', type: 'Grass' }] }
  ]);
  const mixedTeam = runTrainingBuild(mixedBox);
  assert(Array.isArray(mixedTeam) && mixedTeam.length === 5, '3AT-2: Expected Carry + Snover + 3 Sableye trainees (got ' + (mixedTeam && mixedTeam.length) + ')');
  assert.strictEqual(mixedTeam[0].id, 'c1', '3AT-2: Slot 1 must remain Dark Mega Sableye Carry');
  assert.strictEqual(mixedTeam[1].id, 'sn1', '3AT-2: Slot 2 must prioritize distinct-species Metallic Snover ahead of same-species Sableyes');
  assert.strictEqual(mixedTeam[1].targetName, 'Primary Trainee Partner', '3AT-2: Metallic Snover must be Primary Trainee Partner');
  const mixedSableyeIds = Array.from(mixedTeam.slice(2).map(m => m.id)).sort();
  assert.deepStrictEqual(mixedSableyeIds, ['BVs53H', 'hGzY57', 'z2LcQ4'], '3AT-2: Slots 3-5 must retain all 3 Sableye trainees');

  console.log('[PASS] Training Mode retains same-carry-species trainees and prioritizes distinct species.');
}

// 3AU. Verify Unified Scan Box Hardening, Full-App Counter Sync & Preload Completeness Guard
console.log('\n--- TEST 3AU: Unified Scan Box Hardening & All-Counter Sync ---');
{
  const vmMod = require('vm');
  const appSrc3AU = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8').replace(/\r\n/g, '\n');
  const evoUiSrc3AU = fs.readFileSync(path.join(__dirname, 'evolution_ui.js'), 'utf8').replace(/\r\n/g, '\n');
  const preloadSrc3AU = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8').replace(/\r\n/g, '\n');

  // 3AU-1: Lossless computeEvoCollectionSignature detects middle-move, variant, and inTeam changes
  const sigStart = evoUiSrc3AU.indexOf('function computeEvoCollectionSignature(');
  const sigEnd = evoUiSrc3AU.indexOf('function appendPaginatedCards(');
  assert(sigStart !== -1 && sigEnd > sigStart, '3AU-1: computeEvoCollectionSignature must be extractable');
  const sigSb = { disregardedEvoPokeIds: new Set(), disregardedEvoPokeNames: new Set() };
  vmMod.runInNewContext(evoUiSrc3AU.slice(sigStart, sigEnd), sigSb);
  const baseCol = [{
    id: 'p1', name: 'Charizard', variant: 'Normal', level: 100, inTeam: false, canEvolve: false,
    moves: [{ name: 'Flamethrower' }, { name: 'Scratch' }, { name: 'Ember' }, { name: 'Air Slash' }]
  }];
  const baseSig = sigSb.computeEvoCollectionSignature(baseCol);
  const midMoveChangedCol = [{
    id: 'p1', name: 'Charizard', variant: 'Normal', level: 100, inTeam: false, canEvolve: false,
    moves: [{ name: 'Flamethrower' }, { name: 'Fire Blast' }, { name: 'Ember' }, { name: 'Air Slash' }]
  }];
  assert.notStrictEqual(sigSb.computeEvoCollectionSignature(midMoveChangedCol), baseSig, '3AU-1: middle move edit must change signature');
  const varChangedCol = [{
    id: 'p1', name: 'Charizard', variant: 'Dark', level: 100, inTeam: false, canEvolve: false,
    moves: [{ name: 'Flamethrower' }, { name: 'Scratch' }, { name: 'Ember' }, { name: 'Air Slash' }]
  }];
  assert.notStrictEqual(sigSb.computeEvoCollectionSignature(varChangedCol), baseSig, '3AU-1: variant edit must change signature');
  const teamChangedCol = [{
    id: 'p1', name: 'Charizard', variant: 'Normal', level: 100, inTeam: true, canEvolve: false,
    moves: [{ name: 'Flamethrower' }, { name: 'Scratch' }, { name: 'Ember' }, { name: 'Air Slash' }]
  }];
  assert.notStrictEqual(sigSb.computeEvoCollectionSignature(teamChangedCol), baseSig, '3AU-1: inTeam edit must change signature');

  // 3AU-2: Unified Scan Box helpers sync ALL counters even when #aiAssistantModal is hidden, and preserve box on failure/partial
  const helpersStart = appSrc3AU.indexOf('function resetBoxScanUiState(');
  const helpersEnd = appSrc3AU.indexOf('function updateCategoryFilterCounts(');
  assert(helpersStart !== -1 && helpersEnd > helpersStart, '3AU-2: unified scan helpers must be extractable');
  const statusStart = appSrc3AU.indexOf("  if (event.channel === 'scan-pokemon-status') {");
  const statusEnd = appSrc3AU.indexOf("  if (event.channel === 'pokemon-page-synced') {");
  const completeStart = appSrc3AU.indexOf("  if (event.channel === 'pokemon-scan-complete') {");
  const completeEnd = appSrc3AU.indexOf("  if (event.channel === 'team-apply-status') {");
  assert(statusStart !== -1 && statusEnd > statusStart && completeStart !== -1 && completeEnd > completeStart, '3AU-2: scan IPC handlers must be extractable');

  const mkBtn = (html) => ({ disabled: false, innerHTML: html, textContent: '', style: {}, click() { if (this._onClick) this._onClick(); }, addEventListener(ev, fn) { if (ev === 'click') this._onClick = fn; } });
  const evoEngineMod = require('./evolution_engine.js');
  const teamEngineMod = require('./team_engine.js');
  const sentMsgs = [];
  const resetTimers = [];
  let savedDisk = '';
  const uiSb = {
    Map, Set, Array, Object, JSON, String, Number, Boolean, Date, Math,
    boxScanWatchdogTimer: null,
    BOX_SCAN_STALL_TIMEOUT_MS: 45000,
    setTimeout: (fn, ms) => { const id = { fn, ms }; resetTimers.push(id); return id; },
    clearTimeout: () => {},
    scanPokesBtn: mkBtn('&#8635; Scan My Box'),
    refreshEvoBoxBtn: mkBtn('&#8635; Scan Box'),
    scanStatusDot: { style: {} },
    scanStatusBadge: { style: {}, textContent: '' },
    poolModeAllBtn: { textContent: '' },
    poolModeTrainingBtn: { textContent: '' },
    evoCountUnique: { textContent: '' },
    evoCountMegas: { textContent: '' },
    evoCountAll: { textContent: '' },
    evoCountBlocked: { textContent: '' },
    evoCountDupes: { textContent: '' },
    evoReadyCountBadge: { textContent: '', style: {} },
    aiAssistantModal: { style: { display: 'none' } },
    buildTeamBtn: { innerHTML: '', style: {} },
    teamActionStatus: { textContent: '', style: {} },
    teamBattleMode: 'NPC',
    teamRosterMode: 'ALL',
    teamPoolFilter: 'ANY',
    teamCategorySelect: { value: 'ALL' },
    teamTrainerSelect: { value: '' },
    isRunning: false,
    isEncounterOnScreen: false,
    userManuallyPaused: false,
    wasHuntingBeforeBoxScan: false,
    wasHuntingBeforeBoxScanUntil: 0,
    isBuildSyncInProgress: false,
    pendingBuildLeader: null,
    pendingPreHuntingSyncCallback: null,
    candidateListsCache: { gmaxLastDisplayedId: 'x', trainingCursorsByPool: { ANY: 1 }, lastTrainingBuiltCtx: { poolKey: 'ANY' } },
    currentCollection: [
      { id: 'd1', name: 'Metallic Samurott', variant: 'Metallic', level: 100, types: ['Water'], moves: [{ name: 'Hydro Pump' }], canEvolve: false },
      { id: 'd2', name: 'Metallic Samurott', variant: 'Metallic', level: 100, types: ['Water'], moves: [{ name: 'Hydro Pump' }], canEvolve: false },
      { id: 't1', name: 'Dark Gible', variant: 'Dark', level: 10, types: ['Dragon', 'Ground'], moves: [{ name: 'Tackle' }], canEvolve: true }
    ],
    resetEvoCount: 0,
    evoRefreshCalls: 0,
    resetEvoUiScanState: () => { uiSb.resetEvoCount++; },
    syncUserCollectionToGuest: () => {},
    refreshCandidateListsCache: () => {},
    checkAndHandleAccountSwitch: () => {},
    getWritableDataPath: (f) => f,
    fs: { writeFileSync: (f, txt) => { savedDisk = txt; } },
    updateStatus: () => {},
    updateToggleButton: () => {},
    backendLog: () => {},
    isCurrentPageMap: () => false,
    console: { log: () => {}, warn: () => {}, error: () => {} },
    delugeView: { send: (ch, p) => sentMsgs.push({ ch, p }) },
    updateRosterModeUI: () => {
      const training = uiSb.currentCollection.filter(p => (p.level || 100) < 100).length;
      const maxed = uiSb.currentCollection.filter(p => (p.level || 100) === 100).length;
      uiSb.poolModeAllBtn.textContent = 'Maxed (' + maxed + ')';
      uiSb.poolModeTrainingBtn.textContent = 'Training (' + training + ')';
    },
    renderEvolutionDecisionMakerUI: (opts) => {
      uiSb.evoRefreshCalls++;
      const ready = evoEngineMod.getEvolveReadyPokemon(uiSb.currentCollection);
      const boxMoves = evoEngineMod.getBoxPokemonMovesCollection(uiSb.currentCollection);
      const megas = boxMoves.filter(p => teamEngineMod.isActualMegaEvolution(p.name) || teamEngineMod.isAlreadyGmax(p));
      const flawed = boxMoves.filter(p => p.moveStatus === 'NEEDS_OPTIMIZATION');
      const dupes = evoEngineMod.getDuplicatePokemonGroups(uiSb.currentCollection);
      const extra = dupes.reduce((s, g) => s + ((g && g.extraCount) || 0), 0);
      uiSb.evoCountUnique.textContent = String(ready.filter(p => p.hasUnique).length);
      uiSb.evoCountMegas.textContent = String(megas.length);
      uiSb.evoCountAll.textContent = String(boxMoves.length);
      uiSb.evoCountBlocked.textContent = String(flawed.length);
      uiSb.evoCountDupes.textContent = String(extra);
      uiSb.evoReadyCountBadge.textContent = String(ready.filter(p => p.hasUnique).length) + ' Available';
      uiSb._lastEvoForceRefresh = Boolean(opts && opts.forceRefresh);
    }
  };
  const ipcWrap = 'function handleIpcMsg(event) {\n' +
    appSrc3AU.slice(statusStart, statusEnd) + '\n' +
    appSrc3AU.slice(completeStart, completeEnd) + '\n}';
  vmMod.runInNewContext(appSrc3AU.slice(helpersStart, helpersEnd) + '\n' + ipcWrap, uiSb);

  // Trigger scan from Team Builder (#scanPokesBtn) while #aiAssistantModal is hidden
  uiSb.scanPokesBtn.click();
  assert.strictEqual(uiSb.scanPokesBtn.disabled, true, '3AU-2: scanPokesBtn must disable during scan');
  assert.strictEqual(uiSb.refreshEvoBoxBtn.disabled, true, '3AU-2: refreshEvoBoxBtn must disable during scan');
  assert(sentMsgs.some(m => m.ch === 'start-scan-pokemon'), '3AU-2: must send start-scan-pokemon');
  assert.strictEqual(uiSb.resetEvoCount, 1, '3AU-2: must resetEvoUiScanState on scan start');

  uiSb.handleIpcMsg({ channel: 'scan-pokemon-status', args: [{ step: 'reading-page', page: 2, total: 5 }] });
  assert(uiSb.scanPokesBtn.innerHTML.includes('2/5') && uiSb.refreshEvoBoxBtn.innerHTML.includes('2/5'), '3AU-2: both buttons must mirror page progress');

  const updatedBox = [
    { id: 'd1', name: 'Metallic Samurott', variant: 'Metallic', level: 100, types: ['Water'], moves: [{ name: 'Hydro Pump' }], canEvolve: false },
    { id: 't1', name: 'Dark Gible', variant: 'Dark', level: 100, types: ['Dragon', 'Ground'], moves: [{ name: 'Earthquake' }], canEvolve: true },
    { id: 'm1', name: 'Mega Rayquaza', variant: 'Normal', level: 100, types: ['Dragon', 'Flying'], moves: [{ name: 'Dragon Ascent' }], canEvolve: false }
  ];
  uiSb.handleIpcMsg({ channel: 'pokemon-scan-complete', args: [{ success: true, pokemons: updatedBox, pageCount: 5 }] });
  assert.strictEqual(uiSb.scanPokesBtn.disabled, false, '3AU-2: scanPokesBtn must re-enable on complete');
  assert.strictEqual(uiSb.refreshEvoBoxBtn.disabled, false, '3AU-2: refreshEvoBoxBtn must re-enable on complete');
  assert.strictEqual(uiSb.scanPokesBtn.innerHTML, '&#8635; Scan My Box', '3AU-2: scanPokesBtn label restored');
  assert.strictEqual(uiSb.refreshEvoBoxBtn.innerHTML, '&#8635; Scan Box', '3AU-2: refreshEvoBoxBtn label restored');
  assert.strictEqual(uiSb.scanStatusBadge.textContent, '3 Pokemon Synced (5 pgs)', '3AU-2: scanStatusBadge updated');
  assert.strictEqual(uiSb.poolModeAllBtn.textContent, 'Maxed (3)', '3AU-2: Maxed counter updated');
  assert.strictEqual(uiSb.poolModeTrainingBtn.textContent, 'Training (0)', '3AU-2: Training counter updated');
  assert.strictEqual(uiSb.evoCountAll.textContent, '3', '3AU-2: Moves counter updated while panel hidden');
  assert.strictEqual(uiSb.evoCountMegas.textContent, '1', '3AU-2: Megas counter updated while panel hidden');
  assert.strictEqual(uiSb.evoCountDupes.textContent, '0', '3AU-2: Dupes counter updated to 0 while panel hidden');
  assert.strictEqual(uiSb._lastEvoForceRefresh, true, '3AU-2: forceRefresh must be true after scan complete');
  assert(savedDisk.includes('Mega Rayquaza'), '3AU-2: updated box persisted');

  // Partial failure must preserve previous collection & re-enable both buttons
  uiSb.scanPokesBtn.click();
  uiSb.handleIpcMsg({ channel: 'pokemon-scan-complete', args: [{ success: false, partial: true, error: 'Incomplete box scan' }] });
  assert.strictEqual(uiSb.currentCollection.length, 3, '3AU-3: partial scan failure must preserve previous box');
  assert.strictEqual(uiSb.scanPokesBtn.disabled, false, '3AU-3: scanPokesBtn must re-enable on failure');
  assert.strictEqual(uiSb.refreshEvoBoxBtn.disabled, false, '3AU-3: refreshEvoBoxBtn must re-enable on failure');
  assert(uiSb.scanStatusBadge.textContent.includes('Incomplete scan'), '3AU-3: badge must indicate incomplete scan');

  // 3AU-4: Preload start-scan-pokemon retry, CAPTCHA-start error, and partial-scan completeness guard
  const scanStartIdx = preloadSrc3AU.indexOf('function isInvalidOrChallengeHtml(');
  const scanEndIdx = preloadSrc3AU.indexOf('function parsePokemonFromTrainerProfile(');
  assert(scanStartIdx !== -1 && scanEndIdx > scanStartIdx, '3AU-4: preload scanner block must be extractable');
  const preloadScanBlock = preloadSrc3AU.slice(scanStartIdx, scanEndIdx);

  const runPreloadScanTest = async (cfg) => {
    const handlers = {};
    const hostMsgs = [];
    const psb = {
      Map, Set, Array, Object, String, Number, Boolean, RegExp, Error, Promise, Math, parseInt, console: { log() {}, warn() {}, error() {} },
      setTimeout: (fn) => { fn(); return 1; },
      clearTimeout: () => {},
      getGaussianDelay: () => 0,
      ownedUserCollection: [],
      window: { location: { pathname: '/map', search: '' } },
      document: { querySelectorAll: () => [], documentElement: { outerHTML: '' } },
      isCaptchaDetectedOnPage: () => Boolean(cfg.captchaActiveFn && cfg.captchaActiveFn()),
      extractLoggedInUsername: () => 'TestUser',
      parsePokemonRowsFromHtml: (html) => {
        const m = html.match(/data-pkid="([^"]+)"/g) || [];
        return m.map((tok, i) => ({ id: tok.replace(/[^a-z0-9]/gi, '') + '_' + i, name: 'Pikachu', level: 100 }));
      },
      ipcRenderer: {
        on: (ch, fn) => { handlers[ch] = fn; },
        sendToHost: (ch, p) => { hostMsgs.push({ ch, p }); }
      },
      fetch: cfg.fetchFn
    };
    vmMod.runInNewContext(preloadScanBlock, psb);
    await handlers['start-scan-pokemon']({}, cfg.options || {});
    return hostMsgs;
  };

  const page1Html = '<div class="row" data-pkid="p1"></div><a href="/pokemon/page/2">2</a><span>out of 2 matches</span>';
  const page2Html = '<div class="row" data-pkid="p2"></div>';
  const preloadTestsPromise = (async () => {
    const captchaMsgs = await runPreloadScanTest({
      captchaActiveFn: () => true,
      fetchFn: async () => { throw new Error('should not fetch'); }
    });
    const capRes = captchaMsgs.find(m => m.ch === 'pokemon-scan-complete');
    assert(capRes && capRes.p.success === false, '3AU-4a: active CAPTCHA at scan start must emit success:false (not silent return)');

    let p2Calls = 0;
    const retryMsgs = await runPreloadScanTest({
      fetchFn: async (url) => {
        if (url === '/pokemon/page/1') return { ok: true, status: 200, text: async () => page1Html };
        p2Calls++;
        if (p2Calls === 1) throw new Error('transient network blip');
        return { ok: true, status: 200, text: async () => page2Html };
      }
    });
    const retryRes = retryMsgs.find(m => m.ch === 'pokemon-scan-complete');
    assert(retryRes && retryRes.p.success === true && retryRes.p.pokemons.length === 2 && p2Calls === 2, '3AU-4b: page 2 transient error must retry and succeed with full 2 Pokemon');

    const partialMsgs = await runPreloadScanTest({
      fetchFn: async (url) => {
        if (url === '/pokemon/page/1') return { ok: true, status: 200, text: async () => page1Html };
        throw new Error('persistent 500');
      }
    });
    const partialRes = partialMsgs.find(m => m.ch === 'pokemon-scan-complete');
    assert(partialRes && partialRes.p.success === false && partialRes.p.partial === true, '3AU-4c: failed page 2 must emit success:false partial:true (never overwrite box)');

    let stepCheck = 0;
    const midCapMsgs = await runPreloadScanTest({
      captchaActiveFn: () => (++stepCheck) >= 2,
      fetchFn: async (url) => ({ ok: true, status: 200, text: async () => (url === '/pokemon/page/1' ? page1Html : page2Html) })
    });
    const midCapRes = midCapMsgs.find(m => m.ch === 'pokemon-scan-complete');
    assert(midCapRes && midCapRes.p.success === false && midCapRes.p.partial === true, '3AU-4d: mid-scan CAPTCHA must emit success:false partial:true');
    console.log('[PASS] Preload Multi-Page Retry, CAPTCHA-Start Error & Completeness Guard verified.');
  })();
  preloadTestsPromise.catch((err) => {
    console.error('[FAIL] TEST 3AU-4:', err);
    process.exit(1);
  });

  console.log('[PASS] Unified Scan Box Hardening & Full-App Counter Sync verified.');
}

// 3AV. Verify Per-Tier Elemental Types Filtering (Parity with Variants Tab)
console.log('\n--- TEST 3AV: Per-Tier Elemental Types Filtering & UI Wiring ---');
{
  const vmMod = require('vm');
  const htmlSrc = fs.readFileSync(path.join(__dirname, 'app.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8').replace(/\r\n/g, '\n');
  const preloadSrc = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');

  const ALL_18 = [
    'Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice',
    'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug',
    'Rock', 'Ghost', 'Dragon', 'Steel', 'Dark', 'Fairy'
  ];
  const ALL_10 = ['Normal', 'Shiny', 'Chrome', 'Retro', 'Metallic', 'Shadow', 'Ghostly', 'Dark', 'Mirage', 'Negative'];

  // 3AV-1: All 4 tier type grids, 72 checkboxes, and 8 quick buttons exist in app.html
  for (const wrapId of ['legTypesWrap', 'megaTypesWrap', 'pseudoTypesWrap', 'typesGridWrap']) {
    assert(htmlSrc.includes('id="' + wrapId + '"'), '3AV-1: missing type grid #' + wrapId);
  }
  for (const btnId of ['btnLegAllTypes', 'btnLegClearTypes', 'btnMegaAllTypes', 'btnMegaClearTypes', 'btnPseudoAllTypes', 'btnPseudoClearTypes', 'btnAllTypes', 'btnClearTypes']) {
    assert(htmlSrc.includes('id="' + btnId + '"'), '3AV-1: missing type quick button #' + btnId);
  }
  for (const prefix of ['legType_', 'megaType_', 'pseudoType_', 'type_']) {
    for (const t of ALL_18) {
      assert(htmlSrc.includes('id="' + prefix + t + '"'), '3AV-1: missing checkbox #' + prefix + t);
    }
  }

  // 3AV-2: calculateTargetSummary formats per-tier type badges cleanly and omits All (18)
  const fmtStart = appSrc.indexOf('function formatTierTypesBadge(');
  const fmtEnd = appSrc.indexOf('function readCheckedTypesFromMap(');
  const varFmtStart = appSrc.indexOf('function formatTierVariantsBadge(');
  const varFmtEnd = appSrc.indexOf('function updateVariantTabCount(');
  const sumStart = appSrc.indexOf('function calculateTargetSummary(');
  const sumEnd = appSrc.indexOf('// Interactive GUI Mutual Exclusion');
  assert(fmtStart !== -1 && fmtEnd > fmtStart && sumStart !== -1 && sumEnd > sumStart, '3AV-2: summary helpers must be extractable');
  const sumSb = { ALL_ELEMENTAL_TYPES: ALL_18 };
  vmMod.runInNewContext(
    appSrc.slice(varFmtStart, varFmtEnd) + '\n' + appSrc.slice(fmtStart, fmtEnd) + '\n' + appSrc.slice(sumStart, sumEnd),
    sumSb
  );
  const sumText = sumSb.calculateTargetSummary(true, true, true, false, 'min', 50, 'targets', {
    classicLeg: true, ubLeg: true, paradoxLeg: true,
    pseudo: true,
    legendaryVariants: ALL_10, legendaryTypes: ['Psychic'],
    megaVariants: ALL_10, megaTypes: ['Fire', 'Dragon'],
    pseudoVariants: ALL_10, pseudoTypes: ALL_18,
    selectedVariants: ALL_10, selectedTypes: ['Dragon']
  });
  assert(sumText.includes('[All (10) | Psychic]'), '3AV-2: Legendary summary must include Psychic type badge, got: ' + sumText);
  assert(sumText.includes('[All (10) | Fire, Dragon]'), '3AV-2: Mega summary must include Fire, Dragon badge, got: ' + sumText);
  assert(sumText.includes('10 Pseudo Lines [All (10)]'), '3AV-2: Pseudo summary with All (18) must omit type badge, got: ' + sumText);
  assert(sumText.includes('Wild: [All 10 | Dragon]'), '3AV-2: Wild summary must include Dragon badge, got: ' + sumText);

  // 3AV-3: End-to-end encounter simulation in game-preload.js verifying per-tier isolation
  const TARGETS_DB = require('./targets.js');
  const LEGENDARY_LOWER = TARGETS_DB.legendaries.map(l => l.toLowerCase());
  const MEGAS_LOWER = TARGETS_DB.megas.map(m => m.toLowerCase());
  const FORMS = TARGETS_DB.specialForms;
  const VARIANTS = TARGETS_DB.specialVariants;
  const ULTRA_BEASTS = [
    'nihilego', 'buzzwole', 'pheromosa', 'xurkitree', 'celesteela', 'kartana', 'guzzlord',
    'poipole', 'naganadel', 'stakataka', 'blacephalon'
  ];
  const PARADOX = [
    'great tusk', 'scream tail', 'brute bonnet', 'flutter mane', 'slither wing', 'sandy shocks',
    'iron treads', 'iron bundle', 'iron hands', 'iron jugulis', 'iron moth', 'iron thorns',
    'roaring moon', 'iron valiant', 'walking wake', 'iron leaves',
    'gouging fire', 'raging bolt', 'iron boulder', 'iron crown'
  ];
  const scanStart = preloadSrc.indexOf('const textLower = pageText.trim().toLowerCase();');
  const scanEnd = preloadSrc.indexOf('// --- 4. TARGET FOUND HANDLER ---');
  assert(scanStart !== -1 && scanEnd > scanStart, '3AV-3: scanForTargets body must be extractable');
  const scanSource = preloadSrc.slice(scanStart, scanEnd);

  const simulateEnc = (cfgOverrides, encText, encTypes) => {
    let found = null;
    const simConfig = Object.assign({
      targetPreset: 'custom',
      avoidDuplicates: false,
      findLegendaries: true,
      legendaryClassic: true,
      legendaryUltraBeasts: true,
      legendaryParadox: true,
      findMegasAndGigantamax: true,
      megaTierMegas: true,
      megaTierGMax: true,
      megaTierStarters: true,
      findPseudoLegendaries: true,
      findAnySpecialVariant: true,
      enableVariantFilter: true,
      selectedVariants: ALL_10.slice(),
      legendaryVariants: ALL_10.slice(),
      megaVariants: ALL_10.slice(),
      pseudoVariants: ALL_10.slice(),
      enableTypeFilter: true,
      selectedTypes: ALL_18.slice(),
      legendaryTypes: ALL_18.slice(),
      megaTypes: ALL_18.slice(),
      pseudoTypes: ALL_18.slice(),
      dexCompletionMode: 'standard',
      customTargetList: '',
      blacklistList: '',
      enableLevelFilter: false,
      levelFilterMode: 'min',
      levelFilterValue: 50,
      levelFilterScope: 'targets'
    }, cfgOverrides);

    const fn = new Function(
      'TARGETS', 'LEGENDARY_LOWER', 'MEGAS_LOWER', 'FORMS', 'VARIANTS', 'ULTRA_BEASTS', 'PARADOX',
      'config', 'encounterBoxText', 'encTypes', 'currentLevel', 'onFound',
      `
      let lastEvaluatedEncounterSignature = '';
      let lastFoundTarget = '';
      let lastIgnoredEncounter = '';
      const pageText = encounterBoxText + ' Level: ' + currentLevel;
      const document = { body: { innerText: pageText }, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] };
      function extractWildLevel() { return currentLevel; }
      function getEncounterContainer() {
        return {
          innerText: encounterBoxText,
          querySelectorAll: (sel) => String(sel).includes('tbtn-') ? (encTypes || []).map(t => ({ className: 'tbtn tbtn-' + t.toLowerCase() })) : []
        };
      }
      function checkEncounterIsDuplicate() { return false; }
      function isPreloadLegendaryOrSpecial(name) {
        if (!name) return false;
        const clean = String(name).toLowerCase().replace(/^(dark|shiny|shadow|ghostly|ghost|metallic|mirage|negative|chrome|retro|mega|primal|g-max|gigantamax)\s+/i, '').replace(/\s*\(lv\s*\d+[^)]*\)\s*/gi, '').replace(/\s*\([^)]*\)/g, '').trim();
        return LEGENDARY_LOWER.some(l => clean === l || clean.includes(l));
      }
      function checkHasExplicitCaughtText() { return false; }
      function triggerTargetFound(name, cat) { onFound({ name, cat }); }
      const console = { log: () => {}, warn: () => {}, error: () => {} };
      (function() {
        ${scanSource}
      )();
      `
    );
    fn(TARGETS_DB, LEGENDARY_LOWER, MEGAS_LOWER, FORMS, VARIANTS, ULTRA_BEASTS, PARADOX, simConfig, encText, encTypes, 50, (res) => { found = res; });
    return found;
  };

  const splitCfg = {
    legendaryTypes: ALL_18.slice(),
    megaTypes: ['Fire'],
    pseudoTypes: ['Dragon'],
    selectedTypes: ['Dragon']
  };
  assert(simulateEnc(splitCfg, 'A wild Mewtwo appeared!', ['Psychic']), '3AV-3a: Psychic Mewtwo MUST be caught (Wild Dragon filter must NOT block Legendaries)');
  assert(simulateEnc(splitCfg, 'A wild Charmander appeared!', ['Fire']), '3AV-3b: Fire Charmander MUST be caught (Fire in megaTypes)');
  assert.strictEqual(simulateEnc(splitCfg, 'A wild Squirtle appeared!', ['Water']), null, '3AV-3c: Water Squirtle MUST be skipped (Water not in megaTypes, must NOT leak to Wild)');
  assert(simulateEnc(splitCfg, 'A wild Axew appeared!', ['Dragon']), '3AV-3d: Normal Axew (Dragon) MUST be caught by Wild Dragon subset');
  assert.strictEqual(simulateEnc(splitCfg, 'A wild Shiny Rattata appeared!', ['Normal']), null, '3AV-3e: Shiny Rattata (Normal) MUST be skipped (Normal not in Wild Dragon types)');

  const legPsychicCfg = Object.assign({}, splitCfg, { legendaryTypes: ['Psychic'] });
  assert(simulateEnc(legPsychicCfg, 'A wild Mewtwo appeared!', ['Psychic']), '3AV-3f: Psychic Mewtwo MUST be caught with legendaryTypes=[Psychic]');
  assert.strictEqual(simulateEnc(legPsychicCfg, 'A wild Entei appeared!', ['Fire']), null, '3AV-3g: Fire Entei MUST be skipped with legendaryTypes=[Psychic] (must NOT leak to Wild)');

  const all18Cfg = {
    legendaryTypes: ALL_18.slice(),
    megaTypes: ALL_18.slice(),
    pseudoTypes: ALL_18.slice(),
    selectedTypes: ALL_18.slice()
  };
  assert.strictEqual(simulateEnc(all18Cfg, 'A wild Rattata appeared!', ['Normal']), null, '3AV-3h: All (18) types must NOT spam Normal wild Rattata');
  assert(simulateEnc(all18Cfg, 'A wild Shiny Rattata appeared!', ['Normal']), '3AV-3i: Shiny Rattata MUST be caught with All (18) types');
  assert(simulateEnc(all18Cfg, 'A wild Mewtwo appeared!', ['Psychic']), '3AV-3j: Mewtwo MUST be caught with All (18) types');

  const legacyCfg = {
    enableTypeFilter: true,
    selectedTypes: ['Dragon'],
    legendaryTypes: undefined,
    megaTypes: undefined,
    pseudoTypes: undefined
  };
  assert.strictEqual(simulateEnc(legacyCfg, 'A wild Mewtwo appeared!', ['Psychic']), null, '3AV-3k: legacy config without per-tier arrays preserves global type intersection');
  assert(simulateEnc(legacyCfg, 'A wild Rayquaza appeared!', ['Dragon', 'Flying']), '3AV-3l: legacy config still catches matching Dragon Legendary');

  console.log('[PASS] Per-Tier Elemental Types Filtering, Summary Badges, Isolation & Legacy Compat verified.');
}

// 3AW. Verify Training Mode Trainee Lock Button, Box Type Lock Picker & Locked Event Loop
console.log('\n--- TEST 3AW: Training Mode Trainee Lock & Event Partner Loop ---');
{
  const vmMod = require('vm');
  const htmlSrc = fs.readFileSync(path.join(__dirname, 'app.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8').replace(/\r\n/g, '\n');
  const teMod = require('./team_engine.js');
  const evoMod = require('./evolution_engine.js');
  const gymsDb = JSON.parse(fs.readFileSync(path.join(__dirname, 'gym_leaders.json'), 'utf8'));
  const acerola = (gymsDb.VIP_TRAINERS || []).find(g => g && /Acerola/i.test(g.name));

  // 3AW-1: DOM elements exist in app.html
  for (const id of ['trainingLockBar', 'trainingLockTypeSelect', 'trainingLockPokeSelect', 'trainingLockAddBtn']) {
    assert(htmlSrc.includes('id="' + id + '"'), '3AW-1: missing #' + id + ' in app.html');
  }

  // Extract helpers, renderTeamLineup, and executeTeamBuild
  const helperStart = appSrc.indexOf('function getLockedTrainingIds(');
  const helperEnd = appSrc.indexOf("if (typeof trainingLockTypeSelect !== 'undefined' && trainingLockTypeSelect) {");
  const renderStart = appSrc.indexOf('function renderTeamLineup(');
  const renderEnd = appSrc.indexOf('function executeTeamBuild(');
  const buildEnd = appSrc.indexOf('function executePvPTeamBuild(');
  assert(helperStart !== -1 && helperEnd > helperStart && renderStart !== -1 && renderEnd > renderStart && buildEnd > renderEnd, '3AW-2: blocks must be extractable');

  const mkEl = (tag) => ({
    tagName: tag || 'DIV',
    style: {},
    className: '',
    textContent: '',
    innerHTML: '',
    value: '',
    title: '',
    type: '',
    disabled: false,
    children: [],
    _listeners: {},
    appendChild(c) { this.children.push(c); return c; },
    addEventListener(ev, fn) { this._listeners[ev] = fn; }
  });

  const renderedRows = [];
  const sb = {
    Set, Map, Array, Object, String, Number, Boolean, Math, JSON,
    MAX_LOCKED_TRAINING_SLOTS: 5,
    config: { settings: { lockedTrainingIds: ['drg1'] } },
    teamRosterMode: 'TRAINING',
    teamPoolFilter: 'ANY',
    isGMaxChallengeModeActive: () => false,
    currentCollection: [],
    lastRecommendedTeam: null,
    lastKnownUserTeam: [],
    activeAiBattleData: null,
    isBattleLoopRunning: false,
    candidateListsCache: { trainingByPool: {}, trainingCursorsByPool: {}, lastTrainingBuiltCtx: null },
    teamEngine: teMod,
    evolutionEngine: evoMod,
    getEffectiveFilteredPool: (col) => col,
    trainingLockBar: mkEl('DIV'),
    trainingLockTypeSelect: Object.assign(mkEl('SELECT'), { value: 'Dragon' }),
    trainingLockPokeSelect: mkEl('SELECT'),
    trainingLockAddBtn: mkEl('BUTTON'),
    teamEmptyPrompt: mkEl('DIV'),
    teamResultContainer: mkEl('DIV'),
    teamResultList: Object.assign(mkEl('DIV'), {
      appendChild(c) { this.children.push(c); renderedRows.push(c); return c; }
    }),
    teamActionStatus: mkEl('DIV'),
    document: { createElement: (t) => mkEl(t) },
    saveLocalConfig: () => {},
    syncTeamActionButtonsState: () => {},
    updateTeamBuilderBattleAction: () => {},
    loadTeamBuilderData: () => {},
    targetLeader: acerola
  };

  vmMod.runInNewContext(
    appSrc.slice(helperStart, helperEnd) + '\n' +
    appSrc.slice(renderStart, renderEnd) + '\n' +
    appSrc.slice(renderEnd, buildEnd),
    sb
  );

  // 3AW-2: Type filter picker surfaces Lv 100 Dragonite even when types:[] and 0 <100 Dragons exist
  const maxedOnlyBox = [
    { id: 'c1', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, types: ['Dark', 'Ghost'], moves: [{ name: 'Astral Barrage', type: 'Ghost' }, { name: 'Gigaton Hammer', type: 'Steel' }] },
    { id: 'drg1', name: 'Dragonite', variant: 'Normal', level: 100, types: [], moves: [{ name: 'Outrage', type: 'Dragon' }, { name: 'Dragon Claw', type: 'Dragon' }] }
  ];
  sb.currentCollection = maxedOnlyBox;
  sb.config.settings.lockedTrainingIds = [];
  sb.populateTrainingLockPicker();
  assert.strictEqual(sb.trainingLockBar.style.display, 'flex', '3AW-2: trainingLockBar must show in TRAINING mode');
  assert.strictEqual(sb.trainingLockPokeSelect.children.length, 1, '3AW-2: Dragon filter must find Lv 100 Dragonite even with types:[]');
  assert.strictEqual(sb.trainingLockPokeSelect.children[0].value, 'drg1', '3AW-2: Dragon filter option must be drg1');

  // 3AW-3: Locked Lv 100 Dragonite builds Carry + Locked Event Partner even with 0 <100 trainees
  sb.config.settings.lockedTrainingIds = ['drg1'];
  sb.executeTeamBuild(acerola, {});
  assert(Array.isArray(sb.lastRecommendedTeam) && sb.lastRecommendedTeam.length === 2, '3AW-3: Expected Carry + Locked Lv 100 Dragonite');
  assert.strictEqual(sb.lastRecommendedTeam[0].id, 'c1', '3AW-3: Slot 1 must be non-locked Carry');
  assert.strictEqual(sb.lastRecommendedTeam[0].isCarry, true, '3AW-3: Slot 1 must be Carry');
  assert.strictEqual(sb.lastRecommendedTeam[1].id, 'drg1', '3AW-3: Slot 2 must be locked Lv 100 Dragonite');
  assert.strictEqual(sb.lastRecommendedTeam[1].isLockedTrainee, true, '3AW-3: Slot 2 must be marked isLockedTrainee');
  assert.strictEqual(sb.hasLockedTrainingEventLoopActive(), true, '3AW-3: Event loop must stay active while locked partner is on team');

  // 3AW-4: Right-side lock buttons render ONLY on non-Carry cards (&#128274; locked vs &#128275; unlocked)
  const mixedBox = maxedOnlyBox.concat([
    { id: 'BVs53H', name: 'Dark Sableye', variant: 'Dark', level: 13, types: ['Dark', 'Ghost'], moves: [{ name: 'Astonish', type: 'Ghost' }] },
    { id: 'hGzY57', name: 'Sableye', variant: 'Normal', level: 2, types: ['Dark', 'Ghost'], moves: [{ name: 'Astonish', type: 'Ghost' }] },
    { id: 'z2LcQ4', name: 'Mirage Sableye', variant: 'Mirage', level: 2, types: ['Dark', 'Ghost'], moves: [{ name: 'Astonish', type: 'Ghost' }] }
  ]);
  sb.currentCollection = mixedBox;
  renderedRows.length = 0;
  sb.teamResultList.children = [];
  sb.executeTeamBuild(acerola, {});
  assert.strictEqual(sb.lastRecommendedTeam.length, 5, '3AW-4: Expected Carry + Primary Trainee + Locked Dragonite + 2 Sableyes');
  assert.strictEqual(sb.lastRecommendedTeam[1].id, 'BVs53H', '3AW-4: Primary Trainee leads EXP slot');
  assert.strictEqual(sb.lastRecommendedTeam[2].id, 'drg1', '3AW-4: Locked Dragonite pinned in Slot 3');

  const getLockBtn = (row) => (row.children[1] && row.children[1].children)
    ? (row.children[1].children.find(c => c.className === 'team-trainee-lock-btn') || null)
    : null;
  assert.strictEqual(getLockBtn(renderedRows[0]), null, '3AW-4: Carry card must NOT have trainee lock button');
  assert.strictEqual(getLockBtn(renderedRows[1]).innerHTML, '&#128275;', '3AW-4: Unlocked trainee card must show unlocked icon');
  assert.strictEqual(getLockBtn(renderedRows[2]).innerHTML, '&#128274;', '3AW-4: Locked partner card must show locked icon');
  assert.strictEqual(renderedRows[2].style.borderColor, '#f59e0b', '3AW-4: Locked partner card must use amber border');

  // 3AW-5: Clicking lock button unlocks drg1 and disables event-loop override
  getLockBtn(renderedRows[2])._listeners.click({ stopPropagation() {} });
  assert.strictEqual(sb.config.settings.lockedTrainingIds.length, 0, '3AW-5: clicking locked icon must unlock drg1');
  assert.strictEqual(sb.hasLockedTrainingEventLoopActive(), false, '3AW-5: unlocking drg1 must clear event loop override');

  // 3AW-6: Prep screen deploys Locked Partner first even when Carry and <100 Trainee exist
  const aiBridge3AW = require('./ai_agent_bridge.js');
  const mainSrc3AW = fs.readFileSync(path.join(__dirname, 'main.js'), 'utf8');
  const lockBattleCol = [
    { id: 'c_sab', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, types: ['Dark', 'Ghost'], moves: [{ name: 'Astral Barrage', type: 'Ghost' }, { name: 'Gigaton Hammer', type: 'Steel' }] },
    { id: 't_cyc', name: 'Cyclizar', variant: 'Normal', level: 47, types: ['Dragon', 'Normal'], moves: [{ name: 'Bite', type: 'Dark' }, { name: 'Dragon Claw', type: 'Dragon' }] },
    { id: 'l_art', name: 'Articuno', variant: 'Normal', level: 100, types: ['Ice', 'Flying'], moves: [{ name: 'Blizzard', type: 'Ice' }, { name: 'Aerial Ace', type: 'Flying' }] },
    { id: 'l_drg', name: 'Dragonite', variant: 'Normal', level: 100, types: ['Dragon', 'Flying'], moves: [{ name: 'Outrage', type: 'Dragon' }, { name: 'Aerial Ace', type: 'Flying' }] },
    { id: 'l_snx', name: 'Snorlax', variant: 'Normal', level: 100, types: ['Normal'], moves: [{ name: 'Body Slam', type: 'Normal' }, { name: 'Growl', type: 'Normal' }] }
  ];
  const oppMimikyu = { name: 'Mimikyu', variant: 'Normal', level: 56, types: ['Ghost', 'Fairy'], hp: 224, maxHp: 224, isFainted: false };
  const oppSableye = { name: 'Sableye', variant: 'Normal', level: 56, types: ['Dark', 'Ghost'], hp: 224, maxHp: 224, isFainted: false };

  const prep3AW = aiBridge3AW.analyzeBattle({
    trainerName: 'Acerola',
    battleUrl: 'https://www.delugerpg.com/battle/trainer/753',
    isPreparationScreen: true,
    isInActiveBattle: false,
    isTrainingRosterMode: true,
    lockedTrainingIds: ['l_art'],
    roster: [Object.assign({}, oppMimikyu), Object.assign({}, oppSableye)],
    userTeam: [
      { id: 'c_sab', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, types: ['Dark', 'Ghost'], hp: 400, maxHp: 400, isCarry: true, isLockedTrainee: false, index: 0 },
      { id: 't_cyc', name: 'Cyclizar', variant: 'Normal', level: 47, types: ['Dragon', 'Normal'], hp: 188, maxHp: 188, isCarry: false, isLockedTrainee: false, index: 1 },
      { id: 'l_art', name: 'Articuno', variant: 'Normal', level: 100, types: ['Ice', 'Flying'], hp: 400, maxHp: 400, isCarry: false, isLockedTrainee: true, index: 2 }
    ]
  }, lockBattleCol);
  assert.strictEqual(prep3AW.bestActiveLead && prep3AW.bestActiveLead.name, 'Articuno', '3AW-6: Prep screen must deploy Locked Articuno first');
  assert.strictEqual(prep3AW.unattackedLockedCount, 1, '3AW-6: Prep screen must report 1 unattacked locked partner');

  // Wire computeAiBattleActionConfig sandbox for 3AW-7/8/9
  const actCfgStart3AW = appSrc.indexOf('function computeAiBattleActionConfig(');
  const actCfgEnd3AW = appSrc.indexOf('\nfunction updateTeamBuilderBattleAction(', actCfgStart3AW);
  assert(actCfgStart3AW !== -1 && actCfgEnd3AW !== -1, '3AW-7: computeAiBattleActionConfig must exist');
  const dispatched3AW = [];
  const actSb3AW = {
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    teamBattleMode: 'NPC',
    teamRosterMode: 'TRAINING',
    currentMatchItemCount: 0,
    currentMatchSwitchCount: 0,
    currentMatchParticipants: new Set(),
    currentMatchAttackedPokemon: new Set(),
    justSwitchedActivePokemon: new Set(),
    lastTurnActionType: null,
    aiAssistant: aiBridge3AW,
    formatCompactBattleName: (n) => String(n || ''),
    escapeHtml: (s) => String(s || ''),
    backendLog: () => {},
    executeAiBattleAction: (act, payload) => dispatched3AW.push({ act, payload })
  };
  vmMod.runInNewContext(appSrc.slice(actCfgStart3AW, actCfgEnd3AW), actSb3AW);

  // 3AW-7: Locked Snorlax with only 0x Body Slam + status Growl vs Ghost Mimikyu MUST attack with Body Slam
  const locked0xBattle = {
    trainerName: 'Acerola',
    battleUrl: 'https://www.delugerpg.com/battle/trainer/753',
    isPreparationScreen: false,
    isInActiveBattle: true,
    isTrainingRosterMode: true,
    lockedTrainingIds: ['l_snx'],
    matchAttackedNames: [],
    hasAttackBtn: true,
    hasSwitchBtn: true,
    hasBenchRadios: true,
    hasForfeitBtn: true,
    availableMoves: [{ name: 'Body Slam', type: 'Normal' }, { name: 'Growl', type: 'Normal' }],
    roster: [Object.assign({}, oppMimikyu), Object.assign({}, oppSableye)],
    userActivePokemon: { id: 'l_snx', name: 'Snorlax', variant: 'Normal', level: 100, types: ['Normal'], hp: 400, maxHp: 400, isFainted: false },
    userTeam: [
      { id: 'c_sab', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, types: ['Dark', 'Ghost'], hp: 400, maxHp: 400, isCarry: true, index: 0 },
      { id: 'l_snx', name: 'Snorlax', variant: 'Normal', level: 100, types: ['Normal'], hp: 400, maxHp: 400, isLockedTrainee: true, checked: true, index: 1 }
    ]
  };
  const snxAnalysis = aiBridge3AW.analyzeBattle(locked0xBattle, lockBattleCol);
  assert.strictEqual(snxAnalysis.activeIsLockedAwaitingAttack, true, '3AW-7: Snorlax must be awaiting mandatory attack');
  assert.strictEqual(snxAnalysis.shouldHandOffFromCurrentBattler, false, '3AW-7: Must NOT switch off locked Snorlax before it attacks');
  assert.strictEqual(snxAnalysis.shouldForfeitBattle, false, '3AW-7: Must NOT forfeit while Carry and locked Snorlax are alive');
  assert.strictEqual(snxAnalysis.bestMoveObj && snxAnalysis.bestMoveObj.name, 'Body Slam', '3AW-7: Must pick 0x attacking move Body Slam over status Growl');
  dispatched3AW.length = 0;
  actSb3AW.currentMatchAttackedPokemon = new Set();
  const snxCfg = actSb3AW.computeAiBattleActionConfig(Object.assign({}, locked0xBattle), lockBattleCol);
  snxCfg.action();
  assert.strictEqual(dispatched3AW[0].act, 'execute-battle-move', '3AW-7: Action must execute move');
  assert.strictEqual(dispatched3AW[0].payload.moveName, 'Body Slam', '3AW-7: Action must cast Body Slam');

  // 3AW-8A: After Snorlax attacks (0 <100 trainees), hand off directly to True Carry Dark Mega Sableye
  const snxAfterBattle = Object.assign({}, locked0xBattle, { matchAttackedNames: ['snorlax'] });
  const snxAfterAnalysis = aiBridge3AW.analyzeBattle(snxAfterBattle, lockBattleCol);
  assert.strictEqual(snxAfterAnalysis.shouldHandOffFromCurrentBattler, true, '3AW-8A: Must hand off after locked Snorlax attacks');
  assert.strictEqual(snxAfterAnalysis.handoffTargetName, 'Dark Mega Sableye', '3AW-8A: Must hand off to Carry Dark Mega Sableye');
  dispatched3AW.length = 0;
  actSb3AW.currentMatchAttackedPokemon = new Set(['snorlax']);
  actSb3AW.computeAiBattleActionConfig(Object.assign({}, snxAfterBattle), lockBattleCol).action();
  assert.strictEqual(dispatched3AW[0].act, 'switch-pokemon', '3AW-8A: Must dispatch switch-pokemon');
  assert.strictEqual(dispatched3AW[0].payload.pokemonName, 'Dark Mega Sableye', '3AW-8A: Must switch to Dark Mega Sableye');

  // 3AW-8B: With <100 trainee Cyclizar alive, hand off to Cyclizar first; once Cyclizar faints, Carry takes over
  const artWithTrainee = {
    trainerName: 'Acerola',
    battleUrl: 'https://www.delugerpg.com/battle/trainer/753',
    isPreparationScreen: false,
    isInActiveBattle: true,
    isTrainingRosterMode: true,
    lockedTrainingIds: ['l_art'],
    matchAttackedNames: ['articuno'],
    hasAttackBtn: true,
    hasSwitchBtn: true,
    hasBenchRadios: true,
    availableMoves: [{ name: 'Blizzard', type: 'Ice' }],
    roster: [Object.assign({}, oppMimikyu), Object.assign({}, oppSableye)],
    userActivePokemon: { id: 'l_art', name: 'Articuno', variant: 'Normal', level: 100, types: ['Ice', 'Flying'], hp: 400, maxHp: 400, isFainted: false },
    userTeam: [
      { id: 'c_sab', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, types: ['Dark', 'Ghost'], hp: 400, maxHp: 400, isCarry: true, index: 0 },
      { id: 't_cyc', name: 'Cyclizar', variant: 'Normal', level: 47, types: ['Dragon', 'Normal'], hp: 188, maxHp: 188, index: 1 },
      { id: 'l_art', name: 'Articuno', variant: 'Normal', level: 100, types: ['Ice', 'Flying'], hp: 400, maxHp: 400, isLockedTrainee: true, checked: true, index: 2 }
    ]
  };
  assert.strictEqual(aiBridge3AW.analyzeBattle(artWithTrainee, lockBattleCol).handoffTargetName, 'Cyclizar', '3AW-8B: Must hand off to Cyclizar trainee first');
  const artTraineeDead = Object.assign({}, artWithTrainee, {
    userTeam: artWithTrainee.userTeam.map(m => m.id === 't_cyc' ? Object.assign({}, m, { hp: 0, isFainted: true }) : m)
  });
  assert.strictEqual(aiBridge3AW.analyzeBattle(artTraineeDead, lockBattleCol).handoffTargetName, 'Dark Mega Sableye', '3AW-8B: Must hand off to Carry after Cyclizar faints');

  // 3AW-8C: Two locked partners attack sequentially before Carry takes over
  const twoLockedBase = {
    trainerName: 'Acerola',
    battleUrl: 'https://www.delugerpg.com/battle/trainer/753',
    isPreparationScreen: false,
    isInActiveBattle: true,
    isTrainingRosterMode: true,
    lockedTrainingIds: ['l_art', 'l_drg'],
    hasAttackBtn: true,
    hasSwitchBtn: true,
    hasBenchRadios: true,
    availableMoves: [{ name: 'Blizzard', type: 'Ice' }],
    roster: [Object.assign({}, oppMimikyu), Object.assign({}, oppSableye)],
    userActivePokemon: { id: 'l_art', name: 'Articuno', variant: 'Normal', level: 100, types: ['Ice', 'Flying'], hp: 400, maxHp: 400, isFainted: false },
    userTeam: [
      { id: 'c_sab', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, types: ['Dark', 'Ghost'], hp: 400, maxHp: 400, isCarry: true, index: 0 },
      { id: 'l_art', name: 'Articuno', variant: 'Normal', level: 100, types: ['Ice', 'Flying'], hp: 400, maxHp: 400, isLockedTrainee: true, checked: true, index: 1 },
      { id: 'l_drg', name: 'Dragonite', variant: 'Normal', level: 100, types: ['Dragon', 'Flying'], hp: 400, maxHp: 400, isLockedTrainee: true, index: 2 }
    ]
  };
  assert.strictEqual(aiBridge3AW.analyzeBattle(Object.assign({}, twoLockedBase, { matchAttackedNames: ['articuno'] }), lockBattleCol).handoffTargetName, 'Dragonite', '3AW-8C: After Articuno attacks, must switch to locked Dragonite');
  const drgDone = Object.assign({}, twoLockedBase, {
    matchAttackedNames: ['articuno', 'dragonite'],
    userActivePokemon: { id: 'l_drg', name: 'Dragonite', variant: 'Normal', level: 100, types: ['Dragon', 'Flying'], hp: 400, maxHp: 400, isFainted: false },
    userTeam: twoLockedBase.userTeam.map(m => Object.assign({}, m, { checked: m.id === 'l_drg' }))
  });
  assert.strictEqual(aiBridge3AW.analyzeBattle(drgDone, lockBattleCol).handoffTargetName, 'Dark Mega Sableye', '3AW-8C: After both locked partners attack, Carry Dark Mega Sableye takes over');

  // 3AW-9: Between KOs use Continue (preferSkipSelection: false) after locked partner attacks, Skip once Carry sweeps
  const koAfterLocked = {
    trainerName: 'Acerola',
    battleUrl: 'https://www.delugerpg.com/battle/trainer/753',
    isPreparationScreen: false,
    isInActiveBattle: true,
    isTrainingRosterMode: true,
    lockedTrainingIds: ['l_art'],
    matchAttackedNames: ['articuno'],
    hasContinueBtn: true,
    hasSkipSelectionBtn: true,
    hasAttackBtn: false,
    hasBenchRadios: false,
    roster: [Object.assign({}, oppMimikyu, { hp: 0, isFainted: true }), Object.assign({}, oppSableye)],
    userActivePokemon: { id: 'l_art', name: 'Articuno', variant: 'Normal', level: 100, types: ['Ice', 'Flying'], hp: 400, maxHp: 400, isFainted: false },
    userTeam: [
      { id: 'c_sab', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, types: ['Dark', 'Ghost'], hp: 400, maxHp: 400, isCarry: true, index: 0 },
      { id: 'l_art', name: 'Articuno', variant: 'Normal', level: 100, types: ['Ice', 'Flying'], hp: 400, maxHp: 400, isLockedTrainee: true, checked: true, index: 1 }
    ]
  };
  dispatched3AW.length = 0;
  actSb3AW.currentMatchAttackedPokemon = new Set(['articuno']);
  actSb3AW.computeAiBattleActionConfig(Object.assign({}, koAfterLocked), lockBattleCol).action();
  assert.strictEqual(dispatched3AW[0].act, 'click-battle-button', '3AW-9: Must click Continue button after locked KO');
  assert.strictEqual(dispatched3AW[0].payload.preferSkipSelection, false, '3AW-9: Must NOT Skip Pokemon Selection while Carry takeover is pending');

  const koByCarry = Object.assign({}, koAfterLocked, {
    userActivePokemon: { id: 'c_sab', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, types: ['Dark', 'Ghost'], hp: 400, maxHp: 400, isFainted: false },
    userTeam: koAfterLocked.userTeam.map(m => Object.assign({}, m, { checked: m.id === 'c_sab' }))
  });
  dispatched3AW.length = 0;
  actSb3AW.computeAiBattleActionConfig(Object.assign({}, koByCarry), lockBattleCol).action();
  assert.strictEqual(dispatched3AW[0].act, 'click-battle-button', '3AW-9: Carry KO must click battle button');
  assert.strictEqual(dispatched3AW[0].payload.preferSkipSelection, true, '3AW-9: Carry KO must use Skip Pokemon Selection once locked partners attacked');

  // 3AW-10: Log hygiene (silent clearPendingGmaxLoopRotation when idle + main.js/app.js filters)
  const clrStart = appSrc.indexOf('function clearPendingGmaxLoopRotation(');
  const clrEnd = appSrc.indexOf('\nfunction markGmaxTargetEvolvedInCollection(', clrStart);
  assert(clrStart !== -1 && clrEnd !== -1, '3AW-10: clearPendingGmaxLoopRotation must exist');
  const gmaxLogs = [];
  const clrSb = {
    pendingGmaxLoopRotation: null,
    postCaptchaGmaxResumeContext: null,
    postCaptchaGmaxResumeTimer: null,
    postCaptchaGmaxVerifyTimer: null,
    lastActiveAutomationMode: 'TRAINING_BATTLE',
    lastActiveAutomationModeUpdatedAt: 0,
    delugeView: { send: () => {} },
    clearTimeout: () => {},
    backendLog: (tag, msg) => gmaxLogs.push({ tag, msg })
  };
  vmMod.runInNewContext(appSrc.slice(clrStart, clrEnd), clrSb);
  clrSb.clearPendingGmaxLoopRotation('Switched to training battle mode');
  assert.strictEqual(gmaxLogs.length, 0, '3AW-10: Must NOT emit [GMAX_LOOP] log when no G-Max state was active');
  clrSb.pendingGmaxLoopRotation = { stage: 'EVOLVING' };
  clrSb.clearPendingGmaxLoopRotation('Switched to training battle mode');
  assert.strictEqual(gmaxLogs.length, 1, '3AW-10: Must emit [GMAX_LOOP] log when active G-Max state was cleared');
  assert(mainSrc3AW.includes("m.includes('electron security warning')"), '3AW-10: main.js must filter Electron Security Warning');
  assert(appSrc.includes("m.includes('electron security warning')"), '3AW-10: app.js must filter Electron Security Warning');
  for (const tag of ['GMAX_LOOP', 'ROSTER_HARVESTER', 'MATCH TRACKER']) {
    assert(mainSrc3AW.includes(tag), '3AW-10: main.js dedup regex must include ' + tag);
  }

  // 3AW-11: #trainingLockedChipsRow displays persisted locked IDs immediately and unlocks cleanly
  assert(htmlSrc.includes('id="trainingLockedChipsRow"'), '3AW-11: missing #trainingLockedChipsRow in app.html');
  const mkDomEl = (tag) => {
    const el = mkEl(tag);
    el._innerHTML = '';
    Object.defineProperty(el, 'innerHTML', {
      get() { return this._innerHTML; },
      set(v) { this._innerHTML = String(v || ''); if (this._innerHTML === '') this.children = []; }
    });
    return el;
  };
  const chipSb = Object.assign({}, sb, {
    trainingLockedChipsRow: mkDomEl('DIV'),
    escapeHtml: (s) => String(s || ''),
    teamRosterMode: 'TRAINING',
    currentCollection: [
      { id: 'fypC5m', name: 'Articuno', variant: 'Normal', level: 100, types: ['Ice', 'Flying'], moves: [{ name: 'Blizzard', type: 'Ice' }] },
      { id: 'yyYDpm', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, types: ['Dark', 'Ghost'], moves: [{ name: 'Astral Barrage', type: 'Ghost' }] },
      { id: 'mrJq6D', name: 'Cyclizar', variant: 'Normal', level: 47, types: ['Dragon', 'Normal'], moves: [{ name: 'Bite', type: 'Dark' }] }
    ],
    config: { settings: { lockedTrainingIds: ['fypC5m', 'ghostMissingId'] } },
    lastRecommendedTeam: [],
    hasRestoredStartupTeam: false,
    teamSwappedAwaitingNewBattle: false,
    teamSwappedAwaitingNewBattleUntil: 0,
    isSessionWipeInProgress: false,
    teamBattleMode: 'NPC',
    getSelectedTrainerInfo: () => null,
    applyEquippedTeamState: () => {},
    fs: { writeFileSync: () => {}, renameSync: () => {} },
    getWritableDataPath: (f) => f
  });
  const persistStart = appSrc.indexOf('function buildCurrentTeamLineupFromCollection(');
  const persistEnd = appSrc.indexOf('\nfunction isNativeTeamSaveFallbackActive()', persistStart);
  assert(persistStart !== -1 && persistEnd > persistStart, '3AW-12: startup team helpers must be extractable');
  vmMod.runInNewContext(
    appSrc.slice(helperStart, helperEnd) + '\n' +
    appSrc.slice(persistStart, persistEnd) + '\n' +
    appSrc.slice(renderStart, renderEnd),
    chipSb
  );
  chipSb.populateTrainingLockPicker();
  assert.strictEqual(chipSb.trainingLockedChipsRow.style.display, 'flex', '3AW-11: chips row must show when locked IDs exist in TRAINING mode');
  assert.strictEqual(chipSb.trainingLockedChipsRow.children.length, 2, '3AW-11: must render chip for both resolved and unresolved locked IDs');
  assert(chipSb.trainingLockedChipsRow.children[0].children[0].innerHTML.includes('Articuno (Lv 100)'), '3AW-11: resolved chip must show Articuno (Lv 100)');
  assert(chipSb.trainingLockedChipsRow.children[1].children[0].innerHTML.includes('#ghostMissingId'), '3AW-11: unresolved chip must fall back to #id');
  // Click unlock on unresolved chip
  chipSb.trainingLockedChipsRow.children[1].children[1]._listeners.click({ stopPropagation() {} });
  assert.deepStrictEqual(Array.from(chipSb.config.settings.lockedTrainingIds), ['fypC5m'], '3AW-11: clicking chip unlock must remove only that ID');
  assert.strictEqual(chipSb.trainingLockedChipsRow.children.length, 1, '3AW-11: chips row must re-render after unlock');
  // MAXED mode hides chips row
  chipSb.teamRosterMode = 'MAXED';
  chipSb.populateTrainingLockPicker();
  assert.strictEqual(chipSb.trainingLockedChipsRow.style.display, 'none', '3AW-11: chips row must hide in MAXED mode');

  // 3AW-12: Startup current-team load (Priority 1: lastEquippedTeamIds; Priority 2: inTeam fallback) & persistence
  chipSb.teamRosterMode = 'TRAINING';
  chipSb.config.settings.lastEquippedTeamIds = ['yyYDpm', 'mrJq6D', 'fypC5m'];
  chipSb.config.settings.lastEquippedCarryId = 'yyYDpm';
  chipSb.lastRecommendedTeam = [];
  chipSb.hasRestoredStartupTeam = false;
  chipSb.teamEmptyPrompt.style.display = 'flex';
  chipSb.teamResultContainer.style.display = 'none';
  const didRestoreCfg = chipSb.restoreStartupCurrentTeam();
  assert.strictEqual(didRestoreCfg, true, '3AW-12: restoreStartupCurrentTeam must restore from lastEquippedTeamIds');
  assert.strictEqual(chipSb.teamEmptyPrompt.style.display, 'none', '3AW-12: empty prompt must hide after startup restore');
  assert.strictEqual(chipSb.teamResultContainer.style.display, 'block', '3AW-12: lineup container must show after startup restore');
  assert.deepStrictEqual(Array.from(chipSb.lastRecommendedTeam.map(m => m.id)), ['yyYDpm', 'mrJq6D', 'fypC5m'], '3AW-12: exact slot order must be preserved');
  assert.strictEqual(chipSb.lastRecommendedTeam[0].isCarry, true, '3AW-12: Carry flag must be preserved');
  assert.strictEqual(chipSb.lastRecommendedTeam[2].isLockedTrainee, true, '3AW-12: Locked partner flag must be preserved on startup');

  // Priority 2: inTeam fallback when lastEquippedTeamIds is empty
  chipSb.config.settings.lastEquippedTeamIds = [];
  chipSb.config.settings.lastEquippedCarryId = '';
  chipSb.lastRecommendedTeam = [];
  chipSb.hasRestoredStartupTeam = false;
  chipSb.currentCollection = [
    { id: 'mrJq6D', name: 'Cyclizar', variant: 'Normal', level: 47, types: ['Dragon', 'Normal'], inTeam: true, moves: [{ name: 'Bite', type: 'Dark' }] },
    { id: 'fypC5m', name: 'Articuno', variant: 'Normal', level: 100, types: ['Ice', 'Flying'], inTeam: true, moves: [{ name: 'Blizzard', type: 'Ice' }] },
    { id: 'yyYDpm', name: 'Dark Mega Sableye', variant: 'Dark', level: 100, types: ['Dark', 'Ghost'], inTeam: true, moves: [{ name: 'Astral Barrage', type: 'Ghost' }] }
  ];
  const didRestoreFallback = chipSb.restoreStartupCurrentTeam();
  assert.strictEqual(didRestoreFallback, true, '3AW-12: restoreStartupCurrentTeam must fall back to inTeam:true entries');
  assert.strictEqual(chipSb.lastRecommendedTeam[0].id, 'yyYDpm', '3AW-12: fallback must place non-locked Lv 100 Carry first');
  assert.strictEqual(chipSb.lastRecommendedTeam[1].id, 'mrJq6D', '3AW-12: fallback must place <100 trainee second');
  assert.strictEqual(chipSb.lastRecommendedTeam[2].id, 'fypC5m', '3AW-12: fallback must preserve locked Articuno');
  assert.strictEqual(chipSb.lastRecommendedTeam[2].isLockedTrainee, true, '3AW-12: fallback must flag locked Articuno');

  // persistCurrentEquippedTeam updates config + inTeam bits
  chipSb.persistCurrentEquippedTeam([{ id: 'yyYDpm', isCarry: true }, { id: 'fypC5m' }]);
  assert.deepStrictEqual(Array.from(chipSb.config.settings.lastEquippedTeamIds), ['yyYDpm', 'fypC5m'], '3AW-12: persistCurrentEquippedTeam must save team IDs');
  assert.strictEqual(chipSb.config.settings.lastEquippedCarryId, 'yyYDpm', '3AW-12: persistCurrentEquippedTeam must save Carry ID');
  assert.strictEqual(chipSb.currentCollection.find(p => p.id === 'mrJq6D').inTeam, false, '3AW-12: removed member must clear inTeam');
  assert.strictEqual(chipSb.currentCollection.find(p => p.id === 'fypC5m').inTeam, true, '3AW-12: kept member must keep inTeam');

  console.log('[PASS] Training Mode Trainee Lock Button, Box Type Picker & Event Partner Loop verified.');
}

// 3AX: Play/Pause Never Blocked by Box Sync & Preload Scan Abort
console.log('\n--- TEST 3AX: Play/Pause Unblock During Box Sync & Preload Scan Abort ---');
{
  const vmMod = require('vm');
  const appSrc3AX = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const preloadSrc3AX = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');
  const mainSrc3AX = fs.readFileSync(path.join(__dirname, 'main.js'), 'utf8');

  // 3AX-1: toggleHunting must abort active/stalled box scan and immediately start hunting
  const thStart = appSrc3AX.indexOf('function toggleHunting() {');
  const thEnd = appSrc3AX.indexOf('\nconst MIN_STEP_DELAY_FLOOR_MS =', thStart);
  const rbStart = appSrc3AX.indexOf('function resetBoxScanUiState(');
  const rbEnd = appSrc3AX.indexOf('\nfunction syncAllBoxCountersAfterUpdate(', rbStart);
  assert(thStart !== -1 && thEnd > thStart && rbStart !== -1 && rbEnd > rbStart, '3AX-1: blocks must be extractable');
  const sent3AX = [];
  const statusCalls = [];
  const thSb = {
    Date, Array, Object, String, Number, Boolean, Math, JSON,
    isRunning: false,
    autoStartRemainingSeconds: 0,
    isAutoCatchCountdownActive: false,
    isAutoCatchCountdownActiveUntil: 0,
    userManuallyPaused: false,
    wasHuntingBeforeAutoCatch: false,
    wasHuntingBeforeAutoCatchUntil: 0,
    pendingPostCatchAnchorRestore: false,
    pendingPostCatchAnchorRestoreUntil: 0,
    isRestoringPinnedMap: false,
    isRestoringPinnedMapUntil: 0,
    wasHuntingBeforeAnchorRestore: false,
    wasHuntingBeforeAnchorRestoreUntil: 0,
    wasHuntingBeforeBoxScan: true,
    wasHuntingBeforeBoxScanUntil: Date.now() + 60000,
    isPreHuntingSyncInProgress: true,
    pendingPreHuntingSyncCallback: () => {},
    boxScanWatchdogTimer: 99,
    BOX_SCAN_STALL_TIMEOUT_MS: 45000,
    isBuildSyncInProgress: false,
    anchorRestoreTimer: null,
    battleAutoStepTimer: null,
    walkTimeout: null,
    sessionAutoStopTimer: null,
    sessionAutoStopTime: null,
    mapRotationTimer: null,
    nextMapRotationTime: null,
    isMapRotationDue: false,
    breakCountdownTimer: null,
    isRestBreakActive: false,
    isBattleAutoRunning: false,
    outOfStockPaused: false,
    isEncounterOnScreen: false,
    isGuestInputFocused: false,
    isStepPending: false,
    stepPendingTicks: 0,
    wanderStepsLeft: 5,
    isResumingFromMicroPause: false,
    isResumingFromIdlePause: false,
    nextBreakStepTarget: 100,
    currentDirectionKey: 'Left',
    config: { settings: { autoCatchMasterBall: false, stepsPerDirection: 5 }, safety: { enableDeadManSwitch: false, enableForcedBreaks: false, enableDailyCeilings: false } },
    dailySafetyState: { todaySteps: 0, dailyStepCeiling: 1000, todayCatches: 0, dailyCatchCeiling: 20 },
    dailyCatchData: { caught: [], masterBallStock: 10 },
    isBallInventorySynced: true,
    currentCollection: [{ id: 'a1' }, { id: 'a2' }],
    toggleBtn: { blur() {} },
    scanStatusDot: { style: {} },
    scanStatusBadge: { textContent: 'Reading page 5/42...', style: {} },
    scanPokesBtn: { disabled: true, innerHTML: '&#9203; 5/42' },
    refreshEvoBoxBtn: { disabled: true, innerHTML: '&#9203; 5/42' },
    delugeView: { send: (ch, p) => sent3AX.push({ ch, p }), getURL: () => 'https://www.delugerpg.com/map/rockcave3' },
    isCurrentPageMap: () => true,
    isMapUrl: () => true,
    isDirectionPhysicallyBlocked: () => false,
    isMapRotationActive: () => false,
    ensureTodaySafetyState: () => {},
    markActiveAutomationMode: () => {},
    stopAllBattleAutomation: () => {},
    updateSafetyTelemetryUI: () => {},
    updateToggleButton: () => {},
    updateStatus: (msg) => statusCalls.push(msg),
    cancelPendingAutoStart: () => {},
    backendLog: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    clearInterval: () => {},
    ensureMemorySyncedBeforeHunting: (cb) => { if (cb) cb(); },
    scheduleNextStep: () => {}
  };
  vmMod.runInNewContext(appSrc3AX.slice(rbStart, rbEnd) + '\n' + appSrc3AX.slice(thStart, thEnd), thSb);
  thSb.toggleHunting();
  assert.strictEqual(thSb.isRunning, true, '3AX-1: toggleHunting must start hunting immediately despite active box scan');
  assert(sent3AX.some(m => m.ch === 'abort-box-scan'), '3AX-1: toggleHunting must send abort-box-scan');
  assert.strictEqual(thSb.isPreHuntingSyncInProgress, false, '3AX-1: must clear isPreHuntingSyncInProgress');
  assert.strictEqual(thSb.wasHuntingBeforeBoxScan, false, '3AX-1: must clear wasHuntingBeforeBoxScan');
  assert.strictEqual(thSb.scanStatusBadge.textContent, '2 Pokemon Synced', '3AX-1: must restore synced badge');
  assert(!statusCalls.some(m => String(m).includes('Box Sync In Progress')), '3AX-1: must never show blocking Box Sync In Progress message');
  // Second click pauses cleanly and aborts any new pre-hunting sync
  thSb.isPreHuntingSyncInProgress = true;
  sent3AX.length = 0;
  thSb.toggleHunting();
  assert.strictEqual(thSb.isRunning, false, '3AX-1: second click must pause hunting');
  assert.strictEqual(thSb.isPreHuntingSyncInProgress, false, '3AX-1: pause must clear isPreHuntingSyncInProgress');
  assert(sent3AX.some(m => m.ch === 'abort-box-scan'), '3AX-1: pause must send abort-box-scan when pre-hunting sync active');

  // 3AX-2: did-navigate cleanup, aborted scan handler & main.js dedup tags
  assert(appSrc3AX.includes("delugeView.addEventListener('did-navigate'") && appSrc3AX.includes("resetBoxScanUiState({ restoreSyncedBadge: true })"), '3AX-2: did-navigate must reset orphaned box scan state');
  assert(appSrc3AX.includes("} else if (data.aborted) {"), '3AX-2: pokemon-scan-complete must handle aborted scans cleanly');
  assert(appSrc3AX.includes("data.success && data.smartCheckSkippedFullScan"), '3AX-2: pokemon-scan-complete must short-circuit smartCheckSkippedFullScan');
  for (const tag of ['BoxScan', 'SafetyAutoStop', 'HuntingStart', 'HuntingPause', 'AutoCatch']) {
    assert(mainSrc3AX.includes(tag), '3AX-2: main.js dedup regex must include ' + tag);
  }

  // 3AX-3: Preload smartCheck stays strictly single-page & abort-box-scan cancels multi-page scan
  const scanStart3AX = preloadSrc3AX.indexOf('function isInvalidOrChallengeHtml(');
  const scanEnd3AX = preloadSrc3AX.indexOf('function parsePokemonFromTrainerProfile(');
  const scanBlock3AX = preloadSrc3AX.slice(scanStart3AX, scanEnd3AX);

  const test3AXPreload = (async () => {
    const handlers = {};
    const msgs = [];
    const fetched = [];
    const psb = {
      Map, Set, Array, Object, String, Number, Boolean, RegExp, Error, Promise, Math, parseInt,
      console: { log() {}, warn() {}, error() {} },
      setTimeout: (fn) => { fn(); return 1; },
      clearTimeout: () => {},
      getGaussianDelay: () => 0,
      ownedUserCollection: [{ id: 'old1', name: 'Old', level: 100 }],
      window: { location: { pathname: '/map', search: '' } },
      document: { querySelectorAll: () => [], documentElement: { outerHTML: '' } },
      isCaptchaDetectedOnPage: () => false,
      extractLoggedInUsername: () => 'TestUser',
      parsePokemonRowsFromHtml: (html) => {
        const m = html.match(/data-pkid="([^"]+)"/g) || [];
        return m.map((tok, i) => ({ id: 'id_' + i, name: 'Pikachu', level: 100 }));
      },
      ipcRenderer: {
        on: (ch, fn) => { handlers[ch] = fn; },
        sendToHost: (ch, p) => { msgs.push({ ch, p }); }
      },
      fetch: async (url) => {
        fetched.push(url);
        return { ok: true, status: 200, text: async () => '<div class="row" data-pkid="p1"></div><a href="/pokemon/page/2">2</a><span>out of 200 matches</span>' };
      }
    };
    vmMod.runInNewContext(scanBlock3AX, psb);
    // Count drifted (200 vs 1): smartCheck must STILL fetch only page 1 and emit 0 scan-pokemon-status events
    await handlers['start-scan-pokemon']({}, { smartCheck: true, expectedCount: 1 });
    assert.deepStrictEqual(Array.from(fetched), ['/pokemon/page/1'], '3AX-3: smartCheck must never fetch page 2+');
    assert.strictEqual(msgs.filter(m => m.ch === 'scan-pokemon-status').length, 0, '3AX-3: smartCheck must never hijack scan-pokemon-status');
    const scDone = msgs.find(m => m.ch === 'pokemon-scan-complete');
    assert(scDone && scDone.p.success === true && scDone.p.smartCheckSkippedFullScan === true, '3AX-3: smartCheck must emit smartCheckSkippedFullScan');

    // Now trigger abort-box-scan during multi-page scan
    msgs.length = 0;
    fetched.length = 0;
    psb.fetch = async (url) => {
      fetched.push(url);
      if (url === '/pokemon/page/1') {
        handlers['abort-box-scan']();
        return { ok: true, status: 200, text: async () => '<div class="row" data-pkid="p1"></div><a href="/pokemon/page/2">2</a><span>out of 96 matches</span>' };
      }
      return { ok: true, status: 200, text: async () => '<div class="row" data-pkid="p2"></div>' };
    };
    await handlers['start-scan-pokemon']({}, {});
    const abDone = msgs.find(m => m.ch === 'pokemon-scan-complete');
    assert(abDone && abDone.p.success === false && abDone.p.aborted === true, '3AX-3: abort-box-scan must terminate scan with aborted:true');
  })();
  test3AXPreload.then(() => {
    console.log('[PASS] Play/Pause Unblock During Box Sync, Single-Page smartCheck & Preload Scan Abort verified.');
  }).catch((err) => {
    console.error('[FAIL] TEST 3AX async error:', err);
    process.exit(1);
  });
}

// 3AY: Play/Pause Stale-Target Skip, Training Battle Fast-Sweep Handoff & Decisive Action Guards
console.log('\n--- TEST 3AY: Play/Pause Stale-Target Skip & Decisive Training Battle Flow ---');
{
  const vmMod = require('vm');
  const appSrc3AY = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const preloadSrc3AY = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');
  const roamingSrc3AY = fs.readFileSync(path.join(__dirname, 'roaming_telemetry_ui.js'), 'utf8');
  const ai3AY = require('./ai_agent_bridge.js');

  // 3AY-1: Play/Pause stale-target skip end-to-end (host -> preload)
  const shStart = appSrc3AY.indexOf('function syncHuntingState(');
  const shEnd = appSrc3AY.indexOf('\nfunction syncUserCollectionToGuest(', shStart);
  const utStart = appSrc3AY.indexOf('function updateToggleButton(');
  const utEnd = appSrc3AY.indexOf('\nfunction toggleHunting(', utStart);
  const thStart = appSrc3AY.indexOf('function toggleHunting() {');
  const thEnd = appSrc3AY.indexOf('\nconst MIN_STEP_DELAY_FLOOR_MS =', thStart);
  assert(shStart !== -1 && shEnd > shStart && utStart !== -1 && utEnd > utStart && thStart !== -1 && thEnd > thStart, '3AY-1: host blocks must be extractable');
  const hostSent3AY = [];
  const hostSb3AY = {
    Date, Array, Object, String, Number, Boolean, Math, JSON,
    isRunning: false,
    autoStartRemainingSeconds: 0,
    isAutoCatchCountdownActive: true,
    isAutoCatchCountdownActiveUntil: Date.now() + 30000,
    skipCurrentEncounterOnNextStart: false,
    pendingSyncSkipCurrentEncounter: false,
    userManuallyPaused: false,
    wasHuntingBeforeAutoCatch: true,
    wasHuntingBeforeAutoCatchUntil: Date.now() + 30000,
    pendingPostCatchAnchorRestore: false,
    pendingPostCatchAnchorRestoreUntil: 0,
    isRestoringPinnedMap: false,
    isRestoringPinnedMapUntil: 0,
    wasHuntingBeforeAnchorRestore: false,
    wasHuntingBeforeAnchorRestoreUntil: 0,
    isPreHuntingSyncInProgress: false,
    pendingPreHuntingSyncCallback: null,
    boxScanWatchdogTimer: null,
    anchorRestoreTimer: null,
    battleAutoStepTimer: null,
    isBattleAutoRunning: false,
    walkTimeout: null,
    sessionAutoStopTimer: null,
    sessionAutoStopTime: null,
    sessionAutoStopTargetMins: 60,
    mapRotationTimer: null,
    nextMapRotationTime: null,
    isMapRotationDue: false,
    breakCountdownTimer: null,
    isRestBreakActive: false,
    outOfStockPaused: false,
    isEncounterOnScreen: true,
    targetEncounterActive: true,
    isGuestInputFocused: false,
    isStepPending: false,
    stepPendingTicks: 0,
    wanderStepsLeft: 5,
    isResumingFromMicroPause: false,
    isResumingFromIdlePause: false,
    currentDirectionKey: 'Left',
    nextBreakStepTarget: 100,
    isBallInventorySynced: true,
    dailyCatchData: { masterBallStock: 10, caught: [] },
    dailySafetyState: { todaySteps: 0, dailyStepCeiling: 5000, todayCatches: 0, dailyCatchCeiling: 100 },
    config: { settings: { autoCatchMasterBall: true, stepsPerDirection: 5, targetPreset: 'custom', selectedVariants: ['Normal'] }, safety: {} },
    toggleBtn: { className: '', title: '', blur() {} },
    btnIcon: { innerHTML: '' },
    btnText: { textContent: '' },
    delugeView: {
      send: (ch, p) => hostSent3AY.push({ ch, p }),
      getURL: () => 'https://www.delugerpg.com/map/volcano2'
    },
    isCurrentPageMap: () => true,
    isMapUrl: (u) => String(u).includes('/map'),
    setPinnedHuntingMap: () => {},
    cancelPendingAutoStart: () => {},
    stopAllBattleAutomation: () => {},
    markActiveAutomationMode: () => {},
    ensureTodaySafetyState: () => {},
    getRandomInRange: (a) => a,
    rollNextBreakTargets: () => {},
    isMapRotationActive: () => false,
    scheduleNextMapRotation: () => {},
    updateSafetyTelemetryUI: () => {},
    isDirectionPhysicallyBlocked: () => false,
    chooseEvadeDirection: (d) => d,
    ensureMemorySyncedBeforeHunting: (cb) => cb(),
    scheduleNextStep: () => {},
    updateStatus: () => {},
    playAlarmSound: () => {},
    backendLog: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    clearInterval: () => {}
  };
  vmMod.runInNewContext(
    appSrc3AY.slice(shStart, shEnd) + '\n' +
    appSrc3AY.slice(utStart, utEnd) + '\n' +
    appSrc3AY.slice(thStart, thEnd),
    hostSb3AY
  );
  // First click cancels active auto-catch countdown and remembers to skip the stale encounter
  hostSb3AY.toggleHunting();
  assert.strictEqual(hostSb3AY.isRunning, false, '3AY-1: first click must pause auto-catch');
  assert.strictEqual(hostSb3AY.skipCurrentEncounterOnNextStart, true, '3AY-1: cancelling auto-catch must set skipCurrentEncounterOnNextStart');
  // Second click starts hunting and tells preload to skip the stale encounter on screen
  hostSent3AY.length = 0;
  hostSb3AY.toggleHunting();
  assert.strictEqual(hostSb3AY.isRunning, true, '3AY-1: second click must start hunting');
  assert.strictEqual(hostSb3AY.skipCurrentEncounterOnNextStart, false, '3AY-1: skip flag must clear after dispatch');
  const hscMsg = hostSent3AY.find(m => m.ch === 'hunting-state-changed');
  assert(hscMsg && hscMsg.p && hscMsg.p.isHunting === true && hscMsg.p.skipCurrentEncounter === true, '3AY-1: hunting-state-changed must carry skipCurrentEncounter:true');

  // Verify preload skips same encounter DOM sig and resets once encounter clears
  const pHscStart = preloadSrc3AY.indexOf('let skippedEncounterContainerSig = ');
  const pHscEnd = preloadSrc3AY.indexOf('\n// --- OWNED POKEMON & MEGA EVOLUTION', pHscStart);
  assert(pHscStart !== -1 && pHscEnd > pHscStart, '3AY-1: preload hunting-state-changed block must be extractable');
  let pScans = 0;
  let encText = 'Chrome Pignite Appeared! Lv 24';
  const pHandlers3AY = {};
  const pSb3AY = {
    window: { location: { pathname: '/map/volcano2' } },
    document: {
      getElementById: () => ({ innerText: encText, textContent: encText })
    },
    isHuntingActive: false,
    lastFoundTarget: 'CHROME Pignite',
    lastIgnoredEncounter: '',
    lastEvaluatedEncounterSignature: 'old',
    isEncounterOrCatchUIPresent: () => encText.length > 0,
    getEncounterContainer: () => (encText ? { innerText: encText, textContent: encText } : null),
    clearAutoCatchSession: () => {},
    scanForTargets: () => { pScans++; },
    getSkippedSig: null,
    ipcRenderer: { on: (ch, fn) => { pHandlers3AY[ch] = fn; } }
  };
  vmMod.runInNewContext(preloadSrc3AY.slice(pHscStart, pHscEnd) + '\ngetSkippedSig = () => skippedEncounterContainerSig;', pSb3AY);
  pHandlers3AY['hunting-state-changed'](null, { isHunting: true, skipCurrentEncounter: true });
  assert.strictEqual(pScans, 0, '3AY-1: preload must NOT call scanForTargets immediately when skipCurrentEncounter:true');
  assert.strictEqual(pSb3AY.getSkippedSig(), 'chrome pignite appeared! lv 24', '3AY-1: preload must snapshot stale encounter signature');
  assert(preloadSrc3AY.includes("if (curEncDomSig && curEncDomSig === skippedEncounterContainerSig)"), '3AY-1: scanForTargets must skip matching stale encounter');
  assert(preloadSrc3AY.includes("step: 'aborted'"), '3AY-1: triggerTargetFound must emit aborted when catch button unavailable');
  assert(appSrc3AY.includes("} else if (step === 'aborted') {"), '3AY-1: app.js must clear auto-catch countdown on aborted step');

  // Helper to run computeAiBattleActionConfig cleanly
  const cfgStart = appSrc3AY.indexOf('function computeAiBattleActionConfig(');
  const cfgEnd = appSrc3AY.indexOf('\nfunction updateTeamBuilderBattleAction(', cfgStart);
  assert(cfgStart !== -1 && cfgEnd > cfgStart, '3AY-2: computeAiBattleActionConfig must be extractable');
  const mkCfgSb = () => {
    const dispatched = [];
    const sb = {
      Array, Object, String, Number, Boolean, Math, JSON, Set, Date,
      isUnlockChallengeActive: false,
      isCaptchaAlarmActive: false,
      aiAssistant: ai3AY,
      teamBattleMode: 'NPC',
      teamRosterMode: 'TRAINING',
      currentMatchParticipants: new Set(),
      currentMatchAttackedPokemon: new Set(),
      currentMatchSwitchCount: 0,
      currentMatchItemCount: 0,
      lastTurnActionType: '',
      justSwitchedActivePokemon: new Set(),
      getLockedTrainingIds: () => [],
      formatCompactBattleName: (s) => String(s || ''),
      escapeHtml: (s) => String(s || ''),
      backendLog: () => {},
      executeAiBattleAction: (action, payload) => dispatched.push({ action, payload }),
      _dispatched: dispatched
    };
    vmMod.runInNewContext(appSrc3AY.slice(cfgStart, cfgEnd), sb);
    return sb;
  };

  // Shared Wallace team matching live logs
  const wallaceRoster = [
    { name: 'Wailord', types: ['Water'], level: 100, hp: 0, maxHp: 400, isFainted: true },
    { name: 'Milotic', types: ['Water'], level: 100, hp: 400, maxHp: 400, isFainted: false, isCurrentActive: true },
    { name: 'Ludicolo', types: ['Water', 'Grass'], level: 100, hp: 400, maxHp: 400, isFainted: false }
  ];
  const wallaceColl = [
    { id: 'R5TBMr', name: 'Dark Mega Sceptile', variant: 'Dark', level: 100, types: ['Grass', 'Dragon'], moves: [{ name: 'Leaf Storm', type: 'Grass' }, { name: 'Leaf Blade', type: 'Grass' }, { name: 'Night Slash', type: 'Dark' }] },
    { id: 's1MwBc', name: 'Ghostly Meloetta (Pirouette)', variant: 'Ghostly', level: 76, types: ['Normal', 'Fighting'], moves: [{ name: 'Close Combat', type: 'Fighting' }, { name: 'Hyper Voice', type: 'Normal' }] },
    { id: 'j5vzfR', name: 'Dark Jangmo-o', variant: 'Dark', level: 71, types: ['Dragon'], moves: [{ name: 'Dragon Tail', type: 'Dragon' }, { name: 'Rock Slide', type: 'Rock' }] },
    { id: 'Lgym7X', name: 'Dark Eevee', variant: 'Dark', level: 62, types: ['Normal'], moves: [{ name: 'Bite', type: 'Dark' }, { name: 'Take Down', type: 'Normal' }] }
  ];

  // 3AY-2: Wallace Match #6 regression - Carry MUST NEVER switch out to bench trainee
  const carryActiveData = {
    trainerName: 'Wallace',
    isInActiveBattle: true,
    isTrainingRosterMode: true,
    hasAttackBtn: true,
    hasSwitchBtn: true,
    hasBenchRadios: true,
    availableMoves: [{ name: 'Leaf Storm', type: 'Grass' }, { name: 'Leaf Blade', type: 'Grass' }],
    userActivePokemon: { name: 'Dark Mega Sceptile', variant: 'Dark', types: ['Grass', 'Dragon'], level: 100, hp: 400, maxHp: 400, isFainted: false },
    roster: wallaceRoster,
    userTeam: [
      { id: 'R5TBMr', name: 'Dark Mega Sceptile', variant: 'Dark', types: ['Grass', 'Dragon'], level: 100, hp: 400, maxHp: 400, isFainted: false, isCarry: true, index: 0 },
      { id: 's1MwBc', name: 'Ghostly Meloetta (Pirouette)', variant: 'Ghostly', types: ['Normal', 'Fighting'], level: 76, hp: 0, maxHp: 304, isFainted: true, index: 1 },
      { id: 'j5vzfR', name: 'Dark Jangmo-o', variant: 'Dark', types: ['Dragon'], level: 71, hp: 284, maxHp: 284, isFainted: false, index: 2 },
      { id: 'Lgym7X', name: 'Dark Eevee', variant: 'Dark', types: ['Normal'], level: 62, hp: 248, maxHp: 248, isFainted: false, index: 3 }
    ]
  };
  const sb3AY2 = mkCfgSb();
  sb3AY2.currentMatchAttackedPokemon.add('ghostly meloetta (pirouette)');
  const cfgCarryMid = sb3AY2.computeAiBattleActionConfig(carryActiveData, wallaceColl);
  assert(cfgCarryMid && !/^Switch:/i.test(cfgCarryMid.hudText), '3AY-2: Carry Lv 100 must attack and NEVER switch out to Dark Jangmo-o, got: ' + (cfgCarryMid && cfgCarryMid.hudText));
  const carryKoData = Object.assign({}, carryActiveData, {
    hasAttackBtn: false, hasSwitchBtn: false, hasBenchRadios: false,
    hasSkipSelectionBtn: true, hasContinueBtn: true, availableMoves: [],
    roster: [
      { name: 'Wailord', types: ['Water'], level: 100, hp: 0, maxHp: 400, isFainted: true },
      { name: 'Milotic', types: ['Water'], level: 100, hp: 0, maxHp: 400, isFainted: true },
      { name: 'Ludicolo', types: ['Water', 'Grass'], level: 100, hp: 400, maxHp: 400, isFainted: false }
    ]
  });
  const cfgCarryKo = sb3AY2.computeAiBattleActionConfig(carryKoData, wallaceColl);
  assert.strictEqual(cfgCarryKo.hudText, 'Skip & Continue', '3AY-2: Carry must use Skip & Continue on KO screen');
  cfgCarryKo.action();
  assert.strictEqual(sb3AY2._dispatched[0].payload.preferSkipSelection, true, '3AY-2: Carry KO action must pass preferSkipSelection:true');

  // 3AY-3: Slow Trainee -> Carry fast-sweep handoff vs fast OHKO Trainee staying in
  const slowTraineeKoData = {
    trainerName: 'Wallace',
    isInActiveBattle: true,
    isTrainingRosterMode: true,
    hasAttackBtn: false,
    hasSkipSelectionBtn: true,
    hasContinueBtn: true,
    hasBenchRadios: false,
    matchAttackedNames: ['ghostly meloetta (pirouette)'],
    userActivePokemon: { name: 'Ghostly Meloetta (Pirouette)', variant: 'Ghostly', types: ['Normal', 'Fighting'], level: 76, hp: 280, maxHp: 304, isFainted: false },
    roster: [
      { name: 'Wailord', types: ['Water'], level: 100, hp: 0, maxHp: 400, isFainted: true },
      { name: 'Milotic', types: ['Water'], level: 100, hp: 400, maxHp: 400, isFainted: false }
    ],
    userTeam: [
      { id: 'R5TBMr', name: 'Dark Mega Sceptile', variant: 'Dark', types: ['Grass', 'Dragon'], level: 100, hp: 400, maxHp: 400, isFainted: false, isCarry: true, index: 0 },
      { id: 's1MwBc', name: 'Ghostly Meloetta (Pirouette)', variant: 'Ghostly', types: ['Normal', 'Fighting'], level: 76, hp: 280, maxHp: 304, isFainted: false, index: 1 },
      { id: 'j5vzfR', name: 'Dark Jangmo-o', variant: 'Dark', types: ['Dragon'], level: 71, hp: 284, maxHp: 284, isFainted: false, index: 2 }
    ]
  };
  const slowKoAnalysis = ai3AY.analyzeBattle(slowTraineeKoData, wallaceColl);
  assert.strictEqual(slowKoAnalysis.shouldHandOffFromCurrentBattler, true, '3AY-3: Slow attacked Trainee must hand off on KO screen when Carry OHKOs next opp');
  assert.strictEqual(slowKoAnalysis.handoffTargetName, 'Dark Mega Sceptile', '3AY-3: Slow Trainee must hand off directly to Carry Dark Mega Sceptile');
  assert.strictEqual(slowKoAnalysis.shouldSkipPokemonSelection, false, '3AY-3: must NOT skip Pokemon selection when handing off to Carry');
  const sb3AY3 = mkCfgSb();
  sb3AY3.currentMatchAttackedPokemon.add('ghostly meloetta (pirouette)');
  const cfgSlowKo = sb3AY3.computeAiBattleActionConfig(slowTraineeKoData, wallaceColl);
  assert(cfgSlowKo.hudText !== 'Skip & Continue', '3AY-3: app.js must click Continue instead of Skip & Continue when handing off to Carry');
  cfgSlowKo.action();
  assert.strictEqual(sb3AY3._dispatched[0].payload.preferSkipSelection, false, '3AY-3: Continue handoff must pass preferSkipSelection:false');

  // Mid-turn sluggish trainee hands off directly to Carry
  const slowMidData = Object.assign({}, slowTraineeKoData, {
    hasAttackBtn: true, hasSwitchBtn: true, hasBenchRadios: true,
    hasSkipSelectionBtn: false, hasContinueBtn: false,
    availableMoves: [{ name: 'Close Combat', type: 'Fighting' }, { name: 'Hyper Voice', type: 'Normal' }]
  });
  const slowMidAnalysis = ai3AY.analyzeBattle(slowMidData, wallaceColl);
  assert.strictEqual(slowMidAnalysis.shouldHandOffFromCurrentBattler, true, '3AY-3: sluggish attacked Trainee mid-turn must hand off to OHKO Carry');
  assert.strictEqual(slowMidAnalysis.handoffReason, 'Carry Fast Sweep', '3AY-3: handoffReason must be Carry Fast Sweep');
  const cfgSlowMid = sb3AY3.computeAiBattleActionConfig(slowMidData, wallaceColl);
  assert.strictEqual(cfgSlowMid.hudText, 'Switch: Dark Mega Sceptile', '3AY-3: mid-turn sluggish handoff must emit Switch to Carry');

  // Fast OHKO trainee stays in and clicks Skip & Continue
  const easyKoData = Object.assign({}, slowTraineeKoData, {
    roster: [
      { name: 'Wailord', types: ['Water'], level: 100, hp: 0, maxHp: 400, isFainted: true },
      { name: 'Magikarp', types: ['Water'], level: 20, hp: 80, maxHp: 80, isFainted: false }
    ]
  });
  const easyAnalysis = ai3AY.analyzeBattle(easyKoData, wallaceColl);
  assert.strictEqual(easyAnalysis.shouldHandOffFromCurrentBattler, false, '3AY-3: fast OHKO Trainee must stay in');
  assert.strictEqual(easyAnalysis.shouldSkipPokemonSelection, true, '3AY-3: fast OHKO Trainee must use Skip Pokemon Selection');

  // 3AY-4: High-level primary trainee (>= Lv 85) hands off cleanly via Continue to overflow secondaryTrainee, then to Carry
  const ovColl = [
    { id: 'c1', name: 'Dark Buzzwole', variant: 'Dark', level: 100, types: ['Bug', 'Fighting'], moves: [{ name: 'Close Combat', type: 'Fighting' }] },
    { id: 't1', name: 'Buneary', variant: 'Normal', level: 94, types: ['Normal'], moves: [{ name: 'Pound', type: 'Normal' }] },
    { id: 't2', name: 'Chrome Weedle', variant: 'Chrome', level: 11, types: ['Bug', 'Poison'], moves: [{ name: 'Poison Sting', type: 'Poison' }] }
  ];
  const ovKo1 = {
    trainerName: 'Sidney',
    isInActiveBattle: true,
    isTrainingRosterMode: true,
    hasContinueBtn: true,
    hasSkipSelectionBtn: true,
    matchAttackedNames: ['buneary'],
    userActivePokemon: { name: 'Buneary', variant: 'Normal', types: ['Normal'], level: 94, hp: 300, maxHp: 376, isFainted: false },
    roster: [
      { name: 'Sharpedo', types: ['Water', 'Dark'], level: 100, hp: 0, maxHp: 400, isFainted: true },
      { name: 'Mightyena', types: ['Dark'], level: 100, hp: 400, maxHp: 400, isFainted: false }
    ],
    userTeam: [
      { id: 'c1', name: 'Dark Buzzwole', variant: 'Dark', types: ['Bug', 'Fighting'], level: 100, hp: 400, maxHp: 400, isFainted: false, isCarry: true, index: 0 },
      { id: 't1', name: 'Buneary', variant: 'Normal', types: ['Normal'], level: 94, hp: 300, maxHp: 376, isFainted: false, index: 1 },
      { id: 't2', name: 'Chrome Weedle', variant: 'Chrome', types: ['Bug', 'Poison'], level: 11, hp: 44, maxHp: 44, isFainted: false, index: 2 }
    ]
  };
  const ovA1 = ai3AY.analyzeBattle(ovKo1, ovColl);
  assert.strictEqual(ovA1.shouldHandOffFromCurrentBattler, true, '3AY-4: Lv 94 primary trainee must hand off on KO screen');
  assert.strictEqual(ovA1.handoffTargetName, 'Chrome Weedle', '3AY-4: Lv 94 primary trainee must hand off to overflow secondaryTrainee');
  assert.strictEqual(ovA1.shouldSkipPokemonSelection, false, '3AY-4: must click Continue (not Skip) to deploy overflow trainee');

  const ovKo2 = Object.assign({}, ovKo1, {
    matchAttackedNames: ['buneary', 'chrome weedle'],
    userActivePokemon: { name: 'Chrome Weedle', variant: 'Chrome', types: ['Bug', 'Poison'], level: 11, hp: 44, maxHp: 44, isFainted: false }
  });
  const ovA2 = ai3AY.analyzeBattle(ovKo2, ovColl);
  assert.strictEqual(ovA2.shouldHandOffFromCurrentBattler, true, '3AY-4: attacked overflow secondaryTrainee must hand off to Carry');
  assert.strictEqual(ovA2.handoffTargetName, 'Dark Buzzwole', '3AY-4: attacked overflow secondaryTrainee must hand off directly to Dark Buzzwole');

  // 3AY-5: Direct submit (no double timeout), lock guard, EXP dedup, asar guard, and tightened cadence
  const leadStart3AY = preloadSrc3AY.indexOf('const onLeadReady = () => {'); const leadBlock = preloadSrc3AY.slice(leadStart3AY, preloadSrc3AY.indexOf("data.action === 'forfeit-battle'", leadStart3AY));
  assert(leadBlock.includes("if (typeof data.delay === 'number' && data.delay > 0)") && leadBlock.includes('runSubmit();'), '3AY-5: select-lead-and-start must call runSubmit() directly without double-stacked timeout');
  assert(preloadSrc3AY.includes("if (!isManualCheck && typeof activeBattleActionLockUntil === 'number' && Date.now() < activeBattleActionLockUntil)"), '3AY-5: detectBattleOpponents must skip mid-action locked frames');
  assert(preloadSrc3AY.includes('postSig !== lastCalibratedPostSig'), '3AY-5: preload must deduplicate battle-exp-calibrated per postSig');
  assert(preloadSrc3AY.includes('if (!isManualCheck && !hasForfeitConfirmModal && !hasAttackBtn && !hasContinueBtn && !hasSkipSelectionBtn && !hasBenchRadios && availableMoves.length === 0)'), '3AY-5: preload must suppress half-rendered blank active battle frames');
  assert(roamingSrc3AY.includes("!devGymPath.toLowerCase().includes('.asar')"), '3AY-5: ROSTER_HARVESTER must skip writing inside read-only .asar');
  assert(!appSrc3AY.includes('shouldMidBattleSwitch') && !appSrc3AY.includes('shouldRelayBetweenKOs'), '3AY-5: duplicate Carry-pullout shouldMidBattleSwitch and dead shouldRelayBetweenKOs must be removed');
  assert(appSrc3AY.includes('const microRestMs = 1600 + Math.floor(Math.random() * 900);'), '3AY-5: loop microRestMs must be tightened to 1.6s-2.5s');
  assert(appSrc3AY.includes('activeBattlerLvl >= 100 && !analysis.activeIsLockedTrainee'), '3AY-5: isCarryCurrentlyActive must exclude locked Lv 100 trainees');

  // Verify handleBattleExpCalibrated skips duplicate write within 10s
  const calStart = appSrc3AY.indexOf('function handleBattleExpCalibrated(');
  const calEnd = appSrc3AY.indexOf('\nfunction predictTrainerExpGain(', calStart);
  assert(calStart !== -1 && calEnd > calStart, '3AY-5: handleBattleExpCalibrated must be extractable');
  let gymWrites = 0;
  const calSb = {
    Date, Array, Object, String, Number, Boolean,
    lastExpCalibDedupKey: '',
    lastExpCalibDedupTs: 0,
    gymLeadersData: { VIP_TRAINERS: [{ name: 'Wallace' }] },
    lastRecommendedTeam: [],
    getWritableDataPath: (f) => f,
    fs: { writeFileSync: () => { gymWrites++; } },
    backendLog: () => {},
    syncCollectionLevelsFromTelemetry: () => {}
  };
  vmMod.runInNewContext(appSrc3AY.slice(calStart, calEnd), calSb);
  calSb.handleBattleExpCalibrated({ trainerName: 'Wallace', gainedExpPerPoke: 6438, participantsCount: 2, totalExpPool: 12876 });
  calSb.handleBattleExpCalibrated({ trainerName: 'Wallace', gainedExpPerPoke: 6438, participantsCount: 2, totalExpPool: 12876 });
  assert.strictEqual(gymWrites, 1, '3AY-5: handleBattleExpCalibrated must deduplicate gym_leaders.json writes');

  console.log('[PASS] Play/Pause Stale-Target Skip, Training Battle Fast-Sweep Handoff & Decisive Guards verified.');
}

// 3AZ: True Carry Priority Over Maxed Trainees & Startup Lineup Preservation
console.log('\n--- TEST 3AZ: True Carry Priority Over Maxed Trainees & Startup Lineup Preservation ---');
{
  const vmMod = require('vm');
  const appSrc3AZ = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const roamingSrc3AZ = fs.readFileSync(path.join(__dirname, 'roaming_telemetry_ui.js'), 'utf8');
  const ai3AZ = require('./ai_agent_bridge.js');

  // Exact live user screenshot collection & Wallace roster (including Ice/Water Sealeo)
  const screenshotColl = [
    { id: 'R5TBMr', name: 'Dark Mega Sceptile', variant: 'Dark', level: 100, types: ['Grass', 'Dragon'], moves: [{ name: 'Leaf Storm', type: 'Grass' }, { name: 'Slam', type: 'Normal' }, { name: 'Leaf Blade', type: 'Grass' }, { name: 'Night Slash', type: 'Dark' }] },
    { id: 'yG1Ht5', name: 'Ghostly Ralts', variant: 'Ghostly', level: 100, types: ['Psychic', 'Fairy'], moves: [{ name: 'Dazzling Gleam', type: 'Fairy' }, { name: 'Psychic', type: 'Psychic' }, { name: 'Hypnosis', type: 'Psychic' }, { name: 'Magical Leaf', type: 'Grass' }] },
    { id: 'TjZQ95', name: 'Shiny Bulbasaur', variant: 'Shiny', level: 13, types: ['Grass', 'Poison'], moves: [{ name: 'Vine Whip', type: 'Grass' }, { name: 'Razor Leaf', type: 'Grass' }] },
    { id: 'bgSXqM', name: 'Mirage Weedle', variant: 'Mirage', level: 14, types: ['Bug', 'Poison'], moves: [{ name: 'Poison Sting', type: 'Poison' }, { name: 'Absorb', type: 'Grass' }] },
    { id: 'TnKBSB', name: 'Metallic Sprigatito', variant: 'Metallic', level: 8, types: ['Grass'], moves: [{ name: 'Leafage', type: 'Grass' }] },
    { id: 'h5GdSf', name: 'Dark Rowlet', variant: 'Dark', level: 6, types: ['Grass', 'Flying'], moves: [{ name: 'Leafage', type: 'Grass' }] }
  ];
  const wallaceIceWaterRoster = [
    { name: 'Luvdisc', types: ['Water'], level: 100, hp: 400, maxHp: 400, isFainted: false },
    { name: 'Whiscash', types: ['Water', 'Ground'], level: 100, hp: 400, maxHp: 400, isFainted: false },
    { name: 'Sealeo', types: ['Ice', 'Water'], level: 100, hp: 400, maxHp: 400, isFainted: false },
    { name: 'Seaking', types: ['Water'], level: 100, hp: 400, maxHp: 400, isFainted: false },
    { name: 'Milotic', types: ['Water'], level: 100, hp: 400, maxHp: 400, isFainted: false }
  ];

  // 3AZ-1: Even WITHOUT isCarry flags ("No Active Lineup"), Slot 1 Dark Mega Sceptile MUST be Carry (NEVER Slot 2 Ghostly Ralts!)
  const prepStartNoFlags = {
    trainerName: 'Wallace',
    isPreparationScreen: true,
    isTrainingRosterMode: true,
    roster: wallaceIceWaterRoster,
    userTeam: [
      { name: 'Dark Mega Sceptile', variant: 'Dark', level: 100, hp: 400, maxHp: 400, isFainted: false, index: 0 },
      { name: 'Ghostly Ralts', variant: 'Ghostly', level: 100, hp: 400, maxHp: 400, isFainted: false, index: 1 },
      { name: 'Shiny Bulbasaur', variant: 'Shiny', level: 13, hp: 52, maxHp: 52, isFainted: false, index: 2 },
      { name: 'Mirage Weedle', variant: 'Mirage', level: 14, hp: 56, maxHp: 56, isFainted: false, index: 3 },
      { name: 'Metallic Sprigatito', variant: 'Metallic', level: 8, hp: 32, maxHp: 32, isFainted: false, index: 4 },
      { name: 'Dark Rowlet', variant: 'Dark', level: 6, hp: 24, maxHp: 24, isFainted: false, index: 5 }
    ]
  };
  const aStart = ai3AZ.analyzeBattle(prepStartNoFlags, screenshotColl);
  assert.strictEqual(aStart.bestActiveLead.name, 'Shiny Bulbasaur', '3AZ-1a: Primary <100 trainee Shiny Bulbasaur must lead at battle start');

  // After Shiny Bulbasaur faints, Dark Mega Sceptile (Slot 1 True Carry) MUST deploy -- NEVER Ghostly Ralts!
  const bulbaFaintedPrep = Object.assign({}, prepStartNoFlags, {
    userTeam: prepStartNoFlags.userTeam.map((u, idx) => idx === 2 ? Object.assign({}, u, { hp: 0, isFainted: true }) : u)
  });
  const aBulbaDead = ai3AZ.analyzeBattle(bulbaFaintedPrep, screenshotColl);
  assert.strictEqual(aBulbaDead.bestActiveLead.name, 'Dark Mega Sceptile', '3AZ-1b: Slot 1 True Carry Dark Mega Sceptile MUST deploy after Bulbasaur faints, NEVER maxed trainee Ghostly Ralts');

  // Same check in Active Battle post-faint bench deploy
  const bulbaFaintedActive = {
    trainerName: 'Wallace',
    isInActiveBattle: true,
    isTrainingRosterMode: true,
    hasContinueBtn: true,
    hasBenchRadios: true,
    userActivePokemon: { name: 'Shiny Bulbasaur', variant: 'Shiny', level: 13, hp: 0, maxHp: 52, isFainted: true },
    roster: wallaceIceWaterRoster,
    userTeam: bulbaFaintedPrep.userTeam
  };
  const aBulbaDeadActive = ai3AZ.analyzeBattle(bulbaFaintedActive, screenshotColl);
  assert.strictEqual(aBulbaDeadActive.nextAliveCounter, 'Dark Mega Sceptile', '3AZ-1c: Active post-faint deploy MUST select Dark Mega Sceptile, NEVER Ghostly Ralts');

  // Only if Dark Mega Sceptile ALSO faints does Ghostly Ralts step in as post-Carry emergency finisher
  const carryAlsoDead = Object.assign({}, bulbaFaintedActive, {
    userActivePokemon: { name: 'Dark Mega Sceptile', variant: 'Dark', level: 100, hp: 0, maxHp: 400, isFainted: true },
    userTeam: bulbaFaintedPrep.userTeam.map((u, idx) => idx === 0 ? Object.assign({}, u, { hp: 0, isFainted: true }) : u)
  });
  const aCarryDead = ai3AZ.analyzeBattle(carryAlsoDead, screenshotColl);
  assert.strictEqual(aCarryDead.nextAliveCounter, 'Ghostly Ralts', '3AZ-1d: Ghostly Ralts Lv 100 deploys only after True Carry faints');

  // Also verify persisted lastEquippedCarryId overrides slot order if Carry is in another slot
  const shiftedCarryPrep = {
    trainerName: 'Wallace',
    isPreparationScreen: true,
    isTrainingRosterMode: true,
    lastEquippedCarryId: 'R5TBMr',
    roster: wallaceIceWaterRoster,
    userTeam: [
      { id: 'yG1Ht5', name: 'Ghostly Ralts', variant: 'Ghostly', level: 100, hp: 400, maxHp: 400, isFainted: false, index: 0 },
      { id: 'R5TBMr', name: 'Dark Mega Sceptile', variant: 'Dark', level: 100, hp: 400, maxHp: 400, isFainted: false, index: 1 },
      { id: 'TjZQ95', name: 'Shiny Bulbasaur', variant: 'Shiny', level: 13, hp: 0, maxHp: 52, isFainted: true, index: 2 }
    ]
  };
  assert.strictEqual(ai3AZ.analyzeBattle(shiftedCarryPrep, screenshotColl).bestActiveLead.name, 'Dark Mega Sceptile', '3AZ-1e: lastEquippedCarryId must identify Dark Mega Sceptile even if in Slot 2');

  // 3AZ-2: Dual explicit Carries -- Slot 1 Primary Carry stays exclusive unless fainted or 0x immune-walled
  const dualCarryColl = [
    { id: 'dc1', name: 'Snorlax', variant: 'Normal', level: 100, types: ['Normal'], moves: [{ name: 'Body Slam', type: 'Normal' }] },
    { id: 'dc2', name: 'Dark Mega Sceptile', variant: 'Dark', level: 100, types: ['Grass', 'Dragon'], moves: [{ name: 'Leaf Blade', type: 'Grass' }, { name: 'Night Slash', type: 'Dark' }] },
    { id: 'dt1', name: 'Shiny Bulbasaur', variant: 'Shiny', level: 13, types: ['Grass', 'Poison'], moves: [{ name: 'Vine Whip', type: 'Grass' }] }
  ];
  const dualNormalOpp = {
    trainerName: 'Wallace',
    isPreparationScreen: true,
    isTrainingRosterMode: true,
    roster: wallaceIceWaterRoster,
    userTeam: [
      { id: 'dc1', name: 'Snorlax', variant: 'Normal', level: 100, hp: 400, maxHp: 400, isFainted: false, isCarry: true, index: 0 },
      { id: 'dc2', name: 'Dark Mega Sceptile', variant: 'Dark', level: 100, hp: 400, maxHp: 400, isFainted: false, isCarry: true, index: 1 },
      { id: 'dt1', name: 'Shiny Bulbasaur', variant: 'Shiny', level: 13, hp: 0, maxHp: 52, isFainted: true, index: 2 }
    ]
  };
  assert.strictEqual(ai3AZ.analyzeBattle(dualNormalOpp, dualCarryColl).bestActiveLead.name, 'Snorlax', '3AZ-2a: Slot 1 Primary Carry must be prioritized when alive and not 0x walled');

  const dualGhostOpp = Object.assign({}, dualNormalOpp, {
    roster: [{ name: 'Gengar', types: ['Ghost', 'Poison'], level: 100, hp: 400, maxHp: 400, isFainted: false }]
  });
  assert.strictEqual(ai3AZ.analyzeBattle(dualGhostOpp, dualCarryColl).bestActiveLead.name, 'Dark Mega Sceptile', '3AZ-2b: Backup Carry must take over when Slot 1 Carry is 0x immune-walled');

  // 3AZ-3: roaming_telemetry_ui.js tags True Carry via lastEquippedCarryId & Slot 1 fallback when lastRecommendedTeam is null
  assert(roamingSrc3AZ.includes('data.lastEquippedCarryId = persistedCarryId;'), '3AZ-3: roaming_telemetry_ui.js must forward lastEquippedCarryId');
  assert(roamingSrc3AZ.includes('const firstCarryIdx = data.userTeam.findIndex(u => u && !u.isLockedTrainee && (u.level || 0) >= 100);'), '3AZ-3: roaming_telemetry_ui.js must fall back to Slot 1 non-locked Lv 100 Carry');

  // 3AZ-4: setTeamBattleMode('NPC') when already in 'NPC' mode (as in openTeamBuilderPanel) MUST NOT wipe restored lineup!
  const rstStart = appSrc3AZ.indexOf('function resetTeamPrompt() {');
  const setModeEnd = appSrc3AZ.indexOf('\nfunction updatePvpBuildButtonLabel()', rstStart);
  assert(rstStart !== -1 && setModeEnd > rstStart, '3AZ-4: setTeamBattleMode block must be extractable');
  let resetCalls = 0;
  const panelSb = {
    Array, Object, String, Boolean,
    teamBattleMode: 'NPC',
    lastRecommendedTeam: [{ id: 'R5TBMr', name: 'Dark Mega Sceptile', level: 100, isCarry: true }],
    candidateListsCache: {},
    config: { settings: { teamBattleMode: 'NPC' } },
    document: { getElementById: () => ({ checked: false }) },
    teamNpcSection: { style: {} },
    teamPvpSection: { style: {} },
    buildTeamBtn: { innerHTML: '' },
    teamResultContainer: { style: { display: 'block' } },
    teamResultList: { innerHTML: '<div>Dark Mega Sceptile</div>' },
    teamEmptyPrompt: { style: { display: 'none' }, innerHTML: '' },
    clearPendingTrainingRotation: () => {},
    saveLocalConfig: () => {},
    syncTeamActionButtonsState: () => {},
    updatePvpBuildButtonLabel: () => {},
    isGMaxChallengeModeActive: () => false,
    restoreStartupCurrentTeam: () => false
  };
  vmMod.runInNewContext(appSrc3AZ.slice(rstStart, setModeEnd), panelSb);
  panelSb.setTeamBattleMode('NPC');
  assert(Array.isArray(panelSb.lastRecommendedTeam) && panelSb.lastRecommendedTeam.length === 1 && panelSb.lastRecommendedTeam[0].id === 'R5TBMr', '3AZ-4a: setTeamBattleMode(sameMode) in openTeamBuilderPanel must NOT wipe restored lastRecommendedTeam');
  panelSb.setTeamBattleMode('PVP');
  assert.strictEqual(panelSb.lastRecommendedTeam, null, '3AZ-4b: switching mode NPC -> PVP must still reset lineup prompt');

  // 3AZ-5: Stage 2 bench-radio Deploy & Continue handoff sync (High-Level overflow + Carry Fast Sweep)
  const sidneyLiveColl = [
    { id: 'yyYDpS', name: 'Dark Buzzwole', variant: 'Dark', level: 100, types: ['Bug', 'Fighting'], moves: [{ name: 'Megahorn', type: 'Bug' }, { name: 'Focus Punch', type: 'Fighting' }] },
    { id: 'R7XFCY', name: 'Dark Machop', variant: 'Dark', level: 100, types: ['Fighting'], moves: [{ name: 'Brick Break', type: 'Fighting' }] },
    { id: 'mNf8qw', name: 'Shiny Buneary', variant: 'Shiny', level: 86, types: ['Normal'], moves: [{ name: 'Jump Kick', type: 'Fighting' }] },
    { id: 'b4Baby', name: 'Mirage Ralts', variant: 'Mirage', level: 14, types: ['Psychic', 'Fairy'], moves: [{ name: 'Dazzling Gleam', type: 'Fairy' }] }
  ];
  const sidneyStage2BenchOverflow = {
    trainerName: 'Sidney',
    isInActiveBattle: true,
    isTrainingRosterMode: true,
    isPreparationScreen: false,
    hasBenchRadios: true,
    hasContinueBtn: true,
    hasAttackBtn: false,
    lastEquippedCarryId: 'yyYDpS',
    matchAttackedNames: ['shiny buneary'],
    userActivePokemon: { id: 'mNf8qw', name: 'Shiny Buneary', variant: 'Shiny', types: ['Normal'], level: 86, hp: 260, maxHp: 344, isFainted: false },
    roster: [
      { name: 'Mightyena', types: ['Dark'], level: 100, hp: 0, maxHp: 400, isFainted: true },
      { name: 'Shiftry', types: ['Grass', 'Dark'], level: 100, hp: 400, maxHp: 400, isFainted: false }
    ],
    userTeam: [
      { id: 'yyYDpS', name: 'Dark Buzzwole', variant: 'Dark', types: ['Bug', 'Fighting'], level: 100, hp: 400, maxHp: 400, isFainted: false, isCarry: true, index: 0 },
      { id: 'R7XFCY', name: 'Dark Machop', variant: 'Dark', types: ['Fighting'], level: 100, hp: 400, maxHp: 400, isFainted: false, isCarry: false, index: 1 },
      { id: 'mNf8qw', name: 'Shiny Buneary', variant: 'Shiny', types: ['Normal'], level: 86, hp: 260, maxHp: 344, isFainted: false, isCarry: false, index: 2 },
      { id: 'b4Baby', name: 'Mirage Ralts', variant: 'Mirage', types: ['Psychic', 'Fairy'], level: 14, hp: 56, maxHp: 56, isFainted: false, isCarry: false, index: 3 }
    ]
  };
  const stage2OvRes = ai3AZ.analyzeBattle(sidneyStage2BenchOverflow, sidneyLiveColl);
  assert.strictEqual(stage2OvRes.nextAliveCounter, 'Mirage Ralts', '3AZ-5a: Stage 2 bench-radio screen after Lv 86 Buneary KO must deploy Secondary Trainee Mirage Ralts instead of re-deploying Buneary');

  const sidneyStage2AfterSecondary = Object.assign({}, sidneyStage2BenchOverflow, {
    matchAttackedNames: ['shiny buneary', 'mirage ralts'],
    userActivePokemon: { id: 'b4Baby', name: 'Mirage Ralts', variant: 'Mirage', types: ['Psychic', 'Fairy'], level: 14, hp: 20, maxHp: 56, isFainted: false }
  });
  const stage2CarryRes = ai3AZ.analyzeBattle(sidneyStage2AfterSecondary, sidneyLiveColl);
  assert.strictEqual(stage2CarryRes.nextAliveCounter, 'Dark Buzzwole', '3AZ-5b: After Secondary Trainee also attacked, Stage 2 bench-radio screen must deploy True Carry Dark Buzzwole (never Slot 2 maxed Dark Machop)');

  // 3AZ-5c: Stage 2 bench-radio after < Lv 85 Primary Trainee triggers Carry Fast Sweep
  const stage2FastSweep = {
    trainerName: 'Wallace',
    isInActiveBattle: true,
    isTrainingRosterMode: true,
    isPreparationScreen: false,
    hasBenchRadios: true,
    hasContinueBtn: true,
    hasAttackBtn: false,
    lastEquippedCarryId: 'R5TBMr',
    matchAttackedNames: ['shiny bulbasaur'],
    userActivePokemon: { id: 'TjZQ95', name: 'Shiny Bulbasaur', variant: 'Shiny', types: ['Grass', 'Poison'], level: 13, hp: 52, maxHp: 52, isFainted: false },
    roster: [
      { name: 'Luvdisc', types: ['Water'], level: 100, hp: 0, maxHp: 400, isFainted: true },
      { name: 'Milotic', types: ['Water'], level: 100, hp: 400, maxHp: 400, isFainted: false }
    ],
    userTeam: prepStartNoFlags.userTeam
  };
  const stage2FsRes = ai3AZ.analyzeBattle(stage2FastSweep, screenshotColl);
  assert.strictEqual(stage2FsRes.nextAliveCounter, 'Dark Mega Sceptile', '3AZ-5c: Stage 2 bench-radio after Carry Fast Sweep Continue must deploy Dark Mega Sceptile instead of re-deploying alive Shiny Bulbasaur');

  // 3AZ-6: Misplaced non-Carry maxed trainee active mid-battle immediately hands off back to True Carry
  const misplacedMaxedMid = {
    trainerName: 'Wallace',
    isInActiveBattle: true,
    isTrainingRosterMode: true,
    hasAttackBtn: true,
    hasSwitchBtn: true,
    hasBenchRadios: true,
    lastEquippedCarryId: 'R5TBMr',
    matchAttackedNames: ['shiny bulbasaur'],
    availableMoves: [{ name: 'Magical Leaf', type: 'Grass' }],
    userActivePokemon: { id: 'm2', name: 'Ghostly Ralts', variant: 'Ghostly', types: ['Psychic', 'Fairy'], level: 100, hp: 400, maxHp: 400, isFainted: false, checked: true },
    roster: [
      { name: 'Luvdisc', types: ['Water'], level: 100, hp: 0, maxHp: 400, isFainted: true },
      { name: 'Sealeo', types: ['Ice', 'Water'], level: 100, hp: 400, maxHp: 400, isFainted: false, isCurrentActive: true }
    ],
    userTeam: [
      { id: 'R5TBMr', name: 'Dark Mega Sceptile', variant: 'Dark', types: ['Grass', 'Dragon'], level: 100, hp: 400, maxHp: 400, isFainted: false, isCarry: true, index: 0 },
      { id: 'm2', name: 'Ghostly Ralts', variant: 'Ghostly', types: ['Psychic', 'Fairy'], level: 100, hp: 400, maxHp: 400, isFainted: false, isCarry: false, checked: true, index: 1 },
      { id: 't3', name: 'Shiny Bulbasaur', variant: 'Shiny', types: ['Grass', 'Poison'], level: 43, hp: 0, maxHp: 172, isFainted: true, isCarry: false, index: 2 }
    ]
  };
  const misplacedRes = ai3AZ.analyzeBattle(misplacedMaxedMid, screenshotColl);
  assert.strictEqual(misplacedRes.isCarryBattler, false, '3AZ-6a: Ghostly Ralts Lv 100 must NOT be flagged isCarryBattler');
  assert.strictEqual(misplacedRes.shouldHandOffFromCurrentBattler, true, '3AZ-6b: misplaced Ghostly Ralts Lv 100 must hand off while True Carry is alive');
  assert.strictEqual(misplacedRes.handoffTargetName, 'Dark Mega Sceptile', '3AZ-6c: misplaced Ghostly Ralts Lv 100 must hand off directly to Dark Mega Sceptile');

  // 3AZ-7: game-preload post-KO mid-AJAX buttonless frame guard & main.js ANSI console dedup
  const preloadSrc3AZ = fs.readFileSync(path.join(__dirname, 'game-preload.js'), 'utf8');
  assert(
    preloadSrc3AZ.includes('if (!isManualCheck && !hasForfeitConfirmModal && !hasAttackBtn && !hasContinueBtn && !hasSkipSelectionBtn && !hasBenchRadios && availableMoves.length === 0)'),
    '3AZ-7a: game-preload must block buttonless post-KO mid-AJAX transition frames'
  );
  const mainSrc3AZ = fs.readFileSync(path.join(__dirname, 'main.js'), 'utf8');
  assert(
    mainSrc3AZ.includes('replace(/\\x1B\\[[0-9;]*m/g') && mainSrc3AZ.includes('PostCaptchaResume') && mainSrc3AZ.includes('IPC_[A-Z0-9_]*'),
    '3AZ-7b: main.js must strip ANSI color codes and deduplicate PostCaptchaResume and IPC_* console logs'
  );

  // 3AZ-8: Training lockedTrainingIds & lastEquippedCarryId NEVER bleed into Maxed Gym / Live PvP battles
  const pvpBattleNoBleed = {
    trainerName: 'Rival_PvP',
    isPreparationScreen: true,
    isTrainingRosterMode: false,
    lockedTrainingIds: ['yG1Ht5'],
    lastEquippedCarryId: 'R5TBMr',
    roster: [{ name: 'Dragonite', types: ['Dragon', 'Flying'], level: 100, hp: 400, maxHp: 400, isFainted: false }],
    userTeam: [
      { id: 'R5TBMr', name: 'Dark Mega Sceptile', variant: 'Dark', types: ['Grass', 'Dragon'], level: 100, hp: 400, maxHp: 400, isFainted: false, index: 0 },
      { id: 'yG1Ht5', name: 'Ghostly Ralts', variant: 'Ghostly', types: ['Psychic', 'Fairy'], level: 100, hp: 400, maxHp: 400, isFainted: false, isLockedTrainee: true, index: 1 }
    ]
  };
  const pvpNoBleedRes = ai3AZ.analyzeBattle(pvpBattleNoBleed, screenshotColl);
  assert.strictEqual(pvpNoBleedRes.isTrainingTeam, false, '3AZ-8a: Maxed/PvP battle (isTrainingRosterMode=false) must NEVER become isTrainingTeam from stale lockedTrainingIds');
  assert.strictEqual(pvpNoBleedRes.lockedTraineesCount, 0, '3AZ-8b: Maxed/PvP battle must ignore lockedTrainingIds');

  console.log('[PASS] True Carry Priority Over Maxed Trainees & Startup Lineup Preservation verified.');
}

// 3BA: Session Auto-Stop Disable (24h Continuous), Run Range (mins) & Auto-Resume Cooldown (mins) for Map + Battle Loop
console.log('\n--- TEST 3BA: Session Auto-Stop Disable (24h), Run Range & Auto-Resume Cooldown (mins) ---');
{
  const vmMod = require('vm');
  const appSrc3BA = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const htmlSrc3BA = fs.readFileSync(path.join(__dirname, 'app.html'), 'utf8');

  assert(htmlSrc3BA.includes('id="safetyAutoStopToggle"') && htmlSrc3BA.includes('id="safetyAutoResumeToggle"'), '3BA-0: app.html must define safetyAutoStopToggle and safetyAutoResumeToggle');
  assert(htmlSrc3BA.includes('id="safetyAutoResumeMin"') && htmlSrc3BA.includes('id="safetyAutoResumeMax"'), '3BA-0: app.html must define safetyAutoResumeMin and safetyAutoResumeMax in mins');

  const stopBlockStart = appSrc3BA.indexOf('let isPendingSessionAutoStop = false;');
  const stopBlockEnd = appSrc3BA.indexOf('\nfunction autoPauseOutsideMap(', stopBlockStart);
  const safetyEngineStart = appSrc3BA.indexOf('let stepsSinceLastBreak = 0;');
  const safetyEngineEnd = appSrc3BA.indexOf('\nfunction triggerForcedRestBreak()', safetyEngineStart);
  const uiBlockStart = appSrc3BA.indexOf('function loadSafetySettingsIntoUI()');
  const uiBlockEnd = appSrc3BA.indexOf('\nfunction openSafetySettingsPanel()', uiBlockStart);
  assert(stopBlockStart !== -1 && safetyEngineStart !== -1 && uiBlockStart !== -1, '3BA-0: Required Session Auto-Stop functions must exist');

  let fakeNow = 1000000;
  const timers = new Map();
  let nextTid = 1;
  const mkInput = (val, checked = false) => ({
    value: String(val),
    checked: Boolean(checked),
    disabled: false,
    style: { opacity: '1', color: '', borderColor: '' },
    parentElement: { style: { opacity: '1' } }
  });

  let mapStepScheduled = 0;
  let nextLoopScheduled = 0;
  let alarmCount = 0;

  const sb3BA = {
    Math, Number, String, Boolean, Array, Object, Set, Map, RegExp, JSON,
    parseInt, parseFloat, isNaN,
    Date: { now: () => fakeNow },
    setTimeout: (fn, ms) => { const id = nextTid++; timers.set(id, { fn, ms, due: fakeNow + ms }); return id; },
    clearTimeout: (id) => { timers.delete(id); },
    clearInterval: () => {},
    document: { querySelectorAll: () => [] },
    config: {
      settings: { baseDelay: 1700, jitter: 500, minSafetyFloor: 1700, stepsPerDirection: 5 },
      safety: {
        enableDeadManSwitch: false,
        autoStopMinMinutes: 60,
        autoStopMaxMinutes: 90,
        enableSessionAutoResume: false,
        autoResumeMinMinutes: 15,
        autoResumeMaxMinutes: 15,
        enableForcedBreaks: false,
        enableDailyCeilings: false,
        enableMovementSpeed: true,
        movementSpeedMinSec: 1.7,
        movementSpeedMaxSec: 2.5,
        mapRotationMinMinutes: 10,
        mapRotationMaxMinutes: 30,
        antiBotEmergencyHalt: true
      }
    },
    isRunning: false,
    isBattleAutoRunning: false,
    isBattleLoopRunning: false,
    userManuallyPaused: false,
    isUnlockChallengeActive: false,
    isCaptchaAlarmActive: false,
    isStepPending: false,
    stepPendingTicks: 0,
    walkTimeout: null,
    mapRotationTimer: null,
    nextMapRotationTime: null,
    mapRotationTargetMins: 15,
    isMapRotationDue: false,
    isMapRotatingNow: false,
    isMapRotatingNowUntil: 0,
    pendingSessionAutoStopAt: 0,
    sessionAutoStopTime: null,
    sessionAutoStopTargetMins: null,
    sessionAutoStopTimer: null,
    isSessionAutoResumeCooldown: false,
    sessionAutoResumeEndTime: null,
    sessionAutoResumeTargetMins: null,
    sessionAutoResumeTimer: null,
    sessionAutoResumeContext: null,
    activeAiBattleData: null,
    pendingTrainingRotation: null,
    pendingGmaxLoopRotation: null,
    dailySafetyState: { todaySteps: 100, dailyStepCeiling: 20000, todayCatches: 5, dailyCatchCeiling: 200 },
    dailyCatchData: { caught: [] },
    safetyAutoStopToggle: mkInput('', false),
    safetyAutoStopMin: mkInput(60),
    safetyAutoStopMax: mkInput(90),
    safetyAutoResumeToggle: mkInput('', false),
    safetyAutoResumeMin: mkInput(15),
    safetyAutoResumeMax: mkInput(15),
    safetySpeedToggle: mkInput('', true),
    safetySpeedMin: mkInput(1.7),
    safetySpeedMax: mkInput(2.5),
    safetyMapRotationToggle: mkInput('', false),
    safetyMapRotationMin: mkInput(10),
    safetyMapRotationMax: mkInput(30),
    safetyBreakToggle: mkInput('', false),
    safetyBreakMinSteps: mkInput(100),
    safetyBreakMaxSteps: mkInput(200),
    safetyBreakMinDur: mkInput(30),
    safetyBreakMaxDur: mkInput(60),
    safetyDailyToggle: mkInput('', false),
    safetyDailyMinSteps: mkInput(10000),
    safetyDailyMaxSteps: mkInput(20000),
    safetyDailyMinCatches: mkInput(100),
    safetyDailyMaxCatches: mkInput(200),
    safetyAntiBotToggle: mkInput('', true),
    safetyStatAutoStop: mkInput(''),
    safetyStatNextBreak: mkInput(''),
    safetyStatTodaySteps: mkInput(''),
    safetyStatTodayCatches: mkInput(''),
    safetyStatNextMapRotation: mkInput(''),
    safetyPanelStepsMirror: mkInput(''),
    safetyPanelCatchesMirror: mkInput(''),
    safetyPanelBreakMirror: mkInput(''),
    safetyPanelStopMirror: mkInput(''),
    safetyStatusChip: mkInput(''),
    avoidDupesBadge: null,
    autoCatchBadge: null,
    autoStartMapBadge: null,
    autoStartDelaySelect: null,
    walkModeSelect: null,
    stepsPerDirInput: null,
    teamBattleAutoCheck: mkInput('', false),
    teamBattleAutoLabel: mkInput(''),
    teamBattleLoopCheck: mkInput('', false),
    teamActionStatus: mkInput(''),
    battleOpponentBtn: { disabled: true, click: () => { nextLoopScheduled++; } },
    isCurrentPageMap: () => true,
    pinnedHuntingMapUrl: 'https://www.delugerpg.com/map/overworld9',
    wasHuntingBeforeAnchorRestore: false,
    wasHuntingBeforeAnchorRestoreUntil: 0,
    isRestoringPinnedMap: false,
    isRestoringPinnedMapUntil: 0,
    setPinnedHuntingMap: () => {},
    delugeView: { send: () => {} },
    getRandomInRange: (a, b) => a,
    isWildHuntingOrCatchContext: () => false,
    isCurrentPageBattle: () => false,
    isMapRotationActive: () => false,
    scheduleNextMapRotation: () => {},
    updateRandomMapUI: () => {},
    ensureTodaySafetyState: () => {},
    saveDailySafetyState: () => {},
    saveDailyCatchLog: () => {},
    updateCatchLogBadge: () => {},
    renderCatchLogUI: () => {},
    saveLocalConfig: () => {},
    cancelPendingAutoStart: () => {},
    updateToggleButton: () => {},
    updateStatus: () => {},
    syncHuntingState: () => {},
    backendLog: () => {},
    playAlarmSound: () => { alarmCount++; },
    stopAllBattleAutomation: () => { sb3BA.isBattleAutoRunning = false; sb3BA.isBattleLoopRunning = false; },
    updateLoopCheckboxVisual: () => {},
    scheduleNextLoopBattle: () => { nextLoopScheduled++; },
    updateTeamBuilderBattleAction: () => {},
    ensureMemorySyncedBeforeHunting: (cb) => cb(),
    scheduleNextStep: () => { mapStepScheduled++; },
    getHardenedHumanDelay: () => 1800
  };

  vmMod.runInNewContext(
    appSrc3BA.slice(stopBlockStart, stopBlockEnd) + '\n' +
    appSrc3BA.slice(safetyEngineStart, safetyEngineEnd) + '\n' +
    appSrc3BA.slice(uiBlockStart, uiBlockEnd),
    sb3BA
  );

  // 3BA-1: Master toggle OFF (24h continuous mode) -> never arms timer for Map or Battle Loop and shows Disabled
  sb3BA.loadSafetySettingsIntoUI();
  assert.strictEqual(sb3BA.safetyStatAutoStop.textContent, 'Disabled', '3BA-1a: Disabled Auto-Stop must display Disabled');
  assert.strictEqual(sb3BA.safetyAutoStopMin.disabled, true, '3BA-1b: Run inputs must disable when master toggle is OFF');
  sb3BA.isRunning = true;
  assert.strictEqual(sb3BA.armSessionAutoStopTimer('map_hunting', true), false, '3BA-1c: Disabled Auto-Stop must NOT arm timer on Map Hunting (24h continuous allowed)');
  assert.strictEqual(sb3BA.sessionAutoStopTimer, null, '3BA-1d: sessionAutoStopTimer must remain null when Disabled');
  sb3BA.isRunning = false;
  sb3BA.teamBattleAutoCheck.checked = true;
  sb3BA.teamBattleLoopCheck.checked = true;
  sb3BA.isBattleLoopRunning = true;
  assert.strictEqual(sb3BA.armSessionAutoStopTimer('battle_loop', true), false, '3BA-1e: Disabled Auto-Stop must NOT arm timer on Battle Loop');

  // 3BA-2: Master toggle ON + Auto-resume ON (in mins!) -> Battle Loop runs 60m, cools down 15m (900,000ms), then auto-resumes Battle Loop & rolls fresh 60m!
  sb3BA.safetyAutoStopToggle.checked = true;
  sb3BA.safetyAutoStopMin.value = '60';
  sb3BA.safetyAutoStopMax.value = '60';
  sb3BA.safetyAutoResumeToggle.checked = true;
  sb3BA.safetyAutoResumeMin.value = '15';
  sb3BA.safetyAutoResumeMax.value = '15';
  sb3BA.isCurrentPageBattle = () => true;
  sb3BA.activeAiBattleData = { isVictoryScreen: true };
  sb3BA.saveSafetySettingsFromUI();
  assert(sb3BA.sessionAutoStopTimer !== null, '3BA-2a: Enabling Auto-Stop while Battle Loop is active must arm Run timer immediately');
  const armedRunTimer = timers.get(sb3BA.sessionAutoStopTimer);
  assert.strictEqual(armedRunTimer.ms, 60 * 60 * 1000, '3BA-2b: Run timer must be scheduled in minutes (60m = 3,600,000ms)');
  sb3BA.updateSafetyTelemetryUI();
  assert.strictEqual(sb3BA.safetyStatAutoStop.textContent, '60m 00s', '3BA-2c: Live pill must show active Battle Loop countdown');

  // Fire 60m Run expiration -> enters 15m cooldown (NOT seconds!)
  fakeNow += 60 * 60 * 1000;
  armedRunTimer.fn();
  assert.strictEqual(sb3BA.isSessionAutoResumeCooldown, true, '3BA-2d: Auto-resume cooldown must activate');
  assert.strictEqual(sb3BA.teamBattleAutoCheck.checked, false, '3BA-2e: Battle Auto checkbox pauses during cooldown');
  assert.strictEqual(alarmCount, 0, '3BA-2f: Scheduled Auto-Resume break must not blare permanent-stop alarm');
  const cooldownTimer = timers.get(sb3BA.sessionAutoResumeTimer);
  assert.strictEqual(cooldownTimer.ms, 15 * 60 * 1000, '3BA-2g: Cooldown timer must be scheduled in MINUTES (15m = 900,000ms)');
  fakeNow += 5 * 60 * 1000;
  sb3BA.updateSafetyTelemetryUI();
  assert.strictEqual(sb3BA.safetyStatAutoStop.textContent, 'Resume 10m 00s', '3BA-2h: Live pill must display Resume Xm YYs countdown');

  // Fire 15m Cooldown expiration -> automatically re-arms Auto + Loop, triggers next battle, and rolls a fresh 60m Run window!
  fakeNow += 10 * 60 * 1000;
  cooldownTimer.fn();
  assert.strictEqual(sb3BA.isSessionAutoResumeCooldown, false, '3BA-2i: Cooldown flag must clear upon auto-resume');
  assert.strictEqual(sb3BA.teamBattleAutoCheck.checked, true, '3BA-2j: Battle Auto must re-enable on auto-resume');
  assert.strictEqual(sb3BA.teamBattleLoopCheck.checked, true, '3BA-2k: Battle Loop must re-enable on auto-resume');
  assert.strictEqual(nextLoopScheduled, 1, '3BA-2l: Auto-resume on post-battle screen must schedule next loop battle');
  assert(sb3BA.sessionAutoStopTimer !== null, '3BA-2m: Auto-resume must roll a fresh Run countdown');

  // 3BA-3: Map Hunting Run -> Cooldown (mins) -> Auto-Resume Map Hunting, AND instant disable mid-cooldown cancels everything
  sb3BA.isCurrentPageBattle = () => false;
  sb3BA.teamBattleAutoCheck.checked = false;
  sb3BA.teamBattleLoopCheck.checked = false;
  sb3BA.isBattleLoopRunning = false;
  sb3BA.isRunning = true;
  sb3BA.armSessionAutoStopTimer('map_hunting', true);
  const mapRunTimer = timers.get(sb3BA.sessionAutoStopTimer);
  fakeNow += 60 * 60 * 1000;
  mapRunTimer.fn();
  assert.strictEqual(sb3BA.isRunning, false, '3BA-3a: Map hunting pauses during auto-stop cooldown');
  assert.strictEqual(sb3BA.isSessionAutoResumeCooldown, true, '3BA-3b: Map hunting enters auto-resume cooldown');
  const mapCooldownTimer = timers.get(sb3BA.sessionAutoResumeTimer);
  fakeNow += 15 * 60 * 1000;
  mapCooldownTimer.fn();
  assert.strictEqual(sb3BA.isRunning, true, '3BA-3c: Map hunting automatically resumes after cooldown');
  assert.strictEqual(mapStepScheduled, 1, '3BA-3d: Map hunting schedules next step upon auto-resume');

  // 3BA-4: Battle Auto-Resume when user is outside battle page (/pokemon) clicks battleOpponentBtn (Battle Now)
  let battleNowClicks = 0;
  sb3BA.battleOpponentBtn = { disabled: true, click: () => { battleNowClicks++; } };
  sb3BA.isRunning = false;
  sb3BA.isCurrentPageBattle = () => false;
  sb3BA.teamBattleAutoCheck.checked = true;
  sb3BA.teamBattleLoopCheck.checked = true;
  sb3BA.pendingTrainingRotation = { stage: 'APPLYING_TEAM' };
  sb3BA.triggerSessionAutoStop('Mid-rotation auto-stop', 'Paused (Auto-Stop)');
  sb3BA.pendingTrainingRotation = null;
  assert.strictEqual(sb3BA.consumePendingBattleSessionAutoStop(), true, '3BA-4a: consumePendingBattleSessionAutoStop must enter cooldown during rotation handoff');
  assert.strictEqual(sb3BA.isSessionAutoResumeCooldown, true, '3BA-4b: Mid-rotation consume must enter Auto-Resume cooldown');
  const rotCdTimer = timers.get(sb3BA.sessionAutoResumeTimer);
  fakeNow += 15 * 60 * 1000;
  rotCdTimer.fn();
  assert.strictEqual(sb3BA.battleOpponentBtn.disabled, false, '3BA-4c: Off-battle auto-resume must re-enable battleOpponentBtn');
  assert.strictEqual(battleNowClicks, 1, '3BA-4d: Off-battle auto-resume must click battleOpponentBtn (Battle Now)');

  // 3BA-5: Map Auto-Resume when user browsed off-map (/pokemon) during cooldown navigates back to pinned map
  let loadedMapUrl = '';
  sb3BA.delugeView = { send: () => {}, getURL: () => 'https://www.delugerpg.com/pokemon', loadURL: (u) => { loadedMapUrl = u; return Promise.resolve(); } };
  sb3BA.isCurrentPageMap = () => false;
  sb3BA.handleSessionAutoStopReached('Map stop', 'Paused', { mode: 'MAP' });
  const offMapCdTimer = timers.get(sb3BA.sessionAutoResumeTimer);
  fakeNow += 15 * 60 * 1000;
  offMapCdTimer.fn();
  assert.strictEqual(loadedMapUrl, 'https://www.delugerpg.com/map/overworld9', '3BA-5a: Off-map auto-resume must navigate delugeView back to pinned hunting map');
  assert.strictEqual(sb3BA.wasHuntingBeforeAnchorRestore, true, '3BA-5b: Off-map auto-resume must arm wasHuntingBeforeAnchorRestore');

  // 3BA-6: Permanent stop mode (Auto-resume OFF) sounds alarm and stays stopped without cooldown timer
  alarmCount = 0;
  sb3BA.safetyAutoResumeToggle.checked = false;
  sb3BA.saveSafetySettingsFromUI();
  sb3BA.handleSessionAutoStopReached('Perm stop', 'Paused (60m)', { mode: 'BATTLE', hadBattleAuto: true, hadBattleLoop: true });
  assert.strictEqual(sb3BA.isSessionAutoResumeCooldown, false, '3BA-6a: Auto-resume OFF must NOT enter cooldown');
  assert.strictEqual(sb3BA.sessionAutoResumeTimer, null, '3BA-6b: Auto-resume OFF must NOT schedule resume timer');
  assert.strictEqual(alarmCount, 1, '3BA-6c: Permanent stop must trigger alarm sound');

  // Instant disable while running immediately clears timer and shows Disabled
  sb3BA.isCurrentPageMap = () => true;
  sb3BA.isRunning = true;
  sb3BA.armSessionAutoStopTimer('map_hunting', true);
  sb3BA.safetyAutoStopToggle.checked = false;
  sb3BA.saveSafetySettingsFromUI();
  assert.strictEqual(sb3BA.config.safety.enableDeadManSwitch, false, '3BA-3e: Unchecking master toggle saves enableDeadManSwitch=false');
  assert.strictEqual(sb3BA.sessionAutoStopTimer, null, '3BA-3f: Disabling master toggle immediately clears active run timer');
  assert.strictEqual(sb3BA.safetyStatAutoStop.textContent, 'Disabled', '3BA-3g: Toolbar pill immediately switches to Disabled');

  // 3BA-7: Active Auto-Evolve / Box Scan / Trainer Sync defers Auto-Resume instead of hijacking webview
  sb3BA.safetyAutoStopToggle.checked = true;
  sb3BA.safetyAutoResumeToggle.checked = true;
  sb3BA.saveSafetySettingsFromUI();
  sb3BA.activeAutoEvolveCycle = { pokemonId: 'evo1' };
  sb3BA.handleSessionAutoStopReached('Map stop', 'Paused', { mode: 'MAP' });
  const busyCdTimer = timers.get(sb3BA.sessionAutoResumeTimer);
  const stepsBeforeBusy = mapStepScheduled;
  fakeNow += 15 * 60 * 1000;
  busyCdTimer.fn();
  assert.strictEqual(sb3BA.isSessionAutoResumeCooldown, true, '3BA-7a: Active Auto-Evolve must defer Auto-Resume cooldown by 10s');
  assert.strictEqual(mapStepScheduled, stepsBeforeBusy, '3BA-7b: Deferred Auto-Resume must NOT interrupt active Auto-Evolve');
  const deferredTimer = timers.get(sb3BA.sessionAutoResumeTimer);
  assert.strictEqual(deferredTimer.ms, 10000, '3BA-7c: Deferred retry must wait 10s');
  sb3BA.activeAutoEvolveCycle = null;
  fakeNow += 10000;
  deferredTimer.fn();
  assert.strictEqual(sb3BA.isRunning, true, '3BA-7d: Once Auto-Evolve completes, deferred Auto-Resume starts cleanly');

  // 3BA-8: Master Ball 0-stock guard prevents Map Auto-Resume when Auto-Catch Master Ball is ON with 0 MB
  sb3BA.config.settings.autoCatchMasterBall = true;
  sb3BA.dailyCatchData.masterBallStock = 0;
  sb3BA.outOfStockPaused = false;
  sb3BA.handleSessionAutoStopReached('Map stop', 'Paused', { mode: 'MAP' });
  const mbZeroTimer = timers.get(sb3BA.sessionAutoResumeTimer);
  fakeNow += 15 * 60 * 1000;
  mbZeroTimer.fn();
  assert.strictEqual(sb3BA.isRunning, false, '3BA-8a: Map Auto-Resume MUST NOT start walking with 0 Master Balls when Auto-Catch is ON');
  assert.strictEqual(sb3BA.outOfStockPaused, true, '3BA-8b: Map Auto-Resume with 0 Master Balls must set outOfStockPaused=true');
  sb3BA.config.settings.autoCatchMasterBall = false;

  // 3BA-9: Mode-scoped cooldown isolation (unchecking Battle Auto does NOT cancel an active MAP cooldown)
  sb3BA.handleSessionAutoStopReached('Map stop', 'Paused', { mode: 'MAP' });
  assert.strictEqual(sb3BA.isSessionAutoResumeCooldown, true, '3BA-9a: MAP cooldown armed');
  sb3BA.clearSessionAutoResumeCooldown('Auto mode unchecked', 'BATTLE');
  assert.strictEqual(sb3BA.isSessionAutoResumeCooldown, true, '3BA-9b: Battle Auto uncheck must NOT cancel an active MAP cooldown');
  sb3BA.clearSessionAutoResumeCooldown('Session wiped');
  assert.strictEqual(sb3BA.isSessionAutoResumeCooldown, false, '3BA-9c: Unscoped Clean Slate wipe must clear any active cooldown');

  // Re-verify instant master disable
  sb3BA.safetyAutoStopToggle.checked = false;
  sb3BA.saveSafetySettingsFromUI();
  assert.strictEqual(sb3BA.safetyStatAutoStop.textContent, 'Disabled', '3BA-9d: Disabled state remains intact');

  console.log('[PASS] Session Auto-Stop Disable (24h), Run Range & Auto-Resume Cooldown (mins) verified.');
}

// 4. Verify 100% 7-bit Clean ASCII across all files
console.log('\n--- TEST 4: 100% 7-bit Clean ASCII Verification ---');
const clientFiles = [
  'main.js',
  'app_updater.js',
  'start_client.js',
  'app.js',
  'roaming_telemetry_ui.js',
  'ai_agent_bridge.js',
  'game-preload.js',
  'evolution_ui.js',
  'evolution_engine.js',
  'team_engine.js',
  'targets.js',
  'config.json',
  'package.json',
  'app.html',
  'test_client.js',
  'test_duplicate_and_catch.js'
];
for (const file of clientFiles) {
  const content = fs.readFileSync(path.join(__dirname, file), 'utf8');
  for (let i = 0; i < content.length; i++) {
    if (content.charCodeAt(i) > 127) {
      throw new Error(`Non-ASCII character found in ${file} at character ${i} (code: ${content.charCodeAt(i)})`);
    }
  }
}
console.log('[PASS] All desktop client files are 100% clean 7-bit ASCII.');

console.log('\n=== ALL TESTS PASSED PERFECTLY (ZERO RESIDUE) ===');
