// 推理モード: asks one question at a time and fills in the same form as the 入力 tab (through window.ConanCard).
(() => {
  const api = window.ConanCard;
  const KEY = "conan-profile-card:quiz";
  const MAX_PICKS = 6; // more would take too many duels
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? Math.min(ms, 80) : ms));

  const h = (tag, props = {}, ...kids) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...kids);
    return el;
  };
  const shuffle = (list) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // ---------- questions ----------
  // chips: tap answers. draft: turns the chosen chips into a sentence the user can edit.
  const MET = {
    テレビ: "テレビアニメを見たのがきっかけ", 単行本: "単行本を読んだのがきっかけ", 映画: "映画を見たのがきっかけ",
    家族: "家族の影響で見はじめたのがきっかけ", 友達: "友達に勧められたのがきっかけ", 配信: "動画配信で見たのがきっかけ",
    ゲーム: "ゲームで知ったのがきっかけ", 気づいたら: "気づいたら好きになっていました",
  };
  const HOOK = { 推理: "推理のおもしろさ", キャラ: "キャラクターの魅力", 恋愛: "恋の行方", 黒の組織: "黒の組織との対決", アクション: "派手なアクション", 音楽: "音楽のかっこよさ" };

  // "・" is part of some names (ジェイムズ・ブラック), so 推し are separated by "、".
  const people = () => api.get("oshi-name").split("、").map((s) => s.trim()).filter(Boolean);

  const STEPS = [
    { id: "name", at: "name", q: "まずは、お名前を。", type: "inputs", fields: [["name", "名前", 30], ["xid", "X ID", 30]] },
    { id: "about", at: "age", q: "よければ、あなたのことをもう少し。", type: "inputs", fields: [["age", "年齢", 20], ["gender", "性別", 10], ["location", "地域", 20]] },
    { id: "media", at: "media", q: "コナンを、何で追っていますか？", type: "chips", multi: true, chips: ["本誌", "単行本", "TVアニメ", "映画", "カードゲーム"],
      start: () => api.media(), save: (v) => ({ media: v }) },
    { id: "history", at: "history", q: "コナン歴は、どのくらいですか？", type: "chips", chips: ["1年未満", "1〜3年", "4〜9年", "10年以上", "20年以上", "生まれた時から"],
      start: () => [api.get("history")], save: ([v]) => ({ history: v }) },
    { id: "trigger", at: "trigger", q: "コナンとの出会いを、詳しく。", type: "draft", field: "trigger", max: 200, rows: [{ chips: Object.keys(MET) }, { chips: Object.keys(HOOK), multi: true }],
      draft: ([met, hook]) => {
        const end = hook.length ? `${hook.map((k) => HOOK[k]).join("と")}にハマりました。` : "";
        if (!met.length) return end;
        const m = MET[met[0]];
        return (/ました$/.test(m) ? `${m}。` : `${m}です。`) + end;
      } },
    { id: "oshi", at: "oshi-name", q: "気になる人物は？", type: "people", items: () => window.SUGGEST_CHARACTERS || [] },
    { id: "why", at: "oshi-comment", q: () => {
        const names = people();
        return `${names.length === 1 ? names[0] : names.length ? "この人たち" : "推し"}の、どこに惹かれましたか？`;
      }, type: "draft", field: "oshi-comment", max: 400,
      rows: [{ chips: ["頭の良さ", "強さ", "優しさ", "かっこよさ", "かわいさ", "ギャップ", "生き様", "一途なところ", "セリフ", "声", "ミステリアスなところ", "全部"], multi: true }],
      draft: ([v]) => (!v.length ? "" : v.includes("全部") ? "全部好きです！" : `${v.join("と")}に惹かれました。`) },
    { id: "movies", at: "movie-1", q: "好きな映画を、1位から順に。", type: "picks", items: () => api.MOVIE_TITLES.map((t, i) => [t, `第${i + 1}作`]), fields: ["movie-1", "movie-2", "movie-3"] },
    { id: "episodes", at: "episode-1", q: "忘れられない事件を、1位から。", type: "picks", search: true, items: () => window.SUGGEST_EPISODES || [], fields: ["episode-1", "episode-2", "episode-3"] },
    { id: "posts", at: "post-style", q: "普段は、何を投稿していますか？", type: "draft", field: "post-style", max: 300,
      rows: [{ chips: ["感想", "考察", "イラスト", "小説", "グッズ", "聖地巡礼", "コスプレ", "実況", "日常", "見る専"], multi: true }],
      draft: ([v]) => {
        const made = v.filter((x) => x !== "見る専");
        return made.length ? `${made.join("・")}の投稿が中心です。` : v.length ? "見る専です。" : "";
      } },
    { id: "likes", at: "likes", q: "コナン以外で、好きなものは？", type: "draft", field: "likes", max: 300,
      rows: [{ chips: ["推理小説", "アニメ・漫画", "ゲーム", "音楽", "映画", "旅行", "カフェめぐり", "スポーツ", "料理", "お菓子", "猫", "犬"], multi: true }], draft: ([v]) => v.join("\n") },
    { id: "free", at: "free", q: "最後に、言っておきたいことは？", type: "draft", field: "free", max: 600,
      rows: [{ chips: ["フォローお気軽に", "無言フォローOK", "リプ歓迎", "同担歓迎", "同担はごめんなさい", "ネタバレに配慮します", "のんびり浮上します"], multi: true, not: ["同担歓迎", "同担はごめんなさい"] }],
      draft: ([v], [{ chips }]) => chips.filter((x) => v.includes(x)).map((x) => (x === "フォローお気軽に" ? "フォローお気軽にどうぞ！" : x)).join(" ／ ") },
    { id: "theme", at: null, q: "カードの色は？", type: "theme" },
  ];

  // What the detective says after an answer.
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  function reply(step, v) {
    if (step === "name") return api.get("name") ? `${api.get("name")}さん、ですね。` : "";
    if (step === "history") return { "1年未満": "これは、期待の新人だ。", "20年以上": "大ベテランじゃないですか。", 生まれた時から: "筋金入りですね。" }[v[0]] || "なるほど。";
    if (step === "media" && v.length === 5) return "全部ですか。これは手ごわい。";
    if (step === "oshi") return people().length > 1 ? `${people().length}人も。気が多いですね。` : `${people()[0]}ですか。わかります。`;
    if (step === "movies") return `『${api.get("movie-1")}』が1位、と。`;
    if (step === "episodes") return "その事件は、よく覚えています。";
    if (step === "posts" && v?.[0]?.includes("見る専")) return "張り込みタイプですね。";
    return pick(["なるほど。", "なるほど、手がかりになりそうです。", "興味深い答えです。", "ふむふむ。", "つながってきました。"]);
  }

  // ---------- 称号 ----------
  // Nothing here may give away who a character really is.
  const BY_OSHI = {
    江戸川コナン: "小さな名探偵の助手", 工藤新一: "東の名探偵の同級生", 毛利蘭: "空手部の応援団長", 毛利小五郎: "毛利探偵事務所の居候", 灰原哀: "阿笠邸の常連客", 阿笠博士: "発明品のお試し係",
    安室透: "ポアロの指定席の主", 榎本梓: "ポアロの指定席の主", 沖矢昴: "肉じゃがのおすそ分け待ち", 赤井秀一: "700ヤード先の目撃者", 怪盗キッド: "予告状コレクター", 服部平次: "西の名探偵の相棒", 遠山和葉: "西の名探偵の応援団",
    脇田兼則: "いろは寿司の常連", 鈴木園子: "鈴木財閥のお友達", 京極真: "空手部の応援団長", 鈴木次郎吉: "怪盗キッド捕獲作戦の一員", 中森銀三: "怪盗キッド捕獲作戦の一員", 世良真純: "女子高生探偵の相棒", 小林澄子: "1年B組の副担任", 若狭留美: "1年B組の保護者",
    沖野ヨーコ: "沖野ヨーコの親衛隊", 妃英理: "法曹界の女王の秘書", 工藤有希子: "往年の大女優の大ファン", 工藤優作: "闇の男爵の編集担当", ベルモット: "秘密を着飾る人", ジン: "黒い車の目撃者", ウォッカ: "黒い車の目撃者",
  };
  const GROUPS = {
    少年探偵団の名誉団員: ["吉田歩美", "小嶋元太", "円谷光彦"],
    捜査一課の差し入れ係: ["目暮十三", "高木渉", "千葉和伸", "佐藤美和子", "白鳥任三郎", "宮本由美", "三池苗子", "松本清長", "トメさん", "黒田兵衛"],
    県警めぐりの達人: ["山村ミサオ", "横溝参悟", "横溝重悟", "大和敢助", "上原由衣", "諸伏高明", "萩原千速", "服部平蔵", "遠山銀司郎", "大滝悟郎", "綾小路文麿"],
    警察学校組の見守り役: ["松田陣平", "萩原研二", "伊達航", "諸伏景光"],
    FBIの捜査協力者: ["ジョディ", "アンドレ・キャメル", "ジェイムズ・ブラック"],
    関西の事件の証人: ["大岡紅葉", "伊織無我", "沖田総司", "服部静華"],
  };
  const BY_ANSWER = {
    media: { 本誌: "水曜日の早起き探偵", 単行本: "単行本の番人", TVアニメ: "土曜18時の住人", 映画: "映画館の常連", カードゲーム: "切り札を隠し持つ探偵" },
    history: { "1年未満": "期待の新人探偵", "10年以上": "米花町の住民", "20年以上": "米花町の生き字引", 生まれた時から: "生まれながらの名探偵" },
    trigger: { 推理: "犯人はもうわかった人", 恋愛: "恋の行方の張り込み班", 黒の組織: "黒の組織を追う者", アクション: "爆発を見届ける者", 音楽: "メインテーマで目覚める人", 家族: "探偵一家の一員" },
    why: { ギャップ: "ギャップに弱い目撃者", 声: "声だけで犯人がわかる人", 全部: "推しに心を盗まれた人" },
    posts: { 感想: "現場からの報告者", 考察: "夜ふかし考察班長", イラスト: "現場検証スケッチ係", 小説: "裏の事件簿の作者", グッズ: "証拠品コレクター", 聖地巡礼: "米花町の観光案内人", コスプレ: "変装の名人", 実況: "現場からの中継担当", 見る専: "張り込みのプロ" },
    likes: { 猫: "猫を連れた安楽椅子探偵", 犬: "警察犬のお友達", カフェめぐり: "喫茶店の安楽椅子探偵", 推理小説: "ホームズの弟子" },
  };
  function titles() {
    const oshi = api.get("oshi-name");
    const out = [];
    Object.entries(BY_OSHI).forEach(([name, t]) => oshi.includes(name) && out.push(t));
    Object.entries(GROUPS).forEach(([t, names]) => names.some((n) => oshi.includes(n)) && out.push(t));
    Object.entries(BY_ANSWER).forEach(([step, map]) => [state.said[step] || []].flat(2).forEach((v) => map[v] && out.push(map[v])));
    if ((state.said.media || []).length === 5) out.push("全媒体を制覇した情報通");
    return out.length ? shuffle(new Set(out)) : ["謎に包まれた人物", "謎だらけの依頼人", "素性を隠した目撃者"];
  }

  // ---------- state ----------
  // said: chosen chips per question. picks: candidates for the two Top3s. duel: choices made so far in the current one.
  // typed: answers not confirmed yet, so closing or going back loses nothing.
  const fresh = () => ({ step: 0, said: {}, picks: {}, typed: {}, duel: null, noTitle: false, done: false });
  let state = fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && STEPS[saved.step]) state = { ...fresh(), ...saved };
  } catch (e) {
    /* nothing saved, or the browser blocks it */
  }
  const remember = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      /* the quiz still works, it just can't be resumed */
    }
  };

  // `base` is what the card had at that time: if it was changed in the 入力 tab since, the card wins.
  const keep = (step, base, data) => {
    state.typed[step.id] = { base, data };
    remember();
  };
  const kept = (step, base) => (state.typed[step.id]?.base === base ? state.typed[step.id].data : null);

  // Top 3 of `list` from the answers so far (true = the first one won). Returns the next pair to ask about, or the result.
  function rank(list, answers) {
    const top = [];
    let n = 0;
    for (const item of list) {
      let lo = 0, hi = top.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (n === answers.length) return { pair: [item, top[mid]] };
        if (answers[n++]) hi = mid;
        else lo = mid + 1;
      }
      top.splice(lo, 0, item);
      top.length = Math.min(top.length, 3);
    }
    return { top };
  }

  // ---------- screen ----------
  const openBtn = document.getElementById("quiz-open");
  const bar = h("i");
  const back = h("button", { type: "button", className: "quiz-icon", textContent: "‹", ariaLabel: "戻る" });
  const close = h("button", { type: "button", className: "quiz-icon", textContent: "×", ariaLabel: "閉じる" });
  const peek = h("div", { className: "quiz-peek", ariaHidden: "true" });
  const says = h("p");
  const question = h("h2", { tabIndex: -1 });
  const tray = h("div", { className: "quiz-tray" });
  const body = h("div", { className: "quiz-body" });
  const written = h("div", { className: "quiz-draft" }); // stays in view while the chips scroll
  const foot = h("div", { className: "quiz-foot" });
  const root = h("div", { className: "quiz", hidden: true, ariaModal: "true", ariaLabel: "推理" },
    h("div", { className: "quiz-top" }, back, h("div", { className: "quiz-bar" }, bar), close), peek, h("div", { className: "quiz-ask" }, says, question), tray, body, written, foot);
  root.setAttribute("role", "dialog");
  document.body.append(root);

  let busy = false;
  let shown = 0; // goes up with every screen, so a delayed step can tell it was left

  const stripIds = (card) => {
    card.querySelectorAll("[id]").forEach((el) => {
      if (el.id.startsWith("box-")) el.dataset.box = el.id;
      el.removeAttribute("id");
    });
    card.removeAttribute("id");
    card.style.transform = "";
    return card;
  };

  // The card in the little window: unanswered parts are ？？？ until the end.
  function drawPeek(at, isNew) {
    const old = peek.querySelector(".card");
    const card = document.getElementById("card").cloneNode(true);
    card.querySelectorAll("[id^='v-']").forEach((el) => {
      const id = el.id.slice(2);
      if (id === "date") return;
      el.dataset.value = id;
      const value = api.get(id);
      const secret = () => h(el.tagName === "UL" ? "li" : "span", { className: "is-secret", textContent: "？？？" });
      el.classList.remove("is-sample");
      if (!value) el.replaceChildren(secret());
      const field = el.closest("[data-field]");
      if (field) field.style.display = "";
      const box = el.closest(".section-grid > .box");
      if (box) box.style.display = "";
      if (isNew && value && isNew.includes(id)) el.classList.add("is-new");
    });
    stripIds(card);
    if (old) card.style.transform = old.style.transform;
    peek.replaceChildren(card);
    if (!peek.clientWidth) return;
    const W = peek.clientWidth, H = peek.clientHeight;
    let x = 0, y = 0, s = W / 700;
    const target = at && (card.querySelector(`[data-field="${at}"]`) || card.querySelector(`[data-box="box-${at}"]`));
    if (target) {
      const box = target.closest(".box") || target;
      const zero = card.getBoundingClientRect();
      const now = zero.width / card.offsetWidth; // the old scale, still applied
      const rel = (r) => ({ x: (r.left - zero.left) / now, y: (r.top - zero.top) / now, w: r.width / now, h: r.height / now });
      const b = rel(box.getBoundingClientRect()), t = rel(target.getBoundingClientRect());
      s = Math.min(1.25, W / (b.w + 20));
      x = Math.max(0, Math.min(b.x + b.w / 2 - W / s / 2, 700 - W / s));
      y = b.h + 16 <= H / s ? b.y + b.h / 2 - H / s / 2 : Math.max(b.y - 8, Math.min(t.y + t.h / 2 - H / s / 2, b.y + b.h + 8 - H / s));
    }
    card.getBoundingClientRect(); // start the move from the old position
    card.style.transform = `scale(${s}) translate(${-x}px, ${-y}px)`;
  }

  const chip = (label, on, onTap, note) => {
    const el = h("button", { type: "button", className: "quiz-chip" }, label);
    if (note) el.append(h("small", { textContent: note }));
    el.setAttribute("aria-pressed", on);
    el.addEventListener("click", () => busy || onTap(el));
    return el;
  };
  const button = (className, textContent, onTap) => {
    const el = h("button", { type: "button", className, textContent });
    el.addEventListener("click", (e) => busy || onTap(e));
    return el;
  };

  // Writes the answer on the card, stamps it, then moves on.
  async function answer(values, said) {
    const step = STEPS[state.step];
    if (said !== undefined) state.said[step.id] = said;
    delete state.typed[step.id];
    const filled = Object.entries(values).filter(([, v]) => v && v.length).map(([id]) => id);
    api.set(values);
    busy = true;
    document.activeElement?.blur?.();
    root.classList.remove("is-typing");
    drawPeek(step.at, filled);
    if (filled.length) {
      peek.append(h("div", { className: "quiz-stamp", textContent: "手がかり" }));
      navigator.vibrate?.(15);
      await wait(650);
    }
    busy = false;
    if (root.hidden) return next(filled.length ? reply(step.id, said) : "", true);
    next(filled.length ? reply(step.id, said) : "");
  }

  function next(line = "", quiet) {
    state.duel = null;
    if (state.step === STEPS.length - 1) {
      state.done = true;
      remember();
      if (!quiet) finish();
      return;
    }
    state.step++;
    remember();
    if (!quiet) show(line);
  }

  function goBack() {
    if (busy) return;
    if (state.duel) {
      if (state.duel.answers.length) state.duel.answers.pop();
      else state.duel = null;
    } else if (state.done) state.done = false;
    else if (state.step) state.step--;
    remember();
    show("");
  }

  function show(line) {
    shown++;
    root.classList.remove("is-end", "is-typing");
    foot.classList.remove("is-end");
    const step = STEPS[state.step];
    bar.style.width = `${(state.step / STEPS.length) * 100}%`;
    back.disabled = !state.step && !state.duel;
    says.textContent = line;
    question.textContent = typeof step.q === "function" ? step.q() : step.q;
    tray.replaceChildren();
    body.replaceChildren();
    written.replaceChildren();
    foot.replaceChildren();
    body.scrollTop = 0;
    drawPeek(step.at);
    if (step.type === "picks" && state.duel) duel(step);
    else SCREENS[step.type](step);
    question.focus({ preventScroll: true });
  }

  const skip = () => button("quiz-skip", "パスする", () => next("では、次の質問を。"));
  const footer = (onNext) => {
    const go = button("quiz-next", "答える", onNext);
    foot.append(skip(), go);
    return go;
  };

  const SCREENS = {
    inputs(step) {
      const saved = step.fields.map(([id]) => api.get(id));
      const base = saved.join("\n");
      const start = kept(step, base) || saved;
      const els = step.fields.map(([, label, max], i) => {
        const el = h("input", { type: "text", className: "quiz-input", placeholder: label, ariaLabel: label, maxLength: max, value: start[i], autocomplete: "off", enterKeyHint: "next" });
        el.addEventListener("input", () => {
          sync();
          keep(step, base, els.map((x) => x.value));
        });
        return el;
      });
      els.forEach((el, i) =>
        el.addEventListener("keydown", (e) => {
          if (e.key !== "Enter" || e.isComposing) return;
          if (els[i + 1]) els[i + 1].focus();
          else if (!go.disabled) go.click();
        })
      );
      body.append(...els);
      // Left empty before and now: not sent, so what is written but switched off in the 入力 tab stays.
      const go = footer(() => answer(Object.fromEntries(step.fields.map(([id], i) => [id, els[i].value.trim()]).filter(([, v], i) => v || saved[i]))));
      function sync() {
        go.disabled = els.every((el) => !el.value.trim());
      }
      sync();
    },

    chips(step) {
      const saved = step.start().filter(Boolean);
      const base = saved.join("\n");
      // something else written in the 入力 tab (2年半) is offered as it is
      const chips = [...saved.filter((v) => !step.chips.includes(v)), ...step.chips];
      let on = kept(step, base) || saved;
      const list = h("div", { className: "quiz-chips is-grid" });
      let go;
      const draw = () => {
        [...list.children].forEach((el, i) => el.setAttribute("aria-pressed", on.includes(chips[i])));
        if (go) go.disabled = !on.length;
      };
      list.append(
        ...chips.map((v) =>
          chip(v, false, () => {
            if (step.multi) on = chips.filter((x) => (x === v ? !on.includes(x) : on.includes(x)));
            else on = [v];
            draw();
            if (step.multi) keep(step, base, on);
            else answer(step.save(on), on);
          })
        )
      );
      body.append(list);
      if (step.multi) go = footer(() => answer(step.save(on), on));
      else foot.append(skip());
      draw();
    },

    draft(step) {
      const base = api.get(step.field);
      const typed = kept(step, base);
      const on = step.rows.map((row, i) => ((typed ? typed.on : state.said[step.id])?.[i] || []).filter((v) => row.chips.includes(v)));
      const text = h("textarea", { className: "quiz-text", maxLength: step.max, ariaLabel: question.textContent, placeholder: "自分の言葉で書いてもOK", value: typed ? typed.text : base });
      let last = step.draft(on, step.rows);
      // The sentence follows the chips, but anything the user wrote stays.
      const write = () => {
        const draft = step.draft(on, step.rows);
        const old = text.value;
        if (last && old.includes(last)) text.value = old.replace(last, () => draft).trim();
        else if (draft) text.value = (old.trim() ? `${old.trim()}\n` : "") + draft;
        text.value = text.value.slice(0, step.max);
        last = draft;
        text.scrollTop = text.scrollHeight;
        sync();
      };
      const redraw = [];
      const clear = button("quiz-clear", "×", () => {
        on.forEach((_, i) => (on[i] = []));
        redraw.forEach((draw) => draw());
        text.value = last = "";
        sync();
        text.focus();
      });
      clear.ariaLabel = "文を消す";
      step.rows.forEach((row, r) => {
        const list = h("div", { className: "quiz-chips" });
        const draw = () => [...list.children].forEach((el, i) => el.setAttribute("aria-pressed", on[r].includes(row.chips[i])));
        list.append(
          ...row.chips.map((v) =>
            chip(v, false, () => {
              const clash = row.not?.includes(v) ? row.not : []; // two that contradict each other
              if (row.multi) on[r] = on[r].includes(v) ? on[r].filter((x) => x !== v) : [...on[r].filter((x) => !clash.includes(x)), v];
              else on[r] = on[r][0] === v ? [] : [v];
              draw();
              write();
            })
          )
        );
        draw();
        redraw.push(draw);
        body.append(list);
      });
      written.append(text, clear);
      text.addEventListener("input", sync);
      const go = footer(() => answer({ [step.field]: text.value.trim() }, on));
      function sync() {
        go.disabled = !text.value.trim();
        clear.hidden = !text.value;
        if (text.value !== base || state.typed[step.id]) keep(step, base, { text: text.value, on });
      }
      sync();
    },

    people(step) {
      const go = footer(() => {
        delete state.picks[step.id]; // from now on the card has them, and may be edited there
        answer({ "oshi-name": picks.join("、") }, [...picks]);
      });
      const picks = picker(step, people(), go, 30, 5);
    },

    theme() {
      const now = document.getElementById("card").dataset.theme || "blue";
      const list = h("div", { className: "quiz-chips is-grid" });
      const names = { blue: ["青", "#1a73d8"], green: ["緑", "#22b25c"], red: ["赤", "#e3273c"], yellow: ["黄", "#ffc933"], black: ["黒", "#1c1c1c"], white: ["白", "#fff"] };
      Object.entries(names).forEach(([id, [name, color]]) => {
        const el = chip(name, id === now, () => {
          [...list.children].forEach((c) => c.setAttribute("aria-pressed", c === el));
          api.set({ theme: id });
          drawPeek(null);
        });
        const dot = h("span", { className: "quiz-dot" });
        dot.style.background = color;
        el.prepend(dot);
        list.append(el);
      });
      body.append(list);
      foot.append(button("quiz-next", "真相を明かす", () => next()));
    },

    picks(step) {
      const saved = step.fields.map((id) => api.get(id)).filter(Boolean);
      const go = footer(() => {
        if (picks.length <= 3) {
          delete state.picks[step.id]; // from now on the card has them, and may be edited there
          return settle(step, picks);
        }
        state.picks[step.id] = [...picks];
        state.duel = { list: shuffle(picks), answers: [] };
        remember();
        show("では、比べてみましょう。");
      });
      // Up to three: the order tapped is the ranking, shown on the names and on the card. More: duels decide.
      const picks = picker(step, saved, go, 60, MAX_PICKS, (list) => {
        const ranked = list.length <= 3;
        go.textContent = ranked ? "答える" : "対決で決める";
        [...tray.children].forEach((el, i) => ranked && (el.dataset.rank = i + 1));
        body.querySelectorAll("[data-name]").forEach((el) => {
          const i = list.indexOf(el.dataset.name);
          if (ranked && i >= 0) el.dataset.rank = i + 1;
          else delete el.dataset.rank;
        });
        step.fields.forEach((id, i) => {
          const name = ranked && list[i];
          peek.querySelector(`[data-value="${id}"]`)?.replaceChildren(name || h("span", { className: "is-secret", textContent: "？？？" }));
        });
      });
    },
  };

  // Tap several from a list; the chosen ones line up above it. Returns the live list of names.
  function picker(step, saved, go, maxLength, max, onDraw = () => {}) {
    const picks = [...new Set(state.picks[step.id] || saved)].slice(0, Math.max(max, saved.length)); // never drop what the card already has
    const draw = () => {
      go.disabled = !picks.length;
      tray.replaceChildren(...picks.map((name) => Object.assign(button("", `${name} ×`, () => toggle(name)), { ariaLabel: `${name}を外す` })));
      body.querySelectorAll("[data-name]").forEach((el) => el.setAttribute("aria-pressed", picks.includes(el.dataset.name)));
      onDraw(picks);
    };
    const toggle = (name) => {
      const i = picks.indexOf(name);
      if (i >= 0) picks.splice(i, 1);
      else if (picks.length < max) picks.push(name);
      else {
        says.textContent = `${max}つまでにしてください。`;
        return;
      }
      state.picks[step.id] = [...picks];
      remember();
      draw();
      if (i < 0) tray.scrollLeft = tray.scrollWidth;
    };
    body.append(...finder(step, toggle, () => picks, maxLength, () => onDraw(picks)));
    draw();
    return picks;
  }

  // A list to tap, with a search box when it is long. What was typed can be used as it is.
  function finder(step, onPick, chosen, max, onList) {
    const items = step.items().map(([name, note]) => ({ name, note, key: api.norm(name + note) }));
    const list = h("div", { className: `quiz-chips ${step.search ? "is-list" : "is-grid"}` });
    const make = ({ name, note }) => {
      const el = chip(name, chosen().includes(name), () => {
        onPick(name);
        if (!input.value) return;
        input.value = ""; // ready to look for the next one
        draw();
      }, note);
      el.dataset.name = name;
      return el;
    };
    const draw = (typed = "") => {
      const words = typed.split(/[\s　]+/).map(api.norm).filter(Boolean);
      const hits = items.filter((it) => words.every((w) => it.key.includes(w)));
      const own = typed.trim().slice(0, max);
      const extra = own && !items.some((it) => it.name === own) ? [make({ name: own, note: "このまま使う" })] : [];
      list.replaceChildren(...(hits.length ? hits.map(make) : []), ...extra);
      body.scrollTop = 0;
      if (list.isConnected) onList();
    };
    const input = h("input", { type: "search", className: "quiz-input quiz-search", placeholder: "名前で探す", ariaLabel: "名前で探す", autocomplete: "off", enterKeyHint: "search" });
    input.addEventListener("input", () => draw(input.value));
    input.addEventListener("keydown", (e) => e.key === "Enter" && !e.isComposing && input.blur());
    draw();
    return step.id === "movies" ? [list] : [input, list];
  }

  function duel(step) {
    const { list, answers } = state.duel;
    const { pair, top } = rank(list, answers);
    if (top) return settle(step, top);
    const notes = new Map(step.items());
    question.textContent = "どっちが好きですか？";
    bar.style.width = `${((state.step + answers.length / (list.length * 2)) / STEPS.length) * 100}%`;
    const flip = answers.length % 2 === 1; // or the newcomer would always be on top
    const order = flip ? [pair[1], pair[0]] : pair;
    const els = order.map((name) =>
      button("", "", async (e) => {
        const el = e.currentTarget;
        busy = true;
        els.forEach((x) => x.classList.add(x === el ? "is-win" : "is-lose"));
        navigator.vibrate?.(10);
        const screen = shown;
        await wait(260);
        busy = false;
        if (screen !== shown) return;
        answers.push(name === pair[0]);
        remember();
        if (root.hidden) return;
        const done = rank(list, answers).top;
        if (done) settle(step, done);
        else show("");
      })
    );
    els.forEach((el, i) => el.append(h("small", { textContent: notes.get(order[i]) || "" }), h("span", { textContent: order[i] })));
    body.append(h("div", { className: "quiz-duel" }, els[0], h("b", { textContent: "VS" }), els[1]));
  }

  const settle = (step, top) => answer(Object.fromEntries(step.fields.map((id, i) => [id, top[i] || ""])));

  // ---------- ending ----------
  async function finish() {
    const screen = ++shown;
    root.classList.add("is-end");
    root.classList.remove("is-typing");
    foot.classList.add("is-end");
    bar.style.width = "100%";
    back.disabled = false;
    tray.replaceChildren();
    written.replaceChildren();
    foot.replaceChildren();
    body.replaceChildren();
    body.scrollTop = 0;
    api.showTab("preview"); // the image is made from the real card, which has to be visible

    const list = titles();
    let at = 0;
    const name = h("strong", { ariaLive: "polite" });
    const again = button("", "推理しなおす", () => {
      at = (at + 1) % list.length;
      state.noTitle = false;
      remember();
      roll();
    });
    const none = button("", "称号なし", () => {
      state.noTitle = !state.noTitle;
      remember();
      setTitle();
    });
    const setTitle = () => {
      api.set({ title: state.noTitle ? "" : list[at] });
      name.textContent = state.noTitle ? "称号なし" : `【${list[at]}】`;
      name.classList.toggle("is-none", state.noTitle);
      none.setAttribute("aria-pressed", state.noTitle);
      draw();
    };
    again.style.visibility = none.style.visibility = "hidden";
    const stage = h("div", { className: "quiz-result" });
    const doors = [h("div", { className: "quiz-door" }), h("div", { className: "quiz-door" })];
    const draw = () => {
      const card = stripIds(api.finished());
      const old = stage.querySelector(".card");
      if (old) old.replaceWith(card);
      else stage.prepend(card);
      const s = Math.min(1, body.clientWidth ? (body.clientWidth - 32) / 700 : 1);
      card.style.transform = `scale(${s})`;
      stage.style.width = `${700 * s}px`;
      stage.style.height = `${card.offsetHeight * s}px`;
    };
    async function roll() {
      busy = true;
      name.classList.remove("is-set", "is-none");
      const all = Object.values(BY_OSHI);
      for (let i = 0; i < 9 && !reduced && !state.noTitle; i++) {
        name.textContent = pick(all);
        await wait(50 + i * 12);
      }
      busy = false;
      if (screen !== shown) return;
      setTitle();
      name.classList.add("is-set");
      navigator.vibrate?.(30);
      none.style.visibility = "";
      again.style.visibility = list.length > 1 ? "" : "hidden";
    }

    // div:nth-of-type counts the card too: card, left door, right door
    stage.append(...doors);
    body.append(h("div", { className: "quiz-title" }, name, again, none), stage);
    draw();
    name.textContent = "真相は……";
    await wait(500);
    if (screen !== shown) return;
    await roll();
    if (screen !== shown) return;
    doors.forEach((d) => d.classList.add("is-open"));
    foot.append(
      button("", "画像を保存", api.onDownload),
      button("is-x", "保存してXに投稿", api.onPostX),
      button("is-edit", "カードを編集", () => {
        hide();
        api.showTab("form");
      })
    );
  }

  // ---------- open / close ----------
  const label = () => (openBtn.textContent = state.done ? "最初から答えなおす" : state.step || state.duel ? "推理のつづき" : "名探偵に推理してもらう");
  const others = () => [...document.body.children].filter((el) => el !== root && el.tagName !== "SCRIPT");

  function fit() {
    const vv = window.visualViewport;
    if (root.hidden || !vv) return;
    // The keyboard covers the bottom of the page on phones: keep everything in the part that is left.
    const field = document.activeElement?.matches?.(".quiz-input, .quiz-text");
    const tight = !!field && vv.height < 130; // sideways the keyboard leaves one line: show the field alone
    root.classList.toggle("is-tight", tight);
    root.style.height = `${tight ? Math.max(vv.height, 52) : vv.height}px`;
    root.style.top = `${vv.offsetTop}px`;
    const typing = field && window.innerWidth <= 760 && vv.height < 520;
    if (tight) body.scrollTop += document.activeElement.getBoundingClientRect().top - root.getBoundingClientRect().top - 2; // not scrollIntoView: it moves the viewport this follows
    if (root.classList.contains("is-typing") === !!typing) return;
    root.classList.toggle("is-typing", !!typing);
    if (typing) document.activeElement.scrollIntoView({ block: "nearest" });
    else drawPeek(STEPS[state.step].at);
  }
  window.visualViewport?.addEventListener("resize", fit);
  window.visualViewport?.addEventListener("scroll", fit);

  function open() {
    if (state.done) state = { ...fresh(), said: state.said, picks: state.picks, typed: state.typed, noTitle: state.noTitle };
    root.hidden = false;
    document.body.classList.add("quiz-on");
    others().forEach((el) => (el.inert = true));
    try {
      history.pushState({ quiz: true }, ""); // the phone's back button closes this instead of leaving the site
    } catch (e) {
      /* not allowed inside some frames: × still closes it */
    }
    fit();
    show("");
  }
  function shut() {
    if (root.hidden) return;
    shown++;
    root.hidden = true;
    document.body.classList.remove("quiz-on");
    others().forEach((el) => (el.inert = false));
    label();
    openBtn.focus({ preventScroll: true });
  }
  const hide = () => {
    shut();
    if (history.state?.quiz) history.back();
  };
  window.addEventListener("popstate", shut);
  if (history.state?.quiz) history.replaceState(null, ""); // reloaded while it was open
  openBtn.addEventListener("click", open);
  back.addEventListener("click", goBack);
  close.addEventListener("click", hide);
  root.addEventListener("keydown", (e) => e.key === "Escape" && !e.isComposing && hide());
  document.getElementById("form-reset").addEventListener("click", () => {
    try {
      if (localStorage.getItem("conan-profile-card:v1")) return; // cancelled: the card is still there
    } catch (e) {
      /* nothing is ever saved in this browser */
    }
    state = fresh();
    remember();
    label();
  });
  label();
})();
