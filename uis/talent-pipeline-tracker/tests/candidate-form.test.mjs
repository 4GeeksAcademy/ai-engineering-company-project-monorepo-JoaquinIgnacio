import assert from "node:assert/strict";
import test from "node:test";
import { EMPTY_CANDIDATE_FORM, toCandidateCreate, validateCandidateForm } from "../.test-dist/src/lib/candidates/validation.js";
import { ApiError, createCandidate } from "../.test-dist/src/lib/api/client.js";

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
