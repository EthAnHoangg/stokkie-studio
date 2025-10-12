// Reusable utilities for file handling and error messages

import { MAX_IMAGE_BYTES } from '../constants';

export const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = (error) => reject(error);
  });

export const isValidImageFile = (file: File): true | string => {
  if (!file.type.startsWith('image/')) {
    return 'Please upload a valid image file.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `File is too large. Maximum size is ${Math.round(MAX_IMAGE_BYTES / (1024 * 1024))}MB.`;
  }
  return true;
};

export const safeDownloadBase64Png = (base64: string, filename: string) => {
  if (!base64) return;
  const link = document.createElement('a');
  link.href = `data:image/png;base64,${base64}`;
  link.download = filename;
  link.click();
};


