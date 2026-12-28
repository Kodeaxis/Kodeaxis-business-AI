interface Props {
  eyebrow: string;
  title: string;
  heading: string;
  body: string;
}

/** Honest empty state for modules whose data tables are not built yet. */
export default function Placeholder({ eyebrow, title, heading, body }: Props) {
  return (
    <section>
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="page-title">{title}</h1>
      <article className="panel empty-state">
        <h2>{heading}</h2>
        <p>{body}</p>
      </article>
    </section>
  );
}
