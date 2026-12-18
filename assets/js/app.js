window.JUNIAD = window.JUNIAD || {};

(function startJuniad() {
  const site = window.JUNIAD.site;
  const projects = window.JUNIAD.projects;
  const videos = window.JUNIAD.videos;
  const diskGrid = document.getElementById("diskGrid");
  const diskDrive = document.getElementById("diskDrive");
  const crtScreen = document.getElementById("crtScreen");
  const terminalForm = document.getElementById("terminalForm");
  const terminalInput = document.getElementById("terminalInput");
  const driveDiskName = document.getElementById("driveDiskName");
  const driveLed = document.getElementById("driveLed");
  const libraryTabs = document.querySelectorAll("[data-library-tab]");
  const tagSort = document.getElementById("tagSort");
  const promptLabel = terminalForm.querySelector("label");
  const diskInsertionLayer = document.getElementById("diskInsertionLayer");
  const workstation = document.querySelector(".computer-station");
  const library = document.querySelector(".disk-library");
  let selectedProject = null;
  let activeLibrary = "disk";
  let currentDrive = "C";
  let previousCrtMode = "boot";
  let currentPath = [];
  let adminMode = false;
  let pendingFormat = false;
  let matrixTimer = null;
  let formatTimer = null;

  const virtualDrives = {
    A: {
    type: "directory",
    children: {
      "PROJECTS": {
        type: "directory",
        children: Object.fromEntries(projects.map(project => [
          project.id.toUpperCase().replaceAll("-", "_") + ".EXE",
          { type: "file", project }
        ]))
      },
      "MUSIC": {
        type: "directory",
        children: Object.fromEntries([
          "01 A Night Of Dizzy Spells.mp3",
          "10 Arpanauts.mp3",
          "17 Behind the waterfall lies the beginning.mp3"
        ].map(file => [file.toUpperCase(), { type: "file", content: `${file} — Eric Skiff / Resistor Anthems` }]))
      },
      "README.TXT": {
        type: "file",
        content: "JUNIAD APP STUDIO\nInsert a disk or run a virtual DOS command.\nAll project files are read-only."
      },
      "AUTOEXEC.BAT": {
        type: "file",
        content: "@ECHO OFF\nVER\nDIR"
      },
      "DINO.EXE": {
        type: "file",
        action: "dino",
        content: "JUNIAD DINO RUNNER"
      }
    }
    },
    C: {
      type: "directory",
      children: {
        "JUNIAD": {
          type: "directory",
          children: {
            "CONFIG.SYS": {
              type: "file",
              content: "FILES=30\nBUFFERS=20\nDEVICE=JUNIAD.SYS\nSHELL=COMMAND.COM /P"
            },
            "SYSTEM.INF": {
              type: "file",
              content: "JUNIAD RETRO DOS 1.0.0\nSOUND=ON\nMUSIC=LOCAL\nDRIVE C: READ/WRITE SIMULATION"
            }
          }
        },
        "GAMES": {
          type: "directory",
          children: {
            "DINO.EXE": {
              type: "file",
              action: "dino",
              content: "JUNIAD DINO RUNNER\nRun DINO.EXE to start."
            },
            "README.TXT": {
              type: "file",
              content: "Try DINO.EXE.\nTry MATRIX.EXE.\nSome memories are not listed."
            },
            "MATRIX.EXE": {
              type: "file",
              action: "matrix",
              content: "WAKE UP"
            }
          }
        },
        "HIDDEN": {
          type: "directory",
          children: {
            "SECRET.TXT": {
              type: "file",
              content: "DINO, MATRIX, ABOUT, 1984, SECRET\nFORMAT C: is only a prank."
            }
          }
        },
        "AUTOEXEC.BAT": {
          type: "file",
          content: "@ECHO OFF\nVER\nDIR"
        },
        "README.TXT": {
          type: "file",
          content: "Welcome to C:\\\nUse DIR, CD GAMES, and DINO.EXE."
        }
      }
    }
  };

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function promptPath() {
    return `${currentDrive}:\\${currentPath.join("\\")}${currentPath.length ? "\\" : ""}>`;
  }

  function updatePrompt() {
    promptLabel.textContent = promptPath();
  }

  function getDirectory(path = currentPath) {
    let node = virtualDrives[currentDrive];
    for (const segment of path) {
      node = node.children?.[segment];
      if (!node || node.type !== "directory") return null;
    }
    return node;
  }

  function setSiteContent() {
    const profileLink = document.querySelector("[data-profile-link]");
    profileLink.href = site.profileUrl;
    profileLink.querySelector("[data-profile-label]").textContent = site.profileLabel;
    document.querySelector("[data-filter-count]").textContent = String(projects.length).padStart(2, "0");
  }

  function syncLibraryHeight() {
    library.style.setProperty("--station-height", `${Math.round(workstation.getBoundingClientRect().height)}px`);
  }

  function renderBootScreen() {
    stopMatrix();
    window.JUNIAD.games.dino.stop();
    previousCrtMode = "boot";
    crtScreen.innerHTML = `
      <div class="screen-content boot-screen">
        <p>JUNIAD BIOS v1.0.0</p>
        <p>Copyright (C) 2026 JUNIAD</p>
        <p>Memory test ........ 640K OK</p>
        <p>Disk controller .... ONLINE</p>
        <p>Visitors today ... <span data-visitor-today>${String(window.JUNIAD.visitorCounter?.getDaily() || 0).padStart(6, "0")}</span></p>
        <p>Visitors total ... <span data-visitor-total>${String(window.JUNIAD.visitorCounter?.getTotal() || 0).padStart(6, "0")}</span></p>
        <p class="screen-spacer">No disk mounted in DRIVE A:</p>
        <p>Select a disk from the library</p>
        <p>or drag one into the 3.25" drive.</p>
        <p class="screen-spacer">TYPE <strong>HELP</strong> FOR COMMANDS<span class="terminal-cursor"></span></p>
      </div>
    `;
    syncDirectPrompt();
  }

  window.addEventListener("juniad:visitors-ready", event => {
    const todayCounter = document.querySelector("[data-visitor-today]");
    const totalCounter = document.querySelector("[data-visitor-total]");
    if (todayCounter) todayCounter.textContent = String(event.detail.daily).padStart(6, "0");
    if (totalCounter) totalCounter.textContent = String(event.detail.total).padStart(6, "0");
  });

  function returnToBios() {
    stopFormat();
    stopMatrix();
    currentDrive = "C";
    currentPath = [];
    selectedProject = null;
    driveDiskName.textContent = "INSERT DISK";
    driveLed.classList.remove("reading");
    diskDrive.classList.remove("has-disk");
    updatePrompt();
    renderBootScreen();
  }

  function canAcceptDirectInput() {
    return !terminalInput.disabled
      && !crtScreen.classList.contains("is-dos-mode")
      && !crtScreen.querySelector(".dino-screen, .video-screen, iframe");
  }

  function syncDirectPrompt() {
    if (!canAcceptDirectInput()) return;
    crtScreen.classList.add("has-direct-input");
    let prompt = crtScreen.querySelector("[data-crt-direct-prompt]");
    if (!prompt) {
      prompt = document.createElement("p");
      prompt.className = "crt-direct-prompt";
      prompt.dataset.crtDirectPrompt = "";
      crtScreen.appendChild(prompt);
    }
    prompt.innerHTML = `${escapeHtml(promptPath())}${escapeHtml(terminalInput.value)}<span class="terminal-cursor"></span>`;
  }

  function clearDirectPrompt() {
    crtScreen.classList.remove("has-direct-input");
    crtScreen.querySelector("[data-crt-direct-prompt]")?.remove();
  }

  function ensureDirectPrompt() {
    if (!canAcceptDirectInput()) return;
    terminalInput.focus({ preventScroll: true });
    syncDirectPrompt();
  }

  function animateDiskInsertion(project, sourceElement) {
    const driveRect = diskDrive.getBoundingClientRect();
    const machineRect = document.querySelector(".retro-machine").getBoundingClientRect();
    const sourceRect = sourceElement?.querySelector(".disk-tab-art")?.getBoundingClientRect();
    const x = driveRect.left - machineRect.left + driveRect.width / 2 - 54;
    const y = driveRect.top - machineRect.top + driveRect.height - 10;
    const startX = sourceRect ? sourceRect.left - machineRect.left : x;
    const startY = sourceRect ? sourceRect.top - machineRect.top : y + 170;
    const diskIndex = project.diskArtIndex ?? project.artIndex ?? 0;

    diskInsertionLayer.innerHTML = `
      <div class="inserting-disk" style="--disk-start-x:${startX}px;--disk-start-y:${startY}px;--disk-end-x:${x}px;--disk-end-y:${y}px;">
        <img src="${window.JUNIAD.diskAssets[diskIndex % 4]}" alt="" />
      </div>
      <div class="drive-slot-mask" style="left:${x - 8}px;top:${y - 8}px;width:124px;height:${driveRect.height + 150}px;"></div>
    `;

    const animation = diskInsertionLayer.querySelector(".inserting-disk");
    return new Promise(resolve => {
      animation.addEventListener("animationend", () => {
        animation.remove();
        diskInsertionLayer.querySelector(".drive-slot-mask")?.remove();
        resolve();
      }, { once: true });
      window.setTimeout(resolve, 1100);
    });
  }

  async function insertDisk(project, sourceElement, announce = true) {
    await window.JUNIAD.userDisk.stop();
    if (diskInsertionLayer.classList.contains("is-inserting")) return;
    diskInsertionLayer.classList.add("is-inserting");
    await animateDiskInsertion(project, sourceElement);
    currentDrive = "A";
    currentPath = [];
    updatePrompt();
    diskInsertionLayer.classList.remove("is-inserting");
    selectedProject = project;
    driveDiskName.textContent = project.diskNo;
    driveLed.classList.add("reading");
    diskDrive.classList.add("has-disk");

    diskGrid.querySelectorAll(".disk-tab").forEach(tab => {
      tab.classList.toggle("is-inserted", tab.dataset.projectId === project.id);
    });

    renderProject(project);
    if (announce) terminalInput.focus();
    window.setTimeout(() => driveLed.classList.remove("reading"), 800);
  }

  function renderProject(project) {
    stopMatrix();
    window.JUNIAD.games.dino.stop();
    const development = project.status === "development";
    crtScreen.innerHTML = `
      <div class="screen-content project-screen">
        <div class="screen-command">A:\\&gt; LOAD ${escapeHtml(project.diskNo)}</div>
        <p class="screen-ok">DISK READ COMPLETE</p>
        <div class="screen-rule"></div>
        <p class="screen-kicker">${escapeHtml(project.diskNo)} // ${development ? "DEVELOPMENT" : "PUBLIC BUILD"}</p>
        <h2>${escapeHtml(project.title)}</h2>
        <p class="screen-description">${escapeHtml(project.description)}</p>
        <dl>
          <div><dt>CATEGORY</dt><dd>${project.category === "media" ? "AUDIO / VIDEO" : "SIMULATION / MATH"}</dd></div>
          <div><dt>HOST</dt><dd>${development ? "LOCAL PROJECT" : "WEB / CLIENT-SIDE"}</dd></div>
          <div><dt>STATUS</dt><dd>${development ? "NOT READY" : "READY TO RUN"}</dd></div>
        </dl>
        <div class="screen-actions">
          <button type="button" data-action="run" ${development ? "disabled" : ""}>${development ? "RUN UNAVAILABLE" : "[ RUN PROGRAM ]"}</button>
          <a href="${window.JUNIAD.safeHttpUrl(project.repoUrl)}" target="_blank" rel="noopener noreferrer">[ VIEW SOURCE ]</a>
        </div>
        <p class="screen-prompt">A:\\&gt; <span>RUN</span><span class="terminal-cursor"></span></p>
      </div>
    `;
    syncDirectPrompt();
  }

  function renderMessage(lines, isError = false) {
    stopFormat();
    stopMatrix();
    pendingFormat = false;
    window.JUNIAD.games.dino.stop();
    updatePrompt();
    crtScreen.innerHTML = `
      <div class="screen-content message-screen ${isError ? "screen-error" : ""}">
        ${lines.map(line => `<p>${escapeHtml(line) || "&nbsp;"}</p>`).join("")}
        <p class="screen-prompt">${escapeHtml(promptPath())}<span class="terminal-cursor"></span></p>
      </div>
    `;
    syncDirectPrompt();
  }

  function stopFormat() {
    window.clearInterval(formatTimer);
    formatTimer = null;
  }

  function runFakeFormat() {
    stopFormat();
    stopMatrix();
    window.JUNIAD.games.dino.stop();
    let progress = 0;
    crtScreen.innerHTML = `
      <div class="screen-content fake-format-screen">
        <p>Formatting drive C:...</p>
        <div class="fake-format-track"><span data-format-bar></span></div>
        <p data-format-progress>0% COMPLETE</p>
        <p class="fake-format-detail" data-format-detail>Reading allocation table...</p>
      </div>
    `;
    const bar = crtScreen.querySelector("[data-format-bar]");
    const progressLabel = crtScreen.querySelector("[data-format-progress]");
    const detail = crtScreen.querySelector("[data-format-detail]");
    const detailMessages = [
      "Reading allocation table...",
      "Checking sectors...",
      "Clearing fake clusters...",
      "Writing prank boot record...",
      "Verifying absolutely nothing..."
    ];
    formatTimer = window.setInterval(() => {
      progress = Math.min(100, progress + 1 + Math.floor(Math.random() * 5));
      bar.style.width = `${progress}%`;
      progressLabel.textContent = `${progress}% COMPLETE`;
      detail.textContent = detailMessages[Math.min(detailMessages.length - 1, Math.floor(progress / 20))];
      if (progress < 100) return;
      stopFormat();
      window.setTimeout(() => {
        if (!crtScreen.querySelector(".fake-format-screen")) return;
        renderMessage([
          "Formatting C: ........ 100%",
          "DELETE ALL YOUR PRIVACY? CANCELLED.",
          "",
          "Nice try. Drive C: is write-protected.",
          "Your files are safe."
        ]);
      }, 500);
    }, 90);
  }

  function stopMatrix() {
    window.clearInterval(matrixTimer);
    matrixTimer = null;
    crtScreen.querySelector(".matrix-screen")?.remove();
  }

  function showMatrix() {
    window.JUNIAD.games.dino.stop();
    stopMatrix();
    pendingFormat = false;
    updatePrompt();
    crtScreen.innerHTML = `
      <div class="matrix-screen" aria-label="Matrix terminal effect">
        <div class="matrix-streams" data-matrix-streams></div>
        <p>WAKE UP, JUNIAD...</p>
        <small>TYPE CLS TO EXIT</small>
      </div>
    `;
    const streams = crtScreen.querySelector("[data-matrix-streams]");
    const glyphs = "01JUNIADアイウエオカキクケコ";
    const draw = () => {
      streams.innerHTML = Array.from({ length: 44 }, () => {
        const length = 8 + Math.floor(Math.random() * 18);
        return `<span style="--fall-delay:${Math.random() * -4}s;--fall-duration:${2.5 + Math.random() * 3}s">${Array.from({ length }, () => glyphs[Math.floor(Math.random() * glyphs.length)]).join("")}</span>`;
      }).join("");
    };
    draw();
    matrixTimer = window.setInterval(draw, 3800);
  }

  function show1984() {
    stopMatrix();
    window.JUNIAD.games.dino.stop();
    crtScreen.innerHTML = `
      <div class="screen-content mac-1984-screen">
        <div class="mac-1984-face">:)</div>
        <p>WELCOME TO JUNIAD.</p>
        <p>JANUARY 24, 1984</p>
        <p class="mac-1984-progress"><span></span></p>
        <small>THE REST IS PERSONAL COMPUTER HISTORY.</small>
      </div>
    `;
  }

  function showSecret() {
    const found = localStorage.getItem("juniad-secret-disk") === "1";
    localStorage.setItem("juniad-secret-disk", "1");
    renderMessage([
      found ? "SECRET DISK ALREADY DISCOVERED" : "SECRET DISK DISCOVERED!",
      "",
      "DINO.EXE              UNLOCKED",
      "BACKGROUND MUSIC      ONLINE",
      "CURIOUS USER STATUS   EXCELLENT",
      "",
      "SOME DISKS ARE MEANT TO BE HIDDEN."
    ]);
  }

  function resolveDirectory(argument) {
    if (!argument) return { path: currentPath };
    if (argument === "\\" || argument === "/") return { path: [] };
    const driveMatch = argument.match(/^([AC]):/i);
    const targetDrive = driveMatch?.[1].toUpperCase() || currentDrive;
    if (!virtualDrives[targetDrive]) return null;
    const cleaned = argument.replace(/^[AC]:/i, "").replaceAll("/", "\\").replace(/\\+$/, "");
    let nextPath = cleaned.startsWith("\\") ? [] : [...currentPath];
    const absolute = Boolean(driveMatch || cleaned.startsWith("\\"));
    const previousDrive = currentDrive;
    if (driveMatch) currentDrive = targetDrive;
    if (absolute) nextPath = [];

    for (const part of cleaned.split("\\").filter(Boolean)) {
      if (part === ".") continue;
      if (part === "..") {
        nextPath.pop();
        continue;
      }
      const directory = getDirectory(nextPath);
      const name = Object.keys(directory?.children || {}).find(key => key.toUpperCase() === part.toUpperCase());
      if (!name || directory.children[name].type !== "directory") {
        currentDrive = previousDrive;
        return null;
      }
      nextPath.push(name);
    }
    return { path: nextPath };
  }

  function directoryListing(path = currentPath) {
    const directory = getDirectory(path);
    if (!directory) return ["Directory not found."];
    const entries = Object.entries(directory.children);
    return [
      `Directory of ${promptPath().slice(0, -1)}`,
      "",
      ...entries.map(([name, item]) => {
        if (item.type === "directory") return `${name.padEnd(24)} <DIR>`;
        const size = item.content?.length || 1024;
        return `${name.padEnd(24)} ${String(size).padStart(7)} bytes`;
      }),
      "",
      `${entries.filter(([, item]) => item.type === "file").length} File(s)`,
      `${entries.filter(([, item]) => item.type === "directory").length} Dir(s)`
    ];
  }

  function findFile(argument) {
    const normalized = argument.replaceAll("/", "\\");
    const parts = normalized.split("\\").filter(Boolean);
    const fileName = parts.pop() || "";
    const folder = normalized.includes("\\")
      ? resolveDirectory(parts.join("\\"))
      : { path: currentPath };
    const previousDrive = currentDrive;
    const driveMatch = argument.match(/^([AC]):/i);
    if (driveMatch) currentDrive = driveMatch[1].toUpperCase();
    const directory = folder && getDirectory(folder.path);
    const key = Object.keys(directory?.children || {}).find(name => name.toUpperCase() === fileName.toUpperCase());
    const file = key ? directory.children[key] : null;
    currentDrive = previousDrive;
    return file;
  }

  function treeLines(path = currentPath, prefix = "") {
    const directory = getDirectory(path);
    const lines = [];
    Object.entries(directory?.children || {}).forEach(([name, item]) => {
      lines.push(`${prefix}${item.type === "directory" ? "├─" : "│ "} ${name}`);
      if (item.type === "directory") lines.push(...treeLines([...path, name], `${prefix}│  `));
    });
    return lines;
  }

  function runSelected() {
    if (!selectedProject) {
      renderMessage(["No disk mounted.", "Drag a project disk into DRIVE A: first."], true);
      return;
    }

    if (selectedProject.status === "development") {
      renderMessage(["Program is still in development.", "View SOURCE for the latest build status."], true);
      return;
    }

    renderMessage([`Executing ${selectedProject.title}...`, "Opening program in a new browser tab."]);
    const launchUrl = window.JUNIAD.safeHttpUrl(selectedProject.launchUrl);
    if (launchUrl === "#") {
      renderMessage(["Launch URL blocked.", "Only HTTP and HTTPS addresses are allowed."], true);
      return;
    }
    window.open(launchUrl, "_blank", "noopener,noreferrer");
  }

  function launchDino() {
    window.JUNIAD.games.dino.start(crtScreen);
    renderLibrary();
  }

  function ejectDisk() {
    selectedProject = null;
    driveDiskName.textContent = "INSERT DISK";
    diskDrive.classList.remove("has-disk");
    currentDrive = "C";
    currentPath = [];
    updatePrompt();
    diskGrid.querySelectorAll(".disk-tab").forEach(tab => tab.classList.remove("is-inserted"));
    renderBootScreen();
  }

  function getLibraryItems() {
    if (activeLibrary === "video") return videos;
    if (activeLibrary === "user") return [];
    return projects.filter(project => project.library !== "video");
  }

  function renderLibrary() {
    if (activeLibrary === "user") {
      tagSort.innerHTML = '<option value="all">LOCAL FILES</option>';
      document.querySelector("[data-filter-count]").textContent = "DB";
      window.JUNIAD.userDisk.renderPanel(diskGrid, crtScreen, returnToBios);
      return;
    }
    const items = getLibraryItems();
    const tags = [...new Set(items.flatMap(project => project.tags || [project.category]))].sort();
    const selectedTag = tagSort.value;

    tagSort.innerHTML = [
      '<option value="all">ALL ITEMS</option>',
      ...tags.map(tag => `<option value="${tag}">${tag.toUpperCase()}</option>`)
    ].join("");
    tagSort.value = tags.includes(selectedTag) ? selectedTag : "all";

    const visible = tagSort.value === "all"
      ? items
      : items.filter(project => (project.tags || [project.category]).includes(tagSort.value));

    diskGrid.innerHTML = activeLibrary === "video"
      ? window.JUNIAD.widgets.videoGrid(visible)
      : window.JUNIAD.widgets.diskGrid(visible);
    document.querySelector("[data-filter-count]").textContent = String(visible.length).padStart(2, "0");
    diskGrid.dataset.empty = visible.length === 0 ? "true" : "false";
    if (visible.length === 0) {
      diskGrid.innerHTML = '<p class="library-empty">NO ITEMS IN THIS LIBRARY</p>';
    }
    if (adminMode) {
      diskGrid.insertAdjacentHTML("beforeend", `
        <div class="admin-library-actions">
          <button type="button" data-admin-add="${activeLibrary === "video" ? "video" : "disk"}">+ ADD ${activeLibrary === "video" ? "VIDEO" : "DISK"}</button>
          <button type="button" data-admin-export="${activeLibrary === "video" ? "video" : "disk"}">EXPORT ${activeLibrary === "video" ? "VIDEO-DATA.JS" : "PROJECT-DATA.JS"}</button>
        </div>
      `);
    }
  }

  function setAdminMode(enabled) {
    adminMode = enabled;
    document.body.classList.toggle("is-admin-mode", enabled);
    renderMessage(enabled
      ? ["ADMIN MODE ENABLED", "Double-click a main disk to edit local content.", "This mode is not an authentication boundary."]
      : ["ADMIN MODE DISABLED", "Local content editor locked."]);
  }

  async function openMainDiskEditor(project, isNew = false) {
    const isBuiltIn = Boolean(window.JUNIAD.mainDiskLibrary.getDefault(project.id, "disk"));
    document.querySelector(".main-disk-settings-modal")?.remove();
    const modal = document.createElement("section");
    modal.className = "main-disk-settings-modal";
    modal.innerHTML = `
      <div class="main-disk-settings-dialog" role="dialog" aria-modal="true" aria-label="${escapeHtml(project.title)} settings">
        <div class="dos-settings-dialog-header">
          <span>MAIN DISK SETTINGS</span>
          <button type="button" data-main-disk-close>×</button>
        </div>
        <div class="main-disk-editor-preview">
          <img src="${escapeHtml(project.thumbnailDataUrl || window.JUNIAD.diskAssets[project.diskArtIndex || 0])}" alt="" data-main-disk-preview />
        </div>
        <label>DISK LABEL<input type="text" maxlength="12" value="${escapeHtml(project.diskNo)}" data-main-disk-field="diskNo" /></label>
        <label>TITLE<input type="text" maxlength="48" value="${escapeHtml(project.title)}" data-main-disk-field="title" /></label>
        <label>DESCRIPTION<textarea rows="3" maxlength="180" data-main-disk-field="description">${escapeHtml(project.description)}</textarea></label>
        <label>LAUNCH URL<input type="url" value="${escapeHtml(project.launchUrl)}" data-main-disk-field="launchUrl" /></label>
        <label>SOURCE URL<input type="url" value="${escapeHtml(project.repoUrl)}" data-main-disk-field="repoUrl" /></label>
        <label>DISK COLOR
          <select data-main-disk-field="diskArtIndex">
            ${["AMBER", "GREEN", "RED", "PURPLE"].map((name, index) =>
              `<option value="${index}" ${index === project.diskArtIndex ? "selected" : ""}>${name}</option>`
            ).join("")}
          </select>
        </label>
        <label class="main-disk-upload">
          CUSTOM DISK IMAGE
          <input type="file" accept="image/png,image/jpeg,image/webp" data-main-disk-image />
        </label>
        <div class="main-disk-editor-actions">
          <button type="button" data-main-disk-remove-image>REMOVE IMAGE</button>
          <button type="button" data-main-disk-reset>${isNew ? "CANCEL" : isBuiltIn ? "RESET DEFAULT" : "REMOVE DISK"}</button>
          <button type="button" data-main-disk-save>SAVE</button>
        </div>
        <p class="user-disk-note">기본 디스크는 임베디드 데이터로 유지되고, 변경값은 이 브라우저에만 저장됩니다.</p>
      </div>
    `;
    document.body.appendChild(modal);
    const preview = modal.querySelector("[data-main-disk-preview]");
    let thumbnailDataUrl = project.thumbnailDataUrl || "";

    const close = () => modal.remove();
    modal.querySelector("[data-main-disk-close]").addEventListener("click", close);
    modal.addEventListener("click", event => {
      if (event.target === modal) close();
    });
    modal.querySelector("[data-main-disk-field='diskArtIndex']").addEventListener("change", event => {
      if (!thumbnailDataUrl) preview.src = window.JUNIAD.diskAssets[Number(event.target.value)];
    });
    modal.querySelector("[data-main-disk-image]").addEventListener("change", event => {
      const file = event.target.files?.[0];
      if (!file) return;
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return;
      if (file.size > 3 * 1024 * 1024) {
        event.target.value = "";
        return;
      }
      const reader = new FileReader();
      reader.addEventListener("load", () => {
        thumbnailDataUrl = String(reader.result);
        preview.src = thumbnailDataUrl;
      }, { once: true });
      reader.readAsDataURL(file);
    });
    modal.querySelector("[data-main-disk-remove-image]").addEventListener("click", () => {
      thumbnailDataUrl = "";
      preview.src = window.JUNIAD.diskAssets[Number(modal.querySelector("[data-main-disk-field='diskArtIndex']").value)];
    });
    modal.querySelector("[data-main-disk-reset]").addEventListener("click", async () => {
      if (isNew) {
        close();
        return;
      }
      await window.JUNIAD.mainDiskLibrary.reset(project.id);
      close();
      renderLibrary();
      if (selectedProject?.id === project.id) renderProject(project);
    });
    modal.querySelector("[data-main-disk-save]").addEventListener("click", async () => {
      const values = {};
      modal.querySelectorAll("[data-main-disk-field]").forEach(control => {
        values[control.dataset.mainDiskField] = control.dataset.mainDiskField === "diskArtIndex"
          ? Number(control.value)
          : control.value.trim();
      });
      if (window.JUNIAD.safeHttpUrl(values.launchUrl) === "#") {
        modal.querySelector("[data-main-disk-field='launchUrl']").focus();
        return;
      }
      if (window.JUNIAD.safeHttpUrl(values.repoUrl) === "#") {
        modal.querySelector("[data-main-disk-field='repoUrl']").focus();
        return;
      }
      Object.assign(project, values, { thumbnailDataUrl });
      if (isNew) projects.push(project);
      await window.JUNIAD.mainDiskLibrary.save(project, "disk");
      close();
      renderLibrary();
      if (selectedProject?.id === project.id) renderProject(project);
    });
  }

  function openVideoEditor(video, isNew = false) {
    const isBuiltIn = Boolean(window.JUNIAD.mainDiskLibrary.getDefault(video.id, "video"));
    document.querySelector(".main-disk-settings-modal")?.remove();
    const modal = document.createElement("section");
    modal.className = "main-disk-settings-modal";
    modal.innerHTML = `
      <div class="main-disk-settings-dialog" role="dialog" aria-modal="true" aria-label="Video settings">
        <div class="dos-settings-dialog-header">
          <span>VIDEO LIBRARY SETTINGS</span>
          <button type="button" data-main-video-close>×</button>
        </div>
        <label>TITLE<input type="text" maxlength="64" value="${escapeHtml(video.title)}" data-main-video-field="title" /></label>
        <label>YOUTUBE URL<input type="url" value="${escapeHtml(video.url)}" data-main-video-field="url" /></label>
        <label>TAGS<input type="text" value="${escapeHtml((video.tags || []).join(", "))}" data-main-video-field="tags" /></label>
        <label>ORDER<input type="number" min="0" step="10" value="${video.order || 10}" data-main-video-field="order" /></label>
        <div class="main-disk-editor-actions">
          <button type="button" data-main-video-delete>${isNew ? "CANCEL" : isBuiltIn ? "RESET DEFAULT" : "REMOVE VIDEO"}</button>
          <button type="button" data-main-video-save>SAVE VIDEO</button>
        </div>
        <p class="user-disk-note">저장 후 EXPORT VIDEO-DATA.JS로 원본 기본 파일을 내려받을 수 있습니다.</p>
      </div>
    `;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelector("[data-main-video-close]").addEventListener("click", close);
    modal.addEventListener("click", event => {
      if (event.target === modal) close();
    });
    modal.querySelector("[data-main-video-delete]").addEventListener("click", async () => {
      if (!isNew) await window.JUNIAD.mainDiskLibrary.reset(video.id, "video");
      close();
      renderLibrary();
    });
    modal.querySelector("[data-main-video-save]").addEventListener("click", async () => {
      const next = {};
      modal.querySelectorAll("[data-main-video-field]").forEach(control => {
        next[control.dataset.mainVideoField] = control.dataset.mainVideoField === "tags"
          ? control.value.split(",").map(tag => tag.trim()).filter(Boolean)
          : control.dataset.mainVideoField === "order"
            ? Number(control.value)
            : control.value.trim();
      });
      Object.assign(video, next);
      try {
        window.JUNIAD.mainDiskLibrary.normalizeVideo(video);
      } catch (error) {
        modal.querySelector("[data-main-video-field='url']").focus();
        return;
      }
      if (isNew) videos.push(video);
      await window.JUNIAD.mainDiskLibrary.save(video, "video");
      close();
      renderLibrary();
    });
  }

  async function playVideo(video) {
    await window.JUNIAD.userDisk.stop();
    window.JUNIAD.games.dino.stop();
    previousCrtMode = "boot";
    crtScreen.dataset.videoId = video.id;
    crtScreen.innerHTML = `
      <div class="screen-content video-screen">
        <div class="video-stage">
          <img src="${escapeHtml(video.thumbnailUrl)}" alt="${escapeHtml(video.title)}" />
          <button type="button" class="crt-video-play" data-video-action="play">▶ PLAY VIDEO</button>
        </div>
        <div class="video-controls">
          <button type="button" data-video-action="back">← BACK</button>
          <button type="button" data-video-action="fullscreen">[ FULLSCREEN ]</button>
          <a href="${window.JUNIAD.safeHttpUrl(video.url)}" target="_blank" rel="noopener noreferrer">[ YOUTUBE ↗ ]</a>
        </div>
      </div>
    `;
  }

  libraryTabs.forEach(tab => {
    tab.addEventListener("click", () => {
      activeLibrary = tab.dataset.libraryTab;
      libraryTabs.forEach(candidate => {
        const active = candidate === tab;
        candidate.classList.toggle("is-active", active);
        candidate.setAttribute("aria-selected", String(active));
      });
      renderLibrary();
    });
  });

  tagSort.addEventListener("change", renderLibrary);
  renderLibrary();
  window.JUNIAD.mainDiskLibrary.load()
    .then(() => {
      setSiteContent();
      renderLibrary();
    })
    .catch(error => console.warn("Could not load main disk customizations:", error));

  diskGrid.addEventListener("click", event => {
    const add = event.target.closest("[data-admin-add]");
    if (add) {
      if (add.dataset.adminAdd === "video") {
        openVideoEditor({
          id: `video-local-${Date.now()}`,
          title: "NEW VIDEO",
          url: "https://youtu.be/dQw4w9WgXcQ",
          tags: ["local"],
          order: (videos.at(-1)?.order || 0) + 10
        }, true);
      } else {
        openMainDiskEditor({
          id: `disk-local-${Date.now()}`,
          diskNo: `DISK ${String(projects.length + 1).padStart(2, "0")}`,
          title: "NEW DISK",
          category: "media",
          library: "disk",
          tags: ["utility"],
          status: "live",
          glowColor: "rgba(228, 174, 60, 0.28)",
          diskArtIndex: 0,
          artwork: "custom",
          description: "",
          launchUrl: "https://",
          repoUrl: "https://github.com/jangdoin-sudo",
          featured: false,
          order: (projects.at(-1)?.order || 0) + 10,
          thumbnailDataUrl: ""
        }, true);
      }
      return;
    }
    const exportButton = event.target.closest("[data-admin-export]");
    if (exportButton) {
      window.JUNIAD.mainDiskLibrary.exportSource(exportButton.dataset.adminExport);
      return;
    }
    const videoTab = event.target.closest("[data-video-id]");
    if (videoTab) {
      const video = videos.find(item => item.id === videoTab.dataset.videoId);
      if (video) playVideo(video);
      return;
    }

    const tab = event.target.closest(".disk-tab");
    if (!tab) return;
    const project = projects.find(item => item.id === tab.dataset.projectId);
    if (project) insertDisk(project, tab);
  });

  diskGrid.addEventListener("dblclick", event => {
    if (!adminMode) return;
    const projectTab = event.target.closest("[data-project-id]");
    if (projectTab) {
      const project = projects.find(item => item.id === projectTab.dataset.projectId);
      if (project) openMainDiskEditor(project);
      return;
    }
    const videoTab = event.target.closest("[data-video-id]");
    if (videoTab) {
      const video = videos.find(item => item.id === videoTab.dataset.videoId);
      if (video) openVideoEditor(video);
    }
  });

  diskGrid.addEventListener("dragstart", event => {
    const tab = event.target.closest(".disk-tab");
    if (!tab) return;
    event.dataTransfer.effectAllowed = "copy";
    event.dataTransfer.setData("text/plain", tab.dataset.projectId);
    tab.classList.add("is-dragging");
    diskDrive.classList.add("is-ready");
  });

  diskGrid.addEventListener("dragend", event => {
    event.target.closest(".disk-tab")?.classList.remove("is-dragging");
    diskDrive.classList.remove("is-ready", "is-over");
  });

  diskDrive.addEventListener("dragover", event => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    diskDrive.classList.add("is-over");
  });

  diskDrive.addEventListener("dragleave", () => diskDrive.classList.remove("is-over"));
  diskDrive.addEventListener("drop", event => {
    event.preventDefault();
    const project = projects.find(item => item.id === event.dataTransfer.getData("text/plain"));
    diskDrive.classList.remove("is-ready", "is-over");
    if (project) insertDisk(project, diskGrid.querySelector(`[data-project-id="${project.id}"]`));
  });

  crtScreen.addEventListener("click", event => {
    if (event.target.closest("[data-action='run']")) runSelected();
    const action = event.target.closest("[data-video-action]")?.dataset.videoAction;
    if (action === "back") renderBootScreen();
    if (action === "play") {
      const stage = crtScreen.querySelector(".video-stage");
      const activeId = crtScreen.dataset.videoId;
      const video = videos.find(item => item.id === activeId);
      if (!stage || !video) return;
      stage.innerHTML = `
        <iframe
          id="crtVideoFrame"
          src="${video.embedUrl}"
          title="${video.title}"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
          allowfullscreen
          referrerpolicy="strict-origin-when-cross-origin"
        ></iframe>
      `;
      window.dispatchEvent(new CustomEvent("juniad:video-start"));
    }
    if (action === "fullscreen") {
      const target = crtScreen.querySelector("#crtVideoFrame") || crtScreen.querySelector(".video-stage");
      target?.requestFullscreen().catch(() => {});
    }
  });

  window.addEventListener("juniad:game-exit", () => {
    window.JUNIAD.games.dino.stop();
    returnToBios();
  });

  terminalForm.addEventListener("submit", event => {
    event.preventDefault();
    clearDirectPrompt();
    const rawCommand = terminalInput.value.trim();
    const [rawName = "", ...args] = rawCommand.split(/\s+/);
    const command = rawName.toUpperCase();
    const argument = rawCommand.slice(rawName.length).trim();
    terminalInput.value = "";

    const commandFile = findFile(command);

    if (command === "A:" || command === "C:") {
      currentDrive = command[0];
      currentPath = [];
      updatePrompt();
      renderMessage([`Drive changed to ${currentDrive}:`]);
    } else if (pendingFormat && command === "Y") {
      pendingFormat = false;
      runFakeFormat();
    } else if (pendingFormat && command === "N") {
      pendingFormat = false;
      renderMessage(["Format cancelled."]);
    } else if (command === "RUN") {
      runSelected();
    } else if (command === "DINO") {
      launchDino();
    } else if (command === "MATRIX") {
      showMatrix();
    } else if (command === "ABOUT") {
      renderMessage([
        "JUNIAD APP STUDIO",
        "Developer: jangdoin-sudo",
        "Retro browser workstation / 2026",
        "Build 1.0.0",
        "",
        "Designed for curiosity, disks and late-night experiments."
      ]);
    } else if (command === "1984") {
      show1984();
    } else if (command === "SECRET") {
      showSecret();
    } else if (rawCommand.toUpperCase().replace(/\s+/g, "") === "FORMATC:") {
      window.JUNIAD.games.dino.stop();
      stopMatrix();
      pendingFormat = true;
      renderMessage([
        "WARNING: Formatting destroys all data on drive C:.",
        "This is only a virtual prank command.",
        "Proceed? (Y/N)"
      ]);
      pendingFormat = true;
    } else if (commandFile?.action === "dino") {
      launchDino();
    } else if (commandFile?.action === "matrix") {
      showMatrix();
    } else if (command === "CLS" || command === "CLEAR") {
      pendingFormat = false;
      stopMatrix();
      window.JUNIAD.games.dino.stop();
      crtScreen.innerHTML = `<div class="screen-content"></div>`;
      syncDirectPrompt();
    } else if (command === "DIR" || command === "LS") {
      renderMessage(directoryListing());
    } else if (command === "CD") {
      if (!argument) {
        renderMessage([promptPath().slice(0, -1)]);
        return;
      }
      const resolved = resolveDirectory(argument);
      if (!resolved) renderMessage([`The system cannot find the path specified: ${argument}`], true);
      else {
        currentPath = resolved.path;
        updatePrompt();
        renderMessage([`Current directory: ${promptPath().slice(0, -1)}`]);
      }
    } else if (command === "CD..") {
      currentPath.pop();
      updatePrompt();
      renderMessage([promptPath().slice(0, -1)]);
    } else if (command === "CD\\") {
      currentPath = [];
      updatePrompt();
      renderMessage([`Current directory: ${currentDrive}:\\`]);
    } else if (command === "PWD") {
      renderMessage([promptPath().slice(0, -1)]);
    } else if (command === "TREE") {
      renderMessage([promptPath().slice(0, -1), ...treeLines()]);
    } else if (command === "TYPE" || command === "CAT") {
      const file = findFile(argument);
      if (!argument) renderMessage(["File name required. Usage: TYPE filename"], true);
      else if (!file || file.type !== "file") renderMessage(["File not found."], true);
      else if (file.project) renderProject(file.project);
      else renderMessage((file.content || "").split("\n"));
    } else if (command === "ECHO") {
      renderMessage([argument]);
    } else if (command === "VER") {
      renderMessage(["JUNIAD Retro DOS", "Version 1.0.0 / Browser Station"]);
    } else if (command === "DATE") {
      renderMessage([new Date().toLocaleDateString("ko-KR")]);
    } else if (command === "TIME") {
      renderMessage([new Date().toLocaleTimeString("ko-KR")]);
    } else if (command === "HELP" || command === "?") {
      renderMessage([
        "AVAILABLE COMMANDS",
        "DIR ........ list files and directories",
        "CD path .... change directory (CD.., CD\\)",
        "TREE ....... show directory tree",
        "TYPE file .. display a virtual file",
        "CLS ........ clear screen",
        "ECHO text .. display text",
        "VER ........ show system version",
        "RUN .... launch mounted disk",
        "EJECT .. remove current disk",
        "LIST ... show loaded disk title",
        "HELP ... command list"
      ]);
    } else if (command === "EJECT") {
      ejectDisk();
    } else if (command === "LIST") {
      renderMessage([selectedProject ? selectedProject.title : "No disk mounted."]);
    } else if (selectedProject && command === "OPEN") {
      runSelected();
    } else {
      renderMessage([`Bad command or file name: ${rawCommand || "(empty)"}`, "Type HELP for available commands."], true);
    }
  });

  terminalInput.addEventListener("input", event => {
    const asciiOnly = event.target.value.replace(/[^\x20-\x7E]/g, "");
    if (event.target.value !== asciiOnly) {
      const cursor = Math.max(0, event.target.selectionStart - (event.target.value.length - asciiOnly.length));
      event.target.value = asciiOnly;
      event.target.setSelectionRange(cursor, cursor);
    }
    syncDirectPrompt();
  });
  terminalInput.addEventListener("compositionend", () => {
    terminalInput.value = terminalInput.value.replace(/[^\x20-\x7E]/g, "");
    syncDirectPrompt();
  });
  terminalInput.addEventListener("focus", syncDirectPrompt);
  terminalInput.addEventListener("blur", () => {
    if (!terminalInput.value) syncDirectPrompt();
  });
  crtScreen.addEventListener("click", event => {
    if (!canAcceptDirectInput() || event.target.closest("button, a, input, select, textarea")) return;
    ensureDirectPrompt();
  });

  document.querySelectorAll(".header-links .is-disabled").forEach(link => {
    link.addEventListener("click", event => event.preventDefault());
  });

  setSiteContent();
  updatePrompt();
  renderBootScreen();
  syncLibraryHeight();
  window.addEventListener("resize", syncLibraryHeight);
  const localAdminRequested = new URLSearchParams(location.search).get("admin") === "1";
  const localHost = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  if (localAdminRequested && localHost) {
    setAdminMode(true);
  }
})();
