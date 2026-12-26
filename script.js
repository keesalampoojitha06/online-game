$(function () {
  const $game = $("#game"), $player = $("#player"), $entities = $("#entities");
  const lanePositions = [25, 50, 75];
  let lane = 1, running = false, paused = false, score = 0, coins = 0;
  let speed = 4, baseSpeed = 4, spawnTimer = 0, lastTime = 0, animationId = null, soundOn = true;
  let objects = [], audioCtx = null;
  let best = Number(localStorage.getItem("railRushBest") || 0);
  $("#best").text(String(best).padStart(5, "0"));

  function beep(freq, duration, type="sine", volume=.06) {
    if (!soundOn) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = type; osc.frequency.value = freq; gain.gain.value = volume;
      osc.connect(gain); gain.connect(audioCtx.destination); osc.start();
      gain.gain.exponentialRampToValueAtTime(.001, audioCtx.currentTime + duration);
      osc.stop(audioCtx.currentTime + duration);
    } catch(e) {}
  }
  function setLane(next) {
    lane = Math.max(0, Math.min(2, next));
    $player.css("left", lanePositions[lane] + "%");
  }
  function updateHud() {
    $("#score").text(String(score).padStart(5, "0"));
    $("#coins").text(coins + " 🪙");
    $("#speed").text((speed / 4).toFixed(1) + "x");
    if (score > best) { best = score; localStorage.setItem("railRushBest", best); $("#best").text(String(best).padStart(5, "0")); }
  }
  function startGame() {
    const level = $("#difficulty").val();
    baseSpeed = level === "easy" ? 3.2 : level === "hard" ? 5.8 : 4.2;
    speed = baseSpeed; score = 0; coins = 0; lane = 1; spawnTimer = 0;
    objects.forEach(o => o.el.remove()); objects = [];
    setLane(1); updateHud(); running = true; paused = false;
    $("#startScreen,#pauseScreen,#overScreen").addClass("hidden");
    $("#pauseBtn").html("Ⅱ<small>PAUSE</small>");
    lastTime = performance.now(); cancelAnimationFrame(animationId); animationId = requestAnimationFrame(loop);
  }
  function pauseGame() {
    if (!running) return;
    paused = true; running = false; $("#pauseScreen").removeClass("hidden");
  }
  function resumeGame() {
    if (!paused) return;
    paused = false; running = true; $("#pauseScreen").addClass("hidden");
    lastTime = performance.now(); animationId = requestAnimationFrame(loop);
  }
  function endGame() {
    running = false; paused = false; cancelAnimationFrame(animationId);
    beep(115, .45, "sawtooth", .1);
    $("#finalScore").text(score); $("#finalCoins").text(coins + " 🪙");
    $("#overScreen").removeClass("hidden");
  }
  function spawnObject() {
    const roll = Math.random();
    let type = roll < .53 ? "enemy" : roll < .86 ? "coin" : "barrier";
    const objectLane = Math.floor(Math.random() * 3);
    // Keep a coin opportunity in the stream and avoid impossible full-width blocks.
    const el = type === "coin" ? $('<div class="coin">★</div>') :
      type === "barrier" ? $('<div class="barrier">🚧</div>') :
      $('<div class="train enemy"><div class="train-front">🚆</div></div>');
    el.css("left", lanePositions[objectLane] + "%");
    $entities.append(el);
    objects.push({el, type, lane: objectLane, y: -120, checked: false});
  }
  function loop(now) {
    if (!running) return;
    const dt = Math.min((now - lastTime) / 16.67, 2.2); lastTime = now;
    score += Math.max(1, Math.round(speed * .09 * dt));
    speed = Math.min(baseSpeed + score / 260, baseSpeed + 4.5);
    spawnTimer += dt;
    if (spawnTimer > Math.max(27, 78 - speed * 5)) { spawnObject(); spawnTimer = 0; }
    const gameHeight = $game.height();
    objects.forEach(o => {
      o.y += speed * dt * (o.type === "coin" ? 1.05 : 1);
      o.el.css("top", o.y + "px");
      if (!o.checked && o.y > gameHeight - 160 && o.y < gameHeight - 45 && o.lane === lane) {
        o.checked = true;
        if (o.type === "coin") {
          coins++; score += 50; beep(880, .12); beep(1175, .16); o.y = gameHeight + 100;
        } else {
          endGame();
        }
      }
    });
    objects = objects.filter(o => { if (o.y > gameHeight + 80) { o.el.remove(); return false; } return true; });
    updateHud();
    if (running) animationId = requestAnimationFrame(loop);
  }
  function moveLeft(){ if (running) setLane(lane - 1); }
  function moveRight(){ if (running) setLane(lane + 1); }
  function speedUp(){ if (running) speed = Math.min(speed + .7, baseSpeed + 7); }
  function slowDown(){ if (running) speed = Math.max(speed - .7, 2); }

  $(document).on("keydown", function(e) {
    if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"," "].includes(e.key)) e.preventDefault();
    if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") moveLeft();
    if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") moveRight();
    if (e.key === "ArrowUp") speedUp();
    if (e.key === "ArrowDown") slowDown();
    if (e.key === " " || e.key.toLowerCase() === "p") { if (running) pauseGame(); else if (paused) resumeGame(); }
  });
  $("#leftBtn").on("click touchstart", function(e){e.preventDefault();moveLeft();});
  $("#rightBtn").on("click touchstart", function(e){e.preventDefault();moveRight();});
  $("#fasterBtn").on("click", speedUp); $("#slowerBtn").on("click", slowDown);
  $("#startBtn,#againBtn").on("click", startGame);
  $("#pauseBtn").on("click", function(){ if (running) pauseGame(); else if (paused) resumeGame(); });
  $("#resumeBtn").on("click", resumeGame);
  $("#soundBtn").on("click", function(){ soundOn = !soundOn; $(this).text(soundOn ? "🔊 Sound: ON" : "🔇 Sound: OFF"); if(soundOn) beep(660,.1); });
  // Swipe controls for phones.
  let touchX = null;
  $game.on("touchstart", e => { touchX = e.originalEvent.touches[0].clientX; });
  $game.on("touchend", e => {
    if (touchX === null) return;
    const dx = e.originalEvent.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 25) dx < 0 ? moveLeft() : moveRight();
    touchX = null;
  });
});