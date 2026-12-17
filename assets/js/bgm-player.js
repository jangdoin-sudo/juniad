window.JUNIAD = window.JUNIAD || {};

(function createBgmPlayer() {
  const files = [
    "01 A Night Of Dizzy Spells.mp3",
    "02 Underclocked (underunderclocked mix).mp3",
    "03 Chibi Ninja.mp3",
    "04 All of Us.mp3",
    "05 Come and Find Me.mp3",
    "06 Searching.mp3",
    "07 We're the Resistors.mp3",
    "08 Ascending.mp3",
    "09 Come and Find Me - B mix.mp3",
    "10 Arpanauts.mp3",
    "11 HHavok-intro.mp3",
    "12 HHavok-main.mp3",
    "13 Digital Native.mp3",
    "14 Jumpshot.mp3",
    "15 Prologue.mp3",
    "16 We're all under the stars.mp3",
    "17 Behind the waterfall lies the beginning.mp3"
  ];
  const tracks = files.map(file => ({
    name: file.replace(/^\d+\s*/, "").replace(/\.mp3$/i, "").toUpperCase(),
    source: `./assets/music/${encodeURIComponent(file)}`
  }));

  const audio = new Audio();
  const display = document.getElementById("bgmDisplay");
  const playlist = document.getElementById("bgmPlaylist");
  const volumePanel = document.getElementById("bgmVolume");
  const volumeValue = document.getElementById("bgmVolumeValue");
  const volumeBar = document.getElementById("bgmVolumeBar");
  const trackName = document.getElementById("bgmTrackName");
  const state = document.getElementById("bgmState");
  const progress = document.getElementById("bgmProgress");
  const elapsed = document.getElementById("bgmElapsed");
  const duration = document.querySelector(".ipod-time span:last-child");
  const player = document.querySelector("[data-ipod-player]");
  const wheelToggle = document.querySelector(".ipod-toggle");
  let trackIndex = 0;
  let menuIndex = 0;
  let menuOpen = false;
  let volumeOpen = false;
  let hideTimer = null;
  let wasPlayingBeforeDos = false;
  let dosActive = false;

  audio.preload = "metadata";
  audio.volume = 0.42;

  function keepPlayerOpen() {
    if (dosActive) return;
    player.classList.add("is-open");
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => {
      player.classList.remove("is-open");
    }, 8000);
  }

  function peekPlayer() {
    if (dosActive) return;
    if (player.classList.contains("is-open")) return;
    player.classList.remove("is-peeking");
    void player.offsetWidth;
    player.classList.add("is-peeking");
    window.setTimeout(() => player.classList.remove("is-peeking"), 1300);
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds)) return "--:--";
    return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
  }

  function renderPlaylist() {
    playlist.innerHTML = `
      <div class="ipod-list-heading">MUSIC / 17 TRACKS</div>
      <div class="ipod-list-scroll">
        ${tracks.map((track, index) => `
          <div class="ipod-list-item ${index === menuIndex ? "is-selected" : ""}" data-track-index="${index}">
            <span>${String(index + 1).padStart(2, "0")}</span>
            <strong title="${track.name}"><span>${track.name}</span></strong>
          </div>
        `).join("")}
      </div>
    `;
    playlist.querySelector(".is-selected")?.scrollIntoView({ block: "nearest" });
  }

  function setMenu(open) {
    menuOpen = open;
    volumeOpen = false;
    display.classList.toggle("show-playlist", menuOpen);
    display.classList.remove("show-volume");
    if (menuOpen) {
      menuIndex = trackIndex;
      renderPlaylist();
    }
  }

  function setVolume(open) {
    volumeOpen = open;
    menuOpen = false;
    display.classList.toggle("show-volume", volumeOpen);
    display.classList.remove("show-playlist");
    if (volumeOpen) {
      volumePanel.setAttribute("aria-hidden", "false");
      updateVolume();
    }
  }

  function updateVolume() {
    const percent = Math.round(audio.volume * 100);
    volumeValue.textContent = `${percent}%`;
    volumeBar.style.width = `${percent}%`;
  }

  function changeVolume(direction) {
    audio.volume = Math.max(0, Math.min(1, audio.volume + direction * 0.05));
    updateVolume();
  }

  function loadTrack(index, autoplay = false) {
    trackIndex = (index + tracks.length) % tracks.length;
    audio.src = tracks[trackIndex].source;
    trackName.textContent = `${String(trackIndex + 1).padStart(2, "0")} / ${tracks[trackIndex].name}`;
    progress.style.width = "0";
    elapsed.textContent = "0:00";
    duration.textContent = "--:--";
    if (autoplay) audio.play().catch(showPlaybackError);
  }

  function showPlaybackError() {
    state.textContent = "ERROR";
    display.classList.remove("is-playing");
  }

  async function togglePlayback() {
    keepPlayerOpen();
    setMenu(false);
    if (audio.paused) {
      try {
        await audio.play();
      } catch {
        showPlaybackError();
      }
    } else {
      audio.pause();
    }
  }

  function changeTrack(direction) {
    keepPlayerOpen();
    if (volumeOpen) {
      changeVolume(direction);
      return;
    }
    if (menuOpen) {
      menuIndex = (menuIndex + direction + tracks.length) % tracks.length;
      renderPlaylist();
      return;
    }
    loadTrack(trackIndex + direction, !audio.paused);
  }

  function scrubTimeline(direction) {
    if (!Number.isFinite(audio.duration)) return;
    const step = Math.max(2, audio.duration * 0.02);
    audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + direction * step));
  }

  function wheelAction(direction) {
    if (volumeOpen) changeVolume(direction);
    else if (menuOpen) changeTrack(direction);
    else scrubTimeline(direction);
  }

  function selectTrack() {
    if (volumeOpen) {
      setVolume(false);
      return;
    }
    if (!menuOpen) {
      togglePlayback();
      return;
    }
    loadTrack(menuIndex, true);
    setMenu(false);
  }

  player.addEventListener("wheel", event => {
    if (document.activeElement !== player && !player.contains(document.activeElement)) {
      return;
    }

    event.preventDefault();
    const direction = event.deltaY > 0 || event.deltaX > 0 ? 1 : -1;
    wheelAction(direction);
  }, { passive: false });

  let wheelPointerId = null;
  let previousWheelAngle = null;
  let wheelRotation = 0;
  let wheelDragged = false;

  function pointerAngle(event) {
    const bounds = player.getBoundingClientRect();
    const x = event.clientX - (bounds.left + bounds.width * 0.5);
    const y = event.clientY - (bounds.top + bounds.height * 0.683);
    return Math.atan2(y, x);
  }

  function isOnClickWheel(event) {
    const bounds = player.getBoundingClientRect();
    const dx = event.clientX - (bounds.left + bounds.width * 0.5);
    const dy = event.clientY - (bounds.top + bounds.height * 0.683);
    const radius = Math.hypot(dx, dy);
    return radius >= bounds.width * 0.14 && radius <= bounds.width * 0.36;
  }

  player.addEventListener("pointerdown", event => {
    if (event.target.closest("[data-bgm-action]")) return;
    if (!isOnClickWheel(event)) return;
    keepPlayerOpen();
    player.classList.add("has-focus");
    player.focus({ preventScroll: true });
    wheelPointerId = event.pointerId;
    previousWheelAngle = pointerAngle(event);
    wheelRotation = 0;
    wheelDragged = false;
    player.setPointerCapture(event.pointerId);
  });

  player.addEventListener("pointermove", event => {
    if (event.pointerId !== wheelPointerId) return;
    const currentAngle = pointerAngle(event);
    let delta = currentAngle - previousWheelAngle;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    wheelRotation += delta;
    previousWheelAngle = currentAngle;

    if (Math.abs(wheelRotation) >= 0.18) {
      event.preventDefault();
      wheelAction(wheelRotation > 0 ? 1 : -1);
      wheelRotation = 0;
      wheelDragged = true;
    }
  });

  function finishWheelGesture(event) {
    if (event.pointerId !== wheelPointerId) return;
    if (player.hasPointerCapture(event.pointerId)) player.releasePointerCapture(event.pointerId);
    wheelPointerId = null;
    previousWheelAngle = null;
  }

  player.addEventListener("pointerup", finishWheelGesture);
  player.addEventListener("pointercancel", finishWheelGesture);
  player.addEventListener("click", event => {
    if (!wheelDragged) return;
    event.preventDefault();
    event.stopPropagation();
    wheelDragged = false;
  }, true);

  player.addEventListener("focus", () => {
    player.classList.add("has-focus");
  });

  player.addEventListener("focusout", event => {
    if (!player.contains(event.relatedTarget)) player.classList.remove("has-focus");
  });

  audio.addEventListener("play", () => {
    state.textContent = "PLAY";
    display.classList.add("is-playing");
    wheelToggle.setAttribute("aria-label", "Pause background music");
  });

  audio.addEventListener("pause", () => {
    state.textContent = audio.currentTime > 0 ? "PAUSE" : "STOP";
    display.classList.remove("is-playing");
    wheelToggle.setAttribute("aria-label", "Play background music");
  });

  audio.addEventListener("loadedmetadata", () => {
    duration.textContent = formatTime(audio.duration);
  });

  audio.addEventListener("timeupdate", () => {
    elapsed.textContent = formatTime(audio.currentTime);
    progress.style.width = audio.duration
      ? `${audio.currentTime / audio.duration * 100}%`
      : "0";
  });

  audio.addEventListener("ended", () => loadTrack(trackIndex + 1, true));

  window.addEventListener("juniad:game-start", () => {
    if (audio.paused) togglePlayback();
  });

  window.addEventListener("juniad:video-start", () => {
    if (!audio.paused) audio.pause();
  });

  window.addEventListener("juniad:dos-start", () => {
    dosActive = true;
    window.clearTimeout(hideTimer);
    player.classList.remove("is-open", "is-peeking");
    wasPlayingBeforeDos = !audio.paused;
    if (wasPlayingBeforeDos) audio.pause();
  });

  window.addEventListener("juniad:dos-stop", () => {
    dosActive = false;
    if (wasPlayingBeforeDos) audio.play().catch(showPlaybackError);
    wasPlayingBeforeDos = false;
  });

  document.querySelectorAll("[data-bgm-action]").forEach(control => {
    control.addEventListener("click", event => {
      event.stopPropagation();
      const action = control.dataset.bgmAction;
      keepPlayerOpen();
      if (action === "toggle") togglePlayback();
      else if (action === "select") selectTrack();
      else if (action === "previous") changeTrack(-1);
      else if (action === "next") changeTrack(1);
      else if (action === "menu") {
        if (!menuOpen && !volumeOpen) setMenu(true);
        else if (menuOpen) setVolume(true);
        else {
          setVolume(false);
        }
      }
    });
  });

  document.addEventListener("click", event => {
    const listItem = event.target.closest("[data-track-index]");
    if (listItem) {
      menuIndex = Number(listItem.dataset.trackIndex);
      renderPlaylist();
      selectTrack();
      return;
    }
    if (event.target.closest("[data-ipod-player]")) keepPlayerOpen();
  });

  loadTrack(0);
  updateVolume();
  window.setTimeout(peekPlayer, 700);
  window.setInterval(peekPlayer, 14000);
})();
