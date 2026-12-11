const consultationView = document.querySelector("#consultation-view");
const knowledgeView = document.querySelector("#knowledge-view");
const viewTabs = [...document.querySelectorAll(".view-tab")];
const modeTabs = [...document.querySelectorAll(".knowledge-mode")];
const knowledgeTree = document.querySelector("#knowledge-tree");
const knowledgeDictionary = document.querySelector("#knowledge-dictionary");
const knowledgeDetail = document.querySelector("#knowledge-detail");
const knowledgeSymptomPanel = document.querySelector("#knowledge-symptom-panel");
const knowledgeSearch = document.querySelector("#knowledge-search");
const knowledgeCategory = document.querySelector("#knowledge-category");
const knowledgeSort = document.querySelector("#knowledge-sort");
const frequentKnowledgeList = document.querySelector("#frequent-knowledge-list");

const knowledgeState = {
  data: null,
  mode: "tree",
  query: "",
  category: "",
  sort: "alphabetical",
  selectedDiseaseId: null,
  selectedSymptomId: null,
};

function knowledgeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function makeCloseButton(label, onClick) {
  const button = knowledgeElement("button", "detail-close-button", "×");
  button.type = "button";
  button.setAttribute("aria-label", label);
  button.addEventListener("click", onClick);
  return button;
}

function clearDiseaseSelection() {
  knowledgeState.selectedDiseaseId = null;
  knowledgeState.selectedSymptomId = null;
  knowledgeDetail.replaceChildren(
    knowledgeElement("p", "knowledge-empty", "Pilih penyakit atau gejala untuk membaca penjelasannya."),
  );
  knowledgeSymptomPanel.hidden = true;
  knowledgeSymptomPanel.replaceChildren(
    knowledgeElement("p", "knowledge-empty", "Pilih gejala pada kartu penyakit untuk membaca penjelasannya."),
  );
  document.querySelectorAll("[data-disease-id]").forEach((item) => {
    item.classList.remove("is-selected");
    item.setAttribute("aria-current", "false");
  });
  document.querySelectorAll("[data-symptom-id]").forEach((item) => {
    item.classList.remove("is-active");
    item.setAttribute("aria-pressed", "false");
  });
}

function clearSymptomSelection() {
  knowledgeState.selectedSymptomId = null;
  knowledgeSymptomPanel.hidden = true;
  knowledgeSymptomPanel.replaceChildren(
    knowledgeElement("p", "knowledge-empty", "Pilih gejala pada kartu penyakit untuk membaca penjelasannya."),
  );
  document.querySelectorAll(".symptom-detail-button").forEach((item) => {
    item.classList.remove("is-active");
    item.setAttribute("aria-pressed", "false");
  });
}

function setView(view) {
  const showKnowledge = view === "knowledge";
  consultationView.hidden = showKnowledge;
  knowledgeView.hidden = !showKnowledge;
  viewTabs.forEach((tab) => {
    const active = tab.dataset.view === view;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  if (showKnowledge) loadKnowledge();
}

function setKnowledgeMode(mode) {
  knowledgeState.mode = mode;
  modeTabs.forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  knowledgeTree.hidden = mode !== "tree";
  knowledgeDictionary.hidden = mode !== "dictionary";
  renderKnowledge();
}

async function loadKnowledge() {
  if (knowledgeState.data) return;
  try {
    const response = await fetch("/api/knowledge/tree");
    if (!response.ok) throw new Error("Peta pengetahuan tidak dapat dimuat.");
    knowledgeState.data = await response.json();
    populateCategories();
    renderFrequentKnowledge();
    renderKnowledge();
    if (knowledgeState.data.diseases.length) {
      renderDiseaseDetail(knowledgeState.data.diseases[0]);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Peta pengetahuan tidak dapat dimuat.";
    knowledgeTree.replaceChildren(knowledgeElement("p", "knowledge-error", message));
    knowledgeDictionary.replaceChildren(knowledgeElement("p", "knowledge-error", message));
  }
}

function populateCategories() {
  const categories = [...new Set(knowledgeState.data.diseases.map((item) => item.category))]
    .sort((a, b) => a.localeCompare(b, "id"));
  for (const category of categories) {
    knowledgeCategory.append(knowledgeElement("option", "", category));
  }
}

function filteredDiseases() {
  const query = normalizeSearchText(knowledgeState.query);
  const filtered = knowledgeState.data.diseases.filter((disease) => {
    const categoryMatches = !knowledgeState.category || disease.category === knowledgeState.category;
    if (!categoryMatches) return false;
    if (!query) return true;
    const searchable = normalizeSearchText([
      disease.label,
      disease.ontology_label,
      disease.category,
      disease.cause,
      ...disease.aliases,
      ...disease.symptoms.map((symptom) => symptom.label),
    ].join(" "));
    return fuzzyIncludes(searchable, query);
  });
  return filtered.sort((left, right) => {
    if (knowledgeState.sort === "category") {
      return left.category.localeCompare(right.category, "id")
        || left.label.localeCompare(right.label, "id");
    }
    return left.label.localeCompare(right.label, "id");
  });
}

function renderFrequentKnowledge() {
  const symptomCounts = new Map();
  for (const disease of knowledgeState.data.diseases) {
    for (const symptom of disease.symptoms) {
      const current = symptomCounts.get(symptom.id) || { ...symptom, count: 0 };
      current.count += 1;
      symptomCounts.set(symptom.id, current);
    }
  }
  const frequent = [...symptomCounts.values()]
    .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label, "id"))
    .slice(0, 6);
  frequentKnowledgeList.replaceChildren();
  for (const symptom of frequent) {
    const button = knowledgeElement("button", "", `${symptom.label} · ${symptom.count} penyakit`);
    button.type = "button";
    button.addEventListener("click", () => {
      knowledgeSearch.value = symptom.label;
      knowledgeState.query = symptom.label;
      setKnowledgeMode("tree");
      renderKnowledge();
      knowledgeDetail.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    frequentKnowledgeList.append(button);
  }
}

function renderKnowledge() {
  if (!knowledgeState.data) return;
  renderTree();
  renderDictionary();
}

function renderTree() {
  const diseases = filteredDiseases();
  knowledgeTree.replaceChildren();
  const symptoms = new Map();
  for (const disease of diseases) {
    for (const symptom of disease.symptoms) {
      if (!symptoms.has(symptom.id)) {
        symptoms.set(symptom.id, {
          ...symptom,
          diseases: [],
        });
      }
      symptoms.get(symptom.id).diseases.push(disease);
    }
  }
  const symptomItems = [...symptoms.values()].sort((a, b) =>
    a.label.localeCompare(b.label, "id"),
  );

  if (!symptomItems.length) {
    knowledgeTree.append(knowledgeElement("p", "knowledge-empty", "Tidak ada penyakit atau gejala yang cocok."));
    return;
  }

  const list = knowledgeElement("div", "knowledge-tree-list");
  for (const symptom of symptomItems) {
    const node = knowledgeElement("article", "tree-symptom-node");
    const row = knowledgeElement("div", "tree-symptom-row");
    const toggle = knowledgeElement("button", "tree-toggle", "›");
    toggle.type = "button";
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", `Tampilkan penyakit terkait ${symptom.label}`);

    const symptomButton = knowledgeElement("button", "tree-symptom-main");
    symptomButton.type = "button";
    symptomButton.append(
      knowledgeElement("span", "tree-symptom-name", symptom.label),
      knowledgeElement("small", "", `${symptom.diseases.length} penyakit terkait`),
    );
    symptomButton.addEventListener("click", () => renderSymptomDetail(symptom.id));

    const diseasesList = knowledgeElement("div", "tree-disease-branches");
    diseasesList.hidden = true;
    diseasesList.id = `disease-branches-${symptom.id}`;
    toggle.setAttribute("aria-controls", diseasesList.id);
    for (const disease of symptom.diseases) {
      const diseaseButton = knowledgeElement("button", "tree-disease-button");
      diseaseButton.type = "button";
      diseaseButton.dataset.diseaseId = disease.id;
      diseaseButton.classList.add(`category-${categorySlug(disease.category)}`);
      diseaseButton.append(
        knowledgeElement("span", "", disease.label),
        knowledgeElement("small", "", disease.category),
      );
      diseaseButton.addEventListener("click", () => renderDiseaseDetail(disease));
      diseasesList.append(diseaseButton);
    }

    toggle.addEventListener("click", () => {
      const expanded = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!expanded));
      toggle.textContent = expanded ? "›" : "⌄";
      diseasesList.hidden = expanded;
    });

    row.append(toggle, symptomButton);
    node.append(row, diseasesList);
    list.append(node);
  }
  knowledgeTree.append(list);
}

function renderDictionary() {
  const diseases = filteredDiseases();
  knowledgeDictionary.replaceChildren();
  if (!diseases.length) {
    knowledgeDictionary.append(knowledgeElement("p", "knowledge-empty", "Tidak ada penyakit yang cocok."));
    return;
  }

  const list = knowledgeElement("div", "dictionary-list");
  for (const disease of diseases) {
    const card = knowledgeElement("button", "dictionary-card");
    card.type = "button";
    card.dataset.diseaseId = disease.id;
    card.classList.add(`category-${categorySlug(disease.category)}`);
    card.append(
      knowledgeElement("span", "dictionary-category", disease.category),
      knowledgeElement("strong", "", disease.label),
      knowledgeElement("small", "", disease.aliases.join(" · ")),
      knowledgeElement("p", "", disease.summary),
      knowledgeElement("span", "dictionary-status", disease.validation_status),
      knowledgeElement("span", "dictionary-source", `Sumber: ${disease.source}`),
    );
    card.addEventListener("click", () => renderDiseaseDetail(disease));
    list.append(card);
  }
  knowledgeDictionary.append(list);
}

function appendDetailSection(container, title, items) {
  if (!items.length) return;
  const section = knowledgeElement("section", "detail-section");
  section.append(knowledgeElement("h3", "", title));
  const list = knowledgeElement("ul", "detail-list");
  for (const item of items) {
    list.append(knowledgeElement("li", "", item));
  }
  section.append(list);
  container.append(section);
}

function appendInteractiveSymptomSection(container, symptoms) {
  if (!symptoms.length) return;
  const section = knowledgeElement("section", "detail-section symptom-detail-section");
  section.append(knowledgeElement("h3", "", "Gejala terkait"));
  const list = knowledgeElement("div", "symptom-detail-list");
  for (const symptom of symptoms) {
    const button = knowledgeElement("button", "symptom-detail-button");
    button.type = "button";
    button.dataset.symptomId = symptom.id;
    button.setAttribute("aria-pressed", "false");
    button.append(
      knowledgeElement("span", "", symptom.label),
      knowledgeElement("span", "symptom-detail-arrow", "→"),
    );
    button.addEventListener("click", () => {
      list.querySelectorAll(".symptom-detail-button").forEach((item) => {
        item.classList.toggle("is-active", item === button);
        item.setAttribute("aria-pressed", String(item === button));
      });
      renderSymptomDetail(symptom.id, knowledgeSymptomPanel);
    });
    list.append(button);
  }
  section.append(list);
  container.append(section);
}

function renderDiseaseDetail(disease) {
  knowledgeState.selectedDiseaseId = disease.id;
  knowledgeState.selectedSymptomId = null;
  knowledgeDetail.replaceChildren();
  knowledgeSymptomPanel.hidden = true;
  knowledgeSymptomPanel.replaceChildren(
    knowledgeElement("p", "knowledge-empty", "Pilih gejala pada kartu penyakit untuk membaca penjelasannya."),
  );
  const header = knowledgeElement("header", "detail-header");
  header.append(makeCloseButton("Tutup detail penyakit", clearDiseaseSelection));
  header.append(
    knowledgeElement("span", "detail-type", "Penyakit"),
    knowledgeElement("h2", "", disease.label),
    knowledgeElement("p", "detail-ontology-name", `Nama ontologi: ${disease.ontology_label}`),
  );
  knowledgeDetail.append(header);

  document.querySelectorAll("[data-disease-id]").forEach((item) => {
    const selected = item.dataset.diseaseId === disease.id;
    item.classList.toggle("is-selected", selected);
    item.setAttribute("aria-current", String(selected));
  });

  const meta = knowledgeElement("div", "detail-meta");
  meta.append(
    knowledgeElement("span", `category-label category-${categorySlug(disease.category)}`, disease.category),
    knowledgeElement("span", "validation-badge", disease.validation_status),
  );
  knowledgeDetail.append(meta);
  knowledgeDetail.append(knowledgeElement("p", "detail-summary", disease.summary));

  appendDetailSection(
    knowledgeDetail,
    "Nama lain",
    disease.aliases.filter((alias) => alias !== disease.label),
  );
  appendDetailSection(knowledgeDetail, "Penyebab", [disease.cause]);
  appendInteractiveSymptomSection(knowledgeDetail, disease.symptoms);
  appendDetailSection(
    knowledgeDetail,
    "Tanda bahaya",
    disease.danger_signs.map((sign) => sign.label),
  );
  if (disease.validation_note) {
    knowledgeDetail.append(
      knowledgeElement("aside", "detail-note", `Catatan validasi: ${disease.validation_note}`),
    );
  }
  knowledgeDetail.append(
    knowledgeElement(
      "aside",
      "detail-note source-note",
      `Sumber: WHO/Kemenkes/Excel validasi — ${disease.source}. Status "${disease.validation_status}" berasal dari reviewer proyek pada lembar validasi klinis; tanggal validasi belum tercatat dalam workbook dan status ini belum menggantikan penilaian tenaga kesehatan.`,
    ),
  );
  appendDetailSection(knowledgeDetail, "Referensi ontologi", disease.references);
  knowledgeDetail.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function renderSymptomDetail(symptomId, target = knowledgeDetail) {
  knowledgeState.selectedSymptomId = symptomId;
  target.hidden = false;
  target.classList.remove("is-changing");
  target.replaceChildren(
    knowledgeElement("p", "knowledge-empty", "Memuat penjelasan gejala..."),
  );
  try {
    const response = await fetch(`/api/knowledge/symptoms/${encodeURIComponent(symptomId)}`);
    if (!response.ok) throw new Error("Detail gejala tidak dapat dimuat.");
    const symptom = await response.json();
    target.replaceChildren();
    target.append(makeCloseButton(
      "Tutup detail gejala",
      target === knowledgeSymptomPanel
        ? clearSymptomSelection
        : () => {
            knowledgeState.selectedSymptomId = null;
            target.replaceChildren(
              knowledgeElement("p", "knowledge-empty", "Pilih gejala untuk membaca penjelasannya."),
            );
            document.querySelectorAll(".symptom-detail-button").forEach((item) => {
              item.classList.remove("is-active");
              item.setAttribute("aria-pressed", "false");
            });
          },
    ));
    target.append(
      knowledgeElement("span", "detail-type", symptom.is_danger_sign ? "Tanda bahaya" : "Gejala"),
      knowledgeElement("h2", "", symptom.label),
      knowledgeElement(
        "p",
        "detail-summary",
        symptom.description || "Penjelasan khusus untuk gejala ini belum tersedia dalam ontologi.",
      ),
    );
    appendDetailSection(
      target,
      "Penyakit terkait",
      symptom.related_diseases.map((disease) => disease.label),
    );
    const useSymptom = knowledgeElement(
      "button",
      "use-symptom-button",
      "Gunakan gejala ini dalam konsultasi",
    );
    useSymptom.type = "button";
    useSymptom.addEventListener("click", () => useSymptomInConsultation(symptom));
    target.append(useSymptom);
    if (symptom.is_danger_sign) {
      target.append(
        knowledgeElement(
          "aside",
          "detail-note is-danger",
          "Gejala ini tercatat sebagai tanda bahaya. Segera hubungi tenaga kesehatan atau fasilitas kesehatan terdekat.",
        ),
      );
    }

    target.classList.add("is-changing");
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => target.classList.remove("is-changing"), 360);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Detail gejala tidak dapat dimuat.";
    target.replaceChildren(knowledgeElement("p", "knowledge-error", message));
  }
}

function categorySlug(category) {
  return category
    .toLocaleLowerCase("id")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function useSymptomInConsultation(symptom) {
  state.symptoms.add(symptom.id);
  state.step = 2;
  state.symptomSearch = "";
  markDraftChanged();
  setView("consultation");
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

viewTabs.forEach((tab) => {
  tab.addEventListener("click", () => setView(tab.dataset.view));
});
modeTabs.forEach((tab) => {
  tab.addEventListener("click", () => setKnowledgeMode(tab.dataset.mode));
});
knowledgeSearch.addEventListener("input", () => {
  knowledgeState.query = knowledgeSearch.value.trim();
  renderKnowledge();
});
knowledgeCategory.addEventListener("change", () => {
  knowledgeState.category = knowledgeCategory.value;
  renderKnowledge();
});
knowledgeSort.addEventListener("change", () => {
  knowledgeState.sort = knowledgeSort.value;
  renderKnowledge();
});
