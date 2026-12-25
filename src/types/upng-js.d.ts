declare module 'upng-js' {
  export interface DecodedImage {
    width: number;
    height: number;
    data: ArrayBuffer;
    frames: Array<{ data: ArrayBuffer }>;
  }
  export function decode(buffer: ArrayBuffer): DecodedImage;
  export function toRGBA8(img: DecodedImage): ArrayBuffer[];
}
