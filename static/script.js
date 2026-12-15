// Front end for the image classifier.
// - Shows a preview of the chosen image (in the browser, before uploading)
// - Sends the image to POST /predict and draws a bar for each probability
// - Loads past uploads from GET /history
// - Shows an error for non-image files, rejected requests and network failures

// ---- Elements on the page (ids from index.html) ----
const form = document.getElementById("upload-form");
const fileInput = document.getElementById("file-input");
const submitButton = document.getElementById("submit-button");
const preview = document.getElementById("preview");
const errorBox = document.getElementById("error");
const results = document.getElementById("results");

// index.html has no history section yet, so create one if it's missing.
// (Adding <section id="history"></section> to the HTML yourself is cleaner.)
let historyBox = document.getElementById("history");
if (!historyBox) {
    historyBox = document.createElement("section");
    historyBox.id = "history";
    document.body.insertBefore(historyBox, document.querySelector("script"));
}

const buttonText = submitButton.textContent;
let previewUrl = null; // the current preview's object URL, so it can be released later

// Hide these until there's something to show. The `hidden` property works
// without any CSS, unlike a "hidden" class.
preview.hidden = true;
errorBox.hidden = true;


// ---- Helpers ----

function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
}

function clearMessages() {
    errorBox.textContent = "";
    errorBox.hidden = true;
    results.textContent = ""; // removes everything inside, including old bars
}

function toPercent(probability) {
    return (probability * 100).toFixed(1) + "%";
}

// FastAPI errors come in two shapes:
//   400 from app.py:        { "detail": "Upload a JPEG or PNG image" }
//   422 from validation:    { "detail": [ { "loc": [...], "msg": "Field required", ... } ] }
function errorMessageFrom(data, status) {
    if (data && typeof data.detail === "string") {
        return data.detail;
    }
    if (data && Array.isArray(data.detail) && data.detail.length > 0) {
        const first = data.detail[0];
        const field = Array.isArray(first.loc) ? first.loc[first.loc.length - 1] : "request";
        return `Problem with ${field}: ${first.msg}`;
    }
    return `The server returned an error (HTTP ${status}).`;
}

// Read a response body as JSON. Some errors (like a crash, HTTP 500) return
// plain text instead, so don't assume JSON.
async function readJson(response) {
    try {
        return await response.json();
    } catch {
        return null;
    }
}


// ---- Probability chart ----

function showResults(predictions) {
    results.textContent = "";

    const heading = document.createElement("h2");
    heading.textContent = "Top predictions";
    results.append(heading);

    predictions.forEach((prediction, index) => {
        const row = document.createElement("div");

        const meterId = `prediction-${index}`;

        // Text above the bar: "golden retriever - 87.3%"
        const label = document.createElement("label");
        label.htmlFor = meterId;
        label.textContent = `${prediction.label} - ${toPercent(prediction.probability)}`;

        // The bar itself: <meter> is a built-in horizontal bar.
        const meter = document.createElement("meter");
        meter.id = meterId;
        meter.min = 0;
        meter.max = 1;
        meter.value = prediction.probability;
        meter.style.display = "block";
        meter.style.width = "300px";
        meter.style.maxWidth = "100%";

        row.append(label, meter);
        results.append(row);
    });
}


// ---- History of previous uploads ----

async function loadHistory() {
    historyBox.textContent = "";
    const heading = document.createElement("h2");
    heading.textContent = "Previous uploads";
    historyBox.append(heading);

    let response;
    try {
        response = await fetch("/history");
    } catch (err) {
        console.error(err);
        appendParagraph(historyBox, "Couldn't load history: the server can't be reached.");
        return;
    }

    const data = await readJson(response);
    if (!response.ok || data === null) {
        appendParagraph(historyBox, `Couldn't load history (HTTP ${response.status}).`);
        return;
    }

    // Without DATABASE_URL, /history returns 200 with a "detail" message and an empty list.
    if (typeof data.detail === "string") {
        appendParagraph(historyBox, data.detail);
        return;
    }

    if (!data.predictions || data.predictions.length === 0) {
        appendParagraph(historyBox, "No uploads yet.");
        return;
    }

    const table = document.createElement("table");
    const headerRow = table.insertRow();
    ["File", "Top label", "Probability", "When"].forEach((title) => {
        const th = document.createElement("th");
        th.textContent = title;
        th.style.textAlign = "left";
        th.style.paddingRight = "1em";
        headerRow.append(th);
    });

    data.predictions.forEach((item) => {
        const row = table.insertRow();
        const values = [
            item.filename ?? "(no name)",
            item.label,
            toPercent(item.probability),
            new Date(item.created_at).toLocaleString(),
        ];
        values.forEach((value) => {
            const cell = row.insertCell();
            cell.textContent = value;
            cell.style.paddingRight = "1em";
        });
    });

    historyBox.append(table);
}

function appendParagraph(parent, text) {
    const p = document.createElement("p");
    p.textContent = text;
    parent.append(p);
}


// ---- Preview when a file is picked ----

fileInput.addEventListener("change", () => {
    clearMessages();
    const file = fileInput.files[0];

    // Release the previous preview's memory before replacing it.
    if (previewUrl !== null) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
    }

    if (!file) {
        preview.hidden = true;
        return;
    }

    // Quick check in the browser. It's only a convenience: the server checks again.
    if (!file.type.startsWith("image/")) {
        preview.hidden = true;
        showError(`"${file.name}" isn't an image. Choose a JPEG or PNG file.`);
        return;
    }

    previewUrl = URL.createObjectURL(file);
    preview.src = previewUrl;
    preview.hidden = false;
});


// ---- Send the file to /predict ----

form.addEventListener("submit", async (event) => {
    event.preventDefault(); // stay on this page instead of navigating to the JSON

    clearMessages();

    const file = fileInput.files[0];
    if (!file) {
        showError("Choose an image first.");
        return;
    }
    if (!file.type.startsWith("image/")) {
        showError(`"${file.name}" isn't an image. Choose a JPEG or PNG file.`);
        return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Classifying...";

    try {
        // FormData builds the multipart body from the form, using name="file".
        // Don't set Content-Type: the browser adds it, including the boundary.
        const response = await fetch("/predict", {
            method: "POST",
            body: new FormData(form),
        });
        const data = await readJson(response);

        if (!response.ok) {
            showError(errorMessageFrom(data, response.status));
            return;
        }
        if (!data || !Array.isArray(data.predictions)) {
            showError("The server's response wasn't in the expected format.");
            return;
        }

        showResults(data.predictions);
        loadHistory(); // the new upload should now appear in the history
    } catch (err) {
        // fetch only throws when there's no response at all.
        console.error(err);
        showError("Couldn't reach the server. Is it running?");
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = buttonText;
    }
});


// Show the history as soon as the page loads.
loadHistory();
