import { settings } from "./settings";

/** Applies the reader's choices before the first paint, so that nothing flashes. */
export function ReaderSetup() {
  const script = `for(const [name,{key,values}] of Object.entries(${JSON.stringify(
    settings,
  )})){let v=null;try{v=localStorage.getItem(key)}catch{}document.documentElement.dataset[name]=values.includes(v)?v:values[0]}`;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
