// Centralized front-end constants

export const MAX_IMAGE_MB = 20;
export const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024;

export const ACCEPT_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp',
];

export const NUMBER_OF_IMAGES_OPTIONS = [1, 2, 4] as const;

export const DEFAULT_STYLE_OPTIONS = [
  'photorealistic',
  'professional',
  'artistic',
  'minimalist',
] as const;

export const DEFAULT_ASPECT_RATIOS = [
  '1:1',
  '16:9',
  '9:16',
  '4:3',
] as const;

export const DEFAULT_QUALITY_OPTIONS = [
  'high',
  'standard',
  'fast',
] as const;

export const EXAMPLE_PROMPTS = [
  'A modern office workspace with natural lighting and plants',
  'A diverse team of professionals collaborating around a conference table',
  'Fresh vegetables and fruits arranged on a clean white background',
  'A scenic mountain landscape during golden hour',
];


// Image editing defaults
export const DEFAULT_ADJUSTMENTS = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  hue: 0,
} as const;

