"use strict";

var screen = document.getElementById("screen");
var ctx = screen.getContext("2d");

var rect = screen.getBoundingClientRect();

var entities = [];
var supported = [];
var toRemove = [];

var keySet = {};

var mouseX = -1;
var mouseY = -1;

var mouseDown = false;

function intervalTouches(a, b, c, d) {
  return (b >= c) && (d >= a);
}

function touches(e1, e2) {
  return intervalTouches(e1.x - e1.sizeX / 2, e1.x + e1.sizeX / 2, e2.x - e2.sizeX / 2, e2.x + e2.sizeX / 2) &&
         intervalTouches(e1.y - e1.sizeY / 2, e1.y + e1.sizeY / 2, e2.y - e2.sizeY / 2, e2.y + e2.sizeY / 2);
}

function isInside(x, y, e) {
  return intervalTouches(x, x, e.x - e.sizeX / 2, e.x + e.sizeX / 2) &&
         intervalTouches(y, y, e.y - e.sizeY / 2, e.y + e.sizeY / 2);
}

function collide(e1, e2, v1, v2) {
  var cr = (e1.bounciness + e2.bounciness) / 2;
  if (e1.isWall && e2.isWall) {
    return [0, 0, 0];
  }
  if (e1.isWall) {
    return [0, -cr * v2, Math.pow(v2 * (cr + 1), 2)];
  }
  if (e2.isWall) {
    return [-cr * v1, 0, Math.pow(v1 * (cr + 1), 2)];
  }
  var d1 = e1.mass / e1.sizeX / e1.sizeY;
  var d2 = e2.mass / e2.sizeX / e2.sizeY;
  var val = d1 * v1 + d2 * v2;
  var ans1 = (val + cr * d2 * (v2 - v1)) / (d1 + d2);
  var ans2 = (val + cr * d1 * (v1 - v2)) / (d1 + d2);
  return [ans1, ans2, Math.pow(ans1 - v1, 2) + Math.pow(ans2 - v2, 2)];
}

class Block {
  constructor() {
    this.name = "Block";
    this.isWall = false;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.mass = 1;
    this.bounciness = 0.5;
    this.sizeX = 20;
    this.sizeY = 20;
    this.health = 5000;
    this.maxHealth = this.health;
    this.color = "rgb(0,0,0)";
    this.supported = 0;
    this.jumpCooldown = 0;
    this.maxJumpCooldown = 20;
    this.gravityRatio = 0.1;
  }

  configureHealth() {
    this.health = this.mass * 5000;
    this.maxHealth = this.health;
  }

  setName(name) {
    this.name = name;
    return this;
  }

  setIsWall(isWall) {
    this.isWall = isWall;
    return this;
  }

  setPosition(x, y) {
    this.x = x;
    this.y = y;
    return this;
  }

  setVelocity(vx, vy) {
    this.vx = vx;
    this.vy = vy;
    return this;
  }

  setMass(mass) {
    this.mass = mass;
    return this;
  }

  setBounciness(bounciness) {
    this.bounciness = bounciness;
    return this;
  }

  setSize(sizeX, sizeY) {
    this.sizeX = sizeX;
    this.sizeY = sizeY;
    return this;
  }

  setHealth(health) {
    this.health = health;
    this.maxHealth = health;
    return this;
  }

  setColor(color) {
    this.color = color;
    return this;
  }

  setSupported(supported) {
    this.supported = supported;
    return this;
  }

  setJumpCooldown(jumpCooldown) {
    this.jumpCooldown = jumpCooldown;
    return this;
  }

  setMaxJumpCooldown(maxJumpCooldown) {
    this.maxJumpCooldown = maxJumpCooldown;
    return this;
  }

  setGravityRatio(gravityRatio) {
    this.gravityRatio = gravityRatio;
    return this;
  }

  hurt(amount) {
    if (amount < 0.001 * this.maxHealth) {
      return;
    }
    this.health -= amount;
    if (this.health <= 0) {
      remove(this);
    }
  }

  drawhealthbar() {
    var length = this.health / this.maxHealth * this.sizeX;
    ctx.fillStyle = "lime";
    ctx.fillRect(this.x - this.sizeX / 2, this.y - 7 * this.sizeY / 10 - 1, length, this.sizeY / 5);
    ctx.fillStyle = "darkred";
    ctx.fillRect(this.x - this.sizeX / 2 + length, this.y - 7 * this.sizeY / 10 - 1, this.sizeX - length, this.sizeY / 5);
  }

  draw() {
    ctx.fillStyle = this.color;
    ctx.fillRect(this.x - this.sizeX / 2, this.y - this.sizeY / 2, this.sizeX, this.sizeY);
//    this.drawhealthbar();
  }

  logistic() {
    return 1 / (1 + Math.pow(Math.E, -Math.abs(this.vx) * this.gravityRatio));
  }

  collideX(e) {
    var val = collide(this, e, this.vx, e.vx);
    this.vx = val[0];
    e.vx = val[1];
    return val[2];
  }

  collideY(e) {
    var val = collide(this, e, this.vy, e.vy);
    this.vy = val[0];
    e.vy = val[1];
    return val[2];
  }

  moveX() {
    var iterations = 10;
    this.vx *= (0.98 + 0.02 * this.logistic());
    for (var i = 0; i < iterations; ++i) {
      this.x += this.vx / iterations;
      for (var j = 0; j < entities.length; ++j) {
        if ((this instanceof Bullet && entities[j] === this.source && this.safeTime > 0) ||
            (entities[j] instanceof Bullet && this === entities[j].source && entities[j].safeTime > 0)) {
          continue;
        }
        if (entities[j] !== this && touches(this, entities[j])) {
          this.x -= this.vx / iterations;
          var force = this.collideX(entities[j]);
          if (this instanceof Bullet || entities[j] instanceof Bullet) {
            force *= 10;
          }
          this.hurt(force);
          entities[j].hurt(force);
          if (this instanceof Bullet && entities[j] instanceof Player) {
            remove(this);
          }
          else if (this instanceof Player && entities[j] instanceof Bullet) {
            remove(entities[j]);
          }
          return;
        }
      }
    }
  }

  moveY() {
    if (this.supported == 1) {
      this.jumpCooldown--;
    }
    else {
      this.jumpCooldown = this.maxJumpCooldown;
    }
    if (this === player && this.jumpCooldown <= 0 && (keySet["ArrowUp"] || keySet["w"] || keySet[" "])) {
      this.vy -= 5;
    }
    this.vy += 0.2 * (1 - this.logistic());
    this.vy *= (0.98 + 0.02 * this.logistic());
    var iterations = 10;
    var collided = false;
    for (var i = 0; i < iterations; ++i) {
      this.y += this.vy / iterations;
      for (var j = 0; j < entities.length; ++j) {
        if ((this instanceof Bullet && entities[j] === this.source && this.safeTime > 0) ||
            (entities[j] instanceof Bullet && this === entities[j].source && entities[j].safeTime > 0)) {
          continue;
        }
        if (entities[j] !== this && touches(this, entities[j])) {
          this.y -= this.vy / iterations;
          var force = this.collideY(entities[j]);
          if (this instanceof Bullet || entities[j] instanceof Bullet) {
            force *= 10;
          }
          this.hurt(force);
          entities[j].hurt(force);
          if (this instanceof Bullet && entities[j] instanceof Player) {
            remove(this);
          }
          else if (this instanceof Player && entities[j] instanceof Bullet) {
            remove(entities[j]);
          }
          collided = true;
          break;
        }
      }
      if (collided) {
        break;
      }
    }
    if (!collided || this.vy < -0.5) {
      this.supported = -1;
    }
  }

  tick() {
    if (this.isWall) {
      return;
    }
    this.moveX();
    this.moveY();
  }
}

class Wall extends Block {
  constructor() {
    super();
    this.name = "Wall";
    this.isWall = true;
  }
}

class Player extends Block {
  constructor() {
    super();
    this.name = "You";
    this.mass = 2;
    this.bounciness = 0.75;
    this.sizeY = 40;
    this.color = "rgb(0,192,0)";
    this.cooldown = 0;
    this.maxCooldown = 4;
  }

  fire(targetX, targetY) {
    var dx = targetX - this.x;
    var dy = targetY - this.y;
    var distance = Math.sqrt(dx * dx + dy * dy);
    if (distance <= 40) {
      return;
    }
    var bvx = dx / distance * 10;
    var bvy = dy / distance * 10;
    var bullet = new Bullet().setPosition(this.x, this.y).setVelocity(this.vx + bvx, this.vy + bvy).setSource(this);
    bullet.configureHealth();
    entities.push(bullet);
  }

  tick() {
    this.cooldown--;
    if (this.cooldown <= 0 && mouseDown) {
      this.cooldown = this.maxCooldown;
      var targetX = this.x - screen.width / 2 + mouseX;
      var targetY = this.y - screen.height / 2 + mouseY;
      this.fire(targetX, targetY);
    }
    var ax = 0;
    if (keySet["ArrowRight"] || keySet["d"]) {
      ax += 0.25;
    }
    if (keySet["ArrowLeft"] || keySet["a"]) {
      ax -= 0.25;
    }
    if (this.supported == 1) {
      this.vx += ax;
    }
    else {
      this.vx += ax / 10;
    }
    super.tick();
  }
}

class Bullet extends Block {
  constructor() {
    super();
    this.name = "Bullet";
    this.mass = 0.25;
    this.bounciness = 1;
    this.sizeX = 5;
    this.sizeY = 5;
    this.source = -1;
    this.safeTime = 5;
  }

  setSource(source) {
    this.source = source;
    return this;
  }

  setSafeTime(safeTime) {
    this.safeTime = safeTime;
    return this;
  }

  tick() {
    this.safeTime--;
    super.tick();
  }
}

function Draw() {
  ctx.fillStyle = "rgb(64, 128, 255)";
  ctx.fillRect(0, 0, screen.width, screen.height);
  ctx.save();
  ctx.translate(-player.x + screen.width / 2, -player.y + screen.height / 2);
  for (var i = 0; i < entities.length; ++i) {
    entities[i].draw();
  }
  ctx.restore();
  var infoX = player.x - screen.width / 2 + mouseX;
  var infoY = player.y - screen.height / 2 + mouseY;
  var infoTarget = -1;
  for (var i = 0; i < entities.length; ++i) {
    if (isInside(infoX, infoY, entities[i])) {
      infoTarget = entities[i];
      break;
    }
  }
  infopod.innerHTML = "<br/>";
  if (infoTarget == -1) {
    infopod.innerHTML += "No target selected";
    return;
  }
  if (!(infoTarget instanceof Block)) {
    infopod.innerHTML += "Unidentified object";
    return;
  }
  infopod.innerHTML += infoTarget.name + ": ";
  if (infoTarget === player) {
    infopod.innerHTML += "Player";
  }
  else if (infoTarget.isWall) {
    infopod.innerHTML += "Wall";
  }
  else {
    infopod.innerHTML += "Block";
  }
  if (infoTarget.isWall) {
    infopod.innerHTML += "<br/>Infinity / Infinity HP";
  }
  else {
    infopod.innerHTML += "<br/>" + String(Math.round(infoTarget.health)) + " / " + String(Math.round(infoTarget.maxHealth)) + " HP";
  }
}

function isSupported(i) {
  if (supported[i] != 0) {
    return supported[i];
  }
  var e = entities[i];
  if (e.isWall) {
    supported[i] = 1;
    return 1;
  }
  var scanner = new Block().setPosition(e.x, e.y + e.sizeY / 2 + 1).setSize(e.sizeX, 2);
  for (var j = 0; j < entities.length; ++j) {
    if (j != i && touches(scanner, entities[j]) && isSupported(j)) {
      supported[i] = 1;
      return 1;
    }
  }
  supported[i] = -1;
  return -1;
}

function remove(e) {
  if (e.isWall) {
    return;
  }
  toRemove.push(e);
}

function Tick() {
  supported = [];
  for (var i = 0; i < entities.length; ++i) {
    supported.push(0);
  }
  toRemove = [];
  for (var i = 0; i < entities.length; ++i) {
    entities[i].supported = isSupported(i);
    entities[i].tick();
    if (entities[i].supported == 1) {
      entities[i].vy = Math.min(entities[i].vy, 0);
    }
  }
  for (var i = 0; i < toRemove.length; ++i) {
    var index = entities.indexOf(toRemove[i]);
    if (index >= 0) {
      entities.splice(index, 1);
    }
  }
  Draw();
}

var roomWidth = 1000;
var roomHeight = 500;

var player = new Player().setPosition(0, 0);
entities.push(player);

entities.push(new Wall().setPosition(-roomWidth / 2, 0).setSize(roomWidth / 10, roomHeight));
entities.push(new Wall().setPosition(roomWidth / 2, 0).setSize(roomWidth / 10, roomHeight));

entities.push(new Wall().setPosition(0, -roomHeight / 2).setSize(roomWidth, roomHeight / 10));
entities.push(new Wall().setPosition(0, roomHeight / 2).setSize(roomWidth, roomHeight / 10));

for (var i = 0; i < (roomWidth * roomHeight / 10000); ++i) {
  while (true) {
    var x = roomWidth * (Math.random() * 0.5 - 0.25);
    var y = roomHeight * (Math.random() * 0.5 - 0.25);
    var blockType = Math.floor(Math.random() * 100);
    if (blockType < 25) {
      var block = new Block().setPosition(x, y);
    }
    else if (blockType < 40) {
      var block = new Block().setName("Steel Block").setPosition(x, y).setMass(5).setBounciness(0.25).setColor("rgb(128,128,128)");
    }
    else if (blockType < 55) {
      var block = new Block().setName("Small Block").setPosition(x, y).setSize(10, 10).setMass(0.25);
    }
    else if (blockType < 70) {
      var block = new Block().setName("Large Block").setPosition(x, y).setSize(40, 40).setMass(4);
    }
    else if (blockType < 85) {
      var block = new Block().setName("Hellstone").setPosition(x, y).setBounciness(0).setColor("rgb(255,0,0)");
    }
    else {
      var block = new Block().setName("Slime").setPosition(x, y).setBounciness(1).setColor("rgb(64,255,128)");
    }
    var failed = false;
    for (var j = 0; j < entities.length; ++j) {
      if (touches(block, entities[j])) {
        failed = true;
        break;
      }
    }
    if (failed) {
      continue;
    }
    entities.push(block);
    break;
  }
}

for (var i = 0; i < entities.length; ++i) {
  entities[i].configureHealth();
}

setInterval(Tick, 25);

window.onkeydown = function(e) {
  keySet[e.key] = true;
};

window.onkeyup = function(e) {
  keySet[e.key] = false;
};

screen.onmousemove = function(e) {
  mouseX = e.clientX - rect.x;
  mouseY = e.clientY - rect.y;
};

screen.onmousedown = function(e) {
  mouseDown = true;
};

screen.onmouseup = function(e) {
  mouseDown = false;
};
