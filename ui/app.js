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
  var kinds = { checkpoint: "底模", lora: "LoRA", vae: "VAE", controlnet: "ControlNet" };
  var demoModels = [
    ["anime", "Animagine XL 3.1", "checkpoint", "SDXL", 6.46],
    ["dream", "RealVisXL V5.0", "checkpoint", "SDXL", 6.46],
    ["wan", "Wan 2.1 T2V 1.3B", "checkpoint", "Wan 2.1", 2.65],
    ["flux", "FLUX.1 Dev", "checkpoint", "FLUX.1", 22.17],
    ["film", "Anime Film Style", "lora", "SDXL", 0.214],
    ["sky", "Summer Light", "lora", "SDXL", 0.148],
    ["cinema", "Cinematic Motion", "lora", "Wan 2.1", 0.288],
    ["xl", "SDXL VAE", "vae", "SDXL", 0.31]
  ].map(([id2, name, kind, family, size]) => ({
    id: id2,
    name,
    kind,
    family,
    size: Math.round(size * 1024 ** 3),
    filename: name.replaceAll(" ", "_") + ".safetensors",
    relativePath: "",
    example: true
  }));
  var art = { anime: 0, dream: 1, wan: 2, flux: 3, film: 2, sky: 0, cinema: 3, xl: 1 };
  var uid = () => Math.random().toString(36).slice(2, 11);
  function newNode(kind, position, mode, id2 = uid()) {
    const video = mode === "video";
    const layer = { model: video ? "cinema" : "film", enabled: true, weight: video ? 0.65 : 0.8 };
    const defaults = {
      model: { model: video ? "wan" : "anime", layers: [layer] },
      vae: { model: "xl" },
      lora: { layers: [layer] },
      size: { w: 1024, h: 1280, batch: 1 },
      videoSize: { w: 960, h: 540, seconds: 4, fps: 24 },
      sampler: { steps: 28, cfg: 7, algorithm: "DPM++ 2M", scheduler: "Karras", seed: 428619375, denoise: 1 },
      videoSampler: { steps: 30, cfg: 5, algorithm: "Euler", scheduler: "Simple", seed: 93625184, denoise: 1 },
      positive: { prompt: video ? "A quiet summer bay, sunlight sparkling on turquoise waves, a distant sailboat, seagulls flying over the coast, cinematic anime, gentle breeze, wide shot" : "masterpiece, best quality, 1girl, short black hair, red jacket, looking back, seaside, blue sky, white clouds, summer breeze, anime style, cinematic lighting, highly detailed" },
      negative: { prompt: video ? "flicker, jitter, motion blur, distorted shapes, low quality, watermark" : "low quality, blurry, bad anatomy, extra fingers, deformed, worst quality, text, watermark" },
      upscale: { amount: 2 },
      frame: { amount: 0.75 },
      capture: { amount: 1 }
    };
    return { id: id2, type: "studio", position, dragHandle: ".node-title", data: { kind, ...defaults[kind] } };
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
      function keys(e) {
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
      window.addEventListener("keydown", keys);
      return () => {
        window.removeEventListener("keydown", keys);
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

  // src/web/Nodes.tsx
  function Wire(props) {
    const { sourceX: x, sourceY: y, targetX: u, targetY: v, id: id2, sourceHandleId, selected } = props;
    const signal = sourceHandleId?.slice(4);
    let [path] = getBezierPath({ ...props, curvature: 0.4 });
    if (signal === "model" && u - x > 360 && y > v + 60) {
      const r = Math.min(46, (y - v) / 3);
      path = `M${x},${y} H${u - 55 - r} Q${u - 55},${y} ${u - 55},${y - r} V${v + r} Q${u - 55},${v} ${u},${v}`;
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
    const { models, pick, update } = useStudio();
    const model = models.find((m) => m.id === data.model);
    const layers = data.layers ?? [];
    const [page, choose] = useState(0);
    const currentPage = Math.min(page, Math.max(0, layers.length - 1));
    useEffect(() => choose(0), [layers.length]);
    function change(index, change2) {
      update(id2, { layers: layers.map((l, i) => i === index ? { ...l, ...change2 } : l) }, "layers");
    }
    return /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, data.kind === "lora" && /* @__PURE__ */ MatrUI.createElement(Sockets, { inputs: ["model", "clip"], outputs: ["model", "clip"] }), /* @__PURE__ */ MatrUI.createElement("div", { className: "model-body nodrag" }, data.kind !== "lora" && /* @__PURE__ */ MatrUI.createElement("button", { className: "choose-model", onClick: () => pick({ node: id2, kind: data.kind === "vae" ? "vae" : "checkpoint" }) }, /* @__PURE__ */ MatrUI.createElement(Cover, { model }), /* @__PURE__ */ MatrUI.createElement("div", null, /* @__PURE__ */ MatrUI.createElement("strong", { title: model?.filename }, model?.name ?? "选择本地模型"), /* @__PURE__ */ MatrUI.createElement("small", null, model ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("span", null, model.family), formatSize(model.size)) : "打开模型库")), /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 16 })), data.kind !== "vae" && /* @__PURE__ */ MatrUI.createElement("div", { className: "lora-stack" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "stack-top" }, /* @__PURE__ */ MatrUI.createElement(Layers, { size: 15 }), " LoRA", layers.length > 1 && /* @__PURE__ */ MatrUI.createElement("div", { className: "pages" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "上一个 LoRA", onClick: () => choose((currentPage + layers.length - 1) % layers.length) }, /* @__PURE__ */ MatrUI.createElement(ChevronLeft, { size: 14 })), /* @__PURE__ */ MatrUI.createElement("span", null, currentPage + 1, " / ", layers.length), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "下一个 LoRA", onClick: () => choose((currentPage + 1) % layers.length) }, /* @__PURE__ */ MatrUI.createElement(ChevronRight, { size: 14 }))), /* @__PURE__ */ MatrUI.createElement("button", { title: "添加 LoRA", className: "icon push", onClick: () => pick({ kind: "lora", node: id2, add: true }) }, /* @__PURE__ */ MatrUI.createElement(Plus, { size: 16 }))), /* @__PURE__ */ MatrUI.createElement("div", { className: "layer-list nowheel" }, layers.map((layer, index) => {
      if (index !== currentPage) return null;
      const current = models.find((m) => m.id === layer.model);
      return /* @__PURE__ */ MatrUI.createElement("div", { className: "layer " + (layer.enabled ? "" : "inactive"), key: index }, /* @__PURE__ */ MatrUI.createElement("div", { className: "flex" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "field layer-name", title: current?.filename ?? "选择 LoRA", onClick: () => pick({ kind: "lora", node: id2, index }) }, /* @__PURE__ */ MatrUI.createElement("span", null, current?.name ?? "选择 LoRA"), /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 14 })), /* @__PURE__ */ MatrUI.createElement(Switch, { value: layer.enabled, label: "启用 LoRA " + (index + 1), set: (enabled) => change(index, { enabled }) }), layers.length > 1 && /* @__PURE__ */ MatrUI.createElement("button", { className: "icon remove-layer", title: "移除 LoRA", onClick: () => update(id2, { layers: layers.filter((_, i) => i !== index) }) }, /* @__PURE__ */ MatrUI.createElement(X, { size: 14 }))), /* @__PURE__ */ MatrUI.createElement(Range, { label: "强度", value: layer.weight, max: 1.5, set: (weight) => change(index, { weight }) }));
    })), !layers.length && /* @__PURE__ */ MatrUI.createElement("button", { className: "empty-add", onClick: () => pick({ kind: "lora", node: id2, add: true }) }, /* @__PURE__ */ MatrUI.createElement(Plus, { size: 15 }), "添加 LoRA"))), data.kind !== "lora" && /* @__PURE__ */ MatrUI.createElement("div", { className: "model-ports" }, /* @__PURE__ */ MatrUI.createElement(Sockets, { outputs: data.kind === "vae" ? ["vae"] : ["clip", "model"] })));
  }
  function Prompts({ id: id2, data }) {
    const { editPrompt, update, toast } = useStudio();
    const def = spec(data.kind);
    const isPrompt = data.kind === "positive" || data.kind === "negative";
    const prompt = data.prompt ?? "";
    return /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, data.kind !== "note" && /* @__PURE__ */ MatrUI.createElement(Sockets, { inputs: def.inputs, outputs: def.outputs, simple: isPrompt }), /* @__PURE__ */ MatrUI.createElement("div", { className: "prompt nodrag" }, /* @__PURE__ */ MatrUI.createElement(
      "textarea",
      {
        "aria-label": def.name,
        value: prompt,
        spellCheck: false,
        placeholder: data.kind === "note" ? "记录创作想法…" : "输入文本…",
        className: "nowheel",
        onChange: (e) => update(id2, { prompt: e.target.value }, "text")
      }
    ), /* @__PURE__ */ MatrUI.createElement("div", { className: "prompt-tools" }, isPrompt ? /* @__PURE__ */ MatrUI.createElement("button", { onClick: () => editPrompt(id2) }, /* @__PURE__ */ MatrUI.createElement(Sparkles, { size: 14 }), "提示词助手") : /* @__PURE__ */ MatrUI.createElement("button", { onClick: async () => {
      try {
        await navigator.clipboard.writeText(prompt);
        toast("文本已复制");
      } catch {
        toast("请选中文本后按 Ctrl+C");
      }
    } }, /* @__PURE__ */ MatrUI.createElement(Copy, { size: 13 }), "复制文本"), /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }, prompt.length, " 字符"), /* @__PURE__ */ MatrUI.createElement("button", { title: "展开编辑", className: "icon", onClick: () => editPrompt(id2) }, /* @__PURE__ */ MatrUI.createElement(Maximize2, { size: 14 })))));
  }
  function Size({ id: id2, data }) {
    const { update } = useStudio();
    const video = data.kind === "videoSize";
    return /* @__PURE__ */ MatrUI.createElement("div", { className: "size-body" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "dimensions nodrag" }, /* @__PURE__ */ MatrUI.createElement("label", null, "宽度", /* @__PURE__ */ MatrUI.createElement("div", { className: "field" }, /* @__PURE__ */ MatrUI.createElement(Numeric, { value: data.w, min: 64, max: 8192, step: 8, label: "宽度", set: (w) => update(id2, { w }) }))), /* @__PURE__ */ MatrUI.createElement("button", { title: "交换宽高", className: "icon", onClick: () => update(id2, { w: data.h, h: data.w }) }, /* @__PURE__ */ MatrUI.createElement(ArrowLeftRight, { size: 16 })), /* @__PURE__ */ MatrUI.createElement("label", null, "高度", /* @__PURE__ */ MatrUI.createElement("div", { className: "field" }, /* @__PURE__ */ MatrUI.createElement(Numeric, { value: data.h, min: 64, max: 8192, step: 8, label: "高度", set: (h) => update(id2, { h }) })))), !video ? /* @__PURE__ */ MatrUI.createElement("div", { className: "batch nodrag" }, "批次大小", /* @__PURE__ */ MatrUI.createElement("div", { className: "field" }, /* @__PURE__ */ MatrUI.createElement("button", { title: "减少数量", onClick: () => update(id2, { batch: Math.max(1, data.batch - 1) }) }, /* @__PURE__ */ MatrUI.createElement(Minus, { size: 13 })), /* @__PURE__ */ MatrUI.createElement(Numeric, { value: data.batch, min: 1, max: 64, label: "批次大小", set: (batch) => update(id2, { batch }) }), /* @__PURE__ */ MatrUI.createElement("button", { title: "增加数量", onClick: () => update(id2, { batch: Math.min(64, data.batch + 1) }) }, /* @__PURE__ */ MatrUI.createElement(Plus, { size: 13 })))) : /* @__PURE__ */ MatrUI.createElement("div", { className: "dimensions nodrag" }, /* @__PURE__ */ MatrUI.createElement("label", null, "时长 (s)", /* @__PURE__ */ MatrUI.createElement("div", { className: "field" }, /* @__PURE__ */ MatrUI.createElement(Numeric, { min: 1, value: data.seconds, max: 120, label: "时长", set: (seconds) => update(id2, { seconds }) }))), /* @__PURE__ */ MatrUI.createElement("span", null), /* @__PURE__ */ MatrUI.createElement("label", null, "帧率 (fps)", /* @__PURE__ */ MatrUI.createElement(Dropdown, { value: String(data.fps), options: ["12", "16", "24", "25", "30", "48", "60"], label: "帧率", set: (fps) => update(id2, { fps: +fps }) }))), /* @__PURE__ */ MatrUI.createElement(Port, { signal: "latent", out: true }));
  }
  function Sampler({ id: id2, data }) {
    const { update } = useStudio();
    const def = spec(data.kind);
    return /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Sockets, { inputs: def.inputs, outputs: def.outputs }), /* @__PURE__ */ MatrUI.createElement("div", { className: "params nodrag" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "seed" }, /* @__PURE__ */ MatrUI.createElement("label", null, "随机种子"), /* @__PURE__ */ MatrUI.createElement("div", { className: "field" }, /* @__PURE__ */ MatrUI.createElement(Numeric, { label: "随机种子", value: data.seed, set: (seed) => update(id2, { seed }), max: 4294967295 }), /* @__PURE__ */ MatrUI.createElement("button", { title: "随机种子", className: "icon", onClick: () => update(id2, { seed: Math.floor(Math.random() * 4294967296) }) }, /* @__PURE__ */ MatrUI.createElement(Dices, { size: 16 })))), /* @__PURE__ */ MatrUI.createElement(Range, { label: "步数", value: data.steps, min: 1, max: 60, step: 1, digits: 0, set: (steps) => update(id2, { steps }, "steps") }), /* @__PURE__ */ MatrUI.createElement(Range, { label: "CFG", value: data.cfg, max: 20, step: 0.1, digits: 1, set: (cfg) => update(id2, { cfg }, "cfg") }), /* @__PURE__ */ MatrUI.createElement("div", { className: "seed" }, /* @__PURE__ */ MatrUI.createElement("label", null, "采样器"), /* @__PURE__ */ MatrUI.createElement(Dropdown, { label: "采样器", value: data.algorithm, options: ["DPM++ 2M", "DPM++ SDE", "Euler", "Euler a", "UniPC", "DDIM"], set: (algorithm) => update(id2, { algorithm }) })), /* @__PURE__ */ MatrUI.createElement("div", { className: "seed" }, /* @__PURE__ */ MatrUI.createElement("label", null, "调度器"), /* @__PURE__ */ MatrUI.createElement(Dropdown, { label: "调度器", value: data.scheduler, options: ["Karras", "Simple", "Normal", "Exponential", "SGM Uniform"], set: (scheduler) => update(id2, { scheduler }) })), /* @__PURE__ */ MatrUI.createElement(Range, { label: "降噪", value: data.denoise, set: (denoise) => update(id2, { denoise }, "denoise") })));
  }
  function Clip() {
    const ref = useRef(null);
    const [playing, setPlaying] = useState(false);
    const [time2, seek] = useState(0);
    return /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("button", { className: "clip " + (playing ? "playing" : ""), title: playing ? "暂停" : "播放视频", onClick: () => {
      const v = ref.current;
      if (v.paused) void v.play();
      else v.pause();
    } }, /* @__PURE__ */ MatrUI.createElement("video", { ref, onTimeUpdate: (e) => seek(e.currentTarget.currentTime), src: media.video, muted: true, loop: true, playsInline: true, preload: "auto", onPlay: () => setPlaying(true), onPause: () => setPlaying(false) }), /* @__PURE__ */ MatrUI.createElement("i", null, playing ? /* @__PURE__ */ MatrUI.createElement(Pause, { size: 21 }) : /* @__PURE__ */ MatrUI.createElement(Play, { fill: "currentColor", size: 21 })), /* @__PURE__ */ MatrUI.createElement("time", null, "0:04")), /* @__PURE__ */ MatrUI.createElement("div", { className: "timeline" }, /* @__PURE__ */ MatrUI.createElement("button", { title: playing ? "暂停播放" : "开始播放", onClick: () => {
      if (ref.current?.paused) void ref.current.play();
      else ref.current?.pause();
    } }, playing ? /* @__PURE__ */ MatrUI.createElement(Pause, { size: 16 }) : /* @__PURE__ */ MatrUI.createElement(Play, { fill: "currentColor", size: 15 })), /* @__PURE__ */ MatrUI.createElement("span", null, "0:0", Math.min(4, Math.floor(time2))), /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        type: "range",
        min: 0,
        max: 4,
        step: 0.01,
        value: time2,
        style: { "--pct": time2 * 25 + "%" },
        "aria-label": "播放进度",
        onChange: (e) => {
          if (ref.current) ref.current.currentTime = +e.currentTarget.value;
          seek(+e.currentTarget.value);
        }
      }
    ), /* @__PURE__ */ MatrUI.createElement("span", null, "0:04")));
  }
  function Preview({ mode }) {
    const { starred, star, enlarge, progress } = useStudio();
    const video = mode === "video";
    return /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("div", { className: "preview-in" }, /* @__PURE__ */ MatrUI.createElement(Port, { signal: mode }), /* @__PURE__ */ MatrUI.createElement("span", null, "示例")), /* @__PURE__ */ MatrUI.createElement("div", { className: "preview-body nodrag" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "preview-media" }, video ? /* @__PURE__ */ MatrUI.createElement(Clip, null) : /* @__PURE__ */ MatrUI.createElement("button", { title: "查看大图", onClick: () => enlarge(mode) }, /* @__PURE__ */ MatrUI.createElement("img", { src: media.image, draggable: false, alt: "夏日海风示例图" })), progress > 0 && /* @__PURE__ */ MatrUI.createElement("div", { className: "progress" }, /* @__PURE__ */ MatrUI.createElement("div", null, /* @__PURE__ */ MatrUI.createElement("strong", null, "模拟生成中 · ", progress, "%"), /* @__PURE__ */ MatrUI.createElement("div", null, /* @__PURE__ */ MatrUI.createElement("i", { style: { width: progress + "%" } }))))), /* @__PURE__ */ MatrUI.createElement("div", { className: "preview-actions" }, /* @__PURE__ */ MatrUI.createElement("span", null, video ? "960 × 540  ·  24 fps" : "1122 × 1402"), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon push " + (starred[mode] ? "liked" : ""), title: starred[mode] ? "取消收藏" : "收藏到作品库", onClick: () => star(mode) }, /* @__PURE__ */ MatrUI.createElement(Heart, { size: 17, fill: starred[mode] ? "currentColor" : "none" })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "下载示例", onClick: () => downloadMedia(mode) }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "放大预览", onClick: () => enlarge(mode) }, /* @__PURE__ */ MatrUI.createElement(Expand, { size: 16 })))));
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
    const { add, pick, mode } = useStudio();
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
        return /* @__PURE__ */ MatrUI.createElement(
          "button",
          {
            draggable: true,
            key: k,
            className: "node-item",
            title: "点击或拖拽添加" + name2,
            onClick: () => add(k),
            onDragStart: (e) => {
              e.dataTransfer.effectAllowed = "copy";
              e.dataTransfer.setData("application/matr", k);
            }
          },
          /* @__PURE__ */ MatrUI.createElement(Icon, { size: 16 }),
          name2,
          /* @__PURE__ */ MatrUI.createElement(GripVertical, { className: "push", size: 14 })
        );
      }));
    }), /* @__PURE__ */ MatrUI.createElement("div", { className: "no-nodes" }, "未找到匹配节点")), /* @__PURE__ */ MatrUI.createElement("footer", null, /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: () => pick({ kind: "all" }) }, /* @__PURE__ */ MatrUI.createElement(FolderInput, { size: 16 }), "导入本地模型")));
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
  function Canvas({ flow, showSide, toggle, find, remember, onNodesChange, onEdgesChange, onConnect, removeEdge, addAt, arrange, dots, map, toggleMap, cloud, openCloud }) {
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
          if (groups.some(([, keys]) => keys.includes(k))) addAt(k, api.screenToFlowPosition({ x: e.clientX - zoom * spec(k).width / 2, y: e.clientY - zoom * 20 }));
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
    ), !showSide && /* @__PURE__ */ MatrUI.createElement("button", { title: "展开节点库", className: "icon show-side float", onClick: toggle }, /* @__PURE__ */ MatrUI.createElement(PanelLeftOpen, { size: 18 })), cloud && /* @__PURE__ */ MatrUI.createElement("button", { className: "cloud-strip float", onClick: openCloud }, "云端演示 · ", cloud, "　仅使用云模板参数 ", /* @__PURE__ */ MatrUI.createElement(ChevronRight, { size: 15 })), !flow.nodes.length && /* @__PURE__ */ MatrUI.createElement("div", { className: "blank" }, /* @__PURE__ */ MatrUI.createElement(FilePlus2, { size: 34 }), /* @__PURE__ */ MatrUI.createElement("strong", null, "空白工作流"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: find }, "从节点库添加")), /* @__PURE__ */ MatrUI.createElement("div", { className: "zoom-tools float" }, /* @__PURE__ */ MatrUI.createElement("button", { title: "缩小", onClick: () => void api.zoomOut({ duration: 180 }) }, /* @__PURE__ */ MatrUI.createElement(Minus, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "percent", title: "还原到 100%", onClick: () => void api.zoomTo(1, { duration: 180 }) }, Math.round(zoom * 100), "%"), /* @__PURE__ */ MatrUI.createElement("button", { title: "放大", onClick: () => void api.zoomIn({ duration: 180 }) }, /* @__PURE__ */ MatrUI.createElement(Plus, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("i", null), /* @__PURE__ */ MatrUI.createElement("button", { title: "适应画布 (F)", onClick: () => fit() }, /* @__PURE__ */ MatrUI.createElement(Scan, { size: 17 }))), /* @__PURE__ */ MatrUI.createElement("div", { className: "toolbox float" }, /* @__PURE__ */ MatrUI.createElement("button", { title: "选择", className: !hand ? "current" : "", onClick: () => setHand(false) }, /* @__PURE__ */ MatrUI.createElement(MousePointer2, { size: 18, fill: !hand ? "currentColor" : "none" })), /* @__PURE__ */ MatrUI.createElement("button", { title: "平移 (空格拖动)", className: hand ? "current" : "", onClick: () => setHand(true) }, /* @__PURE__ */ MatrUI.createElement(Hand, { size: 18 })), /* @__PURE__ */ MatrUI.createElement("i", null), /* @__PURE__ */ MatrUI.createElement("button", { title: "添加节点", onClick: (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      context({ ...e, preventDefault: () => {
      }, clientX: r.x, clientY: r.y - 298 });
    } }, /* @__PURE__ */ MatrUI.createElement(Plus, { size: 19 })), /* @__PURE__ */ MatrUI.createElement("button", { title: "添加便签", onClick: () => add("note") }, /* @__PURE__ */ MatrUI.createElement(StickyNote, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { title: "自动排列", onClick: arrange }, /* @__PURE__ */ MatrUI.createElement(LayoutGrid, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("i", null), /* @__PURE__ */ MatrUI.createElement("button", { title: locked ? "解锁位置" : "锁定位置", className: locked ? "current" : "", onClick: () => lock(!locked) }, locked ? /* @__PURE__ */ MatrUI.createElement(LockKeyhole, { size: 17 }) : /* @__PURE__ */ MatrUI.createElement(UnlockKeyhole, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { title: "小地图", className: map ? "toggled" : "", onClick: toggleMap }, /* @__PURE__ */ MatrUI.createElement(Map2, { size: 18 }))));
  }

  // src/web/Library.tsx
  function Library({ request, close, apply, setModels, current, used }) {
    const { models, toast } = useStudio();
    const [kind, choose] = useState(request.kind);
    const [query, search] = useState("");
    const [onlyLocal, filter] = useState(false);
    const [report2, result] = useState("");
    const [remove, confirm] = useState();
    const [busy, setBusy] = useState(false);
    const filtered = models.filter((m) => (!onlyLocal || !m.example) && (kind === "all" || kind === m.kind) && [m.name, m.family, m.filename].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
    const local = models.filter((m) => !m.example);
    const importing = kind !== "all" ? kind : void 0;
    async function ingest(fromFolder = false) {
      setBusy(true);
      const batch = await native("pickModels", { folder: fromFolder, kind: fromFolder ? void 0 : importing }).catch((err) => {
        toast(err.message);
        return null;
      }).finally(() => setBusy(false));
      if (!batch) return;
      const known = new Set(local.map((m) => m.id));
      const added = batch.added.filter((m) => !known.has(m.id));
      const skipped = batch.skipped, duplicates = batch.duplicates + batch.added.length - added.length;
      if (added.length) {
        setModels([...added, ...models]);
        filter(true);
        search("");
        if (!request.node && fromFolder) choose("all");
      }
      result(`已索引 ${added.length} 个模型${duplicates ? "，重复 " + duplicates + " 个" : ""}${skipped ? "，跳过 " + skipped + " 个无效文件" : ""}${request.node && added.length && !added.some((m) => m.kind === kind) ? "。当前分类没有匹配项，请在模型库中检查分类。" : ""}`);
    }
    const title = request.node ? "选择" + (request.kind === "lora" ? " LoRA" : request.kind === "vae" ? " VAE" : "底模") : request.kind === "lora" ? "LoRA 库" : "模型库";
    return /* @__PURE__ */ MatrUI.createElement(Modal, { title, width: 814, icon: kind === "lora" ? Layers : Box, close }, /* @__PURE__ */ MatrUI.createElement("div", { className: "model-library" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "lib-bar" }, /* @__PURE__ */ MatrUI.createElement("label", { className: "search" }, /* @__PURE__ */ MatrUI.createElement(Search, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("input", { placeholder: "搜索名称、系列或文件名", value: query, onChange: (e) => search(e.target.value) })), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: busy, onClick: () => ingest(true) }, /* @__PURE__ */ MatrUI.createElement(FolderPlus, { size: 16 }), "扫描文件夹"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", disabled: busy, onClick: () => ingest() }, /* @__PURE__ */ MatrUI.createElement(Upload, { size: 16 }), "导入", importing ? kinds[importing] : "模型")), /* @__PURE__ */ MatrUI.createElement("div", { className: "lib-tabs" }, request.node && /* @__PURE__ */ MatrUI.createElement("span", { className: "hint" }, "共 ", filtered.length, " 个可选模型"), !request.node && ["all", ...Object.keys(kinds)].map((k) => /* @__PURE__ */ MatrUI.createElement("button", { className: kind === k ? "chosen" : "", key: k, onClick: () => choose(k) }, k === "all" ? "全部" : kinds[k])), /* @__PURE__ */ MatrUI.createElement("label", { className: "push" }, /* @__PURE__ */ MatrUI.createElement("input", { type: "checkbox", checked: onlyLocal, onChange: (e) => filter(e.target.checked) }), "仅本地文件")), report2 && /* @__PURE__ */ MatrUI.createElement("div", { className: "info-line" }, report2, /* @__PURE__ */ MatrUI.createElement("button", { className: "icon push", title: "关闭提示", onClick: () => result("") }, /* @__PURE__ */ MatrUI.createElement(X, { size: 15 }))), /* @__PURE__ */ MatrUI.createElement("div", { className: "library-list" }, !filtered.length && /* @__PURE__ */ MatrUI.createElement("div", { className: "empty" }, /* @__PURE__ */ MatrUI.createElement(HardDrive, { size: 30 }), /* @__PURE__ */ MatrUI.createElement("strong", null, "没有匹配的模型"), "支持导入 .safetensors、.gguf、.ckpt、.pt、.pth 或 .bin 文件"), filtered.map((m) => /* @__PURE__ */ MatrUI.createElement("div", { className: "model-row " + (m.id === current ? "current" : ""), key: m.id }, /* @__PURE__ */ MatrUI.createElement(Cover, { model: m }), /* @__PURE__ */ MatrUI.createElement("div", { className: "model-id" }, /* @__PURE__ */ MatrUI.createElement("strong", { title: m.name }, m.name), /* @__PURE__ */ MatrUI.createElement("small", { title: m.relativePath || m.filename }, m.relativePath || m.filename)), /* @__PURE__ */ MatrUI.createElement("span", { className: "tag" }, m.example ? "示例" : "本地"), /* @__PURE__ */ MatrUI.createElement("span", { className: "meta" }, m.family, /* @__PURE__ */ MatrUI.createElement("br", null), formatSize(m.size)), !m.example && !request.node ? /* @__PURE__ */ MatrUI.createElement("select", { title: "模型分类", value: m.kind, onChange: (e) => {
      if (used.includes(m.id)) {
        toast("请先在画布中更换该模型");
        return;
      }
      setModels(models.map((old) => old.id === m.id ? { ...m, kind: e.target.value } : old));
    } }, Object.entries(kinds).map(([k, v]) => /* @__PURE__ */ MatrUI.createElement("option", { key: k, value: k }, v))) : /* @__PURE__ */ MatrUI.createElement("span", { className: "type-name" }, kinds[m.kind]), !m.example && /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "移除索引", onClick: () => {
      if (used.includes(m.id)) return toast("该模型正在工作流中使用，请先更换");
      if (remove !== m.id) {
        confirm(m.id);
        return;
      }
      setModels(models.filter((old) => old.id !== m.id));
      confirm(void 0);
      result("索引已移除，本地源文件已保留");
    } }, remove === m.id ? /* @__PURE__ */ MatrUI.createElement(Check, { size: 16, color: "#d32c45" }) : /* @__PURE__ */ MatrUI.createElement(Trash2, { size: 15 })), m.kind !== "controlnet" && /* @__PURE__ */ MatrUI.createElement("button", { className: "btn apply", onClick: () => apply(m) }, m.id === current ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Check, { size: 14 }), "当前") : request.node ? "选择" : m.kind === "lora" ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Plus, { size: 14 }), "叠加") : "使用")))), /* @__PURE__ */ MatrUI.createElement("div", { className: "local-hint" }, /* @__PURE__ */ MatrUI.createElement(HardDrive, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("span", null, "已索引 ", local.length, " 个本地模型 · 设计预览只记录文件信息，不读取权重或上传文件。"))));
  }

  // src/web/Cloud.tsx
  var templates = {
    image: {
      name: "poster.ad",
      title: "AI 广告海报",
      icon: Image,
      sizes: ["1080x1920", "1080x1080", "1200x628"]
    },
    video: {
      name: "promo.video",
      title: "AI 宣传视频",
      icon: Clapperboard,
      sizes: ["1920x1080", "1080x1920"]
    }
  };
  function CloudDialog({ mode, prompt, value, onSave, onRun, onLocal, onClose }) {
    const { name, title, sizes, icon: Icon } = templates[mode];
    const video = mode === "video";
    const [draft, setDraft] = useState(() => value?.mode === mode ? value : {
      mode,
      template: name,
      brief: prompt,
      style: "",
      size: sizes[0],
      n: 1,
      duration: 30,
      animate: false,
      review: "step"
    });
    const [expanded, expand] = useState(false);
    const patch = (change) => setDraft((prev) => ({ ...prev, ...change }));
    const durationOK = !video || Number.isInteger(draft.duration) && draft.duration >= 10 && draft.duration <= 120;
    const [preview, showPreview] = useState("");
    useEffect(() => {
      let current = true;
      native("previewVerse", draft).then((response) => {
        if (current) showPreview(response.method + " " + response.path + "\n" + JSON.stringify(response.body, null, 2));
      }).catch((err) => {
        if (current) showPreview(err.message);
      });
      return () => {
        current = false;
      };
    }, [draft]);
    return /* @__PURE__ */ MatrUI.createElement(Modal, { title: "Matr Verse 云端算力", icon: Cloud, width: 604, close: onClose }, /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-body verse-body" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-template" }, /* @__PURE__ */ MatrUI.createElement(Icon, { size: 20 }), /* @__PURE__ */ MatrUI.createElement("strong", null, title), /* @__PURE__ */ MatrUI.createElement("code", null, name), /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }, "演示模式 · 未连接")), /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-brief" }, /* @__PURE__ */ MatrUI.createElement("div", null, /* @__PURE__ */ MatrUI.createElement("label", { htmlFor: "verse-brief" }, "创作需求"), /* @__PURE__ */ MatrUI.createElement("button", { onClick: () => patch({ brief: prompt }), disabled: !prompt || draft.brief === prompt }, /* @__PURE__ */ MatrUI.createElement(RotateCcw, { size: 13 }), " 同步正向提示词")), /* @__PURE__ */ MatrUI.createElement(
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
    )) : /* @__PURE__ */ MatrUI.createElement("label", null, "候选底图", /* @__PURE__ */ MatrUI.createElement("select", { value: draft.n, onChange: (e) => patch({ n: Number(e.target.value) }) }, [1, 2, 3, 4].map((n) => /* @__PURE__ */ MatrUI.createElement("option", { key: n, value: n }, n, " 张")))), /* @__PURE__ */ MatrUI.createElement("label", null, "确认方式", /* @__PURE__ */ MatrUI.createElement("select", { value: draft.review, onChange: (e) => patch({ review: e.target.value === "auto" ? "auto" : "step" }) }, /* @__PURE__ */ MatrUI.createElement("option", { value: "step" }, "分步确认"), /* @__PURE__ */ MatrUI.createElement("option", { value: "auto" }, "自动执行")))), video && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-motion" }, /* @__PURE__ */ MatrUI.createElement(Switch, { label: "逐镜动态化", value: draft.animate, set: (animate) => patch({ animate }) }), "逐镜动态化", /* @__PURE__ */ MatrUI.createElement("span", null, draft.animate ? "生成动态镜头会增加云端预算" : "默认使用静帧运镜")), /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-note" }, /* @__PURE__ */ MatrUI.createElement(Info, { size: 15 }), /* @__PURE__ */ MatrUI.createElement("div", null, "云模板不使用本地底模、LoRA 和采样参数。切回本地可继续编辑。", /* @__PURE__ */ MatrUI.createElement("br", null), "演示仅预览示例，不上传内容，不消耗漫点。")), /* @__PURE__ */ MatrUI.createElement("div", null, /* @__PURE__ */ MatrUI.createElement("button", { className: "verse-toggle", "aria-expanded": expanded, onClick: () => expand(!expanded) }, /* @__PURE__ */ MatrUI.createElement(Braces, { size: 15 }), " 查看请求 JSON 与接入说明 ", /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 14 })), expanded && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-details" }, /* @__PURE__ */ MatrUI.createElement("p", null, "正式接入需配置创作者 API 地址与工作区密钥，按服务端模板校验字段，确认预计冻结的漫点后再提交。相同任务重试时复用 Idempotency-Key。"), /* @__PURE__ */ MatrUI.createElement("pre", null, preview)))), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-foot verse-actions" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: onLocal }, /* @__PURE__ */ MatrUI.createElement(Monitor, { size: 15 }), "切回本地"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: !durationOK, onClick: () => onSave(draft) }, "应用到画布"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", disabled: !durationOK || !draft.brief.trim(), onClick: () => onRun(draft) }, /* @__PURE__ */ MatrUI.createElement(Play, { size: 14, fill: "currentColor" }), "模拟运行")));
  }

  // src/web/Results.tsx
  var time = new Intl.DateTimeFormat("zh-CN", { dateStyle: "short", timeStyle: "medium", hour12: false });
  function HistoryList({ jobs, restore }) {
    const { models } = useStudio();
    if (!jobs.length) return /* @__PURE__ */ MatrUI.createElement("div", { className: "result-empty" }, /* @__PURE__ */ MatrUI.createElement(History, { size: 30 }), /* @__PURE__ */ MatrUI.createElement("strong", null, "暂无任务记录"), "模拟运行后，可在这里恢复工作流和参数。");
    return /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("div", { className: "result-bar" }, "共 ", jobs.length, " 条演示记录", /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }, "按运行时间倒序")), [...jobs].sort((a, b) => b.time - a.time).map((job) => {
      const { cloud, flow, status, mode } = job;
      const video = mode === "video";
      const Source = cloud ? Cloud : Monitor;
      const model = flow.nodes.find((node) => node.data.kind === "model")?.data.model;
      const size = flow.nodes.find((node) => node.data.kind === (video ? "videoSize" : "size"))?.data;
      const description = [
        cloud ? "云模板演示" : "本地演示",
        video ? "视频" : "图像",
        cloud?.size.replace("x", " × ") ?? (size?.w && size.h ? `${size.w} × ${size.h}` : ""),
        video && (cloud?.duration ?? size?.seconds) ? (cloud?.duration ?? size?.seconds) + " 秒" : "",
        cloud?.template ?? models.find((item) => item.id === model)?.name
      ].filter(Boolean).join(" · ");
      return /* @__PURE__ */ MatrUI.createElement("div", { key: job.id, className: "result-job" }, /* @__PURE__ */ MatrUI.createElement("span", { className: "result-source" + (cloud ? " result-cloud" : "") }, /* @__PURE__ */ MatrUI.createElement(Source, { size: 18 })), /* @__PURE__ */ MatrUI.createElement("div", { className: "result-info" }, /* @__PURE__ */ MatrUI.createElement("strong", { title: flow.name }, flow.name), /* @__PURE__ */ MatrUI.createElement("span", { title: description }, description)), /* @__PURE__ */ MatrUI.createElement("div", { className: "result-time" }, /* @__PURE__ */ MatrUI.createElement("span", { className: status === "done" ? "result-done" : "" }, status === "done" ? "已完成" : "已取消"), /* @__PURE__ */ MatrUI.createElement("time", null, time.format(job.time))), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: () => restore(job) }, /* @__PURE__ */ MatrUI.createElement(RotateCcw, { size: 14 }), "恢复工作流"));
    }));
  }
  var samples = [
    { mode: "image", title: "夏日海风", format: "PNG", icon: Image },
    { mode: "video", title: "晴空海岸", format: "WebM", icon: Film }
  ];
  function Gallery() {
    const { starred, star, enlarge } = useStudio();
    const [favorites, filter] = useState(false);
    const items = samples.filter(({ mode }) => !favorites || starred[mode]);
    return /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("div", { className: "result-bar" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "result-filter" }, /* @__PURE__ */ MatrUI.createElement("button", { "aria-pressed": !favorites, onClick: () => filter(false) }, "全部"), /* @__PURE__ */ MatrUI.createElement("button", { "aria-pressed": favorites, onClick: () => filter(true) }, "收藏")), /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }, "仅展示内置示例")), !items.length && /* @__PURE__ */ MatrUI.createElement("div", { className: "result-empty" }, /* @__PURE__ */ MatrUI.createElement(Heart, { size: 30 }), /* @__PURE__ */ MatrUI.createElement("strong", null, "暂无收藏"), "在作品下方点击爱心即可收藏。"), /* @__PURE__ */ MatrUI.createElement("div", { className: "result-grid" }, items.map(({ mode, title, format, icon: Icon }) => /* @__PURE__ */ MatrUI.createElement("div", { key: mode, className: "result-card result-" + mode }, /* @__PURE__ */ MatrUI.createElement("button", { className: "result-thumb", title: "查看" + title, onClick: () => enlarge(mode) }, mode === "image" ? /* @__PURE__ */ MatrUI.createElement("img", { src: media.image, alt: title }) : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("video", { src: media.video, muted: true, preload: "auto", playsInline: true, tabIndex: -1 }), /* @__PURE__ */ MatrUI.createElement("span", null, /* @__PURE__ */ MatrUI.createElement(Play, { size: 16, fill: "currentColor" })))), /* @__PURE__ */ MatrUI.createElement("div", { className: "result-tools" }, /* @__PURE__ */ MatrUI.createElement(Icon, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("strong", null, title), /* @__PURE__ */ MatrUI.createElement("small", null, format), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon push", title: starred[mode] ? "取消收藏" : "收藏", "aria-pressed": starred[mode], onClick: () => star(mode) }, /* @__PURE__ */ MatrUI.createElement(Heart, { size: 16, fill: starred[mode] ? "currentColor" : "none" })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "下载示例", onClick: () => downloadMedia(mode) }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 16 })))))));
  }
  function Results({ view, jobs, close, restore }) {
    const gallery = view === "gallery";
    return /* @__PURE__ */ MatrUI.createElement(Modal, { title: gallery ? "作品库" : "任务记录", icon: gallery ? Images : History, width: 814, close }, /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-body" }, gallery ? /* @__PURE__ */ MatrUI.createElement(Gallery, null) : /* @__PURE__ */ MatrUI.createElement(HistoryList, { jobs, restore })));
  }

  // src/web/main.tsx
  function Logo() {
    return /* @__PURE__ */ MatrUI.createElement("div", { className: "logo" }, /* @__PURE__ */ MatrUI.createElement("svg", { viewBox: "0 0 36 32", width: "34", height: "31", fill: "none", "aria-hidden": true }, /* @__PURE__ */ MatrUI.createElement("path", { fill: "#234acf", d: "M2 27V6a3 3 0 0 1 5-2.2l11 10.3L29 3.8A3 3 0 0 1 34 6v21a2 2 0 0 1-2 2h-5V15.5L19.6 23a2.2 2.2 0 0 1-3.2 0L9 15.5V29H4a2 2 0 0 1-2-2" }), /* @__PURE__ */ MatrUI.createElement("path", { fill: "#3774ff", d: "M2 6a3 3 0 0 1 5-2.2l11 10.3L29 3.8a3 3 0 0 1 5 2.2v5.5L19.6 25.2a2.3 2.3 0 0 1-3.2 0L2 11.5z" }), /* @__PURE__ */ MatrUI.createElement("path", { fill: "#739dff", d: "M18 14.1 29 3.8a3 3 0 0 1 5 2.2v5.5l-9.7 9.2z" })), /* @__PURE__ */ MatrUI.createElement("span", null, "Matr Studio"));
  }
  function StudioApp() {
    const api = useReactFlow();
    const [project, setProject] = useState(() => read("project", initialProject()));
    const mode = project.mode, flow = project[mode];
    const [models, replaceModels] = useState(() => [...read("models", []), ...demoModels]);
    const [prefs, setPrefs] = useState(() => read("prefs", { dots: true, map: true, save: true }));
    const [showSide, sidebar] = useState(innerWidth >= 1170);
    const [find, search] = useState(0);
    const [dialog, open] = useState(null);
    const [menu, popup] = useState();
    const [toastMsg, say] = useState("");
    const [request, catalog] = useState({ kind: "all" });
    const [input, edit] = useState("");
    const [target, select] = useState("");
    const [display, show] = useState("image");
    const [starred, stars] = useState(() => read("starred", { image: false, video: false }));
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
    function apply(m) {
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
      } else if (item) update(item.id, { model: m.id });
      else add(m.kind === "vae" ? "vae" : "model", void 0, { model: m.id });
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
    function enlarge(m) {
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
    function launch(cloud) {
      if (task) {
        toast("请等待当前演示完成");
        return;
      }
      if (!cloud && !flow.nodes.length) {
        toast("请先添加节点");
        return;
      }
      const start = { mode, id: uid(), flow: slim(flow), time: Date.now(), status: "done", cloud };
      job(start);
      step(1);
      toast(cloud ? "正在演示云端任务，不会发出请求" : "演示运行 · 使用内置样片，未执行模型推理");
    }
    function finish(canceled = false) {
      if (!task) return;
      const updated = [{ ...task, status: canceled ? "canceled" : "done" }, ...jobs].slice(0, 25);
      history(updated);
      write("jobs", updated);
      step(0);
      job(void 0);
      if (!canceled && !task.flow.nodes.some((n) => n.data.kind === (task.mode === "image" ? "preview" : "videoPreview"))) enlarge(task.mode);
      toast(canceled ? "已停止演示" : "演示完成 · 已保存到任务记录");
    }
    useEffect(() => {
      if (!task) return;
      const timer = setInterval(() => {
        const pct = Math.floor((Date.now() - task.time) / (task.mode === "video" ? 64 : 41));
        if (pct >= 100) {
          clearInterval(timer);
          finish();
        } else step(Math.max(1, pct));
      }, 100);
      return () => clearInterval(timer);
    }, [task]);
    function run() {
      if (task) {
        finish(true);
        return;
      }
      if (engine === "cloud") open("cloud");
      else launch();
    }
    function applyCloud(d, start = false) {
      draft((prev) => ({ ...prev, [mode]: d }));
      compute("cloud");
      close();
      if (start) launch(d);
      else toast("已切换到云端演示，本地节点参数已保留");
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
    return /* @__PURE__ */ MatrUI.createElement(Studio.Provider, { value: { models, mode, progress: task?.mode === mode ? progress : 0, starred, update, menu: pop, openMenu: popup, nodeMenu, pick, enlarge, star, editPrompt: (id2) => {
      select(id2);
      edit(flow.nodes.find((n) => n.id === id2)?.data.prompt ?? "");
      open("prompt");
    }, toast, add } }, /* @__PURE__ */ MatrUI.createElement("main", null, /* @__PURE__ */ MatrUI.createElement("header", { className: "app-bar" }, /* @__PURE__ */ MatrUI.createElement(Logo, null), /* @__PURE__ */ MatrUI.createElement("nav", null, /* @__PURE__ */ MatrUI.createElement("button", { className: "active", onClick: fit }, /* @__PURE__ */ MatrUI.createElement(Workflow, null), "创作工作台"), /* @__PURE__ */ MatrUI.createElement("button", { onClick: () => pick({ kind: "all" }) }, /* @__PURE__ */ MatrUI.createElement(Box, null), "模型库"), /* @__PURE__ */ MatrUI.createElement("button", { onClick: () => pick({ kind: "lora" }) }, /* @__PURE__ */ MatrUI.createElement(Layers, null), "LoRA 库"), /* @__PURE__ */ MatrUI.createElement("button", { onClick: () => open("history") }, /* @__PURE__ */ MatrUI.createElement(History, null), "任务记录"), /* @__PURE__ */ MatrUI.createElement("button", { onClick: () => open("gallery") }, /* @__PURE__ */ MatrUI.createElement(Images, null), "作品库")), /* @__PURE__ */ MatrUI.createElement("div", { className: "system" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "compute", "aria-label": "算力选择" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "engine " + (engine === "local" ? "selected" : ""), onClick: local }, /* @__PURE__ */ MatrUI.createElement("i", null), "本地算力"), /* @__PURE__ */ MatrUI.createElement("button", { className: "engine " + (engine === "cloud" ? "selected cloud" : ""), onClick: () => open("cloud"), title: "Matr Verse 云端算力" }, /* @__PURE__ */ MatrUI.createElement(Cloud, { size: 16 }), "云端算力")), engine === "local" ? /* @__PURE__ */ MatrUI.createElement("button", { className: "memory", title: "显存占用 · 设计演示数据", onClick: () => open("settings") }, "显存 ", /* @__PURE__ */ MatrUI.createElement("span", null, /* @__PURE__ */ MatrUI.createElement("i", { style: { width: (task ? 82 : 42) + "%" } })), /* @__PURE__ */ MatrUI.createElement("b", null, task ? "6.6" : "3.4", " / 8.0 GB")) : /* @__PURE__ */ MatrUI.createElement("button", { className: "memory", onClick: () => open("cloud") }, "Matr Verse · 演示"), /* @__PURE__ */ MatrUI.createElement("i", { className: "sep" }), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "帮助与快捷键", onClick: () => open("help") }, /* @__PURE__ */ MatrUI.createElement(CircleHelp, { size: 19 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "设置", onClick: () => open("settings") }, /* @__PURE__ */ MatrUI.createElement(Settings2, { size: 19 })))), /* @__PURE__ */ MatrUI.createElement("div", { className: "workspace" }, showSide && /* @__PURE__ */ MatrUI.createElement(Side, { toggle: () => sidebar(false), find, compact: innerHeight < 850 }), /* @__PURE__ */ MatrUI.createElement("div", { className: "work-area" }, /* @__PURE__ */ MatrUI.createElement("header", { className: "toolbar" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "work-tools" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "project", title: "工作流菜单", onClick: (e) => pop(e, [
      { label: "重命名", icon: Pencil, run: () => rename() },
      { label: "打开工作流", icon: FolderOpen, key: "Ctrl O", run: () => importFile() },
      { label: "导出 JSON", icon: FileJson, run: exportFile },
      { label: "恢复示例", icon: RotateCcw, run: () => {
        load(mode, template(mode));
        toast("已恢复示例，可撤销");
      } },
      { label: "新建空白工作流", icon: FilePlus2, run: () => load(mode, { name: "未命名工作流", nodes: [], edges: [] }) }
    ]) }, /* @__PURE__ */ MatrUI.createElement(Workflow, { size: 17 }), /* @__PURE__ */ MatrUI.createElement("strong", null, flow.name), /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 14 })), /* @__PURE__ */ MatrUI.createElement("i", { className: "sep" }), /* @__PURE__ */ MatrUI.createElement("button", { className: "tool", title: "打开工作流 (Ctrl+O)", onClick: () => importFile() }, /* @__PURE__ */ MatrUI.createElement(FolderOpen, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("span", null, "打开")), /* @__PURE__ */ MatrUI.createElement("button", { className: "tool", title: "保存至本机 (Ctrl+S)", onClick: () => save() }, /* @__PURE__ */ MatrUI.createElement(Save, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("span", null, "保存")), /* @__PURE__ */ MatrUI.createElement("button", { className: "tool", title: "导出 JSON", onClick: exportFile }, /* @__PURE__ */ MatrUI.createElement(FileDown, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("span", null, "导出")), /* @__PURE__ */ MatrUI.createElement("i", { className: "sep" }), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "撤销 (Ctrl+Z)", disabled: !undo.current.length, onClick: () => revert() }, /* @__PURE__ */ MatrUI.createElement(Undo2, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "重做 (Ctrl+Y)", disabled: !redo.current.length, onClick: () => revert(true) }, /* @__PURE__ */ MatrUI.createElement(Redo2, { size: 17 }))), /* @__PURE__ */ MatrUI.createElement("div", { className: "tabs" }, /* @__PURE__ */ MatrUI.createElement("button", { className: mode === "image" ? "chosen" : "", onClick: () => switchMode("image") }, /* @__PURE__ */ MatrUI.createElement(Image, { size: 16 }), "生图"), /* @__PURE__ */ MatrUI.createElement("button", { className: mode === "video" ? "chosen" : "", onClick: () => switchMode("video") }, /* @__PURE__ */ MatrUI.createElement(Film, { size: 16 }), "生视频")), /* @__PURE__ */ MatrUI.createElement("div", { className: "run-zone" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "queue", title: "任务记录", onClick: () => open("history") }, /* @__PURE__ */ MatrUI.createElement(ListVideo, { size: 17 }), /* @__PURE__ */ MatrUI.createElement("span", null, "任务队列"), /* @__PURE__ */ MatrUI.createElement("b", null, task ? 1 : 0)), /* @__PURE__ */ MatrUI.createElement("div", { className: "run " + (task ? "stop" : "") }, /* @__PURE__ */ MatrUI.createElement("button", { title: task ? "停止演示" : "模拟运行工作流 (Ctrl+Enter)", onClick: run }, task ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Square, { size: 13, fill: "currentColor" }), "停止 ", progress, "%") : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Play, { size: 14, fill: "currentColor" }), "运行演示")), /* @__PURE__ */ MatrUI.createElement("button", { title: "运行方式", onClick: (e) => pop(e, [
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
        setModels: (ms) => {
          replaceModels(ms);
          void write("models", ms.filter((m) => !m.example));
        },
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
        onRun: (d) => applyCloud(d, true),
        onLocal: local,
        onClose: close
      }
    ), (dialog === "gallery" || dialog === "history") && /* @__PURE__ */ MatrUI.createElement(Results, { view: dialog, jobs, close, restore: (j) => {
      load(j.mode, j.flow);
      if (j.cloud) applyCloud(j.cloud);
      else local();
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
    } }, "应用"))), dialog === "media" && /* @__PURE__ */ MatrUI.createElement(Modal, { title: display === "image" ? "夏日海风 · 示例图" : "晴空海岸 · 示例视频", width: display === "image" ? 680 : 1008, close }, /* @__PURE__ */ MatrUI.createElement("div", { className: "viewer" }, display === "image" ? /* @__PURE__ */ MatrUI.createElement("img", { src: media.image, alt: "夏日海风" }) : /* @__PURE__ */ MatrUI.createElement("video", { controls: true, muted: true, loop: true, autoPlay: true, src: media.video })), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ MatrUI.createElement("span", { className: "hint" }, display === "image" ? "PNG · 1122 × 1402" : "WebM · 960 × 540 · 24 fps · 4 秒"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", onClick: () => star(display) }, /* @__PURE__ */ MatrUI.createElement(Heart, { size: 16, fill: starred[display] ? "#ef6076" : "none" }), starred[display] ? "已收藏" : "收藏"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", onClick: () => downloadMedia(display) }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 16 }), "下载"))), dialog === "settings" && /* @__PURE__ */ MatrUI.createElement(Modal, { title: "工作台设置", icon: Settings2, close, width: 492 }, /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-body settings" }, /* @__PURE__ */ MatrUI.createElement("p", null, /* @__PURE__ */ MatrUI.createElement(Monitor, { size: 17 }), "算力来源", /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", onClick: () => open("cloud") }, /* @__PURE__ */ MatrUI.createElement(Cloud, { size: 15 }), "配置 Matr Verse 云端")), [["dots", "显示画布点阵"], ["map", "显示小地图"], ["save", "在本机自动保存工作流"]].map(([k, label]) => /* @__PURE__ */ MatrUI.createElement("p", { key: k }, label, /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }), /* @__PURE__ */ MatrUI.createElement(Switch, { value: prefs[k], set: () => toggle(k), label }))), /* @__PURE__ */ MatrUI.createElement("div", { className: "note" }, "设计预览版 · 显存和运行进度为演示数据。导入模型仅在本机建立索引，未接入推理引擎和云端服务。"))), dialog === "help" && /* @__PURE__ */ MatrUI.createElement(Modal, { title: "帮助与快捷键", icon: CircleHelp, width: 468, close }, /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-body shortcuts" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "note" }, "在节点库中点击或拖入节点，连接相同颜色的端口。双击标题可收起节点，右键打开节点菜单。"), [["搜索节点", "/"], ["移动画布", "空格 + 拖动"], ["缩放画布", "滚轮"], ["适应画布", "F"], ["打开 / 保存", "Ctrl + O / S"], ["撤销 / 重做", "Ctrl + Z / Y"], ["删除选中项", "Delete"], ["运行演示", "Ctrl + Enter"]].map(([a, b]) => /* @__PURE__ */ MatrUI.createElement("p", { key: a }, a, /* @__PURE__ */ MatrUI.createElement("kbd", { className: "push" }, b))))));
  }
  createRoot(document.getElementById("root")).render(/* @__PURE__ */ MatrUI.createElement(ReactFlowProvider, null, /* @__PURE__ */ MatrUI.createElement(StudioApp, null)));
})();
