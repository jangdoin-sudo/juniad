window.JUNIAD = window.JUNIAD || {};
window.JUNIAD.games = window.JUNIAD.games || {};

window.JUNIAD.games.dino = (function createDinoGame() {
  const TEST_START_SCORE = 100000;
  let stopCurrent = null;

  function start(container) {
    stopCurrent?.();
    container.innerHTML = `
      <div class="screen-content dino-screen">
        <div class="dino-heading">
          <span>JUNIAD.EXE / DINO RUN</span>
          <span>SPACE = JUMP / ENTER = BOOST</span>
        </div>
        <canvas class="dino-canvas" width="640" height="250" aria-label="Dinosaur runner game"></canvas>
        <div class="dino-help">
          <button type="button" data-dino-start>START</button>
          <span data-dino-status>PRESS SPACE TO START</span>
          <button type="button" data-dino-exit>EXIT</button>
        </div>
      </div>
    `;

    const canvas = container.querySelector(".dino-canvas");
    const context = canvas.getContext("2d");
    const startButton = container.querySelector("[data-dino-start]");
    const exitButton = container.querySelector("[data-dino-exit]");
    const status = container.querySelector("[data-dino-status]");
    const floorY = 205;
    const dino = { x: 55, y: floorY - 42, width: 34, height: 42, velocityY: 0 };
    let obstacles = [];
    let score = 0;
    let best = Number(localStorage.getItem("juniad-dino-best") || 0);
    let speed = 5;
    let spawnDistance = 360;
    let running = false;
    let frame = 0;
    let animationId = 0;
    let disposed = false;
    let jumpsUsed = 0;
    let doubleJumpUnlocked = false;
    let rocketUnlocked = false;
    let rocketCharges = 0;
    let rocketChargeLevel = 0;
    let boostFrames = 0;
    let invincibleFrames = 0;
    let unlockNotice = null;
    const unlockQueue = [];

    function announceUnlock(title, detail) {
      unlockQueue.push({ title, detail, frames: 150 });
      if (!unlockNotice) unlockNotice = unlockQueue.shift();
    }

    function reset() {
      dino.y = floorY - dino.height;
      dino.velocityY = 0;
      obstacles = [];
      score = TEST_START_SCORE;
      speed = 5;
      spawnDistance = 360;
      running = true;
      jumpsUsed = 0;
      doubleJumpUnlocked = false;
      rocketUnlocked = false;
      rocketCharges = 0;
      rocketChargeLevel = 0;
      boostFrames = 0;
      invincibleFrames = 0;
      unlockNotice = null;
      unlockQueue.length = 0;
      window.dispatchEvent(new CustomEvent("juniad:game-start"));
      updateStatus();
      startButton.textContent = "RESTART";
    }

    function jump() {
      if (!running) {
        reset();
        return;
      }
      const grounded = dino.y >= floorY - dino.height - 1;
      if (grounded) {
        jumpsUsed = 1;
        dino.velocityY = -13.5;
      } else if (doubleJumpUnlocked && jumpsUsed < 2 && boostFrames === 0) {
        jumpsUsed = 2;
        dino.velocityY = -12.5;
      }
    }

    function boost() {
      if (!running || !rocketUnlocked || rocketCharges < 1 || boostFrames > 0) return;
      rocketCharges -= 1;
      boostFrames = 72;
      invincibleFrames = 150;
      dino.velocityY = -18;
      updateStatus();
    }

    function updateStatus() {
      const scoreText = `BEST ${String(best).padStart(5, "0")}`;
      if (rocketUnlocked) {
        status.textContent = `${scoreText} / ROCKET x${rocketCharges}`;
      } else if (doubleJumpUnlocked) {
        status.textContent = `${scoreText} / 2X JUMP`;
      } else {
        status.textContent = scoreText;
      }
    }

    function checkUnlocks() {
      if (!doubleJumpUnlocked && score >= 1000) {
        doubleJumpUnlocked = true;
        announceUnlock("DOUBLE JUMP UNLOCKED", "PRESS SPACE AGAIN IN THE AIR");
        updateStatus();
      }
      if (!rocketUnlocked && score >= 100000) {
        rocketUnlocked = true;
        rocketCharges = 1;
        rocketChargeLevel = Math.floor((score - 100000) / 1000);
        announceUnlock("ROCKET BOOST UNLOCKED", "PRESS ENTER TO LAUNCH");
        updateStatus();
      }
      if (rocketUnlocked) {
        const earnedLevel = Math.floor((score - 100000) / 1000);
        if (earnedLevel > rocketChargeLevel) {
          rocketCharges += earnedLevel - rocketChargeLevel;
          rocketChargeLevel = earnedLevel;
          updateStatus();
        }
      }
    }

    function addObstacle() {
      const width = 18 + Math.random() * 16;
      const height = 30 + Math.random() * 28;
      obstacles.push({ x: canvas.width + 20, width, height });
      spawnDistance = 340 + Math.random() * 260;
    }

    function collide(obstacle) {
      return invincibleFrames === 0
        && dino.x + dino.width - 6 > obstacle.x
        && dino.x + 6 < obstacle.x + obstacle.width
        && dino.y + dino.height - 4 > floorY - obstacle.height;
    }

    function drawDino() {
      const x = dino.x;
      const y = dino.y;
      context.save();
      if (invincibleFrames > 0 && frame % 6 < 3) {
        context.globalAlpha = 0.28;
      }
      context.fillStyle = "#9bffad";
      context.fillRect(x + 9, y, 21, 24);
      context.fillRect(x, y + 18, 27, 15);
      context.fillRect(x + 4, y + 32, 7, 10);
      context.fillRect(x + 20, y + 32, 7, 10);
      context.fillStyle = "#06100a";
      context.fillRect(x + 24, y + 6, 3, 3);
      if (boostFrames > 0) {
        context.fillStyle = frame % 6 < 3 ? "#ffe66b" : "#ff934f";
        context.beginPath();
        context.moveTo(x - 2, y + 22);
        context.lineTo(x - 28 - Math.random() * 10, y + 29);
        context.lineTo(x - 2, y + 34);
        context.closePath();
        context.fill();
      }
      if (invincibleFrames > 0) {
        context.strokeStyle = frame % 10 < 5 ? "#f8f29a" : "#8dfff2";
        context.lineWidth = 2;
        context.strokeRect(x - 5, y - 5, dino.width + 10, dino.height + 10);
      }
      context.restore();
    }

    function drawUnlockNotice() {
      if (!unlockNotice) return;
      const fade = Math.min(1, unlockNotice.frames / 18, (151 - unlockNotice.frames) / 18);
      context.save();
      context.globalAlpha = Math.max(0, fade);
      const boxWidth = 330;
      const boxX = (canvas.width - boxWidth) / 2;
      const boxY = 65;
      context.fillStyle = "rgba(5, 18, 10, 0.9)";
      context.fillRect(boxX, boxY, boxWidth, 54);
      context.strokeStyle = "#a8ffb7";
      context.lineWidth = 2;
      context.strokeRect(boxX, boxY, boxWidth, 54);
      context.textAlign = "center";
      context.fillStyle = "#d7ffdd";
      context.font = "700 16px 'JetBrains Mono', monospace";
      context.fillText(unlockNotice.title, canvas.width / 2, boxY + 22);
      context.fillStyle = "#72ad7e";
      context.font = "10px 'JetBrains Mono', monospace";
      context.fillText(unlockNotice.detail, canvas.width / 2, boxY + 41);
      context.restore();
    }

    function drawRocketMeter() {
      if (!rocketUnlocked) return;
      const progress = ((score - 100000) % 1000) / 1000;
      const x = 530;
      const y = 42;
      context.save();
      context.strokeStyle = rocketCharges > 0 ? "#f8f29a" : "#6d8e72";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x + 9, y);
      context.lineTo(x + 17, y + 11);
      context.lineTo(x + 9, y + 22);
      context.lineTo(x + 1, y + 11);
      context.closePath();
      context.stroke();
      context.fillStyle = "#08150c";
      context.fillRect(x + 26, y + 3, 70, 9);
      context.fillStyle = rocketCharges > 0 ? "#f8f29a" : "#74d889";
      context.fillRect(x + 26, y + 3, 70 * progress, 9);
      context.strokeStyle = "#6d8e72";
      context.strokeRect(x + 26, y + 3, 70, 9);
      context.fillStyle = rocketCharges > 0 ? "#f8f29a" : "#74d889";
      context.textAlign = "right";
      context.font = "700 10px 'JetBrains Mono', monospace";
      context.fillText(`ROCKET x${rocketCharges}`, x + 96, y + 28);
      context.fillStyle = "#72ad7e";
      context.font = "8px 'JetBrains Mono', monospace";
      context.fillText(rocketCharges > 0 ? "ENTER" : `${Math.floor(progress * 100)}%`, x + 96, y + 41);
      context.restore();
    }

    function draw() {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.strokeStyle = "#4eaa63";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(0, floorY + 1);
      context.lineTo(canvas.width, floorY + 1);
      context.stroke();

      context.fillStyle = "#74d889";
      obstacles.forEach(obstacle => {
        context.fillRect(obstacle.x, floorY - obstacle.height, obstacle.width, obstacle.height);
        context.fillRect(obstacle.x - 8, floorY - obstacle.height + 13, 9, 7);
        context.fillRect(obstacle.x + obstacle.width - 1, floorY - obstacle.height + 22, 9, 7);
      });
      drawDino();

      context.fillStyle = "#a8ffb7";
      context.font = "16px 'JetBrains Mono', monospace";
      context.fillText(`SCORE ${String(Math.floor(score)).padStart(5, "0")}`, 16, 24);
      context.fillStyle = "#579568";
      context.fillText(`HI ${String(best).padStart(5, "0")}`, 500, 24);
      drawRocketMeter();
      drawUnlockNotice();
    }

    function endGame() {
      running = false;
      best = Math.max(best, Math.floor(score));
      localStorage.setItem("juniad-dino-best", String(best));
      status.textContent = `GAME OVER / SCORE ${Math.floor(score)} / BEST ${best}`;
      startButton.textContent = "RETRY";
    }

    function update() {
      if (running) {
        frame += 1;
        const speedMultiplier = boostFrames > 0 ? 4 : 1;
        score += 0.12 * speedMultiplier;
        speed = 5 + Math.min(2.5, score / 1000);
        checkUnlocks();
        if (unlockNotice) {
          unlockNotice.frames -= 1;
          if (unlockNotice.frames <= 0) unlockNotice = unlockQueue.shift() || null;
        }
        if (invincibleFrames > 0) invincibleFrames -= 1;
        if (boostFrames > 0) {
          boostFrames -= 1;
          dino.velocityY += 0.16;
          dino.y = Math.max(34, dino.y + dino.velocityY);
        } else {
          dino.velocityY += 0.72;
          dino.y += dino.velocityY;
        }
        if (dino.y > floorY - dino.height) {
          dino.y = floorY - dino.height;
          dino.velocityY = 0;
          jumpsUsed = 0;
        }

        const travelSpeed = speed * speedMultiplier;
        spawnDistance -= travelSpeed;
        if (spawnDistance <= 0) addObstacle();
        obstacles.forEach(obstacle => { obstacle.x -= travelSpeed; });
        obstacles = obstacles.filter(obstacle => obstacle.x + obstacle.width > -10);
        if (obstacles.some(collide)) endGame();
      }
      draw();
      if (!disposed) animationId = requestAnimationFrame(update);
    }

    function onKeyDown(event) {
      if (event.code === "Space" || event.code === "ArrowUp") {
        event.preventDefault();
        jump();
      } else if (event.code === "Enter" || event.code === "NumpadEnter") {
        if (running && rocketUnlocked) {
          event.preventDefault();
          boost();
        }
      }
    }

    startButton.addEventListener("click", reset);
    exitButton.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("juniad:game-exit"));
    });
    canvas.addEventListener("pointerdown", jump);
    window.addEventListener("keydown", onKeyDown);
    draw();
    animationId = requestAnimationFrame(update);

    stopCurrent = () => {
      disposed = true;
      cancelAnimationFrame(animationId);
      window.removeEventListener("keydown", onKeyDown);
    };
  }

  function stop() {
    stopCurrent?.();
    stopCurrent = null;
  }

  return { start, stop };
})();
