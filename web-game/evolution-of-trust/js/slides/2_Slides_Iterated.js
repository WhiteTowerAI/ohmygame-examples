SLIDES.push({

	id: "iterated",

	onjump: function(self){

		Tournament.resetGlobalVariables();

		// Iterated Simulation
		self.add({id:"iterated", type:"Iterated", x:130, y:133});
		self.objects.iterated.dehighlightPayoff();

		// Labels
		self.add({
			id:"labelYou", type:"TextBox",
			x:211, y:201, width:50, height:50,
			align:"center", color:"#aaa", size:17,
			text_id:"label_you"
		});
		self.add({
			id:"labelThem", type:"TextBox",
			x:702, y:189, width:50, height:50,
			align:"center", color:"#aaa", size:17,
			text_id:"label_them"
		});

	},

	onstart: function(self){

		var o = self.objects;

		// Generate a fresh randomized 5-NPC gauntlet with distinct personalities!
		var run = TrustPlus.generateRun();
		o.iterated.enablePersonalityMode(run.rounds[0].id);

		o.iterated.introMachine(); // RING RING RING!

		// Words on top & bottom
		self.add({
			id:"topWords", type:"TextBox", text_id:"iterated_intro_top",
			x:130, y:10, width:700, height:100, align:"center"
		});
		self.add({
			id:"btmWords", type:"TextBox", text_id:"iterated_intro_btm",
			x:130, y:410, width:700, height:100, align:"center"
		});

		// Buttons
		self.add({
			id:"buttonCheat", type:"Button", x:275, y:456, uppercase:true,
			text_id:"label_cheat",
			onclick:function(){
				_.answer = "CHEAT";
				publish("slideshow/next");
			}
		});
		self.add({
			id:"buttonCooperate", type:"Button", x:495, y:456, uppercase:true,
			text_id:"label_cooperate",
			onclick:function(){
				_.answer = "COOPERATE";
				publish("slideshow/next");
			}
		});

		// Hide & fade
		_hide(o.topWords); _fadeIn(o.topWords, 150+10);
		_hide(o.btmWords); _fadeIn(o.btmWords, 150+600);
		_hide(o.buttonCheat); _fadeIn(o.buttonCheat, 150+1200);
		_hide(o.buttonCooperate); _fadeIn(o.buttonCooperate, 150+1200);

	},
	onend: function(self){
		self.remove("topWords");
		self.remove("btmWords");
		self.remove("labelYou");
		self.remove("labelThem");
	}

});

SLIDES.push({

	onstart: function(self){

		var o = self.objects;
		var zh = function(){ return (document.documentElement.getAttribute("data-lang") || "zh") === "zh"; };

		var run = TrustPlus.ensureRun();
		var ROUNDS = run.rounds;
		var ROUND_INDEX = 0;
		var ROUND_NUM = 0;

		if(!o.iterated.usePersonalityMode){
			o.iterated.enablePersonalityMode(ROUNDS[0].id);
		}

		// Top Hand-Drawn Status Strip: Reputation + Stacked World Events + Shuffle Button
		var statusDom = document.createElement("div");
		statusDom.className = "sp-status-strip";
		$("#slideshow").appendChild(statusDom);
		self._spStatusDom = statusDom;

		function spawnBonusToast(msg){
			if(!msg) return;
			var toast = document.createElement("div");
			toast.className = "sp-bonus-toast";
			toast.textContent = msg;
			$("#slideshow").appendChild(toast);
			setTimeout(function(){ if(toast.parentNode) toast.parentNode.removeChild(toast); }, 1550);
		}

		function renderStatusStrip(){
			var rep = run.reputation;
			var repClass = rep >= 2 ? "rep-good" : (rep <= -2 ? "rep-bad" : "");
			var repSign = rep > 0 ? ("+" + rep) : ("" + rep);
			var repTitle = TrustPlus.getRepTitle(rep);

			var evHtml = "";
			if(run.activeEvents.length === 0){
				evHtml = '<span class="sp-event-note">' +
					(zh() ? "📜 第1场：标准收益 · 行为将累积声望与后续风向" : "📜 Match 1: Base rules · Actions shape reputation & events") +
				'</span>';
			}else{
				evHtml = run.activeEvents.map(function(ev){
					return '<span class="sp-event-note">' + (zh() ? ev.titleZh : ev.titleEn) + '</span>';
				}).join("");
			}

			statusDom.innerHTML =
				'<div class="sp-rep-badge ' + repClass + '">' +
					(zh() ? "信用声望：" : "Reputation: ") +
					'<b>' + repSign + ' (' + repTitle + ')</b>' +
				'</div>' +
				'<div class="sp-events-row">' + evHtml + '</div>' +
				'<button type="button" class="sp-reroll-btn" id="sp-btn-shuffle" title="重新随机抽取5位不同性格对手与新事件">' +
					(zh() ? "↻ 重新洗牌对手" : "↻ Shuffle Rivals") +
				'</button>';

			var shufBtn = document.getElementById("sp-btn-shuffle");
			if(shufBtn){
				shufBtn.onclick = function(){
					run = TrustPlus.generateRun();
					ROUNDS = run.rounds;
					ROUND_INDEX = 0;
					ROUND_NUM = 0;
					_.yourTotalScore = 0;
					self.objects.scoreboard.reset();
					publish("iterated/newOpponent", [ROUNDS[0].id]);
					_showInfo();
					renderStatusStrip();
					publish("buttonCheat/activate");
					publish("buttonCooperate/activate");
					spawnBonusToast(zh() ? "🎲 已重新随机抽取 5 位神秘性格对手！" : "🎲 Shuffled 5 new mystery personalities!");
				};
			}
		}

		renderStatusStrip();

		// PUBLISH FIRST MOVE FROM INTRO CHOICE
		if(_.answer=="COOPERATE"){
			publish("iterated/cooperate");
		}else{
			publish("iterated/cheat");
		}

		// CHANGE THE BUTTONS
		setTimeout(function(){
			o.buttonCheat.config.onclick = null;
			o.buttonCheat.config.message = "iterated/cheat";
			o.buttonCooperate.config.onclick = null;
			o.buttonCooperate.config.message = "iterated/cooperate";

			publish("buttonCheat/deactivate");
			publish("buttonCooperate/deactivate");
		},1);

		// Move machine slightly down to fit top status strip cleanly within 960x540 stage
		o.iterated.dom.style.top = "194px";

		// Scoreboard!
		self.add({id:"scoreboard", type:"IteratedScoreboard", x:378, y:92});

		// Extra info up top
		_.yourTotalScore = 0;
		self.add({
			id:"info", type:"TextBox",
			x:310, y:48, width:340, height:46, align:"center", size:15
		});
		var _showInfo = function(){
			var infoWords = Words.get("iterated_info_1");
			infoWords += " · " + (zh() ? ("第" + (ROUND_NUM+1) + "/4~7轮") : ("Turn " + (ROUND_NUM+1) + "/4~7"));
			infoWords += "<br>";
			infoWords += Words.get("iterated_info_2") + _.yourTotalScore;
			infoWords = infoWords.replace(/\[X\]/g, (ROUND_INDEX+1)+"");
			infoWords = infoWords.replace(/\[Y\]/g, (ROUNDS.length)+"");
			self.objects.info.setText(infoWords);
		};

		var _hidden = true;
		_hide(o.scoreboard);
		_hide(o.info);

		listen(self, "iterated/round/start", function(){
			publish("buttonCheat/deactivate");
			publish("buttonCooperate/deactivate");
		});

		listen(self, "iterated/round/end", function(payoffA, payoffB, turnOutcome){

			if(_hidden){
				_hidden = false;
				_fadeIn(o.scoreboard,10);
				_fadeIn(o.info,10);
			}

			self.objects.scoreboard.addScore(payoffA, payoffB);
			_.yourTotalScore += payoffA;

			if(turnOutcome && turnOutcome.jackpot){
				spawnBonusToast(zh() ? "🎰 疯帽子双倍彩池暴击！" : "🎰 Chaos 2x Jackpot!");
			}else if(turnOutcome && turnOutcome.bonusLabel){
				spawnBonusToast("✦ " + turnOutcome.bonusLabel);
			}

			ROUND_NUM++;
			renderStatusStrip();

			if(ROUND_NUM >= ROUNDS[ROUND_INDEX].num){

				// End-of-match loyalty / betrayal check!
				if(o.iterated.personalityAgent && o.iterated.personalityAgent.finishMatch){
					var endRes = o.iterated.personalityAgent.finishMatch();
					if(endRes.bonusCoins){
						_.yourTotalScore += endRes.bonusCoins;
					}
					if(endRes.note){
						spawnBonusToast(endRes.note);
					}
				}

				ROUND_NUM = 0;
				ROUND_INDEX++;
				_showInfo();

				if(ROUND_INDEX >= ROUNDS.length){
					setTimeout(function(){
						publish("slideshow/scratch");
					}, 550);
				}else{
					// Stack a new cumulative social event for the upcoming match!
					var addedEv = TrustPlus.advanceMatchEvent(ROUND_INDEX);

					Scratcher.smallScratch(700, 260, 150, 162,
					function(){
						publish("iterated/newOpponent", [ROUNDS[ROUND_INDEX].id]);
						self.objects.scoreboard.reset();
						_showInfo();
						renderStatusStrip();
						if(addedEv){
							spawnBonusToast((zh() ? "📌 新社会风向叠加：" : "📌 New World Event: ") + (zh() ? addedEv.titleZh : addedEv.titleEn));
						}
					},function(){
						publish("buttonCheat/activate");
						publish("buttonCooperate/activate");
					});
				}

			}else{
				_showInfo();
				publish("buttonCheat/activate");
				publish("buttonCooperate/activate");
			}

		});

		_showInfo();

	},

	onend: function(self){
		if(self._spStatusDom && self._spStatusDom.parentNode){
			self._spStatusDom.parentNode.removeChild(self._spStatusDom);
			self._spStatusDom = null;
		}
		unlisten(self);
		self.clear();
	}

});

// Show your SCORE & the actual 5 randomized personalities you faced!
SLIDES.push({

	onstart: function(self){

		var zh = (document.documentElement.getAttribute("data-lang") || "zh") === "zh";
		var run = TrustPlus.ensureRun();
		var facedIds = run.rounds.map(function(r){ return r.id; });

		var scoreTextID;
		var score = _.yourTotalScore;
		if(score>=49) scoreTextID="5";
		else if(score>=34) scoreTextID="4";
		else if(score>=22) scoreTextID="3";
		else if(score>=8) scoreTextID="2";
		else if(score==7) scoreTextID="1";
		else scoreTextID="x";
		scoreTextID = "iterated_score_"+scoreTextID;

		// Score text part 1
		self.add({
			id:"score1", type:"TextBox",
			x:24, y:24, width:243, height:26,
			text_id:"iterated_score_start"
		});

		// Score
		self.add({
			id:"score2", type:"TextBox",
			x:104, y:38, width:161, height:132, align:"right", size:112,
			text: _.yourTotalScore+""
		});

		var repSummary = zh
			? ("（最终声望 <b>" + (run.reputation > 0 ? "+" + run.reputation : run.reputation) + " · " + TrustPlus.getRepTitle(run.reputation) + "</b>，性格与风向事件累计加成 <b>+" + run.bonusCoinsTotal + "</b> 币）")
			: ("(Final Reputation: <b>" + TrustPlus.getRepTitle(run.reputation) + "</b>, Personality & Event Bonus: <b>+" + run.bonusCoinsTotal + "</b>)");

		// Score text part 2
		self.add({
			id:"score3", type:"TextBox",
			x:290, y:44, width:639, height:140,
			text: Words.get(scoreTextID) + " " + repSummary + "<br><br>" +
				(zh ? "<b>揭晓你本局随机遭遇的 5 位对手真身：</b>" : Words.get("who_were"))
		});

		// Render the exact 5 randomized characters faced in this run!
		var slots = [
			{ x: 32,  y: 198, width: 300 },
			{ x: 344, y: 198, width: 300 },
			{ x: 656, y: 198, width: 285 },
			{ x: 75,  y: 326, width: 410 },
			{ x: 505, y: 326, width: 420 }
		];
		facedIds.forEach(function(cid, idx){
			var s = slots[idx];
			self.add({
				id: "char_faced_" + idx,
				type: "CharacterTextBox",
				x: s.x, y: s.y, width: s.width, height: 114,
				character: cid
			});
		});

		// Replay Randomized Gauntlet Button + Next Chapter Button!
		self.add({
			id:"replay_random_btn", type:"Button", x:68, y:471,
			text: zh ? "↻ 随机新对手再战" : "↻ New Random Run",
			onclick: function(){
				_.answer = "COOPERATE";
				publish("slideshow/goto", ["iterated"]);
			}
		});

		self.add({
			id:"next", type:"TextBox",
			x:284, y:478, width:260, height:37, align:"center",
			text_id: "characters_teaser"
		});

		self.add({
			id:"next_button", type:"Button", x:558, y:471, size:"long",
			text_id:"characters_button",
			message:"slideshow/scratch"
		});

	},
	onend: function(self){
		self.clear();
	}

});
