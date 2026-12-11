// The 2D build: the trial build's game (next/) with the 2D renderer.
// The game is loaded only after the renderer is installed: a static import
// would run game.js first once the bundler shares it as a chunk.
import { createView2d } from './view2d.js';
import { viewLabels } from '../next/viewmode.js';
import './style.css';
globalThis.digRenderer = createView2d;
// The view switch's steps mean wider maps here: no lens, no monitors.
Object.assign(viewLabels, {wide: '광역', monitors: '전체 지도'});
import('../next/game.js');
