import type { CardDefinition } from '../types';
import { mafiaWerewolfCards } from './mafia-werewolf';

const registries: Record<string, Record<string, CardDefinition>> = {
  'mafia-werewolf': mafiaWerewolfCards,
};

export function getCardsForGameType(gameType: string): Record<string, CardDefinition> {
  return registries[gameType] ?? {};
}

export function getCardDefinition(gameType: string, cardName: string): CardDefinition | undefined {
  return registries[gameType]?.[cardName];
}
