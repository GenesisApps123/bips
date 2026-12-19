const estadoEl = document.getElementById("estado");
const cidadeEl = document.getElementById("cidade");
const ramoEl = document.getElementById("ramo");
const rawInputEl = document.getElementById("rawInput");
const queriesListEl = document.getElementById("queriesList");
const queryPreviewEl = document.getElementById("queryPreview");
const whatsappOutputEl = document.getElementById("whatsappOutput");
const resultsListEl = document.getElementById("resultsList");
const countEl = document.getElementById("count");
const toastEl = document.getElementById("toast");

let harvestedContacts = [];

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  setTimeout(() => toastEl.classList.remove("show"), 2200);
}

function renderQueries() {
  const uf = estadoEl.value.trim();
  const cidade = cidadeEl.value.trim();
  const ramo = ramoEl.value.trim();

  if (!uf && !cidade && !ramo) {
    queriesListEl.innerHTML = "";
    queryPreviewEl.textContent = "";
    return;
  }

  const base = `${ramo} ${cidade} ${uf}`.trim();
  queryPreviewEl.textContent = base;

  const patterns = [
    `"${ramo}" "${cidade}" ${uf} whatsapp OR telefone`,
    `"${ramo}" "${cidade}" ${uf} contato OR email`,
    `site:instagram.com "${ramo}" "${cidade}" ${uf}`,
    `site:linkedin.com/company "${ramo}" "${cidade}" ${uf}`
  ];

  queriesListEl.innerHTML = "";
  patterns.forEach((q) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "query-chip";
    btn.textContent = q;
    btn.title = "Copiar consulta";
    btn.addEventListener("click", () => {
      navigator.clipboard.writeText(q);
      showToast("Consulta copiada!");
    });
    queriesListEl.appendChild(btn);
  });
}

function normalizePhone(raw) {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return null;
}

function extractContacts() {
  const uf = estadoEl.value.trim() || "—";
  const cidade = cidadeEl.value.trim() || "—";
  const ramo = ramoEl.value.trim() || "—";
  const text = rawInputEl.value;

  const phoneRegex = /(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?9?\d{4}[-\s]?\d{4}/g;
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const seen = new Set();
  const list = [];

  lines.forEach((line, idx) => {
    const phones = (line.match(phoneRegex) || [])
      .map(normalizePhone)
      .filter(Boolean);
    const emails = line.match(emailRegex) || [];

    if (!phones.length && !emails.length) return;

    const namePart = line
      .replace(phoneRegex, "")
      .replace(emailRegex, "")
      .replace(/[|•\-–—;]+/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim();

    const phone = phones[0] || "Sem telefone";
    const email = emails[0] || "";
    const key = `${phone}|${email}|${namePart.toLowerCase()}`;

    if (seen.has(key)) return;
    seen.add(key);

    list.push({
      nome: namePart || `Empresa ${idx + 1}`,
      telefone: phone,
      email,
      uf,
      cidade,
      ramo
    });
  });

  harvestedContacts = list;
  renderResults();
}

function formatWhatsAppText(contacts) {
  if (!contacts.length) return "";
  const header = `📌 *BIPS — Contatos (${contacts[0].ramo} - ${contacts[0].cidade}/${contacts[0].uf})*\n\n`;
  const body = contacts
    .map((c, i) => {
      const mail = c.email ? `\n✉️ ${c.email}` : "";
      return `${i + 1}. *${c.nome}*\n📞 ${c.telefone}${mail}`;
    })
    .join("\n\n");
  return header + body;
}

function renderResults() {
  countEl.textContent = String(harvestedContacts.length);
  whatsappOutputEl.value = formatWhatsAppText(harvestedContacts);
  resultsListEl.innerHTML = "";

  harvestedContacts.forEach((c) => {
    const row = document.createElement("div");
    row.className = "result-item";
    row.innerHTML = `
      <div>
        <strong>${escapeHtml(c.nome)}</strong>
        <div class="muted mono">${escapeHtml(c.telefone)}${c.email ? " • " + escapeHtml(c.email) : ""}</div>
      </div>
      <button type="button" class="btn btn-ghost">Copiar</button>
    `;
    row.querySelector("button").addEventListener("click", () => {
      const single = `*${c.nome}*\n📞 ${c.telefone}${c.email ? `\n✉️ ${c.email}` : ""}`;
      navigator.clipboard.writeText(single);
      showToast("Contato copiado!");
    });
    resultsListEl.appendChild(row);
  });
}

function escapeHtml(str) {
  return str
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .replace(/"/g, """);
}

function exportCsv() {
  if (!harvestedContacts.length) {
    showToast("Nenhum contato para exportar.");
    return;
  }
  const header = "Nome,Telefone,Email,Ramo,Cidade,UF";
  const rows = harvestedContacts.map((c) =>
    [c.nome, c.telefone, c.email, c.ramo, c.cidade, c.uf]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(",")
  );
  const blob = new Blob([header + "\n" + rows.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "bips-contatos.csv";
  a.click();
  URL.revokeObjectURL(url);
}

[estadoEl, cidadeEl, ramoEl].forEach((el) => el.addEventListener("input", renderQueries));

document.getElementById("btnExtract").addEventListener("click", () => {
  extractContacts();
  showToast(`${harvestedContacts.length} contato(s) colhido(s).`);
});

document.getElementById("btnSample").addEventListener("click", () => {
  cidadeEl.value = "Várzea Alegre";
  ramoEl.value = "Distribuidora";
  rawInputEl.value = [
    "Distribuidora Vale do Cariri - (88) 99812-3344 - contato@valecariri.com.br",
    "Comercial São José | 88 3541-1122",
    "Atacado Centro Sul - (88) 99100-5566"
  ].join("\n");
  renderQueries();
  extractContacts();
});

document.getElementById("btnClear").addEventListener("click", () => {
  rawInputEl.value = "";
  harvestedContacts = [];
  renderResults();
});

document.getElementById("btnCopyAll").addEventListener("click", () => {
  if (!whatsappOutputEl.value) return;
  navigator.clipboard.writeText(whatsappOutputEl.value);
  showToast("Texto pronto para colar no WhatsApp!");
});

document.getElementById("btnExportCsv").addEventListener("click", exportCsv);

renderQueries();
