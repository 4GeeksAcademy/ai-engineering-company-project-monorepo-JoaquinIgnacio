import type { CandidateRecord, CandidateStage, CandidateStatus } from "@/types/models";

interface CandidateUpdateActions {
  readonly isSaving: boolean;
  updateStatus(id: string, current: CandidateStatus, next: CandidateStatus): Promise<boolean>;
  updateStage(id: string, current: CandidateStage, next: CandidateStage): Promise<boolean>;
}

/** Serializes workflow updates and commits UI state only after PATCH returns RecordOut. */
export function createCandidateUpdateActions(
  onConfirmed: (record: CandidateRecord) => void,
  onSaving: (saving: boolean) => void = () => undefined,
  patchStatus: (id: string, status: CandidateStatus) => Promise<CandidateRecord>,
  patchStage: (id: string, stage: CandidateStage) => Promise<CandidateRecord>,
): CandidateUpdateActions {
  let isSaving = false;

  return {
    get isSaving() {
      return isSaving;
    },
    async updateStatus(id, current, next) {
      if (isSaving || current === next) return false;
      isSaving = true;
      onSaving(true);
      try {
        const confirmedRecord = await patchStatus(id, next);
        onConfirmed(confirmedRecord);
        return true;
      } finally {
        isSaving = false;
        onSaving(false);
      }
    },
    async updateStage(id, current, next) {
      if (isSaving || current === next) return false;
      isSaving = true;
      onSaving(true);
      try {
        const confirmedRecord = await patchStage(id, next);
        onConfirmed(confirmedRecord);
        return true;
      } finally {
        isSaving = false;
        onSaving(false);
      }
    },
  };
}
