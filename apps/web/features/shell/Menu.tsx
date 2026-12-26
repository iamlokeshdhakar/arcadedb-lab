"use client";

import { useRef } from "react";
import { PrimaryButton } from "@/components/ui/Actions";
import { Icon } from "@/components/ui/Icon";
import { Meta } from "@/components/ui/Text";
import { ThemeChoice } from "@/features/reader/ThemeSwitch";
import { MainNav } from "./MainNav";
import styles from "./Shell.module.css";

/** The menu button and its card, for small windows and for lessons. */
export function Menu() {
  const menu = useRef<HTMLDialogElement>(null);
  const close = () => menu.current?.close();
  return (
    <>
      <button
        type="button"
        className={styles.menuButton}
        aria-haspopup="dialog"
        aria-label="Menu"
        onClick={() => menu.current?.showModal()}
      >
        <Icon name="menu" size={24} />
      </button>
      <dialog
        ref={menu}
        className={styles.menu}
        aria-label="Menu"
        onClick={(event) => {
          if (event.target === menu.current) close();
        }}
      >
        <div className={styles.menuCard}>
          <Meta>Go to</Meta>
          <MainNav menu onNavigate={close} />
          <div className={styles.menuFoot}>
            <ThemeChoice />
            <PrimaryButton onClick={close}>Close menu</PrimaryButton>
          </div>
        </div>
      </dialog>
    </>
  );
}
