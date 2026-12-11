import type { Metadata } from "next";
import { ReviewPage } from "@/components/PublishPage";

export const metadata: Metadata = { title: "Review games" };

export default function Review() {
  return <ReviewPage />;
}
