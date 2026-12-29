'use strict';

const tasks = {
  1: 'Cup in basket',
  2: 'Parcel bag on shelf',
  3: 'Basket on shelf',
  4: 'Bottle in drawer',
};

// Values copied from the paper's real-robot results table.
// Each row is [Original, TTCO, State]; the final row is the reported mean.
const successRates = {
  sonic: [[55.0, 55.0, 0.0], [83.3, 91.7, 10.0], [53.3, 50.0, 0.0], [50.0, 60.0, 0.0], [60.4, 64.2, 2.5]],
  heft: [[0.0, 40.0, 13.3], [6.7, 55.0, 20.0], [0.0, 50.0, 8.3], [0.0, 50.0, 6.7], [1.7, 48.8, 12.1]],
};
const unavailableClips = new Set(['task-1-heft-state']);

let selectedTask = 1;
let selectedModel = 'sonic';
const comparisons = [...document.querySelectorAll('.comparison video')];
const comparisonButton = document.getElementById('play-comparison');
const taskButtons = [...document.querySelectorAll('[data-task]')];
const modelButtons = [...document.querySelectorAll('[data-model]')];
const resultRows = [...document.querySelectorAll('#real-results tbody tr')];

function updateDemonstrations() {
  for (const video of comparisons) {
    video.pause();
    const filename = `task-${selectedTask}-${selectedModel}-${video.dataset.label}`;
    const unavailable = unavailableClips.has(filename);
    video.hidden = unavailable;
    const placeholder = video.parentElement.querySelector('.missing-clip');
    if (placeholder) placeholder.hidden = !unavailable;
    if (unavailable) {
      video.removeAttribute('poster');
      video.querySelector('source').removeAttribute('src');
    } else {
      video.poster = `assets/images/${filename}.webp`;
      video.querySelector('source').src = `assets/videos/${filename}.mp4`;
    }
    video.setAttribute('aria-label', `${tasks[selectedTask]}: ${selectedModel.toUpperCase()} policy, ${video.dataset.label} labels`);
    video.load();
  }
  for (const button of taskButtons) button.setAttribute('aria-pressed', String(Number(button.dataset.task) === selectedTask));
  for (const button of modelButtons) button.setAttribute('aria-pressed', String(button.dataset.model === selectedModel));
  const context = `SONIC demonstrations → ${selectedModel.toUpperCase()} execution`;
  document.getElementById('demo-context').textContent = context;
  document.getElementById('results-caption').textContent = context;
  for (const [index, row] of resultRows.entries()) {
    const cells = row.querySelectorAll('td');
    for (const [column, cell] of [...cells].entries()) cell.textContent = successRates[selectedModel][index][column].toFixed(1);
    row.classList.toggle('selected', Number(row.dataset.resultTask) === selectedTask);
  }
  const [original, ours, state] = successRates[selectedModel][4];
  document.getElementById('result-note').textContent = `Policies trained on TTCO labels reach ${ours.toFixed(1)}% mean success with ${selectedModel.toUpperCase()}, compared with ${original.toFixed(1)}% for original-command labels and ${state.toFixed(1)}% for robot-state labels.`;
  document.getElementById('demo-announcement').textContent = `${tasks[selectedTask]}. ${context}. Videos and results updated.`;
  comparisonButton.innerHTML = '<span aria-hidden="true">▶</span> Play comparison';
}

for (const button of taskButtons) {
  button.addEventListener('click', () => {
    const task = Number(button.dataset.task);
    if (task === selectedTask) return;
    selectedTask = task;
    updateDemonstrations();
  });
}

for (const button of modelButtons) {
  button.addEventListener('click', () => {
    const model = button.dataset.model;
    if (model === selectedModel) return;
    selectedModel = model;
    updateDemonstrations();
  });
}

comparisonButton.addEventListener('click', async () => {
  if (comparisons.some(video => !video.paused)) {
    for (const video of comparisons) video.pause();
    return;
  }
  const availableVideos = comparisons.filter(video => !video.hidden);
  for (const video of availableVideos) video.currentTime = 0;
  const results = await Promise.allSettled(availableVideos.map(video => video.play()));
  if (results.some(result => result.status === 'rejected')) {
    for (const video of comparisons) video.pause();
    document.getElementById('demo-announcement').textContent = 'Playback could not start. Use the individual video controls to play the clips.';
  }
});

function updateComparisonPlayback() {
  comparisonButton.innerHTML = comparisons.some(video => !video.paused)
    ? '<span aria-hidden="true">Ⅱ</span> Pause comparison'
    : '<span aria-hidden="true">▶</span> Play comparison';
}

for (const video of comparisons) {
  video.addEventListener('play', updateComparisonPlayback);
  video.addEventListener('pause', updateComparisonPlayback);
  video.addEventListener('ended', updateComparisonPlayback);
}

const overviewVideo = document.getElementById('overview-video');
const videoPlayButton = document.getElementById('play-video');
const videoCover = document.querySelector('.video-cover');
videoPlayButton.hidden = false;
videoCover.hidden = false;
videoPlayButton.addEventListener('click', async () => {
  try { await overviewVideo.play(); } catch { overviewVideo.focus(); }
});
overviewVideo.addEventListener('play', () => {
  videoPlayButton.hidden = true;
  videoCover.hidden = true;
});
const chapters = [...document.querySelectorAll('[data-time]')];
for (const button of chapters) {
  button.addEventListener('click', async () => {
    const time = Number(button.dataset.time);
    if (overviewVideo.readyState === HTMLMediaElement.HAVE_NOTHING) {
      overviewVideo.addEventListener('loadedmetadata', () => { overviewVideo.currentTime = time; }, { once: true });
    } else {
      overviewVideo.currentTime = time;
    }
    try {
      await overviewVideo.play();
    } catch {
      overviewVideo.focus();
    }
  });
}
overviewVideo.addEventListener('timeupdate', () => {
  for (const [index, button] of chapters.entries()) {
    const active = overviewVideo.currentTime >= Number(button.dataset.time)
      && (index === chapters.length - 1 || overviewVideo.currentTime < Number(chapters[index + 1].dataset.time));
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  }
});

// Play the small teaser only when visible and when motion is permitted.
const teaser = document.getElementById('teaser');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let userPausedTeaser = false;
teaser.addEventListener('pause', () => {
  if (!teaser.dataset.offscreenPause) userPausedTeaser = true;
});
teaser.addEventListener('play', () => { userPausedTeaser = false; });
const teaserObserver = new IntersectionObserver(async entries => {
  const entry = entries[0];
  if (entry.isIntersecting && !reducedMotion.matches && !userPausedTeaser) {
    delete teaser.dataset.offscreenPause;
    try { await teaser.play(); } catch { /* The visible native controls remain available. */ }
  } else if (!entry.isIntersecting && !teaser.paused) {
    teaser.dataset.offscreenPause = 'true';
    teaser.pause();
  }
}, { threshold: 0.25 });
teaserObserver.observe(teaser);
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) teaser.pause();
});

document.querySelector('[data-result-task="1"]').classList.add('selected');

// Keep each explanatory figure playing only while it is visible.
for (const video of document.querySelectorAll('.explainer-video')) {
  const figure = video.closest('figure');
  const toggle = figure.querySelector('.animation-toggle');
  const replay = figure.querySelector('.animation-replay');
  let visible = false;
  let userPaused = false;

  function play() {
    video.play().catch(() => { /* The play button remains available. */ });
  }
  function updatePlayback() {
    if (visible && !document.hidden && !reducedMotion.matches && !userPaused) play();
    else video.pause();
  }
  function updateButton() {
    toggle.textContent = video.paused ? 'Play animation' : 'Pause animation';
  }
  toggle.addEventListener('click', () => {
    userPaused = !video.paused;
    if (userPaused) video.pause();
    else play();
  });
  replay.addEventListener('click', () => {
    video.currentTime = 0;
    userPaused = false;
    play();
  });
  video.addEventListener('play', updateButton);
  video.addEventListener('pause', updateButton);
  const observer = new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting && entries[0].intersectionRatio >= 0.25;
    updatePlayback();
  }, { threshold: [0, 0.25] });
  observer.observe(video);
  reducedMotion.addEventListener('change', updatePlayback);
  document.addEventListener('visibilitychange', updatePlayback);
  video.controls = false;
  toggle.hidden = false;
  replay.hidden = false;
}

const copyBibtexButton = document.getElementById('copy-bibtex');
const bibtexCode = document.getElementById('bibtex-code');
const bibtexAnnouncement = document.getElementById('bibtex-announcement');
if (copyBibtexButton && bibtexCode) {
  let resetTimer;
  copyBibtexButton.hidden = false;
  copyBibtexButton.addEventListener('click', async () => {
    const text = bibtexCode.textContent;
    let copied = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch { /* Fall back to execCommand below. */ }
    }
    if (!copied) {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try { copied = document.execCommand('copy'); } catch { copied = false; }
      textarea.remove();
    }
    clearTimeout(resetTimer);
    if (copied) {
      copyBibtexButton.textContent = 'Copied';
      copyBibtexButton.dataset.copied = 'true';
      if (bibtexAnnouncement) bibtexAnnouncement.textContent = 'BibTeX copied to clipboard.';
      resetTimer = setTimeout(() => {
        copyBibtexButton.textContent = 'Copy BibTeX';
        delete copyBibtexButton.dataset.copied;
      }, 2000);
    } else if (bibtexAnnouncement) {
      bibtexAnnouncement.textContent = 'Copy failed. Select the BibTeX entry manually.';
    }
  });
}
