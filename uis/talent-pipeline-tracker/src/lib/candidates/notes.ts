import type { CandidateNote, NotesResponse } from "@/types/models";

export interface NoteActionsDependencies {
  create: (recordId: string, content: string) => Promise<void>;
  remove: (recordId: string, noteId: string) => Promise<void>;
  reload: () => Promise<NotesResponse>;
  confirmCreated: (notes: CandidateNote[]) => void;
  confirmDeleted: (notes: CandidateNote[]) => void;
  setSaving: (saving: boolean) => void;
  setMessage: (message: string | null) => void;
}

/** Holds a pending deletion until an explicit confirmation; cancel clears it. */
export function createNoteDeleteConfirmation() {
  let pending: { recordId: string; noteId: string } | null = null;

  return {
    request(recordId: string, noteId: string) {
      pending = { recordId, noteId };
    },
    cancel() {
      pending = null;
    },
    getPending() {
      return pending;
    },
    complete() {
      pending = null;
    },
  };
}

/** Serializes note writes so a rapid double action cannot duplicate a request. */
export function createNoteActions(dependencies: NoteActionsDependencies) {
  let isSaving = false;

  async function perform(
    operation: () => Promise<void>,
    commit: (notes: CandidateNote[]) => void,
    successMessage: string,
  ): Promise<boolean> {
    if (isSaving) return false;
    isSaving = true;
    dependencies.setSaving(true);
    dependencies.setMessage(null);
    try {
      await operation();
      let response: NotesResponse;
      try {
        response = await dependencies.reload();
      } catch {
        dependencies.setMessage("La operación se completó, pero no se pudo actualizar la lista. Usa «Actualizar información» para volver a cargarla.");
        return true;
      }
      commit(response.data);
      dependencies.setMessage(successMessage);
      return true;
    } finally {
      isSaving = false;
      dependencies.setSaving(false);
    }
  }

  return {
    get isSaving() {
      return isSaving;
    },
    create(recordId: string, content: string): Promise<boolean> {
      return perform(
        () => dependencies.create(recordId, content),
        dependencies.confirmCreated,
        "Nota añadida correctamente.",
      );
    },
    remove(recordId: string, noteId: string): Promise<boolean> {
      return perform(
        () => dependencies.remove(recordId, noteId),
        dependencies.confirmDeleted,
        "Nota eliminada correctamente.",
      );
    },
  };
}