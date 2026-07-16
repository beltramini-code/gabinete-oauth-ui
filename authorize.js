"use strict";

const API_BASE = "https://qtourpexfmaufrnzywin.supabase.co/functions/v1/oauth";

const loading = document.querySelector("#loading");
const consent = document.querySelector("#consent");
const clientName = document.querySelector("#client-name");
const form = document.querySelector("#authorization-form");
const requestTokenInput = document.querySelector("#request-token");
const passwordInput = document.querySelector("#password");
const errorMessage = document.querySelector("#error");
const buttons = [...document.querySelectorAll("button")];

function showFatal(message) {
  loading.textContent = message;
  consent.hidden = true;
}

function setBusy(busy) {
  for (const button of buttons) button.disabled = busy;
  passwordInput.disabled = busy;
}

async function readJson(response) {
  const body = await response.json();
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new Error("Resposta inválida do servidor.");
  }
  return body;
}

async function initialize() {
  if (window.top !== window.self) {
    showFatal("Abra esta autorização em uma nova janela.");
    return;
  }

  const fragment = new URLSearchParams(window.location.hash.slice(1));
  const requestToken = fragment.get("request_token") || "";
  history.replaceState(null, "", window.location.pathname);
  if (!/^[A-Za-z0-9_-]{43}$/.test(requestToken)) {
    showFatal("Pedido de autorização inválido ou expirado.");
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/request-info`, {
      method: "POST",
      credentials: "omit",
      cache: "no-store",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
      },
      body: JSON.stringify({ request_token: requestToken }),
    });
    const body = await readJson(response);
    if (!response.ok || typeof body.client_name !== "string") {
      throw new Error("Pedido de autorização inválido ou expirado.");
    }

    clientName.textContent = body.client_name;
    requestTokenInput.value = requestToken;
    loading.hidden = true;
    consent.hidden = false;
    passwordInput.focus();
  } catch {
    showFatal("Não foi possível validar o pedido. Inicie a conexão novamente.");
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorMessage.textContent = "";
  const decision = event.submitter?.value;
  if (decision !== "allow" && decision !== "deny") return;

  const body = new URLSearchParams({
    request_token: requestTokenInput.value,
    decision,
  });
  if (decision === "allow") body.set("senha", passwordInput.value);

  setBusy(true);
  try {
    const response = await fetch(form.action, {
      method: "POST",
      credentials: "omit",
      redirect: "manual",
      headers: {
        accept: "application/json",
        "content-type": "application/x-www-form-urlencoded",
      },
      body,
    });
    const result = await readJson(response);
    if (!response.ok || typeof result.redirect_to !== "string") {
      throw new Error(
        typeof result.error_description === "string"
          ? result.error_description
          : "A autorização não pôde ser concluída.",
      );
    }
    window.location.assign(result.redirect_to);
  } catch (error) {
    errorMessage.textContent = error instanceof Error
      ? error.message
      : "A autorização não pôde ser concluída.";
    passwordInput.value = "";
    setBusy(false);
    if (decision === "allow") passwordInput.focus();
  }
});

initialize();
