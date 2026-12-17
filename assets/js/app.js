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
  let previousCrtMode = "boot";
  let currentPath = [];

  const virtualDrive = {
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
    return `A:\\${currentPath.join("\\")}${currentPath.length ? "\\" : ""}>`;
  }

  function updatePrompt() {
    promptLabel.textContent = promptPath();
  }

  function getDirectory(path = currentPath) {
    let node = virtualDrive;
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
    window.JUNIAD.games.dino.stop();
    previousCrtMode = "boot";
    crtScreen.innerHTML = `
      <div class="screen-content boot-screen">
        <p>JUNIAD BIOS v1.0.0</p>
        <p>Copyright (C) 2026 JUNIAD</p>
        <p>Memory test ........ 640K OK</p>
        <p>Disk controller .... ONLINE</p>
        <p class="screen-spacer">No disk mounted in DRIVE A:</p>
        <p>Select a disk from the library</p>
        <p>or drag one into the 3.25" drive.</p>
        <p class="screen-spacer">TYPE <strong>HELP</strong> FOR COMMANDS<span class="terminal-cursor"></span></p>
      </div>
    `;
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
    window.JUNIAD.games.dino.stop();
    const development = project.status === "development";
    crtScreen.innerHTML = `
      <div class="screen-content project-screen">
        <div class="screen-command">A:\\&gt; LOAD ${project.diskNo}</div>
        <p class="screen-ok">DISK READ COMPLETE</p>
        <div class="screen-rule"></div>
        <p class="screen-kicker">${project.diskNo} // ${development ? "DEVELOPMENT" : "PUBLIC BUILD"}</p>
        <h2>${project.title}</h2>
        <p class="screen-description">${project.description}</p>
        <dl>
          <div><dt>CATEGORY</dt><dd>${project.category === "media" ? "AUDIO / VIDEO" : "SIMULATION / MATH"}</dd></div>
          <div><dt>HOST</dt><dd>${development ? "LOCAL PROJECT" : "WEB / CLIENT-SIDE"}</dd></div>
          <div><dt>STATUS</dt><dd>${development ? "NOT READY" : "READY TO RUN"}</dd></div>
        </dl>
        <div class="screen-actions">
          <button type="button" data-action="run" ${development ? "disabled" : ""}>${development ? "RUN UNAVAILABLE" : "[ RUN PROGRAM ]"}</button>
          <a href="${project.repoUrl}" target="_blank" rel="noopener noreferrer">[ VIEW SOURCE ]</a>
        </div>
        <p class="screen-prompt">A:\\&gt; <span>RUN</span><span class="terminal-cursor"></span></p>
      </div>
    `;
  }

  function renderMessage(lines, isError = false) {
    window.JUNIAD.games.dino.stop();
    updatePrompt();
    crtScreen.innerHTML = `
      <div class="screen-content message-screen ${isError ? "screen-error" : ""}">
        ${lines.map(line => `<p>${escapeHtml(line) || "&nbsp;"}</p>`).join("")}
        <p class="screen-prompt">${escapeHtml(promptPath())}<span class="terminal-cursor"></span></p>
      </div>
    `;
  }

  function resolveDirectory(argument) {
    if (!argument) return { path: currentPath };
    if (argument === "\\" || argument === "/") return { path: [] };
    const cleaned = argument.replace(/^A:\\?/i, "").replaceAll("/", "\\").replace(/\\+$/, "");
    let nextPath = cleaned.startsWith("\\") ? [] : [...currentPath];
    const absolute = argument.toUpperCase().startsWith("A:\\");
    if (absolute) nextPath = [];

    for (const part of cleaned.split("\\").filter(Boolean)) {
      if (part === ".") continue;
      if (part === "..") {
        nextPath.pop();
        continue;
      }
      const directory = getDirectory(nextPath);
      const name = Object.keys(directory?.children || {}).find(key => key.toUpperCase() === part.toUpperCase());
      if (!name || directory.children[name].type !== "directory") return null;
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
        const type = item.type === "directory" ? "<DIR>" : "     ";
        const size = item.type === "directory" ? "" : String(item.content?.length || 1024).padStart(7);
        return `${type.padEnd(8)} ${size.padStart(8)}  ${name}`;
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
    const directory = folder && getDirectory(folder.path);
    const key = Object.keys(directory?.children || {}).find(name => name.toUpperCase() === fileName.toUpperCase());
    return key ? directory.children[key] : null;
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
    window.open(selectedProject.launchUrl, "_blank", "noopener,noreferrer");
  }

  function launchDino() {
    window.JUNIAD.games.dino.start(crtScreen);
    renderLibrary();
  }

  function ejectDisk() {
    selectedProject = null;
    driveDiskName.textContent = "INSERT DISK";
    diskDrive.classList.remove("has-disk");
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
      window.JUNIAD.userDisk.renderPanel(diskGrid, crtScreen, renderBootScreen);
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

  }

  async function playVideo(video) {
    await window.JUNIAD.userDisk.stop();
    window.JUNIAD.games.dino.stop();
    previousCrtMode = "boot";
    crtScreen.dataset.videoId = video.id;
    crtScreen.innerHTML = `
      <div class="screen-content video-screen">
        <div class="video-stage">
          <img src="${video.thumbnailUrl}" alt="${video.title}" />
          <button type="button" class="crt-video-play" data-video-action="play">▶ PLAY VIDEO</button>
        </div>
        <div class="video-controls">
          <button type="button" data-video-action="back">← BACK</button>
          <button type="button" data-video-action="fullscreen">[ FULLSCREEN ]</button>
          <a href="${video.url}" target="_blank" rel="noopener noreferrer">[ YOUTUBE ↗ ]</a>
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

  diskGrid.addEventListener("click", event => {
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
    renderBootScreen();
    updatePrompt();
  });

  terminalForm.addEventListener("submit", event => {
    event.preventDefault();
    const rawCommand = terminalInput.value.trim();
    const [rawName = "", ...args] = rawCommand.split(/\s+/);
    const command = rawName.toUpperCase();
    const argument = rawCommand.slice(rawName.length).trim();
    terminalInput.value = "";

    const commandFile = findFile(command);

    if (command === "RUN") {
      runSelected();
    } else if (command === "DINO") {
      launchDino();
    } else if (commandFile?.action === "dino") {
      launchDino();
    } else if (command === "CLS" || command === "CLEAR") {
      window.JUNIAD.games.dino.stop();
      crtScreen.innerHTML = `<div class="screen-content"><p class="screen-prompt">${escapeHtml(promptPath())}<span class="terminal-cursor"></span></p></div>`;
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
      renderMessage(["Current directory: A:\\"]);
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

  document.querySelectorAll(".header-links .is-disabled").forEach(link => {
    link.addEventListener("click", event => event.preventDefault());
  });

  setSiteContent();
  updatePrompt();
  renderBootScreen();
  syncLibraryHeight();
  window.addEventListener("resize", syncLibraryHeight);
})();
