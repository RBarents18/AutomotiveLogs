const STORAGE_KEY = "automotiveLogsData";
const ATTACHMENT_DB_NAME = "automotiveLogsAttachments";
const ATTACHMENT_STORE = "files";

const state = loadState();

const vehicleForm = document.getElementById("vehicle-form");
const logForm = document.getElementById("log-form");
const vehicleSelect = document.getElementById("log-vehicle-id");
const vehiclesList = document.getElementById("vehicles-list");
const vehiclesEmpty = document.getElementById("vehicles-empty");
const logsList = document.getElementById("logs-list");
const logsEmpty = document.getElementById("logs-empty");
const vehicleYearInput = vehicleForm.elements.year;

vehicleForm.addEventListener("submit", handleVehicleSubmit);
logForm.addEventListener("submit", handleLogSubmit);

vehicleYearInput.max = String(new Date().getFullYear() + 1);

render();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { vehicles: [], logs: [] };
    }

    const parsed = JSON.parse(raw);
    return {
      vehicles: Array.isArray(parsed.vehicles) ? parsed.vehicles : [],
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
    };
  } catch (error) {
    console.error("Unable to load saved data", error);
    return { vehicles: [], logs: [] };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function render() {
  renderVehicleOptions();
  renderVehicles();
  renderLogs();
}

function renderVehicleOptions() {
  const selectedValue = vehicleSelect.value;
  vehicleSelect.innerHTML = '<option value="">Select a vehicle</option>';

  state.vehicles.forEach((vehicle) => {
    const option = document.createElement("option");
    option.value = vehicle.id;
    option.textContent = `${vehicle.name} • ${vehicle.year} ${vehicle.make} ${vehicle.model}`;
    vehicleSelect.appendChild(option);
  });

  if (state.vehicles.some((vehicle) => vehicle.id === selectedValue)) {
    vehicleSelect.value = selectedValue;
  }
}

function renderVehicles() {
  vehiclesList.innerHTML = "";
  vehiclesEmpty.hidden = state.vehicles.length > 0;

  const template = document.getElementById("vehicle-card-template");

  state.vehicles.forEach((vehicle) => {
    const fragment = template.content.cloneNode(true);
    fragment.querySelector(".vehicle-name").textContent = vehicle.name;
    fragment.querySelector(".vehicle-meta").textContent = [
      vehicle.year,
      vehicle.make,
      vehicle.model,
      vehicle.trim,
      vehicle.vin ? `VIN ${vehicle.vin}` : "",
    ]
      .filter(Boolean)
      .join(" • ");
    fragment.querySelector(".vehicle-mileage").textContent = formatMileage(vehicle.mileage);
    fragment.querySelector(".vehicle-value").textContent = formatCurrency(vehicle.valueEstimate);
    fragment.querySelector(".vehicle-value-date").textContent = vehicle.valueUpdatedAt || "Not set";

    const link = fragment.querySelector(".kbb-link");
    link.href = buildKbbUrl(vehicle);

    const deleteButton = fragment.querySelector(".delete-vehicle");
    deleteButton.addEventListener("click", async () => {
      const vehicleLogs = state.logs.filter((log) => log.vehicleId === vehicle.id);
      await deleteLogs(vehicleLogs);
      state.vehicles = state.vehicles.filter((item) => item.id !== vehicle.id);
      saveState();
      render();
    });

    const valueForm = fragment.querySelector(".value-form");
    valueForm.vehicleId.value = vehicle.id;
    valueForm.valueEstimate.value = vehicle.valueEstimate ?? "";
    valueForm.valueUpdatedAt.value = vehicle.valueUpdatedAt ?? "";

    valueForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(valueForm);
      const target = state.vehicles.find((item) => item.id === data.get("vehicleId"));

      if (!target) {
        return;
      }

      target.valueEstimate = normalizeNumber(data.get("valueEstimate"));
      target.valueUpdatedAt = data.get("valueUpdatedAt") || "";
      saveState();
      renderVehicles();
    });

    vehiclesList.appendChild(fragment);
  });
}

function renderLogs() {
  logsList.innerHTML = "";
  logsEmpty.hidden = state.logs.length > 0;

  const groupedLogs = state.vehicles.map((vehicle) => ({
    vehicle,
    logs: state.logs
      .filter((log) => log.vehicleId === vehicle.id)
      .sort((a, b) => new Date(b.serviceDate) - new Date(a.serviceDate)),
  }));

  const groupTemplate = document.getElementById("log-group-template");
  const cardTemplate = document.getElementById("log-card-template");

  groupedLogs.forEach(({ vehicle, logs }) => {
    if (!logs.length) {
      return;
    }

    const groupFragment = groupTemplate.content.cloneNode(true);
    groupFragment.querySelector(".log-group-name").textContent = vehicle.name;
    groupFragment.querySelector(".log-group-subtitle").textContent =
      `${vehicle.year} ${vehicle.make} ${vehicle.model}`;
    const groupItems = groupFragment.querySelector(".log-group-items");

    logs.forEach((log) => {
      const cardFragment = cardTemplate.content.cloneNode(true);
      cardFragment.querySelector(".log-title").textContent = log.title;
      cardFragment.querySelector(".log-meta").textContent =
        `${log.serviceDate} • ${formatMileage(log.mileage)}${log.cost ? ` • ${formatCurrency(log.cost)}` : ""}`;
      cardFragment.querySelector(".log-notes").textContent = log.notes || "No notes provided.";

      const deleteButton = cardFragment.querySelector(".delete-log");
      deleteButton.addEventListener("click", async () => {
        await deleteLogs([log]);
        state.logs = state.logs.filter((item) => item.id !== log.id);
        saveState();
        render();
      });

      const attachmentList = cardFragment.querySelector(".attachment-list");
      renderAttachments(attachmentList, log.attachments || []);

      groupItems.appendChild(cardFragment);
    });

    logsList.appendChild(groupFragment);
  });
}

function formatMileage(value) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  return `${Number(value).toLocaleString()} mi`;
}

function formatCurrency(value) {
  if (value === null || value === undefined || value === "") {
    return "Not set";
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(Number(value));
}

function createId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  if (globalThis.crypto?.getRandomValues) {
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  }

  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function handleVehicleSubmit(event) {
  event.preventDefault();
  const formData = new FormData(vehicleForm);

  state.vehicles.push({
    id: createId(),
    name: formData.get("name").trim(),
    mileage: normalizeNumber(formData.get("mileage")),
    year: normalizeNumber(formData.get("year")),
    make: formData.get("make").trim(),
    model: formData.get("model").trim(),
    trim: formData.get("trim").trim(),
    vin: formData.get("vin").trim(),
    valueEstimate: normalizeNumber(formData.get("valueEstimate")),
    valueUpdatedAt: formData.get("valueUpdatedAt") || "",
  });

  saveState();
  vehicleForm.reset();
  render();
}

async function handleLogSubmit(event) {
  event.preventDefault();
  const formData = new FormData(logForm);
  const files = Array.from(document.getElementById("attachments").files || []);
  const attachments = await saveAttachments(files);

  const mileage = normalizeNumber(formData.get("mileage"));

  state.logs.push({
    id: createId(),
    vehicleId: formData.get("vehicleId"),
    title: formData.get("title").trim(),
    serviceDate: formData.get("serviceDate"),
    mileage,
    cost: normalizeNumber(formData.get("cost")),
    notes: formData.get("notes").trim(),
    attachments,
  });

  const vehicle = state.vehicles.find((item) => item.id === formData.get("vehicleId"));
  if (vehicle && mileage !== null && (vehicle.mileage === null || mileage > vehicle.mileage)) {
    vehicle.mileage = mileage;
  }

  saveState();
  logForm.reset();
  render();
}

function normalizeNumber(value) {
  if (value === "" || value === null || value === undefined) {
    return null;
  }

  return Number(value);
}

function buildKbbUrl(vehicle) {
  const query = encodeURIComponent(
    `${vehicle.year} ${vehicle.make} ${vehicle.model} ${vehicle.trim || ""}`.trim()
  );
  return `https://www.kbb.com/?query=${query}`;
}

function openAttachmentDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(ATTACHMENT_DB_NAME, 1);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(ATTACHMENT_STORE, { keyPath: "id" });
    };
  });
}

async function saveAttachments(files) {
  if (!files.length) {
    return [];
  }

  const db = await openAttachmentDatabase();

  return Promise.all(
    files.map(
      (file) =>
        new Promise((resolve, reject) => {
          const id = createId();
          const transaction = db.transaction(ATTACHMENT_STORE, "readwrite");
          transaction.oncomplete = () =>
            resolve({
              id,
              name: file.name,
              type: file.type || "application/octet-stream",
              size: file.size,
            });
          transaction.onerror = () => reject(transaction.error);
          transaction.objectStore(ATTACHMENT_STORE).put({
            id,
            file,
          });
        })
    )
  );
}

async function renderAttachments(listElement, attachments) {
  listElement.innerHTML = "";

  if (!attachments.length) {
    const item = document.createElement("li");
    item.textContent = "No attachments";
    listElement.appendChild(item);
    return;
  }

  attachments.forEach((attachment) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `${attachment.name} (${formatFileSize(attachment.size)})`;
    button.addEventListener("click", async () => {
      const file = await getAttachmentFile(attachment.id);
      if (!file) {
        return;
      }

      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = attachment.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    item.appendChild(button);
    listElement.appendChild(item);
  });
}

function formatFileSize(size) {
  if (size === null || size === undefined) {
    return "unknown size";
  }

  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

async function getAttachmentFile(id) {
  const db = await openAttachmentDatabase();

  return new Promise((resolve, reject) => {
    const request = db.transaction(ATTACHMENT_STORE, "readonly").objectStore(ATTACHMENT_STORE).get(id);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result?.file || null);
  });
}

async function deleteLogs(logs) {
  const attachmentIds = logs.flatMap((log) => (log.attachments || []).map((attachment) => attachment.id));
  if (!attachmentIds.length) {
    return;
  }

  const db = await openAttachmentDatabase();

  await Promise.all(
    attachmentIds.map(
      (id) =>
        new Promise((resolve, reject) => {
          const request = db.transaction(ATTACHMENT_STORE, "readwrite").objectStore(ATTACHMENT_STORE).delete(id);
          request.onerror = () => reject(request.error);
          request.onsuccess = () => resolve();
        })
    )
  );
}
