import type { Lang } from '../types/game';

export const CARD_ARTIST_NAME = 'Libertad Delgado (LiberLibelula)';
export const CARD_ARTIST_URL = 'https://liberlibelula.com/';

export interface Dictionary {
  appTagline: string;
  activeStats: (players: number, games: number) => string;
  roomInputLabel: string;
  roomPlaceholder: string;
  createGame: string;
  roomNameHint: string;
  roomHintTooShort: string;
  roomHintSearching: string;
  roomHintAvailable: string;
  roomHintExists: string;
  emptyTitle: string;
  emptyIntro: string;
  quickCreate: string;
  howToTitle: string;
  howToStep1: string;
  howToStep2: string;
  howToStep3: string;
  rolesTitle: string;
  roleDescriptions: Array<{ key: string; name: string; desc: string }>;
  noSearchMatches: string;
  reload: string;
  playersCount: (n: number) => string;
  aliveCount: (n: number) => string;
  botsCount: (n: number) => string;
  spectatorsCount: (n: number) => string;
  hostLabel: string;
  playingHere: string;
  gameStarted: string;
  lobbyPhaseWaiting: string;
  lobbyPhaseNight: string;
  lobbyPhasePreDay: string;
  lobbyPhaseDay: string;
  lobbyPhasePostDay: string;
  lobbyPhaseGameOver: string;
  activeNow: string;
  activeMinutesAgo: (m: number) => string;
  minutesAgo: (m: number) => string;
  hoursAgo: (h: number) => string;
  daysAgo: (d: number) => string;
  lastActivityTitle: (formatted: string) => string;
  createdNow: string;
  createdMinutesAgo: (m: number) => string;
  createdHoursAgo: (h: number) => string;
  createdDaysAgo: (d: number) => string;
  createdTitle: (formatted: string) => string;
  privateRoom: string;
  openVotingShort: string;
  dayTimeShort: (s: number) => string;
  deleteGame: string;
  exitGame: string;
  observeGame: string;
  observingBanner: string;
  joinAsPlayer: string;
  observerChatHint: string;
  passwordRequired: string;
  passwordPlaceholder: string;
  wrongPassword: string;
  join: string;
  cancel: string;
  ok: string;
  back: string;
  offlineBanner: string;
  // Game room
  phaseWaiting: string;
  phaseNight: string;
  phasePreDay: string;
  phaseDay: string;
  phasePostDay: string;
  phaseGameOver: string;
  yourTurnBadge: string;
  waitingOthers: string;
  myCard: string;
  noCardYet: string;
  tapToFlip: string;
  menuMaster: string;
  menuCards: string;
  menuRules: string;
  menuUser: string;
  dealCards: string;
  dealCardsHint: string;
  startGame: string;
  startGameHint: string;
  endDayTurn: string;
  addBotsNotice: string;
  minPlayersWarning: string;
  publicGame: string;
  openVoting: string;
  adminCanEndTurn: string;
  dayTimeLabel: string;
  gamePassword: string;
  savePassword: string;
  clearPassword: string;
  yourName: string;
  saveName: string;
  spectatorMode: string;
  becomeMaster: string;
  copyRoomLink: string;
  copied: string;
  playerAlive: string;
  playerProtected: string;
  playerDying: string;
  playerDead: string;
  playerBot: string;
  playerSpectator: string;
  playerMaster: string;
  playerWaitingAck: string;
  voteLabel: string;
  votesCount: (n: number) => string;
  kickPlayer: string;
  chatTitle: string;
  nightChatTitle: string;
  chatPlaceholder: string;
  emptyChat: string;
  send: string;
  // Card actions
  angelCantSelf: string;
  angelCantTwice: string;
  cupidPickFirst: string;
  cupidPickSecond: string;
  cupidConfirm: (a: string, b: string) => string;
  witchTitle: string;
  witchHeal: string;
  witchPoison: string;
  witchHealUsed: string;
  witchPoisonUsed: string;
  witchEndTurn: string;
  witchNoPotions: string;
  hunterShoot: string;
  seerWolf: string;
  seerSafe: string;
  loverTag: string;
  // Outcomes
  noKillsTonight: string;
  noKillsDay: string;
  diedTonight: string;
  lynched: string;
  goodMorning: string;
  dayEnd: string;
  gameWillStart: string;
  botsAdded: string;
  alive2: string;
  somethingHappened: string;
  winnerTeam: string;
  youWon: string;
  playAgain: string;
  // Errors/Toasts
  nameTooShort: string;
  nameExists: string;
  noCardsSelected: string;
  saved: string;
  cannotModifyInGame: string;
  fallbackAjax: string;
  reconnecting: string;
  menuLabel: string;
  privacyPolicy: string;
  langLabel: string;
  close: string;
  appBannerTitle: (storeName: string) => string;
  appBannerDesc: string;
  appBannerCta: string;
  appBannerDismiss: string;
  appMenuLink: (storeName: string) => string;
  // Instructions guide
  instructionsBtn: string;
  instructionsViewFull: string;
  instructionsTitle: string;
  instructionsSubtitle: string;
  guideTabsLabel: string;
  guideTabOverview: string;
  guideTabRoles: string;
  guideTabControls: string;
  homeCardsTitle: string;
  homeCardsHint: string;
  activeGamesListTitle: string;
  activeGamesListHint: string;
  activeGamesOpenCount: (n: number) => string;
  activeGamesInProgressCount: (n: number) => string;
  activeGamesLegendOpen: string;
  activeGamesLegendStarted: string;
  activeGamesLegendYours: string;
  cardArtCreditPrefix: string;
  roomCardsInPlay: string;
  guideIntroTitle: string;
  guideIntroBody: string;
  guideOverviewImgAlt: string;
  guideNightImgAlt: string;
  guideNightCaption: string;
  guideDayImgAlt: string;
  guideDayCaption: string;
  guideSecretCardImgAlt: string;
  guideMasterImgAlt: string;
  guideRealShotsTitle: string;
  guideShotLobbyAlt: string;
  guideShotLobbyCaption: string;
  guideShotNightAlt: string;
  guideShotNightCaption: string;
  guideShotDayAlt: string;
  guideShotDayCaption: string;
  guideShotCardAlt: string;
  guideShotMasterAlt: string;
  guideQuickStartTitle: string;
  guideQuickStartSteps: string[];
  guidePhasesTitle: string;
  guidePhases: Array<{ key: 'waiting' | 'night' | 'dawn' | 'day' | 'dusk' | 'over'; title: string; desc: string }>;
  guideWinTitle: string;
  guideWinConditions: Array<{ key: 'village' | 'wolves' | 'lovers'; title: string; desc: string }>;
  guideNightOrderTitle: string;
  guideNightOrderHint: string;
  guideRoles: Array<{
    key: string;
    name: string;
    image: string;
    order: string;
    team: 'village' | 'wolves' | 'neutral';
    teamLabel: string;
    desc: string;
    tip?: string;
  }>;
  guideControlsSections: Array<{
    key: string;
    title: string;
    items: Array<{ label: string; desc: string }>;
  }>;
  guideLobbyColorsTitle: string;
  guideLobbyColors: Array<{ swatch: string; label: string; desc: string }>;
}

const en: Dictionary = {
  appTagline: 'Werewolf card game for playing with friends in real time',
  activeStats: (players, games) => `Active ${players} players in ${games} games.`,
  roomInputLabel: 'Room name',
  roomPlaceholder: 'game name',
  createGame: 'Create game',
  roomNameHint: 'Type a room name (min. 3 characters) to search existing games or create a new one.',
  roomHintTooShort: 'Enter at least 3 characters to search or create a room.',
  roomHintSearching: 'Checking if this room name is available...',
  roomHintAvailable: 'Name available! Click Create game (or press Enter).',
  roomHintExists: 'A room with this name already exists. Select it below to join.',
  emptyTitle: 'No active games yet',
  emptyIntro: 'Create your first room in seconds and invite your group (minimum 4 players, or try solo with bots).',
  quickCreate: 'Create a quick test room',
  howToTitle: 'How to get started',
  howToStep1: 'Type a room name above (3+ characters) and click Create game.',
  howToStep2: 'Share the room link with friends so they can join from their phone or browser.',
  howToStep3: 'Open the Master menu to choose cards, deal new cards, and start the night.',
  rolesTitle: 'Available roles',
  roleDescriptions: [
    { key: 'werewolf_classic_werewolf', name: 'Werewolf', desc: 'hunts one victim every night.' },
    { key: 'werewolf_classic_seer', name: 'Seer', desc: 'checks whether a player is a werewolf.' },
    { key: 'werewolf_classic_witch', name: 'Witch', desc: 'one heal potion and one poison potion.' },
    { key: 'werewolf_classic_angel', name: 'Guardian Angel', desc: 'protects one player each night.' },
    { key: 'werewolf_classic_cupid', name: 'Cupid', desc: 'links two players as lovers until death.' },
    { key: 'werewolf_classic_hunter', name: 'Hunter', desc: 'shoots one player when dying.' },
    { key: 'werewolf_other_girl', name: 'Girl', desc: 'turns into a werewolf if attacked.' },
    { key: '_villager', name: 'Villager', desc: 'debates and votes during the day.' },
  ],
  noSearchMatches: 'No rooms match that name yet. Click Create game to start it.',
  reload: 'Reload',
  playersCount: (n) => `${n} ${n === 1 ? 'player' : 'players'}`,
  aliveCount: (n) => `${n} alive`,
  botsCount: (n) => `${n} ${n === 1 ? 'bot' : 'bots'}`,
  spectatorsCount: (n) => `${n} ${n === 1 ? 'spectator' : 'spectators'}`,
  hostLabel: 'host',
  playingHere: 'you are here',
  gameStarted: 'in progress',
  lobbyPhaseWaiting: 'Waiting',
  lobbyPhaseNight: 'Night',
  lobbyPhasePreDay: 'Dawn',
  lobbyPhaseDay: 'Day',
  lobbyPhasePostDay: 'Dusk',
  lobbyPhaseGameOver: 'Finished',
  activeNow: 'Active now',
  activeMinutesAgo: (m) => `Active ${m}m ago`,
  minutesAgo: (m) => `${m}m ago`,
  hoursAgo: (h) => `${h}h ago`,
  daysAgo: (d) => `${d}d ago`,
  lastActivityTitle: (formatted) => `Last activity: ${formatted}`,
  createdNow: 'Created just now',
  createdMinutesAgo: (m) => `Created ${m}m ago`,
  createdHoursAgo: (h) => `Created ${h}h ago`,
  createdDaysAgo: (d) => `Created ${d}d ago`,
  createdTitle: (formatted) => `Created: ${formatted}`,
  privateRoom: 'Private',
  openVotingShort: 'Open votes',
  dayTimeShort: (s) => `${s}s/player`,
  deleteGame: 'Delete',
  exitGame: 'Leave',
  observeGame: 'Watch',
  observingBanner: 'Watching without joining as a player.',
  joinAsPlayer: 'Join game',
  observerChatHint: 'Join the game to send messages.',
  passwordRequired: 'This room requires a password',
  passwordPlaceholder: 'Room password',
  wrongPassword: 'Wrong password. Please try again.',
  join: 'Join',
  cancel: 'Cancel',
  ok: 'OK',
  back: 'Lobby',
  offlineBanner: 'You are offline. Reconnect to sync rooms and turns.',
  phaseWaiting: 'Waiting room',
  phaseNight: 'Night phase',
  phasePreDay: 'Dawn',
  phaseDay: 'Day discussion & vote',
  phasePostDay: 'Dusk',
  phaseGameOver: 'Game Over',
  yourTurnBadge: 'Your turn!',
  waitingOthers: 'Waiting for other players...',
  myCard: 'My Card',
  noCardYet: 'No card dealt yet',
  tapToFlip: 'Tap to flip card',
  menuMaster: 'Master',
  menuCards: 'Cards',
  menuRules: 'Rules',
  menuUser: 'Profile',
  dealCards: 'Deal new cards',
  dealCardsHint: 'Assigns secret roles so everyone can peek.',
  startGame: 'Start night',
  startGameHint: 'If fewer than 4 players, test bots are added automatically.',
  endDayTurn: 'End day turn',
  addBotsNotice: 'Fewer than 4 players — bots will join automatically when starting.',
  minPlayersWarning: 'Minimum 4 players to play (bots fill empty slots).',
  publicGame: 'Public game',
  openVoting: 'Show votes during day',
  adminCanEndTurn: 'Master can end day early',
  dayTimeLabel: 'Day seconds per player',
  gamePassword: 'Room password',
  savePassword: 'Save',
  clearPassword: 'Clear',
  yourName: 'Display name',
  saveName: 'Save name',
  spectatorMode: 'Spectator mode',
  becomeMaster: 'Take Master role',
  copyRoomLink: 'Share room link',
  copied: 'Link copied!',
  playerAlive: 'alive',
  playerProtected: 'protected',
  playerDying: 'dying',
  playerDead: 'dead',
  playerBot: 'bot',
  playerSpectator: 'spectator',
  playerMaster: 'master',
  playerWaitingAck: 'reading...',
  voteLabel: 'Vote',
  votesCount: (n) => `${n} ${n === 1 ? 'vote' : 'votes'}`,
  kickPlayer: 'Remove',
  chatTitle: 'Village chat',
  nightChatTitle: 'Night chat',
  chatPlaceholder: 'Write a message...',
  emptyChat: 'Be the first to write something in the chat!',
  send: 'Send',
  angelCantSelf: 'Guardian Angel cannot protect yourself.',
  angelCantTwice: 'Cannot protect the same player twice in a row.',
  cupidPickFirst: 'Pick the first player to link in love.',
  cupidPickSecond: 'Now pick the second player.',
  cupidConfirm: (a, b) => `${a} & ${b} are now in love!`,
  witchTitle: 'Witch potions',
  witchHeal: 'Heal',
  witchPoison: 'Poison',
  witchHealUsed: 'Heal potion already used.',
  witchPoisonUsed: 'Poison potion already used.',
  witchEndTurn: 'Finish turn',
  witchNoPotions: 'No potions left!',
  hunterShoot: 'You are dying! Pick one player to shoot.',
  seerWolf: 'WEREWOLF',
  seerSafe: 'SAFE',
  loverTag: 'lover',
  noKillsTonight: 'Everybody wakes up without deaths tonight.',
  noKillsDay: 'The village did not reach consensus. Nobody was lynched.',
  diedTonight: 'died tonight',
  lynched: 'was lynched',
  goodMorning: 'Good morning! Discuss who should be lynched before the timer ends.',
  dayEnd: 'Night is falling. Everybody close your eyes.',
  gameWillStart: 'The game will begin once everyone taps OK. Close your eyes!',
  botsAdded: 'Not enough players — test bots have been added. The game will start soon.',
  alive2: 'Only 2 players remain alive. Nobody can be lynched today.',
  somethingHappened: 'Someone is plotting something...',
  winnerTeam: 'Game Over — Cards Revealed',
  youWon: 'You survived!',
  playAgain: 'Deal new round',
  nameTooShort: 'Name must have at least 3 characters.',
  nameExists: 'That name already exists.',
  noCardsSelected: 'Please select at least one card in the Master menu.',
  saved: 'Saved',
  cannotModifyInGame: 'Cannot change cards during an active game.',
  fallbackAjax: 'Fallback polling',
  reconnecting: 'Connecting...',
  menuLabel: 'Menu',
  privacyPolicy: 'Privacy policy',
  langLabel: 'Language',
  close: 'Close',
  instructionsBtn: 'How to play',
  instructionsViewFull: 'Read full instructions',
  instructionsTitle: 'How Small Town works',
  instructionsSubtitle: 'Rules, roles, night order and room controls',
  guideTabsLabel: 'Guide sections',
  guideTabOverview: 'How to play',
  guideTabRoles: 'Roles & order',
  guideTabControls: 'Rooms & controls',
  homeCardsTitle: 'Game cards',
  homeCardsHint: 'Tap a card to see its rules',
  activeGamesListTitle: 'Open & active games',
  activeGamesListHint: 'Tap a room to join, or Watch without joining',
  activeGamesOpenCount: (n) => `${n} open`,
  activeGamesInProgressCount: (n) => `${n} in progress`,
  activeGamesLegendOpen: 'Waiting (open)',
  activeGamesLegendStarted: 'In progress',
  activeGamesLegendYours: 'You are in',
  cardArtCreditPrefix: 'Card illustrations by',
  roomCardsInPlay: 'Cards in play',
  guideIntroTitle: 'What is Small Town?',
  guideIntroBody:
    'Small Town is a **real-time** Werewolf / Mafia **social deduction game**. Play **in person** around a table (everyone holds their phone and closes their eyes at night) or **remotely** via the village chat. **Minimum 4 players** — **test bots** fill empty seats automatically.',
  guideOverviewImgAlt: 'Friends gathered around a lantern-lit village table playing Small Town with phones and secret cards',
  guideNightImgAlt: 'At night villagers close their eyes while a werewolf secretly acts on a glowing phone',
  guideNightCaption: '**Night:** everyone **closes their eyes**; each role wakes up when their **phone buzzes**.',
  guideDayImgAlt: 'At sunrise villagers debate and point suspiciously at each other with voting paddles and an hourglass',
  guideDayCaption: '**Day:** **debate** who the werewolf is and **vote** before the **timer ends**.',
  guideSecretCardImgAlt: 'A player secretly checks their glowing card on their phone while a neighbor tries to peek',
  guideMasterImgAlt: 'A crowned game host fans out role cards beside an hourglass, padlock and gear tokens',
  guideRealShotsTitle: 'Inside the app',
  guideShotLobbyAlt: 'Home screen showing active rooms with phase badges, players and activity indicators',
  guideShotLobbyCaption: '**Home screen:** room status, players, activity and **Watch** button.',
  guideShotNightAlt: 'Night phase screen showing the Your turn badge and werewolf action banner',
  guideShotNightCaption: '**Night phase:** **dark screen**, turn alert and role instructions.',
  guideShotDayAlt: 'Day voting screen with countdown timer, live vote badges and seer mark',
  guideShotDayCaption: '**Day vote:** **timer**, **live votes** and Seer clue badge.',
  guideShotCardAlt: 'Secret card modal flipped open revealing the Werewolf artwork and rule',
  guideShotMasterAlt: 'Master drawer showing Deal new cards, Start night and configuration tabs',
  guideQuickStartTitle: 'Quick start in 4 steps',
  guideQuickStartSteps: [
    'Type a room name (**min. 3 characters**) on the home screen and tap **Create game**, or pick an **existing room** below.',
    '**Share the room link** with friends so they join from their phone or browser.',
    'The **Master** opens the **Master menu** to pick roles, adjust rules and tap **Deal new cards**.',
    'Once everyone has checked **My Card**, the Master taps **Start night** to begin.',
  ],
  guidePhasesTitle: 'Game phases',
  guidePhases: [
    {
      key: 'waiting',
      title: 'Waiting room',
      desc: 'Players join, pick a **display name** and configure the **deck**. After dealing, everyone peeks at their **face-down card**.',
    },
    {
      key: 'night',
      title: 'Night phase',
      desc: 'Everyone **closes their eyes**. Special roles wake up **in order** (your phone **vibrates** on your turn) and pick a target.',
    },
    {
      key: 'dawn',
      title: 'Dawn',
      desc: 'Everyone wakes up and sees **who died tonight**. Reactive roles (**Hunter**, **Lovers**) resolve before day begins.',
    },
    {
      key: 'day',
      title: 'Day discussion & vote',
      desc: '**Debate** before the timer runs out. **Tap a player** to vote; **tap again** to clear. A **tie** means **no lynch**. With **only 2 alive**, nobody is lynched.',
    },
    {
      key: 'dusk',
      title: 'Dusk',
      desc: 'The **most-voted player** is lynched and reactive roles trigger if needed. Then **night falls again**.',
    },
    {
      key: 'over',
      title: 'Game Over',
      desc: 'When a **win condition** is met, **all cards are revealed** and the Master can deal a **new round**.',
    },
  ],
  guideWinTitle: 'How to win',
  guideWinConditions: [
    {
      key: 'village',
      title: 'Village',
      desc: 'Eliminate **every Werewolf** before they eliminate the town.',
    },
    {
      key: 'wolves',
      title: 'Werewolves',
      desc: 'Eliminate **all non-werewolf players** until only wolves survive.',
    },
    {
      key: 'lovers',
      title: 'Lovers (Cupid)',
      desc: 'If the **two linked lovers** are the **last 2 alive**, they **win together**.',
    },
  ],
  guideNightOrderTitle: 'Night wake-up order',
  guideNightOrderHint:
    'Active roles wake in this **exact sequence**: **Cupid → Guardian Angel → Werewolf → Girl** (if attacked) **→ Seer → Witch**. The **Hunter** fires **on death**; the **Villager** plays **during the day**.',
  guideRoles: [
    {
      key: 'werewolf_classic_cupid',
      name: 'Cupid',
      image: '/assets/cards/card_cupid.jpg',
      order: '1st',
      team: 'village',
      teamLabel: 'Village',
      desc: 'Links **two players in love** until death. If **one dies**, the **other dies too** from heartbreak.',
      tip: 'Lovers **know if their partner is a wolf**, and **win together** if they are the last 2 alive.',
    },
    {
      key: 'werewolf_classic_angel',
      name: 'Guardian Angel',
      image: '/assets/cards/card_angel.jpg',
      order: '2nd',
      team: 'village',
      teamLabel: 'Village',
      desc: '**Protects one player** each night against **night attacks**.',
      tip: '**Cannot protect yourself** or the **same player twice in a row**.',
    },
    {
      key: 'werewolf_classic_werewolf',
      name: 'Werewolf',
      image: '/assets/cards/card_werewolf.jpg',
      order: '3rd',
      team: 'wolves',
      teamLabel: 'Werewolves',
      desc: 'Picks **one living victim** each night. Up to **1 wolf per 3 players** (**min. 1**).',
      tip: 'Multiple wolves **must agree** on the same target or **nobody dies**.',
    },
    {
      key: 'werewolf_other_girl',
      name: 'Girl',
      image: '/assets/cards/card_girl.jpg',
      order: '4th',
      team: 'neutral',
      teamLabel: 'Village → Wolf',
      desc: '**Passive** at night. If **attacked by wolves**, she **survives** and **turns into a Werewolf**.',
      tip: 'Once converted, she **hunts with the wolves** on future nights.',
    },
    {
      key: 'werewolf_classic_seer',
      name: 'Seer',
      image: '/assets/cards/card_seer.jpg',
      order: '5th',
      team: 'village',
      teamLabel: 'Village',
      desc: '**Inspects one player** each night to learn if they are a **Werewolf or not**.',
      tip: 'Checked players stay marked as **WEREWOLF** or **SAFE** on your list.',
    },
    {
      key: 'werewolf_classic_witch',
      name: 'Witch',
      image: '/assets/cards/card_witch.jpg',
      order: '6th',
      team: 'village',
      teamLabel: 'Village',
      desc: 'Sees **who is dying tonight**. Has **1 Heal potion** (save a dying player) and **1 Poison potion** (kill a living player), **once per game** each.',
      tip: 'Choose **0, 1 or both** actions and tap **Finish turn**.',
    },
    {
      key: 'werewolf_classic_hunter',
      name: 'Hunter',
      image: '/assets/cards/card_hunter.jpg',
      order: 'On death',
      team: 'village',
      teamLabel: 'Village',
      desc: '**No night turn.** When the Hunter **dies** (night or day), they immediately **shoot one living player**.',
    },
    {
      key: '_villager',
      name: 'Villager',
      image: '/assets/cards/card_villager.jpg',
      order: 'Day',
      team: 'village',
      teamLabel: 'Village',
      desc: '**No night power.** Follow the debate, **share clues** and **vote** to lynch the werewolves.',
    },
  ],
  guideControlsSections: [
    {
      key: 'card',
      title: 'Your secret card & popups',
      items: [
        { label: 'My Card', desc: 'Top-right button in a room. Starts **face-down** to prevent peeking — **tap to flip**.' },
        { label: 'OK popups', desc: 'Always tap **OK** on alerts so the game **advances** (pending players show **"reading..."**).' },
        { label: 'Vibration', desc: 'On mobile, the phone **vibrates** when your **night role wakes up** or an alert arrives.' },
      ],
    },
    {
      key: 'master',
      title: 'Master menu & deck',
      items: [
        { label: 'Deal new cards', desc: 'Assigns **secret roles** so everyone can peek before starting.' },
        { label: 'Start night', desc: 'Starts the match. With **fewer than 4 players**, **bots join automatically**.' },
        { label: 'End day turn', desc: 'Cuts the **day timer short** when everyone is ready (if enabled in **Rules**).' },
        { label: 'Cards tab', desc: 'Toggle **special roles** in the deck (**only before starting**).' },
        { label: 'Remove player / Take Master role', desc: 'Master can **remove players** in waiting room; anyone can **take Master** from **Profile**.' },
      ],
    },
    {
      key: 'rules',
      title: 'Room rules',
      items: [
        { label: 'Public game', desc: 'Shows or hides the room in the **home lobby list**.' },
        { label: 'Show votes during day', desc: 'Toggles **live vote counts** during day voting.' },
        { label: 'Master can end day early', desc: 'Lets the host **close the day** before the countdown ends.' },
        { label: 'Day seconds per player', desc: 'Day duration: **10–300 seconds** per player.' },
        { label: 'Room password', desc: 'Protects **joining and watching** with a password.' },
      ],
    },
    {
      key: 'modes',
      title: 'Joining, watching & spectators',
      items: [
        { label: 'Tap a room', desc: '**Joins as a player** (or reconnects to your seat).' },
        { label: 'Watch button', desc: 'Opens **read-only** without taking a seat. Tap **Join game** anytime to play.' },
        { label: 'Spectator mode', desc: 'In **Profile**, toggle **before starting** to stay inside **without a card**.' },
      ],
    },
    {
      key: 'chat',
      title: 'Chat, language & sync',
      items: [
        { label: 'Village & night chat', desc: 'Debate in **day chat**; during your night turn, messages go to **night chat**.' },
        { label: 'Language (ES / EN)', desc: 'Switch anytime from the **top bar** or **menu**.' },
        { label: 'Live sync', desc: 'Real-time via **WebSocket** with automatic **polling fallback**.' },
      ],
    },
  ],
  guideLobbyColorsTitle: 'Home room list indicators',
  guideLobbyColors: [
    { swatch: 'border-[#73be00] bg-[#dcff6e]', label: 'Bright lime card', desc: 'You are **in this room** with an **unread notification or turn**.' },
    { swatch: 'border-[#73af00] bg-[#d2ee82]', label: 'Soft green card', desc: 'You are **playing in this room**.' },
    { swatch: 'border-[#9b6464] bg-[#e6cdcd]', label: 'Reddish card', desc: 'Match **in progress** (tap **Watch** to follow along).' },
    { swatch: 'border-[#879878] bg-[#eef2ea]', label: 'Neutral card', desc: 'Room **waiting for players**.' },
    { swatch: 'border-emerald-600 bg-emerald-500 rounded-full', label: 'Activity dot', desc: '**Green** = active ≤ 5 min · **Amber** = under 1 h · **Gray** = older.' },
  ],
  appBannerTitle: (storeName) => `Get the app on ${storeName}`,
  appBannerDesc: 'Keeps your screen awake and vibrates on your turn.',
  appBannerCta: 'Get app',
  appBannerDismiss: 'Dismiss app suggestion',
  appMenuLink: (storeName) => `Download app (${storeName})`,
};

const es: Dictionary = {
  appTagline: 'Juego de cartas de Hombre Lobo para jugar en tiempo real con amigos',
  activeStats: (players, games) => `Activos ${players} jugadores en ${games} partidas.`,
  roomInputLabel: 'Nombre de la sala',
  roomPlaceholder: 'nombre de la partida',
  createGame: 'Crear partida',
  roomNameHint: 'Escribe el nombre de una sala (mín. 3 letras) para buscar partidas existentes o crear una nueva.',
  roomHintTooShort: 'Escribe al menos 3 letras para buscar o crear una sala.',
  roomHintSearching: 'Comprobando si el nombre está disponible...',
  roomHintAvailable: '¡Nombre disponible! Pulsa Crear partida (o Enter).',
  roomHintExists: 'Ya existe una partida con ese nombre. Selecciónala abajo para entrar.',
  emptyTitle: 'Aún no hay partidas activas',
  emptyIntro: 'Crea tu primera sala en segundos e invita a tu grupo (mínimo 4 jugadores, o prueba solo con bots).',
  quickCreate: 'Crear sala de prueba rápida',
  howToTitle: 'Cómo empezar',
  howToStep1: 'Escribe un nombre arriba (3 o más letras) y pulsa Crear partida.',
  howToStep2: 'Comparte el enlace de la sala para que entren desde el móvil o navegador.',
  howToStep3: 'Abre el menú Master para elegir cartas, repartir y empezar la noche.',
  rolesTitle: 'Roles disponibles',
  roleDescriptions: [
    { key: 'werewolf_classic_werewolf', name: 'Hombre-lobo', desc: 'elimina a una víctima cada noche.' },
    { key: 'werewolf_classic_seer', name: 'Adivino', desc: 'descubre si alguien es hombre-lobo.' },
    { key: 'werewolf_classic_witch', name: 'Bruja', desc: 'una poción de vida y otra de veneno.' },
    { key: 'werewolf_classic_angel', name: 'Ángel Guardián', desc: 'protege a un jugador cada noche.' },
    { key: 'werewolf_classic_cupid', name: 'Cupido', desc: 'enamora a dos jugadores hasta la muerte.' },
    { key: 'werewolf_classic_hunter', name: 'Cazador', desc: 'dispara a alguien antes de morir.' },
    { key: 'werewolf_other_girl', name: 'Niña', desc: 'si la atacan los lobos, se convierte.' },
    { key: '_villager', name: 'Aldeano', desc: 'debate y vota durante el día.' },
  ],
  noSearchMatches: 'No hay salas con ese nombre. Pulsa Crear partida para abrirla.',
  reload: 'Actualizar',
  playersCount: (n) => `${n} ${n === 1 ? 'jugador' : 'jugadores'}`,
  aliveCount: (n) => `${n} ${n === 1 ? 'vivo' : 'vivos'}`,
  botsCount: (n) => `${n} ${n === 1 ? 'bot' : 'bots'}`,
  spectatorsCount: (n) => `${n} ${n === 1 ? 'espectador' : 'espectadores'}`,
  hostLabel: 'anfitrión',
  playingHere: 'estás aquí',
  gameStarted: 'en curso',
  lobbyPhaseWaiting: 'En espera',
  lobbyPhaseNight: 'Noche',
  lobbyPhasePreDay: 'Amanecer',
  lobbyPhaseDay: 'Día',
  lobbyPhasePostDay: 'Anochecer',
  lobbyPhaseGameOver: 'Finalizada',
  activeNow: 'Activa ahora',
  activeMinutesAgo: (m) => `Activa hace ${m} min`,
  minutesAgo: (m) => `Hace ${m} min`,
  hoursAgo: (h) => `Hace ${h} h`,
  daysAgo: (d) => `Hace ${d} d`,
  lastActivityTitle: (formatted) => `Última actividad: ${formatted}`,
  createdNow: 'Creada ahora',
  createdMinutesAgo: (m) => `Creada hace ${m} min`,
  createdHoursAgo: (h) => `Creada hace ${h} h`,
  createdDaysAgo: (d) => `Creada hace ${d} d`,
  createdTitle: (formatted) => `Creada: ${formatted}`,
  privateRoom: 'Privada',
  openVotingShort: 'Voto visible',
  dayTimeShort: (s) => `${s}s/jug.`,
  deleteGame: 'Eliminar',
  exitGame: 'Salir',
  observeGame: 'Observar',
  observingBanner: 'Observando sin agregarte como jugador.',
  joinAsPlayer: 'Unirse a la partida',
  observerChatHint: 'Únete a la partida para enviar mensajes.',
  passwordRequired: 'Esta sala requiere contraseña',
  passwordPlaceholder: 'Contraseña de la sala',
  wrongPassword: 'Contraseña incorrecta. Inténtalo de nuevo.',
  join: 'Entrar',
  cancel: 'Cancelar',
  ok: 'Aceptar',
  back: 'Salas',
  offlineBanner: 'Estás sin conexión. Conéctate para sincronizar partidas y turnos.',
  phaseWaiting: 'Sala de espera',
  phaseNight: 'Fase nocturna',
  phasePreDay: 'Amanecer',
  phaseDay: 'Debate y votación',
  phasePostDay: 'Anochecer',
  phaseGameOver: 'Fin de partida',
  yourTurnBadge: '¡Tu turno!',
  waitingOthers: 'Esperando a los demás jugadores...',
  myCard: 'Mi carta',
  noCardYet: 'Aún no hay carta repartida',
  tapToFlip: 'Toca para girar la carta',
  menuMaster: 'Master',
  menuCards: 'Cartas',
  menuRules: 'Reglas',
  menuUser: 'Perfil',
  dealCards: 'Repartir cartas',
  dealCardsHint: 'Asigna roles secretos para que todos miren su carta.',
  startGame: 'Empezar noche',
  startGameHint: 'Si hay menos de 4 jugadores, se añaden bots de prueba automáticamente.',
  endDayTurn: 'Acabar el día',
  addBotsNotice: 'Hay menos de 4 jugadores: se añadirán bots al empezar.',
  minPlayersWarning: 'Mínimo 4 jugadores para jugar (los bots cubren huecos).',
  publicGame: 'Partida pública',
  openVoting: 'Mostrar votos durante el día',
  adminCanEndTurn: 'Master puede acabar el día antes',
  dayTimeLabel: 'Segundos de día por jugador',
  gamePassword: 'Contraseña de la sala',
  savePassword: 'Guardar',
  clearPassword: 'Quitar',
  yourName: 'Tu nombre',
  saveName: 'Guardar nombre',
  spectatorMode: 'Modo espectador',
  becomeMaster: 'Tomar rol Master',
  copyRoomLink: 'Compartir enlace',
  copied: '¡Enlace copiado!',
  playerAlive: 'vivo',
  playerProtected: 'protegido',
  playerDying: 'muriendo',
  playerDead: 'muerto',
  playerBot: 'bot',
  playerSpectator: 'espectador',
  playerMaster: 'master',
  playerWaitingAck: 'leyendo...',
  voteLabel: 'Votar',
  votesCount: (n) => `${n} ${n === 1 ? 'voto' : 'votos'}`,
  kickPlayer: 'Expulsar',
  chatTitle: 'Chat del pueblo',
  nightChatTitle: 'Chat nocturno',
  chatPlaceholder: 'Escribe un mensaje...',
  emptyChat: '¡Sé el primero en escribir algo en el chat!',
  send: 'Enviar',
  angelCantSelf: 'El Ángel Guardián no puede protegerse a sí mismo.',
  angelCantTwice: 'No puedes proteger al mismo jugador dos veces seguidas.',
  cupidPickFirst: 'Elige al primer jugador para enamorar.',
  cupidPickSecond: 'Ahora elige al segundo jugador.',
  cupidConfirm: (a, b) => `${a} y ${b} están ahora enamorados.`,
  witchTitle: 'Pociones de la Bruja',
  witchHeal: 'Curar',
  witchPoison: 'Envenenar',
  witchHealUsed: 'La poción de curar ya se ha usado.',
  witchPoisonUsed: 'La poción de veneno ya se ha usado.',
  witchEndTurn: 'Terminar turno',
  witchNoPotions: '¡No te quedan pociones!',
  hunterShoot: '¡Vas a morir! Elige a quién disparar.',
  seerWolf: 'LOBO',
  seerSafe: 'NO LOBO',
  loverTag: 'amor',
  noKillsTonight: 'Todo el pueblo se despierta sin muertes.',
  noKillsDay: 'El pueblo no se ha puesto de acuerdo y nadie ha sido linchado.',
  diedTonight: 'ha muerto esta noche',
  lynched: 'ha sido linchado',
  goodMorning: '¡Buenos días! Debatid a quién linchar antes de que acabe el tiempo.',
  dayEnd: 'Se ha hecho de noche. Todo el mundo cierra los ojos.',
  gameWillStart: 'La partida empezará cuando todos pulsen Aceptar. ¡Cierra los ojos!',
  botsAdded: 'Faltaban jugadores y se han añadido bots de prueba. La partida empezará pronto.',
  alive2: 'Solo quedan 2 jugadores vivos. Hoy no puede haber linchamiento.',
  somethingHappened: 'Alguien está tramando algo...',
  winnerTeam: 'Fin de partida — Cartas reveladas',
  youWon: '¡Has sobrevivido!',
  playAgain: 'Repartir nueva ronda',
  nameTooShort: 'El nombre debe tener mínimo 3 letras.',
  nameExists: 'Ese nombre ya existe.',
  noCardsSelected: 'Selecciona al menos una carta en el menú Master.',
  saved: 'Guardado',
  cannotModifyInGame: 'No puedes cambiar las cartas durante una partida.',
  fallbackAjax: 'Polling alternativo',
  reconnecting: 'Conectando...',
  menuLabel: 'Menú',
  privacyPolicy: 'Política de privacidad',
  langLabel: 'Idioma',
  close: 'Cerrar',
  instructionsBtn: 'Cómo jugar',
  instructionsViewFull: 'Ver instrucciones completas',
  instructionsTitle: 'Cómo funciona Small Town',
  instructionsSubtitle: 'Reglas, roles, orden nocturno y controles de sala',
  guideTabsLabel: 'Secciones de la guía',
  guideTabOverview: 'Cómo jugar',
  guideTabRoles: 'Roles y orden',
  guideTabControls: 'Salas y controles',
  homeCardsTitle: 'Cartas del juego',
  homeCardsHint: 'Toca una carta para ver sus reglas',
  activeGamesListTitle: 'Partidas activas y abiertas',
  activeGamesListHint: 'Toca una sala para entrar o pulsa Observar sin unirte',
  activeGamesOpenCount: (n) => `${n} ${n === 1 ? 'abierta' : 'abiertas'}`,
  activeGamesInProgressCount: (n) => `${n} en curso`,
  activeGamesLegendOpen: 'En espera (abierta)',
  activeGamesLegendStarted: 'En curso',
  activeGamesLegendYours: 'Estás dentro',
  cardArtCreditPrefix: 'Ilustraciones de las cartas por',
  roomCardsInPlay: 'Cartas en juego',
  guideIntroTitle: '¿Qué es Small Town?',
  guideIntroBody:
    'Small Town es un juego de **deducción social** tipo Hombre Lobo / Mafia en **tiempo real**. Juega **en persona** (cada uno con su móvil cerrando los ojos por la noche) o **a distancia** con el chat del pueblo. **Mínimo 4 jugadores**: si faltan, se añaden **bots de prueba** automáticamente.',
  guideOverviewImgAlt: 'Amigos reunidos en la plaza del pueblo con móviles y cartas secretas jugando a Small Town',
  guideNightImgAlt: 'Durante la noche los aldeanos cierran los ojos mientras un hombre-lobo elige objetivo en su móvil iluminado',
  guideNightCaption: '**Noche:** todos **cierran los ojos**; cada rol despierta cuando **vibra su móvil**.',
  guideDayImgAlt: 'Al amanecer los habitantes debaten y se señalan con paletas de voto y un reloj de arena',
  guideDayCaption: '**Día:** **debatid** quién es el lobo y **votad** antes de que **acabe el tiempo**.',
  guideSecretCardImgAlt: 'Un jugador mira su carta secreta en el móvil mientras un vecino curioso intenta espiar',
  guideMasterImgAlt: 'El Master con corona muestra cartas de rol junto a un reloj de arena, un candado y engranajes de reglas',
  guideRealShotsTitle: 'Así se ve la partida real',
  guideShotLobbyAlt: 'Pantalla de inicio con salas activas, insignias de fase, jugadores y estado de actividad',
  guideShotLobbyCaption: '**Inicio:** estado de salas, jugadores, actividad y botón **Observar**.',
  guideShotNightAlt: 'Pantalla de fase nocturna con aviso de tu turno e instrucción de Hombre-Lobo',
  guideShotNightCaption: '**Noche:** **modo oscuro**, aviso **¡Tu turno!** e instrucción del rol.',
  guideShotDayAlt: 'Pantalla de debate y votación diurna con temporizador, votos en directo y marca del Adivino',
  guideShotDayCaption: '**Día:** **contador**, **votos visibles** y pista del Adivino.',
  guideShotCardAlt: 'Ventana de carta secreta volteada mostrando la ilustración y regla del Hombre-Lobo',
  guideShotMasterAlt: 'Menú lateral Master con Repartir cartas, Empezar noche y pestañas de configuración',
  guideQuickStartTitle: 'Cómo empezar en 4 pasos',
  guideQuickStartSteps: [
    'Escribe un nombre de sala (**mín. 3 letras**) en el inicio y pulsa **Crear partida**, o elige una **sala existente**.',
    '**Comparte el enlace** de la sala para que tus amigos entren desde el móvil o navegador.',
    'El **Master** abre el **menú Master** para elegir cartas, ajustar reglas y pulsar **Repartir cartas**.',
    'Cuando todos vean **Mi carta**, el Master pulsa **Empezar noche** para arrancar.',
  ],
  guidePhasesTitle: 'Fases de la partida',
  guidePhases: [
    {
      key: 'waiting',
      title: 'Sala de espera',
      desc: 'Los jugadores entran, eligen **nombre** y configuran el **mazo**. Tras repartir, cada uno mira su **carta boca abajo**.',
    },
    {
      key: 'night',
      title: 'Fase nocturna',
      desc: 'Todos **cierran los ojos**. Cada rol despierta **por orden** (el móvil **vibra** en tu turno) y elige objetivo.',
    },
    {
      key: 'dawn',
      title: 'Amanecer',
      desc: 'Todos despiertan y se anuncia **quién murió esta noche**. Roles reactivos (**Cazador**, **Enamorados**) se resuelven antes del día.',
    },
    {
      key: 'day',
      title: 'Debate y votación',
      desc: '**Debatid** antes de que acabe el tiempo. **Toca un jugador** para votar; **vuelve a tocar** para quitar voto. **Empate** = **nadie muere**. Con **solo 2 vivos**, no hay linchamiento.',
    },
    {
      key: 'dusk',
      title: 'Anochecer',
      desc: 'El jugador **más votado** es linchado y se activan habilidades si procede. Después **vuelve la noche**.',
    },
    {
      key: 'over',
      title: 'Fin de partida',
      desc: 'Al cumplirse una **victoria**, se **revelan todas las cartas** y el Master puede repartir **nueva ronda**.',
    },
  ],
  guideWinTitle: 'Cómo se gana',
  guideWinConditions: [
    {
      key: 'village',
      title: 'El pueblo',
      desc: 'Elimina a **todos los Hombres-lobo** antes de que acaben con el pueblo.',
    },
    {
      key: 'wolves',
      title: 'Hombres-lobo',
      desc: 'Eliminan a **todos los no-lobos** hasta ser los únicos vivos.',
    },
    {
      key: 'lovers',
      title: 'Enamorados (Cupido)',
      desc: 'Si la **pareja enamorada** son los **últimos 2 vivos**, **ganan juntos**.',
    },
  ],
  guideNightOrderTitle: 'Orden de despertar en la noche',
  guideNightOrderHint:
    'Los roles activos despiertan en este **orden exacto**: **Cupido → Ángel Guardián → Hombre-lobo → Niña** (si la atacan) **→ Adivino → Bruja**. El **Cazador** dispara **al morir**; el **Aldeano** juega **de día**.',
  guideRoles: [
    {
      key: 'werewolf_classic_cupid',
      name: 'Cupido',
      image: '/assets/cards/card_cupid.jpg',
      order: '1.º',
      team: 'village',
      teamLabel: 'Pueblo',
      desc: '**Enamora a dos jugadores** hasta la muerte. Si **uno muere**, el **otro muere también** por amor.',
      tip: 'Los enamorados **saben si su pareja es lobo** y **ganan juntos** si son los 2 últimos vivos.',
    },
    {
      key: 'werewolf_classic_angel',
      name: 'Ángel Guardián',
      image: '/assets/cards/card_angel.jpg',
      order: '2.º',
      team: 'village',
      teamLabel: 'Pueblo',
      desc: '**Protege a un jugador** cada noche contra los **ataques nocturnos**.',
      tip: '**No puede protegerse a sí mismo** ni **repetir jugador dos noches seguidas**.',
    },
    {
      key: 'werewolf_classic_werewolf',
      name: 'Hombre-lobo',
      image: '/assets/cards/card_werewolf.jpg',
      order: '3.º',
      team: 'wolves',
      teamLabel: 'Lobos',
      desc: 'Elige **una víctima viva** cada noche. Hasta **1 lobo por cada 3 jugadores** (**mín. 1**).',
      tip: 'Si hay varios lobos **deben coincidir** en la víctima o **nadie muere**.',
    },
    {
      key: 'werewolf_other_girl',
      name: 'Niña',
      image: '/assets/cards/card_girl.jpg',
      order: '4.º',
      team: 'neutral',
      teamLabel: 'Pueblo → Lobo',
      desc: '**Pasiva** de noche. Si los **lobos la atacan**, **sobrevive** y se **convierte en Hombre-lobo**.',
      tip: 'Tras convertirse, **caza junto a los lobos** en las siguientes noches.',
    },
    {
      key: 'werewolf_classic_seer',
      name: 'Adivino',
      image: '/assets/cards/card_seer.jpg',
      order: '5.º',
      team: 'village',
      teamLabel: 'Pueblo',
      desc: '**Investiga a un jugador** cada noche para saber si es **Hombre-lobo o no**.',
      tip: 'Los consultados quedan marcados como **LOBO** o **NO LOBO** en tu lista.',
    },
    {
      key: 'werewolf_classic_witch',
      name: 'Bruja',
      image: '/assets/cards/card_witch.jpg',
      order: '6.º',
      team: 'village',
      teamLabel: 'Pueblo',
      desc: 'Ve **quién muere esta noche**. Tiene **1 poción de Curar** (salva) y **1 de Envenenar** (mata a un vivo), **un solo uso** cada una.',
      tip: 'Elige **0, 1 o ambas** acciones y pulsa **Terminar turno**.',
    },
    {
      key: 'werewolf_classic_hunter',
      name: 'Cazador',
      image: '/assets/cards/card_hunter.jpg',
      order: 'Al morir',
      team: 'village',
      teamLabel: 'Pueblo',
      desc: '**Sin turno nocturno.** Cuando **muere** (de noche o de día), **dispara al instante** a un jugador vivo.',
    },
    {
      key: '_villager',
      name: 'Aldeano',
      image: '/assets/cards/card_villager.jpg',
      order: 'Día',
      team: 'village',
      teamLabel: 'Pueblo',
      desc: '**Sin poder nocturno.** Observa el debate, **comparte pistas** y **vota** para descubrir a los lobos.',
    },
  ],
  guideControlsSections: [
    {
      key: 'card',
      title: 'Tu carta secreta y avisos',
      items: [
        { label: 'Mi carta', desc: 'Botón superior derecho. Empieza **boca abajo** para evitar miradas — **toca para girar**.' },
        { label: 'Ventanas con Aceptar', desc: 'Pulsa siempre **Aceptar** para que la partida **avance** (pendientes muestran **"leyendo..."**).' },
        { label: 'Vibración', desc: 'En móvil, **vibra** al despertar tu **rol nocturno** o al llegar un aviso.' },
      ],
    },
    {
      key: 'master',
      title: 'Menú Master y mazo',
      items: [
        { label: 'Repartir cartas', desc: 'Asigna **roles secretos** para ver la carta antes de empezar.' },
        { label: 'Empezar noche', desc: 'Arranca la partida. Con **menos de 4 jugadores**, añade **bots automáticamente**.' },
        { label: 'Acabar el día', desc: 'Cierra el **debate antes de tiempo** (si está activo en **Reglas**).' },
        { label: 'Pestaña Cartas', desc: 'Elige qué **roles especiales** entran (**solo antes de empezar**).' },
        { label: 'Expulsar / Tomar rol Master', desc: 'Master puede **expulsar** en espera; cualquiera puede **tomar Master** desde **Perfil**.' },
      ],
    },
    {
      key: 'rules',
      title: 'Reglas de la sala',
      items: [
        { label: 'Partida pública', desc: 'Muestra u oculta la sala en el **inicio**.' },
        { label: 'Mostrar votos durante el día', desc: 'Activa o esconde el **recuento en directo**.' },
        { label: 'Master puede acabar el día antes', desc: 'Permite **cerrar el día** antes de que acabe el reloj.' },
        { label: 'Segundos de día por jugador', desc: 'Duración del debate: **10–300 segundos** por jugador.' },
        { label: 'Contraseña de la sala', desc: 'Protege **entrar y observar** con contraseña.' },
      ],
    },
    {
      key: 'modes',
      title: 'Unirse, observar y espectadores',
      items: [
        { label: 'Pulsar una sala', desc: '**Entras como jugador** (o te reconectas a tu plaza).' },
        { label: 'Botón Observar', desc: 'Modo **solo lectura** sin ocupar plaza. Pulsa **Unirse** cuando quieras.' },
        { label: 'Modo espectador', desc: 'Desde **Perfil**, actívalo **antes de empezar** para quedarte **sin carta**.' },
      ],
    },
    {
      key: 'chat',
      title: 'Chat, idioma y sincronización',
      items: [
        { label: 'Chat del pueblo y nocturno', desc: 'Debate en **chat diurno**; en tu turno nocturno se usa el **chat nocturno**.' },
        { label: 'Idioma (ES / EN)', desc: 'Cambia cuando quieras desde la **barra superior** o el **menú**.' },
        { label: 'Sincronización en vivo', desc: 'En tiempo real por **WebSocket** con respaldo automático por **polling**.' },
      ],
    },
  ],
  guideLobbyColorsTitle: 'Indicadores de la lista de salas',
  guideLobbyColors: [
    { swatch: 'border-[#73be00] bg-[#dcff6e]', label: 'Tarjeta lima brillante', desc: '**Estás dentro** y tienes una **notificación o turno pendiente**.' },
    { swatch: 'border-[#73af00] bg-[#d2ee82]', label: 'Tarjeta verde claro', desc: '**Juegas en esta sala**.' },
    { swatch: 'border-[#9b6464] bg-[#e6cdcd]', label: 'Tarjeta rojiza', desc: 'Partida **en curso** (puedes entrar con **Observar**).' },
    { swatch: 'border-[#879878] bg-[#eef2ea]', label: 'Tarjeta neutra', desc: 'Sala **en espera de jugadores**.' },
    { swatch: 'border-emerald-600 bg-emerald-500 rounded-full', label: 'Punto de actividad', desc: '**Verde** = activa ≤ 5 min · **Ámbar** = menos de 1 h · **Gris** = más antigua.' },
  ],
  appBannerTitle: (storeName) => `¿Prefieres la app en ${storeName}?`,
  appBannerDesc: 'Mantiene la pantalla activa y avisa por vibración en tu turno.',
  appBannerCta: 'Descargar',
  appBannerDismiss: 'Cerrar aviso de la app',
  appMenuLink: (storeName) => `Descargar app (${storeName})`,
};

export const TRANSLATIONS: Record<Lang, Dictionary> = { en, es };

export function detectInitialLang(): Lang {
  try {
    const saved = localStorage.getItem('smltown_lang');
    if (saved === 'es' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  const nav = (navigator.language || 'en').split('-')[0].toLowerCase();
  return nav === 'es' ? 'es' : 'en';
}

export function persistLang(lang: Lang): void {
  try {
    localStorage.setItem('smltown_lang', lang);
  } catch {
    // ignore storage errors
  }
  document.documentElement.lang = lang;
}
