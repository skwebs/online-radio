const audio = document.getElementById("audioPlayer");
const playBtn = document.getElementById("playBtn");
const statusBadge = document.getElementById("statusBadge");
const volumeSlider = document.getElementById("volumeSlider");
const stationDropdown = document.getElementById("stationDropdown");
const installAppBtn = document.getElementById("installAppBtn");
const openAppBtn = document.getElementById("openAppBtn");

let isPlaying = false;
let hlsInstance = null;
let deferredPrompt = null;

// 1. Retrieve saved station from localStorage, or default to Vividh Bharati
const savedStationUrl = localStorage.getItem("selected_station_url");
const initialStation = STATIONS.find((s) => s.url === savedStationUrl) || STATIONS[0];
let currentStationUrl = initialStation.url;

// 2. Populate dropdown and set the saved station as selected
STATIONS.forEach((station) => {
  const option = document.createElement("option");
  option.value = station.url;
  option.textContent = station.name;
  if (station.url === currentStationUrl) {
    option.selected = true;
  }
  stationDropdown.appendChild(option);
});

function setStatus(text, type = "") {
  statusBadge.textContent = text;
  statusBadge.className = "status";
  if (type) statusBadge.classList.add(type);
}

function jumpToLiveEdge() {
  if (hlsInstance && hlsInstance.liveSyncPosition) {
    audio.currentTime = hlsInstance.liveSyncPosition;
  } else if (audio.seekable && audio.seekable.length > 0) {
    audio.currentTime = audio.seekable.end(audio.seekable.length - 1);
  }
}

function loadSource(url) {
  currentStationUrl = url;

  if (Hls.isSupported()) {
    if (hlsInstance) {
      hlsInstance.destroy();
    }
    hlsInstance = new Hls({
      liveSyncDurationCount: 3,
      liveMaxLatencyDurationCount: 6
    });
    hlsInstance.loadSource(url);
    hlsInstance.attachMedia(audio);

    hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {
      if (isPlaying) {
        jumpToLiveEdge();
        audio.play().catch(console.error);
      }
    });

    hlsInstance.on(Hls.Events.ERROR, (event, data) => {
      if (data.fatal) {
        setStatus("Stream Error");
      }
    });
  } else if (audio.canPlayType("application/vnd.apple.mpegurl")) {
    audio.src = url;
    if (isPlaying) {
      audio.play().catch(console.error);
    }
  }
}

playBtn.addEventListener("click", () => {
  if (!isPlaying) {
    setStatus("Connecting...", "buffering");

    if (!hlsInstance && !audio.src) {
      loadSource(currentStationUrl);
    } else {
      jumpToLiveEdge();
    }

    audio.play()
      .then(() => {
        isPlaying = true;
        playBtn.textContent = "⏸";
        setStatus("LIVE", "live");
      })
      .catch((err) => {
        console.error("Playback failed:", err);
        loadSource(currentStationUrl);
        audio.play().catch(console.error);
      });
  } else {
    audio.pause();
    if (hlsInstance) {
      hlsInstance.stopLoad();
    }
    isPlaying = false;
    playBtn.textContent = "▶";
    setStatus("Paused");
  }
});

// 3. Save selection to localStorage on station change
stationDropdown.addEventListener("change", (e) => {
  const newUrl = e.target.value;
  localStorage.setItem("selected_station_url", newUrl);

  if (isPlaying) {
    setStatus("Switching...", "buffering");
  }
  loadSource(newUrl);
});

volumeSlider.addEventListener("input", (e) => {
  audio.volume = e.target.value;
});

// ----------------------------------------------------
// PWA: Service Worker Registration & UI Detection
// ----------------------------------------------------
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .then((reg) => console.log("SW registered:", reg.scope))
      .catch((err) => console.error("SW registration failed:", err));
  });
}

function isRunningStandalone() {
  const urlParams = new URLSearchParams(window.location.search);
  const isPwaUrl = urlParams.has("custom_protocol") || urlParams.get("source") === "pwa";

  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: window-controls-overlay)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.navigator.standalone === true ||
    isPwaUrl
  );
}

async function updatePwaUI() {
  if (isRunningStandalone()) {
    installAppBtn.style.display = "none";
    openAppBtn.style.display = "none";
    return;
  }

  let isInstalled = localStorage.getItem("pwa_installed") === "true";

  if ("getInstalledRelatedApps" in navigator) {
    try {
      const relatedApps = await navigator.getInstalledRelatedApps();
      if (relatedApps.length > 0) {
        isInstalled = true;
      }
    } catch (err) {
      console.warn("getInstalledRelatedApps error:", err);
    }
  }

  if (isInstalled) {
    openAppBtn.style.display = "inline-block";
    installAppBtn.style.display = "none";
  } else if (deferredPrompt) {
    installAppBtn.style.display = "inline-block";
    openAppBtn.style.display = "none";
  }
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  updatePwaUI();
});

installAppBtn.addEventListener("click", async () => {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      localStorage.setItem("pwa_installed", "true");
      updatePwaUI();
    }
    deferredPrompt = null;
  }
});

window.addEventListener("appinstalled", () => {
  localStorage.setItem("pwa_installed", "true");
  deferredPrompt = null;
  updatePwaUI();
});

openAppBtn.addEventListener("click", (e) => {
  e.preventDefault();
  const protocolUrl = "web+airradio://open";
  const link = document.createElement("a");
  link.href = protocolUrl;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
});

window.addEventListener("DOMContentLoaded", updatePwaUI);
window.addEventListener("load", updatePwaUI);
window.matchMedia("(display-mode: standalone)").addEventListener("change", updatePwaUI);