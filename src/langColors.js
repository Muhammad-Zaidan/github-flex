// GitHub linguist colors for common languages.
const COLORS = {
  JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572A5', Java: '#b07219',
  'C++': '#f34b7d', C: '#555555', 'C#': '#178600', Go: '#00ADD8', Rust: '#dea584',
  Ruby: '#701516', PHP: '#4F5D95', Swift: '#F05138', Kotlin: '#A97BFF', Dart: '#00B4AB',
  HTML: '#e34c26', CSS: '#563d7c', SCSS: '#c6538c', Vue: '#41b883', Svelte: '#ff3e00',
  Shell: '#89e051', Lua: '#000080', 'Jupyter Notebook': '#DA5B0B', R: '#198CE7',
  Scala: '#c22d40', Elixir: '#6e4a7e', Haskell: '#5e5086', Zig: '#ec915c',
  'Objective-C': '#438eff', Astro: '#ff5a03', MDX: '#fcb32c', Nix: '#7e7eff',
  OpenSCAD: '#e5cd45', Assembly: '#6E4C13', Makefile: '#427819', Dockerfile: '#384d54',
  'Vim Script': '#199f4b', TeX: '#3D6117', Perl: '#0298c3', Clojure: '#db5855',
  OCaml: '#ef7a08', Julia: '#a270ba', Solidity: '#AA6746', PowerShell: '#012456',
  Batchfile: '#C1F12E', Fortran: '#4d41b1', Erlang: '#B83998', 'F#': '#b845fc',
  Groovy: '#4298b8', Nim: '#ffc200', Crystal: '#000100', Elm: '#60B5CC', GDScript: '#355570',
  HCL: '#844FBA', Less: '#1d365d', CoffeeScript: '#244776', Processing: '#0096D8',
  Arduino: '#bd79d1', CMake: '#DA3434', Verilog: '#b2b7f8', VHDL: '#adb2cb',
  MATLAB: '#e16737', 'Visual Basic .NET': '#945db7', Pascal: '#E3F171', Prolog: '#74283c',
  Mojo: '#ff4c1f', Gleam: '#ffaff3', Odin: '#60AFFE', Hack: '#878787',
};

const FALLBACK = '#8b8b9e';

// Several official colors (C, Lua, PowerShell…) vanish on a near-black card,
// so very dark ones are blended toward white.
function luminance(rgb) {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Blend toward white in steps until the color reaches ~3.5:1 contrast on the card.
function readable(hex) {
  const n = parseInt(hex.slice(1), 16);
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  let out = rgb;
  for (let t = 0.1; luminance(out) < 0.13 && t <= 0.8; t += 0.1) {
    out = rgb.map((c) => Math.round(c + (255 - c) * t));
  }
  return out === rgb ? hex : `#${out.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

const cache = {};
export const langColor = (name) => (cache[name] ??= readable(COLORS[name] || FALLBACK));
