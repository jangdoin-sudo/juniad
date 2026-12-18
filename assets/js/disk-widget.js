window.JUNIAD = window.JUNIAD || {};
window.JUNIAD.widgets = window.JUNIAD.widgets || {};

window.JUNIAD.diskAssets = [
  "./assets/disk-amber.svg",
  "./assets/disk-green.svg",
  "./assets/disk-red.svg",
  "./assets/disk-purple.svg"
];

window.JUNIAD.widgets.diskCard = function diskCard(project) {
  const development = project.status === "development";
  const customArt = project.thumbnailDataUrl
    ? `<img class="disk-tab-custom-art" src="${project.thumbnailDataUrl}" alt="" />`
    : `<img src="${window.JUNIAD.diskAssets[project.diskArtIndex || 0]}" alt="" />`;

  return `
    <button
      type="button"
      class="disk-tab ${development ? "is-development" : ""}"
      data-project-id="${project.id}"
      draggable="true"
      aria-label="${project.title} 디스크 삽입"
      style="--disk-glow: ${project.glowColor};"
      title="더블클릭하여 디스크 설정"
    >
      <span class="disk-tab-number">${project.diskNo}</span>
      <span class="disk-tab-art">
        ${customArt}
      </span>
      <span class="disk-tab-copy">
        <strong>${project.title}</strong>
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
  return `
    <button type="button" class="video-tab" data-video-id="${video.id}">
      <span class="video-thumb">
        <img src="${video.thumbnailUrl}" alt="" loading="lazy" />
        <span class="video-play">▶</span>
      </span>
      <span class="disk-tab-copy">
        <strong>${video.title}</strong>
        <small>${video.channel || video.tags.join(" / ").toUpperCase()}</small>
      </span>
    </button>
  `;
};

window.JUNIAD.widgets.videoGrid = function videoGrid(videos) {
  return videos.slice().sort((a, b) => a.order - b.order).map(window.JUNIAD.widgets.videoCard).join("");
};
