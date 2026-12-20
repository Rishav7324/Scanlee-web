(() => {
  const root = document.documentElement;
  const themeToggle = document.getElementById("themeToggle");
  const menuToggle = document.getElementById("menuToggle");
  const navMenu = document.getElementById("navMenu");

  const savedTheme = localStorage.getItem("scanlee_web_theme");
  if (savedTheme === "dark" || (!savedTheme && window.matchMedia("(prefers-color-scheme: dark)").matches)) {
    root.setAttribute("data-theme", "dark");
  }

  themeToggle?.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    localStorage.setItem("scanlee_web_theme", next);
  });

  menuToggle?.addEventListener("click", () => {
    const open = navMenu?.classList.toggle("is-open") ?? false;
    menuToggle.setAttribute("aria-expanded", String(open));
  });

  navMenu?.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      navMenu.classList.remove("is-open");
      menuToggle?.setAttribute("aria-expanded", "false");
    });
  });

  // Live Canvas Scan Filter Preview
  const filterCanvas = document.getElementById("filterCanvas");
  const fCtx = filterCanvas?.getContext("2d", { willReadFrequently: true });
  const filterBtns = document.querySelectorAll("[data-filter]");
  const photoUpload = document.getElementById("photoUpload");
  const rotateBtn = document.getElementById("rotateSampleBtn");
  const downloadBtn = document.getElementById("downloadProcessedBtn");
  const resetBtn = document.getElementById("resetSampleBtn");

  let currentFilter = "original";
  let rotationQuarter = 0;
  let uploadedImage = null;

  function buildSamplePage() {
    const off = document.createElement("canvas");
    off.width = 460;
    off.height = 580;
    const ctx = off.getContext("2d");

    // Soft natural warm paper tone with gentle corner shadow
    const grad = ctx.createLinearGradient(0, 0, 460, 580);
    grad.addColorStop(0, "#ece5d5");
    grad.addColorStop(0.6, "#f5f1e7");
    grad.addColorStop(1, "#ddd4c0");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 460, 580);

    // Handwritten / printed receipt look
    ctx.fillStyle = "#1f2937";
    ctx.font = "bold 22px Georgia, serif";
    ctx.fillText("BOOKSHOP RECEIPT", 36, 66);

    ctx.fillStyle = "#5f5d57";
    ctx.font = "14px monospace";
    ctx.fillText("No. 0418  •  19 Dec 2026", 36, 94);

    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(36, 114);
    ctx.lineTo(424, 114);
    ctx.stroke();

    const rows = [
      ["Physics Vol. II (Paperback)", "₹420.00"],
      ["Graph Notebook A4 (200p)", "₹110.00"],
      ["Technical Drawing Pens", "₹185.00"],
      ["Binding & Lamination", "₹65.00"],
    ];
    let y = 160;
    rows.forEach(([item, amt]) => {
      ctx.fillStyle = "#1f2937";
      ctx.font = "15px system-ui, sans-serif";
      ctx.fillText(item, 36, y);
      ctx.textAlign = "right";
      ctx.fillText(amt, 424, y);
      ctx.textAlign = "left";
      y += 48;
    });

    ctx.strokeStyle = "#94a3b8";
    ctx.beginPath();
    ctx.moveTo(36, 362);
    ctx.lineTo(424, 362);
    ctx.stroke();

    ctx.fillStyle = "#111827";
    ctx.font = "bold 18px system-ui, sans-serif";
    ctx.fillText("Total Paid", 36, 400);
    ctx.textAlign = "right";
    ctx.fillText("₹780.00", 424, 400);
    ctx.textAlign = "left";

    // Blue ink stamp
    ctx.save();
    ctx.translate(120, 488);
    ctx.rotate(-0.12);
    ctx.strokeStyle = "#067a71";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-56, -20, 112, 38);
    ctx.fillStyle = "#067a71";
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("VERIFIED", 0, 5);
    ctx.restore();

    // Signature stroke
    ctx.strokeStyle = "#1d4ed8";
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(275, 495);
    ctx.quadraticCurveTo(305, 458, 332, 492);
    ctx.quadraticCurveTo(355, 515, 392, 474);
    ctx.quadraticCurveTo(408, 488, 422, 484);
    ctx.stroke();
    return off;
  }

  const defaultSample = buildSamplePage();

  function renderFilterCanvas() {
    if (!filterCanvas || !fCtx) return;
    const src = uploadedImage || defaultSample;
    const rotated = rotationQuarter % 2 === 1;
    const rawW = rotated ? src.height : src.width;
    const rawH = rotated ? src.width : src.height;
    const scale = Math.min(460 / rawW, 580 / rawH, 1);
    const outW = Math.max(1, Math.round(rawW * scale));
    const outH = Math.max(1, Math.round(rawH * scale));

    filterCanvas.width = outW;
    filterCanvas.height = outH;
    fCtx.save();
    fCtx.fillStyle = "#ffffff";
    fCtx.fillRect(0, 0, outW, outH);
    fCtx.translate(outW / 2, outH / 2);
    fCtx.rotate((rotationQuarter * Math.PI) / 2);
    const drawW = rotated ? outH : outW;
    const drawH = rotated ? outW : outH;
    fCtx.drawImage(src, -drawW / 2, -drawH / 2, drawW, drawH);
    fCtx.restore();

    if (currentFilter === "original") return;
    const imgData = fCtx.getImageData(0, 0, outW, outH);
    const d = imgData.data;

    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (currentFilter === "grayscale") {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        d[i] = d[i + 1] = d[i + 2] = lum;
      } else if (currentFilter === "bnw") {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const val = Math.min(255, Math.max(0, 1.55 * lum + 128 * (1 - 1.55)));
        d[i] = d[i + 1] = d[i + 2] = val;
      } else if (currentFilter === "magic") {
        const c = 1.32;
        const t = 128 * (1 - c) + 12;
        d[i] = Math.min(255, Math.max(0, c * r + t));
        d[i + 1] = Math.min(255, Math.max(0, c * g + t));
        d[i + 2] = Math.min(255, Math.max(0, c * b + t));
      }
    }
    fCtx.putImageData(imgData, 0, 0);
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      currentFilter = btn.getAttribute("data-filter") || "original";
      filterBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
      renderFilterCanvas();
    });
  });

  photoUpload?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        uploadedImage = img;
        rotationQuarter = 0;
        renderFilterCanvas();
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });

  rotateBtn?.addEventListener("click", () => {
    rotationQuarter = (rotationQuarter + 1) % 4;
    renderFilterCanvas();
  });

  resetBtn?.addEventListener("click", () => {
    uploadedImage = null;
    rotationQuarter = 0;
    if (photoUpload) photoUpload.value = "";
    renderFilterCanvas();
  });

  downloadBtn?.addEventListener("click", () => {
    if (!filterCanvas) return;
    const link = document.createElement("a");
    link.download = `scanlee-${currentFilter}.png`;
    link.href = filterCanvas.toDataURL("image/png");
    link.click();
  });

  renderFilterCanvas();

  // Signature Pad
  const sigCanvas = document.getElementById("sigCanvas");
  const sCtx = sigCanvas?.getContext("2d");
  const inkBtns = document.querySelectorAll(".dot-btn");
  const sigClearBtn = document.getElementById("sigClearBtn");
  const sigDownloadBtn = document.getElementById("sigDownloadBtn");

  let sigColor = "#111827";
  let drawing = false;
  let lastPt = null;

  function canvasPoint(ev) {
    const rect = sigCanvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (sigCanvas.width / rect.width),
      y: (ev.clientY - rect.top) * (sigCanvas.height / rect.height),
    };
  }

  sigCanvas?.addEventListener("pointerdown", (ev) => {
    if (!sCtx) return;
    sigCanvas.setPointerCapture(ev.pointerId);
    drawing = true;
    lastPt = canvasPoint(ev);
    sCtx.strokeStyle = sigColor;
    sCtx.lineWidth = 3.5;
    sCtx.lineCap = "round";
    sCtx.lineJoin = "round";
    sCtx.beginPath();
    sCtx.moveTo(lastPt.x, lastPt.y);
  });

  sigCanvas?.addEventListener("pointermove", (ev) => {
    if (!drawing || !sCtx || !lastPt) return;
    const pt = canvasPoint(ev);
    const midX = (lastPt.x + pt.x) / 2;
    const midY = (lastPt.y + pt.y) / 2;
    sCtx.quadraticCurveTo(lastPt.x, lastPt.y, midX, midY);
    sCtx.stroke();
    lastPt = pt;
  });

  const endStroke = () => { drawing = false; lastPt = null; };
  sigCanvas?.addEventListener("pointerup", endStroke);
  sigCanvas?.addEventListener("pointercancel", endStroke);

  inkBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      sigColor = btn.getAttribute("data-ink") || "#111827";
      inkBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
    });
  });

  sigClearBtn?.addEventListener("click", () => {
    if (sigCanvas && sCtx) sCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
  });

  sigDownloadBtn?.addEventListener("click", () => {
    if (!sigCanvas) return;
    const link = document.createElement("a");
    link.download = "scanlee-signature.png";
    link.href = sigCanvas.toDataURL("image/png");
    link.click();
  });

  // 5-Language Preview
  const translations = {
    en: {
      dir: "ltr",
      tagline: "Scan, store, and find everything",
      hint: "Page locked — hold steady",
      modes: "Docs · ID Card · Book · To text · QR Code",
      tools: "PDF Merge · Compression · Watermark · Signature",
      profile: "Local storage · Free up memory",
    },
    hi: {
      dir: "ltr",
      tagline: "स्कैन करें, सहेजें और सब कुछ खोजें",
      hint: "पेज लॉक हो गया — स्थिर रखें",
      modes: "डॉक्यूमेंट · आईडी कार्ड · बुक · टेक्स्ट · QR कोड",
      tools: "PDF मर्ज · कम्प्रेशन · वॉटरमार्क · हस्ताक्षर",
      profile: "लोकल स्टोरेज · मेमोरी खाली करें",
    },
    mr: {
      dir: "ltr",
      tagline: "स्कॅन करा, जतन करा आणि सर्व काही शोधा",
      hint: "पान लॉक झाले — स्थिर धरा",
      modes: "दस्तऐवज · ओळखपत्र · पुस्तक · मजकूर · QR कोड",
      tools: "PDF मर्ज · कॉम्प्रेशन · वॉटरमार्क · स्वाक्षरी",
      profile: "स्थानिक स्टोरेज · मेमरी मोकळी करा",
    },
    bn: {
      dir: "ltr",
      tagline: "স্ক্যান করুন, সংরক্ষণ করুন এবং সবকিছু খুঁজে নিন",
      hint: "পৃষ্ঠা লক হয়েছে — স্থির রাখুন",
      modes: "ডকুমেন্ট · আইডি কার্ড · বই · টেক্সট · QR কোড",
      tools: "PDF মার্জ · কম্প্রেশন · ওয়াটারমার্ক · স্বাক্ষর",
      profile: "লোকাল স্টোরেজ · মেমোরি খালি করুন",
    },
    ur: {
      dir: "rtl",
      tagline: "اسکین کریں، محفوظ کریں اور سب کچھ تلاش کریں",
      hint: "صفحہ لاک ہو گیا — ثابت رکھیں",
      modes: "دستاویزات · شناختی کارڈ · کتاب · متن · QR کوڈ",
      tools: "PDF ضم · کمپریشن · واٹر مارک · دستخط",
      profile: "مقامی اسٹوریج · میموری خالی کریں",
    },
  };

  const langBtns = document.querySelectorAll("[data-lang]");
  const langCard = document.getElementById("langPreviewCard");
  langBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const code = btn.getAttribute("data-lang") || "en";
      const t = translations[code];
      if (!t) return;
      langBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
      if (langCard) langCard.setAttribute("dir", t.dir);
      document.getElementById("lpTagline").textContent = t.tagline;
      document.getElementById("lpHint").textContent = t.hint;
      document.getElementById("lpModes").textContent = t.modes;
      document.getElementById("lpTools").textContent = t.tools;
      document.getElementById("lpProfile").textContent = t.profile;
    });
  });
})();
