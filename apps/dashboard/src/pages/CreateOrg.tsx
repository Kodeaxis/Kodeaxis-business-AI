import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function CreateOrg({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");
  const [message, setMessage] = useState("");

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setState("saving");
    setMessage("");
    // Atomic: creates the organization and the caller's owner membership.
    const { error } = await supabase.rpc("create_organization", { org_name: name.trim() });
    if (error) {
      setState("error");
      setMessage(error.message);
    } else {
      onCreated();
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="create-org-title">
        <div className="brand">Kode<span>Axis</span></div>
        <p className="eyebrow">Business AI</p>
        <h1 id="create-org-title">Create your workspace</h1>
        <p className="tagline">One workspace per business. You will be its owner.</p>
        <form onSubmit={create}>
          <label htmlFor="org-name">Business name</label>
          <input
            id="org-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={2}
            maxLength={80}
          />
          <button className="btn btn-primary btn-block" disabled={state === "saving"}>
            {state === "saving" ? "Creating…" : "Create workspace"}
          </button>
        </form>
        {message && <p className="notice notice-error" role="alert">{message}</p>}
      </section>
    </main>
  );
}
