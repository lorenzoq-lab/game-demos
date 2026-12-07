// Types of the images Next bundles from static imports.
declare module "*.svg" {
  const image: { src: string; width: number; height: number };
  export default image;
}
