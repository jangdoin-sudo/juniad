window.JUNIAD = window.JUNIAD || {};

window.JUNIAD.visitorCounter = (function createVisitorCounter() {
  const today = new Date().toISOString().slice(0, 10);
  const storageKey = "juniad-demo-visitors-total";
  const todayKey = `juniad-demo-visitors-${today}`;
  const sessionKey = `juniad-demo-visit-counted-${today}`;
  let total = Number(sessionStorage.getItem(storageKey) || 0);
  let daily = Number(sessionStorage.getItem(todayKey) || 0);

  if (!sessionStorage.getItem(sessionKey)) {
    total += 1;
    daily += 1;
    sessionStorage.setItem(storageKey, String(total));
    sessionStorage.setItem(todayKey, String(daily));
    sessionStorage.setItem(sessionKey, "1");
  }

  function format() {
    return `${String(daily).padStart(6, "0")} / ${String(total).padStart(6, "0")}`;
  }

  window.setTimeout(() => {
    window.dispatchEvent(new CustomEvent("juniad:visitors-ready", {
      detail: { daily, total, display: format(), mode: "demo" }
    }));
  });

  return { getDaily: () => daily, getTotal: () => total, format, isDemo: () => true };
})();
