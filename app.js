(function () {
  const UNLOCK_TOKEN = "kl7-4c7404";
  const STORAGE_KEY = "klingonllm_unlocked";

  function applyUnlockFromQuery() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("unlock") === UNLOCK_TOKEN) {
      localStorage.setItem(STORAGE_KEY, "1");
      const clean = window.location.pathname + window.location.hash;
      history.replaceState({}, document.title, clean);
    }
  }

  function isUnlocked() {
    return localStorage.getItem(STORAGE_KEY) === "1";
  }

  function setUnlockedUi(unlocked) {
    document.documentElement.classList.toggle("unlocked", unlocked);
    const status = document.getElementById("access-status");
    if (status) {
      status.textContent = unlocked ? "Full explainer unlocked" : "Free preview";
      status.classList.toggle("lock", !unlocked);
    }
  }

  applyUnlockFromQuery();
  setUnlockedUi(isUnlocked());

  const BPE_STEPS = [
    {
      title: "Raw input",
      body: "Sample word: QongDaqDaq. In this teaching example it is read as “in the bed” (sleep-place-at).",
      tokens: ["QongDaqDaq"],
      meaning: "Whole-word form, before the toy split."
    },
    {
      title: "Step 1 — root",
      body: "The toy splitter keeps the root Qong. Sample gloss: Action(Sleep).",
      tokens: ["Qong"],
      meaning: "Action(Sleep)"
    },
    {
      title: "Step 2 — first suffix",
      body: "The first ##Daq is treated as a place suffix. Sample gloss shift: Action(Sleep) → Noun(Bed).",
      tokens: ["Qong", "##Daq"],
      meaning: "Action(Sleep) → Noun(Bed)"
    },
    {
      title: "Step 3 — second suffix",
      body: "The second ##Daq is treated as a location suffix. Sample gloss: Location(In the Bed).",
      tokens: ["Qong", "##Daq", "##Daq"],
      meaning: "Action(Sleep) → Noun(Bed) → Location(In the Bed)"
    }
  ];

  let bpeIndex = 0;

  function renderBpe() {
    const step = BPE_STEPS[bpeIndex];
    const title = document.getElementById("bpe-title");
    const body = document.getElementById("bpe-body");
    const meaning = document.getElementById("bpe-meaning");
    const tokens = document.getElementById("bpe-tokens");
    const list = document.getElementById("bpe-step-list");
    if (!title) return;
    title.textContent = step.title;
    body.textContent = step.body;
    meaning.textContent = step.meaning;
    tokens.innerHTML = step.tokens.map(function (t) {
      return '<span class="token">' + t + "</span>";
    }).join("");
    list.innerHTML = BPE_STEPS.map(function (item, idx) {
      return '<div class="step' + (idx === bpeIndex ? " active" : "") + '"><strong>' +
        item.title + "</strong><div>" + item.body + "</div></div>";
    }).join("");
    document.getElementById("bpe-prev").disabled = bpeIndex === 0;
    document.getElementById("bpe-next").disabled = bpeIndex === BPE_STEPS.length - 1;
  }

  const bpePrev = document.getElementById("bpe-prev");
  const bpeNext = document.getElementById("bpe-next");
  if (bpePrev && bpeNext) {
    bpePrev.addEventListener("click", function () {
      bpeIndex = Math.max(0, bpeIndex - 1);
      renderBpe();
    });
    bpeNext.addEventListener("click", function () {
      bpeIndex = Math.min(BPE_STEPS.length - 1, bpeIndex + 1);
      renderBpe();
    });
    renderBpe();
  }

  const SEQUENCE = [
    { token: "Hiq", gloss: "Ale / object" },
    { token: "tlhutlh", gloss: "Drinks / verb" },
    { token: "suvwI'", gloss: "Warrior / subject" }
  ];

  // Sample scores copied from the toy Python script. They are illustrative, not trained weights.
  const ATTENTION = [
    [1.0, 0.2, 0.1],
    [0.8, 1.0, 0.9],
    [0.1, 0.3, 1.0]
  ];

  function softmax(row) {
    const max = Math.max.apply(null, row);
    const exps = row.map(function (v) { return Math.exp(v - max); });
    const sum = exps.reduce(function (a, b) { return a + b; }, 0);
    return exps.map(function (v) { return v / sum; });
  }

  function renderAttention(queryIndex, useSoftmax) {
    const table = document.getElementById("attention-table");
    const note = document.getElementById("attention-note");
    if (!table) return;
    const rows = ATTENTION.map(function (row) {
      return useSoftmax ? softmax(row) : row;
    });
    let html = "<thead><tr><th>Query \\ Key</th>";
    SEQUENCE.forEach(function (item, i) {
      html += "<th>Pos " + i + ": " + item.token + "</th>";
    });
    html += "</tr></thead><tbody>";
    rows.forEach(function (row, i) {
      html += "<tr><th>" + SEQUENCE[i].token + "</th>";
      row.forEach(function (value, j) {
        const hot = i === queryIndex ? " class=\"hot\"" : "";
        html += "<td" + hot + ">" + value.toFixed(2) + "</td>";
      });
      html += "</tr>";
    });
    html += "</tbody>";
    table.innerHTML = html;
    const q = SEQUENCE[queryIndex];
    if (queryIndex === 1) {
      note.textContent = "Sample reading for the verb " + q.token +
        ": this toy row looks back to Hiq (what is drunk) and forward to suvwI' (who drinks). Softmax here is computed on this page from the sample scores.";
    } else {
      note.textContent = "Sample reading for " + q.token + " (" + q.gloss +
        "). Highlighted row is the selected query. These numbers come from the teaching script, not a trained model.";
    }
  }

  const querySelect = document.getElementById("query-select");
  const softmaxToggle = document.getElementById("softmax-toggle");
  if (querySelect && softmaxToggle) {
    function refreshAttention() {
      renderAttention(Number(querySelect.value), softmaxToggle.checked);
    }
    querySelect.addEventListener("change", refreshAttention);
    softmaxToggle.addEventListener("change", refreshAttention);
    refreshAttention();
  }

  const COOCCURRENCE = [
    { word: "betleH (Bat'leth)", sim: 0.85 },
    { word: "jagh (Enemy)", sim: 0.82 },
    { word: "may'Daq (Battle)", sim: 0.78 },
    { word: "veng (City)", sim: 0.12 },
    { word: "QongDaq (Bed)", sim: 0.05 }
  ];

  const bars = document.getElementById("cooccur-bars");
  if (bars) {
    bars.innerHTML = COOCCURRENCE.map(function (item) {
      const width = Math.round(item.sim * 100);
      return '<div class="bar-row"><div>' + item.word + '</div><div class="bar"><span style="width:' +
        width + '%"></span></div><div>' + item.sim.toFixed(2) + "</div></div>";
    }).join("");
  }

  const TRANSLATIONS = {
    "Hiq tlhutlh suvwI'": "The warrior drinks ale.",
    "betleH lo' suvwI'": "The warrior uses a bat'leth.",
    "jagh HoH suvwI'": "The warrior kills the enemy.",
    "may'Daq Suv suvwI'": "The warrior fights in battle.",
    "Qapla' jatlh suvwI'": "The warrior says success."
  };

  const translateForm = document.getElementById("translate-form");
  if (translateForm) {
    translateForm.addEventListener("submit", function (event) {
      event.preventDefault();
      const input = document.getElementById("ovs-input").value.trim();
      const out = document.getElementById("translate-out");
      if (TRANSLATIONS[input]) {
        out.textContent = "Template output: " + TRANSLATIONS[input] +
          " This is a lookup table on this page, not a trained encoder-decoder.";
      } else {
        out.textContent = "No template for that sample sentence. Try one of the listed OVS examples.";
      }
    });
  }

  const ANSWERS = {
    q1: "ovs",
    q2: "split",
    q3: "neighbors",
    q4: "company"
  };

  const quiz = document.getElementById("quiz-form");
  if (quiz) {
    quiz.addEventListener("submit", function (event) {
      event.preventDefault();
      let score = 0;
      Object.keys(ANSWERS).forEach(function (name) {
        const chosen = quiz.querySelector('input[name="' + name + '"]:checked');
        const result = document.getElementById(name + "-result");
        if (chosen && chosen.value === ANSWERS[name]) {
          score += 1;
          result.textContent = "Correct.";
          result.className = "result ok";
        } else {
          result.textContent = "Not yet. Recheck the sample demo above.";
          result.className = "result bad";
        }
      });
      document.getElementById("quiz-score").textContent = "Score: " + score + " / 4";
    });
  }

  const bgm = document.getElementById("bgm");
  const audioBtn = document.getElementById("audio-btn");
  if (bgm && audioBtn) {
    let playing = false;
    audioBtn.addEventListener("click", function () {
      if (playing) {
        bgm.pause();
        audioBtn.textContent = "Play retro theme";
      } else {
        bgm.play().catch(function () {
          audioBtn.textContent = "Audio blocked by browser";
        });
        audioBtn.textContent = "Stop music";
      }
      playing = !playing;
    });
  }
})();
