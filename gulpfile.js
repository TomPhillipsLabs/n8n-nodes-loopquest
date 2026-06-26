const { src, dest } = require("gulp");

// Copy node icons into dist (tsc doesn't handle non-TS assets).
function buildIcons() {
  return src("nodes/**/*.svg").pipe(dest("dist/nodes"));
}

exports["build:icons"] = buildIcons;
