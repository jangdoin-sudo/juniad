window.JUNIAD = window.JUNIAD || {};

window.JUNIAD.mainDiskLibrary = (function createMainDiskLibrary() {
  const DB_NAME = "juniad-main-disk-library";
  const STORE_NAME = "disks";
  const defaults = new Map([
    ...window.JUNIAD.projects.map(project => [`disk:${project.id}`, structuredClone(project)]),
    ...window.JUNIAD.videos.map(video => [`video:${video.id}`, structuredClone(video)])
  ]);

  function openDatabase() {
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

  async function readAll() {
    const db = await openDatabase();
    try {
      return await new Promise((resolve, reject) => {
        const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally {
      db.close();
    }
  }

  async function save(item, kind = "disk") {
    const record = {
      ...structuredClone(item),
      id: item.id,
      kind,
      updatedAt: Date.now()
    };
    const db = await openDatabase();
    try {
      await new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, "readwrite");
        transaction.objectStore(STORE_NAME).put(record);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });
    } finally {
      db.close();
    }
  }

  async function reset(id, kind = "disk") {
    const base = defaults.get(`${kind}:${id}`);
    if (!base) {
      await remove(id, kind);
      return null;
    }
    const db = await openDatabase();
    try {
      await new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, "readwrite");
        transaction.objectStore(STORE_NAME).delete(id);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });
    } finally {
      db.close();
    }
    return apply(id, base, kind);
  }

  function apply(id, values, kind = "disk") {
    const items = kind === "video" ? window.JUNIAD.videos : window.JUNIAD.projects;
    let item = items.find(candidate => candidate.id === id);
    if (!item) {
      item = kind === "video" ? normalizeVideo(values) : structuredClone(values);
      items.push(item);
    } else {
      Object.assign(item, structuredClone(values));
    }
    if (kind === "video") normalizeVideo(item);
    return item;
  }

  async function load() {
    if (localStorage.getItem("juniad-video-library-version") !== "2") {
      const db = await openDatabase();
      try {
        await new Promise((resolve, reject) => {
          const transaction = db.transaction(STORE_NAME, "readwrite");
          const store = transaction.objectStore(STORE_NAME);
          const request = store.getAll();
          request.onsuccess = () => {
            request.result
              .filter(record => record.kind === "video")
              .forEach(record => store.delete(record.id));
          };
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error);
        });
        localStorage.setItem("juniad-video-library-version", "2");
      } finally {
        db.close();
      }
    }
    const records = await readAll();
    records.forEach(record => apply(record.id, record, record.kind || "disk"));
    return window.JUNIAD.projects;
  }

  async function remove(id, kind = "disk") {
    const db = await openDatabase();
    try {
      await new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, "readwrite");
        transaction.objectStore(STORE_NAME).delete(id);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });
    } finally {
      db.close();
    }
    const items = kind === "video" ? window.JUNIAD.videos : window.JUNIAD.projects;
    const index = items.findIndex(item => item.id === id);
    if (index >= 0) items.splice(index, 1);
  }

  function normalizeVideo(video) {
    const parsed = new URL(video.url);
    const videoId = parsed.hostname === "youtu.be"
      ? parsed.pathname.slice(1)
      : parsed.searchParams.get("v");
    Object.assign(video, {
      library: "video",
      provider: "youtube",
      videoId,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=0&playsinline=1&controls=1&rel=0&modestbranding=1`
    });
    return video;
  }

  function exportSource(kind) {
    const isVideo = kind === "video";
    const items = structuredClone(isVideo ? window.JUNIAD.videos : window.JUNIAD.projects)
      .map(item => {
        if (isVideo) {
          delete item.library;
          delete item.provider;
          delete item.videoId;
          delete item.thumbnailUrl;
          delete item.embedUrl;
        }
        delete item.updatedAt;
        delete item.kind;
        return item;
      });
    const body = `${JSON.stringify(items, null, 2).replace(/"([^"]+)":/g, "$1:")}`;
    const source = isVideo
      ? `window.JUNIAD = window.JUNIAD || {};\n\nwindow.JUNIAD.videos = ${body}.map(video => {\n  const parsed = new URL(video.url);\n  const videoId = parsed.hostname === "youtu.be"\n    ? parsed.pathname.slice(1)\n    : parsed.searchParams.get("v");\n  return { ...video, library: "video", provider: "youtube", videoId, thumbnailUrl: \`https://i.ytimg.com/vi/\${videoId}/mqdefault.jpg\`, embedUrl: \`https://www.youtube-nocookie.com/embed/\${videoId}?autoplay=0&playsinline=1&controls=1&rel=0&modestbranding=1\` };\n});\n`
      : `window.JUNIAD = window.JUNIAD || {};\n\nwindow.JUNIAD.projects = ${body};\n`;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
    link.download = isVideo ? "video-data.js" : "project-data.js";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return {
    load,
    save,
    reset,
    remove,
    exportSource,
    normalizeVideo,
    getDefault: (id, kind = "disk") => structuredClone(defaults.get(`${kind}:${id}`))
  };
})();
