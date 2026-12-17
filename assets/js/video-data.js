window.JUNIAD = window.JUNIAD || {};

window.JUNIAD.videos = [
  {
    id: "video-sample-01",
    url: "https://youtu.be/tBJY-nRUasM?si=qH9TYF8fwYVbTlQF",
    title: "JUNIAD VIDEO 01",
    tags: ["sample", "demo"],
    order: 10
  },
  {
    id: "video-sample-02",
    url: "https://youtu.be/UmZncnwHkaY?si=NYPz74_2_HRKG0sG",
    title: "JUNIAD VIDEO 02",
    tags: ["sample", "media"],
    order: 20
  },
  {
    id: "video-sample-03",
    url: "https://youtu.be/h_rvGdSqYaU?si=QfBxM92bmbCfYlOE",
    title: "JUNIAD VIDEO 03",
    tags: ["sample", "showcase"],
    order: 30
  }
].map(video => {
  const parsed = new URL(video.url);
  const videoId = parsed.hostname === "youtu.be"
    ? parsed.pathname.slice(1)
    : parsed.searchParams.get("v");

  return {
    ...video,
    library: "video",
    provider: "youtube",
    videoId,
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=0&playsinline=1&controls=1&rel=0&modestbranding=1`
  };
});
