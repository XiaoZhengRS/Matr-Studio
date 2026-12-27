(() => {
  // src/web/vendor.ts
  var {
    Fragment,
    createContext,
    createElement,
    useContext,
    useEffect,
    useRef,
    useState,
    Background,
    BackgroundVariant,
    BaseEdge,
    Handle,
    MiniMap,
    Position,
    ReactFlow,
    ReactFlowProvider,
    SelectionMode,
    applyEdgeChanges,
    applyNodeChanges,
    getBezierPath,
    useReactFlow,
    useUpdateNodeInternals,
    useViewport,
    ArrowLeftRight,
    ArrowRight,
    Binary,
    Box,
    Braces,
    Camera,
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronUp,
    CircleHelp,
    Clapperboard,
    Cloud,
    CloudCog,
    CloudUpload,
    Copy,
    Dices,
    Download,
    Expand,
    FileDown,
    FileImage,
    FileJson,
    FilePlus2,
    FileVideo,
    Film,
    FolderInput,
    FolderOpen,
    FolderPlus,
    GripVertical,
    Hand,
    HardDrive,
    Heart,
    History,
    Image,
    ImageUpscale,
    Images,
    Info,
    Layers,
    LayoutGrid,
    ListVideo,
    LockKeyhole,
    Map: Map2,
    Maximize2,
    Minus,
    Monitor,
    MoreHorizontal,
    MousePointer2,
    PanelLeftClose,
    PanelLeftOpen,
    Pause,
    Pencil,
    PictureInPicture2,
    Play,
    Plus,
    Redo2,
    RotateCcw,
    Save,
    Scan,
    ScanLine,
    Search,
    Settings2,
    SlidersHorizontal,
    Sparkles,
    Square,
    StickyNote,
    Text,
    TextCursorInput,
    TextQuote,
    Trash2,
    Undo2,
    UnlockKeyhole,
    Upload,
    Video,
    WandSparkles,
    Workflow,
    X,
    createRoot,
    createPortal
  } = window.MatrUI;

  // src/web/workflows.ts
  var colors = {
    model: "#9265ed",
    clip: "#ecaa3e",
    positive: "#28b38b",
    negative: "#f36d7e",
    latent: "#59a4f6",
    image: "#4d85f2",
    video: "#7163ef",
    text: "#21b195",
    vae: "#ec78aa"
  };
  var signalNames = {
    model: "模型",
    clip: "CLIP",
    positive: "正向条件",
    negative: "负向条件",
    latent: "潜空间",
    image: "图像",
    video: "视频",
    text: "文本",
    vae: "VAE"
  };
  var definitions = {
    model: { name: "模型加载", icon: Box, tone: "violet", width: 254, inputs: [], outputs: ["model", "clip"], keywords: "底模 checkpoint" },
    lora: { name: "LoRA 叠加", icon: Layers, tone: "violet", width: 254, inputs: ["model", "clip"], outputs: ["model", "clip"] },
    vae: { name: "VAE 加载", icon: Binary, tone: "violet", width: 248, inputs: [], outputs: ["vae"] },
    positive: { name: "正向提示词", icon: Text, tone: "mint", width: 282, inputs: ["clip"], outputs: ["positive"], keywords: "prompt text" },
    negative: { name: "负向提示词", icon: Text, tone: "pink", width: 282, inputs: ["clip"], outputs: ["negative"], keywords: "negative prompt" },
    merge: { name: "文本拼接", icon: TextQuote, tone: "mint", width: 252, inputs: ["text"], outputs: ["text"] },
    text: { name: "文本输入", icon: TextCursorInput, tone: "mint", width: 252, inputs: [], outputs: ["text"] },
    sampler: { name: "K 采样器", icon: SlidersHorizontal, tone: "orange", width: 248, inputs: ["positive", "model", "negative", "latent"], outputs: ["image"], keywords: "ksampler Euler 采样" },
    size: { name: "图像尺寸", icon: Scan, tone: "sky", width: 254, inputs: [], outputs: ["latent"], keywords: "宽度 高度 画幅 初始潜变量" },
    decode: { name: "VAE 解码", icon: ScanLine, tone: "sky", width: 230, inputs: ["latent", "vae"], outputs: ["image"] },
    upload: { name: "加载图像", icon: FileImage, tone: "sky", width: 262, inputs: [], outputs: ["image"] },
    upscale: { name: "图像放大", icon: ImageUpscale, tone: "sky", width: 235, inputs: ["image"], outputs: ["image"] },
    preview: { name: "图像预览", icon: Image, tone: "blue", width: 332, inputs: ["image"], outputs: [], keywords: "保存图片" },
    videoSize: { name: "视频参数", icon: Clapperboard, tone: "sky", width: 254, inputs: [], outputs: ["latent"], keywords: "时长 帧率 fps 宽度 视频尺寸" },
    videoSampler: { name: "视频采样器", icon: WandSparkles, tone: "orange", width: 248, inputs: ["positive", "model", "negative", "latent"], outputs: ["video"] },
    frame: { name: "首帧引导", icon: PictureInPicture2, tone: "indigo", width: 254, inputs: ["image"], outputs: ["latent"] },
    videoUpload: { name: "加载视频", icon: FileVideo, tone: "indigo", width: 278, inputs: [], outputs: ["video"] },
    videoPreview: { name: "视频预览", icon: Film, tone: "indigo", width: 390, inputs: ["video"], outputs: [], keywords: "保存视频" },
    capture: { name: "视频抽帧", icon: Camera, tone: "indigo", width: 237, inputs: ["video"], outputs: ["image"] },
    note: { name: "便签", icon: StickyNote, tone: "yellow", width: 231, inputs: [], outputs: [] }
  };
  var spec = (kind) => definitions[kind];
  var groups = [
    ["模型", ["model", "lora", "vae"]],
    ["文本", ["positive", "negative", "text", "merge"]],
    ["采样", ["sampler", "size", "decode"]],
    ["图像", ["upload", "upscale", "preview"]],
    ["视频", ["videoSize", "videoSampler", "frame", "videoUpload", "capture", "videoPreview"]],
    ["工具", ["note"]]
  ];
  var kinds = { checkpoint: "底模", lora: "LoRA", vae: "VAE", controlnet: "ControlNet", text_encoder: "文本编码器" };
  var art = { anime: 0, dream: 1, wan: 2, flux: 3, film: 2, sky: 0, cinema: 3, xl: 1 };
  var uid = () => Math.random().toString(36).slice(2, 11);
  function newNode(kind, position, mode, id2 = uid()) {
    const video = mode === "video";
    const defaults2 = {
      model: { model: "", layers: [] },
      vae: { model: "" },
      lora: { layers: [] },
      size: { w: 512, h: 640, batch: 1 },
      videoSize: { w: 512, h: 288, seconds: 2, fps: 24 },
      sampler: { steps: 28, cfg: 7, algorithm: "DPM++ 2M", scheduler: "Karras", seed: 428619375, denoise: 1 },
      videoSampler: { steps: 20, cfg: 5, algorithm: "Euler", scheduler: "Simple", seed: 93625184, denoise: 1 },
      positive: { prompt: video ? "A quiet summer bay, sunlight sparkling on turquoise waves, a distant sailboat, seagulls flying over the coast, cinematic anime, gentle breeze, wide shot" : "masterpiece, best quality, 1girl, short black hair, red jacket, looking back, seaside, blue sky, white clouds, summer breeze, anime style, cinematic lighting, highly detailed" },
      negative: { prompt: video ? "flicker, jitter, motion blur, distorted shapes, low quality, watermark" : "low quality, blurry, bad anatomy, extra fingers, deformed, worst quality, text, watermark" },
      upscale: { amount: 2 },
      frame: { amount: 0.75 },
      capture: { amount: 1 }
    };
    return { id: id2, type: "studio", position, dragHandle: ".node-title", data: { kind, ...defaults2[kind] } };
  }
  function connect(source, target, signal) {
    return { id: uid(), type: "wire", source, target, sourceHandle: "out-" + signal, targetHandle: "in-" + signal };
  }
  function layout(mode) {
    const video = mode === "video";
    return [
      ["model", 0, 22],
      [video ? "videoSize" : "size", 0, 390],
      ["positive", 329, 0],
      ["negative", 329, 348],
      [video ? "videoSampler" : "sampler", 686, 67],
      [video ? "videoPreview" : "preview", 1006, video ? 87 : 20]
    ];
  }
  function template(mode) {
    const nodes = layout(mode).map(([kind, x, y], i) => newNode(kind, { x, y }, mode, String(i + 1)));
    return {
      name: mode === "image" ? "夏日海风" : "晴空海岸",
      nodes,
      edges: [
        connect("1", "5", "model"),
        connect("1", "3", "clip"),
        connect("1", "4", "clip"),
        connect("3", "5", "positive"),
        connect("4", "5", "negative"),
        connect("2", "5", "latent"),
        connect("5", "6", mode)
      ]
    };
  }
  function initialProject() {
    return { mode: "image", image: template("image"), video: template("video") };
  }
  function canConnect(c, nodes) {
    const s = nodes.find((n) => n.id === c.source), t = nodes.find((n) => n.id === c.target);
    const signal = c.sourceHandle?.slice(4);
    return !!s && !!t && s !== t && c.sourceHandle === "out-" + signal && c.targetHandle === "in-" + signal && spec(s.data.kind).outputs.includes(signal) && spec(t.data.kind).inputs.includes(signal);
  }
  function slim(flow) {
    return {
      name: flow.name,
      nodes: flow.nodes.map(({ id: id2, type, data, position, dragHandle }) => ({ id: id2, type, position, data, dragHandle })),
      edges: flow.edges.map(({ id: id2, source, target, type, sourceHandle, targetHandle }) => ({ id: id2, type, source, target, sourceHandle, targetHandle }))
    };
  }
  function readFlow(raw) {
    const { mode, flow } = JSON.parse(raw);
    if (!["image", "video"].includes(mode) || !Array.isArray(flow?.nodes) || flow.nodes.length > 300 || !Array.isArray(flow.edges) || flow.edges.length > 1500 || typeof flow.name !== "string") throw Error("工作流格式错误");
    const ids = /* @__PURE__ */ new Set();
    const nodes = flow.nodes.map(({ id: id2, position, data }) => {
      if (!Object.hasOwn(definitions, data.kind) || typeof id2 !== "string" || !id2 || ids.has(id2) || !Number.isFinite(position.x) || !Number.isFinite(position.y)) throw Error("无效节点");
      ids.add(id2);
      const node = newNode(data.kind, { x: position.x, y: position.y }, mode, id2);
      const allowed = { ...node.data, prompt: "", title: "", collapsed: false };
      for (const [key, val] of Object.entries(data)) {
        if (!Object.hasOwn(allowed, key) || Array.isArray(val) || val === null || typeof val === "object") continue;
        if (typeof val === typeof allowed[key]) Object.assign(node.data, { [key]: val });
      }
      if (Array.isArray(data.layers) && node.data.layers) node.data.layers = data.layers.filter((l) => typeof l?.model === "string" && typeof l.weight === "number" && typeof l.enabled === "boolean").map(({ model, weight, enabled }) => ({ model, weight, enabled }));
      return node;
    });
    const edges = flow.edges.filter((e) => canConnect(e, nodes)).map((e) => connect(e.source, e.target, e.sourceHandle.slice(4)));
    return { mode, flow: { name: flow.name.slice(0, 60), nodes, edges } };
  }

  // src/web/native.ts
  var host = window;
  var id = 0;
  var pending = /* @__PURE__ */ new Map();
  host.matrReply = ({ id: id2, value, error }) => {
    const handler = pending.get(id2);
    if (!handler) return;
    pending.delete(id2);
    if (error) handler.reject(new Error(error));
    else handler.resolve(value);
  };
  function native(action, payload) {
    return new Promise((resolve, reject) => {
      if (!host.ipc) return reject(new Error("请从 Matr Studio 客户端打开"));
      pending.set(++id, { resolve, reject });
      host.ipc.postMessage(JSON.stringify({ id, action, payload }));
    });
  }
  var read = (key, fallback) => host.matrState?.[key] ?? fallback;
  async function write(key, value) {
    if (host.matrWarning) {
      notify(host.matrWarning + " 已暂停保存，请先导出工作流。");
      return false;
    }
    host.matrState[key] = value;
    try {
      return await native("saveState", host.matrState);
    } catch (e) {
      report(e);
      return false;
    }
  }
  function notify(message) {
    window.dispatchEvent(new CustomEvent("matr-status", { detail: message }));
  }
  var report = (e) => notify(e.message);

  // src/web/download.ts
  var downloading = (t) => ["preparing", "downloading", "verifying"].includes(t.state);
  var downloadLabel = (t) => t.state === "downloading" && t.total ? "下载中 " + Math.floor(100 * (t.received ?? 0) / t.total) + "%" : t.state === "preparing" ? "正在准备" : t.state === "paused" ? "下载已暂停" : t.state === "verifying" ? "正在校验" : "在线模型";
  function useDownloads(setModels) {
    const [transfer, show] = useState({ state: "idle" });
    const ticket = useRef(0);
    const running = useRef(false);
    function accept(t) {
      show(t);
      const model = t.model;
      if (t.state === "done" && model) {
        const all = [model, ...read("models", []).filter((m) => m.id !== model.id && !m.example)];
        setModels(all);
        void write("models", all).then((ok) => {
          if (ok) return native("hub", { op: "ack", id: model.id });
        }).catch(report);
        if (!document.querySelector(".hub")) notify("已加入本地模型库 · " + model.name);
      }
    }
    useEffect(() => {
      native("hub", { op: "status" }).then((t) => {
        if (ticket.current === 0) accept(t);
      }).catch(report);
    }, []);
    async function start(d) {
      if (running.current) return;
      const { provider, repo, path, kind } = d;
      const attempt = ++ticket.current;
      running.current = true;
      show({ state: "preparing", provider, repo, path, kind });
      let reading = false;
      const timer = setInterval(async () => {
        if (reading) return;
        reading = true;
        try {
          const t = await native("hub", { op: "status" });
          if (running.current && ticket.current === attempt && downloading(t)) show(t);
        } catch (e) {
          report(e);
        } finally {
          reading = false;
        }
      }, 380);
      try {
        const result = await native("hub", { op: "start", ...d });
        accept(result);
        if (result.state === "failed" && !document.querySelector(".hub")) notify(result.error ?? "模型下载失败");
        return result;
      } catch (e) {
        const failure = { state: "failed", provider, repo, path, kind, error: e.message };
        show(failure);
        return failure;
      } finally {
        clearInterval(timer);
        running.current = false;
      }
    }
    function cancel() {
      native("hub", { op: "pause" }).then((ok) => {
        if (ok) notify("正在暂停，将保留已下载的部分");
      }).catch(report);
    }
    return { transfer, start, cancel };
  }

  // src/web/ui.tsx
  var covers = "covers.png";
  var media = { image: "coast.png", video: "sea.webm" };
  var Studio = createContext(null);
  function useStudio() {
    return useContext(Studio);
  }
  function downloadMedia(mode) {
    native("exportSample", mode).then((ok) => {
      if (ok) notify("示例作品已保存");
    }).catch(report);
  }
  function Cover({ model }) {
    const position = model && art[model.id];
    if (position === void 0) {
      const Icon = model?.kind === "lora" ? Layers : model ? HardDrive : Box;
      return /* @__PURE__ */ MatrUI.createElement("span", { className: "cover no-cover" }, /* @__PURE__ */ MatrUI.createElement(Icon, { size: 22 }));
    }
    return /* @__PURE__ */ MatrUI.createElement("span", { className: "cover", style: {
      backgroundImage: `url("${covers}")`,
      backgroundPosition: `${position % 2 * 100}% ${position > 1 ? 100 : 0}%`
    } });
  }
  function PopMenu({ data, close }) {
    const ref = useRef(null);
    const width = data.width ?? 205;
    useEffect(() => {
      function click(e) {
        if (!ref.current?.contains(e.target)) close();
      }
      function key(e) {
        if (e.key === "Escape") {
          e.stopPropagation();
          close();
        }
      }
      window.addEventListener("pointerdown", click, true);
      window.addEventListener("keydown", key, true);
      window.addEventListener("resize", close);
      return () => {
        window.removeEventListener("pointerdown", click, true);
        window.removeEventListener("keydown", key, true);
        window.removeEventListener("resize", close);
      };
    }, [close]);
    return createPortal(/* @__PURE__ */ MatrUI.createElement(
      "div",
      {
        className: "pop-menu",
        ref,
        role: "menu",
        style: { width, left: Math.max(6, Math.min(data.x, innerWidth - width - 10)), top: Math.max(6, Math.min(data.y, innerHeight - 22 - data.items.length * 36)) }
      },
      data.items.map(({ label, run, icon: Icon, danger, checked, key, disabled }, i) => /* @__PURE__ */ MatrUI.createElement(
        "button",
        {
          key: i,
          disabled,
          role: "menuitem",
          className: danger ? "danger" : checked ? "active" : "",
          onClick: () => {
            close();
            run();
          }
        },
        Icon && /* @__PURE__ */ MatrUI.createElement(Icon, { size: 16 }),
        /* @__PURE__ */ MatrUI.createElement("span", null, label),
        key && /* @__PURE__ */ MatrUI.createElement("kbd", null, key),
        checked && /* @__PURE__ */ MatrUI.createElement(Check, { className: "push", size: 15 })
      ))
    ), document.body);
  }
  function Modal({ title, icon: Icon, children, close, width = 620, extra }) {
    const ref = useRef(null);
    useEffect(() => {
      const before = document.activeElement;
      const el = ref.current;
      if (!el.contains(document.activeElement)) el.focus();
      function keys2(e) {
        if (e.key === "Escape") {
          close();
          return;
        }
        if (e.key !== "Tab") return;
        const items = Array.from(el.querySelectorAll("input,textarea,button,select,a,video")).filter((x) => !x.hasAttribute("disabled") && x.offsetWidth);
        if (e.shiftKey && document.activeElement === items[0]) {
          e.preventDefault();
          items.at(-1)?.focus();
        }
        if (!e.shiftKey && document.activeElement === items.at(-1)) {
          e.preventDefault();
          items[0]?.focus();
        }
      }
      window.addEventListener("keydown", keys2);
      return () => {
        window.removeEventListener("keydown", keys2);
        before?.focus?.();
      };
    }, []);
    return createPortal(/* @__PURE__ */ MatrUI.createElement("div", { className: "backdrop", onPointerDown: (e) => {
      if (e.target === e.currentTarget) close();
    } }, /* @__PURE__ */ MatrUI.createElement("div", { role: "dialog", "aria-label": title, "aria-modal": "true", tabIndex: -1, className: "modal", ref, style: { width } }, /* @__PURE__ */ MatrUI.createElement("header", null, Icon && /* @__PURE__ */ MatrUI.createElement(Icon, { size: 20 }), /* @__PURE__ */ MatrUI.createElement("h2", null, title), extra, /* @__PURE__ */ MatrUI.createElement("button", { className: "icon push", onClick: close, title: "关闭" }, /* @__PURE__ */ MatrUI.createElement(X, { size: 19 }))), children)), document.body);
  }
  function Switch({ value, set, label }) {
    return /* @__PURE__ */ MatrUI.createElement("button", { type: "button", role: "switch", title: label, "aria-label": label, "aria-checked": value, className: "switch " + (value ? "on" : ""), onClick: () => set(!value) }, /* @__PURE__ */ MatrUI.createElement("i", null));
  }
  function Dropdown({ value, options, set, label }) {
    const { openMenu } = useStudio();
    return /* @__PURE__ */ MatrUI.createElement("button", { "aria-label": label, className: "field dropdown", onClick: (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      openMenu({ x: r.left, y: r.bottom + 4, width: Math.max(r.width, 164), items: options.map((s) => ({ label: s, checked: s === value, run: () => set(s) })) });
    } }, /* @__PURE__ */ MatrUI.createElement("span", null, value), /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 15 }));
  }
  function Numeric({ value, set, min = 0, max = 99999, step = 1, label, digits = 0 }) {
    const [text, draft] = useState();
    const commit = (n) => {
      draft(void 0);
      if (Number.isFinite(n)) set(+Math.max(min, Math.min(max, n)).toFixed(digits));
    };
    return /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        type: "number",
        "aria-label": label,
        min,
        max,
        step,
        value: text ?? value.toFixed(digits),
        onChange: (e) => draft(e.target.value),
        onBlur: (e) => commit(e.target.value === "" ? value : Number(e.target.value)),
        onKeyDown: (e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }
      }
    );
  }
  function Range({ value, set, min = 0, max = 1, step = 0.05, label, digits = 2 }) {
    return /* @__PURE__ */ MatrUI.createElement("div", { className: "range" }, /* @__PURE__ */ MatrUI.createElement("span", null, label), /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        "aria-label": label + "滑杆",
        type: "range",
        min,
        max,
        step,
        value,
        onChange: (e) => set(Number(e.target.value)),
        style: { "--pct": (value - min) / (max - min) * 100 + "%" }
      }
    ), /* @__PURE__ */ MatrUI.createElement(Numeric, { ...{ value, set, min, max, step, digits, label } }));
  }

  // src/web/catalog.ts
  function formatSize(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return "—";
    const units = ["B", "KB", "MB", "GB", "TB"];
    let unit = 0;
    while (bytes >= 1024 && unit < units.length - 1) {
      bytes /= 1024;
      unit++;
    }
    return `${Number(bytes.toFixed(unit >= 3 ? 2 : 1))} ${units[unit]}`;
  }
  function refreshedModel(m, old) {
    if (!old?.origin || old.id !== m.id || old.size !== m.size) return m;
    return { ...m, name: old.name, component: old.component, family: old.family, origin: old.origin };
  }

  // src/web/Nodes.tsx
  function Wire(props) {
    const { sourceX: x, sourceY: y, targetX: u, targetY: v, id: id2, sourceHandleId, selected } = props;
    const signal = sourceHandleId?.slice(4);
    let [path] = getBezierPath({ ...props, curvature: 0.4 });
    if (signal === "model" && u - x > 360 && y > v + 60) {
      const lane = Math.max(y - 54, Math.min(y + 54, v + 151));
      const r = Math.min(46, (lane - v) / 3);
      path = `M${x},${y} C${x + 31},${y} ${x + 34},${lane} ${x + 70},${lane} H${u - 55 - r} Q${u - 55},${lane} ${u - 55},${lane - r} V${v + r} Q${u - 55},${v} ${u},${v}`;
    }
    if (signal === "latent" && u - x > 360 && y > v + 90) {
      const bottom = y + 36;
      path = `M${x},${y} C${x + 46},${y} ${x + 27},${bottom} ${x + 92},${bottom} H${u - 96} C${u + 24},${bottom} ${u - 59},${v} ${u},${v}`;
    }
    if (signal === "negative" && u - x > 55 && y > v + 100) {
      path = `M${x},${y} C${x + 51},${y} ${u - 61},${v} ${u},${v}`;
    }
    return /* @__PURE__ */ MatrUI.createElement(BaseEdge, { id: id2, path, style: { stroke: colors[signal], strokeWidth: selected ? 3.4 : 2.1, opacity: selected ? 1 : 0.84 } });
  }
  function Port({ signal, out = false, label }) {
    const color = colors[signal];
    return /* @__PURE__ */ MatrUI.createElement("div", { className: "socket " + (out ? "output" : "input") }, /* @__PURE__ */ MatrUI.createElement(
      Handle,
      {
        id: (out ? "out-" : "in-") + signal,
        type: out ? "source" : "target",
        position: out ? Position.Right : Position.Left,
        style: { backgroundColor: color },
        title: signalNames[signal]
      }
    ), label ?? signalNames[signal]);
  }
  function Sockets({ inputs = [], outputs = [], simple = false }) {
    return /* @__PURE__ */ MatrUI.createElement("div", { className: "sockets" }, /* @__PURE__ */ MatrUI.createElement("div", null, inputs.map((s) => /* @__PURE__ */ MatrUI.createElement(Port, { key: s, signal: s }))), /* @__PURE__ */ MatrUI.createElement("div", null, outputs.map((s) => /* @__PURE__ */ MatrUI.createElement(Port, { key: s, signal: s, out: true, label: simple ? "条件" : void 0 }))));
  }
  function Models({ id: id2, data }) {
    const { models, pick, update, h3, settings } = useStudio();
    const model = models.find((m) => m.id === data.model);
    const layers = data.layers ?? [];
    const activeLayers = layers.filter((l) => l.enabled && l.weight !== 0).length;
    const [page, choose] = useState(0);
    const currentPage = Math.min(page, Math.max(0, layers.length - 1));
    useEffect(() => choose(0), [layers.length]);
    function change(index, change2) {
      update(id2, { layers: layers.map((l, i) => i === index ? { ...l, ...change2 } : l) }, "layers");
    }
    return /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, data.kind === "lora" && /* @__PURE__ */ MatrUI.createElement(Sockets, { inputs: ["model", "clip"], outputs: ["model", "clip"] }), /* @__PURE__ */ MatrUI.createElement("div", { className: "model-body nodrag" }, data.kind !== "lora" && /* @__PURE__ */ MatrUI.createElement("button", { className: "choose-model", onClick: () => pick({ node: id2, kind: data.kind === "vae" ? "vae" : "checkpoint" }) }, /* @__PURE__ */ MatrUI.createElement(Cover, { model }), /* @__PURE__ */ MatrUI.createElement("div", null, /* @__PURE__ */ MatrUI.createElement("strong", { title: model?.filename }, model?.name ?? "选择本地模型"), /* @__PURE__ */ MatrUI.createElement("small", null, model ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("span", null, model.family), formatSize(model.size)) : "打开模型库")), /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 16 })), data.kind === "model" && /* @__PURE__ */ MatrUI.createElement("button", { className: "video-weights", onClick: settings, title: "选择模型系列，一键下载文本编码器和 VAE" }, /* @__PURE__ */ MatrUI.createElement(Settings2, { size: 15 }), "配套下载 · 编码器与 VAE", /* @__PURE__ */ MatrUI.createElement(ChevronRight, { className: "push", size: 15 })), data.kind !== "vae" && (h3 ? /* @__PURE__ */ MatrUI.createElement("div", { className: "h3-layers" }, /* @__PURE__ */ MatrUI.createElement(Layers, { size: 15 }), "H3 工作流不支持 LoRA", activeLayers > 0 && /* @__PURE__ */ MatrUI.createElement("button", { className: "push", onClick: () => update(id2, { layers: layers.map((l) => ({ ...l, enabled: false })) }) }, "全部关闭")) : /* @__PURE__ */ MatrUI.createElement("div", { className: "lora-stack" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "stack-top" }, /* @__PURE__ */ MatrUI.createElement(Layers, { size: 15 }), " LoRA", layers.length > 1 && /* @__PURE__ */ MatrUI.createElement("div", { className: "pages" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "上一个 LoRA", onClick: () => choose((currentPage + layers.length - 1) % layers.length) }, /* @__PURE__ */ MatrUI.createElement(ChevronLeft, { size: 14 })), /* @__PURE__ */ MatrUI.createElement("span", null, currentPage + 1, " / ", layers.length), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "下一个 LoRA", onClick: () => choose((currentPage + 1) % layers.length) }, /* @__PURE__ */ MatrUI.createElement(ChevronRight, { size: 14 }))), /* @__PURE__ */ MatrUI.createElement("button", { title: "添加 LoRA", className: "icon push", onClick: () => pick({ kind: "lora", node: id2, add: true }) }, /* @__PURE__ */ MatrUI.createElement(Plus, { size: 16 }))), /* @__PURE__ */ MatrUI.createElement("div", { className: "layer-list nowheel" }, layers.map((layer, index) => {
      if (index !== currentPage) return null;
      const current = models.find((m) => m.id === layer.model);
      return /* @__PURE__ */ MatrUI.createElement("div", { className: "layer " + (layer.enabled ? "" : "inactive"), key: index }, /* @__PURE__ */ MatrUI.createElement("div", { className: "flex" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "field layer-name", title: current?.filename ?? "选择 LoRA", onClick: () => pick({ kind: "lora", node: id2, index }) }, /* @__PURE__ */ MatrUI.createElement("span", null, current?.name ?? "选择 LoRA"), /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 14 })), /* @__PURE__ */ MatrUI.createElement(Switch, { value: layer.enabled, label: "启用 LoRA " + (index + 1), set: (enabled) => change(index, { enabled }) }), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon remove-layer", title: "移除 LoRA", onClick: () => update(id2, { layers: layers.filter((_, i) => i !== index) }) }, /* @__PURE__ */ MatrUI.createElement(X, { size: 14 }))), /* @__PURE__ */ MatrUI.createElement(Range, { label: "强度", value: layer.weight, min: -2, max: 2, set: (weight) => change(index, { weight }) }));
    })), !layers.length && /* @__PURE__ */ MatrUI.createElement("button", { className: "empty-add", onClick: () => pick({ kind: "lora", node: id2, add: true }) }, /* @__PURE__ */ MatrUI.createElement(Plus, { size: 15 }), "添加 LoRA")))), data.kind !== "lora" && /* @__PURE__ */ MatrUI.createElement("div", { className: "model-ports" }, /* @__PURE__ */ MatrUI.createElement(Sockets, { outputs: data.kind === "vae" ? ["vae"] : ["clip", "model"] })));
  }
  function Prompts({ id: id2, data }) {
    const { editPrompt, update, toast, h3 } = useStudio();
    const def = spec(data.kind);
    const isPrompt = data.kind === "positive" || data.kind === "negative";
    const inactive = h3 && data.kind === "negative";
    const prompt = data.prompt ?? "";
    return /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, data.kind !== "note" && /* @__PURE__ */ MatrUI.createElement(Sockets, { inputs: def.inputs, outputs: def.outputs, simple: isPrompt }), /* @__PURE__ */ MatrUI.createElement("div", { className: "prompt nodrag" }, /* @__PURE__ */ MatrUI.createElement(
      "textarea",
      {
        "aria-label": def.name,
        value: prompt,
        disabled: inactive,
        spellCheck: false,
        placeholder: data.kind === "note" ? "记录创作想法…" : "输入文本…",
        className: "nowheel",
        onChange: (e) => update(id2, { prompt: e.target.value }, "text")
      }
    ), inactive ? /* @__PURE__ */ MatrUI.createElement("div", { className: "prompt-tools h3-note" }, /* @__PURE__ */ MatrUI.createElement(Info, { size: 14 }), "H3 仅使用正向提示词") : /* @__PURE__ */ MatrUI.createElement("div", { className: "prompt-tools" }, isPrompt ? /* @__PURE__ */ MatrUI.createElement("button", { onClick: () => editPrompt(id2) }, /* @__PURE__ */ MatrUI.createElement(Sparkles, { size: 14 }), "提示词助手") : /* @__PURE__ */ MatrUI.createElement("button", { onClick: async () => {
      try {
        await navigator.clipboard.writeText(prompt);
        toast("文本已复制");
      } catch {
        toast("请选中文本后按 Ctrl+C");
      }
    } }, /* @__PURE__ */ MatrUI.createElement(Copy, { size: 13 }), "复制文本"), /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }, prompt.length, " 字符"), /* @__PURE__ */ MatrUI.createElement("button", { title: "展开编辑", className: "icon", onClick: () => editPrompt(id2) }, /* @__PURE__ */ MatrUI.createElement(Maximize2, { size: 14 })))));
  }
  function VideoOutput({ data, h3 }) {
    const [align, stride, offset] = h3 ? [32, 17, 5] : [16, 4, 1];
    const fps = h3 ? 24 : data.fps;
    const frames = offset + Math.ceil(Math.max(0, data.seconds * fps - offset) / stride) * stride;
    const round = (n) => Math.ceil(n / align) * align;
    return /* @__PURE__ */ MatrUI.createElement("div", { className: "video-output" + (frames > 3600 ? " invalid" : ""), title: `宽高向上对齐至 ${align} 的倍数，帧数向上对齐至 ${stride}n + ${offset}` }, frames > 3600 ? "超过 3600 帧，请缩短时长" : `${round(data.w)} × ${round(data.h)} · ${frames} 帧 · ${(frames / fps).toFixed(2)} 秒`);
  }
  function Size({ id: id2, data }) {
    const { update, h3 } = useStudio();
    const video = data.kind === "videoSize";
    const step = video ? h3 ? 32 : 16 : 8;
    return /* @__PURE__ */ MatrUI.createElement("div", { className: "size-body" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "dimensions nodrag" }, /* @__PURE__ */ MatrUI.createElement("label", null, "宽度", /* @__PURE__ */ MatrUI.createElement("div", { className: "field" }, /* @__PURE__ */ MatrUI.createElement(Numeric, { value: data.w, min: 64, max: 4096, step, label: "宽度", set: (w) => update(id2, { w }) }))), /* @__PURE__ */ MatrUI.createElement("button", { title: "交换宽高", className: "icon", onClick: () => update(id2, { w: data.h, h: data.w }) }, /* @__PURE__ */ MatrUI.createElement(ArrowLeftRight, { size: 16 })), /* @__PURE__ */ MatrUI.createElement("label", null, "高度", /* @__PURE__ */ MatrUI.createElement("div", { className: "field" }, /* @__PURE__ */ MatrUI.createElement(Numeric, { value: data.h, min: 64, max: 4096, step, label: "高度", set: (h) => update(id2, { h }) })))), !video ? /* @__PURE__ */ MatrUI.createElement("div", { className: "batch nodrag" }, "批次大小", /* @__PURE__ */ MatrUI.createElement("div", { className: "field" }, /* @__PURE__ */ MatrUI.createElement("button", { title: "减少数量", onClick: () => update(id2, { batch: Math.max(1, data.batch - 1) }) }, /* @__PURE__ */ MatrUI.createElement(Minus, { size: 13 })), /* @__PURE__ */ MatrUI.createElement(Numeric, { value: data.batch, min: 1, max: 8, label: "批次大小", set: (batch) => update(id2, { batch }) }), /* @__PURE__ */ MatrUI.createElement("button", { title: "增加数量", onClick: () => update(id2, { batch: Math.min(8, data.batch + 1) }) }, /* @__PURE__ */ MatrUI.createElement(Plus, { size: 13 })))) : /* @__PURE__ */ MatrUI.createElement("div", { className: "dimensions nodrag" }, /* @__PURE__ */ MatrUI.createElement("label", null, "时长 (s)", /* @__PURE__ */ MatrUI.createElement("div", { className: "field" }, /* @__PURE__ */ MatrUI.createElement(Numeric, { min: 1, value: data.seconds, max: 120, label: "时长", set: (seconds) => update(id2, { seconds }) }))), /* @__PURE__ */ MatrUI.createElement("span", null), /* @__PURE__ */ MatrUI.createElement("label", null, "帧率 (fps)", h3 ? /* @__PURE__ */ MatrUI.createElement("span", { className: "field", title: "H3 固定使用 24 fps" }, "24 · 固定") : /* @__PURE__ */ MatrUI.createElement(Dropdown, { value: String(data.fps), options: ["12", "16", "24", "25", "30", "48", "60"], label: "帧率", set: (fps) => update(id2, { fps: +fps }) }))), video && /* @__PURE__ */ MatrUI.createElement(VideoOutput, { data, h3 }), /* @__PURE__ */ MatrUI.createElement(Port, { signal: "latent", out: true }));
  }
  function Sampler({ id: id2, data }) {
    const { update, h3 } = useStudio();
    const def = spec(data.kind);
    return /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Sockets, { inputs: def.inputs, outputs: def.outputs }), /* @__PURE__ */ MatrUI.createElement("div", { className: "params nodrag" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "seed" }, /* @__PURE__ */ MatrUI.createElement("label", null, "随机种子"), /* @__PURE__ */ MatrUI.createElement("div", { className: "field" }, /* @__PURE__ */ MatrUI.createElement(Numeric, { label: "随机种子", value: data.seed, set: (seed) => update(id2, { seed }), max: 4294967295 }), /* @__PURE__ */ MatrUI.createElement("button", { title: "随机种子", className: "icon", onClick: () => update(id2, { seed: Math.floor(Math.random() * 4294967296) }) }, /* @__PURE__ */ MatrUI.createElement(Dices, { size: 16 })))), /* @__PURE__ */ MatrUI.createElement(Range, { label: "步数", value: data.steps, min: 1, max: 100, step: 1, digits: 0, set: (steps) => update(id2, { steps }, "steps") }), h3 && data.kind === "videoSampler" ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("div", { className: "h3-note" }, /* @__PURE__ */ MatrUI.createElement(Info, { size: 14 }), "H3 固定参数 · 不使用 CFG"), /* @__PURE__ */ MatrUI.createElement("div", { className: "fixed-sampler" }, /* @__PURE__ */ MatrUI.createElement("span", null, "采样器"), /* @__PURE__ */ MatrUI.createElement("b", null, "res_multistep"), /* @__PURE__ */ MatrUI.createElement("span", null, "调度器"), /* @__PURE__ */ MatrUI.createElement("b", null, "Simple"), /* @__PURE__ */ MatrUI.createElement("span", null, "降噪"), /* @__PURE__ */ MatrUI.createElement("b", null, "1.00"))) : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Range, { label: "CFG", value: data.cfg, max: 30, step: 0.1, digits: 1, set: (cfg) => update(id2, { cfg }, "cfg") }), /* @__PURE__ */ MatrUI.createElement("div", { className: "seed" }, /* @__PURE__ */ MatrUI.createElement("label", null, "采样器"), /* @__PURE__ */ MatrUI.createElement(Dropdown, { label: "采样器", value: data.algorithm, options: ["DPM++ 2M", "DPM++ SDE", "Euler", "Euler a", "UniPC", "DDIM"], set: (algorithm) => update(id2, { algorithm }) })), /* @__PURE__ */ MatrUI.createElement("div", { className: "seed" }, /* @__PURE__ */ MatrUI.createElement("label", null, "调度器"), /* @__PURE__ */ MatrUI.createElement(Dropdown, { label: "调度器", value: data.scheduler, options: ["Karras", "Simple", "Normal", "Exponential", "SGM Uniform"], set: (scheduler) => update(id2, { scheduler }) })), /* @__PURE__ */ MatrUI.createElement(Range, { label: "降噪", value: data.denoise, set: (denoise) => update(id2, { denoise }, "denoise") }))));
  }
  function Clip({ src, onSize }) {
    const ref = useRef(null);
    const [playing, setPlaying] = useState(false);
    const [time2, seek] = useState(0);
    const [duration, setDuration] = useState(0);
    const [broken, unavailable] = useState(false);
    function clock(seconds) {
      const tenths = Math.round(seconds * 10);
      const fraction = duration < 3 && tenths % 10 ? "." + tenths % 10 : "";
      return Math.floor(tenths / 600) + ":" + String(Math.floor(tenths / 10) % 60).padStart(2, "0") + fraction;
    }
    function metadata(video) {
      if (video.videoWidth && video.videoHeight) onSize(video.videoWidth, video.videoHeight);
      const seconds = Number.isFinite(video.duration) ? video.duration : video.seekable.length ? video.seekable.end(video.seekable.length - 1) : 0;
      setDuration(seconds);
    }
    function toggle() {
      const video = ref.current;
      if (!video) return;
      if (video.paused) void video.play().catch(() => notify("视频暂时无法播放，可另存到本机查看"));
      else video.pause();
    }
    if (broken) return /* @__PURE__ */ MatrUI.createElement("div", { className: "media-error" }, "此视频无法预览，可另存到本机查看");
    return /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("button", { className: "clip " + (playing ? "playing" : ""), title: playing ? "暂停" : "播放视频", onClick: toggle }, /* @__PURE__ */ MatrUI.createElement(
      "video",
      {
        ref,
        onTimeUpdate: (e) => seek(e.currentTarget.currentTime),
        src,
        onLoadedMetadata: (e) => metadata(e.currentTarget),
        onDurationChange: (e) => metadata(e.currentTarget),
        onError: () => unavailable(true),
        muted: true,
        loop: true,
        playsInline: true,
        preload: "auto",
        onPlay: () => setPlaying(true),
        onPause: () => setPlaying(false)
      }
    ), /* @__PURE__ */ MatrUI.createElement("i", null, playing ? /* @__PURE__ */ MatrUI.createElement(Pause, { size: 21 }) : /* @__PURE__ */ MatrUI.createElement(Play, { fill: "currentColor", size: 21 })), duration > 0 && /* @__PURE__ */ MatrUI.createElement("time", null, clock(duration))), /* @__PURE__ */ MatrUI.createElement("div", { className: "timeline" }, /* @__PURE__ */ MatrUI.createElement("button", { title: playing ? "暂停播放" : "开始播放", onClick: toggle }, playing ? /* @__PURE__ */ MatrUI.createElement(Pause, { size: 16 }) : /* @__PURE__ */ MatrUI.createElement(Play, { fill: "currentColor", size: 15 })), /* @__PURE__ */ MatrUI.createElement("span", null, clock(time2)), /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        type: "range",
        min: 0,
        max: duration || 1,
        disabled: !duration,
        step: 0.01,
        value: Math.min(time2, duration),
        style: { "--pct": (duration ? Math.min(time2 / duration, 1) * 100 : 0) + "%" },
        "aria-label": "播放进度",
        onChange: (e) => {
          if (ref.current) ref.current.currentTime = +e.currentTarget.value;
          seek(+e.currentTarget.value);
        }
      }
    ), /* @__PURE__ */ MatrUI.createElement("span", null, duration ? clock(duration) : "–:––")));
  }
  function Preview({ mode }) {
    const { starred, star, enlarge, progress, phase, latest } = useStudio();
    const product = latest?.[mode];
    const key = product?.file ?? mode;
    const src = product?.url ?? media[mode];
    const video = mode === "video";
    const [measured, measure] = useState({ src: "", label: "" });
    const [failed, fail] = useState("");
    const onSize = (w, h) => measure({ src, label: w + " × " + h });
    const dimensions = product?.width && product.height ? product.width + " × " + product.height : measured.src === src ? measured.label : "";
    const caption = product ? dimensions || formatSize(product.bytes) : video ? "960 × 540  ·  24 fps" : "1122 × 1402";
    function save() {
      if (!product) return downloadMedia(mode);
      native("exportProduct", product.file).then((ok) => {
        if (ok) notify("作品已另存");
      }).catch(report);
    }
    return /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("div", { className: "preview-in" }, /* @__PURE__ */ MatrUI.createElement(Port, { signal: mode }), /* @__PURE__ */ MatrUI.createElement("span", { className: product ? "has-output" : "", title: product?.file }, product ? "最新作品" : "示例")), /* @__PURE__ */ MatrUI.createElement("div", { className: "preview-body nodrag" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "preview-media" + (product ? " has-output" : "") }, video ? /* @__PURE__ */ MatrUI.createElement(Clip, { key: src, src, onSize }) : failed === src ? /* @__PURE__ */ MatrUI.createElement("div", { className: "media-error" }, "图片不可用，请检查输出目录") : /* @__PURE__ */ MatrUI.createElement("button", { title: "查看大图", onClick: () => enlarge(mode, product) }, /* @__PURE__ */ MatrUI.createElement(
      "img",
      {
        src,
        draggable: false,
        alt: product?.file ?? "夏日海风示例图",
        onError: () => fail(src),
        onLoad: (e) => onSize(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)
      }
    )), progress > 0 && /* @__PURE__ */ MatrUI.createElement("div", { className: "progress" }, /* @__PURE__ */ MatrUI.createElement("div", null, /* @__PURE__ */ MatrUI.createElement("strong", null, phase || "生成中", " · ", Math.round(progress), "%"), /* @__PURE__ */ MatrUI.createElement("div", null, /* @__PURE__ */ MatrUI.createElement("i", { style: { width: progress + "%" } }))))), /* @__PURE__ */ MatrUI.createElement("div", { className: "preview-actions" }, /* @__PURE__ */ MatrUI.createElement("span", { title: product?.file }, caption), /* @__PURE__ */ MatrUI.createElement(
      "button",
      {
        className: "icon push " + (starred[key] ? "liked" : ""),
        "aria-pressed": !!starred[key],
        title: starred[key] ? "取消收藏" : "收藏到作品库",
        onClick: () => star(key)
      },
      /* @__PURE__ */ MatrUI.createElement(Heart, { size: 17, fill: starred[key] ? "currentColor" : "none" })
    ), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: product ? "另存作品" : "下载示例", onClick: save }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "放大预览", onClick: () => enlarge(mode, product) }, /* @__PURE__ */ MatrUI.createElement(Expand, { size: 16 })))));
  }
  function Extra({ id: id2, data }) {
    const { update } = useStudio();
    const def = spec(data.kind);
    const [url, setUrl] = useState("");
    useEffect(() => () => {
      if (url) URL.revokeObjectURL(url);
    }, [url]);
    const isMovie = data.kind === "videoUpload";
    const Icon = isMovie ? Film : Image;
    return /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Sockets, { inputs: def.inputs, outputs: def.outputs }), /* @__PURE__ */ MatrUI.createElement("div", { className: "extras nodrag" }, (isMovie || data.kind === "upload") && /* @__PURE__ */ MatrUI.createElement("label", { className: "upload" }, /* @__PURE__ */ MatrUI.createElement("input", { type: "file", hidden: true, accept: isMovie ? "video/*" : "image/*", onChange: (e) => {
      const f = e.target.files?.[0];
      if (f) setUrl(URL.createObjectURL(f));
    } }), url ? isMovie ? /* @__PURE__ */ MatrUI.createElement("video", { muted: true, src: url }) : /* @__PURE__ */ MatrUI.createElement("img", { src: url }) : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Icon, { size: 28 }), /* @__PURE__ */ MatrUI.createElement("span", null, /* @__PURE__ */ MatrUI.createElement(Upload, { size: 14 }), "选择本地", isMovie ? "视频" : "图片"))), data.amount != null && /* @__PURE__ */ MatrUI.createElement(
      Range,
      {
        label: data.kind === "frame" ? "强度" : data.kind === "capture" ? "帧号" : "倍率",
        value: data.amount,
        min: data.kind === "frame" ? 0 : 1,
        max: data.kind === "frame" ? 1 : data.kind === "capture" ? 200 : 8,
        step: data.kind === "frame" ? 0.05 : 1,
        digits: data.kind === "frame" ? 2 : 0,
        set: (amount) => update(id2, { amount }, "amount")
      }
    ), data.kind === "decode" && /* @__PURE__ */ MatrUI.createElement("div", { className: "auto-label" }, /* @__PURE__ */ MatrUI.createElement(Check, { size: 15 }), "自动匹配输出尺寸")));
  }
  function StudioNode({ data, id: id2 }) {
    const { nodeMenu, update } = useStudio();
    const { name, icon: Icon, tone, width, inputs, outputs } = spec(data.kind);
    const refresh = useUpdateNodeInternals();
    useEffect(() => {
      refresh(id2);
    }, [data.collapsed, id2, refresh]);
    let body;
    if (data.collapsed) body = /* @__PURE__ */ MatrUI.createElement(Sockets, { inputs, outputs });
    else switch (data.kind) {
      case "model":
      case "vae":
      case "lora":
        body = /* @__PURE__ */ MatrUI.createElement(Models, { ...{ id: id2, data } });
        break;
      case "positive":
      case "negative":
      case "merge":
      case "text":
      case "note":
        body = /* @__PURE__ */ MatrUI.createElement(Prompts, { ...{ id: id2, data } });
        break;
      case "size":
      case "videoSize":
        body = /* @__PURE__ */ MatrUI.createElement(Size, { ...{ id: id2, data } });
        break;
      case "sampler":
      case "videoSampler":
        body = /* @__PURE__ */ MatrUI.createElement(Sampler, { ...{ id: id2, data } });
        break;
      case "preview":
      case "videoPreview":
        body = /* @__PURE__ */ MatrUI.createElement(Preview, { mode: data.kind === "preview" ? "image" : "video" });
        break;
      default:
        body = /* @__PURE__ */ MatrUI.createElement(Extra, { ...{ id: id2, data } });
    }
    return /* @__PURE__ */ MatrUI.createElement("section", { className: `flow-node ${tone} kind-${data.kind}${data.collapsed ? " small" : ""}`, style: { width } }, /* @__PURE__ */ MatrUI.createElement("header", { className: "node-title", onDoubleClick: () => update(id2, { collapsed: !data.collapsed }) }, data.collapsed ? /* @__PURE__ */ MatrUI.createElement("button", { className: "icon nodrag", title: "展开节点", onClick: () => update(id2, { collapsed: false }) }, /* @__PURE__ */ MatrUI.createElement(ChevronRight, { size: 16 })) : /* @__PURE__ */ MatrUI.createElement(Icon, { size: 18, strokeWidth: 2.1 }), /* @__PURE__ */ MatrUI.createElement("strong", null, data.title || name), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon nodrag push", title: "节点操作", onClick: (e) => nodeMenu(id2, e) }, /* @__PURE__ */ MatrUI.createElement(MoreHorizontal, { size: 19 }))), body);
  }

  // src/web/Canvas.tsx
  var nodeTypes = { studio: StudioNode };
  var edgeTypes = { wire: Wire };
  var miniColors = { violet: "#d7c8fb", mint: "#ace9d6", pink: "#ffc6d1", orange: "#ffdbb5", blue: "#afc9fc", sky: "#bee1fc", indigo: "#cbc9fa", yellow: "#fee6a7" };
  var fitOptions = { padding: { x: "3.5%", top: "9%", bottom: "14%" }, maxZoom: 1.18, minZoom: 0.17 };
  function Side({ toggle, find, compact }) {
    const { add, pick, mode, downloads } = useStudio();
    const [query, search] = useState("");
    const [folded, setFold] = useState(["工具"]);
    const ref = useRef(null);
    useEffect(() => {
      if (find) {
        ref.current?.focus();
        ref.current?.select();
      }
    }, [find]);
    const filter = query.trim().toLowerCase();
    const sorted = mode === "video" ? [groups[0], groups[1], groups[4], groups[2], groups[3], groups[5]] : groups;
    return /* @__PURE__ */ MatrUI.createElement("aside", { className: "sidebar " + (compact ? "compact" : "") }, /* @__PURE__ */ MatrUI.createElement("header", null, /* @__PURE__ */ MatrUI.createElement("strong", null, "节点库"), /* @__PURE__ */ MatrUI.createElement("button", { title: "收起节点库", className: "icon push", onClick: toggle }, /* @__PURE__ */ MatrUI.createElement(PanelLeftClose, { size: 17 }))), /* @__PURE__ */ MatrUI.createElement("label", { className: "search" }, /* @__PURE__ */ MatrUI.createElement(Search, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("input", { ref, value: query, placeholder: "搜索节点", onKeyDown: (e) => {
      if (e.key === "Escape") {
        search("");
        ref.current?.blur();
      }
    }, onChange: (e) => search(e.target.value) }), query ? /* @__PURE__ */ MatrUI.createElement("button", { title: "清空搜索", onClick: () => search("") }, /* @__PURE__ */ MatrUI.createElement(X, { size: 14 })) : /* @__PURE__ */ MatrUI.createElement("kbd", null, "/")), /* @__PURE__ */ MatrUI.createElement("div", { className: "group-scroll" }, sorted.map(([name, all]) => {
      const items = all.filter((k) => [k, spec(k).name, spec(k).keywords].join(" ").toLowerCase().includes(filter));
      if (!items.length) return null;
      const open = !!filter || !folded.includes(name);
      const Arrow = open ? ChevronDown : ChevronRight;
      return /* @__PURE__ */ MatrUI.createElement("section", { className: "node-group " + spec(all[0]).tone, key: name }, /* @__PURE__ */ MatrUI.createElement("button", { className: "group-name", "aria-expanded": open, onClick: () => {
        search("");
        setFold(open ? [...folded, name] : folded.filter((s) => s !== name));
      } }, /* @__PURE__ */ MatrUI.createElement(Arrow, { size: 15 }), /* @__PURE__ */ MatrUI.createElement("b", null, name), /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }, items.length)), open && items.map((k) => {
        const { icon: Icon, name: name2 } = spec(k);
        const draft = ["vae", "decode", "upload", "text", "merge", "upscale", "frame", "videoUpload", "capture"].includes(k);
        return /* @__PURE__ */ MatrUI.createElement(
          "button",
          {
            draggable: true,
            key: k,
            className: "node-item",
            title: draft ? name2 + " · 仅用于编排预览，未参与推理" : "点击或拖拽添加" + name2,
            onClick: () => add(k),
            onDragStart: (e) => {
              e.dataTransfer.effectAllowed = "copy";
              e.dataTransfer.setData("application/matr", k);
            }
          },
          /* @__PURE__ */ MatrUI.createElement(Icon, { size: 16 }),
          name2,
          draft ? /* @__PURE__ */ MatrUI.createElement("small", { className: "push" }, "仅预览") : /* @__PURE__ */ MatrUI.createElement(GripVertical, { className: "push", size: 14 })
        );
      }));
    }), /* @__PURE__ */ MatrUI.createElement("div", { className: "no-nodes" }, "未找到匹配节点")), /* @__PURE__ */ MatrUI.createElement("footer", null, /* @__PURE__ */ MatrUI.createElement("button", { className: "btn online-btn", onClick: () => pick({ kind: "all", online: true }), title: "从魔搭或 Hugging Face 下载模型" }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 15 }), downloadLabel(downloads.transfer)), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: () => pick({ kind: "all" }) }, /* @__PURE__ */ MatrUI.createElement(FolderInput, { size: 16 }), "导入本地模型")));
  }
  function arranged(flow, mode) {
    const slots = layout(mode);
    let count = 0;
    return flow.nodes.map((n) => {
      const i = slots.findIndex(([k]) => n.data.kind === k);
      let position;
      if (i > -1) {
        const [, x, y] = slots.splice(i, 1)[0];
        position = { x, y };
      } else {
        position = { x: count % 4 * 400, y: 720 + Math.floor(count / 4) * 590 };
        count++;
      }
      return { ...n, position };
    });
  }
  function Canvas({ flow, showSide, toggle, find, remember, onNodesChange, onEdgesChange, onConnect, removeEdge, addAt, arrange, dots, map, toggleMap, cloud: cloud2, openCloud }) {
    const { mode, add, nodeMenu, openMenu } = useStudio();
    const [hand, setHand] = useState(false);
    const [locked, lock] = useState(false);
    const api = useReactFlow();
    const { zoom } = useViewport();
    const area = useRef(null);
    const fit = (duration = 260) => void api.fitView({ ...fitOptions, duration });
    useEffect(() => {
      const obs = new ResizeObserver(() => {
        requestAnimationFrame(() => fit(0));
      });
      obs.observe(area.current);
      return () => obs.disconnect();
    }, [mode]);
    function context(e) {
      e.preventDefault();
      const p = api.screenToFlowPosition({ x: e.clientX, y: e.clientY });
      const items = [{ label: "搜索节点", icon: Search, key: "/", run: find }];
      const kinds2 = ["model", "lora", "positive", mode === "image" ? "size" : "videoSize", mode === "image" ? "sampler" : "videoSampler", mode === "image" ? "preview" : "videoPreview", "note"];
      kinds2.forEach((k) => items.push({ label: spec(k).name, icon: spec(k).icon, run: () => addAt(k, p) }));
      openMenu({ x: e.clientX, y: e.clientY, items });
    }
    return /* @__PURE__ */ MatrUI.createElement("div", { ref: area, className: "canvas " + (hand ? "hand" : "") }, /* @__PURE__ */ MatrUI.createElement(
      ReactFlow,
      {
        key: mode,
        nodeTypes,
        edgeTypes,
        nodes: flow.nodes,
        edges: flow.edges,
        fitView: true,
        fitViewOptions: fitOptions,
        minZoom: 0.12,
        maxZoom: 2.25,
        nodesDraggable: !locked && !hand,
        nodesConnectable: !locked && !hand,
        onNodesChange,
        onEdgesChange,
        onConnect,
        onNodeDragStart: remember,
        onSelectionDragStart: remember,
        isValidConnection: (c) => canConnect(c, flow.nodes),
        onBeforeDelete: async () => {
          if (locked) return false;
          remember();
          return true;
        },
        onNodeContextMenu: (e, n) => {
          e.preventDefault();
          nodeMenu(n.id, e);
        },
        onEdgeContextMenu: (e, edge) => {
          e.preventDefault();
          openMenu({ x: e.clientX, y: e.clientY, items: [{ label: "断开连接", danger: true, run: () => removeEdge(edge.id) }] });
        },
        onPaneContextMenu: context,
        onDoubleClick: (e) => {
          if (e.target.classList.contains("react-flow__pane")) context(e);
        },
        onDragOver: (e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
        },
        onDrop: (e) => {
          e.preventDefault();
          const k = e.dataTransfer.getData("application/matr");
          if (groups.some(([, keys2]) => keys2.includes(k))) addAt(k, api.screenToFlowPosition({ x: e.clientX - zoom * spec(k).width / 2, y: e.clientY - zoom * 20 }));
        },
        nodesFocusable: !locked,
        selectionMode: SelectionMode.Partial,
        deleteKeyCode: ["Backspace", "Delete"],
        panOnDrag: hand ? true : [1],
        panActivationKeyCode: "Space",
        selectionOnDrag: !hand,
        zoomOnDoubleClick: false,
        elevateNodesOnSelect: true,
        proOptions: { hideAttribution: true },
        defaultEdgeOptions: { type: "wire" },
        connectionLineStyle: { stroke: "#6090ff", strokeWidth: 2 }
      },
      dots && /* @__PURE__ */ MatrUI.createElement(Background, { color: "#c3cfde", gap: 24, size: 1.44, variant: BackgroundVariant.Dots }),
      map && /* @__PURE__ */ MatrUI.createElement(
        MiniMap,
        {
          pannable: true,
          zoomable: true,
          nodeColor: (n) => miniColors[spec(n.data.kind).tone],
          nodeBorderRadius: 12,
          position: "bottom-right",
          maskColor: "#e6edf983",
          maskStrokeWidth: 1.5,
          maskStrokeColor: "#a4bdf5",
          offsetScale: 7,
          ariaLabel: "小地图"
        }
      )
    ), !showSide && /* @__PURE__ */ MatrUI.createElement("button", { title: "展开节点库", className: "icon show-side float", onClick: toggle }, /* @__PURE__ */ MatrUI.createElement(PanelLeftOpen, { size: 18 })), cloud2 && /* @__PURE__ */ MatrUI.createElement("button", { className: "cloud-strip float", onClick: openCloud }, "Matr Verse · ", cloud2, "　仅使用云模板参数 ", /* @__PURE__ */ MatrUI.createElement(ChevronRight, { size: 15 })), !flow.nodes.length && /* @__PURE__ */ MatrUI.createElement("div", { className: "blank" }, /* @__PURE__ */ MatrUI.createElement(FilePlus2, { size: 34 }), /* @__PURE__ */ MatrUI.createElement("strong", null, "空白工作流"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: find }, "从节点库添加")), /* @__PURE__ */ MatrUI.createElement("div", { className: "zoom-tools float" }, /* @__PURE__ */ MatrUI.createElement("button", { title: "缩小", onClick: () => void api.zoomOut({ duration: 180 }) }, /* @__PURE__ */ MatrUI.createElement(Minus, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "percent", title: "还原到 100%", onClick: () => void api.zoomTo(1, { duration: 180 }) }, Math.round(zoom * 100), "%"), /* @__PURE__ */ MatrUI.createElement("button", { title: "放大", onClick: () => void api.zoomIn({ duration: 180 }) }, /* @__PURE__ */ MatrUI.createElement(Plus, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("i", null), /* @__PURE__ */ MatrUI.createElement("button", { title: "适应画布 (F)", onClick: () => fit() }, /* @__PURE__ */ MatrUI.createElement(Scan, { size: 17 }))), /* @__PURE__ */ MatrUI.createElement("div", { className: "toolbox float" }, /* @__PURE__ */ MatrUI.createElement("button", { title: "选择", className: !hand ? "current" : "", onClick: () => setHand(false) }, /* @__PURE__ */ MatrUI.createElement(MousePointer2, { size: 18, fill: !hand ? "currentColor" : "none" })), /* @__PURE__ */ MatrUI.createElement("button", { title: "平移 (空格拖动)", className: hand ? "current" : "", onClick: () => setHand(true) }, /* @__PURE__ */ MatrUI.createElement(Hand, { size: 18 })), /* @__PURE__ */ MatrUI.createElement("i", null), /* @__PURE__ */ MatrUI.createElement("button", { title: "添加节点", onClick: (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      context({ ...e, preventDefault: () => {
      }, clientX: r.x, clientY: r.y - 298 });
    } }, /* @__PURE__ */ MatrUI.createElement(Plus, { size: 19 })), /* @__PURE__ */ MatrUI.createElement("button", { title: "添加便签", onClick: () => add("note") }, /* @__PURE__ */ MatrUI.createElement(StickyNote, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { title: "自动排列", onClick: arrange }, /* @__PURE__ */ MatrUI.createElement(LayoutGrid, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("i", null), /* @__PURE__ */ MatrUI.createElement("button", { title: locked ? "解锁位置" : "锁定位置", className: locked ? "current" : "", onClick: () => lock(!locked) }, locked ? /* @__PURE__ */ MatrUI.createElement(LockKeyhole, { size: 17 }) : /* @__PURE__ */ MatrUI.createElement(UnlockKeyhole, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { title: "小地图", className: map ? "toggled" : "", onClick: toggleMap }, /* @__PURE__ */ MatrUI.createElement(Map2, { size: 18 }))));
  }

  // src/web/Online.tsx
  var providers = { modelscope: "魔搭 ModelScope", hf: "Hugging Face" };
  var directories = {
    checkpoint: "checkpoints",
    lora: "loras",
    vae: "vae",
    text_encoder: "text_encoders",
    controlnet: "controlnet"
  };
  var labels = {
    idle: "",
    preparing: "正在准备",
    downloading: "正在下载",
    verifying: "正在校验",
    done: "已加入本地模型库",
    paused: "已暂停",
    failed: "下载失败"
  };
  var counts = new Intl.NumberFormat("zh-CN", { notation: "compact", maximumFractionDigits: 1 });
  var direct = (q) => /^https?:\/\//i.test(q) || /^[^/\s]+\/[^/\s]+\/?$/.test(q);
  var filename = (path) => path.split("/").pop();
  var sharded = (path) => /-\d+-of-\d+\.safetensors$/i.test(path);
  function infer(file, preferred) {
    const match = (value) => {
      if (/control[-_ ]?net/i.test(value)) return "controlnet";
      if (/lora|lycoris/i.test(value)) return "lora";
      if (/text[-_ ]?encoder|umt5|clip_[gl]|qwen3vl/i.test(value)) return "text_encoder";
      if (/vae|^ae\.safetensors$/i.test(value)) return "vae";
      if (/checkpoints?\/|diffusion_models?\/|unet\//i.test(value)) return "checkpoint";
    };
    return match(file.path) ?? match(file.repo) ?? (preferred === "all" ? "checkpoint" : preferred);
  }
  function Status({ transfer: t, back, cancel, locate }) {
    if (t.state === "idle") return null;
    const progress = t.total ? Math.min(100, 100 * (t.received ?? 0) / t.total) : 0;
    const busy = ["preparing", "downloading", "verifying"].includes(t.state);
    const text = t.state === "failed" ? t.error || "请重新选择文件后重试" : t.state === "done" ? (t.verified ? "SHA-256 校验通过" : "已完成文件检查") + (t.model ? " · " + kinds[t.model.kind] : "") : t.state === "paused" ? "重新选择同一文件和目录可续传" : t.state === "verifying" ? "检查文件完整性，请稍候" : [formatSize(t.received ?? 0) + (t.total ? " / " + formatSize(t.total) : ""), t.speed ? formatSize(t.speed) + "/s" : "", "关闭面板后继续下载"].filter(Boolean).join("  ·  ");
    return /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-status " + t.state }, /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-row" }, /* @__PURE__ */ MatrUI.createElement("strong", { role: "status" }, t.state === "done" ? /* @__PURE__ */ MatrUI.createElement(Check, { size: 16 }) : t.state === "failed" ? /* @__PURE__ */ MatrUI.createElement(Info, { size: 16 }) : null, labels[t.state]), /* @__PURE__ */ MatrUI.createElement("span", { className: "hub-name", title: [t.repo, t.path].filter(Boolean).join("/") }, t.path && filename(t.path)), t.state === "downloading" && !!t.total && /* @__PURE__ */ MatrUI.createElement("b", null, progress.toFixed(1), "%"), (t.state === "preparing" || t.state === "downloading") && /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: cancel }, /* @__PURE__ */ MatrUI.createElement(Pause, { size: 13 }), "暂停"), t.state === "done" && /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: back }, "返回本地库"), locate && (t.state === "paused" || t.state === "failed") && /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: locate }, "定位文件")), busy && /* @__PURE__ */ MatrUI.createElement("progress", { max: 100, value: t.total && t.state === "downloading" ? progress : void 0, "aria-label": "模型下载进度" }), /* @__PURE__ */ MatrUI.createElement("p", { title: text }, text));
  }
  function Online({ preferred, back, transfer, start, cancel }) {
    const [provider, source] = useState(() => (transfer.provider ?? read("hubProvider", "modelscope")) === "hf" ? "hf" : "modelscope");
    const [q, query] = useState("");
    const [credentials, showCredentials] = useState(false);
    const [tokens, setTokens] = useState({ modelscope: "", hf: "" });
    const [directory, folder] = useState();
    const [folderError, setFolderError] = useState("");
    const [choosing, choose] = useState(false);
    const [result, results] = useState();
    const [listing, open] = useState();
    const [selected, select] = useState();
    const [kind, category] = useState(preferred === "all" ? "checkpoint" : preferred);
    const [error, warn] = useState("");
    const [pending2, loading] = useState("");
    const [filter, refine] = useState("");
    const request = useRef(0);
    const scroll = useRef(null);
    const token = tokens[provider].trim();
    const busy = ["preparing", "downloading", "verifying"].includes(transfer.state);
    const match = selected && transfer.repo === selected.repo && transfer.path === selected.path && transfer.provider === provider;
    const same = match && (!transfer.kind || transfer.kind === kind);
    const resume = same && transfer.state === "paused";
    const installed = same && transfer.state === "done" && transfer.model?.origin?.revision === selected?.revision;
    const missingSpace = selected && directory?.free != null && selected.size - (same ? transfer.received ?? 0 : 0) > directory.free;
    const visible = listing?.files.filter((file) => file.path.toLowerCase().includes(filter.trim().toLowerCase())) ?? [];
    const installKind = busy ? transfer.kind : selected ? kind : void 0;
    const installPath = directory?.path && installKind ? directory.path.replace(/[\\/]+$/, "") + "\\" + directories[installKind] : directory?.path;
    const canLocate = transfer.repo && transfer.path && !match && !pending2 && (transfer.provider === "hf" || transfer.provider === "modelscope");
    const term = q.trim();
    const suggestions = preferred === "lora" ? ["SDXL LoRA", "Wan LoRA", "SD 1.5 LoRA"] : ["SDXL", "Stable Diffusion 1.5", "Wan 2.1", "MiniMax H3", "LoRA"];
    async function getFolder(op) {
      choose(true);
      try {
        const selected2 = await native("hub", { op });
        if (selected2) {
          folder(selected2);
          setFolderError("");
        }
      } catch (e) {
        setFolderError(e.message);
      } finally {
        choose(false);
      }
    }
    useEffect(() => () => {
      request.current++;
    }, []);
    useEffect(() => {
      void getFolder("directory");
    }, [transfer.model?.id]);
    function reset(next) {
      request.current++;
      source(next);
      void write("hubProvider", next);
      results(void 0);
      open(void 0);
      select(void 0);
      showCredentials(false);
      warn("");
      loading("");
    }
    function pick(file, from) {
      select(file);
      const existing = transfer.provider === from && transfer.repo === file.repo && transfer.path === file.path;
      category(existing && transfer.kind ? transfer.kind : infer(file, preferred));
    }
    async function fetchList(op, value, from = provider, target) {
      const id2 = ++request.current;
      warn("");
      loading(op === "search" ? "正在搜索模型…" : "正在读取仓库文件…");
      select(void 0);
      open(void 0);
      refine("");
      if (op === "search") results(void 0);
      try {
        const auth = { op, provider: from, token: tokens[from].trim() };
        if (op === "search") {
          const { items } = await native("hub", { ...auth, q: value });
          if (id2 === request.current) results({ term: value, items });
        } else {
          const { files } = await native("hub", { ...auth, repo: value });
          if (id2 !== request.current) return;
          open({ repo: files[0]?.repo || value, files });
          const file = files.find((f) => f.path === target) ?? files.find((f) => !sharded(f.path) && infer(f, "all") === preferred) ?? files.find((f) => !sharded(f.path)) ?? files[0];
          if (target && !files.some((f) => f.path === target)) warn("文件已从仓库移除，请重新选择。");
          else if (file) pick(file, from);
        }
      } catch (e) {
        if (id2 === request.current) warn(e.message);
      } finally {
        if (id2 === request.current) {
          loading("");
          if (scroll.current) scroll.current.scrollTop = 0;
        }
      }
    }
    function submit(value) {
      if (!value || pending2) return;
      if (/^https?:\/\//i.test(value)) {
        try {
          const url = new URL(value);
          if (url.username || url.password || url.protocol !== "https:") throw Error();
          const host2 = url.hostname.replace(/^www\./, "");
          const owner = host2 === "huggingface.co" || host2 === "hf.co" ? "hf" : host2 === "modelscope.cn" ? "modelscope" : null;
          if (owner && owner !== provider) {
            warn("请先切换来源至 " + providers[owner] + "，再打开此仓库。");
            return;
          }
          value = value.split(/[?#]/, 1)[0];
        } catch {
          warn("请粘贴不含凭据的 HTTPS 模型主页地址。");
          return;
        }
      }
      if (direct(value)) {
        results(void 0);
        void fetchList("files", value);
      } else void fetchList("search", value);
    }
    function locate() {
      if (!canLocate) return;
      const from = transfer.provider;
      reset(from);
      query(transfer.repo);
      void fetchList("files", transfer.repo, from, transfer.path);
    }
    function install(file) {
      start({ provider, repo: file.repo, path: file.path, kind, token });
    }
    return /* @__PURE__ */ MatrUI.createElement("section", { className: "hub" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-tools" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-row" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "hub-link", onClick: back }, /* @__PURE__ */ MatrUI.createElement(ChevronLeft, { size: 16 }), "本地模型库"), /* @__PURE__ */ MatrUI.createElement("i", { className: "sep" }), /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-sources", role: "group", "aria-label": "下载来源" }, Object.keys(providers).map((p) => /* @__PURE__ */ MatrUI.createElement(
      "button",
      {
        key: p,
        "aria-pressed": provider === p,
        onClick: () => {
          if (p !== provider) reset(p);
        }
      },
      p === "hf" ? /* @__PURE__ */ MatrUI.createElement(Heart, { size: 15 }) : /* @__PURE__ */ MatrUI.createElement(Cloud, { size: 16 }),
      providers[p]
    ))), /* @__PURE__ */ MatrUI.createElement("button", { className: "hub-link push", "aria-expanded": credentials, onClick: () => showCredentials(!credentials) }, /* @__PURE__ */ MatrUI.createElement(LockKeyhole, { size: 15 }), token ? "已填写令牌" : "访问令牌")), /* @__PURE__ */ MatrUI.createElement("form", { className: "hub-search", onSubmit: (e) => {
      e.preventDefault();
      submit(term);
    } }, credentials && /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-row hub-token" }, /* @__PURE__ */ MatrUI.createElement("label", { className: "search" }, /* @__PURE__ */ MatrUI.createElement(LockKeyhole, { size: 14 }), /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        type: "password",
        "aria-label": providers[provider] + " 访问令牌",
        autoComplete: "new-password",
        value: tokens[provider],
        onChange: (e) => setTokens({ ...tokens, [provider]: e.target.value }),
        placeholder: providers[provider] + " 访问令牌（可选）",
        spellCheck: false,
        maxLength: 4096
      }
    ), token && /* @__PURE__ */ MatrUI.createElement("button", { type: "button", className: "icon", title: "清除令牌", onClick: () => setTokens({ ...tokens, [provider]: "" }) }, /* @__PURE__ */ MatrUI.createElement(X, { size: 15 }))), /* @__PURE__ */ MatrUI.createElement("small", null, "仅用于所选来源，离开此面板后清除")), /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-row" }, /* @__PURE__ */ MatrUI.createElement("label", { className: "search" }, /* @__PURE__ */ MatrUI.createElement(Search, { size: 17 }), /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        "aria-label": "搜索在线模型",
        autoFocus: true,
        spellCheck: false,
        value: q,
        maxLength: 512,
        onChange: (e) => query(e.target.value),
        placeholder: "输入关键词、作者/仓库名，或粘贴模型主页地址"
      }
    ), q && /* @__PURE__ */ MatrUI.createElement("button", { type: "button", title: "清空搜索", className: "icon", onClick: () => {
      query("");
      reset(provider);
    } }, /* @__PURE__ */ MatrUI.createElement(X, { size: 15 }))), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", disabled: !term || !!pending2 }, direct(term) ? "打开仓库" : "搜索"))), error && /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-row hub-warning", role: "alert" }, /* @__PURE__ */ MatrUI.createElement(Info, { size: 15 }), /* @__PURE__ */ MatrUI.createElement("span", null, error), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon push", title: "关闭提示", onClick: () => warn("") }, /* @__PURE__ */ MatrUI.createElement(X, { size: 15 })))), /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-browser", ref: scroll }, pending2 ? /* @__PURE__ */ MatrUI.createElement("div", { className: "empty", role: "status" }, /* @__PURE__ */ MatrUI.createElement("i", { className: "hub-loader" }), pending2) : listing ? /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-contents" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-row hub-caption" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "hub-link", onClick: () => {
      select(void 0);
      open(void 0);
      warn("");
    } }, /* @__PURE__ */ MatrUI.createElement(ChevronLeft, { size: 15 }), result ? "搜索结果" : "返回"), /* @__PURE__ */ MatrUI.createElement("strong", { className: "hub-name", title: listing.repo }, listing.repo), /* @__PURE__ */ MatrUI.createElement("span", null, listing.files.length, " 个文件"), listing.files.length > 4 && /* @__PURE__ */ MatrUI.createElement("label", { className: "search" }, /* @__PURE__ */ MatrUI.createElement(Search, { size: 14 }), /* @__PURE__ */ MatrUI.createElement("input", { "aria-label": "筛选文件", placeholder: "筛选文件", value: filter, onChange: (e) => {
      const next = e.target.value;
      refine(next);
      if (selected && !selected.path.toLowerCase().includes(next.trim().toLowerCase())) select(void 0);
    } }))), listing.files.length ? /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-files" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-list", role: "group", "aria-label": "仓库文件" }, visible.map((file) => /* @__PURE__ */ MatrUI.createElement(
      "button",
      {
        key: file.path,
        className: "hub-row hub-file",
        "aria-pressed": file === selected,
        onClick: () => pick(file, provider),
        title: file.path
      },
      /* @__PURE__ */ MatrUI.createElement("i", null, file === selected && /* @__PURE__ */ MatrUI.createElement(Check, { size: 11 })),
      /* @__PURE__ */ MatrUI.createElement("span", { className: "hub-name" }, filename(file.path), file.path.includes("/") && /* @__PURE__ */ MatrUI.createElement("small", null, file.path.slice(0, file.path.lastIndexOf("/")))),
      /* @__PURE__ */ MatrUI.createElement("small", null, file.size ? formatSize(file.size) : "大小未知")
    )), !visible.length && /* @__PURE__ */ MatrUI.createElement("div", { className: "empty" }, "没有匹配的文件")), /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-install" }, selected ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("strong", { title: selected.path }, filename(selected.path)), /* @__PURE__ */ MatrUI.createElement("label", null, "模型分类", /* @__PURE__ */ MatrUI.createElement("select", { value: kind, onChange: (e) => category(e.target.value) }, Object.entries(kinds).map(([k, v]) => /* @__PURE__ */ MatrUI.createElement("option", { key: k, value: k }, v)))), /* @__PURE__ */ MatrUI.createElement("small", { title: selected.sha256 || "" }, /* @__PURE__ */ MatrUI.createElement(Info, { size: 14 }), selected.sha256 ? "完成后核对 SHA-256" : "来源未提供 SHA-256"), sharded(selected.path) ? /* @__PURE__ */ MatrUI.createElement("small", { className: "hub-caution" }, "这是分片权重，单个文件无法直接推理。") : kind === "controlnet" ? /* @__PURE__ */ MatrUI.createElement("small", { className: "hub-caution" }, "当前工作流仅支持索引 ControlNet。") : kind === "checkpoint" && /(^|\/)(unet|transformer|diffusion_models)\//i.test(selected.path) ? /* @__PURE__ */ MatrUI.createElement("small", { className: "hub-caution" }, "这是独立扩散模型，不能作为 SD 整合底模使用。") : null, missingSpace && /* @__PURE__ */ MatrUI.createElement("small", { className: "hub-caution" }, "剩余空间可能不足，续传时会重新检查。"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", onClick: () => install(selected), disabled: busy || choosing || !directory }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 15 }), installed ? "重新校验" : resume ? "继续下载" : same && transfer.state === "failed" ? "重新尝试" : "下载并安装", selected.size ? " · " + formatSize(selected.size) : "")) : /* @__PURE__ */ MatrUI.createElement("p", null, "请从左侧选择一个文件"))) : /* @__PURE__ */ MatrUI.createElement("div", { className: "empty" }, /* @__PURE__ */ MatrUI.createElement(Box, { size: 28 }), /* @__PURE__ */ MatrUI.createElement("strong", null, "未找到可下载的 .safetensors 文件"), "请选择其他仓库")) : result ? /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-results" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-row hub-caption" }, /* @__PURE__ */ MatrUI.createElement("strong", { className: "hub-name" }, result.term), /* @__PURE__ */ MatrUI.createElement("span", null, result.items.length, " 个结果")), result.items.map((r) => /* @__PURE__ */ MatrUI.createElement("button", { key: r.id, className: "hub-row hub-repo", onClick: () => fetchList("files", r.id) }, /* @__PURE__ */ MatrUI.createElement("i", null, /lora/i.test(r.id) ? /* @__PURE__ */ MatrUI.createElement(Layers, { size: 18 }) : /* @__PURE__ */ MatrUI.createElement(Box, { size: 18 })), /* @__PURE__ */ MatrUI.createElement("span", { className: "hub-name", title: r.id }, r.id, r.task && /* @__PURE__ */ MatrUI.createElement("small", null, r.task)), r.downloads != null && /* @__PURE__ */ MatrUI.createElement("small", { title: "下载次数" }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 14 }), counts.format(r.downloads)), r.likes != null && /* @__PURE__ */ MatrUI.createElement("small", { title: "喜欢" }, /* @__PURE__ */ MatrUI.createElement(Heart, { size: 14 }), counts.format(r.likes)), /* @__PURE__ */ MatrUI.createElement(ChevronRight, { size: 16 }))), !result.items.length && /* @__PURE__ */ MatrUI.createElement("div", { className: "empty" }, /* @__PURE__ */ MatrUI.createElement(Search, { size: 26 }), /* @__PURE__ */ MatrUI.createElement("strong", null, "没有找到匹配的模型"), "试试其他关键词，或切换来源后重新搜索")) : /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-intro" }, /* @__PURE__ */ MatrUI.createElement("div", null, /* @__PURE__ */ MatrUI.createElement(Cloud, { size: 32 }), /* @__PURE__ */ MatrUI.createElement(Download, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("h3", null, "从 ", providers[provider], " 找模型"), /* @__PURE__ */ MatrUI.createElement("p", null, "选择仓库中的 .safetensors 文件，下载完成后即可在本地模型库中查看。"), /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-row" }, suggestions.map((s) => /* @__PURE__ */ MatrUI.createElement("button", { key: s, onClick: () => {
      query(s);
      submit(s);
    } }, s))))), (transfer.state !== "done" || match) && /* @__PURE__ */ MatrUI.createElement(Status, { transfer, back, cancel, locate: canLocate ? locate : void 0 }), /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-row hub-destination" }, /* @__PURE__ */ MatrUI.createElement(HardDrive, { size: 16 }), "安装目录", /* @__PURE__ */ MatrUI.createElement("span", { className: "hub-name", title: folderError || installPath }, folderError || installPath || "正在读取…"), directory?.free != null && /* @__PURE__ */ MatrUI.createElement("small", null, "可用 ", formatSize(directory.free)), /* @__PURE__ */ MatrUI.createElement("button", { className: "hub-link", disabled: busy || choosing, onClick: () => getFolder("choose") }, /* @__PURE__ */ MatrUI.createElement(FolderOpen, { size: 15 }), "更改目录")));
  }

  // src/web/Library.tsx
  function Library({ request, close, apply, setModels, current, used }) {
    const { models, toast, downloads } = useStudio();
    const [online, browse] = useState(!!request.online);
    const { transfer } = downloads;
    const [kind, choose] = useState(request.kind);
    const [query, search] = useState("");
    const [report2, result] = useState("");
    const [remove, confirm] = useState();
    const [busy, setBusy] = useState(false);
    const filtered = models.filter((m) => (kind === "all" || kind === m.kind) && [m.name, m.family, m.filename, m.relativePath, m.origin?.repo, m.origin?.path].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
    const local = models.filter((m) => !m.example);
    const importing = kind !== "all" ? kind : void 0;
    async function ingest(fromFolder = false) {
      setBusy(true);
      const batch = await native("pickModels", { folder: fromFolder, kind: fromFolder ? void 0 : importing }).catch((err) => {
        toast(err.message);
        return null;
      }).finally(() => setBusy(false));
      if (!batch) return;
      const known = new Map(local.map((m) => [m.id, m]));
      const fresh = batch.added.map((m) => {
        const old = known.get(m.id);
        if (!old) return m;
        const originalKind = old.component === "diffusion_model" ? "checkpoint" : old.component;
        const customized = originalKind && old.kind !== originalKind;
        const keepKind = used.includes(m.id) || (fromFolder || !importing) && customized;
        return { ...refreshedModel(m, old), kind: keepKind ? old.kind : m.kind, relativePath: fromFolder ? m.relativePath : old.relativePath || m.relativePath };
      });
      const refreshed = fresh.filter((m) => known.has(m.id)).length;
      const ids = new Set(fresh.map((m) => m.id));
      if (fresh.length) {
        setModels([...fresh, ...models.filter((m) => !ids.has(m.id))]);
        search("");
        if (!request.node && fromFolder) choose("all");
      }
      result(`新增 ${fresh.length - refreshed} 个模型${refreshed ? "，刷新 " + refreshed + " 个" : ""}${batch.duplicates ? "，重复 " + batch.duplicates + " 个" : ""}${batch.skipped ? "，跳过 " + batch.skipped + " 项" : ""}${request.node && fresh.length && !fresh.some((m) => m.kind === kind) ? "。当前分类没有匹配项，请在模型库中检查分类。" : ""}`);
    }
    if (online) return /* @__PURE__ */ MatrUI.createElement(Modal, { title: "在线模型", width: 900, icon: Download, close }, /* @__PURE__ */ MatrUI.createElement(Online, { preferred: kind, ...downloads, back: () => {
      if (transfer.state === "done" && transfer.model) {
        if (!request.node) choose(transfer.model.kind);
        if (request.node && transfer.model.kind !== request.kind) result("已安装到" + kinds[transfer.model.kind] + "分类，可在模型库查看");
      }
      search("");
      browse(false);
    } }));
    const title = request.node ? "选择" + (request.kind === "lora" ? " LoRA" : request.kind === "vae" ? " VAE" : "底模") : request.kind === "lora" ? "LoRA 库" : "模型库";
    return /* @__PURE__ */ MatrUI.createElement(Modal, { title, width: 814, icon: kind === "lora" ? Layers : Box, close }, /* @__PURE__ */ MatrUI.createElement("div", { className: "model-library" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "lib-bar" }, /* @__PURE__ */ MatrUI.createElement("label", { className: "search" }, /* @__PURE__ */ MatrUI.createElement(Search, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("input", { placeholder: "搜索名称、系列或文件名", value: query, onChange: (e) => search(e.target.value) })), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: busy, onClick: () => ingest(true) }, /* @__PURE__ */ MatrUI.createElement(FolderPlus, { size: 16 }), "扫描文件夹"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", disabled: busy, onClick: () => ingest() }, /* @__PURE__ */ MatrUI.createElement(Upload, { size: 16 }), "导入", importing ? kinds[importing] : "模型"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary online-btn", disabled: busy, onClick: () => browse(true) }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 16 }), downloadLabel(transfer))), /* @__PURE__ */ MatrUI.createElement("div", { className: "lib-tabs" }, request.node && /* @__PURE__ */ MatrUI.createElement("span", { className: "hint" }, "共 ", filtered.length, " 个可选模型"), !request.node && ["all", ...Object.keys(kinds)].map((k) => /* @__PURE__ */ MatrUI.createElement("button", { className: kind === k ? "chosen" : "", key: k, onClick: () => choose(k) }, k === "all" ? "全部" : kinds[k]))), report2 && /* @__PURE__ */ MatrUI.createElement("div", { className: "info-line" }, report2, /* @__PURE__ */ MatrUI.createElement("button", { className: "icon push", title: "关闭提示", onClick: () => result("") }, /* @__PURE__ */ MatrUI.createElement(X, { size: 15 }))), /* @__PURE__ */ MatrUI.createElement("div", { className: "library-list" }, !filtered.length && /* @__PURE__ */ MatrUI.createElement("div", { className: "empty" }, /* @__PURE__ */ MatrUI.createElement(HardDrive, { size: 30 }), /* @__PURE__ */ MatrUI.createElement("strong", null, "没有匹配的模型"), "支持导入 .safetensors、.gguf、.ckpt、.pt、.pth 或 .bin 文件"), filtered.map((m) => /* @__PURE__ */ MatrUI.createElement("div", { className: "model-row " + (m.id === current ? "current" : ""), key: m.id }, /* @__PURE__ */ MatrUI.createElement(Cover, { model: m }), /* @__PURE__ */ MatrUI.createElement("div", { className: "model-id" }, /* @__PURE__ */ MatrUI.createElement("strong", { title: m.name }, m.name), /* @__PURE__ */ MatrUI.createElement("small", { title: m.relativePath || m.filename }, m.relativePath || m.filename)), /* @__PURE__ */ MatrUI.createElement("span", { className: "tag", title: m.origin ? m.origin.repo + "/" + m.origin.path + " · " + m.origin.revision : void 0 }, m.origin ? m.origin.provider === "hf" ? "HF" : "魔搭" : "本地"), /* @__PURE__ */ MatrUI.createElement("span", { className: "meta" }, m.family, /* @__PURE__ */ MatrUI.createElement("br", null), formatSize(m.size)), !m.example && !request.node ? /* @__PURE__ */ MatrUI.createElement("select", { title: "模型分类", value: m.kind, onChange: (e) => {
      if (used.includes(m.id)) {
        toast("请先在画布中更换该模型");
        return;
      }
      setModels(models.map((old) => old.id === m.id ? { ...m, kind: e.target.value } : old));
    } }, Object.entries(kinds).map(([k, v]) => /* @__PURE__ */ MatrUI.createElement("option", { key: k, value: k }, v))) : /* @__PURE__ */ MatrUI.createElement("span", { className: "type-name" }, kinds[m.kind]), !m.example && /* @__PURE__ */ MatrUI.createElement("button", { disabled: busy, className: "icon", title: remove === m.id ? "确认移除索引，保留文件" : "移除索引", onClick: async () => {
      if (used.includes(m.id)) return toast("该模型正在工作流中使用，请先更换");
      if (remove !== m.id) {
        confirm(m.id);
        result("再次点击勾号即可移除索引，本地文件会保留");
        return;
      }
      setBusy(true);
      const ok = await native("forgetModel", m.id).catch((err) => {
        toast(err.message);
        return false;
      }).finally(() => setBusy(false));
      if (!ok) return;
      setModels(models.filter((old) => old.id !== m.id));
      confirm(void 0);
      result("索引已移除，本地源文件已保留");
    } }, remove === m.id ? /* @__PURE__ */ MatrUI.createElement(Check, { size: 16, color: "#d32c45" }) : /* @__PURE__ */ MatrUI.createElement(Trash2, { size: 15 })), m.kind !== "controlnet" && m.kind !== "text_encoder" && /* @__PURE__ */ MatrUI.createElement("button", { className: "btn apply", disabled: busy, onClick: () => apply(m) }, m.id === current ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Check, { size: 14 }), "当前") : request.node ? "选择" : m.kind === "lora" ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Plus, { size: 14 }), "叠加") : "使用")))), /* @__PURE__ */ MatrUI.createElement("div", { className: "local-hint" }, /* @__PURE__ */ MatrUI.createElement(HardDrive, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("span", null, busy ? "正在读取模型目录…" : `已索引 ${local.length} 个本地模型`, " · 推理仅支持 safetensors。移动文件后请重新扫描并选择。"))));
  }

  // src/web/Cloud.tsx
  var templates = {
    image: { name: "poster.ad", title: "AI 广告海报", icon: Image, sizes: ["1080x1920", "1080x1080", "1200x628"] },
    video: { name: "promo.video", title: "AI 宣传视频", icon: Clapperboard, sizes: ["1920x1080", "1080x1920"] }
  };
  var labels2 = {
    queued: "排队中",
    running: "生成中",
    waiting_review: "等待平台审核",
    succeeded: "已完成",
    failed: "生成失败",
    rejected: "已打回",
    canceled: "已取消"
  };
  var confirmLabels = {
    submit: "确认提交并计费",
    cancel: "确认取消任务",
    approve: "确认继续并计费",
    reject: "确认打回",
    forget: "停止跟踪"
  };
  function resultStatus(status) {
    if (status === "succeeded") return "done";
    if (status === "failed" || status === "rejected") return "failed";
    if (status === "canceled") return "canceled";
  }
  function cloud(op, fields = {}) {
    return native("cloud", { op, ...fields });
  }
  function number(n) {
    return typeof n === "number" ? n.toLocaleString("zh-CN") : "—";
  }
  function requestId() {
    return "studio-" + Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, "0")).join("");
  }
  function loadActive(mode) {
    const active = read("verseActive", {})[mode];
    return active?.draft?.mode === mode && active?.requestId ? active : void 0;
  }
  function CloudDialog({ mode, prompt, value, onSave, onResult, onLocal, onClose }) {
    const { name, title, sizes, icon: Icon } = templates[mode];
    const video = mode === "video";
    const [active, setActive] = useState(() => loadActive(mode));
    const [draft, setDraft] = useState(() => active?.draft ?? (value?.mode === mode ? value : {
      mode,
      template: name,
      brief: prompt,
      style: "",
      size: sizes[0],
      n: 1,
      duration: 30,
      animate: false,
      review: "step"
    }));
    const [session, setSession] = useState();
    const [base, setBase] = useState(active?.base ?? "");
    const [run, setRun] = useState();
    const [busy, setBusy] = useState("");
    const [question, ask] = useState();
    const [expanded, expand] = useState(false);
    const [preview, showPreview] = useState("");
    const [error, setError] = useState("");
    const [pollError, setPollError] = useState("");
    const [picked, setPicked] = useState("");
    const secret = useRef(null);
    const pane = useRef(null);
    const lock = useRef(false);
    const connected = !!session?.connected;
    const user = session?.me?.user;
    const spaces = session?.me?.workspaces ?? [];
    const space = spaces.length === 1 ? spaces[0] : spaces.find((s) => s.id === user?.default_workspace_id);
    const template2 = session?.workflows?.items?.find((t) => t.name === name);
    const available2 = session?.account?.available;
    const remaining = session?.account?.daily_cap?.remaining;
    const matches = connected && (!active || active.base === session?.base && active.user === user?.id && (!active.workspace || active.workspace === space?.id));
    const durationOK = !video || Number.isInteger(draft.duration) && draft.duration >= 10 && draft.duration <= 120;
    const terminal = resultStatus(run?.status);
    const waiting = run?.waitingNode;
    const steps = run?.order ?? [];
    const blocked = !connected ? "" : !user?.id ? "无法确认当前云端账户，请重新连接。" : !matches ? "该任务属于其他服务或工作区，请断开并连接原账户。" : active?.runId ? "" : !space ? "无法确认工作区，请使用绑定单个工作区的 API 密钥。" : !template2 ? "当前工作区未开放此模板。" : template2.locked ? "此模板需要升级套餐" + (template2.min_plan ? "至 " + template2.min_plan : "") + "。" : session?.workflows?.async === false ? "云端任务引擎暂不可用。" : "";
    const valid = matches && !blocked && durationOK && draft.brief.trim() && preview && !busy;
    const outline = (id2) => template2?.steps?.find((s) => s.id === id2)?.title || id2;
    const files = Object.values(active?.files ?? {});
    const downloads = run?.downloads ?? (run?.downloadable ? 1 : 0);
    useEffect(() => {
      let live = true;
      cloud("status").then((s) => {
        if (!live) return;
        setSession(s);
        if (s.connected || !active?.base) setBase(s.base || "");
      }).catch((e) => {
        if (live) {
          setSession({ connected: false, base: "" });
          setError(e.message);
        }
      });
      return () => {
        live = false;
      };
    }, []);
    useEffect(() => {
      let live = true;
      showPreview("");
      native("previewVerse", draft).then((r) => {
        if (live) showPreview(r.method + " " + r.path + "\n" + JSON.stringify(r.body, null, 2));
      }).catch((e) => {
        if (live && draft.brief.trim() && durationOK) setError(e.message);
      });
      return () => {
        live = false;
      };
    }, [draft]);
    function patch(change) {
      setError("");
      setDraft((prev) => ({ ...prev, ...change }));
    }
    function confirm(action) {
      setError("");
      ask(action);
      pane.current?.scrollTo(0, 0);
    }
    function close(local = false) {
      if (lock.current) {
        notify("请等待当前操作完成");
        return;
      }
      if (local) onLocal();
      else onClose();
    }
    async function execute(label, action) {
      if (lock.current) return;
      lock.current = true;
      setBusy(label);
      setError("");
      try {
        await action();
      } catch (e) {
        setError(e.message);
        pane.current?.scrollTo(0, 0);
      } finally {
        lock.current = false;
        setBusy("");
      }
    }
    function sessionAction(action) {
      execute(action === "disconnect" ? "正在断开" : "正在连接", async () => {
        const token = secret.current?.value.trim() || "";
        if (secret.current) secret.current.value = "";
        const next = action === "disconnect" ? await cloud("disconnect") : await cloud("connect", { base: base.trim(), token });
        setSession(next);
        if (next.base && next.connected) setBase(next.base);
        if (!next.connected) setRun(void 0);
        setPollError("");
        ask(void 0);
      });
    }
    async function remember(item) {
      setActive(item);
      return write("verseActive", { ...read("verseActive", {}), [mode]: item });
    }
    function accept(previous, current) {
      if (!current.id || previous.runId && current.id !== previous.runId || current.workflow && current.workflow !== name || previous.workspace && current.workspace_id && previous.workspace !== current.workspace_id) {
        throw new Error("任务编号、模板或工作区不匹配，请核对连接。");
      }
      const status = resultStatus(current.status);
      setRun(current);
      setPollError("");
      if (!previous.runId || status && !previous.reported) {
        const item = { ...previous, runId: current.id, workspace: current.workspace_id || previous.workspace, reported: !!status };
        void remember(item).then((saved) => {
          if (!saved) notify("任务状态未能保存到本机，请记下任务编号 " + current.id);
        });
        if (status) onResult(item.draft, {
          runId: current.id,
          status,
          files: Object.values(item.files),
          error: current.error || (current.status === "rejected" ? "任务已打回" : void 0)
        });
      }
    }
    useEffect(() => {
      if (!matches || !active?.runId || terminal || busy || question) return;
      let live = true;
      let timer;
      const tick = async () => {
        try {
          const next = await cloud("poll", { runId: active.runId });
          if (!live || lock.current) return;
          accept(active, next);
          if (!resultStatus(next.status)) timer = window.setTimeout(tick, next.waitingNode ? 8e3 : 3500);
        } catch (e) {
          if (!live) return;
          setPollError(e.message);
          timer = window.setTimeout(tick, 15e3);
        }
      };
      void tick();
      return () => {
        live = false;
        clearTimeout(timer);
      };
    }, [matches, active?.runId, terminal, busy, question]);
    function perform(action) {
      if (action === "forget") {
        void remember(void 0);
        setRun(void 0);
        setPollError("");
        confirm();
        return;
      }
      if (!matches) return;
      execute(action === "submit" ? "正在提交" : "正在处理", async () => {
        if (action === "submit") {
          if (!valid || active?.runId || !user?.id || !session) return;
          const task = active ?? {
            draft,
            base: session.base,
            user: user.id,
            workspace: space?.id,
            requestId: requestId(),
            files: {}
          };
          onSave(draft);
          if (!await remember(task)) {
            setActive(active);
            throw new Error("无法在本机保存任务编号，尚未提交。");
          }
          ask(void 0);
          const current = await cloud("submit", {
            draft: task.draft,
            requestId: task.requestId,
            confirmed: true
          });
          accept(task, current);
        } else if (active?.runId && run && !terminal) {
          const runId = active.runId;
          ask(void 0);
          setRun(void 0);
          if (action === "cancel") await cloud("cancel", { runId });
          else if (waiting) await cloud("gate", { runId, node: waiting, approved: action === "approve" });
        }
      });
    }
    function download(index) {
      if (!active?.runId || !matches || terminal !== "done") return;
      const runId = active.runId;
      execute("正在下载", async () => {
        const media2 = await cloud("download", { runId, index });
        if (!media2.file) {
          if (media2.saved) notify("作品已另存");
          return;
        }
        const next = { ...active, files: { ...active.files, [index]: media2.file } };
        await remember(next);
        setPicked(media2.file);
        onResult(draft, { runId, status: "done", files: Object.values(next.files) });
      });
    }
    const waitData = waiting && run?.nodes?.[waiting];
    const account = !session ? /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-muted" }, "正在读取连接状态…") : connected ? /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-account" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-row" }, /* @__PURE__ */ MatrUI.createElement("span", { className: "verse-online" }, "已连接"), /* @__PURE__ */ MatrUI.createElement("strong", null, user?.nickname || user?.id || "Matr Verse", space?.name && " · " + space.name), !question && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("button", { className: "verse-link push", disabled: !!busy, onClick: () => sessionAction("refresh") }, "刷新余额"), /* @__PURE__ */ MatrUI.createElement("button", { className: "verse-link", disabled: !!busy, onClick: () => sessionAction("disconnect") }, "断开"))), /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-row" }, /* @__PURE__ */ MatrUI.createElement("span", { className: "verse-origin", title: session.base }, session.base), /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }, "可用 ", /* @__PURE__ */ MatrUI.createElement("b", null, number(available2)), " 漫点"), remaining != null && remaining >= 0 && /* @__PURE__ */ MatrUI.createElement("span", null, "今日剩余 ", number(remaining)))) : /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-account" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-row" }, /* @__PURE__ */ MatrUI.createElement(LockKeyhole, { size: 15 }), /* @__PURE__ */ MatrUI.createElement("b", null, "连接创作者 API"), /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }, "未连接")), /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-signin" }, /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        "aria-label": "Matr Verse API 根地址",
        type: "url",
        placeholder: "https://你的服务地址",
        spellCheck: false,
        autoComplete: "off",
        value: base,
        disabled: !!busy,
        onChange: (e) => {
          setBase(e.target.value);
          if (secret.current) secret.current.value = "";
        }
      }
    ), /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        ref: secret,
        type: "password",
        "aria-label": "工作区 API 密钥",
        disabled: !!busy,
        placeholder: "工作区 API 密钥",
        spellCheck: false,
        autoComplete: "new-password"
      }
    ), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", disabled: !base.trim() || !!busy, onClick: () => sessionAction("connect") }, "连接")), /* @__PURE__ */ MatrUI.createElement("span", null, "仅填写可信服务的 API 根地址。密钥仅用于当前会话，已配置环境变量时可留空。"));
    return /* @__PURE__ */ MatrUI.createElement(Modal, { title: "Matr Verse 云端算力", icon: Cloud, width: 624, close: () => close() }, /* @__PURE__ */ MatrUI.createElement("div", { ref: pane, className: "modal-body verse-body" }, account, (error || blocked || pollError) && /* @__PURE__ */ MatrUI.createElement("div", { role: "alert", className: "verse-alert" }, error || blocked || pollError + " 将在 15 秒后重试。"), /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-template" }, /* @__PURE__ */ MatrUI.createElement(Icon, { size: 20 }), /* @__PURE__ */ MatrUI.createElement("strong", null, title), /* @__PURE__ */ MatrUI.createElement("code", null, name), active && /* @__PURE__ */ MatrUI.createElement("span", { className: "push", role: "status" }, !active.runId ? busy || "待核实" : !matches ? "等待连接" : waiting ? "待你确认" : run ? labels2[run.status] || run.status : "正在查询"), !active && /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }, "云端模板")), !active && !question && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-brief" }, /* @__PURE__ */ MatrUI.createElement("div", null, /* @__PURE__ */ MatrUI.createElement("label", { htmlFor: "verse-brief" }, "创作需求"), /* @__PURE__ */ MatrUI.createElement("button", { onClick: () => patch({ brief: prompt }), disabled: !prompt || draft.brief === prompt }, /* @__PURE__ */ MatrUI.createElement(RotateCcw, { size: 13 }), " 同步正向提示词")), /* @__PURE__ */ MatrUI.createElement(
      "textarea",
      {
        id: "verse-brief",
        required: true,
        value: draft.brief,
        placeholder: "描述画面、主体与想要传达的内容",
        onChange: (e) => patch({ brief: e.target.value })
      }
    )), /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-grid" }, /* @__PURE__ */ MatrUI.createElement("label", null, "视觉风格", /* @__PURE__ */ MatrUI.createElement("input", { value: draft.style, placeholder: "使用模板默认风格", onChange: (e) => patch({ style: e.target.value }) })), /* @__PURE__ */ MatrUI.createElement("label", null, "输出尺寸", /* @__PURE__ */ MatrUI.createElement("select", { value: draft.size, onChange: (e) => patch({ size: e.target.value }) }, sizes.map((size) => /* @__PURE__ */ MatrUI.createElement("option", { key: size, value: size }, size.replace("x", " × "))))), video ? /* @__PURE__ */ MatrUI.createElement("label", null, "时长（10–120 秒）", /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        type: "number",
        min: "10",
        max: "120",
        step: "1",
        required: true,
        "aria-invalid": !durationOK,
        value: draft.duration || "",
        onChange: (e) => patch({ duration: Number(e.target.value) })
      }
    )) : /* @__PURE__ */ MatrUI.createElement("label", null, "候选底图", /* @__PURE__ */ MatrUI.createElement("select", { value: draft.n, onChange: (e) => patch({ n: Number(e.target.value) }) }, [1, 2, 3, 4].map((n) => /* @__PURE__ */ MatrUI.createElement("option", { key: n, value: n }, n, " 张")))), /* @__PURE__ */ MatrUI.createElement("label", null, "确认方式", /* @__PURE__ */ MatrUI.createElement("select", { value: draft.review, onChange: (e) => patch({ review: e.target.value === "auto" ? "auto" : "step" }) }, /* @__PURE__ */ MatrUI.createElement("option", { value: "step" }, "分步确认"), /* @__PURE__ */ MatrUI.createElement("option", { value: "auto" }, "自动执行")))), video && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-motion" }, /* @__PURE__ */ MatrUI.createElement(Switch, { label: "逐镜动态化", value: draft.animate, set: (animate) => patch({ animate }) }), "逐镜动态化", /* @__PURE__ */ MatrUI.createElement("span", null, draft.animate ? "生成动态镜头会增加云端预算" : "默认使用静帧运镜"))), (active || question) && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-summary" }, active?.runId && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-row" }, "任务编号 ", /* @__PURE__ */ MatrUI.createElement("code", null, active.runId), typeof run?.cost_credits === "number" && /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }, "已用 ", number(run.cost_credits), " 漫点")), /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-row" }, /* @__PURE__ */ MatrUI.createElement("b", null, draft.size.replace("x", " × ")), /* @__PURE__ */ MatrUI.createElement("span", null, video ? draft.duration + " 秒 · " + (draft.animate ? "逐镜动态化" : "静帧运镜") : draft.n + " 张候选底图"), /* @__PURE__ */ MatrUI.createElement("span", null, draft.review === "step" ? "分步确认" : "自动执行")), question === "submit" && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-text" }, draft.brief, draft.style && /* @__PURE__ */ MatrUI.createElement("p", null, "视觉风格　", draft.style))), active && !active.runId && !question && !busy && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-notice" }, "尚未收到任务编号。请先在平台核实记录，重试会沿用同一请求编号，避免重复计费。", /* @__PURE__ */ MatrUI.createElement("code", null, active.requestId)), question && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-notice", role: "alert" }, question === "submit" && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, "将把下方请求发送到 ", /* @__PURE__ */ MatrUI.createElement("b", null, session?.base), "。平台会冻结漫点，生成中可能追加冻结，实际消耗按平台结算。"), question === "approve" && "确认后将继续云端生成，后续步骤可能产生额外费用。", question === "cancel" && "取消请求将发送到云端，已产生的费用可能仍需支付。", question === "reject" && "打回后该任务可能终止，已产生的费用可能仍需支付。", question === "forget" && "仅移除本机跟踪记录，云端任务仍可能运行并产生费用。请先保存任务编号或请求编号，重新提交可能重复计费。"), run && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, run.error && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-alert" }, run.error), steps.length > 0 && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-steps" }, steps.map((id2) => /* @__PURE__ */ MatrUI.createElement("span", { key: id2, className: run.nodes?.[id2]?.status }, run.nodes?.[id2]?.status === "succeeded" && /* @__PURE__ */ MatrUI.createElement(Check, { size: 12 }), outline(id2)))), waiting && !terminal && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-details" }, /* @__PURE__ */ MatrUI.createElement("strong", null, "请确认 · ", outline(waiting)), waitData?.deadline && /* @__PURE__ */ MatrUI.createElement("p", null, "截止时间　", new Date(waitData.deadline).toLocaleString("zh-CN")), /* @__PURE__ */ MatrUI.createElement("pre", null, JSON.stringify(Object.fromEntries(steps.filter((k) => run.nodes?.[k]?.output != null).map((k) => [outline(k), run.nodes?.[k]?.output])), null, 2)), !question && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-row verse-review" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", disabled: !!busy, onClick: () => confirm("reject") }, "打回"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", disabled: !!busy, onClick: () => confirm("approve") }, "通过并继续"))), terminal === "done" && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-files" }, !downloads && /* @__PURE__ */ MatrUI.createElement("span", { className: "verse-muted" }, "目前没有可下载的文件，请在平台查看审核与导出权限。"), Array.from({ length: downloads }, (_, i) => {
      const file = active?.files[i];
      return /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-row", key: i }, /* @__PURE__ */ MatrUI.createElement("span", null, file || "云端作品 " + (i + 1)), file && /* @__PURE__ */ MatrUI.createElement("button", { className: "verse-link push", onClick: () => setPicked(file) }, "预览"), /* @__PURE__ */ MatrUI.createElement("button", { className: file ? "verse-link" : "btn push", disabled: !!busy, onClick: () => download(i) }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 14 }), " ", file ? "重新下载" : "下载作品"));
    }), picked && (/\.(webm|mp4|mov)$/i.test(picked) ? /* @__PURE__ */ MatrUI.createElement("video", { controls: true, src: "/outputs/" + encodeURIComponent(picked) }) : /* @__PURE__ */ MatrUI.createElement("img", { alt: "已下载的云端作品", src: "/outputs/" + encodeURIComponent(picked) })), files.length > 0 && /* @__PURE__ */ MatrUI.createElement("button", { className: "verse-link", onClick: () => native("openOutputs").catch(report) }, /* @__PURE__ */ MatrUI.createElement(FolderOpen, { size: 15 }), " 打开输出目录"))), !active?.runId && template2 && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-cost" }, typeof template2.budget === "number" && /* @__PURE__ */ MatrUI.createElement("div", null, "模板基础预算　", number(template2.budget), " 漫点（实际冻结额随参数调整）"), template2.meta?.cost_hint && /* @__PURE__ */ MatrUI.createElement("div", null, "平台费用参考　", template2.meta.cost_hint)), !question && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-note" }, /* @__PURE__ */ MatrUI.createElement(Info, { size: 15 }), /* @__PURE__ */ MatrUI.createElement("div", null, active ? "关闭窗口不会取消云端任务。重新打开此面板可查看最新状态。" : "云模板不使用本地底模、LoRA 和采样参数。保存草稿不会提交任务。")), /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-details" }, question !== "submit" && /* @__PURE__ */ MatrUI.createElement("button", { className: "verse-toggle", "aria-expanded": expanded, onClick: () => expand(!expanded) }, /* @__PURE__ */ MatrUI.createElement(Braces, { size: 15 }), " 查看请求 JSON ", /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 14 })), (expanded || question === "submit") && /* @__PURE__ */ MatrUI.createElement("pre", null, preview || "请先填写创作需求及有效参数。")), active && !terminal && !question && (!active.runId || !matches || pollError) && /* @__PURE__ */ MatrUI.createElement("button", { className: "verse-link", disabled: !!busy, onClick: () => confirm("forget") }, "停止跟踪此任务")), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-foot verse-actions" }, question ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", disabled: !!busy || question === "submit" && !valid, onClick: () => perform(question) }, busy || confirmLabels[question]), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: !!busy, onClick: () => confirm() }, "返回")) : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", disabled: !!busy, onClick: () => close(true) }, /* @__PURE__ */ MatrUI.createElement(Monitor, { size: 15 }), "切回本地"), busy ? /* @__PURE__ */ MatrUI.createElement("span", { className: "verse-muted push" }, busy, "…") : active?.runId ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, terminal ? /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", onClick: () => {
      void remember(void 0);
      setRun(void 0);
      setPicked("");
      setError("");
    } }, "新建任务") : /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: !matches || !run, onClick: () => confirm("cancel") }, "取消云端任务"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", onClick: () => close() }, "关闭")) : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, !active && /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: !durationOK, onClick: () => {
      onSave(draft);
      notify("已选择云端算力，草稿已保留在本机");
    } }, /* @__PURE__ */ MatrUI.createElement(Save, { size: 15 }), "保存草稿"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary" + (active ? " push" : ""), disabled: !valid, onClick: () => confirm("submit") }, /* @__PURE__ */ MatrUI.createElement(Play, { size: 14, fill: "currentColor" }), active ? "核对并重试" : "核对云端任务")))));
  }

  // src/web/Results.tsx
  var time = new Intl.DateTimeFormat("zh-CN", { dateStyle: "short", timeStyle: "medium", hour12: false });
  var statusText = { done: "已完成", canceled: "已取消", failed: "失败" };
  var filters = { all: "全部", image: "图像", video: "视频", starred: "收藏" };
  function HistoryList({ jobs, restore }) {
    const { models, products = [], enlarge } = useStudio();
    const byFile = new Map(products.map((item) => [item.file, item]));
    if (!jobs.length) return /* @__PURE__ */ MatrUI.createElement("div", { className: "result-empty" }, /* @__PURE__ */ MatrUI.createElement(History, { size: 30 }), /* @__PURE__ */ MatrUI.createElement("strong", null, "暂无任务记录"), "运行后，可在这里查看作品或恢复工作流。");
    return /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("div", { className: "result-bar" }, "共 ", jobs.length, " 条记录", /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }, "按运行时间倒序")), [...jobs].sort((a, b) => b.time - a.time).map((job) => {
      const { cloud: cloud2, flow, status, mode, files = [] } = job;
      const demo = job.demo ?? (!files.length && !job.runId && !job.error);
      const video = mode === "video";
      const Source = cloud2 ? Cloud : Monitor;
      const model = flow.nodes.find((node) => node.data.kind === "model")?.data.model;
      const size = flow.nodes.find((node) => node.data.kind === (video ? "videoSize" : "size"))?.data;
      const description = [
        demo ? "旧版演示" : cloud2 ? "Matr Verse" : "本地",
        video ? "视频" : "图像",
        cloud2?.size.replace("x", " × ") ?? (size?.w && size.h ? size.w + " × " + size.h : ""),
        video && (cloud2?.duration ?? size?.seconds) ? (cloud2?.duration ?? size?.seconds) + " 秒" : "",
        cloud2?.template ?? models.find((item) => item.id === model)?.name
      ].filter(Boolean).join(" · ");
      return /* @__PURE__ */ MatrUI.createElement("div", { key: job.id, className: "result-row" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "result-job" }, /* @__PURE__ */ MatrUI.createElement("span", { className: "result-source" + (cloud2 ? " result-cloud" : "") }, /* @__PURE__ */ MatrUI.createElement(Source, { size: 18 })), /* @__PURE__ */ MatrUI.createElement("div", { className: "result-info" }, /* @__PURE__ */ MatrUI.createElement("strong", { title: flow.name }, flow.name), /* @__PURE__ */ MatrUI.createElement("span", { title: description }, description)), /* @__PURE__ */ MatrUI.createElement("div", { className: "result-time" }, /* @__PURE__ */ MatrUI.createElement("span", { className: "result-" + status }, statusText[status]), /* @__PURE__ */ MatrUI.createElement("time", null, time.format(job.time))), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: () => restore(job) }, /* @__PURE__ */ MatrUI.createElement(RotateCcw, { size: 14 }), "恢复工作流")), job.runId && /* @__PURE__ */ MatrUI.createElement("div", { className: "result-run" }, "云端任务 ID　", job.runId), job.error && /* @__PURE__ */ MatrUI.createElement("div", { className: "result-error" }, job.error), files.length > 0 && /* @__PURE__ */ MatrUI.createElement("div", { className: "result-links" }, files.map((file, i) => {
        const item = byFile.get(file);
        return /* @__PURE__ */ MatrUI.createElement(
          "button",
          {
            key: file,
            title: file,
            disabled: !item,
            onClick: () => item && enlarge(item.mode, item)
          },
          item ? item.mode === "image" ? /* @__PURE__ */ MatrUI.createElement(Image, { size: 14 }) : /* @__PURE__ */ MatrUI.createElement(Film, { size: 14 }) : null,
          item ? "查看作品" : "文件已移走",
          files.length > 1 ? " " + (i + 1) : ""
        );
      })));
    }));
  }
  var samples = [
    { mode: "image", title: "夏日海风" },
    { mode: "video", title: "晴空海岸" }
  ];
  function ResultTile({ mode, title, product }) {
    const { star, starred, enlarge } = useStudio();
    const [broken, unavailable] = useState(false);
    const key = product?.file ?? mode;
    const src = product?.url ?? media[mode];
    const Icon = mode === "image" ? Image : Film;
    const format = product ? product.file.split(".").pop()?.toUpperCase() : mode === "image" ? "PNG" : "WebM";
    const dimensions = product?.width && product?.height ? product.width + " × " + product.height : "";
    const metadata = product ? [time.format(product.time), dimensions, formatSize(product.bytes)].filter(Boolean).join(" · ") : "内置示例";
    function save() {
      if (!product) return downloadMedia(mode);
      native("exportProduct", product.file).then((ok) => {
        if (ok) notify("作品已另存");
      }).catch(report);
    }
    return /* @__PURE__ */ MatrUI.createElement("div", { className: "result-card result-" + mode }, /* @__PURE__ */ MatrUI.createElement("button", { className: "result-thumb", title: "查看" + title, onClick: () => enlarge(mode, product) }, broken ? /* @__PURE__ */ MatrUI.createElement("small", null, "预览不可用，可尝试另存文件") : mode === "image" ? /* @__PURE__ */ MatrUI.createElement("img", { src, alt: title, loading: "lazy", onError: () => unavailable(true) }) : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("video", { src, muted: true, preload: "metadata", playsInline: true, tabIndex: -1, onError: () => unavailable(true) }), /* @__PURE__ */ MatrUI.createElement("span", null, /* @__PURE__ */ MatrUI.createElement(Play, { size: 16, fill: "currentColor" }))), /* @__PURE__ */ MatrUI.createElement("em", null, product ? format : "示例")), /* @__PURE__ */ MatrUI.createElement("div", { className: "result-tools" }, /* @__PURE__ */ MatrUI.createElement(Icon, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("div", { className: "result-info" }, /* @__PURE__ */ MatrUI.createElement("strong", { title: product?.file ?? title }, title), /* @__PURE__ */ MatrUI.createElement("span", { title: metadata }, metadata)), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon push", title: starred[key] ? "取消收藏" : "收藏", "aria-pressed": !!starred[key], onClick: () => star(key) }, /* @__PURE__ */ MatrUI.createElement(Heart, { size: 16, fill: starred[key] ? "currentColor" : "none" })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: product ? "另存作品" : "下载示例", onClick: save }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 16 }))));
  }
  function Gallery({ jobs }) {
    const { products = [], starred } = useStudio();
    const [filter, setFilter] = useState("all");
    const [limit, setLimit] = useState(18);
    const names = /* @__PURE__ */ new Map();
    for (const job of jobs) job.files?.forEach((file, i) => {
      const suffix = (job.files?.length ?? 0) > 1 ? " · " + (i + 1) : "";
      names.set(file, job.flow.name + suffix);
    });
    const items = [...products].sort((a, b) => b.time - a.time).map((product) => ({
      product,
      mode: product.mode,
      title: names.get(product.file) ?? product.file
    }));
    const fallback = samples.filter((s) => !products.length || filter === "starred" && starred[s.mode]);
    const visible = items.concat(fallback).filter((item) => filter === "starred" ? starred[item.product?.file ?? item.mode] : filter === "all" || filter === item.mode);
    return /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("div", { className: "result-bar" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "result-filter" }, Object.keys(filters).map((key) => /* @__PURE__ */ MatrUI.createElement(
      "button",
      {
        key,
        "aria-pressed": filter === key,
        onClick: () => {
          setLimit(18);
          setFilter(key);
        }
      },
      filters[key]
    ))), /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }, products.length ? "本地作品 " + products.length + " 件" : "暂未生成作品，以下为内置示例"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: () => native("openOutputs").catch(report) }, /* @__PURE__ */ MatrUI.createElement(FolderOpen, { size: 15 }), "打开输出目录")), !visible.length && /* @__PURE__ */ MatrUI.createElement("div", { className: "result-empty" }, filter === "starred" ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Heart, { size: 30 }), /* @__PURE__ */ MatrUI.createElement("strong", null, "暂无收藏"), "点击作品下方的爱心即可收藏。") : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Images, { size: 30 }), /* @__PURE__ */ MatrUI.createElement("strong", null, "暂无", filters[filter], "作品"))), /* @__PURE__ */ MatrUI.createElement("div", { className: "result-grid" + (!products.length && filter === "all" ? " result-samples" : "") }, visible.slice(0, limit).map((item) => /* @__PURE__ */ MatrUI.createElement(ResultTile, { key: item.product?.file ?? item.mode, ...item }))), visible.length > limit && /* @__PURE__ */ MatrUI.createElement("button", { className: "btn result-more", onClick: () => setLimit(limit + 18) }, "查看更多 · 还有 ", visible.length - limit, " 件"));
  }
  function Results({ view, jobs, close, restore }) {
    const gallery = view === "gallery";
    return /* @__PURE__ */ MatrUI.createElement(Modal, { title: gallery ? "作品库" : "任务记录", icon: gallery ? Images : History, width: 908, close }, /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-body" }, gallery ? /* @__PURE__ */ MatrUI.createElement(Gallery, { jobs }) : /* @__PURE__ */ MatrUI.createElement(HistoryList, { jobs, restore })));
  }

  // src/web/setup.ts
  function useEnvironment(device, visible, root, refresh) {
    const [setup, show] = useState({ state: "idle" });
    const [pending2, setPending] = useState(false);
    const active = useRef(false);
    const sequence = useRef(0);
    async function action(op) {
      if (active.current) return;
      active.current = true;
      const ticket = ++sequence.current;
      setPending(true);
      let reading = false;
      const timer = op === "start" ? setInterval(async () => {
        if (reading) return;
        reading = true;
        try {
          const r = await native("environment", { op: "status" });
          if (r && active.current && sequence.current === ticket && ["downloading", "verifying", "extracting", "testing"].includes(r.state)) show(r);
        } catch (e) {
          report(e);
        } finally {
          reading = false;
        }
      }, 400) : void 0;
      try {
        const r = await native("environment", { op, device });
        clearInterval(timer);
        ++sequence.current;
        show(r);
        if (op === "start" && r.state === "done" && r.runtime?.found) {
          await write("trustedRuntime", [r.runtime.root, r.runtime.python]);
          await refresh().catch(report);
          notify("推理环境已安装，CUDA 验证通过");
        } else if (op === "start" && r.error) notify(r.error);
      } catch (e) {
        show((previous) => ({ ...previous, state: "failed", error: e.message }));
      } finally {
        clearInterval(timer);
        active.current = false;
        setPending(false);
      }
    }
    useEffect(() => {
      if (visible) void action("info");
    }, [device, visible, root]);
    function pause() {
      native("environment", { op: "pause" }).catch(report);
    }
    return { setup, busy: pending2, start: () => void action("start"), pause, choose: () => void action("choose"), info: () => action("info") };
  }

  // src/web/local.ts
  var defaults = {
    device: 0,
    lowMemory: false,
    autoRelease: true,
    videoFamily: "auto",
    imageFamily: "auto",
    imageLayout: "auto",
    clipL: "",
    clipG: "",
    imageVae: "",
    wanVae: "",
    wanEncoder: "",
    h3Vae: "",
    h3Encoder: ""
  };
  var safe = (m) => /\.safetensors$/i.test(m.filename) && m.id.startsWith("local:");
  function autoComponent(models, h3, kind) {
    const pattern = h3 ? kind === "vae" ? /minimax.*h3.*video/i : /minimax.*h3/i : kind === "vae" ? /wan.*2[._-]?1/i : /umt5.*xxl/i;
    return models.find((m) => safe(m) && m.kind === kind && pattern.test(m.filename));
  }
  function mergeInventory(existing, found) {
    const signature = (m) => m.filename.toLowerCase() + "#" + m.size;
    const known = new Set(existing.map(signature));
    const merged = new Map(existing.map((m) => [m.id, m]));
    for (const m of found) {
      const old = merged.get(m.id);
      if (!old && known.has(signature(m))) continue;
      known.add(signature(m));
      merged.set(m.id, { ...refreshedModel(m, old), kind: old?.kind ?? m.kind });
    }
    return [...merged.values()];
  }
  function hydrate(flow, mode, models) {
    const bases = models.filter((m) => safe(m) && m.kind === "checkpoint");
    const pref = mode === "video" ? ["MiniMax H3", "Wan 2.1"] : ["SD 1.5", "SDXL"];
    const choice = pref.map((f) => bases.find((m) => m.family === f)).find(Boolean);
    const old = flow.nodes.some((n) => n.data.kind === "model" && ["anime", "wan", "dream", "flux"].includes(n.data.model ?? ""));
    const nodes = flow.nodes.map((n) => {
      const d = { ...n.data };
      if (d.kind === "model" && (!d.model || ["anime", "wan", "dream", "flux"].includes(d.model))) d.model = choice?.id ?? "";
      if (d.layers) d.layers = d.layers.filter((l) => !["cinema", "film", "sky"].includes(l.model));
      if (old && d.kind === "size" && d.w === 1024 && d.h === 1280 && choice?.family === "SD 1.5") Object.assign(d, { w: 512, h: 640 });
      if (old && d.kind === "videoSize" && d.w === 960 && d.h === 540 && d.seconds === 4) Object.assign(d, { w: 256, h: 160, seconds: 1 });
      return { ...n, data: d };
    });
    return { ...flow, nodes };
  }
  function populate(p, models) {
    return { mode: p.mode, image: hydrate(p.image, "image", models), video: hydrate(p.video, "video", models) };
  }
  function miniMax(flow, models, options) {
    if (options.videoFamily !== "auto") return options.videoFamily === "minimax";
    const first = flow.nodes.find((n) => n.data.kind === "model");
    return models.find((m) => m.id === first?.data.model)?.family === "MiniMax H3";
  }
  function imageFamily(base, options) {
    if (options.imageFamily !== "auto") return options.imageFamily;
    return base?.family === "SDXL" ? "sdxl" : "sd15";
  }
  function imageSplit(base, options) {
    return options.imageLayout === "auto" ? base?.component === "diffusion_model" : options.imageLayout === "split";
  }
  function parameters(mode, models, options, h3, base) {
    const { device, lowMemory, autoRelease } = options;
    const common = { device, lowMemory, autoRelease };
    if (mode === "image") {
      const family = imageFamily(base, options);
      return {
        ...common,
        vae: options.imageVae,
        imageFamily: family,
        imageSplit: imageSplit(base, options),
        clipL: options.clipL,
        clipG: family === "sdxl" ? options.clipG : ""
      };
    }
    return {
      ...common,
      videoFamily: h3 ? "minimax" : "wan",
      vae: (h3 ? options.h3Vae : options.wanVae) || autoComponent(models, h3, "vae")?.id,
      textEncoder: (h3 ? options.h3Encoder : options.wanEncoder) || autoComponent(models, h3, "text_encoder")?.id
    };
  }

  // src/web/Companions.tsx
  var families = { sd15: "SD 1.5", sdxl: "SDXL", minimax: "MiniMax H3", wan: "Wan 2.1" };
  var labels3 = { vae: "VAE", clip_l: "CLIP-L", clip_g: "CLIP-G", text_encoder: "文本编码器" };
  var keys = {
    sd15: { vae: "imageVae", clip_l: "clipL" },
    sdxl: { vae: "imageVae", clip_l: "clipL", clip_g: "clipG" },
    minimax: { vae: "h3Vae", text_encoder: "h3Encoder" },
    wan: { vae: "wanVae", text_encoder: "wanEncoder" }
  };
  var available = (model) => model && native("modelAvailable", { id: model.id });
  function Companions(props) {
    const { base, mode, options, change, busy, downloads } = props;
    const [installing, lock] = useState(false);
    const image = mode === "image";
    const auto = image ? options.imageFamily === "auto" : options.videoFamily === "auto";
    const family = image ? imageFamily(base, options) : options.videoFamily !== "auto" ? options.videoFamily : base?.family === "MiniMax H3" ? "minimax" : "wan";
    const known = !auto || base?.family === families[family];
    return /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, image && /* @__PURE__ */ MatrUI.createElement("div", { className: "comp-selectors" }, /* @__PURE__ */ MatrUI.createElement("label", { className: "cfg-field" }, /* @__PURE__ */ MatrUI.createElement("span", null, "图像架构"), /* @__PURE__ */ MatrUI.createElement(
      "select",
      {
        disabled: busy || installing || downloading(downloads.transfer),
        value: options.imageFamily,
        onChange: (e) => change({ imageFamily: e.target.value })
      },
      /* @__PURE__ */ MatrUI.createElement("option", { value: "auto" }, "自动匹配", auto && known ? " · " + families[family] : ""),
      /* @__PURE__ */ MatrUI.createElement("option", { value: "sd15" }, "SD 1.5"),
      /* @__PURE__ */ MatrUI.createElement("option", { value: "sdxl" }, "SDXL")
    )), /* @__PURE__ */ MatrUI.createElement("label", { className: "cfg-field" }, /* @__PURE__ */ MatrUI.createElement("span", null, "底模类型"), /* @__PURE__ */ MatrUI.createElement(
      "select",
      {
        disabled: busy || downloading(downloads.transfer),
        value: options.imageLayout,
        onChange: (e) => change({ imageLayout: e.target.value })
      },
      /* @__PURE__ */ MatrUI.createElement("option", { value: "auto" }, "自动匹配", base ? base.component === "diffusion_model" ? " · 分体" : " · 整合" : ""),
      /* @__PURE__ */ MatrUI.createElement("option", { value: "checkpoint" }, "整合底模"),
      /* @__PURE__ */ MatrUI.createElement("option", { value: "split" }, "分体 · UNet")
    ))), !base ? /* @__PURE__ */ MatrUI.createElement("p", { className: "cfg-trust" }, "在画布选择本地底模后，即可安装配套组件。") : !known ? /* @__PURE__ */ MatrUI.createElement("p", { className: "cfg-warning" }, "无法自动匹配 ", base.family, " 的组件，请确认底模支持的", image ? "图像架构" : "视频系列", "后手动选择。") : /* @__PURE__ */ MatrUI.createElement(
      Pack,
      {
        key: base.id + family + options.imageLayout,
        ...props,
        family,
        running: installing,
        onBusy: (active) => {
          lock(active);
          props.onBusy(active);
        }
      }
    ));
  }
  function Pack({ family, mode, base, models, options, change, downloads, busy, onBusy, running }) {
    const [provider, source] = useState(() => read("hubProvider", "modelscope") === "hf" ? "hf" : "modelscope");
    const [token, auth] = useState("");
    const [rows, list] = useState([]);
    const [checking, check] = useState(true);
    const [choices, select] = useState({});
    const [error, warn] = useState("");
    const [paused, pause] = useState(false);
    const [current, step] = useState();
    const embedded = mode === "image" && !imageSplit(base, options);
    const t = downloads.transfer;
    const locked = busy || running || downloading(t);
    useEffect(() => {
      if (running) return;
      let live = true;
      check(true);
      async function inspect() {
        const plan = await native("componentPlan", { family, provider, kinds: Object.keys(keys[family]), preview: true });
        return Promise.all(plan.items.map(async (item) => {
          const key = keys[family][item.role];
          const id2 = options[key];
          const candidate = id2 ? models.find((m) => m.id === id2 && m.kind === item.kind) : mode === "video" ? autoComponent(models, family === "minimax", item.kind) : void 0;
          const bound = await available(candidate) ? candidate : void 0;
          const match = !bound ? models.find((m) => m.kind === item.kind && m.origin?.sha256 === item.sha256 && m.size === item.size) : void 0;
          const local = await available(match) ? match : void 0;
          const stale = !!(id2 || candidate) && !bound;
          const pair = family === "sdxl" && item.role !== "vae" && (options.clipL || options.clipG);
          return { ...item, key, bound, local, stale, required: !embedded || stale || !!pair };
        }));
      }
      inspect().then((items) => {
        if (live) list(items);
      }).catch((e) => {
        if (live) {
          list([]);
          warn(e.message);
        }
      }).finally(() => {
        if (live) check(false);
      });
      return () => {
        live = false;
      };
    }, [options, models, provider, running]);
    const selected = rows.filter((row) => !row.bound && (choices[row.role] ?? row.required));
    const remote = selected.filter((row) => !row.local);
    const total = remote.reduce((n, row) => n + row.size, 0);
    const complete = rows.length > 0 && rows.every((row) => !!row.bound || !row.required);
    function toggle(role, checked) {
      const pair = family === "sdxl" && role !== "vae";
      select({ ...choices, ...pair ? { clip_l: checked, clip_g: checked } : { [role]: checked } });
      warn("");
      pause(false);
    }
    async function install() {
      if (locked || checking || !selected.length) return;
      onBusy(true);
      pause(false);
      warn("");
      const patch = {};
      const bind = (role, model) => {
        patch[keys[family][role]] = model.id;
        change({ ...patch });
      };
      try {
        for (const row of selected) if (row.local) {
          if (!await available(row.local)) throw new Error("本地文件已被移除，请重新检查配套组件。");
          bind(row.role, row.local);
        }
        if (!remote.length) return;
        const kinds2 = remote.map((row) => row.role);
        const plan = await native("componentPlan", { family, provider, kinds: kinds2, token: token.trim() });
        for (const [index, item] of plan.items.entries()) {
          step({ item, index: index + 1, count: plan.items.length });
          const { repo, path, kind } = item;
          const result = await downloads.start({ provider, repo, path, kind, token: token.trim() });
          if (result?.state === "paused") {
            pause(true);
            return;
          }
          if (result?.state !== "done" || !result.model) throw new Error(result?.error || "组件下载未完成，请重试。");
          if (!result.verified || result.model.origin?.sha256 !== item.sha256 || result.model.kind !== kind)
            throw new Error(labels3[item.role] + " 文件与清单不符，未绑定。");
          bind(item.role, result.model);
        }
      } catch (e) {
        warn(e.message);
      } finally {
        step(void 0);
        onBusy(false);
      }
    }
    const active = current && t.path === current.item.path && t.repo === current.item.repo;
    const percent = active && t.total ? Math.min(100, 100 * (t.received ?? 0) / t.total) : void 0;
    const Action = paused ? Play : total ? Download : Check;
    return /* @__PURE__ */ MatrUI.createElement("section", { className: "companions", "aria-label": "配套组件" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "comp-row" }, /* @__PURE__ */ MatrUI.createElement("h3", null, /* @__PURE__ */ MatrUI.createElement(Layers, { size: 15 }), families[family], " 配套组件"), /* @__PURE__ */ MatrUI.createElement("span", { className: "comp-base", title: base?.filename }, base?.filename), complete && !checking && !running && /* @__PURE__ */ MatrUI.createElement("span", { className: "comp-ready" }, /* @__PURE__ */ MatrUI.createElement(Check, { size: 14 }), embedded && rows.some((row) => !row.bound) ? "可用内置组件" : "已配齐")), embedded && /* @__PURE__ */ MatrUI.createElement("p", null, "默认使用底模内置组件。勾选可改用外部文件", family === "sdxl" ? "，两个 CLIP 需配套使用" : "", "。"), checking && !rows.length && /* @__PURE__ */ MatrUI.createElement("p", { role: "status" }, "正在检查本地组件…"), rows.map((row) => {
      const filename2 = row.bound?.filename || row.local?.filename || row.path.split("/").pop();
      const title = row.bound?.relativePath || row.local?.relativePath || row.repo + "/" + row.path;
      return /* @__PURE__ */ MatrUI.createElement("label", { key: row.role, className: "comp-file", title }, /* @__PURE__ */ MatrUI.createElement(
        "input",
        {
          type: "checkbox",
          disabled: locked || checking || !!row.bound,
          checked: !!row.bound || selected.includes(row),
          onChange: (e) => toggle(row.role, e.target.checked)
        }
      ), /* @__PURE__ */ MatrUI.createElement("b", null, labels3[row.role]), /* @__PURE__ */ MatrUI.createElement("span", null, filename2), /* @__PURE__ */ MatrUI.createElement("span", null, formatSize(row.bound?.size ?? row.size)), /* @__PURE__ */ MatrUI.createElement("em", { className: row.bound ? "comp-ready" : row.stale ? "comp-warn" : "" }, row.bound ? "已配置" : row.local ? "可复用" : row.stale ? "已失效" : row.required ? "待安装" : "可选"));
    }), running ? /* @__PURE__ */ MatrUI.createElement("div", { className: "comp-live" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "comp-row", role: "status" }, current ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("b", null, current.index, "/", current.count, " · ", labels3[current.item.role]), active && t.state === "verifying" ? "正在校验 SHA-256" : active && t.state === "downloading" ? /* @__PURE__ */ MatrUI.createElement("span", null, formatSize(t.received ?? 0), " / ", formatSize(t.total || current.item.size), t.speed ? " · " + formatSize(t.speed) + "/s" : "") : "正在准备…", percent != null && /* @__PURE__ */ MatrUI.createElement("b", { className: "push" }, percent.toFixed(1), "%"), active && t.state === "downloading" && /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: downloads.cancel }, /* @__PURE__ */ MatrUI.createElement(Pause, { size: 14 }), "暂停")) : total ? "正在核对远程文件和版本…" : "正在绑定本地组件…"), /* @__PURE__ */ MatrUI.createElement("progress", { "aria-label": "当前组件下载进度", max: 100, value: percent })) : rows.some((row) => !row.bound) && /* @__PURE__ */ MatrUI.createElement("div", { className: "comp-row comp-actions" }, /* @__PURE__ */ MatrUI.createElement("select", { "aria-label": "配套组件下载来源", disabled: locked, value: provider, onChange: (e) => {
      const next = e.target.value;
      source(next);
      auth("");
      warn("");
      pause(false);
      void write("hubProvider", next);
    } }, /* @__PURE__ */ MatrUI.createElement("option", { value: "modelscope" }, "魔搭 ModelScope"), /* @__PURE__ */ MatrUI.createElement("option", { value: "hf" }, "Hugging Face")), /* @__PURE__ */ MatrUI.createElement("label", { className: "comp-token" }, /* @__PURE__ */ MatrUI.createElement(LockKeyhole, { size: 14 }), /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        type: "password",
        autoComplete: "new-password",
        maxLength: 4096,
        spellCheck: false,
        disabled: locked,
        placeholder: "临时令牌（可选）",
        "aria-label": "临时访问令牌，不保存",
        value: token,
        onChange: (e) => auth(e.target.value)
      }
    )), total > 0 && /* @__PURE__ */ MatrUI.createElement("b", null, formatSize(total)), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", disabled: locked || checking || !selected.length, onClick: install }, /* @__PURE__ */ MatrUI.createElement(Action, { size: 14 }), paused ? "继续安装" : !total && selected.length ? "绑定本地组件" : "一键安装所选")), paused && /* @__PURE__ */ MatrUI.createElement("p", { role: "status" }, "下载已暂停。已安装的组件会保留，继续下载请使用原来源。"), error && /* @__PURE__ */ MatrUI.createElement("p", { role: "alert", className: "comp-warn" }, error));
  }

  // src/web/Environment.tsx
  var stages = {
    idle: "",
    downloading: "正在下载",
    verifying: "正在校验安装包",
    extracting: "正在解压",
    testing: "正在验证 CUDA",
    paused: "已暂停",
    failed: "安装失败",
    done: "已安装"
  };
  function Environment({ setup, busy, start, pause, choose }) {
    const { state, bytes, received, required, free, path, version } = setup;
    const active = ["downloading", "verifying", "extracting", "testing"].includes(state);
    const failed = state === "failed";
    const paused = state === "paused";
    const current = !active && !failed && !paused && setup.managed;
    const installed = !active && !failed && !paused && (current || setup.installed || state === "done");
    const progress = Number.isFinite(setup.progress) ? Math.min(100, Math.max(0, setup.progress)) : void 0;
    const blocking = setup.ready === false && !active && !current;
    const detail = setup.error || setup.message || (blocking ? "请检查显卡、驱动和安装目录后重试。" : "");
    const action = installed ? "切换到此环境" : paused ? "继续安装" : failed ? "重新安装" : "一键安装推理环境";
    const ActionIcon = installed || paused ? Play : failed ? RotateCcw : Download;
    const disk = [
      bytes != null && !installed && (!active || state === "downloading") ? (active || paused ? formatSize(received ?? 0) + " / " : "安装包 ") + formatSize(bytes) : "",
      required != null && !installed && !active ? "需要 " + formatSize(required) : "",
      free != null && !installed && !active ? "可用 " + formatSize(free) : ""
    ].filter(Boolean).join("  ·  ");
    return /* @__PURE__ */ MatrUI.createElement("section", { className: "env-setup", "data-state": state, "aria-label": "独立推理环境" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "env-row" }, /* @__PURE__ */ MatrUI.createElement("h3", { title: setup.package }, /* @__PURE__ */ MatrUI.createElement(Box, { size: 16 }), "ComfyUI 官方便携版", version ? " " + version : "", " · NVIDIA"), current ? /* @__PURE__ */ MatrUI.createElement("span", { className: "env-installed push" }, /* @__PURE__ */ MatrUI.createElement(Check, { size: 14 }), "已安装 · 使用中") : active ? state === "downloading" && /* @__PURE__ */ MatrUI.createElement("button", { type: "button", className: "btn push", onClick: pause }, /* @__PURE__ */ MatrUI.createElement(Pause, { size: 14 }), "暂停") : /* @__PURE__ */ MatrUI.createElement("button", { type: "button", className: "btn primary push env-start", disabled: busy || blocking, onClick: start }, /* @__PURE__ */ MatrUI.createElement(ActionIcon, { size: 14 }), action)), active || paused ? /* @__PURE__ */ MatrUI.createElement("div", { className: "env-activity" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "env-row" }, /* @__PURE__ */ MatrUI.createElement("strong", { role: "status" }, stages[state]), disk && /* @__PURE__ */ MatrUI.createElement("span", null, disk), progress != null && /* @__PURE__ */ MatrUI.createElement("b", { className: "push" }, Math.floor(progress), "%")), /* @__PURE__ */ MatrUI.createElement("progress", { "aria-label": "推理环境安装进度", max: 100, value: progress }), /* @__PURE__ */ MatrUI.createElement("p", null, paused ? "保留了下载进度，继续安装时请使用原目录。" : "关闭设置窗口后会继续安装，请保持客户端运行。")) : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("p", null, "自带独立的 Python 和 CUDA 版 PyTorch，无需预装，不修改系统环境。"), disk && /* @__PURE__ */ MatrUI.createElement("p", { className: "env-space" }, disk)), /* @__PURE__ */ MatrUI.createElement("div", { className: "env-row env-location" }, /* @__PURE__ */ MatrUI.createElement("span", null, "安装目录"), /* @__PURE__ */ MatrUI.createElement("code", { title: path }, path || "正在读取…"), !active && /* @__PURE__ */ MatrUI.createElement("button", { type: "button", disabled: busy, className: "env-choose", onClick: choose }, /* @__PURE__ */ MatrUI.createElement(FolderOpen, { size: 14 }), "更改目录")), detail && /* @__PURE__ */ MatrUI.createElement("div", { className: "env-detail" + (failed || blocking ? " warn" : ""), role: failed ? "alert" : "status" }, /* @__PURE__ */ MatrUI.createElement(Info, { size: 14 }), /* @__PURE__ */ MatrUI.createElement("span", null, detail)));
  }

  // src/web/Settings.tsx
  var tabs = [
    ["local", "本地推理", Monitor],
    ["models", "模型组件", Box],
    ["canvas", "工作台", Workflow],
    ["updates", "在线升级", Download]
  ];
  var gib = (n) => (n / 1024).toFixed(1);
  function Settings({ mode, base, downloads, environment, initialTab, rt, gpu, options, setOptions, prefs, toggle, close, cloud: cloud2, busy, loaded, detect, scan, probe, release, models, h3 }) {
    const [tab, select] = useState(initialTab ?? "local");
    const [version, setVersion] = useState("");
    const [update, setUpdate] = useState();
    const [pending2, wait] = useState(false);
    const [status, report2] = useState({ text: "", error: false });
    const installing = useRef(false);
    const device = gpu?.devices.find((d) => d.index === options.device);
    const [packing, pack] = useState(false);
    const locked = busy || pending2 || packing || environment.busy;
    const split = imageSplit(base, options);
    function onBusy(active) {
      installing.current = active;
      pack(active);
    }
    const family = h3 ? "MiniMax H3" : "Wan 2.1";
    const change = (patch) => setOptions((prev) => {
      const next = { ...prev, ...patch };
      if (patch.imageFamily && imageFamily(base, prev) !== imageFamily(base, next))
        return { ...next, imageVae: "", clipL: "", clipG: "" };
      return next;
    });
    useEffect(() => {
      native("version").then(setVersion).catch((err) => report2({ text: err.message, error: true }));
    }, []);
    async function perform(message, action) {
      wait(true);
      report2({ text: message, error: false });
      try {
        report2({ text: await action(), error: false });
      } catch (err) {
        report2({ text: err.message, error: true });
      } finally {
        wait(false);
      }
    }
    function check() {
      setUpdate(void 0);
      return perform("正在读取并验证更新清单…", async () => {
        const info = await native("checkUpdate");
        setUpdate(info);
        return info.available ? "新版本清单签名已验证" : "已是最新版本";
      });
    }
    function install(info) {
      installing.current = true;
      return perform("正在下载并校验安装包，请稍候…", async () => {
        try {
          await native("installUpdate", info.version);
          return "正在启动安装程序…";
        } finally {
          installing.current = false;
        }
      });
    }
    function component(label, key) {
      const kind = key.endsWith("Encoder") || key.startsWith("clip") ? "text_encoder" : "vae";
      const list = models.filter((m) => m.id.startsWith("local:") && m.kind === kind && /\.safetensors$/i.test(m.filename));
      const auto = mode === "image" ? split ? "请选择配套文件" : "使用底模内置组件" : "自动匹配 · " + (autoComponent(models, h3, kind)?.filename || "未找到配套文件");
      const value = options[key];
      const current = list.find((m) => m.id === value);
      return /* @__PURE__ */ MatrUI.createElement("label", { className: "cfg-field" }, /* @__PURE__ */ MatrUI.createElement("span", null, label), /* @__PURE__ */ MatrUI.createElement("select", { disabled: locked, value, title: value ? current?.filename || "索引失效，请重新选择" : auto, onChange: (e) => change({ [key]: e.target.value }) }, /* @__PURE__ */ MatrUI.createElement("option", { value: "" }, auto), value && !current && /* @__PURE__ */ MatrUI.createElement("option", { disabled: true, value }, "文件已移除，请重新选择"), list.map((m) => /* @__PURE__ */ MatrUI.createElement("option", { key: m.id, value: m.id }, m.relativePath || m.filename))));
    }
    return /* @__PURE__ */ MatrUI.createElement(Modal, { title: "工作台设置", icon: Settings2, width: 698, close: () => {
      if (!installing.current) close();
    } }, /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-tabs", role: "group", "aria-label": "设置分类" }, tabs.map(([id2, label, Icon]) => /* @__PURE__ */ MatrUI.createElement(
      "button",
      {
        key: id2,
        "aria-pressed": tab === id2,
        disabled: pending2 || packing,
        onClick: () => {
          select(id2);
          report2({ text: "", error: false });
        }
      },
      /* @__PURE__ */ MatrUI.createElement(Icon, { size: 16 }),
      label
    ))), /* @__PURE__ */ MatrUI.createElement("div", { key: tab, className: "modal-body cfg-body" }, tab === "local" && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-line" }, /* @__PURE__ */ MatrUI.createElement("h3", null, "CUDA 设备"), /* @__PURE__ */ MatrUI.createElement("span", { className: "cfg-state " + (gpu?.available && device ? "ready" : "") }, !gpu ? "检测中" : gpu.available && device ? "已检测到" : "设备不可用"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: locked, onClick: () => perform("正在重新检测…", async () => {
      const message = await detect();
      await environment.info();
      return message;
    }) }, /* @__PURE__ */ MatrUI.createElement(RotateCcw, { size: 14 }), "重新检测")), /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-device" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-line" }, /* @__PURE__ */ MatrUI.createElement("label", { className: "cfg-gpu" }, /* @__PURE__ */ MatrUI.createElement("select", { "aria-label": "推理显卡", disabled: locked || !gpu?.devices.length, value: options.device, onChange: (e) => change({ device: +e.target.value }) }, !device && /* @__PURE__ */ MatrUI.createElement("option", { disabled: true, value: options.device }, gpu?.devices.length ? "请选择显卡" : "未选择显卡"), gpu?.devices.map((d) => /* @__PURE__ */ MatrUI.createElement("option", { key: d.index, value: d.index }, "GPU ", d.index, " · ", d.name))), /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 15 })), device && /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }, "显存 ", /* @__PURE__ */ MatrUI.createElement("strong", null, device.usedMiB == null ? "—" : gib(device.usedMiB), " / ", gib(device.totalMiB), " GiB"))), device?.usedMiB != null && /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-meter" }, /* @__PURE__ */ MatrUI.createElement("i", { style: { width: Math.min(100, device.usedMiB / device.totalMiB * 100) + "%" } })), /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-versions" }, /* @__PURE__ */ MatrUI.createElement("span", null, "驱动 ", /* @__PURE__ */ MatrUI.createElement("b", null, gpu?.driver || "—")), /* @__PURE__ */ MatrUI.createElement("span", { title: "显卡驱动支持的 CUDA 版本上限" }, "支持 CUDA ", /* @__PURE__ */ MatrUI.createElement("b", null, gpu?.cuda || "—")), /* @__PURE__ */ MatrUI.createElement("span", null, "Toolkit ", /* @__PURE__ */ MatrUI.createElement("b", null, gpu?.toolkit || "—")), /* @__PURE__ */ MatrUI.createElement("span", null, "PyTorch ", /* @__PURE__ */ MatrUI.createElement("b", null, rt?.torch || "—"))), gpu?.warning && /* @__PURE__ */ MatrUI.createElement("p", { className: "cfg-warning" }, gpu.warning)), /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-line" }, /* @__PURE__ */ MatrUI.createElement("h3", null, "ComfyUI ", rt?.comfy), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: locked, onClick: () => perform("请选择安装目录…", () => detect(true)) }, /* @__PURE__ */ MatrUI.createElement(FolderOpen, { size: 15 }), "选择目录"), /* @__PURE__ */ MatrUI.createElement(
      "button",
      {
        className: "btn primary",
        disabled: locked || !device || !gpu?.available || !rt?.found,
        onClick: () => perform("正在启动推理引擎并验证 CUDA…", probe)
      },
      /* @__PURE__ */ MatrUI.createElement(Scan, { size: 15 }),
      "验证 CUDA"
    )), rt?.found ? /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-paths" }, /* @__PURE__ */ MatrUI.createElement("span", null, "引擎目录"), /* @__PURE__ */ MatrUI.createElement("code", null, rt.root), /* @__PURE__ */ MatrUI.createElement("span", null, "Python"), /* @__PURE__ */ MatrUI.createElement("code", null, rt.python)) : /* @__PURE__ */ MatrUI.createElement("p", { className: "cfg-warning" }, rt?.message || "正在查找 ComfyUI 和 CUDA 版 PyTorch…"), /* @__PURE__ */ MatrUI.createElement("p", { className: "cfg-trust" }, /* @__PURE__ */ MatrUI.createElement(Info, { size: 14 }), "验证和生成会执行上述 Python 环境中的 ComfyUI，请只使用可信安装目录。"), /* @__PURE__ */ MatrUI.createElement(Environment, { ...environment, busy: locked }), /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-row" }, /* @__PURE__ */ MatrUI.createElement("div", null, "低显存模式", /* @__PURE__ */ MatrUI.createElement("small", null, "减小生图时的显存占用，生视频时自动启用")), /* @__PURE__ */ MatrUI.createElement(Switch, { label: "低显存模式", value: options.lowMemory, set: (lowMemory) => change({ lowMemory }) })), /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-row" }, /* @__PURE__ */ MatrUI.createElement("div", null, "完成后自动释放显存", /* @__PURE__ */ MatrUI.createElement("small", null, loaded ? "本地引擎已加载" : "当前未驻留模型", " · 关闭后可复用推理进程")), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: !loaded || locked, onClick: () => perform("正在释放显存…", release) }, "释放显存"), /* @__PURE__ */ MatrUI.createElement(Switch, { label: "完成后自动释放显存", value: options.autoRelease, set: (autoRelease) => change({ autoRelease }) }))), tab === "models" && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-line" }, /* @__PURE__ */ MatrUI.createElement(HardDrive, { size: 17 }), /* @__PURE__ */ MatrUI.createElement("h3", null, "已索引 ", models.filter((m) => !m.example).length, " 个本地模型"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: locked || !rt?.found, onClick: () => perform("正在扫描引擎模型目录…", scan) }, /* @__PURE__ */ MatrUI.createElement(Scan, { size: 15 }), "重新扫描")), mode === "video" && /* @__PURE__ */ MatrUI.createElement("label", { className: "cfg-field" }, /* @__PURE__ */ MatrUI.createElement("span", null, "视频系列"), /* @__PURE__ */ MatrUI.createElement("select", { disabled: locked, value: options.videoFamily, onChange: (e) => change({ videoFamily: e.target.value }) }, /* @__PURE__ */ MatrUI.createElement("option", { value: "auto" }, "自动匹配", options.videoFamily === "auto" && base ? " · " + family : ""), /* @__PURE__ */ MatrUI.createElement("option", { value: "minimax" }, "MiniMax H3"), /* @__PURE__ */ MatrUI.createElement("option", { value: "wan" }, "Wan 2.1"))), /* @__PURE__ */ MatrUI.createElement(Companions, { ...{ mode, base, models, options, change, downloads, onBusy }, busy: busy || pending2 || environment.busy || packing }), /* @__PURE__ */ MatrUI.createElement("h3", null, "手动选择本地组件"), mode === "image" ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, component("图像 VAE", "imageVae"), component("CLIP-L", "clipL"), imageFamily(base, options) === "sdxl" && component("CLIP-G", "clipG")) : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, component("视频 VAE", h3 ? "h3Vae" : "wanVae"), component("文本编码器", h3 ? "h3Encoder" : "wanEncoder"), /* @__PURE__ */ MatrUI.createElement("div", { className: "note" }, h3 ? "MiniMax H3 生成 24 fps 静音视频，仅使用正向提示词。请关闭所有 LoRA，宽高自动对齐到 32 的倍数。" : "Wan 2.1 支持正向、负向提示词和多组 LoRA，宽高自动对齐到 16 的倍数。"))), tab === "canvas" && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("h3", null, "画布与保存"), [["dots", "显示画布点阵"], ["map", "显示小地图"], ["save", "在本机自动保存工作流"]].map(([key, label]) => /* @__PURE__ */ MatrUI.createElement("div", { key, className: "cfg-row" }, label, /* @__PURE__ */ MatrUI.createElement(Switch, { value: prefs[key], set: () => toggle(key), label }))), /* @__PURE__ */ MatrUI.createElement("h3", null, "云端算力"), /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-row" }, /* @__PURE__ */ MatrUI.createElement("div", null, "Matr Verse", /* @__PURE__ */ MatrUI.createElement("small", null, "连接工作区，选择云端模板并管理任务")), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: cloud2 }, /* @__PURE__ */ MatrUI.createElement(Cloud, { size: 16 }), "配置云端算力"))), tab === "updates" && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-row" }, /* @__PURE__ */ MatrUI.createElement("div", null, /* @__PURE__ */ MatrUI.createElement("h3", null, "Matr Studio ", version && "v" + version), /* @__PURE__ */ MatrUI.createElement("small", null, "Windows x64 · 稳定版")), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn " + (!update?.available ? "primary" : ""), disabled: pending2, onClick: check }, /* @__PURE__ */ MatrUI.createElement(RotateCcw, { size: 15 }), "检查更新")), update?.available && /* @__PURE__ */ MatrUI.createElement("section", { className: "cfg-release" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-line" }, /* @__PURE__ */ MatrUI.createElement("h3", null, "可升级至 v", update.version), /* @__PURE__ */ MatrUI.createElement("span", { className: "hint" }, formatSize(update.bytes))), /* @__PURE__ */ MatrUI.createElement("p", null, update.notes), /* @__PURE__ */ MatrUI.createElement("small", null, "请先保存工作流。确认后将下载并校验安装包，退出客户端并启动安装程序。"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", disabled: locked || downloading(downloads.transfer), onClick: () => install(update) }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 15 }), "确认下载并安装 v", update.version)), /* @__PURE__ */ MatrUI.createElement("p", { className: "cfg-trust" }, /* @__PURE__ */ MatrUI.createElement(LockKeyhole, { size: 15 }), "更新清单使用 Ed25519 签名，安装前会核对文件大小和 SHA-256。"), /* @__PURE__ */ MatrUI.createElement("p", { className: "note" }, "默认从 GitHub 公开仓库 XiaoZhengRS/Matr-Studio 获取稳定版，无需登录或安装 Git。可通过 MATR_UPDATE_FEED 指定其他更新源。"))), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-foot cfg-foot" }, /* @__PURE__ */ MatrUI.createElement("div", { role: "status", className: status.error ? "cfg-warning" : status.text ? "cfg-result" : "hint" }, pending2 ? /* @__PURE__ */ MatrUI.createElement("i", null) : status.error ? /* @__PURE__ */ MatrUI.createElement(Info, { size: 15 }) : status.text ? /* @__PURE__ */ MatrUI.createElement(Check, { size: 15 }) : null, /* @__PURE__ */ MatrUI.createElement("span", null, status.text || "设置自动保存到本机")), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: installing.current, onClick: close }, "完成")));
  }

  // src/web/main.tsx
  function Logo() {
    return /* @__PURE__ */ MatrUI.createElement("div", { className: "logo" }, /* @__PURE__ */ MatrUI.createElement("svg", { viewBox: "0 0 36 32", width: "34", height: "31", fill: "none", "aria-hidden": true }, /* @__PURE__ */ MatrUI.createElement("path", { fill: "#234acf", d: "M2 27V6a3 3 0 0 1 5-2.2l11 10.3L29 3.8A3 3 0 0 1 34 6v21a2 2 0 0 1-2 2h-5V15.5L19.6 23a2.2 2.2 0 0 1-3.2 0L9 15.5V29H4a2 2 0 0 1-2-2" }), /* @__PURE__ */ MatrUI.createElement("path", { fill: "#3774ff", d: "M2 6a3 3 0 0 1 5-2.2l11 10.3L29 3.8a3 3 0 0 1 5 2.2v5.5L19.6 25.2a2.3 2.3 0 0 1-3.2 0L2 11.5z" }), /* @__PURE__ */ MatrUI.createElement("path", { fill: "#739dff", d: "M18 14.1 29 3.8a3 3 0 0 1 5 2.2v5.5l-9.7 9.2z" })), /* @__PURE__ */ MatrUI.createElement("span", null, "Matr Studio"));
  }
  function StudioApp() {
    const api = useReactFlow();
    const [project, setProject] = useState(() => read("project", initialProject()));
    const mode = project.mode, flow = project[mode];
    const [models, replaceModels] = useState(() => read("models", []).filter((m) => !m.example));
    const downloads = useDownloads(replaceModels);
    const [options, setOptions] = useState(() => ({ ...defaults, ...read("inference", {}) }));
    const [rt, runtime] = useState();
    const [gpu, hardware] = useState();
    const [loaded, retained] = useState(false);
    const [phase, stage] = useState("");
    const [products, collection] = useState([]);
    const [viewing, view] = useState();
    const [testing, testingNow] = useState(false);
    const latest = { image: products.find((p) => p.mode === "image"), video: products.find((p) => p.mode === "video") };
    const h3 = miniMax(project.video, models, options);
    const card = gpu?.devices.find((d) => d.index === options.device);
    const [prefs, setPrefs] = useState(() => read("prefs", { dots: true, map: true, save: true }));
    const [showSide, sidebar] = useState(innerWidth >= 1170);
    const [find, search] = useState(0);
    const [dialog, open] = useState(null);
    const baseId = flow.nodes.find((n) => n.data.kind === "model")?.data.model;
    const selectedBase = models.find((m) => m.id === baseId);
    const environment = useEnvironment(options.device, dialog === "settings" || dialog === "components", rt?.root, async () => {
      await detect();
      await refreshStatus();
    });
    const [menu, popup] = useState();
    const [toastMsg, say] = useState("");
    const [request, catalog] = useState({ kind: "all" });
    const [input, edit] = useState("");
    const [target, select] = useState("");
    const [display, show] = useState("image");
    const [starred, stars] = useState(() => read("starred", {}));
    const [engine, compute] = useState("local");
    const [drafts, draft] = useState(() => read("drafts", {}));
    const [jobs, history] = useState(() => read("jobs", []));
    const [task, job] = useState();
    const [progress, step] = useState(0);
    const last = useRef({ group: "", time: 0 });
    const toastTimer = useRef(0);
    const undo = useRef([]), redo = useRef([]);
    const close = () => open(null);
    const toast = (s) => {
      window.clearTimeout(toastTimer.current);
      say(s);
      toastTimer.current = window.setTimeout(() => say(""), 2850);
    };
    useEffect(() => {
      if (dialog) say("");
    }, [dialog]);
    useEffect(() => say(""), [mode]);
    useEffect(() => {
      const status = (e) => toast(e.detail);
      window.addEventListener("matr-status", status);
      return () => window.removeEventListener("matr-status", status);
    }, []);
    const save = async (silent = false) => {
      const ok = await write("project", { mode, image: slim(project.image), video: slim(project.video) });
      if (!silent && ok) toast("工作流已保存至本机");
    };
    useEffect(() => {
      if (!prefs.save) return;
      const timer = setTimeout(() => save(true), 170);
      function before() {
        save(true);
      }
      window.addEventListener("beforeunload", before);
      return () => {
        clearTimeout(timer);
        window.removeEventListener("beforeunload", before);
      };
    }, [project, prefs.save]);
    useEffect(() => {
      write("prefs", prefs);
    }, [prefs]);
    useEffect(() => {
      write("starred", starred);
    }, [starred]);
    useEffect(() => {
      write("drafts", drafts);
    }, [drafts]);
    useEffect(() => {
      write("inference", options);
    }, [options]);
    useEffect(() => {
      write("jobs", jobs);
    }, [jobs]);
    function rememberModels(ms) {
      replaceModels(ms);
      void write("models", ms);
    }
    async function scan(engineRoot = rt?.root) {
      if (!engineRoot) throw Error("请先选择 ComfyUI 目录");
      const batch = await native("discover");
      const merged = mergeInventory(read("models", []).filter((m) => !m.example), batch.added);
      rememberModels(merged);
      setProject((p) => populate(p, merged));
      await write("scannedRoot", engineRoot);
      return `已索引 ${merged.length} 个本地模型${batch.skipped ? "，跳过 " + batch.skipped + " 项" : ""}`;
    }
    async function detect(choose = false) {
      if (!choose) void native("gpu").then(hardware).catch(report);
      const found = await native(choose ? "chooseRuntime" : "runtime");
      if (!found) return "已取消选择";
      runtime(found);
      if (!found.found) return found.message || "请指定带 CUDA 的 ComfyUI 环境";
      if (read("scannedRoot", "") !== found.root || choose) return scan(found.root);
      return "已检测到本机 ComfyUI 环境";
    }
    async function probe() {
      if (!rt?.found) throw Error("请先指定 ComfyUI 目录");
      testingNow(true);
      try {
        const data = await native("probe", { trustedRoot: rt.root, trustedPython: rt.python, options: { device: options.device } });
        await write("trustedRuntime", [rt.root, rt.python]);
        return `CUDA 可用 · ${data.name} · PyTorch ${data.torch} · ComfyUI ${data.comfy}`;
      } finally {
        testingNow(false);
        void refreshStatus();
      }
    }
    async function release() {
      const r = await native("release");
      retained(false);
      return r.canceled ? "正在停止推理并释放显存" : "已释放本地推理进程和显存";
    }
    const refreshProducts = () => native("products").then(collection).catch(report);
    async function refreshStatus() {
      const s = await native("localStatus");
      retained(s.loaded);
      stage(s.phase);
      step(s.progress);
    }
    useEffect(() => {
      detect().catch(report);
    }, []);
    useEffect(() => {
      if (!dialog || dialog === "gallery" || dialog === "history") void refreshProducts();
    }, [dialog]);
    useEffect(() => {
      let active = true;
      let timer = 0;
      async function poll() {
        try {
          const value = await native("gpu");
          if (active) hardware(value);
        } catch (e) {
          if (active) report(e);
        }
        if (active) timer = window.setTimeout(poll, task || dialog === "settings" ? 2500 : 8e3);
      }
      void poll();
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }, [task, dialog, loaded]);
    useEffect(() => {
      if (!task && !loaded) return;
      const timer = setInterval(() => refreshStatus().catch(report), task ? 500 : 5e3);
      return () => clearInterval(timer);
    }, [task, loaded]);
    function change(fn) {
      setProject((p) => ({ ...p, [mode]: fn(p[mode]) }));
    }
    function remember(group = "") {
      const time2 = Date.now();
      if (!group || last.current.group !== group || time2 - last.current.time > 650) {
        undo.current = [...undo.current.slice(-49), flow];
        redo.current = [];
      }
      last.current = { group, time: time2 };
    }
    function revert(forward = false) {
      const item = (forward ? redo : undo).current.pop();
      if (!item) return;
      last.current.group = "";
      (forward ? undo : redo).current.push(flow);
      change(() => item);
    }
    function update(id2, patch, group) {
      remember(group ? group + id2 : "");
      change((f) => ({ ...f, nodes: f.nodes.map((n) => n.id === id2 ? { ...n, data: { ...n.data, ...patch } } : n) }));
    }
    function switchMode(next) {
      if (next === mode) return;
      undo.current = [];
      redo.current = [];
      setProject((p) => ({ ...p, mode: next }));
    }
    function fit() {
      requestAnimationFrame(() => requestAnimationFrame(() => void api.fitView({ ...fitOptions, duration: 220 })));
    }
    function load(next, incoming) {
      if (next !== mode) switchMode(next);
      else remember();
      setProject((p) => ({ ...p, mode: next, [next]: incoming }));
      fit();
    }
    function add(kind, position, preset) {
      const r = document.querySelector(".canvas").getBoundingClientRect();
      const center = api.screenToFlowPosition({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
      let p = position ?? { x: center.x - spec(kind).width / 2, y: center.y - 132 };
      if (!position) while (flow.nodes.some((n) => Math.abs(n.position.x - p.x) < 10 && Math.abs(n.position.y - p.y) < 10)) p = { x: p.x + 26, y: p.y + 26 };
      const node = newNode(kind, p, mode);
      if (kind === "model") node.data.model = hydrate(template(mode), mode, models).nodes[0].data.model;
      node.data = { ...node.data, ...preset };
      remember();
      change((f) => ({ ...f, nodes: [...f.nodes.map((n) => ({ ...n, selected: false })), { ...node, selected: true }] }));
      if (innerWidth < 900) sidebar(false);
    }
    const clearTarget = (id2) => {
      remember();
      change((f) => ({ ...f, nodes: f.nodes.filter((n) => n.id !== id2), edges: f.edges.filter((e) => e.source !== id2 && e.target !== id2) }));
    };
    function nodeMenu(id2, e) {
      const n = flow.nodes.find((n2) => n2.id === id2);
      const items = [
        { label: n.data.collapsed ? "展开节点" : "收起节点", icon: n.data.collapsed ? ChevronDown : ChevronUp, run: () => update(id2, { collapsed: !n.data.collapsed }) },
        { label: "重命名", icon: Pencil, run: () => rename(id2) },
        { label: "复制节点", icon: Copy, run: () => add(n.data.kind, { x: n.position.x + 32, y: n.position.y + 36 }, n.data) },
        { label: "删除节点", icon: Trash2, danger: true, run: () => clearTarget(id2), key: "Del" }
      ];
      popup({ x: e.clientX, y: e.clientY + 5, items });
    }
    function pop(e, items) {
      const r = e.currentTarget.getBoundingClientRect();
      popup({ x: r.left, y: r.bottom + 6, items });
    }
    function rename(id2 = "") {
      const n = flow.nodes.find((n2) => n2.id === id2);
      select(id2);
      edit(n ? n.data.title || spec(n.data.kind).name : flow.name);
      open("rename");
    }
    async function importFile() {
      try {
        const raw = await native("openFlow");
        if (!raw) return;
        const incoming = readFlow(JSON.stringify(raw));
        load(incoming.mode, incoming.flow);
        toast("工作流已打开");
      } catch {
        toast("请选择有效的 Matr Studio 工作流 JSON（5 MB 以内）");
      }
    }
    async function exportFile() {
      try {
        if (await native("exportFlow", { version: 1, mode, flow: slim(flow) })) toast("工作流已导出");
      } catch (e) {
        report(e);
      }
    }
    const pick = (r) => {
      catalog(r);
      open("library");
    };
    const chosen = flow.nodes.find((n) => n.id === request.node);
    const used = [...project.image.nodes, ...project.video.nodes].flatMap((n) => [n.data.model || "", ...(n.data.layers || []).map((l) => l.model)]);
    used.push(options.clipL, options.clipG, options.imageVae, options.h3Encoder, options.h3Vae, options.wanVae, options.wanEncoder);
    function apply(m) {
      if (!m.filename.toLowerCase().endsWith(".safetensors")) return toast("当前仅支持使用 safetensors 权重推理");
      if (mode === "video" && h3 && m.kind === "lora") return toast("MiniMax H3 暂不支持 LoRA，请选择 Wan 2.1");
      if (m.kind === "vae" && !chosen) {
        setOptions({ ...options, [mode === "image" ? "imageVae" : h3 ? "h3Vae" : "wanVae"]: m.id });
        close();
        toast("已在推理设置中选用 " + m.name);
        return;
      }
      if (m.kind === "checkpoint" && mode === "image" && /^(MiniMax|Wan )/.test(m.family))
        return toast("视频模型请切换到生视频工作流");
      if (m.kind === "checkpoint" && mode === "video" && ["SD 1.5", "SDXL", "Wan 2.2"].includes(m.family))
        return toast("请选择 MiniMax H3 或 Wan 2.1 文生视频底模");
      const item = chosen || flow.nodes.find((n) => n.data.kind === (m.kind === "vae" ? "vae" : "model"));
      const base = models.find((model) => model.id === item?.data.model);
      const mismatch = m.kind === "lora" && base && base.family !== "未识别" && m.family !== "未识别" && m.family !== base.family;
      if (m.kind === "lora") {
        const layer = { model: m.id, weight: 0.8, enabled: true };
        if (item) {
          const layers = [...item.data.layers ?? []];
          if (request.index !== void 0) layers[request.index] = { ...layers[request.index], model: m.id };
          else layers.unshift(layer);
          update(item.id, { layers });
        } else add("lora", void 0, { layers: [layer] });
      } else if (item) {
        update(item.id, { model: m.id });
        if (m.kind === "checkpoint" && mode === "video" && ["MiniMax H3", "Wan 2.1"].includes(m.family))
          setOptions((p) => ({ ...p, videoFamily: "auto" }));
      } else add(m.kind === "vae" ? "vae" : "model", void 0, { model: m.id });
      if (m.kind === "checkpoint" && base?.id !== m.id) {
        if (mode === "image") setOptions((p) => ({ ...p, imageFamily: "auto", imageLayout: "auto", imageVae: "", clipL: "", clipG: "" }));
        if (mode === "video" || m.component === "diffusion_model") {
          open("components");
          return;
        }
      }
      close();
      if (mismatch) {
        toast(`LoRA 系列为 ${m.family}，当前底模为 ${base.family}，请核对兼容性`);
        return;
      }
      toast(`已选择 ${m.name}${engine === "cloud" ? "，仅在本地工作流生效" : ""}`);
    }
    function star(m) {
      stars((s) => ({ ...s, [m]: !s[m] }));
      toast(starred[m] ? "已取消收藏" : "已收藏，可在作品库中查看");
    }
    function enlarge(m, product) {
      view(product);
      show(m);
      open("media");
    }
    const assist = flow.nodes.find((n) => n.id === target);
    function findNodes() {
      sidebar(true);
      search((n) => n + 1);
    }
    function arrange() {
      remember();
      change((f) => ({ ...f, nodes: arranged(f, mode) }));
      fit();
    }
    function record(result) {
      history((prev) => [result, ...prev.filter((j) => !result.runId || j.runId !== result.runId)].slice(0, 50));
    }
    async function launch(confirmed = false) {
      if (!flow.nodes.length) return toast("请先添加节点");
      if (environment.busy || !rt?.found || !card || !gpu?.available) {
        open("settings");
        return;
      }
      const start = { mode, id: uid(), flow: slim(flow), time: Date.now(), status: "done", demo: false };
      const args = parameters(mode, models, options, h3, selectedBase);
      if ("imageFamily" in args && (args.imageSplit && (!args.vae || !args.clipL) || args.imageFamily === "sdxl" && !!args.clipL !== !!args.clipG)) {
        open("components");
        setTimeout(() => toast("请先配齐底模所需的 VAE 和文本编码器"), 100);
        return;
      }
      start.inference = { ...options };
      if (mode === "video" && "textEncoder" in args) {
        start.inference.videoFamily = args.videoFamily;
        start.inference[h3 ? "h3Vae" : "wanVae"] = args.vae ?? "";
        start.inference[h3 ? "h3Encoder" : "wanEncoder"] = args.textEncoder ?? "";
      }
      if (mode === "video" && (!("textEncoder" in args) || !args.vae || !args.textEncoder)) {
        open("components");
        setTimeout(() => toast("请在推理设置中选择文本编码器和视频 VAE"), 100);
        return;
      }
      const trusted = read("trustedRuntime", []);
      if (!confirmed && (trusted[0] !== rt.root || trusted[1] !== rt.python)) {
        open("trust");
        return;
      }
      job(start);
      step(1);
      stage("检查模型和显卡");
      try {
        const response = await native("localRun", {
          trustedRoot: rt.root,
          trustedPython: rt.python,
          mode,
          options: args,
          flow: start.flow
        });
        record({ ...start, files: response.products.map((p) => p.file) });
        await refreshProducts();
        toast(`生成完成 · ${response.products.length} 个作品 · 推理 ${response.seconds.toFixed(1)} 秒`);
      } catch (e) {
        const error = e.message;
        const canceled = /^已停止|^已取消/.test(error);
        record({ ...start, status: canceled ? "canceled" : "failed", error });
        toast(error);
      } finally {
        job(void 0);
        step(0);
        stage("");
        void refreshStatus().catch(report);
      }
    }
    function run() {
      if (testing) return toast("正在检测 CUDA");
      if (task) {
        release().then(toast).catch(report);
        return;
      }
      if (engine === "cloud") open("cloud");
      else void launch();
    }
    function applyCloud(d) {
      draft((prev) => ({ ...prev, [d.mode]: d }));
      compute("cloud");
    }
    function cloudResult(d, r) {
      const previous = jobs.find((j) => j.runId === r.runId);
      record({ id: previous?.id ?? uid(), mode: d.mode, flow: previous?.flow ?? slim(project[d.mode]), time: previous?.time ?? Date.now(), cloud: d, demo: false, ...r });
      void refreshProducts();
    }
    function local() {
      compute("local");
      close();
      toast("已切换到本地算力");
    }
    function toggle(key) {
      setPrefs((p) => ({ ...p, [key]: !p[key] }));
    }
    useEffect(() => {
      function keyboard(e) {
        if (dialog || menu || e.target instanceof HTMLElement && e.target.closest("input,textarea,select,[contenteditable=true]")) return;
        const ctrl = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
        if (ctrl && key === "s") save();
        else if (ctrl && key === "o") importFile();
        else if (ctrl && key === "z") revert(e.shiftKey);
        else if (ctrl && key === "y") revert(true);
        else if (ctrl && key === "enter") run();
        else if (key === "/") findNodes();
        else if (!ctrl && key === "f") fit();
        else return;
        e.preventDefault();
      }
      window.addEventListener("keydown", keyboard);
      return () => window.removeEventListener("keydown", keyboard);
    });
    return /* @__PURE__ */ MatrUI.createElement(Studio.Provider, { value: { downloads, models, mode, products, latest, phase, h3: mode === "video" && h3, settings: () => open("components"), progress: task?.mode === mode ? progress : 0, starred, update, menu: pop, openMenu: popup, nodeMenu, pick, enlarge, star, editPrompt: (id2) => {
      select(id2);
      edit(flow.nodes.find((n) => n.id === id2)?.data.prompt ?? "");
      open("prompt");
    }, toast, add } }, /* @__PURE__ */ MatrUI.createElement("main", null, /* @__PURE__ */ MatrUI.createElement("header", { className: "app-bar" }, /* @__PURE__ */ MatrUI.createElement(Logo, null), /* @__PURE__ */ MatrUI.createElement("nav", null, /* @__PURE__ */ MatrUI.createElement("button", { className: "active", onClick: fit }, /* @__PURE__ */ MatrUI.createElement(Workflow, null), "创作工作台"), /* @__PURE__ */ MatrUI.createElement("button", { onClick: () => pick({ kind: "all" }) }, /* @__PURE__ */ MatrUI.createElement(Box, null), "模型库", downloading(downloads.transfer) && /* @__PURE__ */ MatrUI.createElement("i", { className: "library-activity", title: "正在下载模型" })), /* @__PURE__ */ MatrUI.createElement("button", { onClick: () => pick({ kind: "lora" }) }, /* @__PURE__ */ MatrUI.createElement(Layers, null), "LoRA 库"), /* @__PURE__ */ MatrUI.createElement("button", { onClick: () => open("history") }, /* @__PURE__ */ MatrUI.createElement(History, null), "任务记录"), /* @__PURE__ */ MatrUI.createElement("button", { onClick: () => open("gallery") }, /* @__PURE__ */ MatrUI.createElement(Images, null), "作品库")), /* @__PURE__ */ MatrUI.createElement("div", { className: "system" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "compute", "aria-label": "算力选择" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "engine " + (engine === "local" ? "selected" + (card && rt?.found ? "" : " pending") : ""), onClick: local }, /* @__PURE__ */ MatrUI.createElement("i", null), "本地算力"), /* @__PURE__ */ MatrUI.createElement("button", { className: "engine " + (engine === "cloud" ? "selected cloud" : ""), onClick: () => open("cloud"), title: "Matr Verse 云端算力" }, /* @__PURE__ */ MatrUI.createElement(Cloud, { size: 16 }), "云端算力")), engine === "local" ? /* @__PURE__ */ MatrUI.createElement("button", { className: "memory", title: card ? card.name + " · 点击配置 CUDA" : "配置本地环境", onClick: () => open("settings") }, card ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("span", null, /* @__PURE__ */ MatrUI.createElement("i", { style: { width: card.usedMiB / card.totalMiB * 100 + "%" } })), /* @__PURE__ */ MatrUI.createElement("b", null, "显存 ", (card.usedMiB / 1024).toFixed(1), " / ", (card.totalMiB / 1024).toFixed(1), " GiB")) : gpu ? "检查 CUDA" : "检测显卡…") : /* @__PURE__ */ MatrUI.createElement("button", { className: "memory", onClick: () => open("cloud") }, "Matr Verse"), /* @__PURE__ */ MatrUI.createElement("i", { className: "sep" }), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "帮助与快捷键", onClick: () => open("help") }, /* @__PURE__ */ MatrUI.createElement(CircleHelp, { size: 19 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "设置", onClick: () => open("settings") }, /* @__PURE__ */ MatrUI.createElement(Settings2, { size: 19 })))), /* @__PURE__ */ MatrUI.createElement("div", { className: "workspace" }, showSide && /* @__PURE__ */ MatrUI.createElement(Side, { toggle: () => sidebar(false), find, compact: innerHeight < 850 }), /* @__PURE__ */ MatrUI.createElement("div", { className: "work-area" }, /* @__PURE__ */ MatrUI.createElement("header", { className: "toolbar" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "work-tools" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "project", title: "工作流菜单", onClick: (e) => pop(e, [
      { label: "重命名", icon: Pencil, run: () => rename() },
      { label: "打开工作流", icon: FolderOpen, key: "Ctrl O", run: () => importFile() },
      { label: "导出 JSON", icon: FileJson, run: exportFile },
      { label: "恢复示例", icon: RotateCcw, run: () => {
        load(mode, hydrate(template(mode), mode, models));
        toast("已恢复示例，可撤销");
      } },
      { label: "新建空白工作流", icon: FilePlus2, run: () => load(mode, { name: "未命名工作流", nodes: [], edges: [] }) }
    ]) }, /* @__PURE__ */ MatrUI.createElement(Workflow, { size: 17 }), /* @__PURE__ */ MatrUI.createElement("strong", null, flow.name), /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 14 })), /* @__PURE__ */ MatrUI.createElement("i", { className: "sep" }), /* @__PURE__ */ MatrUI.createElement("button", { className: "tool", title: "打开工作流 (Ctrl+O)", onClick: () => importFile() }, /* @__PURE__ */ MatrUI.createElement(FolderOpen, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("span", null, "打开")), /* @__PURE__ */ MatrUI.createElement("button", { className: "tool", title: "保存至本机 (Ctrl+S)", onClick: () => save() }, /* @__PURE__ */ MatrUI.createElement(Save, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("span", null, "保存")), /* @__PURE__ */ MatrUI.createElement("button", { className: "tool", title: "导出 JSON", onClick: exportFile }, /* @__PURE__ */ MatrUI.createElement(FileDown, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("span", null, "导出")), /* @__PURE__ */ MatrUI.createElement("i", { className: "sep" }), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "撤销 (Ctrl+Z)", disabled: !undo.current.length, onClick: () => revert() }, /* @__PURE__ */ MatrUI.createElement(Undo2, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "重做 (Ctrl+Y)", disabled: !redo.current.length, onClick: () => revert(true) }, /* @__PURE__ */ MatrUI.createElement(Redo2, { size: 17 }))), /* @__PURE__ */ MatrUI.createElement("div", { className: "tabs" }, /* @__PURE__ */ MatrUI.createElement("button", { className: mode === "image" ? "chosen" : "", onClick: () => switchMode("image") }, /* @__PURE__ */ MatrUI.createElement(Image, { size: 16 }), "生图"), /* @__PURE__ */ MatrUI.createElement("button", { className: mode === "video" ? "chosen" : "", onClick: () => switchMode("video") }, /* @__PURE__ */ MatrUI.createElement(Film, { size: 16 }), "生视频")), /* @__PURE__ */ MatrUI.createElement("div", { className: "run-zone" }, loaded && !task && !testing ? /* @__PURE__ */ MatrUI.createElement("button", { className: "queue", title: "释放本地模型和显存", onClick: () => release().then(toast).catch(report) }, /* @__PURE__ */ MatrUI.createElement(Monitor, { size: 16 }), "释放显存") : /* @__PURE__ */ MatrUI.createElement("button", { className: "queue", title: "推理设置", onClick: () => open("settings") }, /* @__PURE__ */ MatrUI.createElement(Settings2, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("span", null, environment.busy ? "配置中…" : rt && !rt.found ? "安装推理环境" : "推理设置")), /* @__PURE__ */ MatrUI.createElement("button", { className: "queue queue-counter", title: "任务记录", onClick: () => open("history") }, /* @__PURE__ */ MatrUI.createElement(ListVideo, { size: 17 }), /* @__PURE__ */ MatrUI.createElement("span", null, "任务队列"), /* @__PURE__ */ MatrUI.createElement("b", null, task ? 1 : 0)), /* @__PURE__ */ MatrUI.createElement("div", { className: "run " + (task ? "stop" : "") }, /* @__PURE__ */ MatrUI.createElement("button", { disabled: testing, title: task ? "停止推理并释放显存" : "运行工作流 (Ctrl+Enter)", onClick: run }, task ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Square, { size: 13, fill: "currentColor" }), "停止 ", progress, "%") : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Play, { size: 14, fill: "currentColor" }), testing ? "检测中" : engine === "local" ? "运行" : "云端任务")), /* @__PURE__ */ MatrUI.createElement("button", { title: "运行方式", onClick: (e) => pop(e, [
      { label: "本地算力", icon: Monitor, checked: engine === "local", run: local },
      { label: "Matr Verse 云端算力", icon: Cloud, checked: engine === "cloud", run: () => open("cloud") }
    ]) }, /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 15 }))))), /* @__PURE__ */ MatrUI.createElement(
      Canvas,
      {
        flow,
        showSide,
        toggle: () => sidebar(!showSide),
        find: findNodes,
        remember,
        onNodesChange: (changes) => change((f) => ({ ...f, nodes: applyNodeChanges(changes, f.nodes) })),
        onEdgesChange: (changes) => change((f) => ({ ...f, edges: applyEdgeChanges(changes, f.edges) })),
        onConnect: (c) => {
          remember();
          change((f) => ({ ...f, edges: [...f.edges.filter((e) => e.target !== c.target || e.targetHandle !== c.targetHandle), connect(c.source, c.target, c.sourceHandle.slice(4))] }));
        },
        removeEdge: (id2) => {
          remember();
          change((f) => ({ ...f, edges: f.edges.filter((e) => e.id !== id2) }));
        },
        addAt: add,
        arrange,
        dots: prefs.dots,
        map: prefs.map,
        toggleMap: () => toggle("map"),
        cloud: engine === "cloud" ? drafts[mode]?.template ?? "选择模板" : void 0,
        openCloud: () => open("cloud")
      }
    )))), menu && /* @__PURE__ */ MatrUI.createElement(PopMenu, { data: menu, close: () => popup(void 0) }), toastMsg && /* @__PURE__ */ MatrUI.createElement("div", { role: "status", className: "toast", onClick: () => say("") }, toastMsg), dialog === "library" && /* @__PURE__ */ MatrUI.createElement(
      Library,
      {
        request,
        current: chosen ? request.index == null ? chosen.data.model : chosen.data.layers?.[request.index].model : void 0,
        setModels: rememberModels,
        close,
        apply,
        used
      }
    ), dialog === "cloud" && /* @__PURE__ */ MatrUI.createElement(
      CloudDialog,
      {
        mode,
        value: drafts[mode],
        prompt: flow.nodes.find((n) => n.data.kind === "positive")?.data.prompt ?? "",
        onSave: applyCloud,
        onResult: cloudResult,
        onLocal: local,
        onClose: close
      }
    ), (dialog === "gallery" || dialog === "history") && /* @__PURE__ */ MatrUI.createElement(Results, { view: dialog, jobs, close, restore: (j) => {
      load(j.mode, j.flow);
      if (j.cloud) {
        applyCloud(j.cloud);
        open("cloud");
      } else {
        if (j.inference) {
          const cfg = j.inference;
          setOptions((p) => j.mode === "image" ? { ...p, imageVae: cfg.imageVae, imageFamily: cfg.imageFamily || "auto", imageLayout: cfg.imageLayout || "auto", clipL: cfg.clipL || "", clipG: cfg.clipG || "" } : { ...p, videoFamily: cfg.videoFamily, h3Vae: cfg.h3Vae, h3Encoder: cfg.h3Encoder, wanVae: cfg.wanVae, wanEncoder: cfg.wanEncoder });
        }
        local();
      }
      toast("已恢复任务中的工作流");
    } }), dialog === "rename" && /* @__PURE__ */ MatrUI.createElement(Modal, { title: target ? "重命名节点" : "重命名工作流", width: 420, close }, /* @__PURE__ */ MatrUI.createElement("form", { onSubmit: (e) => {
      e.preventDefault();
      if (!input.trim()) return;
      if (target) update(target, { title: input.trim() });
      else {
        remember();
        change((f) => ({ ...f, name: input.trim() }));
      }
      close();
    } }, /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-body" }, /* @__PURE__ */ MatrUI.createElement("input", { autoFocus: true, className: "full-input", maxLength: 40, "aria-label": "名称", value: input, onFocus: (e) => e.target.select(), onChange: (e) => edit(e.target.value) })), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ MatrUI.createElement("button", { type: "button", className: "btn", onClick: close }, "取消"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", disabled: !input.trim() }, "确定")))), dialog === "prompt" && assist && /* @__PURE__ */ MatrUI.createElement(Modal, { title: spec(assist.data.kind).name, icon: Sparkles, close }, /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-body" }, /* @__PURE__ */ MatrUI.createElement("textarea", { className: "big-prompt", value: input, onChange: (e) => edit(e.target.value), placeholder: "输入文本", spellCheck: false, autoFocus: true }), ["positive", "negative"].includes(assist.data.kind) && /* @__PURE__ */ MatrUI.createElement("div", { className: "chips" }, (assist.data.kind === "negative" ? ["low quality", "blurry", "noise", "watermark", "bad anatomy", "overexposed"] : ["anime style", "cinematic lighting", "film grain", "soft sunlight", "wide angle", "4K", "depth of field"]).map((v) => /* @__PURE__ */ MatrUI.createElement("button", { key: v, className: input.includes(v) ? "chosen" : "", onClick: () => edit(input.split(",").map((s) => s.trim()).includes(v) ? input.split(",").map((s) => s.trim()).filter((s) => s !== v).join(", ") : input + (input ? ", " : "") + v) }, v)))), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ MatrUI.createElement("span", { className: "hint" }, input.length, " 字符"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", onClick: close }, "取消"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", onClick: () => {
      update(target, { prompt: input });
      close();
    } }, "应用"))), dialog === "media" && /* @__PURE__ */ MatrUI.createElement(Modal, { title: viewing?.file ?? (display === "image" ? "夏日海风 · 示例图" : "晴空海岸 · 示例视频"), width: display === "image" ? 680 : 1008, close }, /* @__PURE__ */ MatrUI.createElement("div", { className: "viewer" }, display === "image" ? /* @__PURE__ */ MatrUI.createElement("img", { src: viewing?.url ?? media.image, alt: viewing?.file ?? "夏日海风" }) : /* @__PURE__ */ MatrUI.createElement("video", { controls: true, muted: true, loop: true, autoPlay: true, src: viewing?.url ?? media.video })), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ MatrUI.createElement("span", { className: "hint" }, viewing ? formatSize(viewing.bytes) : display === "image" ? "PNG · 1122 × 1402" : "WebM · 960 × 540 · 24 fps · 4 秒"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", onClick: () => star(viewing?.file ?? display) }, /* @__PURE__ */ MatrUI.createElement(Heart, { size: 16, fill: starred[viewing?.file ?? display] ? "#ef6076" : "none" }), starred[viewing?.file ?? display] ? "已收藏" : "收藏"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", onClick: () => viewing ? native("exportProduct", viewing.file).then((ok) => {
      if (ok) toast("作品已另存");
    }).catch(report) : downloadMedia(display) }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 16 }), "另存为"))), dialog === "trust" && /* @__PURE__ */ MatrUI.createElement(Modal, { title: "确认本地推理环境", icon: Monitor, width: 590, close }, /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-body" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "note" }, "将启动以下目录中的 Python 与 ComfyUI 代码。请只运行你信任的安装。更换路径后将再次确认。"), /* @__PURE__ */ MatrUI.createElement("div", { className: "runtime-path" }, /* @__PURE__ */ MatrUI.createElement("b", null, "ComfyUI"), rt?.root, /* @__PURE__ */ MatrUI.createElement("b", null, "Python"), rt?.python)), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: () => open("settings") }, "更换环境"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", onClick: close }, "取消"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", onClick: () => {
      void write("trustedRuntime", [rt?.root, rt?.python]);
      close();
      void launch(true);
    } }, "确认并运行"))), (dialog === "settings" || dialog === "components") && /* @__PURE__ */ MatrUI.createElement(
      Settings,
      {
        mode,
        base: selectedBase,
        downloads,
        environment,
        initialTab: dialog === "components" ? "models" : "local",
        rt,
        gpu,
        options,
        setOptions,
        prefs,
        toggle,
        close,
        cloud: () => open("cloud"),
        busy: !!task || testing,
        loaded,
        detect,
        scan: () => scan(),
        probe,
        release,
        models,
        h3
      }
    ), dialog === "help" && /* @__PURE__ */ MatrUI.createElement(Modal, { title: "帮助与快捷键", icon: CircleHelp, width: 468, close }, /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-body shortcuts" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "note" }, "在节点库中点击或拖入节点，连接相同颜色的端口。双击标题可收起节点，右键打开节点菜单。"), [["搜索节点", "/"], ["移动画布", "空格 + 拖动"], ["缩放画布", "滚轮"], ["适应画布", "F"], ["打开 / 保存", "Ctrl + O / S"], ["撤销 / 重做", "Ctrl + Z / Y"], ["删除选中项", "Delete"], ["运行工作流", "Ctrl + Enter"]].map(([a, b]) => /* @__PURE__ */ MatrUI.createElement("p", { key: a }, a, /* @__PURE__ */ MatrUI.createElement("kbd", { className: "push" }, b))))));
  }
  createRoot(document.getElementById("root")).render(/* @__PURE__ */ MatrUI.createElement(ReactFlowProvider, null, /* @__PURE__ */ MatrUI.createElement(StudioApp, null)));
})();
