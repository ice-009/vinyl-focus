(() => {
  const selectors = {
    player: 'ytmusic-player-bar',
    title: '.title',
    artist: '.byline',
    artwork: '#thumbnail img, img.thumbnail-image, img.image, img.ytmusic-player-bar',
    previous: '.previous-button, #previous-button',
    toggle: '#play-pause-button, .play-pause-button',
    next: '.next-button, #next-button',
    media: '#movie_player video.html5-main-video, #movie_player video, video.html5-main-video'
  };

  const icon = (paths) =>
    `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"
          aria-hidden="true" focusable="false">${paths}</svg>`;
  const playIcon = icon('<path d="M9 5.5 19 12 9 18.5Z" fill="currentColor"/>');
  const pauseIcon = icon('<path d="M9 6v12m6-12v12" stroke-width="3"/>');

  const host = document.createElement('div');
  host.hidden = true;
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <dialog class="focus" aria-label="Vinyl Focus">
      <button class="close" type="button" aria-label="Exit focus mode" autofocus>
        ${icon('<path d="m6 6 12 12M18 6 6 18"/>')}
      </button>
      <div class="stage">
        <div class="record" data-playing="false" aria-hidden="true">
          <div class="label">
            <img class="art" alt="" hidden>
            <span class="spindle"></span>
          </div>
        </div>
        <div class="track" aria-live="polite" aria-atomic="true">
          <h1 class="title">No track playing</h1>
          <p class="artist"></p>
        </div>
        <div class="controls">
          <button class="previous" type="button" aria-label="Previous track">
            ${icon('<path d="M6 6v12m12-12-9 6 9 6Z" fill="currentColor"/>')}
          </button>
          <button class="toggle" type="button" aria-label="Play">
            ${playIcon}
          </button>
          <button class="next" type="button" aria-label="Next track">
            ${icon('<path d="M18 6v12M6 6l9 6-9 6Z" fill="currentColor"/>')}
          </button>
        </div>
        <div class="timeline">
          <span class="elapsed" aria-hidden="true">0:00</span>
          <input class="progress" type="range" aria-label="Track position"
                 min="0" max="0" value="0" step="any" disabled>
          <span class="duration" aria-hidden="true">0:00</span>
        </div>
      </div>
    </dialog>
  `;

  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = chrome.runtime.getURL('focus.css');
  style.addEventListener('load', () => { host.hidden = false; }, { once: true });
  root.prepend(style);
  document.body.append(host);

  const dialog = root.querySelector('.focus');
  const close = root.querySelector('.close');
  const record = root.querySelector('.record');
  const art = root.querySelector('.art');
  const title = root.querySelector('.title');
  const artist = root.querySelector('.artist');
  const previous = root.querySelector('.previous');
  const toggle = root.querySelector('.toggle');
  const next = root.querySelector('.next');
  const elapsed = root.querySelector('.elapsed');
  const progress = root.querySelector('.progress');
  const duration = root.querySelector('.duration');

  let refreshInterval;
  let returnFocus;
  let menuSearch;
  let artworkUrl = '';
  let seeking = false;

  const player = () => document.querySelector(selectors.player);
  const media = () => document.querySelector(selectors.media);
  const isAvailable = (control) =>
    Boolean(control && !control.hasAttribute('disabled') && control.getAttribute('aria-disabled') !== 'true');
  const isAdPlaying = () => Boolean(document.querySelector('#movie_player.ad-showing'));
  const isPlaying = (element) => Boolean(element && !element.paused && !element.ended);

  function timeLabel(seconds) {
    const total = Math.floor(seconds) || 0;
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const remainder = String(total % 60).padStart(2, '0');
    if (!hours) return `${minutes}:${remainder}`;
    return `${hours}:${String(minutes).padStart(2, '0')}:${remainder}`;
  }

  function setText(element, value) {
    if (element.textContent !== value) element.textContent = value;
  }

  function setPosition(position, length) {
    setText(elapsed, timeLabel(position));
    progress.setAttribute('aria-valuetext', `${timeLabel(position)} of ${timeLabel(length)}`);
    progress.style.setProperty('--progress', `${length ? position / length * 100 : 0}%`);
  }

  function refresh() {
    const bar = player();
    const video = media();
    const ad = isAdPlaying();
    const trackTitle = bar?.querySelector(selectors.title)?.textContent.trim();
    const byline = bar?.querySelector(selectors.artist)?.textContent.trim();
    const thumbnail = bar?.querySelector(selectors.artwork);
    const source = thumbnail?.currentSrc || thumbnail?.src || '';
    const playing = isPlaying(video);

    setText(title, ad ? 'Advertisement' : (trackTitle || 'No track playing'));
    setText(artist, ad ? '' : (byline?.split(' • ')[0] || ''));
    record.dataset.playing = String(playing && !ad);

    const nextArtwork = !ad && trackTitle && /^https:\/\//.test(source) ? source : '';
    if (nextArtwork !== artworkUrl) {
      artworkUrl = nextArtwork;
      art.hidden = true;
      if (artworkUrl) art.src = artworkUrl;
      else art.removeAttribute('src');
    }

    previous.disabled = ad || !isAvailable(bar?.querySelector(selectors.previous));
    next.disabled = ad || !isAvailable(bar?.querySelector(selectors.next));
    toggle.disabled = !isAvailable(bar?.querySelector(selectors.toggle)) && (!video || !trackTitle);
    const action = playing ? 'Pause' : 'Play';
    if (toggle.getAttribute('aria-label') !== action) {
      toggle.setAttribute('aria-label', action);
      toggle.innerHTML = playing ? pauseIcon : playIcon;
    }

    const length = !ad && Number.isFinite(video?.duration) ? video.duration : 0;
    progress.disabled = length <= 0 || !video?.seekable.length;
    if (progress.disabled) seeking = false;
    if (!seeking) {
      const position = length ? Math.min(video.currentTime, length) : 0;
      progress.max = String(length);
      progress.value = String(position);
      setPosition(position, length);
    }
    setText(duration, timeLabel(length));
  }

  function clickPlayerControl(selector) {
    const control = player()?.querySelector(selector);
    if (!isAvailable(control)) return false;
    control.click();
    return true;
  }

  art.addEventListener('load', () => { art.hidden = false; });
  art.addEventListener('error', () => { art.hidden = true; });

  const menuItem = document.createElement('button');
  menuItem.type = 'button';
  menuItem.id = 'vinyl-focus-menu-item';
  menuItem.setAttribute('role', 'menuitem');
  menuItem.setAttribute('aria-haspopup', 'dialog');
  menuItem.tabIndex = -1;

  const menuLogo = document.createElement('img');
  menuLogo.src = chrome.runtime.getURL('icons/vinyl-48.png');
  menuLogo.alt = '';
  menuItem.append(menuLogo, 'Vinyl Focus');

  function addToPlayerMenu(trigger) {
    const deadline = performance.now() + 600;
    function findMenu() {
      const popup = [...document.querySelectorAll('ytmusic-menu-popup-renderer')]
        .find((element) => element.getClientRects().length);
      const list = popup?.querySelector('tp-yt-paper-listbox#items');
      const dropdown = popup?.closest('tp-yt-iron-dropdown');
      if (list && dropdown) {
        returnFocus = trigger;
        list.prepend(menuItem);
        dropdown.addEventListener('iron-overlay-closed', () => menuItem.remove(), { once: true });
      } else if (performance.now() < deadline) {
        menuSearch = requestAnimationFrame(findMenu);
      }
    }
    menuSearch = requestAnimationFrame(findMenu);
  }

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('ytmusic-menu-renderer #button-shape button, ytmusic-menu-renderer #button');
    if (!trigger) return;
    cancelAnimationFrame(menuSearch);
    menuItem.remove();
    if (trigger.closest(selectors.player) && !host.hidden) addToPlayerMenu(trigger);
  }, true);

  // The site's listbox cycles through its own renderers, so bridge the ends to our button.
  document.addEventListener('keydown', (event) => {
    const list = menuItem.parentElement;
    if (!list?.contains(event.target)) return;
    const nativeItems = [...list.querySelectorAll(':scope > [role="menuitem"]:not([aria-disabled="true"])')]
      .filter((item) => item !== menuItem);
    const first = nativeItems[0];
    const last = nativeItems.at(-1);
    const current = event.target.closest('[role="menuitem"]');
    let destination;
    if (event.key === 'Home') destination = menuItem;
    if (event.key === 'ArrowUp' && current === first) destination = menuItem;
    if (event.key === 'ArrowDown' && current === last) destination = menuItem;
    if (current === menuItem && event.key === 'ArrowDown') destination = first;
    if (current === menuItem && event.key === 'ArrowUp') destination = last;
    if (!destination) return;
    event.preventDefault();
    event.stopPropagation();
    destination.focus();
  }, true);

  menuItem.addEventListener('click', (event) => {
    event.stopPropagation();
    menuItem.closest('ytmusic-menu-popup-renderer')?.querySelector('#hidden-close-button')?.click();
    refresh();
    dialog.showModal();
    refreshInterval = window.setInterval(refresh, 250);
  });

  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    window.clearInterval(refreshInterval);
    seeking = false;
    returnFocus?.focus();
  });

  previous.addEventListener('click', () => {
    if (!isAdPlaying()) clickPlayerControl(selectors.previous);
  });
  next.addEventListener('click', () => {
    if (!isAdPlaying()) clickPlayerControl(selectors.next);
  });
  toggle.addEventListener('click', () => {
    if (!clickPlayerControl(selectors.toggle)) {
      const video = media();
      if (!video) return;
      if (isPlaying(video)) video.pause();
      else video.play().catch(() => {});
    }
    refresh();
  });

  progress.addEventListener('input', () => {
    seeking = true;
    setPosition(progress.valueAsNumber, Number(progress.max));
  });
  progress.addEventListener('pointercancel', () => {
    seeking = false;
    refresh();
  });
  progress.addEventListener('change', () => {
    seeking = false;
    const video = media();
    if (video?.seekable.length && !isAdPlaying()) video.currentTime = progress.valueAsNumber;
    refresh();
  });

  // Keep key presses for the focus player from reaching YouTube Music's shortcuts.
  dialog.addEventListener('keydown', (event) => event.stopPropagation());
  dialog.addEventListener('keyup', (event) => event.stopPropagation());
})();
