window.JUNIAD = window.JUNIAD || {};
window.JUNIAD.widgets = window.JUNIAD.widgets || {};

window.JUNIAD.diskAssets = [
  "./assets/disk-amber.svg",
  "./assets/disk-green.svg",
  "./assets/disk-red.svg",
  "./assets/disk-purple.svg"
];

window.JUNIAD.escapeHtml = window.JUNIAD.escapeHtml || function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
};

window.JUNIAD.safeHttpUrl = window.JUNIAD.safeHttpUrl || function safeHttpUrl(value) {
  try {
    const url = new URL(String(value));
    return ["http:", "https:"].includes(url.protocol) ? url.href : "#";
  } catch {
    return "#";
  }
};

window.JUNIAD.safeImageUrl = window.JUNIAD.safeImageUrl || function safeImageUrl(value, fallback = "") {
  const text = String(value || "");
  if (/^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(text)) return text;
  try {
    const url = new URL(text, location.href);
    return url.origin === location.origin && ["http:", "https:"].includes(url.protocol) ? url.href : fallback;
  } catch {
    return fallback;
  }
};

window.JUNIAD.safeCssColor = window.JUNIAD.safeCssColor || function safeCssColor(value) {
  const text = String(value || "");
  return /^rgba?\(\s*[\d.]+(?:\s*,\s*|\s+)[\d.]+(?:\s*,\s*|\s+)[\d.]+(?:\s*,\s*|\s+[\d.]+)?\s*(?:,\s*[\d.]+)?\s*\)$/i.test(text)
    ? text
    : "rgba(228, 174, 60, 0.28)";
};

window.JUNIAD.widgets.diskCard = function diskCard(project) {
  const escape = window.JUNIAD.escapeHtml;
  const development = project.status === "development";
  const artIndex = Number.isInteger(project.diskArtIndex) && project.diskArtIndex >= 0 && project.diskArtIndex < 4
    ? project.diskArtIndex
    : 0;
  const artwork = project.thumbnailDataUrl
    ? window.JUNIAD.safeImageUrl(project.thumbnailDataUrl, window.JUNIAD.diskAssets[artIndex])
    : window.JUNIAD.diskAssets[artIndex];
  const customArt = project.thumbnailDataUrl
    ? `<img class="disk-tab-custom-art" src="${escape(artwork)}" alt="" />`
    : `<img src="${escape(artwork)}" alt="" />`;

  return `
    <button
      type="button"
      class="disk-tab ${development ? "is-development" : ""}"
      data-project-id="${escape(project.id)}"
      draggable="true"
      aria-label="${escape(project.title)} 디스크 삽입"
      style="--disk-glow: ${escape(window.JUNIAD.safeCssColor(project.glowColor))};"
      title="더블클릭하여 디스크 설정"
    >
      <span class="disk-tab-number">${escape(project.diskNo)}</span>
      <span class="disk-tab-art">
        ${customArt}
      </span>
      <span class="disk-tab-copy">
        <strong>${escape(project.title)}</strong>
        <small>${development ? "DEVELOPMENT BUILD" : project.category === "media" ? "AUDIO / VIDEO" : "SIMULATION / MATH"}</small>
      </span>
      <span class="disk-tab-grip" aria-hidden="true">⠿</span>
    </button>
  `;
};

window.JUNIAD.widgets.diskGrid = function diskGrid(projects) {
  return projects
    .slice()
    .sort((a, b) => a.order - b.order)
    .map(window.JUNIAD.widgets.diskCard)
    .join("");
};

window.JUNIAD.widgets.videoCard = function videoCard(video) {
  const escape = window.JUNIAD.escapeHtml;
  return `
    <button type="button" class="video-tab" data-video-id="${escape(video.id)}">
      <span class="video-thumb">
        <img src="${escape(video.thumbnailUrl)}" alt="" loading="lazy" />
        <span class="video-play">▶</span>
      </span>
      <span class="disk-tab-copy">
        <strong>${escape(video.title)}</strong>
        <small>${escape(video.channel || video.tags.join(" / ").toUpperCase())}</small>
      </span>
    </button>
  `;
};

window.JUNIAD.widgets.videoGrid = function videoGrid(videos) {
  return videos.slice().sort((a, b) => a.order - b.order).map(window.JUNIAD.widgets.videoCard).join("");
};
