import assert from "node:assert/strict";
import test from "node:test";
import { candidateToFormValues, EMPTY_CANDIDATE_FORM, toCandidateCreate, validateCandidateForm } from "../.test-dist/src/lib/candidates/validation.js";
import { ApiError, createCandidate, createRecordNote, deleteRecordNote, getRecords, replaceCandidate, updateCandidateStage, updateCandidateStatus } from "../.test-dist/src/lib/api/client.js";
import { createCandidateUpdateActions } from "../.test-dist/src/lib/candidates/updates.js";
import { createNoteActions, createNoteDeleteConfirmation } from "../.test-dist/src/lib/candidates/notes.js";

const validForm = {
  ...EMPTY_CANDIDATE_FORM,
  full_name: "Candidato de prueba",
  email: "candidato@example.invalid",
  phone: "+34 600 000 000",
  position: "Puesto de prueba",
  experience_years: "2.5",
};

test("valida campos obligatorios, email, URLs y experiencia numérica", () => {
  assert.deepEqual(validateCandidateForm(validForm), {});
  assert.equal(validateCandidateForm({ ...validForm, full_name: " " }).full_name, "Este campo es obligatorio.");
  assert.equal(validateCandidateForm({ ...validForm, email: "no-es-email" }).email, "Introduce un correo electrónico válido.");
  assert.match(validateCandidateForm({ ...validForm, linkedin_url: "javascript:alert(1)" }).linkedin_url, /http/);
  assert.match(validateCandidateForm({ ...validForm, cv_url: "no es url" }).cv_url, /URL válida/);
  assert.match(validateCandidateForm({ ...validForm, experience_years: "no-numérico" }).experience_years, /número válido/);
  assert.match(validateCandidateForm({ ...validForm, experience_years: "" }).experience_years, /Indica/);
});

test("construye el contrato POST con experiencia numérica y URLs opcionales nulas", () => {
  assert.deepEqual(toCandidateCreate(validForm), {
    full_name: "Candidato de prueba",
    email: "candidato@example.invalid",
    phone: "+34 600 000 000",
    position: "Puesto de prueba",
    experience_years: 2.5,
    linkedin_url: null,
    cv_url: null,
  });
});

test("prepara todos los campos editables, convirtiendo URLs nulas a cadenas vacías", () => {
  assert.deepEqual(candidateToFormValues({
    id: "local-id", full_name: "Nombre", email: "name@example.invalid", phone: "123", position: "Puesto",
    experience_years: 4.5, linkedin_url: null, cv_url: "https://example.invalid/cv", status: "selected",
    stage: "review", notes_count: 3, applied_at: "2026-01-01", updated_at: "2026-01-02",
  }), {
    full_name: "Nombre", email: "name@example.invalid", phone: "123", position: "Puesto",
    experience_years: "4.5", linkedin_url: "", cv_url: "https://example.invalid/cv",
  });
});

test("el borrador editado conserva campos de perfil sin añadir flujo o notas al contrato de perfil", () => {
  const loaded = {
    id: "local-id", full_name: " Nombre ", email: "person@example.invalid", phone: "+34 600", position: "Analista",
    experience_years: 3, linkedin_url: null, cv_url: null, status: "selected", stage: "technical_interview",
    notes_count: 2, applied_at: "2026-01-01", updated_at: "2026-01-02",
  };
  const form = candidateToFormValues(loaded);
  const payload = toCandidateCreate({ ...form, phone: "+34 601" });
  assert.deepEqual(payload, {
    full_name: "Nombre", email: "person@example.invalid", phone: "+34 601", position: "Analista",
    experience_years: 3, linkedin_url: null, cv_url: null,
  });
  assert.equal("status" in payload, false);
  assert.equal("stage" in payload, false);
  assert.equal("notes" in payload, false);
});

test("createCandidate emite solo la solicitud POST documentada con cuerpo JSON", async () => {
  const originalUrl = process.env.NEXT_PUBLIC_API_URL;
  const originalFetch = global.fetch;
  process.env.NEXT_PUBLIC_API_URL = "https://api.example.invalid/v1/";
  let captured;
  global.fetch = async (url, init) => {
    captured = { url, init };
    return new Response(JSON.stringify({ id: "local-test-id" }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  };

  try {
    const result = await createCandidate(toCandidateCreate(validForm));
    assert.equal(result.id, "local-test-id");
    assert.equal(captured.url, "https://api.example.invalid/v1/records");
    assert.equal(captured.init.method, "POST");
    assert.equal(captured.init.headers["Content-Type"], "application/json");
    assert.equal(JSON.parse(captured.init.body).experience_years, 2.5);
    assert.equal("status" in JSON.parse(captured.init.body), false);
    assert.equal("stage" in JSON.parse(captured.init.body), false);
  } finally {
    global.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = originalUrl;
  }
});

test("replaceCandidate emite PUT con el perfil completo y sin workflow ni notas", async () => {
  const originalUrl = process.env.NEXT_PUBLIC_API_URL;
  const originalFetch = global.fetch;
  process.env.NEXT_PUBLIC_API_URL = "https://api.example.invalid/v1";
  let captured;
  global.fetch = async (url, init) => {
    captured = { url, init };
    return new Response(JSON.stringify({ id: "record-123", full_name: "Actualizado" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  try {
    const payload = toCandidateCreate({ ...validForm, full_name: "Actualizado" });
    const result = await replaceCandidate("record/123", payload);
    assert.equal(result.id, "record-123");
    assert.equal(captured.url, "https://api.example.invalid/v1/records/record%2F123");
    assert.equal(captured.init.method, "PUT");
    assert.deepEqual(JSON.parse(captured.init.body), payload);
    assert.equal("status" in JSON.parse(captured.init.body), false);
    assert.equal("stage" in JSON.parse(captured.init.body), false);
    assert.equal("notes" in JSON.parse(captured.init.body), false);
  } finally {
    global.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = originalUrl;
  }
});

test("getRecords serializa filtros combinados y paginación como query params", async () => {
  const originalUrl = process.env.NEXT_PUBLIC_API_URL;
  const originalFetch = global.fetch;
  process.env.NEXT_PUBLIC_API_URL = "https://api.example.invalid/v1";
  let capturedUrl;
  global.fetch = async (url) => {
    capturedUrl = url;
    return new Response(JSON.stringify({ total: 0, page: 3, limit: 5, data: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  try {
    const result = await getRecords({ status: "in_progress", stage: "review", search: "Ana Pérez", page: 3, limit: 5 });
    const url = new URL(capturedUrl);
    assert.equal(url.pathname, "/v1/records");
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      status: "in_progress", stage: "review", search: "Ana Pérez", page: "3", limit: "5",
    });
    assert.equal(result.page, 3);
  } finally {
    global.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = originalUrl;
  }
});

test("el cliente convierte un error 422 simulado en ApiError tipado", async () => {
  const originalUrl = process.env.NEXT_PUBLIC_API_URL;
  const originalFetch = global.fetch;
  process.env.NEXT_PUBLIC_API_URL = "https://api.example.invalid/v1";
  global.fetch = async () => new Response(JSON.stringify({
    detail: [{ loc: ["body", "email"], msg: "value is not a valid email address", type: "value_error" }],
  }), { status: 422, statusText: "Unprocessable Entity", headers: { "Content-Type": "application/json" } });

  try {
    await assert.rejects(createCandidate(toCandidateCreate(validForm)), (error) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, 422);
      assert.ok(Array.isArray(error.payload.detail));
      return true;
    });
  } finally {
    global.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = originalUrl;
  }
});

test("updateCandidateStatus envía PATCH con solo status y acepta RecordOut", async () => {
  const originalUrl = process.env.NEXT_PUBLIC_API_URL;
  const originalFetch = global.fetch;
  process.env.NEXT_PUBLIC_API_URL = "https://api.example.invalid/v1";
  let captured;
  global.fetch = async (url, init) => {
    captured = { url, init };
    return new Response(JSON.stringify({ id: "local-id", status: "selected", stage: "review" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  try {
    const result = await updateCandidateStatus("local/id", "selected");
    assert.equal(result.status, "selected");
    assert.equal(captured.url, "https://api.example.invalid/v1/records/local%2Fid");
    assert.equal(captured.init.method, "PATCH");
    assert.deepEqual(JSON.parse(captured.init.body), { status: "selected" });
  } finally {
    global.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = originalUrl;
  }
});

test("updateCandidateStage envía PATCH con solo stage", async () => {
  const originalUrl = process.env.NEXT_PUBLIC_API_URL;
  const originalFetch = global.fetch;
  process.env.NEXT_PUBLIC_API_URL = "https://api.example.invalid/v1";
  let captured;
  global.fetch = async (url, init) => {
    captured = { url, init };
    return new Response(JSON.stringify({ id: "local-id", status: "received", stage: "technical_interview" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  try {
    const result = await updateCandidateStage("local-id", "technical_interview");
    assert.equal(result.stage, "technical_interview");
    assert.equal(captured.init.method, "PATCH");
    assert.deepEqual(JSON.parse(captured.init.body), { stage: "technical_interview" });
  } finally {
    global.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = originalUrl;
  }
});

test("la acción serializa PATCH, evita valores sin cambio y confirma RecordOut", async () => {
  let resolvePatch;
  let calls = 0;
  const confirmed = [];
  const savingStates = [];
  const actions = createCandidateUpdateActions(
    (record) => confirmed.push(record),
    (saving) => savingStates.push(saving),
    async (_id, status) => {
      calls += 1;
      assert.equal(status, "selected");
      return new Promise((resolve) => { resolvePatch = resolve; });
    },
    async () => { calls += 1; throw new Error("unexpected stage patch"); },
  );

  assert.equal(await actions.updateStatus("local-id", "received", "received"), false);
  const firstRequest = actions.updateStatus("local-id", "received", "selected");
  assert.equal(actions.isSaving, true);
  assert.equal(await actions.updateStage("local-id", "pending", "review"), false);
  assert.equal(calls, 1);
  const updatedRecord = { id: "local-id", status: "selected", stage: "pending" };
  resolvePatch(updatedRecord);
  assert.equal(await firstRequest, true);
  assert.deepEqual(confirmed, [updatedRecord]);
  assert.equal(actions.isSaving, false);
  assert.deepEqual(savingStates, [true, false]);
});

test("un PATCH fallido preserva el valor previo y libera el bloqueo", async () => {
  let displayedRecord = { id: "local-id", status: "received", stage: "pending" };
  const actions = createCandidateUpdateActions(
    (record) => { displayedRecord = record; },
    () => undefined,
    async () => { throw new ApiError("Invalid status", 422, { detail: [] }); },
    async () => { throw new Error("unexpected stage patch"); },
  );

  await assert.rejects(actions.updateStatus("local-id", "received", "selected"), (error) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 422);
    return true;
  });
  assert.equal(displayedRecord.status, "received");
  assert.equal(actions.isSaving, false);
});

test("el PATCH de etapa conserva la etapa anterior al recibir HTTP 422", async () => {
  let displayedRecord = { id: "local-id", status: "received", stage: "pending" };
  const actions = createCandidateUpdateActions(
    (record) => { displayedRecord = record; },
    () => undefined,
    async () => { throw new Error("unexpected status patch"); },
    async () => { throw new ApiError("Invalid stage", 422, { detail: [] }); },
  );

  await assert.rejects(actions.updateStage("local-id", "pending", "review"), (error) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 422);
    return true;
  });
  assert.equal(displayedRecord.stage, "pending");
  assert.equal(actions.isSaving, false);
});

test("createRecordNote envía POST al registro codificado y solo el contenido documentado", async () => {
  const originalUrl = process.env.NEXT_PUBLIC_API_URL;
  const originalFetch = global.fetch;
  process.env.NEXT_PUBLIC_API_URL = "https://api.example.invalid/v1/";
  let captured;
  global.fetch = async (url, init) => {
    captured = { url, init };
    return new Response(JSON.stringify({ message: "created" }), { status: 201, headers: { "Content-Type": "application/json" } });
  };

  try {
    await createRecordNote("record/id", { content: "Llamada de prueba" });
    assert.equal(captured.url, "https://api.example.invalid/v1/records/record%2Fid/notes");
    assert.equal(captured.init.method, "POST");
    assert.equal(captured.init.headers["Content-Type"], "application/json");
    assert.deepEqual(JSON.parse(captured.init.body), { content: "Llamada de prueba" });
  } finally {
    global.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = originalUrl;
  }
});

test("deleteRecordNote usa DELETE con ambos IDs codificados y acepta 204 vacío", async () => {
  const originalUrl = process.env.NEXT_PUBLIC_API_URL;
  const originalFetch = global.fetch;
  process.env.NEXT_PUBLIC_API_URL = "https://api.example.invalid/v1";
  let captured;
  global.fetch = async (url, init) => {
    captured = { url, init };
    return new Response(null, { status: 204 });
  };

  try {
    await deleteRecordNote("record/id", "note/id");
    assert.equal(captured.url, "https://api.example.invalid/v1/records/record%2Fid/notes/note%2Fid");
    assert.equal(captured.init.method, "DELETE");
    assert.equal(captured.init.body, undefined);
  } finally {
    global.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = originalUrl;
  }
});

test("un error 422 simulado de creación de nota conserva payload HTTPValidationError", async () => {
  const originalUrl = process.env.NEXT_PUBLIC_API_URL;
  const originalFetch = global.fetch;
  process.env.NEXT_PUBLIC_API_URL = "https://api.example.invalid/v1";
  global.fetch = async () => new Response(JSON.stringify({ detail: [{ loc: ["body", "content"], msg: "String should have at least 1 character", type: "string_too_short" }] }), {
    status: 422,
    statusText: "Unprocessable Entity",
    headers: { "Content-Type": "application/json" },
  });

  try {
    await assert.rejects(createRecordNote("record-id", { content: " " }), (error) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, 422);
      assert.equal(error.payload.detail[0].loc[1], "content");
      return true;
    });
  } finally {
    global.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = originalUrl;
  }
});

test("acciones de nota refrescan y confirman la lista solo después de una escritura exitosa", async () => {
  const oldNote = { id: "old", content: "Anterior" };
  const newNotes = [oldNote, { id: "new", content: "Nueva" }];
  const confirmed = [];
  const messages = [];
  let writes = 0;
  const actions = createNoteActions({
    create: async (recordId, content) => { writes += 1; assert.equal(recordId, "record-id"); assert.equal(content, "Nota nueva"); },
    remove: async () => { writes += 1; },
    reload: async () => ({ data: newNotes, meta: { total: 2 } }),
    confirmCreated: (notes) => confirmed.push(notes),
    confirmDeleted: (notes) => confirmed.push(notes),
    setSaving: () => undefined,
    setMessage: (message) => messages.push(message),
  });

  assert.equal(await actions.create("record-id", "Nota nueva"), true);
  assert.deepEqual(confirmed, [newNotes]);
  assert.equal(messages.at(-1), "Nota añadida correctamente.");
  assert.equal(writes, 1);
});

test("un fallo de escritura de nota no modifica notas mostradas ni inicia GET de refresco", async () => {
  const displayed = [{ id: "note-id", content: "Nota existente" }];
  let reloadCalls = 0;
  let saving = false;
  const actions = createNoteActions({
    create: async () => { throw new ApiError("Invalid note", 422, { detail: [] }); },
    remove: async () => undefined,
    reload: async () => { reloadCalls += 1; return { data: [], meta: { total: 0 } }; },
    confirmCreated: () => { displayed.length = 0; },
    confirmDeleted: () => { displayed.length = 0; },
    setSaving: (value) => { saving = value; },
    setMessage: () => undefined,
  });

  await assert.rejects(actions.create("record-id", "No válida"), (error) => error.status === 422);
  assert.deepEqual(displayed, [{ id: "note-id", content: "Nota existente" }]);
  assert.equal(reloadCalls, 0);
  assert.equal(saving, false);
});

test("acciones serializadas rechazan una segunda escritura mientras hay otra activa", async () => {
  let resolveCreate;
  let writes = 0;
  const actions = createNoteActions({
    create: async () => { writes += 1; await new Promise((resolve) => { resolveCreate = resolve; }); },
    remove: async () => { writes += 1; },
    reload: async () => ({ data: [], meta: { total: 0 } }),
    confirmCreated: () => undefined,
    confirmDeleted: () => undefined,
    setSaving: () => undefined,
    setMessage: () => undefined,
  });

  const first = actions.create("record-id", "Primera");
  assert.equal(await actions.remove("record-id", "note-id"), false);
  assert.equal(writes, 1);
  resolveCreate();
  assert.equal(await first, true);
});

test("cancelar la confirmación de borrado no emite DELETE; confirmar habilita un solo ID", () => {
  const confirmation = createNoteDeleteConfirmation();
  confirmation.request("record-id", "note-id");
  confirmation.cancel();
  assert.equal(confirmation.getPending(), null);

  confirmation.request("record/id", "note/id");
  assert.deepEqual(confirmation.getPending(), { recordId: "record/id", noteId: "note/id" });
  confirmation.complete();
  assert.equal(confirmation.getPending(), null);
});
