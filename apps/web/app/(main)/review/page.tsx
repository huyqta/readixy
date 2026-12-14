import type { Metadata } from "next";
import { ReviewSession } from "@/components/review/ReviewSession";

export const metadata: Metadata = { title: "Ôn tập" };

export default function ReviewPage() {
  return (
    <>
      <h1 className="sr-only">Ôn tập từ vựng</h1>
      <ReviewSession />
    </>
  );
}
