(() => {
  const STORAGE_KEY = "conan-profile-card:v1";

  const textFields = [
    "title",
    "name", "age", "gender", "xid", "location", "media",
    "history", "trigger",
    "oshi-name", "oshi-comment",
    "post-style",
    "movie-1", "movie-2", "movie-3",
    "episode-1", "episode-2", "episode-3",
    "free"
  ];
  const listFields = ["likes"];
  const allFields = textFields.concat(listFields);

  const MOVIE_TITLES = [
    "時計じかけの摩天楼", "14番目の標的", "世紀末の魔術師", "瞳の中の暗殺者",
    "天国へのカウントダウン", "ベイカー街の亡霊", "迷宮の十字路", "銀翼の奇術師",
    "水平線上の陰謀", "探偵たちの鎮魂歌", "紺碧の棺", "戦慄の楽譜",
    "漆黒の追跡者", "天空の難破船", "沈黙の15分", "11人目のストライカー",
    "絶海の探偵", "異次元の狙撃手", "業火の向日葵", "純黒の悪夢",
    "から紅の恋歌", "ゼロの執行人", "紺青の拳", "緋色の弾丸",
    "ハロウィンの花嫁", "黒鉄の魚影", "100万ドルの五稜星", "隻眼の残像",
    "ハイウェイの堕天使"
  ];
  const MOVIE_OTHER = "__other__";

  // Boxes that group more than one toggle-able field: shown in the live preview as long
  // as at least one member field is checked, hidden once every member is unchecked.
  const boxMembers = {
    "box-history": ["history", "trigger"],
    "box-oshi": ["oshi-name", "oshi-comment"],
    "box-post-style": ["post-style"],
    "box-likes": ["likes"],
    "box-movies": ["movie-1", "movie-2", "movie-3"],
    "box-episodes": ["episode-1", "episode-2", "episode-3"],
    "box-free": ["free"]
  };

  // Shown in the live preview whenever a checked field is still empty, so first-time
  // visitors immediately see what a filled-out card looks like. Never included in the
  // downloaded image — see setExportMode().
  const SAMPLE = {
    title: "期待の新人探偵",
    name: "江戸川コナン",
    age: "17（体は6歳）",
    gender: "♂",
    xid: "@example",
    location: "東京都",
    media: "TVアニメ・映画",
    history: "1年",
    trigger: "友達に勧められて見たのがきっかけです。",
    "oshi-name": "シャーロック・ホームズ",
    "oshi-comment": "コナンの推理の原点でもあるホームズが好きです。作中に出てくる小ネタやオマージュを見つけるのも楽しみの一つです。",
    "post-style": "考察や感想の投稿が中心です。",
    likes: "推理\nミステリー小説\nゲーム",
    "movie-1": "時計じかけの摩天楼",
    "movie-2": "14番目の標的",
    "movie-3": "世紀末の魔術師",
    "episode-1": "ジェットコースター殺人事件",
    "episode-2": "社長令嬢誘拐事件",
    "episode-3": "アイドル密室殺人事件",
    free: "フォローお気軽にどうぞ！"
  };

  // Writing straight on the card (see openEditor) borrows an input from the form, so both places are listened to.
  const editor = document.createElement("div");
  editor.className = "card-editor";
  editor.hidden = true;
  document.querySelector(".preview-panel").append(editor);
  const onFormInput = (fn) => [document.getElementById("card-form"), editor].forEach((el) => el.addEventListener("input", fn));

  const formEl = (id) => document.getElementById(`f-${id}`);
  const previewEl = (id) => document.getElementById(`v-${id}`);
  const checkEl = (id) => document.getElementById(`c-${id}`);
  const isChecked = (id) => checkEl(id).checked;

  function fieldContainer(id) {
    return previewEl(id).closest("[data-field]");
  }

  // The samples show what a card looks like before anything is written; from the first entry on, only what was written is shown.
  const isStarted = () => !!iconDataUrl || allFields.some((id) => formEl(id).value.trim() !== "");

  // "A ／ B ／ C": a new line may start only after a ／, not inside A.
  const unbroken = (text) =>
    text.split(/(?<= ／) /).flatMap((part, i) => {
      const span = document.createElement("span");
      span.className = "phrase";
      span.textContent = part;
      return i ? [" ", span] : [span];
    });

  function updatePreview() {
    const started = isStarted();
    document.body.classList.toggle("is-started", started);
    textFields.forEach((id) => {
      const checked = isChecked(id);
      const container = fieldContainer(id);
      const block = checkEl(id).closest(".field-block");
      if (block) block.classList.toggle("is-off", !checked);
      if (container) container.style.display = checked ? "" : "none";
      if (!checked) return;

      const real = formEl(id).value.trim();
      const el = previewEl(id);
      el.textContent = real !== "" ? real : started ? "\u00a0" : SAMPLE[id]; // a blank keeps the line's height
      if (id === "free" && real.includes(" ／ ")) el.replaceChildren(...unbroken(real));
      el.classList.toggle("is-sample", real === "");
    });

    listFields.forEach((id) => {
      const checked = isChecked(id);
      const block = checkEl(id).closest(".field-block");
      if (block) block.classList.toggle("is-off", !checked);

      const ul = previewEl(id);
      ul.innerHTML = "";
      if (!checked) return;

      const realLines = formEl(id).value.split("\n").map((s) => s.trim()).filter(Boolean);
      const usingSample = realLines.length === 0;
      const lines = usingSample ? (started ? [] : SAMPLE[id].split("\n")) : realLines;
      lines.forEach((line) => {
        const li = document.createElement("li");
        li.textContent = line;
        li.classList.toggle("is-sample", usingSample);
        ul.appendChild(li);
      });
    });

    Object.entries(boxMembers).forEach(([boxId, ids]) => {
      const visible = ids.some((id) => isChecked(id));
      document.getElementById(boxId).style.display = visible ? "" : "none";
    });
    fillRows();

    syncCardScale();
  }

  // A box left alone in its row takes the whole width instead of leaving a hole beside it.
  function fillRows(boxes = [...sectionGrid.children]) {
    let alone = null;
    boxes.forEach((box) => {
      box.classList.remove("is-wide");
      if (box.style.display === "none") return;
      if (box.id === "box-free") {
        if (alone) alone.classList.add("is-wide");
        alone = null;
      } else alone = alone ? null : box;
    });
    if (alone) alone.classList.add("is-wide");
  }

  // Right before generating the downloaded image, temporarily hides anything that's only
  // showing sample placeholder text (checked but left empty by the user), so sample text
  // never appears in the saved PNG. Tracks exactly what it hid so it can restore only
  // that — fields/boxes already hidden because the user unchecked them are left alone.
  let exportHiddenEls = [];

  function setExportMode(hide) {
    if (!hide) {
      exportHiddenEls.forEach((el) => { el.style.display = ""; });
      exportHiddenEls = [];
      fillRows();
      return;
    }

    exportHiddenEls = [];
    const hideEl = (el) => {
      if (el && el.style.display !== "none") {
        el.style.display = "none";
        exportHiddenEls.push(el);
      }
    };

    textFields.forEach((id) => {
      if (isChecked(id) && formEl(id).value.trim() === "") hideEl(fieldContainer(id));
    });
    listFields.forEach((id) => {
      if (isChecked(id) && formEl(id).value.trim() === "") hideEl(document.getElementById(`box-${id}`));
    });

    Object.entries(boxMembers).forEach(([boxId, ids]) => {
      const box = document.getElementById(boxId);
      if (box.style.display === "none") return; // already hidden (every field unchecked)
      const hasRealContent = ids.some((id) => {
        if (!isChecked(id)) return false;
        if (listFields.includes(id)) return formEl(id).value.trim() !== "";
        return formEl(id).value.trim() !== "";
      });
      if (!hasRealContent) hideEl(box);
    });

    // A profile row with nothing left in it would still draw its line.
    document.querySelectorAll("#card .box-profile > .two-col, #card .box-profile > .three-col").forEach((row) => {
      if ([...row.children].every((el) => el.style.display === "none")) hideEl(row);
    });
    // No photo: no empty frame either. The profile box then takes the whole line.
    if (!iconDataUrl) hideEl(document.querySelector("#card .box-icon"));
    ["#card .box-profile", "#card .row-profile"].forEach((sel) => {
      const el = document.querySelector(sel);
      if ([...el.children].every((child) => child.style.display === "none")) hideEl(el);
    });
    fillRows();
  }

  function updateDate() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    document.getElementById("v-date").textContent = `${y}/${m}/${day}`;
  }

  function saveToStorage() {
    const data = { values: {}, checks: {} };
    allFields.forEach((id) => {
      data.values[id] = formEl(id).value;
      data.checks[id] = isChecked(id);
    });
    data.media = [...document.querySelectorAll(".media-check:checked")].map((cb) => cb.value);
    data.theme = document.querySelector('input[name="theme"]:checked')?.value || "blue";
    data.icon = iconDataUrl || null;
    data.order = currentOrder();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.warn("failed to save", e); // storage full or unavailable: the card itself still works
    }
  }

  // The movie fields are a <select> plus a free-text fallback in front of a hidden input: show a value in those two.
  function showMovie(target, value) {
    const select = document.querySelector(`.movie-select[data-target="${target}"]`);
    const other = document.querySelector(`.movie-other[data-target="${target}"]`);
    const isOther = value !== "" && !MOVIE_TITLES.includes(value);
    select.value = isOther ? MOVIE_OTHER : value;
    other.style.display = isOther ? "" : "none";
    other.value = isOther ? value : "";
  }

  // The colours of the form, once more above the card for phones.
  const themeRadios = [...document.querySelectorAll('input[name="theme"]')];
  const themes = () => themeRadios.map((r) => ({
    id: r.value, name: r.parentElement.textContent.trim(), color: r.parentElement.querySelector(".swatch-dot").style.background,
  }));
  const themeBar = document.getElementById("theme-bar");
  themes().forEach(({ id, name, color }) => {
    const btn = document.createElement("button");
    const dot = document.createElement("span");
    btn.type = "button";
    btn.dataset.theme = id;
    dot.className = "swatch-dot";
    dot.style.background = color;
    btn.append(dot, name);
    btn.addEventListener("click", () => {
      showTheme(id);
      saveToStorage();
    });
    themeBar.append(btn);
  });
  function showTheme(id) {
    const radio = themeRadios.find((r) => r.value === id);
    if (!radio) return;
    radio.checked = true;
    document.getElementById("card").dataset.theme = id;
    [...themeBar.children].forEach((btn) => btn.setAttribute("aria-pressed", btn.dataset.theme === id));
  }

  function loadFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY); // throws when the browser blocks site data
      if (!raw) return;
      const data = JSON.parse(raw);
      allFields.forEach((id) => {
        if (typeof data.values?.[id] === "string") formEl(id).value = data.values[id];
        if (typeof data.checks?.[id] === "boolean") checkEl(id).checked = data.checks[id];
      });
      ["movie-1", "movie-2", "movie-3"].forEach((target) => showMovie(target, formEl(target).value));
      if (Array.isArray(data.media)) {
        document.querySelectorAll(".media-check").forEach((cb) => {
          cb.checked = data.media.includes(cb.value);
        });
      }
      if (typeof data.theme === "string") {
        showTheme(data.theme);
      }
      if (data.icon) setIcon(data.icon);
      if (Array.isArray(data.order) && data.order.length === DEFAULT_ORDER.length) {
        setOrder(data.order);
      }
    } catch (e) {
      console.warn("failed to restore saved data", e);
    }
  }

  let iconDataUrl = null;
  const iconFrame = document.getElementById("icon-frame");
  const keyholeSvg = iconFrame.querySelector(".keyhole");
  const iconCaption = document.querySelector(".icon-caption");

  // Frame size follows the photo's own proportions (capped to fit the card) instead
  // of forcing every photo into a circle, which crops non-square photos awkwardly.
  function applyIconShape(naturalWidth, naturalHeight) {
    const ratio = naturalWidth / naturalHeight;
    const maxW = 128, maxH = 190, minSize = 90;
    let w, h;
    if (ratio >= 1) {
      w = maxW; h = w / ratio;
      if (h > maxH) { h = maxH; w = h * ratio; }
    } else {
      h = maxH; w = h * ratio;
      if (w > maxW) { w = maxW; h = w / ratio; }
    }
    w = Math.max(w, minSize);
    h = Math.max(h, minSize);
    iconFrame.style.width = `${Math.round(w)}px`;
    iconFrame.style.height = `${Math.round(h)}px`;
    syncCardScale();
  }

  function setIcon(dataUrl) {
    iconDataUrl = dataUrl;
    let img = iconFrame.querySelector("img");
    if (!img) {
      img = document.createElement("img");
      iconFrame.appendChild(img);
    }
    img.src = dataUrl;
    img.onload = () => applyIconShape(img.naturalWidth, img.naturalHeight);
    if (keyholeSvg) keyholeSvg.style.display = "none";
    iconFrame.classList.add("has-photo");
    updatePreview();
    if (iconCaption) iconCaption.classList.add("is-hidden");
  }

  function removeIconImage() {
    iconDataUrl = null;
    const img = iconFrame.querySelector("img");
    if (img) img.remove();
    if (keyholeSvg) keyholeSvg.style.display = "";
    iconFrame.classList.remove("has-photo");
    iconFrame.style.width = "";
    iconFrame.style.height = "";
    if (iconCaption) iconCaption.classList.remove("is-hidden");
    document.getElementById("f-icon").value = "";
    syncCardScale();
  }

  function clearIcon() {
    removeIconImage();
    updatePreview();
    saveToStorage();
  }

  const DEFAULT_ORDER = ["box-history", "box-oshi", "box-post-style", "box-likes", "box-movies", "box-episodes", "box-free"];
  const orderList = document.getElementById("order-list");
  const sectionGrid = document.getElementById("section-grid");

  function currentOrder() {
    return [...orderList.children].map((li) => li.dataset.box);
  }

  function updateOrderButtons() {
    const items = [...orderList.children];
    items.forEach((li, i) => {
      li.querySelector(".order-up").disabled = i === 0;
      li.querySelector(".order-down").disabled = i === items.length - 1;
    });
  }

  // Re-appends each card box into the grid in the order the sidebar list is currently
  // in; appendChild moves an existing element rather than cloning it, so content/state
  // on each box is preserved across reorders.
  function applyCardOrder() {
    currentOrder().forEach((boxId) => {
      const box = document.getElementById(boxId);
      if (box) sectionGrid.appendChild(box);
    });
    fillRows();
    updateOrderButtons();
  }

  function setOrder(order) {
    order.forEach((boxId) => {
      const li = orderList.querySelector(`li[data-box="${boxId}"]`);
      if (li) orderList.appendChild(li);
    });
    applyCardOrder();
  }

  orderList.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const li = btn.closest("li");
    if (btn.classList.contains("order-up")) {
      const prev = li.previousElementSibling;
      if (prev) orderList.insertBefore(li, prev);
    } else if (btn.classList.contains("order-down")) {
      const next = li.nextElementSibling;
      if (next) orderList.insertBefore(next, li);
    }
    applyCardOrder();
    saveToStorage();
  });

  // Populate the three movie <select> dropdowns once with the same title list, plus a
  // free-text fallback for anything not in the official 29 (e.g. TV specials).
  document.querySelectorAll(".movie-select").forEach((select) => {
    const blank = document.createElement("option");
    blank.value = "";
    blank.textContent = "選択してください";
    select.appendChild(blank);
    MOVIE_TITLES.forEach((title, i) => {
      const opt = document.createElement("option");
      opt.value = title;
      opt.textContent = `${i + 1}. ${title}`;
      select.appendChild(opt);
    });
    const other = document.createElement("option");
    other.value = MOVIE_OTHER;
    other.textContent = "その他（自由入力）";
    select.appendChild(other);
  });

  // The <select> (or its paired free-text fallback) writes into the hidden #f-movie-N
  // input, which is what the generic text-field pipeline (sample text, export, storage)
  // actually reads — same pattern as #f-media.
  function syncMovieField(target) {
    const select = document.querySelector(`.movie-select[data-target="${target}"]`);
    const other = document.querySelector(`.movie-other[data-target="${target}"]`);
    const hidden = document.getElementById(`f-${target}`);
    const isOther = select.value === MOVIE_OTHER;
    other.style.display = isOther ? "" : "none";
    hidden.value = isOther ? other.value.trim() : select.value;
  }

  onFormInput((e) => {
    if (e.target.classList.contains("movie-select") || e.target.classList.contains("movie-other")) {
      syncMovieField(e.target.dataset.target);
    }
  });

  // A phone photo is several MB, which doesn't fit in localStorage (about 5MB, shared with the Tier pages), so nothing
  // typed after choosing one was saved. The frame is at most 128x190 (drawn at 2x), so 800px is plenty.
  const ICON_MAX = 800;
  async function shrinkImage(dataUrl, type) {
    const img = new Image();
    img.src = dataUrl;
    try {
      await img.decode();
    } catch (e) {
      return null; // not an image, or a format this browser can't show (HEIC etc.)
    }
    try {
      const scale = Math.min(1, ICON_MAX / Math.max(img.naturalWidth, img.naturalHeight));
      if (scale === 1 && dataUrl.length < 500000) return dataUrl;
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      return type === "image/jpeg" ? canvas.toDataURL("image/jpeg", 0.9) : canvas.toDataURL("image/png"); // PNG keeps transparency
    } catch (e) {
      return dataUrl;
    }
  }

  document.getElementById("f-icon").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const image = await shrinkImage(reader.result, file.type);
      if (!image) {
        e.target.value = "";
        return alert("この画像は読み込めませんでした。JPEGかPNGの画像を選んでください。");
      }
      setIcon(image);
      saveToStorage();
    };
    reader.readAsDataURL(file);
  });

  document.getElementById("icon-clear").addEventListener("click", clearIcon);

  onFormInput((e) => {
    if (e.target.name !== "theme") return;
    showTheme(e.target.value);
    saveToStorage();
  });

  // "追っている媒体" isn't a single text input — it's a set of checkboxes whose selection
  // gets joined into the hidden #f-media input so it can flow through the same generic
  // text-field pipeline (sample text, export hiding, storage) as every other field.
  onFormInput((e) => {
    if (!e.target.classList.contains("media-check")) return;
    const selected = [...document.querySelectorAll(".media-check:checked")].map((cb) => cb.value);
    document.getElementById("f-media").value = selected.join("・");
  });

  onFormInput(() => {
    updatePreview();
    saveToStorage();
  });

  document.getElementById("form-reset").addEventListener("click", () => {
    if (!confirm("入力内容をすべてリセットします。よろしいですか？")) return;
    closeEditor(); // its input has to be back in the form to be reset
    document.getElementById("card-form").reset();
    document.getElementById("f-media").value = ""; // reset() doesn't touch hidden inputs
    clearIcon();
    ["movie-1", "movie-2", "movie-3"].forEach(syncMovieField);
    showTheme("blue");
    setOrder(DEFAULT_ORDER);
    updatePreview();
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      /* nothing was saved */
    }
  });

  // Choices for 推しキャラ and 好きなエピソード (suggest.js). The inputs stay free text: the list only fills them in.
  const SUGGEST = { episodes: window.SUGGEST_EPISODES || [], characters: window.SUGGEST_CHARACTERS || [] };
  // full/half width, hiragana/katakana, spaces and brackets don't matter when searching
  const norm = (s) =>
    s.normalize("NFKC").toLowerCase().replace(/𠮷/gu, "吉")
      .replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
      .replace(/[\s・「」『』[\]()]/g, "");

  document.querySelectorAll("input[data-suggest]").forEach((input) => {
    const kind = input.dataset.suggest;
    const items = SUGGEST[kind].map(([name, note]) => ({ name, note, key: norm(name + note) }));
    if (!items.length) return;
    // For a pairing (新一×蘭) only the name being typed is matched and replaced.
    const split = (v) => (kind === "characters" ? v.match(/^(.*[×✕&＆、,/／])?(.*)$/s).slice(1) : ["", v]);

    const list = document.createElement("ul");
    list.className = "suggest";
    list.id = `${input.id}-list`;
    list.setAttribute("role", "listbox");
    list.hidden = true;
    input.after(list);
    input.parentElement.classList.add("has-suggest");
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", list.id);
    input.setAttribute("aria-expanded", "false");
    let active = -1;

    function close() {
      list.hidden = true;
      active = -1;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
    }
    function setActive(i) {
      const lis = list.children;
      if (lis[active]) lis[active].classList.remove("is-active");
      active = (i + lis.length) % lis.length;
      lis[active].classList.add("is-active");
      lis[active].scrollIntoView({ block: "nearest" });
      input.setAttribute("aria-activedescendant", lis[active].id);
    }
    function open(query) {
      const words = query.split(/[\s　]+/).map(norm).filter(Boolean);
      const hits = items.filter((it) => words.every((w) => it.key.includes(w)));
      active = -1;
      input.removeAttribute("aria-activedescendant");
      if (!hits.length) return close();
      list.replaceChildren(
        ...hits.map((it, i) => {
          const li = document.createElement("li");
          li.id = `${list.id}-${i}`;
          li.setAttribute("role", "option");
          li.dataset.name = it.name;
          li.textContent = it.name;
          if (it.note) li.append(Object.assign(document.createElement("small"), { textContent: it.note }));
          return li;
        })
      );
      list.hidden = false;
      list.scrollTop = 0;
      input.setAttribute("aria-expanded", "true");
    }
    let composing = false;
    input.addEventListener("compositionstart", () => (composing = true));
    input.addEventListener("compositionend", () => (composing = false));
    function choose(li) {
      const name = li.dataset.name;
      if (composing) input.blur(); // settle unconfirmed Japanese input first, or it could be added after the name
      input.value = (split(input.value)[0] || "") + name;
      input.dispatchEvent(new Event("input", { bubbles: true })); // preview and saving
      close();
    }

    input.addEventListener("focus", () => open("")); // everything, so it can be browsed like a menu
    input.addEventListener("click", () => list.hidden && open(""));
    input.addEventListener("input", () => open(split(input.value)[1]));
    input.addEventListener("blur", close);
    input.addEventListener("keydown", (e) => {
      if (e.isComposing) return; // Enter / arrows belong to the Japanese input while converting
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (list.hidden) open("");
        if (!list.hidden) setActive(e.key === "ArrowDown" ? active + 1 : active < 0 ? -1 : active - 1);
      } else if (e.key === "Enter" && !list.hidden && active >= 0) {
        e.preventDefault();
        choose(list.children[active]);
      } else if (e.key === "Escape") close();
    });
    list.addEventListener("mousedown", (e) => e.preventDefault()); // keep the focus, so blur doesn't close it before the click
    list.addEventListener("click", (e) => {
      const li = e.target.closest("li");
      if (li) choose(li);
    });
  });

  const previewScroll = document.querySelector(".preview-scroll");
  const cardEl = document.getElementById("card");

  // ---- moving a box on the card by its grip. While it moves only the CSS order changes (taking the box out of the page
  // would end the touch); the real order is set when it is let go.
  [...sectionGrid.children].forEach((box) => {
    const grip = document.createElement("span");
    grip.className = "card-grip";
    grip.setAttribute("aria-hidden", "true"); // the ▲▼ list in the form does the same from the keyboard
    box.prepend(grip);
    let order = null; // the boxes in their order so far, while this one is moving
    let under = null; // the box last changed places with: nothing more happens until the finger leaves it
    let y = 0;
    let x = 0;
    let timer = 0;

    const show = () => {
      order.forEach((b, i) => (b.style.order = i));
      fillRows(order);
      syncCardScale();
    };
    function step() {
      const hit = order.find((b) => {
        const r = b.getBoundingClientRect();
        return r.height && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      });
      if (!hit || hit === box) under = null;
      else if (hit !== under) {
        under = hit;
        const to = order.indexOf(hit);
        order.splice(order.indexOf(box), 1);
        order.splice(to, 0, box);
        show();
      }
      const edge = 70;
      if (y > innerHeight - edge) scrollBy(0, 8);
      else if (y < edge) scrollBy(0, -8);
    }
    function finish(keep) {
      if (!order) return;
      const ids = order.map((b) => b.id);
      clearInterval(timer);
      order.forEach((b) => (b.style.order = ""));
      order = null;
      box.classList.remove("is-moved");
      previewScroll.classList.remove("is-moving");
      if (keep) {
        setOrder(ids);
        saveToStorage();
      } else fillRows();
      syncCardScale();
    }
    grip.addEventListener("pointerdown", (e) => {
      if (e.button || order) return;
      e.preventDefault();
      closeEditor();
      grip.setPointerCapture(e.pointerId);
      order = [...sectionGrid.children];
      under = null;
      ({ clientX: x, clientY: y } = e);
      box.classList.add("is-moved");
      previewScroll.classList.add("is-moving");
      timer = setInterval(step, 30); // also scrolls on while the finger rests at an edge
    });
    grip.addEventListener("pointermove", (e) => {
      if (order) ({ clientX: x, clientY: y } = e);
    });
    grip.addEventListener("pointerup", () => {
      if (order) step();
      finish(true);
    });
    grip.addEventListener("pointercancel", () => finish(false));
  });

  // ---- writing straight on the card: tapping a field lays its own form input over it. The input is moved, not copied,
  // so choices, saving and the live card work exactly as they do in the form.
  const EDITABLE = "[data-field], #box-post-style, #box-likes, #box-free";
  const editTargets = () => [...document.querySelectorAll("#card :is([data-field], #box-post-style, #box-likes, #box-free)")]
    .filter((el) => el.getClientRects().length)
    .map((el) => el.dataset.field || el.id.replace("box-", ""));
  let editing = null; // { id, block, home }

  function closeEditor() {
    if (!editing) return;
    const { block, home } = editing;
    editing = null; // first: moving the focused input fires focusout
    home.replaceWith(block);
    editor.hidden = true;
  }

  function placeEditor() {
    if (!editing) return;
    const panel = editor.parentElement.getBoundingClientRect();
    const at = previewEl(editing.id).getBoundingClientRect();
    const long = !!editor.querySelector("textarea");
    const width = Math.min(panel.width, Math.max(at.width + 16, long ? 280 : 240));
    editor.style.width = `${width}px`;
    if (long) editor.querySelector("textarea").style.minHeight = `${Math.max(96, at.height + 16)}px`;
    const left = Math.max(0, Math.min(at.left - panel.left - 8, panel.width - width));
    const top = at.top - panel.top + (long || editing.id === "media" ? -8 : (at.height - editor.offsetHeight) / 2);
    editor.style.left = `${left}px`;
    editor.style.top = `${top}px`;
  }

  function openEditor(id) {
    if (editing?.id === id) return;
    closeEditor();
    const block = checkEl(id).closest(".field-block");
    const home = document.createElement("div"); // keeps its place in the form, so nothing there jumps
    home.className = "field-block";
    home.style.height = `${block.offsetHeight}px`;
    block.replaceWith(home);
    editor.append(block);
    editor.hidden = false;
    editing = { id, block, home };
    placeEditor();
    const input = [...block.querySelectorAll("textarea, select, input:not([type=hidden])")]
      .filter((el) => el.getClientRects().length).pop();
    input.focus({ preventScroll: true }); // in the same tap, or phones don't open the keyboard
    if (input.value && input.setSelectionRange && input.type !== "checkbox") input.setSelectionRange(input.value.length, input.value.length);
    if (input.tagName === "SELECT") {
      try {
        input.showPicker();
      } catch (e) {
        /* older browsers: one more tap opens it */
      }
    }
    editor.scrollIntoView({ block: "nearest" });
  }

  cardEl.addEventListener("click", (e) => {
    if (e.target.closest(".card-grip")) return;
    if (e.target.closest(".box-icon")) return document.getElementById("f-icon").click();
    const el = e.target.closest(EDITABLE);
    const box = e.target.closest(".section-grid > .box"); // a tap on a heading
    const id = el ? el.dataset.field || el.id.replace("box-", "") : box && boxMembers[box.id].find(isChecked);
    if (id) openEditor(id);
  });
  document.addEventListener("click", (e) => {
    const path = e.composedPath(); // a chosen suggestion is already gone from the page by now
    if (!editing || path.includes(editor)) return;
    if (!path.some((el) => el === cardEl) || !e.target.closest(`${EDITABLE}, .section-grid > .box`)) closeEditor();
  });
  editor.addEventListener("click", (e) => {
    const list = e.composedPath().find((el) => el.classList?.contains("suggest"));
    if (list && editing.id.startsWith("episode-")) closeEditor();
  });
  editor.addEventListener("focusout", (e) => {
    if (e.relatedTarget && !editor.contains(e.relatedTarget)) closeEditor();
  });
  editor.addEventListener("change", (e) => {
    if (e.target.tagName !== "SELECT") return;
    if (e.target.value === MOVIE_OTHER) editor.querySelector(".movie-other").focus();
    else closeEditor();
  });
  editor.addEventListener("keydown", (e) => {
    if (e.isComposing || e.defaultPrevented) return; // Japanese input, or a suggestion being chosen
    if (e.key === "Escape" || (e.key === "Enter" && e.target.matches("input"))) {
      e.preventDefault();
      closeEditor();
    } else if (e.key === "Tab") {
      const inputs = [...editor.querySelectorAll("textarea, select, input:not([type=hidden])")].filter((el) => el.getClientRects().length);
      if (e.target !== inputs.at(e.shiftKey ? 0 : -1)) return;
      const ids = editTargets();
      const next = ids[ids.indexOf(editing.id) + (e.shiftKey ? -1 : 1)];
      e.preventDefault();
      if (next) return openEditor(next);
      closeEditor();
      document.getElementById("download-btn").focus();
    }
  });
  onFormInput(placeEditor); // after the card was redrawn: the field may have moved
  window.addEventListener("resize", placeEditor);

  // The card keeps its full desktop structure at every screen size; on a narrow
  // viewport it's shrunk visually via CSS transform instead of being reflowed, so
  // the on-screen preview always looks like the real (2-column) output. The wrapper
  // is resized to match the scaled footprint so it doesn't leave dead space.
  function syncCardScale() {
    const available = previewScroll.parentElement.clientWidth;
    const natural = 700;
    const scale = available > 0 ? Math.min(1, available / natural) : 1;
    if (scale < 1) {
      cardEl.style.transform = `scale(${scale})`;
      const naturalHeight = cardEl.offsetHeight;
      previewScroll.style.width = `${Math.round(natural * scale)}px`;
      previewScroll.style.height = `${Math.round(naturalHeight * scale)}px`;
      previewScroll.classList.add("is-scaled");
    } else {
      cardEl.style.transform = "";
      previewScroll.style.width = "";
      previewScroll.style.height = "";
      previewScroll.classList.remove("is-scaled");
    }
  }
  window.addEventListener("resize", syncCardScale);
  // Beside the form the panel is stuck so that its bottom (the save buttons) never leaves the window.
  const panelEl = document.querySelector(".preview-panel");
  const stickPanel = () => panelEl.style.setProperty("--panel-top", `${Math.min(16, innerHeight - panelEl.offsetHeight)}px`);
  new ResizeObserver(stickPanel).observe(panelEl);
  window.addEventListener("resize", stickPanel);
  window.addEventListener("orientationchange", syncCardScale);

  // The saved image is drawn apart from the page, so the web font has to be handed over with it, or the letters come out
  // in the phone's own font. Google splits the font into ~120 pieces per weight: only the pieces this card uses are taken.
  const FONT_URL = document.querySelector('link[href*="fonts.googleapis.com/css2"]').href;
  const fontPieces = new Map(); // url -> data URL
  let fontFaces = null;
  async function getFontFaces() {
    const res = await fetch(FONT_URL);
    if (!res.ok) throw new Error(`font css ${res.status}`);
    return [...(await res.text()).matchAll(/@font-face\s*{[^}]*}/g)].map(([css]) => ({
      css,
      url: css.match(/url\(([^)]+)\)/)[1],
      weight: Number(css.match(/font-weight:\s*(\d+)/)[1]),
      ranges: [...(css.match(/unicode-range:([^;}]+)/)?.[1] || "U+0-10FFFF").matchAll(/U\+([0-9a-f]+)(?:-([0-9a-f]+))?/gi)]
        .map((m) => [parseInt(m[1], 16), parseInt(m[2] || m[1], 16)]),
    }));
  }
  async function cardFontCss() {
    const used = { 500: new Set(), 700: new Set(), 800: new Set() };
    const walker = document.createTreeWalker(cardEl, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const w = Number(getComputedStyle(walker.currentNode.parentElement).fontWeight);
      const set = used[w <= 500 ? 500 : w <= 700 ? 700 : 800];
      for (const ch of walker.currentNode.data) set.add(ch.codePointAt(0));
    }
    fontFaces ||= await getFontFaces();
    const faces = fontFaces.filter((f) => [...used[f.weight]].some((c) => f.ranges.some(([a, b]) => c >= a && c <= b)));
    const css = await Promise.all(faces.map(async (f) => {
      if (!fontPieces.has(f.url)) {
        const res = await fetch(f.url);
        if (!res.ok) throw new Error(`font ${res.status}`);
        const blob = await res.blob();
        fontPieces.set(f.url, await new Promise((done, fail) => {
          const reader = new FileReader();
          reader.onload = () => done(reader.result);
          reader.onerror = fail;
          reader.readAsDataURL(blob);
        }));
      }
      return f.css.replace(f.url, fontPieces.get(f.url));
    }));
    return css.join("\n");
  }
  // Offline or too slow: the image is still made, in the device's own font.
  const fontCssOrNothing = () =>
    Promise.race([cardFontCss(), new Promise((_, fail) => setTimeout(fail, 5000, new Error("font timeout")))]).catch((e) => {
      console.warn("saved without the web font", e);
      return "";
    });
  // Safari (every browser on an iPhone) draws before the font and pictures inside the image are ready; a repeat has them.
  const DRAW_TIMES = /^((?!chrome|android).)*safari/i.test(navigator.userAgent) ? 3 : 1;

  // html-to-image rounds every font size down (13.6px -> 12.9px), but only values ending in "px": a space after it keeps
  // the size. Half a percent is taken off so a word that fits its box exactly can't wrap from rounding.
  async function withRealFontSizes(draw) {
    const proto = CSSStyleDeclaration.prototype;
    const original = proto.getPropertyValue;
    proto.getPropertyValue = function (name) {
      const value = original.call(this, name);
      return name === "font-size" && value.endsWith("px") ? `${(parseFloat(value) * 0.995).toFixed(2)}px ` : value;
    };
    try {
      return await draw();
    } finally {
      proto.getPropertyValue = original;
    }
  }

  // Shared by both buttons: renders the card to PNG and triggers a browser download.
  // Returns true on success so callers (like the X button) know whether to continue.
  async function downloadCardImage() {
    const card = document.getElementById("card");
    const prevTransform = card.style.transform;
    const prevWidth = card.style.width;
    const prevHeight = card.style.height;
    const fontEmbedCSS = await fontCssOrNothing(); // before the samples are hidden, so the card doesn't blink while waiting
    try {
      setExportMode(true);
      // Capture at true, unscaled size regardless of how small it's shown on-screen.
      card.style.transform = "";
      // Some mobile browsers lay the card out at a fractional CSS size. If left
      // fractional, html-to-image scales its internal SVG render onto the pixelRatio
      // canvas by a non-integer factor, which resamples a single seam row/column
      // (border blended with white) into the border on export. Snapping both
      // dimensions to whole pixels, and passing them explicitly, keeps the scale a
      // clean x2 and avoids that seam.
      const rect = card.getBoundingClientRect();
      const exportWidth = Math.round(rect.width);
      const exportHeight = Math.round(rect.height);
      card.style.width = `${exportWidth}px`;
      card.style.height = `${exportHeight}px`;
      const options = {
        pixelRatio: 2,
        cacheBust: true,
        fontEmbedCSS,
        filter: (node) => !node.classList?.contains("card-grip"),
        width: exportWidth,
        height: exportHeight,
      };
      const draw = () => htmlToImage.toPng(card, options);
      let dataUrl;
      for (let i = 0; i < DRAW_TIMES; i++) dataUrl = await (fontEmbedCSS ? withRealFontSizes(draw) : draw());
      const link = document.createElement("a");
      const safeName = formEl("name").value.trim().replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, "_");
      const d = new Date();
      const dateStr = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
      link.download = safeName
        ? `conan_profile_card_${safeName}_${dateStr}.png`
        : `conan_profile_card_${dateStr}.png`;
      link.href = dataUrl;
      link.click();
      return true;
    } catch (err) {
      console.error(err);
      alert("画像の生成に失敗しました。もう一度お試しください。");
      return false;
    } finally {
      card.style.transform = prevTransform;
      card.style.width = prevWidth;
      card.style.height = prevHeight;
      setExportMode(false);
    }
  }

  async function onDownload(e) {
    const btn = e.currentTarget;
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = "画像を生成中...";
    await downloadCardImage();
    btn.disabled = false;
    btn.textContent = label;
  }

  async function onPostX(e) {
    const btn = e.currentTarget;
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = "画像を生成中...";
    const ok = await downloadCardImage();
    btn.disabled = false;
    btn.textContent = label;
    if (!ok) return;
    const title = isChecked("title") ? formEl("title").value.trim() : "";
    const tweetText = (title ? `称号は【${title}】！\n` : "") + "名探偵コナン自己紹介カードを作りました！ #コナン自己紹介カードメーカー #名探偵コナン好きな人と繋がりたい #コナクラさんと繋がりたい";
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`, "_blank", "noopener");
  }

  document.getElementById("download-btn").addEventListener("click", onDownload);
  document.getElementById("post-x-btn").addEventListener("click", onPostX);

  function showTab(tab) {
    document.querySelectorAll(".mobile-tab").forEach((b) => b.classList.toggle("is-active", b.dataset.tab === tab));
    document.body.dataset.mobileTab = tab;
    // The preview panel is width:0 while its tab is hidden (display:none), so the
    // scale can only be measured correctly once switching in makes it visible.
    if (tab === "preview") syncCardScale();
  }
  document.querySelectorAll(".mobile-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      showTab(btn.dataset.tab);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  // For 推理モード (quiz.js), which fills in the same form one question at a time.
  window.ConanCard = {
    MOVIE_TITLES,
    norm,
    themes,
    showTab,
    onDownload,
    onPostX,
    get: (id) => (isChecked(id) ? formEl(id).value.trim() : ""),
    media: () => [...document.querySelectorAll(".media-check:checked")].map((cb) => cb.value),
    set(values) {
      Object.entries(values).forEach(([id, value]) => {
        if (id === "theme") {
          showTheme(value);
          return;
        }
        if (id === "media") {
          document.querySelectorAll(".media-check").forEach((cb) => (cb.checked = value.includes(cb.value)));
          value = value.join("・");
        }
        formEl(id).value = value;
        if (id.startsWith("movie-")) showMovie(id, value);
        if (value) checkEl(id).checked = true;
      });
      updatePreview();
      saveToStorage();
    },
    // A copy of the card as it would be saved (without the grey samples).
    finished() {
      setExportMode(true);
      const copy = cardEl.cloneNode(true);
      setExportMode(false);
      return copy;
    },
  };

  updateDate();
  showTheme("blue");
  loadFromStorage();
  // Open in two tabs: take over what the other tab saved, or the next change here would write our older card over it.
  window.addEventListener("storage", (e) => {
    if (e.key !== STORAGE_KEY || !e.newValue) return;
    removeIconImage(); // clearIcon() would save our older card first
    loadFromStorage();
    updatePreview();
  });
  applyCardOrder();
  updatePreview();
  syncCardScale();
  document.body.classList.add("is-ready"); // see .is-ready in style.css
})();
