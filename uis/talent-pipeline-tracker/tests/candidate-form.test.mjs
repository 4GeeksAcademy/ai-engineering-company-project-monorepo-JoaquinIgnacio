import assert from "node:assert/strict";
import test from "node:test";
import { EMPTY_CANDIDATE_FORM, toCandidateCreate, validateCandidateForm } from "../.test-dist/src/lib/candidates/validation.js";
import { ApiError, createCandidate, updateCandidateStage, updateCandidateStatus } from "../.test-dist/src/lib/api/client.js";
import { createCandidateUpdateActions } from "../.test-dist/src/lib/candidates/updates.js";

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
