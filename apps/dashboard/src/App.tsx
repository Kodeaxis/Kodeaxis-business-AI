import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { isConfigured, supabase } from "./lib/supabase";
import type { OrgMembership } from "./lib/types";
import Shell, { type Route } from "./components/Shell";
import Login from "./pages/Login";
import CreateOrg from "./pages/CreateOrg";
import Overview from "./pages/Overview";
import Inbox from "./pages/Inbox";
import Settings from "./pages/Settings";
import Placeholder from "./pages/Placeholder";
import Knowledge from "./pages/Knowledge";
import Leads from "./pages/Leads";

const ROUTES: Route[] = ["/", "/inbox", "/knowledge", "/leads", "/settings"];
const ORG_KEY = "aitech-org";

function currentRoute(): Route {
  const path = window.location.pathname as Route;
  return ROUTES.includes(path) ? path : "/";
}

type LoadState =
  | { kind: "loading" }
  | { kind: "signed-out" }
  | { kind: "error"; message: string }
  | { kind: "no-org"; session: Session }
  | { kind: "ready"; session: Session; orgs: OrgMembership[] };

export default function App() {
  const [route, setRoute] = useState<Route>(currentRoute);
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [activeOrgId, setActiveOrgId] = useState(localStorage.getItem(ORG_KEY) ?? "");

  const navigate = useCallback((path: Route) => {
    window.history.pushState(null, "", path);
    setRoute(path);
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(currentRoute());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const loadWorkspace = useCallback(async (session: Session | null) => {
    if (!supabase) return;
    if (!session) {
      setLoad({ kind: "signed-out" });
      return;
    }
    const { data, error } = await supabase
      .from("memberships")
      .select("role, organizations(id, name)")
      .eq("user_id", session.user.id)
      .eq("status", "active");
    if (error) {
      setLoad({ kind: "error", message: error.message });
      return;
    }
    const orgs: OrgMembership[] = (data ?? [])
      .filter((m) => m.organizations)
      .map((m) => {
        const org = m.organizations as unknown as { id: string; name: string };
        return { organizationId: org.id, organizationName: org.name, role: m.role };
      });
    if (orgs.length === 0) setLoad({ kind: "no-org", session });
    else setLoad({ kind: "ready", session, orgs });
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => loadWorkspace(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      loadWorkspace(session);
    });
    return () => listener.subscription.unsubscribe();
  }, [loadWorkspace]);

  if (!isConfigured) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <div className="brand">Kode<span>Axis</span></div>
          <p className="eyebrow">Business AI · Setup</p>
          <h1>Connect Supabase to continue</h1>
          <p className="tagline">
            Create the staging project in <strong>Singapore</strong>, run the two
            migrations in <span className="mono">supabase/migrations</span>, then
            copy <span className="mono">.env.example</span> to{" "}
            <span className="mono">apps/dashboard/.env</span> and fill in the
            project URL and anon key. Restart the dev server after that.
          </p>
        </section>
      </main>
    );
  }

  if (load.kind === "loading") {
    return <main className="auth-page"><p className="muted" role="status">Loading workspace…</p></main>;
  }
  if (load.kind === "signed-out") return <Login />;
  if (load.kind === "error") {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <h1>Could not load your workspace</h1>
          <p className="notice notice-error" role="alert">{load.message}</p>
          <p className="fineprint">
            If this mentions a missing table or function, run both migrations
            in the Supabase SQL editor, then refresh.
          </p>
          <button className="btn btn-primary btn-block" onClick={() => window.location.reload()}>
            Refresh
          </button>
        </section>
      </main>
    );
  }
  if (load.kind === "no-org") {
    return <CreateOrg onCreated={() => loadWorkspace(load.session)} />;
  }

  const activeOrg =
    load.orgs.find((o) => o.organizationId === activeOrgId) ?? load.orgs[0];

  function changeOrg(organizationId: string) {
    setActiveOrgId(organizationId);
    localStorage.setItem(ORG_KEY, organizationId);
  }

  return (
    <Shell
      route={route}
      navigate={navigate}
      orgs={load.orgs}
      activeOrg={activeOrg}
      onOrgChange={changeOrg}
      userEmail={load.session.user.email ?? ""}
    >
      {route === "/" && <Overview org={activeOrg} />}
      {route === "/inbox" && <Inbox org={activeOrg} />}
      {route === "/knowledge" && <Knowledge org={activeOrg} />}
      {route === "/leads" && <Leads org={activeOrg} />}
      {route === "/settings" && <Settings org={activeOrg} />}
    </Shell>
  );
}
