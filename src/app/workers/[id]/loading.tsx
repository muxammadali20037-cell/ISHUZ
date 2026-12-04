import { CandidateLoading } from "@/features/workers/components/candidate-loading";
import { LoadingShell } from "@/components/shared/app-frame";

/** Yuklanayotganda: oxirgi sahifaning yuqori paneli va menyusi joyida, kontent o'rnida nomzod ko'rinishi yoki skelet */
export default function Loading() {
  return (
    <LoadingShell>
      <CandidateLoading />
    </LoadingShell>
  );
}
