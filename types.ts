
export interface ImageFile {
  file: File;
  previewUrl: string;
  base64: string;
  mimeType: string;
}

export interface ImageMetadata {
  title: string;
  description: string;
  keywords: string[];
}

export interface EnhancedImageData {
  base64: string;
  text: string;
}

export interface EditorialInfo {
  categories: string[];
  modelReleaseRequired: boolean;
  modelReleaseReason: string;
  propertyReleaseRequired: boolean;
  propertyReleaseReason: string;
}
