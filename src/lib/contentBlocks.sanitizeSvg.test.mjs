// G12-5C. sanitizeSvg exists in three hand-synced copies -- here, in
// the CEE Physics backend (qbank/content_blocks.py) and in the mobile
// app (src/lib/sanitizeSvg.ts). The backend and mobile copies are the
// ones that protect a student; this one keeps the admin preview honest
// about what will actually be stored, so it has to agree with them
// case for case. The same fixtures run against the other two.
import test from "node:test";
import assert from "node:assert/strict";

import { sanitizeSvg } from "./contentBlocks.js";

// A real stored diagram, trimmed: shapes, text, and a marker reached
// through url(#...). Representative of every SVG in the database.
const SAFE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 200">' +
  '<defs><marker id="arrow"><path d="M0,0 L6,3 L0,6 z" fill="#1F7A3D"/></marker></defs>' +
  '<circle cx="120" cy="105" r="70" fill="#E8F1FB" stroke="#1F4E79" stroke-width="2"/>' +
  '<line x1="120" y1="105" x2="190" y2="80" stroke="#C0392B" marker-end="url(#arrow)"/>' +
  '<text x="146" y="80" font-size="13">r</text></svg>';

test("a legitimate diagram is left completely alone", () => {
  assert.equal(sanitizeSvg(SAFE), SAFE);
});

test("same-document fragment references survive", () => {
  // Markers, gradients and clipPaths all work this way; breaking them
  // would break real diagrams.
  const out = sanitizeSvg(SAFE.replace("<text", '<use href="#arrow"/><text'));
  assert.ok(out.includes("url(#arrow)"));
  assert.ok(out.includes('href="#arrow"'));
});

test("an external image cannot be fetched", () => {
  const out = sanitizeSvg(SAFE.replace("</svg>", '<image href="https://evil.example/t.png"/></svg>'));
  assert.ok(!out.includes("evil.example"));
});

test("an external xlink:href is removed", () => {
  const out = sanitizeSvg(SAFE.replace("</svg>", '<use xlink:href="https://evil.example/s.svg#x"/></svg>'));
  assert.ok(!out.includes("evil.example"));
});

test("an unquoted external reference is removed", () => {
  const out = sanitizeSvg(SAFE.replace("</svg>", "<image href=https://evil.example/t.png /></svg>"));
  assert.ok(!out.includes("evil.example"));
});

test("a protocol-relative reference is removed", () => {
  const out = sanitizeSvg(SAFE.replace("</svg>", '<image href="//evil.example/t.png"/></svg>'));
  assert.ok(!out.includes("evil.example"));
});

test("a data: URI reference is removed", () => {
  // data:image/svg+xml can carry its own script, and real raster
  // artwork belongs in a raster_image block with an asset_id.
  const out = sanitizeSvg(SAFE.replace("</svg>", '<image href="data:image/svg+xml;base64,AAAA"/></svg>'));
  assert.ok(!out.includes("data:image"));
});

test("an external paint server cannot fetch", () => {
  const out = sanitizeSvg(SAFE.replace('fill="#E8F1FB"', 'fill="url(https://evil.example/p.svg#g)"'));
  assert.ok(!out.includes("evil.example"));
  assert.ok(out.includes('fill="none"'));
});

test("a <style> block is removed along with its @import", () => {
  const out = sanitizeSvg(
    SAFE.replace("<defs>", '<style>@import url("https://evil.example/f.css");</style><defs>'),
  );
  assert.ok(!out.includes("evil.example"));
  assert.ok(!out.includes("<style"));
});

test("the earlier script rules still hold", () => {
  const out = sanitizeSvg(
    SAFE.replace(
      "</svg>",
      '<script>fetch("https://evil.example")</script>' +
        '<a href="javascript:alert(1)"><rect onclick="alert(2)"/></a></svg>',
    ),
  );
  for (const fragment of ["<script", "javascript:", "onclick", "<a "]) {
    assert.ok(!out.includes(fragment), `${fragment} survived`);
  }
});

test("nothing is invented for empty input", () => {
  assert.equal(sanitizeSvg(null), "");
  assert.equal(sanitizeSvg(""), "");
});
