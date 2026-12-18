window.JUNIAD = window.JUNIAD || {};

window.JUNIAD.createYouTubeVideo = function createYouTubeVideo(video) {
  const parsed = new URL(video.url);
  const allowedHosts = new Set(["youtu.be", "www.youtube.com", "youtube.com", "m.youtube.com"]);
  if (!allowedHosts.has(parsed.hostname)) throw new Error("Unsupported video host.");
  const videoId = parsed.hostname === "youtu.be"
    ? parsed.pathname.slice(1)
    : parsed.searchParams.get("v");
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId || "")) throw new Error("Invalid YouTube video ID.");

  return {
    ...video,
    library: "video",
    provider: "youtube",
    videoId,
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=0&playsinline=1&controls=1&rel=0&modestbranding=1`
  };
};

window.JUNIAD.videos = [
  {
    id: "juniad-video-01",
    url: "https://www.youtube.com/watch?v=uerNtYhgzSw",
    title: "daisy bell",
    channel: "Nebbed",
    tags: ["video", "juniad"],
    order: 10
  }
].map(window.JUNIAD.createYouTubeVideo);
