"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { useLocale } from "next-intl";
import type { Page } from "@/graphql/cms/queries/page";
import type { MenuItem } from "@/graphql/cms/queries/menu";
import { fetchCmsSnapshot } from "@/lib/content-api";

export type CmsSnapshot = { pages: Page[]; menus: MenuItem[] };
const CmsContext = createContext<CmsSnapshot>({ pages: [], menus: [] });
export function CmsProvider({ initial, children }: { initial: CmsSnapshot; children: React.ReactNode }) {
  const language = useLocale();
  const [live, setLive] = useState<{ language: string; snapshot: CmsSnapshot }>();
  useEffect(() => {
    let cancelled = false;
    fetchCmsSnapshot(language).then(snapshot => { if (!cancelled) setLive({ language, snapshot }); })
      .catch(() => { /* Keep the verified build snapshot while offline. */ });
    return () => { cancelled = true; };
  }, [language]);
  return <CmsContext.Provider value={live?.language === language ? live.snapshot : initial}>{children}</CmsContext.Provider>;
}
export function useCms() { return useContext(CmsContext); }
export function useCmsPage(slug: string) { return useCms().pages.find(page => page.slug === slug); }
