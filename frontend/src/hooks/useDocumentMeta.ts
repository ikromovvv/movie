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
 * Client-side document title/meta injection for the SPA experience.
 * Note: this only affects what a real browser sees after JS runs -- link
 * -preview bots (Telegram, etc.) hitting `/c/:slug` never execute this;
 * they're served the server-rendered OG shell from the Django backend
 * instead (see apps/campaigns/public_views.py). This hook just keeps the
 * in-app tab title/description correct for human visitors and in-app
 * navigation.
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
