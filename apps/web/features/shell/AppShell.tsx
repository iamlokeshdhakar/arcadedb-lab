import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { TextLink } from "@/components/ui/Actions";
import { SearchDialog } from "@/features/search/SearchDialog";
import { hrefOf, library } from "@/lib/content";
import { levelHref, mainSections } from "@/lib/links";
import { formatDate } from "@/lib/text";
import { Bar } from "./Bar";
import styles from "./Shell.module.css";

export function AppShell({ children }: { children: ReactNode }) {
  const { version, curriculum, order } = library();
  return (
    <>
      <a href="#content" className={styles.skip}>
        Skip to content
      </a>
      <Bar
        levels={curriculum.map((level) => ({
          href: levelHref(level.id),
          name: level.kind === "track" ? "Source" : `Level ${level.number}`,
          title: level.title,
        }))}
        start={order[0] ? hrefOf(order[0]) : "/learn"}
      />
      <main id="content" tabIndex={-1} className={styles.main}>
        {children}
      </main>
      <footer className={styles.footer} data-tone="night">
        <div className={styles.footerTop}>
          <Logo large />
          <nav aria-label="Footer">
            <ul>
              {mainSections.slice(1).map((section) => (
                <li key={section.href}>
                  <TextLink href={section.href}>{section.label}</TextLink>
                </li>
              ))}
              <li>
                <TextLink href="/privacy">Privacy</TextLink>
              </li>
            </ul>
          </nav>
        </div>
        <div className={styles.footerEnd}>
          <p>
            Checked on ArcadeDB {version.id}, released {formatDate(version.released)}. ArcadeDB Lab is an
            independent learning project and not an official ArcadeDB site.
          </p>
          <a href="#content">
            Back to top <Icon name="arrow-up" size={14} />
          </a>
        </div>
      </footer>
      <SearchDialog />
    </>
  );
}
