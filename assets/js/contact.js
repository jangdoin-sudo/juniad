window.JUNIAD = window.JUNIAD || {};

(function createContactForm() {
  const modal = document.querySelector("[data-contact-modal]");
  const form = document.querySelector("[data-contact-form]");
  const status = document.querySelector("[data-contact-status]");
  const phone = modal.querySelector(".contact-phone");
  let submitted = false;
  let lastKey = "";
  let lastPressAt = 0;
  let lastTapIndex = 0;
  let uppercase = false;
  let activeField = null;
  let phoneMode = "contact";
  let menuIndex = 0;
  let snake = null;
  let audioContext = null;
  const menuItems = [
    { label: "CONTACT", action: () => setPhoneMode("contact") },
    { label: "ABOUT", action: () => setPhoneStatus("JUNIAD APP STUDIO / RETRO WEB TOOLS") },
    { label: "SNAKE", action: startSnake },
    { label: "GITHUB", action: () => window.open("https://github.com/jangdoin-sudo", "_blank", "noopener,noreferrer") },
    { label: "CLOSE", action: () => setOpen(false) }
  ];
  const multiTap = {
    "1": ".,?!1",
    "2": "abc2",
    "3": "def3",
    "4": "ghi4",
    "5": "jkl5",
    "6": "mno6",
    "7": "pqrs7",
    "8": "tuv8",
    "9": "wxyz9",
    "0": "0"
  };

  function currentField() {
    const focused = form.querySelector("input:focus, textarea:focus");
    if (focused) activeField = focused;
    return activeField || form.querySelector("input[name='name']");
  }

  function replaceLastCharacter(field, value) {
    if (field.selectionStart == null) {
      field.value = field.value.slice(0, -1) + value;
      return;
    }
    const start = field.selectionStart ?? field.value.length;
    const end = field.selectionEnd ?? start;
    field.setRangeText(value, Math.max(0, start - 1), end, "end");
  }

  function inputCharacter(key) {
    const field = currentField();
    const choices = multiTap[key];
    if (!choices || !field) return;
    field.focus();
    const now = Date.now();
    if (lastKey === key && now - lastPressAt < 900) {
      lastTapIndex = (lastTapIndex + 1) % choices.length;
      replaceLastCharacter(field, uppercase ? choices[lastTapIndex].toUpperCase() : choices[lastTapIndex]);
    } else {
      lastTapIndex = 0;
      const value = uppercase ? choices[0].toUpperCase() : choices[0];
      if (field.selectionStart == null) field.value += value;
      else {
        const start = field.selectionStart ?? field.value.length;
        field.setRangeText(value, start, start, "end");
      }
    }
    lastKey = key;
    lastPressAt = now;
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function moveToNextField() {
    const fields = [...form.querySelectorAll("input:not([type='hidden']), textarea")];
    const current = currentField();
    const next = fields[(fields.indexOf(current) + 1) % fields.length];
    if (next) {
      activeField = next;
      next.focus();
    }

    lastKey = "";
    lastTapIndex = 0;
  }

  function moveToPreviousField() {
    const fields = [...form.querySelectorAll("input:not([type='hidden']), textarea")];
    const current = currentField();
    const previous = fields[(fields.indexOf(current) - 1 + fields.length) % fields.length];
    if (previous) {
      activeField = previous;
      previous.focus();
    }
    lastKey = "";
    lastTapIndex = 0;
  }

  function setOpen(open) {
    modal.hidden = !open;
    document.body.classList.toggle("contact-modal-open", open);
    modal.classList.toggle("is-focused", open);
    if (open) {
      setPhoneMode("contact");
      window.setTimeout(() => form.querySelector("input[name='name']")?.focus(), 80);
    } else if (snake) {
      window.clearInterval(snake.timer);
      snake.canvas.remove();
      snake = null;
      phoneMode = "contact";
    }
  }

  function setPhoneStatus(message) {
    status.textContent = message;
    const menu = modal.querySelector(".phone-home-screen");
    if (menu) {
      const detail = document.createElement("small");
      detail.className = "phone-home-detail";
      detail.textContent = message;
      menu.appendChild(detail);
    }
  }

  function renderPhoneMenu() {
    let menu = modal.querySelector(".phone-home-screen");
    if (!menu) {
      menu = document.createElement("div");
      menu.className = "phone-home-screen";
      modal.querySelector(".phone-contact-screen").before(menu);
    }
    menu.innerHTML = `
      <strong>MENU</strong>
      ${menuItems.map((item, index) => `<div class="phone-home-item ${index === menuIndex ? "is-selected" : ""}">${index === menuIndex ? "▶ " : ""}${item.label}</div>`).join("")}
      <small>◀ ▶ SELECT</small>
    `;
  }

  function setPhoneMode(mode) {
    phoneMode = mode;
    const menu = modal.querySelector(".phone-home-screen");
    if (mode === "menu") {
      renderPhoneMenu();
      form.hidden = true;
    } else {
      menu?.remove();
      modal.querySelector(".phone-snake-screen")?.remove();
      form.hidden = false;
      window.setTimeout(() => currentField()?.focus(), 0);
    }

  }

  function startSnake() {
    phoneMode = "snake";
    modal.querySelector(".phone-home-screen")?.remove();
    form.hidden = true;
    const canvas = document.createElement("canvas");
    canvas.className = "phone-snake-screen";
    canvas.width = 240;
    canvas.height = 150;
    modal.querySelector(".contact-phone").appendChild(canvas);
    snake = {
      canvas,
      context: canvas.getContext("2d"),
      body: [{ x: 9, y: 7 }, { x: 8, y: 7 }, { x: 7, y: 7 }],
      food: { x: 15, y: 7 },
      direction: { x: 1, y: 0 },
      nextDirection: { x: 1, y: 0 },
      score: 0,
      running: false,
      timer: null
    };
    drawSnake();
  }

  function playPhoneTone(frequency, duration = 70, delay = 0, type = "square") {
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
      const start = audioContext.currentTime + delay / 1000;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration / 1000);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(start);
      oscillator.stop(start + duration / 1000);
    } catch {
      // Audio is optional and may be blocked by browser policy.
    }
  }

  function playSnakeStart() {
    playPhoneTone(660, 55);
    playPhoneTone(880, 70, 75);
  }

  function playSnakeEat() {
    playPhoneTone(1040, 45);
    playPhoneTone(1320, 45, 45);
  }

  function playSnakeCrash() {
    playPhoneTone(420, 180, 0, "sawtooth");
  }

  function drawSnake() {
    if (!snake) return;
    const size = 10;
    snake.context.fillStyle = "#aabf83";
    snake.context.fillRect(0, 0, snake.canvas.width, snake.canvas.height);
    snake.context.fillStyle = "#1f2d19";
    snake.body.forEach(part => snake.context.fillRect(part.x * size, part.y * size, size - 1, size - 1));
    snake.context.fillRect(snake.food.x * size + 2, snake.food.y * size + 2, size - 4, size - 4);
    snake.context.font = "700 9px 'JetBrains Mono', monospace";
    snake.context.fillText(`SCORE ${snake.score}`, 8, 145);
    snake.context.fillText(snake.running ? "" : "5 TO START / CLEAR TO MENU", 72, 145);
  }

  function toggleSnake() {
    if (!snake || snake.running) return;
    playSnakeStart();
    snake.running = true;
    snake.timer = window.setInterval(() => {
      snake.direction = snake.nextDirection;
      const head = { x: snake.body[0].x + snake.direction.x, y: snake.body[0].y + snake.direction.y };
      const columns = 24;
      const rows = 14;
      if (head.x < 0 || head.x >= columns || head.y < 0 || head.y >= rows || snake.body.some(part => part.x === head.x && part.y === head.y)) {
        window.clearInterval(snake.timer);
        snake.running = false;
        playSnakeCrash();
        drawSnake();
        return;
      }
      snake.body.unshift(head);
      if (head.x === snake.food.x && head.y === snake.food.y) {
        playSnakeEat();
        snake.score += 10;
        do {
          snake.food = { x: Math.floor(Math.random() * columns), y: Math.floor(Math.random() * rows) };
        } while (snake.body.some(part => part.x === snake.food.x && part.y === snake.food.y));
      } else {
        snake.body.pop();
      }
      drawSnake();
    }, 140);
  }

  document.querySelector("[data-contact-open]").addEventListener("click", event => {
    event.preventDefault();
    setOpen(true);
  });
  form.addEventListener("focusin", event => {
    if (event.target.matches("input, textarea")) activeField = event.target;
  });
  form.addEventListener("pointerdown", event => {
    if (event.target.matches("input, textarea")) {
      activeField = event.target;
      lastKey = "";
    }
  });
  phone.addEventListener("click", event => {
    if (!modal.hidden || event.target.closest("[data-contact-close]")) return;
    setOpen(true);
  });
  document.querySelectorAll("[data-contact-close]").forEach(button => {
    button.addEventListener("click", () => setOpen(false));
  });
  window.addEventListener("keydown", event => {
    if (event.key === "Escape" && !modal.hidden) setOpen(false);
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submitted) return;
    submitted = true;
    status.textContent = "TRANSMITTING...";
    const submitButton = form.querySelector("button[type='submit']");
    submitButton.disabled = true;
    try {
      const response = await fetch("https://formsubmit.co/ajax/jangdoin@gmail.com", {
        method: "POST",
        headers: { "Accept": "application/json" },
        body: new FormData(form)
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.success === "false" || result?.success === false) {
        throw new Error(`Submission failed: ${response.status}`);
      }
      status.textContent = "MESSAGE SENT";
      form.reset();
      window.setTimeout(() => setOpen(false), 1800);
    } catch (error) {
      console.warn("Could not send contact message:", error);
      status.textContent = "SEND FAILED / TRY AGAIN";
    } finally {
      submitButton.disabled = false;
      submitted = false;
    }
  });
  modal.querySelectorAll("[data-phone-key]").forEach(button => {
    button.addEventListener("mousedown", event => event.preventDefault());
    let pressStartedAt = 0;
    let longPress = false;
    const key = button.dataset.phoneKey;
    if (multiTap[key]) {
      button.addEventListener("pointerdown", () => {
        longPress = false;
        pressStartedAt = performance.now();
      });
      button.addEventListener("pointerup", () => {
        if (phoneMode === "snake") return;
        if (performance.now() - pressStartedAt < 450) return;
        longPress = true;
        const field = currentField();
        field.focus();
        if (field.selectionStart == null) field.value += key;
        else field.setRangeText(key, field.selectionStart, field.selectionStart, "end");
        field.dispatchEvent(new Event("input", { bubbles: true }));
        status.textContent = `NUMBER ${key}`;
        lastKey = "";
        lastTapIndex = 0;
      });
    }
    button.addEventListener("click", () => {
      if (longPress) {
        longPress = false;
        return;
      }
      const field = currentField();
      if (phoneMode === "snake") {
        if (key === "clear") {
          window.clearInterval(snake?.timer);
          snake?.canvas.remove();
          snake = null;
          setPhoneMode("menu");
          return;
        }
        if (key === "5") toggleSnake();
        if (key === "4" && snake.direction.x !== 1) snake.nextDirection = { x: -1, y: 0 };
        if (key === "2" && snake.direction.y !== 1) snake.nextDirection = { x: 0, y: -1 };
        if (key === "6" && snake.direction.x !== -1) snake.nextDirection = { x: 1, y: 0 };
        if (key === "8" && snake.direction.y !== -1) snake.nextDirection = { x: 0, y: 1 };
        return;
      }
      if (phoneMode === "menu") {
        if (key === "prev") {
          menuIndex = (menuIndex - 1 + menuItems.length) % menuItems.length;
          renderPhoneMenu();
        } else if (key === "next") {
          menuIndex = (menuIndex + 1) % menuItems.length;
          renderPhoneMenu();
        } else if (key === "menu") {
          menuItems[menuIndex].action();
        } else if (key === "clear") {
          setPhoneMode("contact");
        }
        return;
      }
      if (key === "menu") {
        menuIndex = 0;
        setPhoneMode("menu");
        return;
      }
      if (key === "clear") {
        const start = field.selectionStart;
        if (start == null) field.value = field.value.slice(0, -1);
        else if (start > 0) field.setRangeText("", start - 1, field.selectionEnd ?? start, "end");
        lastKey = "";
      } else if (key === "next") {
        moveToNextField();
        lastKey = "";
      } else if (key === "prev") {
        moveToPreviousField();
        lastKey = "";
      } else if (key === "*") {
        uppercase = !uppercase;
        status.textContent = uppercase ? "ABC" : "abc";
        lastKey = "";
      } else if (key === "#" || key === "0") {
        field.focus();
        const start = field.selectionStart;
        if (start == null) field.value += " ";
        else field.setRangeText(" ", start, start, "end");
        lastKey = "";
      } else {
        inputCharacter(key);
      }
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
  });
})();
