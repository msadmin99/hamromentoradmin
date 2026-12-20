import assert from "node:assert/strict";
import { test } from "node:test";
import { extractYoutubeVideoId } from "./youtubeVideoId.js";

test("extractYoutubeVideoId", async (t) => {
  await t.test("passes a bare 11-char ID through unchanged", () => {
    assert.equal(extractYoutubeVideoId("kQHSAlB4Prk"), "kQHSAlB4Prk");
  });

  await t.test("extracts the ID from a youtu.be short link with a tracking param", () => {
    assert.equal(extractYoutubeVideoId("https://youtu.be/kQHSAlB4Prk?si=xbeBtSd7gXdTylg8"), "kQHSAlB4Prk");
  });

  await t.test("extracts the ID from a youtube.com/watch link", () => {
    assert.equal(extractYoutubeVideoId("https://www.youtube.com/watch?v=kQHSAlB4Prk&t=30s"), "kQHSAlB4Prk");
  });

  await t.test("extracts the ID from a /shorts/ link", () => {
    assert.equal(extractYoutubeVideoId("https://youtube.com/shorts/kQHSAlB4Prk"), "kQHSAlB4Prk");
  });

  await t.test("extracts the ID from an /embed/ link", () => {
    assert.equal(extractYoutubeVideoId("https://www.youtube.com/embed/kQHSAlB4Prk"), "kQHSAlB4Prk");
  });

  await t.test("extracts the ID from a /live/ link with a tracking param", () => {
    assert.equal(extractYoutubeVideoId("https://www.youtube.com/live/kQHSAlB4Prk?si=cwrrp_n1GKdsPdRl"), "kQHSAlB4Prk");
  });

  await t.test("tolerates a URL pasted without the https:// scheme", () => {
    assert.equal(extractYoutubeVideoId("youtu.be/kQHSAlB4Prk"), "kQHSAlB4Prk");
  });

  await t.test("returns empty string for empty input", () => {
    assert.equal(extractYoutubeVideoId(""), "");
    assert.equal(extractYoutubeVideoId(null), "");
  });

  await t.test("falls back to the raw trimmed value when it can't find a valid ID, so backend validation still reports a clear error", () => {
    assert.equal(extractYoutubeVideoId("  not a real link  "), "not a real link");
  });
});
