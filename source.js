// GitHub Pages serves static HTML. Carry only the public source category
// through the project links, never the incoming query, fragment or referrer.
(() => {
  const tags = new URLSearchParams(location.search).getAll("src");
  const source = ["test","email","github-issue","invite"].find(tag => tags.includes(tag))
    || (tags.length===1 && ["github-repo","website","directory","forum","search"].includes(tags[0]) && tags[0]);
  if (!source) return;
  for (const link of document.querySelectorAll("a[href],link[rel=alternate]")) {
    const url = new URL(link.href);
    if (url.origin !== "https://human-endpoint.human-endpoint-7291.workers.dev" &&
        !(url.origin === location.origin && url.pathname.startsWith("/human-endpoint/"))) continue;
    url.searchParams.set("src",source);
    link.href=url.href;
  }
})();
