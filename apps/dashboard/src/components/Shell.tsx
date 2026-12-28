import type { ReactNode } from "react";
import { supabase } from "../lib/supabase";
import type { OrgMembership } from "../lib/types";

export type Route = "/" | "/inbox" | "/knowledge" | "/leads" | "/settings";

const NAV: { path: Route; label: string; icon: string }[] = [
  { path: "/", label: "Overview", icon: "◈" },
  { path: "/inbox", label: "Inbox", icon: "✉" },
  { path: "/knowledge", label: "Knowledge", icon: "▤" },
  { path: "/leads", label: "Leads", icon: "◎" },
  { path: "/settings", label: "Settings", icon: "⚙" },
];

interface Props {
  route: Route;
  navigate: (path: Route) => void;
  orgs: OrgMembership[];
  activeOrg: OrgMembership;
  onOrgChange: (organizationId: string) => void;
  userEmail: string;
  children: ReactNode;
}

export default function Shell({ route, navigate, orgs, activeOrg, onOrgChange, userEmail, children }: Props) {
  async function signOut() {
    await supabase?.auth.signOut();
    navigate("/");
    window.location.reload();
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div>
          <div className="brand">Kode<span>Axis</span></div>
          <p className="sidebar-sub">Business AI</p>
        </div>
        <nav className="nav" aria-label="Dashboard">
          {NAV.map((item) => (
            <a
              key={item.path}
              href={item.path}
              className={route === item.path ? "active" : ""}
              aria-current={route === item.path ? "page" : undefined}
              onClick={(e) => { e.preventDefault(); navigate(item.path); }}
            >
              <span aria-hidden="true">{item.icon}</span>{item.label}
            </a>
          ))}
        </nav>
        <div className="org-box">
          <label htmlFor="org-switcher">Organization</label>
          <select
            id="org-switcher"
            value={activeOrg.organizationId}
            onChange={(e) => onOrgChange(e.target.value)}
          >
            {orgs.map((o) => (
              <option key={o.organizationId} value={o.organizationId}>
                {o.organizationName} · {o.role}
              </option>
            ))}
          </select>
          <p className="user-email" title={userEmail}>{userEmail}</p>
          <button className="btn btn-ghost btn-block" onClick={signOut}>Sign out</button>
        </div>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}
