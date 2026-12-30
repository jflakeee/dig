// The 3D build's entry: three.js (view3d.js) is fetched here, before the game,
// so game.js never imports it and the 2D build (2d/main.js) never downloads it.
// ?renderer=2d skips it too. The game is loaded only after the renderer is
// installed, as in 2d/main.js. A failed fetch leaves the Canvas 2D fallback.
const wanted = new URLSearchParams(location.search).get('renderer') !== '2d';
const view3d = wanted ? import('./view3d.js').catch(e => { console.warn('3D renderer failed to load, using the 2D view', e); return null; }) : null;
Promise.resolve(view3d).then(m => {
  if (m) globalThis.digView3d = m.createView3d;
  return import('./game.js');
});
