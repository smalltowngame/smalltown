import type { Lang } from '../types/game';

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
  hostLabel: string;
  playingHere: string;
  gameStarted: string;
  deleteGame: string;
  exitGame: string;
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
  privacyPolicy: string;
  langLabel: string;
  close: string;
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
  hostLabel: 'host',
  playingHere: 'you are here',
  gameStarted: 'in progress',
  deleteGame: 'Delete',
  exitGame: 'Leave',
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
  privacyPolicy: 'Privacy policy',
  langLabel: 'Language',
  close: 'Close',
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
  hostLabel: 'anfitrión',
  playingHere: 'estás aquí',
  gameStarted: 'en curso',
  deleteGame: 'Eliminar',
  exitGame: 'Salir',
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
  privacyPolicy: 'Política de privacidad',
  langLabel: 'Idioma',
  close: 'Cerrar',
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
