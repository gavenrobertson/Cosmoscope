// How the scene's "camera" responds to the Sun: set each frame from the Sun's distance (Body.tsx),
// read by the bloom pass (Effects.tsx). Close to the Sun a camera stops down, so its glow would
// otherwise wash the whole frame.
export const exposure = { bloom: 0.85 };
