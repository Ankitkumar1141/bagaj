import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { api, ApiError, type SharedSkill, type User } from "@/lib/api";
import { findSecrets, visible, type Found } from "@/lib/import";
import { selfHosted } from "@/lib/self-hosted";
import { preview, Review, SkillText, Success, type Done, type Source } from "@/ImportPage";
import { LoadError, SkeletonRows, useLoad } from "@/SharePage";

const SOMEONE_ELSE =
  "These skills come from someone else, not from Bagaj. Your AI will follow them: read each text before you add it.";

/** The public page of a share link. It reads without an account; adding needs one. */
export function SharedPage({
  user,
  loading,
  authCard,
  footer,
}: {
  user: User | null;
  loading: boolean;
  authCard: ReactNode;
  footer: ReactNode;
}) {
  const { token = "" } = useParams();
  const [params] = useSearchParams();
  const adding = params.get("add") === "1";
  const shared = useLoad(() => api.shared(token).then((r) => r.skills));
  const gone = shared.error instanceof ApiError && shared.error.status === 404;
  const signingUp = adding && !loading && !user && !!shared.data;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const before = document.title;
    document.title = "Shared skills · Bagaj";
    return () => {
      document.title = before;
    };
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [adding, signingUp]);

  const title = (text: string, intro?: string) => (
    <div className="section-heading">
      <div>
        <h1 ref={heading} tabIndex={-1}>
          {text}
        </h1>
        {intro && <p className="muted">{intro}</p>}
      </div>
    </div>
  );

  return (
    <main className="container import-page share-page">
      <Link className="wordmark" to="/">
        <img className="wordmark-mark" src="/brand/bagaj-mark-on-dark.svg" alt="" />
        Bagaj
      </Link>
      {gone ? (
        title(
          "This link no longer works.",
          "It was revoked, or the address is incomplete. Ask the person who sent it for a new one.",
        )
      ) : shared.error ? (
        <>
          {title("Skills shared with you")}
          <LoadError error={shared.error} retry={shared.reload} />
        </>
      ) : !shared.data || (adding && loading) ? (
        <SkeletonRows label="Loading skills" />
      ) : signingUp ? (
        <>
          <Link className="back" to={`/s/${token}`}>
            <ArrowLeft size={15} /> Back to the texts
          </Link>
          {title(
            selfHosted ? "Sign in to add these skills" : "Create your account to add these skills",
          )}
          {authCard}
        </>
      ) : adding && user ? (
        <>
          {title("Add to my skills")}
          <Add key={user.id} skills={shared.data} token={token} />
        </>
      ) : (
        <>
          {title("Skills shared with you", "A skill is a text your AI follows to do a task.")}
          <p className="import-note">{SOMEONE_ELSE}</p>
          <ul className="import-list">
            {shared.data.map(({ name, description, content }) => (
              <li className="card import-row" key={name}>
                <h2>{visible(name)}</h2>
                <p className="muted">{visible(description)}</p>
                <SkillText
                  text={content}
                  about={name + description}
                  open={shared.data!.length <= 3}
                />
              </li>
            ))}
          </ul>
          <div className="import-bar">
            <div className="import-buttons">
              <Link className="button button-primary" to="?add=1">
                Add to my skills
              </Link>
            </div>
          </div>
        </>
      )}
      {footer}
    </main>
  );
}

/** The import preview, fed with the shared texts. */
function Add({ skills, token }: { skills: SharedSkill[]; token: string }) {
  const navigate = useNavigate();
  const [done, setDone] = useState<Done | null>(null);
  const source = useLoad(async (): Promise<Source> => {
    const found: Found[] = skills.map(({ name, content }) => ({
      path: name,
      text: content,
      problem: null,
      files: [],
      secrets: findSecrets(content),
    }));
    const [items, usage] = await Promise.all([preview(found), api.usage().catch(() => null)]);
    return { label: "Shared link", note: SOMEONE_ELSE, found, items, usage };
  });
  if (done) return <Success done={done} />;
  if (source.error) return <LoadError error={source.error} retry={source.reload} />;
  if (!source.data) return <SkeletonRows label="Comparing with your skills" />;
  return (
    <Review
      source={source.data}
      back="Back to the texts"
      onReset={() => navigate(`/s/${token}`)}
      onDone={setDone}
    />
  );
}
