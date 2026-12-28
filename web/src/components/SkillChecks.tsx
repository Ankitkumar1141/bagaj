import { CopyBlock } from "@/Landing";
import { Button, Card } from "@/components/ui/primitives";
import { ErrorLine } from "@/components/ErrorLine";
import { relative, type SkillCheck, type SkillChecks } from "@/lib/api";

const labels = {
  helps: "Helps",
  no_difference: "No difference",
  worse: "Worse",
  not_checked: "Not checked",
};
const tools = {
  claude: "Claude",
  chatgpt: "ChatGPT",
  codex: "Codex",
  copilot: "GitHub Copilot",
  gemini: "Gemini",
  other: "Another AI",
};

type Props = { data: SkillChecks | null; error: string };
export function ChecksBadge({ data, error, onClick }: Props & { onClick: () => void }) {
  if (error) return null;
  if (!data)
    return (
      <span className="skeleton checks-badge-skeleton" role="status" aria-label="Loading checks" />
    );
  const { status, checks } = data.current;
  return (
    <button type="button" className="badge checks-badge" onClick={onClick}>
      {labels[status]}
      {status !== "not_checked" && ` · ${checks} ${checks === 1 ? "check" : "checks"}`}
    </button>
  );
}
function Results({ checks }: { checks: SkillCheck[] }) {
  return (
    <div className="checks-results">
      {checks.map((check, i) => (
        <div className="checks-result" key={i}>
          <strong>{labels[check.result]}</strong>
          <span>v{check.version}</span>
          <span>{tools[check.tool]}</span>
          <time
            title={new Date(check.checkedAt).toLocaleString()}
            dateTime={new Date(check.checkedAt).toISOString()}
          >
            {relative(check.checkedAt)}
          </time>
        </div>
      ))}
    </div>
  );
}
export function SkillChecksTab({
  name,
  data,
  error,
  retry,
}: Props & { name: string; retry: () => void }) {
  if (error)
    return (
      <>
        <ErrorLine error={error} />
        <Button onClick={retry}>Try again</Button>
      </>
    );
  if (!data)
    return (
      <div role="status" aria-label="Loading checks" aria-busy="true">
        <Card className="checks-card checks-loading">
          <span className="skeleton skeleton-line short" />
          <span className="skeleton skeleton-line" />
          <span className="skeleton skeleton-line" />
        </Card>
        <div className="history-skeleton">
          <span className="skeleton skeleton-line" />
          <span className="skeleton skeleton-line" />
        </div>
      </div>
    );
  const { current, checks } = data;
  const currentResults = checks.filter((check) => check.version === current.version);
  const older = checks.filter((check) => check.version !== current.version);
  return (
    <div className="checks-tab">
      <p className="muted state-intro">
        Your AI does one of your real tasks without this skill, then with it. You choose the better
        result without knowing which is which. Bagaj keeps your choice, never the two results.
      </p>
      <Card className="checks-card">
        <h2>{labels[current.status]}</h2>
        <p className="mono checks-meta">
          v{current.version} · {current.checks} {current.checks === 1 ? "check" : "checks"}
        </p>
        {current.checks > 0 ? (
          <>
            <div className="checks-tally">
              <div>
                <strong>{current.helps}</strong> preferred with the skill
              </div>
              <div>
                <strong>{current.noDifference}</strong> no difference
              </div>
              <div>
                <strong>{current.worse}</strong> preferred without it
              </div>
            </div>
            {current.checks < 5 && (
              <p className="muted checks-note">
                {current.checks === 1
                  ? "One check is a hint, not a certainty. Check it on other real tasks."
                  : "A few checks are still a small sample. Check it on other real tasks."}
              </p>
            )}
          </>
        ) : (
          <p className="muted checks-note">
            No check on v{current.version} yet.{older.length > 0 && " Earlier results are below."}
          </p>
        )}
      </Card>
      <section className="checks-section">
        <h2>Check this skill</h2>
        <p className="muted">
          Open a new conversation with your AI, send this, then give it a real task.
        </p>
        <CopyBlock
          text={`Check my Bagaj skill \`${name}\` with me. Ask me for a real task, do it without the skill, then with it, and let me choose.`}
        />
        <p className="hint">
          The conversation must be new: once your AI has read the skill, it cannot do the task
          without it. If your app shows what your AI sends to Bagaj, do not open it before you
          choose.
        </p>
      </section>
      {checks.length > 0 && (
        <section className="checks-section">
          <h2>Results</h2>
          {currentResults.length > 0 && (
            <>
              {older.length > 0 && <h3>This version</h3>}
              <Results checks={currentResults} />
            </>
          )}
          {older.length > 0 && (
            <>
              {currentResults.length > 0 && <h3>Earlier versions</h3>}
              <Results checks={older} />
            </>
          )}
        </section>
      )}
    </div>
  );
}
