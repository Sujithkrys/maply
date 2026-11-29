import DevViewer from "./DevViewer";

/**
 * Dev-only: the client's live 3D tour, full screen, for renders and reviews.
 * /dev/viewer?unit=sunrise-meadows~42&time=morning|golden|night&pack=<finishId>&cam=hero|front|top|walk&lite=0|1&intro=0|1&labels=0|1&lang=en|hi|te&tpl=<template id, e.g. empty-plot>
 * Hooks on window: __viewerReady (first frame drawn), __viewerIntroDone, __viewerShot() → PNG data URL of the canvas.
 */
export default function Page() {
  if (process.env.NODE_ENV === "production") return null;
  return <DevViewer />;
}
