var slideshow, slideSelect;

function fitTrustStage(){
	var mainEl = document.getElementById("main");
	var containerEl = document.getElementById("slideshow_container");
	if(!mainEl || !containerEl) return;
	var availW = mainEl.clientWidth || window.innerWidth;
	var availH = mainEl.clientHeight || Math.max(240, window.innerHeight - 102);
	if(availW <= 0 || availH <= 0) return;
	// Keep comfortable breathing room around the 960x540 logical stage at any viewport size
	var scale = Math.min((availW - 20) / 960, (availH - 12) / 540, 1.35);
	scale = Math.max(0.3, scale);
	window.__trustScale = scale;
	containerEl.style.transform = "scale(" + scale.toFixed(4) + ")";
	if(window.publish){
		publish("viewport/resize", [scale, availW, availH]);
	}
}

window.onload = function(){

	// Local language selection (default to Simplified Chinese for zh locales, no external redirects)
	var params = new URLSearchParams(window.location.search);
	var savedLang = null;
	try { savedLang = localStorage.getItem("trust_lang"); } catch (e) {}
	var lang = params.get("lang") || savedLang || ((navigator.language || "").toLowerCase().indexOf("zh") === 0 ? "zh" : "en");
	if (lang !== "zh" && lang !== "en") lang = "zh";
	document.documentElement.setAttribute("data-lang", lang);
	document.documentElement.setAttribute("lang", lang === "zh" ? "zh-CN" : "en");
	var wordsFile = (lang === "zh") ? "words.zh.html" : "words.html";

	var zhBtn = $("#lang-zh");
	var enBtn = $("#lang-en");
	function bindLang(btn, targetLang){
		if (!btn) return;
		if (targetLang === lang) {
			btn.style.fontWeight = "bold";
			btn.style.textDecoration = "underline";
		}
		btn.onclick = function(e){
			e.preventDefault();
			if (targetLang === lang) return;
			try { localStorage.setItem("trust_lang", targetLang); } catch (err) {}
			var next = new URLSearchParams(window.location.search);
			next.set("lang", targetLang);
			window.location.search = next.toString();
		};
	}
	bindLang(zhBtn, "zh");
	bindLang(enBtn, "en");

	// PRELOADER
	Q.all([
		Loader.loadAssets(Loader.manifestPreload),
		Words.convert(wordsFile)
	]).then(function(){

		if (Words.get("meta_title")) document.title = Words.get("meta_title");
		if ($("#sound_on") && Words.get("meta_on")) $("#sound_on").innerHTML = Words.get("meta_on");
		if ($("#sound_off") && Words.get("meta_off")) $("#sound_off").innerHTML = Words.get("meta_off");

		// CHANGE DOM
		document.body.removeChild($("#preloader"));
		$("#main").style.display = "block";
		$("#footer").style.display = "block";

		// Fit 960x540 stage to viewport BEFORE creating initial Splash/Slideshow!
		fitTrustStage();
		window.addEventListener("resize", fitTrustStage);
		if (typeof ResizeObserver !== "undefined") {
			var ro = new ResizeObserver(function(){ fitTrustStage(); });
			ro.observe($("#main"));
		}

		// Slideshow
		slideshow = new Slideshow({
			dom: $("#slideshow"),
			slides: SLIDES
		});

		var footerHomeBtn = $("#footer_home");
		if (footerHomeBtn) {
			footerHomeBtn.innerHTML = (lang === "zh") ? "⌂ 首页" : "⌂ Home";
			footerHomeBtn.style.display = "none";
			footerHomeBtn.onclick = function(){
				if (window.goTrustHome) window.goTrustHome();
			};
		}

		window.goTrustHome = function(){
			if (window.TrustMultiplayer && TrustMultiplayer.isOpen) {
				TrustMultiplayer.close();
			}
			try { publish("tournament/autoplay/stop"); } catch (e) {}
			if (slideSelect && slideSelect.dom) slideSelect.dom.style.display = "none";
			if (footerHomeBtn) footerHomeBtn.style.display = "none";
			if ($("#translations")) $("#translations").style.display = "block";
			if (slideshow) {
				slideshow.reset();
				slideshow.nextSlide();
			}
			if (window.TrustMultiplayer && TrustMultiplayer.renderModeBar) {
				TrustMultiplayer.renderModeBar();
			}
		};

		// Slide Select
		slideSelect = new SlideSelect({
			dom: $("#select"),
			slides: SLIDES
		});
		slideSelect.dom.style.display = "none";
		subscribe("start/game", function(){
			slideSelect.dom.style.display = "block";
			if (footerHomeBtn) footerHomeBtn.style.display = "block";
			if ($("#translations")) $("#translations").style.display = "none";

			// [FOR DEBUGGING]
			publish("slideshow/next");
			if (window.TrustMultiplayer && TrustMultiplayer.renderModeBar) {
				TrustMultiplayer.renderModeBar();
			}
		});

		// SOUND
		var _soundIsOn = true;
		$("#sound").onclick = function(){
			_soundIsOn = !_soundIsOn;
			Howler.mute(!_soundIsOn);
			$("#sound").setAttribute("sound", _soundIsOn?"on":"off");
		};

		// LOAD REAL THINGS
		Loader.loadAssets(
			Loader.manifest,
			function(){
				window._trustAssetsLoaded = true;
				publish("preloader/done");
			},
			function(ratio){
				publish("preloader/progress", [ratio]);
			}
		);

		// Initialize Hand-Drawn Multiplayer Arena & Top Mode Switcher
		if(window.TrustMultiplayer){
			TrustMultiplayer.init();
		}

		// First slide!
		slideshow.nextSlide();

	});

};
