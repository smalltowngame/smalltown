import type { Dictionary } from '../i18n/translations';
import type { ParsedCardMemory, PlayerState } from '../types/game';

/**
 * Safely parses known server-emitted `rulesJS` directives without ever calling eval().
 */
export function parseRulesJS(rulesJS?: string | null): ParsedCardMemory {
  const mem: ParsedCardMemory = {
    protectedId: null,
    seerMarks: {},
    witchUsedSave: false,
    witchUsedKill: false,
    loverId: null,
  };
  if (!rulesJS) return mem;

  const protectedMatch = rulesJS.match(/SMLTOWN\.temp\.protected\s*=\s*(\d+)/);
  if (protectedMatch) {
    mem.protectedId = Number(protectedMatch[1]);
  }

  const seerRegex = /SMLTOWN\.temp\['(\d+)'\]\s*=\s*'(werewolf|villager)'/g;
  let m: RegExpExecArray | null;
  while ((m = seerRegex.exec(rulesJS)) !== null) {
    mem.seerMarks[Number(m[1])] = m[2] as 'werewolf' | 'villager';
  }

  if (/SMLTOWN\.temp\.witchUsedSave\s*=\s*true/.test(rulesJS)) {
    mem.witchUsedSave = true;
  }
  if (/SMLTOWN\.temp\.witchUsedKill\s*=\s*true/.test(rulesJS)) {
    mem.witchUsedKill = true;
  }

  const loverMatch = rulesJS.match(/\$\('#(\d+)'\)\.bind\('tap\.smltown_rules'/);
  if (loverMatch) {
    mem.loverId = Number(loverMatch[1]);
  }

  return mem;
}

export function formatServerMessage(
  raw: string,
  t: Dictionary,
  players: Record<number, PlayerState>
): { title?: string; body: string } {
  const trimmed = raw.trim();

  if (trimmed === 'gameWillStart') {
    return { title: t.phaseNight, body: t.gameWillStart };
  }
  if (trimmed.includes('_botsAdded')) {
    return { title: t.phaseNight, body: t.botsAdded };
  }
  if (trimmed === 'alive2') {
    return { title: t.phaseDay, body: t.alive2 };
  }
  if (trimmed === 'somethingHappend') {
    return { body: t.somethingHappened };
  }
  if (trimmed === 'gameRestartForPlayersChange') {
    return { body: t.phaseWaiting };
  }
  if (trimmed.startsWith('statusGameChange:')) {
    return { title: t.yourTurnBadge, body: trimmed.slice('statusGameChange:'.length) };
  }

  if (trimmed.startsWith('kills:')) {
    try {
      const list = JSON.parse(trimmed.slice('kills:'.length)) as Array<{ id: number; status?: number; card?: string | null }>;
      const dying = list.filter((entry) => entry.card);
      if (dying.length === 0) {
        return { title: t.phasePreDay, body: t.noKillsTonight };
      }
      const names = dying.map((entry) => players[Number(entry.id)]?.name || `#${entry.id}`);
      return { title: t.phasePreDay, body: `${names.join(', ')} — ${t.diedTonight}.` };
    } catch {
      return { title: t.phasePreDay, body: t.noKillsTonight };
    }
  }

  if (trimmed.startsWith('votations:')) {
    try {
      const list = JSON.parse(trimmed.slice('votations:'.length)) as Array<{ id: number; card?: string | null }>;
      const newlyDead = list.filter((entry) => {
        const p = players[Number(entry.id)];
        return entry.card && p && Number(p.status) !== -1;
      });
      if (newlyDead.length === 0) {
        return { title: t.phasePostDay, body: t.noKillsDay };
      }
      const names = newlyDead.map((entry) => players[Number(entry.id)]?.name || `#${entry.id}`);
      return { title: t.phasePostDay, body: `${names.join(', ')} — ${t.lynched}.` };
    } catch {
      return { title: t.phasePostDay, body: t.noKillsDay };
    }
  }

  const cleaned = trimmed
    .replace(/_werewolf_wasKilled/g, ` ${t.diedTonight}`)
    .replace(/_openVotingEnabled/g, t.openVoting)
    .replace(/_openVotingDisabled/g, t.openVoting)
    .replace(/_adminEndTurnEnabled/g, t.adminCanEndTurn)
    .replace(/_adminEndTurnDisabled/g, t.adminCanEndTurn)
    .replace(/_updatedDayTime/g, t.saved)
    .replace(/_passwordRemoved/g, t.saved)
    .replace(/_passwordUpdated/g, t.saved)
    .replace(/_adminRole/g, t.becomeMaster)
    .replace(/_gamePublic/g, t.publicGame)
    .replace(/_gameNotPublic/g, t.publicGame)
    .replace(/_noCardsSelected/g, t.noCardsSelected)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '');

  return { body: cleaned };
}

export function cardImageForKey(key?: string | null): string {
  const map: Record<string, string> = {
    _villager: '/assets/cards/card_villager.jpg',
    werewolf_classic_werewolf: '/assets/cards/card_werewolf.jpg',
    werewolf_classic_seer: '/assets/cards/card_seer.jpg',
    werewolf_classic_witch: '/assets/cards/card_witch.jpg',
    werewolf_classic_angel: '/assets/cards/card_angel.jpg',
    werewolf_classic_cupid: '/assets/cards/card_cupid.jpg',
    werewolf_classic_hunter: '/assets/cards/card_hunter.jpg',
    werewolf_other_girl: '/assets/cards/card_girl.jpg',
  };
  return (key && map[key]) || '/assets/unflipped.jpg';
}

export function fallbackCardsCatalog(lang: 'en' | 'es') {
  const isEs = lang === 'es';
  return [
    {
      key: 'werewolf_classic_werewolf',
      initiative: 1,
      min: 1,
      max: 3,
      mode: 'werewolf' as const,
      image: '/assets/cards/card_werewolf.jpg',
      text: isEs
        ? { name: 'Hombre-lobo', rules: 'Selecciona una víctima durante la noche.' }
        : { name: 'Werewolf', rules: 'Select one victim at night.' },
    },
    {
      key: 'werewolf_classic_seer',
      initiative: 3,
      min: 0,
      max: 1,
      mode: 'seer' as const,
      image: '/assets/cards/card_seer.jpg',
      text: isEs
        ? { name: 'Adivino', rules: 'Comprueba si un jugador es hombre-lobo.' }
        : { name: 'Seer', rules: 'Check if a player is a werewolf.' },
    },
    {
      key: 'werewolf_classic_witch',
      initiative: 4,
      min: 0,
      max: 1,
      mode: 'witch' as const,
      image: '/assets/cards/card_witch.jpg',
      text: isEs
        ? { name: 'Bruja', rules: 'Una poción para curar y otra para envenenar.' }
        : { name: 'Witch', rules: 'Use a heal and poison potion once per game.' },
    },
    {
      key: 'werewolf_classic_angel',
      initiative: 0,
      min: 0,
      max: 1,
      mode: 'protect' as const,
      image: '/assets/cards/card_angel.jpg',
      text: isEs
        ? { name: 'Ángel Guardián', rules: 'Protege a un jugador cada noche.' }
        : { name: 'Guardian Angel', rules: 'Protect someone every night.' },
    },
    {
      key: 'werewolf_classic_cupid',
      initiative: -1,
      min: 0,
      max: 1,
      mode: 'cupid' as const,
      image: '/assets/cards/card_cupid.jpg',
      text: isEs
        ? { name: 'Cupido', rules: 'Enamora a dos jugadores hasta la muerte.' }
        : { name: 'Cupid', rules: 'Link two players as lovers until death.' },
    },
    {
      key: 'werewolf_classic_hunter',
      initiative: null,
      min: 0,
      max: 1,
      mode: 'hunter' as const,
      image: '/assets/cards/card_hunter.jpg',
      text: isEs
        ? { name: 'Cazador', rules: 'Dispara a alguien antes de morir.' }
        : { name: 'Hunter', rules: 'Shoot someone before dying.' },
    },
    {
      key: 'werewolf_other_girl',
      initiative: 2,
      min: 0,
      max: 1,
      mode: 'none' as const,
      image: '/assets/cards/card_girl.jpg',
      text: isEs
        ? { name: 'Niña', rules: 'Si la atacan los lobos, se convierte en uno.' }
        : { name: 'Girl', rules: 'Turns into a werewolf if attacked.' },
    },
    {
      key: '_villager',
      initiative: null,
      min: 0,
      max: null,
      mode: 'none' as const,
      image: '/assets/cards/card_villager.jpg',
      text: isEs
        ? { name: 'Aldeano', rules: 'Sin habilidad especial; debate y vota.' }
        : { name: 'Villager', rules: 'No special ability; debate and vote.' },
    },
  ];
}
