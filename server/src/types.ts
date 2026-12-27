import type { WebSocket } from 'ws';

export interface GameRow {
  id: number;
  name: string;
  password: string | null;
  type: string;
  status: number;
  cards: string | null;
  night: string | null;
  timeStart: number | null;
  time: number | null;
  dayTime: number | null;
  openVoting: number | null;
  endTurn: number | null;
  players: number | null;
  ISO: string | null;
  lastConnection: Date | string;
  public: number;
}

export interface PlayerRow {
  id: string;
  email: string | null;
  name: string | null;
  lang: string | null;
  ISO: string | null;
  picture: string | null;
  type: string | null;
  socialId: string | null;
  facebook: string | null;
  gameId: number | null;
  friends: string | null;
  reply: string | null;
  websocket: number;
  lastConnection: Date | string;
}

export interface PlayRow {
  id: number;
  userId: string;
  gameId: number;
  admin: number;
  card: string | null;
  rulesPHP: string | null;
  rulesJS: string | null;
  status: number | null;
  sel: number | null;
  message: string | null;
  social: string | null;
  reply: string | null;
}

export interface CardText {
  name: string;
  rules: string;
  quote?: string;
  [key: string]: string | undefined;
}

export interface CardDefinition {
  key: string;
  version?: number;
  initiative?: number;
  min?: number | ((playerCount: number) => number);
  max?: number | ((playerCount: number) => number);
  text: Record<string, CardText>;
  clientFragment?: string;
  nightBefore?: (ctx: CardContextLike) => Promise<boolean | void>;
  nightSelect?: (ctx: CardContextLike) => Promise<string | boolean | void>;
  nightUnselect?: (ctx: CardContextLike) => Promise<string | boolean | void>;
  statusGameChange?: (ctx: CardContextLike) => Promise<string | boolean | number | void>;
  extra?: (ctx: CardContextLike) => Promise<unknown>;
}

export interface CardContextLike {
  gameId: number;
  playId: number;
  requestValue: Record<string, unknown>;
  getPlayId(): number;
  getText(): Promise<CardText>;
  getGame(select: string): Promise<unknown>;
  getPlayerName(playId?: number): Promise<string>;
  getPlayers(wheres?: Record<string, unknown>, selects?: string | string[]): Promise<Array<Record<string, unknown>>>;
  getPlayersCard(card: string, like?: boolean, includeDead?: boolean): Promise<PlayRow[]>;
  getPlayer(selects?: string | string[], playId?: number): Promise<any>;
  setPlayer(fields: Record<string, unknown>, playId?: number): Promise<void>;
  setPlayers(assignments: string[], wheres?: string[]): Promise<void>;
  addPlayerRulesJS(rules: string, playId?: number | true): Promise<void>;
  addPlayerRulesPHP(rules: string, playId?: number): Promise<void>;
  kill(playId: number): Promise<void>;
  endGame(): Promise<void>;
  setMessage(message: string, playId?: number): Promise<void>;
  response(type: string, obj?: Record<string, unknown>): Promise<void>;
  setGame(assignments: string[]): Promise<void>;
}

export interface RpcPayload {
  action: string;
  gameId?: number | string | null;
  playId?: number | string | null;
  userId?: string | null;
  gameType?: string | null;
  [key: string]: unknown;
}

export interface WsSessionState {
  gameId?: number;
  [playIdKey: string]: unknown;
}

export interface ExtendedWebSocket extends WebSocket {
  userId?: string;
  val: WsSessionState;
}

export interface ResponseContext {
  gameId: number;
  playId?: number;
  TURNS: readonly string[];
  isAjax: boolean;
  output: string[];
  onlyAjaxSession: boolean;
}
