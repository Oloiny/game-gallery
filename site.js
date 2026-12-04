const siteRoot = new URL("./", document.baseURI);

function supportedUrl(value, siteOnly = false) {
  if (typeof value !== "string" || !value.trim()) return null;

  try {
    const url = new URL(value, siteRoot);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    if (siteOnly && (url.origin !== siteRoot.origin || !url.pathname.startsWith(siteRoot.pathname))) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

function makeElement(tag, className, content) {
  const element = document.createElement(tag);
  element.className = className;
  if (content) element.textContent = content;
  return element;
}

function setCover(container, game) {
  const url = supportedUrl(game.cover);
  if (!url) return;

  const image = document.createElement("img");
  image.alt = "";
  image.loading = "lazy";
  image.addEventListener("error", () => image.remove(), { once: true });
  image.src = url.href;
  container.append(image);
}

function renderCatalog(games) {
  const status = document.getElementById("catalog-status");
  const list = document.getElementById("catalog-list");
  if (!games.length) {
    status.textContent = "暂无游戏上架。";
    return;
  }

  for (const game of games) {
    const card = makeElement("li", "card");
    const link = document.createElement("a");
    const detailUrl = new URL("demo.html", siteRoot);
    detailUrl.searchParams.set("id", game.id);
    link.href = detailUrl.href;

    const cover = makeElement("div", "cover");
    setCover(cover, game);
    const copy = makeElement("div", "card-content");
    copy.append(makeElement("p", "game-type", game.type), makeElement("h3", "card-title", game.title));
    if (game.description) copy.append(makeElement("p", "description", game.description));
    link.append(cover, copy);
    card.append(link);
    list.append(card);
  }

  status.hidden = true;
  list.hidden = false;
}

function setupPlayer(game, url) {
  const playButton = document.getElementById("play-button");
  const openBuild = document.getElementById("open-build");
  const player = document.getElementById("player");
  const frameContainer = document.getElementById("frame-container");
  const fullscreenButton = document.getElementById("fullscreen-button");
  const closeButton = document.getElementById("close-button");

  playButton.hidden = false;
  openBuild.href = url.href;
  openBuild.hidden = false;
  player.classList.toggle("portrait-player", game.orientation === "portrait");
  fullscreenButton.hidden = false;

  function updateFullscreenLabel() {
    const expanded = document.fullscreenElement === player || player.classList.contains("is-expanded");
    fullscreenButton.textContent = expanded ? "退出全屏" : "全屏";
  }

  document.addEventListener("fullscreenchange", updateFullscreenLabel);

  playButton.addEventListener("click", () => {
    const frame = document.createElement("iframe");
    frame.title = `${game.title}试玩窗口`;
    frame.allow = "autoplay; fullscreen; gamepad";
    frame.allowFullscreen = true;
    frame.src = url.href;
    frameContainer.replaceChildren(frame);
    player.hidden = false;
    playButton.hidden = true;
    closeButton.focus();
  });

  fullscreenButton.addEventListener("click", async () => {
    if (document.fullscreenElement === player) {
      await document.exitFullscreen();
    } else if (player.classList.contains("is-expanded")) {
      player.classList.remove("is-expanded");
    } else {
      try {
        await player.requestFullscreen();
      } catch {
        player.classList.add("is-expanded");
      }
    }
    updateFullscreenLabel();
  });

  closeButton.addEventListener("click", async () => {
    if (document.fullscreenElement === player) await document.exitFullscreen();
    player.classList.remove("is-expanded");
    updateFullscreenLabel();
    frameContainer.replaceChildren();
    player.hidden = true;
    playButton.hidden = false;
    playButton.focus();
  });
}

function renderDetail(games) {
  const status = document.getElementById("demo-status");
  const id = new URLSearchParams(window.location.search).get("id");
  const game = games.find((entry) => entry.id === id);
  if (!game) {
    status.textContent = "没有找到这款游戏。";
    return;
  }

  document.title = `${game.title} · Andy的游戏实验室`;
  document.getElementById("demo-type").textContent = game.type;
  document.getElementById("demo-title").textContent = game.title;
  setCover(document.getElementById("demo-cover"), game);

  const description = document.getElementById("demo-description");
  description.textContent = game.description || "";
  description.hidden = !game.description;

  const webBuild = game.mode === "web" ? supportedUrl(game.entry, true) : null;
  const externalLink = game.mode === "link" ? supportedUrl(game.url) : null;
  if (webBuild) setupPlayer(game, webBuild);
  if (externalLink) {
    const link = document.getElementById("demo-link");
    link.href = externalLink.href;
    link.textContent = game.action === "play" ? "打开试玩链接" : "下载 Demo";
    if (game.action !== "play" && externalLink.origin === siteRoot.origin) link.download = "";
    link.hidden = false;
  }

  const available = Boolean(webBuild || externalLink);
  document.getElementById("demo-actions").hidden = !available;
  document.getElementById("demo-availability").hidden = available;
  status.hidden = true;
  document.getElementById("demo").hidden = false;
}

async function loadGames() {
  const detail = document.body.dataset.page === "detail";
  const status = document.getElementById(detail ? "demo-status" : "catalog-status");
  status.textContent = detail ? "正在加载游戏详情…" : "正在加载游戏目录…";
  status.hidden = false;

  try {
    const response = await fetch(new URL("games.json", siteRoot), { cache: "no-cache" });
    if (!response.ok) throw new Error("Catalog request failed");
    const games = await response.json();
    if (!Array.isArray(games)) throw new Error("Expected a list of games");

    if (detail) renderDetail(games);
    else renderCatalog(games);
  } catch {
    status.textContent = "游戏目录暂时无法加载，请稍后刷新页面。";
    status.hidden = false;
  }
}

loadGames();
