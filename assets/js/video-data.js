window.JUNIAD = window.JUNIAD || {};

window.JUNIAD.videos = [
  {
    id: "juniad-video-01",
    url: "https://www.youtube.com/watch?v=uerNtYhgzSw",
    title: "daisy bell",
    channel: "Nebbed",
    tags: ["video", "juniad"],
    order: 10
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
