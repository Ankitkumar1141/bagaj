import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { motion } from "motion/react";
import { createTwoFilesPatch } from "diff";
import { ArrowLeft, TriangleAlert } from "lucide-react";
import { api, ApiError, message, type ImportItem, type Usage } from "@/lib/api";
import { readFolder, readGitHub, readZipFile, visible, type Found } from "@/lib/import";
import { Button, Card, Input } from "@/components/ui/primitives";
import { DiffView } from "@/components/DiffView";
import { ErrorLine } from "@/components/ErrorLine";
import { withName } from "../../worker/frontmatter";

type Choice = { take: boolean; mode: "skip" | "version" | "rename"; name: string };
export type Source = {
  label: string;
  /** A warning about where the texts come from. */
  note?: string;
  found: Found[];
  items: ImportItem[];
  usage: Usage | null;
};
export type Done = { created: number; updated: number; names: string[] };

const NAME = "[a-z0-9]+(?:-[a-z0-9]+)*";
export const validName = new RegExp(`^${NAME}$`);
const folders = "webkitdirectory" in document.createElement("input");
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
// fetch() rejects with a TypeError when the network fails; its message means nothing to people.
export const problem = (e: unknown) =>
  e instanceof TypeError ? "Bagaj could not be reached. Try again." : message(e);
const defaultChoice = (found: Found, item: ImportItem): Choice => ({
  take: !found.secrets.length,
  mode: "skip",
  name: item.suggestion ?? "",
});

/** One item per found skill, in the same order; unreadable files never reach the server. */
export async function preview(found: Found[]): Promise<ImportItem[]> {
  const { items } = await api.previewImport(found.flatMap((f) => f.text ?? []));
  let next = 0;
  return found.map((f) =>
    f.text === null
      ? {
          name: null,
          description: null,
          status: "invalid",
          version: null,
          suggestion: null,
          reason: f.problem,
        }
      : items[next++],
  );
}

const entrance = (i: number) => ({
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.18, delay: Math.min(i * 0.04, 0.2) },
});

export function ImportPage() {
  const [source, setSource] = useState<Source | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [reading, setReading] = useState("");
  const [error, setError] = useState("");
  const [url, setUrl] = useState("");
  const zip = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);

  async function read(
    name: string,
    load: () => Promise<{ label: string; found: Found[] }>,
    note?: string,
  ) {
    setError("");
    setReading(name);
    try {
      const { label, found } = await load();
      const [items, usage] = await Promise.all([preview(found), api.usage().catch(() => null)]);
      setSource({ label, note, found, items, usage });
    } catch (e) {
      setError(problem(e));
    } finally {
      setReading("");
    }
  }
  function reset() {
    setSource(null);
    setDone(null);
  }
  const step = done ? "done" : source ? "preview" : reading ? "reading" : "choose";

  return (
    <div className="import-page">
      <Link className="back" to="/skills">
        <ArrowLeft size={15} /> Skills
      </Link>
      <div className="section-heading">
        <div>
          <div className="eyebrow">Your collection</div>
          <h1>Import skills</h1>
          <p className="muted">
            Bring the skills you already have. You see everything before it is saved.
          </p>
        </div>
      </div>
      <motion.div
        key={step}
        initial={{ opacity: 0, y: 7 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        {done ? (
          <Success done={done} onMore={reset} />
        ) : source ? (
          <Review source={source} onReset={reset} onDone={setDone} />
        ) : reading ? (
          <div className="import-list" role="status" aria-busy="true">
            <p className="muted">Reading {reading}…</p>
            {[0, 1, 2].map((n) => (
              <div className="skill-card card import-row" key={n}>
                <span className="skeleton import-box" />
                <div className="skill-card-text">
                  <span className="skeleton skeleton-line short" />
                  <span className="skeleton skeleton-line" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Card className="import-source">
            <ErrorLine error={error} />
            <div className="import-buttons">
              <Button onClick={() => zip.current?.click()}>Choose a ZIP</Button>
              {folders && (
                <Button variant="secondary" onClick={() => folder.current?.click()}>
                  Choose a folder
                </Button>
              )}
              <input
                ref={zip}
                type="file"
                accept=".zip,application/zip"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file)
                    void read(file.name, async () => ({
                      label: file.name,
                      found: await readZipFile(file),
                    }));
                }}
              />
              <input
                ref={folder}
                type="file"
                {...{ webkitdirectory: "" }}
                hidden
                onChange={(e) => {
                  // The list is live: copy it before the reset empties it.
                  const files = [...(e.target.files ?? [])];
                  e.target.value = "";
                  if (!files.length) return;
                  const label = files[0].webkitRelativePath.split("/")[0] || "your folder";
                  void read(label, async () => ({ label, found: await readFolder(files) }));
                }}
              />
            </div>
            <form
              className="form-stack"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                void read(
                  url.trim(),
                  () => readGitHub(url),
                  "Your AI will follow these texts. Read the ones you did not write.",
                );
              }}
            >
              <label>
                Public GitHub repository
                <Input
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://github.com/anthropics/skills"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                />
              </label>
              <div>
                <Button variant="secondary">Read the skills</Button>
              </div>
            </form>
            <p className="hint">
              Files are opened in your browser. Bagaj receives only the SKILL.md texts.
            </p>
          </Card>
        )}
      </motion.div>
    </div>
  );
}

export function Review({
  source,
  back = "Choose another source",
  onReset,
  onDone,
}: {
  source: Source;
  back?: string;
  onReset: () => void;
  onDone: (done: Done) => void;
}) {
  const { label, note, found } = source;
  const [items, setItems] = useState(source.items);
  const [usage, setUsage] = useState(source.usage);
  const [choices, setChoices] = useState(() =>
    source.items.map((item, i) => defaultChoice(found[i], item)),
  );
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ text: string; code: string; names: string[] } | null>(
    null,
  );
  const overview = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    overview.current?.focus({ preventScroll: true });
  }, []);

  const rows = items.map((item, i) => ({ i, item, found: found[i], choice: choices[i] }));
  const of = (status: ImportItem["status"]) => rows.filter((row) => row.item.status === status);
  const conflicts = of("conflict"),
    fresh = of("new"),
    invalid = of("invalid"),
    identical = of("identical");
  /** The name a row will be saved under, or null when it is left out. */
  const finalName = ({ item, choice }: (typeof rows)[number]) =>
    item.status === "new"
      ? choice.take
        ? item.name
        : null
      : item.status !== "conflict" || choice.mode === "skip"
        ? null
        : choice.mode === "rename"
          ? choice.name
          : item.name;
  const selected = rows.flatMap((row) => {
    const name = finalName(row);
    return name === null ? [] : [{ row, name }];
  });
  const uses = new Map<string, number>();
  for (const { name } of selected) uses.set(name, (uses.get(name) ?? 0) + 1);
  const nameError = (row: (typeof rows)[number]) => {
    if (row.item.status !== "conflict" || row.choice.mode !== "rename") return "";
    const { name } = row.choice;
    if (name.length > 64 || !validName.test(name))
      return "Lowercase letters, numbers and single hyphens.";
    if (uses.get(name)! > 1) return "This name is used twice in this import.";
    return failure?.code === "conflict" && failure.names.includes(name)
      ? "This name is already taken."
      : "";
  };
  const badName = conflicts.some((row) => nameError(row));
  const rejected = failure?.code === "limit_reached" ? failure.names : [];
  const left = selected.filter(({ name }) => rejected.includes(name));
  const limit = usage?.limits.skills ?? null;
  const after =
    (usage?.skills ?? 0) +
    selected.filter(({ row }) => !(row.item.status === "conflict" && row.choice.mode === "version"))
      .length;
  const files = [...conflicts, ...fresh].reduce((n, row) => n + row.found.files.length, 0);
  const set = (i: number, change: Partial<Choice>) =>
    setChoices((all) => all.map((c, at) => (at === i ? { ...c, ...change } : c)));
  // Bulk actions never opt in a text that seems to hold a secret: that takes a choice on its row.
  const setAll = (mode: Choice["mode"]) =>
    setChoices((all) =>
      all.map((c, i) =>
        items[i].status !== "conflict" ||
        (mode !== "skip" && found[i].secrets.length > 0) ||
        (mode === "version" && items[i].version === null)
          ? c
          : { ...c, mode },
      ),
    );
  const tickAll = (take: boolean) =>
    setChoices((all) =>
      all.map((c, i) =>
        items[i].status === "new" ? { ...c, take: take && !found[i].secrets.length } : c,
      ),
    );

  async function save() {
    setBusy(true);
    setFailure(null);
    const skills = selected.map(({ row, name }) => ({
      name,
      content: name === row.item.name ? row.found.text! : withName(row.found.text!, name),
      version: row.choice.mode === "version" ? (row.item.version ?? 0) : 0,
    }));
    try {
      const result = await api.importSkills(skills, `Imported from ${label}`.slice(0, 200));
      onDone({ ...result, names: skills.map((s) => s.name) });
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "";
      setFailure({ text: problem(e), code, names: e instanceof ApiError ? e.names : [] });
      if (code === "conflict")
        try {
          const [next, fetched] = await Promise.all([
            preview(found),
            api.usage().catch(() => null),
          ]);
          setChoices((all) =>
            all.map((c, i) => {
              if (next[i].status !== items[i].status || next[i].version !== items[i].version)
                return defaultChoice(found[i], next[i]);
              // A suggested name the user never edited follows the new suggestion.
              return c.name === items[i].suggestion ? { ...c, name: next[i].suggestion ?? "" } : c;
            }),
          );
          setItems(next);
          setUsage(fetched);
        } catch (again) {
          setFailure({ text: problem(again), code: "", names: [] });
        }
    } finally {
      setBusy(false);
    }
  }

  const counts = [
    fresh.length && `${fresh.length} new`,
    conflicts.length && count(conflicts.length, "name conflict"),
    identical.length && `${identical.length} identical`,
    invalid.length && `${invalid.length} cannot be imported`,
  ].filter(Boolean);
  const mark = (row: (typeof rows)[number]) =>
    rejected.includes(finalName(row) ?? "") && (
      <p className="import-mark danger-text">Does not fit in your plan</p>
    );

  return (
    <>
      <div className="import-overview">
        <div>
          <h2 ref={overview} tabIndex={-1}>
            {label}
          </h2>
          <p className="muted">{counts.join(" · ")}</p>
          {files > 0 && <p className="muted">{count(files, "file")} not imported</p>}
        </div>
        <Button variant="secondary" disabled={busy} onClick={onReset}>
          {back}
        </Button>
      </div>
      {note && <p className="import-note">{note}</p>}
      <fieldset className="import-groups" disabled={busy}>
        {conflicts.length > 0 && (
          <section>
            <h2>Name conflicts</h2>
            {conflicts.length > 1 && (
              <div className="import-buttons" role="group" aria-label="For all name conflicts">
                <span className="muted">For all:</span>
                <Button variant="secondary" onClick={() => setAll("skip")}>
                  Skip
                </Button>
                {conflicts.some((row) => row.item.version !== null) && (
                  <Button variant="secondary" onClick={() => setAll("version")}>
                    New version
                  </Button>
                )}
                <Button variant="secondary" onClick={() => setAll("rename")}>
                  Other name
                </Button>
              </div>
            )}
            <ul className="import-list">
              {conflicts.map((row, at) => {
                const { i, item, choice } = row,
                  wrong = nameError(row);
                const option = (mode: Choice["mode"], text: ReactNode) => (
                  <label className="import-option">
                    <input
                      type="radio"
                      name={`choice-${i}`}
                      checked={choice.mode === mode}
                      onChange={() => set(i, { mode })}
                    />
                    <span>{text}</span>
                  </label>
                );
                return (
                  <motion.li className="card import-row" key={i} {...entrance(at)}>
                    <fieldset>
                      <legend className="mono">{item.name}</legend>
                      <p className="muted">
                        {item.version === null
                          ? item.reason
                          : "You already have a skill with this name."}
                      </p>
                      {option("skip", "Skip")}
                      {item.version !== null &&
                        option(
                          "version",
                          <>
                            Save as version {item.version + 1}
                            <small>The current text stays in the history.</small>
                          </>,
                        )}
                      {option("rename", "Import under another name")}
                      {choice.mode === "rename" && (
                        <div className="import-rename">
                          <Input
                            aria-label={`New name for ${item.name}`}
                            aria-invalid={!!wrong}
                            aria-describedby={wrong ? `wrong-${i}` : undefined}
                            value={choice.name}
                            onChange={(e) => set(i, { name: e.target.value })}
                            pattern={NAME}
                            maxLength={64}
                            autoCapitalize="none"
                            autoCorrect="off"
                            spellCheck={false}
                          />
                          {wrong && (
                            <p className="danger-text" id={`wrong-${i}`} role="alert">
                              {wrong}
                            </p>
                          )}
                        </div>
                      )}
                    </fieldset>
                    {mark(row)}
                    <Secrets found={row.found} conflict />
                    {item.version !== null && (
                      <Fold summary="See what changes" keep key={item.version}>
                        <Changes name={item.name!} text={row.found.text!} />
                      </Fold>
                    )}
                    <Texts found={row.found} />
                  </motion.li>
                );
              })}
            </ul>
          </section>
        )}
        {fresh.length > 0 && (
          <section>
            <h2>New</h2>
            {fresh.length > 5 && (
              <div className="import-buttons">
                <Button variant="secondary" onClick={() => tickAll(true)}>
                  Select all
                </Button>
                <Button variant="secondary" onClick={() => tickAll(false)}>
                  Select none
                </Button>
              </div>
            )}
            <ul className="import-list">
              {fresh.map((row, at) => (
                <motion.li className="card import-row" key={row.i} {...entrance(at)}>
                  <label className="import-pick">
                    <input
                      type="checkbox"
                      aria-label={`Import ${row.item.name}`}
                      checked={row.choice.take}
                      onChange={(e) => set(row.i, { take: e.target.checked })}
                    />
                    <span>
                      <strong className="mono">{row.item.name}</strong>
                      <span className="muted">{visible(row.item.description ?? "")}</span>
                    </span>
                  </label>
                  {mark(row)}
                  <Secrets found={row.found} />
                  <Texts found={row.found} />
                </motion.li>
              ))}
            </ul>
          </section>
        )}
        {invalid.length > 0 && (
          <section>
            <h2>Cannot be imported</h2>
            <ul className="import-list">
              {invalid.map((row, at) => (
                <motion.li className="card import-row" key={row.i} {...entrance(at)}>
                  <strong className="mono">{row.item.name ?? row.found.path}</strong>
                  <p className="muted">{row.item.reason}</p>
                </motion.li>
              ))}
            </ul>
          </section>
        )}
      </fieldset>
      {identical.length > 0 && (
        <details className="import-fold import-identical">
          <summary>
            <h2>Identical ({identical.length})</h2>
          </summary>
          <p className="muted">Nothing to import</p>
          <ul className="mono">
            {identical.map((row) => (
              <li key={row.i}>{row.item.name}</li>
            ))}
          </ul>
        </details>
      )}
      {conflicts.length + fresh.length > 0 && (
        <div className="import-bar">
          {failure && (
            <div className="import-failure">
              <ErrorLine error={failure.text} />
            </div>
          )}
          <div className="import-buttons">
            {left.length > 0 && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  for (const { row } of left) set(row.i, { take: false, mode: "skip" });
                  setFailure(null);
                }}
              >
                Leave out {left.length === 1 ? "this skill" : `these ${left.length} skills`}
              </Button>
            )}
            <Button disabled={busy || !selected.length || badName} onClick={() => void save()}>
              {busy ? "Importing…" : `Import ${count(selected.length, "skill")}`}
            </Button>
            {limit !== null && (
              <span className={after > limit ? "danger-text" : "muted"}>
                {after} of {limit} skills after this import
              </span>
            )}
            {badName && <span className="danger-text">Fix the name marked above.</span>}
          </div>
        </div>
      )}
    </>
  );
}

/** A folded block. Its content exists only while open: a source can hold 500 texts of 64 KB. */
function Fold({
  summary,
  keep,
  initial = false,
  children,
}: {
  summary: string;
  keep?: boolean;
  initial?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(initial);
  const [seen, setSeen] = useState(false);
  return (
    <details
      className="import-fold"
      open={initial}
      onToggle={(e) => {
        setOpen(e.currentTarget.open);
        if (e.currentTarget.open) setSeen(true);
      }}
    >
      <summary>{summary}</summary>
      {(open || (keep && seen)) && children}
    </details>
  );
}

function Secrets({ found: { secrets }, conflict }: { found: Found; conflict?: boolean }) {
  if (!secrets.length) return null;
  const one = secrets.length === 1;
  const lines = secrets.slice(0, 5).map((s) => s.line);
  const listed = one
    ? `Line ${lines[0]}`
    : secrets.length > 5
      ? `Lines ${lines.join(", ")} and ${secrets.length - 5} more`
      : `Lines ${lines.slice(0, -1).join(", ")} and ${lines.at(-1)}`;
  return (
    <p className="import-secret">
      <TriangleAlert size={17} aria-hidden="true" />
      <span>
        {listed} {one ? `looks like a ${secrets[0].kind}.` : "look like keys or passwords."}{" "}
        {conflict
          ? `Remove ${one ? "it" : "them"}, or choose an import option to import the skill anyway.`
          : `Remove ${one ? "it" : "them"}, or tick the skill to import it anyway.`}
      </span>
    </p>
  );
}

/** A skill's text as plain text, never as Markdown or HTML: it may come from someone else. */
export function SkillText({
  text,
  about = "",
  open,
}: {
  text: string;
  /** Shown beside the text, so checked for hidden characters too. */
  about?: string;
  open?: boolean;
}) {
  const shown = useMemo(() => visible(text), [text]);
  return (
    <>
      {(shown !== text || visible(about) !== about) && (
        <p className="import-secret">
          <TriangleAlert size={17} aria-hidden="true" />
          <span>This text contains invisible characters, shown as [U+…].</span>
        </p>
      )}
      <Fold summary="Read the text" initial={open}>
        <pre className="full-text import-scroll" tabIndex={0} aria-label="Text of the skill">
          {shown}
        </pre>
      </Fold>
    </>
  );
}

/** The text of a skill and the files left beside it. */
function Texts({ found: { text, files } }: { found: Found }) {
  return (
    <>
      <SkillText text={text ?? ""} />
      {files.length > 0 && (
        <Fold summary={`${count(files.length, "file")} not imported`}>
          <p className="muted">
            Bagaj keeps one text per skill. If the skill needs these files, it will not find them.
          </p>
          <ul className="mono">
            {files.slice(0, 50).map((path) => (
              <li key={path}>{path}</li>
            ))}
          </ul>
          {files.length > 50 && <p className="muted">and {files.length - 50} more</p>}
        </Fold>
      )}
    </>
  );
}

function Changes({ name, text }: { name: string; text: string }) {
  const [diff, setDiff] = useState("");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setError("");
    api
      .skill(name)
      .then(({ skill }) => {
        const path = `${name}/SKILL.md`;
        if (active)
          setDiff(
            createTwoFilesPatch(
              path,
              path,
              visible(skill.content),
              visible(text),
              "current",
              "imported",
            ),
          );
      })
      .catch((e) => {
        if (active) setError(problem(e));
      });
    return () => {
      active = false;
    };
  }, [name, text, retry]);
  if (error)
    return (
      <>
        <ErrorLine error={error} />
        <Button variant="secondary" onClick={() => setRetry(retry + 1)}>
          Try again
        </Button>
      </>
    );
  return diff ? (
    <div className="import-scroll" tabIndex={0}>
      <DiffView diff={diff} />
    </div>
  ) : (
    <div className="import-diff-loading" role="status" aria-label="Loading changes">
      <span className="skeleton skeleton-line" />
      <span className="skeleton skeleton-line" />
      <span className="skeleton skeleton-line short" />
    </div>
  );
}

export function Success({ done, onMore }: { done: Done; onMore?: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);
  return (
    <Card className="import-done">
      <h2 ref={heading} tabIndex={-1}>
        {count(done.created + done.updated, "skill")} imported
      </h2>
      <p className="muted">
        {[
          done.created && count(done.created, "new skill"),
          done.updated && count(done.updated, "new version"),
        ]
          .filter(Boolean)
          .join(", ")}
      </p>
      <ul className="mono">
        {done.names.map((name) => (
          <li key={name}>
            <Link to={`/skills/${encodeURIComponent(name)}`}>{name}</Link>
          </li>
        ))}
      </ul>
      <div className="import-buttons">
        <Link className="button button-primary" to="/skills">
          See my skills
        </Link>
        {onMore && (
          <Button variant="secondary" onClick={onMore}>
            Import more
          </Button>
        )}
      </div>
    </Card>
  );
}
