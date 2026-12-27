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
    Image: Image2,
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
    preview: { name: "图像预览", icon: Image2, tone: "blue", width: 332, inputs: ["image"], outputs: [], keywords: "保存图片" },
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
  function connect(source2, target, signal) {
    return { id: uid(), type: "wire", source: source2, target, sourceHandle: "out-" + signal, targetHandle: "in-" + signal };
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
  function activeBranch(flow, mode) {
    const first = (kind) => flow.nodes.find((n) => n.data.kind === kind);
    const source2 = (target, port) => {
      if (!target) return;
      const edge = flow.edges.find((e) => e.target === target.id && e.targetHandle === "in-" + port);
      return edge && flow.nodes.find((n) => n.id === edge.source);
    };
    const upstream = (target, port, kind) => {
      const node = source2(target, port) ?? first(kind);
      return node?.data.kind === kind ? node : void 0;
    };
    const video = mode === "video";
    const preview = first(video ? "videoPreview" : "preview");
    const sampler = upstream(preview, mode, video ? "videoSampler" : "sampler");
    let model = source2(sampler, "model");
    const visited = /* @__PURE__ */ new Set();
    while (model?.data.kind === "lora" && !visited.has(model.id)) {
      visited.add(model.id);
      model = source2(model, "model");
    }
    model ??= first("model");
    return {
      preview,
      sampler,
      model: model?.data.kind === "model" ? model : void 0,
      size: upstream(sampler, "latent", video ? "videoSize" : "size"),
      positive: upstream(sampler, "positive", "positive"),
      negative: upstream(sampler, "negative", "negative")
    };
  }
  function wouldCycle({ source: source2, target }, edges) {
    const outgoing = /* @__PURE__ */ new Map();
    for (const e of edges) {
      const next = outgoing.get(e.source);
      if (next) next.push(e.target);
      else outgoing.set(e.source, [e.target]);
    }
    const seen = /* @__PURE__ */ new Set(), pending2 = [target];
    while (pending2.length) {
      const id2 = pending2.pop();
      if (id2 === source2) return true;
      if (seen.has(id2)) continue;
      seen.add(id2);
      pending2.push(...outgoing.get(id2) ?? []);
    }
    return false;
  }
  function canConnect(c, nodes, edges) {
    if (typeof c?.sourceHandle !== "string") return false;
    const s = nodes.find((n) => n.id === c.source), t = nodes.find((n) => n.id === c.target);
    const signal = c.sourceHandle.slice(4);
    return !!s && !!t && s !== t && c.sourceHandle === "out-" + signal && c.targetHandle === "in-" + signal && spec(s.data.kind).outputs.includes(signal) && spec(t.data.kind).inputs.includes(signal) && (!edges || !wouldCycle(c, edges));
  }
  function slim(flow) {
    return {
      name: flow.name,
      nodes: flow.nodes.map(({ id: id2, type, data, position, dragHandle }) => ({ id: id2, type, position, data, dragHandle })),
      edges: flow.edges.map(({ id: id2, source: source2, target, type, sourceHandle, targetHandle }) => ({ id: id2, type, source: source2, target, sourceHandle, targetHandle }))
    };
  }
  function readFlow(raw) {
    let parsed;
    try {
      parsed = JSON.parse(raw) ?? {};
    } catch {
      throw Error("工作流 JSON 格式错误");
    }
    const { mode, flow } = parsed;
    if (!["image", "video"].includes(mode) || !Array.isArray(flow?.nodes) || flow.nodes.length > 300 || !Array.isArray(flow.edges) || flow.edges.length > 1500 || typeof flow.name !== "string") throw Error("工作流格式错误");
    const ids = /* @__PURE__ */ new Set();
    const utf8 = new TextEncoder();
    const nodes = flow.nodes.map((item, index) => {
      const { id: id2, position, data } = item ?? {};
      if (typeof data?.kind !== "string" || !Object.hasOwn(definitions, data.kind) || typeof id2 !== "string" || !id2.trim() || utf8.encode(id2).length > 128 || ids.has(id2) || !Number.isFinite(position?.x) || !Number.isFinite(position?.y)) throw Error("工作流第 " + (index + 1) + " 个节点无效，请检查类型、编号和位置");
      ids.add(id2);
      const node = newNode(data.kind, { x: position.x, y: position.y }, mode, id2);
      const allowed = { ...node.data, prompt: "", title: "", collapsed: false };
      for (const [key, val] of Object.entries(data)) {
        if (!Object.hasOwn(allowed, key) || key === "layers") continue;
        if (typeof val !== typeof allowed[key] || typeof val === "number" && !Number.isFinite(val))
          throw Error("节点 " + id2 + " 的参数 " + key + " 无效");
        Object.assign(node.data, { [key]: val });
      }
      if (node.data.layers && data.layers !== void 0) {
        if (!Array.isArray(data.layers) || data.layers.some((l) => typeof l?.model !== "string" || !Number.isFinite(l.weight) || typeof l.enabled !== "boolean"))
          throw Error("节点 " + id2 + " 的 LoRA 参数无效");
        node.data.layers = data.layers.map(({ model, weight, enabled }) => ({ model, weight, enabled }));
      }
      return node;
    });
    const edges = [];
    for (const e of flow.edges) {
      if (!canConnect(e, nodes)) throw Error("工作流第 " + (edges.length + 1) + " 条连线无效，请检查节点和端口");
      if (edges.some((old) => old.target === e.target && old.targetHandle === e.targetHandle))
        throw Error("同一输入端口不能连接多个来源");
      if (wouldCycle(e, edges)) throw Error("工作流存在循环连线");
      edges.push(connect(e.source, e.target, e.sourceHandle.slice(4)));
    }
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
    const width = Math.min(data.width ?? 205, innerWidth - 12);
    useEffect(() => {
      const before = document.activeElement;
      const el = ref.current;
      const items = Array.from(el.querySelectorAll("button:not(:disabled)"));
      const current = items.find((item) => item.classList.contains("active")) ?? items[0];
      current?.focus({ preventScroll: true });
      current?.scrollIntoView({ block: "nearest" });
      function click(e) {
        if (!el.contains(e.target)) close();
      }
      function key(e) {
        if (e.isComposing || e.keyCode === 229) return;
        const index = items.indexOf(document.activeElement);
        if (e.key === "Escape" || e.key === "Tab") {
          before?.focus({ preventScroll: true });
          close();
        } else if (e.key === "Home") items[0]?.focus();
        else if (e.key === "End") items.at(-1)?.focus();
        else if (e.key === "ArrowUp" || e.key === "ArrowDown")
          items[(index + (e.key === "ArrowUp" ? -1 : 1) + items.length) % items.length]?.focus();
        else return;
        e.preventDefault();
        e.stopPropagation();
      }
      window.addEventListener("pointerdown", click, true);
      window.addEventListener("keydown", key, true);
      window.addEventListener("resize", close);
      return () => {
        window.removeEventListener("pointerdown", click, true);
        window.removeEventListener("keydown", key, true);
        window.removeEventListener("resize", close);
      };
    }, [data]);
    return createPortal(/* @__PURE__ */ MatrUI.createElement(
      "div",
      {
        className: "pop-menu",
        ref,
        role: "menu",
        style: { width, left: Math.max(6, Math.min(data.x, innerWidth - width - 10)), top: Math.max(6, Math.min(data.y, innerHeight - 22 - data.items.length * 36)) }
      },
      data.items.map(({ label: label2, run, icon: Icon, danger, checked, key, disabled }, i) => /* @__PURE__ */ MatrUI.createElement(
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
        /* @__PURE__ */ MatrUI.createElement("span", null, label2),
        key && /* @__PURE__ */ MatrUI.createElement("kbd", null, key),
        checked && /* @__PURE__ */ MatrUI.createElement(Check, { className: "push", size: 15 })
      ))
    ), document.body);
  }
  function Modal({ title, icon: Icon, children, close, width = 620, extra }) {
    const ref = useRef(null);
    const initial = useRef(document.activeElement);
    const dismiss = useRef(close);
    dismiss.current = close;
    useEffect(() => {
      const el = ref.current;
      if (!el.contains(document.activeElement)) el.focus();
      function keys2(e) {
        if (e.isComposing || e.keyCode === 229 || e.defaultPrevented) return;
        if (e.key === "Escape") {
          e.preventDefault();
          dismiss.current();
          return;
        }
        if (e.key !== "Tab") return;
        const items = Array.from(el.querySelectorAll("input,textarea,button,select,a,video,[tabindex]")).filter((x) => x.tabIndex >= 0 && !x.hasAttribute("disabled") && x.offsetWidth);
        if (e.shiftKey && (document.activeElement === el || document.activeElement === items[0])) {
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
        if (document.activeElement === document.body) initial.current?.focus?.({ preventScroll: true });
      };
    }, []);
    return createPortal(/* @__PURE__ */ MatrUI.createElement("div", { className: "backdrop", onPointerDown: (e) => {
      if (e.target === e.currentTarget) close();
    } }, /* @__PURE__ */ MatrUI.createElement("div", { role: "dialog", "aria-label": title, "aria-modal": "true", tabIndex: -1, className: "modal", ref, style: { width } }, /* @__PURE__ */ MatrUI.createElement("header", null, Icon && /* @__PURE__ */ MatrUI.createElement(Icon, { size: 20 }), /* @__PURE__ */ MatrUI.createElement("h2", null, title), extra, /* @__PURE__ */ MatrUI.createElement("button", { className: "icon push", onClick: close, title: "关闭" }, /* @__PURE__ */ MatrUI.createElement(X, { size: 19 }))), children)), document.body);
  }
  function Switch({ value, set, label: label2 }) {
    return /* @__PURE__ */ MatrUI.createElement("button", { type: "button", role: "switch", title: label2, "aria-label": label2, "aria-checked": value, className: "switch " + (value ? "on" : ""), onClick: () => set(!value) }, /* @__PURE__ */ MatrUI.createElement("i", null));
  }
  function Dropdown({ value, options, set, label: label2 }) {
    const { openMenu } = useStudio();
    return /* @__PURE__ */ MatrUI.createElement("button", { "aria-label": label2, className: "field dropdown", onClick: (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      openMenu({ x: r.left, y: r.bottom + 4, width: Math.max(r.width, 164), items: options.map((s) => ({ label: s, checked: s === value, run: () => set(s) })) });
    } }, /* @__PURE__ */ MatrUI.createElement("span", null, value), /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 15 }));
  }
  function Numeric({ value, set, min = 0, max = 99999, step: step2 = 1, label: label2, digits = 0 }) {
    const [text3, draft] = useState();
    const commit = (n) => {
      draft(void 0);
      const next = +Math.max(min, Math.min(max, n)).toFixed(digits);
      if (Number.isFinite(n) && value !== next) set(next);
    };
    return /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        type: "number",
        "aria-label": label2,
        min,
        max,
        step: step2,
        value: text3 ?? value.toFixed(digits),
        onChange: (e) => draft(e.target.value),
        onBlur: (e) => commit(e.target.value === "" ? value : Number(e.target.value)),
        onKeyDown: (e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape") {
            e.preventDefault();
            e.currentTarget.value = String(value);
            e.currentTarget.blur();
          }
          if (e.key === "Enter" || (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") e.currentTarget.blur();
        }
      }
    );
  }
  function Range({ value, set, min = 0, max = 1, step: step2 = 0.05, label: label2, digits = 2 }) {
    return /* @__PURE__ */ MatrUI.createElement("div", { className: "range" }, /* @__PURE__ */ MatrUI.createElement("span", null, label2), /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        "aria-label": label2 + "滑杆",
        type: "range",
        min,
        max,
        step: step2,
        value,
        onChange: (e) => set(Number(e.target.value)),
        style: { "--pct": (value - min) / (max - min) * 100 + "%" }
      }
    ), /* @__PURE__ */ MatrUI.createElement(Numeric, { ...{ value, set, min, max, step: step2, digits, label: label2 } }));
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

  // src/web/sizes.ts
  var images = [
    ["SD 1.5", 512, 512],
    ["SD 1.5", 512, 640],
    ["SD 1.5", 640, 512],
    ["SD 1.5", 512, 768],
    ["SD 1.5", 768, 512],
    ["SD 1.5", 768, 432],
    ["SD 1.5", 432, 768],
    ["SDXL", 1024, 1024],
    ["SDXL", 896, 1120],
    ["SDXL", 1120, 896],
    ["SDXL", 1280, 720],
    ["SDXL", 720, 1280]
  ];
  var videos = [
    ["小样", 256, 160],
    ["小样", 160, 256],
    ["方形", 384, 384],
    ["横屏", 512, 288],
    ["竖屏", 288, 512],
    ["横屏", 512, 384],
    ["竖屏", 384, 512],
    ["横屏", 1024, 576],
    ["竖屏", 576, 1024]
  ];
  function aspect(w, h) {
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1) return "自定义";
    let x = w, y = h;
    while (y) [x, y] = [y, x % y];
    return Math.max(w, h) / x > 32 ? "自定义" : w / x + ":" + h / x;
  }
  function sizeChoices(data, step2, apply) {
    const video = data.kind === "videoSize";
    const round = (n) => Math.ceil(n / step2) * step2;
    const width = round(data.w), height = round(data.h);
    const presets = video ? videos : images;
    const items = presets.map(([label2, w, h]) => {
      const factor = w * h / (width * height);
      const checked = w === data.w && h === data.h;
      return {
        label: label2 + "　" + w + " × " + h + "　" + aspect(w, h),
        key: factor >= 1.5 ? "像素 ×" + factor.toFixed(1) : void 0,
        checked,
        run: () => {
          if (!checked) apply(w, h);
        }
      };
    });
    if (!video && (width !== data.w || height !== data.h) && width <= 4096 && height <= 4096 && width >= 64 && height >= 64) {
      items.unshift({ label: "向上对齐至 " + width + " × " + height, run: () => apply(width, height) });
    }
    return items;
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
  function Port({ signal, out = false, label: label2 }) {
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
    ), label2 ?? signalNames[signal]);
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
    const fps3 = h3 ? 24 : data.fps;
    const frames = offset + Math.ceil(Math.max(0, data.seconds * fps3 - offset) / stride) * stride;
    const round = (n) => Math.ceil(n / align) * align;
    return /* @__PURE__ */ MatrUI.createElement("div", { className: "video-output" + (frames > 3600 ? " invalid" : ""), title: `宽高向上对齐至 ${align} 的倍数，帧数向上对齐至 ${stride}n + ${offset}` }, frames > 3600 ? "超过 3600 帧，请缩短时长" : `${round(data.w)} × ${round(data.h)} · ${frames} 帧 · ${(frames / fps3).toFixed(2)} 秒`);
  }
  function Size({ id: id2, data }) {
    const { update, h3, openMenu } = useStudio();
    const video = data.kind === "videoSize";
    const step2 = video ? h3 ? 32 : 16 : 8;
    const w = data.w, h = data.h;
    const ratio = aspect(w, h);
    const warning = video ? "" : w % 8 || h % 8 ? "宽高需为 8 的倍数" : w * h * data.batch > 16777216 ? "批次总像素超限" : "";
    return /* @__PURE__ */ MatrUI.createElement("div", { className: "size-body" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "dimensions nodrag" }, /* @__PURE__ */ MatrUI.createElement("label", null, "宽度", /* @__PURE__ */ MatrUI.createElement("div", { className: "field" }, /* @__PURE__ */ MatrUI.createElement(Numeric, { value: w, min: 64, max: 4096, step: step2, label: "宽度", set: (w2) => update(id2, { w: w2 }) }))), /* @__PURE__ */ MatrUI.createElement("button", { title: "交换宽高", className: "icon", disabled: w === h, onClick: () => update(id2, { w: h, h: w }) }, /* @__PURE__ */ MatrUI.createElement(ArrowLeftRight, { size: 16 })), /* @__PURE__ */ MatrUI.createElement("label", null, "高度", /* @__PURE__ */ MatrUI.createElement("div", { className: "field" }, /* @__PURE__ */ MatrUI.createElement(Numeric, { value: h, min: 64, max: 4096, step: step2, label: "高度", set: (h2) => update(id2, { h: h2 }) })))), !video ? /* @__PURE__ */ MatrUI.createElement("div", { className: "batch nodrag" }, "批次大小", /* @__PURE__ */ MatrUI.createElement("div", { className: "field" }, /* @__PURE__ */ MatrUI.createElement("button", { title: "减少数量", onClick: () => update(id2, { batch: Math.max(1, data.batch - 1) }) }, /* @__PURE__ */ MatrUI.createElement(Minus, { size: 13 })), /* @__PURE__ */ MatrUI.createElement(Numeric, { value: data.batch, min: 1, max: 8, label: "批次大小", set: (batch) => update(id2, { batch }) }), /* @__PURE__ */ MatrUI.createElement("button", { title: "增加数量", onClick: () => update(id2, { batch: Math.min(8, data.batch + 1) }) }, /* @__PURE__ */ MatrUI.createElement(Plus, { size: 13 })))) : /* @__PURE__ */ MatrUI.createElement("div", { className: "dimensions nodrag" }, /* @__PURE__ */ MatrUI.createElement("label", null, "时长 (s)", /* @__PURE__ */ MatrUI.createElement("div", { className: "field" }, /* @__PURE__ */ MatrUI.createElement(Numeric, { min: 1, value: data.seconds, max: 120, label: "时长", set: (seconds) => update(id2, { seconds }) }))), /* @__PURE__ */ MatrUI.createElement("span", null), /* @__PURE__ */ MatrUI.createElement("label", null, "帧率 (fps)", h3 ? /* @__PURE__ */ MatrUI.createElement("span", { className: "field", title: "H3 固定使用 24 fps" }, "24 · 固定") : /* @__PURE__ */ MatrUI.createElement(Dropdown, { value: String(data.fps), options: ["12", "16", "24", "25", "30", "48", "60"], label: "帧率", set: (fps3) => update(id2, { fps: +fps3 }) }))), video && /* @__PURE__ */ MatrUI.createElement(VideoOutput, { data, h3 }), /* @__PURE__ */ MatrUI.createElement("div", { className: "size-footer" }, /* @__PURE__ */ MatrUI.createElement(
      "button",
      {
        className: "size-preset nodrag" + (warning ? " invalid" : ""),
        "aria-haspopup": "menu",
        "aria-label": "尺寸预设 " + (warning || ratio),
        title: warning ? warning + "，点击选择尺寸预设" : "选择尺寸预设，像素倍数以当前尺寸为基准",
        onClick: (e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const items = sizeChoices(data, step2, (w2, h2) => update(id2, { w: w2, h: h2 }));
          const above = r.top - items.length * 36 - 18;
          openMenu({ x: r.left, y: above > 6 ? above : r.bottom + 4, width: 292, items });
        }
      },
      warning || /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, "尺寸预设 ", /* @__PURE__ */ MatrUI.createElement("b", null, ratio)),
      /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 14 })
    ), /* @__PURE__ */ MatrUI.createElement(Port, { signal: "latent", out: true })));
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
    const [duration2, setDuration] = useState(0);
    const [broken, unavailable2] = useState(false);
    function clock2(seconds) {
      const tenths = Math.round(seconds * 10);
      const fraction = duration2 < 3 && tenths % 10 ? "." + tenths % 10 : "";
      return Math.floor(tenths / 600) + ":" + String(Math.floor(tenths / 10) % 60).padStart(2, "0") + fraction;
    }
    function metadata2(video) {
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
        onLoadedMetadata: (e) => metadata2(e.currentTarget),
        onDurationChange: (e) => metadata2(e.currentTarget),
        onError: () => unavailable2(true),
        muted: true,
        loop: true,
        playsInline: true,
        preload: "auto",
        onPlay: () => setPlaying(true),
        onPause: () => setPlaying(false)
      }
    ), /* @__PURE__ */ MatrUI.createElement("i", null, playing ? /* @__PURE__ */ MatrUI.createElement(Pause, { size: 21 }) : /* @__PURE__ */ MatrUI.createElement(Play, { fill: "currentColor", size: 21 })), duration2 > 0 && /* @__PURE__ */ MatrUI.createElement("time", null, clock2(duration2))), /* @__PURE__ */ MatrUI.createElement("div", { className: "timeline" }, /* @__PURE__ */ MatrUI.createElement("button", { title: playing ? "暂停播放" : "开始播放", onClick: toggle }, playing ? /* @__PURE__ */ MatrUI.createElement(Pause, { size: 16 }) : /* @__PURE__ */ MatrUI.createElement(Play, { fill: "currentColor", size: 15 })), /* @__PURE__ */ MatrUI.createElement("span", null, clock2(time2)), /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        type: "range",
        min: 0,
        max: duration2 || 1,
        disabled: !duration2,
        step: 0.01,
        value: Math.min(time2, duration2),
        style: { "--pct": (duration2 ? Math.min(time2 / duration2, 1) * 100 : 0) + "%" },
        "aria-label": "播放进度",
        onChange: (e) => {
          if (ref.current) ref.current.currentTime = +e.currentTarget.value;
          seek(+e.currentTarget.value);
        }
      }
    ), /* @__PURE__ */ MatrUI.createElement("span", null, duration2 ? clock2(duration2) : "–:––")));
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
    const dimensions2 = product?.width && product.height ? product.width + " × " + product.height : measured.src === src ? measured.label : "";
    const caption = product ? dimensions2 || formatSize(product.bytes) : video ? "960 × 540  ·  24 fps" : "1122 × 1402";
    function save2() {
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
    ), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: product ? "另存作品" : "下载示例", onClick: save2 }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "放大预览", onClick: () => enlarge(mode, product) }, /* @__PURE__ */ MatrUI.createElement(Expand, { size: 16 })))));
  }
  function Extra({ id: id2, data }) {
    const { update } = useStudio();
    const def = spec(data.kind);
    const [url, setUrl] = useState("");
    useEffect(() => () => {
      if (url) URL.revokeObjectURL(url);
    }, [url]);
    const isMovie = data.kind === "videoUpload";
    const Icon = isMovie ? Film : Image2;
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
    const [cursor, highlight] = useState(-1);
    const [folded, setFold] = useState(["工具"]);
    const ref = useRef(null);
    useEffect(() => {
      if (find) {
        ref.current?.focus();
        ref.current?.select();
        highlight(0);
      }
    }, [find]);
    const filter = query.trim().toLowerCase();
    const sorted = mode === "video" ? [groups[0], groups[1], groups[4], groups[2], groups[3], groups[5]] : groups;
    const sections = sorted.map(([name, all]) => ({
      name,
      all,
      open: !!filter || !folded.includes(name),
      items: all.filter((k) => [k, spec(k).name, spec(k).keywords].join(" ").toLowerCase().includes(filter))
    }));
    const visible = sections.flatMap(({ open, items }) => open ? items : []);
    const active = visible[cursor];
    useEffect(() => {
      if (active) document.getElementById("add-" + active)?.scrollIntoView({ block: "nearest" });
    }, [active, filter]);
    return /* @__PURE__ */ MatrUI.createElement("aside", { className: "sidebar " + (compact ? "compact" : "") }, /* @__PURE__ */ MatrUI.createElement("header", null, /* @__PURE__ */ MatrUI.createElement("strong", null, "节点库"), /* @__PURE__ */ MatrUI.createElement("button", { title: "收起节点库", className: "icon push", onClick: toggle }, /* @__PURE__ */ MatrUI.createElement(PanelLeftClose, { size: 17 }))), /* @__PURE__ */ MatrUI.createElement("label", { className: "search" }, /* @__PURE__ */ MatrUI.createElement(Search, { size: 16 }), /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        ref,
        value: query,
        placeholder: "搜索节点",
        "aria-label": "搜索节点",
        "aria-activedescendant": active ? "add-" + active : void 0,
        onBlur: () => highlight(-1),
        onKeyDown: (e) => {
          if (e.nativeEvent.isComposing || e.keyCode === 229) return;
          if (e.key === "Escape") {
            search("");
            ref.current?.blur();
          }
          if ((e.key === "ArrowDown" || e.key === "ArrowUp") && visible.length) {
            e.preventDefault();
            highlight((cursor + (e.key === "ArrowDown" ? 1 : cursor < 0 ? 0 : -1) + visible.length) % visible.length);
          }
          if (e.key === "Enter" && active && !e.repeat) {
            e.preventDefault();
            add(active);
            search("");
            ref.current?.blur();
          }
        },
        onChange: (e) => {
          search(e.target.value);
          highlight(0);
        }
      }
    ), query ? /* @__PURE__ */ MatrUI.createElement("button", { title: "清空搜索", onClick: () => {
      search("");
      ref.current?.focus();
      highlight(0);
    } }, /* @__PURE__ */ MatrUI.createElement(X, { size: 14 })) : /* @__PURE__ */ MatrUI.createElement("kbd", null, "/")), /* @__PURE__ */ MatrUI.createElement("div", { className: "group-scroll" }, sections.map(({ name, all, items, open }) => {
      if (!items.length) return null;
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
            id: "add-" + k,
            className: "node-item" + (active === k ? " highlighted" : ""),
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
  function Canvas({ flow, showSide, toggle, find, locked, toggleLock, pasteAt, selection: selection2, remember, onNodesChange, onEdgesChange, onConnect, removeEdge, addAt, arrange, dots, map, toggleMap, cloud: cloud2, openCloud }) {
    const { mode, add, nodeMenu, openMenu } = useStudio();
    const [hand, setHand] = useState(false);
    const api = useReactFlow();
    const { zoom } = useViewport();
    const area = useRef(null);
    const fit = (duration2 = 260) => void api.fitView({ ...fitOptions, duration: duration2 });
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
      if (pasteAt) items.push({ label: "在此粘贴", icon: Copy, key: "Ctrl V", run: () => pasteAt(p) });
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
        onNodeDragStart: () => remember(),
        onSelectionDragStart: () => remember(),
        isValidConnection: (c) => canConnect(c, flow.nodes, flow.edges),
        onSelectionContextMenu: (e, nodes) => {
          e.preventDefault();
          if (nodes.length) nodeMenu(nodes[0].id, e);
        },
        onNodeContextMenu: (e, n) => {
          e.preventDefault();
          nodeMenu(n.id, e);
        },
        onEdgeContextMenu: (e, edge) => {
          e.preventDefault();
          openMenu({ x: e.clientX, y: e.clientY, items: [{ label: "断开连接", danger: true, disabled: locked, run: () => removeEdge(edge.id) }] });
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
        deleteKeyCode: null,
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
    ), !showSide && /* @__PURE__ */ MatrUI.createElement("button", { title: "展开节点库", className: "icon show-side float", onClick: toggle }, /* @__PURE__ */ MatrUI.createElement(PanelLeftOpen, { size: 18 })), selection2.count > 1 && /* @__PURE__ */ MatrUI.createElement("div", { className: "selection-tools float", role: "toolbar", "aria-label": "批量编辑" }, /* @__PURE__ */ MatrUI.createElement("strong", null, "已选 ", selection2.count, " 个"), /* @__PURE__ */ MatrUI.createElement("button", { title: "聚焦选中节点 (Shift+F)", onClick: selection2.focus }, /* @__PURE__ */ MatrUI.createElement(Scan, { size: 16 })), /* @__PURE__ */ MatrUI.createElement("button", { title: "创建副本 (Ctrl+D)", onClick: selection2.duplicate }, /* @__PURE__ */ MatrUI.createElement(Copy, { size: 16 })), /* @__PURE__ */ MatrUI.createElement("button", { disabled: locked, title: "删除选中项 (Delete)", onClick: selection2.remove }, /* @__PURE__ */ MatrUI.createElement(Trash2, { size: 16 })), /* @__PURE__ */ MatrUI.createElement("i", null), /* @__PURE__ */ MatrUI.createElement("button", { title: "取消选择 (Esc)", onClick: selection2.clear }, /* @__PURE__ */ MatrUI.createElement(X, { size: 16 }))), cloud2 && /* @__PURE__ */ MatrUI.createElement("button", { className: "cloud-strip float", onClick: openCloud }, "Matr Verse · ", cloud2, "　仅使用云模板参数 ", /* @__PURE__ */ MatrUI.createElement(ChevronRight, { size: 15 })), !flow.nodes.length && /* @__PURE__ */ MatrUI.createElement("div", { className: "blank" }, /* @__PURE__ */ MatrUI.createElement(FilePlus2, { size: 34 }), /* @__PURE__ */ MatrUI.createElement("strong", null, "空白工作流"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: find }, "从节点库添加")), /* @__PURE__ */ MatrUI.createElement("div", { className: "zoom-tools float" }, /* @__PURE__ */ MatrUI.createElement("button", { title: "缩小", onClick: () => void api.zoomOut({ duration: 180 }) }, /* @__PURE__ */ MatrUI.createElement(Minus, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "percent", title: "还原到 100%", onClick: () => void api.zoomTo(1, { duration: 180 }) }, Math.round(zoom * 100), "%"), /* @__PURE__ */ MatrUI.createElement("button", { title: "放大", onClick: () => void api.zoomIn({ duration: 180 }) }, /* @__PURE__ */ MatrUI.createElement(Plus, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("i", null), /* @__PURE__ */ MatrUI.createElement("button", { title: "适应画布 (F)", onClick: () => fit() }, /* @__PURE__ */ MatrUI.createElement(Scan, { size: 17 }))), /* @__PURE__ */ MatrUI.createElement("div", { className: "toolbox float" }, /* @__PURE__ */ MatrUI.createElement("button", { title: "选择", className: !hand ? "current" : "", onClick: () => setHand(false) }, /* @__PURE__ */ MatrUI.createElement(MousePointer2, { size: 18, fill: !hand ? "currentColor" : "none" })), /* @__PURE__ */ MatrUI.createElement("button", { title: "平移 (空格拖动)", className: hand ? "current" : "", onClick: () => setHand(true) }, /* @__PURE__ */ MatrUI.createElement(Hand, { size: 18 })), /* @__PURE__ */ MatrUI.createElement("i", null), /* @__PURE__ */ MatrUI.createElement("button", { title: "添加节点", onClick: (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      context({ ...e, preventDefault: () => {
      }, clientX: r.x, clientY: r.y - 298 });
    } }, /* @__PURE__ */ MatrUI.createElement(Plus, { size: 19 })), /* @__PURE__ */ MatrUI.createElement("button", { title: "添加便签", onClick: () => add("note") }, /* @__PURE__ */ MatrUI.createElement(StickyNote, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { title: "自动排列", disabled: locked, onClick: arrange }, /* @__PURE__ */ MatrUI.createElement(LayoutGrid, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("i", null), /* @__PURE__ */ MatrUI.createElement("button", { title: locked ? "解锁位置" : "锁定位置", className: locked ? "current" : "", onClick: toggleLock }, locked ? /* @__PURE__ */ MatrUI.createElement(LockKeyhole, { size: 17 }) : /* @__PURE__ */ MatrUI.createElement(UnlockKeyhole, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { title: "小地图", className: map ? "toggled" : "", onClick: toggleMap }, /* @__PURE__ */ MatrUI.createElement(Map2, { size: 18 }))));
  }

  // src/web/editing.ts
  function editHistory() {
    return { undo: [], redo: [], group: "", time: 0 };
  }
  function components(mode, cfg) {
    const { imageFamily: imageFamily2, imageLayout, imageVae, clipL, clipG, videoFamily, h3Vae, h3Encoder, wanVae, wanEncoder } = cfg;
    return mode === "image" ? { imageFamily: imageFamily2, imageLayout, imageVae, clipL, clipG } : { videoFamily, h3Vae, h3Encoder, wanVae, wanEncoder };
  }
  function selectNodes(flow, ids) {
    return {
      ...flow,
      nodes: flow.nodes.map((n) => !!n.selected === ids.has(n.id) ? n : { ...n, selected: ids.has(n.id) }),
      edges: flow.edges.map((e) => e.selected ? { ...e, selected: false } : e)
    };
  }
  function withoutItems(flow, nodes, edges = []) {
    const remove = new Set(nodes.map((n) => n.id)), unplug = new Set(edges.map((e) => e.id));
    return {
      ...flow,
      nodes: flow.nodes.filter((n) => !remove.has(n.id)),
      edges: flow.edges.filter((e) => !unplug.has(e.id) && !remove.has(e.source) && !remove.has(e.target))
    };
  }
  function fragment(flow, nodes) {
    const ids = new Set(nodes.map((n) => n.id));
    return slim({ ...flow, nodes, edges: flow.edges.filter((e) => ids.has(e.source) && ids.has(e.target)) });
  }
  function insertFragment(flow, source2, center) {
    const { nodes, edges } = structuredClone(source2);
    if (!nodes.length) return flow;
    if (flow.nodes.length + nodes.length > 300 || flow.edges.length + edges.length > 1500)
      throw Error("画布最多容纳 300 个节点和 1500 条连线");
    let x = 36, y = 36;
    if (center) {
      const left = Math.min(...nodes.map((n) => n.position.x));
      const right = Math.max(...nodes.map((n) => n.position.x + spec(n.data.kind).width));
      const top = Math.min(...nodes.map((n) => n.position.y));
      const bottom = Math.max(...nodes.map((n) => n.position.y + (n.data.collapsed ? 80 : 240)));
      x = center.x - (left + right) / 2;
      y = center.y - (top + bottom) / 2;
    }
    const occupied = (n) => flow.nodes.some((other) => Math.abs(other.position.x - n.position.x - x) < 18 && Math.abs(other.position.y - n.position.y - y) < 18);
    for (let i = 0; i < 32 && nodes.some(occupied); i++) {
      x += 36;
      y += 36;
    }
    const ids = new Map(nodes.map((n) => [n.id, uid()]));
    const base = selectNodes(flow, /* @__PURE__ */ new Set());
    return {
      ...base,
      nodes: base.nodes.concat(nodes.map((n) => ({
        ...n,
        id: ids.get(n.id),
        selected: true,
        position: { x: n.position.x + x, y: n.position.y + y }
      }))),
      edges: base.edges.concat(edges.map((e) => ({ ...e, id: uid(), source: ids.get(e.source), target: ids.get(e.target) })))
    };
  }

  // src/web/Commands.tsx
  function Commands({ flow, actions, locate, findOnly, close }) {
    const { models, add } = useStudio();
    const nodes = flow.nodes.map((node, i) => {
      const { data } = node;
      const { name, icon, keywords, tone } = spec(data.kind);
      const model = data.model && models.find((m) => m.id === data.model);
      const detail = model?.name || data.prompt?.trim() || (data.w && data.h ? data.w + " × " + data.h : "") || (data.title ? name : "画布节点 " + (i + 1));
      return { label: data.title || name, detail, icon, tone, keywords: [name, data.kind, keywords, node.id, "定位"].join(" "), run: () => locate([node]) };
    });
    const kinds2 = groups.flatMap(([, keys2]) => keys2.map((kind) => {
      const { name, icon, tone, keywords } = spec(kind);
      return { label: "添加" + name, icon, tone, keywords: kind + " " + (keywords ?? ""), run: () => add(kind) };
    }));
    return /* @__PURE__ */ MatrUI.createElement(CommandPalette, { actions, targets: nodes, kinds: kinds2, findOnly, close });
  }
  function CommandPalette({ actions, targets, kinds: kinds2, findOnly, close }) {
    const tabs2 = kinds2 ? ["全部", "常用操作", "定位节点", "添加节点"] : ["全部", "常用操作", "定位分镜"];
    const [tab, setTab] = useState(findOnly ? 2 : 0);
    const [query, search] = useState("");
    const [index, highlight] = useState(0);
    const input = useRef(null);
    const list = useRef(null);
    const hint = kinds2 ? tab === 2 ? "输入节点名称、模型或提示词…" : "搜索操作、画布节点或要添加的节点…" : tab === 2 ? "输入镜头名、画面、角色或台词…" : "搜索操作、镜头、角色或台词…";
    const terms = query.trim().toLowerCase().split(/\s+/);
    const results = [actions, targets, kinds2 ?? []].flatMap((items, i) => tab && tab !== i + 1 ? [] : items.filter((item) => {
      const match = [item.label, item.key, item.keywords, item.detail].join(" ").toLowerCase();
      return terms.every((term) => match.includes(term));
    }).map((item) => ({ ...item, group: i + 1 })));
    const active = Math.min(index, results.length - 1);
    useEffect(() => {
      list.current?.children[active]?.scrollIntoView({ block: "nearest" });
    }, [active, tab, query]);
    function execute(item) {
      close();
      item.run();
    }
    function changeTab(i) {
      setTab(i);
      highlight(0);
      input.current?.focus();
    }
    return /* @__PURE__ */ MatrUI.createElement(Modal, { title: kinds2 ? "快捷操作" : "漫剧快捷操作", icon: Search, width: 604, close, extra: /* @__PURE__ */ MatrUI.createElement("kbd", null, findOnly ? "Ctrl F" : "Ctrl K") }, /* @__PURE__ */ MatrUI.createElement("div", { className: "command-search" }, /* @__PURE__ */ MatrUI.createElement("label", { className: "search" }, /* @__PURE__ */ MatrUI.createElement(Search, { size: 17 }), /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        ref: input,
        autoFocus: true,
        "aria-label": kinds2 ? "搜索操作与节点" : "搜索操作与分镜",
        role: "combobox",
        "aria-expanded": !!results.length,
        "aria-controls": "command-list",
        "aria-activedescendant": active >= 0 ? "cmd-" + active : void 0,
        placeholder: hint,
        value: query,
        onChange: (e) => {
          search(e.target.value);
          highlight(0);
        },
        onKeyDown: (e) => {
          if (e.nativeEvent.isComposing || e.keyCode === 229) return;
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            if (results.length) highlight((active + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
          } else if (e.key === "Enter" && active >= 0 && !e.repeat) {
            e.preventDefault();
            execute(results[active]);
          }
        }
      }
    ), query && /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "清空搜索", onClick: () => {
      search("");
      changeTab(tab);
    } }, /* @__PURE__ */ MatrUI.createElement(X, { size: 15 }))), /* @__PURE__ */ MatrUI.createElement("div", { className: "command-tabs" }, tabs2.map((title, i) => /* @__PURE__ */ MatrUI.createElement("button", { key: title, "aria-pressed": i === tab, onClick: () => changeTab(i) }, title)), /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }, results.length, " 项"))), /* @__PURE__ */ MatrUI.createElement("div", { className: "command-list", id: "command-list", ref: list, role: "listbox", "aria-label": "可用操作" }, results.map(({ label: label2, icon: Icon, tone, key, detail, group }, i) => /* @__PURE__ */ MatrUI.createElement(
      "button",
      {
        role: "option",
        id: "cmd-" + i,
        key: i,
        tabIndex: -1,
        "aria-selected": active === i,
        className: tone,
        onClick: () => execute(results[i]),
        title: detail || label2
      },
      /* @__PURE__ */ MatrUI.createElement("i", null, /* @__PURE__ */ MatrUI.createElement(Icon, { size: 17 })),
      /* @__PURE__ */ MatrUI.createElement("b", null, label2),
      detail && /* @__PURE__ */ MatrUI.createElement("small", null, detail),
      group === 2 ? /* @__PURE__ */ MatrUI.createElement("span", null, /* @__PURE__ */ MatrUI.createElement(Scan, { size: 13 }), "定位") : group === 3 ? /* @__PURE__ */ MatrUI.createElement("span", null, /* @__PURE__ */ MatrUI.createElement(Plus, { size: 13 }), "添加") : key ? /* @__PURE__ */ MatrUI.createElement("kbd", null, key) : /* @__PURE__ */ MatrUI.createElement(ArrowRight, { size: 15 })
    )), active < 0 && /* @__PURE__ */ MatrUI.createElement("div", { className: "empty" }, /* @__PURE__ */ MatrUI.createElement(Search, { size: 26 }), /* @__PURE__ */ MatrUI.createElement("strong", null, "未找到匹配项"), "尝试其他关键词或切换分类")), /* @__PURE__ */ MatrUI.createElement("div", { className: "command-hints" }, /* @__PURE__ */ MatrUI.createElement("kbd", null, "↑ ↓"), "选择", /* @__PURE__ */ MatrUI.createElement("kbd", null, "Enter"), "执行", /* @__PURE__ */ MatrUI.createElement("kbd", { className: "push" }, "Esc"), "关闭"));
  }

  // src/web/PromptEditor.tsx
  var suggestions = {
    positive: ["anime style", "cinematic lighting", "film grain", "soft sunlight", "wide angle", "4K", "depth of field"],
    negative: ["low quality", "blurry", "noise", "watermark", "bad anatomy", "overexposed"]
  };
  var selection = (el) => el.value.slice(el.selectionStart, el.selectionEnd);
  function words(value, options) {
    const matches = /* @__PURE__ */ new Map();
    for (const match of value.matchAll(/[^,，\n]+/g)) {
      const text3 = match[0].trim();
      if (!options.includes(text3) || matches.has(text3)) continue;
      let start = match.index, end = start + match[0].length;
      if (start > 0 && value[start - 1] !== "\n") start--;
      else if (/[,，]/.test(value[end] ?? "")) {
        start += match[0].indexOf(text3);
        end++;
        while (/[ \t]/.test(value[end] ?? "")) end++;
      }
      matches.set(text3, [start, end]);
      if (matches.size === options.length) break;
    }
    return matches;
  }
  function separator(before, after) {
    if (!before.trim() || !after.trim() || /^[ \t]*[,，\n]/.test(after)) return "";
    if (before.endsWith(",") && !after.startsWith(" ")) return " ";
    if (/[,，\n][ \t]*$/.test(before)) return "";
    return /^[ \t]/.test(after) ? "," : ", ";
  }
  function PromptEditor({ node, close, apply }) {
    const { kind, prompt = "" } = node.data;
    const initial = prompt.replace(/\r\n?/g, "\n");
    const { name, icon } = spec(kind);
    const group = kind === "positive" || kind === "negative" ? kind : null;
    const field = useRef(null);
    const [value, edit] = useState(initial);
    const [selected, select] = useState("");
    const [snippets, setSnippets] = useState(() => {
      const stored = group && read("promptSnippets", {})[group];
      return Array.isArray(stored) ? [...new Set(stored.filter((s) => typeof s === "string" && s.trim()))] : [];
    });
    const [removed, setRemoved] = useState();
    const [saving, setSaving] = useState(false);
    const candidate = (selected || value).trim();
    const saved = snippets.includes(candidate);
    const active = group && !selected ? words(value, suggestions[group]) : void 0;
    const tooLong = group && value.length * 3 > 32768 && new TextEncoder().encode(value).length > 32768;
    useEffect(() => {
      const el = field.current;
      el.setSelectionRange(el.value.length, el.value.length);
      const track2 = () => select(selection(el));
      el.addEventListener("selectionchange", track2);
      return () => el.removeEventListener("selectionchange", track2);
    }, []);
    function applyText() {
      if (value === initial) close();
      else apply(value);
    }
    useEffect(() => {
      function keys2(e) {
        if (e.defaultPrevented || e.isComposing || e.keyCode === 229) return;
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          if (!e.repeat) applyText();
        }
      }
      window.addEventListener("keydown", keys2);
      return () => window.removeEventListener("keydown", keys2);
    });
    function replace(start, end, text3) {
      const el = field.current;
      el.focus();
      el.setSelectionRange(start, end);
      if (!document.execCommand(text3 ? "insertText" : "delete", false, text3)) el.setRangeText(text3, start, end, "end");
      edit(el.value);
      select("");
    }
    function insert(text3) {
      const { selectionStart: start, selectionEnd: end } = field.current;
      if (start !== end) return replace(start, end, text3);
      const before = value.slice(0, start), after = value.slice(end);
      const left = separator(before, text3);
      const from = left === ", " ? before.trimEnd().length : start;
      replace(from, end, left + text3 + separator(text3, after));
    }
    async function save2(next, deleted) {
      if (!group || saving) return;
      setSaving(true);
      const ok = await write("promptSnippets", { ...read("promptSnippets", {}), [group]: next });
      setSaving(false);
      if (!ok) return;
      setSnippets(next);
      setRemoved(deleted);
    }
    function saveText() {
      const el = field.current;
      const text3 = (selection(el) || el.value).trim();
      if (text3 && !snippets.includes(text3)) void save2([text3, ...snippets]);
    }
    async function copy() {
      try {
        const text3 = selection(field.current);
        await navigator.clipboard.writeText(text3 || value);
        notify(text3 ? "已复制选中文本" : "已复制全文");
      } catch {
        notify("请选中文本后按 Ctrl+C 复制");
      }
    }
    return /* @__PURE__ */ MatrUI.createElement(Modal, { title: name, icon, width: 680, close }, /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-body prompt-editor" }, /* @__PURE__ */ MatrUI.createElement(
      "textarea",
      {
        className: "big-prompt",
        "aria-label": name,
        value,
        ref: field,
        autoFocus: true,
        spellCheck: false,
        placeholder: kind === "note" ? "记录创作想法…" : group ? "输入" + name + "…" : "输入文本…",
        onChange: (e) => edit(e.target.value),
        onSelect: (e) => select(selection(e.currentTarget))
      }
    ), /* @__PURE__ */ MatrUI.createElement("div", { className: "prompt-actions" }, /* @__PURE__ */ MatrUI.createElement("span", { className: "hint" }, value.length, " 字符", selected && " · 已选 " + selected.length), /* @__PURE__ */ MatrUI.createElement("button", { className: "push", disabled: value === initial, onClick: () => replace(0, value.length, initial) }, /* @__PURE__ */ MatrUI.createElement(RotateCcw, { size: 14 }), "还原"), /* @__PURE__ */ MatrUI.createElement("button", { disabled: !value, onClick: copy }, /* @__PURE__ */ MatrUI.createElement(Copy, { size: 14 }), selected ? "复制选区" : "复制全文")), tooLong && /* @__PURE__ */ MatrUI.createElement("p", { className: "prompt-warning", role: "status" }, "超出本地推理的 32 KB 限制，请在运行前精简提示词。"), group && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("div", { className: "prompt-words " + group }, suggestions[group].map((text3) => {
      const range = active?.get(text3);
      return /* @__PURE__ */ MatrUI.createElement(
        "button",
        {
          key: text3,
          "aria-pressed": !!range,
          title: (range ? "移除" : selected ? "替换选区为" : "在光标处插入") + text3,
          onClick: () => range ? replace(...range, "") : insert(text3)
        },
        range ? /* @__PURE__ */ MatrUI.createElement(Check, { size: 13 }) : /* @__PURE__ */ MatrUI.createElement(Plus, { size: 13 }),
        text3
      );
    })), /* @__PURE__ */ MatrUI.createElement("div", { className: "snippet-heading" }, /* @__PURE__ */ MatrUI.createElement("strong", null, "常用片段"), removed && /* @__PURE__ */ MatrUI.createElement("button", { disabled: saving, title: "恢复片段 " + removed.text, onClick: () => save2([
      ...snippets.slice(0, removed.index),
      removed.text,
      ...snippets.slice(removed.index)
    ]) }, /* @__PURE__ */ MatrUI.createElement(Undo2, { size: 14 }), "撤销删除"), /* @__PURE__ */ MatrUI.createElement(
      "button",
      {
        className: "push",
        disabled: !candidate || saving || saved,
        title: "片段仅保存在本机",
        onClick: saveText
      },
      saved ? /* @__PURE__ */ MatrUI.createElement(Check, { size: 15 }) : /* @__PURE__ */ MatrUI.createElement(Plus, { size: 15 }),
      saved ? "已保存" : selected ? "保存选区" : "保存全文"
    )), !snippets.length ? /* @__PURE__ */ MatrUI.createElement("p", { className: "hint" }, "选中常用的", group === "positive" ? "正向" : "负向", "提示词，保存后可在本机复用。") : /* @__PURE__ */ MatrUI.createElement("div", { className: "prompt-snippets" }, snippets.map((text3, index) => /* @__PURE__ */ MatrUI.createElement("div", { key: text3 }, /* @__PURE__ */ MatrUI.createElement("button", { title: text3, onClick: () => insert(text3) }, text3), /* @__PURE__ */ MatrUI.createElement(
      "button",
      {
        title: "删除片段",
        "aria-label": "删除片段 " + text3,
        disabled: saving,
        onClick: () => save2(snippets.filter((s) => s !== text3), { text: text3, index })
      },
      /* @__PURE__ */ MatrUI.createElement(X, { size: 14 })
    )))))), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-foot prompt-footer" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: close }, "取消"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", "aria-keyshortcuts": "Control+Enter", onClick: applyText }, "应用", /* @__PURE__ */ MatrUI.createElement("kbd", { "aria-hidden": true }, "Ctrl + Enter"))));
  }

  // src/web/story.ts
  var soundtrack = { file: "@tide", name: "海风来信 · 钢琴与弦乐" };
  var transitions = { cut: "直接切换", dissolve: "叠化", fade: "淡黑", wipe: "擦除", slide: "推入" };
  var storyLimits = {
    name: 60,
    title: 60,
    cast: 2e3,
    style: 1e3,
    scene: 4e3,
    speaker: 40,
    dialogue: 1e3,
    shots: 120,
    seconds: 120
  };
  function blankShot() {
    return { id: uid(), title: "", scene: "", speaker: "", dialogue: "", seconds: 4 };
  }
  function blankStory() {
    return { name: "未命名漫剧", ratio: "16:9", cast: "", style: "", shots: [blankShot()] };
  }
  function sampleStory() {
    return {
      name: "海风来信",
      ratio: "16:9",
      music: soundtrack,
      musicLevel: 35,
      roles: [{ speaker: "阿澄", voice: "", rate: 0.92 }, { speaker: "小时候的阿澄", voice: "", rate: 1.08 }],
      cast: "阿澄，24 岁，齐下巴的黑短发，红色防风衣，白色有线耳机",
      style: "手绘动画，盛夏的蓝绿色海岸，明亮的云影，细腻的逆光",
      shots: [
        {
          id: uid(),
          title: "晴空下的来信",
          file: "@sea",
          seconds: 4,
          speaker: "阿澄",
          scene: "海岸全景，晴空下白云舒展，细浪把阳光推向岸边，空镜",
          dialogue: "海风送来了十年前的信。"
        },
        {
          id: uid(),
          title: "风中回眸",
          file: "@coast",
          seconds: 5,
          speaker: "小时候的阿澄",
          transition: "dissolve",
          transitionMs: 600,
          blurEdges: true,
          scene: "半身近景，红衣的阿澄在海边回眸，风吹起黑短发，耳机线轻晃",
          dialogue: "长大以后，你还会回来看海吗？"
        },
        {
          id: uid(),
          title: "纸船捎去回信",
          file: "@letter",
          seconds: 4,
          speaker: "阿澄",
          transition: "wipe",
          transitionMs: 500,
          scene: "背影中景，阿澄的红色衣角迎风扬起，一只白纸船从她手中飞向远处的灯塔",
          dialogue: "我把“会呀”折成了一只纸船。"
        }
      ]
    };
  }
  function shotPrompt(story, shot) {
    return [story.cast, story.style, shot.scene].map((text3) => text3.trim()).filter(Boolean).join("\n");
  }
  function record(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
  function text(value, limit2, label2) {
    if (typeof value !== "string" || value.includes("\0")) throw Error(label2 + "应为有效文本");
    if (value.length > limit2) throw Error(label2 + "不能超过 " + limit2 + " 个字符");
    return value;
  }
  function duration(value, label2) {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > storyLimits.seconds)
      throw Error(label2 + "时长应为 1 至 " + storyLimits.seconds + " 的整数秒");
    return value;
  }
  function bounded(value, min, max, label2) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max)
      throw Error(label2 + "应在 " + min + " 至 " + max + " 之间");
    return value;
  }
  function flag(value, label2) {
    if (typeof value !== "boolean") throw Error(label2 + "格式错误");
    return value;
  }
  function audioFile(value, label2, theme = false) {
    if (!record(value) || typeof value.file !== "string") throw Error(label2 + "无效");
    if (theme && value.file === soundtrack.file) return soundtrack;
    if (!/^matr_audio_[a-f0-9]{32}\.(wav|mp3|m4a|ogg|flac)$/.test(value.file)) throw Error(label2 + "文件名无效");
    return { file: value.file, name: text(value.name, 255, label2 + "名称") };
  }
  function soundSettings(raw) {
    const extra = {};
    if (raw.music !== void 0) extra.music = audioFile(raw.music, "背景音乐", true);
    if (raw.musicLevel !== void 0) extra.musicLevel = bounded(raw.musicLevel, 0, 100, "音乐音量");
    if (raw.ducking !== void 0) extra.ducking = flag(raw.ducking, "自动压低");
    if (raw.loopMusic !== void 0) extra.loopMusic = flag(raw.loopMusic, "循环播放");
    if (raw.roles !== void 0) {
      if (!Array.isArray(raw.roles) || raw.roles.length > storyLimits.shots) throw Error("角色音色列表无效");
      const names2 = /* @__PURE__ */ new Set();
      extra.roles = raw.roles.map((r) => {
        if (!record(r)) throw Error("角色音色无效");
        const speaker = text(r.speaker, storyLimits.speaker, "角色名").trim();
        if (names2.has(speaker)) throw Error("角色音色重复");
        names2.add(speaker);
        return { speaker, voice: text(r.voice, 512, "音色"), rate: bounded(r.rate, 0.6, 1.6, "语速") };
      });
    }
    return extra;
  }
  function content(value, label2) {
    return {
      scene: text(value.scene, storyLimits.scene, label2 + "画面描述"),
      speaker: text(value.speaker, storyLimits.speaker, label2 + "角色名"),
      dialogue: text(value.dialogue, storyLimits.dialogue, label2 + "台词"),
      seconds: duration(value.seconds, label2)
    };
  }
  function mediaFile(file) {
    return file === "@coast" || file === "@sea" || file === "@letter" || typeof file === "string" && file.length <= 255 && /^matr_[A-Za-z0-9_-]+\.(png|jpg|jpeg|webp|webm|mp4)$/.test(file);
  }
  function readStory(raw) {
    if (!record(raw) || raw.version !== 1 || !record(raw.story)) throw Error("请选择版本 1 的漫剧工程文件");
    const { name, ratio, cast, style, shots } = raw.story;
    if (ratio !== "16:9" && ratio !== "9:16" && ratio !== "1:1") throw Error("漫剧画幅应为 16:9、9:16 或 1:1");
    if (!Array.isArray(shots) || !shots.length || shots.length > storyLimits.shots)
      throw Error("每部漫剧应包含 1 至 " + storyLimits.shots + " 个镜头");
    const ids = /* @__PURE__ */ new Set();
    return {
      name: text(name, storyLimits.name, "漫剧名"),
      ratio,
      cast: text(cast, storyLimits.cast, "角色设定"),
      style: text(style, storyLimits.style, "画风"),
      ...soundSettings(raw.story),
      shots: Array.from(shots, (shot, i) => {
        const label2 = "第 " + (i + 1) + " 镜的";
        if (!record(shot) || typeof shot.id !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(shot.id) || ids.has(shot.id))
          throw Error(label2 + "编号无效或重复");
        ids.add(shot.id);
        const result = { id: shot.id, title: text(shot.title, storyLimits.title, label2 + "标题"), ...content(shot, label2) };
        if (shot.recording !== void 0) result.recording = audioFile(shot.recording, label2 + "配音");
        if (shot.volume !== void 0) result.volume = bounded(shot.volume, 0, 100, label2 + "音量");
        if (shot.muted !== void 0) result.muted = flag(shot.muted, label2 + "静音");
        if (shot.blurEdges !== void 0) result.blurEdges = flag(shot.blurEdges, label2 + "图片填边");
        if (shot.transition !== void 0) {
          if (typeof shot.transition !== "string" || !Object.hasOwn(transitions, shot.transition)) throw Error(label2 + "转场无效");
          result.transition = shot.transition;
        }
        if (shot.transitionMs !== void 0) result.transitionMs = bounded(shot.transitionMs, 100, 1e3, label2 + "转场时长");
        if (shot.file !== void 0) {
          if (!mediaFile(shot.file)) throw Error(label2 + "素材名称无效，请使用作品库中的文件名");
          result.file = shot.file;
        }
        return result;
      })
    };
  }
  function parseScript(script) {
    const shots = [];
    for (const [i, raw] of script.split(/\r\n?|\n/).entries()) {
      if (!raw.trim()) continue;
      const label2 = "第 " + (i + 1) + " 行的";
      if (shots.length >= storyLimits.shots) throw Error(label2 + "镜头超出 " + storyLimits.shots + " 镜上限");
      const columns = raw.split(/[|｜]/).map((s) => s.trim());
      if (columns.length !== 1 && columns.length !== 3 && columns.length !== 4)
        throw Error(label2 + "格式有误，请填写画面，或使用“画面 | 角色 | 台词 | 秒数”");
      const [scene, speaker = "", dialogue = "", time2] = columns;
      if (!scene) throw Error(label2 + "画面描述不能为空");
      const shot = blankShot();
      const seconds = time2 ? /^\d+$/.test(time2) ? Number(time2) : NaN : shot.seconds;
      shots.push({ ...shot, ...content({ scene, speaker, dialogue, seconds }, label2) });
    }
    if (!shots.length) throw Error("请至少填写一行画面描述");
    return shots;
  }
  function timestamp(seconds) {
    const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
    return parts.map((n) => String(n).padStart(2, "0")).join(":") + ",000";
  }
  function storySrt(story) {
    let time2 = 0;
    const cues = [];
    for (const shot of story.shots) {
      const start = time2;
      time2 += shot.seconds;
      const lines = shot.dialogue.split(/\r\n?|\n/).map((line) => line.trim()).filter(Boolean);
      if (!lines.length) continue;
      const speaker = shot.speaker.trim().replace(/[\r\n]+/g, " ");
      if (speaker) lines[0] = speaker + "：" + lines[0];
      cues.push([cues.length + 1, timestamp(start) + " --> " + timestamp(time2), ...lines, ""].join("\r\n"));
    }
    return cues.join("\r\n");
  }
  function dimensions(ratio, mode, w, h, batch) {
    const [x, y] = ratio.split(":").map(Number);
    const step2 = mode === "video" ? 32 : 8;
    const lower = Math.ceil(64 / (Math.min(x, y) * step2));
    const pixelLimit = 16777216 / (mode === "image" ? batch : 1);
    const upper = Math.floor(Math.min(4096 / Math.max(x, y), Math.sqrt(pixelLimit / (x * y))) / step2);
    const closest = Math.round(Math.sqrt(w * h / (x * y)) / step2);
    const scale = Math.max(lower, Math.min(closest, upper)) * step2;
    return { w: x * scale, h: y * scale };
  }
  function storyboardFlow(story, shot, mode, flow) {
    if (!shot.scene.trim()) throw Error("请先填写该镜头的画面描述");
    const { preview, sampler, positive, size } = activeBranch(flow, mode);
    const video = mode === "video";
    const sizeName = video ? "视频参数" : "图像尺寸";
    const linked = (src, target, port) => flow.edges.some((e) => e.source === src && e.target === target && e.targetHandle === "in-" + port);
    if (!preview || flow.nodes.filter((n) => n.data.kind === preview.data.kind).length !== 1)
      throw Error("请在" + (video ? "生视频" : "生图") + "画布中保留一个预览节点");
    if (!sampler || !linked(sampler.id, preview.id, mode)) throw Error("请先将采样器连接到预览节点");
    if (!positive || !linked(positive.id, sampler.id, "positive")) throw Error("请先将正向提示词连接到采样器");
    if (!size || !linked(size.id, sampler.id, "latent")) throw Error("请先将" + sizeName + "连接到采样器");
    const output2 = dimensions(story.ratio, mode, size.data.w, size.data.h, size.data.batch ?? 1);
    const timing = video ? { seconds: duration(shot.seconds, "镜头") } : {};
    return { ...flow, nodes: flow.nodes.map((node) => {
      if (node === positive) return { ...node, data: { ...node.data, prompt: shotPrompt(story, shot) } };
      if (node === size) return { ...node, data: { ...node.data, ...output2, ...timing } };
      return node;
    }) };
  }

  // src/web/StoryDialogs.tsx
  var samples = [
    { file: "@sea", url: media.video, mode: "video", name: "晴空海岸" },
    { file: "@coast", url: media.image, mode: "image", name: "夏日海风" },
    { file: "@letter", url: "letter.png", mode: "image", name: "飞向灯塔" }
  ];
  function footage(products) {
    return new Map([...products.map((product) => ({ ...product, name: product.file })), ...samples].map((item) => [item.file, item]));
  }
  function ChooseFootage({ close, apply, current, importFile, busy }) {
    const { products, starred } = useStudio();
    const [query, search] = useState("");
    const [limit2, more] = useState(24);
    const [filter, select] = useState(products.length ? "全部" : "示例");
    const pool = filter === "示例" ? samples : products.map((item) => ({ ...item, name: item.file }));
    const items = pool.filter((item) => item.name.toLowerCase().includes(query.toLowerCase().trim()) && (filter === "全部" || filter === "示例" || filter === "收藏" && starred[item.file] || filter === "图像" && item.mode === "image" || filter === "视频" && item.mode === "video"));
    return /* @__PURE__ */ MatrUI.createElement(Modal, { title: "选择分镜素材", width: 800, close, icon: Images }, /* @__PURE__ */ MatrUI.createElement("div", { className: "result-bar" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "result-filter" }, ["全部", "图像", "视频", "收藏", "示例"].map((label2) => /* @__PURE__ */ MatrUI.createElement("button", { key: label2, "aria-pressed": filter === label2, onClick: () => {
      select(label2);
      more(24);
    } }, label2))), /* @__PURE__ */ MatrUI.createElement("label", { className: "search" }, /* @__PURE__ */ MatrUI.createElement(Search, { size: 15 }), /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        placeholder: "搜索文件名",
        "aria-label": "搜索素材",
        value: query,
        onChange: (e) => {
          search(e.target.value);
          more(24);
        }
      }
    )), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: busy, onClick: importFile }, /* @__PURE__ */ MatrUI.createElement(Upload, { size: 15 }), busy ? "导入中…" : "导入本地素材")), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-body" }, !items.length && /* @__PURE__ */ MatrUI.createElement("div", { className: "empty" }, /* @__PURE__ */ MatrUI.createElement(Images, { size: 28 }), /* @__PURE__ */ MatrUI.createElement("strong", null, "暂无匹配素材"), "可导入本地图片或视频，也可先用示例编排。"), /* @__PURE__ */ MatrUI.createElement("div", { className: "footage-grid" }, items.slice(0, limit2).map((item) => {
      const Icon = item.mode === "image" ? Image2 : Film;
      return /* @__PURE__ */ MatrUI.createElement("button", { key: item.file, title: item.name, disabled: busy, "aria-pressed": item.file === current, onClick: () => apply(item.file) }, item.mode === "image" ? /* @__PURE__ */ MatrUI.createElement("img", { loading: "lazy", alt: "", src: item.url }) : /* @__PURE__ */ MatrUI.createElement("video", { muted: true, preload: "metadata", src: item.url }), /* @__PURE__ */ MatrUI.createElement("span", null, /* @__PURE__ */ MatrUI.createElement(Icon, { size: 15 }), /* @__PURE__ */ MatrUI.createElement("b", null, item.name), starred[item.file] && /* @__PURE__ */ MatrUI.createElement(Heart, { size: 13, fill: "#ef6076", color: "#ef6076" }), item.file === current && /* @__PURE__ */ MatrUI.createElement(Check, { size: 15 })));
    })), items.length > limit2 && /* @__PURE__ */ MatrUI.createElement("button", { className: "btn result-more", onClick: () => more(limit2 + 24) }, "查看更多 · 还有 ", items.length - limit2, " 件")), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ MatrUI.createElement("span", { className: "hint" }, "本地素材将复制到作品库。支持 PNG、JPEG、WebP、WebM 和 MP4。"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", onClick: close }, "取消")));
  }
  function ScriptDialog({ close, append, room }) {
    const [text3, edit] = useState("");
    const [error, warn] = useState("");
    function submit() {
      try {
        const items = parseScript(text3);
        if (items.length > room) throw Error("本剧最多 " + storyLimits.shots + " 镜，还能加入 " + room + " 镜");
        append(items);
        close();
      } catch (e) {
        warn(e.message);
      }
    }
    return /* @__PURE__ */ MatrUI.createElement(Modal, { title: "从剧本拆分分镜", icon: TextQuote, close, width: 680 }, /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-body script-dialog" }, /* @__PURE__ */ MatrUI.createElement("p", null, "每行一个镜头，可只写画面，或用竖线分隔画面、角色、台词和秒数。"), /* @__PURE__ */ MatrUI.createElement(
      "textarea",
      {
        spellCheck: false,
        className: "big-prompt",
        autoFocus: true,
        value: text3,
        "aria-label": "剧本",
        placeholder: "远景，潮水缓缓退去 | 旁白 | 那年夏天，海寄来一封信。 | 4\n特写，女孩捡起沙滩上的纸船",
        onChange: (e) => {
          edit(e.target.value);
          warn("");
        },
        onKeyDown: (e) => {
          if (e.ctrlKey && e.key === "Enter" && !e.nativeEvent.isComposing && !e.repeat) submit();
        }
      }
    ), error && /* @__PURE__ */ MatrUI.createElement("p", { role: "alert" }, error)), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ MatrUI.createElement("span", { className: "hint" }, room === storyLimits.shots ? "从第一镜开始" : "插入当前镜头之后", " · 未填时长默认 4 秒"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", onClick: close }, "取消"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", disabled: !text3.trim(), onClick: submit }, "插入分镜")));
  }
  function RenderDialog({ mp4, progress, cancel }) {
    return /* @__PURE__ */ MatrUI.createElement(Modal, { title: mp4 ? "导出有声 MP4" : "导出静音 WebM", icon: FileVideo, width: 450, close: cancel }, /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-body export-story" }, /* @__PURE__ */ MatrUI.createElement("p", null, mp4 ? "正在逐帧合成画面、转场与字幕，并混合配音和背景音乐。输出 H.264 视频与 AAC 双声道音频。" : "正在按分镜时长实时合成并嵌入字幕。请保持窗口可见。", "关闭此对话框将取消导出。"), /* @__PURE__ */ MatrUI.createElement("div", { className: "flex" }, /* @__PURE__ */ MatrUI.createElement("progress", { value: progress, max: 100 }), /* @__PURE__ */ MatrUI.createElement("strong", null, progress, "%"))), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: cancel }, "取消导出")));
  }

  // src/web/mix.ts
  var sampleRate = 48e3;
  var fps = 24;
  var frameLength = sampleRate / fps;
  var roleFor = (story, shot) => {
    const speaker = shot.speaker.trim();
    return story.roles?.find((r) => r.speaker === speaker) ?? { speaker, voice: "", rate: 1 };
  };
  function updateRole(story, role) {
    const speakers2 = new Set(story.shots.map((s) => s.speaker.trim()));
    return [...(story.roles ?? []).filter((r) => r.speaker !== role.speaker && speakers2.has(r.speaker)), role];
  }
  var voiced = (s) => !s.muted && s.volume !== 0 && !!(s.recording || s.dialogue.trim());
  var scored = (s) => !!s.music && s.musicLevel !== 0;
  var audible = (story) => scored(story) || story.shots.some(voiced);
  function transitionAt(shot, time2) {
    const mode = shot.transition ?? "cut";
    const f = Math.max(0, Math.min(1, time2 * 1e3 / (shot.transitionMs ?? 500)));
    const t = f * f * (3 - 2 * f);
    return {
      opacity: mode === "dissolve" ? t : mode === "fade" ? Math.max(0, t * 2 - 1) : 1,
      prevOpacity: mode === "fade" ? Math.max(0, 1 - t * 2) : 1,
      x: mode === "slide" ? 1 - t : 0,
      clip: mode === "wipe" ? 1 - t : 0,
      active: mode !== "cut" && f < 1
    };
  }
  var clamp = (v) => Math.max(0, Math.min(1, v));
  function limit(v) {
    return Math.abs(v) < 0.85 ? v : Math.sign(v) * (0.85 + 0.15 * Math.tanh((Math.abs(v) - 0.85) / 0.15));
  }
  function mixShot(story, index, { voice, music }) {
    const shot = story.shots[index];
    const start = story.shots.slice(0, index).reduce((n, s) => n + s.seconds, 0) * sampleRate;
    const length = shot.seconds * sampleRate, total = story.shots.reduce((n, s) => n + s.seconds, 0) * sampleRate;
    const vl = voiced(shot) && voice ? voice[0].length : 0;
    const ml = scored(story) && music ? music[0].length : 0;
    const scoreEnd = story.loopMusic === false ? Math.min(ml, total) : total;
    const voiceGain = (shot.volume ?? 100) / 100, musicGain = (story.musicLevel ?? 30) / 100;
    const delay = Math.min(0.12 * sampleRate, Math.max(0, Math.floor((length - vl) / 2)));
    const end = Math.min(delay + vl, length);
    return function fill(offset, l, r) {
      for (let j = 0; j < l.length; j++) {
        const i = offset + j, absolute = start + i, vi = i - delay;
        let left = 0, right = 0;
        if (voice && vi >= 0 && i < end) {
          const gain = voiceGain * clamp(Math.min(vi, end - i) / (sampleRate * 8e-3));
          left = voice[0][vi] * gain;
          right = voice[1][vi] * gain;
        }
        if (music && ml && absolute < scoreEnd) {
          const mi = absolute % ml;
          const duck = vl && story.ducking !== false ? 1 - 0.62 * clamp(Math.min(1 + vi / (0.1 * sampleRate), 1 + (end - i) / (0.26 * sampleRate), i / (0.04 * sampleRate), (length - i) / (0.06 * sampleRate))) : 1;
          const edge = clamp(Math.min(mi, ml - mi) / (0.012 * sampleRate));
          const gain = musicGain * duck * edge * clamp(Math.min(absolute / (0.12 * sampleRate), (scoreEnd - absolute) / (0.5 * sampleRate)));
          left += music[0][mi] * gain;
          right += music[1][mi] * gain;
        }
        l[j] = limit(left);
        r[j] = limit(right);
      }
    };
  }

  // src/web/sound.ts
  var installed;
  function voices() {
    return installed ??= native("voices").catch((e) => {
      installed = void 0;
      throw e;
    });
  }
  function autoVoice(story, shot, list) {
    const lang = /[\u3400-\u9fff]/.test(shot.dialogue) ? "zh-" : "en-";
    const available2 = list.filter((v) => v.language.startsWith(lang));
    const actors = Array.from(new Set(story.shots.map((s) => s.speaker.trim()))).sort((a, b) => a.localeCompare(b, "zh-CN"));
    const index = actors.indexOf(shot.speaker.trim());
    return available2.length ? available2[index % available2.length] : void 0;
  }
  var decoded = /* @__PURE__ */ new Map();
  var loading = /* @__PURE__ */ new Map();
  var decoder;
  async function decode(key, read2) {
    const cached = decoded.get(key);
    if (cached) {
      decoded.delete(key);
      decoded.set(key, cached);
      return cached;
    }
    const flight = loading.get(key);
    if (flight) return flight;
    const pending2 = (async () => {
      const bytes = await read2();
      decoder ??= new OfflineAudioContext(2, 128, sampleRate);
      const buffer = await decoder.decodeAudioData(bytes).catch(() => {
        throw Error("无法解码音频，请检查文件或改用 WAV 格式");
      });
      if (!buffer.length || buffer.numberOfChannels > 2) throw Error("请使用有效的单声道或双声道音频");
      const size = (b) => b.length * b.numberOfChannels * 4;
      const limit2 = 128 * 1024 * 1024;
      let total = size(buffer);
      if (total <= limit2) {
        for (const b of decoded.values()) total += size(b);
        for (const [k, b] of decoded) {
          if (total <= limit2) break;
          decoded.delete(k);
          total -= size(b);
        }
        decoded.set(key, buffer);
      }
      return buffer;
    })();
    loading.set(key, pending2);
    try {
      return await pending2;
    } finally {
      loading.delete(key);
    }
  }
  function imported({ file, name }) {
    return decode(file, async () => {
      const url = file === "@tide" ? "/tide.wav" : "/audio/" + encodeURIComponent(file);
      const response = await fetch(url);
      if (!response.ok) throw Error("音频「" + name + "」缺失或无效，请重新导入");
      return response.arrayBuffer();
    });
  }
  async function voiceLine(story, shot) {
    if (shot.recording) return imported(shot.recording);
    const role = roleFor(story, shot), text3 = shot.dialogue.trim();
    if (!text3) throw Error("请先输入台词或导入配音");
    const voice = role.voice || autoVoice(story, shot, await voices())?.id || "";
    const request = { voice, text: text3, rate: role.rate };
    return decode(JSON.stringify(request), async () => {
      const { data } = await native("synthesize", request);
      return Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer;
    });
  }
  function channels(b) {
    return [b.getChannelData(0), b.getChannelData(b.numberOfChannels - 1)];
  }
  async function getScore(story) {
    return scored(story) ? channels(await imported(story.music)) : void 0;
  }
  async function lineTracks(story, index, music) {
    const shot = story.shots[index];
    if (!voiced(shot)) return { music };
    try {
      const clip = await voiceLine(story, shot);
      if (clip.duration > shot.seconds + 1e-3) {
        const tip = clip.duration <= 120 ? "请把时长调到 " + Math.ceil(clip.duration) + " 秒或更长" : "请拆分台词或缩短录音";
        throw Error("配音长 " + clip.duration.toFixed(2) + " 秒，" + tip);
      }
      return { music, voice: channels(clip) };
    } catch (e) {
      throw Error("第 " + (index + 1) + " 镜" + e.message);
    }
  }
  var output;
  function speakers() {
    output ??= new AudioContext({ sampleRate });
    if (output.state === "suspended") void output.resume();
    return output;
  }
  function playClip(ctx, buffer, offset, volume = 1) {
    const node = ctx.createBufferSource(), gain = ctx.createGain();
    node.buffer = buffer;
    gain.gain.value = volume;
    node.connect(gain).connect(ctx.destination);
    node.start(0, offset);
    return node;
  }
  async function previewClip(story, index, offset, signal) {
    const ctx = speakers();
    const music = await getScore(story);
    if (signal.aborted) return;
    const tracks = await lineTracks(story, index, music);
    if (signal.aborted) return;
    const next = story.shots[index + 1];
    if (next && voiced(next)) void voiceLine(story, next).catch(() => {
    });
    if (!tracks.voice && !tracks.music) return;
    const buffer = ctx.createBuffer(2, story.shots[index].seconds * sampleRate, sampleRate);
    mixShot(story, index, tracks)(0, ...channels(buffer));
    const node = playClip(ctx, buffer, offset);
    signal.addEventListener("abort", () => node.stop(), { once: true });
  }

  // src/web/mp4.ts
  var fps2 = 24;
  var rate = 48e3;
  var step = rate / fps2;
  var aacSamples = 1024;
  var audioBitrate = 192e3;
  var blockSize = 256 * 1024;
  function join(...parts) {
    const bytes = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const part of parts) {
      bytes.set(part, at);
      at += part.length;
    }
    return bytes;
  }
  function table(values) {
    const bytes = new Uint8Array(values.length * 4);
    const view = new DataView(bytes.buffer);
    values.forEach((value, i) => view.setUint32(i * 4, value));
    return bytes;
  }
  var words2 = (...values) => table(values);
  var text2 = (value) => new TextEncoder().encode(value);
  var box = (name, ...parts) => join(words2(parts.reduce((n, p) => n + p.length, 8)), text2(name), ...parts);
  var full = (name, ...parts) => box(name, words2(0), ...parts);
  var matrix = words2(65536, 0, 0, 0, 65536, 0, 0, 0, 1073741824);
  var ftyp = box("ftyp", text2("isom"), words2(512), text2("isomiso2avc1mp41"));
  function avc1(width, height, config) {
    return box(
      "avc1",
      words2(0, 1),
      new Uint8Array(16),
      words2(width << 16 | height, 4718592, 4718592, 0),
      Uint8Array.of(0, 1),
      new Uint8Array(32),
      words2(1638399),
      box("avcC", config)
    );
  }
  function mp4a(config) {
    function descriptor(tag, ...parts) {
      const data = join(...parts);
      if (data.length >= 128) throw Error("不支持此 AAC 编码配置");
      return join(Uint8Array.of(tag, data.length), data);
    }
    const decoder2 = descriptor(4, Uint8Array.of(64, 21, 0, 16, 0), words2(audioBitrate, audioBitrate), descriptor(5, config));
    const es = descriptor(3, Uint8Array.of(0, 2, 0), decoder2, descriptor(6, Uint8Array.of(2)));
    return box("mp4a", words2(0, 1, 0, 0, 131088, 0, rate << 16), full("esds", es));
  }
  var Track = class {
    config;
    sizes = [];
    offsets = [];
    keys = [];
    describe(config) {
      if (!config) return;
      const bytes = ArrayBuffer.isView(config) ? new Uint8Array(config.buffer, config.byteOffset, config.byteLength) : new Uint8Array(config);
      if (!this.config) this.config = bytes.slice();
      else if (this.config.length !== bytes.length || bytes.some((n, i) => n !== this.config[i])) throw Error("导出过程中编码格式发生变化");
    }
  };
  function track(t, duration2, width = 0, height = 0) {
    const video = width > 0, id2 = video ? 1 : 2, delta = video ? step : aacSamples;
    const count = t.sizes.length;
    if (!t.config?.length || count !== Math.ceil(duration2 / delta) || video && t.keys[0] !== 1)
      throw Error((video ? "视频" : "音频") + "帧不完整，请检查 WebView2 编码支持");
    const tkhd = box("tkhd", words2(7, 0, 0, id2, 0, duration2, 0, 0, 0, video ? 0 : 16777216), matrix, words2(width << 16, height << 16));
    const mdhd = full("mdhd", words2(0, 0, rate, duration2, 1438908416));
    const hdlr = full("hdlr", words2(0), text2(video ? "vide" : "soun"), words2(0, 0, 0), text2(video ? "Video\0" : "Sound\0"));
    const header = video ? box("vmhd", words2(1, 0, 0)) : full("smhd", words2(0));
    const dinf = box("dinf", full("dref", words2(1), box("url ", words2(1))));
    const stsd = full("stsd", words2(1), video ? avc1(width, height, t.config) : mp4a(t.config));
    const tail = duration2 % delta;
    const stts = full("stts", tail ? words2(2, count - 1, delta, 1, tail) : words2(1, count, delta));
    const sync = video ? full("stss", words2(t.keys.length), table(t.keys)) : new Uint8Array();
    const stbl = box(
      "stbl",
      stsd,
      stts,
      sync,
      full("stsc", words2(1, 1, 1, 1)),
      full("stsz", words2(0, count), table(t.sizes)),
      full("stco", words2(count), table(t.offsets))
    );
    return box("trak", tkhd, box("mdia", mdhd, hdlr, box("minf", header, dinf, stbl)));
  }
  function movie(video, audio, width, height, duration2) {
    const mvhd = full("mvhd", words2(0, 0, rate, duration2, 65536, 16777216, 0, 0), matrix, new Uint8Array(24), words2(3));
    return box("moov", mvhd, track(video, duration2, width, height), track(audio, duration2));
  }
  var Packets = class {
    constructor(emit) {
      this.emit = emit;
      this.block.set(ftyp);
    }
    emit;
    block = new Uint8Array(blockSize);
    base = 0;
    header = ftyp.length;
    end = this.header + 8;
    drain() {
      if (this.end === this.header + 8) return;
      new DataView(this.block.buffer).setUint32(this.header, this.end - this.header);
      this.block.set(text2("mdat"), this.header + 4);
      this.emit(this.block.subarray(0, this.end));
      this.base += this.end;
      this.header = 0;
      this.end = 8;
    }
    append(t, sample, description) {
      if (!sample.byteLength) throw Error("MP4 编码器输出了空数据");
      t.describe(description);
      if (this.end + sample.byteLength > this.block.length) {
        this.drain();
        this.block = new Uint8Array(Math.max(blockSize, this.end + sample.byteLength));
        if (this.header) this.block.set(ftyp);
      }
      if (this.base + this.end + sample.byteLength > 2 ** 31) throw Error("MP4 超过 2 GiB，请分段导出");
      t.sizes.push(sample.byteLength);
      t.offsets.push(this.base + this.end);
      sample.copyTo(this.block.subarray(this.end, this.end + sample.byteLength));
      this.end += sample.byteLength;
    }
  };
  async function createMp4(width, height, seconds, write2, signal) {
    signal.throwIfAborted();
    if (!Number.isInteger(seconds) || seconds < 1 || seconds > 14400) throw Error("无效的漫剧时长");
    const vc = {
      codec: "avc1.42001f",
      width,
      height,
      framerate: fps2,
      bitrate: 4e6,
      latencyMode: "quality",
      avc: { format: "avc" }
    };
    const ac = { codec: "mp4a.40.2", sampleRate: rate, numberOfChannels: 2, bitrate: audioBitrate };
    if (typeof VideoEncoder === "undefined" || typeof AudioEncoder === "undefined" || !(await VideoEncoder.isConfigSupported(vc)).supported || !(await AudioEncoder.isConfigSupported(ac)).supported)
      throw Error("当前 WebView2 不支持 H.264 或 AAC 编码，请更新运行环境或导出 WebM");
    signal.throwIfAborted();
    const video = new Track(), audio = new Track();
    let ve, ae;
    let closed = false, failure;
    let writes = Promise.resolve(), queued = 0, frames = 0;
    function close() {
      if (closed) return;
      closed = true;
      signal.removeEventListener("abort", close);
      if (ve && ve.state !== "closed") ve.close();
      if (ae && ae.state !== "closed") ae.close();
    }
    function fail(e) {
      failure ??= e;
      close();
    }
    function check() {
      signal.throwIfAborted();
      if (failure) throw failure;
      if (closed) throw Error("MP4 导出已结束");
    }
    const packets = new Packets((bytes) => {
      queued += bytes.length;
      writes = writes.then(async () => {
        if (!closed) await write2(bytes);
        queued -= bytes.length;
      }).catch(fail);
    });
    function push(t, sample, config) {
      if (closed) return;
      if (t === video && sample.type === "key") t.keys.push(t.sizes.length + 1);
      try {
        packets.append(t, sample, config);
      } catch (e) {
        fail(e);
      }
    }
    try {
      ve = new VideoEncoder({ error: fail, output: (c, m) => push(video, c, m?.decoderConfig?.description) });
      ae = new AudioEncoder({ error: fail, output: (c, m) => push(audio, c, m?.decoderConfig?.description) });
      ve.configure(vc);
      ae.configure(ac);
    } catch (e) {
      close();
      throw e;
    }
    signal.addEventListener("abort", close, { once: true });
    const pcm = new Float32Array(2 * step);
    async function frame(canvas, left, right) {
      try {
        check();
        if (canvas.width !== width || canvas.height !== height || left.length !== step || right.length !== step || frames >= seconds * fps2)
          throw Error("MP4 画面尺寸或音频采样数不匹配");
        const deadline = performance.now() + 3e4;
        while (ve.encodeQueueSize > 8 || ae.encodeQueueSize > 8 || queued > 2 * blockSize) {
          if (performance.now() > deadline) throw Error("MP4 编码或写入超时，请检查本地磁盘");
          await new Promise((resolve) => setTimeout(resolve, 4));
          check();
        }
        const timestamp2 = Math.round(frames * 1e6 / fps2), duration2 = Math.round((frames + 1) * 1e6 / fps2) - timestamp2;
        const image = new VideoFrame(canvas, { timestamp: timestamp2, duration: duration2 });
        try {
          ve.encode(image, { keyFrame: frames % fps2 === 0 });
        } finally {
          image.close();
        }
        pcm.set(left);
        pcm.set(right, step);
        const sound = new AudioData({ ...ac, format: "f32-planar", numberOfFrames: step, data: pcm, timestamp: timestamp2 });
        try {
          ae.encode(sound);
        } finally {
          sound.close();
        }
        frames++;
      } catch (e) {
        close();
        throw failure ?? e;
      }
    }
    async function finish() {
      try {
        check();
        if (frames !== seconds * fps2) throw Error("缺少分镜画面，无法完成 MP4 导出");
        await Promise.all([ve.flush(), ae.flush()]);
        check();
        packets.drain();
        await writes;
        check();
        const index = movie(video, audio, width, height, seconds * rate);
        if (packets.base + index.length > 2 ** 31) throw Error("MP4 超过 2 GiB，请分段导出");
        for (let pos = 0; pos < index.length; pos += blockSize) {
          await write2(index.subarray(pos, pos + blockSize));
          check();
        }
      } catch (e) {
        throw failure ?? signal.reason ?? e;
      } finally {
        close();
      }
    }
    return { frame, finish, close };
  }

  // src/web/renderStory.ts
  var sizes = { "16:9": [1280, 720], "9:16": [720, 1280], "1:1": [960, 960] };
  var chunkSize = 192 * 1024;
  function sources(story, products) {
    const files = footage(products);
    return story.shots.map(({ file }, i) => {
      const p = file && files.get(file);
      if (!p) throw Error("分镜 " + (i + 1) + " 缺少素材，请先选择图片或视频");
      return p;
    });
  }
  function prepare({ mode, url }, index, control) {
    const el = mode === "image" ? new Image() : document.createElement("video");
    const label2 = "分镜 " + (index + 1);
    const signal = control.signal;
    const ready = new Promise((resolve) => {
      const loaded = () => {
        clearTimeout(timer);
        signal.removeEventListener("abort", loaded);
        resolve();
      };
      const timer = setTimeout(() => control.abort(Error(label2 + " 素材加载超时，请检查文件")), 15e3);
      signal.addEventListener("abort", loaded, { once: true });
      el.onerror = () => control.abort(Error(label2 + " 素材无法读取，请检查文件与编码格式"));
      if (el instanceof HTMLVideoElement) {
        el.preload = "auto";
        el.playsInline = el.muted = el.loop = true;
        el.onloadeddata = loaded;
      } else el.onload = loaded;
      el.src = url;
    });
    return { el, ready, async play() {
      if (!(el instanceof HTMLVideoElement)) return;
      const interrupt = () => el.pause();
      signal.addEventListener("abort", interrupt, { once: true });
      const timer = setTimeout(() => control.abort(Error(label2 + " 无法播放，请检查视频编码")), 1e4);
      try {
        await el.play();
      } catch {
        throw Error(label2 + " 无法播放，请检查视频编码");
      } finally {
        clearTimeout(timer);
        signal.removeEventListener("abort", interrupt);
      }
    }, dispose() {
      el.onerror = null;
      if (el instanceof HTMLVideoElement) el.pause();
      el.removeAttribute("src");
      if (el instanceof HTMLVideoElement) el.load();
    } };
  }
  function painter(ctx, el, shot, previous) {
    const { width: w, height: h } = ctx.canvas;
    const [sw, sh] = el instanceof HTMLVideoElement ? [el.videoWidth, el.videoHeight] : [el.naturalWidth, el.naturalHeight];
    const scale = Math.min(w / sw, h / sh), dw = sw * scale, dh = sh * scale;
    const speaker = shot.speaker.trim();
    const text3 = shot.dialogue.trim() && (speaker ? speaker + "：" : "") + shot.dialogue.trim();
    let font = w > h ? 36 : 32, lines = [];
    while (text3) {
      ctx.font = "600 " + font + 'px "Microsoft YaHei UI",sans-serif';
      lines = [];
      for (const paragraph of text3.split(/\r?\n/)) {
        let line = "";
        for (const char of paragraph) {
          if (ctx.measureText(line + char).width > w * 0.86) {
            lines.push(line);
            line = "";
          }
          line += char;
        }
        lines.push(line);
      }
      if (lines.length * font * 1.45 < h * 0.55) break;
      if (font <= 20) throw Error("台词过长，请拆分为多个分镜再导出");
      font -= 2;
    }
    const boxW = Math.max(0, ...lines.map((line) => ctx.measureText(line).width)) + font;
    const lineH = font * 1.45, boxH = lineH * lines.length + font * 0.45, top = h * 0.93 - boxH;
    let backdrop;
    if (shot.blurEdges && el instanceof HTMLImageElement) {
      backdrop = document.createElement("canvas");
      backdrop.width = w;
      backdrop.height = h;
      const bg = backdrop.getContext("2d");
      const zoom = Math.max(w / sw, h / sh) * 1.16;
      bg.filter = "blur(" + Math.round(w * 0.022) + "px) brightness(0.65)";
      bg.drawImage(el, (w - sw * zoom) / 2, (h - sh * zoom) / 2, sw * zoom, sh * zoom);
    }
    function draw(target = ctx) {
      target.fillStyle = "#101522";
      target.fillRect(0, 0, w, h);
      if (backdrop) target.drawImage(backdrop, 0, 0);
      target.drawImage(el, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }
    function lastFrame() {
      const copy = document.createElement("canvas");
      copy.width = w;
      copy.height = h;
      draw(copy.getContext("2d"));
      return copy;
    }
    function paint(time2 = 0) {
      const fx = transitionAt(shot, time2);
      if (previous && fx.active) {
        ctx.save();
        ctx.fillStyle = "#101522";
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = fx.prevOpacity;
        ctx.drawImage(previous, 0, 0);
        ctx.globalAlpha = fx.opacity;
        ctx.translate(fx.x * w, 0);
        if (fx.clip) {
          ctx.beginPath();
          ctx.rect(0, 0, (1 - fx.clip) * w, h);
          ctx.clip();
        }
        draw();
        ctx.restore();
      } else draw();
      if (!text3) return;
      ctx.fillStyle = "rgba(8,12,22,.68)";
      ctx.beginPath();
      ctx.roundRect((w - boxW) / 2, top, boxW, boxH, 10);
      ctx.fill();
      ctx.fillStyle = "white";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      lines.forEach((line, i) => ctx.fillText(line, w / 2, top + font * 0.225 + lineH * (i + 0.5)));
    }
    return { paint, lastFrame };
  }
  function encode(bytes) {
    let binary = "";
    for (let i = 0; i < bytes.length; i += 16384) binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
    return btoa(binary);
  }
  async function withDuration(first, ms) {
    const bytes = new Uint8Array(await first.slice(0, 192).arrayBuffer());
    const match = (i, ...seq) => seq.every((b, k) => bytes[i + k] === b);
    if (!match(0, 26, 69, 223, 163) || !(bytes[4] & 128)) return first;
    const segment = 5 + (bytes[4] & 127);
    if (!match(segment, 24, 83, 128, 103, 1, 255, 255, 255, 255, 255, 255, 255, 21, 73, 169, 102)) return first;
    const size = segment + 16;
    if (!match(size, 153, 42, 215, 177, 131, 15, 66, 64, 77, 128, 134) || !match(size + 17, 87, 65, 134) || !match(size + 26, 22, 84, 174, 107)) return first;
    const duration2 = new Uint8Array(11);
    duration2.set([68, 137, 136]);
    new DataView(duration2.buffer).setFloat64(3, ms);
    bytes[size] += duration2.length;
    return new Blob([bytes.subarray(0, size + 26), duration2, first.slice(size + 26)]);
  }
  function record2(stream, type, session, control, ms) {
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 4e6 });
    let writes = Promise.resolve(), offset = 0, queued = 0, closing = false;
    const stopped = new Promise((resolve) => {
      recorder.onstop = () => {
        if (!closing) control.abort(Error("视频录制意外停止"));
        resolve();
      };
    });
    recorder.onerror = () => control.abort(Error("视频编码失败，请检查本机 WebView2 运行环境"));
    recorder.ondataavailable = ({ data }) => {
      if (!data.size || control.signal.aborted) return;
      queued += data.size;
      if (queued > 16 * 1024 * 1024) return control.abort(Error("视频写入速度不足，请选择更快的本地磁盘"));
      writes = writes.then(async () => {
        const blob = offset === 0 ? await withDuration(data, ms) : data;
        for (let pos = 0; pos < blob.size; pos += chunkSize) {
          if (control.signal.aborted) return;
          const part = blob.slice(pos, pos + chunkSize);
          await native("render", { op: "write", session, offset, data: encode(new Uint8Array(await part.arrayBuffer())) });
          offset += part.size;
        }
        queued -= data.size;
      }).catch((err) => control.abort(err));
    };
    recorder.start(500);
    return async () => {
      closing = true;
      if (recorder.state !== "inactive") recorder.stop();
      await stopped;
      await writes;
      return offset;
    };
  }
  async function renderStory(story, products, signal, onProgress) {
    if (signal.aborted) return false;
    if (!story.shots.length) throw Error("请先添加分镜");
    const clips = sources(story, products);
    const canvas = document.createElement("canvas");
    const type = typeof MediaRecorder !== "undefined" && ["video/webm;codecs=vp8", "video/webm;codecs=vp9"].find((t) => MediaRecorder.isTypeSupported(t));
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx || !canvas.captureStream || !type) throw Error("当前 WebView2 不支持 WebM 录制，请更新运行环境");
    [canvas.width, canvas.height] = sizes[story.ratio];
    const session = await native("render", { op: "begin", name: story.name });
    if (!session) return false;
    const control = new AbortController();
    const abort = () => control.abort(signal.reason);
    const hidden = () => {
      if (document.hidden) control.abort(Error("录制中断，请保持窗口可见后重新导出"));
    };
    signal.addEventListener("abort", abort);
    document.addEventListener("visibilitychange", hidden);
    let saved = false, stream;
    let current, next;
    let stop;
    try {
      if (signal.aborted) return false;
      const total = story.shots.reduce((sum, s) => sum + s.seconds * 1e3, 0);
      let start = 0, until = 0, progress = -1;
      let previous;
      current = prepare(clips[0], 0, control);
      for (const [i, shot] of story.shots.entries()) {
        await current.ready;
        control.signal.throwIfAborted();
        const el = current.el;
        const { paint, lastFrame } = painter(ctx, el, shot, previous);
        await current.play();
        control.signal.throwIfAborted();
        if (!stream) {
          paint();
          stream = canvas.captureStream(24);
          stop = record2(stream, type, session, control, total);
          start = performance.now();
        }
        if (performance.now() - start - until > 500) throw Error("分镜 " + (i + 1) + " 素材加载过慢，请降低分辨率后重试");
        if (i + 1 < clips.length) next = prepare(clips[i + 1], i + 1, control);
        until += shot.seconds * 1e3;
        let now = performance.now();
        do {
          control.signal.throwIfAborted();
          paint((now - start - until) / 1e3 + shot.seconds);
          const pct = Math.min(99, Math.floor((now - start) / total * 100));
          if (pct !== progress) {
            onProgress(pct);
            progress = pct;
          }
          await new Promise((resolve) => setTimeout(resolve, 1e3 / 24));
          now = performance.now();
        } while (now - start < until);
        if (next) previous = lastFrame();
        current.dispose();
        current = next;
        next = void 0;
      }
      const bytes = await stop();
      stop = void 0;
      control.signal.throwIfAborted();
      await native("render", { op: "finish", session, bytes });
      saved = true;
      onProgress(100);
      return true;
    } catch (error) {
      if (signal.aborted) return false;
      throw control.signal.reason ?? error;
    } finally {
      signal.removeEventListener("abort", abort);
      document.removeEventListener("visibilitychange", hidden);
      control.abort();
      current?.dispose();
      next?.dispose();
      await stop?.();
      stream?.getTracks().forEach((track2) => track2.stop());
      if (!saved) await native("render", { op: "cancel", session });
    }
  }
  function seekFrame(video, time2, signal) {
    if (!Number.isFinite(video.duration) || video.duration <= 0) throw Error("素材缺少有效时长，请换用可定位的视频");
    const at = time2 % video.duration;
    if (Math.abs(video.currentTime - at) < 1e-5 && video.readyState >= 2) return;
    return new Promise((resolve, reject) => {
      let painted = false, seeked = false, fallback = 0;
      function done(error) {
        clearTimeout(timer);
        clearTimeout(fallback);
        video.cancelVideoFrameCallback?.(callback);
        video.removeEventListener("seeked", ready);
        signal.removeEventListener("abort", abort);
        if (error) reject(error);
        else resolve();
      }
      function ready() {
        seeked = true;
        if (painted) done();
        else fallback = window.setTimeout(() => done(), 40);
      }
      const abort = () => done(signal.reason);
      const timer = setTimeout(() => done(Error("视频定位超时，请检查素材文件")), 1e4);
      const callback = video.requestVideoFrameCallback?.(() => {
        painted = true;
        if (seeked) done();
      });
      signal.addEventListener("abort", abort, { once: true });
      video.addEventListener("seeked", ready, { once: true });
      video.currentTime = at;
    });
  }
  async function renderMp4(story, products, signal, onProgress) {
    if (signal.aborted) return false;
    const clips = sources(story, products);
    if (!audible(story)) throw Error("请先在「声音与转场」添加配音或背景音乐，也可导出静音 WebM");
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = sizes[story.ratio];
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw Error("无法初始化画面");
    const session = await native("render", { op: "begin", format: "mp4", name: story.name });
    if (!session) return false;
    const control = new AbortController();
    const abort = () => control.abort(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    let bytes = 0, saved = false;
    async function write2(block) {
      for (let pos = 0; pos < block.length; pos += chunkSize) {
        control.signal.throwIfAborted();
        const part = block.subarray(pos, pos + chunkSize);
        await native("render", { op: "write", session, offset: bytes, data: encode(part) });
        bytes += part.length;
      }
    }
    let encoder;
    try {
      if (signal.aborted) return false;
      const total = story.shots.reduce((n, s) => n + s.seconds, 0);
      encoder = await createMp4(canvas.width, canvas.height, total, write2, control.signal);
      const music = await getScore(story);
      const l = new Float32Array(frameLength), r = new Float32Array(frameLength);
      let previous, frames = 0, progress = -1, hasSignal = false;
      for (const [i, shot] of story.shots.entries()) {
        control.signal.throwIfAborted();
        const clip = prepare(clips[i], i, control);
        try {
          const [, tracks] = await Promise.all([clip.ready, lineTracks(story, i, music)]);
          control.signal.throwIfAborted();
          const { paint, lastFrame } = painter(ctx, clip.el, shot, previous);
          const fill = mixShot(story, i, tracks);
          for (let j = 0; j < shot.seconds * fps; j++) {
            control.signal.throwIfAborted();
            if (clip.el instanceof HTMLVideoElement) await seekFrame(clip.el, j / fps, control.signal);
            paint(j / fps);
            fill(j * frameLength, l, r);
            if (!hasSignal) hasSignal = l.some((x) => Math.abs(x) > 1e-4) || r.some((x) => Math.abs(x) > 1e-4);
            await encoder.frame(canvas, l, r);
            const pct = Math.min(99, Math.floor(++frames / (total * fps) * 100));
            if (pct !== progress) {
              onProgress(pct);
              progress = pct;
            }
          }
          previous = i + 1 < clips.length && story.shots[i + 1].transition ? lastFrame() : void 0;
        } finally {
          clip.dispose();
        }
      }
      if (!hasSignal) throw Error("混音结果为静音，请检查配音与音乐音量");
      await encoder.finish();
      control.signal.throwIfAborted();
      await native("render", { op: "finish", session, bytes });
      saved = true;
      onProgress(100);
      return true;
    } catch (e) {
      if (signal.aborted) return false;
      throw control.signal.reason ?? e;
    } finally {
      signal.removeEventListener("abort", abort);
      encoder?.close();
      control.abort();
      if (!saved) await native("render", { op: "cancel", session });
    }
  }

  // src/web/SoundPanel.tsx
  function SoundIcon({ kind = "voice", size = 16 }) {
    return /* @__PURE__ */ MatrUI.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true }, kind === "voice" ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("rect", { x: "9", y: "2", width: "6", height: "13", rx: "3" }), /* @__PURE__ */ MatrUI.createElement("path", { d: "M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6" })) : kind === "music" ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("path", { d: "M9 18V5l12-3v13" }), /* @__PURE__ */ MatrUI.createElement("ellipse", { cx: "6", cy: "18", rx: "3", ry: "2.5" }), /* @__PURE__ */ MatrUI.createElement("ellipse", { cx: "18", cy: "15", rx: "3", ry: "2.5" })) : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("path", { d: "M3 9h4l5-5v16l-5-5H3z" }), /* @__PURE__ */ MatrUI.createElement("path", { d: kind === "muted" ? "M16 9l6 6m0-6-6 6" : "M16 8q4 4 0 8m3-11q7 7 0 14" })));
  }
  function Slider({ label: label2, value, set, min = 0, max = 100, step: step2 = 1, format }) {
    return /* @__PURE__ */ MatrUI.createElement("label", { className: "mix-slider" }, /* @__PURE__ */ MatrUI.createElement("span", null, label2), /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        type: "range",
        min,
        max,
        step: step2,
        "aria-label": label2,
        value,
        onChange: (e) => set(Number(e.target.value)),
        style: { "--pct": (value - min) / (max - min) * 100 + "%" }
      }
    ), /* @__PURE__ */ MatrUI.createElement("b", null, format ?? value + "%"));
  }
  function SoundPanel({ story, index, patch, edit, load, silent, pause }) {
    const { toast } = useStudio();
    const shot = story.shots[index], role = roleFor(story, shot);
    const [installed2, list] = useState([]);
    const [duration2, measure] = useState();
    const [audition, mark] = useState();
    const current = useRef();
    const nonce = useRef(0);
    const transition = shot.transition ?? "cut", ms = shot.transitionMs ?? 500;
    const match = autoVoice(story, shot, installed2);
    const other = story.shots.filter((s) => s.speaker.trim() === role.speaker).length;
    function stop() {
      ++nonce.current;
      current.current?.stop();
      current.current = void 0;
      mark(void 0);
    }
    useEffect(() => {
      void voices().then(list).catch(report);
    }, []);
    useEffect(() => {
      stop();
      return stop;
    }, [story, silent]);
    useEffect(() => measure(void 0), [role.voice, role.rate, shot.dialogue, shot.recording, role.speaker]);
    async function listen(kind) {
      stop();
      if (audition === kind) return;
      const id2 = nonce.current;
      mark(kind);
      try {
        const ctx = speakers();
        const clip = kind === "music" ? await imported(story.music) : await voiceLine(story, shot);
        if (nonce.current !== id2) return;
        if (kind === "voice") measure(clip.duration);
        const volume = kind === "music" ? story.musicLevel ?? 30 : shot.volume ?? 100;
        const node = playClip(ctx, clip, 0, volume / 100);
        current.current = node;
        node.onended = () => {
          if (nonce.current === id2) {
            mark(void 0);
            current.current = void 0;
          }
        };
      } catch (e) {
        if (nonce.current === id2) {
          report(e);
          mark(void 0);
        }
      }
    }
    function setRole(changes, key = "") {
      patch({ roles: updateRole(story, { ...role, ...changes }) }, key);
    }
    const VoicePlay = audition === "voice" ? Pause : Play, MusicPlay = audition === "music" ? Pause : Play;
    return /* @__PURE__ */ MatrUI.createElement("div", { className: "sound-panel", onPointerDownCapture: pause, onFocusCapture: pause }, /* @__PURE__ */ MatrUI.createElement("section", null, /* @__PURE__ */ MatrUI.createElement("h3", null, /* @__PURE__ */ MatrUI.createElement(SoundIcon, null), "角色配音", /* @__PURE__ */ MatrUI.createElement("span", { className: "push", title: role.speaker }, role.speaker || "旁白"), /* @__PURE__ */ MatrUI.createElement(Switch, { label: "启用本镜配音", value: !shot.muted, set: (enabled) => edit({ muted: !enabled }) })), !shot.muted && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, shot.recording ? /* @__PURE__ */ MatrUI.createElement("div", { className: "audio-file" }, /* @__PURE__ */ MatrUI.createElement("span", { title: shot.recording.name }, shot.recording.name), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon push", title: "移除录音，恢复角色配音", onClick: () => edit({ recording: void 0 }) }, /* @__PURE__ */ MatrUI.createElement(X, { size: 14 }))) : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("label", { className: "sound-picker" }, /* @__PURE__ */ MatrUI.createElement("select", { "aria-label": "角色音色", value: role.voice, onChange: (e) => setRole({ voice: e.target.value }) }, /* @__PURE__ */ MatrUI.createElement("option", { value: "" }, "自动匹配", match ? " · " + match.name.replace(/^Microsoft /, "") : ""), role.voice && !installed2.some((v) => v.id === role.voice) && /* @__PURE__ */ MatrUI.createElement("option", { value: role.voice }, "音色缺失，请重新选择"), installed2.map((v) => /* @__PURE__ */ MatrUI.createElement("option", { key: v.id, value: v.id }, v.name.replace(/^Microsoft /, ""), " · ", v.language))), /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 15 })), /* @__PURE__ */ MatrUI.createElement("div", { className: "sound-note" }, shot.dialogue.trim() ? "同名角色共 " + other + " 镜，共用音色与语速。" : "在「镜头编辑」输入台词，或直接导入录音。"), /* @__PURE__ */ MatrUI.createElement(Slider, { label: "语速", min: 0.6, max: 1.6, step: 0.01, value: role.rate, format: role.rate.toFixed(2) + "×", set: (rate2) => setRole({ rate: rate2 }, "rate" + role.speaker) })), /* @__PURE__ */ MatrUI.createElement(Slider, { label: "人声", value: shot.volume ?? 100, set: (volume) => edit({ volume }, "volume") })), /* @__PURE__ */ MatrUI.createElement("div", { className: "shot-buttons" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", disabled: shot.muted || shot.volume === 0 || !shot.recording && !shot.dialogue.trim(), onClick: () => listen("voice") }, /* @__PURE__ */ MatrUI.createElement(VoicePlay, { size: 14 }), audition === "voice" ? "停止" : "试听台词"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: () => load(false) }, /* @__PURE__ */ MatrUI.createElement(Upload, { size: 14 }), "导入配音")), duration2 != null && !shot.muted && /* @__PURE__ */ MatrUI.createElement("div", { className: "duration-fit" + (duration2 > shot.seconds + 1e-3 ? " over" : "") }, /* @__PURE__ */ MatrUI.createElement("span", null, "配音 ", duration2.toFixed(2), " 秒 · 镜头 ", shot.seconds, " 秒"), duration2 > shot.seconds + 1e-3 && (duration2 <= 120 ? /* @__PURE__ */ MatrUI.createElement("button", { className: "push", onClick: () => edit({ seconds: Math.ceil(duration2) }) }, "延长至 ", Math.ceil(duration2), " 秒") : /* @__PURE__ */ MatrUI.createElement("span", null, "请缩短台词")))), /* @__PURE__ */ MatrUI.createElement("section", null, /* @__PURE__ */ MatrUI.createElement("h3", null, /* @__PURE__ */ MatrUI.createElement(SoundIcon, { kind: "music" }), "背景音乐", /* @__PURE__ */ MatrUI.createElement("small", null, "全剧"), /* @__PURE__ */ MatrUI.createElement("button", { className: "mix-link push", onClick: () => load(true) }, /* @__PURE__ */ MatrUI.createElement(Upload, { size: 14 }), "导入音乐")), story.music ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("div", { className: "audio-file music" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", disabled: story.musicLevel === 0, title: "试听音乐", onClick: () => listen("music") }, /* @__PURE__ */ MatrUI.createElement(MusicPlay, { size: 13, fill: "currentColor" })), /* @__PURE__ */ MatrUI.createElement("span", { title: story.music.name }, story.music.name), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon push", title: "移除背景音乐", onClick: () => patch({ music: void 0 }) }, /* @__PURE__ */ MatrUI.createElement(X, { size: 14 }))), /* @__PURE__ */ MatrUI.createElement(Slider, { label: "配乐", value: story.musicLevel ?? 30, set: (musicLevel) => patch({ musicLevel }, "musicLevel") }), /* @__PURE__ */ MatrUI.createElement("div", { className: "sound-flags" }, /* @__PURE__ */ MatrUI.createElement("label", null, /* @__PURE__ */ MatrUI.createElement("input", { type: "checkbox", checked: story.loopMusic !== false, onChange: (e) => patch({ loopMusic: e.target.checked }) }), "循环"), /* @__PURE__ */ MatrUI.createElement("label", null, /* @__PURE__ */ MatrUI.createElement("input", { type: "checkbox", checked: story.ducking !== false, onChange: (e) => patch({ ducking: e.target.checked }) }), "对白时压低音乐"))) : /* @__PURE__ */ MatrUI.createElement("button", { className: "btn add-score", onClick: () => patch({ music: soundtrack, musicLevel: 35 }) }, /* @__PURE__ */ MatrUI.createElement(SoundIcon, { kind: "music", size: 14 }), "使用内置配乐《海风来信》")), /* @__PURE__ */ MatrUI.createElement("section", null, /* @__PURE__ */ MatrUI.createElement("h3", null, /* @__PURE__ */ MatrUI.createElement(Layers, { size: 16 }), "转场", /* @__PURE__ */ MatrUI.createElement("small", null, index ? "进入本镜" : "从第二镜生效")), /* @__PURE__ */ MatrUI.createElement("div", { className: "fx-choices" }, Object.keys(transitions).map((mode) => /* @__PURE__ */ MatrUI.createElement("button", { key: mode, "aria-pressed": transition === mode, onClick: () => edit({ transition: mode }) }, /* @__PURE__ */ MatrUI.createElement("i", { className: "fx-" + mode }), mode === "cut" ? "直切" : transitions[mode]))), transition !== "cut" && /* @__PURE__ */ MatrUI.createElement(Slider, { label: "时长", min: 100, max: 1e3, step: 50, value: ms, format: ms / 1e3 + " 秒", set: (transitionMs) => edit({ transitionMs }, "transitionMs") }), /* @__PURE__ */ MatrUI.createElement("button", { className: "mix-link all-fx", disabled: story.shots.length < 2, onClick: () => {
      patch({ shots: story.shots.map((s, i) => i ? { ...s, transition, transitionMs: ms } : s) });
      toast("已从第二镜起统一转场，可按 Ctrl+Z 撤销");
    } }, "将转场应用到全剧")));
  }

  // src/web/StoryDesk.tsx
  var clock = (seconds) => [Math.floor(seconds / 60), Math.floor(seconds % 60)].map((n) => String(n).padStart(2, "0")).join(":");
  var number = (i) => String(i + 1).padStart(2, "0");
  var label = (s, i) => s.title || s.scene.trim() || "分镜 " + number(i);
  var ratios = ["16:9", "9:16", "1:1"];
  function StoryFrame({ shot, source: source2, playing, offset, choose, previous }) {
    const video = useRef(null);
    const [failed, fail] = useState(false);
    useEffect(() => {
      const el = video.current;
      if (!el) return;
      function sync() {
        if (Number.isFinite(el.duration) && el.duration > 0) el.currentTime = offset % el.duration;
      }
      if (el.readyState) sync();
      else el.addEventListener("loadedmetadata", sync);
      if (playing) void el.play().catch((e) => {
        if (e.name !== "AbortError") fail(true);
      });
      else el.pause();
      return () => el.removeEventListener("loadedmetadata", sync);
    }, [playing, playing ? 0 : offset, source2?.url]);
    const speaker = shot.speaker.trim();
    const fx = transitionAt(shot, offset);
    const blend = source2 && !failed && previous && fx.active && (playing || offset > 0);
    return /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, blend && /* @__PURE__ */ MatrUI.createElement("div", { className: "shot-layer", style: { opacity: fx.prevOpacity } }, previous.source.mode === "image" ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, previous.blurEdges && /* @__PURE__ */ MatrUI.createElement("img", { className: "edge-fill", src: previous.source.url, alt: "" }), /* @__PURE__ */ MatrUI.createElement("img", { src: previous.source.url, alt: "" })) : /* @__PURE__ */ MatrUI.createElement("video", { muted: true, src: previous.source.url, preload: "auto", onLoadedMetadata: (e) => {
      const v = e.currentTarget;
      if (Number.isFinite(v.duration) && v.duration > 0) v.currentTime = Math.max(0, previous.seconds - 1 / 24) % v.duration;
    } })), /* @__PURE__ */ MatrUI.createElement("div", { className: "shot-layer", style: blend ? { opacity: fx.opacity, transform: "translateX(" + fx.x * 100 + "%)", clipPath: "inset(0 " + fx.clip * 100 + "% 0 0)" } : void 0 }, !source2 || failed ? /* @__PURE__ */ MatrUI.createElement("button", { className: "missing-frame", onClick: choose }, /* @__PURE__ */ MatrUI.createElement(Images, { size: 30 }), /* @__PURE__ */ MatrUI.createElement("strong", null, shot.file ? "找不到此素材，点击更换" : "为此镜头选择素材"), /* @__PURE__ */ MatrUI.createElement("span", null, shot.scene || "从作品库选择，也可以导入本地图片或视频")) : source2.mode === "image" ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, shot.blurEdges && /* @__PURE__ */ MatrUI.createElement("img", { className: "edge-fill", src: source2.url, alt: "" }), /* @__PURE__ */ MatrUI.createElement("img", { src: source2.url, alt: source2.name, onError: () => fail(true) })) : /* @__PURE__ */ MatrUI.createElement("video", { ref: video, loop: true, muted: true, playsInline: true, preload: "auto", src: source2.url, onError: () => fail(true) })), shot.dialogue.trim() && /* @__PURE__ */ MatrUI.createElement("div", { className: "shot-caption" }, speaker && speaker + "：", shot.dialogue.trim()));
  }
  function loadDraft() {
    const saved = read("story", null);
    if (!saved) return { story: sampleStory(), status: "内置示例" };
    try {
      return { story: readStory(saved), status: "已保存" };
    } catch {
      return { story: sampleStory(), status: "原草稿无法读取，编辑前请备份" };
    }
  }
  function StoryDesk({ active, blocked, refresh, send, palette, searchShots, closePalette }) {
    const { products, menu, toast } = useStudio();
    const [initial] = useState(loadDraft);
    const [story, setStory] = useState(initial.story);
    const [status, saved] = useState(initial.status);
    const [index, select] = useState(0);
    const [offset, seek] = useState(0);
    const [playing, play] = useState(false);
    const [panel, setPanel] = useState("edit");
    const general = panel === "general";
    const settings = (value) => setPanel(value ? "general" : "edit");
    const [muted, mute] = useState(false);
    const [ready, running] = useState(false);
    const [dialog, open] = useState();
    const [mp4, withAudio] = useState(false);
    const [busy, wait] = useState(false);
    const [percent, progress] = useState(0);
    const render = useRef();
    const audioPicker = useRef(0);
    const history = useRef({ undo: [], redo: [], key: "", time: 0 });
    const dirty = useRef(false);
    const board = useRef(null);
    const track2 = useRef(null);
    const drag = useRef();
    const { shots } = story, shot = shots[index];
    const library = useRef();
    if (library.current?.products !== products) library.current = { products, sources: footage(products) };
    const { sources: sources2 } = library.current, source2 = shot.file ? sources2.get(shot.file) : void 0;
    const prior = shots[index - 1], previous = prior?.file ? sources2.get(prior.file) : void 0;
    const total = shots.reduce((sum, s) => sum + s.seconds, 0);
    const start = shots.slice(0, index).reduce((sum, s) => sum + s.seconds, 0);
    const filled = shots.filter((s) => s.file && sources2.has(s.file)).length;
    const current = start + offset;
    const room = storyLimits.shots - shots.length;
    const empty = shots.length === 1 && !shot.scene && !shot.title && !shot.speaker && !shot.dialogue && !shot.file && !shot.recording;
    const { undo, redo } = history.current;
    const latest = useRef(story);
    latest.current = story;
    async function save2(manual = false) {
      const ok = await write("story", { version: 1, story });
      if (latest.current !== story) return;
      dirty.current = !ok;
      saved(ok ? "已保存" : "保存失败，请导出工程");
      if (manual && ok) toast("漫剧草稿已保存到本机");
    }
    useEffect(() => {
      if (!dirty.current) return;
      if (!active) {
        void save2();
        return;
      }
      const timer = setTimeout(() => save2(), 220);
      const flush = () => {
        if (dirty.current) void save2();
      };
      window.addEventListener("beforeunload", flush);
      window.addEventListener("matr-flush", flush);
      return () => {
        clearTimeout(timer);
        window.removeEventListener("beforeunload", flush);
        window.removeEventListener("matr-flush", flush);
      };
    }, [story, active]);
    function go(i, time2 = 0) {
      play(false);
      select(i);
      seek(time2);
    }
    function replace(next, i = 0) {
      dirty.current = true;
      saved("保存中…");
      setStory(next);
      go(i);
    }
    function change(next, i = index, key = "") {
      const now = Date.now(), h = history.current;
      if (!key || key !== h.key || now - h.time > 800) {
        if (undo.length >= 50) undo.shift();
        undo.push({ story, index });
      }
      h.key = key;
      h.time = now;
      redo.length = 0;
      replace(next, i);
    }
    function revert(forward = false) {
      const entry = (forward ? redo : undo).pop();
      if (!entry) return;
      const other = forward ? undo : redo;
      other.push({ story, index });
      history.current.key = "";
      replace(entry.story, entry.index);
    }
    function edit(patch, key = "") {
      change({ ...story, shots: shots.map((s, i) => i === index ? { ...s, ...patch } : s) }, index, key && shot.id + key);
    }
    function insert(items) {
      if (items.length > room) return toast("每部漫剧最多 120 个镜头");
      const next = shots.slice();
      next.splice(index + 1, 0, ...items);
      change({ ...story, shots: next }, index + 1);
      settings(false);
    }
    function move(from, to) {
      if (from === to || to < 0 || to >= shots.length) return;
      const next = shots.slice();
      next.splice(to, 0, next.splice(from, 1)[0]);
      change({ ...story, shots: next }, to);
    }
    function remove() {
      if (shots.length === 1) return;
      change({ ...story, shots: shots.filter((_, i) => i !== index) }, Math.min(index, shots.length - 2));
      toast("已删除分镜，可按 Ctrl+Z 撤销");
    }
    function choose(file) {
      open(void 0);
      edit({ file });
    }
    async function importFile() {
      if (busy) return;
      wait(true);
      play(false);
      try {
        const product = await native("importFootage");
        if (product) {
          await refresh();
          choose(product.file);
        }
      } catch (e) {
        report(e);
      } finally {
        wait(false);
      }
    }
    async function loadAudio(music) {
      if (busy) return;
      const ticket = ++audioPicker.current;
      play(false);
      wait(true);
      open("audio");
      try {
        const item = await native("importAudio");
        if (!item || ticket !== audioPicker.current) return;
        if (music) change({ ...story, music: item, musicLevel: story.musicLevel || 30 });
        else edit({ recording: item, muted: false, volume: shot.volume || 100 });
        toast(music ? "已添加全剧背景音乐" : "已为当前镜头添加配音");
      } catch (e) {
        if (ticket === audioPicker.current) report(e);
      } finally {
        if (ticket === audioPicker.current) {
          wait(false);
          open(void 0);
        }
      }
    }
    async function openStory() {
      try {
        const raw = await native("openStory");
        if (raw) change(readStory(raw), 0);
      } catch (e) {
        report(e);
      }
    }
    async function exportFile(subtitles = false) {
      try {
        const text3 = storySrt(story);
        if (subtitles && !text3) return toast("请先为分镜填写台词");
        const ok = subtitles ? await native("exportSubtitles", { name: story.name, text: text3 }) : await native("exportStory", { version: 1, story });
        if (ok) toast(subtitles ? "已导出 SRT 字幕" : "已导出漫剧工程，素材保留在本机作品库");
      } catch (e) {
        report(e);
      }
    }
    async function movie2(sound = false) {
      if (render.current) return;
      const controller = new AbortController();
      render.current = controller;
      progress(0);
      withAudio(sound);
      open("render");
      try {
        const renderMovie = sound ? renderMp4 : renderStory;
        if (await renderMovie(story, products, controller.signal, progress)) toast(sound ? "已导出有声 MP4 · H.264 + AAC" : "已导出带字幕的静音 WebM");
      } catch (e) {
        report(e);
      } finally {
        render.current = void 0;
        open(void 0);
      }
    }
    function chooseTime(value) {
      let left = value;
      for (let i = 0; i < shots.length; i++) {
        if (left < shots[i].seconds || i === shots.length - 1) {
          go(i, Math.min(left, shots[i].seconds));
          return;
        }
        left -= shots[i].seconds;
      }
    }
    function togglePlay() {
      if (!playing && current >= total) {
        select(0);
        seek(0);
      }
      play(!playing);
    }
    function shortcuts() {
      const actions = [
        { label: "从当前镜头播放", icon: Play, key: "空格", run: togglePlay },
        { label: "声音与转场", icon: Layers, keywords: "角色配音 音色 试听 背景音乐 BGM 混音 叠化", run: () => setPanel("sound") },
        { label: "导出有声 MP4", icon: FileVideo, keywords: "配乐 配音 视频", key: "Ctrl Shift E", run: () => movie2(true) },
        { label: "选择分镜素材", icon: Images, keywords: "作品库 图片 视频", run: () => open("assets") },
        { label: "导入本地素材", icon: Upload, run: importFile },
        { label: general ? "镜头编辑" : "全剧设定", icon: Layers, keywords: "角色 画风", run: () => settings(!general) }
      ];
      if (room) actions.push(
        { label: "剧本拆镜", icon: TextQuote, keywords: "批量 插入", run: () => open("script") },
        { label: "添加分镜", icon: Plus, run: () => insert([blankShot()]) },
        { label: "复制分镜", icon: Copy, key: "Ctrl D", run: () => insert([{ ...shot, id: uid() }]) }
      );
      if (shot.scene.trim()) actions.push(
        { label: "送到生图", icon: Image2, run: () => send(story, shot, "image", choose) },
        { label: "送到生视频", icon: Film, run: () => send(story, shot, "video", choose) }
      );
      actions.push(
        { label: "保存漫剧草稿", icon: Save, key: "Ctrl S", run: () => save2(true) },
        { label: "打开漫剧工程", icon: FolderOpen, key: "Ctrl O", run: openStory },
        { label: "导出静音 WebM", icon: FileVideo, keywords: "视频", run: () => movie2() },
        { label: "导出 SRT 字幕", icon: TextQuote, keywords: "台词", run: () => exportFile(true) },
        { label: "导出漫剧工程", icon: FileJson, keywords: "json", run: () => exportFile() }
      );
      const targets = shots.map((s, i) => ({
        label: number(i) + " · " + label(s, i),
        icon: Clapperboard,
        detail: [s.speaker, s.dialogue].filter(Boolean).join("：") || s.scene || s.seconds + " 秒",
        keywords: [s.scene, s.file, "分镜", s.seconds + " 秒"].join(" "),
        run: () => go(i)
      }));
      return /* @__PURE__ */ MatrUI.createElement(CommandPalette, { actions, targets, findOnly: palette === "locate", close: closePalette });
    }
    useEffect(() => {
      if (!active || dialog || blocked || busy) play(false);
    }, [active, dialog, blocked, busy]);
    useEffect(() => {
      if (!active) return;
      board.current?.children[index]?.scrollIntoView({ block: "nearest" });
      track2.current?.children[index]?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }, [active, index]);
    useEffect(() => {
      running(false);
      if (!playing || blocked || dialog || !active) return;
      const control = new AbortController();
      let frame = 0;
      async function begin() {
        if (!muted && audible(story)) {
          try {
            await previewClip(story, index, offset, control.signal);
          } catch (e) {
            if (control.signal.aborted) return;
            report(e);
            play(false);
            setPanel("sound");
            return;
          }
        }
        if (control.signal.aborted) return;
        running(true);
        const origin = performance.now() - offset * 1e3;
        let last = -1;
        function tick() {
          const time2 = (performance.now() - origin) / 1e3;
          if (time2 < shot.seconds) {
            if (time2 - last >= 1 / 30) {
              seek(time2);
              last = time2;
            }
            frame = requestAnimationFrame(tick);
          } else if (index + 1 < shots.length) {
            running(false);
            select(index + 1);
            seek(0);
          } else {
            seek(shot.seconds);
            play(false);
          }
        }
        frame = requestAnimationFrame(tick);
      }
      void begin();
      return () => {
        control.abort();
        cancelAnimationFrame(frame);
      };
    }, [playing, index, story, muted, active, blocked, dialog]);
    useEffect(() => {
      if (!active || blocked || dialog || busy) return;
      function keys2(e) {
        if (e.defaultPrevented || e.altKey || e.isComposing || e.keyCode === 229) return;
        const ctrl = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
        if (ctrl && key === "s") {
          e.preventDefault();
          if (!e.repeat) void save2(true);
          return;
        }
        if (ctrl && e.shiftKey && key === "e") {
          e.preventDefault();
          if (!e.repeat) void movie2(true);
          return;
        }
        if (e.target instanceof HTMLElement && e.target.closest("input,textarea,select,[contenteditable=true]")) return;
        if (ctrl && key === "z") revert(e.shiftKey);
        else if (ctrl && key === "y") revert(true);
        else if (ctrl && key === "o" && !e.repeat) void openStory();
        else if (ctrl && key === "d") {
          if (!e.repeat) insert([{ ...shot, id: uid() }]);
        } else if (!ctrl && key === "arrowleft") go(Math.max(0, index - 1));
        else if (!ctrl && key === "arrowright") go(Math.min(shots.length - 1, index + 1));
        else if (!ctrl && key === " " && !e.repeat) togglePlay();
        else if (!ctrl && key === "m" && !e.repeat) mute(!muted);
        else return;
        e.preventDefault();
      }
      window.addEventListener("keydown", keys2);
      return () => window.removeEventListener("keydown", keys2);
    });
    if (!active) return null;
    return /* @__PURE__ */ MatrUI.createElement("div", { className: "story-desk" }, /* @__PURE__ */ MatrUI.createElement("header", { className: "story-bar" }, /* @__PURE__ */ MatrUI.createElement(Clapperboard, { size: 19 }), /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        "aria-label": "漫剧名称",
        placeholder: "未命名漫剧",
        maxLength: storyLimits.name,
        value: story.name,
        onChange: (e) => change({ ...story, name: e.target.value }, index, "name")
      }
    ), /* @__PURE__ */ MatrUI.createElement("span", { className: "draft-state", title: status }, status === "已保存" && /* @__PURE__ */ MatrUI.createElement(Check, { size: 13 }), status), /* @__PURE__ */ MatrUI.createElement("i", { className: "sep" }), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "撤销 (Ctrl+Z)", disabled: !undo.length, onClick: () => revert() }, /* @__PURE__ */ MatrUI.createElement(Undo2, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "重做 (Ctrl+Y)", disabled: !redo.length, onClick: () => revert(true) }, /* @__PURE__ */ MatrUI.createElement(Redo2, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "保存漫剧草稿 (Ctrl+S)", onClick: () => save2(true) }, /* @__PURE__ */ MatrUI.createElement(Save, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("div", { className: "story-ratios", "aria-label": "画幅" }, ratios.map((ratio) => /* @__PURE__ */ MatrUI.createElement(
      "button",
      {
        key: ratio,
        "aria-pressed": ratio === story.ratio,
        onClick: () => {
          if (ratio !== story.ratio) change({ ...story, ratio });
        }
      },
      ratio
    ))), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: (e) => {
      play(false);
      menu(e, [
        { label: "新建漫剧", icon: FilePlus2, run: () => change(blankStory(), 0) },
        { label: "打开漫剧工程", icon: FolderOpen, key: "Ctrl O", run: openStory },
        { label: "载入示例 · 海风来信", icon: RotateCcw, run: () => change(sampleStory(), 0) }
      ]);
    } }, /* @__PURE__ */ MatrUI.createElement(FolderOpen, { size: 16 }), "工程", /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 14 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: () => open("script"), disabled: !room }, /* @__PURE__ */ MatrUI.createElement(TextQuote, { size: 16 }), "剧本拆镜"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", onClick: (e) => {
      play(false);
      menu(e, [
        { label: "导出有声 MP4", icon: FileVideo, run: () => movie2(true) },
        { label: "导出静音 WebM", icon: FileVideo, run: () => movie2() },
        { label: "导出 SRT 字幕", icon: TextQuote, run: () => exportFile(true) },
        { label: "导出漫剧工程", icon: FileJson, run: () => exportFile() }
      ]);
    } }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 16 }), "导出", /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 14 }))), /* @__PURE__ */ MatrUI.createElement("aside", { className: "shot-list" }, /* @__PURE__ */ MatrUI.createElement("header", null, /* @__PURE__ */ MatrUI.createElement("strong", null, "分镜"), /* @__PURE__ */ MatrUI.createElement("span", null, shots.length), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon push", title: "定位分镜 (Ctrl+F)", onClick: searchShots }, /* @__PURE__ */ MatrUI.createElement(Search, { size: 16 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "添加分镜", disabled: !room, onClick: () => insert([blankShot()]) }, /* @__PURE__ */ MatrUI.createElement(Plus, { size: 18 }))), /* @__PURE__ */ MatrUI.createElement("div", { ref: board, className: "shot-scroll" }, shots.map((s, i) => {
      const art2 = s.file ? sources2.get(s.file) : void 0;
      return /* @__PURE__ */ MatrUI.createElement(
        "button",
        {
          key: s.id,
          title: label(s, i) + " · 拖动排序",
          className: "shot-tile",
          "aria-pressed": i === index,
          draggable: true,
          onDragStart: (e) => {
            drag.current = i;
            e.dataTransfer.setData("application/matr-shot", s.id);
            e.dataTransfer.effectAllowed = "move";
          },
          onDragOver: (e) => {
            if (drag.current != null) {
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
            }
          },
          onDrop: (e) => {
            e.preventDefault();
            if (drag.current != null) move(drag.current, i);
            drag.current = void 0;
          },
          onDragEnd: () => {
            drag.current = void 0;
          },
          onClick: () => go(i)
        },
        /* @__PURE__ */ MatrUI.createElement("div", { className: "shot-thumb" }, !art2 ? /* @__PURE__ */ MatrUI.createElement(Image2, { size: 19 }) : art2.mode === "video" ? /* @__PURE__ */ MatrUI.createElement("video", { src: art2.url, muted: true, preload: "metadata" }) : /* @__PURE__ */ MatrUI.createElement("img", { src: art2.url, alt: "", draggable: false, loading: "lazy" }), /* @__PURE__ */ MatrUI.createElement("b", null, number(i))),
        /* @__PURE__ */ MatrUI.createElement("div", { className: "shot-text" }, /* @__PURE__ */ MatrUI.createElement("strong", null, label(s, i)), /* @__PURE__ */ MatrUI.createElement("span", null, !art2 ? "待配画面" : art2.mode === "video" ? "视频" : "图像", " · ", s.seconds, " 秒"))
      );
    })), /* @__PURE__ */ MatrUI.createElement("footer", null, /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "分镜前移", disabled: !index, onClick: () => move(index, index - 1) }, /* @__PURE__ */ MatrUI.createElement(ChevronUp, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "分镜后移", disabled: index === shots.length - 1, onClick: () => move(index, index + 1) }, /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon push", title: "复制分镜 (Ctrl+D)", disabled: !room, onClick: () => insert([{ ...shot, id: uid() }]) }, /* @__PURE__ */ MatrUI.createElement(Copy, { size: 16 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "删除分镜", disabled: shots.length === 1, onClick: remove }, /* @__PURE__ */ MatrUI.createElement(Trash2, { size: 16 })))), /* @__PURE__ */ MatrUI.createElement("section", { className: "story-preview" }, /* @__PURE__ */ MatrUI.createElement("header", null, /* @__PURE__ */ MatrUI.createElement("span", null, "镜头 ", number(index)), /* @__PURE__ */ MatrUI.createElement("strong", null, label(shot, index)), /* @__PURE__ */ MatrUI.createElement("small", { className: "push" }, source2?.file.startsWith("@") ? "内置示例" : filled + " / " + shots.length + " 镜已配画面")), /* @__PURE__ */ MatrUI.createElement("div", { className: "story-stage" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "story-frame", style: { "--aspect": story.ratio.split(":").map(Number).reduce((a, b) => a / b) } }, /* @__PURE__ */ MatrUI.createElement(
      StoryFrame,
      {
        key: shot.id + shot.file,
        shot,
        source: source2,
        playing: playing && ready,
        offset,
        choose: () => open("assets"),
        previous: previous ? { source: previous, seconds: prior.seconds, blurEdges: prior.blurEdges } : void 0
      }
    ))), /* @__PURE__ */ MatrUI.createElement("div", { className: "story-transport" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", disabled: !index, title: "上一镜 (←)", onClick: () => go(index - 1) }, /* @__PURE__ */ MatrUI.createElement(ChevronLeft, { size: 19 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "story-play", title: playing ? "暂停 (空格)" : "播放全剧 (空格)", onClick: togglePlay }, playing ? /* @__PURE__ */ MatrUI.createElement(Pause, { size: 16, fill: "currentColor" }) : /* @__PURE__ */ MatrUI.createElement(Play, { size: 15, fill: "currentColor" })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", disabled: index === shots.length - 1, title: "下一镜 (→)", onClick: () => go(index + 1) }, /* @__PURE__ */ MatrUI.createElement(ChevronRight, { size: 19 })), /* @__PURE__ */ MatrUI.createElement("span", null, clock(current)), /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        type: "range",
        "aria-label": "漫剧进度",
        min: 0,
        max: total,
        value: current,
        step: 0.01,
        style: { "--pct": current / total * 100 + "%" },
        onChange: (e) => chooseTime(+e.target.value)
      }
    ), /* @__PURE__ */ MatrUI.createElement("span", null, clock(total))), /* @__PURE__ */ MatrUI.createElement("div", { className: "story-sequence" }, /* @__PURE__ */ MatrUI.createElement("header", null, /* @__PURE__ */ MatrUI.createElement(Layers, { size: 15 }), "时间线 ", /* @__PURE__ */ MatrUI.createElement("small", null, playing && !ready ? "准备声音…" : "共 " + total + " 秒"), /* @__PURE__ */ MatrUI.createElement("button", { className: "mix-count push", onClick: () => setPanel("sound") }, /* @__PURE__ */ MatrUI.createElement(SoundIcon, { size: 14 }), "配音 ", shots.filter(voiced).length, " 镜"), /* @__PURE__ */ MatrUI.createElement("button", { className: "mix-toggle", "aria-pressed": muted, title: "仅切换预览声音，不影响 MP4 导出 (M)", onClick: () => mute(!muted) }, /* @__PURE__ */ MatrUI.createElement(SoundIcon, { kind: muted ? "muted" : "speaker", size: 15 }), muted ? "已静音" : "有声预览")), /* @__PURE__ */ MatrUI.createElement("div", { className: "story-track", ref: track2 }, shots.map(
      (s, i) => /* @__PURE__ */ MatrUI.createElement(
        "button",
        {
          key: s.id,
          "aria-pressed": i === index,
          title: label(s, i) + " · " + s.seconds + " 秒",
          onClick: () => go(i),
          style: { flexGrow: s.seconds }
        },
        /* @__PURE__ */ MatrUI.createElement("b", null, number(i)),
        /* @__PURE__ */ MatrUI.createElement("span", null, label(s, i)),
        voiced(s) && /* @__PURE__ */ MatrUI.createElement(SoundIcon, { size: 13 }),
        /* @__PURE__ */ MatrUI.createElement("i", { style: { width: i === index ? offset / s.seconds * 100 + "%" : i < index ? "100%" : "0" } })
      )
    )), story.music && /* @__PURE__ */ MatrUI.createElement("button", { className: "music-track", onClick: () => setPanel("sound"), title: "编辑背景音乐" }, /* @__PURE__ */ MatrUI.createElement("i", { style: { width: current / total * 100 + "%" } }), /* @__PURE__ */ MatrUI.createElement(SoundIcon, { kind: "music", size: 13 }), /* @__PURE__ */ MatrUI.createElement("span", null, story.music.name), /* @__PURE__ */ MatrUI.createElement("b", { className: "push" }, story.musicLevel ?? 30, "%")))), /* @__PURE__ */ MatrUI.createElement("aside", { className: "shot-editor" }, /* @__PURE__ */ MatrUI.createElement("header", null, /* @__PURE__ */ MatrUI.createElement("button", { "aria-pressed": panel === "edit", onClick: () => settings(false) }, "镜头编辑"), /* @__PURE__ */ MatrUI.createElement("button", { "aria-pressed": panel === "sound", onClick: () => setPanel("sound") }, "声音与转场"), /* @__PURE__ */ MatrUI.createElement("button", { "aria-pressed": general, onClick: () => settings(true) }, "全剧设定")), panel === "sound" ? /* @__PURE__ */ MatrUI.createElement(
      SoundPanel,
      {
        key: shot.id,
        story,
        index,
        edit,
        silent: !!(dialog || blocked || playing),
        patch: (options, key) => change({ ...story, ...options }, index, key),
        load: loadAudio,
        pause: () => play(false)
      }
    ) : /* @__PURE__ */ MatrUI.createElement("div", { className: "shot-fields", key: general ? "general" : shot.id, onFocus: () => play(false) }, general ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("label", null, "角色设定", /* @__PURE__ */ MatrUI.createElement(
      "textarea",
      {
        maxLength: storyLimits.cast,
        rows: 5,
        value: story.cast,
        placeholder: "角色、外貌、服饰等共用信息",
        onChange: (e) => change({ ...story, cast: e.target.value }, index, "cast")
      }
    )), /* @__PURE__ */ MatrUI.createElement("label", null, "统一画风", /* @__PURE__ */ MatrUI.createElement(
      "textarea",
      {
        maxLength: storyLimits.style,
        rows: 4,
        value: story.style,
        placeholder: "画风、色调、灯光…",
        onChange: (e) => change({ ...story, style: e.target.value }, index, "style")
      }
    )), /* @__PURE__ */ MatrUI.createElement("p", { className: "hint" }, "发送到画布时，这两段文字会加在各镜头的画面描述前。角色名与台词用于配音和字幕。"), /* @__PURE__ */ MatrUI.createElement("label", null, "当前镜头提示词预览", /* @__PURE__ */ MatrUI.createElement("textarea", { readOnly: true, rows: 6, value: shotPrompt(story, shot) }))) : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("div", { className: "shot-pair" }, /* @__PURE__ */ MatrUI.createElement("label", null, "镜头名", /* @__PURE__ */ MatrUI.createElement("input", { value: shot.title, placeholder: "分镜 " + number(index), maxLength: storyLimits.title, onChange: (e) => edit({ title: e.target.value }, "title") })), /* @__PURE__ */ MatrUI.createElement("label", null, "时长（秒）", /* @__PURE__ */ MatrUI.createElement(Numeric, { min: 1, max: storyLimits.seconds, value: shot.seconds, label: "分镜时长", set: (seconds) => edit({ seconds }) }))), /* @__PURE__ */ MatrUI.createElement("label", null, "画面描述", /* @__PURE__ */ MatrUI.createElement("textarea", { rows: 4, value: shot.scene, placeholder: "景别、人物动作、镜头运动…", maxLength: storyLimits.scene, onChange: (e) => edit({ scene: e.target.value }, "scene") })), /* @__PURE__ */ MatrUI.createElement("label", null, "说话人", /* @__PURE__ */ MatrUI.createElement("input", { value: shot.speaker, placeholder: "可选，如角色名或旁白", maxLength: storyLimits.speaker, onChange: (e) => edit({ speaker: e.target.value }, "speaker") })), /* @__PURE__ */ MatrUI.createElement("label", null, "台词 / 字幕", /* @__PURE__ */ MatrUI.createElement("textarea", { rows: 3, value: shot.dialogue, placeholder: "输入台词，留空表示无字幕", maxLength: storyLimits.dialogue, onChange: (e) => edit({ dialogue: e.target.value }, "dialogue") })), /* @__PURE__ */ MatrUI.createElement("div", { className: "shot-material" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "flex" }, /* @__PURE__ */ MatrUI.createElement("strong", null, "镜头素材"), /* @__PURE__ */ MatrUI.createElement("span", { title: shot.file, className: "push" }, source2?.name || (shot.file ? "素材缺失" : "未选择")), shot.file && /* @__PURE__ */ MatrUI.createElement("button", { title: "移除镜头素材", className: "icon", onClick: () => edit({ file: void 0 }) }, /* @__PURE__ */ MatrUI.createElement(X, { size: 14 }))), /* @__PURE__ */ MatrUI.createElement("div", { className: "shot-buttons" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", disabled: busy, onClick: () => open("assets") }, /* @__PURE__ */ MatrUI.createElement(Images, { size: 15 }), "选择作品"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", disabled: busy, onClick: importFile }, /* @__PURE__ */ MatrUI.createElement(Upload, { size: 15 }), busy ? "导入中…" : "本地导入")), source2?.mode === "image" && /* @__PURE__ */ MatrUI.createElement("label", { className: "fill-option" }, /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        type: "checkbox",
        checked: !!shot.blurEdges,
        onChange: (e) => edit({ blurEdges: e.target.checked })
      }
    ), "用虚化背景填满图片留边")))), panel !== "sound" && /* @__PURE__ */ MatrUI.createElement("footer", null, /* @__PURE__ */ MatrUI.createElement("div", { className: "shot-buttons" }, ["image", "video"].map((mode) => {
      const Icon = mode === "image" ? Image2 : Film;
      return /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", key: mode, disabled: !shot.scene.trim(), onClick: () => {
        play(false);
        send(story, shot, mode, choose);
      } }, /* @__PURE__ */ MatrUI.createElement(Icon, { size: 15 }), mode === "image" ? "送到生图" : "送到生视频");
    })), /* @__PURE__ */ MatrUI.createElement("p", null, "将提示词和画幅写入对应画布，确认后手动运行。"))), palette && shortcuts(), dialog === "script" && /* @__PURE__ */ MatrUI.createElement(ScriptDialog, { append: (items) => {
      if (empty) {
        change({ ...story, shots: items }, 0);
        settings(false);
      } else insert(items);
    }, room: empty ? storyLimits.shots : room, close: () => open(void 0) }), dialog === "assets" && /* @__PURE__ */ MatrUI.createElement(ChooseFootage, { current: shot.file, busy, apply: choose, importFile, close: () => open(void 0) }), dialog === "audio" && /* @__PURE__ */ MatrUI.createElement(Modal, { title: "导入配音或音乐", close: () => {
      ++audioPicker.current;
      wait(false);
      open(void 0);
    }, width: 420 }, /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-body" }, "请在 Windows 文件选择器中选择音频或取消。")), dialog === "render" && /* @__PURE__ */ MatrUI.createElement(RenderDialog, { mp4, progress: percent, cancel: () => render.current?.abort() }));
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
    const text3 = t.state === "failed" ? t.error || "请重新选择文件后重试" : t.state === "done" ? (t.verified ? "SHA-256 校验通过" : "已完成文件检查") + (t.model ? " · " + kinds[t.model.kind] : "") : t.state === "paused" ? "重新选择同一文件和目录可续传" : t.state === "verifying" ? "检查文件完整性，请稍候" : [formatSize(t.received ?? 0) + (t.total ? " / " + formatSize(t.total) : ""), t.speed ? formatSize(t.speed) + "/s" : "", "关闭面板后继续下载"].filter(Boolean).join("  ·  ");
    return /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-status " + t.state }, /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-row" }, /* @__PURE__ */ MatrUI.createElement("strong", { role: "status" }, t.state === "done" ? /* @__PURE__ */ MatrUI.createElement(Check, { size: 16 }) : t.state === "failed" ? /* @__PURE__ */ MatrUI.createElement(Info, { size: 16 }) : null, labels[t.state]), /* @__PURE__ */ MatrUI.createElement("span", { className: "hub-name", title: [t.repo, t.path].filter(Boolean).join("/") }, t.path && filename(t.path)), t.state === "downloading" && !!t.total && /* @__PURE__ */ MatrUI.createElement("b", null, progress.toFixed(1), "%"), (t.state === "preparing" || t.state === "downloading") && /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: cancel }, /* @__PURE__ */ MatrUI.createElement(Pause, { size: 13 }), "暂停"), t.state === "done" && /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: back }, "返回本地库"), locate && (t.state === "paused" || t.state === "failed") && /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: locate }, "定位文件")), busy && /* @__PURE__ */ MatrUI.createElement("progress", { max: 100, value: t.total && t.state === "downloading" ? progress : void 0, "aria-label": "模型下载进度" }), /* @__PURE__ */ MatrUI.createElement("p", { title: text3 }, text3));
  }
  function Online({ preferred, back, transfer, start, cancel }) {
    const [provider, source2] = useState(() => (transfer.provider ?? read("hubProvider", "modelscope")) === "hf" ? "hf" : "modelscope");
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
    const [pending2, loading2] = useState("");
    const [filter, refine] = useState("");
    const request = useRef(0);
    const scroll = useRef(null);
    const token = tokens[provider].trim();
    const busy = ["preparing", "downloading", "verifying"].includes(transfer.state);
    const match = selected && transfer.repo === selected.repo && transfer.path === selected.path && transfer.provider === provider;
    const same = match && (!transfer.kind || transfer.kind === kind);
    const resume = same && transfer.state === "paused";
    const installed2 = same && transfer.state === "done" && transfer.model?.origin?.revision === selected?.revision;
    const missingSpace = selected && directory?.free != null && selected.size - (same ? transfer.received ?? 0 : 0) > directory.free;
    const visible = listing?.files.filter((file) => file.path.toLowerCase().includes(filter.trim().toLowerCase())) ?? [];
    const installKind = busy ? transfer.kind : selected ? kind : void 0;
    const installPath = directory?.path && installKind ? directory.path.replace(/[\\/]+$/, "") + "\\" + directories[installKind] : directory?.path;
    const canLocate = transfer.repo && transfer.path && !match && !pending2 && (transfer.provider === "hf" || transfer.provider === "modelscope");
    const term = q.trim();
    const suggestions2 = preferred === "lora" ? ["SDXL LoRA", "Wan LoRA", "SD 1.5 LoRA"] : ["SDXL", "Stable Diffusion 1.5", "Wan 2.1", "MiniMax H3", "LoRA"];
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
      source2(next);
      void write("hubProvider", next);
      results(void 0);
      open(void 0);
      select(void 0);
      showCredentials(false);
      warn("");
      loading2("");
    }
    function pick(file, from) {
      select(file);
      const existing = transfer.provider === from && transfer.repo === file.repo && transfer.path === file.path;
      category(existing && transfer.kind ? transfer.kind : infer(file, preferred));
    }
    async function fetchList(op, value, from = provider, target) {
      const id2 = ++request.current;
      warn("");
      loading2(op === "search" ? "正在搜索模型…" : "正在读取仓库文件…");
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
          loading2("");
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
    )), !visible.length && /* @__PURE__ */ MatrUI.createElement("div", { className: "empty" }, "没有匹配的文件")), /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-install" }, selected ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("strong", { title: selected.path }, filename(selected.path)), /* @__PURE__ */ MatrUI.createElement("label", null, "模型分类", /* @__PURE__ */ MatrUI.createElement("select", { value: kind, onChange: (e) => category(e.target.value) }, Object.entries(kinds).map(([k, v]) => /* @__PURE__ */ MatrUI.createElement("option", { key: k, value: k }, v)))), /* @__PURE__ */ MatrUI.createElement("small", { title: selected.sha256 || "" }, /* @__PURE__ */ MatrUI.createElement(Info, { size: 14 }), selected.sha256 ? "完成后核对 SHA-256" : "来源未提供 SHA-256"), sharded(selected.path) ? /* @__PURE__ */ MatrUI.createElement("small", { className: "hub-caution" }, "这是分片权重，单个文件无法直接推理。") : kind === "controlnet" ? /* @__PURE__ */ MatrUI.createElement("small", { className: "hub-caution" }, "当前工作流仅支持索引 ControlNet。") : kind === "checkpoint" && /(^|\/)(unet|transformer|diffusion_models)\//i.test(selected.path) ? /* @__PURE__ */ MatrUI.createElement("small", { className: "hub-caution" }, "这是独立扩散模型，不能作为 SD 整合底模使用。") : null, missingSpace && /* @__PURE__ */ MatrUI.createElement("small", { className: "hub-caution" }, "剩余空间可能不足，续传时会重新检查。"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", onClick: () => install(selected), disabled: busy || choosing || !directory }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 15 }), installed2 ? "重新校验" : resume ? "继续下载" : same && transfer.state === "failed" ? "重新尝试" : "下载并安装", selected.size ? " · " + formatSize(selected.size) : "")) : /* @__PURE__ */ MatrUI.createElement("p", null, "请从左侧选择一个文件"))) : /* @__PURE__ */ MatrUI.createElement("div", { className: "empty" }, /* @__PURE__ */ MatrUI.createElement(Box, { size: 28 }), /* @__PURE__ */ MatrUI.createElement("strong", null, "未找到可下载的 .safetensors 文件"), "请选择其他仓库")) : result ? /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-results" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-row hub-caption" }, /* @__PURE__ */ MatrUI.createElement("strong", { className: "hub-name" }, result.term), /* @__PURE__ */ MatrUI.createElement("span", null, result.items.length, " 个结果")), result.items.map((r) => /* @__PURE__ */ MatrUI.createElement("button", { key: r.id, className: "hub-row hub-repo", onClick: () => fetchList("files", r.id) }, /* @__PURE__ */ MatrUI.createElement("i", null, /lora/i.test(r.id) ? /* @__PURE__ */ MatrUI.createElement(Layers, { size: 18 }) : /* @__PURE__ */ MatrUI.createElement(Box, { size: 18 })), /* @__PURE__ */ MatrUI.createElement("span", { className: "hub-name", title: r.id }, r.id, r.task && /* @__PURE__ */ MatrUI.createElement("small", null, r.task)), r.downloads != null && /* @__PURE__ */ MatrUI.createElement("small", { title: "下载次数" }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 14 }), counts.format(r.downloads)), r.likes != null && /* @__PURE__ */ MatrUI.createElement("small", { title: "喜欢" }, /* @__PURE__ */ MatrUI.createElement(Heart, { size: 14 }), counts.format(r.likes)), /* @__PURE__ */ MatrUI.createElement(ChevronRight, { size: 16 }))), !result.items.length && /* @__PURE__ */ MatrUI.createElement("div", { className: "empty" }, /* @__PURE__ */ MatrUI.createElement(Search, { size: 26 }), /* @__PURE__ */ MatrUI.createElement("strong", null, "没有找到匹配的模型"), "试试其他关键词，或切换来源后重新搜索")) : /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-intro" }, /* @__PURE__ */ MatrUI.createElement("div", null, /* @__PURE__ */ MatrUI.createElement(Cloud, { size: 32 }), /* @__PURE__ */ MatrUI.createElement(Download, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("h3", null, "从 ", providers[provider], " 找模型"), /* @__PURE__ */ MatrUI.createElement("p", null, "选择仓库中的 .safetensors 文件，下载完成后即可在本地模型库中查看。"), /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-row" }, suggestions2.map((s) => /* @__PURE__ */ MatrUI.createElement("button", { key: s, onClick: () => {
      query(s);
      submit(s);
    } }, s))))), (transfer.state !== "done" || match) && /* @__PURE__ */ MatrUI.createElement(Status, { transfer, back, cancel, locate: canLocate ? locate : void 0 }), /* @__PURE__ */ MatrUI.createElement("div", { className: "hub-row hub-destination" }, /* @__PURE__ */ MatrUI.createElement(HardDrive, { size: 16 }), "安装目录", /* @__PURE__ */ MatrUI.createElement("span", { className: "hub-name", title: folderError || installPath }, folderError || installPath || "正在读取…"), directory?.free != null && /* @__PURE__ */ MatrUI.createElement("small", null, "可用 ", formatSize(directory.free)), /* @__PURE__ */ MatrUI.createElement("button", { className: "hub-link", disabled: busy || choosing, onClick: () => getFolder("choose") }, /* @__PURE__ */ MatrUI.createElement(FolderOpen, { size: 15 }), "更改目录")));
  }

  // src/web/modelList.ts
  var pageSize = 30;
  var orderings = { index: "默认顺序", star: "收藏优先", name: "名称 A–Z", large: "从大到小", small: "从小到大" };
  var names = new Intl.Collator("zh-CN", { numeric: true, sensitivity: "base" });
  var extension = (m) => m.filename.split(".").pop().toLowerCase();
  var source = (m) => m.origin ? m.origin.provider === "hf" ? "HF" : "魔搭" : "本地";
  function unavailable(m) {
    if (extension(m) !== "safetensors") return "当前仅支持使用 safetensors 权重推理";
    if (m.kind === "controlnet") return "ControlNet 目前仅支持索引";
    if (m.kind === "text_encoder") return "请在推理设置的模型组件中选择文本编码器";
  }
  function modelList(models, { kind, family, format, query, favorites, onlyStars, order, cursor }) {
    const local = models.filter((m) => !m.example);
    const families2 = [...new Set(local.map((m) => m.family))].sort(names.compare);
    const formats = [...new Set(local.map(extension))].sort();
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const refining = !!(terms.length || family || format || onlyStars);
    const filtered = local.filter((m) => {
      if (kind !== "all" && kind !== m.kind || onlyStars && !favorites.has(m.id)) return false;
      if (family && m.family !== family || format && extension(m) !== format) return false;
      if (!terms.length) return true;
      const text3 = [m.name, m.family, m.filename, m.relativePath, m.origin?.repo, m.origin?.path, kinds[m.kind], source(m)].join(" ").toLowerCase();
      return terms.every((word) => text3.includes(word));
    });
    if (order === "star") filtered.sort((a, b) => Number(favorites.has(b.id)) - Number(favorites.has(a.id)));
    if (order === "name") filtered.sort((a, b) => names.compare(a.name, b.name));
    if (order === "large" || order === "small") filtered.sort((a, b) => order === "large" ? b.size - a.size : a.size - b.size);
    const index = cursor ? filtered.findIndex((m) => m.id === cursor) : -1;
    const selected = index < 0 && terms.length && filtered.length ? 0 : index;
    const page = Math.max(0, Math.floor(selected / pageSize));
    const pages = Math.ceil(filtered.length / pageSize);
    const rows = filtered.slice(page * pageSize, (page + 1) * pageSize);
    return { local, families: families2, formats, refining, filtered, selected, page, pages, rows };
  }

  // src/web/Library.tsx
  function Library({ request, close, apply, setModels, current, used }) {
    const { models, toast, downloads } = useStudio();
    const [online, browse] = useState(!!request.online);
    const { transfer } = downloads;
    const beforeOnline = useRef();
    const returnScroll = useRef();
    const [kind, choose] = useState(request.kind);
    const [query, search] = useState("");
    const [family, setFamily] = useState("");
    const [format, setFormat] = useState("");
    const [order, sort] = useState("index");
    const [favorites, setFavorites] = useState(() => {
      const ids = read("modelFavorites", []);
      return new Set(Array.isArray(ids) ? ids : []);
    });
    const [onlyStars, filterStars] = useState(false);
    const [report2, result] = useState("");
    const [remove, confirm] = useState();
    const [busy, setBusy] = useState(false);
    const [cursor, point] = useState(request.add ? void 0 : current);
    const input = useRef(null);
    const list = useRef(null);
    const importing = kind !== "all" ? kind : void 0;
    const { local, families: families2, formats, refining, filtered, selected, page, pages, rows } = modelList(models, {
      kind,
      family,
      format,
      query,
      favorites,
      onlyStars,
      order,
      cursor
    });
    const removing = rows.find((m) => m.id === remove);
    const active = filtered[selected];
    const hasCurrent = !request.add && local.some((m) => m.id === current && m.kind === request.kind);
    useEffect(() => {
      if (!online) input.current?.focus();
    }, [online]);
    useEffect(() => {
      if (remove && !removing) confirm(void 0);
    }, [remove, removing]);
    useEffect(() => {
      if (!list.current) return;
      if (returnScroll.current !== void 0) {
        list.current.scrollTop = returnScroll.current;
        returnScroll.current = void 0;
        return;
      }
      const row = list.current.querySelector(".highlight");
      if (row) row.scrollIntoView({ block: active?.id === current ? "center" : "nearest" });
      else list.current.scrollTop = 0;
    }, [active?.id, selected, kind, query, family, format, order, onlyStars, online]);
    function resetCursor(id2) {
      point(id2);
      confirm(void 0);
      result("");
    }
    function resetFilters(id2) {
      search("");
      setFamily("");
      setFormat("");
      filterStars(false);
      resetCursor(id2);
      input.current?.focus();
      if (id2 && id2 === current) list.current?.querySelector(".current")?.scrollIntoView({ block: "center" });
    }
    function toggleStar(id2) {
      const next = new Set(favorites);
      if (next.has(id2)) next.delete(id2);
      else next.add(id2);
      setFavorites(next);
      void write("modelFavorites", [...next]);
      confirm(void 0);
      if (onlyStars && id2 === cursor) point(filtered[selected + 1]?.id ?? filtered[selected - 1]?.id);
    }
    function chooseModel(m) {
      const reason = unavailable(m);
      if (reason) toast(reason);
      else if (m.id === current && !request.add) close();
      else apply(m);
    }
    function keyboard(e) {
      if (e.nativeEvent.isComposing || e.keyCode === 229) {
        e.stopPropagation();
        return;
      }
      if (e.altKey) return;
      const typing = e.target === input.current;
      if (e.key === "Escape" && removing) {
        confirm(void 0);
        input.current?.focus();
      } else if (e.key === "Escape" && typing && query) {
        search("");
        resetCursor();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f" || !typing && e.key === "/") {
        input.current?.focus();
        input.current?.select();
      } else if (typing && filtered.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        const next = selected < 0 ? e.key === "ArrowDown" ? 0 : filtered.length - 1 : selected + (e.key === "ArrowDown" ? 1 : -1);
        resetCursor(filtered[Math.max(0, Math.min(next, filtered.length - 1))].id);
      } else if (typing && e.key === "Enter" && active && !busy && !e.repeat && !removing) {
        chooseModel(active);
      } else return;
      e.preventDefault();
      e.stopPropagation();
    }
    async function forget(m) {
      if (used.includes(m.id)) return toast("该模型正在工作流中使用，请先更换");
      setBusy(true);
      const ok = await native("forgetModel", m.id).catch((err) => {
        toast(err.message);
        return false;
      }).finally(() => setBusy(false));
      if (!ok) return;
      setModels(read("models", models).filter((old) => old.id !== m.id));
      if (favorites.has(m.id)) toggleStar(m.id);
      if (family && !local.some((item) => item.id !== m.id && item.family === family)) setFamily("");
      if (format && !local.some((item) => item.id !== m.id && extension(item) === format)) setFormat("");
      const position = filtered.indexOf(m);
      resetCursor(filtered[position + 1]?.id ?? filtered[position - 1]?.id);
      result("索引已移除，本地源文件已保留");
      input.current?.focus();
    }
    async function ingest(fromFolder = false) {
      setBusy(true);
      confirm(void 0);
      result("");
      const batch = await native("pickModels", { folder: fromFolder, kind: fromFolder ? void 0 : importing }).catch((err) => {
        toast(err.message);
        return null;
      }).finally(() => setBusy(false));
      if (!batch) return;
      const latest = read("models", models).filter((m) => !m.example);
      const known = new Map(latest.map((m) => [m.id, m]));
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
        setModels([...fresh, ...latest.filter((m) => !ids.has(m.id))]);
        if (!request.node && fromFolder) choose("all");
        resetFilters(fresh.find((m) => !request.node || m.kind === kind)?.id);
      }
      result(`新增 ${fresh.length - refreshed} 个模型${refreshed ? "，刷新 " + refreshed + " 个" : ""}${batch.duplicates ? "，重复 " + batch.duplicates + " 个" : ""}${batch.skipped ? "，跳过 " + batch.skipped + " 项" : ""}${request.node && fresh.length && !fresh.some((m) => m.kind === kind) ? "。当前分类没有匹配项，请在模型库中检查分类。" : ""}`);
    }
    if (online) return /* @__PURE__ */ MatrUI.createElement(Modal, { title: "在线模型", width: 900, icon: Download, close }, /* @__PURE__ */ MatrUI.createElement(Online, { preferred: kind, ...downloads, back: () => {
      if (transfer.state === "done" && transfer.model && beforeOnline.current !== transfer.model) {
        if (request.node && transfer.model.kind !== request.kind) result("已安装到" + kinds[transfer.model.kind] + "分类，可在模型库查看");
        else {
          if (!request.node) choose(transfer.model.kind);
          returnScroll.current = void 0;
          resetFilters(transfer.model.id);
        }
      }
      browse(false);
    } }));
    const title = request.node ? "选择" + (request.kind === "lora" ? " LoRA" : request.kind === "vae" ? " VAE" : "底模") : kind === "lora" ? "LoRA 库" : "模型库";
    return /* @__PURE__ */ MatrUI.createElement(Modal, { title, width: 850, icon: kind === "lora" ? Layers : Box, close }, /* @__PURE__ */ MatrUI.createElement("div", { className: "model-library", onKeyDown: keyboard }, /* @__PURE__ */ MatrUI.createElement("div", { className: "lib-bar" }, /* @__PURE__ */ MatrUI.createElement("label", { className: "search" }, /* @__PURE__ */ MatrUI.createElement(Search, { size: 16 }), /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        ref: input,
        placeholder: "搜索名称、系列或文件名",
        "aria-label": "搜索本地模型",
        role: "searchbox",
        "aria-controls": "local-model-list",
        value: query,
        "aria-describedby": "model-keys",
        onChange: (e) => {
          search(e.target.value);
          resetCursor();
        }
      }
    ), query ? /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "清空搜索", onClick: () => {
      search("");
      resetCursor();
      input.current?.focus();
    } }, /* @__PURE__ */ MatrUI.createElement(X, { size: 14 })) : /* @__PURE__ */ MatrUI.createElement("kbd", null, "Ctrl F")), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: busy, onClick: () => ingest(true) }, /* @__PURE__ */ MatrUI.createElement(FolderPlus, { size: 16 }), "扫描文件夹"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", disabled: busy, onClick: () => ingest() }, /* @__PURE__ */ MatrUI.createElement(Upload, { size: 16 }), "导入", importing ? kinds[importing] : "模型"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary online-btn", disabled: busy, onClick: () => {
      confirm(void 0);
      beforeOnline.current = transfer.model;
      returnScroll.current = list.current?.scrollTop;
      browse(true);
    } }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 16 }), downloadLabel(transfer))), !request.node && /* @__PURE__ */ MatrUI.createElement("div", { className: "lib-tabs" }, ["all", ...Object.keys(kinds)].map((k) => /* @__PURE__ */ MatrUI.createElement("button", { className: kind === k ? "chosen" : "", key: k, "aria-pressed": kind === k, onClick: () => {
      choose(k);
      resetCursor();
    } }, k === "all" ? "全部" : kinds[k], /* @__PURE__ */ MatrUI.createElement("small", null, k === "all" ? local.length : local.filter((m) => m.kind === k).length)))), /* @__PURE__ */ MatrUI.createElement("div", { className: "lib-filters" }, /* @__PURE__ */ MatrUI.createElement("select", { value: family, "aria-label": "筛选系列", className: family ? "chosen" : "", onChange: (e) => {
      setFamily(e.target.value);
      resetCursor();
    } }, /* @__PURE__ */ MatrUI.createElement("option", { value: "" }, "全部系列"), families2.map((f) => /* @__PURE__ */ MatrUI.createElement("option", { key: f }, f))), /* @__PURE__ */ MatrUI.createElement("select", { value: format, "aria-label": "筛选格式", className: format ? "chosen" : "", onChange: (e) => {
      setFormat(e.target.value);
      resetCursor();
    } }, /* @__PURE__ */ MatrUI.createElement("option", { value: "" }, "全部格式"), formats.map((f) => /* @__PURE__ */ MatrUI.createElement("option", { key: f }, f))), /* @__PURE__ */ MatrUI.createElement("button", { "aria-pressed": onlyStars, onClick: () => {
      filterStars(!onlyStars);
      resetCursor();
    } }, /* @__PURE__ */ MatrUI.createElement(Heart, { size: 14, fill: onlyStars ? "currentColor" : "none" }), "仅收藏"), refining && /* @__PURE__ */ MatrUI.createElement("button", { className: "lib-reset", onClick: () => resetFilters() }, "清除筛选"), hasCurrent && /* @__PURE__ */ MatrUI.createElement("button", { className: "lib-reset", onClick: () => resetFilters(current) }, "定位当前"), /* @__PURE__ */ MatrUI.createElement("span", { role: "status", className: "push" }, "共 ", filtered.length, " 项"), /* @__PURE__ */ MatrUI.createElement("select", { value: order, "aria-label": "模型排序", onChange: (e) => {
      sort(e.target.value);
      resetCursor();
    } }, Object.entries(orderings).map(([key, label2]) => /* @__PURE__ */ MatrUI.createElement("option", { value: key, key }, label2)))), removing ? /* @__PURE__ */ MatrUI.createElement("div", { className: "info-line lib-confirm", role: "alert" }, /* @__PURE__ */ MatrUI.createElement(Trash2, { size: 15 }), /* @__PURE__ */ MatrUI.createElement("strong", { title: removing.relativePath || removing.filename }, removing.name), /* @__PURE__ */ MatrUI.createElement("span", null, "仅移除索引，保留本地文件"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: busy, autoFocus: true, onClick: () => {
      confirm(void 0);
      input.current?.focus();
    } }, "取消"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", disabled: busy, onClick: () => forget(removing) }, "确认移除")) : report2 && /* @__PURE__ */ MatrUI.createElement("div", { className: "info-line", role: "status" }, report2, /* @__PURE__ */ MatrUI.createElement("button", { className: "icon push", title: "关闭提示", onClick: () => result("") }, /* @__PURE__ */ MatrUI.createElement(X, { size: 15 }))), /* @__PURE__ */ MatrUI.createElement("div", { className: "library-list", id: "local-model-list", ref: list }, !filtered.length && /* @__PURE__ */ MatrUI.createElement("div", { className: "empty" }, onlyStars ? /* @__PURE__ */ MatrUI.createElement(Heart, { size: 28 }) : /* @__PURE__ */ MatrUI.createElement(HardDrive, { size: 28 }), /* @__PURE__ */ MatrUI.createElement("strong", null, refining ? "没有匹配的模型" : importing ? "暂无" + kinds[importing] + "模型" : "尚未导入模型"), refining ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("span", null, onlyStars ? "点击模型旁的爱心即可收藏。" : "试试其他关键词或筛选条件。"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: () => resetFilters() }, "清除筛选")) : /* @__PURE__ */ MatrUI.createElement("span", null, "扫描本地文件夹、导入模型文件，或从在线模型下载。")), rows.map((m) => {
      const starred = favorites.has(m.id);
      const reason = unavailable(m);
      return /* @__PURE__ */ MatrUI.createElement("div", { className: "model-row" + (m.id === current ? " current" : "") + (m.id === active?.id ? " highlight" : ""), key: m.id }, /* @__PURE__ */ MatrUI.createElement(Cover, { model: m }), /* @__PURE__ */ MatrUI.createElement("div", { className: "model-id" }, /* @__PURE__ */ MatrUI.createElement("strong", { title: m.name }, m.name), /* @__PURE__ */ MatrUI.createElement("small", { title: m.relativePath || m.filename }, m.relativePath || m.filename)), /* @__PURE__ */ MatrUI.createElement("span", { className: "tag", title: m.origin ? m.origin.repo + "/" + m.origin.path + " · " + m.origin.revision : void 0 }, source(m)), /* @__PURE__ */ MatrUI.createElement("span", { className: "meta" }, m.family, /* @__PURE__ */ MatrUI.createElement("br", null), formatSize(m.size)), !request.node ? /* @__PURE__ */ MatrUI.createElement("select", { title: "模型分类", value: m.kind, disabled: busy, onChange: (e) => {
        confirm(void 0);
        if (used.includes(m.id)) {
          toast("请先在画布中更换该模型");
          return;
        }
        setModels(models.map((old) => old.id === m.id ? { ...m, kind: e.target.value } : old));
      } }, Object.entries(kinds).map(([k, v]) => /* @__PURE__ */ MatrUI.createElement("option", { key: k, value: k }, v))) : /* @__PURE__ */ MatrUI.createElement("span", { className: "type-name" }, kinds[m.kind]), /* @__PURE__ */ MatrUI.createElement("div", { className: "lib-actions" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", disabled: busy, "aria-pressed": starred, title: starred ? "取消收藏" : "收藏模型", onClick: () => toggleStar(m.id) }, /* @__PURE__ */ MatrUI.createElement(Heart, { size: 16, fill: starred ? "currentColor" : "none" })), /* @__PURE__ */ MatrUI.createElement("button", { disabled: busy, className: "icon", title: "移除索引", onClick: () => {
        if (used.includes(m.id)) return toast("该模型正在工作流中使用，请先更换");
        confirm(m.id);
        result("");
      } }, /* @__PURE__ */ MatrUI.createElement(Trash2, { size: 15 }))), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn apply", title: reason, disabled: busy || !!reason, onClick: () => chooseModel(m) }, reason ? m.kind === "text_encoder" && extension(m) === "safetensors" ? "组件" : "仅索引" : m.id === current ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Check, { size: 14 }), "当前") : request.node ? "选择" : m.kind === "lora" ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Plus, { size: 14 }), "叠加") : "使用"));
    })), /* @__PURE__ */ MatrUI.createElement("div", { className: "local-hint" }, /* @__PURE__ */ MatrUI.createElement(HardDrive, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("span", null, busy ? "正在更新模型索引…" : `已索引 ${local.length} 个本地模型`, " · 推理仅支持 safetensors"), /* @__PURE__ */ MatrUI.createElement("span", { id: "model-keys" }, "搜索框内 ↑ ↓ 选择 · Enter 使用"), pages > 1 && /* @__PURE__ */ MatrUI.createElement("div", { className: "lib-pages push" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "上一页", disabled: !page, onClick: () => resetCursor(filtered[(page - 1) * pageSize].id) }, /* @__PURE__ */ MatrUI.createElement(ChevronLeft, { size: 16 })), page + 1, " / ", pages, /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "下一页", disabled: page + 1 === pages, onClick: () => resetCursor(filtered[(page + 1) * pageSize].id) }, /* @__PURE__ */ MatrUI.createElement(ChevronRight, { size: 16 }))))));
  }

  // src/web/Cloud.tsx
  var templates = {
    image: { name: "poster.ad", title: "AI 广告海报", icon: Image2, sizes: ["1080x1920", "1080x1080", "1200x628"] },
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
  function number2(n) {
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
    const { name, title, sizes: sizes2, icon: Icon } = templates[mode];
    const video = mode === "video";
    const [active, setActive] = useState(() => loadActive(mode));
    const [draft, setDraft] = useState(() => active?.draft ?? (value?.mode === mode ? value : {
      mode,
      template: name,
      brief: prompt,
      style: "",
      size: sizes2[0],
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
    async function execute(label2, action) {
      if (lock.current) return;
      lock.current = true;
      setBusy(label2);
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
    const account = !session ? /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-muted" }, "正在读取连接状态…") : connected ? /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-account" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-row" }, /* @__PURE__ */ MatrUI.createElement("span", { className: "verse-online" }, "已连接"), /* @__PURE__ */ MatrUI.createElement("strong", null, user?.nickname || user?.id || "Matr Verse", space?.name && " · " + space.name), !question && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("button", { className: "verse-link push", disabled: !!busy, onClick: () => sessionAction("refresh") }, "刷新余额"), /* @__PURE__ */ MatrUI.createElement("button", { className: "verse-link", disabled: !!busy, onClick: () => sessionAction("disconnect") }, "断开"))), /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-row" }, /* @__PURE__ */ MatrUI.createElement("span", { className: "verse-origin", title: session.base }, session.base), /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }, "可用 ", /* @__PURE__ */ MatrUI.createElement("b", null, number2(available2)), " 漫点"), remaining != null && remaining >= 0 && /* @__PURE__ */ MatrUI.createElement("span", null, "今日剩余 ", number2(remaining)))) : /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-account" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-row" }, /* @__PURE__ */ MatrUI.createElement(LockKeyhole, { size: 15 }), /* @__PURE__ */ MatrUI.createElement("b", null, "连接创作者 API"), /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }, "未连接")), /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-signin" }, /* @__PURE__ */ MatrUI.createElement(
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
    )), /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-grid" }, /* @__PURE__ */ MatrUI.createElement("label", null, "视觉风格", /* @__PURE__ */ MatrUI.createElement("input", { value: draft.style, placeholder: "使用模板默认风格", onChange: (e) => patch({ style: e.target.value }) })), /* @__PURE__ */ MatrUI.createElement("label", null, "输出尺寸", /* @__PURE__ */ MatrUI.createElement("select", { value: draft.size, onChange: (e) => patch({ size: e.target.value }) }, sizes2.map((size) => /* @__PURE__ */ MatrUI.createElement("option", { key: size, value: size }, size.replace("x", " × "))))), video ? /* @__PURE__ */ MatrUI.createElement("label", null, "时长（10–120 秒）", /* @__PURE__ */ MatrUI.createElement(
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
    )) : /* @__PURE__ */ MatrUI.createElement("label", null, "候选底图", /* @__PURE__ */ MatrUI.createElement("select", { value: draft.n, onChange: (e) => patch({ n: Number(e.target.value) }) }, [1, 2, 3, 4].map((n) => /* @__PURE__ */ MatrUI.createElement("option", { key: n, value: n }, n, " 张")))), /* @__PURE__ */ MatrUI.createElement("label", null, "确认方式", /* @__PURE__ */ MatrUI.createElement("select", { value: draft.review, onChange: (e) => patch({ review: e.target.value === "auto" ? "auto" : "step" }) }, /* @__PURE__ */ MatrUI.createElement("option", { value: "step" }, "分步确认"), /* @__PURE__ */ MatrUI.createElement("option", { value: "auto" }, "自动执行")))), video && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-motion" }, /* @__PURE__ */ MatrUI.createElement(Switch, { label: "逐镜动态化", value: draft.animate, set: (animate) => patch({ animate }) }), "逐镜动态化", /* @__PURE__ */ MatrUI.createElement("span", null, draft.animate ? "生成动态镜头会增加云端预算" : "默认使用静帧运镜"))), (active || question) && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-summary" }, active?.runId && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-row" }, "任务编号 ", /* @__PURE__ */ MatrUI.createElement("code", null, active.runId), typeof run?.cost_credits === "number" && /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }, "已用 ", number2(run.cost_credits), " 漫点")), /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-row" }, /* @__PURE__ */ MatrUI.createElement("b", null, draft.size.replace("x", " × ")), /* @__PURE__ */ MatrUI.createElement("span", null, video ? draft.duration + " 秒 · " + (draft.animate ? "逐镜动态化" : "静帧运镜") : draft.n + " 张候选底图"), /* @__PURE__ */ MatrUI.createElement("span", null, draft.review === "step" ? "分步确认" : "自动执行")), question === "submit" && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-text" }, draft.brief, draft.style && /* @__PURE__ */ MatrUI.createElement("p", null, "视觉风格　", draft.style))), active && !active.runId && !question && !busy && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-notice" }, "尚未收到任务编号。请先在平台核实记录，重试会沿用同一请求编号，避免重复计费。", /* @__PURE__ */ MatrUI.createElement("code", null, active.requestId)), question && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-notice", role: "alert" }, question === "submit" && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, "将把下方请求发送到 ", /* @__PURE__ */ MatrUI.createElement("b", null, session?.base), "。平台会冻结漫点，生成中可能追加冻结，实际消耗按平台结算。"), question === "approve" && "确认后将继续云端生成，后续步骤可能产生额外费用。", question === "cancel" && "取消请求将发送到云端，已产生的费用可能仍需支付。", question === "reject" && "打回后该任务可能终止，已产生的费用可能仍需支付。", question === "forget" && "仅移除本机跟踪记录，云端任务仍可能运行并产生费用。请先保存任务编号或请求编号，重新提交可能重复计费。"), run && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, run.error && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-alert" }, run.error), steps.length > 0 && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-steps" }, steps.map((id2) => /* @__PURE__ */ MatrUI.createElement("span", { key: id2, className: run.nodes?.[id2]?.status }, run.nodes?.[id2]?.status === "succeeded" && /* @__PURE__ */ MatrUI.createElement(Check, { size: 12 }), outline(id2)))), waiting && !terminal && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-details" }, /* @__PURE__ */ MatrUI.createElement("strong", null, "请确认 · ", outline(waiting)), waitData?.deadline && /* @__PURE__ */ MatrUI.createElement("p", null, "截止时间　", new Date(waitData.deadline).toLocaleString("zh-CN")), /* @__PURE__ */ MatrUI.createElement("pre", null, JSON.stringify(Object.fromEntries(steps.filter((k) => run.nodes?.[k]?.output != null).map((k) => [outline(k), run.nodes?.[k]?.output])), null, 2)), !question && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-row verse-review" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", disabled: !!busy, onClick: () => confirm("reject") }, "打回"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", disabled: !!busy, onClick: () => confirm("approve") }, "通过并继续"))), terminal === "done" && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-files" }, !downloads && /* @__PURE__ */ MatrUI.createElement("span", { className: "verse-muted" }, "目前没有可下载的文件，请在平台查看审核与导出权限。"), Array.from({ length: downloads }, (_, i) => {
      const file = active?.files[i];
      return /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-row", key: i }, /* @__PURE__ */ MatrUI.createElement("span", null, file || "云端作品 " + (i + 1)), file && /* @__PURE__ */ MatrUI.createElement("button", { className: "verse-link push", onClick: () => setPicked(file) }, "预览"), /* @__PURE__ */ MatrUI.createElement("button", { className: file ? "verse-link" : "btn push", disabled: !!busy, onClick: () => download(i) }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 14 }), " ", file ? "重新下载" : "下载作品"));
    }), picked && (/\.(webm|mp4|mov)$/i.test(picked) ? /* @__PURE__ */ MatrUI.createElement("video", { controls: true, src: "/outputs/" + encodeURIComponent(picked) }) : /* @__PURE__ */ MatrUI.createElement("img", { alt: "已下载的云端作品", src: "/outputs/" + encodeURIComponent(picked) })), files.length > 0 && /* @__PURE__ */ MatrUI.createElement("button", { className: "verse-link", onClick: () => native("openOutputs").catch(report) }, /* @__PURE__ */ MatrUI.createElement(FolderOpen, { size: 15 }), " 打开输出目录"))), !active?.runId && template2 && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-cost" }, typeof template2.budget === "number" && /* @__PURE__ */ MatrUI.createElement("div", null, "模板基础预算　", number2(template2.budget), " 漫点（实际冻结额随参数调整）"), template2.meta?.cost_hint && /* @__PURE__ */ MatrUI.createElement("div", null, "平台费用参考　", template2.meta.cost_hint)), !question && /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-note" }, /* @__PURE__ */ MatrUI.createElement(Info, { size: 15 }), /* @__PURE__ */ MatrUI.createElement("div", null, active ? "关闭窗口不会取消云端任务。重新打开此面板可查看最新状态。" : "云模板不使用本地底模、LoRA 和采样参数。保存草稿不会提交任务。")), /* @__PURE__ */ MatrUI.createElement("div", { className: "verse-details" }, question !== "submit" && /* @__PURE__ */ MatrUI.createElement("button", { className: "verse-toggle", "aria-expanded": expanded, onClick: () => expand(!expanded) }, /* @__PURE__ */ MatrUI.createElement(Braces, { size: 15 }), " 查看请求 JSON ", /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 14 })), (expanded || question === "submit") && /* @__PURE__ */ MatrUI.createElement("pre", null, preview || "请先填写创作需求及有效参数。")), active && !terminal && !question && (!active.runId || !matches || pollError) && /* @__PURE__ */ MatrUI.createElement("button", { className: "verse-link", disabled: !!busy, onClick: () => confirm("forget") }, "停止跟踪此任务")), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-foot verse-actions" }, question ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", disabled: !!busy || question === "submit" && !valid, onClick: () => perform(question) }, busy || confirmLabels[question]), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: !!busy, onClick: () => confirm() }, "返回")) : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", disabled: !!busy, onClick: () => close(true) }, /* @__PURE__ */ MatrUI.createElement(Monitor, { size: 15 }), "切回本地"), busy ? /* @__PURE__ */ MatrUI.createElement("span", { className: "verse-muted push" }, busy, "…") : active?.runId ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, terminal ? /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", onClick: () => {
      void remember(void 0);
      setRun(void 0);
      setPicked("");
      setError("");
    } }, "新建任务") : /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: !matches || !run, onClick: () => confirm("cancel") }, "取消云端任务"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", onClick: () => close() }, "关闭")) : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, !active && /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: !durationOK, onClick: () => {
      onSave(draft);
      notify("已选择云端算力，草稿已保留在本机");
    } }, /* @__PURE__ */ MatrUI.createElement(Save, { size: 15 }), "保存草稿"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary" + (active ? " push" : ""), disabled: !valid, onClick: () => confirm("submit") }, /* @__PURE__ */ MatrUI.createElement(Play, { size: 14, fill: "currentColor" }), active ? "核对并重试" : "核对云端任务")))));
  }

  // src/web/resultData.ts
  var statusText = { done: "已完成", failed: "失败", canceled: "已取消" };
  var filters = {
    gallery: { all: "全部", image: "图像", video: "视频", starred: "收藏" },
    history: { all: "全部", ...statusText }
  };
  function describe(job, models) {
    const { cloud: cloud2, flow, mode } = job;
    const branch = cloud2 ? void 0 : activeBranch(flow, mode);
    const size = branch?.size?.data;
    const h3 = mode === "video" && job.inference?.videoFamily === "minimax";
    const params = branch?.sampler?.data;
    const sampler = h3 && params ? { ...params, algorithm: "res_multistep", scheduler: "Simple", cfg: void 0 } : params;
    const model = models.find((item) => item.id === branch?.model?.data.model);
    const demo = job.demo ?? (!job.files?.length && !job.runId && !job.error);
    const duration2 = cloud2?.duration ?? size?.seconds;
    const description = [
      demo ? "旧版演示" : cloud2 ? "Matr Verse" : "本地",
      mode === "video" ? "视频" : "图像",
      cloud2?.size?.replace("x", " × ") ?? (size?.w && size.h ? size.w + " × " + size.h : ""),
      mode === "video" && duration2 ? duration2 + " 秒" : "",
      cloud2?.template ?? model?.name
    ].filter(Boolean).join(" · ");
    const prompt = cloud2?.brief ?? branch?.positive?.data.prompt;
    const negative = h3 ? void 0 : branch?.negative?.data.prompt;
    const search = [flow.name, description, prompt, negative, cloud2?.style, model?.filename, sampler?.seed, job.runId].join(" ");
    return { job, description, prompt, negative, sampler, search };
  }
  var samples2 = [
    { mode: "image", title: "夏日海风" },
    { mode: "video", title: "晴空海岸" }
  ];
  var keyOf = (tile) => tile.product?.file ?? tile.mode;
  function indexResults(products, jobs, models) {
    const entries = [...jobs].sort((a, b) => b.time - a.time).map((job) => describe(job, models));
    const byFile = /* @__PURE__ */ new Map();
    for (const entry of entries) entry.job.files?.forEach((file, i) => {
      const suffix = (entry.job.files?.length ?? 0) > 1 ? " · " + (i + 1) : "";
      if (!byFile.has(file)) byFile.set(file, { entry, title: entry.job.flow.name + suffix });
    });
    const tiles = [...products].sort((a, b) => b.time - a.time).map((product) => ({
      product,
      mode: product.mode,
      title: product.file,
      ...byFile.get(product.file)
    }));
    return { entries, tiles, byFile: new Map(tiles.map((tile) => [keyOf(tile), tile])) };
  }
  function filterResults({ entries, tiles, byFile }, view, query, filter, starred) {
    const gallery = view === "gallery";
    const words3 = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    function matches(...fields) {
      if (!words3.length) return true;
      const text3 = fields.join(" ").toLowerCase();
      return words3.every((word) => text3.includes(word));
    }
    const history = gallery ? [] : entries.filter(({ job, search }) => (filter === "all" || filter === job.status) && matches(search, job.files?.join(" "), job.error, statusText[job.status]));
    const historyItems = history.flatMap(({ job }) => job.files?.flatMap((file) => byFile.get(file) ?? []) ?? []);
    const fallback = samples2.filter((s) => !tiles.length || filter === "starred" && starred[s.mode]);
    const visible = gallery ? tiles.concat(fallback).filter((tile) => (filter === "starred" ? starred[keyOf(tile)] : filter === "all" || filter === tile.mode) && matches(tile.title, tile.product?.file, tile.entry?.search)) : [];
    const noFavorites = gallery && filter === "starred" && !words3.length && !visible.length;
    return { history, items: gallery ? visible : historyItems, narrowed: !!words3.length || filter !== "all", noFavorites };
  }
  function sameModeResults(mode, product, products, jobs, models) {
    if (!product) return { items: samples2.filter((item) => item.mode === mode), start: 0 };
    const matching = products.filter((item) => item.mode === mode);
    if (!matching.some((item) => item.file === product.file)) matching.push(product);
    const { tiles: items } = indexResults(matching, jobs, models);
    return { items, start: items.findIndex((item) => item.product?.file === product.file) };
  }

  // src/web/Results.tsx
  var time = new Intl.DateTimeFormat("zh-CN", { dateStyle: "short", timeStyle: "medium", hour12: false });
  var shortTime = new Intl.DateTimeFormat("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
  function metadata({ mode, product }) {
    if (!product) return mode === "image" ? "PNG · 1122 × 1402" : "WebM · 960 × 540 · 24 fps · 4 秒";
    const dimensions2 = product.width && product.height ? product.width + " × " + product.height : "";
    return [time.format(product.time), dimensions2, formatSize(product.bytes)].filter(Boolean).join(" · ");
  }
  function save({ mode, product }) {
    if (!product) return downloadMedia(mode);
    native("exportProduct", product.file).then((ok) => {
      if (ok) notify("作品已另存");
    }).catch(report);
  }
  function ResultTile({ tile, preview }) {
    const { star, starred } = useStudio();
    const [broken, unavailable2] = useState(false);
    const { product, title, mode } = tile;
    const key = keyOf(tile);
    const src = product?.url ?? media[mode];
    const Icon = mode === "image" ? Image2 : Film;
    const meta = product ? metadata(tile) : "内置示例";
    return /* @__PURE__ */ MatrUI.createElement("div", { className: "result-card result-" + mode }, /* @__PURE__ */ MatrUI.createElement("button", { className: "result-thumb", title: "查看" + title, "data-result-file": key, onClick: preview }, broken ? /* @__PURE__ */ MatrUI.createElement("small", null, "预览不可用，可尝试另存文件") : mode === "image" ? /* @__PURE__ */ MatrUI.createElement("img", { src, alt: title, loading: "lazy", onError: () => unavailable2(true) }) : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("video", { src, muted: true, preload: "metadata", playsInline: true, tabIndex: -1, onError: () => unavailable2(true) }), /* @__PURE__ */ MatrUI.createElement("span", null, /* @__PURE__ */ MatrUI.createElement(Play, { size: 16, fill: "currentColor" }))), /* @__PURE__ */ MatrUI.createElement("em", null, product ? product.file.split(".").pop()?.toUpperCase() : "示例")), /* @__PURE__ */ MatrUI.createElement("div", { className: "result-tools" }, /* @__PURE__ */ MatrUI.createElement(Icon, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("div", { className: "result-info" }, /* @__PURE__ */ MatrUI.createElement("strong", { title: product?.file ?? title }, title), /* @__PURE__ */ MatrUI.createElement("span", { title: meta }, product ? shortTime.format(product.time) + " · " + formatSize(product.bytes) : meta)), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon push", title: starred[key] ? "取消收藏" : "收藏", "aria-pressed": !!starred[key], onClick: () => star(key) }, /* @__PURE__ */ MatrUI.createElement(Heart, { size: 16, fill: starred[key] ? "currentColor" : "none" })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: product ? "另存作品" : "下载示例", onClick: () => save(tile) }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 16 }))));
  }
  function HistoryRow({ entry, restore, byFile, preview }) {
    const { job, description } = entry;
    const { cloud: cloud2, flow, status, files = [] } = job;
    const Source = cloud2 ? Cloud : Monitor;
    return /* @__PURE__ */ MatrUI.createElement("div", { className: "result-row" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "result-job" }, /* @__PURE__ */ MatrUI.createElement("span", { className: "result-source" + (cloud2 ? " result-cloud" : "") }, /* @__PURE__ */ MatrUI.createElement(Source, { size: 18 })), /* @__PURE__ */ MatrUI.createElement("div", { className: "result-info" }, /* @__PURE__ */ MatrUI.createElement("strong", { title: flow.name }, flow.name), /* @__PURE__ */ MatrUI.createElement("span", { title: description }, description)), /* @__PURE__ */ MatrUI.createElement("div", { className: "result-time" }, /* @__PURE__ */ MatrUI.createElement("span", { className: "result-" + status }, statusText[status]), /* @__PURE__ */ MatrUI.createElement("time", null, time.format(job.time))), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: () => restore(job) }, /* @__PURE__ */ MatrUI.createElement(RotateCcw, { size: 14 }), "恢复工作流")), job.runId && /* @__PURE__ */ MatrUI.createElement("div", { className: "result-run" }, "云端任务 ID　", job.runId), job.error && /* @__PURE__ */ MatrUI.createElement("div", { className: status === "canceled" ? "result-run" : "result-error" }, job.error), files.length > 0 && /* @__PURE__ */ MatrUI.createElement("div", { className: "result-links" }, files.map((file, i) => {
      const item = byFile.get(file);
      return /* @__PURE__ */ MatrUI.createElement(
        "button",
        {
          key: file,
          title: file,
          disabled: !item,
          "data-result-file": file,
          onClick: () => item && preview(item)
        },
        item ? item.mode === "image" ? /* @__PURE__ */ MatrUI.createElement(Image2, { size: 14 }) : /* @__PURE__ */ MatrUI.createElement(Film, { size: 14 }) : null,
        item ? "查看作品" : "文件已移走",
        files.length > 1 ? " " + (i + 1) : ""
      );
    })));
  }
  function Picture({ src, title, original, fail }) {
    const ref = useRef(null);
    const drag = useRef();
    function center() {
      const el = ref.current;
      if (!el || !original) return;
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
      el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
    }
    useEffect(center, [original]);
    return /* @__PURE__ */ MatrUI.createElement(
      "div",
      {
        className: "viewer" + (original ? " result-original" : ""),
        ref,
        onPointerDown: (e) => {
          if (!original || e.button !== 0) return;
          const el = e.currentTarget;
          drag.current = { x: e.clientX + el.scrollLeft, y: e.clientY + el.scrollTop };
          el.setPointerCapture(e.pointerId);
        },
        onPointerMove: (e) => {
          if (!original || !drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          e.currentTarget.scrollLeft = drag.current.x - e.clientX;
          e.currentTarget.scrollTop = drag.current.y - e.clientY;
        },
        onLostPointerCapture: () => {
          drag.current = void 0;
        }
      },
      /* @__PURE__ */ MatrUI.createElement("img", { src, alt: title, draggable: false, onLoad: center, onError: fail })
    );
  }
  function Viewer({ items, start, close, restore, back }) {
    const { star, starred } = useStudio();
    const [index, setIndex] = useState(start);
    const [details, toggle] = useState(!!items[start].entry);
    const [original, zoom] = useState(false);
    const [broken, unavailable2] = useState(false);
    const tile = items[index];
    const { mode, title, product, entry } = tile;
    const file = keyOf(tile);
    const src = product?.url ?? media[mode];
    const sampler = entry?.sampler;
    const favorite = !!starred[file];
    function step2(by) {
      if (index + by < 0 || index + by >= items.length) return;
      unavailable2(false);
      zoom(false);
      setIndex(index + by);
    }
    useEffect(() => {
      function keys2(e) {
        if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.target instanceof HTMLVideoElement || document.fullscreenElement) return;
        if (mode === "image" && !broken && (e.key === "1" || e.key === "f")) {
          e.preventDefault();
          if (!e.repeat) zoom((v) => e.key === "1" && !v);
          return;
        }
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        step2(e.key === "ArrowLeft" ? -1 : 1);
      }
      window.addEventListener("keydown", keys2);
      return () => window.removeEventListener("keydown", keys2);
    }, [index, items, broken]);
    return /* @__PURE__ */ MatrUI.createElement(Modal, { title: "作品预览", width: 1070, icon: mode === "image" ? Image2 : Film, close, extra: /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("span", { className: "result-name", title: product?.file, "aria-live": "polite" }, title, !product && " · 示例"), items.length > 1 && /* @__PURE__ */ MatrUI.createElement("div", { className: "result-step" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "上一件 (←)", disabled: !index, onClick: () => step2(-1) }, /* @__PURE__ */ MatrUI.createElement(ChevronLeft, { size: 18 })), /* @__PURE__ */ MatrUI.createElement("span", null, index + 1, " / ", items.length), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "下一件 (→)", disabled: index === items.length - 1, onClick: () => step2(1) }, /* @__PURE__ */ MatrUI.createElement(ChevronRight, { size: 18 }))), mode === "image" && !broken && /* @__PURE__ */ MatrUI.createElement(
      "button",
      {
        className: "icon result-zoom",
        title: original ? "适应窗口 (F)" : "原始尺寸 (1) · 按住拖动查看",
        "aria-pressed": original,
        onClick: () => zoom(!original)
      },
      "1:1"
    ), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon result-toggle", title: "作品信息", "aria-pressed": details, onClick: () => toggle(!details) }, /* @__PURE__ */ MatrUI.createElement(Info, { size: 18 }))) }, /* @__PURE__ */ MatrUI.createElement("div", { className: "result-stage" }, broken ? /* @__PURE__ */ MatrUI.createElement("div", { className: "viewer" }, /* @__PURE__ */ MatrUI.createElement("span", { className: "hint" }, "无法预览此作品，可尝试另存文件后打开。")) : mode === "image" ? /* @__PURE__ */ MatrUI.createElement(Picture, { key: file, src, title, original, fail: () => unavailable2(true) }) : /* @__PURE__ */ MatrUI.createElement("div", { className: "viewer" }, /* @__PURE__ */ MatrUI.createElement("video", { key: file, controls: true, muted: true, loop: true, autoPlay: true, src, onError: () => unavailable2(true) })), details && /* @__PURE__ */ MatrUI.createElement("section", { className: "result-detail", key: file }, /* @__PURE__ */ MatrUI.createElement("h3", null, product ? "作品信息" : "内置示例"), /* @__PURE__ */ MatrUI.createElement("p", null, product?.file ?? title), /* @__PURE__ */ MatrUI.createElement("p", null, product ? time.format(product.time) : metadata(tile)), product && /* @__PURE__ */ MatrUI.createElement("p", null, product.width && product.height ? product.width + " × " + product.height + " · " : "", formatSize(product.bytes)), entry && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("h3", null, "生成参数"), /* @__PURE__ */ MatrUI.createElement("p", null, entry.description), sampler && /* @__PURE__ */ MatrUI.createElement("p", null, [
      sampler.algorithm,
      sampler.scheduler,
      sampler.steps && sampler.steps + " 步",
      sampler.cfg != null && "CFG " + sampler.cfg
    ].filter(Boolean).join(" · ")), sampler?.seed != null && /* @__PURE__ */ MatrUI.createElement("p", null, "种子 ", sampler.seed), entry.prompt && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("h3", null, entry.job.cloud ? "创作需求" : "正向提示词"), /* @__PURE__ */ MatrUI.createElement("p", null, entry.prompt)), entry.negative && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("h3", null, "负向提示词"), /* @__PURE__ */ MatrUI.createElement("p", null, entry.negative)), entry.job.cloud?.style && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("h3", null, "风格"), /* @__PURE__ */ MatrUI.createElement("p", null, entry.job.cloud.style))), !entry && product && /* @__PURE__ */ MatrUI.createElement("p", null, "近期记录中未找到关联任务，无法恢复工作流。"))), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-foot result-foot" }, back ? /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", title: back + " (Esc)", onClick: close }, /* @__PURE__ */ MatrUI.createElement(ChevronLeft, { size: 16 }), back) : /* @__PURE__ */ MatrUI.createElement("span", { className: "hint" }, metadata(tile)), /* @__PURE__ */ MatrUI.createElement("div", { className: "push" }), restore && entry && /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: () => restore(entry.job) }, /* @__PURE__ */ MatrUI.createElement(RotateCcw, { size: 15 }), "恢复工作流"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", "aria-pressed": favorite, onClick: () => star(file) }, /* @__PURE__ */ MatrUI.createElement(Heart, { size: 16, fill: favorite ? "#ef6076" : "none" }), favorite ? "已收藏" : "收藏"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", onClick: () => save(tile) }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 16 }), "另存为")));
  }
  function MediaViewer({ mode, product, jobs, ...props }) {
    const { products, models } = useStudio();
    const [selection2] = useState(() => sameModeResults(mode, product, products, jobs, models));
    return /* @__PURE__ */ MatrUI.createElement(Viewer, { ...selection2, ...props });
  }
  function Results({ view, jobs, close, restore, running, phase, progress = 0 }) {
    const { products = [], models, starred } = useStudio();
    const [query, search] = useState("");
    const [filter, select] = useState("all");
    const [limit2, setLimit] = useState(18);
    const [selection2, preview] = useState();
    const list = useRef(null);
    const previous = useRef();
    const gallery = view === "gallery";
    const title = gallery ? "作品库" : "任务记录";
    function reset() {
      setLimit(18);
      if (list.current) list.current.scrollTop = 0;
    }
    function browse(items2, tile) {
      previous.current = { offset: list.current?.scrollTop ?? 0, file: keyOf(tile) };
      preview({ items: items2, start: items2.indexOf(tile) });
    }
    useEffect(() => {
      if (!selection2 && list.current && previous.current) {
        const { offset, file } = previous.current;
        list.current.scrollTop = offset;
        const target = Array.from(list.current.querySelectorAll("[data-result-file]")).find((b) => b.dataset.resultFile === file);
        target?.focus({ preventScroll: true });
        previous.current = void 0;
      }
    }, [selection2]);
    if (selection2) return /* @__PURE__ */ MatrUI.createElement(Viewer, { ...selection2, back: "返回" + title, close: () => preview(void 0), restore });
    const index = indexResults(products, jobs, models);
    const { history, items, narrowed, noFavorites } = filterResults(index, view, query, filter, starred);
    const total = gallery ? items.length : history.length;
    return /* @__PURE__ */ MatrUI.createElement(Modal, { title, icon: gallery ? Images : History, width: 908, close }, !gallery && running && /* @__PURE__ */ MatrUI.createElement("div", { className: "result-live" }, /* @__PURE__ */ MatrUI.createElement(Monitor, { size: 18 }), /* @__PURE__ */ MatrUI.createElement("strong", null, running.flow.name), /* @__PURE__ */ MatrUI.createElement("span", null, phase || "正在运行"), /* @__PURE__ */ MatrUI.createElement("progress", { value: progress, max: 100 }), /* @__PURE__ */ MatrUI.createElement("b", null, progress, "%")), /* @__PURE__ */ MatrUI.createElement("div", { className: "result-bar" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "result-filter" }, Object.entries(filters[view]).map(([key, label2]) => /* @__PURE__ */ MatrUI.createElement(
      "button",
      {
        key,
        "aria-pressed": filter === key,
        onClick: () => {
          reset();
          select(key);
        }
      },
      label2
    ))), /* @__PURE__ */ MatrUI.createElement("label", { className: "search" }, /* @__PURE__ */ MatrUI.createElement(Search, { size: 15 }), /* @__PURE__ */ MatrUI.createElement(
      "input",
      {
        "aria-label": "搜索" + title,
        placeholder: gallery ? "名称、文件名或提示词" : "工作流、提示词或错误信息",
        value: query,
        onChange: (e) => {
          reset();
          search(e.target.value);
        }
      }
    ), query && /* @__PURE__ */ MatrUI.createElement("button", { title: "清空搜索", onClick: () => {
      reset();
      search("");
    } }, /* @__PURE__ */ MatrUI.createElement(X, { size: 14 }))), /* @__PURE__ */ MatrUI.createElement("span", { "aria-live": "polite" }, gallery && !products.length ? "内置示例" : "共 " + total + (gallery ? " 件" : " 条")), gallery && /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: () => native("openOutputs").catch(report) }, /* @__PURE__ */ MatrUI.createElement(FolderOpen, { size: 15 }), "打开输出目录")), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-body result-list", ref: list }, !total && /* @__PURE__ */ MatrUI.createElement("div", { className: "result-empty" }, narrowed ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Search, { size: 28 }), /* @__PURE__ */ MatrUI.createElement("strong", null, noFavorites ? "暂无收藏" : "没有匹配的" + (gallery ? "作品" : "任务")), noFavorites && /* @__PURE__ */ MatrUI.createElement("span", null, "点击作品下方的爱心即可收藏。"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: () => {
      reset();
      search("");
      select("all");
    } }, "清除筛选")) : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(History, { size: 30 }), /* @__PURE__ */ MatrUI.createElement("strong", null, running ? "任务正在运行" : "暂无任务记录"), "任务结束后，可在这里查看作品或恢复工作流。")), gallery ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("div", { className: "result-grid" + (!products.length && items.length === 2 ? " result-samples" : "") }, items.slice(0, limit2).map((tile) => /* @__PURE__ */ MatrUI.createElement(ResultTile, { key: keyOf(tile), tile, preview: () => browse(items, tile) }))), total > limit2 && /* @__PURE__ */ MatrUI.createElement("button", { className: "btn result-more", onClick: () => setLimit(limit2 + 18) }, "查看更多 · 还有 ", total - limit2, " 件")) : history.map((entry) => /* @__PURE__ */ MatrUI.createElement(
      HistoryRow,
      {
        key: entry.job.id,
        entry,
        restore,
        byFile: index.byFile,
        preview: (tile) => browse(items, tile)
      }
    ))));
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
    const { model } = activeBranch(flow, "video");
    return models.find((m) => m.id === model?.data.model)?.family === "MiniMax H3";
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
    const [provider, source2] = useState(() => read("hubProvider", "modelscope") === "hf" ? "hf" : "modelscope");
    const [token, auth] = useState("");
    const [rows, list] = useState([]);
    const [checking, check] = useState(true);
    const [choices, select] = useState({});
    const [error, warn] = useState("");
    const [paused, pause] = useState(false);
    const [current, step2] = useState();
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
          step2({ item, index: index + 1, count: plan.items.length });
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
        step2(void 0);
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
      source2(next);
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
    const installed2 = !active && !failed && !paused && (current || setup.installed || state === "done");
    const progress = Number.isFinite(setup.progress) ? Math.min(100, Math.max(0, setup.progress)) : void 0;
    const blocking = setup.ready === false && !active && !current;
    const detail = setup.error || setup.message || (blocking ? "请检查显卡、驱动和安装目录后重试。" : "");
    const action = installed2 ? "切换到此环境" : paused ? "继续安装" : failed ? "重新安装" : "一键安装推理环境";
    const ActionIcon = installed2 || paused ? Play : failed ? RotateCcw : Download;
    const disk = [
      bytes != null && !installed2 && (!active || state === "downloading") ? (active || paused ? formatSize(received ?? 0) + " / " : "安装包 ") + formatSize(bytes) : "",
      required != null && !installed2 && !active ? "需要 " + formatSize(required) : "",
      free != null && !installed2 && !active ? "可用 " + formatSize(free) : ""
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
    function component(label2, key) {
      const kind = key.endsWith("Encoder") || key.startsWith("clip") ? "text_encoder" : "vae";
      const list = models.filter((m) => m.id.startsWith("local:") && m.kind === kind && /\.safetensors$/i.test(m.filename));
      const auto = mode === "image" ? split ? "请选择配套文件" : "使用底模内置组件" : "自动匹配 · " + (autoComponent(models, h3, kind)?.filename || "未找到配套文件");
      const value = options[key];
      const current = list.find((m) => m.id === value);
      return /* @__PURE__ */ MatrUI.createElement("label", { className: "cfg-field" }, /* @__PURE__ */ MatrUI.createElement("span", null, label2), /* @__PURE__ */ MatrUI.createElement("select", { disabled: locked, value, title: value ? current?.filename || "索引失效，请重新选择" : auto, onChange: (e) => change({ [key]: e.target.value }) }, /* @__PURE__ */ MatrUI.createElement("option", { value: "" }, auto), value && !current && /* @__PURE__ */ MatrUI.createElement("option", { disabled: true, value }, "文件已移除，请重新选择"), list.map((m) => /* @__PURE__ */ MatrUI.createElement("option", { key: m.id, value: m.id }, m.relativePath || m.filename))));
    }
    return /* @__PURE__ */ MatrUI.createElement(Modal, { title: "工作台设置", icon: Settings2, width: 698, close: () => {
      if (!installing.current) close();
    } }, /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-tabs", role: "group", "aria-label": "设置分类" }, tabs.map(([id2, label2, Icon]) => /* @__PURE__ */ MatrUI.createElement(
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
      label2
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
    )), rt?.found ? /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-paths" }, /* @__PURE__ */ MatrUI.createElement("span", null, "引擎目录"), /* @__PURE__ */ MatrUI.createElement("code", null, rt.root), /* @__PURE__ */ MatrUI.createElement("span", null, "Python"), /* @__PURE__ */ MatrUI.createElement("code", null, rt.python)) : /* @__PURE__ */ MatrUI.createElement("p", { className: "cfg-warning" }, rt?.message || "正在查找 ComfyUI 和 CUDA 版 PyTorch…"), /* @__PURE__ */ MatrUI.createElement("p", { className: "cfg-trust" }, /* @__PURE__ */ MatrUI.createElement(Info, { size: 14 }), "验证和生成会执行上述 Python 环境中的 ComfyUI，请只使用可信安装目录。"), /* @__PURE__ */ MatrUI.createElement(Environment, { ...environment, busy: locked }), /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-row" }, /* @__PURE__ */ MatrUI.createElement("div", null, "低显存模式", /* @__PURE__ */ MatrUI.createElement("small", null, "减小生图时的显存占用，生视频时自动启用")), /* @__PURE__ */ MatrUI.createElement(Switch, { label: "低显存模式", value: options.lowMemory, set: (lowMemory) => change({ lowMemory }) })), /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-row" }, /* @__PURE__ */ MatrUI.createElement("div", null, "完成后自动释放显存", /* @__PURE__ */ MatrUI.createElement("small", null, loaded ? "本地引擎已加载" : "当前未驻留模型", " · 关闭后可复用推理进程")), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: !loaded || locked, onClick: () => perform("正在释放显存…", release) }, "释放显存"), /* @__PURE__ */ MatrUI.createElement(Switch, { label: "完成后自动释放显存", value: options.autoRelease, set: (autoRelease) => change({ autoRelease }) }))), tab === "models" && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-line" }, /* @__PURE__ */ MatrUI.createElement(HardDrive, { size: 17 }), /* @__PURE__ */ MatrUI.createElement("h3", null, "已索引 ", models.filter((m) => !m.example).length, " 个本地模型"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: locked || !rt?.found, onClick: () => perform("正在扫描引擎模型目录…", scan) }, /* @__PURE__ */ MatrUI.createElement(Scan, { size: 15 }), "重新扫描")), mode === "video" && /* @__PURE__ */ MatrUI.createElement("label", { className: "cfg-field" }, /* @__PURE__ */ MatrUI.createElement("span", null, "视频系列"), /* @__PURE__ */ MatrUI.createElement("select", { disabled: locked, value: options.videoFamily, onChange: (e) => change({ videoFamily: e.target.value }) }, /* @__PURE__ */ MatrUI.createElement("option", { value: "auto" }, "自动匹配", options.videoFamily === "auto" && base ? " · " + family : ""), /* @__PURE__ */ MatrUI.createElement("option", { value: "minimax" }, "MiniMax H3"), /* @__PURE__ */ MatrUI.createElement("option", { value: "wan" }, "Wan 2.1"))), /* @__PURE__ */ MatrUI.createElement(Companions, { ...{ mode, base, models, options, change, downloads, onBusy }, busy: busy || pending2 || environment.busy || packing }), /* @__PURE__ */ MatrUI.createElement("h3", null, "手动选择本地组件"), mode === "image" ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, component("图像 VAE", "imageVae"), component("CLIP-L", "clipL"), imageFamily(base, options) === "sdxl" && component("CLIP-G", "clipG")) : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, component("视频 VAE", h3 ? "h3Vae" : "wanVae"), component("文本编码器", h3 ? "h3Encoder" : "wanEncoder"), /* @__PURE__ */ MatrUI.createElement("div", { className: "note" }, h3 ? "MiniMax H3 生成 24 fps 静音视频，仅使用正向提示词。请关闭所有 LoRA，宽高自动对齐到 32 的倍数。" : "Wan 2.1 支持正向、负向提示词和多组 LoRA，宽高自动对齐到 16 的倍数。"))), tab === "canvas" && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("h3", null, "画布与保存"), [["dots", "显示画布点阵"], ["map", "显示小地图"], ["save", "在本机自动保存工作流"]].map(([key, label2]) => /* @__PURE__ */ MatrUI.createElement("div", { key, className: "cfg-row" }, label2, /* @__PURE__ */ MatrUI.createElement(Switch, { value: prefs[key], set: () => toggle(key), label: label2 }))), /* @__PURE__ */ MatrUI.createElement("h3", null, "云端算力"), /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-row" }, /* @__PURE__ */ MatrUI.createElement("div", null, "Matr Verse", /* @__PURE__ */ MatrUI.createElement("small", null, "连接工作区，选择云端模板并管理任务")), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: cloud2 }, /* @__PURE__ */ MatrUI.createElement(Cloud, { size: 16 }), "配置云端算力"))), tab === "updates" && /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-row" }, /* @__PURE__ */ MatrUI.createElement("div", null, /* @__PURE__ */ MatrUI.createElement("h3", null, "Matr Studio ", version && "v" + version), /* @__PURE__ */ MatrUI.createElement("small", null, "Windows x64 · 稳定版")), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn " + (!update?.available ? "primary" : ""), disabled: pending2, onClick: check }, /* @__PURE__ */ MatrUI.createElement(RotateCcw, { size: 15 }), "检查更新")), update?.available && /* @__PURE__ */ MatrUI.createElement("section", { className: "cfg-release" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "cfg-line" }, /* @__PURE__ */ MatrUI.createElement("h3", null, "可升级至 v", update.version), /* @__PURE__ */ MatrUI.createElement("span", { className: "hint" }, formatSize(update.bytes))), /* @__PURE__ */ MatrUI.createElement("p", null, update.notes), /* @__PURE__ */ MatrUI.createElement("small", null, "请先保存工作流。确认后将下载并校验安装包，退出客户端并启动安装程序。"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", disabled: locked || downloading(downloads.transfer), onClick: () => install(update) }, /* @__PURE__ */ MatrUI.createElement(Download, { size: 15 }), "确认下载并安装 v", update.version)), /* @__PURE__ */ MatrUI.createElement("p", { className: "cfg-trust" }, /* @__PURE__ */ MatrUI.createElement(LockKeyhole, { size: 15 }), "更新清单使用 Ed25519 签名，安装前会核对文件大小和 SHA-256。"), /* @__PURE__ */ MatrUI.createElement("p", { className: "note" }, "默认从 GitHub 公开仓库 XiaoZhengRS/Matr-Studio 获取稳定版，无需登录或安装 Git。可通过 MATR_UPDATE_FEED 指定其他更新源。"))), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-foot cfg-foot" }, /* @__PURE__ */ MatrUI.createElement("div", { role: "status", className: status.error ? "cfg-warning" : status.text ? "cfg-result" : "hint" }, pending2 ? /* @__PURE__ */ MatrUI.createElement("i", null) : status.error ? /* @__PURE__ */ MatrUI.createElement(Info, { size: 15 }) : status.text ? /* @__PURE__ */ MatrUI.createElement(Check, { size: 15 }) : null, /* @__PURE__ */ MatrUI.createElement("span", null, status.text || "设置自动保存到本机")), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", disabled: installing.current, onClick: close }, "完成")));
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
    const generated = (m) => products.find((p) => p.mode === m && !p.file.startsWith("matr_import_"));
    const latest = { image: generated("image"), video: generated("video") };
    const h3 = miniMax(project.video, models, options);
    const card = gpu?.devices.find((d) => d.index === options.device);
    const [prefs, setPrefs] = useState(() => read("prefs", { dots: true, map: true, save: true }));
    const [showSide, sidebar] = useState(innerWidth >= 1170);
    const [compact, compactView] = useState(innerHeight < 850);
    useEffect(() => {
      const width = matchMedia("(max-width:1029px)");
      const height = matchMedia("(max-height:849px)");
      const resize = () => {
        if (width.matches) sidebar(false);
      };
      const adapt = () => compactView(height.matches);
      width.addEventListener("change", resize);
      height.addEventListener("change", adapt);
      return () => {
        width.removeEventListener("change", resize);
        height.removeEventListener("change", adapt);
      };
    }, []);
    const [find, search] = useState(0);
    const [dialog, open] = useState(null);
    const [storyActive, showStory] = useState(false);
    const [link, linkShot] = useState();
    const branch = activeBranch(flow, mode);
    const baseId = branch.model?.data.model;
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
    const [progress, step2] = useState(0);
    const toastTimer = useRef(0);
    const stacks = useRef({ image: editHistory(), video: editHistory() });
    const stack = stacks.current[mode];
    const [clipboard, copyToClipboard] = useState();
    const [locked, lock] = useState(false);
    const selected = flow.nodes.filter((n) => n.selected);
    const selectedEdges = flow.edges.filter((e) => e.selected);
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
    const save2 = async (silent = false) => {
      const ok = await write("project", { mode, image: slim(project.image), video: slim(project.video) });
      if (!silent && ok) toast("工作流已保存至本机");
    };
    useEffect(() => {
      if (!prefs.save) return;
      const timer = setTimeout(() => save2(true), 170);
      function before() {
        save2(true);
      }
      window.addEventListener("beforeunload", before);
      window.addEventListener("matr-flush", before);
      return () => {
        clearTimeout(timer);
        window.removeEventListener("beforeunload", before);
        window.removeEventListener("matr-flush", before);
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
      step2(s.progress);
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
    function remember(group = "", targetMode = mode, withComponents = false) {
      const time2 = Date.now(), target2 = stacks.current[targetMode];
      if (!group || target2.group !== group || time2 - target2.time > 650) {
        if (target2.undo.length >= 50) target2.undo.shift();
        target2.undo.push({ flow: project[targetMode], components: withComponents ? components(targetMode, options) : void 0 });
        target2.redo = [];
      }
      target2.group = group;
      target2.time = time2;
    }
    function revert(forward = false) {
      const item = (forward ? stack.redo : stack.undo).pop();
      if (!item) return;
      stack.group = "";
      const other = forward ? stack.undo : stack.redo;
      other.push({ flow, components: item.components ? components(mode, options) : void 0 });
      if (item.components) setOptions((p) => ({ ...p, ...item.components }));
      change(() => item.flow);
      if (!flow.nodes.length || !item.flow.nodes.some((n) => flow.nodes.some((o) => o.id === n.id))) fit();
    }
    function update(id2, patch, group) {
      const node = flow.nodes.find((n) => n.id === id2);
      if (!node || Object.entries(patch).every(([k, v]) => node.data[k] === v)) return;
      remember(group ? group + id2 : "", mode, patch.model !== void 0 && id2 === branch.model?.id);
      change((f) => ({ ...f, nodes: f.nodes.map((n) => n.id === id2 ? { ...n, data: { ...n.data, ...patch } } : n) }));
    }
    function switchMode(next) {
      showStory(false);
      if (next === mode) return;
      stack.group = "";
      setProject((p) => ({ ...p, mode: next }));
    }
    function fit() {
      requestAnimationFrame(() => requestAnimationFrame(() => void api.fitView({ ...fitOptions, duration: 220 })));
    }
    function load(next, incoming, withComponents = false) {
      showStory(false);
      linkShot(void 0);
      stack.group = "";
      remember("", next, withComponents);
      setProject((p) => ({ ...p, mode: next, [next]: incoming }));
      fit();
    }
    function goStory() {
      showStory(true);
      linkShot(void 0);
      say("");
      void refreshProducts();
    }
    function sendShot(story, shot, next, attach) {
      try {
        const incoming = storyboardFlow(story, shot, next, project[next]);
        load(next, incoming);
        compute("local");
        linkShot({ id: uid(), mode: next, attach, title: story.name + " · " + (shot.title || shot.scene.slice(0, 30)) });
      } catch (e) {
        report(e);
      }
    }
    function viewportCenter() {
      const r = document.querySelector(".canvas").getBoundingClientRect();
      return api.screenToFlowPosition({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
    }
    function add(kind, position, preset) {
      if (flow.nodes.length >= 300) return toast("画布最多容纳 300 个节点");
      const center = viewportCenter();
      let p = position ?? { x: center.x - spec(kind).width / 2, y: center.y - 132 };
      if (!position) while (flow.nodes.some((n) => Math.abs(n.position.x - p.x) < 10 && Math.abs(n.position.y - p.y) < 10)) p = { x: p.x + 26, y: p.y + 26 };
      const node = newNode(kind, p, mode);
      if (kind === "model") node.data.model = hydrate(template(mode), mode, models).nodes[0].data.model;
      node.data = { ...node.data, ...preset };
      remember("", mode, kind === "model" && !branch.model);
      change((f) => selectNodes({ ...f, nodes: [...f.nodes, node] }, /* @__PURE__ */ new Set([node.id])));
      if (innerWidth < 1030) sidebar(false);
    }
    function locate(nodes) {
      if (!nodes.length) return;
      change((f) => selectNodes(f, new Set(nodes.map((n) => n.id))));
      if (innerWidth < 1030) sidebar(false);
      requestAnimationFrame(() => void api.fitView({ ...fitOptions, nodes, duration: 240 }));
    }
    function remove(nodes, edges = []) {
      if (!nodes.length && !edges.length) return;
      if (locked) return toast("请先解锁画布位置");
      remember();
      change((f) => withoutItems(f, nodes, edges));
    }
    function copy(nodes) {
      if (!nodes.length) return;
      copyToClipboard(fragment(flow, nodes));
      toast("已复制 " + nodes.length + " 个节点，可在两种画布中粘贴");
    }
    function paste(source2 = clipboard, center = viewportCenter(), duplicate2 = false) {
      if (!source2) return toast("请先复制画布节点");
      try {
        const next = insertFragment(flow, source2, duplicate2 ? void 0 : center);
        remember();
        change(() => next);
        if (innerWidth < 1030) sidebar(false);
      } catch (e) {
        report(e);
      }
    }
    function duplicate(nodes) {
      if (nodes.length) paste(fragment(flow, nodes), void 0, true);
    }
    function collapse(nodes) {
      const ids = new Set(nodes.map((n) => n.id));
      const collapsed = nodes.some((n) => !n.data.collapsed);
      remember();
      change((f) => ({ ...f, nodes: f.nodes.map((n) => ids.has(n.id) ? { ...n, data: { ...n.data, collapsed } } : n) }));
    }
    function nodeMenu(id2, e) {
      const n = flow.nodes.find((n2) => n2.id === id2);
      const nodes = n.selected ? selected : [n];
      const label2 = nodes.length > 1 ? nodes.length + " 个节点" : "节点";
      const expand = nodes.every((node) => node.data.collapsed);
      const items = [{ label: (expand ? "展开" : "收起") + label2, icon: expand ? ChevronDown : ChevronUp, run: () => collapse(nodes) }];
      if (nodes.length === 1) items.push({ label: "重命名", icon: Pencil, run: () => rename(id2), key: "F2" });
      items.push(
        { label: "聚焦" + label2, icon: Scan, run: () => locate(nodes), key: "Shift F" },
        { label: "复制" + label2, icon: Copy, run: () => copy(nodes), key: "Ctrl C" },
        { label: "创建副本", icon: Plus, run: () => duplicate(nodes), key: "Ctrl D" },
        { label: "删除" + label2, icon: Trash2, danger: true, run: () => remove(nodes), disabled: locked, key: "Del" }
      );
      popup({ x: e.clientX, y: e.clientY + 5, items, width: 220 });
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
      } catch (e) {
        report(e);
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
      const item = chosen || branch.model;
      const active = !item || item.id === branch.model?.id;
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
      } else add(m.kind === "vae" ? "vae" : "model", void 0, { model: m.id });
      if (active && m.kind === "checkpoint" && base?.id !== m.id) {
        if (mode === "video" && ["MiniMax H3", "Wan 2.1"].includes(m.family)) setOptions((p) => ({ ...p, videoFamily: "auto" }));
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
      if (locked) return toast("请先解锁画布位置");
      const nodes = arranged(flow, mode);
      if (nodes.some((n, i) => n.position.x !== flow.nodes[i].position.x || n.position.y !== flow.nodes[i].position.y)) {
        remember();
        change((f) => ({ ...f, nodes }));
      }
      fit();
    }
    function record3(result) {
      history((prev) => [result, ...prev.filter((j) => !result.runId || j.runId !== result.runId)].slice(0, 50));
    }
    async function launch(confirmed = false) {
      if (!flow.nodes.length) return toast("请先添加节点");
      if (environment.busy || !rt?.found || !card || !gpu?.available) {
        open("settings");
        return;
      }
      if (branch.model && !selectedBase) {
        pick({ node: branch.model.id, kind: "checkpoint" });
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
      step2(1);
      stage("检查模型和显卡");
      try {
        const response = await native("localRun", {
          trustedRoot: rt.root,
          trustedPython: rt.python,
          mode,
          options: args,
          flow: start.flow
        });
        record3({ ...start, files: response.products.map((p) => p.file) });
        const result = response.products[0]?.file;
        if (link?.mode === mode && result) linkShot((current) => current?.id === link.id ? { ...current, result } : current);
        await refreshProducts();
        toast(`生成完成 · ${response.products.length} 个作品 · 推理 ${response.seconds.toFixed(1)} 秒`);
      } catch (e) {
        const error = e.message;
        const canceled = /^已停止|^已取消/.test(error);
        record3({ ...start, status: canceled ? "canceled" : "failed", error });
        toast(error);
      } finally {
        job(void 0);
        step2(0);
        stage("");
        void refreshStatus().catch(report);
      }
    }
    function run() {
      if (testing) return toast("正在检测 CUDA");
      if (task) return toast("本地任务正在运行，可在任务记录中查看进度");
      if (engine === "cloud") open("cloud");
      else void launch();
    }
    function applyCloud(d) {
      draft((prev) => ({ ...prev, [d.mode]: d }));
      compute("cloud");
    }
    function cloudResult(d, r) {
      const previous = jobs.find((j) => j.runId === r.runId);
      record3({ id: previous?.id ?? uid(), mode: d.mode, flow: previous?.flow ?? slim(project[d.mode]), time: previous?.time ?? Date.now(), cloud: d, demo: false, ...r });
      void refreshProducts();
    }
    function local() {
      compute("local");
      close();
      toast("已切换到本地算力");
    }
    function restore(j) {
      load(j.mode, j.flow, !!j.inference);
      if (j.cloud) {
        applyCloud(j.cloud);
        open("cloud");
      } else {
        if (j.inference) {
          const cfg = { ...defaults, ...j.inference };
          setOptions((p) => ({ ...p, ...components(j.mode, cfg) }));
        }
        compute("local");
        close();
      }
      toast("已恢复任务中的工作流，可撤销");
    }
    function toggle(key) {
      setPrefs((p) => ({ ...p, [key]: !p[key] }));
    }
    function editPrompt(id2) {
      select(id2);
      open("prompt");
    }
    function selectAll() {
      change((f) => selectNodes(f, new Set(f.nodes.map((n) => n.id))));
    }
    function commands() {
      const items = [];
      if (branch.positive) items.push({ label: "编辑正向提示词", keywords: "prompt 正面", icon: Sparkles, run: () => editPrompt(branch.positive.id) });
      if (branch.negative && !(mode === "video" && h3)) items.push({ label: "编辑负向提示词", keywords: "negative prompt 负面", icon: Sparkles, run: () => editPrompt(branch.negative.id) });
      if (branch.sampler) items.push({ label: "更换随机种子", keywords: "seed 随机数", icon: Dices, run: () => {
        const seed = Math.floor(Math.random() * 4294967296);
        update(branch.sampler.id, { seed });
        toast("采样种子已更新为 " + seed);
      } });
      if (selected.length) items.push(
        { label: "聚焦选中节点", icon: Scan, key: "Shift F", run: () => locate(selected) },
        { label: "创建选中节点的副本", icon: Copy, key: "Ctrl D", run: () => duplicate(selected) },
        { label: "复制选中节点", icon: Copy, key: "Ctrl C", run: () => copy(selected) }
      );
      if (clipboard) items.push({ label: "粘贴画布节点", icon: Plus, key: "Ctrl V", run: () => paste() });
      items.push(
        { label: "放大预览", icon: Maximize2, keywords: "查看最新作品", run: () => enlarge(mode, latest[mode]) },
        { label: "模型库", icon: Box, keywords: "导入本地底模", run: () => pick({ kind: "all" }) },
        { label: "LoRA 库", icon: Layers, keywords: "叠加", run: () => pick({ kind: "lora" }) },
        { label: "在线模型", icon: Download, keywords: "下载 魔搭 Hugging Face ModelScope", run: () => pick({ kind: "all", online: true }) },
        { label: "配套下载与模型组件", icon: Box, keywords: "VAE CLIP 编码器", run: () => open("components") },
        { label: "作品库", icon: Images, keywords: "收藏", run: () => open("gallery") },
        { label: "任务记录", icon: History, keywords: "历史 恢复 进度", run: () => open("history") },
        { label: "打开输出目录", icon: FolderOpen, keywords: "作品 文件夹", run: () => native("openOutputs").catch(report) },
        { label: "切换到生图", icon: Image2, key: "Ctrl 1", run: () => switchMode("image") },
        { label: "切换到生视频", icon: Film, key: "Ctrl 2", run: () => switchMode("video") },
        { label: "漫剧工作台", icon: Clapperboard, key: "Ctrl 3", keywords: "分镜 字幕 剧本", run: goStory },
        { label: "推理设置", icon: Settings2, keywords: "安装 CUDA GPU 升级", run: () => open("settings") },
        { label: "Matr Verse 云端算力", icon: Cloud, run: () => open("cloud") },
        { label: "打开工作流", icon: FolderOpen, key: "Ctrl O", run: importFile },
        { label: "保存工作流", icon: Save, key: "Ctrl S", run: () => save2() },
        { label: "导出工作流 JSON", icon: FileJson, run: exportFile },
        { label: "重命名工作流", icon: Pencil, run: () => rename() },
        { label: "适应画布", icon: Scan, key: "F", run: fit },
        { label: "自动排列", icon: LayoutGrid, run: arrange },
        { label: showSide ? "收起节点库" : "展开节点库", icon: PanelLeftOpen, key: "Ctrl B", run: () => sidebar(!showSide) },
        { label: (prefs.map ? "隐藏" : "显示") + "小地图", icon: Map2, run: () => toggle("map") },
        { label: "帮助与快捷键", icon: CircleHelp, key: "?", run: () => open("help") }
      );
      return items;
    }
    useEffect(() => {
      function keyboard(e) {
        if (dialog || menu || e.defaultPrevented || e.isComposing || e.keyCode === 229 || e.altKey || document.querySelector(".backdrop")) return;
        const ctrl = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
        const field = e.target instanceof HTMLElement && e.target.closest("input,textarea,select,[contenteditable=true]");
        const inline = field && field.closest(".prompt");
        if (field && !(ctrl && key === "s" || inline && ctrl && key === "enter")) return;
        if (storyActive && !(ctrl && ["1", "2", "k", "f"].includes(key) || key === "?")) return;
        if (e.repeat && !["z", "y"].includes(key)) {
          if (ctrl && ["s", "o", "d", "enter"].includes(key)) e.preventDefault();
          return;
        }
        if (ctrl) {
          if (key === "k") open("commands");
          else if (key === "3") goStory();
          else if (key === "f") open("locate");
          else if (key === "b") sidebar(!showSide);
          else if (key === "1" || key === "2") switchMode(key === "1" ? "image" : "video");
          else if (key === "a") selectAll();
          else if (key === "c" && selected.length) copy(selected);
          else if (key === "d") duplicate(selected);
          else if (key === "v") paste();
          else if (key === "s") save2();
          else if (key === "o") importFile();
          else if (key === "z") revert(e.shiftKey);
          else if (key === "y") revert(true);
          else if (key === "enter") run();
          else return;
        } else if (key === "/") findNodes();
        else if (key === "?") open("help");
        else if (key === "f") e.shiftKey ? locate(selected) : fit();
        else if (key === "f2") rename(selected.length === 1 ? selected[0].id : "");
        else if (key === "delete" || key === "backspace") remove(selected, selectedEdges);
        else if (key === "escape" && showSide && innerWidth < 1030) sidebar(false);
        else if (key === "escape" && (selected.length || selectedEdges.length)) change((f) => selectNodes(f, /* @__PURE__ */ new Set()));
        else return;
        e.preventDefault();
      }
      window.addEventListener("keydown", keyboard);
      return () => window.removeEventListener("keydown", keyboard);
    });
    return /* @__PURE__ */ MatrUI.createElement(Studio.Provider, { value: { downloads, models, mode, products, latest, phase, h3: mode === "video" && h3, settings: () => open("components"), progress: task?.mode === mode ? progress : 0, starred, update, menu: pop, openMenu: popup, nodeMenu, pick, enlarge, star, editPrompt, toast, add } }, /* @__PURE__ */ MatrUI.createElement("main", null, /* @__PURE__ */ MatrUI.createElement("header", { className: "app-bar" }, /* @__PURE__ */ MatrUI.createElement(Logo, null), /* @__PURE__ */ MatrUI.createElement("nav", null, /* @__PURE__ */ MatrUI.createElement("button", { className: storyActive ? "" : "active", onClick: () => {
      if (storyActive) showStory(false);
      else fit();
    } }, /* @__PURE__ */ MatrUI.createElement(Workflow, null), "创作工作台"), /* @__PURE__ */ MatrUI.createElement("button", { className: storyActive ? "active" : "", title: "漫剧工作台 (Ctrl+3)", onClick: goStory }, /* @__PURE__ */ MatrUI.createElement(Clapperboard, null), "漫剧工作台"), /* @__PURE__ */ MatrUI.createElement("button", { onClick: () => pick({ kind: "all" }) }, /* @__PURE__ */ MatrUI.createElement(Box, null), "模型库", downloading(downloads.transfer) && /* @__PURE__ */ MatrUI.createElement("i", { className: "library-activity", title: "正在下载模型" })), /* @__PURE__ */ MatrUI.createElement("button", { onClick: () => pick({ kind: "lora" }) }, /* @__PURE__ */ MatrUI.createElement(Layers, null), "LoRA 库"), /* @__PURE__ */ MatrUI.createElement("button", { onClick: () => open("history") }, /* @__PURE__ */ MatrUI.createElement(History, null), "任务记录"), /* @__PURE__ */ MatrUI.createElement("button", { onClick: () => open("gallery") }, /* @__PURE__ */ MatrUI.createElement(Images, null), "作品库")), /* @__PURE__ */ MatrUI.createElement("div", { className: "system" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "quick-open", title: (storyActive ? "漫剧" : "画布") + "快捷操作 (Ctrl+K)", "aria-label": "快捷操作", onClick: () => open("commands") }, /* @__PURE__ */ MatrUI.createElement(Search, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("span", null, "快捷操作"), /* @__PURE__ */ MatrUI.createElement("kbd", null, "Ctrl K")), /* @__PURE__ */ MatrUI.createElement("div", { className: "compute", "aria-label": "算力选择" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "engine " + (engine === "local" ? "selected" + (card && rt?.found ? "" : " pending") : ""), onClick: local }, /* @__PURE__ */ MatrUI.createElement("i", null), "本地算力"), /* @__PURE__ */ MatrUI.createElement("button", { className: "engine " + (engine === "cloud" ? "selected cloud" : ""), onClick: () => open("cloud"), title: "Matr Verse 云端算力" }, /* @__PURE__ */ MatrUI.createElement(Cloud, { size: 16 }), "云端算力")), engine === "local" ? /* @__PURE__ */ MatrUI.createElement("button", { className: "memory", title: card ? card.name + " · 点击配置 CUDA" : "配置本地环境", onClick: () => open("settings") }, card ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement("span", null, /* @__PURE__ */ MatrUI.createElement("i", { style: { width: card.usedMiB / card.totalMiB * 100 + "%" } })), /* @__PURE__ */ MatrUI.createElement("b", null, "显存 ", (card.usedMiB / 1024).toFixed(1), " / ", (card.totalMiB / 1024).toFixed(1), " GiB")) : gpu ? "检查 CUDA" : "检测显卡…") : /* @__PURE__ */ MatrUI.createElement("button", { className: "memory", onClick: () => open("cloud") }, "Matr Verse"), /* @__PURE__ */ MatrUI.createElement("i", { className: "sep" }), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "帮助与快捷键", onClick: () => open("help") }, /* @__PURE__ */ MatrUI.createElement(CircleHelp, { size: 19 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "设置", onClick: () => open("settings") }, /* @__PURE__ */ MatrUI.createElement(Settings2, { size: 19 })))), /* @__PURE__ */ MatrUI.createElement(
      StoryDesk,
      {
        active: storyActive,
        blocked: !!(dialog || menu),
        refresh: refreshProducts,
        send: sendShot,
        palette: dialog === "commands" || dialog === "locate" ? dialog : void 0,
        searchShots: () => open("locate"),
        closePalette: close
      }
    ), /* @__PURE__ */ MatrUI.createElement("div", { className: "workspace" + (storyActive ? " workspace-behind" : ""), inert: storyActive, "aria-hidden": storyActive }, showSide && /* @__PURE__ */ MatrUI.createElement(Side, { toggle: () => sidebar(false), find, compact }), /* @__PURE__ */ MatrUI.createElement("div", { className: "work-area" }, /* @__PURE__ */ MatrUI.createElement("header", { className: "toolbar" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "work-tools" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "project", title: "工作流菜单", onClick: (e) => pop(e, [
      { label: "重命名", icon: Pencil, run: () => rename() },
      { label: "打开工作流", icon: FolderOpen, key: "Ctrl O", run: () => importFile() },
      { label: "导出 JSON", icon: FileJson, run: exportFile },
      { label: "恢复示例", icon: RotateCcw, run: () => {
        load(mode, hydrate(template(mode), mode, models));
        toast("已恢复示例，可撤销");
      } },
      { label: "新建空白工作流", icon: FilePlus2, run: () => load(mode, { name: "未命名工作流", nodes: [], edges: [] }) }
    ]) }, /* @__PURE__ */ MatrUI.createElement(Workflow, { size: 17 }), /* @__PURE__ */ MatrUI.createElement("strong", null, flow.name), /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 14 })), /* @__PURE__ */ MatrUI.createElement("i", { className: "sep" }), /* @__PURE__ */ MatrUI.createElement("button", { className: "tool", title: "打开工作流 (Ctrl+O)", onClick: () => importFile() }, /* @__PURE__ */ MatrUI.createElement(FolderOpen, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("span", null, "打开")), /* @__PURE__ */ MatrUI.createElement("button", { className: "tool", title: "保存至本机 (Ctrl+S)", onClick: () => save2() }, /* @__PURE__ */ MatrUI.createElement(Save, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("span", null, "保存")), /* @__PURE__ */ MatrUI.createElement("button", { className: "tool", title: "导出 JSON", onClick: exportFile }, /* @__PURE__ */ MatrUI.createElement(FileDown, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("span", null, "导出")), /* @__PURE__ */ MatrUI.createElement("i", { className: "sep" }), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "撤销 (Ctrl+Z)", disabled: !stack.undo.length, onClick: () => revert() }, /* @__PURE__ */ MatrUI.createElement(Undo2, { size: 17 })), /* @__PURE__ */ MatrUI.createElement("button", { className: "icon", title: "重做 (Ctrl+Y)", disabled: !stack.redo.length, onClick: () => revert(true) }, /* @__PURE__ */ MatrUI.createElement(Redo2, { size: 17 }))), /* @__PURE__ */ MatrUI.createElement("div", { className: "tabs" }, /* @__PURE__ */ MatrUI.createElement("button", { className: mode === "image" ? "chosen" : "", title: "生图 (Ctrl+1)", onClick: () => switchMode("image") }, /* @__PURE__ */ MatrUI.createElement(Image2, { size: 16 }), "生图"), /* @__PURE__ */ MatrUI.createElement("button", { className: mode === "video" ? "chosen" : "", title: "生视频 (Ctrl+2)", onClick: () => switchMode("video") }, /* @__PURE__ */ MatrUI.createElement(Film, { size: 16 }), "生视频")), /* @__PURE__ */ MatrUI.createElement("div", { className: "run-zone" }, loaded && !task && !testing ? /* @__PURE__ */ MatrUI.createElement("button", { className: "queue", title: "释放本地模型和显存", onClick: () => release().then(toast).catch(report) }, /* @__PURE__ */ MatrUI.createElement(Monitor, { size: 16 }), "释放显存") : /* @__PURE__ */ MatrUI.createElement("button", { className: "queue", title: "推理设置", onClick: () => open("settings") }, /* @__PURE__ */ MatrUI.createElement(Settings2, { size: 16 }), /* @__PURE__ */ MatrUI.createElement("span", null, environment.busy ? "配置中…" : rt && !rt.found ? "安装推理环境" : "推理设置")), /* @__PURE__ */ MatrUI.createElement("button", { className: "queue queue-counter", title: "任务记录", onClick: () => open("history") }, /* @__PURE__ */ MatrUI.createElement(ListVideo, { size: 17 }), /* @__PURE__ */ MatrUI.createElement("span", null, "任务队列"), /* @__PURE__ */ MatrUI.createElement("b", null, task ? 1 : 0)), /* @__PURE__ */ MatrUI.createElement("div", { className: "run " + (task ? "stop" : "") }, /* @__PURE__ */ MatrUI.createElement("button", { disabled: testing, title: task ? "停止" + (task.mode === "image" ? "生图" : "生视频") + "并释放显存" : "运行工作流 (Ctrl+Enter)", onClick: () => task ? release().then(toast).catch(report) : run() }, task ? /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Square, { size: 13, fill: "currentColor" }), "停止 ", progress, "%") : /* @__PURE__ */ MatrUI.createElement(MatrUI.Fragment, null, /* @__PURE__ */ MatrUI.createElement(Play, { size: 14, fill: "currentColor" }), testing ? "检测中" : engine === "local" ? "运行" : "云端任务")), /* @__PURE__ */ MatrUI.createElement("button", { title: "运行方式", onClick: (e) => pop(e, [
      { label: "本地算力", icon: Monitor, checked: engine === "local", run: local },
      { label: "Matr Verse 云端算力", icon: Cloud, checked: engine === "cloud", run: () => open("cloud") }
    ]) }, /* @__PURE__ */ MatrUI.createElement(ChevronDown, { size: 15 }))))), link && link.mode === mode && /* @__PURE__ */ MatrUI.createElement("div", { className: "story-link" }, /* @__PURE__ */ MatrUI.createElement("button", { onClick: goStory }, /* @__PURE__ */ MatrUI.createElement(ChevronLeft, { size: 15 }), "返回分镜"), /* @__PURE__ */ MatrUI.createElement("span", null, link.title), link.result ? /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", onClick: () => {
      link.attach(link.result);
      goStory();
    } }, "将本次首件作品用于此镜") : /* @__PURE__ */ MatrUI.createElement("span", { className: "push" }, "已应用镜头参数，运行后可将作品送回分镜")), /* @__PURE__ */ MatrUI.createElement(
      Canvas,
      {
        flow,
        showSide,
        toggle: () => sidebar(!showSide),
        find: findNodes,
        locked,
        toggleLock: () => lock(!locked),
        pasteAt: clipboard ? (p) => paste(clipboard, p) : void 0,
        selection: {
          count: selected.length,
          duplicate: () => duplicate(selected),
          focus: () => locate(selected),
          remove: () => remove(selected, selectedEdges),
          clear: () => change((f) => selectNodes(f, /* @__PURE__ */ new Set()))
        },
        remember,
        onNodesChange: (changes) => {
          if (changes.some((c) => c.type === "position" && c.dragging === void 0 && c.position)) remember("nudge");
          change((f) => ({ ...f, nodes: applyNodeChanges(changes, f.nodes) }));
        },
        onEdgesChange: (changes) => change((f) => ({ ...f, edges: applyEdgeChanges(changes, f.edges) })),
        onConnect: (c) => {
          if (flow.edges.some((e) => e.target === c.target && e.targetHandle === c.targetHandle && e.source === c.source)) return;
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
    ), !storyActive && (dialog === "commands" || dialog === "locate") && /* @__PURE__ */ MatrUI.createElement(Commands, { flow, actions: commands(), locate, findOnly: dialog === "locate", close }), dialog === "cloud" && /* @__PURE__ */ MatrUI.createElement(
      CloudDialog,
      {
        mode,
        value: drafts[mode],
        prompt: branch.positive?.data.prompt ?? "",
        onSave: applyCloud,
        onResult: cloudResult,
        onLocal: local,
        onClose: close
      }
    ), (dialog === "gallery" || dialog === "history") && /* @__PURE__ */ MatrUI.createElement(Results, { view: dialog, jobs, close, restore, running: task, progress, phase }), dialog === "rename" && /* @__PURE__ */ MatrUI.createElement(Modal, { title: target ? "重命名节点" : "重命名工作流", width: 420, close }, /* @__PURE__ */ MatrUI.createElement("form", { onSubmit: (e) => {
      e.preventDefault();
      if (!input.trim()) return;
      if (target) update(target, { title: input.trim() });
      else {
        remember();
        change((f) => ({ ...f, name: input.trim() }));
      }
      close();
    } }, /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-body" }, /* @__PURE__ */ MatrUI.createElement("input", { autoFocus: true, className: "full-input", maxLength: 40, "aria-label": "名称", value: input, onFocus: (e) => e.target.select(), onChange: (e) => edit(e.target.value) })), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ MatrUI.createElement("button", { type: "button", className: "btn", onClick: close }, "取消"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", disabled: !input.trim() }, "确定")))), dialog === "prompt" && assist && /* @__PURE__ */ MatrUI.createElement(PromptEditor, { node: assist, close, apply: (value) => {
      update(target, { prompt: value });
      close();
    } }), dialog === "media" && /* @__PURE__ */ MatrUI.createElement(MediaViewer, { mode: display, product: viewing, jobs, close, restore }), dialog === "trust" && /* @__PURE__ */ MatrUI.createElement(Modal, { title: "确认本地推理环境", icon: Monitor, width: 590, close }, /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-body" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "note" }, "将启动以下目录中的 Python 与 ComfyUI 代码。请只运行你信任的安装。更换路径后将再次确认。"), /* @__PURE__ */ MatrUI.createElement("div", { className: "runtime-path" }, /* @__PURE__ */ MatrUI.createElement("b", null, "ComfyUI"), rt?.root, /* @__PURE__ */ MatrUI.createElement("b", null, "Python"), rt?.python)), /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ MatrUI.createElement("button", { className: "btn", onClick: () => open("settings") }, "更换环境"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn push", onClick: close }, "取消"), /* @__PURE__ */ MatrUI.createElement("button", { className: "btn primary", onClick: () => {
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
    ), dialog === "help" && /* @__PURE__ */ MatrUI.createElement(Modal, { title: "帮助与快捷键", icon: CircleHelp, width: 700, close }, /* @__PURE__ */ MatrUI.createElement("div", { className: "modal-body shortcuts" }, /* @__PURE__ */ MatrUI.createElement("div", { className: "note" }, storyActive ? "每行写一个镜头，用竖线分隔画面、角色、台词和秒数。按 Ctrl+F 搜索分镜，拖动分镜调整顺序。按 Ctrl+S 保存本机草稿，导出工程可保留独立副本。" : "拖入节点，连接同色端口。框选多个节点后可一起复制，所选节点之间的连线会保留。双击标题收起节点，右键查看更多操作。"), /* @__PURE__ */ MatrUI.createElement("div", { className: "shortcut-grid" }, [
      ["快捷操作", "Ctrl + K"],
      ["定位节点或分镜", "Ctrl + F"],
      ["搜索节点库", "/"],
      ["展开或收起节点库", "Ctrl + B"],
      ["切换生图 / 生视频", "Ctrl + 1 / 2"],
      ["打开 / 保存", "Ctrl + O / S"],
      ["适应画布 / 聚焦选中", "F / Shift + F"],
      ["移动画布", "空格 + 拖动"],
      ["全选 / 取消选择", "Ctrl + A / Esc"],
      ["复制 / 粘贴节点", "Ctrl + C / V"],
      ["创建副本", "Ctrl + D"],
      ["重命名节点或工作流", "F2"],
      ["删除选中项", "Delete"],
      ["撤销 / 重做", "Ctrl + Z / Y"],
      ["运行工作流", "Ctrl + Enter"],
      ["在提示词助手内应用", "Ctrl + Enter"],
      ["切换预览作品", "← / →"],
      ["打开漫剧工作台", "Ctrl + 3"],
      ["切换分镜 / 播放", "← → / 空格"],
      ["帮助与快捷键", "?"],
      ["切换漫剧预览静音", "M"],
      ["导出有声 MP4", "Ctrl + Shift + E"]
    ].map(([a, b]) => /* @__PURE__ */ MatrUI.createElement("p", { key: a }, a, /* @__PURE__ */ MatrUI.createElement("kbd", { className: "push" }, b)))))));
  }
  createRoot(document.getElementById("root")).render(/* @__PURE__ */ MatrUI.createElement(ReactFlowProvider, null, /* @__PURE__ */ MatrUI.createElement(StudioApp, null)));
})();
