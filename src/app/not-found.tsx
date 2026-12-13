import Link from "next/link";
import { Logo } from "@/lib/icons";

export default function NotFound() {
  return (
    <div className="boot">
      <Link href="/" className="boot-logo" aria-label="Sightline home"><Logo size={22} /></Link>
      <h1 className="boot-title">Page not found</h1>
      <p className="text-mute">That link does not lead anywhere. Check the address or start a new scan.</p>
      <Link href="/" className="btn-primary mt-6">Back to Sightline</Link>
    </div>
  );
}
