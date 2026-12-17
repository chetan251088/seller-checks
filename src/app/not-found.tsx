import Link from "next/link";

export default function NotFound() {
  return (
    <main className="wrap home">
      <h1>That page is not here</h1>
      <p className="lede">The calculators are on the home page.</p>
      <p><Link className="btn" href="/">Back to the tools</Link></p>
    </main>
  );
}
