/**
 * TrustPlus — Dynamic Single-Player Campaign Engine for The Evolution of Trust
 * Adds:
 * 1. Shuffled 5-NPC gauntlet drawn from all 8 archetypes + variable mystery turn counts (4~7).
 * 2. Deep per-NPC personalities, passive bonuses/penalties, emotional memory & bilingual speech bubbles.
 * 3. Cumulative Trust Reputation (-10..+10) + stacking random World Event sticky notes across matches.
 */
(function(){

	var ALL_ARCHETYPES = ["tft", "all_d", "all_c", "grudge", "prober", "tf2t", "pavlov", "random"];

	function isZh(){
		return (document.documentElement.getAttribute("data-lang") || "zh") === "zh";
	}

	function t(zhStr, enStr){
		return isZh() ? zhStr : enStr;
	}

	var PERSONAS = {
		tft: {
			nameZh: "复读机 · 阿蓝", nameEn: "Copycat",
			clueZh: "镜像守信 · 连携满3轮赏默契币", clueEn: "Fair Mirror · +1 harmony coin on 3x coop",
			greet: function(rep){
				if(rep <= -4) return t("听说你刚坑了不少人？第一把先防着你！", "Heard bad rumors about you... guarding first!");
				if(rep >= 4) return t("久仰守信大名！咱们一起双赢吧~", "Heard you're trustworthy! Let's win together~");
				return t("你好呀！你怎么待我，我就怎么待你~", "Hi! Treat me fair, and I'll mirror you right back~");
			}
		},
		all_d: {
			nameZh: "老油条 · 铁黑", nameEn: "Always Cheat",
			clueZh: "欺软怕硬 · 被连锤2次会认怂服软", clueEn: "Bully · Chickens out if punished twice!",
			greet: function(rep){
				if(rep >= 5) return t("哟，大善人来了？不宰白不宰嘿嘿…", "Ooh, a saint! Easy coins for me hehe...");
				return t("弱肉强食！想从我这儿拿硬币？做梦！", "Survival of the slickest! Guard your pockets!");
			}
		},
		all_c: {
			nameZh: "小粉红 · 甜心", nameEn: "Always Cooperate",
			clueZh: "天真热心 · 全程不负她可得跨场祝福", clueEn: "Pure Heart · Protect her for a run-wide blessing!",
			greet: function(){
				return t("嗨！只要我们一直投币，大家都能赚满盆呀 ♥", "Yay! Let's cooperate every round and be best friends ♥");
			}
		},
		grudge: {
			nameZh: "黑帮老铁 · 金疤", nameEn: "Grudger",
			clueZh: "恩怨分明 · 零背叛结清赏+3义气红包", clueEn: "Code of Honor · +3 loyalty bonus if never betrayed!",
			greet: function(rep){
				if(rep <= -4) return t("道上都在传你手脚不干净，最好别对我耍花样。", "Word on the street says you're shady. Watch yourself.");
				return t("兄弟讲义气：只要你不阴我，有钱大家赚！", "Simple code, pal: never cross me, and we both eat well.");
			}
		},
		prober: {
			nameZh: "大侦探 · 福尔摩斯", nameEn: "Detective",
			clueZh: "试探算计 · 高声望可令其放弃试探", clueEn: "Calculator · Respects high reputation, exploits pushovers",
			greet: function(rep){
				if(rep >= 4) return t("你的口碑无可挑剔，省去试探，直接合作吧。", "Your reputation precedes you. Skipping my test—let's cooperate.");
				return t("先观察一下你的成色…看看你是绵羊还是刺猬。", "Let's run a little diagnostic on your spine, Watson...");
			}
		},
		tf2t: {
			nameZh: "宽容猫 · 浅蓝", nameEn: "Copykitten",
			clueZh: "温柔包容 · 原谅单次失误，迷途知返有奖", clueEn: "Forgiving · Pardons 1 slip-up, rewards reconciliation",
			greet: function(){
				return t("喵~ 就算不小心手滑一次，我也不会立刻翻脸哒！", "Meow~ Everyone slips up once, I won't snap right away!");
			}
		},
		pavlov: {
			nameZh: "一根筋 · 阿绿", nameEn: "Simpleton",
			clueZh: "顺风浪逆风改 · 连赢3轮发狂热奖", clueEn: "Win-Stay Lose-Shift · +1 streak coin on 3x win",
			greet: function(){
				return t("我的脑回路很简单：赚了就不换招，亏了就换招！", "Simple brain: if it works I repeat it, if I get burned I switch!");
			}
		},
		random: {
			nameZh: "疯帽子 · 乱来猴", nameEn: "Random",
			clueZh: "混沌骰子 · 30%概率触发双倍彩池局", clueEn: "Chaos Dice · 30% chance for 2x Jackpot rounds!",
			greet: function(){
				return t("披萨忍者香蕉船！每一把我都抛硬币决定哈哈哈！", "Ninja taco roulette! Every turn is a coin flip hahaha!");
			}
		}
	};

	// Cumulative World Events Pool (stacked across opponents!)
	var WORLD_EVENTS = [
		{
			id: "boom",
			titleZh: "📈 商业繁荣 (双赢各+1币)",
			titleEn: "📈 Economic Boom (+1 on Co-op)",
			applyPayoffs: function(p){ p.R += 1; }
		},
		{
			id: "noise",
			titleZh: "🌧️ 机器生锈 (12%手滑反转)",
			titleEn: "🌧️ Rusty Machine (12% slip chance)",
			noise: 0.12
		},
		{
			id: "notary",
			titleZh: "⚖️ 契约公证 (互骗各罚-1币)",
			titleEn: "⚖️ Strict Notary (Both Cheat = -1)",
			applyPayoffs: function(p){ p.P -= 1; }
		},
		{
			id: "bubble",
			titleZh: "🔥 投机狂潮 (背刺+1币/声望双倍扣)",
			titleEn: "🔥 Speculation (+1 Cheat / 2x Rep loss)",
			applyPayoffs: function(p){ p.T += 1; },
			doubleRepLoss: true
		},
		{
			id: "dividend",
			titleZh: "🕊️ 熟人社会 (正声望双赢+1分红)",
			titleEn: "🕊️ Good Word (+1 Co-op if Rep > 0)",
			repDividend: true
		},
		{
			id: "shield",
			titleZh: "🛡️ 防诈互助 (被骗补贴+1币)",
			titleEn: "🛡️ Trust Shield (+1 Sucker relief)",
			applyPayoffs: function(p){ p.S += 1; }
		}
	];

	function shuffle(arr){
		var a = arr.slice();
		for(var i = a.length - 1; i > 0; i--){
			var j = Math.floor(Math.random() * (i + 1));
			var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
		}
		return a;
	}

	var TrustPlus = {};
	window.TrustPlus = TrustPlus;
	TrustPlus.PERSONAS = PERSONAS;
	TrustPlus.ALL_ARCHETYPES = ALL_ARCHETYPES;

	TrustPlus.state = null;

	TrustPlus.generateRun = function(){
		var pool = shuffle(ALL_ARCHETYPES);
		var picked = pool.slice(0, 5);
		// Ensure it's not identical to vanilla fixed order
		if(picked.join(",") === "tft,all_d,all_c,grudge,prober"){
			var tmp = picked[0]; picked[0] = picked[2]; picked[2] = tmp;
		}
		var rounds = picked.map(function(id){
			return {
				id: id,
				num: 4 + Math.floor(Math.random() * 4) // 4 to 7 rounds!
			};
		});

		var shuffledEvents = shuffle(WORLD_EVENTS);

		TrustPlus.state = {
			rounds: rounds,
			eventDeck: shuffledEvents,
			activeEvents: [],
			reputation: 0,
			angelBlessing: false,
			bonusCoinsTotal: 0,
			history: []
		};
		return TrustPlus.state;
	};

	TrustPlus.ensureRun = function(){
		if(!TrustPlus.state) return TrustPlus.generateRun();
		return TrustPlus.state;
	};

	// Roll/accumulate a new world event from Match 2 onwards (stack up to 3 active events!)
	TrustPlus.advanceMatchEvent = function(matchIndex){
		var st = TrustPlus.ensureRun();
		if(matchIndex === 0){
			st.activeEvents = [];
			return null;
		}
		var nextEv = st.eventDeck[(matchIndex - 1) % st.eventDeck.length];
		if(nextEv && !st.activeEvents.some(function(e){ return e.id === nextEv.id; })){
			st.activeEvents.push(nextEv);
			if(st.activeEvents.length > 3) st.activeEvents.shift();
		}
		return nextEv;
	};

	TrustPlus.getEffectivePayoffs = function(){
		var base = JSON.parse(JSON.stringify(PD.PAYOFFS_DEFAULT));
		var st = TrustPlus.state;
		if(st && st.activeEvents){
			st.activeEvents.forEach(function(ev){
				if(ev.applyPayoffs) ev.applyPayoffs(base);
			});
		}
		return base;
	};

	TrustPlus.getNoiseRate = function(){
		var st = TrustPlus.state;
		if(!st || !st.activeEvents) return 0;
		var n = 0;
		st.activeEvents.forEach(function(ev){
			if(ev.noise) n = Math.max(n, ev.noise);
		});
		return n;
	};

	TrustPlus.getRepTitle = function(rep){
		if(rep >= 6) return t("圣洁楷模", "Paragon");
		if(rep >= 2) return t("守信君子", "Trusted");
		if(rep > -2) return t("初入江湖", "Neutral");
		if(rep > -6) return t("精明老狐", "Sly Fox");
		return t("恶名昭彰", "Notorious");
	};

	/**
	 * Rich Personality Agent wrapping decision logic, dynamic reactions & trait passives!
	 */
	TrustPlus.createPersonalityAgent = function(id){
		var st = TrustPlus.ensureRun();
		var rep = st.reputation;
		var turn = 0;
		var mutualCoopStreak = 0;
		var playerCheatStreak = 0;
		var playerCheatsTotal = 0;
		var everBetrayed = false;
		var forgaveOnce = false;
		var proberMoves = [PD.COOPERATE, PD.CHEAT, PD.COOPERATE, PD.COOPERATE];
		var proberSkipTest = (id === "prober" && rep >= 4);
		var proberRetaliated = false;
		var lastPlayerMove = PD.COOPERATE;
		var pavlovMove = PD.COOPERATE;

		var agent = {
			id: id,
			persona: PERSONAS[id],
			lastSpeech: PERSONAS[id].greet(rep),
			lastJackpot: false,

			play: function(){
				agent.lastJackpot = false;
				var move = PD.COOPERATE;

				if(id === "tft"){
					if(turn === 0){
						// Notorious reputation makes Copycat cautious!
						if(rep <= -4 && Math.random() < 0.6) move = PD.CHEAT;
						else move = PD.COOPERATE;
					}else{
						move = lastPlayerMove;
					}
				}
				else if(id === "all_d"){
					// Bully trait: if player punished him 2 turns in a row, 45% chance he cowers and cooperates!
					if(playerCheatStreak >= 2 && Math.random() < 0.48){
						move = PD.COOPERATE;
					}else{
						move = PD.CHEAT;
					}
				}
				else if(id === "all_c"){
					move = PD.COOPERATE;
				}
				else if(id === "grudge"){
					if(turn === 0 && rep <= -5 && Math.random() < 0.45){
						everBetrayed = true;
					}
					move = everBetrayed ? PD.CHEAT : PD.COOPERATE;
				}
				else if(id === "prober"){
					if(proberSkipTest){
						move = (turn === 0) ? PD.COOPERATE : lastPlayerMove;
					}else if(turn < 4){
						move = proberMoves[turn];
					}else{
						move = proberRetaliated ? lastPlayerMove : PD.CHEAT;
					}
				}
				else if(id === "tf2t"){
					move = (playerCheatStreak >= 2) ? PD.CHEAT : PD.COOPERATE;
				}
				else if(id === "pavlov"){
					move = (turn === 0) ? PD.COOPERATE : pavlovMove;
				}
				else if(id === "random"){
					move = (Math.random() < 0.5) ? PD.COOPERATE : PD.CHEAT;
					if(Math.random() < 0.32) agent.lastJackpot = true;
				}

				return move;
			},

			/**
			 * Evaluates round outcome, updates reputation & returns { speech, bonusCoins, bonusLabel }
			 */
			resolveTurn: function(ownMove, playerMove, playerSlipped, npcSlipped){
				turn++;
				var bonusCoins = 0;
				var bonusLabels = [];

				// Update Reputation
				var doubleLoss = st.activeEvents.some(function(e){ return e.doubleRepLoss; });
				if(playerMove === PD.COOPERATE && !playerSlipped){
					st.reputation = Math.min(10, st.reputation + 1);
				}else if(playerMove === PD.CHEAT && !playerSlipped){
					var drop = (ownMove === PD.COOPERATE) ? (doubleLoss ? 3 : 2) : 1;
					st.reputation = Math.max(-10, st.reputation - drop);
				}

				if(playerMove === PD.CHEAT){
					playerCheatStreak++;
					playerCheatsTotal++;
					mutualCoopStreak = 0;
				}else{
					if(ownMove === PD.COOPERATE) mutualCoopStreak++;
					else mutualCoopStreak = 0;
				}

				// Active event: Reputation Dividend
				if(ownMove === PD.COOPERATE && playerMove === PD.COOPERATE && st.reputation > 0){
					if(st.activeEvents.some(function(e){ return e.repDividend; })){
						bonusCoins += 1;
						bonusLabels.push(t("口碑分红 +1", "Rep Dividend +1"));
					}
				}

				// Angel Blessing from protecting Pinky earlier in the run!
				if(turn === 1 && st.angelBlessing){
					bonusCoins += 1;
					bonusLabels.push(t("小粉红祝福 +1", "Angel Blessing +1"));
				}

				// Per-archetype personality reactions & trait passives
				var speech = "";
				if(playerSlipped){
					speech = t("咦？你刚才是不是手滑按错啦？！", "Wait—did your hand just slip on the lever?!");
				}else if(npcSlipped){
					speech = t("哎呀糟糕！机器卡壳害我投错了！", "Whoops! The rusty machine jammed my coin!");
				}

				if(id === "tft"){
					if(mutualCoopStreak >= 3){
						bonusCoins += 1;
						bonusLabels.push(t("默契升温 +1", "Harmony +1"));
						speech = speech || t("默契满分！多送你1枚默契奖章~", "3x Harmony streak! Have +1 bonus coin~");
					}else if(playerMove === PD.CHEAT){
						speech = speech || t("你藏币？那下一轮我也以牙还牙咯！", "Cheating me? Expect the exact same next turn!");
					}else if(ownMove === PD.CHEAT && playerMove === PD.COOPERATE){
						speech = speech || t("看你主动示好，那下把我也恢复合作！", "You offered peace—I'll cooperate again next turn!");
					}else{
						speech = speech || t("公平互利，舒服！", "Fair and square, love it!");
					}
				}
				else if(id === "all_d"){
					if(ownMove === PD.COOPERATE && playerMove === PD.COOPERATE){
						speech = speech || t("咳咳…算你狠，偶尔合作一把也不是不行。", "Ahem... truce for one round, tough guy.");
					}else if(ownMove === PD.COOPERATE && playerMove === PD.CHEAT){
						speech = speech || t("好哇！我刚服软你就反咬一口？！", "What?! The one time I play nice, you rob me?!");
					}else if(playerCheatStreak >= 2){
						speech = speech || t("嘶…遇到硬茬了，一毛钱没捞着…", "Oof... you fight dirty too. Maybe we should talk...");
					}else{
						speech = speech || t("哈哈哈兵不血刃，谢谢老板的硬币！", "Hahaha free coins! Pleasure doing business!");
					}
				}
				else if(id === "all_c"){
					if(playerMove === PD.COOPERATE){
						speech = speech || t("太棒啦！我就知道你是个温柔的好人 ♥", "Yay! I knew we could trust each other ♥");
					}else if(playerCheatsTotal === 1){
						speech = speech || t("唔…没关系，你一定不是故意的对吧？", "Oh... it's okay, I'm sure it was an accident!");
					}else{
						speech = speech || t("呜呜…为什么每次都要骗我的硬币…", "Sniff... why do you keep taking my coins...");
					}
				}
				else if(id === "grudge"){
					if(playerMove === PD.CHEAT && !everBetrayed){
						everBetrayed = true;
						speech = speech || t("敢背后捅刀？！从现在起你休想再拿一分钱！", "You crossed me?! Dead to me forever!");
					}else if(everBetrayed){
						speech = speech || t("江湖规矩，背叛者永不原谅。", "Once a traitor, always a traitor. No mercy.");
					}else{
						speech = speech || t("够痛快！跟讲信用的人打交道就是爽！", "Solid! Respect earns respect.");
					}
				}
				else if(id === "prober"){
					if(turn <= 4 && !proberSkipTest){
						if(playerMove === PD.CHEAT) proberRetaliated = true;
						if(turn === 2){
							speech = speech || t("（暗中记笔记：故意诈你一手，看你敢不敢还击…）", "(Testing your reflexes with a calculated jab...)");
						}else if(turn === 4){
							speech = speech || (proberRetaliated
								? t("有骨气！鉴定完毕，接下来按复读机规矩平等合作。", "Sharp spine! Test passed—playing fair Copycat now.")
								: t("一次都不敢还手？鉴定为软柿子，准备挨宰吧！", "Zero retaliation? Pushover detected. Switching to exploit mode!"));
						}else{
							speech = speech || t("冷静观察中，华生…", "Observing data points, elementary...");
						}
					}else{
						speech = speech || (proberRetaliated || proberSkipTest
							? t("理性的合作才是最优解。", "Rational reciprocity benefits us both.")
							: t("兵不厌诈，这都是博弈论的学费。", "Consider this tuition in game theory."));
					}
				}
				else if(id === "tf2t"){
					if(playerMove === PD.CHEAT && playerCheatStreak === 1){
						forgaveOnce = true;
						speech = speech || t("没事没事，第一次我原谅你喵~ 别再骗我啦！", "It's okay, I forgive one slip-up meow~ Don't do it twice!");
					}else if(playerCheatStreak >= 2){
						speech = speech || t("连续骗我两次！猫猫也是会亮爪子的！", "Twice in a row?! Claws out now!");
					}else if(forgaveOnce && playerMove === PD.COOPERATE){
						forgaveOnce = false;
						bonusCoins += 1;
						bonusLabels.push(t("浪子回头 +1", "Reconcile +1"));
						speech = speech || t("知错能改最棒啦！送你1枚和解小鱼干~", "You came back to peace! Here's +1 forgiveness coin~");
					}else{
						speech = speech || t("呼噜呼噜~ 和平共处最开心啦！", "Purrrr~ Peaceful coins are the sweetest!");
					}
				}
				else if(id === "pavlov"){
					pavlovMove = ownMove;
					if(playerMove === PD.CHEAT){
						pavlovMove = (pavlovMove === PD.COOPERATE) ? PD.CHEAT : PD.COOPERATE;
						speech = speech || t("哎哟亏了！脑子一转：下把立刻换招！", "Ouch, burned! Flipping my switch next turn!");
					}else if(mutualCoopStreak >= 3){
						bonusCoins += 1;
						bonusLabels.push(t("顺风狂热 +1", "Win-Streak +1"));
						speech = speech || t("连赢三把太爽啦！额外奖励+1币！", "3x Win-Stay jackpot! +1 streak coin!");
					}else{
						speech = speech || t("没吃亏！那下把继续保持同一招！", "Worked great! Pressing the exact same button next!");
					}
				}
				else if(id === "random"){
					if(agent.lastJackpot){
						speech = t("叮叮叮！混沌彩池触发，我刚才瞎按出了暴击！", "DING DING! Chaos Jackpot round triggered!");
					}else{
						speech = speech || (ownMove === PD.COOPERATE
							? t("硬币正面朝上！赏你一颗合作糖果~", "Heads! Have a cooperation banana~")
							: t("硬币反面朝上！嘿嘿这把不投币咯~", "Tails! Yoink, keeping my coin~"));
					}
				}

				if(playerMove === PD.COOPERATE){
					playerCheatStreak = 0;
				}
				lastPlayerMove = playerMove;
				agent.lastSpeech = speech;
				st.bonusCoinsTotal += bonusCoins;

				return {
					speech: speech,
					bonusCoins: bonusCoins,
					bonusLabel: bonusLabels.join(" · "),
					jackpot: agent.lastJackpot
				};
			},

			/**
			 * End-of-match loyalty / betrayal settlements!
			 */
			finishMatch: function(){
				var endBonus = 0;
				var endNote = "";
				if(id === "all_c"){
					if(playerCheatsTotal === 0){
						st.angelBlessing = true;
						st.reputation = Math.min(10, st.reputation + 2);
						endBonus += 2;
						endNote = t("♥ 守护小粉红：获赠 +2 币 &【天使祝福】（后续每场开局+1币）", "♥ Protected Pinky: +2 coins & Angel Blessing (+1 start coin/match)");
					}else if(playerCheatsTotal >= 2){
						st.reputation = Math.max(-10, st.reputation - 2);
						endNote = t("💔 辜负真心：声望额外 -2，后续对手将提高警惕！", "💔 Broke Pinky's heart: Rep -2, future rivals on alert!");
					}
				}else if(id === "grudge" && !everBetrayed && turn >= 3){
					endBonus += 3;
					endNote = t("🥂 黑帮重义：全程零背叛，老铁打赏 +3 义气红包！", "🥂 Grudger's Respect: Zero betrayal, +3 loyalty bonus!");
				}
				st.bonusCoinsTotal += endBonus;
				return { bonusCoins: endBonus, note: endNote };
			}
		};

		return agent;
	};

})();
