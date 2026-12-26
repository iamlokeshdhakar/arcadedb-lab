"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { PrimaryLink } from "@/components/ui/Actions";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { usePlayer } from "@/features/lesson/player";
import { useProgress } from "@/features/progress/useProgress";
import { ThemeSwitch } from "@/features/reader/ThemeSwitch";
import { SearchButton } from "@/features/search/SearchDialog";
import { isLessonPage } from "@/lib/links";
import { MainNav } from "./MainNav";
import { Menu } from "./Menu";
import styles from "./Shell.module.css";

export interface BarLevel {
  href: string;
  name: string;
  title: string;
}

interface BarProps {
  levels: BarLevel[];
  start: string;
}

/** Floats above every page. A lesson replaces the sections with the way back and its steps. */
export function Bar({ levels, start }: BarProps) {
  const pathname = usePathname();
  const { last } = useProgress();
  const lesson = isLessonPage(pathname);
  const tools = (
    <>
      <SearchButton />
      <ThemeSwitch />
    </>
  );

  if (lesson) {
    const level = levels.find((candidate) => pathname.startsWith(`${candidate.href}/`));
    return (
      <header className={`${styles.bar} ${styles.lessonBar}`}>
        <div className={styles.wide}>
          <Logo />
        </div>
        <Link href={level?.href ?? "/learn"} className={styles.back}>
          <Icon name="arrow-left" size={14} />
          {level?.name ?? "Learn"}
        </Link>
        <LessonSteps>{level?.title}</LessonSteps>
        <div className={styles.tools}>
          {tools}
          <Menu />
        </div>
      </header>
    );
  }
  return (
    <header className={styles.bar}>
      <Logo />
      <div className={styles.wide}>
        <MainNav />
      </div>
      <div className={styles.tools}>
        {tools}
        <div className={styles.start}>
          <PrimaryLink href={last?.href ?? start}>{last ? "Continue" : "Start"}</PrimaryLink>
        </div>
        <div className={styles.narrow}>
          <Menu />
        </div>
      </div>
    </header>
  );
}

/** One mark for each step of a written lesson. A planned lesson names its level instead. */
function LessonSteps({ children }: { children: ReactNode }) {
  const { steps, current } = usePlayer();
  if (steps.length === 0) return <p className={styles.barTitle}>{children}</p>;
  const at = steps.findIndex((step) => step.id === current);
  return (
    <div
      className={styles.marks}
      role="progressbar"
      aria-label="Place in this lesson"
      aria-valuemin={1}
      aria-valuemax={steps.length}
      aria-valuenow={at + 1}
      aria-valuetext={`Step ${at + 1} of ${steps.length}`}
    >
      {steps.map((step, index) => (
        <span key={step.id} data-state={index < at ? "past" : index === at ? "now" : "ahead"} />
      ))}
    </div>
  );
}
