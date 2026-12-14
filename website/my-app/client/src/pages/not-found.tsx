import { Link } from "wouter";

export default function NotFound() {
  return (
    <main className="not-found">
      <h1>Page not found</h1>
      <Link href="/">Back to the pond</Link>
    </main>
  );
}
