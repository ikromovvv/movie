import { useEffect } from "react";

interface MetaOptions {
  title: string;
  description?: string;
  image?: string | null;
}

function setMetaTag(attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

/**
 * Client-side document title/meta injection for the SPA. A goal page is
 * private to its owner (auth-gated), so this only ever needs to set the
 * in-app tab title/description for the signed-in owner -- there is no
 * public/bot-crawler shell to keep in sync with any more.
 */
export function useDocumentMeta({ title, description, image }: MetaOptions) {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = title;
    if (description) {
      setMetaTag("name", "description", description);
      setMetaTag("property", "og:description", description);
    }
    setMetaTag("property", "og:title", title);
    if (image) setMetaTag("property", "og:image", image);
    return () => {
      document.title = prevTitle;
    };
  }, [title, description, image]);
}
