// game-preload.js
// Isolated observer for DelugeRPG webview.
// Mirrors 100% of the hunting and catching mechanics from pokefinder.user.js.
// Self-contained: ZERO external file or node module dependencies to ensure 100% sandboxed execution.

// CRITICAL: Preload must ONLY run in the top-level DelugeRPG window!
if (window !== window.top) {
    return;
}
if (window.location.hostname && !window.location.hostname.includes('delugerpg.com')) {
    return;
}

const { ipcRenderer, webFrame } = require('electron');

// Ensure game, auto-hunt, and battle loops are never paused by document visibility or occlusion checks
try {
    Object.defineProperty(document, 'hidden', {
        get: () => false,
        configurable: true
    });
    Object.defineProperty(document, 'visibilityState', {
        get: () => 'visible',
        configurable: true
    });
    window.addEventListener('visibilitychange', (e) => {
        if (e && typeof e.stopImmediatePropagation === 'function') {
            e.stopImmediatePropagation();
        }
    }, true);
    document.addEventListener('visibilitychange', (e) => {
        if (e && typeof e.stopImmediatePropagation === 'function') {
            e.stopImmediatePropagation();
        }
    }, true);
} catch (_) {}

// --- 1. ENVIRONMENT HYGIENE & STEALTH PRELOAD SESSION STORE ---
let _internalAuthorizedClickFlag = false;
let __delugeAutoCatchAuthorizedClick = false;
let _adsbygoogleHooked = false;
let _battleActionTrackerActive = false;

const _localMemStore = Object.create(null);
try {
    const initialSession = ipcRenderer.sendSync('preload-session-store', { action: 'getAll' });
    if (initialSession && typeof initialSession === 'object') {
        Object.assign(_localMemStore, initialSession);
    }
} catch (_) {}

const sessionStorage = {
    getItem(k) {
        return Object.prototype.hasOwnProperty.call(_localMemStore, k) ? _localMemStore[k] : null;
    },
    setItem(k, v) {
        const strVal = String(v);
        _localMemStore[k] = strVal;
        try {
            ipcRenderer.send('preload-session-store-async', { action: 'set', key: k, value: strVal });
        } catch (_) {}
    },
    removeItem(k) {
        delete _localMemStore[k];
        try {
            ipcRenderer.send('preload-session-store-async', { action: 'remove', key: k });
        } catch (_) {}
    }
};

try {
    delete window.process;
    delete window.Buffer;
    delete window.require;
    delete window.setImmediate;
    delete window.clearImmediate;
    delete window.global;

    if (window.sessionStorage) {
        const legacyKeys = [
            'deluge_autocatch_active',
            'deluge_autocatch_thrown',
            'deluge_autocatch_target',
            'deluge_autocatch_stock',
            'deluge_autocatch_details',
            'deluge_autocatch_out_of_stock',
            'deluge_cached_collection',
            'deluge_last_map_url'
        ];
        for (let i = 0; i < legacyKeys.length; i++) {
            window.sessionStorage.removeItem(legacyKeys[i]);
        }
    }
} catch (_) {}

// --- GUEST AJAX & ACTION TELEMETRY HOOK ---
let activeAjaxCount = 0;
let pendingUserNavClick = null;
let navActionFlushTimer = null;

function flushPendingUserNavClick() {
    if (!pendingUserNavClick) return;
    const now = Date.now();
    if (now - pendingUserNavClick.time > 2000) {
        pendingUserNavClick = null;
        return;
    }
    const curDexy = (typeof getDexyText === 'function') ? getDexyText() : '';
    if (curDexy && curDexy.indexOf('Searching...') !== -1) {
        return;
    }
    const action = pendingUserNavClick;
    pendingUserNavClick = null;
    try {
        console.log('[PokePreload] Dispatching queued manual user move:', action.direction);
        if (action.button) {
            dispatchHumanClick(action.button, () => {
                ipcRenderer.sendToHost('user-action-dispatched', {
                    direction: action.direction,
                    waitedMs: now - action.time
                });
            });
        }
    } catch (_) {}
}

try {
    const _origXhrOpen = XMLHttpRequest.prototype.open;
    const _origXhrSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function(method, url) {
        this.__actionUrl = String(url || '');
        this.__actionMethod = String(method || 'GET').toUpperCase();
        return _origXhrOpen.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function(body) {
        if (this.__actionUrl && this.__actionUrl.indexOf('/ajax/') !== -1) {
            const reqUrl = this.__actionUrl.replace(/^https?:\/\/[^\/]+/, '');
            const sendTs = Date.now();
            ipcRenderer.sendToHost('xhr-action-sent', {
                method: this.__actionMethod,
                url: reqUrl,
                hasBody: !!body,
                time: sendTs
            });
            activeAjaxCount++;
            this.addEventListener('load', function() {
                activeAjaxCount = Math.max(0, activeAjaxCount - 1);
                const duration = Date.now() - sendTs;
                ipcRenderer.sendToHost('xhr-action-feedback', {
                    method: this.__actionMethod,
                    url: reqUrl,
                    status: this.status,
                    duration: duration,
                    success: this.status >= 200 && this.status < 400
                });
                if (activeAjaxCount === 0) {
                    setTimeout(flushPendingUserNavClick, 25);
                }
            }, { once: true, passive: true });
            this.addEventListener('error', function() {
                activeAjaxCount = Math.max(0, activeAjaxCount - 1);
                const duration = Date.now() - sendTs;
                ipcRenderer.sendToHost('xhr-action-feedback', {
                    method: this.__actionMethod,
                    url: reqUrl,
                    status: this.status || 0,
                    duration: duration,
                    error: 'network_error',
                    success: false
                });
                if (activeAjaxCount === 0) {
                    setTimeout(flushPendingUserNavClick, 25);
                }
            }, { once: true, passive: true });
        }
        return _origXhrSend.apply(this, arguments);
    };
} catch (_) {}

// --- 2. SELF-CONTAINED TARGET DATABASE ---
const TARGETS = {
    legendaries: [
        // --- Gen 1 (legendaries.png, Mythical.png) ---
        "Articuno", "Zapdos", "Moltres", "Mewtwo", "Mega Mewtwo X", "Mega Mewtwo Y", "Mew",

        // --- Gen 2 (legendaries.png, Mythical.png) ---
        "Raikou", "Entei", "Suicune", "Lugia", "Ho-Oh", "Ho-oh", "Celebi",

        // --- Gen 3 (legendaries.png, Mythical.png) ---
        "Regirock", "Regice", "Registeel", "Latias", "Mega Latias", "Latios", "Mega Latios",
        "Kyogre", "Primal Kyogre", "Groudon", "Primal Groudon", "Rayquaza", "Mega Rayquaza",
        "Jirachi", "Deoxys",

        // --- Gen 4 (legendaries-2.png, Mythical.png) ---
        "Uxie", "Mesprit", "Azelf", "Dialga", "Palkia", "Heatran", "Regigigas", "Giratina", "Cresselia",
        "Phione", "Manaphy", "Darkrai", "Shaymin", "Arceus",

        // --- Gen 5 (legendaries-2.png, Mythical.png) ---
        "Victini", "Cobalion", "Terrakion", "Virizion", "Tornadus", "Thundurus", "Reshiram", "Zekrom",
        "Landorus", "Kyurem", "Keldeo", "Meloetta", "Genesect",

        // --- Gen 6 (legendaries-2.png, Mythical.png) ---
        "Xerneas", "Yveltal", "Zygarde", "Diancie", "Mega Diancie", "Hoopa", "Volcanion",

        // --- Gen 7 Legendaries & Mythicals (legendaries-2.png, legendaries-3.png, Mythical.png) ---
        "Type: Null", "Type Null", "Silvally", "Tapu Koko", "Tapu Lele", "Tapu Bulu", "Tapu Fini",
        "Cosmog", "Cosmoem", "Solgaleo", "Lunala", "Necrozma", "Magearna", "Marshadow", "Zeraora",
        "Meltan", "Melmetal", "G-Max Melmetal",

        // --- Gen 7 Ultra Beasts (UltraBeasts.png) ---
        "Nihilego", "Buzzwole", "Pheromosa", "Xurkitree", "Celesteela", "Kartana", "Guzzlord",
        "Poipole", "Naganadel", "Stakataka", "Blacephalon",

        // --- Gen 8 (legendaries-3.png, Mythical.png) ---
        "Zacian", "Zamazenta", "Eternatus", "Kubfu", "Urshifu", "G-Max Urshifu", "Zarude",
        "Regieleki", "Regidrago", "Glastrier", "Spectrier", "Calyrex", "Enamorus",

        // --- Gen 9 (legendaries-3.png, legendaries-4.png, Mythical.png) ---
        "Wo-Chien", "Chien-Pao", "Ting-Lu", "Chi-Yu", "Koraidon", "Miraidon",
        "Okidogi", "Munkidori", "Fezandipiti", "Ogerpon", "Terapagos", "Pecharunt",

        // --- Gen 9 Paradox Pokemon (Paradox.png) ---
        "Great Tusk", "Scream Tail", "Brute Bonnet", "Flutter Mane", "Slither Wing", "Sandy Shocks",
        "Iron Treads", "Iron Bundle", "Iron Hands", "Iron Jugulis", "Iron Moth", "Iron Thorns",
        "Roaring Moon", "Iron Valiant", "Walking Wake", "Iron Leaves",
        "Gouging Fire", "Raging Bolt", "Iron Boulder", "Iron Crown"
    ],
    megas: [
        // Gen 1 Megas
        "Bulbasaur", "Ivysaur", "Venusaur",
        "Charmander", "Charmeleon", "Charizard",
        "Squirtle", "Wartortle", "Blastoise",
        "Weedle", "Kakuna", "Beedrill",
        "Pidgey", "Pidgeotto", "Pidgeot",
        "Abra", "Kadabra", "Alakazam",
        "Slowpoke", "Slowbro",
        "Gastly", "Haunter", "Gengar",
        "Onix", "Steelix",
        "Kangaskhan",
        "Scyther", "Scizor",
        "Pinsir",
        "Magikarp", "Gyarados",
        "Aerodactyl",
        "Mewtwo",
        // Gen 2 Megas
        "Mareep", "Flaaffy", "Ampharos",
        "Heracross",
        "Houndour", "Houndoom",
        "Larvitar", "Pupitar", "Tyranitar",
        // Gen 3 Megas
        "Treecko", "Grovyle", "Sceptile",
        "Torchic", "Combusken", "Blaziken",
        "Mudkip", "Marshtomp", "Swampert",
        "Ralts", "Kirlia", "Gardevoir", "Gallade",
        "Sableye",
        "Mawile",
        "Aron", "Lairon", "Aggron",
        "Meditite", "Medicham",
        "Electrike", "Manectric",
        "Carvanha", "Sharpedo",
        "Numel", "Camerupt",
        "Swablu", "Altaria",
        "Shuppet", "Banette",
        "Absol",
        "Snorunt", "Glalie",
        "Bagon", "Shelgon", "Salamence",
        "Beldum", "Metang", "Metagross",
        "Latias", "Latios", "Rayquaza",
        // Gen 4 Megas
        "Buneary", "Lopunny",
        "Gible", "Gabite", "Garchomp",
        "Riolu", "Lucario",
        "Snover", "Abomasnow",
        // Gen 5 & 6 Megas
        "Audino",
        "Diancie"
    ],
    gmaxSpecies: [
        "Venusaur", "Charizard", "Blastoise", "Butterfree", "Pikachu",
        "Meowth", "Machamp", "Gengar", "Kingler", "Lapras",
        "Eevee", "Snorlax", "Garbodor", "Melmetal", "Rillaboom",
        "Cinderace", "Inteleon", "Corviknight", "Orbeetle", "Drednaw",
        "Coalossal", "Flapple", "Appletun", "Sandaconda", "Toxtricity",
        "Centiskorch", "Hatterene", "Grimmsnarl", "Alcremie", "Copperajah",
        "Duraludon", "Urshifu"
    ],
    gmaxLines: [
        "Bulbasaur", "Ivysaur", "Venusaur",
        "Charmander", "Charmeleon", "Charizard",
        "Squirtle", "Wartortle", "Blastoise",
        "Caterpie", "Metapod", "Butterfree",
        "Pichu", "Pikachu",
        "Meowth",
        "Machop", "Machoke", "Machamp",
        "Gastly", "Haunter", "Gengar",
        "Krabby", "Kingler",
        "Lapras",
        "Eevee",
        "Munchlax", "Snorlax",
        "Trubbish", "Garbodor",
        "Meltan", "Melmetal",
        "Grookey", "Thwackey", "Rillaboom",
        "Scorbunny", "Raboot", "Cinderace",
        "Sobble", "Drizzile", "Inteleon",
        "Rookidee", "Corvisquire", "Corviknight",
        "Blipbug", "Dottler", "Orbeetle",
        "Chewtle", "Drednaw",
        "Rolycoly", "Carkol", "Coalossal",
        "Applin", "Flapple", "Appletun",
        "Silicobra", "Sandaconda",
        "Toxel", "Toxtricity",
        "Sizzlipede", "Centiskorch",
        "Hatenna", "Hattrem", "Hatterene",
        "Impidimp", "Morgrem", "Grimmsnarl",
        "Milcery", "Alcremie",
        "Cufant", "Copperajah",
        "Duraludon",
        "Kubfu", "Urshifu"
    ],
    starters: [
        "Bulbasaur", "Ivysaur", "Venusaur",
        "Charmander", "Charmeleon", "Charizard",
        "Squirtle", "Wartortle", "Blastoise",
        "Chikorita", "Bayleef", "Meganium",
        "Cyndaquil", "Quilava", "Typhlosion",
        "Totodile", "Croconaw", "Feraligatr",
        "Treecko", "Grovyle", "Sceptile",
        "Torchic", "Combusken", "Blaziken",
        "Mudkip", "Marshtomp", "Swampert",
        "Turtwig", "Grotle", "Torterra",
        "Chimchar", "Monferno", "Infernape",
        "Piplup", "Prinplup", "Empoleon",
        "Snivy", "Servine", "Serperior",
        "Tepig", "Pignite", "Emboar",
        "Oshawott", "Dewott", "Samurott",
        "Chespin", "Quilladin", "Chesnaught",
        "Fennekin", "Braixen", "Delphox",
        "Froakie", "Frogadier", "Greninja",
        "Rowlet", "Dartrix", "Decidueye",
        "Litten", "Torracat", "Incineroar",
        "Popplio", "Brionne", "Primarina",
        "Grookey", "Thwackey", "Rillaboom",
        "Scorbunny", "Raboot", "Cinderace",
        "Sobble", "Drizzile", "Inteleon",
        "Sprigatito", "Floragato", "Meowscarada",
        "Fuecoco", "Crocalor", "Skeledirge",
        "Quaxly", "Quaxwell", "Quaquaval"
    ],
    rareLines: [
        "Slowking", "Kleavor", "Froslass"
    ],
    // 3. All 10 Pseudo-Legendary Families (600 BST 3-Stage Lines)
    pseudoLegendaries: [
        "Dratini", "Dragonair", "Dragonite",
        "Larvitar", "Pupitar", "Tyranitar",
        "Bagon", "Shelgon", "Salamence",
        "Beldum", "Metang", "Metagross",
        "Gible", "Gabite", "Garchomp",
        "Deino", "Zweilous", "Hydreigon",
        "Goomy", "Sliggoo", "Goodra",
        "Jangmo-o", "Hakamo-o", "Kommo-o",
        "Dreepy", "Drakloak", "Dragapult",
        "Frigibax", "Arctibax", "Baxcalibur"
    ],

    specialForms: [
        "mega", "gigantamax", "g-max", "gmax", "primal", "ultra"
    ],
    specialVariants: [
        "shiny", "metallic", "ghostly", "dark", "shadow", "mirage", "chrome", "negative", "retro"
    ],
    speciesTypes: {"abomasnow":["Grass","Ice"],"abra":["Psychic"],"absol":["Dark"],"accelgor":["Bug"],"aegislash":["Steel","Ghost"],"aegislash (blade form)":["Steel","Ghost"],"aerodactyl":["Rock","Flying"],"aggron":["Steel","Rock"],"alakazam":["Psychic"],"alcremie":["Fairy"],"alola cap pikachu":["Electric"],"alolan muk":["Poison","Dark"],"altaria":["Dragon","Flying"],"amaura":["Rock","Ice"],"ampharos":["Electric"],"annihilape":["Fighting","Ghost"],"appletun":["Grass","Dragon"],"applin":["Grass","Dragon"],"araquanid":["Water","Bug"],"arbok":["Poison"],"arcanine":["Fire"],"arceus":["Normal"],"arceus (ghost)":["Ghost"],"archeops":["Rock","Flying"],"arctibax":["Dragon","Ice"],"ariados":["Bug","Poison"],"armaldo":["Rock","Bug"],"aron":["Steel","Rock"],"arrokuda":["Water"],"articuno":["Ice","Flying"],"ash-greninja":["Water","Dark"],"audino":["Normal"],"aurorus":["Rock","Ice"],"avalugg":["Ice"],"azelf":["Psychic"],"azumarill":["Water","Fairy"],"bagon":["Dragon"],"banette":["Ghost"],"barbaracle":["Rock","Water"],"barboach":["Water","Ground"],"bastiodon":["Rock","Steel"],"baxcalibur":["Dragon","Ice"],"bayleef":["Grass"],"beartic":["Ice"],"beautifly":["Bug","Flying"],"beedrill":["Bug","Poison"],"beheeyem":["Psychic"],"beldum":["Steel","Psychic"],"bellibolt":["Electric"],"bewear":["Normal","Fighting"],"bisharp":["Dark","Steel"],"blacephalon":["Fire","Ghost"],"black kyurem":["Dragon","Ice"],"blastoise":["Water"],"blaziken":["Fire","Fighting"],"blipbug":["Bug"],"boldore":["Rock"],"bouffalant":["Normal"],"braixen":["Fire"],"braviary":["Normal","Flying"],"brionne":["Water"],"bronzong":["Steel","Psychic"],"brute bonnet":["Grass","Dark"],"bulbasaur":["Grass","Poison"],"buneary":["Normal"],"butterfree":["Bug","Flying"],"buzzwole":["Bug","Fighting"],"cacturne":["Grass","Dark"],"calyrex":["Psychic","Grass"],"calyrex (shadow rider)":["Psychic","Ghost"],"camerupt":["Fire","Ground"],"carracosta":["Water","Rock"],"carvanha":["Water","Dark"],"castform (rainy form)":["Water"],"caterpie":["Bug"],"celebi":["Psychic","Grass"],"celesteela":["Steel","Flying"],"centiskorch":["Fire","Bug"],"cetitan":["Ice"],"chandelure":["Ghost","Fire"],"charizard":["Fire","Flying"],"charjabug":["Bug","Electric"],"charmander":["Fire"],"charmeleon":["Fire"],"chatot":["Normal","Flying"],"cherubi":["Grass"],"chesnaught":["Grass","Fighting"],"chespin":["Grass"],"chi-yu":["Dark","Fire"],"chien-pao":["Dark","Ice"],"chikorita":["Grass"],"chimchar":["Fire"],"chinchou":["Water","Electric"],"chrome aerodactyl":["Rock","Flying"],"chrome beldum":["Steel","Psychic"],"chrome kangaskhan":["Normal"],"chrome landorus (incarnate)":["Ground","Flying"],"chrome lugia":["Psychic","Flying"],"chrome skuntank":["Poison","Dark"],"cinccino":["Normal"],"cinderace":["Fire"],"clawitzer":["Water"],"claydol":["Ground","Psychic"],"clefairy":["Fairy"],"clodsire":["Poison","Ground"],"cloyster":["Water","Ice"],"coalossal":["Rock","Fire"],"cobalion":["Steel","Fighting"],"cofagrigus":["Ghost"],"combusken":["Fire","Fighting"],"comfey":["Fairy"],"conkeldurr":["Fighting"],"copperajah":["Steel"],"corphish":["Water"],"corviknight":["Flying","Steel"],"cosmoem":["Psychic"],"cosmog":["Psychic"],"crabominable":["Fighting","Ice"],"crabrawler":["Fighting"],"cradily":["Rock","Grass"],"cranidos":["Rock"],"crawdaunt":["Water","Dark"],"cresselia":["Psychic"],"crobat":["Poison","Flying"],"crocalor":["Fire"],"croconaw":["Water"],"cryogonal":["Ice"],"cursola":["Ghost"],"cyndaquil":["Fire"],"dada zarude":["Dark","Grass"],"dark buzzwole":["Bug","Fighting"],"dark chesnaught":["Grass","Fighting"],"dark galarian moltres":["Dark","Flying"],"dark ho-oh":["Fire","Flying"],"dark hoopa (unbound)":["Psychic","Dark"],"dark iron crown":["Steel","Psychic"],"dark kartana":["Grass","Steel"],"dark koraidon":["Fighting","Dragon"],"dark mega latias":["Dragon","Psychic"],"dark mega sharpedo":["Water","Dark"],"dark meloetta (pirouette)":["Normal","Fighting"],"dark onix":["Rock","Ground"],"dark regigigas":["Normal"],"dark terapagos":["Normal"],"dark uxie":["Psychic"],"darkrai":["Dark"],"darmanitan":["Ice"],"dartrix":["Grass","Flying"],"decidueye":["Grass","Ghost"],"deino":["Dark","Dragon"],"delphox":["Fire","Psychic"],"deoxys":["Psychic"],"dewgong":["Water","Ice"],"dewott":["Water"],"dhelmise":["Ghost","Grass"],"dialga":["Steel","Dragon"],"diancie":["Rock","Fairy"],"dodrio":["Normal","Flying"],"doduo":["Normal","Flying"],"donphan":["Ground"],"dottler":["Bug","Psychic"],"dragalge":["Poison","Dragon"],"dragapult":["Dragon","Ghost"],"dragonair":["Dragon"],"dragonite":["Dragon","Flying"],"drakloak":["Dragon","Ghost"],"drapion":["Poison","Dark"],"dratini":["Dragon"],"drednaw":["Water","Rock"],"dreepy":["Dragon","Ghost"],"drifblim":["Ghost","Flying"],"drizzile":["Water"],"druddigon":["Dragon"],"dubwool":["Normal"],"dudunsparce":["Normal"],"dugtrio":["Ground"],"duraludon":["Steel","Dragon"],"dusclops":["Ghost"],"duskull":["Ghost"],"dustox":["Bug","Poison"],"dwebble":["Bug","Rock"],"eelektross":["Electric"],"eevee":["Normal"],"eiscue":["Ice"],"eldegoss":["Grass"],"electabuzz":["Electric"],"electivire":["Electric"],"electrike":["Electric"],"electrode":["Electric"],"emboar":["Fire","Fighting"],"emolga":["Electric","Flying"],"empoleon":["Water","Steel"],"enamorus":["Fairy","Flying"],"enamorus (therian)":["Fairy","Flying"],"entei":["Fire"],"escavalier":["Bug","Steel"],"espathra":["Psychic"],"espeon":["Psychic"],"eternatus":["Poison","Dragon"],"excadrill":["Ground","Steel"],"exeggutor":["Grass","Psychic"],"farfetch'd":["Normal","Flying"],"farigiraf":["Normal","Psychic"],"fennekin":["Fire"],"feraligatr":["Water"],"fezandipiti":["Poison","Fairy"],"flaaffy":["Electric"],"flamigo":["Flying","Fighting"],"flapple":["Grass","Dragon"],"flareon":["Fire"],"fletchinder":["Fire","Flying"],"floatzel":["Water"],"floragato":["Grass"],"florges":["Fairy"],"flutter mane":["Ghost","Fairy"],"flygon":["Ground","Dragon"],"forretress":["Bug","Steel"],"fraxure":["Dragon"],"frigibax":["Dragon","Ice"],"froakie":["Water"],"frogadier":["Water"],"froslass":["Ice","Ghost"],"frosmoth":["Ice","Bug"],"fuecoco":["Fire"],"g-max melmetal":["Steel"],"g-max urshifu":["Fighting","Dark"],"gabite":["Dragon","Ground"],"galarian corsola":["Ghost"],"galarian moltres":["Dark","Flying"],"galarian yamask":["Ground","Ghost"],"gallade":["Psychic","Fighting"],"garbodor":["Poison"],"garchomp":["Dragon","Ground"],"gardevoir":["Psychic","Fairy"],"gastly":["Ghost","Poison"],"gastrodon":["Water","Ground"],"genesect":["Bug","Steel"],"gengar":["Ghost","Poison"],"geodude":["Rock","Ground"],"ghostly audino":["Normal"],"ghostly cobalion":["Steel","Fighting"],"ghostly cosmog":["Psychic"],"ghostly gouging fire":["Fire","Dragon"],"ghostly iron boulder":["Rock","Psychic"],"ghostly mega charizard y":["Fire","Flying"],"ghostly mesprit":["Psychic"],"ghostly mudkip":["Water"],"ghostly pheromosa":["Bug","Fighting"],"ghostly regidrago":["Dragon"],"ghostly slowking":["Water","Psychic"],"ghostly snorunt":["Ice"],"ghostly tornadus (incarnate)":["Flying"],"ghostly wo-chien":["Dark","Grass"],"ghostly yveltal":["Dark","Flying"],"gible":["Dragon","Ground"],"gigalith":["Rock"],"girafarig":["Normal","Psychic"],"giratina":["Ghost","Dragon"],"glaceon":["Ice"],"glalie":["Ice"],"glastrier":["Ice"],"glimmora":["Rock","Poison"],"gogoat":["Grass"],"golbat":["Poison","Flying"],"goldeen":["Water"],"golem":["Rock","Ground"],"golurk":["Ground","Ghost"],"goodra":["Dragon"],"goomy":["Dragon"],"gossifleur":["Grass"],"gothitelle":["Psychic"],"gouging fire":["Fire","Dragon"],"gourgeist":["Ghost","Grass"],"granbull":["Fairy"],"grapploct":["Fighting"],"graveler":["Rock","Ground"],"great tusk":["Ground","Fighting"],"greninja":["Water","Dark"],"grimmsnarl":["Dark","Fairy"],"grookey":["Grass"],"grotle":["Grass"],"groudon":["Ground"],"grovyle":["Grass"],"growlithe":["Fire"],"guzzlord":["Dark","Dragon"],"gyarados":["Water","Flying"],"hakamo-o":["Dragon","Fighting"],"hariyama":["Fighting"],"hatterene":["Psychic","Fairy"],"haunter":["Ghost","Poison"],"hawlucha":["Fighting","Flying"],"haxorus":["Dragon"],"heatran":["Fire","Steel"],"heliolisk":["Electric","Normal"],"heracross":["Bug","Fighting"],"herdier":["Normal"],"hippowdon":["Ground"],"hitmonchan":["Fighting"],"hitmonlee":["Fighting"],"hitmontop":["Fighting"],"ho-oh":["Fire","Flying"],"honchkrow":["Dark","Flying"],"hoopa":["Psychic","Ghost"],"hoppip":["Grass","Flying"],"houndoom":["Dark","Fire"],"houndour":["Dark","Fire"],"houndstone":["Ghost"],"hydreigon":["Dark","Dragon"],"hypno":["Psychic"],"igglybuff":["Normal","Fairy"],"incineroar":["Fire","Dark"],"infernape":["Fire","Fighting"],"inteleon":["Water"],"iron boulder":["Rock","Psychic"],"iron bundle":["Ice","Water"],"iron crown":["Steel","Psychic"],"iron hands":["Fighting","Electric"],"iron jugulis":["Dark","Flying"],"iron leaves":["Grass","Psychic"],"iron moth":["Fire","Poison"],"iron thorns":["Rock","Electric"],"iron treads":["Ground","Steel"],"iron valiant":["Fairy","Fighting"],"ivysaur":["Grass","Poison"],"jangmo-o":["Dragon"],"jellicent":["Water","Ghost"],"jirachi":["Steel","Psychic"],"jolteon":["Electric"],"jumpluff":["Grass","Flying"],"jynx":["Ice","Psychic"],"kadabra":["Psychic"],"kakuna":["Bug","Poison"],"kangaskhan":["Normal"],"kartana":["Grass","Steel"],"keldeo":["Water","Fighting"],"kingambit":["Dark","Steel"],"kingdra":["Water","Dragon"],"kingler":["Water"],"kirlia":["Psychic","Fairy"],"kleavor":["Bug","Rock"],"klefki":["Steel","Fairy"],"klinklang":["Steel"],"koffing":["Poison"],"komala":["Normal"],"kommo-o":["Dragon","Fighting"],"koraidon":["Fighting","Dragon"],"krabby":["Water"],"krokorok":["Ground","Dark"],"krookodile":["Ground","Dark"],"kubfu":["Fighting"],"kyogre":["Water"],"kyurem":["Dragon","Ice"],"lairon":["Steel","Rock"],"landorus":["Ground","Flying"],"lapras":["Water","Ice"],"larvitar":["Rock","Ground"],"latias":["Dragon","Psychic"],"latios":["Dragon","Psychic"],"leafeon":["Grass"],"leavanny":["Bug","Grass"],"liepard":["Dark"],"lillipup":["Normal"],"linoone":["Normal"],"litten":["Fire"],"lombre":["Water","Grass"],"lopunny":["Normal"],"lucario":["Fighting","Steel"],"ludicolo":["Water","Grass"],"lugia":["Psychic","Flying"],"lunala":["Psychic","Ghost"],"lunatone":["Rock","Psychic"],"lurantis":["Grass"],"luvdisc":["Water"],"luxray":["Electric"],"lycanroc":["Rock"],"machamp":["Fighting"],"machoke":["Fighting"],"machop":["Fighting"],"magearna":["Steel","Fairy"],"magikarp":["Water"],"magmar":["Fire"],"magmortar":["Fire"],"magnemite":["Electric","Steel"],"magneton":["Electric","Steel"],"magnezone":["Electric","Steel"],"makuhita":["Fighting"],"malamar":["Dark","Psychic"],"manaphy":["Water"],"mandibuzz":["Dark","Flying"],"manectric":["Electric"],"mankey":["Fighting"],"mareep":["Electric"],"marowak":["Fire","Ghost"],"marshadow":["Fighting","Ghost"],"marshtomp":["Water","Ground"],"mawile":["Steel","Fairy"],"medicham":["Fighting","Psychic"],"meditite":["Fighting","Psychic"],"mega aerodactyl":["Rock","Flying"],"mega alakazam":["Psychic"],"mega audino":["Normal","Fairy"],"mega blastoise":["Water"],"mega charizard x":["Fire","Dragon"],"mega charizard y":["Fire","Flying"],"mega diancie":["Rock","Fairy"],"mega glalie":["Ice"],"mega houndoom":["Dark","Fire"],"mega kangaskhan":["Normal"],"mega latias":["Dragon","Psychic"],"mega latios":["Dragon","Psychic"],"mega manectric":["Electric"],"mega medicham":["Fighting","Psychic"],"mega metagross":["Steel","Psychic"],"mega mewtwo x":["Psychic","Fighting"],"mega mewtwo y":["Psychic"],"mega pinsir":["Bug","Flying"],"mega rayquaza":["Dragon","Flying"],"mega salamence":["Dragon","Flying"],"mega sceptile":["Grass","Dragon"],"mega scizor":["Bug","Steel"],"mega slowbro":["Water","Psychic"],"mega steelix":["Steel","Ground"],"mega swampert":["Water","Ground"],"mega venusaur":["Grass","Poison"],"meganium":["Grass"],"melmetal":["Steel"],"meloetta":["Normal","Psychic"],"meltan":["Steel"],"meowscarada":["Grass","Dark"],"meowstic":["Psychic"],"meowth":["Normal"],"mesprit":["Psychic"],"metagross":["Steel","Psychic"],"metallic bagon":["Dragon"],"metallic deoxys":["Psychic"],"metallic dialga":["Steel","Dragon"],"metallic eternamax eternatus":["Poison","Dragon"],"metallic galarian moltres":["Dark","Flying"],"metallic kubfu":["Fighting"],"metallic mega garchomp":["Dragon","Ground"],"metallic mega latias":["Dragon","Psychic"],"metallic melmetal":["Steel"],"metallic mudkip":["Water"],"metallic nihilego":["Rock","Poison"],"metallic raging bolt":["Electric","Dragon"],"metallic regirock":["Rock"],"metallic volcanion":["Fire","Water"],"metallic walking wake":["Water","Dragon"],"metallic white kyurem (overdrive)":["Dragon","Ice"],"metallic xerneas (neutral)":["Fairy"],"metallic xurkitree":["Electric"],"metang":["Steel","Psychic"],"metapod":["Bug"],"mew":["Psychic"],"mewtwo":["Psychic"],"mienfoo":["Fighting"],"mienshao":["Fighting"],"mightyena":["Dark"],"milotic":["Water"],"miltank":["Normal"],"mimikyu":["Ghost","Fairy"],"mimikyu (disguised form)":["Ghost","Fairy"],"mirage dialga (origin)":["Steel","Dragon"],"mirage enamorus (therian)":["Fairy","Flying"],"mirage kangaskhan":["Normal"],"mirage mega manectric":["Electric"],"mirage mega mewtwo x":["Psychic","Fighting"],"mirage pidove":["Normal","Flying"],"mirage raging bolt":["Electric","Dragon"],"mirage rayquaza":["Dragon","Flying"],"mirage skarmory":["Steel","Flying"],"miraidon":["Electric","Dragon"],"mismagius":["Ghost"],"moltres":["Fire","Flying"],"monferno":["Fire","Fighting"],"morpeko":["Electric","Dark"],"mr. mime":["Psychic","Fairy"],"mr. rime":["Ice","Psychic"],"mudkip":["Water"],"mudsdale":["Ground"],"muk":["Poison"],"munkidori":["Poison","Psychic"],"murkrow":["Dark","Flying"],"musharna":["Psychic"],"naganadel":["Poison","Dragon"],"necrozma":["Psychic"],"negative brute bonnet":["Grass","Dark"],"negative glastrier":["Ice"],"negative iron boulder":["Rock","Psychic"],"negative landorus (incarnate)":["Ground","Flying"],"negative mega abomasnow":["Grass","Ice"],"negative reshiram":["Dragon","Fire"],"negative terapagos":["Normal"],"negative yveltal":["Dark","Flying"],"nidoking":["Poison","Ground"],"nidoqueen":["Poison","Ground"],"nihilego":["Rock","Poison"],"ninetales":["Ice","Fairy"],"noctowl":["Normal","Flying"],"noivern":["Flying","Dragon"],"nosepass":["Rock"],"numel":["Fire","Ground"],"nymble":["Bug"],"obstagoon":["Dark","Normal"],"ogerpon":["Grass","Water"],"ogerpon (wellspring mask)":["Grass","Water"],"okidogi":["Poison","Fighting"],"onix":["Rock","Ground"],"orbeetle":["Bug","Psychic"],"oricorio":["Electric","Flying"],"oshawott":["Water"],"palkia":["Water","Dragon"],"palossand":["Ghost","Ground"],"palpitoad":["Water","Ground"],"pangoro":["Fighting","Dark"],"panpour":["Water"],"pansage":["Grass"],"pansear":["Fire"],"passimian":["Fighting"],"patrat":["Normal"],"pecharunt":["Poison","Ghost"],"pelipper":["Water","Flying"],"persian":["Normal"],"petilil":["Grass"],"phantump":["Ghost","Grass"],"pheromosa":["Bug","Fighting"],"phione":["Water"],"pichu":["Electric"],"pidgeot":["Normal","Flying"],"pidgeotto":["Normal","Flying"],"pidgey":["Normal","Flying"],"pidove":["Normal","Flying"],"pignite":["Fire","Fighting"],"pikachu":["Electric"],"piloswine":["Ice","Ground"],"pincurchin":["Electric"],"pinsir":["Bug"],"piplup":["Water"],"poipole":["Poison"],"poliwag":["Water"],"poliwrath":["Water","Fighting"],"ponyta":["Fire"],"popplio":["Water"],"primal groudon":["Ground","Fire"],"primal kyogre":["Water"],"primarina":["Water","Fairy"],"primeape":["Fighting"],"prinplup":["Water"],"probopass":["Rock","Steel"],"pupitar":["Rock","Ground"],"pyroar":["Fire","Normal"],"quagsire":["Water","Ground"],"quaquaval":["Water","Fighting"],"quaxly":["Water"],"quaxwell":["Water"],"quilava":["Fire"],"quilladin":["Grass"],"qwilfish":["Water","Poison"],"raboot":["Fire"],"raging bolt":["Electric","Dragon"],"raichu":["Electric"],"raikou":["Electric"],"ralts":["Psychic","Fairy"],"rapidash":["Fire"],"rayquaza":["Dragon","Flying"],"regice":["Ice"],"regidrago":["Dragon"],"regieleki":["Electric"],"regigigas":["Normal"],"regirock":["Rock"],"registeel":["Steel"],"remoraid":["Water"],"reshiram":["Dragon","Fire"],"retro glastrier":["Ice"],"retro iron boulder":["Rock","Psychic"],"reuniclus":["Psychic"],"rhydon":["Ground","Rock"],"rhyhorn":["Ground","Rock"],"rhyperior":["Ground","Rock"],"ribombee":["Bug","Fairy"],"rillaboom":["Grass"],"riolu":["Fighting"],"roaring moon":["Dragon","Dark"],"roselia":["Grass","Poison"],"roserade":["Grass","Poison"],"rowlet":["Grass","Flying"],"sableye":["Dark","Ghost"],"salamence":["Dragon","Flying"],"samurott":["Water"],"sandaconda":["Ground"],"sandy shocks":["Electric","Ground"],"sawk":["Fighting"],"sceptile":["Grass"],"scizor":["Bug","Steel"],"scorbunny":["Fire"],"scrafty":["Dark","Fighting"],"scream tail":["Fairy","Psychic"],"scyther":["Bug","Flying"],"seaking":["Water"],"sealeo":["Ice","Water"],"seel":["Water"],"seismitoad":["Water","Ground"],"serperior":["Grass"],"servine":["Grass"],"shadow buzzwole":["Bug","Fighting"],"shadow charmander":["Fire"],"shadow doduo":["Normal","Flying"],"shadow froakie":["Water"],"shadow gouging fire":["Fire","Dragon"],"shadow groudon":["Ground"],"shadow hoppip":["Grass","Flying"],"shadow mega latios":["Dragon","Psychic"],"shadow ogerpon (wellspring mask)":["Grass","Water"],"shadow raikou":["Electric"],"shadow rayquaza":["Dragon","Flying"],"shadow tapu fini":["Water","Fairy"],"shadow volcanion":["Fire","Water"],"shadow wo-chien":["Dark","Grass"],"sharpedo":["Water","Dark"],"shaymin":["Grass"],"shaymin (sky)":["Grass","Flying"],"shelgon":["Dragon"],"shellder":["Water"],"shiftry":["Grass","Dark"],"shiinotic":["Grass","Fairy"],"shiny meditite":["Fighting","Psychic"],"shiny mega metagross":["Steel","Psychic"],"shiny mega mewtwo x":["Psychic","Fighting"],"shiny tapu koko":["Electric","Fairy"],"shiny yveltal":["Dark","Flying"],"shuckle":["Bug","Rock"],"shuppet":["Ghost"],"sigilyph":["Psychic","Flying"],"silvally":["Normal"],"sirfetch'd":["Fighting"],"sirfetchd":["Fighting"],"skarmory":["Steel","Flying"],"skeledirge":["Fire","Ghost"],"skiploom":["Grass","Flying"],"skuntank":["Poison","Dark"],"slaking":["Normal"],"sliggoo":["Dragon"],"slither wing":["Bug","Fighting"],"slowbro":["Water","Psychic"],"slowking":["Water","Psychic"],"slowpoke":["Water","Psychic"],"slugma":["Fire"],"smeargle":["Normal"],"smoliv":["Grass","Normal"],"sneasel":["Dark","Ice"],"snivy":["Grass"],"snorlax":["Normal"],"snorunt":["Ice"],"snover":["Grass","Ice"],"sobble":["Water"],"solgaleo":["Psychic","Steel"],"solrock":["Rock","Psychic"],"spectrier":["Ghost"],"spinda":["Normal"],"spiritomb":["Ghost","Dark"],"sprigatito":["Grass"],"squirtle":["Water"],"stakataka":["Rock","Steel"],"staraptor":["Normal","Flying"],"starmie":["Water","Psychic"],"staryu":["Water"],"steelix":["Steel","Ground"],"stonjourner":["Rock"],"sudowoodo":["Rock"],"suicune":["Water"],"surskit":["Bug","Water"],"swablu":["Normal","Flying"],"swampert":["Water","Ground"],"swanna":["Water","Flying"],"swellow":["Normal","Flying"],"swoobat":["Psychic","Flying"],"sylveon":["Fairy"],"taillow":["Normal","Flying"],"talonflame":["Fire","Flying"],"tangela":["Grass"],"tapu bulu":["Grass","Fairy"],"tapu fini":["Water","Fairy"],"tapu koko":["Electric","Fairy"],"tapu lele":["Psychic","Fairy"],"tarountula":["Bug"],"tauros":["Normal"],"teddiursa":["Normal"],"tentacruel":["Water","Poison"],"tepig":["Fire"],"terapagos":["Normal"],"terrakion":["Rock","Fighting"],"throh":["Fighting"],"thundurus":["Electric","Flying"],"thundurus (therian)":["Electric","Flying"],"thwackey":["Grass"],"ting-lu":["Dark","Ground"],"tinkaton":["Fairy","Steel"],"togedemaru":["Electric","Steel"],"togekiss":["Fairy","Flying"],"torchic":["Fire"],"torkoal":["Fire"],"tornadus":["Flying"],"torracat":["Fire"],"torterra":["Grass","Ground"],"totodile":["Water"],"toucannon":["Normal","Flying"],"toxicroak":["Poison","Fighting"],"toxtricity":["Electric","Poison"],"tranquill":["Normal","Flying"],"treecko":["Grass"],"tropius":["Grass","Flying"],"tsareena":["Grass"],"turtonator":["Fire","Dragon"],"turtwig":["Grass"],"type null":["Normal"],"type: null":["Normal"],"typhlosion":["Fire"],"tyranitar":["Rock","Dark"],"tyrantrum":["Rock","Dragon"],"tyrunt":["Rock","Dragon"],"umbreon":["Dark"],"unfezant":["Normal","Flying"],"urshifu":["Fighting","Dark"],"uxie":["Psychic"],"vanillish":["Ice"],"vanilluxe":["Ice"],"veluza":["Water","Psychic"],"venomoth":["Bug","Poison"],"venusaur":["Grass","Poison"],"vespiquen":["Bug","Flying"],"victini":["Psychic","Fire"],"victreebel":["Grass","Poison"],"vigoroth":["Normal"],"vikavolt":["Bug","Electric"],"vileplume":["Grass","Poison"],"virizion":["Grass","Fighting"],"vivillon":["Bug","Flying"],"volcanion":["Fire","Water"],"volcarona":["Bug","Fire"],"voltorb":["Electric"],"wailord":["Water"],"walking wake":["Water","Dragon"],"walrein":["Ice","Water"],"wartortle":["Water"],"watchog":["Normal"],"wattrel":["Electric","Flying"],"weavile":["Dark","Ice"],"weedle":["Bug","Poison"],"weepinbell":["Grass","Poison"],"weezing":["Poison"],"whirlipede":["Bug","Poison"],"whiscash":["Water","Ground"],"white kyurem":["Dragon","Ice"],"wishiwashi (solo)":["Water"],"wo-chien":["Dark","Grass"],"wugtrio":["Water"],"xatu":["Psychic","Flying"],"xerneas":["Fairy"],"xerneas (neutral)":["Fairy"],"xurkitree":["Electric"],"yanmega":["Bug","Flying"],"yungoos":["Normal"],"yveltal":["Dark","Flying"],"zacian":["Fairy","Steel"],"zamazenta":["Fighting","Steel"],"zamazenta (hero)":["Fighting"],"zapdos":["Electric","Flying"],"zarude":["Dark","Grass"],"zebstrika":["Electric"],"zekrom":["Dragon","Electric"],"zeraora":["Electric"],"zoroark":["Dark"],"zweilous":["Dark","Dragon"],"zygarde":["Dragon","Ground"],"zygarde (complete forme)":["Dragon","Ground"]}
};

const LEGENDARY_LOWER = TARGETS.legendaries.map(l => l.toLowerCase());
const MEGAS_LOWER = TARGETS.megas.map(m => m.toLowerCase());
const GMAX_SPECIES_LOWER = TARGETS.gmaxSpecies.map(g => g.toLowerCase());
const GMAX_LINES_LOWER = (TARGETS.gmaxLines || TARGETS.gmaxSpecies).map(g => g.toLowerCase());
const startersList = TARGETS.starters.map(s => s.toLowerCase());
const rareLinesList = TARGETS.rareLines.map(r => r.toLowerCase());
const PSEUDO_LOWER = (TARGETS.pseudoLegendaries || []).map(p => p.toLowerCase());

// Intersection Sets for accurate labeling
const gmaxMegaStarters = [
    'bulbasaur', 'ivysaur', 'venusaur',
    'charmander', 'charmeleon', 'charizard',
    'squirtle', 'wartortle', 'blastoise'
];
const megaStarters = [
    'treecko', 'grovyle', 'sceptile',
    'torchic', 'combusken', 'blaziken',
    'mudkip', 'marshtomp', 'swampert'
];
const gmaxStarters = [
    'grookey', 'thwackey', 'rillaboom',
    'scorbunny', 'raboot', 'cinderace',
    'sobble', 'drizzile', 'inteleon'
];
const megaGMax = [
    'gastly', 'haunter', 'gengar'
];
const FORMS = TARGETS.specialForms;
const VARIANTS = TARGETS.specialVariants;
const ULTRA_BEASTS = [
    "nihilego", "buzzwole", "pheromosa", "xurkitree", "celesteela", "kartana", "guzzlord",
    "poipole", "naganadel", "stakataka", "blacephalon"
];
const PARADOX = [
    "great tusk", "scream tail", "brute bonnet", "flutter mane", "slither wing", "sandy shocks",
    "iron treads", "iron bundle", "iron hands", "iron jugulis", "iron moth", "iron thorns",
    "roaring moon", "iron valiant", "walking wake", "iron leaves",
    "gouging fire", "raging bolt", "iron boulder", "iron crown"
];

// Runtime Configuration synced with host
let config = {
    targetPreset: 'legendaries',
    findLegendaries: true,
    legendaryClassic: true,
    legendaryUltraBeasts: true,
    legendaryParadox: true,
    findMegasAndGigantamax: false,
    megaTierMegas: true,
    megaTierGMax: true,
    megaTierStarters: true,
    findAnySpecialVariant: false,
    enableVariantFilter: false,
    selectedVariants: ['normal', ...VARIANTS],
    customTargetList: '',
    blacklistList: '',
    enableLevelFilter: false,
    levelFilterMode: 'min',
    levelFilterValue: 50,
    levelFilterScope: 'targets',
    avoidDuplicates: true,
    hideAdsCosmetically: true
};
try {
    // Scrub any legacy bot keys from shared origin localStorage so site scripts cannot inspect them
    if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem('deluge_cached_target_config');
        window.localStorage.removeItem('deluge_cached_collection');
    }
} catch (_) {}
try {
    const cachedCfgRaw = sessionStorage.getItem('deluge_cached_target_config');
    if (cachedCfgRaw) {
        const parsedCfg = JSON.parse(cachedCfgRaw);
        if (parsedCfg && typeof parsedCfg === 'object') {
            config = Object.assign({}, config, parsedCfg);
        }
    }
} catch (_) {}

// --- OPTION B: SMOOTH COSMETIC ADBLOCK & ADS LISTENER ENGINE ---
// Preserves 100% network connectivity for DelugeRPG script verification
// while eliminating blank wrapper gaps, layout jumping, and intrusive ads
const COSMETIC_AD_STYLE_ID = 'stealth-cosmetic-ad-hide';
const COSMETIC_AD_CSS = [
    '/* DelugeRPG Smooth Cosmetic Adblock Simulation (Network Intact, Zero-Shift Hiding) */',
    'div[id^="div-gpt-ad"],',
    'div[id*="-gpt-ad-"],',
    'div[id^="google_ads_iframe"],',
    'div[id*="google_ads_iframe"],',
    'div[id^="aswift_"],',
    'div[id*="-aswift-"],',
    'div[id*="aswift_host"],',
    'ins.adsbygoogle,',
    'ins.adsbygoogle-noablate,',
    '.google-auto-placed,',
    'iframe[id^="google_ads_iframe"],',
    'iframe[id*="google_ads_iframe"],',
    'iframe[id^="aswift_"],',
    'iframe[name^="aswift_"],',
    'iframe[id*="ad_iframe"],',
    'iframe[src*="doubleclick.net"],',
    'iframe[src*="googlesyndication.com"],',
    'iframe[src*="googleads"],',
    'div[class*="grippy-host"],',
    'div[data-google-vignette],',
    'div[id*="google-interstitial"],',
    'div[class*="google-interstitial"],',
    'div[id*="google-rewarded-video"],',
    'div[aria-label="Advertisement"],',
    '.advertisement,',
    '.ad-slot,',
    '.ad-container,',
    '.ad-wrapper,',
    '.ad-banner,',
    '.ad-leaderboard,',
    '.ad_unit,',
    '.ad-unit,',
    'div[id="top-ad"],',
    'div[id="bottom-ad"],',
    'div[id="side-ad"],',
    'div[id="header-ad"],',
    'div[id="footer-ad"],',
    'div[class*="ad-leaderboard"],',
    'div[class*="ad-banner"],',
    'div[class*="ad-container"],',
    'div[class*="ad-wrapper"],',
    'div[class*="ad_unit"],',
    'div[class*="ad-unit"],',
    'div[id*="interstitial"],',
    'div[class*="interstitial"],',
    'div[class*="ad-overlay"],',
    'div[id*="ad-overlay"],',
    'div[class*="overlay-ad"],',
    'div[id*="overlay-ad"],',
    'div[id^="oa-360-"],',
    'div[id*="oa-360"],',
    'div[class*="oa-360"],',
    'div[id*="optad360"],',
    'div[class*="optad360"],',
    'a[href*="optad360"],',
    'img[src*="optad360"],',
    '[data-smooth-ad-collapsed="true"],',
    '[data-ad-parent-collapsed="true"] {',
    '    display: none !important;',
    '    visibility: hidden !important;',
    '    height: 0 !important;',
    '    min-height: 0 !important;',
    '    max-height: 0 !important;',
    '    width: 0 !important;',
    '    min-width: 0 !important;',
    '    max-width: 0 !important;',
    '    margin: 0 !important;',
    '    padding: 0 !important;',
    '    border: none !important;',
    '    outline: none !important;',
    '    opacity: 0 !important;',
    '    pointer-events: none !important;',
    '    overflow: hidden !important;',
    '    background: transparent !important;',
    '}',
    '/* Eliminate empty layout wrappers hosting only ad units */',
    'div:has(> ins.adsbygoogle:only-child),',
    'div:has(> div[id^="div-gpt-ad"]:only-child),',
    'div:has(> div[id^="oa-360-"]:only-child),',
    'div:has(> iframe[id^="aswift_"]:only-child),',
    'div:has(> iframe[src*="googleads"]:only-child) {',
    '    height: 0 !important;',
    '    min-height: 0 !important;',
    '    max-height: 0 !important;',
    '    margin: 0 !important;',
    '    padding: 0 !important;',
    '    border: none !important;',
    '    overflow: hidden !important;',
    '    background: transparent !important;',
    '    pointer-events: none !important;',
    '}',
    '/* Restore viewport scroll/interaction if interstitial scripts attempt to lock it */',
    'html, body {',
    '    overflow: auto !important;',
    '}',
    '/* Core DelugeRPG Layout Immunity: Top header, navbar, logo, user info and game maps */',
    '#del_header {',
    '    visibility: visible !important;',
    '    opacity: 1 !important;',
    '    padding-top: 10px !important;',
    '}',
    '#navwrap {',
    '    visibility: visible !important;',
    '    opacity: 1 !important;',
    '}',
    '#navwrap.affix {',
    '    top: 10px !important;',
    '}',
    '#del_header #navwrap,',
    '#del_header #navwrap *,',
    '#logo,',
    '#logo *,',
    '#navid,',
    '#navid *,',
    '#navinf,',
    '#navinf *,',
    '#content,',
    '#content *,',
    '.alert,',
    '.alert *,',
    '.notify_done,',
    '.notify_done *,',
    '.notify,',
    '.notify * {',
    '    visibility: visible !important;',
    '    opacity: 1 !important;',
    '    pointer-events: auto !important;',
    '}',
    '#menuad {',
    '    height: 0px !important;',
    '    min-height: 0px !important;',
    '    max-height: 0px !important;',
    '    margin: 0px !important;',
    '    padding: 0px !important;',
    '    overflow: hidden !important;',
    '    display: none !important;',
    '}',
    '/* Suppress Chromium focus ring outline on game containers and buttons */',
    ':focus, :focus-visible {',
    '    outline: none !important;',
    '}',
    'button:focus, input:focus, select:focus, textarea:focus, div:focus, form:focus, a:focus {',
    '    outline: none !important;',
    '}'
].join('\n');

const STEALTH_FOCUS_STYLE_ID = 'stealth-clean-focus-outline';
const STEALTH_FOCUS_CSS = [
    '/* Suppress Chromium focus ring outline on game containers and buttons */',
    ':focus, :focus-visible {',
    '    outline: none !important;',
    '}',
    'button:focus, input:focus, select:focus, textarea:focus, div:focus, form:focus, a:focus {',
    '    outline: none !important;',
    '}'
].join('\n');

function applyCleanFocusOutline() {
    try {
        let styleEl = document.getElementById(STEALTH_FOCUS_STYLE_ID);
        if (!styleEl) {
            styleEl = document.createElement('style');
            styleEl.id = STEALTH_FOCUS_STYLE_ID;
            styleEl.type = 'text/css';
            styleEl.textContent = STEALTH_FOCUS_CSS;
            const parent = document.head || document.documentElement || document.body;
            if (parent) {
                parent.appendChild(styleEl);
            }
        }
    } catch (_) {}
}

function vaccinateLinksAgainstVignettes() {
    if (config.hideAdsCosmetically === false) return;
}

function dismissGoogleVignetteOverlay() {
    if (config.hideAdsCosmetically === false) return;
    try {
        // Native DelugeRPG Modal Protection: Never dismiss or click if a native game modal/dialog is open!
        if (document.body && document.body.classList.contains('modal-open')) return;
        const nativeModal = document.querySelector('.modal.in, .modal.show, .modal[style*="display: block"], [role="dialog"][style*="display: block"], #cboxOverlay[style*="display: block"]');
        if (nativeModal) return;

        // A. Clean vignette hash from URL without navigation
        if (window.location.hash && window.location.hash.indexOf('google_vignette') !== -1) {
            try {
                history.replaceState(null, '', window.location.pathname + window.location.search);
            } catch (_) {}
        }

        // B. Auto-click native Google Vignette dismiss / close buttons (STRICTLY within ad containers)
        const dismissSelectors = [
            '#dismiss-button',
            'div#dismiss-button',
            'button#dismiss-button',
            'div[aria-label="Close ad" i]',
            'button[aria-label="Close ad" i]',
            '.grippy-host'
        ];

        for (let s = 0; s < dismissSelectors.length; s++) {
            const btns = document.querySelectorAll(dismissSelectors[s]);
            for (let bIdx = 0; bIdx < btns.length; bIdx++) {
                const btn = btns[bIdx];
                if (!btn || btn.offsetParent === null) continue;
                // Strict isolation: Never click anything inside DelugeRPG page/modal containers!
                if (btn.closest && btn.closest('.modal, .modal-dialog, .modal-content, [role="dialog"], #cboxContent, #colorbox, .ui-dialog, form, #user_pokes, #showmon, .boxwrap, #pokedex, #team, main, #main, #content, .content, #del_header, #navwrap, nav, table')) {
                    continue;
                }
                // Must be verified ad-related (inside an ad iframe, ins.adsbygoogle, or ad container)
                const isAdRelated = !!(btn.id === 'dismiss-button' || (btn.classList && btn.classList.contains('grippy-host')) || (btn.closest && btn.closest('ins.adsbygoogle, [data-vignette-loaded], [id*="aswift"], [id*="google"], [class*="vignette"], [id*="vignette"], div[id^="div-gpt-ad"]')));
                if (!isAdRelated) continue;
                try {
                    btn.click();
                } catch (_) {}
            }
        }

        // C. Collapse any fixed or class-based full-screen ad/interstitial overlays holding ad frames or blocking clicks
        const fixedElements = document.querySelectorAll(
            'div[style*="position: fixed"], div[style*="position:fixed"], ins.adsbygoogle[data-vignette-loaded], .fc-ab-root, .fc-dialog-overlay, div[class*="vignette" i], div[id*="vignette" i], ins[class*="vignette" i], div[class*="interstitial" i], div[id*="interstitial" i]'
        );
        for (let f = 0; f < fixedElements.length; f++) {
            const el = fixedElements[f];
            if (el.id === 'del_header' || el.id === 'navwrap' || (el.closest && el.closest('#del_header, #navwrap, nav, .modal, .modal-backdrop, .modal-dialog, [role="dialog"], #cboxContent, #colorbox, .ui-dialog, form, #user_pokes, #showmon, .boxwrap, #pokedex, #team, main, #main, #content, .content, table, .alert, .notify_done, .notify'))) {
                continue;
            }
            const hasAdChild = el.querySelector('iframe[src*="google"], iframe[src*="doubleclick"], iframe[id^="aswift"], ins.adsbygoogle, #dismiss-button, div[id^="oa-360-"], div[class*="optad360"]');
            const clsLow = (el.className && typeof el.className === 'string') ? el.className.toLowerCase() : '';
            const idLow = (el.id || '').toLowerCase();
            const isAd = (idLow && (idLow.indexOf('aswift') !== -1 || idLow.indexOf('google') !== -1 || idLow.indexOf('oa-360') !== -1 || idLow.indexOf('optad360') !== -1 || idLow.indexOf('vignette') !== -1)) ||
                clsLow.indexOf('fc-ab-root') !== -1 || clsLow.indexOf('fc-dialog-overlay') !== -1 || clsLow.indexOf('vignette') !== -1 || clsLow.indexOf('interstitial') !== -1;
            if (hasAdChild || isAd || el.hasAttribute('data-vignette-loaded')) {
                if (el.style.getPropertyValue('display') !== 'none') {
                    el.style.setProperty('display', 'none', 'important');
                    el.style.setProperty('pointer-events', 'none', 'important');
                    el.style.setProperty('visibility', 'hidden', 'important');
                }
            }
        }

        // D. Prevent ad scripts from locking document body scrolling
        if (document.body && document.body.style && document.body.style.overflow === 'hidden') {
            document.body.style.overflow = '';
        }
        if (document.documentElement && document.documentElement.style && document.documentElement.style.overflow === 'hidden') {
            document.documentElement.style.overflow = '';
        }
    } catch (_) {}
}

// --- ACTIVE ADS LISTENER & TELEMETRY REGISTRY ---
const detectedAdsRegistry = new Map();
let adsBroadcastDebounceTimer = null;
let adsObserverInstance = null;

const AD_DISCOVERY_SELECTORS = [
    'ins.adsbygoogle',
    'ins.adsbygoogle-noablate',
    'div[id^="div-gpt-ad"]',
    'div[id*="-gpt-ad-"]',
    'iframe[id^="google_ads_iframe"]',
    'iframe[id*="google_ads_iframe"]',
    'iframe[id^="aswift_"]',
    'iframe[name^="aswift_"]',
    'iframe[id*="ad_iframe"]',
    'iframe[src*="doubleclick.net"]',
    'iframe[src*="googlesyndication.com"]',
    'iframe[src*="googleads"]',
    'div[class*="grippy-host"]',
    'div[data-google-vignette]',
    'div[id*="google-interstitial"]',
    'div[class*="google-interstitial"]',
    'div[id*="google-rewarded-video"]',
    'div[aria-label="Advertisement"]',
    '.advertisement',
    '.ad-slot',
    '.ad-container',
    '.ad-wrapper',
    '.ad-banner',
    '.ad-leaderboard',
    '.ad_unit',
    '.ad-unit',
    'div[id="top-ad"]',
    'div[id="bottom-ad"]',
    'div[id="side-ad"]',
    'div[id="header-ad"]',
    'div[id="footer-ad"]',
    'div[id^="oa-360-"]',
    'div[id*="oa-360"]',
    'div[class*="oa-360"]',
    'div[id*="optad360"]',
    'div[class*="optad360"]',
    'a[href*="optad360"]',
    'img[src*="optad360"]'
];

function classifyAdElement(el) {
    if (!el || !el.tagName) return null;
    const tag = el.tagName.toUpperCase();
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'HEAD' || tag === 'META' || tag === 'LINK' || tag === 'BR' || tag === 'NOSCRIPT') return null;
    if (el.id === 'del_header' || el.id === 'navwrap' || tag === 'NAV') return null;
    const id = (typeof el.id === 'string') ? el.id : (el.getAttribute ? (el.getAttribute('id') || '') : '');
    const cls = (typeof el.className === 'string') ? el.className : (el.getAttribute ? (el.getAttribute('class') || '') : '');
    const src = (typeof el.src === 'string') ? el.src : (el.getAttribute ? (el.getAttribute('src') || '') : '');
    const elName = (typeof el.name === 'string') ? el.name : (el.getAttribute ? (el.getAttribute('name') || '') : '');

    let type = '';
    let slotId = '';

    if (tag === 'INS' && (cls.includes('adsbygoogle') || el.hasAttribute('data-ad-client') || el.hasAttribute('data-ad-slot'))) {
        type = 'Google AdSense';
        slotId = el.getAttribute('data-ad-slot') || el.getAttribute('data-ad-client') || '';
    } else if (id.startsWith('div-gpt-ad') || id.includes('-gpt-ad-') || (tag === 'IFRAME' && id.includes('google_ads_iframe'))) {
        type = 'Google Publisher Tag (GPT)';
        slotId = id;
    } else if (id.startsWith('oa-360-') || id.includes('oa-360') || id.includes('optad360') || cls.includes('oa-360') || cls.includes('optad360') || (tag === 'A' && typeof el.href === 'string' && el.href.includes('optad360')) || (tag === 'IMG' && src.includes('optad360'))) {
        type = 'optAd360 Network / Badge';
        slotId = id || 'optad360';
    } else if (el.hasAttribute('data-google-vignette') || id.includes('vignette') || el.hasAttribute('data-vignette-loaded') || id === 'dismiss-button') {
        type = 'Google Vignette Interstitial';
    } else if (cls.includes('grippy-host') || cls.includes('grippy') || id.includes('anchor')) {
        type = 'Sticky / Anchor Banner';
    } else if (id.includes('rewarded-video') || cls.includes('video-ad')) {
        type = 'Video / Rewarded Ad';
    } else if (tag === 'IFRAME' && (id.startsWith('aswift_') || (elName && elName.startsWith('aswift_')))) {
        type = 'Google AdSense';
    } else if (tag === 'IFRAME' && (src.includes('doubleclick') || src.includes('googlesyndication') || src.includes('googleads') || src.includes('amazon-adsystem') || src.includes('criteo') || src.includes('nitropay') || src.includes('playwire') || src.includes('venatus'))) {
        type = 'Third-Party Ad Network';
    } else if (id === 'top-ad' || id === 'bottom-ad' || id === 'side-ad' || id === 'header-ad' || id === 'footer-ad' || cls.includes('ad-container') || cls.includes('ad-wrapper') || cls.includes('ad-banner') || cls.includes('ad-leaderboard') || cls.includes('advertisement') || cls.includes('ad_unit') || cls.includes('ad-unit')) {
        type = 'Deluge Ad Container';
    } else if (el.textContent && /^(advertisement|sponsored|ads? by google)$/i.test(el.textContent.trim())) {
        type = 'Ad Notice Label';
    }

    if (!type) return null;

    let rect = { width: 0, height: 0, top: 0, left: 0 };
    try {
        const clientRect = el.getBoundingClientRect();
        rect = {
            width: Math.round(clientRect.width),
            height: Math.round(clientRect.height),
            top: Math.round(clientRect.top),
            left: Math.round(clientRect.left)
        };
    } catch (_) {}

    let parentInfo = 'None';
    if (el.parentElement) {
        const p = el.parentElement;
        parentInfo = p.tagName + (p.id ? '#' + p.id : (p.className && typeof p.className === 'string' ? '.' + p.className.split(' ')[0] : ''));
    }

    return {
        type: type,
        tag: tag,
        elementId: id,
        classes: cls,
        slotId: slotId,
        src: src ? src.slice(0, 100) : '',
        dimensions: rect,
        parentContainer: parentInfo,
        status: 'Smoothly Collapsed (0px)',
        pageUrl: window.location.pathname + window.location.search,
        detectedAt: new Date().toLocaleTimeString()
    };
}

function getAdElementKey(el, adType) {
    if (el.id) return `${adType}:${el.tagName}#${el.id}`;
    const slot = el.getAttribute && (el.getAttribute('data-ad-slot') || el.getAttribute('data-ad-client'));
    if (slot) return `${adType}:${el.tagName}[slot=${slot}]`;
    if (el.src) return `${adType}:${el.tagName}[src=${el.src.slice(0, 60)}]`;
    const parentTag = el.parentElement ? el.parentElement.tagName : 'ROOT';
    const cls = el.className && typeof el.className === 'string' ? el.className.split(' ').slice(0, 2).join('.') : '';
    return `${adType}:${parentTag}>${el.tagName}.${cls}`;
}

function smoothCollapseAd(el, adInfo) {
    if (config.hideAdsCosmetically === false) return;
    try {
        const alreadyCollapsed = el.hasAttribute('data-smooth-ad-collapsed');
        if (!alreadyCollapsed) {
            // 1. Smooth zero-footprint collapse on target element
            el.style.setProperty('display', 'none', 'important');
            el.style.setProperty('visibility', 'hidden', 'important');
            el.style.setProperty('height', '0px', 'important');
            el.style.setProperty('min-height', '0px', 'important');
            el.style.setProperty('max-height', '0px', 'important');
            el.style.setProperty('width', '0px', 'important');
            el.style.setProperty('min-width', '0px', 'important');
            el.style.setProperty('max-width', '0px', 'important');
            el.style.setProperty('margin', '0px', 'important');
            el.style.setProperty('padding', '0px', 'important');
            el.style.setProperty('border', 'none', 'important');
            el.style.setProperty('outline', 'none', 'important');
            el.style.setProperty('opacity', '0', 'important');
            el.style.setProperty('pointer-events', 'none', 'important');
            el.style.setProperty('overflow', 'hidden', 'important');
            el.setAttribute('data-smooth-ad-collapsed', 'true');
        }

        // Header Immunity: Do not traverse or collapse parents inside the site header
        if (el.closest && el.closest('#del_header, #navwrap, nav, header')) {
            return;
        }

        // 2. Parent wrapper collapse (eliminates empty white/gray boxes and space gaps)
        const PROTECTED_CORE_IDS = new Set([
            'del_header', 'navwrap', 'navid', 'navinf', 'logo', 'menuad', 'map',
            'del_main', 'col1', 'col2', 'ncol1', 'ba-map', 'ba-map-ext', 'loadmap', 'show-poke', 'showpoke',
            'catch', 'battle', 'opponent', 'player', 'viewpokes', 'pokebox',
            'userloggedin', 'content', 'main', 'userpokeballs', 'myteam', 'alert', 'notify', 'notify_done'
        ]);

        let parent = el.parentElement;
        let depth = 0;
        while (parent && depth < 3 && parent !== document.body && parent !== document.documentElement) {
            const rawPid = parent.id || '';
            const pid = rawPid.toLowerCase();
            const pcls = (parent.className && typeof parent.className === 'string' ? parent.className : '').toLowerCase();

            // STRICT DELUGERPG IMMUNITY: Stop traversal immediately at navigation, game containers, cards, and grid columns
            if (
                PROTECTED_CORE_IDS.has(pid) ||
                parent.tagName === 'NAV' ||
                parent.tagName === 'HEADER' ||
                parent.tagName === 'TD' ||
                parent.tagName === 'TR' ||
                parent.tagName === 'TH' ||
                parent.tagName === 'TABLE' ||
                parent.tagName === 'FORM' ||
                parent.tagName === 'UL' ||
                parent.tagName === 'OL' ||
                parent.tagName === 'LI' ||
                pid === 'del_header' ||
                pid === 'navwrap' ||
                /(^|[-_ ])(card|col|gym|trainer|leader|badge|member|team|battle|arena|challenge|viewpokes|showteam|pokebox|slot|box|grid|alert|notify)([-_ ]|$)/i.test(pcls) ||
                /(^|[-_ ])(card|col|gym|trainer|leader|badge|member|team|battle|arena|challenge|viewpokes|showteam|pokebox|slot|box|grid|alert|notify)([-_ ]|$)/i.test(pid) ||
                (parent.querySelector && parent.querySelector('#navwrap, nav, #logo, #userloggedin, #map, #opponent, #player, #viewpokes, .alert, .notify_done, .notify')) ||
                (parent.closest && parent.closest('#navwrap, nav, #logo, #userloggedin, .alert, .notify_done, .notify'))
            ) {
                break;
            }

            if (parent.hasAttribute('data-ad-parent-collapsed')) {
                parent = parent.parentElement;
                depth++;
                continue;
            }

            // Word-boundary token check to avoid false positives (e.g. 'header', 'trade', 'badge', 'shadow', 'loading')
            const isAdParent = /(^|[-_]|menu)(ads?|adunit|advert|advertisement|adcontainer|adbanner|banner|adwrapper|adslot)([-_]|$)/i.test(pid) ||
                               /(^|[-_])(ads?|adunit|advert|advertisement|adcontainer|adbanner|banner|adwrapper|adslot|google-auto-placed)([-_]|$)/i.test(pcls) ||
                               pid.includes('gpt-ad') || pid.includes('aswift');

            let nonAdChildrenCount = 0;
            if (parent.children) {
                for (let c = 0; c < parent.children.length; c++) {
                    const child = parent.children[c];
                    if (!child.hasAttribute('data-smooth-ad-collapsed') && child.tagName !== 'SCRIPT' && child.tagName !== 'STYLE' && child.tagName !== 'BR') {
                        const childText = (child.textContent || '').trim();
                        const hasMediaOrNav = child.querySelector && child.querySelector('img, svg, canvas, nav, a, button, input, iframe:not([src*="google"]):not([src*="doubleclick"])');
                        if ((childText.length > 0 && !/^(advertisement|sponsored|ads? by google)$/i.test(childText)) || hasMediaOrNav) {
                            nonAdChildrenCount++;
                        }
                    }
                }
            }

            if (isAdParent && nonAdChildrenCount === 0) {
                parent.style.setProperty('height', '0px', 'important');
                parent.style.setProperty('min-height', '0px', 'important');
                parent.style.setProperty('max-height', '0px', 'important');
                parent.style.setProperty('margin', '0px', 'important');
                parent.style.setProperty('padding', '0px', 'important');
                parent.style.setProperty('border', 'none', 'important');
                parent.style.setProperty('outline', 'none', 'important');
                parent.style.setProperty('overflow', 'hidden', 'important');
                parent.style.setProperty('background', 'transparent', 'important');
                parent.setAttribute('data-ad-parent-collapsed', 'true');
                if (adInfo) adInfo.status = 'Parent Wrapper Collapsed';
            }
            parent = parent.parentElement;
            depth++;
        }

        // 3. Clear Google Auto Ads body padding that causes huge top/bottom gaps
        if (adInfo && adInfo.type === 'Sticky / Anchor Banner') {
            if (document.body) {
                document.body.style.removeProperty('padding-top');
                document.body.style.removeProperty('padding-bottom');
            }
            if (document.documentElement) {
                document.documentElement.style.removeProperty('padding-top');
                document.documentElement.style.removeProperty('padding-bottom');
            }
        }
    } catch (_) {}
}

let lastOptAd360EmitTs = 0;
const MAX_DETECTED_ADS_REGISTRY = 120;

function inspectAndRegisterAd(el) {
    if (!el || el.nodeType !== 1) return null;
    const info = classifyAdElement(el);
    if (!info) return null;

    const key = getAdElementKey(el, info.type);
    const isNew = !detectedAdsRegistry.has(key);

    smoothCollapseAd(el, info);

    if (isNew && detectedAdsRegistry.size >= MAX_DETECTED_ADS_REGISTRY) {
        const oldestKey = detectedAdsRegistry.keys().next().value;
        if (oldestKey !== undefined) detectedAdsRegistry.delete(oldestKey);
    }
    detectedAdsRegistry.set(key, info);

    if (isNew) {
        const isEphemeralOptAd360 = Boolean(info.type === 'optAd360 Network / Badge' && info.slotId && String(info.slotId).startsWith('oa-360-'));
        const nowTs = Date.now();
        if (!isEphemeralOptAd360 || (nowTs - lastOptAd360EmitTs) >= 5000) {
            if (isEphemeralOptAd360) lastOptAd360EmitTs = nowTs;
            try {
                ipcRenderer.sendToHost('ad-detected-event', info);
            } catch (_) {}
        }
        scheduleAdsBroadcast();
    }
    return info;
}

function healDelugeHeader() {
    try {
        const delHeader = document.getElementById('del_header');
        if (delHeader) {
            if (delHeader.hasAttribute('data-ad-parent-collapsed') || delHeader.hasAttribute('data-smooth-ad-collapsed')) {
                delHeader.removeAttribute('data-ad-parent-collapsed');
                delHeader.removeAttribute('data-smooth-ad-collapsed');
                delHeader.style.removeProperty('display');
                delHeader.style.removeProperty('height');
                delHeader.style.removeProperty('min-height');
                delHeader.style.removeProperty('max-height');
                delHeader.style.removeProperty('margin');
                delHeader.style.removeProperty('padding');
                delHeader.style.removeProperty('overflow');
                delHeader.style.removeProperty('visibility');
                delHeader.style.removeProperty('opacity');
                delHeader.style.removeProperty('pointer-events');
            }
            if (delHeader.style.getPropertyValue('padding-top') !== '10px') {
                delHeader.style.setProperty('padding-top', '10px', 'important');
            }

            const collapsedChildren = delHeader.querySelectorAll('[data-ad-parent-collapsed], [data-smooth-ad-collapsed]');
            for (let i = 0; i < collapsedChildren.length; i++) {
                const node = collapsedChildren[i];
                if (node.id !== 'menuad' && (!node.closest || !node.closest('#menuad'))) {
                    node.removeAttribute('data-ad-parent-collapsed');
                    node.removeAttribute('data-smooth-ad-collapsed');
                    node.style.removeProperty('display');
                    node.style.removeProperty('visibility');
                    node.style.removeProperty('opacity');
                }
            }
        }
        const navwrap = document.getElementById('navwrap');
        if (navwrap && (navwrap.hasAttribute('data-ad-parent-collapsed') || navwrap.hasAttribute('data-smooth-ad-collapsed'))) {
            navwrap.removeAttribute('data-ad-parent-collapsed');
            navwrap.removeAttribute('data-smooth-ad-collapsed');
            navwrap.style.removeProperty('display');
            navwrap.style.removeProperty('height');
            navwrap.style.removeProperty('min-height');
            navwrap.style.removeProperty('max-height');
            navwrap.style.removeProperty('overflow');
            navwrap.style.removeProperty('visibility');
            navwrap.style.removeProperty('opacity');
            navwrap.style.removeProperty('align-items');
            navwrap.style.removeProperty('justify-content');
            navwrap.style.removeProperty('width');
        }
        const menuad = document.getElementById('menuad');
        if (menuad && menuad.style.getPropertyValue('display') !== 'none') {
            menuad.style.setProperty('display', 'none', 'important');
            menuad.style.setProperty('height', '0px', 'important');
            menuad.style.setProperty('overflow', 'hidden', 'important');
        }
    } catch (_) {}
}

function scanAllAdsInDOM() {
    try {
        for (let i = 0; i < AD_DISCOVERY_SELECTORS.length; i++) {
            const elements = document.querySelectorAll(AD_DISCOVERY_SELECTORS[i]);
            for (let j = 0; j < elements.length; j++) {
                inspectAndRegisterAd(elements[j]);
            }
        }

        // Clean notice labels (e.g. text containing "Advertisement")
        const labelCandidates = document.querySelectorAll('.ad-notice, .ad-label, small, p.text-muted');
        for (let l = 0; l < labelCandidates.length; l++) {
            const el = labelCandidates[l];
            if (el.closest && el.closest('#del_header, #navwrap, nav, #logo, #userloggedin')) continue;
            if (el.children.length === 0 && el.textContent) {
                const txt = el.textContent.trim();
                if (/^(advertisement|sponsored|ads? by google)$/i.test(txt)) {
                    inspectAndRegisterAd(el);
                }
            }
        }
        healDelugeHeader();
    } catch (_) {}
}

let _adsScanDebounceTimer = null;
function scheduleAdsScanDebounced(delayMs) {
    if (_adsScanDebounceTimer) clearTimeout(_adsScanDebounceTimer);
    _adsScanDebounceTimer = setTimeout(() => {
        vaccinateLinksAgainstVignettes();
        dismissGoogleVignetteOverlay();
        scanAllAdsInDOM();
    }, delayMs || 400);
}

function scheduleAdsBroadcast() {
    if (adsBroadcastDebounceTimer) clearTimeout(adsBroadcastDebounceTimer);
    adsBroadcastDebounceTimer = setTimeout(() => {
        try {
            const list = Array.from(detectedAdsRegistry.values());
            const types = {};
            for (let i = 0; i < list.length; i++) {
                const t = list[i].type;
                types[t] = (types[t] || 0) + 1;
            }
            ipcRenderer.sendToHost('ads-listener-update', {
                summary: {
                    total: list.length,
                    types: types,
                    pageUrl: window.location.pathname + window.location.search
                },
                ads: list
            });
        } catch (_) {}
    }, 1200);
}

function initAdsObserver() {
    if (adsObserverInstance) return;
    try {
        const root = document.documentElement || document.body;
        if (!root) return;

        adsObserverInstance = new MutationObserver((mutations) => {
            let shouldScan = false;
            for (let m = 0; m < mutations.length; m++) {
                const mut = mutations[m];
                const targetId = (mut.target && mut.target.id) ? mut.target.id : '';
                if (targetId === 'show-poke' || targetId === 'showpoke' || targetId === 'dexy' || targetId === 'sasprites' || targetId === 'directions' || targetId === 'mapmove') {
                    continue;
                }
                if (mut.addedNodes && mut.addedNodes.length > 0) {
                    for (let n = 0; n < mut.addedNodes.length; n++) {
                        const node = mut.addedNodes[n];
                        if (node.nodeType === 1) {
                            if (inspectAndRegisterAd(node)) {
                                shouldScan = true;
                            } else if (node.querySelector && node.querySelector('ins.adsbygoogle, iframe[id^="aswift_"], iframe[id^="google_ads"], div[id^="oa-360-"], div[id^="div-gpt-ad"]')) {
                                shouldScan = true;
                            }
                        }
                    }
                }
            }
            if (shouldScan) {
                scheduleAdsScanDebounced(400);
            }
        });

        adsObserverInstance.observe(root, {
            childList: true,
            subtree: true
        });
    } catch (_) {}
}

function initAdPushesHook() {
    try {
        if (typeof window !== 'undefined') {
            if (!window.adsbygoogle) {
                window.adsbygoogle = [];
            }
            if (!_adsbygoogleHooked) {
                _adsbygoogleHooked = true;
                const originalPush = window.adsbygoogle.push;
                window.adsbygoogle.push = function(...args) {
                    try {
                        setTimeout(scanAllAdsInDOM, 50);
                    } catch (_) {}
                    return originalPush ? originalPush.apply(this, args) : [].push.apply(this, args);
                };
            }
        }
    } catch (_) {}
}

function applyCosmeticAdHiding() {
    try {
        const shouldHide = config.hideAdsCosmetically !== false;
        let styleEl = document.getElementById(COSMETIC_AD_STYLE_ID);
        if (shouldHide) {
            if (!styleEl) {
                styleEl = document.createElement('style');
                styleEl.id = COSMETIC_AD_STYLE_ID;
                styleEl.type = 'text/css';
                styleEl.textContent = COSMETIC_AD_CSS;
                const parent = document.head || document.documentElement || document.body;
                if (parent) {
                    parent.appendChild(styleEl);
                }
            }
            vaccinateLinksAgainstVignettes();
            dismissGoogleVignetteOverlay();
            healDelugeHeader();
            scanAllAdsInDOM();
            initAdsObserver();
            initAdPushesHook();
        } else {
            if (styleEl && styleEl.parentNode) {
                styleEl.parentNode.removeChild(styleEl);
            }
            healDelugeHeader();
        }
    } catch (_) {}
}

// Initial application of Option B & Ads Listener
healDelugeHeader();
applyCleanFocusOutline();
applyCosmeticAdHiding();
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        healDelugeHeader();
        applyCosmeticAdHiding();
        scanAllAdsInDOM();
        initAdsObserver();
    });
} else {
    healDelugeHeader();
    scanAllAdsInDOM();
    initAdsObserver();
}
window.addEventListener('load', () => {
    healDelugeHeader();
    scanAllAdsInDOM();
});

// Periodic lightweight sweep (every 2.5s) to catch delayed or asynchronously injected ads
setInterval(() => {
    if (config.hideAdsCosmetically !== false) {
        vaccinateLinksAgainstVignettes();
        dismissGoogleVignetteOverlay();
        healDelugeHeader();
        scanAllAdsInDOM();
    }
}, 2500);

// Host IPC triggers for Ads Listener
ipcRenderer.on('scan-page-ads', () => {
    scanAllAdsInDOM();
    scheduleAdsBroadcast();
});

ipcRenderer.on('clear-ads-registry', () => {
    detectedAdsRegistry.clear();
    scheduleAdsBroadcast();
});

let configSynced = false;
let lastSyncedConfigStr = '';
ipcRenderer.on('update-config', (event, newSettings) => {
    if (newSettings) {
        config = Object.assign({}, config, newSettings);
        if (config.targetPreset === 'legendaries' || config.targetPreset === 'megas' || config.targetPreset === 'legend_megas') {
            config.findAnySpecialVariant = false;
            config.enableVariantFilter = false;
        }
        configSynced = true;
        applyCosmeticAdHiding();
        const currentStr = JSON.stringify(config);
        try {
            sessionStorage.setItem('deluge_cached_target_config', currentStr);
            if (typeof window !== 'undefined' && window.localStorage) {
                window.localStorage.removeItem('deluge_cached_target_config');
            }
        } catch (_) {}
        if (currentStr !== lastSyncedConfigStr) {
            lastSyncedConfigStr = currentStr;
            lastFoundTarget = '';
            lastIgnoredEncounter = '';
            lastEvaluatedEncounterSignature = '';
            console.log('[PokePreload] Target filters synchronized immediately:',
                'Legendaries=' + (config.findLegendaries !== false),
                'Megas=' + (!!config.findMegasAndGigantamax),
                'WildVariants=' + (!!config.findAnySpecialVariant),
                'Preset=' + (config.targetPreset || 'custom')
            );
        }
        if (isHuntingActive) {
            scanForTargets();
        }
    }
});

// Proactively pull configuration from host
ipcRenderer.sendToHost('request-config');
const configSyncInterval = setInterval(() => {
    if (!configSynced) {
        ipcRenderer.sendToHost('request-config');
    } else {
        clearInterval(configSyncInterval);
    }
}, 500);

let lastFoundTarget = '';
let lastIgnoredEncounter = '';
let lastEvaluatedEncounterSignature = '';
let unlockNoticeSent = false;
let isHuntingActive = false;
let activeStep = null;
let collisionCheckTimer = null;
let pendingCatchTimeoutId = null;
let pendingLifecycleTimeoutId = null;

const AUTOCATCH_SESSION_TTL_MS = 120000;
const AUTOCATCH_OUT_OF_STOCK_TTL_MS = 60000;
const ANCHOR_MAP_TTL_MS = 2 * 60 * 60 * 1000;

function getPreferredReturnMapUrl(nowTs = Date.now()) {
    try {
        const anchorUrl = sessionStorage.getItem('deluge_anchor_map_url') || '';
        const anchorAtRaw = sessionStorage.getItem('deluge_anchor_map_at');
        const anchorAt = anchorAtRaw ? parseInt(anchorAtRaw, 10) : 0;
        if (anchorUrl && anchorAt > 0 && (nowTs - anchorAt) <= ANCHOR_MAP_TTL_MS) {
            return anchorUrl;
        }
    } catch (_) {}
    try {
        const lastUrl = sessionStorage.getItem('deluge_last_map_url') || '';
        const lastAtRaw = sessionStorage.getItem('deluge_last_map_url_at');
        const lastAt = lastAtRaw ? parseInt(lastAtRaw, 10) : 0;
        if (lastUrl && lastAt > 0 && (nowTs - lastAt) <= ANCHOR_MAP_TTL_MS) {
            return lastUrl;
        }
    } catch (_) {}
    return '/map';
}

function clearAutoCatchSession(reason = '') {
    if (pendingCatchTimeoutId) {
        clearTimeout(pendingCatchTimeoutId);
        pendingCatchTimeoutId = null;
    }
    if (pendingLifecycleTimeoutId) {
        clearTimeout(pendingLifecycleTimeoutId);
        pendingLifecycleTimeoutId = null;
    }

    autoCatchStepInProgress = false;
    try {
        sessionStorage.removeItem('deluge_autocatch_active');
        sessionStorage.removeItem('deluge_autocatch_started_at');
        sessionStorage.removeItem('deluge_autocatch_thrown');
        sessionStorage.removeItem('deluge_autocatch_target');
        sessionStorage.removeItem('deluge_autocatch_stock');
        sessionStorage.removeItem('deluge_autocatch_details');
        sessionStorage.removeItem('deluge_autocatch_ball');
        sessionStorage.removeItem('deluge_autocatch_retries');
        sessionStorage.removeItem('deluge_autocatch_out_of_stock');
        sessionStorage.removeItem('deluge_autocatch_out_of_stock_at');
    } catch (_) {}
    if (reason) {
        console.log('[PokePreload] Cleared auto-catch session: ' + reason);
    }
}

function pruneExpiredGuestSessionFlags() {
    const nowTs = Date.now();
    try {
        if (sessionStorage.getItem('deluge_autocatch_active') === 'true') {
            const startedRaw = sessionStorage.getItem('deluge_autocatch_started_at');
            if (startedRaw) {
                const startedAt = parseInt(startedRaw, 10);
                if (!startedAt || (nowTs - startedAt) > AUTOCATCH_SESSION_TTL_MS) {
                    clearAutoCatchSession('Auto-catch session TTL expired');
                }
            }
        }
        if (sessionStorage.getItem('deluge_autocatch_out_of_stock') === 'true') {
            const oosRaw = sessionStorage.getItem('deluge_autocatch_out_of_stock_at');
            const oosAt = oosRaw ? parseInt(oosRaw, 10) : 0;
            if (!oosAt || (nowTs - oosAt) > AUTOCATCH_OUT_OF_STOCK_TTL_MS) {
                sessionStorage.removeItem('deluge_autocatch_out_of_stock');
                sessionStorage.removeItem('deluge_autocatch_out_of_stock_at');
            }
        }
        const pendingSlotsRaw = sessionStorage.getItem('deluge_pending_team_slots');
        if (pendingSlotsRaw) {
            let validSlots = false;
            try {
                const ps = JSON.parse(pendingSlotsRaw);
                validSlots = Boolean(ps && ps.timestamp && (nowTs - ps.timestamp) < 60000);
            } catch (_) {}
            if (!validSlots) sessionStorage.removeItem('deluge_pending_team_slots');
        }
        const autoEvoRaw = sessionStorage.getItem('deluge_auto_evolve_target');
        if (autoEvoRaw) {
            let validEvo = false;
            try {
                const ae = JSON.parse(autoEvoRaw);
                validEvo = Boolean(ae && ae.id && ae.timestamp && (nowTs - ae.timestamp) <= 20000);
            } catch (_) {}
            if (!validEvo) sessionStorage.removeItem('deluge_auto_evolve_target');
        }
        if (typeof GMAX_ENTRY_STORAGE_KEY !== 'undefined' && typeof readGmaxEntryState === 'function') {
            readGmaxEntryState();
        }
        if (typeof GMAX_EVOLVE_STORAGE_KEY !== 'undefined' && typeof readGmaxEvolveState === 'function') {
            readGmaxEvolveState();
        }
        const anchorUrl = sessionStorage.getItem('deluge_anchor_map_url');
        if (anchorUrl) {
            const anchorAtRaw = sessionStorage.getItem('deluge_anchor_map_at');
            const anchorAt = anchorAtRaw ? parseInt(anchorAtRaw, 10) : 0;
            if (!anchorAt || (nowTs - anchorAt) > ANCHOR_MAP_TTL_MS) {
                sessionStorage.removeItem('deluge_anchor_map_url');
                sessionStorage.removeItem('deluge_anchor_map_at');
            }
        }
        const lastMapUrl = sessionStorage.getItem('deluge_last_map_url');
        if (lastMapUrl) {
            const lastMapAtRaw = sessionStorage.getItem('deluge_last_map_url_at');
            const lastMapAt = lastMapAtRaw ? parseInt(lastMapAtRaw, 10) : 0;
            if (!lastMapAt || (nowTs - lastMapAt) > ANCHOR_MAP_TTL_MS) {
                sessionStorage.removeItem('deluge_last_map_url');
                sessionStorage.removeItem('deluge_last_map_url_at');
            }
        }
    } catch (_) {}
}

ipcRenderer.on('abort-autocatch', () => {
    const nowAbortTs = Date.now();
    if (!globalThis.__lastAbortAutocatchLogAt || (nowAbortTs - globalThis.__lastAbortAutocatchLogAt) > 1200) {
        globalThis.__lastAbortAutocatchLogAt = nowAbortTs;
        console.log('[PokePreload] Received abort-autocatch command from host');
    }
    clearAutoCatchSession('Host requested abort');
});

ipcRenderer.on('purge-stale-transient-flags', (event, data) => {
    const reason = (data && data.reason) ? String(data.reason) : 'host';
    clearAutoCatchSession('Host ' + reason + ' purge');
    if (typeof activeBattleActionLockUntil !== 'undefined') activeBattleActionLockUntil = 0;
    try {
        sessionStorage.removeItem('deluge_pending_team_slots');
        sessionStorage.removeItem('deluge_auto_evolve_target');
        sessionStorage.removeItem('deluge_anchor_map_url');
        sessionStorage.removeItem('deluge_anchor_map_at');
        sessionStorage.removeItem('deluge_last_map_url');
        sessionStorage.removeItem('deluge_last_map_url_at');
    } catch (_) {}
    if (typeof clearGmaxEntryFlow === 'function') {
        clearGmaxEntryFlow();
    }
    if (typeof clearGmaxEvolveFlow === 'function') {
        clearGmaxEvolveFlow(null, false);
    }
    if (typeof verifiedTeamEditTok !== 'undefined') verifiedTeamEditTok = '';
    if (typeof verifiedTeamEditTokParam !== 'undefined') verifiedTeamEditTokParam = 'tok';
    if (typeof verifiedTeamEditEndpoint !== 'undefined') verifiedTeamEditEndpoint = '/ajax/team/edit/save';
    if (typeof verifiedTeamEditTokAt !== 'undefined') verifiedTeamEditTokAt = 0;
});

ipcRenderer.on('set-anchor-map', (event, data) => {
    try {
        const nextUrl = (data && typeof data.url === 'string') ? data.url.trim() : '';
        if (nextUrl) {
            sessionStorage.setItem('deluge_anchor_map_url', nextUrl);
            sessionStorage.setItem('deluge_anchor_map_at', String(Date.now()));
        } else {
            sessionStorage.removeItem('deluge_anchor_map_url');
            sessionStorage.removeItem('deluge_anchor_map_at');
        }
    } catch (_) {}
});

let skippedEncounterContainerSig = '';
function getCurrentEncounterDomSig() {
    try {
        if (typeof isEncounterOrCatchUIPresent === 'function' && !isEncounterOrCatchUIPresent()) return '';
        const c = (typeof getEncounterContainer === 'function' ? getEncounterContainer() : null) ||
                  document.getElementById('showpoke') ||
                  document.getElementById('dexy');
        if (!c) return '';
        return String(c.innerText || c.textContent || '').toLowerCase().replace(/\s+/g, ' ').trim();
    } catch (_) {
        return '';
    }
}

ipcRenderer.on('hunting-state-changed', (event, state) => {
    const currentPath = (window.location.pathname || '').toLowerCase();
    const onMapPage = currentPath.indexOf('/map') !== -1;
    const wasHunting = isHuntingActive;
    isHuntingActive = !!(state && state.isHunting) && onMapPage;
    if (!isHuntingActive) {
        if (state && state.userManuallyPaused) {
            lastFoundTarget = '';
            lastIgnoredEncounter = '';
            lastEvaluatedEncounterSignature = '';
            skippedEncounterContainerSig = '';
            clearAutoCatchSession('Hunting manually paused by user');
        }
    } else if (!wasHunting) {
        if (state && state.skipCurrentEncounter) {
            skippedEncounterContainerSig = getCurrentEncounterDomSig();
            lastFoundTarget = '';
            lastIgnoredEncounter = '';
            lastEvaluatedEncounterSignature = '';
            clearAutoCatchSession('User resumed hunting past current encounter');
        } else {
            skippedEncounterContainerSig = '';
            lastFoundTarget = '';
            lastIgnoredEncounter = '';
            lastEvaluatedEncounterSignature = '';
            scanForTargets();
        }
    }
});

// --- OWNED POKEMON & MEGA EVOLUTION UNIQUENESS HARDENING ENGINE ---
let ownedUserCollection = [];
const ownedCollectionByBaseSpecies = new Map();
const ownedExactNamesSet = new Set();
const ownedMegaSpeciesSet = new Set();

function escapePreloadHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function getPreloadBaseSpecies(name) {
    if (!name) return '';
    return String(name)
        .replace(/^(Dark|Shiny|Shadow|Ghostly|Ghost|Metallic|Mirage|Negative|Chrome|Retro)\s+/i, '')
        .replace(/^(Mega|Primal|G-Max|Gigantamax)\s+/i, '')
        .replace(/^(Alolan|Galarian|Hisuian|Paldean)\s+/i, '')
        .replace(/\s*\([^)]*\)/g, '')
        .replace(/-(Wash|Heat|Frost|Fan|Mow|Origin|Therian|Incarnate|Altered|Dusk-Mane|Dawn-Wings|Rapid-Strike|Single-Strike|Paldea|Hisui|Galar|Alola|Sky|Attack|Defense|Speed)$/i, '')
        .replace(/\s+[XYZ]$/i, '')
        .trim()
        .toLowerCase();
}

const PRELOAD_TARGET_TAG_REGEX = /\b(?:G-Max\/Mega\/Starter|Mega\/Starter|G-Max\/Starter|Mega\/G-Max|Mega Line|G-Max Line|Rare Line|Special Form|Special Variant|Mega Evolution|G-Max|Gigantamax|Mega|Starter|Custom Target|Ultra Beast|Paradox Pokemon|Paradox|Legendary|Rare\/Legendary|Pseudo-Legendary|Pseudo|Dex Missing|Missing Dex|New Dex|New Variant|Dex Completionist|Type Match(?:\s*\([^)]*\))?|Elemental Type Match|Wild Encounter)\s*:\s*/gi;

function isPreloadActualMega(name) {
    if (!name) return false;
    const lower = String(name).toLowerCase().trim();
    return lower.includes('mega ') || lower.includes('primal ') || lower.startsWith('mega-') || lower.endsWith(' mega') || lower.endsWith(' primal');
}

function isPreloadAlreadyGmax(pokeOrName) {
    if (!pokeOrName) return false;
    const raw = typeof pokeOrName === 'string' ? pokeOrName : (pokeOrName.name || '');
    const lower = raw.replace(PRELOAD_TARGET_TAG_REGEX, '').toLowerCase().trim();
    const variant = (typeof pokeOrName === 'object' && pokeOrName.variant) ? String(pokeOrName.variant).toLowerCase() : '';
    return lower.includes('g-max') || lower.includes('gigantamax') || /\bgmax\b/.test(lower) || variant.includes('g-max') || variant.includes('gmax');
}

function isPreloadNonGmaxRegionalMeowth(text) {
    const t = String(text || '').toLowerCase();
    return /\b(?:alolan|galarian)\s+meowth\b/i.test(t) || /\bmeowth\s*\(\s*(?:alolan|galarian)\b/i.test(t);
}

function isPreloadNonGmaxSpecialPikachu(text) {
    const t = String(text || '')
        .replace(/\s*\(Lv[.:\s]*\d+[^)]*\)\s*/gi, ' ')
        .toLowerCase();
    return /\bcap\s+pikachu\b/i.test(t) || /\bpikachu\s*\(/i.test(t);
}

function isPreloadLegendaryOrSpecial(name) {
    if (!name) return false;
    const strLower = String(name).toLowerCase();
    if (strLower.indexOf('mythical') !== -1 || (strLower.indexOf('legendary') !== -1 && strLower.indexOf('pseudo') === -1) ||
        strLower.indexOf('ultrabeast') !== -1 || strLower.indexOf('ultra beast') !== -1 ||
        strLower.indexOf('paradox') !== -1) {
        return true;
    }
    const clean = String(name)
        .replace(PRELOAD_TARGET_TAG_REGEX, '')
        .replace(/^(Dark|Shiny|Shadow|Ghostly|Ghost|Metallic|Mirage|Negative|Chrome|Retro)\s+/i, '')
        .replace(/^(Mega|Primal|G-Max|Gigantamax)\s+/i, '')
        .replace(/\s*\(Lv\s*\d+[^)]*\)\s*/gi, '')
        .replace(/\s*\([^)]*\)/g, '')
        .trim()
        .toLowerCase();
    if (!clean) return false;
    const base = getPreloadBaseSpecies(clean);
    return LEGENDARY_LOWER.includes(clean) || (base && LEGENDARY_LOWER.includes(base));
}

function checkEncounterHasFormeIndicator(container, name) {
    try {
        const c = container || (typeof getEncounterContainer === 'function' ? getEncounterContainer() : null);
        if (c) {
            const html = (c.innerHTML || '').toLowerCase();
            const text = (c.innerText || c.textContent || '');
            if (html.indexOf('forme') !== -1 || html.indexOf('snowflake') !== -1 ||
                html.indexOf('\u2744') !== -1 || html.indexOf('\u2745') !== -1 || html.indexOf('\u2746') !== -1 ||
                text.indexOf('\u2744') !== -1 || text.indexOf('\u2745') !== -1 || text.indexOf('\u2746') !== -1) {
                return true;
            }
            if (c.querySelector && c.querySelector('a[href*="/forme/"], a[href*="/pokedex/forme/"], [title*="forme" i], [title*="form " i], [alt*="forme" i], [class*="snowflake" i], [class*="forme" i]')) {
                return true;
            }
        }
        if (name) {
            const cleanedName = String(name)
                .replace(/\s*\(Lv[.:\s]*\d+[^)]*\)\s*/gi, ' ')
                .replace(PRELOAD_TARGET_TAG_REGEX, '')
                .trim();
            const nLower = cleanedName.toLowerCase();
            if (/\([a-z0-9\s'%+\-]+\)/i.test(nLower) ||
                /\b(?:mega|primal|g-?max|gigantamax|galarian|alolan|hisuian|paldean|dada|bloodmoon|origin|therian|sensu|pom-pom|pa'u|baile|dawn|dusk|ultra|gulping|gorging|hangry|single strike|rapid strike|ice rider|shadow rider|cornerstone|wellspring|hearthflame|stellar|hero|blade)\b/i.test(nLower)) {
                return true;
            }
        }
    } catch (_) {}
    return false;
}

function checkHasExplicitCaughtText(container) {
    if (!container) return false;
    const txt = (container.innerText || container.textContent || '').toLowerCase();
    return txt.indexOf('you have this pokemon in your box') !== -1 ||
           txt.indexOf('already in your box') !== -1 ||
           txt.indexOf('already caught') !== -1 ||
           txt.indexOf('already in pokedex') !== -1 ||
           txt.indexOf('pokedex: caught') !== -1 ||
           txt.indexOf('dex: caught') !== -1;
}

function updateUserCollectionIndex(collection) {
    if (!Array.isArray(collection)) return;
    ownedUserCollection = collection;
    ownedCollectionByBaseSpecies.clear();
    ownedExactNamesSet.clear();
    ownedMegaSpeciesSet.clear();

    for (let i = 0; i < collection.length; i++) {
        const p = collection[i];
        if (!p || !p.name) continue;
        const rawName = String(p.name).trim();
        const variant = p.variant || 'Normal';
        const cleanName = rawName.toLowerCase().replace(/[^a-z0-9]/g, '');
        const cleanFullName = ((variant !== 'Normal' ? variant + ' ' : '') + rawName).toLowerCase().replace(/[^a-z0-9]/g, '');
        const base = getPreloadBaseSpecies(rawName);
        const isMega = isPreloadActualMega(rawName);

        ownedExactNamesSet.add(cleanName);
        ownedExactNamesSet.add(cleanFullName);

        if (isMega) {
            ownedMegaSpeciesSet.add(base);
        }

        let list = ownedCollectionByBaseSpecies.get(base);
        if (!list) {
            list = [];
            ownedCollectionByBaseSpecies.set(base, list);
        }
        list.push({
            id: p.id,
            name: rawName,
            variant: variant,
            level: p.level || 100,
            isMega: isMega
        });
    }
}

try {
    const cachedCollRaw = sessionStorage.getItem('deluge_cached_collection');
    if (cachedCollRaw) {
        const cachedColl = JSON.parse(cachedCollRaw);
        if (Array.isArray(cachedColl) && cachedColl.length > 0) {
            updateUserCollectionIndex(cachedColl);
        }
    }
} catch (_) {}

ipcRenderer.on('sync-user-collection', (event, collection) => {
    if (Array.isArray(collection)) {
        updateUserCollectionIndex(collection);
        try {
            const collStr = JSON.stringify(collection);
            sessionStorage.setItem('deluge_cached_collection', collStr);
            if (typeof window !== 'undefined' && window.localStorage) {
                window.localStorage.removeItem('deluge_cached_collection');
            }
        } catch (_) {}
        if (typeof syncEvolveCardState === 'function') {
            try { syncEvolveCardState(false); } catch (_) {}
        }
    }
});

try {
    ipcRenderer.sendToHost('request-user-collection');
} catch (_) {}

function evaluateOwnershipAndMegaEquivalence(nameOrText, explicitVariant) {
    if (!nameOrText || ownedUserCollection.length === 0) {
        return {
            isDuplicate: false,
            isOwned: false,
            hasMegaOwned: false,
            hasGmaxOwned: false,
            hasExactOwned: false,
            ownedPokemon: null,
            type: 'UNOWNED',
            alertTitle: '',
            alertMessage: '',
            reason: ''
        };
    }

    let candidate = String(nameOrText).trim();
    candidate = candidate.replace(/\s*\(Lv\s*\d+[^)]*\)\s*/gi, ' ');
    candidate = candidate.replace(PRELOAD_TARGET_TAG_REGEX, '');
    candidate = candidate.replace(/^(?:ULTRABEAST|ULTRA BEASTS?|PARADOX POKEMON|PARADOX|LEGENDARY POKEMON|LEGENDARY|MEGA EVOLUTION|MEGA POKEMON)\s+/i, '');
    const appearedMatch = candidate.match(/(?:(?:a\s+)?wild\s+|caught\s+)?([A-Za-z0-9\s\(\)\-':.%]+?)\s+appeared/i);
    if (appearedMatch && appearedMatch[1]) {
        const lines = appearedMatch[1].split(/[\r\n]+/).map(s => s.trim()).filter(Boolean);
        candidate = lines.length > 0 ? lines[lines.length - 1] : appearedMatch[1];
    } else {
        const nonBannerLines = candidate.split(/[\r\n]+/).map(s => s.trim()).filter(l => l && !/^(?:hp:|level:|lvl:|\d+\/\d+|try to catch|select a pokeball)/i.test(l));
        if (nonBannerLines.length > 0) {
            candidate = nonBannerLines[0].replace(/\s*(?:level|lvl|hp)[\s:].*$/i, '').trim();
        }
    }
    candidate = candidate.replace(/^(?:ULTRABEAST|ULTRA BEASTS?|PARADOX POKEMON|PARADOX|LEGENDARY POKEMON|LEGENDARY|MEGA EVOLUTION|MEGA POKEMON)\s+/i, '');
    candidate = candidate.replace(/^(?:a\s+)?wild\s+/i, '');
    candidate = candidate.replace(/^caught\s+/i, '');
    candidate = candidate.replace(PRELOAD_TARGET_TAG_REGEX, '').trim();

    const VARIANT_PREFIX_REGEX = /^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i;
    let candidateVariant = 'normal';
    let hasExplicitVariant = false;
    if (explicitVariant && typeof explicitVariant === 'string' && explicitVariant.trim()) {
        candidateVariant = explicitVariant.trim().toLowerCase();
        if (candidateVariant === 'ghost') candidateVariant = 'ghostly';
        hasExplicitVariant = true;
    } else {
        const vMatch = candidate.match(VARIANT_PREFIX_REGEX);
        if (vMatch) {
            candidateVariant = vMatch[1].toLowerCase();
            if (candidateVariant === 'ghost') candidateVariant = 'ghostly';
            hasExplicitVariant = true;
        }
    }

    const candSpecies = candidate.replace(VARIANT_PREFIX_REGEX, '').trim();
    const cleanCandidate = candSpecies.toLowerCase().replace(/[^a-z0-9]/g, '');
    const baseSpecies = getPreloadBaseSpecies(candSpecies);
    if (!baseSpecies && !cleanCandidate) {
        return {
            isDuplicate: false,
            isOwned: false,
            hasMegaOwned: false,
            hasGmaxOwned: false,
            hasExactOwned: false,
            ownedPokemon: null,
            type: 'UNOWNED',
            alertTitle: '',
            alertMessage: '',
            reason: ''
        };
    }

    const isTargetMega = isPreloadActualMega(candidate) || isPreloadActualMega(candSpecies);
    const isTargetGmax = isPreloadAlreadyGmax(candidate) || isPreloadAlreadyGmax(candSpecies);
    const matchingSpecies = [];
    const matchingMegas = [];
    const matchingGmax = [];
    let exactMatch = null;

    for (let i = 0; i < ownedUserCollection.length; i++) {
        const p = ownedUserCollection[i];
        if (!p || !p.name) continue;

        let pVariant = 'normal';
        if (p.variant && typeof p.variant === 'string' && p.variant.trim().toLowerCase() !== 'normal') {
            pVariant = p.variant.trim().toLowerCase();
        } else {
            const pVMatch = p.name.match(VARIANT_PREFIX_REGEX);
            if (pVMatch) {
                pVariant = pVMatch[1].toLowerCase();
            }
        }
        if (pVariant === 'ghost') pVariant = 'ghostly';

        const pSpecies = p.name.replace(VARIANT_PREFIX_REGEX, '').trim();
        const pClean = pSpecies.toLowerCase().replace(/[^a-z0-9]/g, '');
        const pBase = getPreloadBaseSpecies(pSpecies);

        const isVariantMatch = (pVariant === candidateVariant);
        const isNameMatch = (pClean === cleanCandidate);

        if (isVariantMatch && isNameMatch) {
            if (!exactMatch || (p.level || 0) > (exactMatch.level || 0)) {
                exactMatch = p;
            }
        }

        if (pBase && baseSpecies && pBase === baseSpecies) {
            matchingSpecies.push(p);
            if (p.isMega || isPreloadActualMega(p.name)) {
                if (hasExplicitVariant || isTargetMega) {
                    if (pVariant === candidateVariant) {
                        matchingMegas.push(p);
                    }
                } else {
                    matchingMegas.push(p);
                }
            }
            if (isPreloadAlreadyGmax(p)) {
                if (hasExplicitVariant || isTargetGmax) {
                    if (pVariant === candidateVariant) {
                        matchingGmax.push(p);
                    }
                } else {
                    matchingGmax.push(p);
                }
            }
        }
    }

    const capitalize = (s) => s ? (s.charAt(0).toUpperCase() + s.slice(1)) : '';

    const isLegendarySpecial = isPreloadLegendaryOrSpecial(candSpecies) || isPreloadLegendaryOrSpecial(baseSpecies);
    if (isLegendarySpecial && !isTargetMega && !isTargetGmax) {
        // High-Value Legendary / Ultra Beast / Paradox Hardened Shield:
        // A wild base legendary can NEVER be marked duplicate due to Mega equivalence or variant cross-matching!
        // It can ONLY be marked duplicate if an EXACT match of the exact same variant is already owned in collection!
        if (!exactMatch) {
            return {
                isDuplicate: false,
                isOwned: matchingSpecies.length > 0,
                hasMegaOwned: matchingMegas.length > 0,
                hasGmaxOwned: matchingGmax.length > 0,
                hasExactOwned: false,
                ownedPokemon: matchingSpecies[0] || null,
                type: matchingSpecies.length > 0 ? 'SPECIES_ALREADY_OWNED' : 'UNOWNED',
                alertTitle: '',
                alertMessage: '',
                reason: ''
            };
        }
    }

    if (isTargetMega && matchingMegas.length > 0) {
        matchingMegas.sort((a, b) => (b.level || 0) - (a.level || 0));
        const topMega = matchingMegas[0];
        const fullMegaName = (topMega.name.toLowerCase().startsWith((topMega.variant || 'Normal').toLowerCase()) || topMega.variant === 'Normal')
            ? topMega.name
            : `${topMega.variant} ${topMega.name}`;

        return {
            isDuplicate: true,
            isOwned: true,
            hasMegaOwned: true,
            hasGmaxOwned: matchingGmax.length > 0,
            hasExactOwned: Boolean(exactMatch),
            ownedPokemon: topMega,
            type: 'MEGA_ALREADY_OWNED',
            alertTitle: 'STOP: MEGA EVOLUTION ALREADY OWNED',
            alertMessage: `You already own ${fullMegaName} (Lv ${topMega.level || 100})!`,
            reason: `You already own the Mega Evolution of ${capitalize(baseSpecies)}. 100% uniqueness protection active.`
        };
    }

    if (isTargetGmax && matchingGmax.length > 0) {
        matchingGmax.sort((a, b) => (b.level || 0) - (a.level || 0));
        const topGmax = matchingGmax[0];
        const fullGmaxName = (topGmax.name.toLowerCase().startsWith((topGmax.variant || 'Normal').toLowerCase()) || topGmax.variant === 'Normal')
            ? topGmax.name
            : `${topGmax.variant} ${topGmax.name}`;

        return {
            isDuplicate: true,
            isOwned: true,
            hasMegaOwned: matchingMegas.length > 0,
            hasGmaxOwned: true,
            hasExactOwned: Boolean(exactMatch),
            ownedPokemon: topGmax,
            type: 'GMAX_ALREADY_OWNED',
            alertTitle: 'STOP: G-MAX EVOLUTION ALREADY OWNED',
            alertMessage: `You already own ${fullGmaxName} (Lv ${topGmax.level || 100})!`,
            reason: `You already own the G-Max Evolution of ${capitalize(baseSpecies)}. 100% uniqueness protection active.`
        };
    }

    if (exactMatch) {
        const fullExactName = (exactMatch.name.toLowerCase().startsWith((exactMatch.variant || 'Normal').toLowerCase()) || exactMatch.variant === 'Normal')
            ? exactMatch.name
            : `${exactMatch.variant} ${exactMatch.name}`;

        return {
            isDuplicate: true,
            isOwned: true,
            hasMegaOwned: matchingMegas.length > 0,
            hasGmaxOwned: matchingGmax.length > 0,
            hasExactOwned: true,
            ownedPokemon: exactMatch,
            type: 'EXACT_ALREADY_OWNED',
            alertTitle: 'STOP: POKEMON ALREADY OWNED',
            alertMessage: `You already own ${fullExactName} (Lv ${exactMatch.level || 100})!`,
            reason: `Exact Pokemon already exists in your collection. 100% uniqueness protection active.`
        };
    }

    if (matchingSpecies.length > 0) {
        matchingSpecies.sort((a, b) => (b.level || 0) - (a.level || 0));
        const topSp = matchingSpecies[0];

        // Species exists in collection under a DIFFERENT variant or different form (e.g. user owns Dark Mega Mewtwo X, encountered Normal Mewtwo).
        // In DelugeRPG, distinct variants and baseline vs Mega forms are completely separate catches and must NOT be flagged as duplicate encounters.
        return {
            isDuplicate: false,
            isOwned: true,
            hasMegaOwned: matchingMegas.length > 0,
            hasGmaxOwned: matchingGmax.length > 0,
            hasExactOwned: false,
            ownedPokemon: topSp,
            type: 'SPECIES_ALREADY_OWNED',
            alertTitle: '',
            alertMessage: '',
            reason: ''
        };
    }

    return {
        isDuplicate: false,
        isOwned: false,
        hasMegaOwned: false,
        hasGmaxOwned: false,
        hasExactOwned: false,
        ownedPokemon: null,
        type: 'UNOWNED',
        alertTitle: '',
        alertMessage: '',
        reason: ''
    };
}

const PRELOAD_GMAX_FAMILIES = [
    { targets: ['venusaur'], members: ['bulbasaur', 'ivysaur', 'venusaur'] },
    { targets: ['charizard'], members: ['charmander', 'charmeleon', 'charizard'] },
    { targets: ['blastoise'], members: ['squirtle', 'wartortle', 'blastoise'] },
    { targets: ['butterfree'], members: ['caterpie', 'metapod', 'butterfree'] },
    { targets: ['pikachu'], members: ['pichu', 'pikachu'] },
    { targets: ['meowth'], members: ['meowth'] },
    { targets: ['machamp'], members: ['machop', 'machoke', 'machamp'] },
    { targets: ['gengar'], members: ['gastly', 'haunter', 'gengar'] },
    { targets: ['kingler'], members: ['krabby', 'kingler'] },
    { targets: ['lapras'], members: ['lapras'] },
    { targets: ['eevee'], members: ['eevee'] },
    { targets: ['snorlax'], members: ['munchlax', 'snorlax'] },
    { targets: ['garbodor'], members: ['trubbish', 'garbodor'] },
    { targets: ['melmetal'], members: ['meltan', 'melmetal'] },
    { targets: ['rillaboom'], members: ['grookey', 'thwackey', 'rillaboom'] },
    { targets: ['cinderace'], members: ['scorbunny', 'raboot', 'cinderace'] },
    { targets: ['inteleon'], members: ['sobble', 'drizzile', 'inteleon'] },
    { targets: ['corviknight'], members: ['rookidee', 'corvisquire', 'corviknight'] },
    { targets: ['orbeetle'], members: ['blipbug', 'dottler', 'orbeetle'] },
    { targets: ['drednaw'], members: ['chewtle', 'drednaw'] },
    { targets: ['coalossal'], members: ['rolycoly', 'carkol', 'coalossal'] },
    { targets: ['flapple', 'appletun'], members: ['applin', 'flapple', 'appletun'] },
    { targets: ['sandaconda'], members: ['silicobra', 'sandaconda'] },
    { targets: ['toxtricity'], members: ['toxel', 'toxtricity'] },
    { targets: ['centiskorch'], members: ['sizzlipede', 'centiskorch'] },
    { targets: ['hatterene'], members: ['hatenna', 'hattrem', 'hatterene'] },
    { targets: ['grimmsnarl'], members: ['impidimp', 'morgrem', 'grimmsnarl'] },
    { targets: ['alcremie'], members: ['milcery', 'alcremie'] },
    { targets: ['copperajah'], members: ['cufant', 'copperajah'] },
    { targets: ['duraludon'], members: ['duraludon'] },
    { targets: ['urshifu'], members: ['kubfu', 'urshifu'] }
];

const PRELOAD_GMAX_FAMILY_BY_MEMBER = new Map();
for (let fi = 0; fi < PRELOAD_GMAX_FAMILIES.length; fi++) {
    const fam = PRELOAD_GMAX_FAMILIES[fi];
    for (let mi = 0; mi < fam.members.length; mi++) {
        PRELOAD_GMAX_FAMILY_BY_MEMBER.set(fam.members[mi], fam);
    }
}

function shouldOverrideDuplicateForMissingGmax(nameOrText, explicitVariant) {
    if (!config || !config.findMegasAndGigantamax || config.megaTierGMax === false) {
        return { shouldOverride: false, reason: '' };
    }
    if (!nameOrText || !Array.isArray(ownedUserCollection) || ownedUserCollection.length === 0) {
        return { shouldOverride: false, reason: '' };
    }

    let candidate = String(nameOrText).trim();
    candidate = candidate.replace(/\s*\(Lv[.:\s]*\d+[^)]*\)\s*/gi, ' ');
    candidate = candidate.replace(PRELOAD_TARGET_TAG_REGEX, '');
    candidate = candidate.replace(/^(?:ULTRABEAST|ULTRA BEASTS?|PARADOX POKEMON|PARADOX|LEGENDARY POKEMON|LEGENDARY|MEGA EVOLUTION|MEGA POKEMON|G-MAX POKEMON|GIGANTAMAX POKEMON)\s+/i, '');
    const appearedMatch = candidate.match(/(?:(?:a\s+)?wild\s+|caught\s+)?([A-Za-z0-9\s\(\)\-':.%]+?)\s+appeared/i);
    if (appearedMatch && appearedMatch[1]) {
        const lines = appearedMatch[1].split(/[\r\n]+/).map(s => s.trim()).filter(Boolean);
        candidate = lines.length > 0 ? lines[lines.length - 1] : appearedMatch[1];
    } else {
        const nonBannerLines = candidate.split(/[\r\n]+/).map(s => s.trim()).filter(l => l && !/^(?:hp:|level:|lvl:|\d+\/\d+|try to catch|select a pokeball)/i.test(l));
        if (nonBannerLines.length > 0) {
            candidate = nonBannerLines[0].replace(/\s*(?:level|lvl|hp)[\s:].*$/i, '').trim();
        }
    }
    candidate = candidate.replace(/^(?:ULTRABEAST|ULTRA BEASTS?|PARADOX POKEMON|PARADOX|LEGENDARY POKEMON|LEGENDARY|MEGA EVOLUTION|MEGA POKEMON|G-MAX POKEMON|GIGANTAMAX POKEMON)\s+/i, '');
    candidate = candidate.replace(/^(?:a\s+)?wild\s+/i, '');
    candidate = candidate.replace(/^caught\s+/i, '');
    candidate = candidate.replace(PRELOAD_TARGET_TAG_REGEX, '').trim();

    if (!candidate) return { shouldOverride: false, reason: '' };
    if (isPreloadAlreadyGmax(candidate) || isPreloadActualMega(candidate)) {
        return { shouldOverride: false, reason: '' };
    }
    if (isPreloadNonGmaxRegionalMeowth(candidate) || isPreloadNonGmaxSpecialPikachu(candidate)) {
        return { shouldOverride: false, reason: 'Non-G-Max regional/special form' };
    }

    const VARIANT_PREFIX_REGEX = /^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i;
    let candidateVariant = 'normal';
    if (explicitVariant && typeof explicitVariant === 'string' && explicitVariant.trim()) {
        candidateVariant = explicitVariant.trim().toLowerCase();
        if (candidateVariant === 'ghost') candidateVariant = 'ghostly';
    } else {
        const vMatch = candidate.match(VARIANT_PREFIX_REGEX);
        if (vMatch && vMatch[1]) {
            candidateVariant = vMatch[1].toLowerCase();
            if (candidateVariant === 'ghost') candidateVariant = 'ghostly';
        }
    }

    if (Array.isArray(config.megaVariants) && config.megaVariants.length > 0) {
        const allowed = config.megaVariants.some(v => String(v || '').toLowerCase() === candidateVariant);
        if (!allowed) return { shouldOverride: false, reason: 'Variant unchecked for Mega/G-Max tier' };
    }

    const baseSpecies = getPreloadBaseSpecies(candidate);
    if (!baseSpecies) return { shouldOverride: false, reason: '' };
    if (Array.isArray(config.megaTypes) && config.megaTypes.length < 18) {
        if (config.megaTypes.length === 0) return { shouldOverride: false, reason: 'No types checked for Mega/G-Max tier' };
        const sDict = (typeof TARGETS !== 'undefined' && TARGETS.speciesTypes) ? TARGETS.speciesTypes : null;
        const spTypes = sDict ? (sDict[baseSpecies] || sDict[candidate.toLowerCase().trim()]) : null;
        if (Array.isArray(spTypes) && spTypes.length > 0) {
            const allowLow = config.megaTypes.map(t => String(t || '').toLowerCase());
            if (!spTypes.some(t => allowLow.includes(String(t || '').toLowerCase()))) {
                return { shouldOverride: false, reason: 'Type unchecked for Mega/G-Max tier' };
            }
        }
    }
    const family = PRELOAD_GMAX_FAMILY_BY_MEMBER.get(baseSpecies);
    if (!family) return { shouldOverride: false, reason: '' };

    const capWord = (s) => s ? (s.charAt(0).toUpperCase() + s.slice(1)) : '';
    const normEntryVariant = (p) => {
        const pv = (p && p.variant) ? String(p.variant).trim().toLowerCase() : '';
        if (pv && pv !== 'normal') return pv === 'ghost' ? 'ghostly' : pv;
        const m = String((p && p.name) || '').trim().match(VARIANT_PREFIX_REGEX);
        if (m && m[1]) {
            const v = m[1].toLowerCase();
            return v === 'ghost' ? 'ghostly' : v;
        }
        return 'normal';
    };
    const hasGmaxOwned = (targetSp, varLow) => {
        const list = ownedCollectionByBaseSpecies.get(targetSp) || [];
        return list.some(p => p && isPreloadAlreadyGmax(p) && normEntryVariant(p) === varLow);
    };
    const hasEligibleBaseOwned = (memberList, varLow) => {
        for (let i = 0; i < memberList.length; i++) {
            const list = ownedCollectionByBaseSpecies.get(memberList[i]) || [];
            const found = list.some(p => {
                if (!p) return false;
                if (isPreloadAlreadyGmax(p) || isPreloadActualMega(p.name)) return false;
                if (isPreloadNonGmaxRegionalMeowth(p.name) || isPreloadNonGmaxSpecialPikachu(p.name)) return false;
                return normEntryVariant(p) === varLow;
            });
            if (found) return true;
        }
        return false;
    };

    if (baseSpecies === 'applin') {
        const needFlapple = !hasGmaxOwned('flapple', candidateVariant) && !hasEligibleBaseOwned(['flapple'], candidateVariant);
        const needAppletun = !hasGmaxOwned('appletun', candidateVariant) && !hasEligibleBaseOwned(['appletun'], candidateVariant);
        if ((!needFlapple && !needAppletun) || hasEligibleBaseOwned(['applin'], candidateVariant)) {
            return { shouldOverride: false, reason: 'G-Max or base Applin already owned' };
        }
        const targetSp = needFlapple ? 'flapple' : 'appletun';
        return {
            shouldOverride: true,
            targetGmax: 'G-Max ' + capWord(targetSp),
            variant: candidateVariant,
            reason: 'Missing ' + capWord(candidateVariant) + ' G-Max ' + capWord(targetSp) + ' and no base copy in box'
        };
    }

    const targetSp = (baseSpecies === 'flapple' || baseSpecies === 'appletun') ? baseSpecies : family.targets[0];
    if (hasGmaxOwned(targetSp, candidateVariant)) {
        return { shouldOverride: false, reason: 'G-Max already owned' };
    }
    const membersToCheck = (baseSpecies === 'flapple' || baseSpecies === 'appletun') ? [baseSpecies] : family.members;
    if (hasEligibleBaseOwned(membersToCheck, candidateVariant)) {
        return { shouldOverride: false, reason: 'Base line copy already in box' };
    }
    return {
        shouldOverride: true,
        targetGmax: 'G-Max ' + capWord(targetSp),
        variant: candidateVariant,
        reason: 'Missing ' + capWord(candidateVariant) + ' G-Max ' + capWord(targetSp) + ' and no base copy in box'
    };
}

function renderUniquenessAlertBanner(ownStatus) {
    // Stealth zero-DOM-injection: guarantees DelugeRPG page DOM remains 100% clean and pristine
    removeUniquenessAlertBanner();
}

function removeUniquenessAlertBanner() {
    const existing = document.getElementById('deluge-uniqueness-alert-banner');
    if (existing && existing.parentElement) {
        existing.parentElement.removeChild(existing);
    }
    const evoBanner = document.getElementById('deluge-evolve-uniqueness-banner');
    if (evoBanner && evoBanner.parentElement) {
        evoBanner.parentElement.removeChild(evoBanner);
    }
}

// --- MODULE ROOT SCOPE HELPERS ---
function formatCleanPokemonName(rawName, keepLevel = false) {
    if (!rawName || typeof rawName !== 'string') return '';
    let str = rawName.trim();
    if (!keepLevel) {
        str = str.replace(/\s*\(Lv[.:\s]*\d+[^)]*\)\s*/gi, ' ').trim();
    }
    const tagRegex = /\b(?:G-Max\/Mega\/Starter|Mega\/Starter|G-Max\/Starter|Mega\/G-Max|Mega Line|G-Max Line|Rare Line|Special Form|Special Variant|Mega Evolution|Mega|G-Max|Gigantamax|Starter|Ultra Beast|Paradox Pokemon|Paradox|Legendary|Rare\/Legendary|Pseudo-Legendary|Pseudo|Dex Missing|Missing Dex|New Dex|New Variant|Dex Completionist|Custom Target|Type Match(?:\s*\([^)]*\))?|Elemental Type Match|Wild Encounter):\s*/gi;
    for (let iter = 0; iter < 3; iter++) {
        str = str.replace(tagRegex, '');
    }
    if (str !== 'Wild Encounter') {
        str = str.replace(/^\bWild Encounter\b\s*/i, '');
    }
    return str.replace(/\s+/g, ' ').trim();
}
function getRandomCatchDelay(minMs = 1000, maxMs = 10000) {
    const min = (typeof minMs === 'number' && minMs >= 500) ? minMs : 1000;
    const max = (typeof maxMs === 'number' && maxMs >= min) ? maxMs : 10000;
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function getGaussianDelay(meanMs = 1200, stdDevMs = 200, minFloorMs = 800) {
    const u1 = Math.random();
    const u2 = Math.random();
    const z = Math.sqrt(-2.0 * Math.log(u1 || 0.0001)) * Math.sin(2.0 * Math.PI * u2);
    const val = Math.round(meanMs + (z * stdDevMs));
    return Math.max(minFloorMs, val);
}

function getViewportDipCoords(el) {
    if (!el) return { x: -1, y: -1, cssX: -1, cssY: -1, valid: false };
    try {
        const rect = el.getBoundingClientRect();
        if (!rect || rect.width <= 0 || rect.height <= 0 || (el.offsetWidth === 0 && el.offsetHeight === 0)) {
            return { x: -1, y: -1, cssX: -1, cssY: -1, valid: false };
        }
        const vw = window.innerWidth || 1200;
        const vh = window.innerHeight || 800;
        if (rect.bottom <= 0 || rect.top >= vh || rect.right <= 0 || rect.left >= vw) {
            return { x: -1, y: -1, cssX: -1, cssY: -1, valid: false };
        }
        const visLeft = Math.max(4, rect.left);
        const visRight = Math.min(vw - 4, rect.right);
        const visTop = Math.max(4, rect.top);
        const visBottom = Math.min(vh - 4, rect.bottom);
        if (visRight <= visLeft || visBottom <= visTop) {
            return { x: -1, y: -1, cssX: -1, cssY: -1, valid: false };
        }
        const z = (typeof webFrame !== 'undefined' && webFrame && typeof webFrame.getZoomFactor === 'function')
            ? webFrame.getZoomFactor()
            : 1.0;
        const cssX = visLeft + (visRight - visLeft) * (0.25 + Math.random() * 0.5);
        const cssY = visTop + (visBottom - visTop) * (0.25 + Math.random() * 0.5);
        return {
            x: Math.max(1, Math.round(cssX * z)),
            y: Math.max(1, Math.round(cssY * z)),
            cssX: Math.round(cssX),
            cssY: Math.round(cssY),
            valid: true
        };
    } catch (_) {
        return { x: -1, y: -1, cssX: -1, cssY: -1, valid: false };
    }
}

function isElementVisible(el) {
    if (!el) return false;
    try {
        if (typeof el.offsetWidth === 'number' && typeof el.offsetHeight === 'number') {
            if (el.offsetWidth <= 0 || el.offsetHeight <= 0) return false;
        }
        if (typeof el.getClientRects === 'function') {
            const rects = el.getClientRects();
            if (rects.length === 0) return false;
        }
        if (typeof el.getBoundingClientRect === 'function') {
            const r = el.getBoundingClientRect();
            if (r.width <= 0 || r.height <= 0) return false;
        }
        if (window.getComputedStyle) {
            const st = window.getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity || '1') <= 0.05) {
                return false;
            }
        }
        return true;
    } catch (_) {
        return true;
    }
}

function isHitMatchingTargetElement(el, hit) {
    if (!hit || hit === el) return true;
    try {
        if (typeof el.contains === 'function' && el.contains(hit)) return true;
        if (el.tagName === 'INPUT' && hit.tagName === 'LABEL' && typeof hit.contains === 'function' && hit.contains(el)) {
            return true;
        }
    } catch (_) {}
    return false;
}

function isElementUnobstructedAtPoint(el, cssX, cssY) {
    if (!el) return false;
    if (typeof document === 'undefined' || typeof document.elementFromPoint !== 'function') {
        return true;
    }
    try {
        const hit = document.elementFromPoint(cssX, cssY);
        return isHitMatchingTargetElement(el, hit);
    } catch (_) {
        return true;
    }
}

function isSafeInteractableElement(el) {
    if (!isElementVisible(el)) return false;
    try {
        if (typeof el.getBoundingClientRect !== 'function') return true;
        const r = el.getBoundingClientRect();
        const vw = window.innerWidth || 1200;
        const vh = window.innerHeight || 800;
        if (!r || r.width <= 0 || r.height <= 0) return false;
        if (r.top < 45 || r.bottom > (vh - 15) || r.left < 4 || r.right > (vw - 4)) {
            return false;
        }
        return isElementUnobstructedAtPoint(el, r.left + (r.width / 2), r.top + (r.height / 2));
    } catch (_) {
        return false;
    }
}

function isCatchHoneypotTrap(el) {
    if (!el) return true;
    try {
        if (el.closest && el.closest('#del_header, #navwrap, nav, header')) {
            return true;
        }
        const form = el.form || (el.closest ? el.closest('form') : null);
        if (form) {
            const formAction = (form.getAttribute('action') || form.action || '').toLowerCase();
            if (formAction.indexOf('catch/undefined') !== -1 || formAction.indexOf('undefined') !== -1) {
                return true;
            }
        }
        if (el.getAttribute && (el.getAttribute('tabindex') === '-1' || el.getAttribute('aria-hidden') === 'true')) {
            return true;
        }
        if (typeof el.tabIndex === 'number' && el.tabIndex === -1) {
            return true;
        }
        const cls = (el.className || '').toString().toLowerCase();
        if (cls.indexOf('btn-catch-action') !== -1) {
            return true;
        }
        if (typeof el.offsetWidth === 'number' && typeof el.offsetHeight === 'number') {
            if (el.offsetWidth === 0 || el.offsetHeight === 0) return true;
        }
        if (typeof el.getBoundingClientRect === 'function') {
            const rect = el.getBoundingClientRect();
            if (rect.width <= 1 || rect.height <= 1) return true;
        }
        if (window.getComputedStyle) {
            const st = window.getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity || '1') <= 0.05) {
                return true;
            }
        }
    } catch (_) {}
    return false;
}

function dispatchHumanClick(el, callback, opts) {
    if (!el) {
        if (typeof callback === 'function') callback();
        return;
    }
    if (typeof checkHasCaptchaElement === 'function' && checkHasCaptchaElement()) {
        console.warn('[PokePreload] Blocked dispatchHumanClick: Captcha element present on page.');
        if (!unlockNoticeSent) {
            unlockNoticeSent = true;
            ipcRenderer.sendToHost('unlock-detected', { path: window.location.pathname || '', url: window.location.href || '' });
        }
        return;
    }
    try {
        const skipScroll = Boolean(opts && opts.skipScroll);
        const z = (typeof webFrame !== 'undefined' && webFrame && typeof webFrame.getZoomFactor === 'function')
            ? webFrame.getZoomFactor()
            : 1.0;
        if (!skipScroll) {
            try {
                const r = (typeof el.getBoundingClientRect === 'function') ? el.getBoundingClientRect() : null;
                const vw = window.innerWidth || 1200;
                const vh = window.innerHeight || 800;
                const inView = r && r.width > 0 && r.height > 0 && r.top >= 45 && r.bottom <= (vh - 15) && r.left >= 4 && r.right <= (vw - 4);
                const centerOk = r && r.width > 0 && r.height > 0 &&
                    (typeof isElementUnobstructedAtPoint !== 'function' || isElementUnobstructedAtPoint(el, r.left + r.width / 2, r.top + r.height / 2));
                if ((!inView || !centerOk) && typeof el.scrollIntoView === 'function') {
                    el.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'center' });
                }
            } catch (_) {
                try { el.scrollIntoView(); } catch (_) {}
            }
        }

        const coords = getViewportDipCoords(el);
        const relX = (coords.valid && coords.cssX > 0) ? coords.cssX : 0;
        const relY = (coords.valid && coords.cssY > 0) ? coords.cssY : 0;
        const scrX = (window.screenX || 0) + relX;
        const scrY = (window.screenY || 0) + relY;

        if (coords.valid && coords.x > 0 && coords.y > 0) {
            try {
                ipcRenderer.sendToHost('trusted-mouse-telemetry', { x: coords.x, y: coords.y });
            } catch (_) {}
        }

        const moveProps = {
            bubbles: true,
            cancelable: true,
            view: window,
            clientX: relX,
            clientY: relY,
            screenX: scrX,
            screenY: scrY,
            pageX: relX + (window.scrollX || 0),
            pageY: relY + (window.scrollY || 0),
            buttons: 0,
            pointerId: 1,
            pointerType: 'mouse',
            isPrimary: true
        };

        const downProps = Object.assign({}, moveProps, { buttons: 1, button: 0 });

        try { if (typeof el.focus === 'function') el.focus({ preventScroll: true }); } catch (_) {}

        let isAuthorized = false;
        try {
            isAuthorized = sessionStorage.getItem('deluge_autocatch_active') === 'true';
        } catch (_) {}
        if (isAuthorized) {
            _internalAuthorizedClickFlag = true;
            __delugeAutoCatchAuthorizedClick = true;
        }

        const reqId = 'clk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
        let completed = false;

        // Fallback action ONLY invoked if native sendInputEvent is unavailable or times out
        const finishAction = (result) => {
            if (completed) return;
            completed = true;
            ipcRenderer.removeListener('trusted-click-done', onTrustedDone);
            _internalAuthorizedClickFlag = false;
            __delugeAutoCatchAuthorizedClick = false;
            if (typeof callback === 'function') callback(result || { ok: true });
        };

        // When native sendInputEvent completes, Chromium has ALREADY delivered a genuine, trusted click.
        // Never call el.click() here: doing so generates a duplicate untrusted synthetic event!
        const onTrustedDone = (evt, doneData) => {
            if (doneData && doneData.reqId === reqId) {
                if (completed) return;
                completed = true;
                ipcRenderer.removeListener('trusted-click-done', onTrustedDone);
                _internalAuthorizedClickFlag = false;
                __delugeAutoCatchAuthorizedClick = false;
                if (typeof callback === 'function') callback({ ok: true, trusted: true });
            }
        };

        ipcRenderer.on('trusted-click-done', onTrustedDone);
        setTimeout(() => finishAction({ ok: false, timedOut: true }), 1500);

        if (!coords.valid || (coords.x <= 75 && coords.y <= 75)) {
            finishAction({ ok: false, invalidCoords: true });
            return;
        }

        if (typeof isElementUnobstructedAtPoint === 'function' && !isElementUnobstructedAtPoint(el, coords.cssX, coords.cssY)) {
            let recoveredCenter = false;
            try {
                const rAfter = (typeof el.getBoundingClientRect === 'function') ? el.getBoundingClientRect() : null;
                const vw = window.innerWidth || 1200;
                const vh = window.innerHeight || 800;
                if (rAfter && rAfter.width > 0 && rAfter.height > 0) {
                    const vL = Math.max(4, rAfter.left);
                    const vR = Math.min(vw - 4, rAfter.right);
                    const vT = Math.max(4, rAfter.top);
                    const vB = Math.min(vh - 4, rAfter.bottom);
                    if (vR > vL && vB > vT) {
                        const cX = Math.round((vL + vR) / 2);
                        const cY = Math.round((vT + vB) / 2);
                        if (isElementUnobstructedAtPoint(el, cX, cY)) {
                            coords.cssX = cX;
                            coords.cssY = cY;
                            coords.x = Math.max(1, Math.round(cX * z));
                            coords.y = Math.max(1, Math.round(cY * z));
                            recoveredCenter = true;
                        }
                    }
                }
            } catch (_) {}
            if (!recoveredCenter) {
                console.warn('[PokePreload] Blocked occluded hardware click (would hit covering element instead of target).');
                finishAction({ ok: false, occluded: true });
                return;
            }
        }

        try {
            ipcRenderer.sendToHost('trusted-click-request', { x: coords.x, y: coords.y, reqId });
        } catch (_) {
            finishAction({ ok: false, error: true });
        }
    } catch (_) {
        let isAuthorized = false;
        try {
            isAuthorized = sessionStorage.getItem('deluge_autocatch_active') === 'true';
        } catch (_) {}
        if (isAuthorized) {
            _internalAuthorizedClickFlag = true;
            __delugeAutoCatchAuthorizedClick = true;
        }
        _internalAuthorizedClickFlag = false;
        __delugeAutoCatchAuthorizedClick = false;
        if (typeof callback === 'function') callback({ ok: false, error: true });
    }
}

function simulateMouseMovement(fromEl, toEl, callback) {
    if (!fromEl || !toEl) {
        if (typeof callback === 'function') callback();
        return;
    }
    try {
        const fromRect = fromEl.getBoundingClientRect();
        const toRect = toEl.getBoundingClientRect();
        if (!fromRect || !toRect || fromRect.width <= 0 || fromRect.height <= 0 || toRect.width <= 0 || toRect.height <= 0) {
            if (typeof callback === 'function') callback();
            return;
        }
        const startX = fromRect.left + fromRect.width / 2;
        const startY = fromRect.top + fromRect.height / 2;
        const endX = toRect.left + toRect.width * (0.3 + Math.random() * 0.4);
        const endY = toRect.top + toRect.height * (0.3 + Math.random() * 0.4);

        const z = (typeof webFrame !== 'undefined' && webFrame && typeof webFrame.getZoomFactor === 'function')
            ? webFrame.getZoomFactor()
            : 1.0;

        const steps = 4;
        let currentStep = 0;
        const moveInterval = setInterval(() => {
            currentStep++;
            const progress = currentStep / steps;
            const jitterX = (Math.random() - 0.5) * 6;
            const jitterY = (Math.random() - 0.5) * 6;
            const curX = Math.floor(startX + (endX - startX) * progress + jitterX);
            const curY = Math.floor(startY + (endY - startY) * progress + jitterY);

            try {
                ipcRenderer.sendToHost('trusted-mouse-telemetry', {
                    x: Math.max(1, Math.round(curX * z)),
                    y: Math.max(1, Math.round(curY * z))
                });
            } catch (_) {}

            const mProps = {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: curX,
                clientY: curY,
                screenX: (window.screenX || 0) + curX,
                screenY: (window.screenY || 0) + curY,
                pageX: curX + (window.scrollX || 0),
                pageY: curY + (window.scrollY || 0),
                buttons: 0,
                pointerId: 1,
                pointerType: 'mouse',
                isPrimary: true
            };

            try {
                if (typeof PointerEvent === 'function') {
                    window.dispatchEvent(new PointerEvent('pointermove', mProps));
                }
            } catch (_) {}
            window.dispatchEvent(new MouseEvent('mousemove', mProps));

            if (currentStep >= steps) {
                clearInterval(moveInterval);
                if (typeof callback === 'function') callback();
            }
        }, 30);
    } catch (_) {
        if (typeof callback === 'function') callback();
    }
}

function findCatchActionElement() {
    try {
        // 1. Direct submit inputs, buttons, or links with catch id, name, or action (rejecting honeypots)
        const directSelectors = [
            '#catchmon',
            '.btn-catch_action',
            'input[name^="catch_"]',
            'input[type="submit"][name^="catch_"]',
            'button[name^="catch_"]',
            'input[type="submit"]#catch',
            'input#catch',
            'button#catch',
            'a#catch',
            'input[name="catch"]',
            'button[name="catch"]',
            'input[type="submit"][value*="Catch" i]',
            'button[value*="Catch" i]',
            'form[action*="catch"] input[type="submit"]',
            'form[action*="catch"] button',
            'form[action*="catch"] a',
            'a[href*="/catch"]'
        ];
        for (let s = 0; s < directSelectors.length; s++) {
            const el = document.querySelector(directSelectors[s]);
            if (el && !isCatchHoneypotTrap(el)) {
                return el;
            }
        }

        // 2. Scan all candidate interactive elements
        const candidates = document.querySelectorAll('a, button, input[type="button"], input[type="submit"], [role="button"], .btn');
        for (let i = 0; i < candidates.length; i++) {
            const el = candidates[i];
            if (isCatchHoneypotTrap(el)) continue;

            const text = (el.innerText || el.textContent || '').trim().toLowerCase();
            const val = (el.value || '').trim().toLowerCase();
            const href = (el.getAttribute('href') || '').toLowerCase();
            const id = (el.id || '').toLowerCase();
            const name = (el.name || '').toLowerCase();

            if (text.indexOf('try to catch') !== -1 || val.indexOf('try to catch') !== -1 ||
                text.indexOf('catch it') !== -1 || val.indexOf('catch it') !== -1 ||
                text === 'catch' || val === 'catch' ||
                name === 'catch' || id === 'catch' ||
                text.indexOf('start battle') !== -1 || val.indexOf('start battle') !== -1 ||
                text.indexOf('throw pokeball') !== -1 || val.indexOf('throw pokeball') !== -1) {
                return el;
            }

            if (href && (href.indexOf('/catch') !== -1 || href.indexOf('catch.php') !== -1 || href.indexOf('catch?') !== -1)) {
                return el;
            }

            if (id === 'catch' || id === 'catch-btn' || id === 'btn-catch') {
                return el;
            }
        }
    } catch (_) {}
    return null;
}

function getEncounterContainer() {
    try {
        // A. If catch button exists, walk up to find the enclosing encounter card
        const catchBtn = findCatchActionElement();
        if (catchBtn) {
            let curr = catchBtn.parentElement;
            let candidateBox = null;
            while (curr && curr !== document.body) {
                const cId = (curr.id || '').toLowerCase();
                const cCls = (curr.className || '').toLowerCase();
                // Stop before reaching broad map/page layout containers (#col2, #loadmap, #map, #page, #wrapper)
                if (cId === 'col2' || cId === 'loadmap' || cId === 'map' || cId === 'page' || cId === 'wrapper' ||
                    (curr.querySelector && (curr.querySelector('#mapnum') || curr.querySelector('#loadmap')))) {
                    break;
                }
                const cText = (curr.innerText || curr.textContent || '').toLowerCase();
                const hasAppeared = cText.indexOf('appeared') !== -1 || cText.indexOf('wild') !== -1;
                const hasSprite = curr.querySelector && curr.querySelector('img[src*="/pokemon/"], img[src*="/sprites/"], img[src*="/dex/"], img[src*="/regular/"], img[src*="/shiny/"], img[src*="/retro/"], img[src*="/chrome/"], img[src*="/metallic/"], img[src*="/shadow/"], img[src*="/ghostly/"], img[src*="/dark/"], img[src*="/mirage/"], img[src*="/negative/"]');
                if (hasAppeared && hasSprite) {
                    return curr;
                }
                if (hasSprite && !candidateBox && hasAppeared) {
                    candidateBox = curr;
                }
                if (cId.indexOf('showpoke') !== -1 || cCls.indexOf('showpoke') !== -1 ||
                    cId.indexOf('dexy') !== -1 || cCls.indexOf('dexy') !== -1 ||
                    cId.indexOf('encounter') !== -1 || cCls.indexOf('encounter') !== -1) {
                    return curr;
                }
                curr = curr.parentElement;
            }
            if (candidateBox) return candidateBox;
        }

        // B. Check direct candidate container IDs and classes
        const candidateContainers = [
            document.getElementById('showpoke'),
            document.querySelector('.showpoke'),
            document.getElementById('showpoke-name'),
            document.querySelector('.catch-form'),
            document.getElementById('show-pokemon'),
            document.getElementById('dexy'),
            document.querySelector('.dexy'),
            document.getElementById('catch'),
            document.querySelector('form[action*="catch"]'),
            document.querySelector('form[action*="battle"]')
        ];

        for (let c = 0; c < candidateContainers.length; c++) {
            const box = candidateContainers[c];
            if (!box) continue;
            try {
                const style = window.getComputedStyle(box);
                if (style.display === 'none' || style.visibility === 'hidden') continue;
            } catch (_) {}

            const rawText = (box.innerText || box.textContent || '').trim().toLowerCase();
            const normText = rawText.replace(/[\u2018\u2019]/g, "'");

            if (normText.indexOf("couldn't find") !== -1 ||
                normText.indexOf("could not find") !== -1 ||
                normText.indexOf('try moving to another spot') !== -1 ||
                normText.indexOf('searching...') !== -1 ||
                (normText.indexOf('deluge realm') !== -1 && normText.indexOf('appeared') === -1)) {
                continue;
            }

            const pokeImg = box.querySelector('img[src*="/pokemon/"], img[src*="/sprites/"], img[src*="/dex/"], img[src*="/regular/"], img[src*="/shiny/"], img[src*="/retro/"], img[src*="/chrome/"], img[src*="/metallic/"], img[src*="/shadow/"], img[src*="/ghostly/"], img[src*="/dark/"], img[src*="/mirage/"], img[src*="/negative/"]');
            if (pokeImg && (normText.indexOf('appeared') !== -1 || normText.indexOf('wild') !== -1 || normText.indexOf('level') !== -1 || normText.indexOf('lvl') !== -1 || box.querySelector('input, button, a[href*="catch"]'))) {
                return box;
            }

            if (normText.indexOf('appeared') !== -1 ||
                normText.indexOf('wild') !== -1 ||
                normText.indexOf('hp:') !== -1) {
                return box;
            }
        }

        // C. Generic search for any element containing "appeared!"
        const allCandidates = document.querySelectorAll('div, section, article, p, h2, h3, h4, h5, span');
        for (let i = 0; i < allCandidates.length; i++) {
            const el = allCandidates[i];
            const txt = (el.innerText || el.textContent || '').trim().toLowerCase();
            if ((txt.indexOf('appeared!') !== -1 || txt.indexOf('appeared') !== -1) &&
                txt.indexOf("couldn't find") === -1 &&
                txt.indexOf("could not find") === -1 &&
                txt.indexOf("searching...") === -1 &&
                txt.indexOf("try moving") === -1) {
                return el.closest('div, section, form') || el;
            }
        }
    } catch (_) {}
    return null;
}

function isEncounterOrCatchUIPresent() {
    try {
        const dexyEl = document.getElementById('dexy') || document.querySelector('.dexy');
        if (dexyEl) {
            const dexyText = (dexyEl.innerText || dexyEl.textContent || '').toLowerCase();
            if (dexyText.indexOf("couldn't find") !== -1 ||
                dexyText.indexOf("could not find") !== -1 ||
                dexyText.indexOf("try moving") !== -1 ||
                dexyText.indexOf("searching...") !== -1) {
                return false;
            }
        }
        if (findCatchActionElement() !== null) {
            return true;
        }
        const encContainer = getEncounterContainer();
        if (encContainer !== null) {
            const cText = (encContainer.innerText || encContainer.textContent || '').toLowerCase();
            if (cText.indexOf("couldn't find") !== -1 ||
                cText.indexOf("could not find") !== -1 ||
                cText.indexOf("try moving") !== -1) {
                return false;
            }
            return true;
        }
    } catch (_) {}
    return false;
}

function extractWildLevel(container) {
    try {
        const text = container ? (container.innerText || container.textContent || '') : (document.body ? document.body.textContent || '' : '');
        const m = text.match(/(?:level|lv|lvl)[\s.:]*(\d+)/i);
        if (m && m[1]) {
            const lvl = parseInt(m[1], 10);
            if (!isNaN(lvl)) return lvl;
        }
    } catch (_) {}
    return null;
}

function checkEncounterIsDuplicate(container, shouldLog = false, explicitVariant = undefined, fallbackName = '') {
    try {
        if (!container) {
            container = getEncounterContainer();
        }

        // 1. Text checks for explicit caught/uncaught status
        const checkText = container ? (container.innerText || container.textContent || '') : '';
        const rawText = checkText.toLowerCase();

        // 1A. Hardened Collection Ownership & Mega Evolution Uniqueness Awareness
        const checkCandidate = (checkText && checkText.trim().length > 3) ? checkText : (fallbackName || rawText);
        const ownStatus = (typeof evaluateOwnershipAndMegaEquivalence === 'function')
            ? evaluateOwnershipAndMegaEquivalence(checkCandidate, explicitVariant)
            : null;
        const hasFormeIndicator = (typeof checkEncounterHasFormeIndicator === 'function') && checkEncounterHasFormeIndicator(container, fallbackName || checkCandidate);
        const isHighValTarget = isPreloadLegendaryOrSpecial(checkCandidate) || isPreloadLegendaryOrSpecial(fallbackName) || hasFormeIndicator;
        const isProtectedFormOrHighVal = (isHighValTarget || hasFormeIndicator) &&
                                         (Array.isArray(ownedUserCollection) && ownedUserCollection.length > 0) &&
                                         (!ownStatus || !ownStatus.hasExactOwned);

        if (ownStatus && ownStatus.isDuplicate) {
            const isHighVal = isPreloadLegendaryOrSpecial(checkCandidate) || isPreloadLegendaryOrSpecial(fallbackName);
            if (isHighVal && !ownStatus.hasExactOwned) {
                if (shouldLog) console.log('[PokePreload] Duplicate check: High-value Legendary/UB/Paradox protected from non-exact duplicate override');
            } else {
                if (shouldLog) console.log('[PokePreload] Duplicate check: OVERRIDE via collection ownership (' + (ownStatus.alertTitle || 'Already Owned') + ' -> ' + (ownStatus.alertMessage || 'Duplicate') + ')');
                return true;
            }
        }

        // 1B. Explicit UNCAUGHT text
        if (rawText.indexOf("don't have this pokemon") !== -1 ||
            rawText.indexOf("dont have this pokemon") !== -1 ||
            rawText.indexOf("do not have this pokemon") !== -1 ||
            rawText.indexOf("not in your box") !== -1 ||
            rawText.indexOf('not caught') !== -1 ||
            rawText.indexOf('uncaught') !== -1 ||
            rawText.indexOf('not in pokedex') !== -1 ||
            rawText.indexOf('new pokemon') !== -1) {
            if (shouldLog) console.log('[PokePreload] Duplicate check: matched explicit uncaught text in container');
            return false;
        }

        // 1C. Explicit CAUGHT / DUPLICATE text
        if (rawText.indexOf('you have this pokemon in your box') !== -1 ||
            rawText.indexOf('already in your box') !== -1 ||
            rawText.indexOf('already caught') !== -1 ||
            rawText.indexOf('already in pokedex') !== -1 ||
            rawText.indexOf('already owned') !== -1 ||
            rawText.indexOf('pokedex: caught') !== -1 ||
            rawText.indexOf('dex: caught') !== -1) {
            if (isProtectedFormOrHighVal) {
                if (shouldLog) console.log('[PokePreload] Duplicate check: Forme/High-Value target protected from container duplicate text override (hasExactOwned=false)');
                return false;
            }
            if (shouldLog) console.log('[PokePreload] Duplicate check: matched explicit duplicate text in container');
            return true;
        }

        // 2. Scan candidate encounter boxes for PokeBall / Pokedex indicator element
        const candidateBoxes = [];
        if (container) candidateBoxes.push(container);
        const domBoxes = [
            document.getElementById('showpoke'),
            document.querySelector('.showpoke'),
            document.getElementById('showpoke-name'),
            document.querySelector('.showpoke-name'),
            document.querySelector('.catch-form'),
            document.getElementById('show-pokemon'),
            document.querySelector('.show-pokemon'),
            document.getElementById('dexy'),
            document.querySelector('.dexy'),
            document.querySelector('[class*="encounter" i]'),
            document.querySelector('[id*="encounter" i]'),
            document.querySelector('form[action*="catch"]'),
            document.querySelector('form[action*="battle"]')
        ];
        for (let b = 0; b < domBoxes.length; b++) {
            if (domBoxes[b] && candidateBoxes.indexOf(domBoxes[b]) === -1) {
                candidateBoxes.push(domBoxes[b]);
            }
        }

        // 3. Scan candidate containers for any explicit tooltip/attribute text on links or elements
        for (let r = 0; r < candidateBoxes.length; r++) {
            const root = candidateBoxes[r];
            if (!root) continue;
            const elementsWithTitle = root.querySelectorAll ? root.querySelectorAll('[title], [alt], [data-original-title], [data-bs-original-title], [data-title], [data-tooltip], [aria-label]') : [];
            for (let t = 0; t < elementsWithTitle.length; t++) {
                const el = elementsWithTitle[t];
                if (el.closest && el.closest('#map, #userpokeballs, .userpokeballs, #myteam, .user-avatar, .bag, #inventory')) {
                    continue;
                }
                const titleStr = [
                    el.getAttribute('title') || '',
                    el.getAttribute('alt') || '',
                    el.getAttribute('data-original-title') || '',
                    el.getAttribute('data-bs-original-title') || '',
                    el.getAttribute('data-title') || '',
                    el.getAttribute('data-tooltip') || '',
                    el.getAttribute('aria-label') || ''
                ].join(' ').toLowerCase();

                if (titleStr.indexOf("don't have") !== -1 || titleStr.indexOf("dont have") !== -1 ||
                    titleStr.indexOf("do not have") !== -1 || titleStr.indexOf("not in your box") !== -1 ||
                    titleStr.indexOf("not in pokedex") !== -1 || titleStr.indexOf("not caught") !== -1 ||
                    titleStr.indexOf("uncaught") !== -1) {
                    if (shouldLog) console.log('[PokePreload] Duplicate check: matched explicit uncaught attribute text: "' + titleStr + '"');
                    return false;
                }

                if (titleStr.indexOf("you have this pokemon in your box") !== -1 ||
                    titleStr.indexOf("already in your box") !== -1 ||
                    titleStr.indexOf("already caught") !== -1 ||
                    titleStr.indexOf("already owned") !== -1 ||
                    titleStr.indexOf("you have this pokemon") !== -1 ||
                    titleStr.indexOf("in your box") !== -1) {
                    if (isProtectedFormOrHighVal) {
                        if (shouldLog) console.log('[PokePreload] Duplicate check: Forme/High-Value target protected from attribute duplicate override (hasExactOwned=false)');
                        return false;
                    }
                    if (shouldLog) console.log('[PokePreload] Duplicate check: matched explicit duplicate attribute text: "' + titleStr + '"');
                    return true;
                }
            }
        }

        let indicatorElement = null;

        for (let r = 0; r < candidateBoxes.length; r++) {
            const root = candidateBoxes[r];
            const imgs = root.querySelectorAll ? root.querySelectorAll('img') : [];

            for (let i = 0; i < imgs.length; i++) {
                const img = imgs[i];

                // Exclude elements inside map, inventory pokeballs, my team, or page header/footer
                // NOTE: NEVER use bare 'header' selector as encounter cards may use <header> tags!
                if (img.closest && img.closest('#map, #userpokeballs, .userpokeballs, #myteam, .user-avatar, .site-header, .page-header, body > header, nav, footer, .bag, #inventory')) {
                    continue;
                }

                const src = (img.src || img.getAttribute('src') || '').toLowerCase();
                const alt = (img.alt || img.getAttribute('alt') || '').toLowerCase();
                const title = (img.title || img.getAttribute('title') || '').toLowerCase();
                const className = (img.className || '').toLowerCase();

                // Exclude the Pokemon encounter sprite itself
                const isWildSprite = src.indexOf('/pokemon/') !== -1 || src.indexOf('/sprites/') !== -1 ||
                                     src.indexOf('/regular/') !== -1 || src.indexOf('/shiny/') !== -1 ||
                                     src.indexOf('/retro/') !== -1 || src.indexOf('/chrome/') !== -1 ||
                                     src.indexOf('/metallic/') !== -1 || src.indexOf('/shadow/') !== -1 ||
                                     src.indexOf('/ghostly/') !== -1 || src.indexOf('/dark/') !== -1 ||
                                     src.indexOf('/mirage/') !== -1 || src.indexOf('/negative/') !== -1;
                if (isWildSprite) {
                    if ((img.naturalWidth && img.naturalWidth > 40) || (img.width && img.width > 40)) {
                        continue;
                    }
                    if (className.indexOf('sprite') !== -1 || className.indexOf('poke') !== -1) {
                        continue;
                    }
                }

                // Exclude type badges (e.g. psychic.png, /types/psychic.png, alt="Psychic")
                const isTypeBadge = src.indexOf('/types/') !== -1 || src.indexOf('/type/') !== -1 ||
                                    src.indexOf('type_') !== -1 || src.indexOf('type-') !== -1 ||
                                    alt.indexOf('type') !== -1 || title.indexOf('type') !== -1 ||
                                    className.indexOf('type') !== -1 ||
                                    src.match(/\/(?:normal|fire|water|grass|electric|ice|fighting|poison|ground|flying|psychic|bug|rock|ghost|dragon|steel|dark|fairy)\.(?:png|gif|jpe?g)/i);
                if (isTypeBadge) {
                    continue;
                }

                // Exclude favorite / star icons
                if (src.indexOf('star') !== -1 || alt.indexOf('star') !== -1 || title.indexOf('star') !== -1 ||
                    src.indexOf('fav') !== -1 || className.indexOf('star') !== -1) {
                    continue;
                }

                // Exclude navigation arrows and icons
                if (src.indexOf('arrow') !== -1 || alt.indexOf('arrow') !== -1 || title.indexOf('arrow') !== -1) {
                    continue;
                }

                // Exclude weather / form symbols in top right
                if (src.indexOf('weather') !== -1 || alt.indexOf('weather') !== -1 || title.indexOf('weather') !== -1) {
                    continue;
                }

                // Check for ball / dex indicator
                const isBallOrDex = src.indexOf('pokeball') !== -1 || src.indexOf('dball') !== -1 ||
                                    src.indexOf('poke-ball') !== -1 || src.indexOf('poke_ball') !== -1 ||
                                    src.indexOf('dexball') !== -1 || src.indexOf('ball') !== -1 ||
                                    src.indexOf('caught') !== -1 || src.indexOf('pokedex') !== -1 ||
                                    src.indexOf('dex') !== -1 ||
                                    alt.indexOf('caught') !== -1 || title.indexOf('caught') !== -1 ||
                                    alt.indexOf('pokedex') !== -1 || title.indexOf('pokedex') !== -1 ||
                                    alt.indexOf('dex') !== -1 || title.indexOf('dex') !== -1 ||
                                    alt.indexOf('ball') !== -1 || title.indexOf('ball') !== -1 ||
                                    alt.indexOf('box') !== -1 || title.indexOf('box') !== -1 ||
                                    className.indexOf('caught') !== -1 || className.indexOf('dball') !== -1 ||
                                    className.indexOf('pokedex') !== -1 || className.indexOf('dex') !== -1 ||
                                    className.indexOf('ball') !== -1;

                // Small icon located between sprite and name
                const isSmallCardIcon = container && container.contains(img) &&
                                        ((img.naturalWidth && img.naturalWidth <= 32) || (img.width && img.width <= 32)) &&
                                        !isWildSprite && !isTypeBadge;

                if (isBallOrDex || isSmallCardIcon) {
                    indicatorElement = img;
                    break;
                }
            }

            if (indicatorElement) break;
        }

        // 4. If no image found, check for SVG or styled indicator elements
        if (!indicatorElement && container) {
            const svgOrDiv = container.querySelector('svg, .caught, .dball, .pokedex-ball, .dex-indicator, [data-caught]');
            if (svgOrDiv) {
                indicatorElement = svgOrDiv;
            }
        }

        if (!indicatorElement) {
            // No PokeBall indicator found anywhere in encounter card - check collection exact match fallback
            if (ownStatus && ownStatus.isDuplicate) {
                if (shouldLog) console.log('[PokePreload] No indicator element found, but collection reports duplicate match (' + ownStatus.alertTitle + ' -> ' + ownStatus.alertMessage + ')');
                return true;
            }
            if (shouldLog) console.log('[PokePreload] No indicator element found in encounter card - defaulting to NOT duplicate.');
            return false;
        }

        // 5. Analyze indicator element for GREYED OUT (NOT CAUGHT) vs COLORED (ALREADY CAUGHT)
        const indSrc = (indicatorElement.src || indicatorElement.getAttribute('src') || '').toLowerCase();
        const indClass = (indicatorElement.className || '').toLowerCase();

        // Check attributes on indicator element, its parent element, and enclosing link
        const parentEl = indicatorElement.parentElement;
        const linkEl = indicatorElement.closest ? indicatorElement.closest('a, span, div') : null;
        const allIndicatorTexts = [
            indicatorElement.title || '',
            indicatorElement.getAttribute('title') || '',
            indicatorElement.alt || '',
            indicatorElement.getAttribute('alt') || '',
            indicatorElement.getAttribute('data-original-title') || '',
            indicatorElement.getAttribute('data-bs-original-title') || '',
            indicatorElement.getAttribute('data-title') || '',
            indicatorElement.getAttribute('data-tooltip') || '',
            indicatorElement.getAttribute('aria-label') || '',
            parentEl ? (parentEl.title || parentEl.getAttribute('title') || '') : '',
            parentEl ? (parentEl.getAttribute('data-original-title') || parentEl.getAttribute('data-bs-original-title') || parentEl.getAttribute('data-title') || parentEl.getAttribute('data-tooltip') || '') : '',
            linkEl ? (linkEl.title || linkEl.getAttribute('title') || '') : '',
            linkEl ? (linkEl.getAttribute('data-original-title') || linkEl.getAttribute('data-bs-original-title') || linkEl.getAttribute('data-title') || linkEl.getAttribute('data-tooltip') || '') : ''
        ].join(' ').toLowerCase();

        // A. Explicit UNCAUGHT text in attributes (HIGHEST PRIORITY)
        // DelugeRPG exact text: "you don't have this pokemon in your box."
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
            if (shouldLog) console.log('[PokePreload] Indicator UNCAUGHT confirmed via title/alt: "' + allIndicatorTexts + '"');
            return false;
        }

        // B. Explicit UNCAUGHT filename patterns (DelugeRPG exact uncaught asset: pokeball-n.png)
        // NOTE: Avoid bare 'off' to prevent false matches with 'official', 'offset', etc.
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
            if (shouldLog) console.log('[PokePreload] Indicator UNCAUGHT confirmed via filename pattern: ' + indSrc);
            return false;
        }

        // C. Explicit UNCAUGHT CSS class names
        const isUncaughtByClass =
            indClass.indexOf('grey') !== -1 || indClass.indexOf('gray') !== -1 ||
            indClass.indexOf('uncaught') !== -1 || indClass.indexOf('not-caught') !== -1 ||
            indClass.indexOf('dont-have') !== -1 || indClass.indexOf('unowned') !== -1 ||
            indClass.indexOf('bw') !== -1 || indClass.indexOf('disabled') !== -1 ||
            indClass.indexOf('desaturated') !== -1 ||
            (indClass.indexOf('off') !== -1 && indClass.indexOf('official') === -1);

        if (isUncaughtByClass) {
            if (shouldLog) console.log('[PokePreload] Indicator UNCAUGHT confirmed via CSS class: ' + indClass);
            return false;
        }

        // D. Computed / Inline CSS Filter & Opacity
        let filterVal = '';
        let opacityVal = 1.0;
        try {
            if (window.getComputedStyle) {
                const computed = window.getComputedStyle(indicatorElement);
                if (computed) {
                    filterVal = (computed.filter || '').toLowerCase();
                    const op = parseFloat(computed.opacity);
                    if (!isNaN(op)) opacityVal = op;
                }
            }
        } catch (_) {}

        if (!filterVal && indicatorElement.style && indicatorElement.style.filter) {
            filterVal = indicatorElement.style.filter.toLowerCase();
        }
        if (indicatorElement.style && indicatorElement.style.opacity) {
            const op = parseFloat(indicatorElement.style.opacity);
            if (!isNaN(op)) opacityVal = op;
        }

        if (filterVal.indexOf('grayscale') !== -1 || filterVal.indexOf('saturate(0') !== -1 || opacityVal < 0.5) {
            if (shouldLog) console.log('[PokePreload] Indicator UNCAUGHT confirmed via CSS filter/opacity (filter: ' + filterVal + ', opacity: ' + opacityVal + ')');
            return false;
        }

        // E. Explicit CAUGHT / DUPLICATE text in title or alt
        // DelugeRPG exact text: "you have this pokemon in your box."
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
            if (isProtectedFormOrHighVal) {
                if (shouldLog) console.log('[PokePreload] Duplicate check: Forme/High-Value target protected from title duplicate override (hasExactOwned=false)');
                return false;
            }
            if (shouldLog) console.log('[PokePreload] Indicator DUPLICATE CONFIRMED via title/alt: "' + allIndicatorTexts + '"');
            return true;
        }

        // F. Explicit CAUGHT / COLORED ball filename without -n or uncaught markers
        const isStandardCaughtBall =
            (indSrc.indexOf('pokeball') !== -1 ||
             indSrc.indexOf('dball') !== -1 ||
             indSrc.indexOf('ball') !== -1 ||
             indSrc.indexOf('caught') !== -1 ||
             indSrc.indexOf('pokedex') !== -1) &&
            !isUncaughtBySrc;

        if (isStandardCaughtBall) {
            if (isProtectedFormOrHighVal) {
                if (shouldLog) console.log('[PokePreload] Duplicate check: Forme/High-Value target protected from colored PokeBall duplicate override (hasExactOwned=false)');
                return false;
            }
            if (shouldLog) console.log('[PokePreload] Indicator DUPLICATE CONFIRMED via colored PokeBall icon: src=' + indSrc);
            return true;
        }

        // G. Offscreen Canvas Pixel Sampling (Fallback to verify red dome color)
        try {
            if (indicatorElement.tagName === 'IMG' && indicatorElement.complete && indicatorElement.naturalWidth > 0) {
                const canvas = document.createElement('canvas');
                const cw = indicatorElement.naturalWidth || 16;
                const ch = indicatorElement.naturalHeight || 16;
                canvas.width = cw;
                canvas.height = ch;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(indicatorElement, 0, 0, cw, ch);
                const imgData = ctx.getImageData(0, 0, cw, Math.max(1, Math.floor(ch * 0.6))).data;
                let redPixels = 0;
                for (let p = 0; p < imgData.length; p += 4) {
                    const r = imgData[p];
                    const g = imgData[p + 1];
                    const b = imgData[p + 2];
                    const a = imgData[p + 3];
                    if (a > 120 && r > 140 && (r - g) > 40 && (r - b) > 40) {
                        redPixels++;
                    }
                }
                if (redPixels >= 3) {
                    if (isProtectedFormOrHighVal) {
                        if (shouldLog) console.log('[PokePreload] Duplicate check: Forme/High-Value target protected from red pixel duplicate override (hasExactOwned=false)');
                        return false;
                    }
                    if (shouldLog) console.log('[PokePreload] Indicator DUPLICATE CONFIRMED via canvas red pixel sampling (' + redPixels + ' red pixels)');
                    return true;
                }
            }
        } catch (_) {}

        // H. CRITICAL FAIL-SAFE: If status cannot be definitively confirmed as a duplicate,
        // check if exact match is already owned in collection, otherwise default to false for safety!
        if (ownStatus && ownStatus.isDuplicate) {
            if (isProtectedFormOrHighVal) {
                return false;
            }
            if (shouldLog) console.log('[PokePreload] Duplicate check: fallback to collection exact match (' + ownStatus.alertTitle + ' -> ' + ownStatus.alertMessage + ')');
            return true;
        }
        if (shouldLog) console.log('[PokePreload] Indicator status inconclusive (src=' + indSrc + ', text=' + allIndicatorTexts + ') - defaulting to NOT duplicate for safety.');
        return false;
    } catch (err) {
        if (shouldLog) console.warn('[PokePreload] Error in checkEncounterIsDuplicate:', err);
        return false;
    }
}

function checkHasCaptchaElement() {
    try {
        const path = (window.location.pathname || '').toLowerCase();
        if (path.indexOf('/login') !== -1) return false;
        if (path.indexOf('/unlock') !== -1) return true;
        const cEls = document.querySelectorAll(
            'iframe[src*="captcha" i], iframe[src*="turnstile" i], iframe[src*="recaptcha" i], iframe[src*="challenges.cloudflare.com" i], ' +
            'iframe[src*="hcaptcha" i], iframe[src*="arkose" i], .h-captcha, ' +
            '#captcha, .captcha, #recaptcha, .g-recaptcha, .cf-turnstile, [id*="captcha" i], [class*="captcha" i], img[src*="captcha" i]'
        );
        for (let i = 0; i < cEls.length; i++) {
            const cEl = cEls[i];
            const st = window.getComputedStyle(cEl);
            if (st.display === 'none' || st.visibility === 'hidden' || st.opacity === '0') continue;
            if (typeof cEl.getBoundingClientRect === 'function') {
                const r = cEl.getBoundingClientRect();
                if (r && r.width <= 0 && r.height <= 0) continue;
            }
            return true;
        }
        // Only read full body innerText when playable map elements are not present (avoids 300ms full-page layout reflow on /map)
        const hasMapDom = !!(document.getElementById('map') || document.getElementById('dr-n'));
        if (!hasMapDom) {
            const bodyText = (document.body ? document.body.innerText || '' : '').toLowerCase();
            if (bodyText.length > 0 && bodyText.length < 5000) {
                if (bodyText.includes('security check') ||
                    bodyText.includes('verify you are human') ||
                    bodyText.includes('prove you are human') ||
                    bodyText.includes('enter the code below') ||
                    bodyText.includes('robot verification')) {
                    return true;
                }
            }
        }
    } catch (_) {}
    return false;
}

let lastEmittedMapPresenceStr = '';

function checkAndSyncMapPresence(forceEmit = false) {
    try {
        if (typeof pruneExpiredGuestSessionFlags === 'function') pruneExpiredGuestSessionFlags();
        const path = (window.location.pathname || '').toLowerCase();
        const hasNavArrows = !!(document.getElementById('dr-n') || document.getElementById('dr-s') || document.getElementById('dr-e') || document.getElementById('dr-w'));
        const hasMapElement = !!(document.getElementById('map') || document.getElementById('mapcanvas') || document.querySelector('.trainer') || document.getElementById('user'));
        const hasDpad = !!(document.getElementById('dpad') || hasNavArrows);
        let isForbiddenPage = false;
        if (!hasMapElement && !hasDpad) {
            const bodyText = (document.body ? (document.body.innerText || '').trim() : '');
            isForbiddenPage = /^forbidden$/i.test(bodyText) || (bodyText.length > 0 && bodyText.length < 160 && /^forbidden\b|403\s+forbidden/i.test(bodyText));
        }
        const hasPlayableMapDom = !isForbiddenPage && (hasMapElement || hasDpad);
        const isMapPage = hasPlayableMapDom && ((path.indexOf('/map') !== -1) || (hasMapElement && hasDpad));
        const hasCatchUI = !!findCatchActionElement();
        const hasCaptcha = checkHasCaptchaElement();

        if (hasCaptcha) {
            clearAutoCatchSession();
            if (!unlockNoticeSent) {
                unlockNoticeSent = true;
                ipcRenderer.sendToHost('unlock-detected', { path: path, url: window.location.href });
            }
        } else if (path.indexOf('/unlock') === -1) {
            unlockNoticeSent = false;
        }

        if (isMapPage) {
            try {
                sessionStorage.setItem('deluge_last_map_url', window.location.href);
                sessionStorage.setItem('deluge_last_map_url_at', String(Date.now()));
            } catch (_) {}
            if (!hasCatchUI && !pendingCatchTimeoutId) {
                lastFoundTarget = '';
                clearAutoCatchSession();
            }
        }

        let isGmaxNoActiveError = false;
        if (!isMapPage && (path.indexOf('/gmax') !== -1 || path.indexOf('/challenge') !== -1)) {
            const errContainer = document.querySelector('.info, .notify_error, .alert-danger, #content');
            const errTxt = errContainer ? (errContainer.textContent || '') : '';
            if (/you do not have an active g[- ]?max challenge/i.test(errTxt)) {
                isGmaxNoActiveError = true;
            }
        }

        const mapPayload = {
            isMap: isMapPage,
            hasMapEl: hasPlayableMapDom,
            isForbidden: isForbiddenPage,
            hasEncounter: !!(hasCatchUI && lastFoundTarget),
            hasCaptcha: hasCaptcha,
            isGmaxNoActiveError: isGmaxNoActiveError,
            username: extractLoggedInUsername(document),
            pathname: path,
            url: window.location.href
        };
        const mapPayloadStr = JSON.stringify(mapPayload);
        if (forceEmit || mapPayloadStr !== lastEmittedMapPresenceStr) {
            lastEmittedMapPresenceStr = mapPayloadStr;
            ipcRenderer.sendToHost('map-presence', mapPayload);
        }

        if (!isMapPage && isHuntingActive) {
            isHuntingActive = false;
            ipcRenderer.sendToHost('hunting-auto-pause', { reason: isForbiddenPage ? 'forbidden-page' : 'outside-map', path: path });
        }
    } catch (_) {}
}

// --- 3. TARGET SCANNING ENGINE ---
function scanForTargets() {
    // A. Check for /unlock Honeypot / Captcha FIRST across game pages (excluding normal login pages)
    const path = (window.location.pathname || '').toLowerCase();
    const isLoginPath = path.indexOf('/login') !== -1;
    const isUnlockPath = path.indexOf('/unlock') !== -1;
    const hasCaptchaElement = checkHasCaptchaElement();

    if (!isLoginPath && (isUnlockPath || hasCaptchaElement)) {
        if (typeof clearGmaxEntryFlow === 'function' && typeof readGmaxEntryState === 'function' && readGmaxEntryState()) {
            clearGmaxEntryFlow('Paused: Captcha/Unlock detected during G-Max entry.', true);
        }
        if (!unlockNoticeSent) {
            unlockNoticeSent = true;
            ipcRenderer.sendToHost('unlock-detected');
        }
        return;
    } else {
        unlockNoticeSent = false;
    }

    // 1. STRICT ACTIVE HUNTING GUARD: Only react to screen during an active hunting session!
    if (!isHuntingActive) {
        return;
    }

    // 2. STRICT PAGE GUARD: Only scan on map page (never on catch, team, box, or trade pages)
    const isHuntingPage = path.indexOf('/map') !== -1;
    if (!isHuntingPage) {
        return;
    }

    // 3. STRICT MOVEMENT IN-FLIGHT GUARD: Never scan dirty transitional DOM while movement is resolving!
    if (activeStep && !activeStep.resolved) {
        return;
    }

    // Module-scoped helpers findCatchActionElement, getEncounterContainer, and isEncounterOrCatchUIPresent are used here.

    const hasCatchUI = isEncounterOrCatchUIPresent();

    if (!hasCatchUI) {
        lastFoundTarget = '';
        lastIgnoredEncounter = '';
        skippedEncounterContainerSig = '';
        if (!pendingCatchTimeoutId && typeof clearAutoCatchSession === 'function') {
            clearAutoCatchSession();
        }
    }

    // Aggregate encounter container text across all candidate containers
    let encounterBoxText = '';
    const activeContainer = getEncounterContainer();
    if (activeContainer) {
        encounterBoxText += ' ' + (activeContainer.innerText || activeContainer.textContent || '');
        const cImgs = activeContainer.querySelectorAll('img');
        for (let j = 0; j < cImgs.length; j++) {
            encounterBoxText += ' ' + (cImgs[j].alt || '') + ' ' + (cImgs[j].title || '') + ' ';
            const src = cImgs[j].src || '';
            const match = src.match(/\/([a-z0-9\-]+)\.(?:png|gif|jpe?g)/i);
            if (match) encounterBoxText += ' ' + match[1];
        }
    }

    const encounterContainers = [
        document.getElementById('showpoke'),
        document.querySelector('.showpoke'),
        document.getElementById('showpoke-name'),
        document.querySelector('.catch-form'),
        document.getElementById('show-pokemon'),
        document.getElementById('dexy'),
        document.querySelector('.dexy')
    ];
    for (let ec = 0; ec < encounterContainers.length; ec++) {
        const cEl = encounterContainers[ec];
        if (cEl) {
            encounterBoxText += ' ' + (cEl.innerText || cEl.textContent || '');
        }
    }

    const catchAction = findCatchActionElement();
    if (catchAction && catchAction.parentElement) {
        const p1 = catchAction.parentElement;
        const p1Id = (p1.id || '').toLowerCase();
        if (p1Id !== 'col2' && p1Id !== 'loadmap' && p1Id !== 'map' && !(p1.querySelector && p1.querySelector('#mapnum'))) {
            encounterBoxText += ' ' + (p1.innerText || p1.textContent || '');
            const p2 = p1.parentElement;
            if (p2) {
                const p2Id = (p2.id || '').toLowerCase();
                if (p2Id !== 'col2' && p2Id !== 'loadmap' && p2Id !== 'map' && !(p2.querySelector && p2.querySelector('#mapnum'))) {
                    encounterBoxText += ' ' + (p2.innerText || p2.textContent || '');
                }
            }
        }
    }

    // Fallback safety net: if hasCatchUI is true and encounter box text is too short, append body only if appeared is present
    if (document.body && hasCatchUI && encounterBoxText.trim().length < 5) {
        const bText = (document.body.innerText || '').trim();
        if (bText.toLowerCase().indexOf('appeared') !== -1) {
            encounterBoxText += ' ' + bText;
        }
    }

    encounterBoxText = encounterBoxText.trim();

    const dexyEl = document.getElementById('dexy') || document.querySelector('.dexy');
    const dexyText = dexyEl ? (dexyEl.innerText || dexyEl.textContent || '').toLowerCase() : '';
    const isSearching = dexyText.indexOf('searching...') !== -1 && !hasCatchUI;

    ipcRenderer.sendToHost('map-status', { isSearching: isSearching });
    ipcRenderer.sendToHost('encounter-status', { hasEncounter: !!hasCatchUI, targetName: lastFoundTarget });

    // CRITICAL PAUSE ACCURACY: If map is searching or NO wild encounter is on screen, NEVER evaluate target matching!
    if (isSearching || !hasCatchUI) {
        lastEvaluatedEncounterSignature = '';
        skippedEncounterContainerSig = '';
        return;
    }

    if (skippedEncounterContainerSig) {
        const curEncDomSig = getCurrentEncounterDomSig();
        if (curEncDomSig && curEncDomSig === skippedEncounterContainerSig) {
            return;
        }
        skippedEncounterContainerSig = '';
    }

    // Robust Wild Level Parser
    function extractWildLevel(text) {
        if (!text) return null;
        const m = text.match(/(?:level|lvl)[^0-9\r\n]{0,8}(\d{1,3})\b/i);
        if (m) {
            const lvl = parseInt(m[1], 10);
            if (!isNaN(lvl) && lvl >= 1 && lvl <= 100) return lvl;
        }
        return null;
    }

    // C. Scan map encounter area & catch form (strictly within encounter containers, never arbitrary page/ad images)
    let pageText = encounterBoxText;

    const selectors = [
        '#showpoke',
        '#showpoke-name',
        '#dexy',
        '.dexy',
        '#catch',
        '#show-pokemon',
        '.catch-form',
        'form[action*="catch"]',
        'form[action*="battle"]',
        '[id*="catch" i]',
        '[class*="catch" i]',
        '[id*="encounter" i]',
        '[class*="encounter" i]'
    ];
    const elements = document.querySelectorAll(selectors.join(', '));
    for (let i = 0; i < elements.length; i++) {
        const el = elements[i];
        pageText += ' ' + (el.innerText || el.textContent || '') + ' ' + (el.value || '');
        const imgs = el.querySelectorAll('img');
        for (let j = 0; j < imgs.length; j++) {
            pageText += ' ' + (imgs[j].alt || '') + ' ' + (imgs[j].title || '') + ' ';
            const src = imgs[j].src || '';
            const match = src.match(/\/([a-z0-9\-]+)\.(?:png|gif|jpe?g)/i);
            if (match) pageText += ' ' + match[1];
        }
        const inputs = el.querySelectorAll('input, button, a');
        for (let k = 0; k < inputs.length; k++) {
            pageText += ' ' + (inputs[k].value || '') + ' ' + (inputs[k].textContent || '');
        }
    }

    // Check parent containers of any catch button
    const catchBtns = document.querySelectorAll('input[value*="Catch" i], button[value*="Catch" i], #catch, a#catch, #showpoke a, a[href*="/catch/"]');
    for (let b = 0; b < catchBtns.length; b++) {
        const parent = catchBtns[b].closest('form, .catch-form, #dexy, #showpoke');
        if (parent) {
            pageText += ' ' + (parent.innerText || parent.textContent || '');
            const pImgs = parent.querySelectorAll('img');
            for (let j = 0; j < pImgs.length; j++) {
                pageText += ' ' + (pImgs[j].alt || '') + ' ' + (pImgs[j].title || '') + ' ';
                const match = (pImgs[j].src || '').match(/\/([a-z0-9\-]+)\.(?:png|gif|jpe?g)/i);
                if (match) pageText += ' ' + match[1];
            }
        }
    }

    const textLower = pageText.trim().toLowerCase();
    if (!textLower) return;

    const findAnyVariant = !!config.findAnySpecialVariant;
    const findMegas = !!config.findMegasAndGigantamax;
    const subMegas = findMegas && (config.megaTierMegas !== false);
    const subGMax = findMegas && (config.megaTierGMax !== false);
    const subStarters = findMegas && (config.megaTierStarters !== false);
    const findLegend = config.findLegendaries !== false;

    const gmaxMegaStarters = ((typeof TARGETS !== "undefined" && TARGETS && TARGETS.gmaxMegaStarters) || ["bulbasaur", "ivysaur", "venusaur", "charmander", "charmeleon", "charizard", "squirtle", "wartortle", "blastoise"]);
    const megaStarters = ((typeof TARGETS !== "undefined" && TARGETS && TARGETS.megaStarters) || ["treecko", "grovyle", "sceptile", "torchic", "combusken", "blaziken", "mudkip", "marshtomp", "swampert"]);
    const gmaxStarters = ((typeof TARGETS !== "undefined" && TARGETS && TARGETS.gmaxStarters) || ["grookey", "thwackey", "rillaboom", "scorbunny", "raboot", "cinderace", "sobble", "drizzile", "inteleon"]);
    const megaGMax = ((typeof TARGETS !== "undefined" && TARGETS && TARGETS.megaGMax) || ["gastly", "haunter", "gengar"]);
    const gmaxLinesDisplay = ((typeof TARGETS !== "undefined" && TARGETS && TARGETS.gmaxLines) ? TARGETS.gmaxLines : ((typeof TARGETS !== "undefined" && TARGETS && TARGETS.gmaxSpecies) || []));
    const gmaxLinesList = gmaxLinesDisplay.map(g => g.toLowerCase());
    const startersList = ((typeof TARGETS !== "undefined" && TARGETS && TARGETS.starters) ? TARGETS.starters.map(s => s.toLowerCase()) : []);
    const rareLinesList = ((typeof TARGETS !== "undefined" && TARGETS && TARGETS.rareLines) ? TARGETS.rareLines.map(r => r.toLowerCase()) : ["slowking", "kleavor", "froslass"]);
    const isNonGmaxMeowth = (speciesLower) => speciesLower === 'meowth' && (
        typeof isPreloadNonGmaxRegionalMeowth === 'function'
            ? isPreloadNonGmaxRegionalMeowth(textLower)
            : (/\b(?:alolan|galarian)\s+meowth\b/i.test(textLower) || /\bmeowth\s*\(\s*(?:alolan|galarian)\b/i.test(textLower))
    );

    // Parse wild encounter level directly from encounter container, then fallback to page
    let currentLevel = extractWildLevel(encounterBoxText);
    if (currentLevel === null) {
        currentLevel = extractWildLevel(pageText);
    }
    if (currentLevel === null && document.body) {
        currentLevel = extractWildLevel(document.body.innerText || '');
    }

    let passesLevel = true;
    if (config.enableLevelFilter) {
        const mode = config.levelFilterMode || 'min';
        const targetVal = typeof config.levelFilterValue === 'number' ? config.levelFilterValue : 50;
        if (currentLevel !== null) {
            if (mode === 'min') passesLevel = currentLevel >= targetVal;
            else if (mode === 'exact') passesLevel = currentLevel === targetVal;
            else if (mode === 'max') passesLevel = currentLevel <= targetVal;
        } else {
            passesLevel = (config.levelFilterScope !== 'all');
        }

        // CRITICAL GATE: When levelFilterScope is 'all', encounters that fail level filter are ignored!
        if (config.levelFilterScope === 'all' && !passesLevel) {
            return;
        }
    }

    const lvlSuffix = currentLevel !== null ? ' (Lv ' + currentLevel + ')' : '';

    // Helper: checks whole-species word boundary match after fast indexOf check
    function matchesSpeciesInText(text, speciesLower) {
        if (!text || !speciesLower) return false;
        if (text.indexOf(speciesLower) === -1) return false;
        const escaped = speciesLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp('(?:^|[^a-z0-9])' + escaped + '(?:$|[^a-z0-9])', 'i').test(text);
    }

    // A. Check Blacklist / Ignore list (Never halt on blacklisted species - HIGHEST PRIORITY)
    if (config.blacklistList && typeof config.blacklistList === 'string') {
        const blacklist = config.blacklistList.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
        for (let b = 0; b < blacklist.length; b++) {
            if (blacklist[b] && matchesSpeciesInText(textLower, blacklist[b])) {
                return;
            }
        }
    }

    // B. Detect Variant on current encounter (e.g. "Shiny", "Chrome", ..., or "Normal")
    let detectedVariant = 'normal';
    const VARIANT_PREFIX_REGEX = /^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i;

    // Detect variant strictly from the encounter headline (before "Appeared!" or from #showpoke-name)
    // Never match against the full page text to avoid false positives on elemental type badges (e.g. "[DARK] [FIGHTING]")
    let encounterHeadline = '';
    const headlineMatch = (encounterBoxText || pageText || '').match(/(?:(?:a\s+)?wild\s+|caught\s+)?([A-Za-z0-9\s\(\)\-':.%]+?)\s+appeared/i);
    if (headlineMatch && headlineMatch[1]) {
        const hLines = headlineMatch[1].split(/[\r\n]+/).map(s => s.trim()).filter(Boolean);
        encounterHeadline = hLines.length > 0 ? hLines[hLines.length - 1] : headlineMatch[1];
    } else {
        const nameEl = (typeof document !== 'undefined' && typeof document.getElementById === 'function') ? (document.getElementById('showpoke-name') || (typeof document.querySelector === 'function' ? document.querySelector('.showpoke-name') : null)) : null;
        if (nameEl) {
            encounterHeadline = (nameEl.innerText || nameEl.textContent || '').trim();
        } else if (encounterBoxText) {
            encounterHeadline = encounterBoxText.trim().split(/[\r\n]+/)[0].replace(/\s*(?:level|lvl|hp)[\s:].*$/i, '').trim();
        }
    }
    encounterHeadline = encounterHeadline.replace(/^(?:a\s+)?wild\s+/i, '').replace(/^caught\s+/i, '').trim();

    const vPrefixMatch = encounterHeadline.match(VARIANT_PREFIX_REGEX);
    if (vPrefixMatch) {
        detectedVariant = vPrefixMatch[1].toLowerCase();
        if (detectedVariant === 'ghost') detectedVariant = 'ghostly';
    } else {
        // Fallback: check encounter sprite image URL (e.g. /sprites/metallic/... or /pokemon/shiny/...)
        const encBox = getEncounterContainer();
        const spriteImg = (encBox && typeof encBox.querySelector === 'function')
            ? encBox.querySelector('img[src*="/pokemon/"], img[src*="/sprites/"], img[src*="/regular/"], img[src*="/shiny/"], img[src*="/metallic/"], img[src*="/ghostly/"], img[src*="/dark/"], img[src*="/shadow/"], img[src*="/mirage/"], img[src*="/chrome/"], img[src*="/negative/"], img[src*="/retro/"]')
            : null;
        if (spriteImg && spriteImg.src) {
            const srcLower = spriteImg.src.toLowerCase();
            for (let v = 0; v < VARIANTS.length; v++) {
                const mod = VARIANTS[v].toLowerCase();
                if (srcLower.indexOf('/' + mod + '/') !== -1 || srcLower.indexOf('_' + mod + '.') !== -1) {
                    detectedVariant = (mod === 'ghost' ? 'ghostly' : mod);
                    break;
                }
            }
        }
    }

    // C. Check allowed variants: if selectedVariants is populated, normalize to lowercase.
    // If not specified, allow normal and all special variants.
    const hasCustomSelectedVariants = Array.isArray(config.selectedVariants);
    const allowedVariants = hasCustomSelectedVariants
        ? config.selectedVariants.map(v => v.toLowerCase())
        : ['normal', ...VARIANTS.map(v => v.toLowerCase())];

    const hasCustomLegVariants = Array.isArray(config.legendaryVariants);
    const allowedLegVariants = hasCustomLegVariants
        ? config.legendaryVariants.map(v => v.toLowerCase())
        : allowedVariants;

    const hasCustomMegaVariants = Array.isArray(config.megaVariants);
    const allowedMegaVariants = hasCustomMegaVariants
        ? config.megaVariants.map(v => v.toLowerCase())
        : allowedVariants;

    const encounterSig = textLower.slice(0, 100);
    const isNewEncounter = (encounterSig !== lastEvaluatedEncounterSignature);
    const shortName = encounterBoxText ? encounterBoxText.trim().split('\n')[0].replace(/\s+/g, ' ') : textLower.slice(0, 50);

    // Reject false map realm / header triggers or transitioning DOM where no valid encounter evidence exists
    const boxLower = (encounterBoxText || '').toLowerCase();
    const shortLower = (shortName || '').toLowerCase();
    if (shortLower.indexOf('deluge realm') !== -1 || /^.*#\d+$/.test(shortName.trim())) {
        lastEvaluatedEncounterSignature = '';
        return;
    }
    const hasAppearedWord = (boxLower.indexOf('appeared') !== -1 || textLower.indexOf('appeared') !== -1);
    const hasCatchEvidence = (typeof hasCatchUI !== 'undefined' && !!hasCatchUI) && (currentLevel !== null || boxLower.indexOf('wild') !== -1 || boxLower.indexOf('level') !== -1 || boxLower.indexOf('lvl') !== -1);
    if (!hasAppearedWord && !hasCatchEvidence) {
        lastEvaluatedEncounterSignature = '';
        return;
    }

    if (isNewEncounter) {
        lastEvaluatedEncounterSignature = encounterSig;
        lastFoundTarget = '';
        lastIgnoredEncounter = '';
        if (typeof clearAutoCatchSession === 'function') clearAutoCatchSession();
        console.log('[TargetEngine] Encounter: "' + shortName + '" | Variant: ' + detectedVariant.toUpperCase() + (currentLevel !== null ? (' | Lv: ' + currentLevel) : ''));
    }

    const encContainer = getEncounterContainer();
    const ownStatus = (typeof evaluateOwnershipAndMegaEquivalence === 'function')
        ? evaluateOwnershipAndMegaEquivalence(encounterBoxText || pageText || shortName, detectedVariant)
        : null;

    const isEncounterDuplicate = checkEncounterIsDuplicate(encContainer, isNewEncounter, detectedVariant, shortName);
    const avoidDupesActive = (config.avoidDuplicates !== false);

    const hasFormeEncounter = (typeof checkEncounterHasFormeIndicator === 'function') && checkEncounterHasFormeIndicator(encContainer, shortName);
    const isHighValEncounter = isPreloadLegendaryOrSpecial(shortName) || isPreloadLegendaryOrSpecial(encounterBoxText) || hasFormeEncounter;
    let allowEncounterSkip = isEncounterDuplicate;
    if (isHighValEncounter && isEncounterDuplicate) {
        const hasExactOwned = ownStatus && ownStatus.hasExactOwned;
        if (!hasExactOwned) {
            if (isNewEncounter) {
                console.warn('[TargetEngine] PROTECTED ENCOUNTER: High-value target "' + shortName + '" protected from duplicate skip without verified exact ownership. Proceeding to target evaluation!');
            }
            allowEncounterSkip = false;
        }
    }
    if (allowEncounterSkip && typeof shouldOverrideDuplicateForMissingGmax === 'function') {
        const gmaxMissingCheck = shouldOverrideDuplicateForMissingGmax(encounterBoxText || pageText || shortName, detectedVariant);
        if (gmaxMissingCheck && gmaxMissingCheck.shouldOverride) {
            if (isNewEncounter) {
                console.log('[TargetEngine] G-MAX MISSING OVERRIDE: "' + shortName + '" (' + gmaxMissingCheck.reason + '). Allowing catch despite Dex/duplicate indicator.');
            }
            allowEncounterSkip = false;
        }
    }

    if (avoidDupesActive && allowEncounterSkip) {
        if (ownStatus && ownStatus.isDuplicate) {
            if (typeof renderUniquenessAlertBanner === 'function') renderUniquenessAlertBanner(ownStatus);
            if (isNewEncounter && typeof ipcRenderer !== 'undefined' && ipcRenderer && ipcRenderer.sendToHost) {
                ipcRenderer.sendToHost('duplicate-owned-alert', ownStatus);
            }
        }
        if (isNewEncounter) {
            console.log('[TargetEngine] DUPLICATE ENCOUNTER: "' + shortName + '" (' + (ownStatus && ownStatus.isDuplicate ? ownStatus.alertMessage : 'already owned in Dex') + '). Skipping to preserve hunting flow.');
        }
        return;
    } else {
        if (typeof removeUniquenessAlertBanner === 'function') removeUniquenessAlertBanner();
    }

    // Helper: extracts elemental type badges from encounter container
    function extractEncounterTypes() {
        const types = [];
        const encContainer = getEncounterContainer();
        if (encContainer) {
            const typeImgs = encContainer.querySelectorAll('img[src*="/types/"], img[src*="/type/"]');
            for (let ti = 0; ti < typeImgs.length; ti++) {
                const src = (typeImgs[ti].src || '').toLowerCase();
                const alt = (typeImgs[ti].alt || '').toLowerCase();
                const match = src.match(/\/types?\/([a-z]+)\.(?:png|gif|jpe?g)/i) || alt.match(/^([a-z]+)$/i);
                if (match && match[1]) {
                    const typeName = match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase();
                    if (!types.includes(typeName)) types.push(typeName);
                }
            }
            const typeBadges = encContainer.querySelectorAll('i[class*="tbtn-"], span[class*="type-"]');
            for (let tb = 0; tb < typeBadges.length; tb++) {
                const clsVal = (typeBadges[tb].className || '').toLowerCase();
                const match = clsVal.match(/tbtn-([a-z]+)/i) || clsVal.match(/type-([a-z]+)/i);
                if (match && match[1]) {
                    const typeName = match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase();
                    if (!types.includes(typeName)) types.push(typeName);
                }
            }
        }
        if (types.length === 0) {
            const specName = extractEncounterSpeciesName();
            if (specName) {
                const clean = specName.toLowerCase().replace(/\s*\(.*\)/, '').trim();
                const sDict = (typeof TARGETS !== 'undefined' && TARGETS.speciesTypes) ? TARGETS.speciesTypes : null;
                if (sDict) {
                    const found = sDict[specName.toLowerCase().trim()] || sDict[clean];
                    if (Array.isArray(found)) {
                        found.forEach(t => { if (!types.includes(t)) types.push(t); });
                    }
                }
            }
        }
        return types;
    }

    const hasCustomPseudoVariants = Array.isArray(config.pseudoVariants);
    const allowedPseudoVariants = hasCustomPseudoVariants
        ? config.pseudoVariants.map(v => v.toLowerCase())
        : allowedVariants;

    function isVariantAcceptedForPseudo() {
        if (hasCustomPseudoVariants) {
            return allowedPseudoVariants.includes(detectedVariant);
        }
        return isVariantAcceptedForSpecies();
    }

    // Helper: checks whether the encounter's variant is accepted for Wild / Custom species (Tier 1 & Tier 4)
    function isVariantAcceptedForSpecies() {
        const isFilterActive = (config.enableVariantFilter !== false) && (config.findAnySpecialVariant !== false);
        if (isFilterActive && hasCustomSelectedVariants) {
            return allowedVariants.includes(detectedVariant);
        }
        return true;
    }

    function isVariantAcceptedForLegendary() {
        if (hasCustomLegVariants) {
            return allowedLegVariants.includes(detectedVariant);
        }
        return isVariantAcceptedForSpecies();
    }

    function isVariantAcceptedForMega() {
        if (hasCustomMegaVariants) {
            return allowedMegaVariants.includes(detectedVariant);
        }
        return isVariantAcceptedForSpecies();
    }

    const ALL_ELEMENTAL_TYPES_LOWER = [
        'normal', 'fire', 'water', 'grass', 'electric', 'ice',
        'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug',
        'rock', 'ghost', 'dragon', 'steel', 'dark', 'fairy'
    ];
    const hasPerTierTypeConfigs = Array.isArray(config.legendaryTypes) || Array.isArray(config.megaTypes) || Array.isArray(config.pseudoTypes);
    const hasLegacyGlobalTypeFilter = !hasPerTierTypeConfigs && Boolean(config.enableTypeFilter && Array.isArray(config.selectedTypes) && config.selectedTypes.length > 0 && config.selectedTypes.length < 18);

    const normalizeTypeArr = (arr, fallbackAll) => Array.isArray(arr)
        ? arr.map(t => String(t || '').trim().toLowerCase()).filter(Boolean)
        : fallbackAll;

    const allowedWildTypes = Array.isArray(config.selectedTypes)
        ? (config.enableTypeFilter === false && config.selectedTypes.length === 0 && !hasPerTierTypeConfigs
            ? ALL_ELEMENTAL_TYPES_LOWER
            : normalizeTypeArr(config.selectedTypes, ALL_ELEMENTAL_TYPES_LOWER))
        : ALL_ELEMENTAL_TYPES_LOWER;
    const allowedLegTypes = hasLegacyGlobalTypeFilter ? allowedWildTypes : normalizeTypeArr(config.legendaryTypes, ALL_ELEMENTAL_TYPES_LOWER);
    const allowedMegaTypes = hasLegacyGlobalTypeFilter ? allowedWildTypes : normalizeTypeArr(config.megaTypes, ALL_ELEMENTAL_TYPES_LOWER);
    const allowedPseudoTypes = hasLegacyGlobalTypeFilter ? allowedWildTypes : normalizeTypeArr(config.pseudoTypes, ALL_ELEMENTAL_TYPES_LOWER);

    let cachedEncTypesLower = null;
    function getEncounterTypesLower() {
        if (cachedEncTypesLower === null) {
            cachedEncTypesLower = extractEncounterTypes().map(t => String(t || '').trim().toLowerCase()).filter(Boolean);
        }
        return cachedEncTypesLower;
    }

    function isTypeListAccepted(allowedList) {
        if (!Array.isArray(allowedList) || allowedList.length >= 18) return true;
        if (allowedList.length === 0) return false;
        const encTypesLower = getEncounterTypesLower();
        return encTypesLower.some(t => allowedList.includes(t));
    }

    function isTypeAcceptedForSpecies() {
        if (!hasPerTierTypeConfigs && !config.enableTypeFilter) return true;
        return isTypeListAccepted(allowedWildTypes);
    }
    function isTypeAcceptedForLegendary() {
        return isTypeListAccepted(allowedLegTypes);
    }
    function isTypeAcceptedForMega() {
        return isTypeListAccepted(allowedMegaTypes);
    }
    function isTypeAcceptedForPseudo() {
        return isTypeListAccepted(allowedPseudoTypes);
    }

    const varPrefix = (detectedVariant !== 'normal') ? (detectedVariant.toUpperCase() + ' ') : '';

    // Helper: extracts clean Pokemon species name from encounter text
    function extractEncounterSpeciesName() {
        const nameEl = (typeof document !== 'undefined' && typeof document.getElementById === 'function') ? (document.getElementById('showpoke-name') || (typeof document.querySelector === 'function' ? document.querySelector('.showpoke-name') : null)) : null;
        if (nameEl) {
            let nText = (nameEl.innerText || nameEl.textContent || '').trim();
            nText = nText.replace(/^(?:a\s+)?wild\s+/i, '').replace(/^caught\s+/i, '').replace(VARIANT_PREFIX_REGEX, '').trim();
            if (nText && nText.toLowerCase().indexOf('deluge realm') === -1) {
                return nText;
            }
        }
        const fullSource = (encounterBoxText ? encounterBoxText + ' ' : '') + textLower;
        const m = fullSource.match(/(?:a wild\s+)?([a-z0-9\-\'\s\(\):.%]+?)\s+appeared/i);
        if (m && m[1]) {
            const raw = m[1].trim();
            const lines = raw.split(/[\r\n]+/).map(s => s.trim()).filter(Boolean);
            let name = lines.length > 0 ? lines[lines.length - 1] : raw;
            name = name.replace(/^(?:you\s+)?moved\s+(?:north|south|east|west|up|down|left|right)[^a-z0-9]*/i, '').trim();
            name = name.replace(/^the\s+deluge\s+realm[^a-z0-9]*/i, '').trim();
            name = name.replace(/^(?:a\s+)?wild\s+/i, '').trim();
            name = name.replace(/^caught\s+/i, '').trim();
            name = name.replace(VARIANT_PREFIX_REGEX, '').trim();
            if (name && name.toLowerCase().indexOf('deluge realm') === -1) {
                return name;
            }
        }
        let fallback = (shortName ? shortName.replace(/\s*appeared.*/i, '') : '').replace(/^wild\s+/i, '').replace(VARIANT_PREFIX_REGEX, '').trim();
        fallback = fallback.replace(/^(?:you\s+)?moved\s+(?:north|south|east|west|up|down|left|right)[^a-z0-9]*/i, '').trim();
        return fallback.toLowerCase().indexOf('deluge realm') !== -1 ? '' : fallback;
    }

    // D. Match against Tab 1 Target Tiers (each tier enforces its own Variants + Types selectors independently):

    // 0. Dex Completionist Mode (Auto-target unowned Dex species or variants)
    if (config.dexCompletionMode && config.dexCompletionMode !== 'standard' && ownStatus) {
        const preferredDexBall = (config.ballRouting && config.ballRouting.dex) || 'Ultra Ball';
        const specName = extractEncounterSpeciesName();
        if (config.dexCompletionMode === 'unowned_species' && !ownStatus.isOwned) {
            const foundName = varPrefix + 'Dex Missing: ' + (specName ? specName.toUpperCase() : 'NEW SPECIES') + lvlSuffix;
            triggerTargetFound(foundName, 'Dex Completionist');
            return;
        } else if (config.dexCompletionMode === 'unowned_variants' && !ownStatus.hasExactOwned) {
            const foundName = varPrefix + 'New Variant: ' + (specName ? specName.toUpperCase() : 'NEW VARIANT') + lvlSuffix;
            triggerTargetFound(foundName, 'Dex Completionist');
            return;
        }
    }

    // 1. Tier 1: Custom Target Whitelist
    if (config.customTargetList && typeof config.customTargetList === 'string') {
        const customTargets = config.customTargetList.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
        for (let c = 0; c < customTargets.length; c++) {
            const targetName = customTargets[c];
            if (targetName && matchesSpeciesInText(textLower, targetName)) {
                if (isVariantAcceptedForSpecies() && isTypeAcceptedForSpecies()) {
                    const foundName = 'Custom Target: ' + varPrefix + customTargets[c].toUpperCase() + lvlSuffix;
                    triggerTargetFound(foundName, 'Custom Target');
                    return;
                }
            }
        }
    }

    // 2. Tier 2: Legendaries, Mythicals, Ultra Beasts & Paradox
    // Priority Target: ALL wild Legendaries matching assigned tier variants MUST be halted for capture!
    if (findLegend) {
        const allowClassic = config.legendaryClassic !== false;
        const allowUB = config.legendaryUltraBeasts !== false;
        const allowParadox = config.legendaryParadox !== false;

        const boxCheckText = ((encounterBoxText || '') + ' ' + textLower).toLowerCase();

        // 2A. Category Header Banner: Ultra Beasts (e.g. ULTRABEAST)
        if (boxCheckText.indexOf('ultrabeast') !== -1 || /\bultra\s*beasts?\b/i.test(boxCheckText)) {
            if (!allowUB) {
                if (isNewEncounter) console.log('[TargetEngine] IGNORED: Ultra Beast skipped (Ultra Beasts sub-filter disabled)');
                return;
            }
            const spec = extractEncounterSpeciesName();
            if (spec) {
                if ((isVariantAcceptedForLegendary() && isTypeAcceptedForLegendary())) {
                    const foundName = varPrefix + 'Ultra Beast: ' + spec.toUpperCase() + lvlSuffix;
                    triggerTargetFound(foundName, 'Ultra Beast');
                } else if (isNewEncounter) {
                    console.log('[TargetEngine] IGNORED: Ultra Beast ' + spec + ' skipped (' + detectedVariant.toUpperCase() + ' variant is not checked for Legendaries)');
                }
                return;
            }
        }

        // 2B. Category Header Banner: Paradox Pokemon (e.g. PARADOX POKEMON / PARADOX)
        if (boxCheckText.indexOf('paradox') !== -1 || /\bparadox\s*pok[e\u00e9]mon\b/i.test(boxCheckText)) {
            if (!allowParadox) {
                if (isNewEncounter) console.log('[TargetEngine] IGNORED: Paradox skipped (Paradox sub-filter disabled)');
                return;
            }
            const spec = extractEncounterSpeciesName();
            if (spec) {
                if ((isVariantAcceptedForLegendary() && isTypeAcceptedForLegendary())) {
                    const foundName = varPrefix + 'Paradox: ' + spec.toUpperCase() + lvlSuffix;
                    triggerTargetFound(foundName, 'Paradox Pokemon');
                } else if (isNewEncounter) {
                    console.log('[TargetEngine] IGNORED: Paradox ' + spec + ' skipped (' + detectedVariant.toUpperCase() + ' variant is not checked for Legendaries)');
                }
                return;
            }
        }

        const isAcceptedByActiveMegaOrGmax = (speciesLower) => {
            if (!findMegas || !speciesLower) return false;
            const cleanS = speciesLower.replace(/^(?:mega|primal|g-?max|gigantamax)\s+/i, '').replace(/\s*\([^)]*\)/g, '').trim();
            if (!(isVariantAcceptedForMega() && isTypeAcceptedForMega())) return false;
            if (subGMax && gmaxLinesList.includes(cleanS) && !isNonGmaxMeowth(cleanS)) return true;
            if (subMegas && MEGAS_LOWER.includes(cleanS)) return true;
            return false;
        };

        // 2C. Category Header Banner: Mythical Pokemon (e.g. MYTHICAL POKEMON / MYTHICAL)
        if (boxCheckText.indexOf('mythical') !== -1 || /\bmythical\s*pok[e\u00e9]mon\b/i.test(boxCheckText)) {
            const spec = extractEncounterSpeciesName();
            if (!allowClassic) {
                if (isAcceptedByActiveMegaOrGmax((spec || '').toLowerCase())) {
                    // Fall through to Tier 3 Mega/G-Max evaluation
                } else {
                    if (isNewEncounter) console.log('[TargetEngine] IGNORED: Mythical skipped (Classic/Legendary sub-filter disabled)');
                    return;
                }
            } else if (spec) {
                if ((isVariantAcceptedForLegendary() && isTypeAcceptedForLegendary())) {
                    const foundName = varPrefix + 'Mythical: ' + spec.toUpperCase() + lvlSuffix;
                    triggerTargetFound(foundName, 'Mythical Pokemon');
                    return;
                } else if (isAcceptedByActiveMegaOrGmax(spec.toLowerCase())) {
                    // Fall through to Tier 3 Mega/G-Max evaluation
                } else {
                    if (isNewEncounter) {
                        console.log('[TargetEngine] IGNORED: Mythical ' + spec + ' skipped (' + detectedVariant.toUpperCase() + ' variant is not checked for Legendaries)');
                    }
                    return;
                }
            }
        }

        // 2D. Category Header Banner: Rare & Legendary Pokemon (e.g. LEGENDARY POKEMON / LEGENDARY)
        if (boxCheckText.indexOf('legendary') !== -1 || /\blegendary\s*pok[e\u00e9]mon\b/i.test(boxCheckText)) {
            const spec = extractEncounterSpeciesName();
            if (!allowClassic) {
                if (isAcceptedByActiveMegaOrGmax((spec || '').toLowerCase())) {
                    // Fall through to Tier 3 Mega/G-Max evaluation
                } else {
                    if (isNewEncounter) console.log('[TargetEngine] IGNORED: Classic Legendary skipped (Classic sub-filter disabled)');
                    return;
                }
            } else if (spec) {
                if ((isVariantAcceptedForLegendary() && isTypeAcceptedForLegendary())) {
                    const foundName = varPrefix + 'Legendary: ' + spec.toUpperCase() + lvlSuffix;
                    triggerTargetFound(foundName, 'Rare/Legendary');
                    return;
                } else if (isAcceptedByActiveMegaOrGmax(spec.toLowerCase())) {
                    // Fall through to Tier 3 Mega/G-Max evaluation
                } else {
                    if (isNewEncounter) {
                        console.log('[TargetEngine] IGNORED: Legendary ' + spec + ' skipped (' + detectedVariant.toUpperCase() + ' variant is not checked for Legendaries)');
                    }
                    return;
                }
            }
        }

        // 2D. Comprehensive Species List Fallback (137 Species across Gen 1-9)
        for (let k = 0; k < LEGENDARY_LOWER.length; k++) {
            const leg = LEGENDARY_LOWER[k];
            if (textLower.indexOf(leg) !== -1 && matchesSpeciesInText(textLower, leg)) {
                const isUB = ULTRA_BEASTS.indexOf(leg) !== -1;
                const isParadox = PARADOX.indexOf(leg) !== -1;
                if (isUB && !allowUB) {
                    if (isNewEncounter) console.log('[TargetEngine] IGNORED: Ultra Beast ' + TARGETS.legendaries[k] + ' skipped (Ultra Beasts sub-filter disabled)');
                    return;
                }
                if (isParadox && !allowParadox) {
                    if (isNewEncounter) console.log('[TargetEngine] IGNORED: Paradox ' + TARGETS.legendaries[k] + ' skipped (Paradox sub-filter disabled)');
                    return;
                }
                if (!isUB && !isParadox && !allowClassic) {
                    if (isAcceptedByActiveMegaOrGmax(leg)) {
                        break; // Overlapping G-Max/Mega species (e.g. Meltan, Kubfu, Rayquaza) governed by Tier 3
                    }
                    if (isNewEncounter) console.log('[TargetEngine] IGNORED: Classic Legendary ' + TARGETS.legendaries[k] + ' skipped (Classic sub-filter disabled)');
                    return;
                }

                if ((isVariantAcceptedForLegendary() && isTypeAcceptedForLegendary())) {
                    const foundName = varPrefix + TARGETS.legendaries[k] + lvlSuffix;
                    triggerTargetFound(foundName, isParadox ? 'Paradox Pokemon' : (isUB ? 'Ultra Beast' : 'Rare/Legendary'));
                    return;
                } else if (isAcceptedByActiveMegaOrGmax(leg)) {
                    break; // Variant rejected by Legendary tier, but accepted by active G-Max/Mega tier
                } else if (isNewEncounter) {
                    console.log('[TargetEngine] IGNORED: ' + TARGETS.legendaries[k] + ' matched Legendary tier, but ' + detectedVariant.toUpperCase() + ' variant is not checked for Legendaries');
                }
                return;
            }
        }
    }

    // 2.5 Tier: Pseudo-Legendaries (600 BST 3-Stage Lines)
    const findPseudos = (config.findPseudoLegendaries !== false);
    const pseudoList = (TARGETS && TARGETS.pseudoLegendaries) ? TARGETS.pseudoLegendaries : [];
    const pseudoLower = pseudoList.map(p => p.toLowerCase());
    if (findPseudos) {
        for (let ps = 0; ps < pseudoLower.length; ps++) {
            const targetPseudo = pseudoLower[ps];
            if (LEGENDARY_LOWER.indexOf(targetPseudo) !== -1) continue;
            if (textLower.indexOf(targetPseudo) !== -1 && matchesSpeciesInText(textLower, targetPseudo)) {
                if ((isVariantAcceptedForPseudo() && isTypeAcceptedForPseudo())) {
                    const foundName = varPrefix + 'Pseudo-Legendary: ' + pseudoList[ps] + lvlSuffix;
                    triggerTargetFound(foundName, 'Pseudo-Legendary', detectedVariant);
                    return;
                } else if (subMegas && MEGAS_LOWER.includes(targetPseudo) && (isVariantAcceptedForMega() && isTypeAcceptedForMega())) {
                    break; // Overlapping Pseudo/Mega family accepted by Mega tier
                } else if (isNewEncounter) {
                    console.log('[TargetEngine] IGNORED: ' + pseudoList[ps] + ' matched Pseudo-Legendary tier, but ' + detectedVariant.toUpperCase() + ' variant is not checked for Pseudo tier');
                }
                return;
            }
        }
    }

    // 3. Tier 3: Mega Evolutions, Gigantamax & Rare Evolution Lines
    const hasMegaBanner = /\bmega\s*(?:evolution|pok[e\u00e9]mon)\b/i.test(encounterBoxText || textLower);
    const hasGmaxBanner = /\b(?:g-?max|gigantamax)\s*(?:evolution|pok[e\u00e9]mon|form)\b/i.test(encounterBoxText || textLower);
    let matchedExplicitForm = null;
    for (let j = 0; j < FORMS.length; j++) {
        const form = FORMS[j];
        const formMatch = textLower.match(new RegExp('\\b' + form + '[- ]+([a-z0-9\\-\':]+)', 'i'));
        if (formMatch) {
            const targetWord = formMatch[1].toLowerCase();
            if (form.toLowerCase() === 'ultra' && (targetWord.startsWith('ball') || targetWord.startsWith('beast'))) {
                continue;
            }
            matchedExplicitForm = { form: form, target: formMatch[1] };
            break;
        }
    }

    const explicitFormLower = matchedExplicitForm ? matchedExplicitForm.form.toLowerCase() : '';
    const explicitIsGmax = !!(explicitFormLower && (explicitFormLower.includes('g-max') || explicitFormLower.includes('gigantamax') || explicitFormLower.includes('gmax')));
    const explicitIsMega = !!(explicitFormLower && (explicitFormLower.includes('mega') || explicitFormLower.includes('primal')));

    if (findMegas) {
        // A. Category Header Banner check: "MEGA EVOLUTION" or "MEGA POKEMON"
        if (hasMegaBanner) {
            if (!subMegas) {
                if (isNewEncounter) console.log('[TargetEngine] IGNORED: Mega banner encounter skipped (Megas sub-filter is disabled)');
                return;
            }
            const spec = extractEncounterSpeciesName();
            if (spec) {
                if ((isVariantAcceptedForMega() && isTypeAcceptedForMega())) {
                    const specLower = spec.toLowerCase();
                    let prefixTag = 'Mega: ';
                    let catTag = 'Mega Evolution';
                    if (gmaxMegaStarters.includes(specLower)) {
                        prefixTag = 'G-Max/Mega/Starter: ';
                        catTag = 'G-Max/Mega/Starter';
                    } else if (megaStarters.includes(specLower)) {
                        prefixTag = 'Mega/Starter: ';
                        catTag = 'Mega/Starter';
                    }
                    const foundName = varPrefix + prefixTag + spec.toUpperCase() + lvlSuffix;
                    triggerTargetFound(foundName, catTag);
                } else if (isNewEncounter) {
                    console.log('[TargetEngine] IGNORED: Mega ' + spec + ' skipped (' + detectedVariant.toUpperCase() + ' variant is not checked for Mega tier)');
                }
                return;
            }
        }

        // A2. Category Header Banner check: "G-MAX POKEMON" or "GIGANTAMAX POKEMON"
        if (hasGmaxBanner) {
            if (!subGMax) {
                if (isNewEncounter) console.log('[TargetEngine] IGNORED: G-Max banner encounter skipped (G-Max sub-filter is disabled)');
                return;
            }
            const spec = extractEncounterSpeciesName();
            if (spec) {
                if ((isVariantAcceptedForMega() && isTypeAcceptedForMega())) {
                    const specLower = spec.toLowerCase();
                    let prefixTag = 'G-Max: ';
                    let catTag = 'G-Max';
                    if (gmaxMegaStarters.includes(specLower)) {
                        prefixTag = 'G-Max/Mega/Starter: ';
                        catTag = 'G-Max/Mega/Starter';
                    } else if (gmaxStarters.includes(specLower)) {
                        prefixTag = 'G-Max/Starter: ';
                        catTag = 'G-Max/Starter';
                    } else if (megaGMax.includes(specLower)) {
                        prefixTag = 'Mega/G-Max: ';
                        catTag = 'Mega/G-Max';
                    }
                    const foundName = varPrefix + prefixTag + spec.toUpperCase() + lvlSuffix;
                    triggerTargetFound(foundName, catTag);
                } else if (isNewEncounter) {
                    console.log('[TargetEngine] IGNORED: G-Max ' + spec + ' skipped (' + detectedVariant.toUpperCase() + ' variant is not checked for G-Max tier)');
                }
                return;
            }
        }

        // B. Form prefix match (e.g. "Mega Charizard", "Gigantamax Pikachu", "G-Max Blastoise")
        if (matchedExplicitForm) {
            const targetLower = matchedExplicitForm.target.toLowerCase();

            if ((explicitIsGmax && subGMax) || (explicitIsMega && subMegas)) {
                if ((isVariantAcceptedForMega() && isTypeAcceptedForMega())) {
                    let formTag = matchedExplicitForm.form.toUpperCase() + ' ';
                    let catTag = explicitIsGmax ? 'G-Max' : 'Special Form';
                    if (gmaxMegaStarters.includes(targetLower)) {
                        formTag = 'G-Max/Mega/Starter: ';
                        catTag = 'G-Max/Mega/Starter';
                    } else if (megaStarters.includes(targetLower) && explicitIsMega) {
                        formTag = 'Mega/Starter: ';
                        catTag = 'Mega/Starter';
                    } else if (gmaxStarters.includes(targetLower) && explicitIsGmax) {
                        formTag = 'G-Max/Starter: ';
                        catTag = 'G-Max/Starter';
                    } else if (megaGMax.includes(targetLower)) {
                        formTag = 'Mega/G-Max: ';
                        catTag = 'Mega/G-Max';
                    }
                    const foundName = varPrefix + formTag + matchedExplicitForm.target + lvlSuffix;
                    triggerTargetFound(foundName, catTag);
                } else if (isNewEncounter) {
                    console.log('[TargetEngine] IGNORED: ' + matchedExplicitForm.form.toUpperCase() + ' ' + matchedExplicitForm.target + ' skipped (' + detectedVariant.toUpperCase() + ' variant is not checked for Mega/G-Max tier)');
                }
                return;
            } else if ((explicitIsGmax && !subGMax) || (explicitIsMega && !subMegas)) {
                if (isNewEncounter) {
                    console.log('[TargetEngine] IGNORED: ' + matchedExplicitForm.form.toUpperCase() + ' ' + matchedExplicitForm.target + ' skipped (' + (explicitIsGmax ? 'G-Max' : 'Mega') + ' sub-filter is disabled)');
                }
                return;
            }
        }

        // C. Overlapping Families: G-Max / Mega / Starter Lines (Gen 1: Bulbasaur, Charmander, Squirtle)
        if (subMegas || subGMax || subStarters) {
            for (let gms = 0; gms < gmaxMegaStarters.length; gms++) {
                const sp = gmaxMegaStarters[gms];
                if (textLower.indexOf(sp) !== -1 && matchesSpeciesInText(textLower, sp)) {
                    if ((isVariantAcceptedForMega() && isTypeAcceptedForMega())) {
                        const cap = sp.charAt(0).toUpperCase() + sp.slice(1);
                        const foundName = varPrefix + 'G-Max/Mega/Starter: ' + cap + lvlSuffix;
                        triggerTargetFound(foundName, 'G-Max/Mega/Starter');
                        return;
                    } else if (isNewEncounter) {
                        console.log('[TargetEngine] IGNORED: ' + sp + ' matched G-Max/Mega/Starter tier, but ' + detectedVariant.toUpperCase() + ' variant is not checked for Mega/G-Max tier');
                    }
                    return;
                }
            }
        }

        // D. Overlapping Families: Mega / Starter Lines (Gen 3: Treecko, Torchic, Mudkip)
        if (subMegas || subStarters) {
            for (let ms = 0; ms < megaStarters.length; ms++) {
                const sp = megaStarters[ms];
                if (textLower.indexOf(sp) !== -1 && matchesSpeciesInText(textLower, sp)) {
                    if ((isVariantAcceptedForMega() && isTypeAcceptedForMega())) {
                        const cap = sp.charAt(0).toUpperCase() + sp.slice(1);
                        const foundName = varPrefix + 'Mega/Starter: ' + cap + lvlSuffix;
                        triggerTargetFound(foundName, 'Mega/Starter');
                        return;
                    } else if (isNewEncounter) {
                        console.log('[TargetEngine] IGNORED: ' + sp + ' matched Mega/Starter tier, but ' + detectedVariant.toUpperCase() + ' variant is not checked for Mega/G-Max tier');
                    }
                    return;
                }
            }
        }

        // E. Overlapping Families: G-Max / Starter Lines (Gen 8: Grookey, Scorbunny, Sobble)
        if (subGMax || subStarters) {
            for (let gs = 0; gs < gmaxStarters.length; gs++) {
                const sp = gmaxStarters[gs];
                if (textLower.indexOf(sp) !== -1 && matchesSpeciesInText(textLower, sp)) {
                    if ((isVariantAcceptedForMega() && isTypeAcceptedForMega())) {
                        const cap = sp.charAt(0).toUpperCase() + sp.slice(1);
                        const foundName = varPrefix + 'G-Max/Starter: ' + cap + lvlSuffix;
                        triggerTargetFound(foundName, 'G-Max/Starter');
                        return;
                    } else if (isNewEncounter) {
                        console.log('[TargetEngine] IGNORED: ' + sp + ' matched G-Max/Starter tier, but ' + detectedVariant.toUpperCase() + ' variant is not checked for Mega/G-Max tier');
                    }
                    return;
                }
            }
        }

        // F. Overlapping Families: Mega / G-Max (Gastly, Haunter, Gengar)
        if (subMegas || subGMax) {
            for (let mg = 0; mg < megaGMax.length; mg++) {
                const sp = megaGMax[mg];
                if (textLower.indexOf(sp) !== -1 && matchesSpeciesInText(textLower, sp)) {
                    if ((isVariantAcceptedForMega() && isTypeAcceptedForMega())) {
                        const cap = sp.charAt(0).toUpperCase() + sp.slice(1);
                        const foundName = varPrefix + 'Mega/G-Max: ' + cap + lvlSuffix;
                        triggerTargetFound(foundName, 'Mega/G-Max');
                        return;
                    } else if (isNewEncounter) {
                        console.log('[TargetEngine] IGNORED: ' + sp + ' matched Mega/G-Max tier, but ' + detectedVariant.toUpperCase() + ' variant is not checked for Mega/G-Max tier');
                    }
                    return;
                }
            }
        }

        // G. True Mega Evolution families (skip base Legendaries unless Legendary tier allowed fallthrough)
        if (subMegas) {
            for (let mg = 0; mg < MEGAS_LOWER.length; mg++) {
                const megaTarget = MEGAS_LOWER[mg];
                if (LEGENDARY_LOWER.indexOf(megaTarget) !== -1 && !findLegend) continue;
                if (textLower.indexOf(megaTarget) !== -1 && matchesSpeciesInText(textLower, megaTarget)) {
                    if ((isVariantAcceptedForMega() && isTypeAcceptedForMega())) {
                        const foundName = varPrefix + 'Mega Line: ' + TARGETS.megas[mg] + lvlSuffix;
                        triggerTargetFound(foundName, 'Mega Evolution');
                        return;
                    } else if (isNewEncounter) {
                        console.log('[TargetEngine] IGNORED: ' + TARGETS.megas[mg] + ' matched Mega tier, but ' + detectedVariant.toUpperCase() + ' variant is not checked for Mega tier');
                    }
                    return;
                }
            }
        }

        // H. Pure Gigantamax Evolution Lines (All 32 Official DelugeRPG G-Max Families & Pre-Evolutions)
        if (subGMax) {
            for (let gm = 0; gm < gmaxLinesList.length; gm++) {
                const gmaxTarget = gmaxLinesList[gm];
                if (isNonGmaxMeowth(gmaxTarget)) continue;
                if (textLower.indexOf(gmaxTarget) !== -1 && matchesSpeciesInText(textLower, gmaxTarget)) {
                    if ((isVariantAcceptedForMega() && isTypeAcceptedForMega())) {
                        const foundName = varPrefix + 'G-Max Line: ' + gmaxLinesDisplay[gm] + lvlSuffix;
                        triggerTargetFound(foundName, 'G-Max Line');
                        return;
                    } else if (isNewEncounter) {
                        console.log('[TargetEngine] IGNORED: ' + gmaxLinesDisplay[gm] + ' matched G-Max tier, but ' + detectedVariant.toUpperCase() + ' variant is not checked for Mega/G-Max tier');
                    }
                    return;
                }
            }
        }

        // I. Pure Starter lines (Gen 2, 4, 5, 6, 7, 9)
        if (subStarters) {
            for (let st = 0; st < startersList.length; st++) {
                const starterTarget = startersList[st];
                if (textLower.indexOf(starterTarget) !== -1 && matchesSpeciesInText(textLower, starterTarget)) {
                    if ((isVariantAcceptedForMega() && isTypeAcceptedForMega())) {
                        const foundName = varPrefix + 'Starter: ' + TARGETS.starters[st] + lvlSuffix;
                        triggerTargetFound(foundName, 'Starter');
                        return;
                    }
                    return;
                }
            }

            // Also check rare branch lines without Megas (Slowking, Kleavor, Froslass)
            for (let rl = 0; rl < rareLinesList.length; rl++) {
                const rareTarget = rareLinesList[rl];
                if (textLower.indexOf(rareTarget) !== -1 && matchesSpeciesInText(textLower, rareTarget)) {
                    if ((isVariantAcceptedForMega() && isTypeAcceptedForMega())) {
                        const foundName = varPrefix + 'Rare Line: ' + TARGETS.rareLines[rl] + lvlSuffix;
                        triggerTargetFound(foundName, 'Rare Line');
                        return;
                    }
                    return;
                }
            }
        }
    } else if (hasMegaBanner || hasGmaxBanner || matchedExplicitForm) {
        if (isNewEncounter) {
            console.log('[TargetEngine] IGNORED: Explicit Mega/G-Max form skipped (Mega tier is disabled)');
        }
        return;
    }

    // 3.5 Tier: Wild Elemental Types Subset Match (fires only when Wild Types is narrowed to 1..17 types)
    const isWildTypeSubsetActive = allowedWildTypes.length > 0 && allowedWildTypes.length < 18 && (hasPerTierTypeConfigs || config.enableTypeFilter);
    if (findAnyVariant && isWildTypeSubsetActive) {
        const encTypes = extractEncounterTypes();
        if (isTypeAcceptedForSpecies() && isVariantAcceptedForSpecies()) {
            const specName = extractEncounterSpeciesName();
            const foundName = varPrefix + 'Type Match (' + encTypes.join('/') + '): ' + (specName ? specName.toUpperCase() : 'WILD') + lvlSuffix;
            triggerTargetFound(foundName, 'Elemental Type Match', detectedVariant);
            return;
        }
    }

    // 4. Tier 4: Special Sprite Variants (Generic Wild Pokemon)
    const isMegaFamilyOrForm = MEGAS_LOWER.some(m => textLower.indexOf(m) !== -1 && matchesSpeciesInText(textLower, m)) || !!matchedExplicitForm;
    const isGmaxFamilySpecies = gmaxLinesList.some(g => !isNonGmaxMeowth(g) && textLower.indexOf(g) !== -1 && matchesSpeciesInText(textLower, g));
    const isLegendarySpecies = LEGENDARY_LOWER.some(l => textLower.indexOf(l) !== -1 && matchesSpeciesInText(textLower, l));

    // CRITICAL GUARD: If Megas are disabled (!findMegas), NEVER catch any Mega form or Mega line species!
    if (!findMegas) {
        const isMegaFamily = MEGAS_LOWER.some(m => textLower.indexOf(m) !== -1);
        const isMegaForm = !!matchedExplicitForm;
        if ((isMegaFamily && isMegaFamilyOrForm) || isMegaForm) {
            const isLegendary = LEGENDARY_LOWER.some(l => textLower.indexOf(l) !== -1);
            if (!isLegendary || !findLegend) {
                if (isNewEncounter) {
                    console.log('[TargetEngine] IGNORED: Mega encounter skipped (Megas hunting is disabled in target filters)');
                }
                return;
            }
        }
    } else if (((subMegas && isMegaFamilyOrForm) || (subGMax && isGmaxFamilySpecies) || !!matchedExplicitForm) && !isLegendarySpecies && (!isVariantAcceptedForMega() || !isTypeAcceptedForMega())) {
        if (isNewEncounter) {
            console.log('[TargetEngine] IGNORED: Mega/G-Max encounter skipped (variant/type not checked for Mega/G-Max tier)');
        }
        return;
    }

    // CRITICAL GUARD: If Legendaries are disabled (!findLegend), NEVER catch any Legendary in Tier 4!
    if (!findLegend) {
        const isLegendary = LEGENDARY_LOWER.some(l => textLower.indexOf(l) !== -1);
        if (isLegendary && isLegendarySpecies) {
            if (isNewEncounter) {
                console.log('[TargetEngine] IGNORED: Legendary encounter skipped (Legendaries hunting is disabled in target filters)');
            }
            return;
        }
    } else if (isLegendarySpecies && (!isVariantAcceptedForLegendary() || !isTypeAcceptedForLegendary())) {
        if (isNewEncounter) {
            console.log('[TargetEngine] IGNORED: Legendary encounter skipped (variant/type not checked for Legendary tier)');
        }
        return;
    }

    // Generic wild common Pokemon (e.g. Swablu, Rattata, Bidoof) are caught if:
    // - findAnySpecialVariant is enabled and the variant is in allowedVariants
    // - If preset is 'shinies', only Shiny encounters are allowed
    // - When Wild / Custom Species Variants is unchecked (!findAnyVariant) or a species-only preset is active, generic wild Pokemon are skipped
    const isSpeciesOnlyPreset = !findAnyVariant ||
        (config.targetPreset === 'legendaries' || config.targetPreset === 'megas' || config.targetPreset === 'legend_megas');

    let allowGenericVariants = false;
    if (findAnyVariant && !isSpeciesOnlyPreset) {
        if (config.targetPreset === 'shinies') {
            allowGenericVariants = (detectedVariant === 'shiny');
        } else {
            allowGenericVariants = true;
        }
    }

    if (allowGenericVariants && detectedVariant !== 'normal') {
        if (allowedVariants.includes(detectedVariant) && isTypeAcceptedForSpecies()) {
            let specName = extractEncounterSpeciesName();
            if (specName) {
                specName = ' ' + specName.charAt(0).toUpperCase() + specName.slice(1);
            } else {
                const match = textLower.match(new RegExp('\\b' + detectedVariant + '[- ]+([a-z0-9\\-\':]+)', 'i'));
                if (match && match[1]) {
                    specName = ' ' + match[1].charAt(0).toUpperCase() + match[1].slice(1);
                }
            }
            const foundName = detectedVariant.toUpperCase() + specName + lvlSuffix;
            triggerTargetFound(foundName, 'Special Variant');
            return;
        }
    } else if (isNewEncounter && detectedVariant !== 'normal' && !allowGenericVariants) {
        console.log('[TargetEngine] IGNORED: Wild ' + detectedVariant.toUpperCase() + ' encounter skipped (' + (isSpeciesOnlyPreset ? 'Species-only preset active' : 'Special Variant hunting disabled') + ')');
    }

    // 5. Tier 5: Fallback Level Filter (If user explicitly selected Scope: All Wild Encounters, or no categories selected)
    const anyTierActive = findMegas || findLegend || (config.customTargetList && config.customTargetList.trim().length > 0);
    const isLevelAllScope = config.enableLevelFilter && (config.levelFilterScope === 'all' || !anyTierActive);

    if (isLevelAllScope && passesLevel && currentLevel !== null) {
        const symbol = (config.levelFilterMode === 'min') ? '+' : ((config.levelFilterMode === 'max') ? '<=' : '');
        const foundName = varPrefix + 'Wild Encounter (Lv ' + currentLevel + symbol + ')';
        triggerTargetFound(foundName, 'Level Match');
        return;
    }

    if (typeof pendingCatchTimeoutId !== 'undefined' && !pendingCatchTimeoutId && typeof clearAutoCatchSession === 'function') {
        clearAutoCatchSession();
    }
}

// --- 4. TARGET FOUND HANDLER ---
function triggerTargetFound(targetName, category, variant) {
    const currentPath = (window.location.pathname || '').toLowerCase();
    if (currentPath.indexOf('/map') === -1) return;
    if (!isHuntingActive) return;
    if (targetName === lastFoundTarget || targetName === lastIgnoredEncounter) return;

    // Safety Guard: Never trigger a target if targetName is invalid or contains map movement artifacts
    const tLower = (targetName || '').toLowerCase();
    if (!targetName || tLower.indexOf('deluge realm') !== -1 || tLower.indexOf('moved north') !== -1 || tLower.indexOf('moved south') !== -1 || tLower.indexOf('moved east') !== -1 || tLower.indexOf('moved west') !== -1) {
        return;
    }

    // Safety Guard: A real, visible catch button MUST exist on screen!
    const catchBtn = findCatchActionElement();
    if (!catchBtn) {
        return;
    }

    // Safety Guard: If screen explicitly says "couldn't find anything", never trigger!
    if (!isEncounterOrCatchUIPresent()) {
        return;
    }

    const encContainer = getEncounterContainer();

    if (category !== 'Level Match' && config.enableLevelFilter && config.levelFilterScope === 'targets') {
        const lvlMatch = targetName.match(/\(Lv\s*(\d+)\)/i);
        if (lvlMatch) {
            const tLvl = parseInt(lvlMatch[1], 10);
            const mode = config.levelFilterMode || 'min';
            const targetVal = typeof config.levelFilterValue === 'number' ? config.levelFilterValue : 50;
            let pass = true;
            if (mode === 'min') pass = tLvl >= targetVal;
            else if (mode === 'exact') pass = tLvl === targetVal;
            else if (mode === 'max') pass = tLvl <= targetVal;
            if (!pass) {
                lastIgnoredEncounter = targetName;
                lastFoundTarget = '';
                console.log('[TargetEngine] IGNORED: Target ' + targetName + ' failed level requirement (' + mode + ' ' + targetVal + ')');
                return;
            }
        }
    }

    const explicitVariant = variant || (typeof detectedVariant !== 'undefined' ? detectedVariant : undefined);
    const ownCheck = (typeof evaluateOwnershipAndMegaEquivalence === 'function')
        ? evaluateOwnershipAndMegaEquivalence(targetName, explicitVariant)
        : null;
    const isDupe = checkEncounterIsDuplicate(encContainer, false, explicitVariant, targetName);

    const hasFormeTarget = (typeof checkEncounterHasFormeIndicator === 'function') && checkEncounterHasFormeIndicator(encContainer, targetName);
    const isLegendarySpecial = isPreloadLegendaryOrSpecial(targetName) || (category && !/pseudo/i.test(category) && /legendary|ultra beast|paradox|mythical/i.test(category)) || hasFormeTarget;
    let allowSkip = isDupe;
    if (isLegendarySpecial && isDupe) {
        // Hardened Airgap: High-value targets (Legendaries, Ultra Beasts, Paradox, Mythical, Formes)
        // must NEVER be skipped as duplicate without verified exact variant ownership in collection!
        const hasExactOwned = ownCheck && ownCheck.hasExactOwned;
        if (!hasExactOwned) {
            console.warn('[TargetEngine] PROTECTED TARGET: High-value target ' + targetName + ' (' + category + ') will NOT be skipped as duplicate without verified exact ownership. Triggering catch!');
            allowSkip = false;
        }
    }
    if (allowSkip && typeof shouldOverrideDuplicateForMissingGmax === 'function') {
        const gmaxMissingCheck = shouldOverrideDuplicateForMissingGmax(targetName, explicitVariant);
        if (gmaxMissingCheck && gmaxMissingCheck.shouldOverride) {
            console.log('[TargetEngine] G-MAX MISSING OVERRIDE: ' + targetName + ' (' + gmaxMissingCheck.reason + '). Triggering catch!');
            allowSkip = false;
        }
    }

    if (config.avoidDuplicates !== false && allowSkip) {
        lastIgnoredEncounter = targetName;
        lastFoundTarget = '';
        console.log('[PokePreload] Duplicate target detected during trigger: ' + targetName + ' (' + (ownCheck && ownCheck.isDuplicate ? ownCheck.alertMessage : 'duplicate') + ') - skipping.');
        return;
    }

    lastFoundTarget = targetName;
    lastIgnoredEncounter = '';
    isHuntingActive = false;

    console.log('[PokePreload] TARGET DETECTED:', targetName, '(' + category + ')' + (isDupe ? ' [DUPLICATE]' : ''));

    ipcRenderer.sendToHost('target-found', {
        name: targetName,
        category: category,
        isDuplicate: isDupe
    });

    if (config.autoCatchMasterBall && config.hideAdsCosmetically !== false) {
        const catchMode = (config.autoCatchMode || 'master_only');
        let preferredBall = 'Master Ball';
        if (catchMode === 'smart_routing' && config.ballRouting) {
            const catLow = (category || '').toLowerCase();
            if ((category === 'Pseudo-Legendary' || catLow.includes('pseudo')) && config.ballRouting.pseudo) {
                preferredBall = config.ballRouting.pseudo;
            } else if ((category === 'Legendaries & Special' || (catLow.includes('legendary') && !catLow.includes('pseudo')) || catLow.includes('mythical') || catLow.includes('ultra beast') || catLow.includes('paradox')) && config.ballRouting.legendaries) {
                preferredBall = config.ballRouting.legendaries;
            } else if ((category === 'Megas & Gigantamax' || catLow.includes('mega') || catLow.includes('g-max') || catLow.includes('gigantamax') || catLow === 'special form' || catLow === 'starter' || catLow === 'rare line') && config.ballRouting.megas) {
                preferredBall = config.ballRouting.megas;
            } else if ((category === 'Selected Types' || catLow.includes('type match')) && config.ballRouting.types) {
                preferredBall = config.ballRouting.types;
            } else if ((category === 'Missing Dex' || catLow.includes('dex completionist')) && config.ballRouting.dex) {
                preferredBall = config.ballRouting.dex;
            } else if ((category === 'Custom Variants' || catLow.includes('variant') || catLow.includes('custom') || catLow.includes('level match')) && config.ballRouting.variants) {
                preferredBall = config.ballRouting.variants;
            }
        }
        if ((catchMode === 'master_only' || preferredBall === 'Master Ball') && lastScrapedMasterBall === 0) {
            clearAutoCatchSession('Master Ball out of stock');
            ipcRenderer.sendToHost('autocatch-status', {
                step: 'out-of-stock',
                delay: 0
            });
            return;
        }
        try {
            sessionStorage.setItem('deluge_autocatch_active', 'true');
            sessionStorage.setItem('deluge_autocatch_started_at', String(Date.now()));
            sessionStorage.setItem('deluge_autocatch_target', targetName);
            sessionStorage.removeItem('deluge_autocatch_thrown');

            let spriteUrl = '';
            const encBox = encContainer || getEncounterContainer();
            const spriteImg = (encBox ? encBox.querySelector('img[src*="/pokemon/"], img[src*="/sprites/"], img[src*="/dex/"], img[src*="/regular/"], img[src*="/shiny/"], img[src*="/retro/"], img[src*="/chrome/"], img[src*="/metallic/"], img[src*="/shadow/"], img[src*="/ghostly/"], img[src*="/dark/"], img[src*="/mirage/"], img[src*="/negative/"], img[src*="delugerpg"]') : null) ||
                document.querySelector('#showpoke img, .showpoke img, #dexy img, .dexy img, img[src*="/sprites/"], img[src*="/pokemon/"]');
            if (spriteImg && spriteImg.src) {
                spriteUrl = spriteImg.src;
            }

            let variant = 'Normal';
            const tLower = targetName.toLowerCase();
            if (tLower.indexOf('shiny') !== -1) variant = 'Shiny';
            else if (tLower.indexOf('retro') !== -1) variant = 'Retro';
            else if (tLower.indexOf('chrome') !== -1) variant = 'Chrome';
            else if (tLower.indexOf('metallic') !== -1) variant = 'Metallic';
            else if (tLower.indexOf('shadow') !== -1) variant = 'Shadow';
            else if (tLower.indexOf('ghostly') !== -1) variant = 'Ghostly';
            else if (tLower.indexOf('dark') !== -1) variant = 'Dark';
            else if (tLower.indexOf('mirage') !== -1) variant = 'Mirage';
            else if (tLower.indexOf('negative') !== -1) variant = 'Negative';

            const lvlMatch = targetName.match(/\(Lv\s*(\d+)/i) || (encBox ? (encBox.innerText || '').match(/Lv[.:\s]*(\d+)/i) : null);
            const level = lvlMatch ? lvlMatch[1] : '?';

            let cleanName = formatCleanPokemonName(targetName);

            const detailsObj = {
                name: cleanName || targetName,
                fullName: targetName,
                variant: variant,
                level: level,
                sprite: spriteUrl,
                category: category || 'Wild Encounter',
                ball: preferredBall,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
            };
            sessionStorage.setItem('deluge_autocatch_ball', preferredBall);
            sessionStorage.setItem('deluge_autocatch_retries', '0');
            sessionStorage.setItem('deluge_autocatch_details', JSON.stringify(detailsObj));
        } catch (_) {}

        const catchDelay = getRandomCatchDelay(1000, 10000);
        ipcRenderer.sendToHost('autocatch-status', {
            step: 'clicking-try-catch',
            target: targetName,
            delay: catchDelay
        });

        if (pendingCatchTimeoutId) {
            clearTimeout(pendingCatchTimeoutId);
            pendingCatchTimeoutId = null;
        }

        pendingCatchTimeoutId = setTimeout(() => {
            pendingCatchTimeoutId = null;
            if ((window.location.pathname || '').toLowerCase().indexOf('/map') === -1) {
                clearAutoCatchSession('No longer on map page');
                return;
            }
            let active = false;
            try {
                active = sessionStorage.getItem('deluge_autocatch_active') === 'true';
            } catch (_) {}
            if (!active) {
                console.log('[PokePreload] Auto-catch Try to Catch cancelled: deluge_autocatch_active cleared');
                return;
            }
            if (!config.autoCatchMasterBall || config.hideAdsCosmetically === false) {
                console.log('[PokePreload] Auto-catch Try to Catch cancelled: autoCatchMasterBall is disabled');
                clearAutoCatchSession('autoCatchMasterBall disabled');
                return;
            }
            const attemptCatchClick = (retryDone) => {
                if ((window.location.pathname || '').toLowerCase().indexOf('/map') === -1) {
                    clearAutoCatchSession('No longer on map page');
                    return;
                }
                let stillActive = false;
                try { stillActive = sessionStorage.getItem('deluge_autocatch_active') === 'true'; } catch (_) {}
                if (!stillActive) return;
                if (!config.autoCatchMasterBall || config.hideAdsCosmetically === false) {
                    clearAutoCatchSession('autoCatchMasterBall disabled');
                    return;
                }
                const catchBtn = findCatchActionElement();
                if (!catchBtn) {
                    if (!retryDone) {
                        setTimeout(() => attemptCatchClick(true), 600);
                        return;
                    }
                    clearAutoCatchSession('Try to Catch button unavailable');
                    ipcRenderer.sendToHost('autocatch-status', { step: 'aborted' });
                    return;
                }
                dispatchHumanClick(catchBtn, (clickRes) => {
                    const failed = Boolean(clickRes && (clickRes.occluded || clickRes.invalidCoords || clickRes.timedOut));
                    if (failed) {
                        if (!retryDone) {
                            setTimeout(() => attemptCatchClick(true), 600);
                            return;
                        }
                        clearAutoCatchSession('Try to Catch button blocked');
                        ipcRenderer.sendToHost('autocatch-status', { step: 'aborted' });
                    }
                });
            };
            attemptCatchClick(false);
        }, catchDelay);
    }
}

// --- 5. DOM OBSERVERS & EVENT HOOKS ---
function getPlayerPosition() {
    try {
        const player = document.querySelector('#map #user, #map #player, #map .trainer, #map .player, #map img[src*="trainer"], #map img.player') ||
                       document.getElementById('user') ||
                       document.getElementById('player') ||
                       document.querySelector('.trainer') ||
                       document.querySelector('.player');
        if (player) {
            const rect = player.getBoundingClientRect();
            return {
                x: Math.round(rect.left),
                y: Math.round(rect.top)
            };
        }
    } catch (_) {}
    return null;
}

function isGreyColor(c) {
    if (!c) return false;
    const s = (c + '').toLowerCase().trim();
    if (s === '#808080' || s === '#888' || s === '#999' || s === '#aaa' || s === '#bbb' || s === '#ccc') return true;
    const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (m) {
        const r = parseInt(m[1], 10);
        const g = parseInt(m[2], 10);
        const b = parseInt(m[3], 10);
        // True grey has balanced medium luminance (between 80 and 190). White (255) and black (0) are not grey!
        if (r >= 80 && r <= 190 && g >= 80 && g <= 190 && b >= 80 && b <= 190 && Math.abs(r - g) < 20 && Math.abs(g - b) < 20) {
            return true;
        }
    }
    return false;
}

function checkElementBlocked(el) {
    if (!el) return false;

    if (el.disabled || el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') {
        return true;
    }

    const cls = (el.className || '').toString().toLowerCase();

    // Fast path: DelugeRPG active movement button has class "m-move"
    if (cls.indexOf('m-move') !== -1 && cls.indexOf('m-dis') === -1 && cls.indexOf('disable') === -1) {
        try {
            const st = window.getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden') return true;
            if (st.pointerEvents === 'none') return true;
            const op = parseFloat(st.opacity);
            if (!isNaN(op) && op <= 0.6) return true;
        } catch (_) {}
        return false;
    }

    if (cls.indexOf('disable') !== -1 || cls.indexOf('m-dis') !== -1 ||
        cls.indexOf('inactive') !== -1 || cls.indexOf('blocked') !== -1 ||
        cls.indexOf('off') !== -1 || cls.indexOf('grey') !== -1 ||
        cls.indexOf('gray') !== -1 || cls.indexOf('dr-dis') !== -1) {
        return true;
    }

    try {
        const st = window.getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden') return true;
        if (st.pointerEvents === 'none') return true;
        if (st.cursor === 'not-allowed') return true;

        const op = parseFloat(st.opacity);
        if (!isNaN(op) && op <= 0.6) return true;
        if (st.filter && (st.filter.indexOf('grayscale') !== -1 || st.filter.indexOf('opacity') !== -1)) return true;
    } catch (_) {}

    const img = (el.tagName === 'IMG') ? el : el.querySelector('img');
    if (img) {
        const src = (img.getAttribute('src') || '').toLowerCase();
        if (src.indexOf('disab') !== -1 || src.indexOf('grey') !== -1 || src.indexOf('gray') !== -1 || src.indexOf('off') !== -1) {
            return true;
        }
        try {
            const imgSt = window.getComputedStyle(img);
            const imgOp = parseFloat(imgSt.opacity);
            if (!isNaN(imgOp) && imgOp <= 0.75) return true;
            if (imgSt.filter && imgSt.filter.indexOf('grayscale') !== -1) return true;
        } catch (_) {}
    }

    const svg = (el.tagName === 'SVG' || el.tagName === 'PATH' || el.tagName === 'POLYGON') ? el : el.querySelector('svg, path, polygon');
    if (svg) {
        try {
            const svgSt = window.getComputedStyle(svg);
            const svgOp = parseFloat(svgSt.opacity);
            if (!isNaN(svgOp) && svgOp <= 0.75) return true;
            const fill = svg.getAttribute('fill') || svgSt.fill;
            if (isGreyColor(fill)) return true;
        } catch (_) {}
    }

    return false;
}

function isNavButtonBlocked(dir) {
    const dirMap = {
        'Up': ['#dr-n', '.dr-n', '[data-dir="n"]', '[data-direction="n"]', '[data-direction="up"]'],
        'Down': ['#dr-s', '.dr-s', '[data-dir="s"]', '[data-direction="s"]', '[data-direction="down"]'],
        'Left': ['#dr-w', '.dr-w', '[data-dir="w"]', '[data-direction="w"]', '[data-direction="left"]'],
        'Right': ['#dr-e', '.dr-e', '[data-dir="e"]', '[data-direction="e"]', '[data-direction="right"]'],
        'Up-Left': ['#dr-nw', '.dr-nw', '[data-dir="nw"]'],
        'Up-Right': ['#dr-ne', '.dr-ne', '[data-dir="ne"]'],
        'Down-Left': ['#dr-sw', '.dr-sw', '[data-dir="sw"]'],
        'Down-Right': ['#dr-se', '.dr-se', '[data-dir="se"]']
    };

    const selectors = dirMap[dir] || [];
    for (let i = 0; i < selectors.length; i++) {
        const el = document.querySelector(selectors[i]);
        if (el) {
            return checkElementBlocked(el);
        }
    }
    return false;
}

function findNavButton(dir) {
    const dirMap = {
        'Up': ['#dr-n', '.dr-n', '[data-dir="n"]', '[data-direction="n"]', '[data-direction="up"]'],
        'Down': ['#dr-s', '.dr-s', '[data-dir="s"]', '[data-direction="s"]', '[data-direction="down"]'],
        'Left': ['#dr-w', '.dr-w', '[data-dir="w"]', '[data-direction="w"]', '[data-direction="left"]'],
        'Right': ['#dr-e', '.dr-e', '[data-dir="e"]', '[data-direction="e"]', '[data-direction="right"]'],
        'Up-Left': ['#dr-nw', '.dr-nw', '[data-dir="nw"]'],
        'Up-Right': ['#dr-ne', '.dr-ne', '[data-dir="ne"]'],
        'Down-Left': ['#dr-sw', '.dr-sw', '[data-dir="sw"]'],
        'Down-Right': ['#dr-se', '.dr-se', '[data-dir="se"]']
    };
    const selectors = dirMap[dir] || [];
    for (let i = 0; i < selectors.length; i++) {
        const el = document.querySelector(selectors[i]);
        if (el) return el;
    }
    return null;
}

function getBlockedNavDirections() {
    return {
        'Up': isNavButtonBlocked('Up'),
        'Down': isNavButtonBlocked('Down'),
        'Left': isNavButtonBlocked('Left'),
        'Right': isNavButtonBlocked('Right'),
        'Up-Left': isNavButtonBlocked('Up-Left'),
        'Up-Right': isNavButtonBlocked('Up-Right'),
        'Down-Left': isNavButtonBlocked('Down-Left'),
        'Down-Right': isNavButtonBlocked('Down-Right')
    };
}

// Target Encounter Movement Guard: Prevent accidentally walking away ONLY when an active target encounter is on screen!
// Manual Keyboard Navigation Hook: Notify host when user navigates manually to prevent step conflicts
let isBotNavClickInProgress = false;
let lastBotNavClickTime = 0;
let userHasMovedMouseInSession = false;
let initialMouseTelemetrySeeded = false;

window.addEventListener('mousemove', (e) => {
    if (e.isTrusted) {
        userHasMovedMouseInSession = true;
    }
}, { passive: true, once: true });

window.addEventListener('keydown', (e) => {
    if (isGuestInputField(e.target)) return;
    const moveKeys = [
        'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
        'KeyW', 'KeyA', 'KeyS', 'KeyD',
        'KeyQ', 'KeyE', 'KeyZ', 'KeyC',
        'Up', 'Down', 'Left', 'Right', 'q', 'e', 'z', 'c', 'Q', 'E', 'Z', 'C'
    ];
    const isMoveKey = moveKeys.includes(e.code) || moveKeys.includes(e.key);
    if (!isMoveKey) return;

    if (lastFoundTarget && isEncounterOrCatchUIPresent()) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        return;
    }

    if (!isBotNavClickInProgress || (Date.now() - lastBotNavClickTime >= 450)) {
        const moveKeyMap = {
            'ArrowUp': 'Up', 'KeyW': 'Up', 'Up': 'Up',
            'ArrowDown': 'Down', 'KeyS': 'Down', 'Down': 'Down',
            'ArrowLeft': 'Left', 'KeyA': 'Left', 'Left': 'Left',
            'ArrowRight': 'Right', 'KeyD': 'Right', 'Right': 'Right',
            'KeyQ': 'Up-Left', 'q': 'Up-Left', 'Q': 'Up-Left',
            'KeyE': 'Up-Right', 'e': 'Up-Right', 'E': 'Up-Right',
            'KeyZ': 'Down-Left', 'z': 'Down-Left', 'Z': 'Down-Left',
            'KeyC': 'Down-Right', 'c': 'Down-Right', 'C': 'Down-Right'
        };
        const dir = moveKeyMap[e.code] || moveKeyMap[e.key] || 'Manual';
        ipcRenderer.sendToHost('manual-step', { direction: dir });

        const curDexy = getDexyText();
        const isBusySearching = (curDexy && curDexy.indexOf('Searching...') !== -1) || activeAjaxCount > 0;
        if (isBusySearching) {
            const btn = findNavButton(dir);
            if (btn) {
                pendingUserNavClick = {
                    direction: dir,
                    button: btn,
                    time: Date.now()
                };
                ipcRenderer.sendToHost('user-action-queued', {
                    direction: dir,
                    reason: 'server_busy_searching'
                });
                if (navActionFlushTimer) clearTimeout(navActionFlushTimer);
                navActionFlushTimer = setTimeout(flushPendingUserNavClick, 300);
            }
        }
    }
}, true);

// Manual D-pad Click Hook: If user physically clicks directional buttons on screen
window.addEventListener('pointerdown', (e) => {
    if (!e.isTrusted) return;
    const btn = e.target && e.target.closest ? e.target.closest('#dr-n, #dr-s, #dr-w, #dr-e, #dr-nw, #dr-ne, #dr-sw, #dr-se') : null;
    if (btn) {
        const idToDir = {
            'dr-n': 'Up', 'dr-s': 'Down', 'dr-w': 'Left', 'dr-e': 'Right',
            'dr-nw': 'Up-Left', 'dr-ne': 'Up-Right', 'dr-sw': 'Down-Left', 'dr-se': 'Down-Right'
        };
        const dir = (btn.id && idToDir[btn.id]) || 'Manual';
        ipcRenderer.sendToHost('manual-step', { direction: dir });

        const curDexy = getDexyText();
        const isBusySearching = (curDexy && curDexy.indexOf('Searching...') !== -1) || activeAjaxCount > 0;
        if (isBusySearching) {
            pendingUserNavClick = {
                direction: dir,
                button: btn,
                time: Date.now()
            };
            ipcRenderer.sendToHost('user-action-queued', {
                direction: dir,
                reason: 'server_busy_searching'
            });
            if (navActionFlushTimer) clearTimeout(navActionFlushTimer);
            navActionFlushTimer = setTimeout(flushPendingUserNavClick, 300);
        }
    }
}, true);

ipcRenderer.on('click-nav-button', (event, data) => {
    // Pre-step target & searching guard: always scan current tile before moving so targets are never walked over
    scanForTargets();
    if (!isHuntingActive || (lastFoundTarget && isEncounterOrCatchUIPresent())) {
        return;
    }
    const curDexyBeforeStep = getDexyText();
    if (curDexyBeforeStep && curDexyBeforeStep.indexOf('Searching...') !== -1) {
        return;
    }

    const dir = data && data.direction;
    const btn = findNavButton(dir);
    if (btn && !isNavButtonBlocked(dir)) {
        isBotNavClickInProgress = true;
        lastBotNavClickTime = Date.now();
        try {
            // Seed a single one-time passive mouse telemetry coordinate at session start only if user hasn't moved mouse yet
            if (!userHasMovedMouseInSession && !initialMouseTelemetrySeeded) {
                initialMouseTelemetrySeeded = true;
                userHasMovedMouseInSession = true;
                try {
                    const coords = getViewportDipCoords(btn);
                    ipcRenderer.sendToHost('trusted-mouse-telemetry', { x: coords.x, y: coords.y });
                } catch (_) {}
            }

            // Ensure DelugeRPG Keyboard Navigation checkbox (#keyen) is enabled so hardware keyDown/keyUp moves cleanly without hijacking the user's mouse cursor!
            const keyNavInput = document.querySelector('#key-nav input, #keyen');
            if (keyNavInput) {
                if (!keyNavInput.checked) {
                    keyNavInput.checked = true;
                    try { keyNavInput.dispatchEvent(new Event('change', { bubbles: true })); } catch (_) {}
                }
                const reqId = 'nav_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
                let done = false;
                const onDone = (evt, doneData) => {
                    if (doneData && doneData.reqId === reqId) {
                        done = true;
                        ipcRenderer.removeListener('trusted-key-done', onDone);
                        setTimeout(() => { isBotNavClickInProgress = false; }, 60);
                    }
                };
                ipcRenderer.on('trusted-key-done', onDone);
                setTimeout(() => {
                    if (!done) {
                        ipcRenderer.removeListener('trusted-key-done', onDone);
                        isBotNavClickInProgress = false;
                        dispatchHumanClick(btn, () => { isBotNavClickInProgress = false; });
                    }
                }, 260);
                ipcRenderer.sendToHost('trusted-key-step', { direction: dir, reqId });
            } else {
                dispatchHumanClick(btn, () => { isBotNavClickInProgress = false; });
            }
        } catch (_) {
            isBotNavClickInProgress = false;
            dispatchHumanClick(btn, () => { isBotNavClickInProgress = false; });
        }
    }
});

function getDexyText() {
    try {
        const dexyEl = document.getElementById('dexy') || document.querySelector('.dexy') || document.getElementById('showpoke');
        return dexyEl ? (dexyEl.innerText || dexyEl.textContent || '').trim() : '';
    } catch (_) {
        return '';
    }
}

let unconfirmedBlockedCount = 0;
let lastUnconfirmedDir = null;

let lastBroadcastBlockedStr = '';
function syncNavStatusToHost() {
    // Strictly guard: never broadcast nav button status while a step is in flight or page is searching!
    if (activeStep && !activeStep.resolved) {
        return;
    }
    const dexyEl = document.getElementById('dexy') || document.querySelector('.dexy');
    const isLoading = dexyEl && (dexyEl.innerText || dexyEl.textContent || '').indexOf('Searching...') !== -1;
    if (isLoading) {
        return;
    }

    const blocked = getBlockedNavDirections();
    
    // If all 4 cardinal directions are blocked, it's a transient AJAX loading state, not a real physical wall.
    // Do NOT broadcast this to the host, otherwise it will hallucinate 4 walls and turn randomly.
    if (blocked['Up'] && blocked['Down'] && blocked['Left'] && blocked['Right']) {
        return;
    }

    const str = JSON.stringify(blocked);
    if (str !== lastBroadcastBlockedStr) {
        lastBroadcastBlockedStr = str;
        ipcRenderer.sendToHost('nav-status', { blocked: blocked });
    }
}

const observer = new MutationObserver(() => {
    if (activeStep && !activeStep.resolved) {
        const curDexy = getDexyText();
        const isLoading = curDexy && curDexy.indexOf('Searching...') !== -1;

        if (isLoading) {
            activeStep.sawSearching = true;
        }

        // True step completion on DelugeRPG requires the tile's encounter search to have finished:
        // 1. Searching appeared and finished, OR
        // 2. Dexy text changed from initial snapshot and is not searching
        const moveSucceeded = !isLoading && (activeStep.sawSearching || (curDexy && curDexy !== activeStep.initialText));

        if (moveSucceeded) {
            activeStep.resolved = true;
            unconfirmedBlockedCount = 0;
            lastUnconfirmedDir = null;
            if (collisionCheckTimer) {
                clearTimeout(collisionCheckTimer);
                collisionCheckTimer = null;
            }
            // Scan for targets FIRST before emitting move-result so a newly spawned target halts immediately
            scanForTargets();
            if (isHuntingActive && !lastFoundTarget) {
                ipcRenderer.sendToHost('move-result', {
                    direction: activeStep.direction,
                    success: true,
                    allBlocked: getBlockedNavDirections()
                });
            }
            syncNavStatusToHost();
            flushPendingUserNavClick();
            return;
        }
    } else {
        syncNavStatusToHost();
    }
    flushPendingUserNavClick();
    scanForTargets();
});

function inspectNavigationDom() {
    try {
        const path = (window.location.pathname || '').toLowerCase();
        if (path.indexOf('/map') === -1) return null;

        const report = {
            url: window.location.href,
            playerPos: getPlayerPosition(),
            dexyText: getDexyText(),
            blockedSummary: getBlockedNavDirections(),
            matchedElements: [],
            dpadSnippet: ''
        };

        const selectors = [
            '#dr-n', '#dr-s', '#dr-w', '#dr-e', '#dr-nw', '#dr-ne', '#dr-sw', '#dr-se',
            '.dr-n', '.dr-s', '.dr-w', '.dr-e', '.dr-nw', '.dr-ne', '.dr-sw', '.dr-se'
        ];
        selectors.forEach(sel => {
            const el = document.querySelector(sel);
            if (el) {
                const st = window.getComputedStyle(el);
                report.matchedElements.push({
                    selector: sel,
                    id: el.id,
                    className: el.className,
                    disabled: el.disabled || el.getAttribute('disabled') || el.getAttribute('aria-disabled'),
                    opacity: st.opacity,
                    color: st.color,
                    fill: (el.querySelector('svg, path') && window.getComputedStyle(el.querySelector('svg, path')).fill) || '',
                    display: st.display
                });
            }
        });

        // Search for D-pad container (near checkbox "Keyboard Navigation" or "#map")
        const allLabels = Array.from(document.querySelectorAll('label, div, span, form, td'));
        const targetLabel = allLabels.find(l => (l.innerText || l.textContent || '').indexOf('Keyboard Navigation') !== -1);
        if (targetLabel) {
            const container = targetLabel.closest('div') || targetLabel.parentElement;
            if (container && container.parentElement) {
                report.dpadSnippet = (container.parentElement.innerHTML || '').substring(0, 1500);
            }
        }

        ipcRenderer.sendToHost('debug-dom-dump', report);
        return report;
    } catch (err) {
        return { error: err.message };
    }
}

ipcRenderer.on('request-dom-dump', () => {
    inspectNavigationDom();
});

ipcRenderer.on('step-dispatched', (event, data) => {
    const dir = (data && data.direction) || 'Left';

    if (collisionCheckTimer) {
        clearTimeout(collisionCheckTimer);
        collisionCheckTimer = null;
    }

    const hasNavControls = !!(document.getElementById('dpad') || document.getElementById('dr-n') || document.getElementById('dr-s') || document.getElementById('dr-e') || document.getElementById('dr-w') || document.getElementById('map'));
    if (!hasNavControls) {
        isHuntingActive = false;
        ipcRenderer.sendToHost('hunting-auto-pause', { reason: 'no-map-controls', path: window.location.pathname || '' });
        return;
    }

    const allBlocked = getBlockedNavDirections();
    const isGameLoading = (allBlocked['Up'] && allBlocked['Down'] && allBlocked['Left'] && allBlocked['Right']) || (getDexyText().indexOf('Searching...') !== -1);

    // Fast path: if the nav arrow on DelugeRPG is ALREADY disabled (and the game is not just loading), report obstacle immediately
    if (isNavButtonBlocked(dir) && !isGameLoading) {
        ipcRenderer.sendToHost('move-result', {
            direction: dir,
            blocked: true,
            navBlocked: true,
            allBlocked: allBlocked
        });
        return;
    }

    const initialPos = getPlayerPosition();
    const initialDexy = getDexyText();
    const initialBlockedSnapshot = JSON.stringify(allBlocked);
    activeStep = {
        direction: dir,
        initialPos: initialPos,
        initialText: initialDexy,
        initialNavBlocked: !!allBlocked[dir],
        initialBlockedSnapshot: initialBlockedSnapshot,
        sawSearching: false,
        resolved: false
    };

    // Preload collision evaluation timer (850ms)
    collisionCheckTimer = setTimeout(() => {
        if (activeStep && !activeStep.resolved) {
            const curPos = getPlayerPosition();
            const curDexy = getDexyText();
            const posMoved = !!(initialPos && curPos && (initialPos.x !== curPos.x || initialPos.y !== curPos.y));
            const isLoadingNow = curDexy && curDexy.indexOf('Searching...') !== -1;
            if (isLoadingNow) {
                activeStep.sawSearching = true;
                return;
            }
            const navBlockedNow = isNavButtonBlocked(dir) && (activeStep.initialNavBlocked !== false);
            const moveSucceeded = posMoved || activeStep.sawSearching || (curDexy && curDexy !== activeStep.initialText);

            // Always scan for targets before reporting move-result so targets are never stepped over
            scanForTargets();
            if (!isHuntingActive || lastFoundTarget) {
                activeStep.resolved = true;
                return;
            }

            if (moveSucceeded) {
                activeStep.resolved = true;
                unconfirmedBlockedCount = 0;
                lastUnconfirmedDir = null;
                ipcRenderer.sendToHost('move-result', {
                    direction: dir,
                    success: true,
                    allBlocked: getBlockedNavDirections()
                });
            } else {
                // Preload collision evaluation: check on-screen nav arrow
                activeStep.resolved = true;
                if (navBlockedNow) {
                    ipcRenderer.sendToHost('move-result', {
                        direction: dir,
                        blocked: true,
                        navBlocked: true,
                        allBlocked: getBlockedNavDirections()
                    });
                } else {
                    ipcRenderer.sendToHost('move-result', {
                        direction: dir,
                        success: true,
                        allBlocked: getBlockedNavDirections()
                    });
                }
            }
        }
    }, 850);
});

let lastTrustedPointerOnCatchBtnTs = 0;

function isMapCatchElement(el) {
    if (!el || !el.closest) return false;
    const tag = (el.tagName || '').toUpperCase();
    if (tag !== 'BUTTON' && tag !== 'INPUT' && tag !== 'A' && tag !== 'SPAN' && tag !== 'I') return false;
    if (isCatchHoneypotTrap(el)) return false;
    const match = el.closest(
        '#catchmon, .btn-catch_action, input[name^="catch_"], ' +
        'input[type="submit"]#catch, input#catch, button#catch, a#catch, ' +
        'input[name*="catch" i], button[name*="catch" i], ' +
        'input[type="submit"][value*="Catch" i], button[value*="Catch" i], ' +
        'form[action*="catch"] input[type="submit"], form[action*="catch"] button, ' +
        'form[action*="catch"] a, a[href*="/catch"]'
    );
    if (!match) return false;
    return !isCatchHoneypotTrap(match);
}

function blurCatchButtonsOnMap() {
    // Retained as safe no-op to prevent interrupting user clicks
}

let lastUserNavFocusEl = null;
window.addEventListener('focusin', (e) => {
    try {
        if (e.target && e.target.closest && e.target.closest('#del_header, #navwrap, #navid, #navinf')) {
            lastUserNavFocusEl = e.target;
        }
    } catch (_) {}
}, true);

window.addEventListener('pointerdown', (e) => {
    const path = (window.location.pathname || '').toLowerCase();
    if (path.indexOf('/map') === -1) return;
    if (e.isTrusted) {
        lastTrustedPointerOnCatchBtnTs = Date.now();
    }
}, true);

window.addEventListener('mousedown', (e) => {
    const path = (window.location.pathname || '').toLowerCase();
    if (path.indexOf('/map') === -1) return;
    if (e.isTrusted) {
        lastTrustedPointerOnCatchBtnTs = Date.now();
    }
}, true);

window.addEventListener('click', (e) => {
    try {
        const path = (window.location.pathname || '').toLowerCase();
        if (path.indexOf('/map') === -1) return;
        if (!isMapCatchElement(e.target)) return;

        let isAuthorizedAutoCatch = false;
        try {
            isAuthorizedAutoCatch = !!((_internalAuthorizedClickFlag || __delugeAutoCatchAuthorizedClick) && sessionStorage.getItem('deluge_autocatch_active') === 'true');
        } catch (_) {}
        const isTrustedMouseClick = !!e.isTrusted || (Date.now() - lastTrustedPointerOnCatchBtnTs < 3000);

        if (!isAuthorizedAutoCatch && !isTrustedMouseClick) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            console.log('[PokePreload] Blocked unauthorized non-mouse trigger on Try to Catch It');
        }
    } catch (_) {}
}, true);

window.addEventListener('submit', (e) => {
    try {
        const path = (window.location.pathname || '').toLowerCase();
        if (path.indexOf('/map') === -1) return;
        const form = e.target;
        const action = (form && form.getAttribute ? (form.getAttribute('action') || form.action || '') : '').toLowerCase();
        if (action.indexOf('catch') === -1) return;
        if (action.indexOf('catch/undefined') !== -1 || action.indexOf('undefined') !== -1) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            console.warn('[PokePreload] Blocked honeypot submit to /catch/undefined/');
            return;
        }

        let isAuthorizedAutoCatch = false;
        try {
            isAuthorizedAutoCatch = !!((_internalAuthorizedClickFlag || __delugeAutoCatchAuthorizedClick) && sessionStorage.getItem('deluge_autocatch_active') === 'true');
        } catch (_) {}
        const isTrustedMouseSubmit = !!e.isTrusted || (Date.now() - lastTrustedPointerOnCatchBtnTs < 3000);

        if (!isAuthorizedAutoCatch && !isTrustedMouseSubmit) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            console.log('[PokePreload] Blocked unauthorized form submit to /catch');
        }
    } catch (_) {}
}, true);

// Battle Navigation Shield: Block all stray links (header, logo, ads, menu) from aborting active catch battles & gym battles
window.addEventListener('click', (e) => {
    try {
        const path = (window.location.pathname || '').toLowerCase();
        const isBattlePath = path.indexOf('/catch') !== -1 || path.indexOf('/battle') !== -1;
        if (!isBattlePath) return;

        let isCatchActive = false;
        try { isCatchActive = sessionStorage.getItem('deluge_autocatch_active') === 'true'; } catch (_) {}

        const hasActiveBattleDOM = !!(
            document.getElementById('battle') ||
            document.getElementById('wildbattle') ||
            document.getElementById('battleform') ||
            document.getElementById('teamleft') ||
            document.getElementById('opponent') ||
            document.querySelector('form[action*="battle"]') ||
            document.querySelector('form[action*="catch"]')
        );

        if (!isCatchActive && !hasActiveBattleDOM) return;

        const link = e.target && e.target.closest ? e.target.closest('a') : null;
        if (!link) return;

        // Never block links genuinely inside the battle form unless they point to root/home/login
        const inBattleForm = !!(link.closest && (link.closest('#battle') || link.closest('#wildbattle') || link.closest('#battleform') || link.closest('form[action*="battle"]') || link.closest('form[action*="catch"]')));
        const linkHref = (link.getAttribute('href') || link.href || '').toLowerCase();
        const linkText = ((link.textContent || '') + ' ' + (link.value || '')).trim().toLowerCase();

        if (inBattleForm) {
            const isHomeOrRoot = linkHref === '/' || linkHref === '' || linkHref.indexOf('/home') !== -1 || linkHref.indexOf('/login') !== -1;
            if (!isHomeOrRoot) return;
        }

        let ballThrown = false;
        try { ballThrown = sessionStorage.getItem('deluge_autocatch_thrown') === 'true'; } catch (_) {}

        const isReturnToMap = linkText.indexOf('return to map') !== -1 || (ballThrown && (linkHref.indexOf('/map') !== -1 || linkHref === '/map'));

        if (!isReturnToMap) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            console.warn('[PokePreload] Shielded active battle from stray link click:', linkHref || linkText || link.tagName);
            return false;
        }
    } catch (_) {}
}, true);

// Link Target Normalization: Ensure all in-game links navigate smoothly within the webview
window.addEventListener('click', (e) => {
    try {
        const link = e.target && e.target.closest ? e.target.closest('a') : null;
        if (!link) return;
        const wasBlank = link.target === '_blank' || link.getAttribute('target') === '_blank';
        if (wasBlank) {
            link.target = '_self';
            try { link.removeAttribute('target'); } catch (_) {}
        }
        const href = (link.getAttribute('href') || link.href || '').trim();
        const txt = (link.textContent || '').trim().toLowerCase();
        if (wasBlank && (txt.includes('gmax challenge') || href.includes('/challenge/gmax') || href.includes('/challenge'))) {
            const targetUrl = link.href || (href.startsWith('http') ? href : `https://www.delugerpg.com${href.startsWith('/') ? '' : '/'}${href}`);
            if (targetUrl) {
                setTimeout(() => {
                    if (window.location.href !== targetUrl) {
                        window.location.href = targetUrl;
                    }
                }, 350);
            }
        }
    } catch (_) {}
}, true);

// Passive Real-time User Interaction Telemetry (Non-blocking, bubbling phase)
window.addEventListener('click', (e) => {
    try {
        const t = e.target;
        if (!t) return;
        const clickable = (t.closest && t.closest('button, input, select, a, #dr-n, #dr-s, #dr-w, #dr-e, #dr-nw, #dr-ne, #dr-sw, #dr-se, [onclick], [role="button"], .btn-catch_action, #catchmon'));
        if (!clickable) return;
        const tag = (clickable.tagName || '').toLowerCase();
        const id = clickable.id ? '#' + clickable.id : '';
        const name = clickable.name ? `[name="${clickable.name}"]` : '';
        const val = clickable.value ? `[val="${clickable.value}"]` : '';
        const txt = (clickable.textContent || '').trim().slice(0, 30).replace(/\s+/g, ' ');
        const desc = `${tag}${id}${name}${val}${txt ? ' "' + txt + '"' : ''}`;
        
        ipcRenderer.sendToHost('user-click-tracked', {
            tag: tag,
            id: clickable.id || '',
            desc: desc,
            isTrusted: Boolean(e.isTrusted),
            path: window.location.pathname || '/'
        });
    } catch (_) {}
}, { capture: false, passive: true });

// Guest Context Spacebar Toggle & F8 Snapshot Handlers
window.addEventListener('keydown', (e) => {
    if (e.key === 'F8') {
        e.preventDefault();
        captureCurrentDom('manual-F8');
        return;
    }
    if (e.code === 'Space' || e.key === ' ' || e.key === 'F2') {
        const activeEl = document.activeElement;
        if (!isGuestInputField(activeEl)) {
            if (activeEl && activeEl !== document.body) {
                try { activeEl.blur(); } catch (_) {}
            }
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            if (!e.repeat) {
                ipcRenderer.sendToHost('toggle-hunting-hotkey');
            }
        }
    }
}, true);

window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.key === ' ' || e.key === 'F2') {
        const activeEl = document.activeElement;
        if (!isGuestInputField(activeEl)) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
        }
    }
}, true);

window.addEventListener('keypress', (e) => {
    if (e.code === 'Space' || e.key === ' ' || e.key === 'F2') {
        const activeEl = document.activeElement;
        if (!isGuestInputField(activeEl)) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
        }
    }
}, true);

// --- UNIVERSAL DOM CAPTURER / RECORDER ---
let lastCapturedUrl = '';
let lastCapturedHtmlLength = 0;
let domCaptureDebounceTimer = null;

function captureCurrentDom(triggerReason) {
    try {
        if (triggerReason !== 'manual-F8') return;
        if (!document || !document.documentElement) return;
        const currentUrl = window.location.href || '';
        const currentPath = (window.location.pathname || '').toLowerCase();
        const currentSearch = window.location.search || '';
        const html = document.documentElement.outerHTML || '';

        if (!html || html.length < 50) return;

        lastCapturedUrl = currentUrl;
        lastCapturedHtmlLength = html.length;

        ipcRenderer.sendToHost('capture-dom-dump', {
            url: currentUrl,
            pathname: window.location.pathname || '/',
            search: currentSearch,
            title: document.title || '',
            html: html,
            reason: triggerReason || 'manual-F8',
            timestamp: Date.now()
        });
    } catch (err) {
        console.error('[PokePreload] Capture error:', err);
    }
}

function scheduleDomCapture(reason, delayMs) {
    const delay = (typeof delayMs === 'number') ? delayMs : 1200;
    if (domCaptureDebounceTimer) {
        clearTimeout(domCaptureDebounceTimer);
    }
    domCaptureDebounceTimer = setTimeout(() => {
        captureCurrentDom(reason);
    }, delay);
}

// Hook SPA navigation (pushState, replaceState)
try {
    const _origPushState = history.pushState;
    history.pushState = function() {
        const ret = _origPushState.apply(this, arguments);
        scheduleDomCapture('pushState', 1200);
        return ret;
    };
    const _origReplaceState = history.replaceState;
    history.replaceState = function() {
        const ret = _origReplaceState.apply(this, arguments);
        scheduleDomCapture('replaceState', 1200);
        return ret;
    };
} catch (_) {}

let _observedMapEl = null;
let _observedDexyEl = null;
let _observedShowpokeEl = null;

function ensureMapObserversAttached() {
    try {
        const mapEl = document.getElementById('map');
        if (mapEl && mapEl !== _observedMapEl) {
            _observedMapEl = mapEl;
            observer.observe(mapEl, { childList: true, subtree: true, attributes: true });
        }
        const dexyEl = document.getElementById('dexy') || document.querySelector('.dexy');
        if (dexyEl && dexyEl !== _observedDexyEl) {
            _observedDexyEl = dexyEl;
            observer.observe(dexyEl, { childList: true, subtree: true, characterData: true });
        }
        const showpokeEl = document.getElementById('showpoke') || document.querySelector('.showpoke');
        if (showpokeEl && showpokeEl !== _observedShowpokeEl) {
            _observedShowpokeEl = showpokeEl;
            observer.observe(showpokeEl, { childList: true, subtree: true, characterData: true });
        }
    } catch (_) {}
}

// Initialization
window.addEventListener('DOMContentLoaded', () => {
    console.log('[PokePreload] DOMContentLoaded on ' + window.location.pathname);
    applyCosmeticAdHiding();
    checkAndSyncMapPresence();
    const path = (window.location.pathname || '').toLowerCase();
    if (path.indexOf('/login') !== -1) {
        const creds = config && config.dummyAccount;
        if (creds && creds.username && creds.password) {
            performLoginAutoFill(creds);
        }
    }
    if (path.indexOf('/gmax/confirm') !== -1) {
        const challengeLinks = document.querySelectorAll('a[href*="/challenge"], .alert a, .notify_done a, .notify a');
        for (let i = 0; i < challengeLinks.length; i++) {
            const clk = challengeLinks[i];
            if (clk.target === '_blank') clk.target = '_self';
            clk.style.setProperty('pointer-events', 'auto', 'important');
            clk.style.setProperty('cursor', 'pointer', 'important');
        }
    }
    ensureMapObserversAttached();
    scanForTargets();
    setTimeout(() => {
        if (typeof processGmaxChallengeEntryStep === 'function') {
            processGmaxChallengeEntryStep();
        }
    }, 180);
});

window.addEventListener('load', () => {
    checkAndSyncMapPresence(true);
    syncEvolveCardState(true);
    scheduleDomCapture('page-load', 1500);
});

ipcRenderer.on('request-map-presence', () => {
    checkAndSyncMapPresence(true);
});

// High-frequency polling (300ms) for instant responsiveness
setInterval(() => {
    checkAndSyncMapPresence();
    const curPath = (window.location.pathname || '').toLowerCase();
    if (curPath.indexOf('/map') !== -1) {
        ensureMapObserversAttached();
        flushPendingUserNavClick();
        syncNavStatusToHost();
        scanForTargets();
    }
}, 300);

window.addEventListener('popstate', () => {
    checkAndSyncMapPresence();
    scheduleDomCapture('popstate', 1200);
});
window.addEventListener('hashchange', () => {
    checkAndSyncMapPresence();
    scheduleDomCapture('hashchange', 1200);
});

function isGuestInputField(el) {
    if (!el) return false;
    const tag = (el.tagName || '').toUpperCase();
    if (tag === 'TEXTAREA' || !!el.isContentEditable) return true;
    if (tag === 'INPUT') {
        const type = (el.type || 'text').toLowerCase();
        const nonTextTypes = ['checkbox', 'radio', 'button', 'submit', 'reset', 'hidden', 'image', 'range', 'color'];
        return !nonTextTypes.includes(type);
    }
    return false;
}

// Forward guest input focus states to host to ensure physical keyboard focus and prevent roaming interference
let _lastGuestInputFocused = false;
function notifyGuestInputFocus(focused) {
    if (_lastGuestInputFocused !== focused) {
        _lastGuestInputFocused = focused;
        ipcRenderer.sendToHost('guest-input-focused', focused);
    }
}

window.addEventListener('focusin', (e) => {
    if (isGuestInputField(e.target)) {
        notifyGuestInputFocus(true);
    }
}, true);

window.addEventListener('pointerdown', (e) => {
    if (isGuestInputField(e.target)) {
        notifyGuestInputFocus(true);
    } else {
        notifyGuestInputFocus(false);
    }
}, true);

window.addEventListener('focusout', (e) => {
    if (isGuestInputField(e.target)) {
        notifyGuestInputFocus(false);
    }
}, true);

window.addEventListener('pagehide', () => {
    notifyGuestInputFocus(false);
}, true);

window.addEventListener('beforeunload', () => {
    notifyGuestInputFocus(false);
}, true);

// Notify host that preload is active and ready (and clear any stale input focus lock from previous page)
console.log('[PokePreload] Initialized successfully in guest context');
ipcRenderer.sendToHost('guest-input-focused', false);
ipcRenderer.sendToHost('preload-ready');

// Robust Auto-fill login helper
function performLoginAutoFill(credentials) {
    if (!credentials || !credentials.username || !credentials.password) return false;

    // Search for password field
    const passInput = document.querySelector('input[type="password"], input[name*="password"], input[id*="password"], input[autocomplete="current-password"]');
    if (!passInput) return false;

    // Search for username / login field
    let userInput = null;
    const form = passInput.form || passInput.closest('form');
    if (form) {
        userInput = form.querySelector('input[name*="user"], input[id*="user"], input[name*="login"], input[id*="login"], input[type="text"], input[type="email"]');
    }
    if (!userInput) {
        userInput = document.querySelector('input[name*="username"], input[id*="username"], input[name*="user"], input[id*="user"], input[autocomplete="username"], input[name="login"]');
    }

    if (userInput && passInput) {
        function setNativeValue(el, val) {
            try {
                el.focus();
                const proto = window.HTMLInputElement.prototype;
                const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
                if (setter) {
                    setter.call(el, val);
                } else {
                    el.value = val;
                }
                el.dispatchEvent(new Event('input', { bubbles: true }));
                el.dispatchEvent(new Event('change', { bubbles: true }));
            } catch (_) {
                el.value = val;
            }
        }

        setNativeValue(userInput, credentials.username);
        setNativeValue(passInput, credentials.password);
        console.log('[PokePreload] Login credentials auto-filled successfully');
        return true;
    }
    return false;
}

ipcRenderer.on('fill-login', (event, credentials) => {
    performLoginAutoFill(credentials);
});

// --- ZOOM SHORTCUT FORWARDERS (Guest Context) ---
window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey) {
        if (e.key === '=' || e.key === '+' || e.code === 'NumpadAdd' || e.code === 'Equal') {
            e.preventDefault();
            ipcRenderer.sendToHost('zoom-in');
        } else if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract' || e.code === 'Minus') {
            e.preventDefault();
            ipcRenderer.sendToHost('zoom-out');
        } else if (e.key === '0' || e.code === 'Numpad0' || e.code === 'Digit0') {
            e.preventDefault();
            ipcRenderer.sendToHost('zoom-reset');
        }
    }
}, { capture: true, passive: false });

window.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        if (e.deltaY < 0) {
            ipcRenderer.sendToHost('zoom-in');
        } else if (e.deltaY > 0) {
            ipcRenderer.sendToHost('zoom-out');
        }
    }
}, { capture: true, passive: false });

ipcRenderer.on('guest-zoom-update', (event, factor) => {
    try {
        const { webFrame } = require('electron');
        if (webFrame && typeof webFrame.setZoomFactor === 'function' && typeof factor === 'number') {
            webFrame.setZoomFactor(factor);
        }
    } catch (_) {}
});

// --- LIVE BALL INVENTORY & AUTO-CATCH METRICS ---
let lastScrapedMasterBall = null;
let lastScrapedBallSummary = '';
let lastRemoteShopSyncAt = 0;
let isRemoteShopSyncInFlight = false;
let remoteShopSyncPromise = null;
let lastValidRemoteShopInv = null;

function extractLoggedInUsername(rootDoc) {
    const doc = rootDoc || document;
    try {
        const selectors = [
            '#header .username',
            '.username',
            '#userbox a[href*="/profile"]',
            '#header a[href*="/profile"]',
            'a[href*="/profile/user/"]'
        ];
        for (let i = 0; i < selectors.length; i++) {
            const el = doc.querySelector ? doc.querySelector(selectors[i]) : null;
            if (el) {
                const txt = (el.textContent || el.innerText || '').trim();
                if (txt && txt.length >= 2 && txt.length <= 32 && !/^(profile|view profile|my profile|login|logout|register)$/i.test(txt)) {
                    return txt;
                }
            }
        }
        const headerEl = (doc.getElementById && (doc.getElementById('header') || doc.getElementById('userbox') || doc.getElementById('top'))) || null;
        if (headerEl) {
            const hText = (headerEl.innerText || headerEl.textContent || '');
            const m = hText.match(/(?:Welcome,?\s*|Logged in as\s*|User:\s*)([A-Za-z0-9_-]{2,28})/i);
            if (m && m[1]) return m[1].trim();
        }
    } catch (_) {}
    return '';
}

function scrapeBallInventory(rootDoc) {
    const doc = rootDoc || document;
    const inventory = {
        masterBall: null,
        ultraBall: null,
        greatBall: null,
        pokeBall: null,
        rawSummary: '',
        username: extractLoggedInUsername(doc)
    };

    function parseBallCountFromText(text, ballRegex) {
        if (!text || !ballRegex.test(text)) return null;
        const mParen = text.match(new RegExp(ballRegex.source + '(?:(?!master\\s*ball|ultra\\s*ball|great\\s*ball|poke\\s*ball)[\\s\\S]){0,180}?\\((\\d+)\\)', 'i'));
        if (mParen) return parseInt(mParen[1], 10);
        const mColon = text.match(new RegExp(ballRegex.source + '[^\\d\\n%()]*[:x\\s]+(\\d+)(?!\\s*%|\\s*accuracy|\\s*,\\d)', 'i'));
        if (mColon) return parseInt(mColon[1], 10);
        return null;
    }

    // 1. Check battle screen ball radio buttons, labels, and PokeMart / shop item rows
    const candidates = doc.querySelectorAll
        ? Array.from(doc.querySelectorAll('input[type="radio"], input[type="submit"], button, label, tr, .itemrow, .shopitem, .item, li'))
        : [];
    for (let i = 0; i < candidates.length; i++) {
        const el = candidates[i];
        let text = (el.textContent || el.innerText || el.value || '').trim();
        if (!text && el.id && doc.querySelector) {
            const lbl = doc.querySelector('label[for="' + el.id + '"]');
            if (lbl) text = lbl.textContent || '';
        }
        if (!text || text.length > 400) continue;

        if (inventory.masterBall === null && /master\s*ball/i.test(text)) {
            const c = parseBallCountFromText(text, /master\s*ball/i);
            if (c !== null) inventory.masterBall = c;
        }
        if (inventory.ultraBall === null && /ultra\s*ball/i.test(text)) {
            const c = parseBallCountFromText(text, /ultra\s*ball/i);
            if (c !== null) inventory.ultraBall = c;
        }
        if (inventory.greatBall === null && /great\s*ball/i.test(text)) {
            const c = parseBallCountFromText(text, /great\s*ball/i);
            if (c !== null) inventory.greatBall = c;
        }
        if (inventory.pokeBall === null && /poke\s*balls?/i.test(text) && !/master|ultra|great/i.test(text)) {
            const c = parseBallCountFromText(text, /poke\s*balls?/i);
            if (c !== null) inventory.pokeBall = c;
        }
    }

    // 2. Check map/bag user container or full document text fallback
    const container = (doc.getElementById && (doc.getElementById('userpokeballs') || doc.getElementById('inventory'))) ||
                      (doc.querySelector && (doc.querySelector('.userpokeballs') || doc.querySelector('.bag'))) ||
                      null;
    const containerText = container
        ? (container.innerText || container.textContent || '')
        : (doc.body ? (doc.body.innerText || doc.body.textContent || '') : '');

    if (containerText) {
        if (inventory.masterBall === null) {
            const c = parseBallCountFromText(containerText, /master\s*ball/i);
            if (c !== null) inventory.masterBall = c;
        }
        if (inventory.ultraBall === null) {
            const c = parseBallCountFromText(containerText, /ultra\s*ball/i);
            if (c !== null) inventory.ultraBall = c;
        }
        if (inventory.greatBall === null) {
            const c = parseBallCountFromText(containerText, /great\s*ball/i);
            if (c !== null) inventory.greatBall = c;
        }
        if (inventory.pokeBall === null) {
            const c = parseBallCountFromText(containerText, /(?:^|\W)poke\s*balls?/i);
            if (c !== null) inventory.pokeBall = c;
        }
    }

    const parts = [];
    if (inventory.pokeBall !== null) parts.push('Poke: ' + inventory.pokeBall);
    if (inventory.greatBall !== null) parts.push('Great: ' + inventory.greatBall);
    if (inventory.ultraBall !== null) parts.push('Ultra: ' + inventory.ultraBall);
    if (inventory.masterBall !== null) parts.push('Master: ' + inventory.masterBall);
    inventory.rawSummary = parts.join(' | ');

    return inventory;
}

async function fetchBallInventoryFromShop(forceManual = false) {
    if (isRemoteShopSyncInFlight && remoteShopSyncPromise) {
        return remoteShopSyncPromise;
    }
    const now = Date.now();
    if (!forceManual && (now - lastRemoteShopSyncAt < 3500)) {
        return lastValidRemoteShopInv;
    }
    const path = (window.location.pathname || '').toLowerCase();
    if (path.indexOf('/login') !== -1 || path.indexOf('/unlock') !== -1) return null;

    isRemoteShopSyncInFlight = true;
    lastRemoteShopSyncAt = now;
    remoteShopSyncPromise = (async () => {
        try {
            const res = await fetch('/shop', { credentials: 'include' });
            if (!res || !res.ok) return lastValidRemoteShopInv;
            const html = await res.text();
            if (!html || html.length < 100) return lastValidRemoteShopInv;
            const parser = new DOMParser();
            const shopDoc = parser.parseFromString(html, 'text/html');
            const shopInv = scrapeBallInventory(shopDoc);
            if (!shopInv.username) {
                shopInv.username = extractLoggedInUsername(document);
            }
            if (shopInv.masterBall !== null || shopInv.ultraBall !== null || shopInv.greatBall !== null || shopInv.pokeBall !== null) {
                lastValidRemoteShopInv = shopInv;
            }
            return shopInv;
        } catch (_) {
            return lastValidRemoteShopInv;
        } finally {
            isRemoteShopSyncInFlight = false;
            remoteShopSyncPromise = null;
        }
    })();
    return remoteShopSyncPromise;
}

async function checkAndSyncBallInventory(force = false, isManual = false) {
    try {
        let inv = scrapeBallInventory(document);
        let hasData = inv.masterBall !== null || inv.ultraBall !== null || inv.greatBall !== null || inv.pokeBall !== null;

        if (force && inv.masterBall === null) {
            const remoteInv = await fetchBallInventoryFromShop(isManual);
            if (remoteInv && (remoteInv.masterBall !== null || remoteInv.ultraBall !== null || remoteInv.greatBall !== null || remoteInv.pokeBall !== null)) {
                inv = remoteInv;
                hasData = true;
            }
        }

        if (hasData || isManual) {
            const summarySig = `${inv.username || ''}:${inv.pokeBall}:${inv.greatBall}:${inv.ultraBall}:${inv.masterBall}`;
            if (isManual || force || inv.masterBall !== lastScrapedMasterBall || summarySig !== lastScrapedBallSummary) {
                if (inv.masterBall !== null) {
                    lastScrapedMasterBall = inv.masterBall;
                }
                if (hasData) {
                    lastScrapedBallSummary = summarySig;
                }
                ipcRenderer.sendToHost('ball-inventory-update', Object.assign({}, inv, { manualSync: !!isManual }));
            }
        }
    } catch (_) {}
}

// --- AUTO-CATCH (MASTER BALL) LIFECYCLE ENGINE ---
let autoCatchStepInProgress = false;

function extractWildPokemonFromCatchPage() {
    try {
        const path = window.location.pathname || '';
        const urlMatch = path.match(/\/catch\/([^\/]+)/i);
        if (urlMatch && urlMatch[1]) {
            const decoded = decodeURIComponent(urlMatch[1]).replace(/\+/g, ' ').trim();
            if (decoded && decoded.toLowerCase() !== 'catch') {
                return decoded;
            }
        }
        const oppEl = document.getElementById('opponent') || document.querySelector('.opponent');
        if (oppEl) {
            return (oppEl.textContent || '').trim();
        }
    } catch (_) {}
    return '';
}

function runAutoCatchLifecycle() {
    let isCatchActive = false;
    try {
        isCatchActive = sessionStorage.getItem('deluge_autocatch_active') === 'true';
    } catch (_) {}

    // Uniqueness Safety Gate: If target or on-screen encounter is owned / Mega-owned, abort auto-catch!
    if (window.location.pathname.includes('/catch/')) {
        const catchTargetName = extractWildPokemonFromCatchPage();
        const ownCatchCheck = catchTargetName ? evaluateOwnershipAndMegaEquivalence(catchTargetName) : null;
        const isDupeOnCatch = checkEncounterIsDuplicate(null, false, undefined, catchTargetName);
        if (isDupeOnCatch) {
            const gmaxCatchOverride = (typeof shouldOverrideDuplicateForMissingGmax === 'function')
                ? shouldOverrideDuplicateForMissingGmax(catchTargetName)
                : null;
            if (!(gmaxCatchOverride && gmaxCatchOverride.shouldOverride)) {
                clearAutoCatchSession('Uniqueness protection: ' + (ownCatchCheck && ownCatchCheck.alertMessage ? ownCatchCheck.alertMessage : 'duplicate owned'));
                if (ownCatchCheck) renderUniquenessAlertBanner(ownCatchCheck);
                if (ownCatchCheck) ipcRenderer.sendToHost('duplicate-owned-alert', ownCatchCheck);
                return;
            }
            console.log('[PokePreload] G-MAX MISSING OVERRIDE on /catch/: ' + catchTargetName + ' (' + gmaxCatchOverride.reason + ')');
        }
    }

    if (!isCatchActive) return;

    // Strict safety constraint: Hide Ads must be active
    if (config.hideAdsCosmetically === false) {
        try { sessionStorage.removeItem('deluge_autocatch_active'); } catch (_) {}
        return;
    }

    if (autoCatchStepInProgress) return;

    // A. Check for Screen 4: Post-Catch Outcome ("Return to Map")
    let ballWasThrown = false;
    try {
        ballWasThrown = sessionStorage.getItem('deluge_autocatch_thrown') === 'true';
    } catch (_) {}

    const allLinksAndButtons = Array.from(document.querySelectorAll('a, input[type="submit"], input[type="button"], button'));
    const returnBtn = allLinksAndButtons.find(el => {
        if (!el || (el.offsetWidth === 0 && el.offsetHeight === 0)) return false;
        try {
            const st = window.getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden') return false;
        } catch (_) {}
        const text = ((el.textContent || '') + ' ' + (el.value || '')).trim().toLowerCase();
        return text === 'return to map' || text.indexOf('return to map') !== -1;
    });

    const bodyText = (document.body ? document.body.textContent || '' : '').toLowerCase();
    const isCatchConfirmed = bodyText.indexOf('was caught') !== -1 ||
                             bodyText.indexOf('was captured') !== -1 ||
                             bodyText.indexOf('sent to your box') !== -1 ||
                             bodyText.indexOf('you threw a') !== -1;

    if (returnBtn && (ballWasThrown || isCatchConfirmed)) {
        autoCatchStepInProgress = true;
        let targetName = 'Target Pokemon';
        let remainingStock = null;
        let caughtData = null;
        let usedBall = 'Master Ball';
        try {
            targetName = sessionStorage.getItem('deluge_autocatch_target') || 'Target Pokemon';
            const storedBall = sessionStorage.getItem('deluge_autocatch_ball');
            if (storedBall) usedBall = storedBall;
            const rawStock = sessionStorage.getItem('deluge_autocatch_stock');
            if (rawStock !== null) {
                const s = parseInt(rawStock, 10);
                if (!isNaN(s) && s > 0) remainingStock = s - 1;
            }
            const rawDetails = sessionStorage.getItem('deluge_autocatch_details');
            if (rawDetails) {
                try {
                    caughtData = JSON.parse(rawDetails);
                } catch (_) {}
            }
        } catch (_) {}

        if (!caughtData) {
            caughtData = {
                name: formatCleanPokemonName(targetName) || targetName,
                fullName: targetName,
                variant: 'Normal',
                level: '?',
                sprite: '',
                category: 'Wild Encounter',
                ball: 'Master Ball',
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
            };
        }
        if (remainingStock !== null) {
            lastScrapedMasterBall = remainingStock;
        }

        const returnDelay = getRandomCatchDelay(1000, 10000);
        ipcRenderer.sendToHost('autocatch-status', {
            step: 'returning-to-map',
            target: targetName,
            delay: returnDelay
        });

        if (pendingLifecycleTimeoutId) {
            clearTimeout(pendingLifecycleTimeoutId);
            pendingLifecycleTimeoutId = null;
        }

        pendingLifecycleTimeoutId = setTimeout(() => {
            pendingLifecycleTimeoutId = null;
            let active = false;
            try { active = sessionStorage.getItem('deluge_autocatch_active') === 'true'; } catch (_) {}
            if (!active) {
                autoCatchStepInProgress = false;
                return;
            }
            try {
                sessionStorage.removeItem('deluge_autocatch_active');
                sessionStorage.removeItem('deluge_autocatch_thrown');
                sessionStorage.removeItem('deluge_autocatch_target');
                sessionStorage.removeItem('deluge_autocatch_stock');
                sessionStorage.removeItem('deluge_autocatch_details');
            } catch (_) {}
            try {
                if (Array.isArray(ownedUserCollection)) {
                    const caughtEntry = {
                        id: 'catch_' + Date.now(),
                        name: caughtData.name || formatCleanPokemonName(targetName) || targetName,
                        variant: caughtData.variant || 'Normal',
                        level: parseInt(caughtData.level, 10) || 1
                    };
                    ownedUserCollection.push(caughtEntry);
                    updateUserCollectionIndex(ownedUserCollection);
                    sessionStorage.setItem('deluge_cached_collection', JSON.stringify(ownedUserCollection));
                }
            } catch (_) {}
            ipcRenderer.sendToHost('autocatch-status', {
                step: 'completed',
                target: formatCleanPokemonName(targetName) || targetName,
                stockRemaining: remainingStock,
                pokemon: caughtData
            });
            dispatchHumanClick(returnBtn, () => {
                autoCatchStepInProgress = false;
            });
        }, returnDelay);
        return;
    }

    // B. Check for Screen 2: Battle Preparation ("Start Battle")
    let startBattleBtn = null;
    const startBattleCandidates = Array.from(document.querySelectorAll('input[type="submit"][value*="Start Battle" i], input[value*="Start Battle" i], button[value*="Start Battle" i], input[type="submit"], input[type="button"], button, a.btn'));
    for (let i = 0; i < startBattleCandidates.length; i++) {
        const c = startBattleCandidates[i];
        if (!c || (c.offsetWidth === 0 && c.offsetHeight === 0) || isCatchHoneypotTrap(c)) continue;
        try {
            const st = window.getComputedStyle(c);
            if (st.display === 'none' || st.visibility === 'hidden') continue;
        } catch (_) {}
        const cTxt = ((c.value || '') + ' ' + (c.textContent || '')).trim().toLowerCase();
        if (cTxt.indexOf('start battle') !== -1) {
            startBattleBtn = c;
            break;
        }
    }

    if (startBattleBtn) {
        try {
            const st = window.getComputedStyle(startBattleBtn);
            if (st.display !== 'none' && st.visibility !== 'hidden') {
                autoCatchStepInProgress = true;
                const startDelay = getRandomCatchDelay(1000, 10000);
                ipcRenderer.sendToHost('autocatch-status', {
                    step: 'starting-battle',
                    delay: startDelay
                });
                if (pendingLifecycleTimeoutId) {
                    clearTimeout(pendingLifecycleTimeoutId);
                    pendingLifecycleTimeoutId = null;
                }
                pendingLifecycleTimeoutId = setTimeout(() => {
                    pendingLifecycleTimeoutId = null;
                    let active = false;
                    try { active = sessionStorage.getItem('deluge_autocatch_active') === 'true'; } catch (_) {}
                    if (!active) {
                        autoCatchStepInProgress = false;
                        return;
                    }
                    dispatchHumanClick(startBattleBtn, () => {
                        autoCatchStepInProgress = false;
                    });
                }, startDelay);
                return;
            }
        } catch (_) {}
    }

    // C. Check for Screen 3: Battle Screen (Master Ball Selection & Throw)
    function findVisibleThrowButton() {
        const battleScope = document.getElementById('battle') ||
                            document.getElementById('wildbattle') ||
                            document.getElementById('battleform') ||
                            document.querySelector('form[action*="wildbattle"]') ||
                            document.querySelector('form[action*="battle"]') ||
                            document.querySelector('form[action*="catch"]') ||
                            document;
        const candidateButtons = Array.from(battleScope.querySelectorAll('input[type="submit"], input[type="button"], button'));
        for (let b = 0; b < candidateButtons.length; b++) {
            const btn = candidateButtons[b];
            if (btn.offsetWidth === 0 && btn.offsetHeight === 0) continue;
            try {
                const st = window.getComputedStyle(btn);
                if (st.display === 'none' || st.visibility === 'hidden') continue;
            } catch (_) {}
            if (isCatchHoneypotTrap(btn)) continue;
            const btnText = ((btn.value || '') + ' ' + (btn.textContent || '')).trim().toLowerCase();
            if (btnText.indexOf('throw') !== -1 && (btnText.indexOf('ball') !== -1 || btnText.indexOf('master') !== -1)) {
                return btn;
            }
        }
        for (let b = 0; b < candidateButtons.length; b++) {
            const btn = candidateButtons[b];
            if (btn.offsetWidth === 0 && btn.offsetHeight === 0) continue;
            try {
                const st = window.getComputedStyle(btn);
                if (st.display === 'none' || st.visibility === 'hidden') continue;
            } catch (_) {}
            if (isCatchHoneypotTrap(btn)) continue;
            const btnText = ((btn.value || '') + ' ' + (btn.textContent || '')).trim().toLowerCase();
            if (btnText.indexOf('throw') !== -1) {
                return btn;
            }
        }
        for (let b = 0; b < candidateButtons.length; b++) {
            const btn = candidateButtons[b];
            if (btn.offsetWidth === 0 && btn.offsetHeight === 0) continue;
            try {
                const st = window.getComputedStyle(btn);
                if (st.display === 'none' || st.visibility === 'hidden') continue;
            } catch (_) {}
            if (isCatchHoneypotTrap(btn)) continue;
            const btnText = ((btn.value || '') + ' ' + (btn.textContent || '')).trim().toLowerCase();
            if (btnText.indexOf('catch') !== -1) {
                return btn;
            }
        }
        return null;
    }

    let throwBtn = findVisibleThrowButton();
    if (!throwBtn) {
        const submitButtons = Array.from(document.querySelectorAll('input[type="submit"], input[type="button"], button'));
        for (let b = 0; b < submitButtons.length; b++) {
            const btn = submitButtons[b];
            const btnText = ((btn.value || '') + ' ' + (btn.textContent || '')).trim().toLowerCase();
            if (btnText.indexOf('throw') !== -1 && (btnText.indexOf('ball') !== -1 || btnText.indexOf('master') !== -1)) {
                throwBtn = btn;
                break;
            }
        }
    }
    if (!throwBtn) {
        const submitButtons = Array.from(document.querySelectorAll('input[type="submit"], input[type="button"], button'));
        for (let b = 0; b < submitButtons.length; b++) {
            const btn = submitButtons[b];
            const btnText = ((btn.value || '') + ' ' + (btn.textContent || '')).trim().toLowerCase();
            if (btnText.indexOf('throw') !== -1) {
                throwBtn = btn;
                break;
            }
        }
    }

    const formScope = throwBtn ? (throwBtn.form || throwBtn.closest('form')) : null;
    const radioPool = formScope ? Array.from(formScope.querySelectorAll('input[type="radio"]')) : Array.from(document.querySelectorAll('input[type="radio"]'));

    if (throwBtn && radioPool.length > 0) {
        const catchMode = (config.autoCatchMode || 'master_only');

        function parseRadioInfo(r) {
            let desc = (r.value || '') + ' ' + (r.id || '') + ' ' + (r.name || '') + ' ';
            if (r.parentElement) desc += ' ' + r.parentElement.textContent;
            if (r.labels && r.labels.length) {
                for (let l = 0; l < r.labels.length; l++) desc += ' ' + r.labels[l].textContent;
            }
            if (r.id) {
                const forLabel = document.querySelector('label[for="' + r.id + '"]');
                if (forLabel) desc += ' ' + forLabel.textContent;
            }
            const dLower = desc.toLowerCase();
            let stock = null;
            const stockMatch = desc.match(/\((\d+)\)/);
            if (stockMatch) stock = parseInt(stockMatch[1], 10);
            const parent = r.parentElement;
            const isStruck = !!(parent && (parent.querySelector('strike, del, s') || (parent.style && parent.style.textDecoration && parent.style.textDecoration.indexOf('line-through') !== -1)));
            const isUnavailable = Boolean(r.disabled || dLower.indexOf('(0)') !== -1 || stock === 0 || isStruck);
            let canonicalName = 'Poke Ball';
            if (dLower.indexOf('master') !== -1) canonicalName = 'Master Ball';
            else if (dLower.indexOf('ultra') !== -1) canonicalName = 'Ultra Ball';
            else if (dLower.indexOf('great') !== -1) canonicalName = 'Great Ball';
            else if (dLower.indexOf('poke') !== -1) canonicalName = 'Poke Ball';

            return {
                radio: r,
                desc: desc,
                dLower: dLower,
                stock: stock,
                isUnavailable: isUnavailable,
                name: canonicalName
            };
        }

        const parsedPool = radioPool.map(parseRadioInfo);

        // Break-free retry loop handling (Option B only)
        if (catchMode === 'smart_routing' && bodyText.indexOf('broke free') !== -1 && !returnBtn) {
            let currentRetries = 0;
            try {
                currentRetries = parseInt(sessionStorage.getItem('deluge_autocatch_retries') || '0', 10);
            } catch (_) {}

            if (currentRetries >= 5) {
                autoCatchStepInProgress = true;
                clearAutoCatchSession('Max break-free retries (5) reached');
                ipcRenderer.sendToHost('autocatch-status', { step: 'max-retries-halt' });
                const haltDelay = getRandomCatchDelay(2000, 5000);
                setTimeout(() => {
                    const returnUrl = getPreferredReturnMapUrl();
                    window.location.href = returnUrl;
                    autoCatchStepInProgress = false;
                }, haltDelay);
                return;
            }

            sessionStorage.removeItem('deluge_autocatch_thrown');
            sessionStorage.setItem('deluge_autocatch_retries', String(currentRetries + 1));
            ipcRenderer.sendToHost('autocatch-status', {
                step: 'break-free-retry',
                retry: currentRetries + 1,
                maxRetries: 5
            });
        }

        let chosenItem = null;

        if (catchMode === 'master_only') {
            // OPTION A: STRICT MASTER BALL ONLY
            const masterItem = parsedPool.find(p => p.name === 'Master Ball');
            if (masterItem && !masterItem.isUnavailable) {
                chosenItem = masterItem;
            }
        } else {
            // OPTION B: SMART BALL ROUTING & FALLBACK
            let preferredBall = 'Ultra Ball';
            try {
                preferredBall = sessionStorage.getItem('deluge_autocatch_ball') || 'Ultra Ball';
            } catch (_) {}
            const fallbackPolicy = config.ballFallbackPolicy || 'downgrade';

            // 1. Try exact preferred ball
            const prefItem = parsedPool.find(p => p.name.toLowerCase() === preferredBall.toLowerCase() && !p.isUnavailable);
            if (prefItem) {
                chosenItem = prefItem;
            } else if (fallbackPolicy === 'downgrade') {
                // 2. Try downgrade fallback: Master Ball -> Ultra Ball -> Great Ball -> Poke Ball
                const priorityOrder = ['Master Ball', 'Ultra Ball', 'Great Ball', 'Poke Ball'];
                for (let po = 0; po < priorityOrder.length; po++) {
                    const fallbackName = priorityOrder[po];
                    const cand = parsedPool.find(p => p.name === fallbackName && !p.isUnavailable);
                    if (cand) {
                        chosenItem = cand;
                        break;
                    }
                }
            }
        }

        if (!chosenItem) {
            autoCatchStepInProgress = true;
            try {
                sessionStorage.removeItem('deluge_autocatch_active');
                sessionStorage.removeItem('deluge_autocatch_started_at');
                sessionStorage.setItem('deluge_autocatch_out_of_stock', 'true');
                sessionStorage.setItem('deluge_autocatch_out_of_stock_at', String(Date.now()));
            } catch (_) {}
            const outOfStockDelay = getRandomCatchDelay(5000, 15000);
            ipcRenderer.sendToHost('autocatch-status', {
                step: 'out-of-stock',
                delay: outOfStockDelay
            });
            console.warn('[AutoCatch] Chosen ball out of stock or unavailable! Redirecting directly to previous map in ' + outOfStockDelay + 'ms.');

            setTimeout(() => {
                const returnUrl = getPreferredReturnMapUrl();

                window.location.href = returnUrl;
                autoCatchStepInProgress = false;
            }, outOfStockDelay);
            return;
        }

        autoCatchStepInProgress = true;
        const targetRadio = chosenItem.radio;
        const targetBallName = chosenItem.name;
        const targetStock = chosenItem.stock;

        if (typeof targetStock === 'number') {
            try { sessionStorage.setItem('deluge_autocatch_stock', String(targetStock)); } catch (_) {}
            if (targetBallName === 'Master Ball') {
                lastScrapedMasterBall = targetStock;
                checkAndSyncBallInventory(false);
            }
        }
        try { sessionStorage.setItem('deluge_autocatch_ball', targetBallName); } catch (_) {}

        const stepSelectName = (targetBallName === 'Master Ball') ? 'selecting-master-ball' : 'selecting-ball';
        const stepThrowName = (targetBallName === 'Master Ball') ? 'throwing-master-ball' : 'throwing-ball';

        if (!targetRadio.checked) {
            const selectDelay = getRandomCatchDelay(1000, 10000);
            ipcRenderer.sendToHost('autocatch-status', {
                step: stepSelectName,
                ball: targetBallName,
                delay: selectDelay,
                stock: targetStock
            });

            if (pendingLifecycleTimeoutId) {
                clearTimeout(pendingLifecycleTimeoutId);
                pendingLifecycleTimeoutId = null;
            }

            pendingLifecycleTimeoutId = setTimeout(() => {
                pendingLifecycleTimeoutId = null;
                let active = false;
                try { active = sessionStorage.getItem('deluge_autocatch_active') === 'true'; } catch (_) {}
                if (!active) {
                    autoCatchStepInProgress = false;
                    return;
                }
                const targetEl = (targetRadio.id ? document.querySelector('label[for="' + targetRadio.id + '"]') : null) || targetRadio.closest('label') || targetRadio;
                dispatchHumanClick(targetEl, () => {
                    targetRadio.checked = true;
                    targetRadio.dispatchEvent(new Event('input', { bubbles: true }));
                    targetRadio.dispatchEvent(new Event('change', { bubbles: true }));

                    const throwDelay = getRandomCatchDelay(1000, 10000);
                    ipcRenderer.sendToHost('autocatch-status', {
                        step: stepThrowName,
                        ball: targetBallName,
                        delay: throwDelay,
                        stock: targetStock
                    });

                    if (pendingLifecycleTimeoutId) {
                        clearTimeout(pendingLifecycleTimeoutId);
                        pendingLifecycleTimeoutId = null;
                    }

                    pendingLifecycleTimeoutId = setTimeout(() => {
                        pendingLifecycleTimeoutId = null;
                        let innerActive = false;
                        try { innerActive = sessionStorage.getItem('deluge_autocatch_active') === 'true'; } catch (_) {}
                        if (!innerActive) {
                            autoCatchStepInProgress = false;
                            return;
                        }
                        const activeThrowBtn = findVisibleThrowButton() || document.querySelector('input[type="submit"][value*="Throw" i], button[value*="Throw" i], input[value*="Throw" i]') || throwBtn;
                        if (activeThrowBtn) {
                            try { sessionStorage.setItem('deluge_autocatch_thrown', 'true'); } catch (_) {}
                            try {
                                if (typeof activeThrowBtn.scrollIntoView === 'function') {
                                    activeThrowBtn.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'center' });
                                }
                            } catch (_) {}
                            simulateMouseMovement(targetEl, activeThrowBtn, () => {
                                dispatchHumanClick(activeThrowBtn, () => {
                                    autoCatchStepInProgress = false;
                                });
                            });
                        } else {
                            autoCatchStepInProgress = false;
                        }
                    }, throwDelay);
                });
            }, selectDelay);
            return;
        } else {
            const throwDelay = getRandomCatchDelay(1000, 10000);
            ipcRenderer.sendToHost('autocatch-status', {
                step: stepThrowName,
                ball: targetBallName,
                delay: throwDelay,
                stock: targetStock
            });

            if (pendingLifecycleTimeoutId) {
                clearTimeout(pendingLifecycleTimeoutId);
                pendingLifecycleTimeoutId = null;
            }

            pendingLifecycleTimeoutId = setTimeout(() => {
                pendingLifecycleTimeoutId = null;
                let active = false;
                try { active = sessionStorage.getItem('deluge_autocatch_active') === 'true'; } catch (_) {}
                if (!active) {
                    autoCatchStepInProgress = false;
                    return;
                }
                const activeThrowBtn = findVisibleThrowButton() || document.querySelector('input[type="submit"][value*="Throw" i], button[value*="Throw" i], input[value*="Throw" i]') || throwBtn;
                if (activeThrowBtn) {
                    try { sessionStorage.setItem('deluge_autocatch_thrown', 'true'); } catch (_) {}
                    try {
                        if (typeof activeThrowBtn.scrollIntoView === 'function') {
                            activeThrowBtn.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'center' });
                        }
                    } catch (_) {}
                    const targetEl = (targetRadio.id ? document.querySelector('label[for="' + targetRadio.id + '"]') : null) || targetRadio;
                    simulateMouseMovement(targetEl, activeThrowBtn, () => {
                        dispatchHumanClick(activeThrowBtn, () => {
                            autoCatchStepInProgress = false;
                        });
                    });
                } else {
                    autoCatchStepInProgress = false;
                }
            }, throwDelay);
            return;
        }
    }
}

function guardManualCatchButtonsOnCatchPage() {
    // Stealth zero-DOM-injection: ensure pristine DelugeRPG DOM with zero foreign elements or modal blocking
    removeUniquenessAlertBanner();
}

// Attach Auto-Catch and Ball Inventory listeners
setInterval(runAutoCatchLifecycle, 400);
setInterval(() => checkAndSyncBallInventory(false), 4000);
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        runAutoCatchLifecycle();
        checkAndSyncBallInventory(false);
    });
} else {
    runAutoCatchLifecycle();
    checkAndSyncBallInventory(false);
}
window.addEventListener('load', () => {
    runAutoCatchLifecycle();
    checkAndSyncBallInventory(false);
});

ipcRenderer.on('request-ball-inventory', (event, opts) => {
    const isManual = !!(opts && opts.manual);
    checkAndSyncBallInventory(true, isManual);
});

// --- GYM BATTLE TEAM BUILDER GUEST HANDLERS ---
function parsePokemonRowsFromHtml(html) {
    const pokemons = [];
    const rowPattern = /<div class="row[^"]*"[^>]*data-pkid="([^"]+)"[^>]*>([\s\S]*?)(?=(?:<div class="row[^"]*"[^>]*data-pkid="|<\/div>\s*<\/div>\s*<div id="pagesel"|<\/div>\s*<\/div>\s*<div class="pagination|<div class="pagenum))/g;
    let match;
    while ((match = rowPattern.exec(html)) !== null) {
        const id = match[1];
        const block = match[2];

        const nameMatch = block.match(/data-name="([^"]+)"/) || block.match(/<span class="nnfield[^"]*">([^<]+)<\/span>/);
        const name = nameMatch ? nameMatch[1].trim() : 'Unknown';

        const classMatch = block.match(/data-class="([^"]*)"/);
        let variant = classMatch ? classMatch[1].trim() : '';
        if (!variant) {
            const imgMatch = block.match(/src="[^"]*\/([a-z]+)\/[^"]+\.png"/i);
            if (imgMatch && imgMatch[1]) {
                variant = imgMatch[1].charAt(0).toUpperCase() + imgMatch[1].slice(1).toLowerCase();
            }
        }
        if (!variant || variant.toLowerCase() === 'normal') variant = 'Normal';

        const levelMatch = block.match(/<b>Level:<\/b>\s*(\d+)/i);
        const level = levelMatch ? parseInt(levelMatch[1], 10) : 1;

        const expMatch = block.match(/<b>Exp:<\/b>\s*([0-9,]+)/i);
        const exp = expMatch ? expMatch[1].trim() : '0';

        const types = [];
        const typePattern = /<i class="tbtn tbtn-([a-z]+)" title="([^"]+)"/ig;
        let tMatch;
        while ((tMatch = typePattern.exec(block)) !== null) {
            types.push(tMatch[2].trim());
        }

        const moves = [];
        const attkSectionMatch = block.match(/<div class="attk"[^>]*>([\s\S]*?)<\/div>\s*<div class="opts"/i) || block.match(/<div class="attk"[^>]*>([\s\S]*?)<\/div>/i);
        if (attkSectionMatch) {
            const moveDivPattern = /<div class="hoverclr-([a-z]+)">([^<]+)<\/div>/g;
            let mMatch;
            while ((mMatch = moveDivPattern.exec(attkSectionMatch[1])) !== null) {
                const mType = mMatch[1].charAt(0).toUpperCase() + mMatch[1].slice(1).toLowerCase();
                moves.push({
                    name: mMatch[2].trim(),
                    type: mType
                });
            }
        }

        const inTeam = block.includes('In Team') || block.includes('/team/replace');
        const spriteMatch = block.match(/<img[^>]+src="([^"]+)"/i);
        const sprite = spriteMatch ? spriteMatch[1] : '';

        const evolveMatch = block.match(/href="(\/pokemon\/evolve\/[^"]+)"/i);
        const canEvolve = Boolean(evolveMatch || block.includes('class="evolve"') || />Evolve<\/a>/i.test(block));
        const evolveUrl = evolveMatch ? evolveMatch[1] : (canEvolve ? ('/pokemon/evolve/' + id) : null);

        pokemons.push({
            id,
            name,
            variant,
            level,
            exp,
            types,
            moves,
            inTeam,
            sprite,
            canEvolve,
            evolveUrl
        });
    }
    return pokemons;
}

function isInvalidOrChallengeHtml(html) {
    if (!html || typeof html !== 'string' || !html.trim()) return true;
    if (/data-pkid=/i.test(html)) return false;
    return /(?:g-recaptcha|cf-turnstile|h-captcha|\/login|session timed out|please log in)/i.test(html);
}

let isPokemonBoxScanActive = false;
let boxScanAbortController = null;
let boxScanAbortRequested = false;

ipcRenderer.on('abort-box-scan', () => {
    boxScanAbortRequested = true;
    if (boxScanAbortController) {
        try { boxScanAbortController.abort(); } catch (_) {}
        boxScanAbortController = null;
    }
});

async function fetchBoxPageWithTimeout(url, timeoutMs) {
    const ctrl = (typeof AbortController === 'function') ? new AbortController() : null;
    let timerId = null;
    if (ctrl) {
        boxScanAbortController = ctrl;
        timerId = setTimeout(() => {
            try { ctrl.abort(); } catch (_) {}
        }, timeoutMs || 12000);
    }
    try {
        const opts = { credentials: 'include', cache: 'no-store' };
        if (ctrl) opts.signal = ctrl.signal;
        return await fetch(url, opts);
    } finally {
        if (timerId !== null) clearTimeout(timerId);
        if (ctrl && boxScanAbortController === ctrl) boxScanAbortController = null;
    }
}

ipcRenderer.on('start-scan-pokemon', async (event, options) => {
    const opts = options || {};
    if (isPokemonBoxScanActive) {
        if (opts.smartCheck) {
            ipcRenderer.sendToHost('pokemon-scan-complete', {
                success: true,
                upToDate: true,
                smartCheck: true,
                smartCheckSkippedFullScan: true,
                pokemons: Array.isArray(ownedUserCollection) ? ownedUserCollection : []
            });
            return;
        }
        ipcRenderer.sendToHost('scan-pokemon-status', { step: 'already-scanning' });
        return;
    }
    isPokemonBoxScanActive = true;
    boxScanAbortRequested = false;
    try {
        if (typeof isCaptchaDetectedOnPage === 'function' && isCaptchaDetectedOnPage()) {
            ipcRenderer.sendToHost('pokemon-scan-complete', {
                success: false,
                error: 'CAPTCHA active on page'
            });
            return;
        }
        console.log('[PokePreload] Starting automated pokemon collection scan...');
        if (!opts.smartCheck) {
            ipcRenderer.sendToHost('scan-pokemon-status', { step: 'reading-page-1' });
        }

        let html1 = '';
        let page1FetchErr = null;
        for (let attempt = 1; attempt <= 2; attempt++) {
            if (boxScanAbortRequested) break;
            try {
                const res1 = await fetchBoxPageWithTimeout('/pokemon/page/1', opts.smartCheck ? 8000 : 12000);
                if (res1 && res1.ok !== false) {
                    const txt = await res1.text();
                    if (txt && txt.trim()) {
                        html1 = txt;
                        break;
                    }
                } else {
                    page1FetchErr = new Error('HTTP ' + (res1 ? res1.status : 'error') + ' on page 1');
                }
            } catch (err) {
                page1FetchErr = err;
            }
            if (attempt < 2) {
                await new Promise(r => setTimeout(r, 1200));
            }
        }
        if (boxScanAbortRequested) {
            ipcRenderer.sendToHost('pokemon-scan-complete', {
                success: false,
                aborted: true,
                error: 'Box scan cancelled'
            });
            return;
        }
        if (!html1) {
            const curPath = (window.location.pathname || '').replace(/\/+$/, '').toLowerCase();
            const hasLiveRows = document.querySelectorAll('.row[data-pkid]').length > 0;
            if ((curPath === '/pokemon' || curPath === '/pokemon/page/1') && hasLiveRows && !window.location.search) {
                html1 = document.documentElement.outerHTML;
            } else if (page1FetchErr) {
                throw page1FetchErr;
            }
        }

        if (isInvalidOrChallengeHtml(html1)) {
            ipcRenderer.sendToHost('pokemon-scan-complete', {
                success: false,
                error: 'Session expired or CAPTCHA challenge on page 1'
            });
            return;
        }

        let maxPages = 1;
        const pageMatches = html1.match(/\/pokemon\/page\/(\d+)/g) || [];
        for (let i = 0; i < pageMatches.length; i++) {
            const pnum = parseInt(pageMatches[i].replace('/pokemon/page/', ''), 10);
            if (pnum > maxPages) maxPages = pnum;
        }

        let totalMatches = 0;
        const matchOut = html1.match(/(?:out of\s+|total\s+)([0-9,]+)\s+matches/i);
        if (matchOut) {
            totalMatches = parseInt(matchOut[1].replace(/,/g, ''), 10);
            if (totalMatches > 0) {
                const calculatedPages = Math.ceil(totalMatches / 48);
                if (calculatedPages > maxPages) maxPages = calculatedPages;
            }
        }

        if (opts.smartCheck) {
            let parsedUser = extractLoggedInUsername(document);
            if (!parsedUser && html1) {
                try {
                    const parser = new DOMParser();
                    const doc1 = parser.parseFromString(html1, 'text/html');
                    parsedUser = extractLoggedInUsername(doc1);
                } catch (_) {}
            }
            if (typeof opts.expectedCount === 'number' && opts.expectedCount > 0 && totalMatches > 0 &&
                totalMatches === opts.expectedCount && Array.isArray(ownedUserCollection) && ownedUserCollection.length === opts.expectedCount) {
                console.log('[PokePreload] Smart Box Check: Verified current (' + totalMatches + ' Pokemon). Skipping multi-page scan.');
                ipcRenderer.sendToHost('pokemon-scan-complete', {
                    success: true,
                    upToDate: true,
                    smartCheck: true,
                    pokemons: ownedUserCollection,
                    totalMatches: totalMatches,
                    pageCount: maxPages,
                    username: parsedUser
                });
                return;
            }
            try {
                const smartPokes = parsePokemonRowsFromHtml(html1);
                if (smartPokes.length > 0) {
                    ipcRenderer.sendToHost('pokemon-page-synced', { pokemons: smartPokes, source: 'smartCheck' });
                }
            } catch (_) {}
            console.log('[PokePreload] Smart Box Check: Keeping single-page non-blocking check (totalMatches=' + totalMatches + ').');
            ipcRenderer.sendToHost('pokemon-scan-complete', {
                success: true,
                upToDate: true,
                smartCheck: true,
                smartCheckSkippedFullScan: true,
                pokemons: Array.isArray(ownedUserCollection) ? ownedUserCollection : [],
                totalMatches: totalMatches,
                pageCount: 1,
                username: parsedUser
            });
            return;
        }

        const jumpMatches = html1.match(/[?&]page=(\d+)/g) || [];
        for (let i = 0; i < jumpMatches.length; i++) {
            const pnum = parseInt(jumpMatches[i].replace(/[^0-9]/g, ''), 10);
            if (pnum > maxPages) maxPages = pnum;
        }

        const page1Pokes = parsePokemonRowsFromHtml(html1);
        if (totalMatches > 0 && page1Pokes.length === 0) {
            ipcRenderer.sendToHost('pokemon-scan-complete', {
                success: false,
                error: 'Page 1 returned 0 rows despite totalMatches=' + totalMatches
            });
            return;
        }
        const map = new Map();
        page1Pokes.forEach(p => map.set(p.id, p));

        let abortedByCaptcha = false;
        const failedPages = [];
        for (let page = 2; page <= maxPages; page++) {
            if (boxScanAbortRequested) break;
            if (typeof isCaptchaDetectedOnPage === 'function' && isCaptchaDetectedOnPage()) {
                abortedByCaptcha = true;
                break;
            }
            ipcRenderer.sendToHost('scan-pokemon-status', { step: 'reading-page', page: page, total: maxPages });
            await new Promise(r => setTimeout(r, getGaussianDelay(1380, 260, 950)));
            if (boxScanAbortRequested) break;
            let pageOk = false;
            for (let attempt = 1; attempt <= 3; attempt++) {
                if (boxScanAbortRequested) break;
                try {
                    const res = await fetchBoxPageWithTimeout('/pokemon/page/' + page, 12000);
                    const html = await res.text();
                    if (isInvalidOrChallengeHtml(html)) {
                        if (/captcha|turnstile/i.test(html || '')) {
                            abortedByCaptcha = true;
                            break;
                        }
                        if (attempt < 3) {
                            await new Promise(r => setTimeout(r, 1500 * attempt));
                        }
                        continue;
                    }
                    const pokes = parsePokemonRowsFromHtml(html);
                    if (res && res.ok !== false && (pokes.length > 0 || (page === maxPages && totalMatches === 0))) {
                        pokes.forEach(p => map.set(p.id, p));
                        pageOk = true;
                        break;
                    }
                } catch (err) {
                    console.warn('[PokePreload] Error fetching page ' + page + ' (attempt ' + attempt + '):', err);
                }
                if (attempt < 3) {
                    await new Promise(r => setTimeout(r, 1500 * attempt));
                }
            }
            if (abortedByCaptcha || boxScanAbortRequested) break;
            if (!pageOk) {
                failedPages.push(page);
            }
        }

        if (boxScanAbortRequested) {
            ipcRenderer.sendToHost('pokemon-scan-complete', {
                success: false,
                aborted: true,
                error: 'Box scan cancelled'
            });
            return;
        }

        const allPokes = Array.from(map.values());
        if (abortedByCaptcha || allPokes.length === 0 || (failedPages.length > 0 && totalMatches > 0 && allPokes.length < totalMatches)) {
            ipcRenderer.sendToHost('pokemon-scan-complete', {
                success: false,
                partial: true,
                error: abortedByCaptcha
                    ? 'CAPTCHA interrupted box scan'
                    : ('Incomplete box scan (' + allPokes.length + '/' + (totalMatches || '?') + ' Pokemon; failed pages: ' + failedPages.join(',') + ')'),
                scannedCount: allPokes.length,
                totalMatches: totalMatches,
                failedPages: failedPages
            });
            return;
        }

        console.log('[PokePreload] Scan complete! Total pokemon found: ' + allPokes.length);
        let parsedUser = extractLoggedInUsername(document);
        if (!parsedUser && html1) {
            try {
                const parser = new DOMParser();
                const doc1 = parser.parseFromString(html1, 'text/html');
                parsedUser = extractLoggedInUsername(doc1);
            } catch (_) {}
        }
        ipcRenderer.sendToHost('pokemon-scan-complete', {
            success: true,
            pokemons: allPokes,
            totalMatches: totalMatches || allPokes.length,
            pageCount: maxPages,
            username: parsedUser
        });
    } catch (err) {
        if (boxScanAbortRequested) {
            ipcRenderer.sendToHost('pokemon-scan-complete', {
                success: false,
                aborted: true,
                error: 'Box scan cancelled'
            });
            return;
        }
        console.error('[PokePreload] Scan error:', err);
        ipcRenderer.sendToHost('pokemon-scan-complete', {
            success: false,
            error: err.message
        });
    } finally {
        isPokemonBoxScanActive = false;
        boxScanAbortController = null;
        boxScanAbortRequested = false;
    }
});

function parsePokemonFromTrainerProfile(html) {
    const pokemons = [];
    if (!html) return pokemons;

    try {
        if (typeof DOMParser !== 'undefined') {
            const parser = new DOMParser();
            const doc = parser.parseFromString(html, 'text/html');
            if (doc && typeof extractRosterFromProfileDocument === 'function') {
                const domRoster = extractRosterFromProfileDocument(doc);
                if (Array.isArray(domRoster) && domRoster.length > 0) {
                    return domRoster;
                }
            }
            if (doc) {
                const candidateCards = doc.querySelectorAll('.viewpoketable, .viewuteammember, .indbox, .pokemon, .battlelistitem, div[class*="typeclr-"], div[style*="background"]');
                const seen = new Set();
                for (let i = 0; i < candidateCards.length; i++) {
                    const card = candidateCards[i];
                    const img = card.querySelector('img');
                    const tBtns = card.querySelectorAll('i.tbtn, .tbtn, span.type');
                    if (!img || tBtns.length === 0) continue;
                    if (card.querySelectorAll('i.tbtn').length > 3) continue; // skip outer container wrapping multiple pokemon

                    let pName = '';
                    const nameEl = card.querySelector('h4, .name, .smallcaps, .nnfield, [data-name], b');
                    if (nameEl && !/^(?:moves|level|type)\b/i.test((nameEl.textContent || '').trim())) {
                        pName = (nameEl.getAttribute('data-name') || nameEl.textContent || '').trim();
                    }
                    if (!pName && img) {
                        pName = (img.getAttribute('alt') || img.getAttribute('title') || '').trim();
                    }
                    if (!pName) {
                        const lines = (card.textContent || '').split(/[\r\n]+/).map(s => s.trim()).filter(Boolean);
                        for (let l = 0; l < lines.length; l++) {
                            if (!/^(?:moves|level|team|trainer)\b/i.test(lines[l]) && !/^level:\s*\d+/i.test(lines[l])) {
                                pName = lines[l];
                                break;
                            }
                        }
                    }
                    if (!pName) continue;
                    const key = pName.toLowerCase() + '_' + pokemons.length;
                    if (seen.has(card)) continue;
                    seen.add(card);

                    const types = [];
                    for (let j = 0; j < tBtns.length; j++) {
                        let t = tBtns[j].getAttribute('title') || tBtns[j].textContent.trim();
                        if (!t) {
                            const cm = (tBtns[j].className || '').match(/tbtn-([a-z]+)/i);
                            if (cm && cm[1].toLowerCase() !== 'mini') t = cm[1];
                        }
                        if (t) {
                            const normT = t.trim().charAt(0).toUpperCase() + t.trim().slice(1).toLowerCase();
                            if (types.indexOf(normT) === -1) types.push(normT);
                        }
                    }

                    let level = 100;
                    const lm = (card.textContent || '').match(/Level:\s*([0-9,]+)/i);
                    if (lm) {
                        const parsedLvl = parseInt(lm[1].replace(/,/g, ''), 10);
                        if (!isNaN(parsedLvl)) level = parsedLvl;
                    }

                    const moves = typeof extractMovesFromCardElement === 'function' ? extractMovesFromCardElement(card) : [];
                    const sprite = img ? (img.getAttribute('src') || '') : '';
                    if (key) {
                        pokemons.push({
                            name: pName,
                            types: types.length > 0 ? types : ['Normal'],
                            level: level,
                            sprite: sprite,
                            moves: moves
                        });
                    }
                    if (pokemons.length >= 6) break;
                }
                if (pokemons.length > 0) return pokemons;
            }
        }
    } catch (_) {}

    const vpPattern = /<div class="viewpoketable[^"]*"[^>]*>([\s\S]*?)<\/div>\s*(?:<\/div>|<div class="viewpoketable|<\/div>\s*<hr)/g;
    let match;
    while ((match = vpPattern.exec(html)) !== null) {
        const block = match[1];
        const h4Match = block.match(/<h4>([^<]+)<\/h4>/i);
        const name = h4Match ? h4Match[1].trim() : '';
        if (!name) continue;

        const types = [];
        const tPattern = /<i class="tbtn tbtn-([a-z]+)" title="([^"]+)"/ig;
        let tMatch;
        while ((tMatch = tPattern.exec(block)) !== null) {
            types.push(tMatch[2].trim());
        }

        const imgMatch = block.match(/src="([^"]+\.png)"/i);
        const sprite = imgMatch ? imgMatch[1] : '';

        let level = 100;
        const lvlMatch = block.match(/<b>Level:<\/b>\s*(\d+)/i);
        if (lvlMatch) level = parseInt(lvlMatch[1], 10);

        const moves = [];
        const mvPattern = /<div class="attk"[^>]*>([\s\S]*?)<\/div>/i.exec(block);
        if (mvPattern && mvPattern[1]) {
            const subDivs = mvPattern[1].match(/<div[^>]*>([^<]+)<\/div>/ig) || [];
            for (let s = 0; s < subDivs.length; s++) {
                const mTxt = subDivs[s].replace(/<[^>]+>/g, '').trim();
                if (mTxt && moves.indexOf(mTxt) === -1) moves.push(mTxt);
            }
        }

        pokemons.push({
            name: name,
            types: types.length > 0 ? types : ['Normal'],
            level: level,
            sprite: sprite,
            moves: moves
        });
    }

    return pokemons;
}

let isTrainerRosterSyncActive = false;
let abortTrainerRosterSync = false;

ipcRenderer.on('abort-scan-trainer-rosters', () => {
    if (isTrainerRosterSyncActive) {
        abortTrainerRosterSync = true;
    }
});

ipcRenderer.on('start-scan-trainer-rosters', async (event, data) => {
    if (isTrainerRosterSyncActive) {
        abortTrainerRosterSync = true;
        return;
    }
    isTrainerRosterSyncActive = true;
    abortTrainerRosterSync = false;

    try {
        const trainers = data && data.trainers ? data.trainers : [];
        if (trainers.length === 0) {
            ipcRenderer.sendToHost('scan-trainers-status', { step: 'probe-failed', message: 'No trainers found to sync.' });
            return;
        }

        let updatedCount = 0;
        ipcRenderer.sendToHost('scan-trainers-status', {
            step: 'started',
            total: trainers.length,
            message: 'Syncing 0/' + trainers.length + ' trainers...'
        });

        for (let i = 0; i < trainers.length; i++) {
            if (abortTrainerRosterSync) {
                ipcRenderer.sendToHost('scan-trainers-status', {
                    step: 'aborted',
                    current: i,
                    total: trainers.length,
                    updatedCount: updatedCount,
                    message: 'Stopped (' + updatedCount + ' synced)'
                });
                return;
            }
            if (typeof checkHasCaptchaElement === 'function' && checkHasCaptchaElement()) {
                abortTrainerRosterSync = true;
                ipcRenderer.sendToHost('unlock-detected', { path: window.location.pathname || '', url: window.location.href || '' });
                ipcRenderer.sendToHost('scan-trainers-status', {
                    step: 'aborted',
                    current: i,
                    total: trainers.length,
                    updatedCount: updatedCount,
                    message: 'Paused (Security Check)'
                });
                return;
            }

            const tr = trainers[i];
            if (!tr || !tr.npcId) continue;

            ipcRenderer.sendToHost('scan-trainers-status', {
                step: 'harvesting',
                current: i + 1,
                total: trainers.length,
                updatedCount: updatedCount,
                trainerName: tr.name
            });

            try {
                const res = await fetch('/npc/' + tr.npcId, { credentials: 'include' });
                if (res && res.ok) {
                    const html = await res.text();
                    const pokes = parsePokemonFromTrainerProfile(html);
                    if (pokes.length > 0) {
                        updatedCount++;
                        ipcRenderer.sendToHost('trainer-profile-synced', {
                            trainerName: tr.name,
                            npcId: tr.npcId,
                            groupKey: tr.groupKey || null,
                            roster: pokes
                        });
                    }
                }
            } catch (err) {
                console.warn('[PokePreload] Error fetching trainer ' + tr.name + ':', err);
            }

            if (i < trainers.length - 1 && !abortTrainerRosterSync) {
                const delay = getGaussianDelay(950, 220, 650);
                await new Promise(r => setTimeout(r, delay));
            }
        }

        ipcRenderer.sendToHost('scan-trainers-status', {
            step: 'completed',
            total: trainers.length,
            updatedCount: updatedCount,
            message: updatedCount + '/' + trainers.length + ' Trainers Synced'
        });
    } catch (err) {
        console.error('[PokePreload] Scan trainer error:', err);
        ipcRenderer.sendToHost('scan-trainers-status', { step: 'error', message: err.message });
    } finally {
        isTrainerRosterSyncActive = false;
        abortTrainerRosterSync = false;
    }
});

let verifiedTeamEditTok = '';
let verifiedTeamEditTokParam = 'tok';
let verifiedTeamEditEndpoint = '/ajax/team/edit/save';
let verifiedTeamEditTokAt = 0;
let lastTeamChangeContract = { endpoint: '/ajax/team/edit/save', paramName: 'tok', varName: 'teammovetok' };
const VERIFIED_TEAM_TOK_TTL_MS = 15 * 60 * 1000;
const MAX_TEAM_SAVE_ATTEMPTS = 4;
const TEAM_TOK_VALUE_RE = /^[a-zA-Z0-9_~./+=-]{4,256}$/;
const TEAM_TOK_BLOCKLIST = new Set([
    'true', 'false', 'null', 'undefined', 'none', 'error', 'success', 'function',
    'return', 'window', 'document', 'tok', 'teammovetok', 'logouttok', 'save',
    'team', 'edit', 'post', 'ajax', 'json', 'html', 'text', 'utf8', 'button',
    'submit', 'hidden', 'mismatch', 'atleast1', 'dberror'
]);

function isTeamResponseCaptcha(url, lowerText) {
    const u = String(url || '').toLowerCase();
    const t = String(lowerText || '').toLowerCase();
    return Boolean(
        u.indexOf('/unlock') !== -1 ||
        u.indexOf('captcha') !== -1 ||
        u.indexOf('/security') !== -1 ||
        u.indexOf('/verify') !== -1 ||
        t.indexOf('cf-turnstile') !== -1 ||
        t.indexOf('g-recaptcha') !== -1 ||
        t.indexOf('h-captcha') !== -1 ||
        t.indexOf('verify you are human') !== -1 ||
        t.indexOf('security check') !== -1
    );
}

function escapeRegExpLiteral(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isValidTeamTok(rawVal) {
    const val = String(rawVal || '').trim();
    if (!TEAM_TOK_VALUE_RE.test(val)) return false;
    if (TEAM_TOK_BLOCKLIST.has(val.toLowerCase())) return false;
    return true;
}

function addTeamTokCandidate(list, rawVal) {
    const val = String(rawVal || '').trim();
    if (!isValidTeamTok(val)) return;
    if (list.indexOf(val) !== -1) return;
    if (list.length >= 8) return;
    list.push(val);
}

function sanitizeHtmlForTeamTokScan(html) {
    return String(html || '')
        .replace(/gravatar\.com\/avatar\/[a-f0-9]+/gi, 'gravatar.com/avatar/REDACTED')
        .replace(/window\.__CF\$cv\$params\s*=\s*\{[^}]*\}/gi, '');
}

function extractTeamChangeScriptUrlFromHtml(html) {
    const m = String(html || '').match(/<script[^>]+src=["']((?:https:)?\/\/(?:assets|www)\.delugerpg\.com\/[^"']*teamchange\.js(?:\?[^"']*)?|\/[^"']*teamchange\.js(?:\?[^"']*)?)["']/i);
    if (!m || !m[1]) return '';
    if (m[1].startsWith('//')) return 'https:' + m[1];
    if (m[1].startsWith('/')) return 'https://www.delugerpg.com' + m[1];
    return m[1];
}

async function resolveTeamChangeContractFromHtml(html) {
    const scriptUrl = extractTeamChangeScriptUrlFromHtml(html);
    if (!scriptUrl) return lastTeamChangeContract;
    try {
        if (typeof ipcRenderer !== 'undefined' && ipcRenderer && typeof ipcRenderer.invoke === 'function') {
            const res = await ipcRenderer.invoke('inspect-teamchange-script', scriptUrl);
            if (res && res.ok && res.contract && res.contract.varName) {
                lastTeamChangeContract = {
                    endpoint: res.contract.endpoint || '/ajax/team/edit/save',
                    paramName: res.contract.paramName || 'tok',
                    varName: res.contract.varName || 'teammovetok'
                };
            }
        }
    } catch (_) {}
    return lastTeamChangeContract;
}

function buildNamedVarTokPatterns(varName) {
    const v = escapeRegExpLiteral(varName);
    if (!v) return [];
    return [
        new RegExp('(?:^|[^a-zA-Z0-9_$])(?:(?:var|let|const)\\s+|window\\.)?' + v + '\\s*[:=]\\s*["\'`]([a-zA-Z0-9_~./+=-]{4,256})["\'`]', 'gi'),
        new RegExp('["\']' + v + '["\']\\s*(?:\\]\\s*=|[:=])\\s*["\'`]([a-zA-Z0-9_~./+=-]{4,256})["\'`]', 'gi'),
        new RegExp('<input[^>]*\\b(?:name|id)=["\']' + v + '["\'][^>]*\\bvalue=["\']([a-zA-Z0-9_~./+=-]{4,256})["\']', 'gi'),
        new RegExp('<input[^>]*\\bvalue=["\']([a-zA-Z0-9_~./+=-]{4,256})["\'][^>]*\\b(?:name|id)=["\']' + v + '["\']', 'gi'),
        new RegExp('\\bdata-' + v + '=["\']([a-zA-Z0-9_~./+=-]{4,256})["\']', 'gi')
    ];
}

function collectPatternMatches(slice, patterns, list, anchorOffset) {
    if (!slice || !patterns || patterns.length === 0) return;
    const found = [];
    for (let i = 0; i < patterns.length; i++) {
        const re = patterns[i];
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(slice)) !== null) {
            if (m && m[1]) {
                const dist = (typeof anchorOffset === 'number') ? Math.abs(m.index - anchorOffset) : m.index;
                found.push({ val: m[1], prio: i, dist: dist });
            }
        }
    }
    if (typeof anchorOffset === 'number') {
        found.sort((a, b) => (a.dist - b.dist) || (a.prio - b.prio));
    }
    for (let j = 0; j < found.length; j++) {
        addTeamTokCandidate(list, found[j].val);
        if (list.length >= 8) return;
    }
}

function collectTeamTokMatchesFromSlice(slice, list, anchorOffset) {
    if (!slice) return;
    const patterns = [
        /<input[^>]*\bname=["']tok["'][^>]*\bvalue=["']([a-zA-Z0-9_~./+=-]{4,256})["']/gi,
        /<input[^>]*\bvalue=["']([a-zA-Z0-9_~./+=-]{4,256})["'][^>]*\bname=["']tok["']/gi,
        /<input[^>]*\bid=["']tok["'][^>]*\bvalue=["']([a-zA-Z0-9_~./+=-]{4,256})["']/gi,
        /<input[^>]*\bvalue=["']([a-zA-Z0-9_~./+=-]{4,256})["'][^>]*\bid=["']tok["']/gi,
        /\bdata-tok=["']([a-zA-Z0-9_~./+=-]{4,256})["']/gi,
        /(?:var|let|const)\s+tok\s*=\s*["'`]([a-zA-Z0-9_~./+=-]{4,256})["'`]/gi,
        /(?:^|[^a-zA-Z0-9_])["']?tok["']?\s*[:=]\s*["'`]([a-zA-Z0-9_~./+=-]{4,256})["'`]/gi,
        /[?&]tok=([a-zA-Z0-9_~./+=-]{4,256})\b/gi,
        /\bSaveState\s*\([^)]*["'`]([a-zA-Z0-9_~./+=-]{4,256})["'`]/gi,
        /<meta[^>]*\bname=["']csrf-token["'][^>]*\bcontent=["']([a-zA-Z0-9_~./+=-]{4,256})["']/gi
    ];
    collectPatternMatches(slice, patterns, list, anchorOffset);
}

function extractTeamEditTokCandidatesFromHtml(html, dynamicSpec) {
    if (!html) return [];
    const cleaned = sanitizeHtmlForTeamTokScan(html);
    const cleanedLower = cleaned.toLowerCase();
    const candidates = [];

    // Tier 0A: Dynamic variable discovered from live teamchange.js
    const dynVar = (dynamicSpec && typeof dynamicSpec.varName === 'string' && dynamicSpec.varName.trim())
        ? dynamicSpec.varName.trim()
        : '';
    if (dynVar && dynVar.toLowerCase() !== 'teammovetok' && dynVar.toLowerCase() !== 'logouttok' && /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(dynVar)) {
        collectPatternMatches(cleaned, buildNamedVarTokPatterns(dynVar), candidates);
    }

    // Tier 0B: Confirmed DelugeRPG teammovetok variable/selector (teamchange.js and yourteam.js)
    const teamMoveTokPatterns = buildNamedVarTokPatterns('teammovetok').concat([
        /\/team\/move\/(?:up|down)\/[^/"'&\s]+\/tok\/([a-zA-Z0-9_~./+=-]{4,256})/gi
    ]);
    collectPatternMatches(cleaned, teamMoveTokPatterns, candidates);

    // Tier 1: Named team-save token variables (excludes logouttok)
    const namedTeamTokPatterns = [
        /(?:^|[^a-zA-Z0-9_$])(?:(?:var|let|const)\s+|window\.)?(?:team[a-z0-9_]*tok[a-z0-9_]*|savetok|save_tok)\s*[:=]\s*["'`]([a-zA-Z0-9_~./+=-]{4,256})["'`]/gi,
        /["'](?:team[a-z0-9_]*tok[a-z0-9_]*|savetok|save_tok)["']\s*(?:\]\s*=|[:=])\s*["'`]([a-zA-Z0-9_~./+=-]{4,256})["'`]/gi
    ];
    collectPatternMatches(cleaned, namedTeamTokPatterns, candidates);

    // Tier 2: Explicit tok fallback (no generic hex scanning, strict boundaries exclude logouttok)
    let contentStart = cleanedLower.indexOf('id="col2"');
    if (contentStart === -1) contentStart = cleanedLower.indexOf("id='col2'");
    if (contentStart === -1) contentStart = cleanedLower.indexOf('change team');
    if (contentStart === -1) contentStart = cleanedLower.indexOf('your team');

    const anchors = ['/ajax/team/edit/save', 'savestate', 'save team', 'saveteam', 'save_team'];
    for (let ai = 0; ai < anchors.length; ai++) {
        const anchor = anchors[ai];
        let pos = cleanedLower.indexOf(anchor);
        while (pos !== -1 && candidates.length < 8) {
            const minBound = (contentStart !== -1 && pos >= contentStart) ? contentStart : 0;
            const winStart = Math.max(minBound, pos - 600);
            const winEnd = Math.min(cleaned.length, pos + 600);
            collectTeamTokMatchesFromSlice(cleaned.slice(winStart, winEnd), candidates, pos - winStart);
            pos = cleanedLower.indexOf(anchor, pos + anchor.length);
        }
    }

    if (contentStart !== -1) {
        collectTeamTokMatchesFromSlice(cleaned.slice(contentStart), candidates);
    }

    collectTeamTokMatchesFromSlice(cleaned, candidates);

    return candidates;
}

function extractTeamEditTokFromHtml(html, dynamicSpec) {
    const list = extractTeamEditTokCandidatesFromHtml(html, dynamicSpec);
    return list.length > 0 ? list[0] : '';
}

function extractTeamEditTokCandidatesFromLiveDom(dynamicSpec) {
    const list = [];
    try {
        const curPath = ((window.location && window.location.pathname) || '').toLowerCase();
        const isTeamPage = curPath === '/team' || curPath === '/team/';
        const isTeamEditPage = curPath.indexOf('/team/edit') !== -1;
        if (!isTeamPage && !isTeamEditPage) return list;

        const spec = dynamicSpec || lastTeamChangeContract;
        if (spec && spec.varName && typeof window !== 'undefined' && window && typeof window[spec.varName] === 'string') {
            addTeamTokCandidate(list, window[spec.varName]);
        }
        if (typeof window !== 'undefined' && window && typeof window.teammovetok === 'string') {
            addTeamTokCandidate(list, window.teammovetok);
        }
        if (typeof document !== 'undefined' && document && document.documentElement && document.documentElement.innerHTML) {
            const htmlCands = extractTeamEditTokCandidatesFromHtml(document.documentElement.innerHTML, spec);
            for (let i = 0; i < htmlCands.length; i++) addTeamTokCandidate(list, htmlCands[i]);
        }
        if (isTeamEditPage) {
            if (typeof document !== 'undefined' && document && typeof document.querySelectorAll === 'function') {
                const scopedEls = document.querySelectorAll('#col2 input[name="tok"], #col2 input#tok, #col2 [data-tok]');
                for (let i = 0; i < scopedEls.length; i++) {
                    const el = scopedEls[i];
                    const val = (el.value || (el.getAttribute && (el.getAttribute('value') || el.getAttribute('data-tok'))) || '').trim();
                    addTeamTokCandidate(list, val);
                }
            }
            if (typeof window !== 'undefined' && window && typeof window.SaveState === 'function') {
                collectTeamTokMatchesFromSlice(sanitizeHtmlForTeamTokScan(window.SaveState.toString()), list);
            }
            if (typeof window !== 'undefined' && window && typeof window.tok === 'string' && isValidTeamTok(window.tok.trim())) {
                addTeamTokCandidate(list, window.tok.trim());
            }
        }
    } catch (_) {}
    return list;
}

async function fetchTeamEditPageCandidates(pagePath, isAjaxPartial) {
    const headers = isAjaxPartial ? { 'X-Requested-With': 'XMLHttpRequest' } : undefined;
    const res = await fetch(pagePath, {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
        headers: headers
    });
    const finalUrl = String((res && res.url) || '').toLowerCase();
    const html = await res.text();
    const lowerHtml = String(html || '').toLowerCase();
    if (isTeamResponseCaptcha(finalUrl, lowerHtml)) {
        return { candidates: [], captchaDetected: true, url: finalUrl || pagePath };
    }
    if (finalUrl.indexOf('/login') !== -1 || lowerHtml.indexOf('session timed out') !== -1) {
        return { candidates: [], sessionExpired: true };
    }
    const contract = (pagePath === '/team/edit')
        ? await resolveTeamChangeContractFromHtml(html)
        : lastTeamChangeContract;
    const candidates = extractTeamEditTokCandidatesFromHtml(html, contract);
    if (candidates.length === 0) {
        console.warn('[PokePreload] No team token extracted from ' + pagePath + ' (len=' + html.length +
            ', hasTeammovetok=' + lowerHtml.indexOf('teammovetok') +
            ', hasSaveState=' + lowerHtml.indexOf('savestate') +
            ', scriptUrl=' + (extractTeamChangeScriptUrlFromHtml(html) ? 'yes' : 'no') + ')');
    }
    return {
        candidates: candidates,
        contract: contract,
        source: 'fetch:' + pagePath
    };
}

async function fetchTeamEditTokCandidates(forceFresh = false) {
    if (!forceFresh && verifiedTeamEditTok && (Date.now() - verifiedTeamEditTokAt) < VERIFIED_TEAM_TOK_TTL_MS) {
        return {
            candidates: [verifiedTeamEditTok],
            paramName: verifiedTeamEditTokParam || lastTeamChangeContract.paramName || 'tok',
            endpoint: verifiedTeamEditEndpoint || lastTeamChangeContract.endpoint || '/ajax/team/edit/save',
            fromVerifiedCache: true,
            fromLiveDom: false,
            source: 'verified-cache'
        };
    }

    if (!forceFresh) {
        const liveCands = extractTeamEditTokCandidatesFromLiveDom(lastTeamChangeContract);
        if (liveCands.length > 0) {
            const curPath = ((window.location && window.location.pathname) || '').toLowerCase();
            return {
                candidates: liveCands,
                paramName: lastTeamChangeContract.paramName || 'tok',
                endpoint: lastTeamChangeContract.endpoint || '/ajax/team/edit/save',
                fromVerifiedCache: false,
                fromLiveDom: true,
                source: 'dom:' + curPath
            };
        }
    }

    try {
        const primary = await fetchTeamEditPageCandidates('/team/edit', false);
        if (primary.captchaDetected || primary.sessionExpired) return primary;
        const primaryContract = primary.contract || lastTeamChangeContract;
        return {
            candidates: primary.candidates,
            paramName: primaryContract.paramName || 'tok',
            endpoint: primaryContract.endpoint || '/ajax/team/edit/save',
            fromVerifiedCache: false,
            fromLiveDom: false,
            source: primary.source || 'fetch:/team/edit'
        };
    } catch (err) {
        return { candidates: [], fromVerifiedCache: false, fromLiveDom: false, error: (err && err.message) ? err.message : String(err) };
    }
}

async function fetchObservedTeamSaveTokens() {
    try {
        if (typeof ipcRenderer !== 'undefined' && ipcRenderer && typeof ipcRenderer.invoke === 'function') {
            const rows = await ipcRenderer.invoke('get-observed-team-tokens');
            if (Array.isArray(rows)) {
                return rows.filter(r => r && r.value && isValidTeamTok(r.value));
            }
        }
    } catch (_) {}
    return [];
}

function reportTeamTokenResultSafe(token, paramName, valid) {
    try {
        if (typeof ipcRenderer !== 'undefined' && ipcRenderer && typeof ipcRenderer.invoke === 'function') {
            const p = ipcRenderer.invoke('report-team-token-result', { token: token, paramName: paramName || 'tok', valid: Boolean(valid) });
            if (p && typeof p.catch === 'function') p.catch(() => {});
        }
    } catch (_) {}
}

async function fetchTeamPageFallbackCandidates() {
    try {
        return await fetchTeamEditPageCandidates('/team', false);
    } catch (err) {
        return { candidates: [], error: (err && err.message) ? err.message : String(err) };
    }
}

async function executeSlotAssignment(ids, pokes) {
    if (!Array.isArray(ids) || ids.length === 0) {
        ipcRenderer.sendToHost('team-apply-complete', { success: false, error: 'No Pokemon IDs provided' });
        return;
    }

    if (typeof checkHasCaptchaElement === 'function' && checkHasCaptchaElement()) {
        ipcRenderer.sendToHost('unlock-detected', { path: window.location.pathname || '', url: window.location.href || '' });
        ipcRenderer.sendToHost('team-apply-complete', { success: false, captchaDetected: true, error: 'Captcha active on screen' });
        return;
    }

    ipcRenderer.sendToHost('team-apply-status', { step: 'saving', message: 'Saving team to DelugeRPG...' });

    const basePostBody = ids.map(id => 'mem[]=' + encodeURIComponent(id)).join('&');

    const postSave = async (tokVal, paramNameOverride, endpointOverride) => {
        const paramName = paramNameOverride || lastTeamChangeContract.paramName || 'tok';
        const endpoint = endpointOverride || lastTeamChangeContract.endpoint || '/ajax/team/edit/save';
        const body = tokVal ? (basePostBody + '&' + encodeURIComponent(paramName) + '=' + encodeURIComponent(tokVal)) : basePostBody;
        const res = await fetch(endpoint, {
            method: 'POST',
            credentials: 'include',
            headers: {
                'Accept': 'application/json, text/javascript, */*; q=0.01',
                'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: body
        });
        if (!res.ok) {
            throw new Error('Server returned HTTP ' + res.status);
        }
        const finalUrl = String((res && res.url) || '').toLowerCase();
        const text = await res.text();
        return { text: text, url: finalUrl };
    };

    const classifyTeamSaveResponse = (text) => {
        try {
            const json = JSON.parse(text);
            const status = json && typeof json.status === 'string' ? json.status.toLowerCase() : '';
            if (status === 'success') return 'SUCCESS';
            if (status === 'atleast1' || status === 'mismatch' || status === 'dberror') return 'FATAL';
            if (status === 'error') return 'TOKEN_ERROR';
            return 'ERROR';
        } catch (_) {
            return 'ERROR';
        }
    };

    const emitCaptchaAbort = (url) => {
        ipcRenderer.sendToHost('unlock-detected', { path: '/unlock', url: url || window.location.href || '' });
        ipcRenderer.sendToHost('team-apply-complete', { success: false, captchaDetected: true, error: 'Captcha required before saving team' });
    };

    try {
        const triedTokens = new Set();
        const triedMasked = [];
        let attempts = 0;
        let success = false;
        let lastRespText = '';
        let lastFatalStatus = '';

        const tryTokenList = async (tokList, sourceLabel, paramNameOverride, endpointOverride) => {
            const activeParam = paramNameOverride || lastTeamChangeContract.paramName || 'tok';
            const activeEndpoint = endpointOverride || lastTeamChangeContract.endpoint || '/ajax/team/edit/save';
            for (let i = 0; i < tokList.length; i++) {
                if (attempts >= MAX_TEAM_SAVE_ATTEMPTS) return 'CONTINUE';
                const item = tokList[i];
                const tok = (item && typeof item === 'object') ? String(item.value || '') : String(item || '');
                const itemParam = (item && typeof item === 'object' && item.paramName) ? String(item.paramName) : activeParam;
                const dedupKey = itemParam + ':' + tok;
                if (!tok || triedTokens.has(dedupKey)) continue;
                triedTokens.add(dedupKey);
                const masked = tok.slice(0, 4) + '...';
                triedMasked.push(itemParam + '=' + masked);
                attempts++;
                console.log('[PokePreload] Team save attempt ' + attempts + ' (' + sourceLabel + '): ' + itemParam + '=' + masked);
                const resp = await postSave(tok, itemParam, activeEndpoint);
                lastRespText = resp.text;
                console.log('[PokePreload] Direct team save response:', resp.text);
                const hitCaptchaRedirect = isTeamResponseCaptcha(resp.url, resp.text);
                if (hitCaptchaRedirect) {
                    emitCaptchaAbort(resp.url);
                    return 'CAPTCHA';
                }
                const saveStatus = classifyTeamSaveResponse(resp.text);
                if (saveStatus === 'SUCCESS') {
                    verifiedTeamEditTok = tok;
                    verifiedTeamEditTokParam = itemParam;
                    verifiedTeamEditEndpoint = activeEndpoint;
                    verifiedTeamEditTokAt = Date.now();
                    reportTeamTokenResultSafe(tok, itemParam, true);
                    success = true;
                    return 'SUCCESS';
                }
                if (saveStatus === 'FATAL') {
                    try {
                        const parsed = JSON.parse(resp.text);
                        lastFatalStatus = (parsed && parsed.status) ? String(parsed.status) : 'fatal';
                    } catch (_) {
                        lastFatalStatus = 'fatal';
                    }
                    return 'FATAL';
                }
                reportTeamTokenResultSafe(tok, itemParam, false);
                if (verifiedTeamEditTok === tok) {
                    verifiedTeamEditTok = '';
                    verifiedTeamEditTokAt = 0;
                }
            }
            return 'CONTINUE';
        };

        // 1. Try verified cache, live /team or /team/edit DOM, or fresh /team/edit fetch (with dynamic teamchange.js contract)
        const initial = await fetchTeamEditTokCandidates(false);
        if (initial && initial.captchaDetected) {
            emitCaptchaAbort(initial.url);
            return;
        }
        if (initial && initial.sessionExpired) {
            verifiedTeamEditTok = '';
            verifiedTeamEditTokAt = 0;
            ipcRenderer.sendToHost('team-apply-complete', { success: false, error: 'Session timed out - please log in again' });
            return;
        }

        let outcome = await tryTokenList(
            (initial && initial.candidates) || [],
            (initial && initial.source) || '/team/edit',
            initial && initial.paramName,
            initial && initial.endpoint
        );
        if (outcome === 'CAPTCHA') return;

        // 2. If verified cache or live DOM token was stale, force-fetch fresh candidates from /team/edit
        if (!success && outcome !== 'FATAL' && initial && (initial.fromVerifiedCache || initial.fromLiveDom) && attempts < MAX_TEAM_SAVE_ATTEMPTS) {
            const refreshed = await fetchTeamEditTokCandidates(true);
            if (refreshed && refreshed.captchaDetected) {
                emitCaptchaAbort(refreshed.url);
                return;
            }
            if (refreshed && refreshed.sessionExpired) {
                verifiedTeamEditTok = '';
                verifiedTeamEditTokAt = 0;
                ipcRenderer.sendToHost('team-apply-complete', { success: false, error: 'Session timed out - please log in again' });
                return;
            }
            outcome = await tryTokenList(
                (refreshed && refreshed.candidates) || [],
                (refreshed && refreshed.source) || 'refresh:/team/edit',
                refreshed && refreshed.paramName,
                refreshed && refreshed.endpoint
            );
            if (outcome === 'CAPTCHA') return;
        }

        // 3. Fallback: try passively observed wire token(s) captured by main.js
        if (!success && outcome !== 'FATAL' && attempts < MAX_TEAM_SAVE_ATTEMPTS) {
            const observed = await fetchObservedTeamSaveTokens();
            if (observed.length > 0) {
                outcome = await tryTokenList(observed, 'observed-wire', lastTeamChangeContract.paramName, lastTeamChangeContract.endpoint);
                if (outcome === 'CAPTCHA') return;
            }
        }

        // 4. Fallback: fetch /team (which also embeds teammovetok for yourteam.js)
        if (!success && outcome !== 'FATAL' && attempts < MAX_TEAM_SAVE_ATTEMPTS) {
            const fallback = await fetchTeamPageFallbackCandidates();
            if (fallback && fallback.captchaDetected) {
                emitCaptchaAbort(fallback.url);
                return;
            }
            if (fallback && fallback.sessionExpired) {
                verifiedTeamEditTok = '';
                verifiedTeamEditTokAt = 0;
                ipcRenderer.sendToHost('team-apply-complete', { success: false, error: 'Session timed out - please log in again' });
                return;
            }
            outcome = await tryTokenList(
                (fallback && fallback.candidates) || [],
                (fallback && fallback.source) || 'fetch:/team',
                lastTeamChangeContract.paramName,
                lastTeamChangeContract.endpoint
            );
            if (outcome === 'CAPTCHA') return;
        }

        // 5. Last-resort tokenless attempt only if zero token candidates were found anywhere
        if (!success && outcome !== 'FATAL' && attempts === 0) {
            attempts++;
            const resp = await postSave('');
            lastRespText = resp.text;
            console.log('[PokePreload] Direct team save response (no token found):', resp.text);
            const hitCaptchaRedirect = isTeamResponseCaptcha(resp.url, resp.text);
            if (hitCaptchaRedirect) {
                emitCaptchaAbort(resp.url);
                return;
            }
            success = classifyTeamSaveResponse(resp.text) === 'SUCCESS';
        }

        if (success) {
            if (Array.isArray(pokes) && pokes.length > 0) {
                lastKnownUserTeam = pokes.map((p, idx) => {
                    const hasNumLvl = Boolean(p && typeof p.level === 'number' && !isNaN(p.level) && p.level > 0);
                    const lvl = hasNumLvl ? p.level : 100;
                    const maxHp = lvl * 4;
                    return {
                        id: p ? p.id : undefined,
                        name: p ? p.name : '',
                        variant: (p && p.variant) ? p.variant : 'Normal',
                        types: (p && Array.isArray(p.types) && p.types.length > 0) ? p.types.slice() : ['Normal'],
                        level: lvl,
                        levelKnown: hasNumLvl,
                        hp: maxHp,
                        maxHp: maxHp,
                        isFainted: false,
                        index: idx
                    };
                });
            }
            preloadTeamSwappedAwaitingNewBattle = true;
            lastBroadcastBattleSig = null;
            ipcRenderer.sendToHost('team-apply-complete', { success: true });
            const curPath = (window.location.pathname || '').toLowerCase();
            if (curPath.indexOf('/team') !== -1) {
                setTimeout(() => {
                    try { window.location.reload(); } catch (_) {}
                }, 350);
            }
        } else if (outcome === 'FATAL') {
            console.warn('[PokePreload] Team save fatal status (' + lastFatalStatus + '):', lastRespText);
            ipcRenderer.sendToHost('team-apply-complete', {
                success: false,
                allowNativeFallback: false,
                fatalStatus: lastFatalStatus,
                error: 'Save failed: ' + lastRespText
            });
        } else {
            console.warn('[PokePreload] All team save token candidates failed:', triedMasked.join(', '));
            ipcRenderer.sendToHost('team-apply-complete', {
                success: false,
                allowNativeFallback: true,
                error: 'Save failed: ' + lastRespText
            });
        }
    } catch (err) {
        console.error('[PokePreload] Team save error:', err);
        ipcRenderer.sendToHost('team-apply-complete', {
            success: false,
            allowNativeFallback: true,
            error: err.message
        });
    }
}

ipcRenderer.on('sync-verified-team-token', (event, data) => {
    try {
        const tok = data && typeof data.token === 'string' ? data.token.trim() : '';
        if (tok && isValidTeamTok(tok)) {
            verifiedTeamEditTok = tok;
            verifiedTeamEditTokParam = (data.paramName && String(data.paramName).trim()) || 'tok';
            verifiedTeamEditEndpoint = (data.endpoint && String(data.endpoint).trim()) || '/ajax/team/edit/save';
            verifiedTeamEditTokAt = Date.now();
        }
    } catch (_) {}
});

ipcRenderer.on('sync-native-team-saved', (event, data) => {
    try {
        const pokes = (data && Array.isArray(data.pokemons)) ? data.pokemons : [];
        if (pokes.length > 0) {
            lastKnownUserTeam = pokes.map((p, idx) => {
                const hasNumLvl = Boolean(p && typeof p.level === 'number' && !isNaN(p.level) && p.level > 0);
                const lvl = hasNumLvl ? p.level : 100;
                const maxHp = lvl * 4;
                return {
                    id: p ? p.id : undefined,
                    name: p ? p.name : '',
                    variant: (p && p.variant) ? p.variant : 'Normal',
                    types: (p && Array.isArray(p.types) && p.types.length > 0) ? p.types.slice() : ['Normal'],
                    level: lvl,
                    levelKnown: hasNumLvl,
                    hp: maxHp,
                    maxHp: maxHp,
                    isFainted: false,
                    index: idx
                };
            });
        }
        preloadTeamSwappedAwaitingNewBattle = true;
        lastBroadcastBattleSig = null;
    } catch (_) {}
});

ipcRenderer.on('apply-team-slots', (event, data) => {
    const ids = (data && data.pokemonIds) || [];
    const pokes = (data && data.pokemons) || [];
    if (!ids || ids.length === 0) return;

    try {
        console.log('[PokePreload] Applying team slots:', ids);
        executeSlotAssignment(ids, pokes);
    } catch (err) {
        console.error('[PokePreload] Apply team error:', err);
        ipcRenderer.sendToHost('team-apply-complete', { success: false, error: err.message });
    }
});

// --- 5. MANUAL TEAM EDIT & SAVE TRANSACTION SPY ---
function isDelugeTeamRequest(u, m) {
    if (!u || typeof u !== 'string') return false;
    const lower = u.toLowerCase();
    if (lower.indexOf('google') !== -1 || lower.indexOf('rubicon') !== -1 || lower.indexOf('optad360') !== -1 || lower.indexOf('doubleclick') !== -1) {
        return false;
    }
    return (lower.indexOf('/team/edit') !== -1 || lower.indexOf('/team/save') !== -1 || (lower.indexOf('/team') !== -1 && m === 'POST'));
}

function injectTeamSaveSpy() {
    // Retained for test assertions while preserving native XMLHttpRequest integrity
    return;
}

window.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'DELUGE_TEAM_INTERCEPT') {
        console.log('[PokePreload] Captured team save transaction:', event.data);
        ipcRenderer.sendToHost('team-intercept-captured', event.data);
    }
});

// --- 6. LIVE BATTLE OPPONENT DETECTOR & ROSTER HARVESTER ---
function isProfileModalOpen(modalEl) {
    if (!modalEl) return false;
    if (modalEl.style && modalEl.style.display === 'none') return false;
    const ariaHidden = modalEl.getAttribute ? modalEl.getAttribute('aria-hidden') : null;
    const hasOpenClass = modalEl.classList ? (modalEl.classList.contains('in') || modalEl.classList.contains('show')) : false;
    const isDisplayBlock = !!(modalEl.style && modalEl.style.display === 'block');
    const bodyModalOpen = !!(document.body && document.body.classList && document.body.classList.contains('modal-open'));
    if (ariaHidden === 'true' && !hasOpenClass && !isDisplayBlock && !bodyModalOpen) {
        return false;
    }
    return true;
}

function extractProfileMetadataFromContainer(root) {
    const meta = {
        username: '',
        profileId: '',
        battleUrl: '',
        fullPageUrl: '',
        teamHidden: false
    };
    if (!root) return meta;

    const titleEl = root.querySelector ? root.querySelector('#DMtitle, .modal-title, h1') : null;
    if (titleEl && titleEl.textContent) {
        const m = titleEl.textContent.trim().match(/^(.+?)[']s\s+Profile/i);
        if (m) meta.username = m[1].trim();
    }

    if (!meta.username && root.querySelectorAll) {
        const h3s = root.querySelectorAll('.infobox h3, h3');
        for (let i = 0; i < h3s.length; i++) {
            const txt = (h3s[i].textContent || '').trim().toLowerCase();
            if (txt.indexOf('username') === 0 && h3s[i].nextElementSibling) {
                const candidate = (h3s[i].nextElementSibling.textContent || '').trim();
                if (candidate) {
                    meta.username = candidate;
                    break;
                }
            }
        }
    }

    if (root.querySelector) {
        const battleLink = root.querySelector('#userlinks a[href*="/battle/"], a[href*="/battle/user/"]');
        if (battleLink) {
            const href = battleLink.getAttribute('href') || '';
            if (href) {
                meta.battleUrl = href;
                if (!meta.username) {
                    const bm = href.match(/\/battle\/user\/username\/([^/?#]+)/i);
                    if (bm) {
                        try { meta.username = decodeURIComponent(bm[1]); } catch (_) { meta.username = bm[1]; }
                    }
                }
            }
        }

        if (!meta.username) {
            const userLink = root.querySelector('#userlinks a[href*="/pokedex/u/"], #userlinks a[href*="/trade/lookup/user/"], #userlinks a[href*="/compare/users/"]');
            if (userLink) {
                const uHref = userLink.getAttribute('href') || '';
                const um = uHref.match(/\/(?:pokedex\/u|trade\/lookup\/user|compare\/users)\/([^/?#]+)/i);
                if (um) {
                    try { meta.username = decodeURIComponent(um[1]); } catch (_) { meta.username = um[1]; }
                }
            }
        }

        const uidLink = root.querySelector('a[href*="/profile/uid/"], a[href*="/pokemon/user/"], a[href*="/allpokemon/user/"]');
        if (uidLink) {
            const uidHref = uidLink.getAttribute('href') || '';
            const idm = uidHref.match(/\/(?:profile\/uid|pokemon\/user|allpokemon\/user)\/(\d+)/i);
            if (idm) meta.profileId = idm[1];
        }

        const fullPageLink = root.querySelector('#DMfoot a[href*="/profile/"], a[href*="/profile/uid/"]');
        if (fullPageLink) {
            meta.fullPageUrl = fullPageLink.getAttribute('href') || '';
        }
    }

    const fullText = root.textContent || '';
    if (fullText.indexOf('Unable to display team') !== -1) {
        meta.teamHidden = true;
    }

    if (!meta.battleUrl && meta.username) {
        meta.battleUrl = '/battle/user/username/' + encodeURIComponent(meta.username);
    }

    return meta;
}

let lastBroadcastBattleSig = null;
let lastCalibratedPostSig = '';
let lastKnownUserTeam = [];
let preloadTeamSwappedAwaitingNewBattle = false;
let rematchNavigatingUntil = 0;
let isGuestPageUnloading = false;
window.addEventListener('beforeunload', () => { isGuestPageUnloading = true; });
let lastKnownOpponentRoster = [];
let lastKnownTrainerName = '';
const knownVariants = ['Normal', 'Shiny', 'Metallic', 'Ghostly', 'Dark', 'Shadow', 'Mirage', 'Retro', 'Chrome', 'Negative'];
const observedOpponentMoveKeys = new Set();

function resetPreloadUserTeamHealth() {
    if (!Array.isArray(lastKnownUserTeam)) return;
    lastKnownUserTeam = lastKnownUserTeam.map(mem => {
        if (!mem) return mem;
        const lvl = (typeof mem.level === 'number' && mem.level > 0) ? mem.level : 100;
        const maxHp = (typeof mem.maxHp === 'number' && mem.maxHp > 0) ? mem.maxHp : (lvl * 4);
        return Object.assign({}, mem, { hp: maxHp, maxHp: maxHp, isFainted: false });
    });
}

function extractBattleDomVariant(rawName, elOrSprite) {
    const cleanName = String(rawName || '').trim();
    const specialVariants = ['Shiny', 'Metallic', 'Ghostly', 'Dark', 'Shadow', 'Mirage', 'Retro', 'Chrome', 'Negative'];
    for (let i = 0; i < specialVariants.length; i++) {
        const vName = specialVariants[i];
        if (new RegExp('^' + vName + '\\b', 'i').test(cleanName)) return vName;
    }
    let spriteSrc = '';
    if (typeof elOrSprite === 'string') {
        spriteSrc = elOrSprite;
    } else if (elOrSprite && elOrSprite.querySelector) {
        const img = elOrSprite.querySelector('.battlelistimg img, img');
        if (img) spriteSrc = img.getAttribute('src') || '';
    }
    const lowerSrc = spriteSrc.toLowerCase();
    for (let i = 0; i < specialVariants.length; i++) {
        const vName = specialVariants[i];
        if (lowerSrc && lowerSrc.includes('/' + vName.toLowerCase() + '/')) return vName;
    }
    return 'Normal';
}

function isWildCatchContext() {
    try {
        const path = (window.location.pathname || '').toLowerCase();
        if (path.indexOf('/catch') !== -1 || path.indexOf('/battle/wild') !== -1) {
            return true;
        }
        if (document.getElementById('wildbattle') || document.querySelector('form[action*="wildbattle"], form[action*="catch"]')) {
            return true;
        }
        const oppEl = document.getElementById('opponent') || document.querySelector('.opponent, #opp, .opp');
        const oppText = oppEl ? (oppEl.textContent || '').trim() : '';
        if (/^wild\s+/i.test(oppText) && (
            document.querySelector('input[type="submit"][value*="Throw" i], button[value*="Throw" i], input[value*="Catch" i], input[type="radio"][value*="ball" i], input[type="radio"][name*="ball" i]') ||
            /master\s*ball|ultra\s*ball|great\s*ball|poke\s*ball|broke\s*free|was\s*caught|was\s*captured/i.test((document.body && document.body.textContent) || '')
        )) {
            return true;
        }
        const isExplicitArenaBattle = (
            path.indexOf('/battle/trainer') !== -1 ||
            path.indexOf('/battle/gym') !== -1 ||
            path.indexOf('/battle/user') !== -1 ||
            path.indexOf('/battle/live') !== -1 ||
            path.indexOf('/battle/computer') !== -1 ||
            path.indexOf('/battle/battle') !== -1 ||
            path.indexOf('/challenge') !== -1 ||
            path.indexOf('/gmax') !== -1 ||
            path.indexOf('/npc') !== -1
        );
        if (isExplicitArenaBattle) {
            if (sessionStorage.getItem('deluge_autocatch_active') === 'true') {
                if (typeof clearAutoCatchSession === 'function') {
                    clearAutoCatchSession('Entered non-wild battle arena');
                } else if (typeof sessionStorage.removeItem === 'function') {
                    sessionStorage.removeItem('deluge_autocatch_active');
                }
            }
            return false;
        }
        if (typeof pruneExpiredGuestSessionFlags === 'function') {
            pruneExpiredGuestSessionFlags();
        }
        if (sessionStorage.getItem('deluge_autocatch_active') === 'true') {
            return true;
        }
    } catch (_) {}
    return false;
}

function matchesTeamMemberEntry(domName, domVariant, member) {
    if (!domName || !member || !member.name) return false;
    const uLower = String(domName).toLowerCase().trim();
    const mLower = String(member.name).toLowerCase().trim();
    const uHasVar = Boolean(domVariant && String(domVariant).trim() !== '');
    const uVar = (uHasVar && String(domVariant).trim().toLowerCase() !== 'normal')
        ? (String(domVariant).trim().toLowerCase() + ' ')
        : '';
    const mVar = (member.variant && String(member.variant).trim().toLowerCase() !== 'normal')
        ? (String(member.variant).trim().toLowerCase() + ' ')
        : '';
    if (uHasVar && uVar !== mVar) {
        if ((!mVar || !uLower.startsWith(mVar)) && (!uVar || !mLower.startsWith(uVar))) {
            return false;
        }
    }
    if (uLower === mLower) return true;
    if (mVar && uLower === mVar + mLower) return true;
    if (uVar && mLower === uVar + uLower) return true;
    if (mVar && mLower.startsWith(mVar) && uLower === mLower.slice(mVar.length)) {
        return !uHasVar || uVar === mVar;
    }
    return false;
}

function collectBenchSwitchRadios(scopeEl) {
    if (!scopeEl || !scopeEl.querySelectorAll) return [];
    const all = Array.from(scopeEl.querySelectorAll('input[type="radio"]')).filter(r => {
        if (!r) return false;
        const n = (r.name || '').toLowerCase();
        if (n && /^(?:selected|selectitem|item|ball)$/.test(n)) return false;
        if (n && /(?:attk|attack|move|item|bag|ball)/.test(n)) return false;
        if (r.closest && (r.closest('#attk, .attk, #items, .items') || r.closest('form[action*="item" i]'))) return false;
        return true;
    });
    const explicit = all.filter(r => /(?:swi_pk|pokeselect|switch|spoke|team)/i.test(r.name || ''));
    return explicit.length > 0 ? explicit : all;
}

function extractBenchCardName(el) {
    if (!el) return '';
    const nameNode = el.querySelector && el.querySelector('.batname span, .batname, h4, .name, .smallcaps');
    if (nameNode && nameNode.textContent && nameNode.textContent.trim()) {
        return nameNode.textContent.replace(/[\r\n]+/g, ' ').trim();
    }
    const img = el.querySelector && el.querySelector('img[alt], img[title]');
    if (img) {
        const altTxt = (img.getAttribute('alt') || img.getAttribute('title') || '').trim();
        if (altTxt) return altTxt;
    }
    const raw = (el.textContent || '')
        .replace(/Level:\s*\d+/gi, '')
        .replace(/Lv\.?\s*\d+/gi, '')
        .replace(/HP:\s*\d+(?:\s*\/\s*\d+)?/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
    return raw;
}

function getBenchRadioCardMeta(rad, scopeEl) {
    let card = rad ? rad.parentElement : null;
    while (card && card !== scopeEl && card !== document.body && card.parentElement && card.parentElement.querySelectorAll('input[type="radio"]').length === 1) {
        card = card.parentElement;
    }
    let name = extractBenchCardName(card);
    let infoEl = card;
    if (!name && rad && rad.labels && rad.labels.length > 0) {
        const lblName = extractBenchCardName(rad.labels[0]);
        if (lblName) {
            name = lblName;
            infoEl = rad.labels[0];
        }
    }
    if (!name && rad && rad.closest) {
        const td = rad.closest('td');
        const tr = td ? td.closest('tr') : null;
        if (td && tr && tr.children) {
            const colIdx = Array.prototype.indexOf.call(tr.children, td);
            if (colIdx >= 0) {
                let prevTr = tr.previousElementSibling;
                while (prevTr) {
                    const pairedCell = prevTr.children && prevTr.children[colIdx];
                    const pairedName = extractBenchCardName(pairedCell);
                    if (pairedName) {
                        name = pairedName;
                        infoEl = pairedCell;
                        break;
                    }
                    prevTr = prevTr.previousElementSibling;
                }
            }
        }
    }
    return { card, infoEl: infoEl || card, name: name || '' };
}

function detectBattleOpponents(isManualCheck) {
    try {
        if (!isManualCheck && Date.now() < rematchNavigatingUntil) {
            return;
        }
        if (!isManualCheck && typeof activeBattleActionLockUntil === 'number' && Date.now() < activeBattleActionLockUntil) {
            return;
        }
        const path = (window.location.pathname || '').toLowerCase();
        if (typeof checkHasCaptchaElement === 'function' && checkHasCaptchaElement()) {
            if (!unlockNoticeSent) {
                unlockNoticeSent = true;
                ipcRenderer.sendToHost('unlock-detected', { path: path, url: window.location.href || '' });
            }
            return;
        }

        // Strict Wild Catch Isolation: Never emit trainer/arena battle telemetry during /catch or auto-catch flows
        const hasOpenProfileModal = Boolean(isManualCheck && isProfileModalOpen(document.getElementById('DModal') || document.getElementById('DMbody')));
        if (!hasOpenProfileModal && isWildCatchContext()) {
            lastBroadcastBattleSig = null;
            return;
        }

        // Mode 0: Open In-Game Player Profile Modal (#DModal / #DMbody) - ONLY when user clicks "Check Active Screen"
        if (isManualCheck) {
            const dModal = document.getElementById('DModal');
            const dmBody = document.getElementById('DMbody');
            const modalContainer = dModal || dmBody;
            if (modalContainer && isProfileModalOpen(dModal || dmBody)) {
                const meta = extractProfileMetadataFromContainer(modalContainer);
                const hasViewUTeam = !!(modalContainer.querySelector && modalContainer.querySelector('#viewuteam, .viewuteammember'));
                if (meta.username || hasViewUTeam) {
                    const roster = extractRosterFromProfileDocument(modalContainer);
                    const targetName = meta.username || 'Stalked Player';
                    const bUrl = meta.battleUrl || ('/battle/user/username/' + encodeURIComponent(targetName));
                    if (roster.length > 0) {
                        ipcRenderer.sendToHost('battle-opponents-detected', {
                            trainerName: targetName,
                            trainerTitle: targetName + "'s Profile",
                            roster: roster,
                            battleUrl: bUrl,
                            isProfileStalk: true,
                            isManualCheck: true
                        });
                        return;
                    } else if (meta.teamHidden) {
                        ipcRenderer.sendToHost('player-scout-status', {
                            step: 'error',
                            message: targetName + "'s team is hidden on profile."
                        });
                        return;
                    } else if (meta.username) {
                        scoutPlayerByUsername(meta.username, meta.profileId, true);
                        return;
                    }
                }
            }
        }

        // Mode 1: Post-Battle Screen (Victory or Defeat) - Top priority when match concludes
        const viewPokes = document.getElementById('viewpokes');
        const rematchLink = document.querySelector('a[href*="/battle/trainer/"], a[href*="/battle/gym/"], a[href*="/battle/"]');
        const fullBodyText = document.body ? (document.body.innerText || document.body.textContent || '') : '';
        const notifyBox = document.querySelector('.notify_done, .notify_error, .notify_fail, .notify_alert, .notify_ok, .notify, .alert, div[class*="notify"], #bresult, #cresult');
        const pageText = fullBodyText;

        const hasRematchText = /Battle This Trainer Again/i.test(fullBodyText) || /NORMAL BATTLE/i.test(fullBodyText) || (rematchLink && /NORMAL BATTLE/i.test(rematchLink.textContent || ''));

        // Scan for Next Battle link or button (G-Max Challenge and Battle Arenas)
        let nextBattleEl = null;
        const potentialNextLinks = document.querySelectorAll('a, button, input[type="submit"], input[type="button"]');
        for (let nb = 0; nb < potentialNextLinks.length; nb++) {
            const pEl = potentialNextLinks[nb];
            if (!isElementVisible(pEl) || isCatchHoneypotTrap(pEl)) continue;
            const pTxt = ((pEl.textContent || '') + ' ' + (pEl.value || '')).trim().toLowerCase();
            if (/\bnext\s+battle\b/i.test(pTxt) || (pTxt === 'next' && pEl.closest && pEl.closest('.notify_done, .alert, .notify, #bresult, div'))) {
                nextBattleEl = pEl;
                break;
            }
        }
        const hasNextBattle = Boolean(nextBattleEl);

        const isStandardVictory = /congratulations!?\s+you defeated|you defeated\s+.*and each of the pok[e\xE9]mon below gained|you beat|each of the pok[e\xE9]mon below gained|gained\s+[0-9,]+\s+exp/i.test(fullBodyText);
        const isChallengeVictory = /defeated your opponent|well done!?\s+(?:you(?:'ve| have)? defeated|you've)/i.test(fullBodyText) ||
                                   /in the (?:gmax|g-max) challenge/i.test(fullBodyText) ||
                                   /start your next battle/i.test(fullBodyText);
        const isGmaxComplete = (/completed the (?:gmax|g-max) challenge/i.test(fullBodyText) ||
                               (isChallengeVictory && !hasNextBattle && !document.querySelector('a[href*="challenge"][href*="next"], a[href*="/battle/challenge"]')));

        const isVictory = isStandardVictory || isChallengeVictory || hasNextBattle;
        const isDefeat = /were defeated by|have been defeated by|defeated by|lost (?:the )?battle|all (?:of )?your pok[e\xE9]mon (?:have )?fainted|forfeited the battle|you forfeited|\bforfeited\b/i.test(fullBodyText);

        if ((notifyBox && (isVictory || isDefeat)) || hasRematchText || (viewPokes && (isVictory || hasRematchText)) || isVictory || isDefeat || hasNextBattle) {
            let trainerName = '';
            if (isDefeat) {
                const dMatch = pageText.match(/(?:were|was|have been)?\s*defeated by\s+<b>?(.+?)<\/b>?(?:\.|\s|$)/i) ||
                               pageText.match(/lost (?:the battle )?against\s+<b>?(.+?)<\/b>?(?:\.|\s|$)/i);
                if (dMatch) trainerName = dMatch[1].replace(/<[^>]+>/g, '').trim();
            } else {
                const vMatch = pageText.match(/(?:congratulations!?\s+)?you defeated\s+<b>?(.+?)<\/b>?(?:\.|\s|$)/i) ||
                               pageText.match(/(?:well done!?\s+)?you(?:'ve| have)? defeated\s+<b>?(.+?)<\/b>?(?:\.|\s|$)/i) ||
                               pageText.match(/defeated\s+<b>?(.+?)<\/b>?\./i) ||
                               pageText.match(/defeated\s+(.+?)\./i);
                if (vMatch) trainerName = vMatch[1].replace(/<[^>]+>/g, '').trim();
            }
            if (trainerName.toLowerCase().startsWith('by ')) {
                trainerName = trainerName.substring(3).trim();
            }
            if (trainerName.toLowerCase().startsWith('your opponent in the gmax challenge') || trainerName.toLowerCase().startsWith('your opponent')) {
                trainerName = lastKnownTrainerName || 'G-Max Opponent';
            }
            if (!trainerName) {
                trainerName = lastKnownTrainerName || (isChallengeVictory ? 'G-Max Opponent' : 'Trainer');
            }

            let gainedExpPerPoke = 0;
            const expMatch = pageText.match(/each of the pok[e\xE9]mon below gained\s+([0-9,]+)\s+exp/i) ||
                             pageText.match(/gained\s+([0-9,]+)\s+exp/i);
            if (expMatch) {
                gainedExpPerPoke = parseInt(expMatch[1].replace(/,/g, ''), 10) || 0;
            }
            let coinsWon = 0;
            const coinsMatch = pageText.match(/(?:won|earned)\s+([0-9,]+)/i);
            if (coinsMatch) {
                coinsWon = parseInt(coinsMatch[1].replace(/,/g, ''), 10) || 0;
            }

            const userTeam = [];
            const seenVpNames = new Set();
            if (viewPokes) {
                const vpTables = viewPokes.querySelectorAll('.viewpoketable, .battlelistitem, div[class*="poke"]');
                for (let i = 0; i < vpTables.length; i++) {
                    const tbl = vpTables[i];
                    const h4 = tbl.querySelector('h4, .name, b');
                    const pName = h4 ? h4.textContent.trim() : '';
                    if (!pName) continue;
                    const txt = tbl.textContent || '';
                    const m = txt.match(/Level:\s*(\d+)/i) || txt.match(/Lv\.?\s*(\d+)/i);
                    if (!m) continue;
                    const nameKey = pName.toLowerCase();
                    if (seenVpNames.has(nameKey)) continue;
                    seenVpNames.add(nameKey);
                    const pLevel = parseInt(m[1], 10);
                    let pExp = pLevel * 1000;
                    const mExp = txt.match(/Exp:\s*([0-9,]+)/i);
                    if (mExp) pExp = parseInt(mExp[1].replace(/,/g, ''), 10);
                    userTeam.push({
                        name: pName,
                        level: pLevel,
                        levelKnown: true,
                        exp: pExp
                    });
                }
            }
            if (!preloadTeamSwappedAwaitingNewBattle && userTeam.length > 0) {
                if (Array.isArray(lastKnownUserTeam) && lastKnownUserTeam.length > userTeam.length) {
                    lastKnownUserTeam.forEach(mem => {
                        const up = userTeam.find(u => u.name && u.name.toLowerCase() === (mem.name || '').toLowerCase());
                        if (up && up.levelKnown !== false && typeof up.level === 'number') {
                            mem.level = up.level;
                            mem.levelKnown = true;
                            if (up.exp) mem.exp = up.exp;
                        }
                    });
                } else {
                    lastKnownUserTeam = userTeam.map(u => Object.assign({}, u));
                }
            }

            const participantsCount = userTeam.length > 0 ? userTeam.length : 2;
            const totalExpPool = gainedExpPerPoke * participantsCount;

            const postSig = 'POST_BATTLE:' + trainerName + ':' + (isDefeat ? 'DEFEAT' : 'VICTORY') + ':' + (lastKnownUserTeam || []).map(u => u.name + '_' + u.level).join(',') + ':exp=' + gainedExpPerPoke + ':next=' + hasNextBattle + ':gmaxDone=' + isGmaxComplete;
            if (!isManualCheck && postSig === lastBroadcastBattleSig) {
                return;
            }
            lastBroadcastBattleSig = postSig;

            const postBattleUrlLower = (window.location.pathname || '').toLowerCase();
            const isExplicitTrainerPostBattle = (
                postBattleUrlLower.indexOf('/battle/trainer') !== -1 ||
                postBattleUrlLower.indexOf('/battle/gym') !== -1 ||
                postBattleUrlLower.indexOf('/npc/') !== -1
            );
            const postBattlePayload = {
                trainerName: trainerName,
                trainerTitle: trainerName + (trainerName.includes('Opponent') ? '' : "'s Team"),
                roster: (lastKnownOpponentRoster && lastKnownOpponentRoster.length > 0) ? lastKnownOpponentRoster : [],
                userTeam: (Array.isArray(lastKnownUserTeam) && lastKnownUserTeam.length > 0) ? lastKnownUserTeam : (!preloadTeamSwappedAwaitingNewBattle && userTeam.length > 0 ? userTeam : []),
                isVictoryScreen: Boolean(isVictory && !isDefeat),
                isDefeatScreen: Boolean(isDefeat),
                isPostBattleScreen: true,
                battleUrl: window.location.pathname + window.location.search,
                isManualCheck: !!isManualCheck,
                gainedExpPerPoke: gainedExpPerPoke,
                coinsWon: coinsWon,
                participantsCount: participantsCount,
                totalExpPool: totalExpPool,
                participatingPokemon: preloadTeamSwappedAwaitingNewBattle ? [] : userTeam,
                hasNextBattleBtn: Boolean(hasNextBattle),
                isGmaxChallenge: Boolean(!isExplicitTrainerPostBattle && (isGmaxComplete || isChallengeVictory || hasNextBattle || postBattleUrlLower.indexOf('/challenge') !== -1 || postBattleUrlLower.indexOf('gmax') !== -1)),
                isGmaxChallengeComplete: Boolean(!isExplicitTrainerPostBattle && isGmaxComplete)
            };

            console.log('[BATTLE_SENSOR] Post-battle state: trainer="' + trainerName + '" isVictory=' + Boolean(isVictory && !isDefeat) + ' hasNext=' + Boolean(hasNextBattle) + ' gmaxDone=' + Boolean(isGmaxComplete));
            ipcRenderer.sendToHost('battle-opponents-detected', postBattlePayload);

            if (isVictory && gainedExpPerPoke > 0 && postSig !== lastCalibratedPostSig) {
                lastCalibratedPostSig = postSig;
                ipcRenderer.sendToHost('battle-exp-calibrated', {
                    trainerName: trainerName,
                    gainedExpPerPoke: gainedExpPerPoke,
                    coinsWon: coinsWon,
                    participantsCount: participantsCount,
                    totalExpPool: totalExpPool,
                    participatingPokemon: userTeam
                });
            }
            return;
        }

        // Mode 2: Active Battle Screen (#opponent or on-screen combat arena)
        const oppEl = document.getElementById('opponent') || document.querySelector('.opponent, #opp, [id*="opponent" i], .opp');
        const activePokeEl = oppEl ? (oppEl.querySelector('.pokemon') || (oppEl.classList && oppEl.classList.contains('pokemon') ? oppEl : null) || oppEl) : null;
        if (oppEl && activePokeEl && !hasRematchText && !isVictory && !isDefeat) {
            preloadTeamSwappedAwaitingNewBattle = false;
            const rawFullText = (activePokeEl.textContent || '').trim();
            const fullText = rawFullText.replace(/\s+/g, ' ').trim();
            let trainerName = '';
            const m = rawFullText.match(/^(.+?)['']s\s+/i) || fullText.match(/^(.+?)['']s\s+/i);
            if (m) {
                trainerName = m[1].replace(/[\r\n]+/g, ' ').trim();
            } else {
                const wildM = fullText.match(/^Wild\s+(.+)/i);
                if (wildM) trainerName = 'Wild Pokemon';
                else trainerName = 'Challenger';
            }

            const nameSpan = activePokeEl.querySelector('.smallcaps, h4, .name');
            let pokeName = nameSpan ? nameSpan.textContent.trim() : '';
            if (!pokeName && fullText) {
                let stripped = fullText.replace(/^(.+?)['']s\s+/i, '').replace(/^Wild\s+/i, '');
                stripped = stripped.replace(/HP:\s*\d+(\/\d+)?/i, '').replace(/Level:\s*\d+/i, '').replace(/Lv\s*\d+/i, '').trim();
                pokeName = stripped;
            }
            if (pokeName) {
                pokeName = pokeName.split(/(?:HP:|Level:|Lv|\d+\/\d+)/i)[0].trim();
            }
            const imgEl = activePokeEl.querySelector('img');
            const sprite = imgEl ? (imgEl.getAttribute('src') || '') : '';
            if (!pokeName && imgEl) {
                pokeName = (imgEl.getAttribute('alt') || imgEl.getAttribute('title') || '').trim();
            }
            if (!pokeName) pokeName = 'Opponent Pokemon';
            if (!trainerName) trainerName = 'Opponent';

            const types = [];
            const typeBtns = activePokeEl.querySelectorAll('i.tbtn, .tbtn, span.type');
            for (let j = 0; j < typeBtns.length; j++) {
                const t = typeBtns[j].getAttribute('title') || typeBtns[j].textContent.trim();
                if (t && types.indexOf(t) === -1) types.push(t);
            }

            let level = 100;
            let hp = 400;
            let maxHp = 400;
            const hpEl = activePokeEl.querySelector('.hp');
            const hpSource = hpEl ? hpEl.textContent : rawFullText;
            const hpM = hpSource.match(/HP:\s*(\d+)(?:\s*\/\s*(\d+))?/i) || hpSource.match(/(\d+)\s*\/\s*(\d+)/i);
            if (hpM) {
                hp = parseInt(hpM[1], 10);
                if (hpM[2]) maxHp = parseInt(hpM[2], 10);
                if (maxHp <= 100) level = Math.max(1, Math.round(maxHp / 2));
                else level = 100;
            }

            const isFainted = (hp <= 0);

            // Extract Active Player Pokemon from #player, #user, or any container with "Your <Pokemon>"
            let userActivePokemon = null;
            let playerPokeEl = null;

            const playerCandidates = [
                document.getElementById('player'),
                document.getElementById('user'),
                document.getElementById('you'),
                document.querySelector('.player, #yourpoke, #userpoke, .yourpokemon, .userpokemon')
            ];
            for (let pc = 0; pc < playerCandidates.length; pc++) {
                if (playerCandidates[pc]) {
                    playerPokeEl = playerCandidates[pc].querySelector('.pokemon') || playerCandidates[pc];
                    break;
                }
            }

            if (!playerPokeEl) {
                const allPokeEls = document.querySelectorAll('.pokemon');
                for (let p = 0; p < allPokeEls.length; p++) {
                    const el = allPokeEls[p];
                    if (oppEl && (el === oppEl || oppEl.contains(el) || el.contains(oppEl))) continue;
                    if (el.closest && el.closest('#teamleft, #teamright, #switchpoke, .switchform, .switchpoke, .bench, #userteam')) continue;
                    playerPokeEl = el;
                    break;
                }
            }

            if (!playerPokeEl) {
                const candEls = document.querySelectorAll('h3, h4, .smallcaps, strong, b, div, span');
                for (let c = 0; c < candEls.length; c++) {
                    const el = candEls[c];
                    if (oppEl && (oppEl.contains(el) || el.contains(oppEl))) continue;
                    if (el.closest && el.closest('#teamleft, #teamright, #switchpoke, .switchform, .switchpoke, .bench, #userteam')) continue;
                    const t = (el.textContent || '').trim();
                    if (/^Your\s+[A-Za-z0-9]/i.test(t) && !t.includes('Your Opponent') && !t.includes('Your Team')) {
                        const candContainer = el.closest('.pokemon') || el.parentElement || el;
                        if (oppEl && (candContainer === oppEl || oppEl.contains(candContainer) || candContainer.contains(oppEl))) continue;
                        playerPokeEl = candContainer;
                        break;
                    }
                }
            }

            if (playerPokeEl) {
                const pFullText = (playerPokeEl.textContent || '').trim();
                const pNameSpan = playerPokeEl.querySelector('.smallcaps, h4, .name');
                let pName = pNameSpan ? pNameSpan.textContent.trim() : '';
                if (!pName) {
                    const mP = pFullText.match(/^Your[ \t]+([A-Za-z0-9 \t\-_():'.]+?)(?:[ \t]+HP:|[ \t]+Lv|[\r\n]+|$)/i);
                    if (mP) {
                        pName = mP[1].trim();
                    } else {
                        pName = pFullText.replace(/^Your\s+/i, '').split(/[\r\n]+/)[0].trim();
                    }
                }
                pName = pName.replace(/^Your\s+/i, '').trim();

                const pTypes = [];
                const pTypeBtns = playerPokeEl.querySelectorAll('i.tbtn, .tbtn, span.type');
                for (let j = 0; j < pTypeBtns.length; j++) {
                    const t = pTypeBtns[j].getAttribute('title') || pTypeBtns[j].textContent.trim();
                    if (t && pTypes.indexOf(t) === -1) pTypes.push(t);
                }
                const pImgEl = playerPokeEl.querySelector('img');
                const pSprite = pImgEl ? (pImgEl.getAttribute('src') || '') : '';
                const uVariant = pName ? extractBattleDomVariant(pName, pSprite || playerPokeEl) : 'Normal';
                let matchedKnown = null;
                if (Array.isArray(lastKnownUserTeam)) {
                    matchedKnown = lastKnownUserTeam.find(u => matchesTeamMemberEntry(pName, uVariant, u));
                    if (pTypes.length === 0 && matchedKnown && Array.isArray(matchedKnown.types)) {
                        pTypes.push(...matchedKnown.types);
                    }
                }

                let pLevel = (matchedKnown && matchedKnown.levelKnown !== false && typeof matchedKnown.level === 'number') ? matchedKnown.level : 100;
                let pLevelKnown = Boolean(matchedKnown && matchedKnown.levelKnown !== false && typeof matchedKnown.level === 'number');
                const pLvlMatch = pFullText.match(/Level:\s*(\d+)/i) || pFullText.match(/Lv\.?\s*(\d+)/i);
                if (pLvlMatch) {
                    pLevel = parseInt(pLvlMatch[1], 10);
                    pLevelKnown = true;
                }
                let pHp = 400;
                let pMaxHp = 400;
                const pHpEl = playerPokeEl.querySelector('.hp');
                const pHpSource = pHpEl ? pHpEl.textContent : pFullText;
                const pHpM = pHpSource.match(/HP:\s*(\d+)(?:\s*\/\s*(\d+))?/i) || pHpSource.match(/(\d+)\s*\/\s*(\d+)/i);
                if (pHpM) {
                    pHp = parseInt(pHpM[1], 10);
                    if (pHpM[2]) pMaxHp = parseInt(pHpM[2], 10);
                    if (!pLevelKnown) {
                        if (pMaxHp <= 400) pLevel = Math.min(100, Math.max(1, Math.round(pMaxHp / 4)));
                        else pLevel = 100;
                    }
                }

                if (pName) {
                    userActivePokemon = {
                        name: pName,
                        variant: uVariant,
                        types: pTypes.length > 0 ? pTypes : ['Normal'],
                        level: pLevel,
                        levelKnown: pLevelKnown,
                        hp: pHp,
                        maxHp: pMaxHp,
                        isFainted: (pHp <= 0),
                        aliveProven: (pHp > 0),
                        sprite: pSprite
                    };
                }
            }

            // Extract available attack options strictly (excluding switch/pokeselect inputs)
            const availableMoves = [];
            let atkEls = Array.from(document.querySelectorAll(
                'input[type="radio"][name="selected"], ' +
                'input[type="radio"][name*="attk" i], ' +
                'input[type="radio"][name*="attack" i], ' +
                'input[type="radio"][name*="move" i], ' +
                'input[type="radio"][name="action"], ' +
                'input[type="radio"][name="battleaction"]'
            ));
            if (atkEls.length === 0) {
                const allRadios = Array.from(document.querySelectorAll('input[type="radio"]'));
                atkEls = allRadios.filter(r => {
                    if (r.name && /switch|pokeselect|spoke|team/i.test(r.name)) return false;
                    if (r.closest && (r.closest('#teamright') || r.closest('#switchpoke') || r.closest('.switchform') || r.closest('.switchpoke') || r.closest('[id*="switch" i]') || r.closest('[class*="switch" i]'))) return false;
                    return true;
                });
            }

            const allTypesRegex = /\b(Normal|Fire|Water|Electric|Grass|Ice|Fighting|Poison|Ground|Flying|Psychic|Bug|Rock|Ghost|Dragon|Dark|Steel|Fairy)\b/i;

            for (let a = 0; a < atkEls.length; a++) {
                const aEl = atkEls[a];
                const aType = (aEl.type || '').toLowerCase();
                if (aType === 'submit' || aType === 'button' || aType === 'hidden') continue;
                if (aEl.name && /switch|pokeselect|spoke|team|item|bag/i.test(aEl.name)) continue;
                if (aEl.closest && (aEl.closest('#teamright') || aEl.closest('#switchpoke') || aEl.closest('.switchform') || aEl.closest('.switchpoke') || aEl.closest('[id*="switch" i]') || aEl.closest('[class*="switch" i]') || aEl.closest('[id*="item" i]') || aEl.closest('[class*="item" i]') || aEl.closest('form[action*="item" i]'))) {
                    continue;
                }

                let box = aEl.parentElement;
                while (box && box !== document.body && box.parentElement) {
                    if (box.parentElement.querySelectorAll('input[type="radio"]').length > 1) {
                        break;
                    }
                    if (box.tagName === 'LABEL' || box.tagName === 'TD') break;
                    box = box.parentElement;
                }
                if (!box) box = aEl.parentElement;

                let mType = null;
                if (box) {
                    const tEl = box.querySelector('i.tbtn, .tbtn, span.type, [class*="type" i], b, span');
                    if (tEl) {
                        const tText = tEl.getAttribute('title') || tEl.textContent || '';
                        const tM = tText.match(allTypesRegex);
                        if (tM) mType = tM[1];
                    }
                }

                let lbl = '';
                if (aEl.labels && aEl.labels.length > 0) lbl = aEl.labels[0].textContent.trim();
                else if (aEl.parentElement && aEl.parentElement.tagName.toLowerCase() === 'label') lbl = aEl.parentElement.textContent.trim();
                else if (box) {
                    lbl = box.textContent.trim();
                }
                if (!lbl && aEl.nextSibling && aEl.nextSibling.nodeType === 3) lbl = aEl.nextSibling.textContent.trim();
                if (!lbl && aEl.parentElement) lbl = aEl.parentElement.textContent.trim();
                if (!lbl) lbl = (aEl.value || '').trim();

                lbl = lbl.replace(/\s+/g, ' ').trim();
                if (!lbl) continue;
                if (/(potion|restore|antidote|awakening|heal|revive|elixir|ether)\b/i.test(lbl)) continue;

                let mName = lbl;
                const typeMatch = lbl.match(/^(.*?)\s*[\(\[]?([A-Za-z]+)[\)\]]?$/);
                if (typeMatch && allTypesRegex.test(typeMatch[2])) {
                    mName = typeMatch[1].trim();
                    if (!mType) mType = typeMatch[2].trim();
                } else if (mType) {
                    mName = lbl.replace(new RegExp('\\b' + mType + '\\b', 'gi'), '').trim();
                }
                mName = mName.replace(/[\(\)\[\]]/g, ' ').replace(/\s+/g, ' ').trim();

                const trailingType = mName.match(/^(.*?)\s+(Normal|Fire|Water|Electric|Grass|Ice|Fighting|Poison|Ground|Flying|Psychic|Bug|Rock|Ghost|Dragon|Dark|Steel|Fairy)$/i);
                if (trailingType) {
                    mName = trailingType[1].trim();
                    if (!mType) mType = trailingType[2].trim();
                }

                const exists = availableMoves.some(m => m.name.toLowerCase() === mName.toLowerCase());
                if (!exists && mName) {
                    availableMoves.push({
                        name: mName,
                        type: mType || 'Normal',
                        rawLabel: mType ? `${mName} (${mType})` : mName,
                        checked: !!aEl.checked,
                        value: aEl.value || ''
                    });
                }
            }

            // Extract bench team on screen
            const userTeam = [];
            const swiBtnEl = document.querySelector('input[type="submit"][value*="Switch" i], button[value*="Switch" i], input[value*="Switch Pokemon" i]');
            const swiFormEl = swiBtnEl ? swiBtnEl.closest('form') : null;
            const swiRadioFallback = !swiFormEl ? document.querySelector('input[type="radio"][name="swi_pk"], input[type="radio"][name="pokeselect"], form[action*="switch" i] input[type="radio"]') : null;
            const benchContainer =
                document.getElementById('teamright') ||
                document.getElementById('switchpoke') ||
                swiFormEl ||
                (swiRadioFallback ? (swiRadioFallback.closest('form, table, .switchform, .switchpoke, .bench, div') || swiRadioFallback.parentElement) : null) ||
                document.querySelector('.switchform, .switchpoke, .bench, .teamlist, #userteam, form[action*="switch" i]');
            let benchExtractedCount = 0;
            if (benchContainer) {
                const rItems = benchContainer.querySelectorAll('.battlelistitem, .pokemon, .row');
                for (let i = 0; i < rItems.length; i++) {
                    const rItem = rItems[i];
                    const rNameEl = rItem.querySelector('.batname span, .batname, h4, .name');
                    const rName = rNameEl ? rNameEl.textContent.trim() : '';
                    if (!rName) continue;
                    const rTypes = [];
                    const rTypeBtns = rItem.querySelectorAll('i.tbtn, .tbtn, span.type');
                    for (let j = 0; j < rTypeBtns.length; j++) {
                        const t = rTypeBtns[j].getAttribute('title') || rTypeBtns[j].textContent.trim();
                        if (t && rTypes.indexOf(t) === -1) rTypes.push(t);
                    }
                    const rVariant = extractBattleDomVariant(rName, rItem);
                    let rLevel = 100;
                    let hasKnownLvl = false;
                    let matched = null;
                    if (Array.isArray(lastKnownUserTeam)) {
                        matched = lastKnownUserTeam.find(u => matchesTeamMemberEntry(rName, rVariant, u));
                        if (matched && matched.levelKnown !== false && typeof matched.level === 'number') {
                            rLevel = matched.level;
                            hasKnownLvl = true;
                        }
                    }
                    const matchedWasFainted = Boolean(matched && (matched.isFainted || (typeof matched.hp === 'number' && matched.hp <= 0)));
                    let rHp = matchedWasFainted ? 0 : ((matched && typeof matched.hp === 'number' && matched.hp > 0) ? matched.hp : 100);
                    let rMaxHp = (matched && typeof matched.maxHp === 'number' && matched.maxHp > 0) ? matched.maxHp : 100;
                    let parsedDomHp = false;
                    const rLvlEl = rItem.querySelector('.battlelistlvlhp, .hp');
                    if (rLvlEl) {
                        const rTxt = rLvlEl.textContent || '';
                        const m2 = rTxt.match(/Level:\s*(\d+)/i) || rTxt.match(/Lv\.?\s*(\d+)/i);
                        if (m2) {
                            rLevel = parseInt(m2[1], 10);
                            hasKnownLvl = true;
                        }
                        const hpM2 = rTxt.match(/HP:\s*(\d+)(?:\s*\/\s*(\d+))?/i);
                        if (hpM2) {
                            parsedDomHp = true;
                            rHp = parseInt(hpM2[1], 10);
                            if (hpM2[2]) rMaxHp = parseInt(hpM2[2], 10);
                        }
                        if (!hasKnownLvl && hpM2 && hpM2[2] && rMaxHp > 0 && rMaxHp < 400) {
                            rLevel = Math.max(1, Math.min(100, Math.round(rMaxHp / 4)));
                        }
                    }
                    const rRadioEl = rItem.querySelector('input[type="radio"]');
                    const rZeroBar = rItem.querySelector('[style*="width: 0%"], [style*="width:0%"], [style*="width: 0px"], [style*="width:0px"]');
                    const rStyle = rItem.getAttribute('style') || '';
                    const rDomFainted = (parsedDomHp && rHp <= 0) || Boolean(rRadioEl && rRadioEl.disabled) || Boolean(rZeroBar) || /\bfainted\b/i.test(rItem.textContent || '') || rItem.classList.contains('fainted') || rItem.classList.contains('dead') || rStyle.includes('opacity: 0.5') || rStyle.includes('opacity:0.5');
                    const rDomAliveProof = Boolean((parsedDomHp && rHp > 0) || (rRadioEl && !rRadioEl.disabled && !rDomFainted));
                    const rFainted = rDomAliveProof ? false : (rDomFainted || matchedWasFainted);
                    if (rFainted) rHp = 0;
                    else if (rHp <= 0) rHp = (rMaxHp > 0 ? rMaxHp : (hasKnownLvl ? rLevel * 4 : 100));
                    userTeam.push({
                        name: rName,
                        variant: rVariant,
                        types: rTypes.length > 0 ? rTypes : ['Normal'],
                        level: rLevel,
                        levelKnown: hasKnownLvl,
                        hp: rHp,
                        maxHp: rMaxHp,
                        isFainted: rFainted,
                        aliveProven: rDomAliveProof,
                        index: i
                    });
                }
                if (userTeam.length === 0) {
                    const bRadios = collectBenchSwitchRadios(benchContainer);
                    for (let br = 0; br < bRadios.length; br++) {
                        const rad = bRadios[br];
                        const meta = getBenchRadioCardMeta(rad, benchContainer);
                        const card = meta.card;
                        const infoEl = meta.infoEl;
                        const cName = meta.name;
                        if (!card || !cName) continue;
                        const cDomVar = extractBattleDomVariant(cName, infoEl);
                        let cLevel = 100;
                        let cKnownLvl = false;
                        let cMatched = null;
                        if (Array.isArray(lastKnownUserTeam)) {
                            cMatched = lastKnownUserTeam.find(u => matchesTeamMemberEntry(cName, cDomVar, u));
                            if (cMatched && cMatched.levelKnown !== false && typeof cMatched.level === 'number') {
                                cLevel = cMatched.level;
                                cKnownLvl = true;
                            }
                        }
                        const cMatchedWasFainted = Boolean(cMatched && (cMatched.isFainted || (typeof cMatched.hp === 'number' && cMatched.hp <= 0)));
                        const cZeroBar = (infoEl && infoEl.querySelector && infoEl.querySelector('[style*="width: 0%"], [style*="width:0%"], [style*="width: 0px"], [style*="width:0px"]')) ||
                                         card.querySelector('[style*="width: 0%"], [style*="width:0%"], [style*="width: 0px"], [style*="width:0px"]');
                        const cStyle = (infoEl && infoEl.getAttribute && infoEl.getAttribute('style')) || card.getAttribute('style') || '';
                        const infoText = ((infoEl && infoEl.textContent) || '') + ' ' + (card.textContent || '');
                        const cDomFainted = Boolean(rad.disabled) || Boolean(cZeroBar) || /\bfainted\b/i.test(infoText) || card.classList.contains('fainted') || card.classList.contains('dead') || (infoEl && infoEl.classList && (infoEl.classList.contains('fainted') || infoEl.classList.contains('dead'))) || cStyle.includes('opacity: 0.5') || cStyle.includes('opacity:0.5');
                        const cDomAliveProof = Boolean(!rad.disabled && !cDomFainted);
                        const cFainted = cDomAliveProof ? false : (cDomFainted || cMatchedWasFainted);
                        const cMaxHp = (cMatched && typeof cMatched.maxHp === 'number' && cMatched.maxHp > 0) ? cMatched.maxHp : (cKnownLvl ? cLevel * 4 : 100);
                        const cHp = cFainted ? 0 : ((cMatched && typeof cMatched.hp === 'number' && cMatched.hp > 0) ? cMatched.hp : cMaxHp);
                        const cVariant = cDomVar !== 'Normal'
                            ? cDomVar
                            : ((cMatched && cMatched.variant) ? cMatched.variant : 'Normal');
                        userTeam.push({
                            name: cName,
                            variant: cVariant,
                            types: (cMatched && Array.isArray(cMatched.types) && cMatched.types.length > 0) ? cMatched.types : ['Normal'],
                            level: cLevel,
                            levelKnown: cKnownLvl,
                            hp: cHp,
                            maxHp: cMaxHp,
                            isFainted: cFainted,
                            aliveProven: cDomAliveProof,
                            index: br
                        });
                    }
                }
                benchExtractedCount = userTeam.length;
            }
            if (userTeam.length === 0 && Array.isArray(lastKnownUserTeam) && lastKnownUserTeam.length > 0) {
                for (let k = 0; k < lastKnownUserTeam.length; k++) {
                    const itemCopy = Object.assign({}, lastKnownUserTeam[k]);
                    if (userActivePokemon && matchesTeamMemberEntry(userActivePokemon.name, userActivePokemon.variant, itemCopy)) {
                        itemCopy.hp = userActivePokemon.hp;
                        itemCopy.maxHp = userActivePokemon.maxHp;
                        itemCopy.isFainted = userActivePokemon.isFainted;
                    }
                    userTeam.push(itemCopy);
                }
            }
            if (userActivePokemon) {
                const existingIdx = userTeam.findIndex(u => matchesTeamMemberEntry(userActivePokemon.name, userActivePokemon.variant, u));
                if (existingIdx === -1) {
                    userTeam.unshift(userActivePokemon);
                } else {
                    userTeam[existingIdx].hp = userActivePokemon.hp;
                    userTeam[existingIdx].maxHp = userActivePokemon.maxHp;
                    userTeam[existingIdx].isFainted = userActivePokemon.isFainted;
                    userTeam[existingIdx].aliveProven = Boolean(userActivePokemon.aliveProven || userTeam[existingIdx].aliveProven);
                    if (userActivePokemon.level && (userActivePokemon.levelKnown || userTeam[existingIdx].levelKnown === false)) {
                        userTeam[existingIdx].level = userActivePokemon.level;
                        if (userActivePokemon.levelKnown) userTeam[existingIdx].levelKnown = true;
                    }
                }
            }

            // Extract full opponent roster from #teamleft if present on side panel
            let roster = [];
            const teamLeftEl = document.getElementById('teamleft');
            let trainerTitle = trainerName + "'s Team";
            if (teamLeftEl) {
                const h2 = teamLeftEl.querySelector('h2');
                if (h2 && h2.textContent.trim()) {
                    trainerTitle = h2.textContent.trim();
                    trainerName = trainerTitle.replace(/['']s\s*Team$/i, '').trim();
                }
                const items = teamLeftEl.querySelectorAll('.battlelistitem');
                for (let i = 0; i < items.length; i++) {
                    const item = items[i];
                    if (typeof isElementVisible === 'function' && !isElementVisible(item)) continue;
                    if (item.classList && (item.classList.contains('template') || item.classList.contains('hidden') || item.classList.contains('d-none'))) continue;
                    if (item.id && /template|sample|dummy|poke0/i.test(item.id)) continue;
                    const nameEl = item.querySelector('.batname span, .batname, h4');
                    const rName = nameEl ? nameEl.textContent.trim() : '';
                    if (!rName) continue;
                    const rTypes = [];
                    const typeBtns = item.querySelectorAll('.batname i.tbtn, i.tbtn');
                    for (let j = 0; j < typeBtns.length; j++) {
                        const t = typeBtns[j].getAttribute('title');
                        if (t && rTypes.indexOf(t) === -1) rTypes.push(t);
                    }
                    let rLevel = 100;
                    let rHp = 100;
                    let rMaxHp = 100;
                    const lvlHpEl = item.querySelector('.battlelistlvlhp');
                    if (lvlHpEl) {
                        const txt = lvlHpEl.textContent || '';
                        const m = txt.match(/Level:\s*(\d+)/i);
                        if (m) rLevel = parseInt(m[1], 10);
                        const hpM = txt.match(/HP:\s*(\d+)(?:\s*\/\s*(\d+))?/i);
                        if (hpM) {
                            rHp = parseInt(hpM[1], 10);
                            if (hpM[2]) rMaxHp = parseInt(hpM[2], 10);
                        }
                    }
                    const itemStyle = item.getAttribute('style') || '';
                    const isF = (rHp <= 0) || item.classList.contains('fainted') || item.classList.contains('dead') || itemStyle.includes('opacity: 0.5') || itemStyle.includes('opacity:0.5');
                    const imgEl2 = item.querySelector('.battlelistimg img, img');
                    const spr = imgEl2 ? (imgEl2.getAttribute('src') || '') : '';
                    const rVar = extractBattleDomVariant(rName, spr || item);
                    roster.push({
                        name: rName,
                        variant: rVar,
                        types: rTypes.length > 0 ? rTypes : ['Normal'],
                        level: rLevel,
                        hp: rHp,
                        maxHp: rMaxHp,
                        isFainted: isF,
                        sprite: spr
                    });
                }
            }

            const oppVariant = extractBattleDomVariant(pokeName, sprite || oppEl);

            if (roster.length === 0) {
                roster = [{
                    name: pokeName,
                    variant: oppVariant,
                    types: types.length > 0 ? types : ['Normal'],
                    level: level,
                    hp: hp,
                    maxHp: maxHp,
                    isFainted: isFainted,
                    sprite: sprite
                }];
            } else {
                const activeMatch = roster.find(p => p.name.toLowerCase() === pokeName.toLowerCase() || pokeName.toLowerCase().includes(p.name.toLowerCase()) || p.name.toLowerCase().includes(pokeName.toLowerCase()));
                if (activeMatch) {
                    activeMatch.hp = hp;
                    activeMatch.maxHp = maxHp;
                    activeMatch.isFainted = isFainted;
                }
            }

            const hasAttackBtn = (availableMoves.length > 0) || Boolean(document.querySelector('input[type="submit"][value*="Attack" i], button[type="submit"][value*="Attack" i], input[value*="Attack" i]'));
            const switchBtn = document.querySelector('input[type="submit"][value*="Switch" i], button[value*="Switch" i], input[value*="Switch Pokemon" i]');
            const hasSwitchBtn = Boolean(switchBtn);
            const switchForm = switchBtn ? switchBtn.closest('form') : null;

            // Check if Continue, Next Turn, or Skip Pokemon Selection button is currently present on screen
            let hasContinueBtn = false;
            let hasSkipSelectionBtn = false;
            if (!hasAttackBtn || isFainted) {
                const allActionButtons = document.querySelectorAll('input[type="submit"], input[type="button"], button, a.btn');
                for (let b = 0; b < allActionButtons.length; b++) {
                    const btn = allActionButtons[b];
                    const bTxt = ((btn.value || '') + ' ' + (btn.textContent || '')).toLowerCase();
                    if (bTxt.indexOf('switch') !== -1) continue;
                    if (bTxt.indexOf('next battle') !== -1) continue;
                    if (bTxt.indexOf('skip') !== -1 && bTxt.indexOf('pokemon') !== -1) {
                        hasSkipSelectionBtn = true;
                    } else if (bTxt.indexOf('continue') !== -1 || bTxt.indexOf('next') !== -1) {
                        hasContinueBtn = true;
                    }
                }
            }
            const benchRadios = collectBenchSwitchRadios(benchContainer || document);
            const hasBenchRadios = benchRadios.length > 0 || Boolean(switchForm && collectBenchSwitchRadios(switchForm).length > 0);
            const benchRadiosCount = Math.max(benchRadios.length, switchForm ? collectBenchSwitchRadios(switchForm).length : 0);
            const canInferMissingBenchAsFainted = Boolean(
                benchExtractedCount > 0 &&
                (benchRadiosCount === 0 || benchExtractedCount >= benchRadiosCount) &&
                (hasBenchRadios || hasSwitchBtn || (!hasContinueBtn && !hasSkipSelectionBtn && hasAttackBtn))
            );
            if (Array.isArray(lastKnownUserTeam) && lastKnownUserTeam.length > userTeam.length && userTeam.length > 0) {
                const isSubset = userTeam.every(u => lastKnownUserTeam.some(m => matchesTeamMemberEntry(u.name, u.variant, m)));
                if (isSubset) {
                    userTeam.splice(0, userTeam.length, ...lastKnownUserTeam.map((mem, idx) => {
                        const found = userTeam.find(u => matchesTeamMemberEntry(u.name, u.variant, mem));
                        if (found) {
                            const merged = Object.assign({}, mem, found, { index: idx });
                            if (found.levelKnown === false && mem.levelKnown !== false && typeof mem.level === 'number') {
                                merged.level = mem.level;
                                merged.levelKnown = true;
                            }
                            return merged;
                        }
                        if (canInferMissingBenchAsFainted) {
                            return Object.assign({}, mem, { hp: 0, isFainted: true, index: idx });
                        }
                        return Object.assign({}, mem, { index: idx });
                    }));
                }
            }
            if (userTeam.length > 1) {
                lastKnownUserTeam = userTeam.map(u => Object.assign({}, u));
            }

            let forfeitBtnEl = null;
            const forfeitCands = document.querySelectorAll('input[type="submit"], input[type="button"], button, a.btn, a[href*="forfeit" i], [id*="forfeit" i], [name*="forfeit" i], [class*="forfeit" i]');
            for (let fc = 0; fc < forfeitCands.length; fc++) {
                const fEl = forfeitCands[fc];
                if (!isElementVisible(fEl) || isCatchHoneypotTrap(fEl)) continue;
                const fTxt = ((fEl.value || '') + ' ' + (fEl.textContent || '') + ' ' + (fEl.id || '') + ' ' + (fEl.name || '')).toLowerCase();
                if (/\bforfeit\b/i.test(fTxt)) {
                    forfeitBtnEl = fEl;
                    break;
                }
            }
            const hasForfeitBtn = Boolean(forfeitBtnEl);
            const forfeitConfirmBtnEl = (typeof findVisibleForfeitConfirmButton === 'function')
                ? findVisibleForfeitConfirmButton(forfeitBtnEl)
                : null;
            const hasForfeitConfirmModal = Boolean(forfeitConfirmBtnEl);

            // Battle Item Scanner (Full Restore, Potions, Heals)
            const battleItems = [];
            let fullRestoreCount = 0;
            let hasFullRestore = false;
            let hasUseItemBtn = false;
            let useItemBtnEl = null;

            // Direct check for Full Restore radio: input[type="radio"][value="fullrestore"] or name="selectitem"
            const frDirectRadio = document.querySelector('input[type="radio"][name="selectitem"][value="fullrestore"], input[type="radio"][value="fullrestore" i], input[type="radio"][id*="restore" i]');

            const allRadiosOnScreen = document.querySelectorAll('input[type="radio"]');
            for (let ir = 0; ir < allRadiosOnScreen.length; ir++) {
                const rEl = allRadiosOnScreen[ir];
                if (rEl.name && /switch|pokeselect|spoke|team/i.test(rEl.name)) continue;
                if (rEl.closest && (rEl.closest('#teamright') || rEl.closest('#switchpoke') || rEl.closest('.switchform') || rEl.closest('.switchpoke') || rEl.closest('[id*="switch" i]') || rEl.closest('[class*="switch" i]'))) continue;
                
                const rVal = (rEl.value || '').toLowerCase().trim();
                const rParent = rEl.parentElement;
                let rTxt = '';
                if (rEl.labels && rEl.labels.length > 0) rTxt = rEl.labels[0].textContent;
                else if (rParent && rParent.tagName.toLowerCase() === 'label') rTxt = rParent.textContent;
                else if (rEl.nextSibling && rEl.nextSibling.nodeType === 3) rTxt = rEl.nextSibling.textContent;
                else if (rParent && rParent.tagName.toLowerCase() === 'td') rTxt = rParent.textContent;
                else if (rParent) rTxt = rParent.textContent;
                rTxt = (rTxt || '').replace(/\s+/g, ' ').trim();

                const isFr = (rEl === frDirectRadio) || rVal === 'fullrestore' || rVal.includes('fullrestore') || /full\s*restore/i.test(rTxt);
                if (isFr) {
                    const cntM = rTxt.match(/\((\d+)\)/);
                    fullRestoreCount = cntM ? parseInt(cntM[1], 10) : (rEl.disabled ? 0 : 1);
                    if (fullRestoreCount > 0 && !rEl.disabled) {
                        hasFullRestore = true;
                    }
                    battleItems.push({
                        name: 'Full Restore',
                        count: fullRestoreCount,
                        available: hasFullRestore,
                        checked: Boolean(rEl.checked)
                    });
                }
            }

            if (!hasFullRestore && frDirectRadio && !frDirectRadio.disabled) {
                const pageBodyTxt = document.body ? document.body.textContent : '';
                const pageFrM = pageBodyTxt.match(/Full\s*Restore\s*\((\d+)\)/i);
                if (pageFrM) {
                    fullRestoreCount = parseInt(pageFrM[1], 10);
                    if (fullRestoreCount > 0) hasFullRestore = true;
                } else {
                    fullRestoreCount = 1;
                    hasFullRestore = true;
                }
            }

            const itemSubmitBtns = document.querySelectorAll('input[type="submit"], input[type="button"], button, a.btn');
            for (let ib = 0; ib < itemSubmitBtns.length; ib++) {
                const iBtn = itemSubmitBtns[ib];
                if (!isElementVisible(iBtn) || isCatchHoneypotTrap(iBtn)) continue;
                const bTxt = ((iBtn.value || '') + ' ' + (iBtn.textContent || '')).toLowerCase().trim();
                const bName = (iBtn.name || '').toLowerCase().trim();
                if (bTxt === 'use item' || bTxt.includes('use item') || bName.startsWith('useitem')) {
                    useItemBtnEl = iBtn;
                    hasUseItemBtn = true;
                    break;
                }
            }

            if (!isManualCheck && !hasForfeitConfirmModal && !hasAttackBtn && !hasContinueBtn && !hasSkipSelectionBtn && !hasBenchRadios && availableMoves.length === 0) {
                return;
            }

            const activeBattleSig = 'ACTIVE:' + trainerName + ':' + pokeName + '_' + hp + '_' + isFainted + ':' + (userActivePokemon ? userActivePokemon.name + '_' + userActivePokemon.hp + '_' + userActivePokemon.isFainted : '') + ':cnt=' + hasContinueBtn + ':skp=' + hasSkipSelectionBtn + ':atk=' + hasAttackBtn + ':sw=' + hasSwitchBtn + ':br=' + hasBenchRadios + ':be=' + benchExtractedCount + ':brc=' + benchRadiosCount + ':ff=' + hasForfeitBtn + ':ffc=' + hasForfeitConfirmModal + ':fr=' + fullRestoreCount + ':uib=' + hasUseItemBtn + ':' + availableMoves.map(m => m.name).join(',');
            if (!isManualCheck && activeBattleSig === lastBroadcastBattleSig) {
                return;
            }
            lastCalibratedPostSig = '';
            lastBroadcastBattleSig = activeBattleSig;

            // Real-Time Opponent Attack Move Sensory Harvester
            try {
                const logContainers = document.querySelectorAll('#bresult, #cresult, #battlelog, #log, .battlemessage, .battle-log, #battle p, #content p, .battle p, p');
                for (let li = 0; li < logContainers.length; li++) {
                    const lText = (logContainers[li].textContent || '').trim();
                    if (!lText || lText.indexOf('used') === -1) continue;
                    const re = /(?:^|[.!?\n])\s*(?:[A-Za-z0-9_-]+['']s\s+)?([A-Za-z0-9\s'.-]+?)\s+used\s+([A-Za-z0-9\s'-]+?)\./gi;
                    let mMatch;
                    while ((mMatch = re.exec(lText)) !== null) {
                        const actorName = mMatch[1].replace(/^[A-Za-z0-9_-]+['']s\s+/i, '').trim();
                        let moveUsed = mMatch[2].trim();
                        moveUsed = moveUsed.replace(/\s+(?:and\s+dealt|and\s+it\s+was|and\s+missed|but\s+it\s+missed|and\s+restored|and\s+fainted|and\s+critical|and\s+it\s+had).*$/i, '').trim();
                        if (!actorName || !moveUsed) continue;
                        if (userActivePokemon && (actorName.toLowerCase() === userActivePokemon.name.toLowerCase() || userActivePokemon.name.toLowerCase().includes(actorName.toLowerCase()))) {
                            continue;
                        }
                        const matchOpp = (roster || []).find(r => r.name.toLowerCase() === actorName.toLowerCase() || actorName.toLowerCase().includes(r.name.toLowerCase()) || r.name.toLowerCase().includes(actorName.toLowerCase()));
                        const resolvedPokeName = matchOpp ? matchOpp.name : actorName;
                        const sigKey = `${trainerName}:${resolvedPokeName}:${moveUsed}`.toLowerCase();
                        if (!observedOpponentMoveKeys.has(sigKey)) {
                            observedOpponentMoveKeys.add(sigKey);
                            ipcRenderer.sendToHost('opponent-move-observed', {
                                trainerName: trainerName,
                                pokemonName: resolvedPokeName,
                                moveName: moveUsed
                            });
                        }
                    }
                }
            } catch (_) {}

            if (trainerName && trainerName !== 'Opponent' && trainerName !== 'Challenger' && trainerName !== 'Wild Pokemon') {
                lastKnownTrainerName = trainerName;
            }
            if (Array.isArray(roster) && roster.length > 0) {
                lastKnownOpponentRoster = roster.map(r => Object.assign({}, r));
            }

            ipcRenderer.sendToHost('battle-opponents-detected', {
                trainerName: trainerName,
                trainerTitle: trainerTitle,
                roster: roster,
                userActivePokemon: userActivePokemon,
                availableMoves: availableMoves,
                userTeam: userTeam,
                hasContinueBtn: hasContinueBtn,
                hasSkipSelectionBtn: hasSkipSelectionBtn,
                hasAttackBtn: hasAttackBtn,
                hasSwitchBtn: hasSwitchBtn,
                hasBenchRadios: hasBenchRadios,
                benchExtractedCount: benchExtractedCount,
                benchRadiosCount: benchRadiosCount,
                hasForfeitBtn: hasForfeitBtn,
                hasForfeitConfirmModal: hasForfeitConfirmModal,
                hasFullRestore: hasFullRestore,
                fullRestoreCount: fullRestoreCount,
                hasUseItemBtn: hasUseItemBtn,
                battleItems: battleItems,
                isInActiveBattle: true,
                isPreparationScreen: false,
                battleUrl: window.location.pathname + window.location.search,
                isManualCheck: !!isManualCheck
            });
            return;
        }

        // Mode 2: Live PvP / Challenge Battle Preparation Screen (#teamleft without active #opponent)
        const teamLeft = document.getElementById('teamleft');
        if (teamLeft) {
            const h2 = teamLeft.querySelector('h2');
            const trainerTitle = h2 ? h2.textContent.trim() : 'Opponent Team';
            const trainerName = trainerTitle.replace(/['']s\s*Team$/i, '').trim();
            const items = teamLeft.querySelectorAll('.battlelistitem');
            if (items && items.length > 0) {
                const roster = [];
                for (let i = 0; i < items.length; i++) {
                    const item = items[i];
                    if (typeof isElementVisible === 'function' && !isElementVisible(item)) continue;
                    if (item.classList && (item.classList.contains('template') || item.classList.contains('hidden') || item.classList.contains('d-none'))) continue;
                    if (item.id && /template|sample|dummy|poke0/i.test(item.id)) continue;
                    const nameEl = item.querySelector('.batname span');
                    const name = nameEl ? nameEl.textContent.trim() : 'Unknown';
                    const types = [];
                    const typeBtns = item.querySelectorAll('.batname i.tbtn, i.tbtn');
                    for (let j = 0; j < typeBtns.length; j++) {
                        const t = typeBtns[j].getAttribute('title');
                        if (t && types.indexOf(t) === -1) types.push(t);
                    }
                    let level = 100;
                    let hp = 100;
                    let maxHp = 100;
                    const lvlHpEl = item.querySelector('.battlelistlvlhp');
                    if (lvlHpEl) {
                        const txt = lvlHpEl.textContent || '';
                        const m = txt.match(/Level:\s*(\d+)/i);
                        if (m) level = parseInt(m[1], 10);
                        const hpM = txt.match(/HP:\s*(\d+)(?:\s*\/\s*(\d+))?/i);
                        if (hpM) {
                            hp = parseInt(hpM[1], 10);
                            if (hpM[2]) maxHp = parseInt(hpM[2], 10);
                        }
                    }
                    const itemStyle = item.getAttribute('style') || '';
                    const isFainted = (hp <= 0) || item.classList.contains('fainted') || item.classList.contains('dead') || itemStyle.includes('opacity: 0.5') || itemStyle.includes('opacity:0.5');
                    const imgEl = item.querySelector('.battlelistimg img');
                    const sprite = imgEl ? (imgEl.getAttribute('src') || '') : '';
                    roster.push({
                        name: name,
                        variant: extractBattleDomVariant(name, sprite || item),
                        types: types.length > 0 ? types : ['Normal'],
                        level: level,
                        hp: hp,
                        maxHp: maxHp,
                        isFainted: isFainted,
                        sprite: sprite
                    });
                }
                if (roster.length > 0) {
                    lastKnownOpponentRoster = roster.map(r => Object.assign({}, r, { isFainted: true, hp: 0 }));
                    const teamRight = document.getElementById('teamright');
                    const userTeam = [];
                    if (teamRight) {
                        const rItems = teamRight.querySelectorAll('.battlelistitem');
                        for (let i = 0; i < rItems.length; i++) {
                            const rItem = rItems[i];
                            const rNameEl = rItem.querySelector('.batname span, .batname, h4');
                            const rName = rNameEl ? rNameEl.textContent.trim() : 'Unknown';
                            const rTypes = [];
                            const rTypeBtns = rItem.querySelectorAll('i.tbtn');
                            for (let j = 0; j < rTypeBtns.length; j++) {
                                const t = rTypeBtns[j].getAttribute('title');
                                if (t && rTypes.indexOf(t) === -1) rTypes.push(t);
                            }
                            let rLevel = 100;
                            let rLevelKnown = false;
                            let rHp = 100;
                            let rMaxHp = 100;
                            const rLvlEl = rItem.querySelector('.battlelistlvlhp');
                            if (rLvlEl) {
                                const rTxt = rLvlEl.textContent || '';
                                const m = rTxt.match(/Level:\s*(\d+)/i) || rTxt.match(/Lv\.?\s*(\d+)/i);
                                if (m) {
                                    rLevel = parseInt(m[1], 10);
                                    rLevelKnown = true;
                                }
                                const hpM = rTxt.match(/HP:\s*(\d+)(?:\s*\/\s*(\d+))?/i);
                                if (hpM) {
                                    rHp = parseInt(hpM[1], 10);
                                    if (hpM[2]) rMaxHp = parseInt(hpM[2], 10);
                                }
                            }
                            const rVariant = extractBattleDomVariant(rName, rItem);
                            if (!rLevelKnown && Array.isArray(lastKnownUserTeam)) {
                                const prevMem = lastKnownUserTeam.find(u => matchesTeamMemberEntry(rName, rVariant, u));
                                if (prevMem && prevMem.levelKnown !== false && typeof prevMem.level === 'number') {
                                    rLevel = prevMem.level;
                                    rLevelKnown = true;
                                }
                            }
                            const rRadio = rItem.querySelector('input[type="radio"]');
                            const rStyle = rItem.getAttribute('style') || '';
                            const rFainted = (rHp <= 0) || Boolean(rRadio && rRadio.disabled) || /\bfainted\b/i.test(rItem.textContent || '') || rItem.classList.contains('fainted') || rItem.classList.contains('dead') || rStyle.includes('opacity: 0.5') || rStyle.includes('opacity:0.5');
                            if (rFainted) rHp = 0;
                            userTeam.push({
                                name: rName,
                                variant: rVariant,
                                types: rTypes.length > 0 ? rTypes : ['Normal'],
                                level: rLevel,
                                levelKnown: rLevelKnown,
                                hp: rHp,
                                maxHp: rMaxHp,
                                isFainted: rFainted,
                                checked: rRadio ? !!rRadio.checked : false,
                                index: i
                            });
                        }
                    }
                    if (userTeam.length > 0) {
                        preloadTeamSwappedAwaitingNewBattle = false;
                        lastKnownUserTeam = userTeam.map(u => Object.assign({}, u));
                    }
                    const battleSig = `${trainerName}:${roster.map(p => `${p.name}_${p.hp}_${p.isFainted}`).join(',')}:${userTeam.map(u => `${u.name}_${u.hp}_${u.checked}`).join(',')}`;
                    if (!isManualCheck && battleSig === lastBroadcastBattleSig) {
                        return;
                    }
                    lastCalibratedPostSig = '';
                    lastBroadcastBattleSig = battleSig;
                    ipcRenderer.sendToHost('battle-opponents-detected', {
                        trainerName: trainerName,
                        trainerTitle: trainerTitle,
                        roster: roster,
                        userTeam: userTeam,
                        isPreparationScreen: true,
                        isInActiveBattle: false,
                        battleUrl: window.location.pathname + window.location.search,
                        isManualCheck: !!isManualCheck
                    });
                    return;
                }
            }
        }

        // Mode 1B: Challenge / Arena Preview Screen (e.g. G-Max Challenge / Arena)
        if (!teamLeft) {
            const pageText = document.body ? (document.body.textContent || '') : '';
            const challengeMatch = pageText.match(/(?:Your\s+(?:First|Next|\d+(?:st|nd|rd|th))?\s+Opponent\s+is|Opponent\s+is)\s*[\r\n\s]*([A-Za-z0-9\s\-_]+?)(?:\s*[\r\n\s]*who\s+has|\s*[\r\n]|$)/i);
            if (challengeMatch && challengeMatch[1]) {
                const trainerName = challengeMatch[1].trim();
                const isGmax = /g[- ]?max/i.test(pageText) || (path.indexOf('gmax') !== -1) || /completed\s+\d+\s+of\s+\d+\s+battles/i.test(pageText);
                const trainerTitle = isGmax ? `${trainerName} (G-Max Challenge)` : `${trainerName} (Challenge Arena)`;

                const roster = [];
                const candidateCards = Array.from(document.querySelectorAll('.row, .card, .viewpoketable, .teamwrap > div, .showteam > div, div[class*="pokemon"], div[class*="poke"]'));
                let cardElements = candidateCards;
                if (cardElements.length === 0) {
                    const allTbtns = document.querySelectorAll('i.tbtn, .tbtn');
                    const parents = new Set();
                    for (let t = 0; t < allTbtns.length; t++) {
                        const p = allTbtns[t].closest('div[style*="border"], div[class*="box"], div[class*="col"], div, li');
                        if (p) parents.add(p);
                    }
                    cardElements = Array.from(parents);
                }

                const seenNames = new Set();
                for (let c = 0; c < cardElements.length; c++) {
                    const cardEl = cardElements[c];
                    const img = cardEl.querySelector('img');
                    const tBtns = cardEl.querySelectorAll('i.tbtn, .tbtn, span.type');
                    if (!img || tBtns.length === 0) continue;

                    let pName = '';
                    const nameEl = cardEl.querySelector('h4, .name, .nnfield, [data-name]');
                    if (nameEl) {
                        pName = (nameEl.getAttribute('data-name') || nameEl.textContent || '').trim();
                    }
                    if (!pName) {
                        pName = (img.getAttribute('alt') || img.getAttribute('title') || '').trim();
                    }
                    if (!pName) {
                        const lines = (cardEl.textContent || '').split(/[\r\n]+/).map(s => s.trim()).filter(Boolean);
                        if (lines.length > 0) pName = lines[0];
                    }
                    if (!pName || seenNames.has(pName.toLowerCase())) continue;
                    seenNames.add(pName.toLowerCase());

                    const types = [];
                    for (let j = 0; j < tBtns.length; j++) {
                        const t = tBtns[j].getAttribute('title') || tBtns[j].textContent.trim();
                        if (t && types.indexOf(t) === -1) types.push(t);
                    }

                    const moves = [];
                    const moveEls = cardEl.querySelectorAll('.attk > div, a[href*="/moves/"], .moves span');
                    for (let m = 0; m < moveEls.length; m++) {
                        const mv = moveEls[m].textContent.trim();
                        if (mv && moves.indexOf(mv) === -1) moves.push(mv);
                    }

                    let pVariant = 'Normal';
                    const knownVariants = ['Normal', 'Shiny', 'Metallic', 'Ghostly', 'Dark', 'Shadow', 'Mirage', 'Retro', 'Chrome', 'Negative'];
                    for (let kv = 0; kv < knownVariants.length; kv++) {
                        const vName = knownVariants[kv];
                        if (new RegExp('^' + vName + '\\b', 'i').test(pName) || (img && (img.src || '').toLowerCase().includes('/' + vName.toLowerCase() + '/'))) {
                            pVariant = vName;
                            break;
                        }
                    }

                    roster.push({
                        name: pName,
                        variant: pVariant,
                        types: types.length > 0 ? types : ['Normal'],
                        level: 100,
                        hp: 400,
                        maxHp: 400,
                        isFainted: false,
                        moves: moves,
                        sprite: img ? (img.getAttribute('src') || '') : ''
                    });
                    if (roster.length >= 6) break;
                }

                if (roster.length > 0) {
                    const previewSig = `PREVIEW:${trainerName}:${roster.map(p => p.name).join(',')}`;
                    if (!isManualCheck && previewSig === lastBroadcastBattleSig) {
                        return;
                    }
                    lastBroadcastBattleSig = previewSig;
                    ipcRenderer.sendToHost('battle-opponents-detected', {
                        trainerName: trainerName,
                        trainerTitle: trainerTitle,
                        roster: roster,
                        isPreparationScreen: true,
                        isChallengePreview: true,
                        isGmaxChallenge: isGmax,
                        isChallengeLocked: true,
                        isInActiveBattle: false,
                        battleUrl: window.location.pathname + window.location.search,
                        isManualCheck: !!isManualCheck
                    });
                    return;
                }
            }
        }

        // Mode 4: NPC Profile Page (/npc/*)
        if (path.indexOf('/npc/') !== -1) {
            const h1 = document.querySelector('h1, .title, #title');
            let trainerName = h1 ? h1.textContent.replace(/^NPC:?\s*/i, '').trim() : '';
            if (!trainerName) {
                const bodyTxt = document.body ? (document.body.textContent || '') : '';
                const tm = bodyTxt.match(/Trainer\s+Name:\s*([^\r\n]+)/i);
                if (tm) trainerName = tm[1].trim();
            }
            const roster = typeof extractRosterFromProfileDocument === 'function'
                ? extractRosterFromProfileDocument(document)
                : [];
            if (trainerName && roster.length > 0) {
                const npcIdMatch = path.match(/\/npc\/(\d+)/i);
                const battleUrl = window.location.pathname.replace('/npc/', '/battle/trainer/');
                ipcRenderer.sendToHost('trainer-profile-synced', {
                    trainerName: trainerName,
                    npcId: npcIdMatch ? parseInt(npcIdMatch[1], 10) : null,
                    roster: roster
                });
                ipcRenderer.sendToHost('battle-opponents-detected', {
                    trainerName: trainerName,
                    trainerTitle: trainerName,
                    npcId: npcIdMatch ? parseInt(npcIdMatch[1], 10) : null,
                    roster: roster,
                    isPreparationScreen: true,
                    battleUrl: battleUrl,
                    isManualCheck: !!isManualCheck
                });
            }
        }

        // Mode 5: Full Player Profile Page (/profile/*, /user/*, or #viewuteam on page) - ONLY when user clicks "Check Active Screen"
        if (isManualCheck && (path.indexOf('/profile') !== -1 || path.indexOf('/user/') !== -1 || document.getElementById('viewuteam'))) {
            const meta = extractProfileMetadataFromContainer(document);
            if (!meta.username) {
                const pm = (window.location.pathname || '').match(/\/(?:profile\/u|user)\/([^/?#]+)/i);
                if (pm) {
                    try { meta.username = decodeURIComponent(pm[1]); } catch (_) { meta.username = pm[1]; }
                }
            }
            const roster = extractRosterFromProfileDocument(document);
            if (roster.length > 0) {
                const targetName = meta.username || 'Stalked Player';
                const bUrl = meta.battleUrl || ('/battle/user/username/' + encodeURIComponent(targetName));
                ipcRenderer.sendToHost('battle-opponents-detected', {
                    trainerName: targetName,
                    trainerTitle: targetName + "'s Profile",
                    roster: roster,
                    battleUrl: bUrl,
                    isProfileStalk: true,
                    isManualCheck: true
                });
            }
        }
    } catch (err) {
        console.warn('[PokePreload] Error detecting battle opponent:', err);
    }
}

ipcRenderer.on('click-rematch-button', () => {
    try {
        const curPath = (window.location.pathname || '').toLowerCase();
        if (curPath.indexOf('/map') !== -1 || isWildCatchContext()) {
            return;
        }
        if (curPath.indexOf('/unlock') !== -1 || curPath.indexOf('captcha') !== -1 || (typeof checkHasCaptchaElement === 'function' && checkHasCaptchaElement())) {
            if (!unlockNoticeSent) {
                unlockNoticeSent = true;
                ipcRenderer.sendToHost('unlock-detected', { path: window.location.pathname || '', url: window.location.href || '' });
            }
            return;
        }
        const allLinks = Array.from(document.querySelectorAll('a, input[type="button"], input[type="submit"], button'));
        const isChallengePage = curPath.indexOf('/challenge') !== -1 || curPath.indexOf('gmax') !== -1;
        const isTrainerPage = curPath.indexOf('/battle/trainer') !== -1 || curPath.indexOf('/battle/gym') !== -1 || curPath.indexOf('/npc/') !== -1;
        let rematchEl = null;

        // Priority 1: Match specifically the "NORMAL BATTLE" rematch link / button (Training / Trainer battles only)
        if (!isChallengePage) {
            for (let i = 0; i < allLinks.length; i++) {
                const el = allLinks[i];
                if (!isElementVisible(el) || isCatchHoneypotTrap(el)) continue;
                const txt = (el.textContent || el.value || '').trim().toLowerCase();
                if (txt.includes('normal battle')) {
                    rematchEl = el;
                    break;
                }
            }
        }

        // Priority 1b: Match "NEXT BATTLE" link / button (G-Max Challenge and Challenge Arena only)
        if (!rematchEl && !isTrainerPage) {
            for (let i = 0; i < allLinks.length; i++) {
                const el = allLinks[i];
                if (!isElementVisible(el) || isCatchHoneypotTrap(el)) continue;
                const txt = ((el.textContent || '') + ' ' + (el.value || '')).trim().toLowerCase();
                if (txt.includes('next battle') || (txt === 'next' && el.closest && el.closest('.notify_done, .alert, .notify, #bresult, div'))) {
                    rematchEl = el;
                    break;
                }
            }
        }

        // Priority 2: Match any link with /battle/trainer/ or /battle/gym/ that is NOT inverse or return
        if (!rematchEl && !isChallengePage) {
            for (let i = 0; i < allLinks.length; i++) {
                const el = allLinks[i];
                if (!isElementVisible(el) || isCatchHoneypotTrap(el)) continue;
                const txt = (el.textContent || el.value || '').trim().toLowerCase();
                const href = (el.getAttribute('href') || el.href || '').toLowerCase();
                if (txt.includes('return to trainers') || txt.includes('return') || txt.includes('inverse')) continue;
                if ((href.includes('/battle/trainer/') || href.includes('/battle/gym/')) && !href.includes('/inverse')) {
                    rematchEl = el;
                    break;
                }
            }
        }

        // Priority 2b: Match any link or button with /challenge/ that links to next battle
        if (!rematchEl && !isTrainerPage) {
            for (let i = 0; i < allLinks.length; i++) {
                const el = allLinks[i];
                if (!isElementVisible(el) || isCatchHoneypotTrap(el)) continue;
                const href = (el.getAttribute('href') || el.href || '').toLowerCase();
                const txt = ((el.textContent || '') + ' ' + (el.value || '')).trim().toLowerCase();
                if (href.includes('challenge') && (txt.includes('next') || href.includes('next') || href.includes('battle'))) {
                    rematchEl = el;
                    break;
                }
            }
        }

        console.log('[REMATCH_DISPATCHER] Rematch target resolved: ' + (rematchEl ? rematchEl.tagName + ' txt="' + ((rematchEl.textContent || rematchEl.value || '').trim()) + '" href="' + (rematchEl.getAttribute('href') || '') + '"' : 'NONE'));
        if (rematchEl) {
            rematchNavigatingUntil = Date.now() + 2500;
            resetPreloadUserTeamHealth();
            const targetHref = rematchEl.getAttribute('href') || rematchEl.href || '';
            dispatchHumanClick(rematchEl, () => {
                ipcRenderer.sendToHost('ai-battle-action-status', {
                    success: true,
                    action: 'click-rematch-button',
                    message: 'Rematch initiated'
                });
                if (targetHref && !targetHref.startsWith('#') && !targetHref.startsWith('javascript:')) {
                    setTimeout(() => {
                        if (!isGuestPageUnloading && !(typeof checkHasCaptchaElement === 'function' && checkHasCaptchaElement())) {
                            try {
                                window.location.href = targetHref;
                            } catch (_) {}
                        }
                    }, 450);
                }
            });
        } else {
            lastBroadcastBattleSig = null;
            ipcRenderer.sendToHost('ai-battle-action-status', {
                success: false,
                action: 'click-rematch-button',
                message: 'Rematch button not found on screen'
            });
        }
    } catch (_) {}
});

ipcRenderer.on('check-battle-opponents', () => {
    detectBattleOpponents(true);
    if (typeof syncEvolveCardState === 'function') {
        syncEvolveCardState(true);
    }
});

let activeBattleActionLockUntil = 0;

ipcRenderer.on('apply-ai-battle-action', (event, data) => {
    if (!data || !data.action) return;
    const sendBattleActionStatus = (payload) => {
        activeBattleActionLockUntil = 0;
        ipcRenderer.sendToHost('ai-battle-action-status', payload);
    };
    const curPath = (window.location.pathname || '').toLowerCase();
    if (curPath.indexOf('/map') !== -1 || isWildCatchContext()) {
        sendBattleActionStatus({
            success: false,
            blockedByCatch: true,
            action: data.action,
            message: 'Action ignored: Auto-Catch / Map session active.'
        });
        return;
    }
    if (typeof checkHasCaptchaElement === 'function' && checkHasCaptchaElement()) {
        console.warn('[PokePreload] Blocked apply-ai-battle-action: Captcha element present on page.');
        if (!unlockNoticeSent) {
            unlockNoticeSent = true;
            ipcRenderer.sendToHost('unlock-detected', { path: window.location.pathname || '', url: window.location.href || '' });
        }
        sendBattleActionStatus({
            success: false,
            action: data.action,
            message: 'Action Blocked: Captcha challenge active on screen.'
        });
        return;
    }
    const isInternalRetry = Boolean(data.__clickRetry || data.__submitRetry || data.__fallbackRetry);
    if (!isInternalRetry && Date.now() < activeBattleActionLockUntil) {
        ipcRenderer.sendToHost('ai-battle-action-status', {
            success: false,
            busy: true,
            action: data.action,
            message: 'Previous battle action still in progress.'
        });
        return;
    }
    const isTwoStepAction = data.action === 'select-lead-and-start' || data.action === 'switch-pokemon' || data.action === 'forfeit-battle' || data.action === 'use-battle-item';
    activeBattleActionLockUntil = Date.now() + (data.action === 'forfeit-battle' ? (data.confirmOnly ? 3600 : 6500) : (isTwoStepAction ? 2600 : 1200));
    try {
        if (data.action === 'select-lead-and-start' || data.action === 'switch-pokemon') {
            const isSwitchAction = Boolean(data.isSwitch || data.action === 'switch-pokemon');
            const teamRight = document.getElementById('teamright');
            let targetRadio = null;
            const targetName = (data.pokemonName || '').toLowerCase().trim();
            const targetClean = targetName.replace(/[^a-z0-9]/g, '');
            if (teamRight) {
                const rItems = teamRight.querySelectorAll('.battlelistitem');
                for (let i = 0; i < rItems.length; i++) {
                    const item = rItems[i];
                    const radio = item.querySelector('input[type="radio"]:not([disabled])');
                    if (!radio) continue;
                    const nameEl = item.querySelector('.batname span, .batname, h4');
                    const nameClean = nameEl ? (nameEl.textContent || '').toLowerCase().replace(/[^a-z0-9]/g, '') : '';
                    if (targetClean && nameClean && nameClean === targetClean) {
                        targetRadio = radio;
                        break;
                    }
                }
                if (!targetRadio) {
                    for (let i = 0; i < rItems.length; i++) {
                        const item = rItems[i];
                        const radio = item.querySelector('input[type="radio"]:not([disabled])');
                        if (!radio) continue;
                        const itemTxt = (item.textContent || '').toLowerCase();
                        const itemClean = itemTxt.replace(/[^a-z0-9]/g, '');
                        if (targetClean.length >= 3 && itemClean.length >= 3 && (itemTxt.indexOf(targetName) !== -1 || itemClean.indexOf(targetClean) !== -1)) {
                            targetRadio = radio;
                            break;
                        }
                    }
                }
            }
            if (!targetRadio) {
                const sBtn = document.querySelector('input[type="submit"][value*="Switch" i], button[value*="Switch" i], input[value*="Switch Pokemon" i]');
                const sForm = sBtn ? sBtn.closest('form') : document.querySelector('form[action*="switch" i], .switchform, #switchpoke');
                const switchScope = sForm || document.getElementById('switchpoke') || document.querySelector('.switchform, .switchpoke, .bench, #userteam');
                if (switchScope) {
                    const formRadios = collectBenchSwitchRadios(switchScope).filter(r => !r.disabled);
                    // Pass 1: Exact normalized name match on each bench card (including table-paired cells)
                    for (let rIdx = 0; rIdx < formRadios.length; rIdx++) {
                        const rad = formRadios[rIdx];
                        const meta = getBenchRadioCardMeta(rad, switchScope);
                        const cardClean = (meta.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                        if (targetClean && cardClean && cardClean === targetClean) {
                            targetRadio = rad;
                            break;
                        }
                    }
                    // Pass 2: Substring fallback only if exact match not found and strings are non-trivial
                    if (!targetRadio && targetClean.length >= 3) {
                        for (let rIdx = 0; rIdx < formRadios.length; rIdx++) {
                            const rad = formRadios[rIdx];
                            const meta = getBenchRadioCardMeta(rad, switchScope);
                            const cardClean = (meta.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                            if (cardClean.length >= 3 && (cardClean.indexOf(targetClean) !== -1 || targetClean.indexOf(cardClean) !== -1)) {
                                targetRadio = rad;
                                break;
                            }
                        }
                    }
                }
            }
            if (!targetRadio && !isSwitchAction) {
                const benchRadios = collectBenchSwitchRadios(document).filter(r => !r.disabled);
                for (let i = 0; i < benchRadios.length; i++) {
                    const r = benchRadios[i];
                    const meta = getBenchRadioCardMeta(r, document.body || document);
                    const pClean = (meta.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                    if (targetClean.length >= 3 && pClean.length >= 3 && (pClean === targetClean || pClean.indexOf(targetClean) !== -1)) {
                        targetRadio = r;
                        break;
                    }
                }
            }
            if (isSwitchAction && !targetRadio) {
                sendBattleActionStatus({
                    success: false,
                    action: 'switch-pokemon',
                    pokemon: data.pokemonName,
                    message: 'Switch target ' + (data.pokemonName || '') + ' not available on bench.'
                });
                return;
            }
            const isAlreadyChecked = targetRadio ? Boolean(targetRadio.checked) : false;

            const onLeadReady = () => {
                const autoStart = data.autoStart !== false;
                if (autoStart) {
                    const runSubmit = () => {
                    const inSwitchContainer = Boolean(targetRadio && (/(?:swi_pk|switch)/i.test(targetRadio.name || '') || (targetRadio.closest && (targetRadio.closest('#switchpoke') || targetRadio.closest('.switchform') || targetRadio.closest('.switchpoke') || targetRadio.closest('form[action*="switch" i]')))));
                    const isSwitchMode = Boolean(data.isSwitch || data.action === 'switch-pokemon' || (inSwitchContainer && !teamRight));
                    let startBtn = isSwitchMode ? document.querySelector('input[type="submit"][value*="Switch" i], button[value*="Switch" i], input[value*="Switch Pokemon" i]') : document.querySelector('input[type="submit"][value*="Start Battle" i], input[value*="Start Battle" i], button[type="submit"]');
                    if (startBtn && (!isElementVisible(startBtn) || isCatchHoneypotTrap(startBtn))) startBtn = null;
                    if (!startBtn) {
                        const allButtons = document.querySelectorAll('input[type="submit"], input[type="button"], button');
                        for (let b = 0; b < allButtons.length; b++) {
                            const btn = allButtons[b];
                            if (!isElementVisible(btn) || isCatchHoneypotTrap(btn)) continue;
                            const bTxt = ((btn.value || '') + ' ' + (btn.textContent || '')).toLowerCase();
                            if (bTxt.indexOf('switch') !== -1 && !isSwitchMode) continue;
                            if ((isSwitchMode && bTxt.indexOf('switch') !== -1) || (!isSwitchMode && (bTxt.indexOf('start battle') !== -1 || bTxt.indexOf('battle!') !== -1 || bTxt.indexOf('continue') !== -1))) {
                                startBtn = btn;
                                break;
                            }
                        }
                    }
                    if (!startBtn && !isSwitchMode) {
                        const fallbackSwitchBtn = document.querySelector('input[type="submit"][value*="Switch" i], button[value*="Switch" i], input[value*="Switch Pokemon" i]');
                        if (fallbackSwitchBtn && isElementVisible(fallbackSwitchBtn) && !isCatchHoneypotTrap(fallbackSwitchBtn)) {
                            startBtn = fallbackSwitchBtn;
                        }
                    }
                    if (startBtn) {
                        const startForm = startBtn.form || (targetRadio ? targetRadio.form : null);
                        let formSubmitted = false;
                        if (startForm) {
                            try { startForm.addEventListener('submit', () => { formSubmitted = true; }, { capture: true, once: true }); } catch (_) {}
                        }
                        dispatchHumanClick(startBtn, (clickRes) => {
                            if (clickRes && (clickRes.occluded || clickRes.invalidCoords)) {
                                sendBattleActionStatus({
                                    success: false,
                                    occluded: Boolean(clickRes.occluded),
                                    action: isSwitchMode ? 'switch-pokemon' : 'select-lead-and-start',
                                    pokemon: data.pokemonName,
                                    message: 'Battle submit button occluded; retrying...'
                                });
                                return;
                            }
                            if (!formSubmitted && startForm && document.contains(startForm) && typeof startForm.requestSubmit === 'function') {
                                setTimeout(() => {
                                    if (!formSubmitted && document.contains(startForm)) {
                                        try { startForm.requestSubmit(startBtn); } catch (_) {}
                                    }
                                }, 400);
                            }
                            sendBattleActionStatus({
                                success: true,
                                action: isSwitchMode ? 'switch-pokemon' : 'select-lead-and-start',
                                pokemon: data.pokemonName,
                                message: (isSwitchMode ? 'Switched to ' : 'Deployed ') + (data.pokemonName || 'Lead') + ' and started battle.'
                            });
                        });
                    } else {
                        sendBattleActionStatus({
                            success: false,
                            action: isSwitchMode ? 'switch-pokemon' : 'select-lead-and-start',
                            pokemon: data.pokemonName,
                            message: 'Start/Switch submit button not found.'
                        });
                    }
                    };
                    if (typeof data.delay === 'number' && data.delay > 0) {
                        setTimeout(runSubmit, data.delay + Math.floor(Math.random() * 60));
                    } else {
                        runSubmit();
                    }
                } else {
                    sendBattleActionStatus({
                        success: true,
                        action: 'select-lead',
                        pokemon: data.pokemonName,
                        message: 'Selected lead ' + (data.pokemonName || 'Lead')
                    });
                }
            };

            if (targetRadio && !isAlreadyChecked) {
                dispatchHumanClick(targetRadio, (radioRes) => {
                    if (radioRes && (radioRes.occluded || radioRes.invalidCoords)) {
                        sendBattleActionStatus({
                            success: false,
                            occluded: Boolean(radioRes.occluded),
                            action: isSwitchAction ? 'switch-pokemon' : 'select-lead-and-start',
                            pokemon: data.pokemonName,
                            message: 'Lead/Switch radio occluded; retrying...'
                        });
                        return;
                    }
                    targetRadio.checked = true;
                    const humanPause = 130 + Math.floor(Math.random() * 70);
                    setTimeout(onLeadReady, humanPause);
                });
            } else {
                if (targetRadio) targetRadio.checked = true;
                onLeadReady();
            }
        } else if (data.action === 'forfeit-battle') {
            const allForfeitBtns = document.querySelectorAll('input[type="submit"], input[type="button"], button, a.btn, a[href*="forfeit" i], [id*="forfeit" i], [name*="forfeit" i], [class*="forfeit" i]');
            let forfeitBtn = null;
            for (let f = 0; f < allForfeitBtns.length; f++) {
                const btn = allForfeitBtns[f];
                if (!isElementVisible(btn) || isCatchHoneypotTrap(btn)) continue;
                const bTxt = ((btn.value || '') + ' ' + (btn.textContent || '') + ' ' + (btn.id || '') + ' ' + (btn.name || '')).toLowerCase();
                if (/\bforfeit\b/i.test(bTxt)) {
                    forfeitBtn = btn;
                    break;
                }
            }
            const isBtnInViewport = (el) => {
                try {
                    if (!el || typeof el.getBoundingClientRect !== 'function' || typeof window === 'undefined') return false;
                    const r = el.getBoundingClientRect();
                    const vw = window.innerWidth || 1200;
                    const vh = window.innerHeight || 800;
                    return Boolean(r && r.width > 0 && r.height > 0 && r.top >= 45 && r.bottom <= (vh - 15) && r.left >= 4 && r.right <= (vw - 4));
                } catch (_) {
                    return false;
                }
            };
            const isOpacitySettled = (node) => {
                if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') return true;
                try {
                    let cur = node;
                    for (let depth = 0; depth < 5 && cur; depth++) {
                        const st = window.getComputedStyle(cur);
                        if (st && st.opacity !== undefined && st.opacity !== '') {
                            const op = parseFloat(st.opacity);
                            if (Number.isFinite(op) && op < 0.95) return false;
                        }
                        cur = cur.parentElement || null;
                    }
                } catch (_) {}
                return true;
            };
            const waitForStableElementRect = (el, cb, maxWaitMs = 960) => {
                if (!el || typeof el.getBoundingClientRect !== 'function') {
                    cb();
                    return;
                }
                const readRect = () => {
                    try {
                        return el.getBoundingClientRect();
                    } catch (_) {
                        return null;
                    }
                };
                let lastRect = readRect();
                let elapsed = 0;
                const stepMs = 120;
                const checkStable = () => {
                    const r = readRect();
                    const settled = Boolean(
                        r && r.width > 0 && r.height > 0 && lastRect &&
                        Math.abs(r.top - lastRect.top) <= 1.5 &&
                        Math.abs(r.left - lastRect.left) <= 1.5 &&
                        Math.abs(r.width - lastRect.width) <= 1.5 &&
                        Math.abs(r.height - lastRect.height) <= 1.5 &&
                        isOpacitySettled(el)
                    );
                    if (settled || elapsed >= maxWaitMs) {
                        cb();
                        return;
                    }
                    lastRect = r;
                    elapsed += stepMs;
                    setTimeout(checkStable, stepMs);
                };
                setTimeout(checkStable, stepMs);
            };
            const clickForfeitConfirm = (confirmBtn, retryCount = 0) => {
                waitForStableElementRect(confirmBtn, () => {
                    const targetBtn = findVisibleForfeitConfirmButton(forfeitBtn) || confirmBtn;
                    if (!targetBtn || !isElementVisible(targetBtn)) {
                        sendBattleActionStatus({
                            success: false,
                            occluded: false,
                            action: 'forfeit-battle',
                            message: 'Forfeit confirmation modal no longer visible.'
                        });
                        return;
                    }
                    const hasLayoutRect = Boolean(typeof targetBtn.getBoundingClientRect === 'function');
                    dispatchHumanClick(targetBtn, (confirmRes) => {
                        const blocked = Boolean(confirmRes && (confirmRes.occluded || confirmRes.invalidCoords || confirmRes.timedOut));
                        if (blocked) {
                            if (retryCount < 2) {
                                setTimeout(() => {
                                    const retryBtn = findVisibleForfeitConfirmButton(forfeitBtn) || targetBtn;
                                    clickForfeitConfirm(retryBtn, retryCount + 1);
                                }, 350);
                                return;
                            }
                            sendBattleActionStatus({
                                success: false,
                                occluded: Boolean(confirmRes && confirmRes.occluded),
                                action: 'forfeit-battle',
                                message: 'Forfeit confirmation occluded; retrying...'
                            });
                            return;
                        }
                        if (hasLayoutRect) {
                            setTimeout(() => {
                                const stillVisibleConfirm = findVisibleForfeitConfirmButton(forfeitBtn);
                                if (stillVisibleConfirm) {
                                    if (retryCount < 2) {
                                        clickForfeitConfirm(stillVisibleConfirm, retryCount + 1);
                                        return;
                                    }
                                    sendBattleActionStatus({
                                        success: false,
                                        occluded: false,
                                        action: 'forfeit-battle',
                                        message: 'Forfeit confirmation modal still open; retrying...'
                                    });
                                    return;
                                }
                                resetPreloadUserTeamHealth();
                                sendBattleActionStatus({
                                    success: true,
                                    occluded: false,
                                    action: 'forfeit-battle',
                                    message: 'Forfeited unwinnable battle.'
                                });
                            }, 320);
                            return;
                        }
                        resetPreloadUserTeamHealth();
                        sendBattleActionStatus({
                            success: true,
                            occluded: false,
                            action: 'forfeit-battle',
                            message: 'Forfeited unwinnable battle.'
                        });
                    }, { skipScroll: isBtnInViewport(targetBtn) });
                }, retryCount === 0 ? 960 : 360);
            };
            const existingConfirmBtn = findVisibleForfeitConfirmButton(forfeitBtn);
            if (existingConfirmBtn) {
                clickForfeitConfirm(existingConfirmBtn, 0);
            } else if (data.confirmOnly) {
                sendBattleActionStatus({
                    success: false,
                    action: 'forfeit-battle',
                    message: 'Forfeit confirmation modal no longer visible.'
                });
            } else if (forfeitBtn) {
                dispatchHumanClick(forfeitBtn, (clickRes) => {
                    if (clickRes && (clickRes.occluded || clickRes.invalidCoords)) {
                        const openConfirm = findVisibleForfeitConfirmButton(forfeitBtn);
                        if (openConfirm) {
                            clickForfeitConfirm(openConfirm, 0);
                            return;
                        }
                        sendBattleActionStatus({
                            success: false,
                            occluded: Boolean(clickRes.occluded),
                            action: 'forfeit-battle',
                            message: 'Forfeit button occluded; retrying...'
                        });
                        return;
                    }
                    const pollDelays = [260, 260, 320, 420, 500, 600];
                    let pollIdx = 0;
                    const pollForConfirmModal = () => {
                        const cBtn = findVisibleForfeitConfirmButton(forfeitBtn);
                        if (cBtn) {
                            clickForfeitConfirm(cBtn, 0);
                            return;
                        }
                        pollIdx++;
                        if (pollIdx < pollDelays.length) {
                            setTimeout(pollForConfirmModal, pollDelays[pollIdx]);
                            return;
                        }
                        const forfeitStillPresent = Boolean(
                            forfeitBtn &&
                            typeof document.contains === 'function' &&
                            document.contains(forfeitBtn) &&
                            isElementVisible(forfeitBtn)
                        );
                        if (!forfeitStillPresent) {
                            resetPreloadUserTeamHealth();
                        }
                        sendBattleActionStatus({
                            success: !forfeitStillPresent,
                            action: 'forfeit-battle',
                            message: forfeitStillPresent
                                ? 'Forfeit confirmation did not appear; retrying...'
                                : 'Forfeited unwinnable battle.'
                        });
                    };
                    setTimeout(pollForConfirmModal, pollDelays[0]);
                });
            } else {
                sendBattleActionStatus({
                    success: false,
                    action: 'forfeit-battle',
                    message: 'Forfeit button not found on screen.'
                });
            }
        } else if (data.action === 'click-battle-button') {
            const allButtons = document.querySelectorAll('input[type="submit"], input[type="button"], button, a.btn');
            let battleBtn = null;
            let sawDisabledBattleBtn = false;
            if (data.preferSkipSelection) {
                for (let b = 0; b < allButtons.length; b++) {
                    const btn = allButtons[b];
                    if (!isElementVisible(btn) || isCatchHoneypotTrap(btn)) continue;
                    const bTxt = ((btn.value || '') + ' ' + (btn.textContent || '')).toLowerCase();
                    if ((btn.disabled && bTxt.indexOf('skip') !== -1 && bTxt.indexOf('pokemon') !== -1) || (btn.disabled && /please\s+wait/i.test(bTxt))) {
                        sawDisabledBattleBtn = true;
                        continue;
                    }
                    if (bTxt.indexOf('skip') !== -1 && bTxt.indexOf('pokemon') !== -1) {
                        battleBtn = btn;
                        break;
                    }
                }
            }
            if (!battleBtn) {
                for (let b = 0; b < allButtons.length; b++) {
                    const btn = allButtons[b];
                    if (!isElementVisible(btn) || isCatchHoneypotTrap(btn)) continue;
                    if (btn.tagName.toLowerCase() === 'a') {
                        const href = (btn.getAttribute('href') || btn.href || '').toLowerCase();
                        if (href === '/' || href.indexOf('/home') !== -1 || href.indexOf('/login') !== -1) continue;
                    }
                    const bTxt = ((btn.value || '') + ' ' + (btn.textContent || '')).toLowerCase();
                    if (bTxt.indexOf('switch') !== -1) continue;
                    const isBattleLabel = (bTxt.indexOf('continue') !== -1 || bTxt.indexOf('next') !== -1 || bTxt.indexOf('battle!') !== -1 || bTxt.indexOf('start battle') !== -1);
                    if (btn.disabled && (isBattleLabel || /please\s+wait/i.test(bTxt))) {
                        sawDisabledBattleBtn = true;
                        continue;
                    }
                    if (isBattleLabel) {
                        battleBtn = btn;
                        break;
                    }
                }
            }
            if (battleBtn) {
                dispatchHumanClick(battleBtn, (clickRes) => {
                    if (clickRes && (clickRes.occluded || clickRes.invalidCoords)) {
                        sendBattleActionStatus({
                            success: false,
                            occluded: Boolean(clickRes.occluded),
                            action: 'click-battle-button',
                            message: 'Battle button occluded; retrying...'
                        });
                        return;
                    }
                    sendBattleActionStatus({
                        success: true,
                        action: 'click-battle-button',
                        message: 'Clicked ' + (battleBtn.value || battleBtn.textContent || 'Continue')
                    });
                });
            } else if (sawDisabledBattleBtn) {
                sendBattleActionStatus({
                    success: false,
                    action: 'click-battle-button',
                    buttonDisabled: true,
                    message: 'Battle button stuck disabled (Please Wait..)'
                });
            } else {
                if (!data.__clickRetry) {
                    data.__clickRetry = true;
                    setTimeout(() => {
                        if (typeof ipcRenderer !== 'undefined') {
                            ipcRenderer.emit('apply-ai-battle-action', null, data);
                        }
                    }, 220);
                    return;
                }
                sendBattleActionStatus({
                    success: false,
                    action: 'click-battle-button',
                    message: 'Waiting for Battle button...'
                });
            }
        } else if (data.action === 'execute-battle-move') {
            const rawTargetMove = (data.moveName || '').toLowerCase().trim();
            const cleanTargetMove = rawTargetMove.replace(/\s*\([a-z0-9]+\)/i, '').replace(/\s*\[[0-9]+\s*pwr\]/i, '').trim();
            let attackInputs = Array.from(document.querySelectorAll(
                'input[type="radio"][name="selected"], ' +
                'input[type="radio"][name*="attk" i], ' +
                'input[type="radio"][name*="attack" i], ' +
                'input[type="radio"][name*="move" i], ' +
                'input[type="radio"][name="action"], ' +
                'input[type="radio"][name="battleaction"]'
            ));
            if (attackInputs.length === 0) {
                const allRadios = Array.from(document.querySelectorAll('input[type="radio"]'));
                attackInputs = allRadios.filter(r => {
                    if (r.name && /switch|pokeselect|spoke|team/i.test(r.name)) return false;
                    if (r.closest && (r.closest('#teamright') || r.closest('#switchpoke') || r.closest('.switchform') || r.closest('.switchpoke') || r.closest('[id*="switch" i]') || r.closest('[class*="switch" i]'))) return false;
                    return true;
                });
            }
            let matchedInput = null;
            for (let i = 0; i < attackInputs.length; i++) {
                const inp = attackInputs[i];
                if (inp.name && /switch|pokeselect|spoke|team/i.test(inp.name)) continue;
                if (inp.closest && (inp.closest('#teamright') || inp.closest('#switchpoke') || inp.closest('.switchform') || inp.closest('.switchpoke') || inp.closest('[id*="switch" i]') || inp.closest('[class*="switch" i]'))) {
                    continue;
                }
                const box = inp.closest ? (inp.closest('div[style*="background"], div[style*="border"], td, label, div') || inp.parentElement) : inp.parentElement;
                let labelText = '';
                if (inp.labels && inp.labels.length > 0) labelText = inp.labels[0].textContent;
                else if (inp.parentElement && inp.parentElement.tagName.toLowerCase() === 'label') labelText = inp.parentElement.textContent;
                else if (box) labelText = box.textContent || '';
                else if (inp.nextSibling && inp.nextSibling.nodeType === 3) labelText = inp.nextSibling.textContent;
                else if (inp.parentElement) labelText = inp.parentElement.textContent;
                else labelText = inp.value || '';

                labelText = labelText.toLowerCase().trim();
                const cleanLabel = labelText.replace(/\s*\([a-z0-9]+\)/i, '').replace(/\s*\[[0-9]+\s*pwr\]/i, '').replace(/\s+/g, ' ').trim();

                if (cleanTargetMove && (labelText.indexOf(cleanTargetMove) !== -1 || cleanLabel.indexOf(cleanTargetMove) !== -1 || cleanTargetMove.indexOf(cleanLabel) !== -1 || (inp.value && inp.value.toLowerCase() === cleanTargetMove))) {
                    matchedInput = inp;
                    break;
                }
            }
            if (!matchedInput && attackInputs.length > 0) {
                for (let i = 0; i < attackInputs.length; i++) {
                    const inp = attackInputs[i];
                    if (inp.name && /switch|pokeselect|spoke|team/i.test(inp.name)) continue;
                    if (!inp.closest || (!inp.closest('#teamright') && !inp.closest('#switchpoke') && !inp.closest('.switchform') && !inp.closest('.switchpoke') && !inp.closest('[id*="switch" i]') && !inp.closest('[class*="switch" i]'))) {
                        matchedInput = inp;
                        break;
                    }
                }
            }

            if (matchedInput) {
                const isRadio = matchedInput.type === 'radio';
                const isAlreadyChecked = isRadio && Boolean(matchedInput.checked);

                const proceedToAttackSubmit = () => {
                    // Locate the visible, clickable DelugeRPG Attack submit button
                    let atkSubmit = null;
                    const candidates = [];
                    const searchScopes = (matchedInput && matchedInput.form) ? [matchedInput.form, document] : [document];
                    for (let sc = 0; sc < searchScopes.length; sc++) {
                        const scope = searchScopes[sc];
                        const found = Array.from(scope.querySelectorAll(
                            'input[type="submit"], button[type="submit"], input[type="button"], button, a.btn, input.btn, [role="button"]'
                        )).filter(el => {
                            if (!el) return false;
                            const t = (el.type || '').toLowerCase();
                            if (t === 'hidden' || t === 'radio' || t === 'checkbox') return false;
                            if (!isElementVisible(el) || isCatchHoneypotTrap(el)) return false;
                            if (el.tagName.toLowerCase() === 'a') {
                                const href = (el.getAttribute('href') || el.href || '').toLowerCase();
                                if (href === '/' || href.indexOf('/home') !== -1 || href.indexOf('/login') !== -1) return false;
                            }
                            const combined = ((el.value || '') + ' ' + (el.textContent || '') + ' ' + (el.name || '') + ' ' + (el.id || '')).toLowerCase();
                            if (combined.includes('switch') || combined.includes('item') || combined.includes('potion')) return false;
                            return true;
                        });
                        found.forEach(f => {
                            if (!candidates.includes(f)) candidates.push(f);
                        });

                        // 1. Explicit Attack button by value, text, name, or id
                        atkSubmit = found.find(el => {
                            const v = (el.value || '').trim().toLowerCase();
                            const txt = (el.textContent || '').trim().toLowerCase();
                            const nm = (el.name || '').trim().toLowerCase();
                            const id = (el.id || '').trim().toLowerCase();
                            return v === 'attack' || v.includes('attack') || txt === 'attack' || txt.includes('attack') || nm === 'attk' || nm.includes('attack') || id.includes('attack');
                        });
                        if (atkSubmit) break;

                        // 2. If inside the form, take the first non-switch submit button
                        if (scope === matchedInput.form && found.length > 0) {
                            atkSubmit = found.find(el => (el.type || '').toLowerCase() === 'submit' || el.tagName.toLowerCase() === 'button');
                            if (atkSubmit) break;
                        }
                    }

                    const targetForm = atkSubmit ? (atkSubmit.form || (matchedInput ? matchedInput.form : null)) : (matchedInput ? matchedInput.form : null);

                    // Forward action telemetry for verification audit
                    ipcRenderer.sendToHost('battle-action-tracked', {
                        event: 'bot-action-detail',
                        action: 'execute-battle-move',
                        targetMove: data.moveName,
                        matchedRadio: matchedInput ? `<input type="${matchedInput.type}" name="${matchedInput.name}" value="${matchedInput.value}">` : 'NONE',
                        submitBtn: atkSubmit ? `<${atkSubmit.tagName} name="${atkSubmit.name || ''}" type="${atkSubmit.type || ''}" value="${atkSubmit.value || atkSubmit.textContent || ''}" id="${atkSubmit.id || ''}">` : 'NONE',
                        targetForm: targetForm ? `id="${targetForm.id || ''}" action="${targetForm.getAttribute('action') || ''}"` : 'NONE',
                        candidates: candidates.map(c => `<${c.tagName} name="${c.name || ''}" type="${c.type || ''}" val="${c.value || c.textContent || ''}">`)
                    });

                    if (atkSubmit) {
                        let formSubmitted = false;
                        const onFormSubmit = () => { formSubmitted = true; };
                        if (targetForm) {
                            try { targetForm.addEventListener('submit', onFormSubmit, { capture: true, once: true }); } catch (_) {}
                        }

                        dispatchHumanClick(atkSubmit, (clickRes) => {
                            if (clickRes && (clickRes.occluded || clickRes.invalidCoords)) {
                                sendBattleActionStatus({
                                    success: false,
                                    occluded: Boolean(clickRes.occluded),
                                    action: 'execute-battle-move',
                                    message: 'Attack button occluded; retrying...'
                                });
                                return;
                            }
                            // Anti-replay guard: Fallback ONLY if trusted hardware click did NOT initiate submission
                            if (!formSubmitted && targetForm && typeof targetForm.requestSubmit === 'function') {
                                setTimeout(() => {
                                    if (!formSubmitted && document.contains(targetForm)) {
                                        try { targetForm.requestSubmit(atkSubmit); } catch (_) {}
                                    }
                                }, 400);
                            }
                            sendBattleActionStatus({
                                success: true,
                                action: 'execute-battle-move',
                                move: data.moveName,
                                message: 'Cast optimal move ' + (data.moveName || 'Attack')
                            });
                        });
                    } else if (targetForm) {
                        try {
                            if (typeof targetForm.requestSubmit === 'function') {
                                targetForm.requestSubmit();
                            } else {
                                targetForm.submit();
                            }
                            sendBattleActionStatus({
                                success: true,
                                action: 'execute-battle-move',
                                move: data.moveName,
                                message: 'Submitted attack form for ' + (data.moveName || 'Attack')
                            });
                        } catch (_) {
                            sendBattleActionStatus({
                                success: false,
                                action: 'execute-battle-move',
                                message: 'Could not find Attack button on screen'
                            });
                        }
                    } else {
                        // If attack button isn't immediately detected, retry once in 220ms for DOM animation
                        if (!data.__submitRetry) {
                            data.__submitRetry = true;
                            setTimeout(proceedToAttackSubmit, 220);
                            return;
                        }
                        sendBattleActionStatus({
                            success: false,
                            action: 'execute-battle-move',
                            message: 'Could not find Attack button on screen'
                        });
                    }
                };

                if (isRadio && !isAlreadyChecked) {
                    // Move needs to be selected: dispatch genuine hardware click on the radio button, wait realistic human pause, then submit
                    dispatchHumanClick(matchedInput, (radioRes) => {
                        if (radioRes && (radioRes.occluded || radioRes.invalidCoords)) {
                            sendBattleActionStatus({
                                success: false,
                                occluded: Boolean(radioRes.occluded),
                                action: 'execute-battle-move',
                                message: 'Move radio occluded; retrying...'
                            });
                            return;
                        }
                        matchedInput.checked = true;
                        const humanReactionPause = 140 + Math.floor(Math.random() * 90);
                        setTimeout(proceedToAttackSubmit, humanReactionPause);
                    });
                } else {
                    // Move is already checked: proceed directly to submit with zero unnecessary events on radio
                    if (isRadio) matchedInput.checked = true;
                    proceedToAttackSubmit();
                }
            } else {
                // Turn transition fallback: If no attack inputs, click Continue / Next (NEVER switch)
                const allButtons = document.querySelectorAll('input[type="submit"], input[type="button"], button, a.btn');
                let fallbackBtn = null;
                for (let b = 0; b < allButtons.length; b++) {
                    const btn = allButtons[b];
                    if (!isElementVisible(btn) || isCatchHoneypotTrap(btn)) continue;
                    if (btn.tagName.toLowerCase() === 'a') {
                        const href = (btn.getAttribute('href') || btn.href || '').toLowerCase();
                        if (href === '/' || href.indexOf('/home') !== -1 || href.indexOf('/login') !== -1) continue;
                    }
                    const bTxt = ((btn.value || '') + ' ' + (btn.textContent || '')).toLowerCase();
                    if (bTxt.indexOf('switch') !== -1) continue;
                    if (bTxt.indexOf('continue') !== -1 || bTxt.indexOf('next') !== -1) {
                        fallbackBtn = btn;
                        break;
                    }
                }
                if (fallbackBtn) {
                    dispatchHumanClick(fallbackBtn, (clickRes) => {
                        if (clickRes && (clickRes.occluded || clickRes.invalidCoords)) {
                            sendBattleActionStatus({
                                success: false,
                                occluded: Boolean(clickRes.occluded),
                                action: 'execute-battle-move',
                                message: 'Continue button occluded; retrying...'
                            });
                            return;
                        }
                        sendBattleActionStatus({
                            success: true,
                            action: 'execute-battle-move',
                            move: 'Continue',
                            message: 'Turn transition: Clicked ' + (fallbackBtn.value || fallbackBtn.textContent || 'Continue')
                        });
                    });
                } else {
                    // Retry once in 220ms if turn transition button is still fading in
                    if (!data.__fallbackRetry) {
                        data.__fallbackRetry = true;
                        setTimeout(() => {
                            if (typeof ipcRenderer !== 'undefined') {
                                ipcRenderer.emit('apply-ai-battle-action', null, data);
                            }
                        }, 220);
                        return;
                    }
                    sendBattleActionStatus({
                        success: false,
                        action: 'execute-battle-move',
                        message: 'Waiting for Turn Transition button...'
                    });
                }
            }
        } else if (data.action === 'use-battle-item') {
            const targetItemName = (data.itemName || 'Full Restore').toLowerCase().trim();
            let targetRadio = document.querySelector('input[type="radio"][name="selectitem"][value="fullrestore"], input[type="radio"][value="fullrestore" i], input[type="radio"][value*="restore" i]');
            if (!targetRadio) {
                const allRadios = Array.from(document.querySelectorAll('input[type="radio"]'));
                for (let r = 0; r < allRadios.length; r++) {
                    const rad = allRadios[r];
                    if (rad.name && /switch|pokeselect|spoke|team/i.test(rad.name)) continue;
                    if (rad.closest && (rad.closest('#teamright') || rad.closest('#switchpoke') || rad.closest('.switchform') || rad.closest('.switchpoke'))) continue;
                    const rVal = (rad.value || '').toLowerCase();
                    const box = rad.closest ? (rad.closest('label, td, div') || rad.parentElement) : rad.parentElement;
                    const lTxt = ((rad.labels && rad.labels[0] ? rad.labels[0].textContent : '') + ' ' + (box ? box.textContent : '') + ' ' + rVal).toLowerCase();
                    if (lTxt.includes(targetItemName) || rVal === 'fullrestore') {
                        targetRadio = rad;
                        break;
                    }
                }
            }

            const proceedToUseItemSubmit = () => {
                let useBtn = document.querySelector('input[type="submit"][name*="useitem" i], input[type="submit"][value*="Use Item" i], button[type="submit"][value*="Use Item" i], input[type="button"][value*="Use Item" i]');
                if (!useBtn) {
                    const allSubmit = Array.from(document.querySelectorAll('input[type="submit"], button[type="submit"], input[type="button"], button')).filter(el => {
                        if (!el || !isElementVisible(el) || isCatchHoneypotTrap(el)) return false;
                        const bTxt = ((el.value || '') + ' ' + (el.textContent || '')).toLowerCase().trim();
                        const bName = (el.name || '').toLowerCase().trim();
                        return bTxt === 'use item' || bTxt.includes('use item') || bName.startsWith('useitem') || bName.includes('useitem');
                    });
                    if (allSubmit.length > 0) useBtn = allSubmit[0];
                }

                const targetForm = useBtn ? (useBtn.form || (targetRadio ? targetRadio.form : null)) : (targetRadio ? targetRadio.form : null);

                if (useBtn) {
                    let formSubmitted = false;
                    if (targetForm) {
                        try { targetForm.addEventListener('submit', () => { formSubmitted = true; }, { capture: true, once: true }); } catch (_) {}
                    }
                    dispatchHumanClick(useBtn, (clickRes) => {
                        if (clickRes && (clickRes.occluded || clickRes.invalidCoords)) {
                            sendBattleActionStatus({
                                success: false,
                                occluded: Boolean(clickRes.occluded),
                                action: 'use-battle-item',
                                message: 'Use Item button occluded; retrying...'
                            });
                            return;
                        }
                        if (!formSubmitted && targetForm && typeof targetForm.requestSubmit === 'function') {
                            setTimeout(() => {
                                if (!formSubmitted && document.contains(targetForm)) {
                                    try { targetForm.requestSubmit(useBtn); } catch (_) {}
                                }
                            }, 400);
                        }
                        sendBattleActionStatus({
                            success: true,
                            action: 'use-battle-item',
                            item: data.itemName || 'Full Restore',
                            message: 'Used ' + (data.itemName || 'Full Restore') + ' to recover HP.'
                        });
                    });
                } else {
                    sendBattleActionStatus({
                        success: false,
                        action: 'use-battle-item',
                        message: 'Could not find Use Item button on screen'
                    });
                }
            };

            if (targetRadio && !targetRadio.checked) {
                dispatchHumanClick(targetRadio, (radioRes) => {
                    if (radioRes && (radioRes.occluded || radioRes.invalidCoords)) {
                        sendBattleActionStatus({
                            success: false,
                            occluded: Boolean(radioRes.occluded),
                            action: 'use-battle-item',
                            message: 'Item radio occluded; retrying...'
                        });
                        return;
                    }
                    targetRadio.checked = true;
                    const humanPause = 140 + Math.floor(Math.random() * 80);
                    setTimeout(proceedToUseItemSubmit, humanPause);
                });
            } else {
                if (targetRadio) targetRadio.checked = true;
                proceedToUseItemSubmit();
            }
        }
    } catch (err) {
        console.warn('[AI Action Error]:', err);
        try {
            sendBattleActionStatus({
                success: false,
                action: (data && data.action) || 'battle-action',
                message: 'Action failed: ' + (err && err.message ? err.message : String(err))
            });
        } catch (_) {}
    }
});

function findVisibleForfeitConfirmButton(excludeEl = null) {
    const dialogSelector = '.modal, .modal-dialog, .modal-content, .ui-dialog, .jconfirm, .jconfirm-box, .swal2-container, .swal2-popup, .bootbox, [role="dialog"], [role="alertdialog"], .dialog, .popup, .confirm-dialog, .confirmation, #confirm, #dialog';
    const btnSelector = 'button, input[type="submit"], input[type="button"], a.btn, a[role="button"], [role="button"]';
    const skipNegativeRe = /^(no|cancel|close|x|back|stay)$/i;
    const getBtnLabel = (el) => ((el.value || '') + ' ' + (el.textContent || '')).replace(/\s+/g, ' ').trim();
    const isValidCandidate = (cBtn) => {
        if (!cBtn || cBtn === excludeEl) return false;
        if (cBtn.disabled) return false;
        if (!isElementVisible(cBtn) || isCatchHoneypotTrap(cBtn)) return false;
        const lbl = getBtnLabel(cBtn);
        if (!lbl || skipNegativeRe.test(lbl)) return false;
        return true;
    };
    try {
        const dialogs = document.querySelectorAll(dialogSelector);
        for (let di = 0; di < dialogs.length; di++) {
            const dlg = dialogs[di];
            if (!dlg || typeof dlg.querySelectorAll !== 'function' || !isElementVisible(dlg)) continue;
            const dTxt = (dlg.textContent || '').replace(/\s+/g, ' ').trim();
            if (!/leave\s+this\s+battle|cannot\s+be\s+undone|want\s+to\s+forfeit|are\s+you\s+sure|confirmation/i.test(dTxt)) continue;
            const dlgBtns = dlg.querySelectorAll(btnSelector);
            let dlgFallback = null;
            for (let bi = 0; bi < dlgBtns.length; bi++) {
                const cBtn = dlgBtns[bi];
                if (!isValidCandidate(cBtn)) continue;
                const cTxt = getBtnLabel(cBtn);
                if (/^(yes\s*,?\s*i\s*am|yes|confirm|confirm\s+forfeit|ok|leave)$/i.test(cTxt) || /\byes\s*,?\s*i\s*am\b/i.test(cTxt)) {
                    return cBtn;
                }
                if (!dlgFallback && /\b(yes|confirm|forfeit|leave)\b/i.test(cTxt)) {
                    dlgFallback = cBtn;
                }
            }
            if (dlgFallback) return dlgFallback;
        }
    } catch (_) {}
    const pageBtns = document.querySelectorAll(btnSelector);
    const bodyTxt = (document.body && (document.body.textContent || document.body.innerText)) ? (document.body.textContent || document.body.innerText) : '';
    const hasConfirmCopy = /leave\s+this\s+battle|cannot\s+be\s+undone|want\s+to\s+forfeit/i.test(bodyTxt);
    let phraseFallback = null;
    let contextFallback = null;
    let explicitExcludeFallback = null;
    for (let pb = 0; pb < pageBtns.length; pb++) {
        const cBtn = pageBtns[pb];
        if (!isValidCandidate(cBtn)) continue;
        const cTxt = getBtnLabel(cBtn);
        if (/^(yes\s*,?\s*i\s*am|yes\s*,?\s*leave|confirm\s+forfeit)$/i.test(cTxt)) {
            return cBtn;
        }
        if (!phraseFallback && /\byes\s*,?\s*i\s*am\b/i.test(cTxt)) {
            phraseFallback = cBtn;
        }
        if (hasConfirmCopy && !contextFallback && (/^(yes|confirm|ok|leave)$/i.test(cTxt) || /\b(yes\s*,?\s*i\s*am|confirm\s+forfeit)\b/i.test(cTxt))) {
            contextFallback = cBtn;
        }
        if (excludeEl && !explicitExcludeFallback && /\b(yes|confirm|forfeit)\b/i.test(cTxt)) {
            explicitExcludeFallback = cBtn;
        }
    }
    return phraseFallback || contextFallback || explicitExcludeFallback || null;
}

// --- 7. LIVE PLAYER SCOUT ENGINE ---
function extractRosterFromProfileJson(data) {
    if (!data || !data.team || data.team === 'nodisplay' || data.status === 'noteam') return [];
    const roster = [];
    const teamArr = Array.isArray(data.team) ? data.team : Object.values(data.team);
    for (let i = 0; i < teamArr.length; i++) {
        const m = teamArr[i];
        if (!m || !m.name) continue;
        const types = [];
        if (m.type1 && m.type1 !== 0 && m.type1 !== '0') {
            const t1 = String(m.type1).trim();
            if (t1) types.push(t1.charAt(0).toUpperCase() + t1.slice(1).toLowerCase());
        }
        if (m.type2 && m.type2 !== 0 && m.type2 !== '0') {
            const t2 = String(m.type2).trim();
            if (t2) {
                const normT2 = t2.charAt(0).toUpperCase() + t2.slice(1).toLowerCase();
                if (types.indexOf(normT2) === -1) types.push(normT2);
            }
        }
        const level = parseInt(String(m.level || '100').replace(/,/g, ''), 10) || 100;
        const moves = [m.attack1, m.attack2, m.attack3, m.attack4]
            .map(a => (a ? String(a).trim() : ''))
            .filter(Boolean);
        roster.push({
            name: String(m.name).trim(),
            types: types.length > 0 ? types : ['Normal'],
            level: level,
            sprite: m.img_loc || '',
            moves: moves
        });
    }
    return roster;
}

function extractMovesFromCardElement(cardEl) {
    const moves = [];
    if (!cardEl || !cardEl.querySelectorAll) return moves;

    const moveEls = cardEl.querySelectorAll('.attk div, .moves div, .moves span, .moves li, a[href*="/moves/"]');
    for (let m = 0; m < moveEls.length; m++) {
        const mv = (moveEls[m].textContent || '').trim();
        if (mv && moves.indexOf(mv) === -1) moves.push(mv);
    }
    if (moves.length >= 2) return moves;

    const allBlocks = cardEl.querySelectorAll('div, td, p, span, li, b');
    for (let k = 0; k < allBlocks.length; k++) {
        const txt = (allBlocks[k].innerText || allBlocks[k].textContent || '').trim();
        if (/^moves\b/i.test(txt)) {
            const lines = txt.split(/[\r\n]+/).map(s => s.trim()).filter(Boolean);
            for (let l = 1; l < lines.length; l++) {
                const mName = lines[l];
                if (mName && !/^moves\b/i.test(mName) && moves.indexOf(mName) === -1) {
                    moves.push(mName);
                }
            }
            if (moves.length >= 2) break;
        }
    }
    return moves;
}

function extractRosterFromProfileDocument(doc) {
    if (!doc || !doc.querySelectorAll) return [];
    const roster = [];

    // 1. DelugeRPG Player Profile Team (#viewuteam li.viewuteammember inside #DModal or /profile/*)
    const uTeamItems = doc.querySelectorAll('#viewuteam li, .viewuteammember');
    if (uTeamItems && uTeamItems.length > 0) {
        for (let i = 0; i < uTeamItems.length; i++) {
            const li = uTeamItems[i];
            const h4 = li.querySelector('.name h4, h4');
            const img = li.querySelector('.name img, img');
            const name = (h4 ? h4.textContent.trim() : '') || (img ? (img.getAttribute('alt') || img.getAttribute('title') || '').trim() : '');
            if (!name) continue;

            const types = [];
            const tBtns = li.querySelectorAll('i.tbtn');
            for (let j = 0; j < tBtns.length; j++) {
                let t = tBtns[j].getAttribute('title');
                if (!t) {
                    const cls = tBtns[j].className || '';
                    const cm = cls.match(/tbtn-([a-z]+)/i);
                    if (cm && cm[1].toLowerCase() !== 'mini') t = cm[1];
                }
                if (t) {
                    const normT = t.trim().charAt(0).toUpperCase() + t.trim().slice(1).toLowerCase();
                    if (types.indexOf(normT) === -1) types.push(normT);
                }
            }
            if (types.length === 0 && li.className) {
                const clm = li.className.match(/typeclr-([a-z]+)/i);
                if (clm) {
                    types.push(clm[1].charAt(0).toUpperCase() + clm[1].slice(1).toLowerCase());
                }
            }

            let level = 100;
            const txt = li.textContent || '';
            const lm = txt.match(/Level:\s*([0-9,]+)/i);
            if (lm) {
                const parsedLvl = parseInt(lm[1].replace(/,/g, ''), 10);
                if (!isNaN(parsedLvl)) level = parsedLvl;
            }

            const sprite = img ? (img.getAttribute('src') || '') : '';
            const moves = [];
            const moveDivs = li.querySelectorAll('.attk div');
            for (let m = 0; m < moveDivs.length; m++) {
                const mv = (moveDivs[m].textContent || '').trim();
                if (mv) moves.push(mv);
            }

            roster.push({
                name: name,
                types: types.length > 0 ? types : ['Normal'],
                level: level,
                sprite: sprite,
                moves: moves
            });
        }
        if (roster.length > 0) return roster;
    }

    // 2. Post-Battle / Profile Tables (.viewpoketable)
    const tables = doc.querySelectorAll('.viewpoketable');
    if (tables && tables.length > 0) {
        for (let i = 0; i < tables.length; i++) {
            const tbl = tables[i];
            const h4 = tbl.querySelector('h4');
            const name = h4 ? h4.textContent.trim() : '';
            if (!name) continue;

            const types = [];
            const typeBtns = tbl.querySelectorAll('.itype i.tbtn, i.tbtn');
            for (let j = 0; j < typeBtns.length; j++) {
                const t = typeBtns[j].getAttribute('title');
                if (t && types.indexOf(t) === -1) types.push(t);
            }

            let level = 100;
            const bEls = tbl.querySelectorAll('b');
            for (let b = 0; b < bEls.length; b++) {
                if (bEls[b].textContent.indexOf('Level:') !== -1 && bEls[b].nextSibling) {
                    const lNum = parseInt(bEls[b].nextSibling.textContent.trim().replace(/,/g, ''), 10);
                    if (!isNaN(lNum)) level = lNum;
                }
            }

            const img = tbl.querySelector('.vpname img, img');
            const sprite = img ? (img.getAttribute('src') || '') : '';

            const moves = [];
            const moveDivs = tbl.querySelectorAll('.attk div');
            for (let m = 0; m < moveDivs.length; m++) {
                const mv = (moveDivs[m].textContent || '').trim();
                if (mv) moves.push(mv);
            }

            roster.push({
                name: name,
                types: types.length > 0 ? types : ['Normal'],
                level: level,
                sprite: sprite,
                moves: moves
            });
        }
        if (roster.length > 0) return roster;
    }

    // 2.5 DelugeRPG In-Game Profile Modal Cards (e.g. Trainer Profile in #DModal / #DMbody)
    const modalCards = doc.querySelectorAll ? doc.querySelectorAll('#DMbody > div > div, #DMbody .row > div, #DModal .modal-body > div > div, .modal-body div[style*="background"], div[style*="background-color"][style*="border"]') : [];
    if (modalCards && modalCards.length > 0) {
        for (let i = 0; i < modalCards.length; i++) {
            const card = modalCards[i];
            const img = card.querySelector('img');
            const tBtns = card.querySelectorAll('i.tbtn, .tbtn, span.type');
            if (!img || tBtns.length === 0) continue;

            let pName = '';
            const nameEl = card.querySelector('h4, .name, .nnfield, [data-name]');
            if (nameEl) pName = (nameEl.getAttribute('data-name') || nameEl.textContent || '').trim();
            if (!pName && img) pName = (img.getAttribute('alt') || img.getAttribute('title') || '').trim();
            if (!pName) {
                const lines = (card.textContent || '').split(/[\r\n]+/).map(s => s.trim()).filter(Boolean);
                if (lines.length > 0) pName = lines[0];
            }
            if (!pName) continue;

            const types = [];
            for (let j = 0; j < tBtns.length; j++) {
                const t = tBtns[j].getAttribute('title') || tBtns[j].textContent.trim();
                if (t && types.indexOf(t) === -1) types.push(t);
            }

            let level = 100;
            const txt = card.textContent || '';
            const lm = txt.match(/Level:\s*([0-9,]+)/i);
            if (lm) level = parseInt(lm[1].replace(/,/g, ''), 10);

            const cardMoves = extractMovesFromCardElement(card);
            const sprite = img ? (img.getAttribute('src') || '') : '';

            roster.push({
                name: pName,
                types: types.length > 0 ? types : ['Normal'],
                level: level,
                sprite: sprite,
                moves: cardMoves
            });
            if (roster.length >= 6) break;
        }
        if (roster.length > 0) return roster;
    }

    // 3. Team Editor / Indbox Cards (#teamlist li, .indbox)
    const items = doc.querySelectorAll('#teamlist li, .indbox');
    if (items && items.length > 0) {
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            const nameEl = item.querySelector('.name, h4, .smallcaps');
            const name = nameEl ? nameEl.textContent.trim() : '';
            if (!name) continue;

            const types = [];
            const row = item.querySelector('.row');
            if (row && row.getAttribute('data-pktype')) {
                types.push(row.getAttribute('data-pktype'));
            }
            const tBtns = item.querySelectorAll('i.tbtn');
            for (let j = 0; j < tBtns.length; j++) {
                const t = tBtns[j].getAttribute('title');
                if (t && types.indexOf(t) === -1) types.push(t);
            }

            let level = 100;
            const text = item.textContent || '';
            const m = text.match(/Level:\s*([0-9,]+)/i);
            if (m) level = parseInt(m[1].replace(/,/g, ''), 10);

            const img = item.querySelector('img');
            const sprite = img ? (img.getAttribute('src') || '') : '';

            const cardMoves = extractMovesFromCardElement(item);

            roster.push({
                name: name,
                types: types.length > 0 ? types : ['Normal'],
                level: level,
                sprite: sprite,
                moves: cardMoves
            });
        }
        if (roster.length > 0) return roster;
    }

    // 4. Battle List Items (.battlelistitem, .pokemon)
    const pokes = doc.querySelectorAll('.battlelistitem, .pokemon');
    if (pokes && pokes.length > 0) {
        for (let i = 0; i < pokes.length; i++) {
            const el = pokes[i];
            const nameEl = el.querySelector('.batname span, .smallcaps, h4');
            const name = nameEl ? nameEl.textContent.trim() : '';
            if (!name) continue;

            const types = [];
            const tBtns = el.querySelectorAll('i.tbtn');
            for (let j = 0; j < tBtns.length; j++) {
                const t = tBtns[j].getAttribute('title');
                if (t && types.indexOf(t) === -1) types.push(t);
            }

            const cardMoves = extractMovesFromCardElement(el);
            const img = el.querySelector('img');
            const sprite = img ? (img.getAttribute('src') || '') : '';

            roster.push({
                name: name,
                types: types.length > 0 ? types : ['Normal'],
                level: 100,
                sprite: sprite,
                moves: cardMoves
            });
        }
    }

    return roster;
}

async function scoutPlayerByUsername(rawUser, profileId, isFromScreenCheck) {
    const cleanUser = (rawUser || '').trim();
    if (!cleanUser) return;
    try {
        console.log('[PokePreload] Scouting player roster for:', cleanUser);
        if (!isFromScreenCheck) {
            ipcRenderer.sendToHost('player-scout-status', { step: 'fetching', message: `Scouting ${cleanUser}...` });
        }

        // 1. Check if the currently open #DModal already has this player's team in DOM
        const dModal = document.getElementById('DModal') || document.getElementById('DMbody');
        if (dModal && isProfileModalOpen(dModal)) {
            const meta = extractProfileMetadataFromContainer(dModal);
            if (meta.username && meta.username.toLowerCase() === cleanUser.toLowerCase()) {
                const domRoster = extractRosterFromProfileDocument(dModal);
                if (domRoster.length > 0) {
                    const bUrl = meta.battleUrl || ('/battle/user/username/' + encodeURIComponent(meta.username));
                    if (isFromScreenCheck) {
                        ipcRenderer.sendToHost('battle-opponents-detected', {
                            trainerName: meta.username,
                            trainerTitle: meta.username + "'s Profile",
                            roster: domRoster,
                            battleUrl: bUrl,
                            isProfileStalk: true,
                            isManualCheck: true
                        });
                    } else {
                        ipcRenderer.sendToHost('player-scouted-roster', {
                            username: meta.username,
                            roster: domRoster,
                            battleUrl: bUrl
                        });
                    }
                    return;
                }
            }
        }

        // 2. Try DelugeRPG AJAX Profile JSON endpoint (/ajax/profile/u/<username>)
        const endpoints = [];
        if (profileId) endpoints.push(`/ajax/profile/uid/${encodeURIComponent(profileId)}`);
        endpoints.push(`/ajax/profile/u/${encodeURIComponent(cleanUser)}`);
        endpoints.push(`/profile/u/${encodeURIComponent(cleanUser)}`);
        endpoints.push(`/user/${encodeURIComponent(cleanUser)}`);

        let lastStatus = 0;
        for (let i = 0; i < endpoints.length; i++) {
            const url = endpoints[i];
            try {
                const res = await fetch(url, {
                    credentials: 'include',
                    headers: { 'X-Requested-With': 'XMLHttpRequest' }
                });
                if (!res || !res.ok) {
                    if (res) lastStatus = res.status;
                    continue;
                }
                const text = await res.text();
                if (!text) continue;

                // Attempt JSON parse first (for /ajax/profile/*)
                if (text.trim().charAt(0) === '{') {
                    try {
                        const json = JSON.parse(text);
                        if (json.status === 'nouser' || json.status === 'invalid') {
                            ipcRenderer.sendToHost('player-scout-status', { step: 'error', message: `Player "${cleanUser}" not found.` });
                            return;
                        }
                        if (json.team === 'nodisplay' || json.status === 'noteam') {
                            ipcRenderer.sendToHost('player-scout-status', { step: 'error', message: `No active team displayed on ${cleanUser}'s profile.` });
                            return;
                        }
                        const jsonRoster = extractRosterFromProfileJson(json);
                        if (jsonRoster.length > 0) {
                            const resolvedName = json.username || cleanUser;
                            const bUrl = '/battle/user/username/' + encodeURIComponent(resolvedName);
                            if (isFromScreenCheck) {
                                ipcRenderer.sendToHost('battle-opponents-detected', {
                                    trainerName: resolvedName,
                                    trainerTitle: resolvedName + "'s Profile",
                                    roster: jsonRoster,
                                    battleUrl: bUrl,
                                    isProfileStalk: true,
                                    isManualCheck: true
                                });
                            } else {
                                ipcRenderer.sendToHost('player-scouted-roster', {
                                    username: resolvedName,
                                    roster: jsonRoster,
                                    battleUrl: bUrl
                                });
                            }
                            return;
                        }
                    } catch (_) {}
                }

                // Attempt HTML DOM parse (for /profile/u/*, /user/*, or mocked HTML responses)
                const doc = new DOMParser().parseFromString(text, 'text/html');
                const roster = extractRosterFromProfileDocument(doc);
                if (roster.length > 0) {
                    const meta = extractProfileMetadataFromContainer(doc);
                    const resolvedName = meta.username || cleanUser;
                    const bUrl = meta.battleUrl || ('/battle/user/username/' + encodeURIComponent(resolvedName));
                    if (isFromScreenCheck) {
                        ipcRenderer.sendToHost('battle-opponents-detected', {
                            trainerName: resolvedName,
                            trainerTitle: resolvedName + "'s Profile",
                            roster: roster,
                            battleUrl: bUrl,
                            isProfileStalk: true,
                            isManualCheck: true
                        });
                    } else {
                        ipcRenderer.sendToHost('player-scouted-roster', {
                            username: resolvedName,
                            roster: roster,
                            battleUrl: bUrl
                        });
                    }
                    return;
                }
            } catch (_) {}
        }

        if (lastStatus === 404) {
            ipcRenderer.sendToHost('player-scout-status', { step: 'error', message: `Player "${cleanUser}" not found (${lastStatus}).` });
        } else {
            ipcRenderer.sendToHost('player-scout-status', { step: 'error', message: `No active team displayed on ${cleanUser}'s profile.` });
        }
    } catch (err) {
        console.error('[PokePreload] Scout player error:', err);
        ipcRenderer.sendToHost('player-scout-status', { step: 'error', message: `Scout error: ${err.message}` });
    }
}

ipcRenderer.on('scout-player-roster', async (event, data) => {
    const rawUser = (data && data.username || '').trim();
    if (!rawUser) return;
    await scoutPlayerByUsername(rawUser, null, false);
});

window.addEventListener('DOMContentLoaded', () => {
    if (typeof pruneExpiredGuestSessionFlags === 'function') pruneExpiredGuestSessionFlags();
    const path = (window.location.pathname || '').toLowerCase();
    if (path === '/team' || path === '/team/') {
        try {
            const teamIds = [];
            const seenTeamIds = new Set();
            const teamLinks = document.querySelectorAll('a[href*="/team/replace/"], a[href*="/team/move/up/"], a[href*="/team/move/down/"]');
            for (let i = 0; i < teamLinks.length && teamIds.length < 6; i++) {
                const href = teamLinks[i].getAttribute('href') || '';
                const m = href.match(/\/team\/(?:replace|move\/(?:up|down))\/([A-Za-z0-9_-]{3,32})/i);
                if (m && m[1] && !seenTeamIds.has(m[1])) {
                    seenTeamIds.add(m[1]);
                    teamIds.push(m[1]);
                }
            }
            if (teamIds.length === 0) {
                const teamScope = document.querySelector('#yourteam, .yourteam, .teamwrap, main') || document;
                const evolveLinks = teamScope.querySelectorAll('a[href*="/pokemon/evolve/"]');
                for (let i = 0; i < evolveLinks.length && teamIds.length < 6; i++) {
                    const href = evolveLinks[i].getAttribute('href') || '';
                    const m = href.match(/\/pokemon\/evolve\/([A-Za-z0-9_-]{3,32})/i);
                    if (m && m[1] && !seenTeamIds.has(m[1])) {
                        seenTeamIds.add(m[1]);
                        teamIds.push(m[1]);
                    }
                }
            }
            if (teamIds.length > 0 && typeof ipcRenderer !== 'undefined' && typeof ipcRenderer.sendToHost === 'function') {
                ipcRenderer.sendToHost('current-team-synced', { ids: teamIds, source: '/team' });
            }
        } catch (_) {}
    }
    if (path.indexOf('/team/edit') !== -1) {
        injectTeamSaveSpy();
        try {
            const pending = sessionStorage.getItem('deluge_pending_team_slots');
            if (pending) {
                sessionStorage.removeItem('deluge_pending_team_slots');
                const parsed = JSON.parse(pending);
                const ids = parsed.ids || (Array.isArray(parsed) ? parsed : []);
                const pokes = parsed.pokemons || [];
                const isFresh = Boolean(parsed && parsed.timestamp && (Date.now() - parsed.timestamp) < 60000);
                if (isFresh && Array.isArray(ids) && ids.length > 0) {
                    executeSlotAssignment(ids, pokes);
                }
            }
        } catch (_) {}
    }

    const isBattleOrChallenge = path.indexOf('/battle') !== -1 ||
                                path.indexOf('/challenge') !== -1 ||
                                path.indexOf('/arena') !== -1 ||
                                path.indexOf('/npc') !== -1 ||
                                path.indexOf('/gym') !== -1;
    if (isBattleOrChallenge && !isWildCatchContext()) {
        detectBattleOpponents(false);
        setTimeout(() => { if (!isWildCatchContext()) detectBattleOpponents(false); }, 300);
        setTimeout(() => { if (!isWildCatchContext()) detectBattleOpponents(false); }, 800);
        setTimeout(() => { if (!isWildCatchContext()) detectBattleOpponents(false); }, 1500);
    }
});

// Real-Time Continuous Battle Telemetry Sensor (500ms interval + click responsive)
function runRealtimeBattleSensors() {
    try {
        if (Date.now() < activeBattleActionLockUntil) {
            return;
        }
        const path = (window.location.pathname || '').toLowerCase();
        if (path.indexOf('/map') !== -1 || path.indexOf('/login') !== -1 || isWildCatchContext()) {
            if (isWildCatchContext()) lastBroadcastBattleSig = null;
            return;
        }
        const isBattlePath = path.indexOf('/battle') !== -1 ||
                             path.indexOf('/challenge') !== -1 ||
                             path.indexOf('/arena') !== -1 ||
                             path.indexOf('/npc') !== -1 ||
                             path.indexOf('/gym') !== -1;
        if (!isBattlePath) {
            const hasBattleDom = !!(document.getElementById('teamleft') ||
                                    document.getElementById('opponent') ||
                                    document.querySelector('form[action*="battle"]'));
            if (!hasBattleDom) return;
        }
        detectBattleOpponents(false);
    } catch (_) {}
}

setInterval(runRealtimeBattleSensors, 500);

// Battle sensors evaluated continuously on 500ms interval without click-triggered reflows

// --- 7. LIVE EVOLVE CARD DETECTOR ---
let lastEvolveCardSignature = null;
let lastClickedPokemonInfo = null;
let lastEvolveAttemptPokemonId = '';

function extractMoveNameFromCheckbox(cb, container) {
    let name = '';
    if (cb.value && cb.value !== 'on' && cb.value !== '1' && !/^\d+$/.test(cb.value)) {
        name = cb.value;
    }
    if (!name && cb.id) {
        const lbl = (container || document).querySelector(`label[for="${cb.id}"]`);
        if (lbl) name = (lbl.textContent || '').trim();
    }
    if (!name && cb.parentElement) {
        name = (cb.parentElement.textContent || '').trim();
    }
    if (!name && cb.nextSibling) {
        name = (cb.nextSibling.textContent || '').trim();
    }
    name = name.replace(/^[\s\d\.\-\(\)]+/, '')
               .replace(/\s*\([A-Za-z0-9\s/+\-%]+\)\s*$/, '')
               .replace(/\s*\[[A-Za-z0-9\s/+\-%]+\]\s*$/, '')
               .replace(/\s*-\s*[A-Za-z0-9\s/+\-%]+$/, '')
               .replace(/[\r\n]+/g, ' ')
               .trim();
    return name;
}

window.addEventListener('click', (e) => {
    try {
        const t = e.target;
        if (!t) return;
        const link = (t.closest && t.closest('a, button, input[type="button"], input[type="submit"], [onclick]')) || t;
        if (link.closest && link.closest('#DModal, #DMbody, #delugemodal, .modal')) return;
        const txt = (link.textContent || link.value || '').trim().toUpperCase();
        if (txt === 'EVOLVE' || txt === 'CHANGE MOVES') {
            const card = (link.closest && link.closest('.row, div[data-pkid], .userpoke, .poke-card, tr, .prow, .pkmn'));
            if (card) {
                const pInfo = {
                    name: '',
                    variant: 'Normal',
                    level: 50,
                    types: [],
                    currentMoves: []
                };
                const nameEl = card.querySelector('h2, h3, h4, .name, strong, b, [data-name]');
                if (nameEl) {
                    pInfo.name = (nameEl.getAttribute && nameEl.getAttribute('data-name')) || nameEl.textContent.trim();
                }
                if (!pInfo.name) {
                    const textLines = (card.textContent || '').split(/[\r\n]+/);
                    for (let i = 0; i < textLines.length; i++) {
                        const l = textLines[i].trim();
                        if (l && !/^(level|exp|evolve|in team|add to team|change moves|trade|quick trade|release|close)/i.test(l)) {
                            pInfo.name = l;
                            break;
                        }
                    }
                }
                if (!pInfo.name || /^(close\s*evolve|evolve|close|cancel|submit)$/i.test(pInfo.name.trim())) {
                    return;
                }
                const lvMatch = (card.textContent || '').match(/level:?\s*(\d+)/i);
                if (lvMatch) pInfo.level = parseInt(lvMatch[1], 10);

                const typeEls = card.querySelectorAll('i.tbtn, .tbtn, span.type, [class*="type-"]');
                for (let i = 0; i < typeEls.length; i++) {
                    const tName = typeEls[i].getAttribute('title') || typeEls[i].textContent.trim();
                    if (tName && pInfo.types.indexOf(tName) === -1) pInfo.types.push(tName);
                }

                pInfo.sourceName = pInfo.name;
                lastClickedPokemonInfo = pInfo;
            }
        }
    } catch (_) {}
}, true);

function getRadioOptionText(radio, modalContainer) {
    if (!radio) return '';
    if (radio.id && modalContainer) {
        const lbl = modalContainer.querySelector(`label[for="${radio.id}"]`);
        if (lbl) {
            const txt = (lbl.textContent || '').trim();
            if (txt) return txt;
        }
    }
    // Check closest label or container if it wraps ONLY this radio button
    let p = radio.parentElement;
    while (p && p !== modalContainer && p !== document.body) {
        const pTag = (p.tagName || '').toLowerCase();
        if (pTag === 'form' || pTag === 'table' || pTag === 'body') break;
        const radiosInP = p.querySelectorAll ? p.querySelectorAll('input[type="radio"]') : [];
        if (radiosInP.length === 1 && (pTag === 'label' || pTag === 'div' || pTag === 'p' || pTag === 'tr' || pTag === 'li')) {
            let pText = (p.textContent || '').trim();
            pText = pText.replace(/\b(Evolve|Close|Cancel|Submit)\b/ig, '').trim();
            if (pText.length > 2) return pText;
        }
        p = p.parentElement;
    }
    let sib = radio.nextSibling;
    let sibText = '';
    while (sib) {
        if (sib.nodeType === 1) {
            const sTag = (sib.tagName || '').toLowerCase();
            if (sTag === 'input' || sTag === 'button' || sTag === 'form' || sTag === 'table' || sTag === 'hr' || sTag === 'div' || sTag === 'p' || sTag === 'tr' || sTag === 'ul' || sTag === 'li') break;
            if (sib.querySelector && sib.querySelector('input, button, select, [type="radio"]')) break;
            if (sTag === 'br' && sibText.trim().length > 0) break;
            sibText += ' ' + (sib.textContent || '');
        } else if (sib.nodeType === 3) {
            sibText += ' ' + (sib.nodeValue || '');
        }
        sib = sib.nextSibling;
    }
    const cleanSib = sibText.trim();
    if (cleanSib) return cleanSib;

    if (radio.value && radio.value !== 'on' && radio.value !== '1' && radio.value !== 'true') {
        return radio.value.trim();
    }
    return '';
}

async function humanClickElementVerified(el, opts) {
    if (!el) return false;
    if (typeof checkHasCaptchaElement === 'function' && checkHasCaptchaElement()) return false;
    let clickFired = false;
    const onNativeClick = () => { clickFired = true; };
    try {
        if (typeof el.addEventListener === 'function') {
            el.addEventListener('click', onNativeClick, { once: true, capture: true });
        }
    } catch (_) {}
    await new Promise(resolve => dispatchHumanClick(el, resolve, opts));
    await new Promise(resolve => setTimeout(resolve, 95));
    try {
        if (typeof el.removeEventListener === 'function') {
            el.removeEventListener('click', onNativeClick, { capture: true });
        }
    } catch (_) {}
    // Retry cleanly with genuine hardware input only; never emit untrusted el.click()
    if (!clickFired && el.isConnected && !(typeof checkHasCaptchaElement === 'function' && checkHasCaptchaElement())) {
        const retryWait = (typeof getGaussianDelay === 'function') ? getGaussianDelay(130, 30, 85) : 120;
        await new Promise(resolve => setTimeout(resolve, retryWait));
        await new Promise(resolve => dispatchHumanClick(el, resolve, opts));
    }
    return true;
}

async function toggleMoveCheckboxCleanly(cb, shouldCheck) {
    if (!cb) return false;
    if (typeof checkHasCaptchaElement === 'function' && checkHasCaptchaElement()) return false;
    const targetState = Boolean(shouldCheck);
    if (Boolean(cb.checked) === targetState) return true;

    await new Promise(resolve => dispatchHumanClick(cb, resolve, { skipScroll: true }));
    await new Promise(resolve => setTimeout(resolve, 95));

    if (Boolean(cb.checked) !== targetState && cb.isConnected && !(typeof checkHasCaptchaElement === 'function' && checkHasCaptchaElement())) {
        const retryWait = (typeof getGaussianDelay === 'function') ? getGaussianDelay(130, 30, 85) : 120;
        await new Promise(resolve => setTimeout(resolve, retryWait));
        await new Promise(resolve => dispatchHumanClick(cb, resolve, { skipScroll: true }));
    }
    return Boolean(cb.checked) === targetState;
}

async function applyModalMoveCheckboxes(modalContainer, data) {
    if (!modalContainer || !data || !Array.isArray(data.recommendedMoves)) return false;
    const checkboxes = Array.from(modalContainer.querySelectorAll('input[type="checkbox"]'));
    if (checkboxes.length === 0) return false;

    const cbMoveNames = checkboxes.map(cb => extractMoveNameFromCheckbox(cb, modalContainer).toLowerCase().trim());
    const maxPick = Math.min(4, checkboxes.length);
    const targetIndices = [];
    const chosenIdxSet = new Set();
    const chosenMoveNames = new Set();

    // Pass 1: Pick 1 checkbox per unique recommended move in Slot 1..4 priority order
    for (let rIdx = 0; rIdx < data.recommendedMoves.length; rIdx++) {
        if (targetIndices.length >= maxPick) break;
        const recMove = String(data.recommendedMoves[rIdx] || '').toLowerCase().trim();
        if (!recMove || chosenMoveNames.has(recMove)) continue;

        let bestIdx = -1;
        for (let i = 0; i < checkboxes.length; i++) {
            if (chosenIdxSet.has(i)) continue;
            const cbName = cbMoveNames[i];
            const isMatch = (cbName === recMove) || cbName.startsWith(recMove + ' ') || (recMove.length > 3 && cbName.includes(recMove));
            if (!isMatch) continue;
            if (checkboxes[i].checked) {
                bestIdx = i;
                break;
            }
            if (bestIdx === -1) bestIdx = i;
        }
        if (bestIdx !== -1) {
            targetIndices.push(bestIdx);
            chosenIdxSet.add(bestIdx);
            chosenMoveNames.add(recMove);
        }
    }

    // Pass 2: If fewer than 4 unique move names exist across all 8 checkboxes (e.g. Kakuna Tackle x4),
    // fill remaining slots up to maxPick from recommended moves first, then any remaining checkboxes
    if (targetIndices.length < maxPick) {
        const recSet = new Set(data.recommendedMoves.map(n => String(n || '').toLowerCase().trim()));
        for (let i = 0; i < checkboxes.length && targetIndices.length < maxPick; i++) {
            if (!chosenIdxSet.has(i) && recSet.has(cbMoveNames[i])) {
                targetIndices.push(i);
                chosenIdxSet.add(i);
            }
        }
        for (let i = 0; i < checkboxes.length && targetIndices.length < maxPick; i++) {
            if (!chosenIdxSet.has(i)) {
                targetIndices.push(i);
                chosenIdxSet.add(i);
            }
        }
    }

    // Step A: Uncheck all non-target checkboxes FIRST so checked count never exceeds DelugeRPG's 4-move cap
    for (let i = 0; i < checkboxes.length; i++) {
        if (!chosenIdxSet.has(i) && checkboxes[i].checked) {
            await toggleMoveCheckboxCleanly(checkboxes[i], false);
            await new Promise(r => setTimeout(r, getGaussianDelay(145, 35, 95)));
        }
    }

    // Step B: Check all target checkboxes in Slot 1..4 priority order
    for (let t = 0; t < targetIndices.length; t++) {
        const idx = targetIndices[t];
        if (!checkboxes[idx].checked) {
            await toggleMoveCheckboxCleanly(checkboxes[idx], true);
            await new Promise(r => setTimeout(r, getGaussianDelay(145, 35, 95)));
        }
    }

    // Step C: Final state verification pass (uncheck any straggler extras first, then check any missed targets)
    for (let i = 0; i < checkboxes.length; i++) {
        if (!chosenIdxSet.has(i) && checkboxes[i].checked) {
            await toggleMoveCheckboxCleanly(checkboxes[i], false);
        }
    }
    for (let t = 0; t < targetIndices.length; t++) {
        const idx = targetIndices[t];
        if (!checkboxes[idx].checked) {
            await toggleMoveCheckboxCleanly(checkboxes[idx], true);
        }
    }
    return true;
}

function findModalEvolveButton(container) {
    const roots = [];
    const dModal = document.getElementById('DModal');
    const dmBody = document.getElementById('DMbody');
    const isOpen = (el) => Boolean(el && (typeof isModalElementOpen !== 'function' || isModalElementOpen(el)));
    if (container && roots.indexOf(container) === -1) roots.push(container);
    if (isOpen(dModal) && roots.indexOf(dModal) === -1) roots.push(dModal);
    if (isOpen(dmBody) && roots.indexOf(dmBody) === -1) roots.push(dmBody);
    roots.push(document);

    for (let rIdx = 0; rIdx < roots.length; rIdx++) {
        const root = roots[rIdx];
        if (!root || typeof root.querySelectorAll !== 'function') continue;
        const btns = Array.from(root.querySelectorAll('input[type="submit"], input[type="button"], button'));
        const btn = btns.find(b => {
            if (root === document) {
                if (b.closest && !b.closest('#DModal, #DMbody, #delugemodal, .modal, form[action*="evolve" i], form[action*="attack" i]')) {
                    return false;
                }
                if (typeof isModalElementOpen === 'function' && !isModalElementOpen(b)) {
                    return false;
                }
            }
            const v = (b.value || b.textContent || '').trim().toLowerCase();
            return v === 'evolve' || v.startsWith('evolve');
        });
        if (btn) return btn;
    }
    return null;
}

function clickModalEvolveButton(container) {
    const btn = findModalEvolveButton(container);
    if (btn) {
        humanClickElementVerified(btn);
        return true;
    }
    return false;
}

function clickModalCloseButton(container) {
    const dModal = document.getElementById('DModal');
    const dmBody = document.getElementById('DMbody');
    const isOpen = (el) => Boolean(el && (typeof isModalElementOpen !== 'function' || isModalElementOpen(el)));
    const parent = container || (isOpen(dModal) ? dModal : null) || (isOpen(dmBody) ? dmBody : null) || document;
    const btns = Array.from(parent.querySelectorAll('input[type="button"], button, a, #DMclose, .close'));
    const btn = btns.find(b => {
        if (typeof isElementVisible === 'function' && !isElementVisible(b)) return false;
        const href = String((b.getAttribute ? b.getAttribute('href') : b.href) || '').toLowerCase();
        if (href && (href.indexOf('/multiselect') !== -1 || href.indexOf('/release') !== -1 || href.indexOf('/trade') !== -1)) {
            return false;
        }
        const v = (b.value || b.textContent || b.id || b.className || '').trim().toLowerCase();
        return v.includes('close') || v.includes('dmclose');
    });
    if (btn) {
        dispatchHumanClick(btn);
        return true;
    }
    if (window.location.pathname.indexOf('/evolve') !== -1 || window.location.pathname.indexOf('/change_attack') !== -1) {
        window.location.href = '/pokemon';
        return true;
    }
    return false;
}

function isModalElementOpen(el) {
    if (!el) return false;
    let cur = el;
    while (cur && cur.nodeType === 1) {
        if (cur.style && (cur.style.display === 'none' || cur.style.visibility === 'hidden')) return false;
        const ariaHidden = cur.getAttribute ? cur.getAttribute('aria-hidden') : null;
        if (ariaHidden === 'true') return false;
        if (cur.hasAttribute && cur.hasAttribute('hidden')) return false;
        if (cur.classList && (cur.classList.contains('hidden') || cur.classList.contains('hide'))) return false;
        if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
            try {
                const st = window.getComputedStyle(cur);
                if (st && (st.display === 'none' || st.visibility === 'hidden' || st.opacity === '0')) return false;
            } catch (_) {}
        }
        cur = cur.parentElement;
    }
    if (typeof el.getBoundingClientRect === 'function' && document.body && document.body.offsetWidth > 0) {
        try {
            const r = el.getBoundingClientRect();
            if (r.width <= 0 || r.height <= 0) return false;
        } catch (_) {}
    }
    return true;
}

function parseEvolveOptionLabelAndReq(rawText) {
    let text = String(rawText || '').replace(/\s{2,}/g, ' ').trim();
    let req = '';
    const parenReqRe = /\s*\(\s*(?:at\s+level\s+\d+|using\b|trade\b|holding\b|with\b|during\b|when\b|if\s+|level\s*up\b|happiness\b|friendship\b|daytime\b|nighttime\b|rain\b|high\b|low\b|(?:male|female)\s+only\b)[^)]*(?:\)|$)\s*/ig;
    const parenMatches = text.match(parenReqRe);
    if (parenMatches && parenMatches.length > 0) {
        req = parenMatches.map(s => s.trim().replace(/^\(|\)$/g, '').trim()).filter(Boolean).join(', ');
        text = text.replace(parenReqRe, ' ').replace(/\s{2,}/g, ' ').trim();
    }
    const bareReqMatch = text.match(/\b(?:at\s+level\s+\d+|using\s+[\w\s\-]+|trade\s+[\w\s\-]+|holding\s+[\w\s\-]+|during\s+[\w\s\-]+|when\s+[\w\s\-]+).*$/i);
    if (bareReqMatch) {
        if (!req) req = bareReqMatch[0].trim();
        text = text.replace(bareReqMatch[0], ' ').replace(/\s{2,}/g, ' ').trim();
    }
    return { name: text, requirement: req };
}

function inspectPokeballImgElement(img) {
    if (!img) return null;
    const src = (img.src || (img.getAttribute && img.getAttribute('src')) || '').toLowerCase();
    const cls = (img.className || '').toLowerCase();
    const parentEl = img.parentElement;
    const linkEl = img.closest ? img.closest('a, span, div') : null;
    const titleStr = [
        img.title || (img.getAttribute && img.getAttribute('title')) || '',
        img.alt || (img.getAttribute && img.getAttribute('alt')) || '',
        img.getAttribute ? (img.getAttribute('data-original-title') || img.getAttribute('data-bs-original-title') || img.getAttribute('data-title') || '') : '',
        parentEl ? (parentEl.title || (parentEl.getAttribute && parentEl.getAttribute('title')) || '') : '',
        linkEl ? (linkEl.title || (linkEl.getAttribute && linkEl.getAttribute('title')) || '') : ''
    ].join(' ').toLowerCase();
    if (src.includes('/pokemon/') || src.includes('/sprites/') || src.includes('/items/') || src.includes('/types/') || src.includes('/type/')) {
        return null;
    }
    const isBallAsset = src.includes('pokeball') || src.includes('dball') || src.includes('dexball') || src.includes('caught') || src.includes('pokedex') ||
                        cls.includes('dball') || cls.includes('pokeball') || cls.includes('caught') ||
                        titleStr.includes('in your box') || titleStr.includes('already caught') || titleStr.includes('you have this pokemon');
    if (!isBallAsset) return null;
    if (/don't have|dont have|do not have|not in your box|not in pokedex|not caught|uncaught|not owned|unowned/i.test(titleStr)) {
        return { hasCaughtIcon: false, statusText: titleStr };
    }
    if (/pokeball-n|dball-n|-n\.(png|gif)|_n\.(png|gif)|-no\.|_no\.|-off\.|_off\.|grey|gray|bw|empty|uncaught|nocatch|not_caught|0\.png/i.test(src)) {
        return { hasCaughtIcon: false, statusText: src };
    }
    if (/grey|gray|uncaught|not-caught|unowned|desaturated/i.test(cls)) {
        return { hasCaughtIcon: false, statusText: cls };
    }
    let filterVal = '';
    let opacityVal = 1.0;
    try {
        if (typeof window !== 'undefined' && window.getComputedStyle) {
            const cs = window.getComputedStyle(img);
            if (cs) {
                filterVal = (cs.filter || '').toLowerCase();
                const op = parseFloat(cs.opacity);
                if (!isNaN(op)) opacityVal = op;
            }
        }
    } catch (_) {}
    if (filterVal.includes('grayscale') || filterVal.includes('saturate(0') || opacityVal < 0.5) {
        return { hasCaughtIcon: false, statusText: 'greyed' };
    }
    return { hasCaughtIcon: true, statusText: titleStr || src || 'Red Pokeball indicator' };
}

function getEvolveOptionCaughtIndicator(radio, modalContainer, optionCount = 1) {
    try {
        const candImgs = [];
        if (radio && modalContainer) {
            if (radio.id && modalContainer.querySelector) {
                const lbl = modalContainer.querySelector(`label[for="${radio.id}"]`);
                if (lbl && lbl.querySelectorAll) {
                    const lImgs = lbl.querySelectorAll('img');
                    for (let i = 0; i < lImgs.length; i++) candImgs.push(lImgs[i]);
                }
            }
            let optRoot = null;
            let p = radio.parentElement;
            while (p && p !== modalContainer && p !== document.body) {
                const pTag = (p.tagName || '').toLowerCase();
                if (pTag === 'form' || pTag === 'table' || pTag === 'body') break;
                const radiosInP = p.querySelectorAll ? p.querySelectorAll('input[type="radio"]') : [];
                if (radiosInP.length === 1 && (pTag === 'label' || pTag === 'div' || pTag === 'p' || pTag === 'tr' || pTag === 'li' || pTag === 'td' || pTag === 'span')) {
                    optRoot = p;
                    if (pTag === 'tr' || pTag === 'li' || pTag === 'div' || pTag === 'p') break;
                }
                p = p.parentElement;
            }
            if (optRoot && optRoot.querySelectorAll) {
                const imgs = optRoot.querySelectorAll('img');
                for (let i = 0; i < imgs.length; i++) candImgs.push(imgs[i]);
            } else {
                for (const dir of ['previousSibling', 'nextSibling']) {
                    let s = radio[dir];
                    while (s) {
                        if (s.nodeType === 1) {
                            const sTag = (s.tagName || '').toLowerCase();
                            if (sTag === 'br' || sTag === 'hr' || sTag === 'input' || sTag === 'form' || sTag === 'table' || sTag === 'div' || sTag === 'p' || sTag === 'tr' || sTag === 'li' || (s.querySelector && s.querySelector('input[type="radio"]'))) break;
                            if (sTag === 'img') candImgs.push(s);
                            else if (s.querySelectorAll) {
                                const inner = s.querySelectorAll('img');
                                for (let i = 0; i < inner.length; i++) candImgs.push(inner[i]);
                            }
                        }
                        s = s[dir];
                    }
                }
            }
        }
        if (candImgs.length === 0 && modalContainer && optionCount <= 1 && modalContainer.querySelectorAll) {
            const modalImgs = modalContainer.querySelectorAll('img');
            for (let i = 0; i < modalImgs.length; i++) candImgs.push(modalImgs[i]);
        }
        for (let i = 0; i < candImgs.length; i++) {
            const res = inspectPokeballImgElement(candImgs[i]);
            if (res) return res;
        }
    } catch (_) {}
    return { hasCaughtIcon: false, statusText: '' };
}

function buildPreloadEvolveOption(optFullName, optReq, caughtIndicator, variant, radioValue) {
    const VAR_RX = /^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i;
    const optOwnStatus = evaluateOwnershipAndMegaEquivalence(optFullName, variant);
    const isMegaTarget = /\bMega\s+/i.test(optFullName);
    const isGmaxTarget = /\bG-Max\b/i.test(optFullName);
    const isBranchMega = isMegaTarget && /\b[XY]\b/i.test(optFullName);
    let isExactByBox = optOwnStatus
        ? (isBranchMega ? Boolean(optOwnStatus.hasExactOwned) : (isMegaTarget ? Boolean(optOwnStatus.hasMegaOwned || optOwnStatus.hasExactOwned) : (isGmaxTarget ? Boolean(optOwnStatus.hasGmaxOwned || optOwnStatus.hasExactOwned) : Boolean(optOwnStatus.hasExactOwned))))
        : false;
    let resolvedOwned = optOwnStatus ? optOwnStatus.ownedPokemon : null;
    if (!isExactByBox && !isMegaTarget && !isGmaxTarget && !/\([^)]+\)/.test(optFullName) && !/\b(?:alolan|galarian|hisuian|paldean)\b/i.test(optFullName) && Array.isArray(ownedUserCollection) && ownedUserCollection.length > 0) {
        const tvRaw = String(variant || (optFullName.match(VAR_RX) || ['', 'Normal'])[1] || 'Normal').trim().toLowerCase();
        const normTv = (tvRaw === 'ghost') ? 'ghostly' : tvRaw;
        const candNoParens = optFullName.replace(VAR_RX, '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const fMatch = ownedUserCollection.find(p => {
            if (!p || !p.name || isPreloadActualMega(p.name) || isPreloadAlreadyGmax(p) || /\b(?:alolan|galarian|hisuian|paldean)\b/i.test(p.name)) return false;
            let pv = (p.variant && String(p.variant).trim().toLowerCase() !== 'normal') ? String(p.variant).trim().toLowerCase() : '';
            if (!pv) { const m = p.name.match(VAR_RX); pv = m ? m[1].toLowerCase() : 'normal'; }
            if (pv === 'ghost') pv = 'ghostly';
            if (pv !== normTv) return false;
            const pNoVar = p.name.replace(VAR_RX, '').trim();
            if (!/\([^)]+\)/.test(pNoVar)) return false;
            return pNoVar.replace(/\s*\([^)]*\)/g, '').toLowerCase().replace(/[^a-z0-9]/g, '') === candNoParens;
        });
        if (fMatch) {
            isExactByBox = true;
            resolvedOwned = fMatch;
        }
    }
    const isOwned = Boolean((caughtIndicator && caughtIndicator.hasCaughtIcon) || isExactByBox);
    const requiresGmaxChallenge = Boolean(isGmaxTarget || /g[- ]?max\s*challenge/i.test(String(optReq || '')));
    const entry = {
        fullName: optFullName,
        requirement: optReq,
        requiresGmaxChallenge: requiresGmaxChallenge,
        hasCaughtIcon: Boolean(caughtIndicator && caughtIndicator.hasCaughtIcon),
        caughtReason: (caughtIndicator && caughtIndicator.statusText) || '',
        isOwned: isOwned,
        hasExactOwned: Boolean(isExactByBox || (caughtIndicator && caughtIndicator.hasCaughtIcon)),
        hasMegaOwned: optOwnStatus ? optOwnStatus.hasMegaOwned : false,
        hasGmaxOwned: optOwnStatus ? optOwnStatus.hasGmaxOwned : false,
        ownedPokemon: resolvedOwned,
        alertMessage: optOwnStatus ? optOwnStatus.alertMessage : ''
    };
    if (radioValue !== undefined) entry.radioValue = radioValue;
    return entry;
}

function isModalEvolveSubmissionBlocked(card, targetBranchLower) {
    if (!card || !card.isOpen || card.isMoveSelection || card.isComplete) return false;
    if (card.allDuplicates || card.allDirectDuplicates || card.isBlockedForGmax || card.isLevelLocked || card.isGmaxChallengeOnly) {
        return true;
    }
    if (targetBranchLower && /\bg-?max\b/i.test(targetBranchLower)) {
        return true;
    }
    if (targetBranchLower && Array.isArray(card.options) && card.options.length > 0) {
        const matchedOpt = card.options.find(o => {
            const oName = String((o && (o.fullName || o.name)) || '').toLowerCase();
            return (typeof isSameEvolveTargetBranch === 'function')
                ? isSameEvolveTargetBranch(oName, targetBranchLower)
                : (oName === targetBranchLower);
        });
        if (!matchedOpt) {
            return true;
        }
        if (matchedOpt.isOwned || matchedOpt.hasCaughtIcon || matchedOpt.requiresGmaxChallenge) {
            return true;
        }
    }
    return false;
}

function detectEvolveCard() {
    try {
        const path = (window.location.pathname || '').toLowerCase();
        if (path.indexOf('battle') !== -1 || document.getElementById('battle') || document.getElementById('battleform') || document.getElementById('opponent') || document.getElementById('teamleft')) {
            return null;
        }

        const allMoveContainers = Array.from(document.querySelectorAll('#DModal, #DMbody, #delugemodal, .modal, div[id*="modal" i], form[action*="evolve" i], form[action*="attack" i]'));
        let modalContainer = null;
        for (let i = 0; i < allMoveContainers.length; i++) {
            const el = allMoveContainers[i];
            if (!isModalElementOpen(el)) continue;
            const bTxt = (el.textContent || '').toLowerCase();
            const tTxt = (el.querySelector('#DMtitle, .modal-title, h1, h2, h3, h4')?.textContent || '').toLowerCase();
            if (bTxt.includes('choose any four attacks') || bTxt.includes('can evolve into') || bTxt.includes('evolved into') || tTxt.includes('evolve')) {
                modalContainer = el;
                break;
            }
        }
        if (!modalContainer && path.indexOf('/evolve') !== -1) {
            const fallbackEl = document.querySelector('form[action*="evolve" i], form[action*="attack" i], #content, body');
            if (fallbackEl && isModalElementOpen(fallbackEl)) {
                const bodyTxt = (fallbackEl.textContent || '').toLowerCase();
                if (bodyTxt.includes('choose any four attacks') || bodyTxt.includes('can evolve into') || bodyTxt.includes('evolved into')) {
                    modalContainer = fallbackEl;
                }
            }
        }

        const buildCannotEvolveCard = (rawText) => {
            try { sessionStorage.removeItem('deluge_auto_evolve_target'); } catch (_) {}
            const idMatch = (window.location.pathname || '').match(/\/pokemon\/evolve\/([a-zA-Z0-9_\-]+)/i);
            const nameMatch = String(rawText || '').match(/([^\r\n]+?)\s*\(Level\s+\d+\)\s+cannot evolve any further/i);
            const fullName = nameMatch ? nameMatch[1].trim() : ((lastClickedPokemonInfo && lastClickedPokemonInfo.name) || '');
            return {
                isOpen: true,
                isComplete: false,
                isMoveSelection: false,
                cannotEvolveFurther: true,
                pokemonId: idMatch ? idMatch[1] : ((lastClickedPokemonInfo && lastClickedPokemonInfo.id) || ''),
                fullName: fullName,
                message: fullName ? `${fullName} cannot evolve any further.` : 'Cannot evolve any further.'
            };
        };

        if (!modalContainer && path.indexOf('/evolve') !== -1) {
            const errContainer = document.querySelector('#content, body');
            const errText = errContainer ? (errContainer.innerText || errContainer.textContent || '') : '';
            if (/cannot evolve any further/i.test(errText)) {
                return buildCannotEvolveCard(errText);
            }
            if (/insufficient\s+data/i.test(errText)) {
                const recoverId = (typeof lastEvolveAttemptPokemonId === 'string' && lastEvolveAttemptPokemonId)
                    ? lastEvolveAttemptPokemonId
                    : ((typeof lastClickedPokemonInfo !== 'undefined' && lastClickedPokemonInfo && lastClickedPokemonInfo.id)
                        ? String(lastClickedPokemonInfo.id)
                        : '');
                if (recoverId && !/^(changeattacks|confirm|multiselect)$/i.test(recoverId) && window.__delugeInsufficientDataRecoveredId !== recoverId) {
                    window.__delugeInsufficientDataRecoveredId = recoverId;
                    if (typeof setTimeout === 'function') {
                        setTimeout(() => { window.location.href = '/pokemon/evolve/' + recoverId; }, 320);
                    } else {
                        window.location.href = '/pokemon/evolve/' + recoverId;
                    }
                    return null;
                }
                return buildCannotEvolveCard(errText);
            }
        }
        if (modalContainer) {
            const modalErrText = modalContainer.innerText || modalContainer.textContent || '';
            if (/cannot evolve any further/i.test(modalErrText) && !/can evolve into|choose any four attacks|evolved into/i.test(modalErrText)) {
                return buildCannotEvolveCard(modalErrText);
            }
        }

        // CASE 0: Change Attacks Screen (/pokemon/change_attack/<id> or Change Attacks form with 4 selects)
        const changeAttackForm = document.querySelector('form[action*="change_attack" i], form[action*="attack" i]');
        const selectDropdowns = changeAttackForm
            ? Array.from(changeAttackForm.querySelectorAll('select'))
            : Array.from(document.querySelectorAll('form select'));
        const hasChangeAttackSubmit = Array.from(document.querySelectorAll('input[type="submit"], button')).some(b => /change attack/i.test(b.value || b.textContent || ''));

        if (selectDropdowns.length >= 4 && (hasChangeAttackSubmit || /change_attack/i.test(window.location.pathname))) {
            const pathMatch = window.location.pathname.match(/change_attack\/([a-zA-Z0-9_\-]+)/i);
            const pokeId = pathMatch ? pathMatch[1] : ((lastClickedPokemonInfo && lastClickedPokemonInfo.id) || '');
            const idMatchesLast = Boolean(
                lastClickedPokemonInfo &&
                lastClickedPokemonInfo.name &&
                (!pokeId || !lastClickedPokemonInfo.id || String(lastClickedPokemonInfo.id) === String(pokeId))
            );
            let pokeName = idMatchesLast ? lastClickedPokemonInfo.name : '';

            if (!pokeName) {
                const spriteImg = document.querySelector('img[src*="/pokemon/"], img[src*="sprites"]');
                if (spriteImg) {
                    const alt = spriteImg.getAttribute('alt') || spriteImg.getAttribute('title');
                    if (alt && alt.length > 2 && !/logo|icon|button/i.test(alt)) pokeName = alt.trim();
                }
            }
            if (!pokeName) {
                const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, b, strong, .name, .pname, center'));
                for (let hIdx = 0; hIdx < headings.length; hIdx++) {
                    const txt = (headings[hIdx].textContent || '').trim();
                    if (txt && txt.length >= 3 && txt.length <= 40 && !/your pokemon|change attacks|attackdex|price of attack/i.test(txt)) {
                        if (/^[A-Za-z0-9\s\(\)\-]+$/.test(txt)) {
                            pokeName = txt;
                            break;
                        }
                    }
                }
            }

            const stripAttackOptionNoise = (txt, preserveZMarker) => {
                const rawStr = String(txt || '');
                const hasZMarker = preserveZMarker && /[\*\u26a1]/.test(rawStr);
                const cleaned = rawStr
                    .replace(/[\*\u26a1]/g, '')
                    .replace(/\s*\([^)]*\)/g, '')
                    .replace(/\s*\[[^\]]*\]/g, '')
                    .replace(/\s+-\s+.*$/, '')
                    .trim();
                if (!cleaned) return '';
                return hasZMarker ? `*${cleaned}` : cleaned;
            };

            const currentMoves = selectDropdowns.slice(0, 4).map(sel => {
                const opt = sel.options[sel.selectedIndex];
                return opt ? stripAttackOptionNoise(opt.text, false) : '';
            }).filter(Boolean);

            const availableMoves = Array.from(selectDropdowns[0].options).map(opt => ({
                name: stripAttackOptionNoise(opt.text || opt.value || '', true),
                value: opt.value
            }));

            let pokeTypes = (idMatchesLast && lastClickedPokemonInfo && Array.isArray(lastClickedPokemonInfo.types)) ? lastClickedPokemonInfo.types : [];
            if (pokeTypes.length === 0) {
                const tBtns = document.querySelectorAll('i.tbtn, .tbtn, span.type, img[alt*="type" i]');
                for (let j = 0; j < tBtns.length; j++) {
                    const t = tBtns[j].getAttribute('title') || tBtns[j].getAttribute('alt') || tBtns[j].textContent.trim();
                    if (t && pokeTypes.indexOf(t) === -1 && /^[A-Z][a-z]+$/.test(t)) pokeTypes.push(t);
                }
            }

            return {
                isOpen: true,
                isMoveSelection: true,
                isChangeAttackPage: true,
                pokemonId: pokeId,
                targetPokemon: pokeName || 'Active Pokemon',
                fullName: pokeName || 'Active Pokemon',
                level: (lastClickedPokemonInfo && lastClickedPokemonInfo.level) || 100,
                types: pokeTypes,
                currentChoices: currentMoves,
                evolutionChoices: [],
                duplicateChoices: [],
                availableMoves: availableMoves,
                options: []
            };
        }

        // CASE 0.2: G-Max Evolution Confirmation Screen (/gmax/evolve/confirm/<token>)
        if (path.indexOf('/gmax/evolve/confirm') !== -1) {
            let evolvedPokeName = '';
            const docText = document.body ? (document.body.innerText || document.body.textContent || '') : '';
            const gmaxMatch = docText.match(/your\s+([^\r\n!]+?)\s+(?:has\s+evolved\s+into|evolved\s+into|gigantamax\s+evolved\s+into)\s+([^\r\n!]+)/i);
            const gmaxSuccessMatch = docText.match(/successfully\s+g-?max\s+evolved\s+([^\r\n!]+)/i);
            const parsedFromName = (gmaxMatch && gmaxMatch[1])
                ? gmaxMatch[1].trim()
                : ((gmaxSuccessMatch && gmaxSuccessMatch[1])
                    ? gmaxSuccessMatch[1].trim()
                    : ((lastClickedPokemonInfo && lastClickedPokemonInfo.name) || ''));
            if (gmaxMatch && gmaxMatch[2]) {
                evolvedPokeName = gmaxMatch[2].trim();
            }
            if (!evolvedPokeName) {
                const spriteImg = document.querySelector('img[src*="/pokemon/"], img[src*="sprites"]');
                if (spriteImg) {
                    const alt = spriteImg.getAttribute('alt') || spriteImg.getAttribute('title');
                    if (alt && alt.length > 2 && !/logo|icon|button/i.test(alt)) evolvedPokeName = alt.trim();
                }
            }
            if (!evolvedPokeName && parsedFromName) {
                evolvedPokeName = parsedFromName;
            }
            const hasEvolutionText = /(?:has\s+evolved\s+into|evolved\s+into|gigantamax\s+evolved\s+into|successfully\s+g-?max\s+evolved)/i.test(docText);
            if (evolvedPokeName || hasEvolutionText) {
                return {
                    isOpen: true,
                    isComplete: true,
                    isGmax: true,
                    fromPokemon: parsedFromName,
                    toPokemon: evolvedPokeName || 'Gigantamax Pokemon',
                    fullName: evolvedPokeName || 'Gigantamax Pokemon',
                    message: evolvedPokeName ? `Gigantamax evolution complete: ${evolvedPokeName}` : 'Gigantamax evolution complete!'
                };
            }
        }

        if (!modalContainer) return null;

        const titleEl = modalContainer.querySelector('#DMtitle, .modal-title, h1, h2, h3, h4');
        const titleText = titleEl ? (titleEl.textContent || '').trim() : '';
        const bodyText = modalContainer.textContent || '';

        const isEvolveTitle = /evolve/i.test(titleText);
        const hasEvolvePrompt = /can evolve into/i.test(bodyText);
        const hasMoveSelectionPrompt = /choose any four attacks/i.test(bodyText);
        const hasEvolvedSuccess = /evolved into/i.test(bodyText);

        if (!isEvolveTitle && !hasEvolvePrompt && !hasMoveSelectionPrompt && !hasEvolvedSuccess) return null;

        // CASE 0.5: Evolution Complete (Success Screen)
        if (hasEvolvedSuccess && !hasMoveSelectionPrompt) {
            try {
                if (typeof window !== 'undefined') window.__delugeInsufficientDataRecoveredId = '';
            } catch (_) {}
            const successLine = bodyText.split(/[\r\n]+/).map(s => s.trim()).find(s => /\bevolved into\b/i.test(s)) || '';
            const successMatch = successLine.match(/^(?:(?:congratulations!?\s*)?your[ \t]+(?:level[ \t]+\d+[ \t]+)?)?([a-zA-Z0-9 \t\(\)\-\.':]+?)[ \t]+evolved into[ \t]+([a-zA-Z0-9 \t\(\)\-\.':]+?)(?:[ \t]*[!\.]?[ \t]*(?:close|ok|continue)\b.*|[!\.]?[ \t]*$)/i);
            const fromPoke = successMatch ? successMatch[1].replace(/^(?:evolve|close)\s+/i, '').trim() : '';
            const toPoke = successMatch ? successMatch[2].replace(/\s+(?:close|ok|continue)$/i, '').trim() : '';
            return {
                isOpen: true,
                isComplete: true,
                fromPokemon: fromPoke,
                toPokemon: toPoke,
                fullName: toPoke || fromPoke,
                message: successMatch ? `${fromPoke} evolved into ${toPoke}` : 'Pokemon evolved successfully!'
            };
        }

        // CASE 1: Move Selection upon Evolution or Change Attacks
        if (hasMoveSelectionPrompt) {
            let checkboxes = Array.from(modalContainer.querySelectorAll('input[type="checkbox"]'));
            if (checkboxes.length === 0) {
                checkboxes = Array.from(document.querySelectorAll('input[type="checkbox"]'));
            }
            const currentChoices = [];
            const evolutionChoices = [];
            const availableMoves = [];

            let midPoint = Math.floor(checkboxes.length / 2);
            if (checkboxes.length === 8) {
                midPoint = 4;
            }

            for (let i = 0; i < checkboxes.length; i++) {
                const cb = checkboxes[i];
                const mName = extractMoveNameFromCheckbox(cb, modalContainer);
                if (!mName || /^(choose|tick|current|evolution|attack|order)/i.test(mName)) continue;
                const source = (i < midPoint) ? 'current' : 'evolution';
                if (source === 'current') {
                    currentChoices.push(mName);
                } else {
                    evolutionChoices.push(mName);
                }
                availableMoves.push({
                    name: mName,
                    source: source,
                    checked: cb.checked
                });
            }

            if (availableMoves.length === 0) {
                const pills = modalContainer.querySelectorAll('.attack, .move, li, span, button');
                const seenMoves = new Set();
                for (let j = 0; j < pills.length; j++) {
                    const pTxt = (pills[j].textContent || '').trim();
                    if (pTxt && pTxt.length >= 3 && pTxt.length <= 25 && !seenMoves.has(pTxt.toLowerCase())) {
                        if (/^[A-Za-z\s\-]+$/.test(pTxt) && !/^(evolve|close|cancel|choose|current|evolution|order)/i.test(pTxt)) {
                            seenMoves.add(pTxt.toLowerCase());
                            availableMoves.push({ name: pTxt, checked: false });
                        }
                    }
                }
            }

            const allChoicesCombined = currentChoices.concat(evolutionChoices);
            const choiceCountMap = new Map();
            allChoicesCombined.forEach(m => {
                const lower = (m || '').toLowerCase().trim();
                if (lower) choiceCountMap.set(lower, (choiceCountMap.get(lower) || 0) + 1);
            });
            const duplicateChoices = [];
            const dupSet = new Set();
            allChoicesCombined.forEach(m => {
                const lower = (m || '').toLowerCase().trim();
                if (lower && (choiceCountMap.get(lower) || 0) > 1 && !dupSet.has(lower)) {
                    duplicateChoices.push(m);
                    dupSet.add(lower);
                }
            });

            const pokeToEvoEl = (modalContainer && typeof modalContainer.querySelector === 'function' && modalContainer.querySelector('input[name="poketoevolve"]')) ||
                (typeof document !== 'undefined' && typeof document.querySelector === 'function' && document.querySelector('form[action*="evolve" i] input[name="poketoevolve"], input[name="poketoevolve"]'));
            const uniqEl = (modalContainer && typeof modalContainer.querySelector === 'function' && modalContainer.querySelector('input[name="uniqid"]')) ||
                (typeof document !== 'undefined' && typeof document.querySelector === 'function' && document.querySelector('form[action*="evolve" i] input[name="uniqid"], input[name="uniqid"]'));
            const authoritativeTarget = (pokeToEvoEl && pokeToEvoEl.value && String(pokeToEvoEl.value).trim().length >= 3)
                ? String(pokeToEvoEl.value).trim()
                : '';
            const authoritativeId = (uniqEl && uniqEl.value)
                ? String(uniqEl.value).trim()
                : ((lastClickedPokemonInfo && lastClickedPokemonInfo.id) || '');

            let pName = (lastClickedPokemonInfo && lastClickedPokemonInfo.name) || '';
            const evolvedMatch = bodyText.match(/evolved into\s+([A-Za-z0-9\s\(\)\-':.]+?)(?:\s*!|\s*Choose|\r|\n|$)/i);
            if (evolvedMatch && evolvedMatch[1]) {
                pName = evolvedMatch[1].trim();
            }
            if (authoritativeTarget) {
                pName = authoritativeTarget;
            }
            if (!pName || /^(close\s*evolve|evolve|close|cancel|submit|pokemon|evolving\s*pokemon)$/i.test(pName.trim())) {
                pName = (lastClickedPokemonInfo && lastClickedPokemonInfo.sourceName) || '';
            }
            let pLevel = (lastClickedPokemonInfo && lastClickedPokemonInfo.level) || 50;
            let pTypes = (lastClickedPokemonInfo && lastClickedPokemonInfo.types && lastClickedPokemonInfo.types.length > 0) ? lastClickedPokemonInfo.types : [];

            // Stealth zero-DOM-injection: do not put overlays or banners on the DelugeRPG page
            const existingBanner = modalContainer.querySelector('#deluge-evolve-uniqueness-banner');
            if (existingBanner && existingBanner.parentElement) {
                existingBanner.parentElement.removeChild(existingBanner);
            }

            return {
                isOpen: true,
                isMoveSelection: true,
                pokemonId: authoritativeId || '',
                poketoevolve: authoritativeTarget || '',
                targetPokemon: pName || 'Evolving Pokemon',
                fullName: pName || 'Evolving Pokemon',
                sourcePokemon: (lastClickedPokemonInfo && lastClickedPokemonInfo.sourceName) || pName || '',
                level: pLevel,
                types: pTypes,
                currentChoices: currentChoices,
                evolutionChoices: evolutionChoices,
                duplicateChoices: duplicateChoices,
                availableMoves: availableMoves,
                options: []
            };
        }

        const match = bodyText.match(/Your[ \t]+(?:level[ \t]+(\d+)[ \t]+)?([A-Za-z0-9\(\)\-][A-Za-z0-9 \t\(\)\-':.]*?)[ \t]+can evolve into/i);
        if (!match) return null;

        const level = match[1] ? parseInt(match[1], 10) : 50;
        const rawFullName = match[2].replace(/^Pokemon\s+Your\s+(?:level\s+\d+\s+)?/i, '').trim();
        const VARIANT_PREFIX_REGEX = /^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i;

        let variant = 'Normal';
        let rawVariantPrefix = '';
        const knownVariants = ['Normal', 'Shiny', 'Metallic', 'Ghostly', 'Ghost', 'Dark', 'Shadow', 'Mirage', 'Retro', 'Chrome', 'Negative'];
        for (let i = 0; i < knownVariants.length; i++) {
            const v = knownVariants[i];
            if (rawFullName.toLowerCase().indexOf(v.toLowerCase() + ' ') === 0) {
                rawVariantPrefix = v;
                variant = (v.toLowerCase() === 'ghost') ? 'Ghostly' : v;
                break;
            }
        }

        let baseSpecies = rawFullName;
        if (rawVariantPrefix && baseSpecies.toLowerCase().indexOf(rawVariantPrefix.toLowerCase() + ' ') === 0) {
            baseSpecies = baseSpecies.substring(rawVariantPrefix.length + 1).trim();
        }
        baseSpecies = baseSpecies.replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();

        const options = [];
        const optionRadios = [];
        const radios = modalContainer.querySelectorAll('input[type="radio"]');
        if (radios && radios.length > 0) {
            for (let i = 0; i < radios.length; i++) {
                const radio = radios[i];
                let labelText = getRadioOptionText(radio, modalContainer);
                labelText = labelText.replace(/Evolutionary items will be automatically purchased[\s\S]*/i, '')
                                     .replace(/\b(Evolve|Close|Cancel|Submit)\b/ig, '')
                                     .trim();

                if (!labelText || /^(evolve|close|cancel|submit|evolutionary)/i.test(labelText)) {
                    continue;
                }

                const parsedOpt = parseEvolveOptionLabelAndReq(labelText);
                let optName = parsedOpt.name;
                let optReq = parsedOpt.requirement;

                if (radio.value && radio.value.length > 2 && !/^(on|1|true)$/i.test(radio.value)) {
                    const parsedVal = parseEvolveOptionLabelAndReq(radio.value);
                    const cleanVal = parsedVal.name;
                    if (cleanVal.length > 2 && !/^(evolve|close|cancel|submit|evolutionary)/i.test(cleanVal)) {
                        if (!optName || optName.length < 3) {
                            optName = cleanVal;
                        }
                    }
                }

                if (/^(evolve|close|cancel|submit|evolutionary)/i.test(optName)) {
                    continue;
                }

                const optFullName = (variant !== 'Normal' && !optName.match(VARIANT_PREFIX_REGEX))
                    ? `${variant} ${optName}`
                    : optName;

                const caughtIndicator = getEvolveOptionCaughtIndicator(radio, modalContainer, radios.length);
                options.push(buildPreloadEvolveOption(optFullName, optReq, caughtIndicator, variant, radio.value));
                optionRadios.push(radio);
            }
        }

        if (options.length === 0) {
            const singleFallbackCaught = getEvolveOptionCaughtIndicator(null, modalContainer, 1);
            const hiddenTargets = [];
            if (modalContainer && typeof modalContainer.querySelectorAll === 'function') {
                const hList = modalContainer.querySelectorAll('input[type="hidden"][name="poketoevolve"]');
                for (let hIdx = 0; hIdx < hList.length; hIdx++) hiddenTargets.push(hList[hIdx]);
            }
            if (hiddenTargets.length === 0 && path.indexOf('/evolve') !== -1 && typeof document.querySelectorAll === 'function') {
                const fList = document.querySelectorAll('form[action*="evolve" i] input[type="hidden"][name="poketoevolve"]');
                for (let fIdx = 0; fIdx < fList.length; fIdx++) hiddenTargets.push(fList[fIdx]);
            }
            for (let hIdx = 0; hIdx < hiddenTargets.length; hIdx++) {
                const rawVal = String(hiddenTargets[hIdx].value || '').trim();
                if (!rawVal || rawVal.length < 3 || /^(?:on|1|true|evolve|close|cancel|submit)$/i.test(rawVal)) continue;
                const parsedHidden = parseEvolveOptionLabelAndReq(rawVal);
                const optName = parsedHidden.name;
                if (!optName || optName.length < 3) continue;
                const optFullName = (variant !== 'Normal' && !optName.match(VARIANT_PREFIX_REGEX))
                    ? `${variant} ${optName}`
                    : optName;
                let optReq = parsedHidden.requirement || '';
                if (!optReq) {
                    const hLines = bodyText.split(/[\r\n]+/);
                    let seenPrompt = false;
                    for (let lIdx = 0; lIdx < hLines.length; lIdx++) {
                        const ln = hLines[lIdx].trim();
                        if (!ln) continue;
                        if (/can evolve into/i.test(ln)) { seenPrompt = true; continue; }
                        if (seenPrompt && ln.toLowerCase().indexOf(optName.toLowerCase()) !== -1) {
                            optReq = parseEvolveOptionLabelAndReq(ln).requirement || '';
                            break;
                        }
                    }
                }
                options.push(buildPreloadEvolveOption(optFullName, optReq, singleFallbackCaught, variant, rawVal));
                break;
            }
            if (options.length === 0) {
                const lines = bodyText.split(/[\r\n]+/);
                let afterPrompt = false;
                for (let i = 0; i < lines.length; i++) {
                    const line = lines[i].trim();
                    if (!line) continue;
                    if (/can evolve into/i.test(line)) {
                        afterPrompt = true;
                        continue;
                    }
                    if (afterPrompt) {
                        if (/^(?:evolve|close|cancel|submit|back\b|<<|return\b|your pokemon|remove from|change attacks?|evolutionary|pokedex|pokemon|homepage|news|update log|about|mobile|happy holidays|cookie|privacy)/i.test(line)) break;
                        if (!line.includes('(') && /\)$/.test(line)) continue;
                        if (/\bevolves\s+into\b/i.test(line) || /^(?:a\s+|an\s+|only\s+|note[:\s]|tip[:\s]|warning[:\s])/i.test(line)) continue;
                        const parsedLine = parseEvolveOptionLabelAndReq(line);
                        const optName = parsedLine.name;
                        const optReq = parsedLine.requirement;
                        if (optName.length < 3 || /^(?:evolve|close|cancel|submit|evolutionary|ad|homepage|news|about|mobile|sweet|berry|item|stone)\b/i.test(optName)) continue;
                        const optFullName = (variant !== 'Normal' && !optName.match(VARIANT_PREFIX_REGEX))
                            ? `${variant} ${optName}`
                            : optName;
                        options.push(buildPreloadEvolveOption(optFullName, optReq, singleFallbackCaught, variant));
                        break;
                    }
                }
            }
        }

        if (options.length === 0) return null;

        let types = [];
        let moves = [];
        const pageRows = document.querySelectorAll('.row, tr, div[data-pkid]');
        for (let i = 0; i < pageRows.length; i++) {
            const row = pageRows[i];
            const rowText = row.textContent || '';
            if (rowText.indexOf(rawFullName) !== -1 || (row.getAttribute && row.getAttribute('data-name') && row.getAttribute('data-name').toLowerCase() === baseSpecies)) {
                const tBtns = row.querySelectorAll('i.tbtn, .tbtn, span.type');
                for (let j = 0; j < tBtns.length; j++) {
                    const t = tBtns[j].getAttribute('title') || tBtns[j].textContent.trim();
                    if (t && types.indexOf(t) === -1) types.push(t);
                }
                const moveLinks = row.querySelectorAll('a[href*="/moves/"], .moves span, .move');
                for (let j = 0; j < moveLinks.length; j++) {
                    const mName = moveLinks[j].textContent.trim();
                    if (mName && mName !== 'CHANGE MOVES' && moves.indexOf(mName) === -1) {
                        moves.push({ name: mName });
                    }
                }
                break;
            }
        }

        const GMAX_CAPABLE_SPECIES = {
            venusaur: 'G-Max Venusaur',
            charizard: 'G-Max Charizard',
            blastoise: 'G-Max Blastoise',
            butterfree: 'G-Max Butterfree',
            pikachu: 'G-Max Pikachu',
            meowth: 'G-Max Meowth',
            machamp: 'G-Max Machamp',
            gengar: 'G-Max Gengar',
            kingler: 'G-Max Kingler',
            lapras: 'G-Max Lapras',
            eevee: 'G-Max Eevee',
            snorlax: 'G-Max Snorlax',
            garbodor: 'G-Max Garbodor',
            melmetal: 'G-Max Melmetal',
            rillaboom: 'G-Max Rillaboom',
            cinderace: 'G-Max Cinderace',
            corviknight: 'G-Max Corviknight',
            orbeetle: 'G-Max Orbeetle',
            drednaw: 'G-Max Drednaw',
            coalossal: 'G-Max Coalossal',
            flapple: 'G-Max Flapple',
            appletun: 'G-Max Appletun',
            sandaconda: 'G-Max Sandaconda',
            toxtricity: 'G-Max Toxtricity',
            centiskorch: 'G-Max Centiskorch',
            hatterene: 'G-Max Hatterene',
            grimmsnarl: 'G-Max Grimmsnarl',
            alcremie: 'G-Max Alcremie',
            copperajah: 'G-Max Copperajah',
            duraludon: 'G-Max Duraludon',
            urshifu: 'G-Max Urshifu'
        };

        const cleanBase = baseSpecies.replace(/[^a-z0-9]/g, '');
        const isNonGmaxRegional = /\b(?:alolan|galarian|hisuian|paldean)\b/i.test(rawFullName);
        const isDirectGmaxCapable = !isNonGmaxRegional && Boolean(GMAX_CAPABLE_SPECIES[cleanBase]);
        const gmaxBase = isDirectGmaxCapable ? GMAX_CAPABLE_SPECIES[cleanBase] : null;
        let isBlockedForGmax = false;
        let gmaxTarget = null;
        let blockReason = '';

        const hasGmaxModalOption = options.some(opt => /\bg-?max\b/i.test(opt.fullName || opt.name));

        if (gmaxBase) {
            gmaxTarget = (variant !== 'Normal') ? `${variant} ${gmaxBase}` : gmaxBase;
            const gmaxCheck = evaluateOwnershipAndMegaEquivalence(gmaxTarget, variant);
            const hasGmaxOwned = Boolean(gmaxCheck && (gmaxCheck.hasGmaxOwned || gmaxCheck.hasExactOwned || gmaxCheck.isOwned));
            let baseCount = 0;
            if (Array.isArray(ownedUserCollection)) {
                const targetVarRaw = (variant || 'Normal').toLowerCase();
                const targetVar = (targetVarRaw === 'ghost') ? 'ghostly' : targetVarRaw;
                baseCount = ownedUserCollection.filter(p => {
                    if (!p || !p.name) return false;
                    const pClean = (p.name || '').replace(VARIANT_PREFIX_REGEX, '').toLowerCase().replace(/[^a-z0-9]/g, '');
                    let pVar = (p.variant && String(p.variant).trim().toLowerCase() !== 'normal') ? String(p.variant).trim().toLowerCase() : '';
                    if (!pVar) {
                        const pvm = String(p.name).match(VARIANT_PREFIX_REGEX);
                        pVar = pvm ? pvm[1].toLowerCase() : 'normal';
                    }
                    if (pVar === 'ghost') pVar = 'ghostly';
                    return pClean === cleanBase && pVar === targetVar;
                }).length;
            }
            if (!hasGmaxOwned && baseCount <= 1) {
                // G-Max Challenge evolutions cannot be performed directly in the evolve modal:
                // hold base Pokemon until G-Max form is obtained via G-Max Challenge.
                isBlockedForGmax = true;
                blockReason = `Hold ${rawFullName} for G-Max Challenge! Evolving now will consume your base Pokemon before obtaining ${gmaxTarget}.`;
            }
        }

        const modalText = (modalContainer.textContent || '');
        const levelLockMatch = modalText.match(/This evolution is level[- ]locked\s*[-:]?\s*([^.\r\n]+)/i);
        const isLevelLocked = Boolean(levelLockMatch || /level[- ]locked/i.test(modalText));
        let levelLockReason = '';
        let requiredLevel = null;
        if (isLevelLocked) {
            levelLockReason = levelLockMatch ? levelLockMatch[0].trim() : 'This evolution is level-locked';
            const reqM = modalText.match(/must reach level\s+(\d+)/i) || modalText.match(/level[- ]locked.*?(\d+)/i) || (options[0] && options[0].requirement && options[0].requirement.match(/level\s+(\d+)/i));
            if (reqM) requiredLevel = parseInt(reqM[1], 10);
        }

        const directModalOptions = options.filter(opt => !opt.requiresGmaxChallenge);
        const isGmaxChallengeOnly = options.length > 0 && directModalOptions.length === 0;
        const allDirectDuplicates = directModalOptions.length > 0 && directModalOptions.every(opt => opt.isOwned);
        const allDuplicates = options.length > 0 && options.every(opt => opt.isOwned);
        const hasUnique = directModalOptions.some(opt => !opt.isOwned) && !isBlockedForGmax && !isLevelLocked;

        // Auto-select in live webview modal ONCE cleanly via hardware click (only for directly evolvable unowned non-G-Max options):
        const modalPickSig = `${rawFullName}|${options.map(o => o.fullName).join(',')}`;
        if (!isLevelLocked && !isBlockedForGmax && !isGmaxChallengeOnly && Array.isArray(ownedUserCollection) && ownedUserCollection.length > 0 && !(typeof checkHasCaptchaElement === 'function' && checkHasCaptchaElement()) && window.__delugeLastEvoAutoPickSig !== modalPickSig) {
            let pickRadio = null;
            if (radios && radios.length > 1) {
                const firstUnownedIdx = options.findIndex(o => !o.isOwned && !o.requiresGmaxChallenge);
                if (firstUnownedIdx !== -1 && optionRadios[firstUnownedIdx] && !optionRadios[firstUnownedIdx].checked) {
                    pickRadio = optionRadios[firstUnownedIdx];
                }
            }
            if (pickRadio) {
                window.__delugeLastEvoAutoPickSig = modalPickSig;
                const isOverlayPick = Boolean(pickRadio.closest && pickRadio.closest('#DModal, #DMbody, #delugemodal, .modal'));
                dispatchHumanClick(pickRadio, null, { skipScroll: isOverlayPick });
            }
        }

        // Preserve accurate evolving target Pokemon & level for Step 2 Move Selection modal
        let activeTargetName = rawFullName;
        if (options.length === 1 && options[0].fullName) {
            activeTargetName = options[0].fullName;
        } else if (options.length > 0) {
            if (radios && radios.length > 0) {
                for (let rIdx = 0; rIdx < radios.length; rIdx++) {
                    if (radios[rIdx].checked) {
                        const rVal = radios[rIdx].value;
                        const optIdx = optionRadios.indexOf(radios[rIdx]);
                        const matchedOpt = (optIdx !== -1 ? options[optIdx] : null) || options.find(o => o.radioValue === rVal);
                        if (matchedOpt && matchedOpt.fullName) {
                            activeTargetName = matchedOpt.fullName;
                            break;
                        }
                    }
                }
            }
            if (activeTargetName === rawFullName) {
                const firstUnowned = options.find(o => !o.isOwned && !o.requiresGmaxChallenge) || options.find(o => !o.isOwned) || options[0];
                if (firstUnowned && firstUnowned.fullName) activeTargetName = firstUnowned.fullName;
            }
        }
        const pathEvoIdMatch = (window.location.pathname || '').match(/\/pokemon\/evolve\/([a-zA-Z0-9_\-]+)/i);
        const hiddenUniqEl = (modalContainer && typeof modalContainer.querySelector === 'function' && modalContainer.querySelector('input[name="uniqid"]')) ||
            (typeof document !== 'undefined' && typeof document.querySelector === 'function' && document.querySelector('form[action*="evolve" i] input[name="uniqid"], input[name="uniqid"]'));
        const activeEvoId = (pathEvoIdMatch && !/^(changeattacks|confirm|multiselect)$/i.test(pathEvoIdMatch[1]))
            ? pathEvoIdMatch[1]
            : ((hiddenUniqEl && hiddenUniqEl.value) ? String(hiddenUniqEl.value).trim() : ((lastClickedPokemonInfo && lastClickedPokemonInfo.id) || ''));
        if (activeEvoId && typeof lastEvolveAttemptPokemonId !== 'undefined') {
            lastEvolveAttemptPokemonId = activeEvoId;
        }
        lastClickedPokemonInfo = {
            id: activeEvoId,
            name: activeTargetName || rawFullName,
            sourceName: rawFullName,
            variant: variant,
            level: level,
            types: types
        };

        // Stealth zero-DOM-injection: do not put overlays or banners on the DelugeRPG page
        const existingBanner = modalContainer.querySelector('#deluge-evolve-uniqueness-banner');
        if (existingBanner && existingBanner.parentElement) {
            existingBanner.parentElement.removeChild(existingBanner);
        }

        // Strict Zero-DOM-Interference: Evolve card analysis is strictly read-only and never disables native buttons/radios or alters cursors
        return {
            isOpen: true,
            pokemonId: activeEvoId || '',
            fullName: rawFullName,
            baseSpecies: baseSpecies,
            variant: variant,
            level: level,
            types: types,
            moves: moves,
            options: options,
            allDuplicates: allDuplicates,
            allDirectDuplicates: allDirectDuplicates,
            isGmaxChallengeOnly: isGmaxChallengeOnly,
            hasUnique: hasUnique,
            isBlockedForGmax: isBlockedForGmax,
            gmaxTarget: gmaxTarget,
            blockReason: blockReason,
            isLevelLocked: isLevelLocked,
            levelLockReason: levelLockReason,
            requiredLevel: requiredLevel
        };
    } catch (err) {
        return null;
    }
}

function syncEvolveCardState(force) {
    const card = detectEvolveCard();
    if (card) {
        const optsSig = (card.options || []).map(o => `${o.fullName}:${o.isOwned ? '1' : '0'}:${o.hasCaughtIcon ? '1' : '0'}`).join(',');
        const movesSig = (card.availableMoves || []).map(m => m.name).join(',');
        const modeSig = card.isComplete ? 'complete' : (card.isMoveSelection ? 'moves' : 'branch');
        const flagsSig = `${card.isLevelLocked ? '1' : '0'}${card.isBlockedForGmax ? '1' : '0'}${card.isGmaxChallengeOnly ? '1' : '0'}`;
        const sig = `${card.fullName}:${card.fromPokemon || ''}:${card.toPokemon || ''}:${card.targetPokemon || ''}:${card.level}:${optsSig}:${movesSig}:${modeSig}:${flagsSig}`;
        if (force || sig !== lastEvolveCardSignature) {
            lastEvolveCardSignature = sig;
            ipcRenderer.sendToHost('evolve-card-detected', card);
        }
    } else {
        if (force || lastEvolveCardSignature !== null) {
            lastEvolveCardSignature = null;
            ipcRenderer.sendToHost('evolve-card-closed');
        }
    }
}

ipcRenderer.on('apply-recommended-moves', async (event, data) => {
    try {
        if (!data || !Array.isArray(data.recommendedMoves)) return;

        // Check if on Change Attacks page with selects
        const selects = Array.from(document.querySelectorAll('form select')).slice(0, 4);
        if (selects.length >= 4) {
            const recMoves = data.recommendedMoves;
            for (let slot = 0; slot < 4; slot++) {
                const targetMove = (recMoves[slot] || '').toLowerCase().trim();
                const sel = selects[slot];
                let matchedIdx = -1;

                for (let optIdx = 0; optIdx < sel.options.length; optIdx++) {
                    const opt = sel.options[optIdx];
                    const optName = (opt.text || opt.value || '')
                        .replace(/\s*\([^)]*\)/g, '')
                        .replace(/\s*\[[^\]]*\]/g, '')
                        .replace(/\s+-\s+.*$/, '')
                        .toLowerCase()
                        .trim();
                    if (optName === targetMove) {
                        matchedIdx = optIdx;
                        break;
                    }
                }

                if (matchedIdx !== -1) {
                    sel.selectedIndex = matchedIdx;
                    sel.dispatchEvent(new Event('change', { bubbles: true }));
                    sel.dispatchEvent(new Event('input', { bubbles: true }));
                }
            }
            return;
        }

        const modalContainer = resolveActiveEvolveContainer('input[type="checkbox"]') || resolveActiveEvolveContainer();
        if (!modalContainer) return;

        const pokeToEvoEl = (modalContainer && typeof modalContainer.querySelector === 'function' && modalContainer.querySelector('input[name="poketoevolve"]')) ||
            (typeof document !== 'undefined' && typeof document.querySelector === 'function' && document.querySelector('form[action*="evolve" i] input[name="poketoevolve"], input[name="poketoevolve"]'));
        const confirmTarget = (pokeToEvoEl && pokeToEvoEl.value ? String(pokeToEvoEl.value).trim() : '') ||
            (data && data.targetPokemon ? String(data.targetPokemon).trim() : '');
        if (confirmTarget && (/\bg-?max\b/i.test(confirmTarget) || (
            typeof buildPreloadEvolveOption === 'function' &&
            typeof ownedUserCollection !== 'undefined' &&
            Array.isArray(ownedUserCollection) &&
            ownedUserCollection.length > 0
        ))) {
            if (/\bg-?max\b/i.test(confirmTarget)) {
                syncEvolveCardState(true);
                return;
            }
            const varM = confirmTarget.match(/^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i);
            const rawVar = varM ? varM[1] : 'Normal';
            const normVar = rawVar.toLowerCase() === 'ghost' ? 'Ghostly' : (rawVar.charAt(0).toUpperCase() + rawVar.slice(1).toLowerCase());
            const confirmCheck = buildPreloadEvolveOption(confirmTarget, '', { hasCaughtIcon: false }, normVar);
            if (confirmCheck && (confirmCheck.isOwned || confirmCheck.requiresGmaxChallenge)) {
                syncEvolveCardState(true);
                return;
            }
        }

        await applyModalMoveCheckboxes(modalContainer, data);
    } catch (_) {}
});

function resolveActiveEvolveContainer(requireSelector) {
    const isOpen = (el) => Boolean(el && (typeof isModalElementOpen !== 'function' || isModalElementOpen(el)));
    const overlayCandidates = [
        document.getElementById('DModal'),
        document.getElementById('DMbody'),
        document.querySelector('#delugemodal'),
        document.querySelector('.modal')
    ];
    for (let i = 0; i < overlayCandidates.length; i++) {
        const el = overlayCandidates[i];
        if (!isOpen(el)) continue;
        if (requireSelector) {
            if (el.querySelector && el.querySelector(requireSelector)) return el;
        } else {
            const hasFormInput = Boolean(el.querySelector && el.querySelector('input[type="radio"], input[type="checkbox"], form[action*="evolve" i], form[action*="attack" i]'));
            if (hasFormInput || /can evolve into|choose any four attacks|evolved into/i.test(el.textContent || '')) {
                return el;
            }
        }
    }
    const standaloneCandidates = [
        document.querySelector('form[action*="evolve" i]'),
        document.querySelector('form[action*="attack" i]'),
        document.getElementById('content'),
        document.body
    ];
    if (requireSelector) {
        for (let i = 0; i < standaloneCandidates.length; i++) {
            const el = standaloneCandidates[i];
            if (el && el.querySelector && el.querySelector(requireSelector)) return el;
        }
    }
    for (let i = 0; i < standaloneCandidates.length; i++) {
        if (standaloneCandidates[i]) return standaloneCandidates[i];
    }
    return null;
}

function normalizeEvolveBranchSpec(rawName) {
    let s = String(rawName || '').replace(/\s+/g, ' ').trim();
    if (typeof parseEvolveOptionLabelAndReq === 'function') {
        s = String(parseEvolveOptionLabelAndReq(s).name || s).trim();
    }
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
}

function isSameEvolveTargetBranch(nameA, nameB) {
    const a = normalizeEvolveBranchSpec(nameA);
    const b = normalizeEvolveBranchSpec(nameB);
    if (!a.species || !b.species) return false;
    if (a.species !== b.species) return false;
    if (a.regional !== b.regional) return false;
    if (a.isMega !== b.isMega) return false;
    if (a.megaXY !== b.megaXY) return false;
    if (a.isGmax !== b.isGmax) return false;
    if (a.forme && b.forme && a.forme !== b.forme) return false;
    return true;
}

async function selectEvolveBranchRadioCleanly(modalContainer, targetBranchRaw, modalCardCheck) {
    const radios = (modalContainer && modalContainer.querySelectorAll)
        ? Array.from(modalContainer.querySelectorAll('input[type="radio"]'))
        : [];
    if (radios.length === 0) {
        return { ok: true, hasRadios: false, radio: null };
    }
    const stripVarPrefix = (str) => String(str || '').toLowerCase()
        .replace(/^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i, '')
        .replace(/\s+/g, ' ')
        .trim();
    const targetBranch = String(targetBranchRaw || '').toLowerCase().replace(/\s+/g, ' ').trim();

    const parsedRadios = radios.map((r) => {
        const rawText = String(getRadioOptionText(r, modalContainer) || '').replace(/\s+/g, ' ').trim();
        const rVal = String(r.value || '').replace(/\s+/g, ' ').trim();
        const parsedName = (typeof parseEvolveOptionLabelAndReq === 'function')
            ? String(parseEvolveOptionLabelAndReq(rawText).name || rawText).trim()
            : rawText;
        return {
            radio: r,
            rTextLower: rawText.toLowerCase(),
            rValLower: rVal.toLowerCase(),
            rNameLower: parsedName.toLowerCase(),
            rClean: stripVarPrefix(parsedName || rVal)
        };
    });

    let matched = null;
    if (targetBranch) {
        matched = parsedRadios.find(p => isSameEvolveTargetBranch(p.rValLower || p.rNameLower, targetBranch) || isSameEvolveTargetBranch(p.rNameLower, targetBranch)) || null;
    } else if (radios.length === 1) {
        matched = parsedRadios[0];
    } else if (modalCardCheck && Array.isArray(modalCardCheck.options)) {
        const firstIdx = modalCardCheck.options.findIndex(o => o && !o.isOwned && !o.requiresGmaxChallenge);
        if (firstIdx !== -1) {
            const opt = modalCardCheck.options[firstIdx];
            if (opt.radioValue !== undefined) {
                const rv = String(opt.radioValue).toLowerCase().trim();
                matched = parsedRadios.find(p => p.rValLower === rv) || null;
            }
            if (!matched && parsedRadios[firstIdx]) {
                matched = parsedRadios[firstIdx];
            }
        }
    }

    if (!matched || !matched.radio) {
        return { ok: false, hasRadios: true, radio: null };
    }

    const matchedRadio = matched.radio;
    const isOverlay = Boolean(matchedRadio.closest && matchedRadio.closest('#DModal, #DMbody, #delugemodal, .modal'));
    if (!matchedRadio.checked) {
        await humanClickElementVerified(matchedRadio, { skipScroll: isOverlay });
    }
    if (!matchedRadio.checked && modalContainer.querySelector) {
        const lbl = (matchedRadio.id ? modalContainer.querySelector(`label[for="${matchedRadio.id}"]`) : null) ||
                    (matchedRadio.closest ? matchedRadio.closest('label') : null);
        if (lbl) {
            await humanClickElementVerified(lbl, { skipScroll: isOverlay });
        }
    }
    if (!matchedRadio.checked) {
        matchedRadio.checked = true;
        try {
            matchedRadio.dispatchEvent(new Event('input', { bubbles: true }));
            matchedRadio.dispatchEvent(new Event('change', { bubbles: true }));
        } catch (_) {}
    }

    return {
        ok: Boolean(matchedRadio.checked || radios.some(r => r.checked)),
        hasRadios: true,
        radio: matchedRadio
    };
}

function validateActualEvolveSubmissionTarget(modalContainer, targetBranchRaw, modalCardCheck) {
    const radios = (modalContainer && modalContainer.querySelectorAll)
        ? Array.from(modalContainer.querySelectorAll('input[type="radio"]'))
        : [];
    let actualTarget = '';
    if (radios.length > 0) {
        const checkedRadio = radios.find(r => r && r.checked);
        if (!checkedRadio) {
            return { ok: false, reason: 'no_checked_radio', actualTarget: '' };
        }
        const rv = String(checkedRadio.value || '').trim();
        actualTarget = (rv && !/^(on|1|true)$/i.test(rv))
            ? rv
            : String((typeof getRadioOptionText === 'function' ? getRadioOptionText(checkedRadio, modalContainer) : '') || '').trim();
    } else {
        let hiddenEl = null;
        if (modalContainer && typeof modalContainer.querySelector === 'function') {
            hiddenEl = modalContainer.querySelector('input[name="poketoevolve"]');
        }
        if (!hiddenEl && typeof document !== 'undefined' && typeof document.querySelector === 'function') {
            hiddenEl = document.querySelector('form[action*="evolve" i] input[name="poketoevolve"]');
        }
        if (hiddenEl && hiddenEl.value) {
            actualTarget = String(hiddenEl.value).trim();
        } else if (modalCardCheck && Array.isArray(modalCardCheck.options) && modalCardCheck.options.length === 1 && modalCardCheck.options[0].fullName) {
            actualTarget = String(modalCardCheck.options[0].fullName).trim();
        }
    }

    if (targetBranchRaw && actualTarget && !isSameEvolveTargetBranch(actualTarget, targetBranchRaw)) {
        return { ok: false, reason: 'target_mismatch', actualTarget };
    }
    if (actualTarget && /\bg-?max\b/i.test(actualTarget)) {
        return { ok: false, reason: 'gmax_challenge_required', actualTarget };
    }
    if (actualTarget && modalCardCheck && Array.isArray(modalCardCheck.options)) {
        const matchedOpt = modalCardCheck.options.find(o => o && isSameEvolveTargetBranch(o.fullName || o.name || '', actualTarget));
        if (matchedOpt && (matchedOpt.isOwned || matchedOpt.hasCaughtIcon || matchedOpt.requiresGmaxChallenge)) {
            return { ok: false, reason: 'option_owned', actualTarget };
        }
    }
    if (actualTarget && typeof buildPreloadEvolveOption === 'function' && typeof ownedUserCollection !== 'undefined' && Array.isArray(ownedUserCollection) && ownedUserCollection.length > 0) {
        const liveOpt = buildPreloadEvolveOption(actualTarget, '', { hasCaughtIcon: false }, (modalCardCheck && modalCardCheck.variant) || 'Normal');
        if (liveOpt && (liveOpt.isOwned || liveOpt.requiresGmaxChallenge)) {
            return { ok: false, reason: 'collection_owned', actualTarget };
        }
    }
    return { ok: true, actualTarget };
}

ipcRenderer.on('submit-modal-evolve', async (event, data) => {
    try {
        try { sessionStorage.removeItem('deluge_auto_evolve_target'); } catch (_) {}
        const modalContainer = resolveActiveEvolveContainer('input[type="radio"]') || resolveActiveEvolveContainer();
        if (!modalContainer) return;

        const targetBranchRaw = data && data.targetBranch ? String(data.targetBranch).trim() : '';
        const targetBranch = targetBranchRaw.toLowerCase();
        const modalCardCheck = detectEvolveCard();
        if (isModalEvolveSubmissionBlocked(modalCardCheck, targetBranch)) {
            ipcRenderer.sendToHost('evolve-card-detected', modalCardCheck);
            return;
        }
        if (targetBranchRaw) {
            if (!lastClickedPokemonInfo) {
                lastClickedPokemonInfo = { id: lastEvolveAttemptPokemonId || '', name: targetBranchRaw, sourceName: targetBranchRaw, level: 100, types: [] };
            } else {
                lastClickedPokemonInfo.name = targetBranchRaw;
            }
        }

        const radioRes = await selectEvolveBranchRadioCleanly(modalContainer, targetBranchRaw, modalCardCheck);
        if (radioRes.hasRadios && !radioRes.ok) {
            if (modalCardCheck) ipcRenderer.sendToHost('evolve-card-detected', modalCardCheck);
            else syncEvolveCardState(true);
            return;
        }

        const valRes = validateActualEvolveSubmissionTarget(modalContainer, targetBranchRaw, modalCardCheck);
        if (!valRes.ok) {
            if (modalCardCheck) ipcRenderer.sendToHost('evolve-card-detected', modalCardCheck);
            else syncEvolveCardState(true);
            return;
        }

        await new Promise(r => setTimeout(r, getGaussianDelay(260, 65, 170)));
        clickModalEvolveButton(modalContainer);
        setTimeout(() => { syncEvolveCardState(false); autoSyncCurrentPokemonPage(); }, 350);
        setTimeout(() => { syncEvolveCardState(false); autoSyncCurrentPokemonPage(); }, 750);
        setTimeout(() => { syncEvolveCardState(false); autoSyncCurrentPokemonPage(); }, 1250);
    } catch (_) {}
});

ipcRenderer.on('apply-recommended-moves-and-submit', async (event, data) => {
    try {
        try { sessionStorage.removeItem('deluge_auto_evolve_target'); } catch (_) {}
        if (!data || !Array.isArray(data.recommendedMoves)) return;

        // Check if on Change Attacks page with selects
        const selects = Array.from(document.querySelectorAll('form select')).slice(0, 4);
        if (selects.length >= 4) {
            const recMoves = data.recommendedMoves;
            for (let slot = 0; slot < 4; slot++) {
                const targetMove = (recMoves[slot] || '').toLowerCase().trim();
                const sel = selects[slot];
                let matchedIdx = -1;

                for (let optIdx = 0; optIdx < sel.options.length; optIdx++) {
                    const opt = sel.options[optIdx];
                    const optName = (opt.text || opt.value || '')
                        .replace(/\s*\([^)]*\)/g, '')
                        .replace(/\s*\[[^\]]*\]/g, '')
                        .replace(/\s+-\s+.*$/, '')
                        .toLowerCase()
                        .trim();
                    if (optName === targetMove) {
                        matchedIdx = optIdx;
                        break;
                    }
                }

                if (matchedIdx !== -1) {
                    sel.selectedIndex = matchedIdx;
                    sel.dispatchEvent(new Event('change', { bubbles: true }));
                    sel.dispatchEvent(new Event('input', { bubbles: true }));
                }
            }
            await new Promise(r => setTimeout(r, getGaussianDelay(280, 70, 180)));
            const submitBtn = document.querySelector('form input[type="submit"], form button[type="submit"], input[type="submit"][value*="Change" i]');
            if (submitBtn) {
                await humanClickElementVerified(submitBtn, { skipScroll: true });
            }
            return;
        }

        const modalContainer = resolveActiveEvolveContainer('input[type="checkbox"]') || resolveActiveEvolveContainer();
        if (!modalContainer) return;

        const pokeToEvoEl = (modalContainer && typeof modalContainer.querySelector === 'function' && modalContainer.querySelector('input[name="poketoevolve"]')) ||
            (typeof document !== 'undefined' && typeof document.querySelector === 'function' && document.querySelector('form[action*="evolve" i] input[name="poketoevolve"], input[name="poketoevolve"]'));
        const confirmTarget = (pokeToEvoEl && pokeToEvoEl.value ? String(pokeToEvoEl.value).trim() : '') ||
            (data && data.targetPokemon ? String(data.targetPokemon).trim() : '');
        if (confirmTarget && (/\bg-?max\b/i.test(confirmTarget) || (
            typeof buildPreloadEvolveOption === 'function' &&
            typeof ownedUserCollection !== 'undefined' &&
            Array.isArray(ownedUserCollection) &&
            ownedUserCollection.length > 0
        ))) {
            if (/\bg-?max\b/i.test(confirmTarget)) {
                syncEvolveCardState(true);
                return;
            }
            const varM = confirmTarget.match(/^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i);
            const rawVar = varM ? varM[1] : 'Normal';
            const normVar = rawVar.toLowerCase() === 'ghost' ? 'Ghostly' : (rawVar.charAt(0).toUpperCase() + rawVar.slice(1).toLowerCase());
            const confirmCheck = buildPreloadEvolveOption(confirmTarget, '', { hasCaughtIcon: false }, normVar);
            if (confirmCheck && (confirmCheck.isOwned || confirmCheck.requiresGmaxChallenge)) {
                syncEvolveCardState(true);
                return;
            }
        }

        await applyModalMoveCheckboxes(modalContainer, data);
        await new Promise(r => setTimeout(r, getGaussianDelay(280, 70, 180)));
        clickModalEvolveButton(modalContainer);
        setTimeout(() => { syncEvolveCardState(false); autoSyncCurrentPokemonPage(); }, 350);
        setTimeout(() => { syncEvolveCardState(false); autoSyncCurrentPokemonPage(); }, 750);
        setTimeout(() => { syncEvolveCardState(false); autoSyncCurrentPokemonPage(); }, 1250);
    } catch (_) {}
});

ipcRenderer.on('close-modal-and-refresh', () => {
    try {
        try { sessionStorage.removeItem('deluge_auto_evolve_target'); } catch (_) {}
        const modalContainer = resolveActiveEvolveContainer();
        clickModalCloseButton(modalContainer);
    } catch (_) {}
});

ipcRenderer.on('check-evolve-card', () => {
    syncEvolveCardState(true);
});

ipcRenderer.on('sync-current-pokemon-page', () => {
    lastSyncedPokemonPageSig = null;
    autoSyncCurrentPokemonPage();
});

function isSameEvolveSpeciesName(nameA, nameB) {
    const a = String(nameA || '').toLowerCase().replace(/\s+/g, ' ').trim();
    const b = String(nameB || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (!a || !b) return false;
    if (a === b) return true;
    const aNoParen = a.replace(/\s*\([^)]*\)/g, '').trim();
    const bNoParen = b.replace(/\s*\([^)]*\)/g, '').trim();
    if ((a.includes('(') !== b.includes('(')) && aNoParen && aNoParen === bNoParen) return true;
    return false;
}

function checkPendingAutoEvolve() {
    try {
        const raw = sessionStorage.getItem('deluge_auto_evolve_target');
        if (!raw) return;
        const pending = JSON.parse(raw);
        if (!pending || !pending.id || !pending.timestamp || (Date.now() - pending.timestamp > 20000)) {
            sessionStorage.removeItem('deluge_auto_evolve_target');
            return;
        }

        const curPath = String((window && window.location && window.location.pathname) || '').toLowerCase();
        const isChangeAttacksPath = curPath.indexOf('/changeattacks') !== -1 || curPath.indexOf('/change_attack') !== -1;
        const isTargetEvolvePath = curPath.indexOf('/pokemon/evolve/' + String(pending.id).toLowerCase()) !== -1;
        const openCard = detectEvolveCard();

        // Once on changeattacks, completion, or terminal error screen, purge handoff immediately
        if (isChangeAttacksPath || (openCard && (openCard.isMoveSelection || openCard.isComplete || openCard.cannotEvolveFurther))) {
            sessionStorage.removeItem('deluge_auto_evolve_target');
            if (openCard && openCard.cannotEvolveFurther) {
                ipcRenderer.sendToHost('evolve-card-detected', openCard);
            }
            return;
        }

        if (openCard && openCard.isOpen && !openCard.isMoveSelection && !openCard.isComplete) {
            // Always consume the handoff token once we are on the evolve page/modal so it can NEVER re-fire after evolving
            sessionStorage.removeItem('deluge_auto_evolve_target');
            if (pending.managedByHostAuto) {
                ipcRenderer.sendToHost('evolve-card-detected', openCard);
                return;
            }
            const pendingNameLower = String(pending.name || '').toLowerCase().trim();
            const openNameLower = String(openCard.fullName || '').toLowerCase().trim();
            if (pendingNameLower && openNameLower && !isSameEvolveSpeciesName(openNameLower, pendingNameLower)) {
                ipcRenderer.sendToHost('evolve-card-detected', openCard);
                return;
            }
            const targetBranchRaw = String(pending.targetBranch || '').trim();
            const targetBranch = targetBranchRaw.toLowerCase();
            if (isModalEvolveSubmissionBlocked(openCard, targetBranch)) {
                ipcRenderer.sendToHost('evolve-card-detected', openCard);
                return;
            }
            const dModal = document.getElementById('DModal');
            const dmBody = document.getElementById('DMbody');
            const modalContainer = (typeof resolveActiveEvolveContainer === 'function')
                ? (resolveActiveEvolveContainer('input[type="radio"]') || resolveActiveEvolveContainer())
                : (((dModal && (typeof isModalElementOpen !== 'function' || isModalElementOpen(dModal)) && dModal.querySelector && dModal.querySelector('input[type="radio"]')) ? dModal : null) ||
                   ((dmBody && (typeof isModalElementOpen !== 'function' || isModalElementOpen(dmBody)) && dmBody.querySelector && dmBody.querySelector('input[type="radio"]')) ? dmBody : null) ||
                   document.querySelector('form[action*="evolve" i], #delugemodal, .modal, #content, body'));
            if (modalContainer) {
                selectEvolveBranchRadioCleanly(modalContainer, targetBranchRaw, openCard).then((radioRes) => {
                    if (radioRes && radioRes.hasRadios && !radioRes.ok) {
                        ipcRenderer.sendToHost('evolve-card-detected', openCard);
                        return;
                    }
                    const valRes = validateActualEvolveSubmissionTarget(modalContainer, targetBranchRaw, openCard);
                    if (!valRes.ok) {
                        ipcRenderer.sendToHost('evolve-card-detected', openCard);
                        return;
                    }
                    const stepDelay = (typeof getGaussianDelay === 'function') ? getGaussianDelay(260, 65, 160) : 240;
                    setTimeout(() => clickModalEvolveButton(modalContainer), stepDelay);
                }).catch(() => {});
                return;
            }
            return;
        }

        // If we already navigated directly to /pokemon/evolve/<id> and are now back on /pokemon (or already on that path),
        // NEVER re-click the link (after evolving, that same ID now belongs to the evolved stage, e.g. G-Max Challenge!)
        if (isTargetEvolvePath || pending.navigatedDirectly) {
            sessionStorage.removeItem('deluge_auto_evolve_target');
            return;
        }

        const link = document.querySelector(`a[href*="/pokemon/evolve/${pending.id}"]`) ||
                     document.querySelector(`a.evolve[href*="${pending.id}"]`);
        if (link) {
            sessionStorage.removeItem('deluge_auto_evolve_target');
            const pendingNameLower = String(pending.name || '').toLowerCase().trim();
            const cardEl = typeof link.closest === 'function' ? link.closest('.row, tr, div[data-pkid], .prow, .pkmn') : null;
            const cardText = cardEl ? String(cardEl.textContent || '').toLowerCase() : '';
            if (pendingNameLower && cardText && !cardText.includes(pendingNameLower)) {
                return;
            }
            dispatchHumanClick(link);
            return;
        }
    } catch (_) {}
}

ipcRenderer.on('trigger-evolve-pokemon', async (event, data) => {
    try {
        const pokeId = data && data.pokemonId;
        const pokeName = (data && data.name ? data.name : '').toLowerCase();
        const targetBranchRaw = (data && data.targetBranch ? String(data.targetBranch).trim() : '');
        const targetBranch = targetBranchRaw.toLowerCase();

        if (pokeId && typeof lastEvolveAttemptPokemonId !== 'undefined') {
            lastEvolveAttemptPokemonId = String(pokeId);
        }
        if (data && data.name) {
            lastClickedPokemonInfo = {
                id: pokeId || '',
                name: targetBranchRaw || data.name,
                sourceName: data.name,
                level: data.level || 100,
                types: data.types || []
            };
        }

        // If the Evolve modal is already open for this Pokemon, submit the evolution directly (unless blocked or closeModalFirst)
        const openCard = detectEvolveCard();
        const openName = (openCard && openCard.fullName ? openCard.fullName : '').toLowerCase();
        const isSameOpenModal = Boolean(
            openCard && openCard.isOpen && !openCard.isMoveSelection && !openCard.isComplete &&
            (!pokeName || isSameEvolveSpeciesName(openName, pokeName))
        );
        if (isSameOpenModal && !(data && data.closeModalFirst)) {
            if (isModalEvolveSubmissionBlocked(openCard, targetBranch)) {
                ipcRenderer.sendToHost('evolve-card-detected', openCard);
                return;
            }
            const dModal = document.getElementById('DModal');
            const dmBody = document.getElementById('DMbody');
            const modalContainer = (typeof resolveActiveEvolveContainer === 'function')
                ? (resolveActiveEvolveContainer('input[type="radio"]') || resolveActiveEvolveContainer())
                : (((dModal && (typeof isModalElementOpen !== 'function' || isModalElementOpen(dModal)) && dModal.querySelector && dModal.querySelector('input[type="radio"]')) ? dModal : null) ||
                   ((dmBody && (typeof isModalElementOpen !== 'function' || isModalElementOpen(dmBody)) && dmBody.querySelector && dmBody.querySelector('input[type="radio"]')) ? dmBody : null) ||
                   document.querySelector('form[action*="evolve" i], #delugemodal, .modal, #content, body'));
            if (modalContainer) {
                const radioRes = await selectEvolveBranchRadioCleanly(modalContainer, targetBranchRaw, openCard);
                if (radioRes.hasRadios && !radioRes.ok) {
                    ipcRenderer.sendToHost('evolve-card-detected', openCard);
                    return;
                }
                const valRes = validateActualEvolveSubmissionTarget(modalContainer, targetBranchRaw, openCard);
                if (!valRes.ok) {
                    ipcRenderer.sendToHost('evolve-card-detected', openCard);
                    return;
                }
                const stepDelay = (typeof getGaussianDelay === 'function') ? getGaussianDelay(260, 65, 160) : 240;
                setTimeout(() => clickModalEvolveButton(modalContainer), stepDelay);
                return;
            }
        }

        // If switching away from an unproceedable/completed/different #DModal on /pokemon, close it cleanly first
        const isStandaloneEvolvePage = window.location.pathname.indexOf('/evolve') !== -1 || window.location.pathname.indexOf('/change_attack') !== -1;
        if (!isStandaloneEvolvePage && ((data && data.closeModalFirst) || (openCard && openCard.isOpen && !isSameOpenModal))) {
            const dModal = document.getElementById('DModal');
            const dmBody = document.getElementById('DMbody');
            const modalContainer = (dModal && isModalElementOpen(dModal)) ? dModal : ((dmBody && isModalElementOpen(dmBody)) ? dmBody : null);
            if (modalContainer) {
                clickModalCloseButton(modalContainer);
                const closeDelay = (typeof getGaussianDelay === 'function') ? getGaussianDelay(260, 50, 180) : 250;
                await new Promise(r => setTimeout(r, closeDelay));
            }
        }

        const tryScrollAndVerifyEvolveLink = (linkEl) => {
            if (!linkEl) return false;
            if (typeof isElementVisible === 'function' && !isElementVisible(linkEl)) return false;
            const rawHref = String((linkEl.getAttribute ? linkEl.getAttribute('href') : linkEl.href) || '').toLowerCase();
            if (!rawHref.includes('/pokemon/evolve/') || rawHref.includes('/multiselect') || rawHref.includes('/release') || rawHref.includes('/trade')) {
                return false;
            }
            try {
                if (typeof linkEl.scrollIntoView === 'function') {
                    linkEl.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'center' });
                }
            } catch (_) {}
            if (typeof isSafeInteractableElement === 'function') {
                return isSafeInteractableElement(linkEl);
            }
            return true;
        };

        const preferDirectNavigate = Boolean(data && data.preferDirectNavigate);

        if (pokeId && !preferDirectNavigate) {
            const linkList = (typeof document.querySelectorAll === 'function')
                ? Array.from(document.querySelectorAll(`a[href*="/pokemon/evolve/${pokeId}"], a.evolve[href*="${pokeId}"]`))
                : [document.querySelector(`a[href*="/pokemon/evolve/${pokeId}"]`), document.querySelector(`a.evolve[href*="${pokeId}"]`)].filter(Boolean);
            const link = linkList.find(l => tryScrollAndVerifyEvolveLink(l));
            if (link) {
                dispatchHumanClick(link);
                if (data && data.managedByHostAuto && typeof setTimeout === 'function') {
                    setTimeout(() => {
                        try {
                            const curP = String((window && window.location && window.location.pathname) || '').toLowerCase();
                            if (curP.indexOf('/evolve') !== -1) return;
                            if (typeof checkHasCaptchaElement === 'function' && checkHasCaptchaElement()) return;
                            const openNow = (typeof detectEvolveCard === 'function') ? detectEvolveCard() : null;
                            if (openNow && openNow.isOpen) return;
                            try {
                                sessionStorage.setItem('deluge_auto_evolve_target', JSON.stringify({
                                    id: pokeId,
                                    name: data.name || '',
                                    targetBranch: targetBranchRaw,
                                    navigatedDirectly: true,
                                    managedByHostAuto: true,
                                    timestamp: Date.now()
                                }));
                            } catch (_) {}
                            window.location.href = `/pokemon/evolve/${pokeId}`;
                        } catch (_) {}
                    }, 2600);
                }
                return;
            }
        }

        if (pokeName && !pokeId && !preferDirectNavigate) {
            const rows = document.querySelectorAll('.row, tr, div[data-pkid], .prow, .pkmn');
            for (let i = 0; i < rows.length; i++) {
                const row = rows[i];
                const text = (row.textContent || '').toLowerCase();
                if (text.includes(pokeName)) {
                    const evoLink = row.querySelector('a.evolve, a[href*="/pokemon/evolve/"]');
                    if (evoLink) {
                        if (tryScrollAndVerifyEvolveLink(evoLink)) {
                            dispatchHumanClick(evoLink);
                            return;
                        }
                        const safeHref = evoLink.getAttribute ? evoLink.getAttribute('href') : '';
                        if (safeHref && safeHref.indexOf('/pokemon/evolve/') !== -1) {
                            window.location.href = safeHref;
                            return;
                        }
                    }
                }
            }
        }

        // Pokemon link is not on the currently displayed page: navigate directly without synthetic DOM injection
        if (pokeId) {
            try {
                sessionStorage.setItem('deluge_auto_evolve_target', JSON.stringify({
                    id: pokeId,
                    name: data.name || '',
                    targetBranch: targetBranchRaw,
                    navigatedDirectly: true,
                    managedByHostAuto: Boolean(data && data.managedByHostAuto),
                    timestamp: Date.now()
                }));
            } catch (_) {}
            window.location.href = `/pokemon/evolve/${pokeId}`;
            return;
        }

        if (window.location.pathname.indexOf('/pokemon') === -1) {
            window.location.href = '/pokemon';
        }
    } catch (_) {}
});

ipcRenderer.on('trigger-change-attack', (event, data) => {
    try {
        const pokeId = data && data.pokemonId;
        if (data && (data.name || pokeId)) {
            lastClickedPokemonInfo = {
                id: pokeId || '',
                name: data.name || '',
                sourceName: data.name || '',
                level: data.level || 100,
                types: Array.isArray(data.types) ? data.types : []
            };
        }
        if (pokeId && window.location.pathname.indexOf('/change_attack/' + pokeId) !== -1) {
            syncEvolveCardState(true);
            return;
        }
        if (pokeId) {
            const link = document.querySelector(`a.chgattack[href*="${pokeId}"]`) ||
                         document.querySelector(`a[href*="/pokemon/change_attack/${pokeId}"]`);
            if (link) {
                dispatchHumanClick(link);
                return;
            }
        }

        const pokeName = (data && data.name ? data.name : '').toLowerCase();
        if (pokeName) {
            const rows = document.querySelectorAll('.row, tr, div[data-pkid], .prow, .pkmn');
            for (let i = 0; i < rows.length; i++) {
                const row = rows[i];
                const text = (row.textContent || '').toLowerCase();
                if (text.includes(pokeName)) {
                    const chgLink = row.querySelector('a.chgattack, a[href*="/pokemon/change_attack/"]');
                    if (chgLink) {
                        dispatchHumanClick(chgLink);
                        return;
                    }
                }
            }
        }

        if (pokeId) {
            window.location.href = `/pokemon/change_attack/${pokeId}`;
            return;
        }

        if (window.location.pathname.indexOf('/pokemon') === -1) {
            window.location.href = '/pokemon';
        }
    } catch (_) {}
});

function checkPendingBoxLocate() {
    try {
        const raw = sessionStorage.getItem('deluge_pending_box_locate');
        if (!raw) return;
        const pending = JSON.parse(raw);
        if (!pending || !pending.id || !pending.timestamp || (Date.now() - pending.timestamp > 20000)) {
            sessionStorage.removeItem('deluge_pending_box_locate');
            return;
        }
        const path = (window.location.pathname || '').toLowerCase();
        if (path.indexOf('/pokemon') === -1 || path.indexOf('/evolve') !== -1) return;
        const row = document.getElementById('poke' + pending.id) ||
                    document.querySelector(`.row[data-pkid="${pending.id}"], div[data-pkid="${pending.id}"]`);
        if (row) {
            sessionStorage.removeItem('deluge_pending_box_locate');
            if (typeof row.scrollIntoView === 'function') {
                row.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }
    } catch (_) {}
}

function checkPendingReleaseConfirmation() {
    try {
        const raw = sessionStorage.getItem('deluge_pending_release_watch');
        if (!raw) return;
        const pending = JSON.parse(raw);
        if (!pending || !pending.id || !pending.timestamp || (Date.now() - pending.timestamp > 45000)) {
            sessionStorage.removeItem('deluge_pending_release_watch');
            return;
        }
        const roots = [
            document.getElementById('DModal'),
            document.getElementById('DMbody'),
            document.getElementById('content'),
            document.body
        ].filter(Boolean);
        let text = '';
        for (let i = 0; i < roots.length; i++) {
            text += ' ' + String(roots[i].innerText || roots[i].textContent || '');
        }
        if (/\bhas been released\b|\breleased\s+into\s+the\s+wild\b|\bsuccessfully\s+released\b/i.test(text)) {
            sessionStorage.removeItem('deluge_pending_release_watch');
            ipcRenderer.sendToHost('pokemon-box-entry-removed', { pokemonId: pending.id, name: pending.name || '' });
        }
    } catch (_) {}
}

ipcRenderer.on('trigger-duplicate-box-action', (event, data) => {
    try {
        if (typeof checkHasCaptchaElement === 'function' && checkHasCaptchaElement()) return;
        const action = String((data && data.action) || 'locate').toLowerCase();
        const pokeId = String((data && data.pokemonId) || '').trim();
        const pokeName = String((data && data.name) || '').trim();
        const liveRow = pokeId
            ? (document.getElementById('poke' + pokeId) || document.querySelector(`.row[data-pkid="${pokeId}"], div[data-pkid="${pokeId}"]`))
            : null;

        if (action === 'locate') {
            if (liveRow && typeof liveRow.scrollIntoView === 'function') {
                liveRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
            try {
                sessionStorage.setItem('deluge_pending_box_locate', JSON.stringify({
                    id: pokeId,
                    name: pokeName,
                    timestamp: Date.now()
                }));
            } catch (_) {}
            window.location.href = pokeName
                ? ('/pokemon/?do=search&filter=' + encodeURIComponent(pokeName))
                : '/pokemon';
            return;
        }

        if (action === 'trade') {
            const link = (liveRow && liveRow.querySelector('a.trade, a[href*="/pokemon/trade/"]')) ||
                         (pokeId ? document.querySelector(`a.trade[href*="${pokeId}"], a[href*="/pokemon/trade/${pokeId}"]`) : null);
            if (link && (typeof isElementVisible !== 'function' || isElementVisible(link))) {
                dispatchHumanClick(link);
            } else if (pokeId) {
                window.location.href = '/pokemon/trade/' + encodeURIComponent(pokeId);
            }
            return;
        }

        if (action === 'quicktrade') {
            const link = (liveRow && liveRow.querySelector('a.quicktradeadd, a[href*="/quicktrade/add/"]')) ||
                         (pokeId ? document.querySelector(`a.quicktradeadd[href*="${pokeId}"], a[href*="/quicktrade/add/${pokeId}"]`) : null);
            if (link && (typeof isElementVisible !== 'function' || isElementVisible(link))) {
                dispatchHumanClick(link);
            } else if (pokeId) {
                window.location.href = '/quicktrade/add/' + encodeURIComponent(pokeId);
            }
            return;
        }

        if (action === 'release') {
            try {
                sessionStorage.setItem('deluge_pending_release_watch', JSON.stringify({
                    id: pokeId,
                    name: pokeName,
                    timestamp: Date.now()
                }));
            } catch (_) {}
            const link = (liveRow && liveRow.querySelector('a.release, a[href*="/pokemon/release/"]')) ||
                         (pokeId ? document.querySelector(`a.release[href*="${pokeId}"], a[href*="/pokemon/release/${pokeId}"]`) : null);
            if (link && (typeof isElementVisible !== 'function' || isElementVisible(link))) {
                dispatchHumanClick(link);
            } else if (pokeId) {
                window.location.href = '/pokemon/release/' + encodeURIComponent(pokeId);
            }
            return;
        }
    } catch (_) {}
});

let lastSyncedPokemonPageSig = null;
function autoSyncCurrentPokemonPage() {
    try {
        const path = (window.location.pathname || '').toLowerCase();
        if (path.indexOf('/pokemon') === -1 || path.indexOf('/evolve') !== -1) return;

        const params = new URLSearchParams(window.location.search || '');
        const isSearch = (params.get('do') === 'search') && Boolean((params.get('filter') || '').trim());
        const searchFilter = isSearch ? String(params.get('filter') || '').trim() : '';
        const cleanPath = path.replace(/\/+$/, '');
        const hasPage2 = Boolean(document.querySelector('a[href*="/pokemon/page/2"]'));
        const isCompleteSinglePageNameSearch = Boolean(isSearch && (cleanPath === '/pokemon') && !hasPage2 && document.getElementById('filterform'));

        const rows = document.querySelectorAll('.row[data-pkid], div[data-pkid]');
        if ((!rows || rows.length === 0) && !isCompleteSinglePageNameSearch) return;

        const pokesOnPage = [];
        let sig = `sf:${searchFilter}|`;
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const id = row.getAttribute('data-pkid');
            if (!id) continue;

            const nameEl = row.querySelector('.name, .nnfield, [data-name]');
            const name = (nameEl ? (nameEl.getAttribute('data-name') || nameEl.textContent) : '').trim();
            const levelMatch = (row.textContent || '').match(/Level:\s*(\d+)/i);
            const level = levelMatch ? parseInt(levelMatch[1], 10) : 1;

            let variant = row.getAttribute('data-class') || '';
            if (!variant) {
                const classEl = row.querySelector('[data-class]');
                if (classEl) variant = classEl.getAttribute('data-class') || '';
            }
            if (!variant) {
                const vMatch = name.match(/^(Normal|Shiny|Metallic|Ghostly|Ghost|Dark|Shadow|Mirage|Chrome|Negative|Retro)\s+/i);
                if (vMatch) variant = vMatch[1];
            }
            if (!variant || variant.toLowerCase() === 'normal') variant = 'Normal';
            else if (variant.toLowerCase() === 'ghost') variant = 'Ghostly';
            else variant = variant.charAt(0).toUpperCase() + variant.slice(1).toLowerCase();

            const types = [];
            const tBtns = row.querySelectorAll('i.tbtn[title], .tbtn[title]');
            for (let tIdx = 0; tIdx < tBtns.length; tIdx++) {
                const tTitle = (tBtns[tIdx].getAttribute('title') || '').trim();
                if (tTitle && !types.includes(tTitle)) types.push(tTitle);
            }

            const moves = [];
            const moveDivs = row.querySelectorAll('.attk div[class*="hoverclr-"]');
            for (let mIdx = 0; mIdx < moveDivs.length; mIdx++) {
                const mText = (moveDivs[mIdx].textContent || '').trim();
                const cls = moveDivs[mIdx].className || '';
                const cMatch = cls.match(/hoverclr-([a-z]+)/i);
                const mType = cMatch ? (cMatch[1].charAt(0).toUpperCase() + cMatch[1].slice(1).toLowerCase()) : 'Normal';
                if (mText) moves.push({ name: mText, type: mType });
            }

            const spriteEl = row.querySelector('img[src]');
            const sprite = spriteEl ? (spriteEl.getAttribute('src') || '') : '';

            const evoLink = row.querySelector('a.evolve, a[href*="/pokemon/evolve/"]');
            const canEvolve = Boolean(evoLink);
            const evolveUrl = evoLink ? evoLink.getAttribute('href') : null;
            const inTeam = (row.textContent || '').includes('In Team') || Boolean(row.querySelector('a[href*="/team/replace"]'));

            pokesOnPage.push({
                id,
                name,
                variant,
                level,
                types,
                moves,
                sprite,
                canEvolve,
                evolveUrl,
                inTeam
            });
            sig += `${id}:${name}:${canEvolve ? 1 : 0}:${level};`;
        }

        if ((pokesOnPage.length > 0 || isCompleteSinglePageNameSearch) && sig !== lastSyncedPokemonPageSig) {
            lastSyncedPokemonPageSig = sig;
            ipcRenderer.sendToHost('pokemon-page-synced', {
                pokemons: pokesOnPage,
                pathname: window.location.pathname,
                isCompleteSinglePageNameSearch,
                searchFilter
            });
        }
    } catch (_) {}
}

// --- 7B. G-MAX CHALLENGE AUTO-ENTRY STATE MACHINE (6-STEP SEQUENCE) ---
const GMAX_ENTRY_STORAGE_KEY = 'deluge_gmax_entry_flow';
const GMAX_ENTRY_TTL_MS = 180000;
let gmaxEntryClickInFlight = false;
let gmaxEntryTimer = null;
let gmaxCurrentHref = '';
let gmaxPageLoadedAt = Date.now();

function readGmaxEntryState() {
    try {
        const raw = sessionStorage.getItem(GMAX_ENTRY_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.active || !parsed.startedAt) {
            sessionStorage.removeItem(GMAX_ENTRY_STORAGE_KEY);
            return null;
        }
        if ((Date.now() - parsed.startedAt) > GMAX_ENTRY_TTL_MS) {
            sessionStorage.removeItem(GMAX_ENTRY_STORAGE_KEY);
            return null;
        }
        return parsed;
    } catch (_) {
        return null;
    }
}

function writeGmaxEntryState(state) {
    try {
        if (!state) {
            sessionStorage.removeItem(GMAX_ENTRY_STORAGE_KEY);
        } else {
            sessionStorage.setItem(GMAX_ENTRY_STORAGE_KEY, JSON.stringify(state));
        }
    } catch (_) {}
}

function clearGmaxEntryFlow(reason, isError) {
    gmaxEntryClickInFlight = false;
    if (gmaxEntryTimer) {
        clearTimeout(gmaxEntryTimer);
        gmaxEntryTimer = null;
    }
    writeGmaxEntryState(null);
    if (reason) {
        try {
            ipcRenderer.sendToHost('gmax-challenge-flow-status', {
                step: isError ? 'error' : 'completed',
                message: reason
            });
        } catch (_) {}
    }
}

function isGmaxNavOrFooterElement(el) {
    if (!el) return true;
    return Boolean(el.closest && el.closest('#del_header, #navwrap, nav, header, #logo, #userloggedin, #footer, footer'));
}

function getNormalizedControlText(el) {
    if (!el) return '';
    const raw = (el.value || el.innerText || el.textContent || '');
    return String(raw).replace(/\s+/g, ' ').trim();
}

function isClickableGmaxControl(el) {
    if (!el) return false;
    if (isGmaxNavOrFooterElement(el)) return false;
    if (!isElementVisible(el) || isCatchHoneypotTrap(el)) return false;
    if (el.disabled || (el.getAttribute && el.getAttribute('disabled') !== null)) return false;
    if (el.getAttribute && el.getAttribute('aria-disabled') === 'true') return false;
    if (el.classList && (el.classList.contains('disabled') || el.classList.contains('btn-disabled'))) return false;
    return true;
}

function queryGmaxControls(root) {
    const scope = root || document;
    const raw = scope.querySelectorAll('button, input[type="submit"], input[type="button"], a');
    const out = [];
    for (let i = 0; i < raw.length; i++) {
        if (isClickableGmaxControl(raw[i])) out.push(raw[i]);
    }
    return out;
}

function findGmaxCardForButton(btn) {
    let cur = btn ? btn.parentElement : null;
    for (let depth = 0; cur && depth < 5; depth++) {
        const btns = cur.querySelectorAll('button, input[type="submit"], input[type="button"], a');
        let eligibilityBtnCount = 0;
        for (let i = 0; i < btns.length; i++) {
            const t = getNormalizedControlText(btns[i]).toLowerCase();
            if (t === 'choose' || t === 'not eligible') {
                eligibilityBtnCount++;
            }
        }
        if (eligibilityBtnCount > 1) return null;
        const cardTxt = getNormalizedControlText(cur);
        if (cardTxt.length >= 12 && cardTxt.length <= 320 && /level\s*:?\s*\d+/i.test(cardTxt)) {
            return cur;
        }
        cur = cur.parentElement;
    }
    return btn ? btn.parentElement : null;
}

function findGmaxChooseControl(controls, targetName) {
    const candidates = [];
    for (let i = 0; i < controls.length; i++) {
        const el = controls[i];
        if (getNormalizedControlText(el).toLowerCase() === 'choose') {
            candidates.push(el);
        }
    }
    if (candidates.length === 0) return null;
    const cleanFull = String(targetName || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (cleanFull && candidates.length > 1) {
        const cleanBase = cleanFull
            .replace(/^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i, '')
            .trim();
        for (let i = 0; i < candidates.length; i++) {
            const card = findGmaxCardForButton(candidates[i]);
            const cardTxt = card ? getNormalizedControlText(card).toLowerCase() : '';
            if (cardTxt && cardTxt.indexOf(cleanFull) !== -1) return candidates[i];
        }
        if (cleanBase) {
            for (let i = 0; i < candidates.length; i++) {
                const card = findGmaxCardForButton(candidates[i]);
                const cardTxt = card ? getNormalizedControlText(card).toLowerCase() : '';
                if (cardTxt && cardTxt.indexOf(cleanBase) !== -1) return candidates[i];
            }
        }
    }
    return candidates[0];
}

function findGmaxPayControl(controls) {
    for (let i = 0; i < controls.length; i++) {
        const el = controls[i];
        const txt = getNormalizedControlText(el).toLowerCase();
        if (!txt || txt.length > 90) continue;
        if (/cancel|abandon|forfeit|change|back/.test(txt)) continue;
        if ((/\bpay\b/.test(txt) && /\bstart\s*challenge\b/.test(txt)) ||
            /^pay\s*[0-9,]+\s*(?:and\s+)?start\s*challenge/.test(txt) ||
            /\bstart\s*challenge\b/.test(txt)) {
            return el;
        }
    }
    return null;
}

function findGmaxChallengePageControl(controls, currentPath) {
    const p = String(currentPath || '').toLowerCase();
    if (p === '/challenge/gmax' || p === '/challenge/gmax/') return null;
    for (let i = 0; i < controls.length; i++) {
        const el = controls[i];
        const txt = getNormalizedControlText(el).toLowerCase();
        const rawHref = (el.getAttribute && el.getAttribute('href')) || el.href || '';
        const href = String(rawHref).toLowerCase();
        if (/abandon|forfeit|cancel/.test(txt)) continue;
        if (/\bg\s*-?\s*max\s+challenge\s+page\b/.test(txt)) {
            return el;
        }
        if (el.tagName && el.tagName.toLowerCase() === 'a' && href.indexOf('/challenge/gmax') !== -1 && txt.length > 0 && txt.length <= 60) {
            return el;
        }
    }
    return null;
}

function findGmaxBattleControl(controls) {
    for (let i = 0; i < controls.length; i++) {
        const el = controls[i];
        const txt = getNormalizedControlText(el).toLowerCase();
        if (!txt || txt.length > 30) continue;
        if (/abandon|forfeit|cancel|change|quit|back|home|login/.test(txt)) continue;
        if (/^battle!?$/.test(txt) || /^start\s*battle!?$/.test(txt)) {
            return el;
        }
    }
    return null;
}

function findGmaxContinueControl(controls) {
    let partialMatch = null;
    for (let i = 0; i < controls.length; i++) {
        const el = controls[i];
        const txt = getNormalizedControlText(el).toLowerCase();
        if (!txt || txt.length > 32) continue;
        if (/switch|forfeit|abandon|cancel|home|login/.test(txt)) continue;
        if (el.tagName && el.tagName.toLowerCase() === 'a') {
            const rawHref = (el.getAttribute && el.getAttribute('href')) || el.href || '';
            const href = String(rawHref).toLowerCase();
            if (href === '/' || href.indexOf('/home') !== -1 || href.indexOf('/login') !== -1) continue;
        }
        if (/^continue!?$/.test(txt)) {
            return el;
        }
        if (!partialMatch && /^continue\b/.test(txt)) {
            partialMatch = el;
        }
    }
    return partialMatch;
}

function isGmaxStageDone(clickedSteps, stage) {
    const rec = clickedSteps && clickedSteps[stage];
    if (!rec) return false;
    if (typeof rec === 'number' || rec === true) return true;
    const count = rec.count || 1;
    const ts = rec.ts || 0;
    if (stage === 'pay') return count >= 1;
    if (count >= 2) return true;
    return (Date.now() - ts) < 3000;
}

function getGmaxStageAttemptCount(clickedSteps, stage) {
    const rec = clickedSteps && clickedSteps[stage];
    if (!rec) return 0;
    if (typeof rec === 'number' || rec === true) return 1;
    return rec.count || 1;
}

function evaluateGmaxEntryStepOnPage(state, currentPath, controls) {
    if (!state || !state.active) return null;
    const clicked = state.clickedSteps || {};
    const path = String(currentPath || '').toLowerCase();
    const battleBtn = findGmaxBattleControl(controls);

    if (clicked.battle && !battleBtn) {
        const continueBtn = findGmaxContinueControl(controls);
        if (continueBtn && !isGmaxStageDone(clicked, 'continue')) {
            return { stage: 'continue', el: continueBtn, message: 'Clicking Continue to start battle...' };
        }
        return null;
    }

    if (path.indexOf('/challenge') === 0 || path.indexOf('/gmax') === 0) {
        if (battleBtn && !isGmaxStageDone(clicked, 'battle')) {
            return { stage: 'battle', el: battleBtn, message: 'Clicking Battle to enter arena...' };
        }
    }

    if (path.indexOf('/gmax') === 0) {
        const challengePageBtn = findGmaxChallengePageControl(controls, path);
        if (challengePageBtn && !isGmaxStageDone(clicked, 'challengePage')) {
            return { stage: 'challengePage', el: challengePageBtn, message: 'Opening G-Max Challenge Page...' };
        }

        const payBtn = findGmaxPayControl(controls);
        if (payBtn && !isGmaxStageDone(clicked, 'pay')) {
            return { stage: 'pay', el: payBtn, message: 'Paying fee & starting G-Max Challenge...' };
        }

        if (path === '/gmax' || path === '/gmax/' || path.indexOf('/gmax/choose') === 0) {
            const chooseBtn = findGmaxChooseControl(controls, state.targetName);
            if (chooseBtn && !isGmaxStageDone(clicked, 'choose')) {
                return { stage: 'choose', el: chooseBtn, message: 'Choosing G-Max target Pokemon...' };
            }
        }
    }

    return null;
}

function checkGmaxEntryIdleState(state, path, elapsedMs) {
    const clicked = state.clickedSteps || {};
    const bodyTxt = (document.body && (document.body.innerText || document.body.textContent) || '').toLowerCase();
    if (clicked.battle && path.indexOf('/battle') !== -1 && elapsedMs >= 1500) {
        const hasAttackControls = document.querySelectorAll('input[type="radio"][name*="attack" i], input[type="submit"][value*="attack" i]').length > 0;
        if (hasAttackControls) {
            clearGmaxEntryFlow('G-Max Challenge Battle ready!', false);
            return true;
        }
    }

    if (clicked.battle && (path === '/battle/challenge' || path === '/battle/challenge/') && elapsedMs >= 2200) {
        const hasLeadRadios = document.querySelectorAll('input[type="radio"][name*="pokeselect" i], input[type="radio"][name*="spoke" i]').length > 0;
        const hasActiveBattleDom = Boolean(
            document.getElementById('opponent') ||
            document.querySelector('input[type="submit"][value*="attack" i], input[type="submit"][value*="continue" i], input[type="submit"][value*="skip" i], input[type="submit"][value*="switch" i], input[type="submit"][value*="next battle" i]')
        );
        const hasTeamLeft = document.querySelectorAll('#teamleft .battlelistitem').length > 0;
        const hasCompleteBanner = /well\s+done|g-?max\s+evolution|proceed\s+with\s+g-?max/i.test(bodyTxt);
        if (!hasLeadRadios && !hasActiveBattleDom && !hasTeamLeft && !hasCompleteBanner) {
            if ((state.blankBattleRetries || 0) < 2) {
                state.blankBattleRetries = (state.blankBattleRetries || 0) + 1;
                if (state.clickedSteps) {
                    delete state.clickedSteps.battle;
                    delete state.clickedSteps.continue;
                }
                writeGmaxEntryState(state);
                try {
                    ipcRenderer.sendToHost('gmax-challenge-flow-status', {
                        step: 'recovering-blank-challenge',
                        message: 'Blank /battle/challenge detected - retrying via /gmax...'
                    });
                } catch (_) {}
                window.location.href = 'https://www.delugerpg.com/gmax';
                return true;
            }
            clearGmaxEntryFlow('Blank /battle/challenge persisted after retries.', true);
            return true;
        }
    }

    if (Object.keys(clicked).length > 0 && path.indexOf('/gmax') !== 0 && path.indexOf('/challenge') !== 0 && path.indexOf('/battle') !== 0 && elapsedMs >= 1000) {
        clearGmaxEntryFlow(null, false);
        return true;
    }

    if ((path === '/gmax' || path === '/gmax/') && !clicked.choose && !clicked.challengePage && elapsedMs >= 1200) {
        if (/you have 0 pokemon|no pokemon.*eligible|not eligible/i.test(bodyTxt) || document.querySelector('.notify_error, .alert-danger')) {
            clearGmaxEntryFlow('No eligible Lv 100 G-Max Pokemon found on /gmax (use Change Team first).', true);
            return true;
        }
    }

    if (path.indexOf('/gmax/confirm') === 0 && !clicked.pay && elapsedMs >= 1200) {
        if (/not enough|insufficient|don[']t have enough/i.test(bodyTxt) || document.querySelector('.notify_error, .alert-danger')) {
            clearGmaxEntryFlow('Cannot start G-Max Challenge (insufficient coins or error).', true);
            return true;
        }
    }

    if ((path.indexOf('/challenge/gmax') === 0 || (path.indexOf('/gmax') === 0 && clicked.challengePage)) && !clicked.battle && elapsedMs >= 2500) {
        if (/change it back|team has changed/i.test(bodyTxt) || document.querySelector('.notify_error, .alert-danger')) {
            clearGmaxEntryFlow('Cannot start battle on G-Max Challenge page (check active team notice).', true);
            return true;
        }
    }

    return false;
}

function scheduleGmaxEntryStepCheck(delayMs) {
    if (gmaxEntryTimer) {
        clearTimeout(gmaxEntryTimer);
        gmaxEntryTimer = null;
    }
    gmaxEntryTimer = setTimeout(() => {
        gmaxEntryTimer = null;
        processGmaxChallengeEntryStep();
    }, typeof delayMs === 'number' ? delayMs : 150);
}

function processGmaxChallengeEntryStep() {
    if (typeof readGmaxEvolveState === 'function' && readGmaxEvolveState()) return;
    const state = readGmaxEntryState();
    if (!state) return;

    const hrefNow = window.location.href || '';
    if (hrefNow !== gmaxCurrentHref) {
        gmaxCurrentHref = hrefNow;
        gmaxPageLoadedAt = Date.now();
    }

    const path = (window.location.pathname || '').toLowerCase();
    if (path.indexOf('/login') !== -1) {
        clearGmaxEntryFlow('G-Max entry stopped on login page.', false);
        return;
    }
    if (path.indexOf('/battle/trainer') !== -1 || path.indexOf('/battle/gym') !== -1 || path.indexOf('/npc/') !== -1) {
        clearGmaxEntryFlow(null, false);
        return;
    }
    if (path.indexOf('/map') !== -1 || isWildCatchContext()) {
        clearGmaxEntryFlow(null, false);
        return;
    }
    if (path.indexOf('/unlock') !== -1 || (typeof checkHasCaptchaElement === 'function' && checkHasCaptchaElement())) {
        clearGmaxEntryFlow('Paused: Captcha/Unlock detected during G-Max entry.', true);
        return;
    }

    if (state.clickedSteps && state.clickedSteps.continue) {
        clearGmaxEntryFlow('G-Max Challenge Battle ready!', false);
        return;
    }

    if (state.clickedSteps && state.clickedSteps.battle && path.indexOf('/battle') !== -1) {
        const hasLeadRadios = document.querySelectorAll('input[type="radio"][name*="pokeselect" i], input[type="radio"][name*="spoke" i]').length > 0;
        const hasActiveOrPostBattleDom = Boolean(
            document.getElementById('opponent') ||
            document.querySelector('input[type="submit"][value*="attack" i], input[type="submit"][value*="continue" i], input[type="submit"][value*="skip" i], input[type="submit"][value*="switch" i]')
        );
        if (hasLeadRadios || hasActiveOrPostBattleDom) {
            clearGmaxEntryFlow('G-Max Challenge Battle ready! Deploying optimal lead...', false);
            setTimeout(() => {
                try { detectBattleOpponents(); } catch (_) {}
            }, 250);
            return;
        }
    }

    if (gmaxEntryClickInFlight) return;

    const controls = queryGmaxControls(document);
    const match = evaluateGmaxEntryStepOnPage(state, path, controls);
    if (!match || !match.el) {
        checkGmaxEntryIdleState(state, path, Date.now() - gmaxPageLoadedAt);
        return;
    }

    gmaxEntryClickInFlight = true;
    const stepDelay = (typeof getGaussianDelay === 'function') ? getGaussianDelay(1150, 280, 780) : 1050;
    setTimeout(async () => {
        try {
            const freshState = readGmaxEntryState();
            if (!freshState || isGmaxStageDone(freshState.clickedSteps || {}, match.stage)) {
                return;
            }
            const latestPath = (window.location.pathname || '').toLowerCase();
            if (latestPath.indexOf('/unlock') !== -1 || (typeof checkHasCaptchaElement === 'function' && checkHasCaptchaElement())) {
                clearGmaxEntryFlow('Paused: Captcha/Unlock detected during G-Max entry.', true);
                return;
            }
            if (!isClickableGmaxControl(match.el)) {
                return;
            }

            if (match.el.tagName && match.el.tagName.toLowerCase() === 'a') {
                if (match.el.target === '_blank') match.el.target = '_self';
                try {
                    match.el.style.setProperty('pointer-events', 'auto', 'important');
                    match.el.style.setProperty('cursor', 'pointer', 'important');
                } catch (_) {}
            }

            const prevCount = getGmaxStageAttemptCount(freshState.clickedSteps || {}, match.stage);
            if (!freshState.clickedSteps) freshState.clickedSteps = {};
            freshState.clickedSteps[match.stage] = { ts: Date.now(), count: prevCount + 1 };
            writeGmaxEntryState(freshState);

            const dbgCoords = (typeof getViewportDipCoords === 'function') ? getViewportDipCoords(match.el) : null;
            console.log(
                `[PokePreload] [G-Max Entry] Clicking stage=${match.stage} attempt=${prevCount + 1} <${match.el.tagName}> "${getNormalizedControlText(match.el)}" coords=${dbgCoords ? `${dbgCoords.x},${dbgCoords.y}(valid=${dbgCoords.valid})` : 'n/a'}`
            );

            try {
                ipcRenderer.sendToHost('gmax-challenge-flow-status', {
                    step: 'progress',
                    stage: match.stage,
                    message: match.message
                });
            } catch (_) {}

            await humanClickElementVerified(match.el);

            if (match.stage === 'continue') {
                clearGmaxEntryFlow('G-Max Challenge Battle ready!', false);
                setTimeout(() => {
                    try { detectBattleOpponents(); } catch (_) {}
                }, 350);
            } else {
                scheduleGmaxEntryStepCheck(650 + Math.floor(Math.random() * 350));
            }
        } catch (err) {
            console.warn('[PokePreload] [G-Max Entry] Step click error:', err && err.message ? err.message : err);
        } finally {
            gmaxEntryClickInFlight = false;
        }
    }, stepDelay);
}

ipcRenderer.on('start-gmax-challenge-flow', (event, data) => {
    try {
        if (typeof clearGmaxEvolveFlow === 'function') {
            clearGmaxEvolveFlow(null, false);
        }
        const incomingId = (data && data.startedAt) || Date.now();
        const existing = readGmaxEntryState();
        if (existing && existing.id === incomingId) {
            scheduleGmaxEntryStepCheck(100);
            return;
        }
        writeGmaxEntryState({
            active: true,
            id: incomingId,
            startedAt: Date.now(),
            targetName: (data && data.targetName) ? String(data.targetName).trim() : '',
            variant: (data && data.variant) ? String(data.variant).trim() : '',
            clickedSteps: {}
        });
        gmaxEntryClickInFlight = false;
        gmaxCurrentHref = window.location.href || '';
        gmaxPageLoadedAt = Date.now();
        scheduleGmaxEntryStepCheck(120);
    } catch (_) {}
});

ipcRenderer.on('abort-gmax-challenge-flow', () => {
    clearGmaxEntryFlow(null, false);
});

// --- 7C. G-MAX POST-CHALLENGE AUTO-EVOLVE STATE MACHINE (4-STEP SEQUENCE) ---
const GMAX_EVOLVE_STORAGE_KEY = 'deluge_gmax_evolve_flow';
const GMAX_EVOLVE_TTL_MS = 120000;
let gmaxEvolveClickInFlight = false;
let gmaxEvolveTimer = null;
let gmaxEvolveCurrentHref = '';
let gmaxEvolvePageLoadedAt = Date.now();

function readGmaxEvolveState() {
    try {
        const raw = sessionStorage.getItem(GMAX_EVOLVE_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.active || !parsed.startedAt) {
            sessionStorage.removeItem(GMAX_EVOLVE_STORAGE_KEY);
            return null;
        }
        if ((Date.now() - parsed.startedAt) > GMAX_EVOLVE_TTL_MS) {
            sessionStorage.removeItem(GMAX_EVOLVE_STORAGE_KEY);
            return null;
        }
        return parsed;
    } catch (_) {
        return null;
    }
}

function writeGmaxEvolveState(state) {
    try {
        if (!state) {
            sessionStorage.removeItem(GMAX_EVOLVE_STORAGE_KEY);
        } else {
            sessionStorage.setItem(GMAX_EVOLVE_STORAGE_KEY, JSON.stringify(state));
        }
    } catch (_) {}
}

function clearGmaxEvolveFlow(reason, isError, extraPayload = null) {
    gmaxEvolveClickInFlight = false;
    if (gmaxEvolveTimer) {
        clearTimeout(gmaxEvolveTimer);
        gmaxEvolveTimer = null;
    }
    writeGmaxEvolveState(null);
    const hasStep = Boolean(extraPayload && extraPayload.step);
    if (reason || hasStep) {
        try {
            const payload = Object.assign({
                step: isError ? 'error' : 'completed',
                message: reason || ''
            }, extraPayload || {});
            ipcRenderer.sendToHost('gmax-evolve-flow-status', payload);
        } catch (_) {}
    }
}

function findGmaxPostBattleVisitControl(controls) {
    for (let i = 0; i < controls.length; i++) {
        const el = controls[i];
        const txt = getNormalizedControlText(el).toLowerCase();
        const rawHref = (el.getAttribute && el.getAttribute('href')) || el.href || '';
        const href = String(rawHref).toLowerCase();
        if (!txt || txt.length > 60) continue;
        if (/abandon|forfeit|cancel|no\b|back|home|login/.test(txt)) continue;
        if (/^g-?max\s+challenge$/i.test(txt)) {
            return el;
        }
        if (el.tagName && el.tagName.toLowerCase() === 'a') {
            try {
                const parsedHref = href ? new URL(href, 'https://www.delugerpg.com').pathname.toLowerCase().replace(/\/+$/, '') : '';
                if (parsedHref === '/gmax' && txt.indexOf('gmax challenge') !== -1) {
                    return el;
                }
            } catch (_) {}
        }
    }
    return null;
}

function findGmaxEvolveStartControl(controls) {
    for (let i = 0; i < controls.length; i++) {
        const el = controls[i];
        const txt = getNormalizedControlText(el).toLowerCase();
        const rawHref = (el.getAttribute && el.getAttribute('href')) || el.href || '';
        const href = String(rawHref).toLowerCase();
        if (!txt || txt.length > 90) continue;
        if (/abandon|forfeit|cancel|no\b|back|home|login/.test(txt)) continue;
        if (/g-?max\s+evolve\s+your/i.test(txt)) {
            return el;
        }
        if (el.tagName && el.tagName.toLowerCase() === 'a') {
            try {
                const parsedHref = href ? new URL(href, 'https://www.delugerpg.com').pathname.toLowerCase().replace(/\/+$/, '') : '';
                if (parsedHref === '/gmax/evolve') {
                    return el;
                }
            } catch (_) {}
        }
    }
    return null;
}

function findGmaxEvolveConfirmControl(controls) {
    for (let i = 0; i < controls.length; i++) {
        const el = controls[i];
        const txt = getNormalizedControlText(el).toLowerCase();
        const rawHref = (el.getAttribute && el.getAttribute('href')) || el.href || '';
        const href = String(rawHref).toLowerCase();
        if (!txt || txt.length > 60) continue;
        if (/^(no|cancel|back|close|stay)$/i.test(txt)) continue;
        if (/\b(?:abandon|forfeit|cancel)\b/.test(txt)) continue;
        if (/^yes,?\s*g-?max\s+evolve$/i.test(txt) || /\byes\b.*\bg-?max\s+evolve\b/i.test(txt)) {
            return el;
        }
        if (href && href.indexOf('/gmax/evolve/confirm') !== -1) {
            return el;
        }
    }
    return null;
}

function findGmaxReturnToHubControl(controls) {
    for (let i = 0; i < controls.length; i++) {
        const el = controls[i];
        const txt = getNormalizedControlText(el).toLowerCase();
        const rawHref = (el.getAttribute && el.getAttribute('href')) || el.href || '';
        const href = String(rawHref).toLowerCase();
        if (!txt || txt.length > 70) continue;
        if (/abandon|forfeit|cancel|no\b|home|login/.test(txt)) continue;
        if (/return\s+to\s+(?:the\s+)?g-?max\s+challenge/i.test(txt)) {
            return el;
        }
        if (el.tagName && el.tagName.toLowerCase() === 'a') {
            try {
                const parsedHref = href ? new URL(href, 'https://www.delugerpg.com').pathname.toLowerCase().replace(/\/+$/, '') : '';
                if (parsedHref === '/gmax') {
                    return el;
                }
            } catch (_) {}
        }
    }
    return null;
}

function evaluateGmaxEvolveStepOnPage(state, currentPath, controls) {
    if (!state || !state.active) return null;
    const clicked = state.clickedSteps || {};
    const path = String(currentPath || '').toLowerCase().replace(/\/+$/, '') || '/';

    if (path.indexOf('/battle/challenge') === 0 || path.indexOf('/challenge/gmax') === 0) {
        const visitBtn = findGmaxPostBattleVisitControl(controls);
        if (visitBtn && !isGmaxStageDone(clicked, 'visitGmax')) {
            return { stage: 'visitGmax', el: visitBtn, message: 'Visiting G-Max Challenge page to evolve...' };
        }
        return null;
    }

    if (path === '/gmax') {
        if (clicked.confirmEvolve || clicked.returnToGmax || state.notifiedEvolved) {
            return { done: true, step: 'returned-to-gmax', message: 'Returned to G-Max Challenge hub!' };
        }
        const evolveStartBtn = findGmaxEvolveStartControl(controls);
        if (evolveStartBtn && !isGmaxStageDone(clicked, 'startEvolve')) {
            return { stage: 'startEvolve', el: evolveStartBtn, message: 'Opening G-Max Evolution confirmation...' };
        }
        return null;
    }

    if (path === '/gmax/evolve') {
        const confirmBtn = findGmaxEvolveConfirmControl(controls);
        if (confirmBtn && !isGmaxStageDone(clicked, 'confirmEvolve')) {
            return { stage: 'confirmEvolve', el: confirmBtn, message: 'Confirming G-Max Evolution...' };
        }
        return null;
    }

    if (path.indexOf('/gmax/evolve/confirm') === 0) {
        const returnBtn = findGmaxReturnToHubControl(controls);
        if (returnBtn && !isGmaxStageDone(clicked, 'returnToGmax')) {
            return { stage: 'returnToGmax', el: returnBtn, message: 'Returning to G-Max Challenge hub...' };
        }
        return null;
    }

    return null;
}

function scheduleGmaxEvolveStepCheck(delayMs) {
    if (gmaxEvolveTimer) {
        clearTimeout(gmaxEvolveTimer);
        gmaxEvolveTimer = null;
    }
    gmaxEvolveTimer = setTimeout(() => {
        gmaxEvolveTimer = null;
        processGmaxEvolveStep();
    }, typeof delayMs === 'number' ? delayMs : 150);
}

function processGmaxEvolveStep() {
    if (typeof readGmaxEntryState === 'function' && readGmaxEntryState()) return;
    const state = readGmaxEvolveState();
    if (!state) return;

    const hrefNow = window.location.href || '';
    if (hrefNow !== gmaxEvolveCurrentHref) {
        gmaxEvolveCurrentHref = hrefNow;
        gmaxEvolvePageLoadedAt = Date.now();
    }

    const path = (window.location.pathname || '').toLowerCase();
    if (path.indexOf('/login') !== -1) {
        clearGmaxEvolveFlow('G-Max evolution stopped on login page.', false);
        return;
    }
    if (path.indexOf('/battle/trainer') !== -1 || path.indexOf('/battle/gym') !== -1 || path.indexOf('/npc/') !== -1) {
        clearGmaxEvolveFlow(null, false);
        return;
    }
    if (path.indexOf('/map') !== -1 || isWildCatchContext()) {
        clearGmaxEvolveFlow(null, false);
        return;
    }
    if (path.indexOf('/unlock') !== -1 || (typeof checkHasCaptchaElement === 'function' && checkHasCaptchaElement())) {
        clearGmaxEvolveFlow('Paused: Captcha/Unlock detected during G-Max evolution.', true);
        return;
    }

    if (path.indexOf('/gmax/evolve/confirm') !== -1 && !state.notifiedEvolved) {
        const docText = document.body ? (document.body.innerText || document.body.textContent || '') : '';
        const gmaxMatch = docText.match(/your\s+([^\r\n!]+?)\s+(?:has\s+evolved\s+into|evolved\s+into|gigantamax\s+evolved\s+into)\s+([^\r\n!]+)/i);
        const gmaxSuccessMatch = docText.match(/successfully\s+g-?max\s+evolved\s+([^\r\n!]+)/i);
        const parsedFrom = (gmaxMatch && gmaxMatch[1])
            ? gmaxMatch[1].trim()
            : ((gmaxSuccessMatch && gmaxSuccessMatch[1]) ? gmaxSuccessMatch[1].trim() : (state.targetName || ''));
        const parsedTo = (gmaxMatch && gmaxMatch[2]) ? gmaxMatch[2].trim() : '';
        if (parsedFrom || parsedTo || /(?:evolved\s+into|successfully\s+g-?max\s+evolved)/i.test(docText)) {
            state.notifiedEvolved = true;
            state.fromName = parsedFrom || state.fromName || '';
            state.toName = parsedTo || state.toName || '';
            writeGmaxEvolveState(state);
            try {
                ipcRenderer.sendToHost('gmax-evolve-flow-status', {
                    step: 'evolved',
                    targetId: state.targetId || null,
                    fromName: state.fromName,
                    toName: state.toName,
                    message: state.toName ? `Evolved into ${state.toName}!` : 'G-Max Evolution confirmed!'
                });
            } catch (_) {}
        }
    }

    if (gmaxEvolveClickInFlight) return;

    const controls = queryGmaxControls(document);
    const match = evaluateGmaxEvolveStepOnPage(state, path, controls);
    if (!match) return;

    if (match.done) {
        clearGmaxEvolveFlow(match.message || 'Returned to G-Max Challenge hub!', false, {
            step: match.step || 'returned-to-gmax',
            targetId: state.targetId || null,
            fromName: state.fromName || '',
            toName: state.toName || ''
        });
        return;
    }

    if (!match.el) return;

    gmaxEvolveClickInFlight = true;
    const stepDelay = (typeof getGaussianDelay === 'function') ? getGaussianDelay(1050, 260, 720) : 950;
    setTimeout(async () => {
        try {
            const freshState = readGmaxEvolveState();
            if (!freshState || isGmaxStageDone(freshState.clickedSteps || {}, match.stage)) {
                return;
            }
            const latestPath = (window.location.pathname || '').toLowerCase();
            if (latestPath.indexOf('/unlock') !== -1 || (typeof checkHasCaptchaElement === 'function' && checkHasCaptchaElement())) {
                clearGmaxEvolveFlow('Paused: Captcha/Unlock detected during G-Max evolution.', true);
                return;
            }
            if (!isClickableGmaxControl(match.el)) {
                return;
            }
            if (match.el.tagName && match.el.tagName.toLowerCase() === 'a') {
                if (match.el.target === '_blank') match.el.target = '_self';
                try {
                    match.el.style.setProperty('pointer-events', 'auto', 'important');
                    match.el.style.setProperty('cursor', 'pointer', 'important');
                } catch (_) {}
            }

            const prevCount = getGmaxStageAttemptCount(freshState.clickedSteps || {}, match.stage);
            if (!freshState.clickedSteps) freshState.clickedSteps = {};
            freshState.clickedSteps[match.stage] = { ts: Date.now(), count: prevCount + 1 };
            writeGmaxEvolveState(freshState);

            try {
                ipcRenderer.sendToHost('gmax-evolve-flow-status', {
                    step: 'progress',
                    stage: match.stage,
                    targetId: freshState.targetId || null,
                    message: match.message
                });
            } catch (_) {}

            await humanClickElementVerified(match.el);
            scheduleGmaxEvolveStepCheck(650 + Math.floor(Math.random() * 350));
        } catch (err) {
            console.warn('[PokePreload] [G-Max Evolve] Step click error:', err && err.message ? err.message : err);
        } finally {
            gmaxEvolveClickInFlight = false;
        }
    }, stepDelay);
}

ipcRenderer.on('start-gmax-evolve-flow', (event, data) => {
    try {
        if (typeof clearGmaxEntryFlow === 'function') {
            clearGmaxEntryFlow(null, false);
        }
        const incomingId = (data && data.startedAt) || Date.now();
        const existing = readGmaxEvolveState();
        if (existing && existing.id === incomingId) {
            scheduleGmaxEvolveStepCheck(100);
            return;
        }
        writeGmaxEvolveState({
            active: true,
            id: incomingId,
            startedAt: Date.now(),
            targetId: (data && data.targetId) ? String(data.targetId).trim() : '',
            targetName: (data && data.targetName) ? String(data.targetName).trim() : '',
            fromName: (data && data.targetName) ? String(data.targetName).trim() : '',
            toName: '',
            notifiedEvolved: false,
            clickedSteps: {}
        });
        gmaxEvolveClickInFlight = false;
        gmaxEvolveCurrentHref = window.location.href || '';
        gmaxEvolvePageLoadedAt = Date.now();
        scheduleGmaxEvolveStepCheck(120);
    } catch (_) {}
});

ipcRenderer.on('abort-gmax-evolve-flow', () => {
    clearGmaxEvolveFlow(null, false);
});

setInterval(() => {
    syncEvolveCardState(false);
    autoSyncCurrentPokemonPage();
    checkPendingAutoEvolve();
    checkPendingBoxLocate();
    checkPendingReleaseConfirmation();
    processGmaxChallengeEntryStep();
    processGmaxEvolveStep();
}, 500);

setTimeout(() => checkPendingAutoEvolve(), 200);
setTimeout(() => checkPendingBoxLocate(), 210);
setTimeout(() => checkPendingReleaseConfirmation(), 215);
setTimeout(() => processGmaxChallengeEntryStep(), 220);
setTimeout(() => processGmaxEvolveStep(), 240);

window.addEventListener('click', () => {
    const path = (window.location.pathname || '').toLowerCase();
    if (path.indexOf('/map') !== -1 || path.indexOf('/battle') !== -1 || path.indexOf('/login') !== -1) return;
    setTimeout(() => syncEvolveCardState(false), 200);
}, { passive: true });

// --- 8. TEMPORARY HTML ACTION TRACKER FOR ACTIVE BATTLES & HANG DIAGNOSTICS ---
function initConfirmDiagnosticsAndStallMonitor() {
    try {
        const logConfirmDiag = () => {
            try {
                const p = (window.location.pathname || '').toLowerCase();
                if (p.indexOf('/gmax/evolve/confirm') === -1) return;
                const scripts = Array.from(document.querySelectorAll('script[src]')).map(s => {
                    const src = s.getAttribute('src') || '';
                    return src.split('/').pop().split('?')[0] || src.slice(0, 48);
                });
                const overlays = document.querySelectorAll('.modal-backdrop, #DModal.show, ins[data-vignette-loaded], .fc-dialog-overlay').length;
                const bodyCls = (document.body && document.body.className) ? document.body.className : '';
                console.log(`[GMAX_CONFIRM_DIAG] path=${p} scripts=${scripts.length} [${scripts.join(',')}] overlays=${overlays} bodyClass="${bodyCls}"`);
            } catch (_) {}
        };
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', logConfirmDiag);
        } else {
            logConfirmDiag();
        }

        let lastBeatTs = Date.now();
        setInterval(() => {
            const now = Date.now();
            const delta = now - lastBeatTs;
            lastBeatTs = now;
            if (delta > 2500) {
                const p = (window.location.pathname || '').toLowerCase();
                console.warn(`[GUEST_STALL] Renderer event loop blocked for ${delta}ms on ${p}`);
            }
        }, 500);
    } catch (_) {}
}

function initTemporaryBattleTracker() {
    initConfirmDiagnosticsAndStallMonitor();
}

initTemporaryBattleTracker();
