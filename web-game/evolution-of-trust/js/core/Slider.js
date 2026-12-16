/**************************************
{
	x:0, y:0, width:433,
	min:1, max:25, step:1,
	message: "rules/turns"
}
**************************************/
function Slider(config){

	var self = this;
	self.id = config.id;

	// Create DOM
	var dom = document.createElement("div");
	dom.className = "slider";
	dom.style.left = config.x+"px";
	dom.style.top = config.y+"px";
	dom.style.width = config.width+"px";
	self.dom = dom;

	// Background
	var bg = document.createElement("div");
	bg.className = "slider_bg";
	dom.appendChild(bg);

	// Knob
	var knob = document.createElement("div");
	knob.className = "slider_knob";
	dom.appendChild(knob);

	// Set value
	self.value = 0;
	var _paramToValue = function(param){
		var value = config.min + (config.max-config.min)*param;
		value = Math.round(value/config.step)*config.step;
		return value;
	};
	var _valueToParam = function(value){
		var param = (value-config.min)/(config.max-config.min); // to (0-1)
		return param;
	};
	self.setParam = function(param){

		// Bounds
		var value = config.min + (config.max-config.min)*param;
		value = Math.round(value/config.step)*config.step;
		self.value = value;

		// DOM
		var norm = _valueToParam(self.value);
		knob.style.left = (norm*(config.width-30))+"px";

	};
	self.setValue = function(value){

		// Set
		self.value = value;

		// DOM with param
		var param = _valueToParam(self.value);
		knob.style.left = (param*(config.width-30))+"px";

	};
	if(config.message) listen(self, config.message, self.setValue);

	// Mouse events (scale-aware via getBoundingClientRect)
	var _isDragging = false;
	var _grabRatio = 0.5;
	var _mouseToParam = function(event){

		var rect = dom.getBoundingClientRect();
		var knobRect = knob.getBoundingClientRect();
		var knobW = knobRect.width || (30 * (window.__trustScale || 1));
		var trackW = Math.max(1, rect.width - knobW);
		var param = (event.clientX - rect.left - knobW * _grabRatio) / trackW;
		if(param<0) param=0;
		if(param>1) param=1;
		var value = _paramToValue(param);

		// Publish these changes! (only if ACTUALLY changed)
		if(self.value != value){
			if(config.message) publish(config.message, [value]);
			if(config.onchange) config.onchange(value);
		}

	};
	var _onDomMouseDown = function(event){
		if(event.target === knob) return;
		if(config.onselect) config.onselect();
		_grabRatio = 0.5;
		_mouseToParam(event);
		_isDragging = true;
	};
	var _onKnobMouseDown = function(event){
		_isDragging = true;
		if(config.onselect) config.onselect();
		var knobRect = knob.getBoundingClientRect();
		var kw = Math.max(1, knobRect.width);
		_grabRatio = Math.max(0, Math.min(1, (event.clientX - knobRect.left) / kw));
	};
	var _onWindowMouseMove = function(event){
		if(_isDragging) _mouseToParam(event);
	};
	var _onWindowMouseUp = function(){
		_isDragging = false;
	};
	dom.addEventListener("mousedown",_onDomMouseDown,false);
	knob.addEventListener("mousedown",_onKnobMouseDown,false);
	window.addEventListener("mousemove",_onWindowMouseMove,false);
	window.addEventListener("mouseup",_onWindowMouseUp,false);

	// FOR TOUCH
	var _fakeEventWrapper = function(event){
		var fake = {};
		fake.clientX = event.changedTouches[0].clientX;
		fake.clientY = event.changedTouches[0].clientY;
		return fake;
	};
	dom.addEventListener("touchstart",function(event){
		var wrapped = _fakeEventWrapper(event);
		_grabRatio = 0.5;
		if(config.onselect) config.onselect();
		_mouseToParam(wrapped);
		_isDragging = true;
	},false);
	knob.addEventListener("touchstart",function(event){
		event.stopPropagation();
		var wrapped = _fakeEventWrapper(event);
		_onKnobMouseDown(wrapped);
	},false);
	window.addEventListener("touchmove",function(event){
		var wrapped = _fakeEventWrapper(event);
		_onWindowMouseMove(wrapped);
	},false);
	window.addEventListener("touchend",_onWindowMouseUp,false);


	////////////////////////////////////////

	// Add...
	self.add = function(){
		_add(self);
	};

	// Remove...
	self.remove = function(){
		unlisten(self);
		_remove(self);
	};

}
