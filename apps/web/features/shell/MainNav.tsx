"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isCurrentSection, mainSections } from "@/lib/links";
import { twoDigits } from "@/lib/text";
import styles from "./Shell.module.css";

/** The sections. In the bar the logo leads home, in the menu Home is the first line. */
export function MainNav({ menu = false, onNavigate }: { menu?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const sections = menu ? mainSections : mainSections.slice(1);
  return (
    <nav aria-label="Main">
      <ul className={menu ? styles.menuList : styles.barList}>
        {sections.map((section, index) => {
          const current = isCurrentSection(section.href, pathname);
          const exact = pathname === section.href;
          return (
            <li key={section.href}>
              <Link
                href={section.href}
                className={current ? styles.current : undefined}
                aria-current={exact ? "page" : current ? "true" : undefined}
                onClick={onNavigate}
              >
                {section.label}
                {menu ? <span className={styles.menuNumber}>{twoDigits(index + 1)}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
