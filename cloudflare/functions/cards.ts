export interface CardText {
  name: string;
  rules: string;
  quote?: string;
  [key: string]: string | undefined;
}

export interface D1CardContext {
  gameId: number;
  playId: number;
  requestValue: Record<string, unknown>;
  getPlayId(): number;
  getText(): Promise<CardText>;
  getPlayerName(playId?: number): Promise<string>;
  getPlayers(wheres?: Record<string, unknown>, selects?: string | string[]): Promise<Array<Record<string, unknown>>>;
  getPlayersCard(card: string, like?: boolean, includeDead?: boolean): Promise<Array<Record<string, unknown>>>;
  getPlayer(selects?: string | string[], playId?: number): Promise<any>;
  setPlayer(fields: Record<string, unknown>, playId?: number): Promise<void>;
  setPlayers(assignments: string[], wheres?: string[]): Promise<void>;
  addPlayerRulesJS(rules: string, playId?: number | true): Promise<void>;
  addPlayerRulesPHP(rules: string, playId?: number): Promise<void>;
  kill(playId: number): Promise<void>;
  endGame(): Promise<void>;
  setMessage(message: string, playId?: number): Promise<void>;
  response(type: string, obj?: Record<string, unknown>): Promise<void>;
}

export interface D1CardDefinition {
  key: string;
  initiative?: number;
  min?: number | ((playerCount: number) => number);
  max?: number | ((playerCount: number) => number);
  text: Record<string, CardText>;
  clientFragment: string;
  nightBefore?: (ctx: D1CardContext) => Promise<boolean | void>;
  nightSelect?: (ctx: D1CardContext) => Promise<string | boolean | void>;
  nightUnselect?: (ctx: D1CardContext) => Promise<string | boolean | void>;
  statusGameChange?: (ctx: D1CardContext) => Promise<string | boolean | number | void>;
  extra?: (ctx: D1CardContext) => Promise<unknown>;
}

export function votations(players: Array<{ sel?: unknown }>): number | null {
  const counts = new Map<number, number>();
  for (const player of players) {
    if (player.sel === null || player.sel === undefined || player.sel === '') continue;
    const sel = Number(player.sel);
    if (!Number.isFinite(sel)) continue;
    counts.set(sel, (counts.get(sel) ?? 0) + 1);
  }
  let deadId: number | null = null;
  let maxVotes = 0;
  for (const [sel, votes] of counts.entries()) {
    if (votes === maxVotes) {
      deadId = null;
    } else if (votes > maxVotes) {
      maxVotes = votes;
      deadId = sel;
    }
  }
  return deadId;
}

export const MAFIA_WEREWOLF_CARDS: Record<string, D1CardDefinition> = {
  _villager: {
    key: '_villager',
    text: {
      en: { name: 'Villager', rules: 'No special ability', quote: 'so then ...' },
      es: { name: 'Aldeano', rules: 'sin habilidad' },
    },
    clientFragment: '',
  },
  werewolf_classic_angel: {
    key: 'werewolf_classic_angel',
    initiative: 0,
    max: 1,
    text: {
      en: { name: 'Guardian Angel', rules: 'protect someone every night', cantYourself: "Guardian Angel can't protect yourself" },
      es: { name: 'Ángel Guardián', rules: 'protege a alguien cada noche', cantYourself: 'El Angel Guardian no puede protegerse a si mismo' },
    },
    async nightSelect(ctx) {
      const selectId = Number(ctx.requestValue.id);
      if (!Number.isFinite(selectId) || selectId === ctx.getPlayId()) return false;
      const myRules = String((await ctx.getPlayer('rulesJS')) ?? '');
      const lastProt = myRules.match(/SMLTOWN\.temp\.protected\s*=\s*(\d+)/);
      if (lastProt && Number(lastProt[1]) === selectId) return false;
      const player = await ctx.getPlayer(['name', 'status', 'admin'], selectId);
      if (!player || Number(player.status) <= 0 || Number(player.admin) === -1 || Number(player.admin) === 9) return false;
      await ctx.setPlayer({ rulesJS: `SMLTOWN.temp.protected=${selectId}` });
      await ctx.setPlayer({ status: 2 }, selectId);
      return `${player?.name ?? ''} was protected.`;
    },
    clientFragment: `<script>
SMLTOWN.temp.text = {
    en: { "cantYourself": "Guardian Angel can't protect yourself", "cantTwice": "can't protect twice same player" },
    es: { "cantYourself": "El Angel Guardian no puede protegerse a si mismo", "cantTwice": "no puedes proteger dos veces seguidas al mismo jugador" }
};
SMLTOWN.Action.night.select = function (selectedId) {
    if (SMLTOWN.user.id == selectedId) { SMLTOWN.Message.flash(SMLTOWN.temp.text[SMLTOWN.lang].cantYourself); return false; }
    if (SMLTOWN.temp.protected == selectedId) { SMLTOWN.Message.flash(SMLTOWN.temp.text[SMLTOWN.lang].cantTwice); return false; }
    SMLTOWN.Server.request.nightSelect({ id: selectedId });
};
</script>`,
  },
  werewolf_classic_cupid: {
    key: 'werewolf_classic_cupid',
    initiative: -1,
    max: 1,
    text: {
      en: {
        name: 'cupid',
        rules: 'make two people fall in love following each other until death',
        quote: 'do you want to play?',
        inLove: 'you are now in love with ',
        loving: 'alert! you are in love with ',
        ifDies: ', if he dies, you will too.',
        isWerewolf: ' And is a WEREWOLF..',
        suicide: 'kills himself for the love to',
      },
      es: {
        name: 'cupido',
        rules: 'enamora dos jugadores',
        quote: 'quieres jugar?',
        inLove: 'ahora estás enamorado de ',
        loving: 'cuidado! estás enamorado de ',
        ifDies: ', si él muere tú también lo harás.',
        isWerewolf: ' Y es un HOMBRE-LOBO..',
        suicide: 'ha muerto por amor a',
      },
    },
    async nightSelect(ctx) {
      const id1 = Number(ctx.requestValue.id1);
      const id2 = Number(ctx.requestValue.id2);
      if (!Number.isFinite(id1) || !Number.isFinite(id2) || id1 === id2) return false;
      const p1 = await ctx.getPlayer(['status', 'admin'], id1);
      const p2 = await ctx.getPlayer(['status', 'admin'], id2);
      if (!p1 || !p2 || Number(p1.status) <= 0 || Number(p2.status) <= 0) return false;
      if (Number(p1.admin) === -1 || Number(p1.admin) === 9 || Number(p2.admin) === -1 || Number(p2.admin) === 9) return false;
      const apply = async (me: number, to: number) => {
        const toName = await ctx.getPlayerName(to);
        const text = await ctx.getText();
        let message = `${text.inLove ?? ''}${toName}!`;
        const card = String((await ctx.getPlayer('card', to)) ?? '');
        const parts = card.split('_');
        if (parts.length === 3 && parts[2].includes('werewolf')) message += text.isWerewolf ?? '';
        await ctx.setMessage(message, me);
        const loving = text.loving ?? '';
        const ifDies = text.ifDies ?? '';
        const js = `$('#${to}').bind('tap.smltown_rules',function(){if(3==SMLTOWN.Game.info.status){return false}});$('#${to}').bind('tap.smltown_rules',function(){SMLTOWN.Message.flash('${loving} ${toName} ${ifDies}')});`;
        await ctx.addPlayerRulesJS(js, me);
      };
      await apply(id1, id2);
      await apply(id2, id1);
      await ctx.addPlayerRulesPHP(`${id1},${id2}`);
    },
    async statusGameChange(ctx) {
      const rules = await ctx.getPlayer('rulesPHP');
      if (!rules) return;
      const lovers = String(rules).split(',').map((n) => Number(n.trim()));
      const p1 = await ctx.getPlayer(['name', 'status'], lovers[0]);
      const p2 = await ctx.getPlayer(['name', 'status'], lovers[1]);
      if (!p1 || !p2) return;
      const alive1 = Number(p1.status) > 0;
      const alive2 = Number(p2.status) > 0;
      if (alive1 !== alive2) {
        const text = await ctx.getText();
        const suicide = text.suicide ?? '';
        if (alive1) {
          await ctx.setPlayer({ status: -1 }, lovers[0]);
          await ctx.setMessage(`${p1.name} ${suicide} ${p2.name}`);
        } else {
          await ctx.setPlayer({ status: -1 }, lovers[1]);
          await ctx.setMessage(`${p2.name} ${suicide} ${p1.name}`);
        }
        await ctx.addPlayerRulesPHP('');
        return false;
      }
      const alive = await ctx.getPlayers({ status: 1 });
      const prot = await ctx.getPlayers({ status: 2 });
      if (alive.length + prot.length !== 2) return;
      const ids = new Set([...alive.map((p) => Number(p.id)), ...prot.map((p) => Number(p.id))]);
      if (ids.has(Number(p1.id)) && ids.has(Number(p2.id))) {
        await ctx.setPlayers(['status = -1'], ['status = 0']);
        await ctx.addPlayerRulesJS(
          `$('#' + ${lovers[0]} + ' .smltown_extra').html('<symbol style="color:red; opacity:0.5">N</symbol>');` +
            `$('#' + ${lovers[1]} + ' .smltown_extra').html('<symbol style="color:red; opacity:0.5">N</symbol>');`,
          true
        );
        await ctx.endGame();
        return false;
      }
    },
    clientFragment: `<script>
SMLTOWN.temp.text = { en: { "nowInLove": "are now in love" }, es: { "nowInLove": "están ahora enamorados" } };
SMLTOWN.Action.night.select = function (selectedId) {
    var first = $(".smltown_check");
    $("#" + selectedId + " .smltown_votes").html("<symbol>N</symbol>");
    $("#" + selectedId).addClass("smltown_check");
    if (first.length == 0) return false;
    var id1 = first.attr("id"), id2 = selectedId;
    SMLTOWN.Message.notify(SMLTOWN.players[id1].name + " & " + SMLTOWN.players[id2].name + " " + SMLTOWN.temp.text[SMLTOWN.lang].nowInLove, function () {
        SMLTOWN.Action.sleep(); SMLTOWN.Action.cleanVotes();
        SMLTOWN.Server.request.nightSelect({ id1: id1, id2: id2 }, true);
    });
    return false;
};
SMLTOWN.Action.night.unselect = function () {
    if (!$(".smltown_preselect").length) { $(".smltown_check").removeClass("smltown_check"); $(".smltown_votes").html(""); }
    return false;
};
</script>`,
  },
  werewolf_classic_hunter: {
    key: 'werewolf_classic_hunter',
    max: 1,
    text: {
      en: { name: 'hunter', rules: 'shoot someone before die', shoot: 'You are in danger! Shoot fast to defend yourself!' },
      es: { name: 'cazador', rules: 'dispara a alguien antes de morir', shoot: 'Dispara a alguien antes de morir!' },
    },
    async nightSelect(ctx) {
      const selectId = Number(ctx.requestValue.id);
      if (!Number.isFinite(selectId)) return false;
      const target = await ctx.getPlayer(['name', 'status', 'admin'], selectId);
      if (!target || Number(target.status) <= 0 || Number(target.admin) === -1 || Number(target.admin) === 9) return false;
      await ctx.kill(selectId);
      const name = String(target.name ?? '');
      const me = await ctx.getPlayerName();
      await ctx.setMessage(`player ${name} was killed by ${me}, the hunter`);
      await ctx.setPlayer({ status: -1 });
      return true;
    },
    async statusGameChange(ctx) {
      const status = await ctx.getPlayer('status');
      if (status !== null && status !== undefined && Number(status) === 0) return (await ctx.getText()).shoot;
    },
    clientFragment: `<script>
SMLTOWN.Action.night.statusGameChange = function (message) { SMLTOWN.Message.notify(message, false); SMLTOWN.Action.playerSelect = SMLTOWN.Action.night.select; };
SMLTOWN.Action.night.select = function (selectedId) { SMLTOWN.Server.request.nightSelect({ id: selectedId }); };
</script>`,
  },
  werewolf_classic_seer: {
    key: 'werewolf_classic_seer',
    initiative: 3,
    max: 1,
    text: {
      en: { name: 'seer', rules: 'choose someone to see if is a werewolf', isWerewolf: ' is a Werewolf', isntWerewolf: ' is not a Werewolf' },
      es: { name: 'adivino', rules: 'mira si un jugador es hombre-lobo', isWerewolf: ' es un Hombre-lobo', isntWerewolf: ' no es un Hombre-lobo' },
    },
    async nightSelect(ctx) {
      const selectId = Number(ctx.requestValue.id);
      if (!Number.isFinite(selectId) || selectId === ctx.getPlayId()) return false;
      const player = await ctx.getPlayer(['name', 'card', 'admin'], selectId);
      if (!player || Number(player.admin) === -1 || Number(player.admin) === 9) return false;
      const name = String(player?.name ?? '');
      const parts = String(player?.card ?? '').split('_');
      const cardName = parts[parts.length - 1] ?? '';
      const text = await ctx.getText();
      if (cardName.includes('werewolf')) {
        await ctx.addPlayerRulesJS(`SMLTOWN.temp['${selectId}']='werewolf'`);
        return name + (text.isWerewolf ?? '');
      }
      await ctx.addPlayerRulesJS(`SMLTOWN.temp['${selectId}']='villager'`);
      return name + (text.isntWerewolf ?? '');
    },
    clientFragment: `<script>
SMLTOWN.Action.night.wakeUp = function () {
    for (var id in SMLTOWN.players) {
        var player = SMLTOWN.players[id];
        if (!player.card && SMLTOWN.temp[id]) $("#" + id + " .smltown_votes").text(SMLTOWN.temp[id]);
    }
};
SMLTOWN.Action.night.select = function (selectedId) { SMLTOWN.Server.request.nightSelect({ id: selectedId }); };
</script>`,
  },
  werewolf_classic_werewolf: {
    key: 'werewolf_classic_werewolf',
    initiative: 1,
    min: 1,
    max: (playerCount: number) => Math.floor((playerCount - 1) / 3),
    text: {
      en: { name: 'werewolf', rules: 'select one victim at night', quote: 'ARF! ARF!', werewolf_wasKilled: ' was killed' },
      es: { name: 'hombre-lobo', rules: 'selecciona una víctima durante la noche', quote: 'me gustan los aldeanos.. pero porque yo soy uno!', werewolf_wasKilled: ' ha sido devorado' },
    },
    async nightSelect(ctx) {
      const selectId = Number(ctx.requestValue.id);
      if (!Number.isFinite(selectId) || selectId === ctx.getPlayId()) return false;
      const target = await ctx.getPlayer(['status', 'admin'], selectId);
      if (!target || Number(target.status) <= 0 || Number(target.admin) === -1 || Number(target.admin) === 9) return false;
      await ctx.setPlayer({ sel: selectId });
      const wolves = await ctx.getPlayersCard('werewolf', true);
      for (const w of wolves) {
        if (w.sel === null || w.sel === undefined) return false;
      }
      const deadId = votations(wolves);
      if (deadId === null) return false;
      await ctx.kill(deadId);
      const name = await ctx.getPlayerName(deadId);
      return `${name} _werewolf_wasKilled`;
    },
    async nightUnselect(ctx) {
      await ctx.setPlayer({ sel: null });
    },
    async statusGameChange(ctx) {
      const alive = (await ctx.getPlayers({ status: 1 })).length;
      const prot = (await ctx.getPlayers({ status: 2 })).length;
      const wolves = (await ctx.getPlayersCard('werewolf', true, false)).length;
      const other = alive + prot - wolves;
      if (wolves === 0 || other === 0) {
        await ctx.setPlayers(['status = -1'], ['status = 0']);
        if (wolves === 0) await ctx.setPlayers(['status = 0'], ["card NOT LIKE '%_werewolf'", 'status < 0']);
        else await ctx.setPlayers(['status = 0'], ["card LIKE '%_werewolf'", 'status < 0']);
        await ctx.endGame();
        return false;
      }
    },
    clientFragment: `<script>
SMLTOWN.Action.night.select = function (selectedId) { if (selectedId == SMLTOWN.user.id) return false; SMLTOWN.Server.request.nightSelect({ id: selectedId }); };
SMLTOWN.Action.night.unselect = function () { return false; };
</script>`,
  },
  werewolf_classic_witch: {
    key: 'werewolf_classic_witch',
    initiative: 4,
    max: 1,
    text: {
      en: { name: 'witch', rules: 'use a health and death potions once per game', quote: 'do you want to play?', wasKilled: 'was killed', wasSaved: 'was saved', goesSleep: 'Witch goes to sleep.' },
      es: { name: 'bruja', rules: '2 pociones..', wasKilled: 'ha sido envenenado', wasSaved: 'ha revivido', goesSleep: 'La bruja se va a dormir.' },
    },
    async nightSelect(ctx) {
      const saveId = ctx.requestValue.save !== null && ctx.requestValue.save !== undefined ? Number(ctx.requestValue.save) : null;
      const killId = ctx.requestValue.kill !== null && ctx.requestValue.kill !== undefined ? Number(ctx.requestValue.kill) : null;
      const myRules = String((await ctx.getPlayer('rulesJS')) ?? '');
      const usedSave = /SMLTOWN\.temp\.witchUsedSave\s*=\s*true/.test(myRules);
      const usedKill = /SMLTOWN\.temp\.witchUsedKill\s*=\s*true/.test(myRules);
      const text = await ctx.getText();
      let res = '';
      if (saveId !== null && Number.isFinite(saveId) && !usedSave) {
        const target = await ctx.getPlayer(['name', 'status'], saveId);
        if (target && Number(target.status) === 0) {
          await ctx.setPlayer({ status: 1 }, saveId);
          await ctx.addPlayerRulesJS('SMLTOWN.temp.witchUsedSave=true');
          res += `${target.name ?? ''} ${text.wasSaved ?? ''}.`;
        }
      }
      if (killId !== null && Number.isFinite(killId) && !usedKill) {
        const target = await ctx.getPlayer(['name', 'status', 'admin'], killId);
        if (target && Number(target.status) > 0 && Number(target.admin) !== -1 && Number(target.admin) !== 9) {
          await ctx.kill(killId);
          await ctx.addPlayerRulesJS('SMLTOWN.temp.witchUsedKill=true');
          res += `${target.name ?? ''} ${text.wasKilled ?? ''}.`;
        }
      }
      return res + (text.goesSleep ?? '');
    },
    async extra(ctx) {
      return ctx.getPlayers({ status: 0 }, 'id');
    },
    clientFragment: `<style>#smltown_witchButton{display:none}.smltown_dying{background:rgba(100,0,0,0.3)!important}#smltown_witchSave{color:green}</style>
<div id="smltown_witchButton"><span>End your turn?</span><div class="smltown_button">Accept</div></div>
<script>
SMLTOWN.temp.text = {
    en: { "healUsed": "heal potion already been used", "poisonUsed": "poison potion already been used", "noMore": "No more potions to use!" },
    es: { "healUsed": "la poción de curar ya se ha usado", "poisonUsed": "la poción de veneno ya se ha usado", "noMore": "No te quedan pociones para usar!" }
};
$("#smltown_witchButton .smltown_button").on("tap", function() {
    SMLTOWN.temp.endTurn($("#smltown_witchSave").closest(".smltown_player").attr("id"), $("#smltown_witchKill").closest(".smltown_player").attr("id"));
});
SMLTOWN.temp.endTurn = function(save, kill) {
    $(".smltown_dying").removeClass("smltown_dying");
    SMLTOWN.Server.request.nightSelect({ save: save ? save : null, kill: kill ? kill : null });
    $("#smltown_witchButton").hide(); $("#smltown_console > div").show();
};
SMLTOWN.Action.night.extra = function(dying) {
    $("#smltown_console > div").hide(); $("#smltown_console").append($("#smltown_witchButton")); $("#smltown_witchButton").show();
    for (var i = 0; i < dying.length; i++) { var id = dying[i].id; $("#" + id).addClass("smltown_dying"); $("#" + id + " .smltown_playerStatus").text("dying..."); }
    if (SMLTOWN.temp.witchUsedSave && SMLTOWN.temp.witchUsedKill) SMLTOWN.Message.notify(SMLTOWN.temp.text[SMLTOWN.lang]["noMore"], function() { SMLTOWN.temp.endTurn(); });
};
SMLTOWN.Action.night.select = function(selectedId) {
    var div = $("#" + selectedId), votes = div.find(".smltown_votes");
    if (div.hasClass("smltown_dying")) {
        if (!SMLTOWN.temp.witchUsedSave) { var c = votes.find("#smltown_witchSave").length; $("#smltown_witchSave").remove(); if (!c) votes.html("<span id='smltown_witchSave'>✔</span>"); }
        else SMLTOWN.Message.flash(SMLTOWN.temp.text[SMLTOWN.lang]["healUsed"]);
    } else {
        if (!SMLTOWN.temp.witchUsedKill) { var c = votes.find("#smltown_witchKill").length; $("#smltown_witchKill").remove(); if (!c) votes.html("<span id='smltown_witchKill'>✘</span>"); }
        else SMLTOWN.Message.flash(SMLTOWN.temp.text[SMLTOWN.lang]["poisonUsed"]);
    }
    return false;
};
</script>`,
  },
  werewolf_other_girl: {
    key: 'werewolf_other_girl',
    initiative: 2,
    max: 1,
    text: {
      en: { name: 'girl', rules: 'can be converted by werewolfs' },
      es: { name: 'niña', rules: 'si los hombres-lobo te atacan durante la noche, te convertirás en otro hombre-lobo en vez de morir' },
    },
    async nightBefore(ctx) {
      const status = await ctx.getPlayer('status');
      if (status !== null && status !== undefined && Number(status) === 0) {
        const cardName = 'werewolf_classic_werewolf';
        await ctx.setPlayer({ card: cardName, status: 1 });
        await ctx.setMessage('You have been attacked by the werewolfs, but you only have hurt. You become a werewolf!', ctx.getPlayId());
        await ctx.response(`SMLTOWN.user.card = '${cardName}'`);
      }
    },
    clientFragment: '',
  },
};
