// Public configuration. Nothing here is secret.

// Shared login of the page (gate.js): only a salted hash, never the credentials. To change it, run
// `node tools/login-hash.mjs` and paste its output here; every browser is then asked again.
export const LOGIN = {
  salt: '2c165fdc8697ec4db0258fc3a1bc98fe',
  hash: 'e13c1c72a9440a7cf3130dace2a42383b66ce3b339143cc16f51652161b38b72',
};

// Where the replay starts on load, how fast the clock runs and how often the counters send (sim.js INTERVALS).
export const START = { h: 15, m: 40 };
export const SPEED = 60;
export const INTERVAL = 15;
