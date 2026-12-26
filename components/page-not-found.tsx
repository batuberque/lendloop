import Link from "next/link";
import { PageHeader } from "./page-header";
import { Button } from "./ui/button";

export function PageNotFound() {
  return (
    <>
      <PageHeader title="Page not found" />
      <Button asChild>
        <Link href="/tools" transitionTypes={["nav", "nav-back"]}>
          Browse tools
        </Link>
      </Button>
    </>
  );
}
