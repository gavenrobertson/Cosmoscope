// How the scene's "camera" responds to the Sun: set each frame from the Sun's distance (Body.tsx),
// read by the bloom pass (Effects.tsx). Close to the Sun a camera stops down, so its glow would
// otherwise wash the whole frame.
// sunFills: the Sun's disk covers the whole frame. It is then the heaviest thing to draw, every pixel
// running its cell noise, so the scene renders at a lower pixel ratio (Effects.tsx).
export const exposure = { bloom: 0.12, sunFills: false };
