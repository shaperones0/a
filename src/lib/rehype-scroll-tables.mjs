export function rehypeScrollTables() {
  return (tree, file) => {
    const language = file.data.astro?.frontmatter?.lang;
    const label = /^ru(?:-|$)/i.test(language) ? "Таблица с прокруткой" : "Scrollable table";

    function wrapTables(node) {
      if (!node.children) return;
      node.children = node.children.map((child) => {
        if (child.type === "element" && child.tagName === "table") {
          return {
            type: "element",
            tagName: "div",
            properties: { className: ["table-scroll"], tabIndex: 0, role: "region", ariaLabel: label },
            children: [child],
          };
        }
        wrapTables(child);
        return child;
      });
    }

    wrapTables(tree);
  };
}
