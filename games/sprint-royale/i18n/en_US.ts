// sprint-royale's wording in English, slots-demo's own. Keys start with the
// game's slug. Amounts arrive formatted as whole chips; counts and rules come
// from the rules' config as variables.
export const en_US: Readonly<Record<string, string>> = {
  "sprint-royale.meta.title": "Sprint Royale",
  "sprint-royale.meta.summary":
    "A sports-themed video slot: five reels, three lines, Free Spins and the Sprint Finish bonus.",
  "sprint-royale.brand": "Sprint Royale",
  "sprint-royale.brand.caps": "SPRINT ROYALE",
  "sprint-royale.skin.default": "Stadium",

  "sprint-royale.seat.joining": "Taking a machine…",
  "sprint-royale.seat.full": "Every machine at this table is taken",
  "sprint-royale.seat.take": "Take a machine",
  "sprint-royale.loading": "Loading the stadium…",

  "sprint-royale.character.lina": "Lina",
  "sprint-royale.character.hanea": "Hanea",
  "sprint-royale.reel": "Reel {n}",
  "sprint-royale.ready": "READY TO SPIN",

  "sprint-royale.symbol.trophy": "Gold Trophy",
  "sprint-royale.symbol.stopwatch": "Stopwatch",
  "sprint-royale.symbol.medal": "Gold Medal",
  "sprint-royale.symbol.shoes": "Running Shoes",
  "sprint-royale.symbol.bottle": "Water Bottle",
  "sprint-royale.symbol.bib": "Running Bib",
  "sprint-royale.symbol.cap": "Running Cap",
  "sprint-royale.symbol.energy-drink": "Energy Drink",
  "sprint-royale.symbol.wild": "Wild",
  "sprint-royale.symbol.scatter": "Scatter",
  "sprint-royale.symbol.bonus": "Bonus",
  "sprint-royale.symbol.wild.full": "Wild · Lightning Bolt",

  "sprint-royale.control.spin": "Spin",
  "sprint-royale.control.betDown": "Decrease total bet",
  "sprint-royale.control.betUp": "Increase total bet",
  "sprint-royale.control.turbo": "Turbo",
  "sprint-royale.control.autoplay": "Autoplay",
  "sprint-royale.control.paytable": "Paytable",
  "sprint-royale.control.sound": "Sound",
  "sprint-royale.control.settings": "Settings",
  "sprint-royale.control.information": "Game Information",
  "sprint-royale.spin.bonus":
    "Complete Sprint Finish before starting a paid spin",
  "sprint-royale.spin.free":
    "Free Spins run automatically; paid spins are unavailable",
  "sprint-royale.spin.busy": "Spinning",
  "sprint-royale.spin.ready": "Spin with chips",
  "sprint-royale.turbo.on": "Turbo on (next spin)",
  "sprint-royale.turbo.off": "Turbo off",
  "sprint-royale.sound.degraded": "Sound on; some optional clips unavailable",
  "sprint-royale.sound.unavailable":
    "Sound on; audio unavailable, interact to retry",
  "sprint-royale.sound.locked":
    "Sound on; awaiting interaction to start or resume. Click to mute",
  "sprint-royale.sound.on": "Sound on; click to mute",
  "sprint-royale.sound.off": "Enable sound",

  "sprint-royale.console.balance": "BALANCE",
  "sprint-royale.console.totalBet": "TOTAL BET",
  "sprint-royale.console.win": "WIN",
  "sprint-royale.bet.help":
    "Enter at least {min} chips, in whole chips. Enter confirms; Escape cancels. Invalid text restores the last bet on blur; amounts below {min} become {min}.",

  "sprint-royale.notice.start": "Playing with chips.",
  "sprint-royale.notice.short": "Not enough chips for this bet.",
  "sprint-royale.notice.invalidBet":
    "Enter a valid Total Bet of at least {min} chips.",
  "sprint-royale.notice.autoplayRefused":
    "Not enough chips, or an invalid Total Bet, for this Autoplay option.",
  "sprint-royale.notice.free": "Free Spin: no bet taken.",
  "sprint-royale.notice.spinning": "Spinning.",
  "sprint-royale.notice.result": "Result: {count} winning paylines.",
  "sprint-royale.notice.resultBonus":
    "Result: {count} winning paylines. Sprint Finish entry registered.",
  "sprint-royale.notice.freeDone":
    "Free Spins completed. Winnings already paid.",
  "sprint-royale.notice.freeOver": "Free Spins complete.",
  "sprint-royale.notice.bonusStart":
    "Sprint Finish: choose three flags. No extra stake.",
  "sprint-royale.notice.bonusDone":
    "Sprint Finish complete. All Bonus winnings already paid.",
  "sprint-royale.notice.autoplayStopped":
    "Autoplay stopped: not enough chips for the next spin.",

  "sprint-royale.autoplay.title": "AUTOPLAY",
  "sprint-royale.autoplay.running": "AUTOPLAY RUNNING",
  "sprint-royale.autoplay.close": "Close Autoplay options",
  "sprint-royale.autoplay.options": "Autoplay options",
  "sprint-royale.autoplay.progress": "Autoplay progress",
  "sprint-royale.autoplay.selected": "{count}x selected",
  "sprint-royale.autoplay.stopping": "Stopping after this spin…",
  "sprint-royale.autoplay.remaining": "{count} spins remaining",
  "sprint-royale.autoplay.stop": "STOP",
  "sprint-royale.autoplay.stoppingButton": "STOPPING…",
  "sprint-royale.autoplay.instruction": "Choose your number of paid spins",
  "sprint-royale.autoplay.option": "{count}x Autoplay",
  "sprint-royale.autoplay.cost": "{amount} required",
  "sprint-royale.autoplay.invalid": "Enter a valid Total Bet",
  "sprint-royale.autoplay.short": "Not enough chips for this option.",
  "sprint-royale.autoplay.minimum": "Minimum bet: {min}.",
  "sprint-royale.autoplay.note":
    "Bet is taken once per spin. Features stop Autoplay.",

  "sprint-royale.state.win": "WIN",
  "sprint-royale.state.bigWin": "BIG WIN",
  "sprint-royale.state.bonus": "BONUS",
  "sprint-royale.state.freeSpins": "FREE SPINS",
  "sprint-royale.state.activated": "ACTIVATED",
  "sprint-royale.state.bonusStatus": "BONUS ACTIVATED",
  "sprint-royale.state.freeStatus": "FREE SPINS AWARDED",

  "sprint-royale.free.region": "Free Spins feature",
  "sprint-royale.free.title": "FREE SPINS",
  "sprint-royale.free.trigger": "{count} FREE SPINS ACTIVATED",
  "sprint-royale.free.retrigger": "RETRIGGER · +{count} FREE SPINS",
  "sprint-royale.free.completed": "FREE SPINS COMPLETED",
  "sprint-royale.free.remaining": "Remaining:",
  "sprint-royale.free.total": "Total won:",
  "sprint-royale.free.summary":
    "{played} spins played · All winnings paid · Returning to Base Game",
  "sprint-royale.free.locked":
    "Locked Total Bet: {bet} · Line Bet = Total Bet / 3 · Free Spins cost nothing",

  "sprint-royale.bonus.title": "SPRINT FINISH",
  "sprint-royale.bonus.choose": "CHOOSE {count} FINISH FLAGS",
  "sprint-royale.bonus.locked":
    "Locked Total Bet: {bet} · Line Bet = Total Bet / 3 · No extra stake",
  "sprint-royale.bonus.flags": "Finish flags",
  "sprint-royale.bonus.flagPicked":
    "Finish flag {n}: {multiplier} times Line Bet, {amount}",
  "sprint-royale.bonus.flagCovered": "Finish flag {n}, covered",
  "sprint-royale.bonus.flag": "FLAG {n}",
  "sprint-royale.bonus.multiplier": "{multiplier}×",
  "sprint-royale.bonus.remaining": "Remaining selections:",
  "sprint-royale.bonus.total": "Bonus total:",
  "sprint-royale.bonus.completed": "BONUS COMPLETED",
  "sprint-royale.bonus.pick": "{multiplier}× Line Bet: {amount}",
  "sprint-royale.bonus.paid": "Already paid",
  "sprint-royale.bonus.continue": "Continue",

  "sprint-royale.paytable.title": "PAYTABLE",
  "sprint-royale.paytable.currentBet": "CURRENT BET",
  "sprint-royale.paytable.close": "Close",
  "sprint-royale.paytable.tabs": "Paytable sections",
  "sprint-royale.paytable.tab.payouts": "SYMBOL PAYOUTS",
  "sprint-royale.paytable.tab.features": "FEATURES",
  "sprint-royale.paytable.tab.rules": "WIN RULES",
  "sprint-royale.paytable.caption": "Symbol payout multipliers of Line Bet",
  "sprint-royale.paytable.symbol": "SYMBOL",
  "sprint-royale.paytable.match": "{count} MATCH",
  "sprint-royale.paytable.premium": "PREMIUM SYMBOLS",
  "sprint-royale.paytable.regular": "REGULAR SYMBOLS",
  "sprint-royale.paytable.special": "SPECIAL · WILD",
  "sprint-royale.paytable.times": "{value}×",
  "sprint-royale.paytable.strip":
    "All payouts are calculated using Line Bet. Total Bet is divided equally across the {lines} active paylines.",
  "sprint-royale.paytable.grid": "5 REELS · 3 ROWS",
  "sprint-royale.paytable.back": "BACK TO GAME",

  "sprint-royale.feature.wild.title": "WILD",
  "sprint-royale.feature.wild.name": "Lightning Bolt",
  "sprint-royale.feature.wild.description":
    "Substitutes for regular paying symbols to help complete winning combinations.",
  "sprint-royale.feature.wild.rule1":
    "Substitutes for regular paying symbols only.",
  "sprint-royale.feature.wild.rule2": "Cannot substitute for Scatter or Bonus.",
  "sprint-royale.feature.wild.rule3": "Has its own payout values.",
  "sprint-royale.feature.scatter.title": "SCATTER",
  "sprint-royale.feature.scatter.name": "Running Track",
  "sprint-royale.feature.scatter.description":
    "Triggers the Free Spins feature when enough Scatter symbols appear.",
  "sprint-royale.feature.scatter.rule1":
    "{scatters} or more Scatters anywhere on the completed 5 × 3 grid trigger {spins} Free Spins.",
  "sprint-royale.feature.scatter.rule2":
    "During Free Spins, {scatters} or more Scatters award {retrigger} additional Free Spins.",
  "sprint-royale.feature.scatter.rule3":
    "The triggering bet remains locked throughout the feature.",
  "sprint-royale.feature.scatter.rule4":
    "Free Spins do not take chips from your balance.",
  "sprint-royale.feature.bonus.title": "BONUS",
  "sprint-royale.feature.bonus.name": "Finish-Line Flag",
  "sprint-royale.feature.bonus.description":
    "Unlocks the Sprint Finish bonus pick feature.",
  "sprint-royale.feature.bonus.rule1":
    "{bonuses} or more Bonus symbols anywhere on the completed 5 × 3 grid trigger Sprint Finish.",
  "sprint-royale.feature.bonus.rule2":
    "Pick exactly {picks} distinct flags from {flags} hidden reward flags.",
  "sprint-royale.feature.bonus.rule3":
    "Each selected flag awards {rewards} × locked Line Bet.",
  "sprint-royale.feature.bonus.rule4":
    "Only one Bonus entry is awarded per qualifying spin.",
  "sprint-royale.feature.or": "{list}, or {last}",

  "sprint-royale.rules.layout": "REEL LAYOUT",
  "sprint-royale.rules.diagram":
    "Five reels, three rows. Top, middle and bottom horizontal paylines only.",
  "sprint-royale.rules.grid": "5 REELS × 3 ROWS",
  "sprint-royale.rules.line.top": "top",
  "sprint-royale.rules.line.middle": "middle",
  "sprint-royale.rules.line.bottom": "bottom",
  "sprint-royale.rules.title": "WINNING RULES",
  "sprint-royale.rules.1":
    "Winning combinations are evaluated from left to right.",
  "sprint-royale.rules.2":
    "At least 3 consecutive matching symbols are required.",
  "sprint-royale.rules.3":
    "Only the {lines} fixed horizontal paylines are active.",
  "sprint-royale.rules.4":
    "Multiple winning paylines can award payouts in the same round.",
  "sprint-royale.rules.5": "Wild substitutes for regular paying symbols only.",
  "sprint-royale.rules.6":
    "Scatter and Bonus are evaluated anywhere on the completed 5 × 3 grid.",
  "sprint-royale.rules.note":
    "Each winning line uses Line Bet (Total Bet ÷ {lines}). Multiple line wins are added together. Awards round per line to whole chips; only the highest eligible award per line pays.",

  "sprint-royale.info.title": "GAME INFORMATION",
  "sprint-royale.info.close": "Close Game Information",
  "sprint-royale.info.tabs": "Game information sections",
  "sprint-royale.info.tab.howTo": "HOW TO PLAY",
  "sprint-royale.info.tab.symbols": "SYMBOLS",
  "sprint-royale.info.tab.controls": "CONTROLS",
  "sprint-royale.info.step1.title": "Set your bet",
  "sprint-royale.info.step1.text":
    "Use − and + to adjust your Total Bet, or enter your preferred bet in the Total Bet field. Minimum bet: {min}.",
  "sprint-royale.info.step2.title": "Press Spin",
  "sprint-royale.info.step2.text":
    "Start a round on the five-reel, three-row grid.",
  "sprint-royale.info.step3.title": "Review the result",
  "sprint-royale.info.step3.text":
    "Check your Win display when the reels stop. Your available chips appear in Balance.",
  "sprint-royale.info.step4.title": "Discover the special symbols",
  "sprint-royale.info.step4.text":
    "Wild, Scatter, and Bonus symbols introduce additional features. Explore the Symbols tab to learn more.",
  "sprint-royale.info.howToNote":
    "Choose your bet, spin the reels, and follow the result on screen.",
  "sprint-royale.info.specials": "Special Symbols",
  "sprint-royale.info.wild":
    "Substitutes for regular paying symbols. Does not substitute for Scatter or Bonus.",
  "sprint-royale.info.scatter":
    "{scatters} or more anywhere trigger {spins} Free Spins. {scatters} or more during Free Spins award {retrigger} additional spins.",
  "sprint-royale.info.bonus":
    "{bonuses} or more anywhere trigger Sprint Finish. Pick {picks} of {flags} hidden reward flags.",
  "sprint-royale.info.symbolsNote":
    "Open Paytable for symbol values and feature activation rules.",
  "sprint-royale.info.control.spin": "Starts a round.",
  "sprint-royale.info.control.bet.title": "− / +",
  "sprint-royale.info.control.bet": "Decreases or increases Total Bet.",
  "sprint-royale.info.control.totalBet.title": "Total Bet",
  "sprint-royale.info.control.totalBet":
    "Shows the amount set for the next paid round.",
  "sprint-royale.info.control.totalBet.mark": "−+",
  "sprint-royale.info.control.balance.title": "Balance",
  "sprint-royale.info.control.balance": "Shows your available chips.",
  "sprint-royale.info.control.balance.mark": "CH",
  "sprint-royale.info.control.win.title": "Win",
  "sprint-royale.info.control.win": "Shows the win for the completed round.",
  "sprint-royale.info.control.win.mark": "★",
  "sprint-royale.info.control.autoplay":
    "Controls automatic spins. Stops when a feature activates and does not resume automatically.",
  "sprint-royale.info.control.turbo": "Changes reel animation speed.",
  "sprint-royale.info.control.paytable":
    "Opens symbol payout values and feature rules.",
  "sprint-royale.info.control.sound": "Mutes or unmutes game audio.",

  "sprint-royale.dev.preview": "Development preview",
  "sprint-royale.dev.label": "DEV PREVIEW",
  "sprint-royale.dev.button": "DEV",
  "sprint-royale.dev.open": "Open Dev Preview",
  "sprint-royale.dev.close": "Close Dev Preview",
  "sprint-royale.dev.locked": "Preview locked while gameplay is active",
  "sprint-royale.dev.hint": "Visual preview only; does not change chips",
  "sprint-royale.dev.base": "Base",
  "sprint-royale.dev.winning": "Win",
  "sprint-royale.dev.big-win": "Big Win",
  "sprint-royale.dev.bonus": "Bonus",
  "sprint-royale.dev.free-spins": "Free Spins",
  "sprint-royale.dev.mode": "Character Animation Mode",
  "sprint-royale.dev.mode.sprite-sheet": "Sprite-Sheet",
  "sprint-royale.dev.mode.css": "CSS Animation",
  "sprint-royale.dev.mode.static": "Static",

  "sprint-royale.chat.open": "Open Trackside Chat",
  "sprint-royale.chat.shut": "Close Trackside Chat",
  "sprint-royale.chat.unread": "3 unread mock messages",
  "sprint-royale.chat.title": "TRACKSIDE CHAT",
  "sprint-royale.chat.close": "Close chat",
  "sprint-royale.chat.note":
    "Local mock chat. Messages are not delivered to a server.",
  "sprint-royale.chat.room": "RACE ROOM",
  "sprint-royale.chat.online": "128 online",
  "sprint-royale.chat.offline": "Offline",
  "sprint-royale.chat.connecting": "Connecting",
  "sprint-royale.chat.notice.online": "Keep it friendly. Enjoy the race.",
  "sprint-royale.chat.notice.offline": "Chat is offline.",
  "sprint-royale.chat.notice.connecting": "Connecting to the race room...",
  "sprint-royale.chat.reconnect": "Reconnect",
  "sprint-royale.chat.feed": "Local room messages",
  "sprint-royale.chat.sent": "Sent locally",
  "sprint-royale.chat.sending": "Sending locally...",
  "sprint-royale.chat.notSent": "Not sent ·",
  "sprint-royale.chat.retry": "Retry",
  "sprint-royale.chat.empty.title": "Be first off the mark",
  "sprint-royale.chat.empty.text": "Say hello to the runners in this room.",
  "sprint-royale.chat.input": "Message the room",
  "sprint-royale.chat.placeholder": "Message the room...",
  "sprint-royale.chat.placeholder.offline": "Chat is offline",
  "sprint-royale.chat.placeholder.connecting": "Connecting...",
  "sprint-royale.chat.emoji": "Choose emoji",
  "sprint-royale.chat.emojiChoices": "Emoji choices",
  "sprint-royale.chat.addEmoji": "Add {emoji}",
  "sprint-royale.chat.send": "Send message",
  "sprint-royale.chat.meta": "Local demo · Enter to send",
  "sprint-royale.chat.count": "Character count",
  "sprint-royale.chat.counter": "{count} / {max}",
  "sprint-royale.chat.you": "You",
  "sprint-royale.chat.mock.lina.name": "LinaFan",
  "sprint-royale.chat.mock.lina": "Good luck, runners!",
  "sprint-royale.chat.mock.blue.name": "BlueBolt",
  "sprint-royale.chat.mock.blue": "Love the new stadium lights.",
  "sprint-royale.chat.mock.you": "Ready for another lap.",
  "sprint-royale.chat.mock.hanea.name": "HaneaClub",
  "sprint-royale.chat.mock.hanea": "See you at the finish line!",
  "sprint-royale.chat.mock.delivery": "Let’s go, team!",
};
