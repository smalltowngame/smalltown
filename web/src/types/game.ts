export type Lang = 'en' | 'es';

export type CardInteractionMode =
  | 'none'
  | 'werewolf'
  | 'seer'
  | 'witch'
  | 'protect'
  | 'cupid'
  | 'hunter';

export interface CardText {
  name: string;
  rules: string;
  quote?: string;
  [key: string]: string | undefined;
}

export interface CardCatalogEntry {
  key: string;
  initiative: number | null;
  min: number;
  max: number | null;
  mode: CardInteractionMode;
  image: string;
  text: CardText;
}

export interface ServerSettings {
  debug: number;
  websocket_server: number;
  websocket_autoload: number;
  local_servers: number;
  smalltownURL: string;
  staticsURL: string;
  activeGames: number;
  activePlayers: number;
}

export interface UserProfile {
  id: string;
  name?: string | null;
  socialId?: string | null;
  lang?: string | null;
  friends?: string | null;
  picture?: string | null;
  type?: string | null;
}

export interface GameSummary {
  id: number;
  name: string;
  status: number;
  public?: number | null;
  dayTime?: number | null;
  openVoting?: number | null;
  endTurn?: number | null;
  lastConnection?: string | null;
  lastConnectionTs?: number | null;
  createdAt?: string | null;
  createdAtTs?: number | null;
  password?: number | string | null;
  admin?: string | null;
  players: number;
  bots?: number | null;
  spectators?: number | null;
  alivePlayers?: number | null;
  playing: number;
  message?: string | null;
  own: number;
}

export interface GameInfo {
  id: number;
  name?: string;
  password?: string | null;
  type?: string | null;
  timeStart?: number | null;
  time?: number | null;
  public?: number | null;
  lastConnection?: string | null;
  dayTime?: number | null;
  openVoting?: number | null;
  endTurn?: number | null;
  cards?: string | Record<string, number> | null;
  status: number;
  night?: string | null;
}

export interface PlayerState {
  id: number;
  name?: string | null;
  picture?: string | null;
  type?: string | null;
  socialId?: string | null;
  admin?: number | null;
  sel?: number | null;
  status?: number | null;
  message?: string | number | null;
  card?: string | null;
}

export interface MyPlayState {
  id: number;
  userId?: string | null;
  card?: string | null;
  sel?: number | null;
  rulesJS?: string | null;
  message?: string | null;
}

export interface ChatEntry {
  id: string;
  playId?: number;
  name: string;
  text: string;
  isNight: boolean;
  isSelf: boolean;
  timestamp: number;
}

export interface ParsedCardMemory {
  protectedId: number | null;
  seerMarks: Record<number, 'werewolf' | 'villager'>;
  witchUsedSave: boolean;
  witchUsedKill: boolean;
  loverId: number | null;
}

export interface ServerPacket {
  type?: string;
  gameId?: number;
  user?: Partial<MyPlayState> & { id?: number };
  players?: PlayerState[];
  player?: PlayerState;
  game?: Partial<GameInfo> | false;
  cards?: Record<string, { min: number; max?: number; lang: CardText }>;
  data?: unknown;
  text?: string;
  playId?: number;
  name?: string | null;
  log?: string;
}

export interface RoomNotification {
  id: string;
  title?: string;
  body: string;
  ackRequired: boolean;
  isError?: boolean;
}
