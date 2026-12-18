window.JUNIAD = window.JUNIAD || {};
window.JUNIAD.userDisk = window.JUNIAD.userDisk || {};

(function createUserDisk() {
  const DB_NAME = "juniad-user-disks";
  const STORE_NAME = "files";
  const MAX_ZIP_SIZE = 100 * 1024 * 1024;
  const MAX_UNPACKED_SIZE = 250 * 1024 * 1024;
  const MAX_SINGLE_FILE_SIZE = 50 * 1024 * 1024;
  const MAX_FILES = 2000;
  const ALLOWED_THUMBNAIL_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
  const DISK_ASSETS = [
    "./assets/disk-amber.svg",
    "./assets/disk-green.svg",
    "./assets/disk-red.svg",
    "./assets/disk-purple.svg"
  ];
  const CONFIG_VERSION = 2;
  const PRESETS = {
    classic: {
      label: "CLASSIC",
      cycles: 3000,
      memory: 8,
      frameskip: 0,
      sampleRate: 44100,
      blocksize: 512,
      prebuffer: 20,
      machine: "vgaonly",
      aspectCorrection: true,
      core: "auto",
      pixelated: true,
      soundBlaster: "sb1",
      midi: "none",
      speaker: true,
      joystick: false,
      volume: 0.65,
      crtEffects: false,
      debug: false
    },
    standard: {
      label: "STANDARD",
      cycles: 8000,
      memory: 16,
      frameskip: 0,
      sampleRate: 44100,
      blocksize: 1024,
      prebuffer: 25,
      machine: "svga_s3",
      aspectCorrection: true,
      core: "auto",
      pixelated: true,
      soundBlaster: "sb16",
      midi: "none",
      speaker: true,
      joystick: false,
      volume: 0.65,
      crtEffects: false,
      debug: false
    },
    gaming: {
      label: "GAMING",
      cycles: 20000,
      memory: 16,
      frameskip: 0,
      sampleRate: 44100,
      blocksize: 1024,
      prebuffer: 25,
      machine: "svga_s3",
      aspectCorrection: true,
      core: "auto",
      pixelated: true,
      soundBlaster: "sb16",
      midi: "none",
      speaker: true,
      joystick: false,
      volume: 0.65,
      crtEffects: false,
      debug: false
    },
    performance: {
      label: "HIGH PERFORMANCE",
      cycles: 40000,
      memory: 32,
      frameskip: 1,
      sampleRate: 44100,
      blocksize: 2048,
      prebuffer: 50,
      machine: "svga_s3",
      aspectCorrection: true,
      core: "auto",
      pixelated: true,
      soundBlaster: "sb16",
      midi: "none",
      speaker: true,
      joystick: false,
      volume: 0.65,
      crtEffects: false,
      debug: false
    }
  };
  let currentBundle = null;
  let crtScreen = null;
  let selectedFile = "";
  let dosInstance = null;
  let bundleUrl = null;
  let host = null;
  let savedDisks = [];
  let debugTimer = null;
  let dosResizeObserver = null;
  let stopCanvasScaleLock = null;
  let dosStartedAt = 0;
  let dosEvents = [];

  function lockCanvasScale(viewport) {
    const fit = () => {
      const canvas = viewport.querySelector("canvas");
      if (!canvas || !canvas.width || !canvas.height) return;
      const available = viewport.getBoundingClientRect();
      const safeScale = 0.94;
      const scale = Math.min(
        1,
        available.width * safeScale / canvas.width,
        available.height * safeScale / canvas.height
      );
      canvas.style.width = `${canvas.width * scale}px`;
      canvas.style.height = `${canvas.height * scale}px`;
    };
    const observer = new MutationObserver(fit);
    observer.observe(viewport, { childList: true, subtree: true, attributes: true, attributeFilter: ["width", "height"] });
    const stop = () => observer.disconnect();
    window.setTimeout(fit, 0);
    return stop;
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function diskId() {
    return `disk-${Date.now().toString(36)}-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}`;
  }

  function normalizeConfig(saved) {
    const preset = saved?.preset === "custom" || PRESETS[saved?.preset] ? saved.preset : "gaming";
    const presetDefaults = PRESETS[preset] || PRESETS.gaming;
    return {
      preset,
      cycles: Number(saved?.cycles) || presetDefaults.cycles,
      core: ["auto", "normal", "simple"].includes(saved?.core) ? saved.core : presetDefaults.core,
      memory: [4, 8, 16, 32, 64].includes(Number(saved?.memory)) ? Number(saved.memory) : presetDefaults.memory,
      frameskip: [0, 1, 2, 3].includes(Number(saved?.frameskip)) ? Number(saved.frameskip) : presetDefaults.frameskip,
      machine: ["svga_s3", "vgaonly", "ega", "cga"].includes(saved?.machine) ? saved.machine : presetDefaults.machine,
      aspectCorrection: saved?.aspectCorrection ?? presetDefaults.aspectCorrection,
      pixelated: saved?.pixelated ?? true,
      sampleRate: [22050, 44100].includes(Number(saved?.sampleRate)) ? Number(saved.sampleRate) : presetDefaults.sampleRate,
      blocksize: [512, 1024, 2048].includes(Number(saved?.blocksize)) ? Number(saved.blocksize) : presetDefaults.blocksize,
      prebuffer: Number.isFinite(Number(saved?.prebuffer)) ? Number(saved.prebuffer) : presetDefaults.prebuffer,
      soundBlaster: ["sb1", "sb2", "sbpro1", "sbpro2", "sb16"].includes(saved?.soundBlaster) ? saved.soundBlaster : presetDefaults.soundBlaster,
      midi: ["none", "default"].includes(saved?.midi) ? saved.midi : presetDefaults.midi,
      speaker: saved?.speaker ?? presetDefaults.speaker,
      joystick: saved?.joystick ?? presetDefaults.joystick,
      volume: Math.min(1, Math.max(0, Number.isFinite(Number(saved?.volume)) ? Number(saved.volume) : presetDefaults.volume)),
      crtEffects: saved?.crtEffects ?? presetDefaults.crtEffects,
      debug: saved?.debug ?? presetDefaults.debug
    };
  }

  function migrateRecord(record) {
    const config = normalizeConfig(record?.config || {
      preset: record?.profile === "old-game" ? "classic" : "gaming"
    });
    return {
      ...record,
      configVersion: CONFIG_VERSION,
      config
    };
  }

  function normalizeThumbnailBox(box = {}) {
    return {
      x: Math.min(40, Math.max(0, Number.isFinite(Number(box.x)) ? Number(box.x) : 18)),
      y: Math.min(40, Math.max(0, Number.isFinite(Number(box.y)) ? Number(box.y) : 20)),
      width: Math.min(100, Math.max(20, Number(box.width) || 64)),
      height: Math.min(100, Math.max(15, Number(box.height) || 43)),
      fit: box.fit === "contain" ? "contain" : "cover"
    };
  }

  function thumbnailStyle(box) {
    const value = normalizeThumbnailBox(box);
    return `left:${value.x}%;top:${value.y}%;width:${value.width}%;height:${value.height}%;object-fit:${value.fit};`;
  }

  function applyThumbnailBox(image, box) {
    const value = normalizeThumbnailBox(box);
    Object.assign(image.style, {
      left: `${value.x}%`,
      top: `${value.y}%`,
      width: `${value.width}%`,
      height: `${value.height}%`,
      objectFit: value.fit
    });
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE_NAME)) {
          request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function storeRecord(record) {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put(record);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
    db.close();
  }

  async function readRecords() {
    const db = await openDb();
    const records = await new Promise((resolve, reject) => {
      const request = db.transaction(STORE_NAME).objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    const legacy = records.find(record => record.id === "latest");
    const migrated = records.filter(record => record.id !== "latest");
    if (legacy?.blob) {
      const id = diskId();
      await storeRecord({
        id,
        title: legacy.filename.replace(/\.zip$/i, "") || "USER DISK",
        filename: legacy.filename,
        size: legacy.size,
        blob: legacy.blob,
        executable: legacy.executable,
        updatedAt: Date.now()
      });
      await deleteRecord("latest");
      migrated.push(migrateRecord({ ...legacy, id }));
    }
    return migrated.map(migrateRecord).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async function deleteRecord(id) {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(id);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
    db.close();
  }

  function safePath(path) {
    const normalized = path.replaceAll("\\", "/");
    return normalized &&
      !normalized.startsWith("/") &&
      !/^[A-Za-z]:/.test(normalized) &&
      !normalized.split("/").some(part => part === ".." || part === "." || part.includes("\0"));
  }

  async function inspectFile(file, savedMeta = null) {
    if (!file.name.toLowerCase().endsWith(".zip")) throw new Error("ZIP 파일만 사용할 수 있습니다.");
    if (file.size > MAX_ZIP_SIZE) throw new Error("ZIP 파일은 100MB 이하만 지원합니다.");
    if (!window.JSZip) throw new Error("ZIP 로더를 불러오지 못했습니다.");

    const zip = await JSZip.loadAsync(file);
    const files = Object.values(zip.files).filter(entry => !entry.dir);
    if (files.length > MAX_FILES) throw new Error("ZIP 내부 파일은 2,000개 이하만 지원합니다.");
    if (files.some(entry => !safePath(entry.name))) throw new Error("안전하지 않은 파일 경로가 포함되어 있습니다.");
    if (files.some(entry => ((entry.unixPermissions || 0) & 0o170000) === 0o120000)) {
      throw new Error("ZIP 내부 심볼릭 링크는 지원하지 않습니다.");
    }

    const unpackedSize = files.reduce((sum, entry) => sum + (entry._data?.uncompressedSize || 0), 0);
    if (unpackedSize > MAX_UNPACKED_SIZE) throw new Error("압축 해제 후 250MB 이하만 지원합니다.");
    if (files.some(entry => (entry._data?.uncompressedSize || 0) > MAX_SINGLE_FILE_SIZE)) {
      throw new Error("ZIP 내부 단일 파일은 50MB 이하만 지원합니다.");
    }
    if (file.size && unpackedSize / Math.max(1, file.size) > 500) {
      throw new Error("비정상적인 압축률의 ZIP은 지원하지 않습니다.");
    }

    const executables = files
      .map(entry => entry.name)
      .filter(name => /\.(exe|com|bat)$/i.test(name));
    if (executables.length === 0) throw new Error("ZIP 안에서 EXE, COM, BAT 파일을 찾지 못했습니다.");

    currentBundle = {
      id: savedMeta?.id || diskId(),
      title: savedMeta?.title || file.name.replace(/\.zip$/i, ""),
      file,
      filename: file.name,
      zip,
      executables,
      size: file.size,
      unpackedSize,
      artIndex: savedMeta?.artIndex ?? 0,
      thumbnailBlob: savedMeta?.thumbnailBlob || null,
      thumbnailUrl: savedMeta?.thumbnailBlob ? URL.createObjectURL(savedMeta.thumbnailBlob) : "",
      thumbnailBox: normalizeThumbnailBox(savedMeta?.thumbnailBox),
      profile: savedMeta?.profile || "balanced",
      config: normalizeConfig(savedMeta?.config || {
        preset: savedMeta?.profile === "old-game" ? "classic" : "gaming"
      })
    };
    selectedFile = savedMeta?.executable || executables[0];
    if (!savedMeta) {
      await storeRecord({
        id: currentBundle.id,
        title: currentBundle.title,
        filename: file.name,
        size: file.size,
        blob: file,
        executable: selectedFile,
        configVersion: CONFIG_VERSION,
        config: currentBundle.config,
        artIndex: currentBundle.artIndex ?? 0,
        thumbnailBlob: currentBundle.thumbnailBlob || null,
        thumbnailBox: normalizeThumbnailBox(currentBundle.thumbnailBox),
        updatedAt: Date.now()
      });
    }
  }

  function createDosConfig(executable, config) {
    const parts = executable.replaceAll("\\", "/").split("/");
    const filename = parts.pop();
    const directory = parts.join("\\");
    return [
      "[dosbox]",
      `memsize=${config.memory}`,
      `machine=${config.machine}`,
      "",
      "[cpu]",
      `core=${config.core}`,
      "cputype=auto",
      `cycles=fixed ${config.cycles}`,
      "cycleup=10",
      "cycledown=20",
      "",
      "[render]",
      `frameskip=${config.frameskip}`,
      `aspect=${config.aspectCorrection}`,
      "scaler=none",
      "",
      "[mixer]",
      "nosound=false",
      `rate=${config.sampleRate}`,
      `blocksize=${config.blocksize}`,
      `prebuffer=${config.prebuffer}`,
      "",
      "[sblaster]",
      `sbtype=${config.soundBlaster}`,
      "sbbase=220",
      "irq=7",
      "dma=1",
      "hdma=5",
      "mixer=true",
      "oplmode=auto",
      `oplrate=${config.sampleRate}`,
      "",
      "[midi]",
      "mpu401=intelligent",
      `mididevice=${config.midi}`,
      "",
      "[gus]",
      "gus=false",
      "",
      "[speaker]",
      `pcspeaker=${config.speaker}`,
      "tandy=off",
      "disney=false",
      "",
      "[joystick]",
      `joysticktype=${config.joystick ? "auto" : "none"}`,
      "",
      "[autoexec]",
      "mount c .",
      "c:",
      directory ? `cd \\${directory.replaceAll("/", "\\")}` : "",
      filename.toUpperCase().endsWith(".BAT") ? `call ${filename}` : filename,
      ""
    ].join("\r\n");
  }

  async function buildBundle() {
    if (!currentBundle) throw new Error("먼저 ZIP 파일을 선택하세요.");
    const zip = currentBundle.zip;
    zip.file(".jsdos/jsdos.json", JSON.stringify({ layers: [] }));
    zip.file(".jsdos/dosbox.conf", createDosConfig(selectedFile, currentBundle.config));
    return zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 3 } });
  }

  function selectOptions(values, selected, labels = {}) {
    return values.map(value => `
      <option value="${value}" ${String(value) === String(selected) ? "selected" : ""}>${labels[value] || String(value).toUpperCase()}</option>
    `).join("");
  }

  function advancedSettings(record) {
    const config = record.config;
    return `
      <details class="dos-advanced-settings" ${config.debug ? "open" : ""}>
        <summary>DOS CONFIG / ADVANCED SETTINGS</summary>
        <div class="dos-settings-grid">
          <label>PERFORMANCE PRESET
            <select data-dos-config="preset">
              ${Object.entries(PRESETS).map(([key, preset]) => `<option value="${key}" ${config.preset === key ? "selected" : ""}>${preset.label}</option>`).join("")}
              <option value="custom" ${config.preset === "custom" ? "selected" : ""}>CUSTOM</option>
            </select>
          </label>
          <label>CPU CYCLES
            <input type="number" min="1000" max="100000" step="100" data-dos-config="cycles" value="${config.cycles}" />
          </label>
          <label>CPU CORE
            <select data-dos-config="core">${selectOptions(["auto", "normal", "simple"], config.core)}</select>
          </label>
          <label>MEMORY
            <select data-dos-config="memory">${selectOptions([4, 8, 16, 32, 64], config.memory)}</select>
          </label>
          <label>FRAMESKIP
            <select data-dos-config="frameskip">${selectOptions([0, 1, 2, 3], config.frameskip)}</select>
          </label>
          <label>GRAPHICS MACHINE
            <select data-dos-config="machine">${selectOptions(["svga_s3", "vgaonly", "ega", "cga"], config.machine, { svga_s3: "SVGA S3", vgaonly: "VGA ONLY" })}</select>
          </label>
          <label>ASPECT CORRECTION
            <select data-dos-config="aspectCorrection">${selectOptions([true, false], config.aspectCorrection, { true: "ON", false: "OFF" })}</select>
          </label>
          <label>PIXELATED
            <select data-dos-config="pixelated">${selectOptions([true, false], config.pixelated, { true: "ON", false: "OFF" })}</select>
          </label>
          <label>SAMPLE RATE
            <select data-dos-config="sampleRate">${selectOptions([22050, 44100], config.sampleRate)}</select>
          </label>
          <label>BLOCKSIZE
            <select data-dos-config="blocksize">${selectOptions([512, 1024, 2048], config.blocksize)}</select>
          </label>
          <label>PREBUFFER
            <input type="number" min="10" max="100" data-dos-config="prebuffer" value="${config.prebuffer}" />
          </label>
          <label>SOUND BLASTER
            <select data-dos-config="soundBlaster">${selectOptions(["sb1", "sb2", "sbpro1", "sbpro2", "sb16"], config.soundBlaster)}</select>
          </label>
          <label>MIDI
            <select data-dos-config="midi">${selectOptions(["none", "default"], config.midi)}</select>
          </label>
          <label>PC SPEAKER
            <select data-dos-config="speaker">${selectOptions([true, false], config.speaker, { true: "ON", false: "OFF" })}</select>
          </label>
          <label>JOYSTICK
            <select data-dos-config="joystick">${selectOptions([false, true], config.joystick, { false: "OFF", true: "ON" })}</select>
          </label>
          <label>GAME VOLUME
            <input type="range" min="0" max="100" data-dos-config="volume" value="${Math.round(config.volume * 100)}" />
          </label>
          <label>CRT EFFECTS
            <select data-dos-config="crtEffects">${selectOptions([false, true], config.crtEffects, { false: "OFF", true: "ON" })}</select>
          </label>
          <label>DEBUG MODE
            <select data-dos-config="debug">${selectOptions([false, true], config.debug, { false: "OFF", true: "ON" })}</select>
          </label>
        </div>
        <div class="dos-settings-actions">
          <button type="button" data-dos-reset>RESET CONFIG</button>
        </div>
        <p>CPU, graphics, audio changes require restarting the game. Saved per user disk.</p>
      </details>
    `;
  }

  function render() {
    const record = currentBundle;
    host.innerHTML = `
      <div class="user-disk-panel">
        <div class="user-disk-collection">
            ${savedDisks.map((disk, index) => `
              <button type="button" class="user-disk-card ${record?.id === disk.id ? "is-selected" : ""}" data-saved-disk="${escapeHtml(String(disk.id))}">
                <span class="user-disk-mini user-disk-art" title="${escapeHtml(disk.title)}">
                  <img src="${DISK_ASSETS[(Number(disk.artIndex) || 0) % 4]}" alt="" />
                  ${disk.thumbnailBlob ? `<img class="user-disk-thumbnail" data-thumbnail-id="${escapeHtml(String(disk.id))}" style="${thumbnailStyle(disk.thumbnailBox)}" alt="" />` : ""}
                </span>
                <strong class="user-disk-name">${escapeHtml(disk.title)}</strong>
              </button>
            `).join("")}
            <button type="button" class="user-disk-card user-disk-add" data-user-add aria-label="Add DOS game ZIP">
              <span class="user-disk-plus">+</span>
              <span>ADD DISK</span>
            </button>
          </div>
        <input class="user-disk-input" type="file" accept=".zip,application/zip" data-user-input />
        ${record ? `
          <div class="user-disk-file">
            <strong>${escapeHtml(record.title)}</strong>
            <small>${escapeHtml(record.filename)} · ${(record.size / 1024 / 1024).toFixed(1)} MB</small>
            <label for="dosExecutable">START FILE</label>
            <select id="dosExecutable" data-user-executable>
              ${record.executables.map(file => `<option value="${escapeHtml(file)}" ${file === selectedFile ? "selected" : ""}>${escapeHtml(file)}</option>`).join("")}
            </select>
            <div class="user-disk-actions">
              <button type="button" data-user-run>RUN IN CRT</button>
              <button type="button" data-user-copy>COPY LOCAL LINK</button>
              <button type="button" data-user-clear>DELETE</button>
            </div>
            <small>Double-click the selected disk to edit label, thumbnail, DOS profile and advanced settings.</small>
          </div>
        ` : ""}
        <p class="user-disk-note" data-user-message>합법적으로 소유한 DOS 파일만 사용하세요. ZIP은 이 브라우저의 IndexedDB에만 저장됩니다.</p>
      </div>
    `;

    host.querySelectorAll("[data-thumbnail-id]").forEach(image => {
      const disk = savedDisks.find(item => item.id === image.dataset.thumbnailId);
      if (disk?.thumbnailBlob) {
        image.src = URL.createObjectURL(disk.thumbnailBlob);
        applyThumbnailBox(image, disk.thumbnailBox);
      }
    });

    const input = host.querySelector("[data-user-input]");
    host.querySelector("[data-user-add]")?.addEventListener("click", () => input.click());
    input.addEventListener("change", () => handleFile(input.files[0]));

    host.querySelector("[data-user-executable]")?.addEventListener("change", event => {
      selectedFile = event.target.value;
      saveCurrentMeta();
    });
    host.querySelector("[data-dos-config='preset']")?.addEventListener("change", async event => {
      const presetName = event.target.value;
      currentBundle.config.preset = presetName;
      if (PRESETS[presetName]) currentBundle.config = { ...PRESETS[presetName], preset: presetName };
      await saveCurrentMeta();
      render();
    });
    host.querySelectorAll("[data-dos-config]").forEach(control => {
      if (control.dataset.dosConfig === "preset") return;
      control.addEventListener("change", async () => {
        const key = control.dataset.dosConfig;
        let value = control.value;
        if (control.type === "range") value = Number(value) / 100;
        else if (["true", "false"].includes(value)) value = value === "true";
        else if (!Number.isNaN(Number(value)) && control.tagName !== "SELECT") value = Number(value);
        else if (/^\d+$/.test(value)) value = Number(value);
        currentBundle.config[key] = value;
        currentBundle.config.preset = "custom";
        await saveCurrentMeta();
      });
    });
    host.querySelector("[data-dos-reset]")?.addEventListener("click", async () => {
      currentBundle.config = { ...PRESETS.gaming, preset: "gaming" };
      await saveCurrentMeta();
      render();
    });
    host.querySelectorAll("[data-saved-disk]").forEach(card => {
      let clickTimer = null;
      card.addEventListener("click", () => {
        window.clearTimeout(clickTimer);
        clickTimer = window.setTimeout(() => selectSavedDisk(card.dataset.savedDisk), 220);
      });
      card.addEventListener("dblclick", event => {
        event.preventDefault();
        window.clearTimeout(clickTimer);
        openSettingsModal(card.dataset.savedDisk);
      });
    });
    host.querySelector("[data-user-run]")?.addEventListener("click", runInCrt);
    host.querySelector("[data-user-copy]")?.addEventListener("click", copyLocalLink);
    host.querySelector("[data-user-clear]")?.addEventListener("click", async () => {
      await deleteRecord(currentBundle.id);
      currentBundle = null;
      history.replaceState(null, "", location.pathname + location.search);
      await refreshSavedDisks();
    });
  }

  async function openSettingsModal(id) {
    const savedRecord = savedDisks.find(item => item.id === id);
    if (!savedRecord) return;
    const record = {
      ...savedRecord,
      config: normalizeConfig(savedRecord.config),
      artIndex: Math.abs(Number(savedRecord.artIndex) || 0) % DISK_ASSETS.length
    };
    document.querySelector(".dos-settings-modal")?.remove();
    const modal = document.createElement("div");
    modal.className = "dos-settings-modal";
    modal.innerHTML = `
      <div class="dos-settings-dialog" role="dialog" aria-modal="true" aria-label="User disk settings">
        <div class="dos-settings-dialog-header">
          <strong>USER DISK SETTINGS</strong>
          <button type="button" data-settings-close aria-label="Close settings">×</button>
        </div>
        <div class="disk-settings-preview" data-disk-preview>
          <img src="${DISK_ASSETS[record.artIndex]}" alt="" data-preview-disk />
          ${record.thumbnailBlob ? `<img class="disk-settings-preview-thumbnail" data-preview-thumbnail alt="" />` : ""}
          <strong data-preview-name>${escapeHtml(record.title)}</strong>
          <div class="preview-disk-colors" aria-label="Disk color">
            ${["AMBER", "GREEN", "RED", "PURPLE"].map((name, index) => `
              <button type="button" class="preview-color-option ${record.artIndex === index ? "is-selected" : ""}" data-modal-art="${index}" title="${name}">
                <img src="${DISK_ASSETS[index]}" alt="${name}" />
              </button>
            `).join("")}
          </div>
        </div>
        <label>DISK LABEL
          <input type="text" maxlength="40" value="${escapeHtml(record.title)}" data-modal-title />
        </label>
        <label>DISK THUMBNAIL</label>
        <div class="disk-thumbnail-editor compact-thumbnail-editor">
          <div class="disk-thumbnail-preview">
            ${record.thumbnailBlob ? `
              <img data-edit-thumbnail alt="" />
            ` : `
              <label class="thumbnail-add" title="Upload thumbnail">
                +
                <input type="file" accept="image/png,image/jpeg,image/webp" data-modal-thumbnail />
              </label>
            `}
          </div>
          <div class="thumbnail-box-controls">
            <label>X <input type="range" min="0" max="40" value="${normalizeThumbnailBox(record.thumbnailBox).x}" data-thumbnail-box="x" /></label>
            <label>Y <input type="range" min="0" max="40" value="${normalizeThumbnailBox(record.thumbnailBox).y}" data-thumbnail-box="y" /></label>
            <label>W <input type="range" min="20" max="100" value="${normalizeThumbnailBox(record.thumbnailBox).width}" data-thumbnail-box="width" /></label>
            <label>H <input type="range" min="15" max="100" value="${normalizeThumbnailBox(record.thumbnailBox).height}" data-thumbnail-box="height" /></label>
          </div>
          <div class="thumbnail-fit-row">
            <label class="thumbnail-fit">FIT
              <select data-thumbnail-box="fit">
                <option value="cover" ${normalizeThumbnailBox(record.thumbnailBox).fit === "cover" ? "selected" : ""}>COVER</option>
                <option value="contain" ${normalizeThumbnailBox(record.thumbnailBox).fit === "contain" ? "selected" : ""}>CONTAIN</option>
              </select>
            </label>
            ${record.thumbnailBlob ? `<button type="button" class="thumbnail-delete-link" data-thumbnail-remove>DELETE</button>` : ""}
          </div>
        </div>
        ${advancedSettings(record)}
        <div class="dos-settings-dialog-footer">
          <button type="button" data-settings-save>SAVE</button>
          <button type="button" data-settings-close>CANCEL</button>
        </div>
      </div>
    `;
    document.body.append(modal);
    bindAdvancedSettings(modal, record);
    let previewObjectUrl = "";
    function revokePreviewUrl() {
      if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = "";
    }

    function updatePreview() {
      modal.querySelector("[data-preview-disk]").src = DISK_ASSETS[record.artIndex];
      modal.querySelector("[data-preview-name]").textContent = record.title;
      if (!record.thumbnailBlob) return;
      revokePreviewUrl();
      previewObjectUrl = URL.createObjectURL(record.thumbnailBlob);
      const box = normalizeThumbnailBox(record.thumbnailBox);

      let mainPreview = modal.querySelector("[data-preview-thumbnail]");
      if (!mainPreview) {
        mainPreview = document.createElement("img");
        mainPreview.className = "disk-settings-preview-thumbnail";
        mainPreview.dataset.previewThumbnail = "";
        modal.querySelector("[data-disk-preview]").append(mainPreview);
      }
      const editPreview = modal.querySelector("[data-edit-thumbnail]");
      mainPreview.src = previewObjectUrl;
      applyThumbnailBox(mainPreview, box);
      if (editPreview) editPreview.src = previewObjectUrl;
    }
    if (record.thumbnailBlob) {
      updatePreview();
    }
    modal.querySelectorAll("[data-modal-art]").forEach(button => {
      button.addEventListener("click", () => {
        record.artIndex = Number(button.dataset.modalArt);
        modal.querySelectorAll("[data-modal-art]").forEach(item => item.classList.toggle("is-selected", item === button));
        updatePreview();
      });
    });
    async function handleThumbnailUpload(event) {
      const file = event.target.files[0];
      if (!file) return;
      if (!ALLOWED_THUMBNAIL_TYPES.has(file.type)) return;
      if (file.size > 2 * 1024 * 1024) {
        event.target.value = "";
        return;
      }
      record.thumbnailBlob = file;
      const holder = modal.querySelector(".disk-thumbnail-preview");
      holder.innerHTML = `<img data-edit-thumbnail alt="" />`;
      modal.querySelector("[data-thumbnail-remove]")?.remove();
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "thumbnail-delete-link";
      deleteButton.dataset.thumbnailRemove = "";
      deleteButton.textContent = "DELETE";
      deleteButton.addEventListener("click", removeThumbnail);
      holder.after(deleteButton);
      updatePreview();
    }
    modal.querySelector("[data-modal-thumbnail]")?.addEventListener("change", handleThumbnailUpload);
    function removeThumbnail() {
      record.thumbnailBlob = null;
      revokePreviewUrl();
      modal.querySelector("[data-preview-thumbnail]")?.remove();
      const holder = modal.querySelector(".disk-thumbnail-preview");
      holder.innerHTML = `
        <label class="thumbnail-add">
          +
          <input type="file" accept="image/png,image/jpeg,image/webp" data-modal-thumbnail />
        </label>
      `;
      modal.querySelector(".thumbnail-delete-link")?.remove();
      holder.querySelector("[data-modal-thumbnail]").addEventListener("change", handleThumbnailUpload);
    }
    modal.querySelector("[data-thumbnail-remove]")?.addEventListener("click", removeThumbnail);
    modal.querySelectorAll("[data-thumbnail-box]").forEach(control => {
      control.addEventListener("input", () => {
        record.thumbnailBox = normalizeThumbnailBox({
          ...record.thumbnailBox,
          [control.dataset.thumbnailBox]: control.tagName === "SELECT" ? control.value : Number(control.value)
        });
        updatePreview();
      });
    });
    modal.querySelectorAll("[data-settings-close]").forEach(button => button.addEventListener("click", () => {
      revokePreviewUrl();
      modal.remove();
    }));
    modal.querySelector("[data-modal-title]").addEventListener("input", event => {
      record.title = event.target.value;
      updatePreview();
    });
    modal.querySelector("[data-settings-save]").addEventListener("click", async () => {
      record.title = modal.querySelector("[data-modal-title]").value.trim() || record.filename.replace(/\.zip$/i, "");
      record.thumbnailBox = normalizeThumbnailBox(record.thumbnailBox);
      await storeRecord(record);
      if (currentBundle?.id === record.id) {
        currentBundle.title = record.title;
        currentBundle.config = record.config;
        currentBundle.artIndex = record.artIndex;
        currentBundle.thumbnailBlob = record.thumbnailBlob;
        currentBundle.thumbnailBox = normalizeThumbnailBox(record.thumbnailBox);
      }
      await refreshSavedDisks();
      revokePreviewUrl();
      modal.remove();
    });
    modal.addEventListener("click", event => {
      if (event.target === modal) {
        revokePreviewUrl();
        modal.remove();
      }
    });
  }

  function bindAdvancedSettings(root, record = currentBundle) {
    root.querySelector("[data-dos-config='preset']")?.addEventListener("change", async event => {
      const presetName = event.target.value;
      record.config.preset = presetName;
      if (PRESETS[presetName]) record.config = { ...PRESETS[presetName], preset: presetName };
    });
    root.querySelectorAll("[data-dos-config]").forEach(control => {
      if (control.dataset.dosConfig === "preset") return;
      control.addEventListener("change", () => {
        const key = control.dataset.dosConfig;
        let value = control.value;
        if (control.type === "range") value = Number(value) / 100;
        else if (["true", "false"].includes(value)) value = value === "true";
        else if (!Number.isNaN(Number(value)) && control.tagName !== "SELECT") value = Number(value);
        else if (/^\d+$/.test(value)) value = Number(value);
        record.config[key] = value;
        record.config.preset = "custom";
      });
    });
  }

  async function saveCurrentMeta() {
    if (!currentBundle) return;
    await storeRecord({
      id: currentBundle.id,
      title: currentBundle.title,
      filename: currentBundle.filename,
      size: currentBundle.size,
      blob: currentBundle.file,
      executable: selectedFile,
      configVersion: CONFIG_VERSION,
      config: normalizeConfig(currentBundle.config),
      artIndex: currentBundle.artIndex ?? 0,
      thumbnailBlob: currentBundle.thumbnailBlob || null,
      thumbnailBox: normalizeThumbnailBox(currentBundle.thumbnailBox),
      updatedAt: Date.now()
    });
  }

  async function refreshSavedDisks() {
    savedDisks = await readRecords();
    render();
  }

  async function selectSavedDisk(id) {
    const disk = savedDisks.find(item => item.id === id);
    if (!disk) return;
    await inspectFile(new File([disk.blob], disk.filename), disk);
    history.replaceState(null, "", `${location.pathname}${location.search}#user-disk=${encodeURIComponent(id)}`);
    render();
  }

  async function copyLocalLink() {
    if (!currentBundle) return;
    const url = `${location.origin}${location.pathname}${location.search}#user-disk=${encodeURIComponent(currentBundle.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      showMessage("이 브라우저에서만 유효한 로컬 링크를 복사했습니다.");
    } catch {
      showMessage(url);
    }
  }

  function showMessage(message, error = false) {
    const node = host.querySelector("[data-user-message]");
    if (!node) return;
    node.textContent = message;
    node.style.color = error ? "#f09a7b" : "#65717e";
  }

  async function handleFile(file) {
    if (!file) return;
    showMessage("ZIP 검사 중...");
    try {
      await inspectFile(file);
      await refreshSavedDisks();
      history.replaceState(null, "", `${location.pathname}${location.search}#user-disk=${encodeURIComponent(currentBundle.id)}`);
      showMessage("ZIP이 IndexedDB에 저장되었습니다. 실행 파일을 선택하세요.");
    } catch (error) {
      showMessage(error.message, true);
    }
  }

  async function restoreSaved() {
    try {
      savedDisks = await readRecords();
      const linkedId = new URLSearchParams(location.hash.slice(1)).get("user-disk");
      const record = savedDisks.find(item => item.id === linkedId) || savedDisks[0];
      if (record?.blob) await inspectFile(new File([record.blob], record.filename), record);
    } catch (error) {
      console.warn("Could not restore saved DOS disk:", error);
    }
  }

  async function runInCrt() {
    try {
      if (!window.Dos) throw new Error("DOS 런타임을 불러오지 못했습니다.");
      await stopCurrentDos();
      const blob = await buildBundle();
      const url = URL.createObjectURL(blob);
      bundleUrl = url;
      window.JUNIAD.games.dino.stop();
      document.body.classList.add("dos-performance-mode");
      document.getElementById("terminalInput").disabled = true;
      crtScreen.classList.add("is-dos-mode");
      crtScreen.classList.toggle("dos-crt-effects-off", !currentBundle.config.crtEffects);
      crtScreen.innerHTML = `
        <div class="user-dos-screen">
          <div class="user-dos-viewport ${currentBundle.config.pixelated ? "dos-render-pixelated" : "dos-render-smooth"}" data-dos-viewport></div>
          <div class="dos-debug-panel" data-dos-debug hidden></div>
          <div class="user-dos-toolbar">
            <button type="button" data-dos-pause aria-pressed="false">[ PAUSE ]</button>
            <button type="button" data-dos-exit>EXIT</button>
          </div>
        </div>
      `;
      const viewport = crtScreen.querySelector("[data-dos-viewport]");
      const pauseButton = crtScreen.querySelector("[data-dos-pause]");
      let dosPaused = false;
      pauseButton.addEventListener("click", () => {
        dosPaused = !dosPaused;
        dosInstance?.setPaused(dosPaused);
        pauseButton.textContent = dosPaused ? "[ RESUME ]" : "[ PAUSE ]";
        pauseButton.setAttribute("aria-pressed", String(dosPaused));
      });
      crtScreen.querySelector("[data-dos-exit]").addEventListener("click", async () => {
        await stopCurrentDos();
        crtScreen.dispatchEvent(new CustomEvent("juniad:user-dos-exit", { bubbles: true }));
      });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      dosStartedAt = performance.now();
      dosEvents = [];
      const config = currentBundle.config;
      dosInstance = window.Dos(viewport, {
        url,
        pathPrefix: "./assets/vendor/jsdos/emulators/",
        autoStart: true,
        kiosk: true,
        theme: "night",
        backend: "dosboxX",
        renderAspect: config.aspectCorrection ? "4/3" : "AsIs",
        imageRendering: config.pixelated ? "pixelated" : "smooth",
        scaleControls: 0.15,
        thinSidebar: true,
        offscreenCanvas: true,
        workerThread: true,
        volume: config.volume,
        softFullscreen: false,
        autoSave: true,
        fsChanges: { local: true },
        onEvent: (event) => {
          dosEvents.push(event);
          if (dosEvents.length > 30) dosEvents.shift();
        }
      });
      dosInstance.setNoCloud(true);
      dosResizeObserver = new ResizeObserver(() => {
        window.dispatchEvent(new Event("resize"));
      });
      dosResizeObserver.observe(viewport);
      stopCanvasScaleLock?.();
      stopCanvasScaleLock = lockCanvasScale(viewport);
      window.setTimeout(() => window.dispatchEvent(new Event("resize")), 150);
      window.dispatchEvent(new CustomEvent("juniad:dos-start"));
      startDebugPanel();
    } catch (error) {
      document.body.classList.remove("dos-performance-mode");
      crtScreen.classList.remove("is-dos-mode", "dos-crt-effects-off");
      showMessage(error.message, true);
    }
  }

  async function stopCurrentDos() {
    if (!dosInstance && !document.body.classList.contains("dos-performance-mode")) return;
    await dosInstance?.stop();
    dosInstance = null;
    crtScreen?.querySelector(".user-dos-screen")?.remove();
    if (crtScreen?.classList.contains("is-dos-mode")) crtScreen.innerHTML = "";
    dosResizeObserver?.disconnect();
    dosResizeObserver = null;
    stopCanvasScaleLock?.();
    stopCanvasScaleLock = null;
    window.clearInterval(debugTimer);
    debugTimer = null;
    crtScreen?.classList.remove("is-dos-mode", "dos-crt-effects-off");
    document.body.classList.remove("dos-performance-mode");
    const terminalInput = document.getElementById("terminalInput");
    if (terminalInput) terminalInput.disabled = false;
    if (bundleUrl) URL.revokeObjectURL(bundleUrl);
    bundleUrl = null;
    window.dispatchEvent(new CustomEvent("juniad:dos-stop"));
  }

  function startDebugPanel() {
    const panel = crtScreen.querySelector("[data-dos-debug]");
    if (!panel || !currentBundle.config.debug) return;
    panel.hidden = false;

    const update = async () => {
      const canvas = crtScreen.querySelector(".user-dos-viewport canvas");
      let version = "unavailable";
      try {
        version = await Promise.resolve(dosInstance?.getVersion?.() || "unavailable");
      } catch {
        version = "unavailable";
      }
      const rect = canvas?.getBoundingClientRect();
      panel.innerHTML = [
        `JS-DOS: ${escapeHtml(version)}`,
        `BACKEND: dosboxX / WORKER: ON`,
        `CYCLES: ${currentBundle.config.cycles}`,
        `CANVAS: ${canvas?.width || 0}×${canvas?.height || 0}`,
        `DISPLAY: ${Math.round(rect?.width || 0)}×${Math.round(rect?.height || 0)}`,
        `RUNTIME: ${Math.round((performance.now() - dosStartedAt) / 1000)}s`,
        `EVENT: ${escapeHtml(dosEvents.at(-1) || "starting")}`
      ].join("<br>");
    };
    update();
    debugTimer = window.setInterval(update, 1000);
  }

  async function renderPanel(container, screen, onExit) {
    host = container;
    crtScreen = screen;
    await restoreSaved();
    render();
    screen._juniadDosExitHandler ||= () => {};
    screen.removeEventListener("juniad:user-dos-exit", screen._juniadDosExitHandler);
    screen._juniadDosExitHandler = onExit;
    screen.addEventListener("juniad:user-dos-exit", screen._juniadDosExitHandler);
  }

  window.JUNIAD.userDisk = { renderPanel, stop: stopCurrentDos };
})();
