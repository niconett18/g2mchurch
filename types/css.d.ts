// Lets TypeScript accept `import("…/file.css")`, which webpack turns into a
// stylesheet that loads on demand.
declare module "*.css";
