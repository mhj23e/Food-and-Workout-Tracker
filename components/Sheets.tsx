"use client";

import {
  Fragment,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

type Confirm = { title: string; message: string; ok: string; resolve: (v: boolean) => void };
type SheetsApi = {
  open: (node: ReactNode) => void;
  close: () => void;
  confirm: (title: string, message: string, ok?: string) => Promise<boolean>;
};

const Ctx = createContext<SheetsApi | null>(null);
export function useSheets() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSheets must be used inside SheetProvider");
  return v;
}

const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Mount → add .show next frame; remove .show → unmount after the transition. */
function useOverlay(active: boolean) {
  const [mounted, setMounted] = useState(active);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    let raf = 0;
    if (active) {
      setMounted(true);
      raf = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
    } else {
      setShown(false);
      t = setTimeout(() => setMounted(false), reduced() ? 0 : 320);
    }
    return () => {
      cancelAnimationFrame(raf);
      if (t) clearTimeout(t);
    };
  }, [active]);
  return { mounted, shown };
}

export function SheetProvider({ children }: { children: ReactNode }) {
  const [node, setNode] = useState<ReactNode>(null);
  const [active, setActive] = useState(false);
  const [ask, setAsk] = useState<Confirm | null>(null);
  const sheet = useOverlay(active);
  const alert = useOverlay(!!ask);
  const lastAsk = useRef<Confirm | null>(null);
  if (ask) lastAsk.current = ask;

  const key = useRef(0);
  const open = useCallback((n: ReactNode) => {
    key.current += 1;
    setNode(<Fragment key={key.current}>{n}</Fragment>);
    setActive(true);
  }, []);
  const close = useCallback(() => setActive(false), []);
  const confirm = useCallback(
    (title: string, message: string, ok = "Delete") =>
      new Promise<boolean>((resolve) => setAsk({ title, message, ok, resolve })),
    [],
  );
  const answer = (v: boolean) => {
    ask?.resolve(v);
    setAsk(null);
  };

  useEffect(() => {
    if (!sheet.mounted) setNode(null);
  }, [sheet.mounted]);

  useEffect(() => {
    const lock = sheet.mounted || alert.mounted;
    document.body.style.overflow = lock ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [sheet.mounted, alert.mounted]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (ask) answer(false);
      else if (active) close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const a = ask ?? lastAsk.current;
  return (
    <Ctx.Provider value={{ open, close, confirm }}>
      {children}
      {sheet.mounted && (
        <div className={`ov ${sheet.shown ? "show" : ""}`} onClick={(e) => e.target === e.currentTarget && close()}>
          {node}
        </div>
      )}
      {alert.mounted && a && (
        <div className={`ov alert ${alert.shown ? "show" : ""}`} onClick={(e) => e.target === e.currentTarget && answer(false)}>
          <div className="al" role="alertdialog" aria-modal="true" aria-labelledby="ask-t">
            <div className="alb">
              <b id="ask-t">{a.title}</b>
              <p className="muted">{a.message}</p>
            </div>
            <div className="alf">
              <button type="button" onClick={() => answer(false)}>Cancel</button>
              <button type="button" className="dest" onClick={() => answer(true)}>{a.ok}</button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

/** A bottom sheet with grabber and a Cancel / Title / Save bar. onSave throws an Error to show its message. */
export function Sheet({
  title,
  onSave,
  saveLabel = "Save",
  savingLabel,
  cancelLabel = "Cancel",
  keepOpen = false,
  children,
}: {
  /** Stay open after a successful onSave (e.g. sending a comment). */
  keepOpen?: boolean;
  title: string;
  onSave?: () => Promise<void> | void;
  saveLabel?: string | null;
  savingLabel?: string;
  cancelLabel?: string;
  children: ReactNode;
}) {
  const { close } = useSheets();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!onSave || busy) return;
    setBusy(true);
    setErr("");
    try {
      await onSave();
      if (!keepOpen) close();
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Couldn’t save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="sheet" role="dialog" aria-modal="true" aria-label={title} onSubmit={submit} noValidate>
      <div className="grab" />
      <div className="sbar">
        <button type="button" className="link" onClick={close}>{cancelLabel}</button>
        <b>{title}</b>
        {saveLabel === null ? (
          <span />
        ) : (
          <button type="submit" className="link strong" disabled={busy}>
            {busy ? (savingLabel ?? "Saving…") : saveLabel}
          </button>
        )}
      </div>
      <div className="sbody">
        {children}
        <p className="err" role="alert">{err}</p>
      </div>
    </form>
  );
}

/** Form row helpers matching the prototype's grouped rows. */
export const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="fr">
    <span>{label}</span>
    {children}
  </label>
);
export const FullRow = ({ children }: { children: ReactNode }) => <label className="fr full">{children}</label>;
export const Group = ({ children }: { children: ReactNode }) => <div className="grp">{children}</div>;
