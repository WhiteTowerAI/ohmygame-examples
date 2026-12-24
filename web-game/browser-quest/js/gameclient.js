
define(['player', 'entityfactory', 'lib/bison'], function(Player, EntityFactory, BISON) {

    var MOB_PROPS = {
        rat:         { hp: 25,  armor: 1, weapon: 1, drops: { flask: 40, burger: 10, firepotion: 5 } },
        crab:        { hp: 60,  armor: 2, weapon: 1, drops: { flask: 50, axe: 20, leatherarmor: 10, firepotion: 5 } },
        bat:         { hp: 80,  armor: 2, weapon: 1, drops: { flask: 50, axe: 10, firepotion: 5 } },
        goblin:      { hp: 90,  armor: 2, weapon: 1, drops: { flask: 50, leatherarmor: 20, axe: 10, firepotion: 5 } },
        wizard:      { hp: 100, armor: 2, weapon: 6, drops: { flask: 50, platearmor: 20, firepotion: 5 } },
        skeleton:    { hp: 110, armor: 2, weapon: 2, drops: { flask: 40, mailarmor: 10, axe: 20, firepotion: 5 } },
        snake:       { hp: 150, armor: 3, weapon: 2, drops: { flask: 50, mailarmor: 10, morningstar: 10, firepotion: 5 } },
        ogre:        { hp: 200, armor: 3, weapon: 2, drops: { burger: 10, flask: 50, platearmor: 20, morningstar: 20, firepotion: 5 } },
        skeleton2:   { hp: 200, armor: 3, weapon: 3, drops: { flask: 60, platearmor: 15, bluesword: 15, firepotion: 5 } },
        eye:         { hp: 200, armor: 3, weapon: 3, drops: { flask: 50, redarmor: 20, redsword: 10, firepotion: 5 } },
        spectre:     { hp: 250, armor: 2, weapon: 4, drops: { flask: 30, redarmor: 40, redsword: 30, firepotion: 5 } },
        deathknight: { hp: 250, armor: 3, weapon: 3, drops: { burger: 95, firepotion: 5 } },
        boss:        { hp: 700, armor: 6, weapon: 7, drops: { goldensword: 100 } }
    };

    function randomInt(min, max) {
        return min + Math.floor(Math.random() * (max - min + 1));
    }

    function calcDmg(weaponLevel, armorLevel) {
        var dealt = weaponLevel * randomInt(5, 10);
        var absorbed = armorLevel * randomInt(1, 3);
        var dmg = dealt - absorbed;
        return dmg <= 0 ? randomInt(0, 3) : dmg;
    }

    function calcMaxHp(armorKind) {
        var armorLevel = Math.max(1, (Types.getArmorRank(armorKind) || 0) + 1);
        return 80 + ((armorLevel - 1) * 30);
    }

    function rollDrop(mobKindName) {
        var props = MOB_PROPS[mobKindName];
        if (!props || !props.drops) return null;
        var roll = randomInt(0, 100);
        var acc = 0;
        for (var itemName in props.drops) {
            if (!props.drops.hasOwnProperty(itemName)) continue;
            acc += props.drops[itemName];
            if (roll <= acc) {
                return Types.getKindFromString(itemName);
            }
        }
        return null;
    }

    /**
     * Self-contained in-browser single-player server so BrowserQuest runs
     * statically without an external WebSocket backend.
     */
    function LocalServer(client) {
        this.client = client;
        this.worldData = null;
        this.collisions = {};
        this.entities = {};
        this.spawnedIds = {};
        this.nextId = 10000;
        this.player = null;
        this.activeCheckpoint = null;
        this.tickHandle = null;
    }

    LocalServer.prototype.boot = function() {
        var self = this;
        var xhr = new XMLHttpRequest();
        xhr.open('GET', 'maps/world_server.json', true);
        xhr.onreadystatechange = function() {
            if (xhr.readyState === 4) {
                if (xhr.status >= 200 && xhr.status < 300 || xhr.status === 0) {
                    try {
                        self.initWorld(JSON.parse(xhr.responseText));
                    } catch (e) {
                        log.error('Failed to parse world_server.json: ' + e);
                    }
                }
                if (self.client.connected_callback) {
                    self.client.connected_callback();
                }
            }
        };
        xhr.send();
    };

    LocalServer.prototype.initWorld = function(data) {
        this.worldData = data;
        var i, c;
        for (i = 0; i < data.collisions.length; i++) {
            this.collisions[data.collisions[i]] = true;
        }
        // Spawn static entities (NPCs, mobs, items, boss)
        if (data.staticEntities) {
            for (var tileIndex in data.staticEntities) {
                if (!data.staticEntities.hasOwnProperty(tileIndex)) continue;
                var kindName = data.staticEntities[tileIndex];
                var kind = Types.getKindFromString(kindName);
                if (!kind) continue;
                var idx = parseInt(tileIndex, 10);
                var x = idx % data.width;
                var y = Math.floor(idx / data.width);
                this.createEntity(kind, x, y, null);
            }
        }
        // Spawn roaming mobs
        if (data.roamingAreas) {
            for (i = 0; i < data.roamingAreas.length; i++) {
                var area = data.roamingAreas[i];
                var mobKind = Types.getKindFromString(area.type);
                if (!mobKind) continue;
                for (var n = 0; n < area.nb; n++) {
                    var pos = this.findWalkablePos(area.x, area.y, area.width, area.height);
                    this.createEntity(mobKind, pos.x, pos.y, area);
                }
            }
        }
        // Spawn static chests
        if (data.staticChests) {
            for (i = 0; i < data.staticChests.length; i++) {
                c = data.staticChests[i];
                var chest = this.createEntity(Types.Entities.CHEST, c.x, c.y, null);
                chest.items = c.i || [Types.Entities.FLASK];
            }
        }
        // Start lightweight world loop (HP regen + ambient mob wandering)
        var self = this;
        if (this.tickHandle) clearInterval(this.tickHandle);
        this.tickHandle = setInterval(function() { self.tick(); }, 2000);
    };

    LocalServer.prototype.isColliding = function(x, y) {
        if (!this.worldData) return false;
        if (x < 0 || y < 0 || x >= this.worldData.width || y >= this.worldData.height) return true;
        return !!this.collisions[y * this.worldData.width + x];
    };

    LocalServer.prototype.findWalkablePos = function(rx, ry, rw, rh) {
        for (var tries = 0; tries < 25; tries++) {
            var x = rx + randomInt(0, Math.max(0, rw - 1));
            var y = ry + randomInt(0, Math.max(0, rh - 1));
            if (!this.isColliding(x, y)) return { x: x, y: y };
        }
        return { x: rx, y: ry };
    };

    LocalServer.prototype.createEntity = function(kind, x, y, area) {
        var id = ++this.nextId;
        var kindName = Types.getKindAsString(kind);
        var props = MOB_PROPS[kindName];
        var ent = {
            id: id,
            kind: kind,
            kindName: kindName,
            x: x,
            y: y,
            homeX: x,
            homeY: y,
            area: area,
            orientation: Types.Orientations.DOWN,
            hp: props ? props.hp : 1,
            maxHp: props ? props.hp : 1,
            dead: false,
            target: null
        };
        this.entities[id] = ent;
        return ent;
    };

    LocalServer.prototype.emit = function(action) {
        var self = this;
        setTimeout(function() {
            self.client.receiveAction(action);
        }, 0);
    };

    LocalServer.prototype.spawnPayload = function(ent) {
        if (Types.isItem(ent.kind) || Types.isChest(ent.kind)) {
            return [Types.Messages.SPAWN, ent.id, ent.kind, ent.x, ent.y];
        }
        if (Types.isMob(ent.kind)) {
            return [Types.Messages.SPAWN, ent.id, ent.kind, ent.x, ent.y, ent.orientation];
        }
        return [Types.Messages.SPAWN, ent.id, ent.kind, ent.x, ent.y];
    };

    LocalServer.prototype.syncNearby = function() {
        if (!this.player) return;
        var px = this.player.x;
        var py = this.player.y;
        var radius = 42;
        var visibleIds = [];
        for (var idStr in this.entities) {
            if (!this.entities.hasOwnProperty(idStr)) continue;
            var ent = this.entities[idStr];
            if (ent.dead) continue;
            var dx = Math.abs(ent.x - px);
            var dy = Math.abs(ent.y - py);
            if (dx <= radius && dy <= radius) {
                visibleIds.push(ent.id);
                if (!this.spawnedIds[ent.id]) {
                    this.spawnedIds[ent.id] = true;
                    this.emit(this.spawnPayload(ent));
                }
            } else if (this.spawnedIds[ent.id] && (dx > radius + 12 || dy > radius + 12)) {
                delete this.spawnedIds[ent.id];
                this.emit([Types.Messages.DESPAWN, ent.id]);
            }
        }
        this.emit([Types.Messages.LIST].concat(visibleIds));
    };

    LocalServer.prototype.handleMessage = function(msg) {
        if (!msg || !msg.length) return;
        var action = msg[0];
        var self = this;

        if (action === Types.Messages.HELLO) {
            var name = msg[1] || 'Hero';
            var armor = msg[2] || Types.Entities.CLOTHARMOR;
            var weapon = msg[3] || Types.Entities.SWORD1;
            if (!Types.isArmor(armor)) armor = Types.Entities.CLOTHARMOR;
            if (!Types.isWeapon(weapon)) weapon = Types.Entities.SWORD1;

            var spawnX = 32, spawnY = 216;
            if (this.worldData && this.worldData.checkpoints) {
                var starts = [];
                for (var i = 0; i < this.worldData.checkpoints.length; i++) {
                    if (this.worldData.checkpoints[i].s === 1) starts.push(this.worldData.checkpoints[i]);
                }
                var cp = this.activeCheckpoint || (starts.length ? starts[randomInt(0, starts.length - 1)] : null);
                if (cp) {
                    var pos = this.findWalkablePos(cp.x, cp.y, cp.w, cp.h);
                    spawnX = pos.x;
                    spawnY = pos.y;
                }
            }
            var maxHp = calcMaxHp(armor);
            this.player = {
                id: 1,
                name: name,
                x: spawnX,
                y: spawnY,
                armor: armor,
                weapon: weapon,
                hp: maxHp,
                maxHp: maxHp,
                lastHurtAt: 0,
                invincibleUntil: 0
            };
            this.spawnedIds = {};
            this.emit([Types.Messages.WELCOME, this.player.id, this.player.name, this.player.x, this.player.y, this.player.hp]);
            this.emit([Types.Messages.POPULATION, 1, 1]);
            setTimeout(function() { self.syncNearby(); }, 120);
            return;
        }

        if (!this.player) return;

        switch (action) {
            case Types.Messages.WHO: {
                for (var w = 1; w < msg.length; w++) {
                    var ent = this.entities[msg[w]];
                    if (ent && !ent.dead) {
                        this.spawnedIds[ent.id] = true;
                        this.emit(this.spawnPayload(ent));
                    }
                }
                break;
            }
            case Types.Messages.MOVE:
            case Types.Messages.LOOTMOVE:
            case Types.Messages.TELEPORT: {
                this.player.x = msg[1];
                this.player.y = msg[2];
                this.syncNearby();
                break;
            }
            case Types.Messages.ZONE: {
                this.syncNearby();
                break;
            }
            case Types.Messages.CHECK: {
                var cpId = msg[1];
                if (this.worldData && this.worldData.checkpoints) {
                    for (var c = 0; c < this.worldData.checkpoints.length; c++) {
                        if (this.worldData.checkpoints[c].id === cpId) {
                            this.activeCheckpoint = this.worldData.checkpoints[c];
                            break;
                        }
                    }
                }
                break;
            }
            case Types.Messages.CHAT: {
                this.emit([Types.Messages.CHAT, this.player.id, msg[1]]);
                break;
            }
            case Types.Messages.ATTACK: {
                var mob = this.entities[msg[1]];
                if (mob && !mob.dead && Types.isMob(mob.kind)) {
                    mob.target = this.player.id;
                    this.emit([Types.Messages.ATTACK, mob.id, this.player.id]);
                }
                break;
            }
            case Types.Messages.AGGRO: {
                var aggMob = this.entities[msg[1]];
                if (aggMob && !aggMob.dead && Types.isMob(aggMob.kind)) {
                    aggMob.target = this.player.id;
                    this.emit([Types.Messages.ATTACK, aggMob.id, this.player.id]);
                }
                break;
            }
            case Types.Messages.HIT: {
                var targetMob = this.entities[msg[1]];
                if (!targetMob || targetMob.dead || !Types.isMob(targetMob.kind)) break;
                var pWeaponLvl = Math.max(1, (Types.getWeaponRank(this.player.weapon) || 0) + 1);
                var mProps = MOB_PROPS[targetMob.kindName] || { armor: 1 };
                var dmg = calcDmg(pWeaponLvl, mProps.armor);
                targetMob.hp -= dmg;
                this.emit([Types.Messages.DAMAGE, targetMob.id, dmg]);
                if (targetMob.hp <= 0) {
                    targetMob.dead = true;
                    targetMob.target = null;
                    delete this.spawnedIds[targetMob.id];
                    this.emit([Types.Messages.DESPAWN, targetMob.id]);
                    this.emit([Types.Messages.KILL, targetMob.kind]);
                    var dropKind = rollDrop(targetMob.kindName);
                    if (dropKind) {
                        var dropped = this.createEntity(dropKind, targetMob.x, targetMob.y, null);
                        dropped.isDropped = true;
                        this.spawnedIds[dropped.id] = true;
                        this.emit([Types.Messages.DROP, targetMob.id, dropped.id, dropped.kind, [this.player.id]]);
                    }
                    // Respawn mob later
                    (function(m) {
                        setTimeout(function() {
                            m.dead = false;
                            m.hp = m.maxHp;
                            m.x = m.homeX;
                            m.y = m.homeY;
                            self.syncNearby();
                        }, 25000);
                    })(targetMob);
                }
                break;
            }
            case Types.Messages.HURT: {
                var attacker = this.entities[msg[1]];
                if (!attacker || attacker.dead || !Types.isMob(attacker.kind)) break;
                if (Date.now() < this.player.invincibleUntil) break;
                var aProps = MOB_PROPS[attacker.kindName] || { weapon: 1 };
                var pArmorLvl = Math.max(1, (Types.getArmorRank(this.player.armor) || 0) + 1);
                var taken = calcDmg(aProps.weapon, pArmorLvl);
                this.player.hp = Math.max(0, this.player.hp - taken);
                this.player.lastHurtAt = Date.now();
                this.emit([Types.Messages.HEALTH, this.player.hp, false]);
                break;
            }
            case Types.Messages.LOOT: {
                var item = this.entities[msg[1]];
                if (!item || item.dead) break;
                item.dead = true;
                delete this.spawnedIds[item.id];
                this.emit([Types.Messages.DESTROY, item.id]);
                if (Types.isHealingItem(item.kind)) {
                    var heal = item.kind === Types.Entities.BURGER ? 100 : (item.kind === Types.Entities.CAKE ? 60 : 40);
                    this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
                    this.emit([Types.Messages.HEALTH, this.player.hp, false]);
                } else if (item.kind === Types.Entities.FIREPOTION) {
                    this.player.invincibleUntil = Date.now() + 15000;
                    this.player.hp = this.player.maxHp;
                    this.emit([Types.Messages.HEALTH, this.player.hp, false]);
                    this.emit([Types.Messages.EQUIP, this.player.id, Types.Entities.FIREFOX]);
                } else if (Types.isWeapon(item.kind)) {
                    this.player.weapon = item.kind;
                    this.emit([Types.Messages.EQUIP, this.player.id, item.kind]);
                } else if (Types.isArmor(item.kind)) {
                    this.player.armor = item.kind;
                    this.player.maxHp = calcMaxHp(item.kind);
                    this.player.hp = this.player.maxHp;
                    this.emit([Types.Messages.EQUIP, this.player.id, item.kind]);
                    this.emit([Types.Messages.HP, this.player.maxHp]);
                    this.emit([Types.Messages.HEALTH, this.player.hp, false]);
                }
                break;
            }
            case Types.Messages.OPEN: {
                var chest = this.entities[msg[1]];
                if (!chest || chest.dead || !Types.isChest(chest.kind)) break;
                chest.dead = true;
                delete this.spawnedIds[chest.id];
                this.emit([Types.Messages.DESTROY, chest.id]);
                var pool = chest.items && chest.items.length ? chest.items : [Types.Entities.FLASK];
                var rewardKind = pool[randomInt(0, pool.length - 1)];
                var reward = this.createEntity(rewardKind, chest.x, chest.y, null);
                this.spawnedIds[reward.id] = true;
                this.emit(this.spawnPayload(reward));
                break;
            }
        }
    };

    LocalServer.prototype.tick = function() {
        if (!this.player) return;
        // Passive HP regeneration out of combat
        if (this.player.hp > 0 && this.player.hp < this.player.maxHp && Date.now() - this.player.lastHurtAt > 4000) {
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + 10);
            this.emit([Types.Messages.HEALTH, this.player.hp, true]);
        }
        // Occasional mob wandering in roaming areas
        for (var idStr in this.spawnedIds) {
            if (!this.spawnedIds.hasOwnProperty(idStr)) continue;
            var ent = this.entities[idStr];
            if (!ent || ent.dead || !Types.isMob(ent.kind) || ent.target || !ent.area) continue;
            if (Math.random() < 0.2) {
                var nextPos = this.findWalkablePos(ent.area.x, ent.area.y, ent.area.width, ent.area.height);
                ent.x = nextPos.x;
                ent.y = nextPos.y;
                this.emit([Types.Messages.MOVE, ent.id, ent.x, ent.y]);
            }
        }
    };

    var GameClient = Class.extend({
        init: function(host, port) {
            this.connection = null;
            this.localServer = null;
            this.host = host;
            this.port = port;

            this.connected_callback = null;
            this.spawn_callback = null;
            this.movement_callback = null;

            this.handlers = [];
            this.handlers[Types.Messages.WELCOME] = this.receiveWelcome;
            this.handlers[Types.Messages.MOVE] = this.receiveMove;
            this.handlers[Types.Messages.LOOTMOVE] = this.receiveLootMove;
            this.handlers[Types.Messages.ATTACK] = this.receiveAttack;
            this.handlers[Types.Messages.SPAWN] = this.receiveSpawn;
            this.handlers[Types.Messages.DESPAWN] = this.receiveDespawn;
            this.handlers[Types.Messages.SPAWN_BATCH] = this.receiveSpawnBatch;
            this.handlers[Types.Messages.HEALTH] = this.receiveHealth;
            this.handlers[Types.Messages.CHAT] = this.receiveChat;
            this.handlers[Types.Messages.EQUIP] = this.receiveEquipItem;
            this.handlers[Types.Messages.DROP] = this.receiveDrop;
            this.handlers[Types.Messages.TELEPORT] = this.receiveTeleport;
            this.handlers[Types.Messages.DAMAGE] = this.receiveDamage;
            this.handlers[Types.Messages.POPULATION] = this.receivePopulation;
            this.handlers[Types.Messages.LIST] = this.receiveList;
            this.handlers[Types.Messages.DESTROY] = this.receiveDestroy;
            this.handlers[Types.Messages.KILL] = this.receiveKill;
            this.handlers[Types.Messages.HP] = this.receiveHitPoints;
            this.handlers[Types.Messages.BLINK] = this.receiveBlink;

            this.useBison = false;
            this.enable();
        },

        enable: function() {
            this.isListening = true;
        },

        disable: function() {
            this.isListening = false;
        },

        connect: function(dispatcherMode) {
            if (dispatcherMode && this.dispatched_callback) {
                this.dispatched_callback(this.host, this.port);
                return;
            }
            this.localServer = new LocalServer(this);
            this.localServer.boot();
        },

        sendMessage: function(json) {
            if (this.localServer) {
                this.localServer.handleMessage(json);
            }
        },

        receiveMessage: function(message) {
            var data;
            if (this.isListening) {
                data = this.useBison ? BISON.decode(message) : JSON.parse(message);
                if (data instanceof Array) {
                    if (data[0] instanceof Array) {
                        this.receiveActionBatch(data);
                    } else {
                        this.receiveAction(data);
                    }
                }
            }
        },

        receiveAction: function(data) {
            var action = data[0];
            if (this.handlers[action] && _.isFunction(this.handlers[action])) {
                this.handlers[action].call(this, data);
            } else {
                log.error("Unknown action : " + action);
            }
        },

        receiveActionBatch: function(actions) {
            var self = this;
            _.each(actions, function(action) {
                self.receiveAction(action);
            });
        },

        receiveWelcome: function(data) {
            if (this.welcome_callback) {
                this.welcome_callback(data[1], data[2], data[3], data[4], data[5]);
            }
        },

        receiveMove: function(data) {
            if (this.move_callback) {
                this.move_callback(data[1], data[2], data[3]);
            }
        },

        receiveLootMove: function(data) {
            if (this.lootmove_callback) {
                this.lootmove_callback(data[1], data[2]);
            }
        },

        receiveAttack: function(data) {
            if (this.attack_callback) {
                this.attack_callback(data[1], data[2]);
            }
        },

        receiveSpawn: function(data) {
            var id = data[1], kind = data[2], x = data[3], y = data[4];
            if (Types.isItem(kind)) {
                var item = EntityFactory.createEntity(kind, id);
                if (this.spawn_item_callback) this.spawn_item_callback(item, x, y);
            } else if (Types.isChest(kind)) {
                var chest = EntityFactory.createEntity(kind, id);
                if (this.spawn_chest_callback) this.spawn_chest_callback(chest, x, y);
            } else {
                var name, orientation, target, weapon, armor;
                if (Types.isPlayer(kind)) {
                    name = data[5];
                    orientation = data[6];
                    armor = data[7];
                    weapon = data[8];
                    if (data.length > 9) target = data[9];
                } else if (Types.isMob(kind)) {
                    orientation = data[5];
                    if (data.length > 6) target = data[6];
                }
                var character = EntityFactory.createEntity(kind, id, name);
                if (character instanceof Player) {
                    character.weaponName = Types.getKindAsString(weapon);
                    character.spriteName = Types.getKindAsString(armor);
                }
                if (this.spawn_character_callback) {
                    this.spawn_character_callback(character, x, y, orientation, target);
                }
            }
        },

        receiveDespawn: function(data) {
            if (this.despawn_callback) this.despawn_callback(data[1]);
        },

        receiveHealth: function(data) {
            if (this.health_callback) this.health_callback(data[1], !!data[2]);
        },

        receiveChat: function(data) {
            if (this.chat_callback) this.chat_callback(data[1], data[2]);
        },

        receiveEquipItem: function(data) {
            if (this.equip_callback) this.equip_callback(data[1], data[2]);
        },

        receiveDrop: function(data) {
            var item = EntityFactory.createEntity(data[3], data[2]);
            item.wasDropped = true;
            item.playersInvolved = data[4];
            if (this.drop_callback) this.drop_callback(item, data[1]);
        },

        receiveTeleport: function(data) {
            if (this.teleport_callback) this.teleport_callback(data[1], data[2], data[3]);
        },

        receiveDamage: function(data) {
            if (this.dmg_callback) this.dmg_callback(data[1], data[2]);
        },

        receivePopulation: function(data) {
            if (this.population_callback) this.population_callback(data[1], data[2]);
        },

        receiveKill: function(data) {
            if (this.kill_callback) this.kill_callback(data[1]);
        },

        receiveList: function(data) {
            data.shift();
            if (this.list_callback) this.list_callback(data);
        },

        receiveDestroy: function(data) {
            if (this.destroy_callback) this.destroy_callback(data[1]);
        },

        receiveHitPoints: function(data) {
            if (this.hp_callback) this.hp_callback(data[1]);
        },

        receiveBlink: function(data) {
            if (this.blink_callback) this.blink_callback(data[1]);
        },

        onDispatched: function(callback) { this.dispatched_callback = callback; },
        onConnected: function(callback) { this.connected_callback = callback; },
        onDisconnected: function(callback) { this.disconnected_callback = callback; },
        onWelcome: function(callback) { this.welcome_callback = callback; },
        onSpawnCharacter: function(callback) { this.spawn_character_callback = callback; },
        onSpawnItem: function(callback) { this.spawn_item_callback = callback; },
        onSpawnChest: function(callback) { this.spawn_chest_callback = callback; },
        onDespawnEntity: function(callback) { this.despawn_callback = callback; },
        onEntityMove: function(callback) { this.move_callback = callback; },
        onEntityAttack: function(callback) { this.attack_callback = callback; },
        onPlayerChangeHealth: function(callback) { this.health_callback = callback; },
        onPlayerEquipItem: function(callback) { this.equip_callback = callback; },
        onPlayerMoveToItem: function(callback) { this.lootmove_callback = callback; },
        onPlayerTeleport: function(callback) { this.teleport_callback = callback; },
        onChatMessage: function(callback) { this.chat_callback = callback; },
        onDropItem: function(callback) { this.drop_callback = callback; },
        onPlayerDamageMob: function(callback) { this.dmg_callback = callback; },
        onPlayerKillMob: function(callback) { this.kill_callback = callback; },
        onPopulationChange: function(callback) { this.population_callback = callback; },
        onEntityList: function(callback) { this.list_callback = callback; },
        onEntityDestroy: function(callback) { this.destroy_callback = callback; },
        onPlayerChangeMaxHitPoints: function(callback) { this.hp_callback = callback; },
        onItemBlink: function(callback) { this.blink_callback = callback; },

        sendHello: function(player) {
            this.sendMessage([Types.Messages.HELLO, player.name, Types.getKindFromString(player.getSpriteName()), Types.getKindFromString(player.getWeaponName())]);
        },
        sendMove: function(x, y) { this.sendMessage([Types.Messages.MOVE, x, y]); },
        sendLootMove: function(item, x, y) { this.sendMessage([Types.Messages.LOOTMOVE, x, y, item.id]); },
        sendAggro: function(mob) { this.sendMessage([Types.Messages.AGGRO, mob.id]); },
        sendAttack: function(mob) { this.sendMessage([Types.Messages.ATTACK, mob.id]); },
        sendHit: function(mob) { this.sendMessage([Types.Messages.HIT, mob.id]); },
        sendHurt: function(mob) { this.sendMessage([Types.Messages.HURT, mob.id]); },
        sendChat: function(text) { this.sendMessage([Types.Messages.CHAT, text]); },
        sendLoot: function(item) { this.sendMessage([Types.Messages.LOOT, item.id]); },
        sendTeleport: function(x, y) { this.sendMessage([Types.Messages.TELEPORT, x, y]); },
        sendWho: function(ids) { ids.unshift(Types.Messages.WHO); this.sendMessage(ids); },
        sendZone: function() { this.sendMessage([Types.Messages.ZONE]); },
        sendOpen: function(chest) { this.sendMessage([Types.Messages.OPEN, chest.id]); },
        sendCheck: function(id) { this.sendMessage([Types.Messages.CHECK, id]); }
    });

    return GameClient;
});
