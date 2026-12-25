import { resolve } from "node:path";
import { releaseOf } from "@lab/lab-schema/node";

export const content = resolve(import.meta.dirname, "../../..", process.env.CONTENT_DIR ?? "content");

const release = releaseOf(content);
export const version = release.id;

/** The official image. LAB_IMAGE names another one, for a machine that can't download it. */
export const image = {
  name: process.env.LAB_IMAGE ?? release.image,
  official: !process.env.LAB_IMAGE,
};
