interface DocsSnippet {
  code: string;
  html: string;
}

declare module "virtual:docs-examples" {
  const examples: Record<string, DocsSnippet & { parts: string[] }>;
  export default examples;
}

declare module "*?snippet" {
  const snippet: DocsSnippet;
  export default snippet;
}
