declare module "*.txt" {
  const content: string;
  // biome-ignore lint/style/noDefaultExport: Worker text modules have one default export.
  export default content;
}
