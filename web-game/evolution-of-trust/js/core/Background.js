function Background(config){

	var self = this;
	self.id = config.id;

	// DOM
	self.dom = document.createElement("div");
	self.dom.className = "object";
	self.dom.style.background = config.color;

	var _fit = function(){
		var scale = window.__trustScale || 1;
		var width = Math.max(960, Math.ceil((($("#main").clientWidth) || 960) / scale) + 8);
		var height = Math.max(540, Math.ceil((($("#main").clientHeight) || 540) / scale) + 8);
		var x = -(width - 960) / 2;
		var y = -(height - 540) / 2;
		self.dom.style.left = x + "px";
		self.dom.style.top = y + "px";
		self.dom.style.width = width + "px";
		self.dom.style.height = height + "px";
	};
	_fit();
	listen(self, "viewport/resize", _fit);

	// Add & Remove
	self.add = function(){ _add(self); };
	self.remove = function(){
		unlisten(self);
		_remove(self);
	};

}
