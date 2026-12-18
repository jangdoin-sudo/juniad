window.JUNIAD = window.JUNIAD || {};

window.JUNIAD.visitorCounter = (function createVisitorCounter() {
  const API_URL = "https://juniad-visitor-counter.jangdoin.workers.dev/visits";
  const today = new Date().toISOString().slice(0, 10);
  const cacheKey = "juniad-visitor-cache";
  const sessionKey = `juniad-visitor-session-${today}`;
  const sessionId = sessionStorage.getItem(sessionKey) || crypto.randomUUID();
  const cached = JSON.parse(sessionStorage.getItem(cacheKey) || '{"today":0,"total":0}');
  let total = Number(cached.total || 0);
  let daily = Number(cached.today || 0);
  sessionStorage.setItem(sessionKey, sessionId);

  function format() {
    return `${String(daily).padStart(6, "0")} / ${String(total).padStart(6, "0")}`;
  }

  function publish(mode = "live") {
    sessionStorage.setItem(cacheKey, JSON.stringify({ today: daily, total }));
    window.dispatchEvent(new CustomEvent("juniad:visitors-ready", {
      detail: { daily, total, display: format(), mode }
    }));
  }

  async function refresh() {
    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-ID": sessionId
        }
      });
      if (!response.ok) throw new Error(`Visitor counter failed: ${response.status}`);
      const result = await response.json();
      daily = Number(result.today || 0);
      total = Number(result.total || 0);
      publish("live");
    } catch (error) {
      console.warn("Could not refresh visitor counter:", error);
      publish("cache");
    }
  }

  window.setTimeout(() => {
    publish("cache");
    refresh();
  });

  return { getDaily: () => daily, getTotal: () => total, format, refresh, isDemo: () => false };
})();
