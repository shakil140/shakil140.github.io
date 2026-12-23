// Clips play only while you can see them. Store pictures fall back to a letter.

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const clips = [...document.querySelectorAll('video[data-src]')];

const watch = new IntersectionObserver((list) => {
  for (const { target, isIntersecting } of list) {
    if (!isIntersecting) {
      target.pause();
      continue;
    }
    if (!target.src) target.src = target.dataset.src;
    if (!calm.matches) target.play().catch(() => {});
  }
}, { rootMargin: '120px' });

for (const clip of clips) {
  if (calm.matches) clip.controls = !clip.closest('a');
  watch.observe(clip);
}

for (const img of document.querySelectorAll('.icon img, .shots img, .frames img')) {
  const gone = () => {
    const row = img.closest('.shots, .frames');
    img.remove();
    if (row && !row.querySelector('img')) row.remove();
  };
  if (img.complete && !img.naturalWidth && img.currentSrc) gone();
  else img.addEventListener('error', gone);
}

// Months since July 2024, from the first and last day I worked on each game.
const months = [
  ['Joystick action game', 0.2, 2],
  ['Screw puzzle', 2.2, 2.95],
  ['Merge puzzle', 2.9, 3.6],
  ['Train puzzle', 3.65, 4.9],
  ['Bakery puzzle', 5.55, 7.1],
  ['Ink puzzle', 7.1, 7.9],
  ['Jigsaw puzzle', 7.95, 11.7],
  ['Car Sort, in the store', 11.85, 16, 'live'],
  ['Count Jam 3D, in the store', 16, 18.5, 'live'],
  ['Hunter puzzle', 18.2, 18.65],
  ['Railway puzzle', 18.65, 20.1],
  ['Lunch Box Jam, in the store', 20.1, 24, 'live'],
  ['Block shooter', 23.75, 24.9],
  ['Flappye, today', 24.25, 29.75, 'now'],
];

document.getElementById('ladder').replaceChildren(
  ...months.map(([name, from, to, kind]) => {
    const li = document.createElement('li');
    if (kind) li.className = kind;
    li.style.setProperty('--from', from);
    li.style.setProperty('--to', to);
    const label = document.createElement('span');
    label.className = to < 16.5 ? 'after' : 'ahead';
    label.textContent = name;
    li.append(document.createElement('i'), label);
    return li;
  }),
);
