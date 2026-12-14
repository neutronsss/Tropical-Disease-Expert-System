const app = document.querySelector("#app");
const ontologyStatus = document.querySelector("#ontology-status");

const state = {
  questions: null,
  step: 0,
  name: "",
  consent: false,
  privacyChecks: [false, false, false],
  symptoms: new Set(),
  dangerSigns: new Set(),
  symptomOnsetDays: new Map(),
  symptomDurationWeeks: new Map(),
  environment: "",
  season: "",
  travelHistory: "",
  symptomSearch: "",
  submitting: false,
};

const travelHistoryOptions = [
  { id: "TidakBepergianLuarDaerah", label: "Tidak ada riwayat bepergian ke luar daerah" },
  { id: "PedesaanHutanPerkebunan", label: "Area pedesaan, hutan, atau perkebunan" },
  { id: "SungaiRawaPerairanTawar", label: "Area sungai, rawa, atau perairan tawar" },
  { id: "DaerahEndemisTropis", label: "Daerah endemis penyakit tropis / luar kota" },
];

const eulaItems = [
  {
    title: "Informasi awal, bukan diagnosis dokter",
    desc: "Saya memahami hasil aplikasi ini hanya membantu skrining awal dan pertolongan pertama, bukan pengganti pemeriksaan dokter.",
  },
  {
    title: "Persetujuan penyimpanan catatan lokal",
    desc: "Saya menyetujui nama, keluhan, lingkungan, musim, dan riwayat perjalanan disimpan di server lokal untuk catatan pemeriksaan.",
  },
  {
    title: "Kerahasiaan & penggunaan data",
    desc: "Saya memahami data saya dijaga kerahasiaannya untuk keperluan skrining ini dan tidak dibagikan ke pihak luar.",
  },
];

const draftKey = "tanya-tropis-consultation-draft-v1";
let draftHasChanges = false;

const steps = [
  { label: "Identitas", icon: "user" },
  { label: "Tanda bahaya", icon: "alert" },
  { label: "Gejala", icon: "thermometer" },
  { label: "Lingkungan", icon: "pin" },
  { label: "Tinjau", icon: "clipboard" },
];

const symptomCategories = [
  {
    title: "Demam & kondisi umum",
    ids: [
      "DemamTinggi",
      "GangguanPolaTidur",
      "Hipersalivasi",
      "Kejang",
      "KelumpuhanOtotPernapasan",
      "KencingBerdarah",
      "KistaHatiParu",
      "LemasPucatAnemia",
      "NyeriHebatBengkak",
      "NyeriSendi",
      "PembengkakanKelenjar",
      "PembengkakanTungkai",
      "PembesaranHatiLimpa",
      "Perdarahan",
    ],
  },
  {
    title: "Pencernaan",
    ids: [
      "Diare",
      "DiareBerdarah",
      "KeluarSegmenCacingDiTinja",
      "NyeriPerut",
      "SakitKuningKolangitis",
    ],
  },
  {
    title: "Kulit & jaringan",
    ids: [
      "BenjolanBawahKulit",
      "BenjolanPapilomaKulit",
      "BenjolanTanpaNyeri",
      "BercakKulitMatiRasa",
      "BintikMerahPtekie",
      "CacingKeluarDariKulit",
      "GatalKulit",
      "GatalMemberatMalamHari",
      "LukaBorok",
      "PembengkakanKerasBernanah",
      "PembusukanJaringanWajahMulut",
      "RuamKulit",
      "RuamSelaJariLipatan",
    ],
  },
  {
    title: "Indera & saraf",
    ids: [
      "Aerofobia",
      "BengkakKelopakMataSatuSisi",
      "BuluMataMelengkungKeDalam",
      "GangguanPenglihatan",
      "Hidrofobia",
      "NyeriBelakangMata",
    ],
  },
];

const symptomAliases = {
  Aerofobia: ["takut angin", "takut udara"],
  BengkakKelopakMataSatuSisi: ["mata bengkak satu sisi", "tanda romana"],
  BenjolanBawahKulit: ["nodul", "benjolan kulit"],
  BenjolanPapilomaKulit: ["benjolan kulit", "papiloma"],
  BenjolanTanpaNyeri: ["benjolan tidak sakit", "benjolan kulit"],
  BercakKulitMatiRasa: ["kulit mati rasa", "hipopigmentasi"],
  BintikMerahPtekie: ["bintik merah", "petekie"],
  BuluMataMelengkungKeDalam: ["bulu mata masuk", "trikiasis"],
  CacingKeluarDariKulit: ["cacing kulit", "cacing keluar"],
  DemamTinggi: ["demam", "panas tinggi", "suhu tinggi"],
  Diare: ["mencret", "bab encer", "bab cair"],
  DiareBerdarah: ["mencret darah", "bab berdarah"],
  GangguanPenglihatan: ["mata kabur", "penglihatan turun", "buta"],
  GangguanPolaTidur: ["tidur siang", "susah tidur", "mengantuk"],
  GatalKulit: ["gatal", "kulit gatal"],
  GatalMemberatMalamHari: ["gatal malam", "gatal memberat malam"],
  Hidrofobia: ["takut air", "takut minum"],
  Hipersalivasi: ["air liur berlebih", "ngiler"],
  Kejang: ["kejang-kejang", "konvulsi"],
  KeluarSegmenCacingDiTinja: ["cacing di tinja", "segmen cacing"],
  KelumpuhanOtotPernapasan: ["sesak", "kelumpuhan", "sulit bernapas"],
  KencingBerdarah: ["urin berdarah", "air seni berdarah"],
  KistaHatiParu: ["kista hati", "kista paru"],
  LemasPucatAnemia: ["lemas", "pucat", "anemia"],
  LukaBorok: ["borok", "ulkus", "luka kulit"],
  NyeriBelakangMata: ["mata sakit", "nyeri mata"],
  NyeriHebatBengkak: ["nyeri bengkak", "bengkak sakit"],
  NyeriPerut: ["sakit perut", "perut sakit"],
  NyeriSendi: ["sakit sendi", "nyeri otot"],
  PembengkakanKelenjar: ["kelenjar bengkak", "kelenjar getah bening"],
  PembengkakanKerasBernanah: ["benjolan keras", "nanah"],
  PembengkakanTungkai: ["kaki bengkak", "tungkai bengkak"],
  PembesaranHatiLimpa: ["hati bengkak", "limpa bengkak"],
  PembusukanJaringanWajahMulut: ["jaringan membusuk", "wajah membusuk"],
  PenebalanSarafTepi: ["saraf tebal", "saraf tepi"],
  Perdarahan: ["darah", "berdarah"],
  RuamKulit: ["bintik kulit", "ruam"],
  RuamSelaJariLipatan: ["ruam jari", "ruam lipatan"],
  SakitKuningKolangitis: ["mata kuning", "kulit kuning", "kolangitis"],
};

const frequentSymptomIds = [
  "DemamTinggi",
  "GatalKulit",
  "NyeriPerut",
  "Diare",
  "LukaBorok",
  "RuamKulit",
];

const categoryBySymptom = new Map(
  symptomCategories.flatMap((category) =>
    category.ids.map((id) => [id, category.title]),
  ),
);

const iconShapes = {
  user: [
    ["circle", { cx: "12", cy: "8", r: "3.5" }],
    ["path", { d: "M5 20c.7-3.1 3.2-5 7-5s6.3 1.9 7 5" }],
  ],
  alert: [
    ["path", { d: "m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.1l-8-14a2 2 0 0 0-3.4 0Z" }],
    ["path", { d: "M12 9v4" }],
    ["path", { d: "M12 17h.01" }],
  ],
  thermometer: [
    ["path", { d: "M14 14.8V5a3 3 0 0 0-6 0v9.8a5 5 0 1 0 6 0Z" }],
    ["path", { d: "M11 11v6" }],
  ],
  pin: [
    ["path", { d: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" }],
    ["circle", { cx: "12", cy: "10", r: "2.5" }],
  ],
  clipboard: [
    ["rect", { x: "5", y: "4", width: "14", height: "17", rx: "2" }],
    ["path", { d: "M9 4.5V3h6v1.5M9 10h6M9 14h6M9 18h3" }],
  ],
  check: [["path", { d: "m5 12 4 4L19 6" }]],
  left: [
    ["path", { d: "M19 12H5" }],
    ["path", { d: "m12 19-7-7 7-7" }],
  ],
  right: [
    ["path", { d: "M5 12h14" }],
    ["path", { d: "m12 5 7 7-7 7" }],
  ],
  chevron: [["path", { d: "m9 18 6-6-6-6" }]],
  search: [
    ["circle", { cx: "11", cy: "11", r: "7" }],
    ["path", { d: "m20 20-4-4" }],
  ],
  clock: [
    ["circle", { cx: "12", cy: "12", r: "9" }],
    ["path", { d: "M12 7v5l3 2" }],
  ],
  shield: [
    ["path", { d: "M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" }],
    ["path", { d: "m9 12 2 2 4-4" }],
  ],
  book: [
    ["path", { d: "M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22Z" }],
    ["path", { d: "M4 5.5v14A2.5 2.5 0 0 1 6.5 17H20" }],
  ],
  refresh: [
    ["path", { d: "M20 7v5h-5M4 17v-5h5" }],
    ["path", { d: "M5.5 9A7 7 0 0 1 17 6l3 6M4 12l3 6a7 7 0 0 0 11.5-3" }],
  ],
};

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function makeIcon(name, className = "") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  if (className) svg.setAttribute("class", className);
  for (const [tag, attributes] of iconShapes[name] || []) {
    const shape = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attributes)) shape.setAttribute(key, value);
    svg.append(shape);
  }
  return svg;
}

function makeButton(className, text, iconName, onClick) {
  const button = makeElement("button", className);
  button.type = "button";
  if (iconName) button.append(makeIcon(iconName));
  button.append(document.createTextNode(text));
  button.addEventListener("click", onClick);
  return button;
}

function selectedLabels(options, selected) {
  return options
    .filter((option) => selected.has(option.id))
    .map((option) => option.label);
}

function normalizeSearchText(value) {
  return value
    .toLocaleLowerCase("id")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function editDistance(left, right) {
  const rows = Array.from({ length: left.length + 1 }, (_, index) => [index]);
  for (let column = 0; column <= right.length; column += 1) rows[0][column] = column;
  for (let row = 1; row <= left.length; row += 1) {
    for (let column = 1; column <= right.length; column += 1) {
      rows[row][column] = Math.min(
        rows[row - 1][column] + 1,
        rows[row][column - 1] + 1,
        rows[row - 1][column - 1] + (left[row - 1] === right[column - 1] ? 0 : 1),
      );
    }
  }
  return rows[left.length][right.length];
}

function symptomSearchText(symptom) {
  return normalizeSearchText(
    `${symptom.label} ${symptom.id} ${(symptomAliases[symptom.id] || []).join(" ")}`,
  );
}

function fuzzyIncludes(searchText, query) {
  if (!query) return true;
  if (searchText.includes(query)) return true;
  const queryWords = query.split(" ");
  const textWords = searchText.split(" ");
  return queryWords.every((queryWord) =>
    textWords.some((textWord) => {
      const maxDistance = queryWord.length <= 4 ? 1 : 2;
      return textWord.startsWith(queryWord) ||
        editDistance(queryWord, textWord) <= maxDistance;
    }),
  );
}

function persistDraft() {
  if (!state.questions || !draftHasChanges) return;
  const draft = {
    step: state.step,
    name: state.name,
    consent: state.consent,
    symptoms: [...state.symptoms],
    dangerSigns: [...state.dangerSigns],
    symptomOnsetDays: [...state.symptomOnsetDays.entries()],
    environment: state.environment,
    season: state.season,
    symptomSearch: state.symptomSearch,
  };
  localStorage.setItem(draftKey, JSON.stringify(draft));
}

function restoreDraft() {
  const rawDraft = localStorage.getItem(draftKey);
  if (!rawDraft) return;
  try {
    const draft = JSON.parse(rawDraft);
    state.step = Number.isInteger(draft.step) ? Math.min(Math.max(draft.step, 0), 4) : 0;
    state.name = typeof draft.name === "string" ? draft.name : "";
    state.consent = draft.consent === true;
    state.symptoms = new Set(Array.isArray(draft.symptoms) ? draft.symptoms : []);
    state.dangerSigns = new Set(Array.isArray(draft.dangerSigns) ? draft.dangerSigns : []);
    state.symptomOnsetDays = new Map(Array.isArray(draft.symptomOnsetDays) ? draft.symptomOnsetDays : []);
    state.environment = typeof draft.environment === "string" ? draft.environment : "";
    state.season = typeof draft.season === "string" ? draft.season : "";
    state.symptomSearch = typeof draft.symptomSearch === "string" ? draft.symptomSearch : "";
    draftHasChanges = true;
  } catch {
    localStorage.removeItem(draftKey);
  }
}

function clearDraft() {
  localStorage.removeItem(draftKey);
  draftHasChanges = false;
}

function markDraftChanged() {
  draftHasChanges = true;
  persistDraft();
}

function confirmRestart() {
  if (!draftHasChanges || window.confirm("Mulai pemeriksaan baru? Jawaban yang belum dikirim akan dihapus.")) {
    restartConsultation();
  }
}

function updateOntologyStatus(health) {
  ontologyStatus.classList.toggle("is-degraded", !health.ontology_loaded);
  ontologyStatus.replaceChildren(
    makeElement("span", "status-dot"),
    document.createTextNode(
      health.ontology_loaded ? "Basis pengetahuan aktif" : "Basis pengetahuan bermasalah",
    ),
  );
  ontologyStatus.firstElementChild.setAttribute("aria-hidden", "true");
}

function render() {
  app.replaceChildren();
  app.setAttribute("aria-busy", "false");

  const workspace = makeElement("section", "workspace");
  workspace.setAttribute("aria-label", "Formulir konsultasi informasi awal");
  workspace.append(renderStepper(), renderFormCard());
  app.append(workspace);
}

function renderStepper() {
  const aside = makeElement("aside", "stepper");
  aside.append(makeElement("p", "stepper-title", "Alur konsultasi"));
  const list = makeElement("nav", "stepper-list");
  list.setAttribute("aria-label", "Langkah konsultasi");

  steps.forEach((step, index) => {
    const button = makeElement(
      "button",
      [
        "stepper-item",
        index === state.step ? "is-active" : "",
        index < state.step ? "is-done" : "",
      ].filter(Boolean).join(" "),
    );
    button.type = "button";
    button.disabled = index > state.step;
    button.setAttribute("aria-label", `Langkah ${index + 1}: ${step.label}`);
    if (index === state.step) button.setAttribute("aria-current", "step");
    const icon = makeElement("span", "step-icon");
    icon.append(makeIcon(index < state.step ? "check" : step.icon));
    const copy = makeElement("span", "step-copy");
    copy.append(
      makeElement("small", "", `0${index + 1}`),
      makeElement("strong", "", step.label),
    );
    button.append(icon, copy);
    if (index === state.step) button.append(makeIcon("chevron", "step-chevron"));
    if (index < state.step) {
      button.addEventListener("click", () => {
        state.step = index;
        markDraftChanged();
        render();
      });
    }
    list.append(button);
  });

  const privacy = makeElement("div", "privacy-card");
  privacy.append(makeIcon("shield"));
  const privacyCopy = makeElement("div");
  privacyCopy.append(
    makeElement("strong", "", "Persetujuan & privasi"),
    makeElement("p", "", "Catatan kasus disimpan lokal setelah Anda menyetujui."),
  );
  privacy.append(privacyCopy);
  aside.append(list, privacy);
  return aside;
}

function renderFormCard() {
  const card = makeElement("div", "form-card");
  const breadcrumb = makeElement("ol", "form-breadcrumb");
  steps.forEach((step, index) => {
    const item = makeElement("li", index === state.step ? "is-current" : "");
    const label = makeElement("span", "", step.label);
    if (index < state.step) {
      label.setAttribute("aria-label", `${step.label}, selesai`);
    }
    if (index === state.step) label.setAttribute("aria-current", "step");
    item.append(label);
    breadcrumb.append(item);
  });
  card.append(breadcrumb);
  const progress = makeElement("div", "form-progress");
  const progressMeta = makeElement("div");
  progressMeta.append(
    makeElement("span", "", `Langkah ${state.step + 1} dari ${steps.length}`),
    makeElement("strong", "", `${Math.round(((state.step + 1) / steps.length) * 100)}% selesai`),
  );
  const track = makeElement("div", "progress-track");
  track.setAttribute("role", "progressbar");
  track.setAttribute("aria-label", "Kemajuan konsultasi");
  track.setAttribute("aria-valuemin", "0");
  track.setAttribute("aria-valuemax", "100");
  track.setAttribute("aria-valuenow", String(Math.round(((state.step + 1) / steps.length) * 100)));
  const fill = makeElement("div", "progress-fill");
  fill.style.width = `${((state.step + 1) / steps.length) * 100}%`;
  track.append(fill);
  progress.append(progressMeta, track);

  const section = makeElement("div", "form-section");
  if (state.step === 0) renderIdentityStep(section);
  if (state.step === 1) renderDangerStep(section);
  if (state.step === 2) renderSymptomsStep(section);
  if (state.step === 3) renderExposureStep(section);
  if (state.step === 4) renderReviewStep(section);

  card.append(progress, section, renderNavigation());
  return card;
}

function formIntro(container, index, title, description, danger = false) {
  const intro = makeElement("div", `form-intro${danger ? " is-danger" : ""}`);
  intro.append(makeElement("span", "form-number", index));
  const copy = makeElement("div");
  copy.append(makeElement("h2", "", title), makeElement("p", "", description));
  intro.append(copy);
  container.append(intro);
}

function renderIdentityStep(container) {
  formIntro(
    container,
    "01",
    "Mari mulai dengan identitas",
    "Nama atau nama panggilan membantu membedakan catatan kasus.",
  );

  const label = makeElement("label", "field-label", "Nama atau nama panggilan");
  label.htmlFor = "patient-name";
  const inputWrap = makeElement("div", "text-input");
  inputWrap.append(makeIcon("user"));
  const input = document.createElement("input");
  input.id = "patient-name";
  input.type = "text";
  input.maxLength = 100;
  input.autocomplete = "name";
  input.placeholder = "Contoh: Rani";
  input.value = state.name;
  input.setAttribute("aria-describedby", "identity-hint");
  input.addEventListener("input", () => {
    state.name = input.value;
    markDraftChanged();
    updateIdentityHint();
  });
  inputWrap.append(input);

  const hint = makeElement("p", "field-hint", "");
  hint.id = "identity-hint";
  const updateIdentityHint = () => {
    state.consent = state.privacyChecks.every(Boolean);
    hint.textContent = state.name.trim() && state.consent
      ? "Semua ketentuan kerahasiaan disetujui. Anda dapat melanjutkan."
      : "Isi nama dan centang seluruh kotak persetujuan kerahasiaan untuk melanjutkan.";
  };
  updateIdentityHint();

  const eulaGroup = makeElement("div", "eula-checklist");
  eulaGroup.append(makeElement("p", "field-label", "Persetujuan & Kerahasiaan Data (EULA)"));
  eulaItems.forEach((itemCopy, idx) => {
    const checked = Boolean(state.privacyChecks[idx]);
    const consentLabel = makeElement(
      "label",
      `choice consent-choice${checked ? " is-selected" : ""}`,
    );
    const consentInput = document.createElement("input");
    consentInput.type = "checkbox";
    consentInput.checked = checked;
    const check = makeElement("span", "fake-check");
    if (checked) check.append(makeIcon("check"));
    const copy = makeElement("span", "choice-copy");
    copy.append(
      makeElement("strong", "", itemCopy.title),
      makeElement("small", "", itemCopy.desc),
    );
    consentInput.addEventListener("change", () => {
      state.privacyChecks[idx] = consentInput.checked;
      consentLabel.classList.toggle("is-selected", consentInput.checked);
      check.replaceChildren();
      if (consentInput.checked) check.append(makeIcon("check"));
      updateIdentityHint();
      markDraftChanged();
    });
    consentLabel.append(consentInput, check, copy);
    eulaGroup.append(consentLabel);
  });
  container.append(label, inputWrap, hint, eulaGroup);
}

function makeCheckboxOption(option, selected, onChange, danger = false) {
  const label = makeElement(
    "label",
    `choice${selected ? " is-selected" : ""}${danger ? " is-danger" : ""}`,
  );
  const input = document.createElement("input");
  input.type = "checkbox";
  input.value = option.id;
  input.checked = selected;
  input.id = `${danger ? "danger" : "symptom"}-${option.id}`;
  const check = makeElement("span", "fake-check");
  if (selected) check.append(makeIcon("check"));
  const copy = makeElement("span", "choice-copy");
  copy.append(makeElement("strong", "", option.label));
  label.append(input, check, copy);
  input.addEventListener("change", () => {
    onChange(option.id, input.checked);
    label.classList.toggle("is-selected", input.checked);
    check.replaceChildren();
    if (input.checked) check.append(makeIcon("check"));
  });
  return label;
}

function renderDangerStep(container) {
  formIntro(
    container,
    "02",
    "Periksa tanda bahaya",
    "Pilih semua kondisi yang sedang dialami. Jika ada, jangan menunggu hasil aplikasi untuk mencari pertolongan.",
    true,
  );

  const toolbar = makeElement("div", "symptom-toolbar");
  const count = makeElement("span", "selection-count", `${state.dangerSigns.size} dipilih`);
  count.setAttribute("aria-live", "polite");
  toolbar.append(makeElement("span", "field-label", "Pilih semua yang sesuai"), count);

  const list = makeElement("div", "option-grid");

  for (const option of state.questions.danger_signs) {
    list.append(
      makeCheckboxOption(option, state.dangerSigns.has(option.id), (id, checked) => {
        if (checked) state.dangerSigns.add(id);
        else state.dangerSigns.delete(id);
        count.textContent = `${state.dangerSigns.size} dipilih`;
        markDraftChanged();
      }, true),
    );
  }

  container.append(toolbar, list);
  container.append(
    makeElement("p", "skip-note", "Tidak mengalami tanda bahaya? Anda dapat langsung melanjutkan."),
  );
}

function categoryForSymptom(symptom) {
  if (categoryBySymptom.has(symptom.id)) return categoryBySymptom.get(symptom.id);
  const text = `${symptom.id} ${symptom.label}`.toLowerCase();
  if (/diare|perut|tinja|kolangitis|cacing/.test(text)) return "Pencernaan";
  if (/kulit|ruam|gatal|borok|jaringan|benjolan|papiloma|bengkak/.test(text)) {
    return "Kulit & jaringan";
  }
  if (/mata|penglihatan|aero|hidro|saraf|nyeri|kejang|kelumpuhan/.test(text)) {
    return "Indera & saraf";
  }
  return "Demam & kondisi umum";
}

function renderSymptomGroups(container, query, count, clearButton) {
  container.replaceChildren();
  const normalizedQuery = normalizeSearchText(query);
  const filtered = state.questions.symptoms.filter((symptom) =>
    fuzzyIncludes(symptomSearchText(symptom), normalizedQuery),
  );
  const groups = new Map();
  for (const category of symptomCategories) groups.set(category.title, []);
  groups.set("Gejala lainnya", []);
  for (const symptom of filtered) {
    const category = categoryForSymptom(symptom);
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(symptom);
  }

  const visibleGroups = [...groups].filter(([, symptoms]) => symptoms.length);
  if (!visibleGroups.length) {
    container.append(
      makeElement("p", "empty-search", "Gejala tidak ditemukan. Coba kata kunci lain."),
    );
    return;
  }

  for (const [title, symptoms] of visibleGroups) {
    const group = makeElement("section", "symptom-group");
    group.append(makeElement("h3", "", title));
    const chips = makeElement("div", "chip-list");
    for (const symptom of symptoms) {
      const selected = state.symptoms.has(symptom.id);
      const chip = makeElement(
        "button",
        `symptom-chip${selected ? " is-selected" : ""}`,
      );
      chip.type = "button";
      chip.setAttribute("aria-pressed", String(selected));
      chip.append(
        makeElement("span", "chip-mark", selected ? "" : "+"),
        document.createTextNode(symptom.label),
      );
      const mark = chip.firstElementChild;
      if (selected) mark.append(makeIcon("check"));
      chip.addEventListener("click", () => {
        const nextSelected = !state.symptoms.has(symptom.id);
        if (nextSelected) state.symptoms.add(symptom.id);
        else {
          state.symptoms.delete(symptom.id);
          state.symptomOnsetDays.delete(symptom.id);
        }
        chip.classList.toggle("is-selected", nextSelected);
        chip.setAttribute("aria-pressed", String(nextSelected));
        mark.replaceChildren();
        if (nextSelected) mark.append(makeIcon("check"));
        else mark.textContent = "+";
        count.textContent = `${state.symptoms.size} gejala dipilih`;
        clearButton.hidden = state.symptoms.size === 0;
        markDraftChanged();
        renderOnsetFields();
      });
      chips.append(chip);
    }
    group.append(chips);
    container.append(group);
  }
}

function renderOnsetFields() {
  const onsetList = app.querySelector("#onset-list");
  if (!onsetList) return;
  onsetList.replaceChildren();
  for (const symptom of state.questions.symptoms) {
    if (!state.symptoms.has(symptom.id)) continue;
    const current = state.symptomDurationWeeks.get(symptom.id) || { min: "", max: "" };
    const field = makeElement("div", "onset-field onset-week-range");
    const label = makeElement("label", "", `${symptom.label} — jangka waktu (minggu)`);

    const rangeWrap = makeElement("div", "week-range-inputs");
    const minInput = document.createElement("input");
    minInput.type = "number";
    minInput.min = "0";
    minInput.step = "1";
    minInput.inputMode = "numeric";
    minInput.placeholder = "Min (minggu)";
    minInput.value = current.min;
    minInput.setAttribute("aria-label", `${symptom.label}, minimal minggu`);

    const sep = makeElement("span", "week-range-sep", "s.d.");

    const maxInput = document.createElement("input");
    maxInput.type = "number";
    maxInput.min = "0";
    maxInput.step = "1";
    maxInput.inputMode = "numeric";
    maxInput.placeholder = "Max (minggu)";
    maxInput.value = current.max;
    maxInput.setAttribute("aria-label", `${symptom.label}, maksimal minggu`);

    const syncRange = () => {
      const minVal = minInput.value.trim();
      const maxVal = maxInput.value.trim();
      if (!minVal && !maxVal) {
        state.symptomDurationWeeks.delete(symptom.id);
        state.symptomOnsetDays.delete(symptom.id);
      } else {
        const minNum = Number(minVal || maxVal || 0);
        const maxNum = Number(maxVal || minVal || 0);
        const lo = Math.min(minNum, maxNum);
        const hi = Math.max(minNum, maxNum);
        state.symptomDurationWeeks.set(symptom.id, { min: minVal, max: maxVal });
        state.symptomOnsetDays.set(symptom.id, String(Math.max(1, Math.round(((lo + hi) / 2) * 7))));
      }
      markDraftChanged();
    };
    minInput.addEventListener("input", syncRange);
    maxInput.addEventListener("input", syncRange);

    rangeWrap.append(minInput, sep, maxInput);
    field.append(label, rangeWrap);
    onsetList.append(field);
  }
}

function renderSymptomsStep(container) {
  formIntro(
    container,
    "03",
    "Gejala apa yang dirasakan?",
    "Cari lalu pilih satu atau beberapa gejala. Pilihan dikelompokkan agar lebih mudah ditemukan.",
  );

  const toolbar = makeElement("div", "symptom-toolbar");
  const search = makeElement("div", "search-field");
  search.append(makeIcon("search"));
  const input = document.createElement("input");
  input.type = "search";
  input.id = "symptom-search";
  input.placeholder = "Cari gejala, misalnya mata kuning...";
  input.value = state.symptomSearch;
  input.setAttribute("aria-label", "Cari gejala");
  const count = makeElement("span", "selection-count", `${state.symptoms.size} gejala dipilih`);
  count.setAttribute("aria-live", "polite");
  search.append(input);
  const toolbarActions = makeElement("div", "toolbar-actions");
  const clearButton = makeElement("button", "clear-selection", "Hapus pilihan");
  clearButton.type = "button";
  clearButton.hidden = state.symptoms.size === 0;
  clearButton.addEventListener("click", () => {
    state.symptoms.clear();
    state.symptomOnsetDays.clear();
    markDraftChanged();
    count.textContent = "0 gejala dipilih";
    clearButton.hidden = true;
    renderSymptomGroups(groups, input.value, count, clearButton);
    renderOnsetFields();
  });
  toolbarActions.append(count, clearButton);
  toolbar.append(search, toolbarActions);

  const frequent = makeElement("section", "frequent-symptoms");
  frequent.append(makeElement("strong", "", "Gejala yang sering dicari"));
  const frequentList = makeElement("div", "frequent-list");
  for (const id of frequentSymptomIds) {
    const symptom = state.questions.symptoms.find((item) => item.id === id);
    if (!symptom) continue;
    const button = makeElement("button", "", symptom.label);
    button.type = "button";
    button.addEventListener("click", () => {
      state.symptoms.add(id);
      markDraftChanged();
      renderSymptomGroups(groups, input.value, count, clearButton);
      renderOnsetFields();
      count.textContent = `${state.symptoms.size} gejala dipilih`;
      clearButton.hidden = false;
    });
    frequentList.append(button);
  }
  frequent.append(frequentList);

  const groups = makeElement("div", "symptom-groups");
  renderSymptomGroups(groups, input.value, count, clearButton);
  input.addEventListener("input", () => {
    state.symptomSearch = input.value;
    markDraftChanged();
    renderSymptomGroups(groups, input.value, count, clearButton);
  });
  container.append(
    toolbar,
    frequent,
    groups,
    makeElement(
      "p",
      "skip-note",
      "Tidak menemukan gejala yang sesuai? Anda dapat melanjutkan tanpa memilih gejala.",
    ),
  );

  if (state.questions.onset_timing_available) {
    const panel = makeElement("div", "timing-panel");
    const title = makeElement("p", "timing-heading", "Berapa lama gejala dirasakan (dalam minggu)?");
    title.prepend(makeIcon("clock"));
    panel.append(
      title,
      makeElement(
        "p",
        "timing-explainer",
        "Opsional. Isi rentang minggu minimal dan maksimal keluhan dirasakan (isi 0 jika masih di bawah 1 minggu).",
      ),
    );
    if (state.symptoms.size === 0) {
      panel.append(makeElement("p", "field-hint", "Pilih gejala untuk menambahkan waktu mulai."));
    }
    const onsetList = makeElement("div", "onset-list");
    onsetList.id = "onset-list";
    panel.append(onsetList);
    container.append(panel);
    renderOnsetFields();
  } else {
    container.append(
      makeElement(
        "p",
        "form-hint-box",
        "Anda dapat melanjutkan tanpa memilih gejala. Hasil akan menjelaskan jika basis pengetahuan belum menemukan keterkaitan.",
      ),
    );
  }
}

function makeSelectField(labelText, options, selectedId, update) {
  const wrapper = makeElement("div", "select-field");
  const label = makeElement("label", "", labelText);
  const select = document.createElement("select");
  const placeholder = makeElement("option", "", "Tidak dipilih (opsional)");
  placeholder.value = "";
  select.append(placeholder);
  for (const option of options) {
    const choice = makeElement("option", "", option.label);
    choice.value = option.id;
    select.append(choice);
  }
  select.value = selectedId;
  select.addEventListener("change", () => update(select.value));
  wrapper.append(label, select);
  label.append(select);
  return wrapper;
}

function renderExposureStep(container) {
  formIntro(
    container,
    "04",
    "Kondisi lingkungan",
    "Bagian ini opsional. Informasi paparan dan musim hanya membantu mengurutkan kecocokan aturan.",
  );
  const grid = makeElement("div", "environment-grid");
  grid.append(
    makeSelectField(
      "Lingkungan dominan",
      state.questions.environments,
      state.environment,
      (value) => {
        state.environment = value;
        markDraftChanged();
      },
    ),
    makeSelectField(
      "Musim saat gejala muncul",
      state.questions.seasons,
      state.season,
      (value) => {
        state.season = value;
        markDraftChanged();
      },
    ),
    makeSelectField(
      "Riwayat bepergian (beberapa minggu terakhir)",
      travelHistoryOptions,
      state.travelHistory,
      (value) => {
        state.travelHistory = value;
        markDraftChanged();
      },
    ),
  );
  const explainer = makeElement("div", "context-explainer");
  explainer.append(makeElement("span", "", "↗"));
  const copy = makeElement("div");
  copy.append(
    makeElement("strong", "", "Mengapa ditanyakan?"),
    makeElement(
      "p",
      "",
      "Sebagian penyakit memiliki keterkaitan dengan lingkungan, musim, atau riwayat perjalanan ke area berisiko.",
    ),
  );
  explainer.append(copy);
  const skip = makeButton("button secondary skip-context", "Lewati bagian ini", "right", () => {
    state.environment = "";
    state.season = "";
    state.travelHistory = "";
    markDraftChanged();
    state.step += 1;
    render();
  });
  container.append(grid, explainer, skip);
}

function reviewItem(iconName, title, value, detail, step, warning = false) {
  const article = makeElement(
    "article",
    `review-item${warning ? " is-warning" : ""}`,
  );
  const icon = makeElement("span", "review-icon");
  icon.append(makeIcon(iconName));
  const copy = makeElement("div", "review-copy");
  copy.append(makeElement("small", "", title), makeElement("strong", "", value));
  if (detail) copy.append(makeElement("p", "", detail));
  const edit = makeElement("button", "review-edit", "Ubah");
  edit.type = "button";
  edit.setAttribute("aria-label", `Ubah ${title.toLowerCase()}`);
  edit.addEventListener("click", () => {
    state.step = step;
    markDraftChanged();
    render();
  });
  article.append(icon, copy, edit);
  return article;
}

function renderReviewStep(container) {
  formIntro(
    container,
    "05",
    "Periksa jawaban Anda",
    "Tinjau ringkasan ini sebelum sistem menelusuri basis pengetahuan.",
  );
  container.append(
    makeElement(
      "p",
      "review-guidance",
      "Anda masih dapat mengubah semua jawaban. Periksa tanda bahaya dan gejala sebelum melanjutkan.",
    ),
  );

  const list = makeElement("div", "review-list");
  const dangerLabels = selectedLabels(state.questions.danger_signs, state.dangerSigns);
  const symptomLabels = state.questions.symptoms
    .filter((symptom) => state.symptoms.has(symptom.id))
    .map((symptom) => {
      const weekRange = state.symptomDurationWeeks.get(symptom.id);
      if (weekRange && (weekRange.min || weekRange.max)) {
        const lo = weekRange.min || weekRange.max;
        const hi = weekRange.max || weekRange.min;
        return `${symptom.label} (${lo}–${hi} minggu)`;
      }
      const onsetDay = state.symptomOnsetDays.get(symptom.id);
      return onsetDay ? `${symptom.label} (hari ke-${onsetDay})` : symptom.label;
    });
  const environmentLabel = state.questions.environments.find(
    (item) => item.id === state.environment,
  )?.label;
  const seasonLabel = state.questions.seasons.find((item) => item.id === state.season)?.label;
  const travelLabel = travelHistoryOptions.find((item) => item.id === state.travelHistory)?.label;
  const exposure = [environmentLabel, seasonLabel, travelLabel].filter(Boolean).join(" · ");

  list.append(
    reviewItem("user", "Nama pengguna", state.name.trim() || "Belum diisi", "", 0),
    reviewItem(
      "alert",
      "Tanda bahaya",
      dangerLabels.length ? `${dangerLabels.length} kondisi dipilih` : "Tidak ada yang dipilih",
      dangerLabels.join(", "),
      1,
      dangerLabels.length > 0,
    ),
    reviewItem(
      "thermometer",
      "Gejala & waktu mulai",
      symptomLabels.length ? `${symptomLabels.length} gejala dipilih` : "Belum ada gejala dipilih",
      symptomLabels.join(", "),
      2,
    ),
    reviewItem(
      "pin",
      "Lingkungan & musim",
      exposure || "Belum dipilih",
      "",
      3,
    ),
  );

  const method = makeElement("div", "method-note");
  method.append(makeElement("span", "", "✳"));
  method.append(
    makeElement(
      "span",
      "",
      "Hasil diurutkan berdasarkan jumlah gejala yang terkait; lingkungan dan musim hanya membantu saat jumlahnya sama. Ini bukan probabilitas diagnosis.",
    ),
  );
  container.append(list, method);
}

function renderNavigation() {
  const nav = makeElement("div", "form-actions");
  const back = makeButton("button secondary", state.step === 0 ? "Kembali" : "Kembali untuk mengubah", "left", () => {
    state.step = Math.max(0, state.step - 1);
    markDraftChanged();
    render();
  });
  back.disabled = state.step === 0 || state.submitting;
  nav.append(back);

  if (state.step < steps.length - 1) {
    const next = makeButton("button primary", "Lanjut", "right", () => {
      if (state.step === 0 && !canContinueIdentity()) {
        showFormError("Isi nama dan setujui penyimpanan untuk melanjutkan.");
        return;
      }
      state.step += 1;
      markDraftChanged();
      render();
    });
    next.disabled = state.submitting;
    nav.append(next);
  } else {
    const submit = makeButton(
      "button primary analyze",
      state.submitting ? "Menyimpan..." : "Telusuri basis pengetahuan",
      state.submitting ? null : "right",
      submitConsultation,
    );
    submit.disabled = state.submitting || !canContinueIdentity();
    nav.append(submit);
  }
  const reset = makeButton("button text-action", "Mulai dari awal", "refresh", confirmRestart);
  nav.append(reset);
  return nav;
}

function canContinueIdentity() {
  return Boolean(state.name.trim() && state.consent);
}

function showFormError(message) {
  const existing = app.querySelector(".form-error");
  if (existing) existing.remove();
  const error = makeElement("p", "danger-alert form-error", message);
  error.setAttribute("role", "alert");
  const nav = app.querySelector(".form-actions");
  if (nav) nav.before(error);
}

async function submitConsultation() {
  if (state.submitting) return;
  state.submitting = true;
  render();
  try {
    const response = await fetch("/api/consultations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: state.name.trim(),
        consent: state.consent,
        symptoms: [...state.symptoms],
        danger_signs: [...state.dangerSigns],
        symptom_onset_days: Object.fromEntries(
          [...state.symptomOnsetDays.entries()].map(([id, value]) => [id, Number(value)]),
        ),
        symptom_duration_weeks: Object.fromEntries(
          [...state.symptomDurationWeeks.entries()].map(([id, range]) => {
            const minW = Number(range.min || range.max || 0);
            const maxW = Number(range.max || range.min || 0);
            return [id, { min_weeks: Math.min(minW, maxW), max_weeks: Math.max(minW, maxW) }];
          }),
        ),
        environment: state.environment || null,
        season: state.season || null,
        travel_history: state.travelHistory || null,
      }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Permintaan tidak dapat diproses.");
    state.submitting = false;
    clearDraft();
    renderResults(data);
  } catch (error) {
    state.submitting = false;
    render();
    showFormError(
      error instanceof Error ? error.message : "Terjadi kesalahan saat menghubungi layanan.",
    );
  }
}

function renderResultSection(card, title, values, wide = false) {
  if (!Array.isArray(values) || values.length === 0) return;
  const section = makeElement("div", `result-section${wide ? " is-wide" : ""}`);
  section.append(makeElement("strong", "", title));
  const content = values
    .map((value) => typeof value === "string" ? value : value.label)
    .filter(Boolean)
    .join(", ");
  if (content) section.append(makeElement("p", "", content));
  card.append(section);
}

function renderMatchedSymptoms(card, symptoms) {
  if (!symptoms.length) return;
  const section = makeElement("div", "match-evidence");
  section.append(makeElement("strong", "", "Gejala yang cocok"));
  const chips = makeElement("div", "clues");
  for (const symptom of symptoms) {
    const details = [];
    if (symptom.onset_day != null) details.push(`basis pengetahuan: hari ke-${symptom.onset_day}`);
    if (symptom.reported_onset_day != null) {
      details.push(`jawaban Anda: hari ke-${symptom.reported_onset_day}`);
    }
    chips.append(makeElement(
      "span",
      "",
      details.length ? `${symptom.label} (${details.join("; ")})` : symptom.label,
    ));
  }
  section.append(chips);
  card.append(section);
}

function renderDiseaseMatch(result, index) {
  const card = makeElement(
    `article`,
    `match-card${index === 0 ? " is-top" : ""}`,
  );
  const rank = makeElement("span", "match-rank", String(index + 1).padStart(2, "0"));
  const body = makeElement("div", "match-body");
  const labelText = result.pellet_inferred
    ? "Kesesuaian gejala dan waktu terkuat"
    : index === 0
      ? "Kemungkinan keterkaitan teratas"
      : "Kandidat tambahan";
  body.append(
    makeElement(
      "span",
      "match-label",
      labelText,
    ),
    makeElement("h3", "", result.label),
    makeElement(
      "p",
      "",
      `Basis pengetahuan mencatat ${result.matched_symptom_count} gejala terpilih yang terkait dengan informasi ini.`,
    ),
  );
  renderMatchedSymptoms(body, result.matched_symptoms);

  const score = makeElement("div", "match-score");
  score.append(
    makeElement("strong", "", String(result.matched_symptom_count)),
    makeElement("small", "", "gejala cocok"),
  );
  card.append(rank, body, score);

  const details = makeElement("div", "match-details");
  renderResultSection(details, "Lingkungan terkait", result.environments);
  renderResultSection(details, "Musim terkait", result.seasons);
  renderResultSection(details, "Tanda bahaya terkait", result.danger_signs);
  renderResultSection(details, "Penanganan yang tercatat", result.self_care);
  renderResultSection(details, "Rujukan medis", result.medical_referrals);
  renderResultSection(details, "Tindakan yang dihindari", result.avoid);
  renderResultSection(details, "Sumber dalam ontologi", result.references, true);
  if (details.childElementCount) body.append(details);
  return card;
}

function renderResults(data) {
  app.replaceChildren();
  app.setAttribute("aria-busy", "false");
  const results = makeElement("section", "results");
  results.setAttribute("aria-labelledby", "results-title");
  results.setAttribute("aria-live", "polite");

  const heading = makeElement("div", "result-heading");
  const headingCopy = makeElement("div");
  const eyebrow = makeElement("p", "overline", "Kemungkinan keterkaitan · Bukan diagnosis");
  eyebrow.prepend(makeElement("span"));
  const title = makeElement("h2", "", `Kemungkinan keterkaitan untuk ${state.name.trim()}`);
  title.id = "results-title";
  title.tabIndex = -1;
  headingCopy.append(
    eyebrow,
    title,
    makeElement("p", "result-subtitle", data.message),
  );
  const editButton = makeButton("button secondary", "Periksa jawaban", "left", () => {
    state.step = steps.length - 1;
    markDraftChanged();
    render();
  });
  heading.append(headingCopy, editButton);

  const layout = makeElement("div", "result-layout");
  const matches = makeElement("div", "matches");
  const sectionHeading = makeElement("div", "section-heading");
  sectionHeading.append(
    makeElement("span", "", "Urutan kemungkinan keterkaitan"),
    makeElement("small", "", "Bukan probabilitas atau kepastian"),
  );
  matches.append(sectionHeading);

  const safetyExplanation = makeElement(
    "p",
    "result-safety-note",
    "Hasil ini hanya menunjukkan keterkaitan pada basis pengetahuan. Pemeriksaan fisik dan pemeriksaan laboratorium diperlukan untuk memastikan kondisi. Jangan memakai hasil ini sebagai diagnosis.",
  );
  matches.append(safetyExplanation);

  if (data.emergency) {
    const emergency = makeElement("div", "result-emergency");
    emergency.setAttribute("role", "alert");
    emergency.append(makeElement("span", "", "!"));
    const copy = makeElement("div");
    copy.append(
      makeElement("strong", "", "Tanda bahaya dipilih"),
      makeElement(
        "p",
        "",
        "Jangan menunda pertolongan untuk meninjau daftar kecocokan. Segera hubungi tenaga kesehatan atau fasilitas kesehatan terdekat.",
      ),
    );
    emergency.append(copy);
    emergency.append(
      makeElement("span", "danger-count", `${data.selected_danger_signs.length} tanda`),
    );
    matches.append(emergency);
  }

  const method = makeElement("p", "method-note");
  method.append(makeElement("span", "", "✳"));
  const riskInfo = Array.isArray(data.risk_status) && data.risk_status.length
    ? ` Status risiko lingkungan: ${data.risk_status.join(", ")}.`
    : "";
  method.append(makeElement("span", "", `${data.matching_method}${riskInfo}`));
  matches.append(method);

  if (!data.results.length) {
    matches.append(
      makeElement(
        "p",
        "empty-results",
        data.emergency
          ? "Tidak ada kecocokan gejala untuk ditampilkan. Prioritaskan pertolongan medis."
          : "Belum ada kecocokan yang dapat ditampilkan. Jika kondisi berlanjut atau Anda khawatir, konsultasikan dengan tenaga kesehatan.",
      ),
    );
  } else {
    data.results.forEach((result, index) => {
      matches.append(renderDiseaseMatch(result, index));
    });
  }

  const aside = makeElement("aside", "result-aside");
  const nextStep = makeElement("section", "next-step-card");
  nextStep.append(makeElement("span", "next-step-icon", "＋"));
  nextStep.append(
    makeElement("h3", "", "Langkah berikutnya"),
    makeElement(
      "p",
      "",
      "Gunakan hasil ini sebagai informasi awal dan konsultasikan kondisi Anda dengan tenaga kesehatan. Jangan mengandalkan kecocokan aplikasi sebagai diagnosis.",
    ),
  );

  const stats = makeElement("div", "knowledge-card");
  const matchStat = makeElement("div");
  matchStat.append(
    makeElement("strong", "", String(data.results.length)),
    makeElement("small", "", "kecocokan ditampilkan"),
  );
  const symptomStat = makeElement("div");
  symptomStat.append(
    makeElement("strong", "", String(state.symptoms.size)),
    makeElement("small", "", "gejala dipilih"),
  );
  stats.append(matchStat, symptomStat);
  const caseId = makeElement("p", "case-id", `Catatan tersimpan · ${data.case_id}`);
  const restart = makeButton(
    "restart-button",
    "Mulai pemeriksaan baru",
    "refresh",
    restartConsultation,
  );
  aside.append(nextStep, stats, caseId, restart);

  layout.append(matches, aside);
  results.append(heading);
  if (data.emergency) {
    const alert = matches.querySelector(".result-emergency");
    if (alert) {
      alert.remove();
      results.append(alert);
    }
  }
  results.append(layout);
  app.append(results);
  results.querySelector(".result-heading h2").focus?.();
}

function restartConsultation() {
  state.step = 0;
  state.name = "";
  state.consent = false;
  state.privacyChecks = [false, false, false];
  state.symptoms.clear();
  state.dangerSigns.clear();
  state.symptomOnsetDays.clear();
  state.symptomDurationWeeks.clear();
  state.environment = "";
  state.season = "";
  state.travelHistory = "";
  state.symptomOnsetDays.clear();
  state.environment = "";
  state.season = "";
  state.symptomSearch = "";
  clearDraft();
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function initialize() {
  try {
    const response = await fetch("/api/questions");
    if (!response.ok) throw new Error("Pertanyaan dari basis pengetahuan tidak dapat dimuat.");
    state.questions = await response.json();
    restoreDraft();

    try {
      const healthResponse = await fetch("/api/health");
      if (healthResponse.ok) updateOntologyStatus(await healthResponse.json());
    } catch {
      ontologyStatus.classList.add("is-degraded");
      ontologyStatus.lastChild.textContent = "Status basis pengetahuan tidak diketahui";
    }
    render();
  } catch (error) {
    app.replaceChildren();
    app.setAttribute("aria-busy", "false");
    const message = makeElement(
      "p",
      "error-card",
      error instanceof Error ? error.message : "Terjadi kesalahan saat memuat aplikasi.",
    );
    message.setAttribute("role", "alert");
    app.append(message);
  }
}

window.addEventListener("beforeunload", (event) => {
  if (!draftHasChanges) return;
  event.preventDefault();
  event.returnValue = "";
});

initialize();
