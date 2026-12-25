import '@testing-library/jest-dom/vitest';

// jsdom does not run animations, so it does not have this browser function.
Element.prototype.getAnimations = () => [];
