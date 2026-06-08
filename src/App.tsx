import { useState, useEffect } from "react";
import { 
  Sparkles, 
  Layers, 
  Tv, 
  Newspaper, 
  Instagram, 
  Plus, 
  RotateCw, 
  Download, 
  Maximize2, 
  ChevronRight, 
  Palette, 
  FileText, 
  Check, 
  Loader2, 
  AlertCircle, 
  Trash2, 
  Camera, 
  Compass, 
  Eye, 
  Sliders, 
  HelpCircle,
  ExternalLink
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface MediumConfig {
  title: string;
  aspectRatio: string;
  prompt: string;
  description: string;
  imageUrl?: string;
  loading?: boolean;
  error?: string;
}

interface BrandSpec {
  productName: string;
  tagline: string;
  brandExplanation: string;
  detailedSpec: string;
  brandAesthetic: string;
  mediums: {
    billboard: MediumConfig;
    newspaper: MediumConfig;
    social_post: MediumConfig;
    [key: string]: MediumConfig;
  };
}

const PRESET_THEMES = [
  { id: "minimalist", name: "Modern Minimalist", desc: "Sleek, geometric, organic shadows, stone & wood textures" },
  { id: "nordic_eco", name: "Warm Eco-Luxury", desc: "Linen, soft oak, raw terracotta, warm golden hour rays" },
  { id: "noir", name: "Noir Editorial", desc: "Dramatic high contrast, moody dark tones, premium editorial print feel" },
  { id: "future_cyber", name: "Futuristic Cyber", desc: "Matte carbon fiber, deep slate, holographic neon cyan highlights" },
  { id: "bright_pop", name: "Vibrancy Pop", desc: "Bold color blocks, glossy acrylics, high contrast pastel backdrops" },
];

const SUGGESTED_PRODUCTS = [
  {
    name: "Solas Solar Flask",
    category: "Eco-Tech Wellness",
    desc: "A sleek vacuum-insulated stainless steel flask in deep forest green, featuring a digital temperature cap, copper screw accents, and an embedded solar-panel visual design.",
    theme: "Warm Eco-Luxury"
  },
  {
    name: "Aero Spherical Earbuds",
    category: "Consumer Audio",
    desc: "Seamless circular matte-black earbuds that rest on a brushed brass charging dock plate. The earbuds are decorated with a subtle metallic ring and minimal logo writing.",
    theme: "Modern Minimalist"
  },
  {
    name: "Opal Skin Hydrator",
    category: "Beauty & Wellness",
    desc: "A translucent iridescent glass dropper bottle containing a soft pink serum. It has embossed botanical leaf profiles, a clean matte white pipette cap, and silver typeface.",
    theme: "Nordic Eco-Luxury"
  }
];

export default function App() {
  // Input states
  const [productName, setProductName] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [userDescription, setUserDescription] = useState("");
  const [styleTheme, setStyleTheme] = useState("Modern Minimalist");

  // App UI states
  const [loadingSpec, setLoadingSpec] = useState(false);
  const [errorSpec, setErrorSpec] = useState<string | null>(null);
  const [brandSpec, setBrandSpec] = useState<BrandSpec | null>(null);

  // Custom medium builder state
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customMediumName, setCustomMediumName] = useState("");
  const [customMediumDesc, setCustomMediumDesc] = useState("");
  const [customMediumRatio, setCustomMediumRatio] = useState("1:1");
  const [generatingCustom, setGeneratingCustom] = useState(false);

  // Full screen visual zoom
  const [zoomedImage, setZoomedImage] = useState<{ url: string; title: string; prompt: string } | null>(null);

  // Populate suggested products
  const applySuggestion = (sug: typeof SUGGESTED_PRODUCTS[0]) => {
    setProductName(sug.name);
    setProductCategory(sug.category);
    setUserDescription(sug.desc);
    setStyleTheme(sug.theme);
  };

  // Stage 1: Generate product branding and consistency anchor
  const generateBrandSpec = async () => {
    if (!productName.trim() || !userDescription.trim()) {
      setErrorSpec("Please provide a product name and description first.");
      return;
    }

    setLoadingSpec(true);
    setErrorSpec(null);
    setBrandSpec(null);

    try {
      const response = await fetch("/api/brand/generate-spec", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productName,
          productCategory,
          userDescription,
          styleTheme,
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Failed to generate brand setup.");
      }

      const data = await response.json();
      setBrandSpec(data);
    } catch (err: any) {
      console.error(err);
      setErrorSpec(err.message || "An error occurred. Check that your GEMINI_API_KEY is configured.");
    } finally {
      setLoadingSpec(false);
    }
  };

  // Stage 2: Generate dynamic visual rendering using Nano-Banana (gemini-2.5-flash-image)
  const generateMediumImage = async (key: string) => {
    if (!brandSpec) return;

    // Set loading for this individual medium
    setBrandSpec((prev) => {
      if (!prev) return null;
      const updatedMediums = { ...prev.mediums };
      updatedMediums[key] = { ...updatedMediums[key], loading: true, error: undefined };
      return { ...prev, mediums: updatedMediums };
    });

    try {
      const targetMedium = brandSpec.mediums[key];
      const response = await fetch("/api/brand/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: targetMedium.prompt,
          aspectRatio: targetMedium.aspectRatio,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to render image.");
      }

      const rawData = await response.json();
      
      setBrandSpec((prev) => {
        if (!prev) return null;
        const updatedMediums = { ...prev.mediums };
        updatedMediums[key] = { 
          ...updatedMediums[key], 
          imageUrl: rawData.imageUrl, 
          loading: false, 
          error: undefined 
        };
        return { ...prev, mediums: updatedMediums };
      });
    } catch (err: any) {
      console.error("Image gen error:", err);
      setBrandSpec((prev) => {
        if (!prev) return null;
        const updatedMediums = { ...prev.mediums };
        updatedMediums[key] = { 
          ...updatedMediums[key], 
          loading: false, 
          error: err.message || "Failed to communicate with Nano-Banana model." 
        };
        return { ...prev, mediums: updatedMediums };
      });
    }
  };

  // Render all mediums in one go
  const renderAllMediums = async () => {
    if (!brandSpec) return;
    const keys = Object.keys(brandSpec.mediums);
    keys.forEach((k) => {
      generateMediumImage(k);
    });
  };

  // Add custom advertising medium
  const addCustomMedium = async () => {
    if (!brandSpec || !customMediumName.trim()) return;

    setGeneratingCustom(true);
    try {
      const response = await fetch("/api/brand/generate-custom-medium", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productName: brandSpec.productName,
          detailedSpec: brandSpec.detailedSpec,
          brandAesthetic: brandSpec.brandAesthetic,
          mediumName: customMediumName,
          mediumDescription: customMediumDesc,
          aspectRatio: customMediumRatio,
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Failed to create custom medium template.");
      }

      const customData = await response.json();

      // Append custom medium to state
      const idKey = `custom_${Date.now()}`;
      setBrandSpec((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          mediums: {
            ...prev.mediums,
            [idKey]: {
              title: customData.title || customMediumName,
              aspectRatio: customData.aspectRatio || customMediumRatio,
              prompt: customData.prompt,
              description: customData.description,
              loading: false,
            },
          },
        };
      });

      setShowCustomModal(false);
      setCustomMediumName("");
      setCustomMediumDesc("");
      
      // Auto generate the image for this newly added custom medium
      setTimeout(() => {
        generateMediumImage(idKey);
      }, 100);

    } catch (err: any) {
      alert("Error building custom medium setup: " + err.message);
    } finally {
      setGeneratingCustom(false);
    }
  };

  // Remove a custom medium
  const removeMedium = (key: string) => {
    setBrandSpec((prev) => {
      if (!prev) return null;
      const updatedMediums = { ...prev.mediums };
      delete updatedMediums[key];
      return { ...prev, mediums: updatedMediums };
    });
  };

  // Select Medium Icon
  const getMediumIcon = (title: string) => {
    const t = title.toLowerCase();
    if (t.includes("billboard") || t.includes("sign")) return <Tv className="w-5 h-5 text-indigo-600" id={`icon-${title}`} />;
    if (t.includes("newspaper") || t.includes("print") || t.includes("press")) return <Newspaper className="w-5 h-5 text-amber-600" id={`icon-${title}`} />;
    if (t.includes("social") || t.includes("post") || t.includes("instagram")) return <Instagram className="w-5 h-5 text-rose-600" id={`icon-${title}`} />;
    return <Camera className="w-5 h-5 text-emerald-600" id={`icon-${title}`} />;
  };

  return (
    <div className="min-h-screen bg-[#fafafa] text-slate-900 flex flex-col font-sans" id="brand-builder-app">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10" id="main-header">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="bg-black text-white w-8 h-8 rounded-none flex items-center justify-center font-bold text-lg select-none">
              B
            </div>
            <div>
              <h1 className="text-xs font-bold tracking-widest uppercase text-slate-950" id="brand-title">
                Brand Builder <span className="font-light text-slate-300 mx-2">|</span> 
                <span className="font-medium text-slate-500 font-mono text-[11px] normal-case bg-slate-100 px-1.5 py-0.5 ml-1">
                  {brandSpec ? brandSpec.productName : "Aesthetic Workshop"}
                </span>
              </h1>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider mt-0.5">Dual-Stage Visual Consistency Engine</p>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2 text-xs font-semibold text-emerald-600">
              <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
              <span className="font-mono text-[10px] tracking-wider uppercase">Nano-Banana Active</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Arena */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 lg:px-8 py-8">
        {!brandSpec ? (
          /* SECTION A: Brand Setup Stage */
          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-8" id="setup-view">
            {/* Left Column: Preset Ideas */}
            <div className="md:col-span-4 space-y-6">
              <div className="bg-white border border-slate-200 rounded-none p-6 shadow-2xs">
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 block mb-4 flex items-center space-x-2">
                  <Compass className="w-3.5 h-3.5 text-black" />
                  <span>Interactive Presets</span>
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed mb-4">Select an expertly configured template below to instantly load its creative specifications.</p>
                
                <div className="space-y-3">
                  {SUGGESTED_PRODUCTS.map((sug, idx) => (
                    <button
                      key={idx}
                      id={`preset-btn-${idx}`}
                      onClick={() => applySuggestion(sug)}
                      className="w-full text-left p-4 rounded-none border border-slate-100 hover:border-black hover:bg-slate-50/50 transition cursor-pointer flex flex-col group"
                    >
                      <span className="text-xs font-bold text-slate-900 group-hover:text-black transition">{sug.name}</span>
                      <span className="text-[9px] text-slate-400 font-mono uppercase tracking-wider mb-2">{sug.category}</span>
                      <span className="text-xs text-slate-500 leading-relaxed line-clamp-2">{sug.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-slate-950 text-slate-300 rounded-none p-6 border border-slate-900 shadow-sm">
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-4 flex items-center">
                  <Palette className="w-3.5 h-3.5 mr-2 text-white" />
                  Consistency Mesh Rules
                </h3>
                <ul className="space-y-3 text-xs text-slate-400">
                  <li className="flex items-start">
                    <span className="text-white font-mono text-[10px] mr-2.5 bg-slate-800 w-4 h-4 inline-flex items-center justify-center font-bold">1</span>
                    <span><strong>Consistency Anchor:</strong> Employs state-locking to describe exact form/materials before image gen starts.</span>
                  </li>
                  <li className="flex items-start">
                    <span className="text-white font-mono text-[10px] mr-2.5 bg-slate-800 w-4 h-4 inline-flex items-center justify-center font-bold">2</span>
                    <span><strong>No Humans:</strong> System rules strictly mandate physical emptiness across all shot environments.</span>
                  </li>
                  <li className="flex items-start">
                    <span className="text-white font-mono text-[10px] mr-2.5 bg-slate-800 w-4 h-4 inline-flex items-center justify-center font-bold">3</span>
                    <span><strong>Model Target:</strong> Exclusively renders using custom fine-tuned Nano-Banana prompts.</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Right Column: Custom Description Form */}
            <div className="md:col-span-8 bg-white border border-slate-200 rounded-none p-8 shadow-2xs flex flex-col justify-between">
              <div>
                <div className="border-b border-slate-100 pb-5 mb-6">
                  <h2 className="text-sm font-bold uppercase tracking-widest text-slate-900 flex items-center space-x-2">
                    <Layers className="w-4 h-4 text-black" />
                    <span>Product Conception Studio</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                    Provide instructions about your product. Gemini will draft cohesive image prompts that are consistently mapped across high-end mediums.
                  </p>
                </div>

                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5" htmlFor="input-product-name">Product Name *</label>
                      <input
                        type="text"
                        id="input-product-name"
                        value={productName}
                        onChange={(e) => setProductName(e.target.value)}
                        placeholder="e.g. Lumina Scented Mist"
                        className="w-full minimalist-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5" htmlFor="input-product-cat">Category / Sector</label>
                      <input
                        type="text"
                        id="input-product-cat"
                        value={productCategory}
                        onChange={(e) => setProductCategory(e.target.value)}
                        placeholder="e.g. Sustainable Cosmetics"
                        className="w-full minimalist-input"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5" htmlFor="input-product-desc">Aesthetic & Material Description *</label>
                    <textarea
                      id="input-product-desc"
                      rows={4}
                      value={userDescription}
                      onChange={(e) => setUserDescription(e.target.value)}
                      placeholder="Describe shape, texture, typography, and visual cues. Be as precise as possible (e.g. Frosted glass tall dispenser, cylindrical format with copper engraving and organic clay base)."
                      className="w-full minimalist-input resize-none leading-relaxed"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">Studio Theme Aesthetic</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {PRESET_THEMES.map((theme) => (
                        <button
                          key={theme.id}
                          id={`theme-btn-${theme.id}`}
                          type="button"
                          onClick={() => setStyleTheme(theme.name)}
                          className={`text-left p-3 border transition cursor-pointer rounded-none ${
                            styleTheme === theme.name
                              ? "border-black bg-slate-50 text-black font-bold"
                              : "border-slate-200 hover:bg-slate-50 text-slate-500"
                          }`}
                        >
                          <div className="text-xs uppercase tracking-wider">{theme.name}</div>
                          <div className="text-[9px] text-slate-400 mt-1 font-mono leading-tight">{theme.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {errorSpec && (
                  <div className="mt-5 p-4 bg-red-50 border border-red-200 text-red-800 text-xs text-left" id="setup-error-panel">
                    <div className="flex items-center space-x-2">
                      <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                      <span className="font-bold uppercase tracking-wider text-[10px]">Configuration Error</span>
                    </div>
                    <p className="mt-1 leading-relaxed text-[11px] font-mono">{errorSpec}</p>
                  </div>
                )}
              </div>

              <div className="mt-8 border-t border-slate-100 pt-6">
                <button
                  id="btn-construct-brand"
                  disabled={loadingSpec || !productName.trim() || !userDescription.trim()}
                  onClick={generateBrandSpec}
                  className="w-full bg-black hover:bg-slate-800 disabled:bg-slate-100 disabled:text-slate-400 hover:text-white text-white font-bold text-xs uppercase tracking-widest py-4 transition flex items-center justify-center space-x-2 cursor-pointer rounded-none"
                >
                  {loadingSpec ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>Structuring Brand DNA with Gemini...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-white" />
                      <span>Assemble Brand Specifications</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* SECTION B: Brand Dashboard & Visualization Grid */
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8" id="dashboard-view">
            
            {/* Left Column: Brand spec details */}
            <div className="lg:col-span-1 space-y-6">
              
              {/* Product Header */}
              <div className="bg-white border border-slate-200 rounded-none p-6 shadow-2xs">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-widest text-[#0f172a] bg-slate-100 px-2 py-1 font-mono">
                      {productCategory || "Product Asset"}
                    </span>
                    <h2 className="text-xl font-bold tracking-tight text-slate-900 mt-3" id="spec-product-name">{brandSpec.productName}</h2>
                    <p className="text-xs font-mono italic text-slate-500 mt-1" id="spec-product-tagline">“{brandSpec.tagline}”</p>
                  </div>
                  <button 
                    id="btn-reset-spec"
                    onClick={() => setBrandSpec(null)}
                    className="text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:text-black transition flex items-center space-x-1 cursor-pointer bg-slate-100 hover:bg-slate-200 px-2.5 py-1.5 rounded-none"
                  >
                    <RotateCw className="w-3 h-3" />
                    <span>New Setup</span>
                  </button>
                </div>

                <div className="border-t border-slate-100 mt-5 pt-4">
                  <h4 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1.5 flex items-center">
                    <Palette className="w-3.5 h-3.5 mr-1.5 text-black" />
                    Color Palette & Art Theme
                  </h4>
                  <div className="p-3 bg-slate-50 rounded-none text-xs font-bold text-slate-700 flex items-center space-x-2 border border-slate-100">
                    <span className="w-2.5 h-2.5 rounded-none bg-black inline-block animate-pulse"></span>
                    <span id="spec-brand-aesthetic" className="font-mono text-[11px] text-slate-900 tracking-tight">{brandSpec.brandAesthetic}</span>
                  </div>
                </div>

                <div className="mt-4">
                  <h4 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1.5 flex items-center">
                    <FileText className="w-3.5 h-3.5 mr-1.5 text-black" />
                    Visual Consistency Anchor
                  </h4>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-none text-xs text-slate-800 leading-relaxed font-mono" id="spec-detailed-spec">
                    {brandSpec.detailedSpec}
                  </div>
                  <p className="text-[9px] text-slate-400 mt-2 font-mono leading-relaxed">
                    * Locked definition injected into Nano-Banana model prompts to guarantee structural styling.
                  </p>
                </div>
              </div>

              {/* Design Rationale */}
              <div className="bg-white border border-slate-200 rounded-none p-6 shadow-2xs">
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2 flex items-center">
                  <Sliders className="w-3.5 h-3.5 mr-1.5 text-black" />
                  Gemini Design Rationale
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed font-sans" id="spec-brand-explanation">
                  {brandSpec.brandExplanation}
                </p>
              </div>

              {/* Action Buttons & Custom Medium Trigger */}
              <div className="space-y-3">
                <button
                  id="btn-render-all-mediums"
                  onClick={renderAllMediums}
                  className="w-full bg-black hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest py-3.5 px-4 rounded-none shadow-sm transition flex items-center justify-center space-x-2 cursor-pointer border border-black"
                >
                  <Sparkles className="w-4 h-4 text-white animate-pulse" />
                  <span>Render All in Nano-Banana</span>
                </button>

                <button
                  id="btn-open-custom-modal"
                  onClick={() => setShowCustomModal(true)}
                  className="w-full bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 font-bold text-xs uppercase tracking-widest py-3.5 px-4 rounded-none shadow-2xs transition flex items-center justify-center space-x-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-black" />
                  <span>Add Custom Advertising Medium</span>
                </button>
              </div>

              {/* Help & API key info */}
              <div className="bg-slate-55 text-slate-500 border border-slate-200 rounded-none p-5 space-y-2.5">
                <div className="font-bold text-slate-700 uppercase tracking-wider text-[9px] flex items-center space-x-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
                  <span>Active Model: Nano-Banana</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  Generates photorealistic placements using the high-performing <strong>gemini-2.5-flash-image</strong> server endpoint.
                </p>
                <div className="pt-1.5 text-[10px] flex items-center space-x-1 text-slate-900 font-bold font-mono uppercase tracking-wider">
                  <span>Deconditioned checklist: Zero human models.</span>
                </div>
              </div>
            </div>

            {/* Right Column: Advertising Shot Displays Grid */}
            <div className="lg:col-span-2 space-y-6">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-widest text-slate-900">Branded Medium Renders</h3>
                  <p className="text-[11px] text-slate-500 mt-1">Rendered placements onto stylized locations. Empty of human models.</p>
                </div>
                <span className="text-[10px] font-mono bg-black text-white px-3 py-1 font-bold">
                  {Object.keys(brandSpec.mediums).length} Shots Total
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6" id="mediums-grid">
                {(Object.entries(brandSpec.mediums) as [string, MediumConfig][]).map(([key, config]) => {
                  const isPreset = ["billboard", "newspaper", "social_post"].includes(key);

                  return (
                    <div 
                      key={key} 
                      id={`medium-card-${key}`}
                      className="bg-white border border-slate-200 rounded-none overflow-hidden shadow-2xs hover:border-black transition flex flex-col justify-between"
                    >
                      {/* Top Bar info */}
                      <div className="p-4 border-b border-slate-150 flex items-center justify-between bg-slate-50">
                        <div className="flex items-center space-x-3">
                          {getMediumIcon(config.title)}
                          <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900" id={`medium-title-${key}`}>{config.title}</h4>
                            <span className="text-[9px] text-slate-400 font-mono">GRID: {config.aspectRatio}</span>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2">
                          {!isPreset && (
                            <button
                              id={`delete-medium-btn-${key}`}
                              onClick={() => removeMedium(key)}
                              className="p-1 hover:bg-slate-100 text-slate-400 hover:text-black rounded transition cursor-pointer"
                              title="Delete medium"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Content Body */}
                      <div className="p-4 flex-1 flex flex-col justify-between">
                        <p className="text-xs text-slate-500 leading-relaxed mb-4 italic font-serif">
                          "{config.description || "Stylized atmospheric context."}"
                        </p>

                        {/* Image Frame Container */}
                        <div 
                          className="relative bg-slate-100 rounded-none overflow-hidden mb-4 border border-slate-200 flex items-center justify-center group"
                          style={{
                            aspectRatio: config.aspectRatio === "16:9" ? "16/9" : config.aspectRatio === "3:4" ? "3/4" : "1/1"
                          }}
                        >
                          {config.imageUrl ? (
                            <>
                              <img
                                src={config.imageUrl}
                                alt={config.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-102"
                                id={`img-render-${key}`}
                              />
                              {/* Magnify overlay */}
                              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-2">
                                <button
                                  id={`zoom-btn-${key}`}
                                  onClick={() => setZoomedImage({ url: config.imageUrl!, title: config.title, prompt: config.prompt })}
                                  className="p-2.5 bg-white text-slate-900 rounded-none hover:bg-slate-100 transition cursor-pointer"
                                  title="Expand view"
                                >
                                  <Maximize2 className="w-4 h-4" />
                                </button>
                                <a
                                  href={config.imageUrl}
                                  download={`${config.title.toLowerCase().replace(/\s/g, "_")}.png`}
                                  className="p-2.5 bg-white text-slate-900 rounded-none hover:bg-slate-100 transition cursor-pointer"
                                  title="Download Image"
                                >
                                  <Download className="w-4 h-4" />
                                </a>
                              </div>
                            </>
                          ) : (
                            <div className="flex flex-col items-center justify-center p-6 text-center text-slate-400">
                              {config.loading ? (
                                <div className="space-y-3">
                                  <Loader2 className="w-6 h-6 text-black animate-spin mx-auto" />
                                  <div className="text-[10px] font-mono animate-pulse text-slate-700 tracking-wider uppercase">
                                    COMposing GRID...
                                  </div>
                                </div>
                              ) : (
                                <div className="space-y-1.5">
                                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Mesh Idle</div>
                                  <p className="text-[10px] text-slate-400 max-w-[180px] mx-auto leading-normal">
                                    Awaiting physical environment render using Nano-Banana model.
                                  </p>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Quick error state inside card */}
                          {config.error && (
                            <div className="absolute inset-0 bg-red-50 text-red-950 p-4 transition-all flex flex-col justify-center items-center text-center overflow-auto">
                              <AlertCircle className="w-5 h-5 text-red-600 mb-1.5" />
                              <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#0f172a]">Render Error</div>
                              <p className="text-[10px] mt-1 pr-1 pl-1 line-clamp-4 leading-relaxed font-mono">{config.error}</p>
                              <button
                                id={`retry-btn-${key}`}
                                onClick={() => generateMediumImage(key)}
                                className="mt-3 bg-black hover:bg-slate-800 text-white text-[10px] font-bold uppercase tracking-widest py-1.5 px-3 transition cursor-pointer rounded-none"
                              >
                                Retry Render
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Prompt summary accordian view */}
                        <div className="bg-slate-50 rounded-none p-3 border border-slate-100 text-[10px] text-slate-500 font-mono">
                          <div className="font-bold text-slate-700 uppercase tracking-widest text-[8px] mb-1">IMAGE INSTRUCTION SET:</div>
                          <p className="truncate-lines-2 line-clamp-2 leading-relaxed" title={config.prompt}>
                            {config.prompt}
                          </p>
                        </div>
                      </div>

                      {/* Card Footer trigger */}
                      <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex space-x-2">
                        <button
                          id={`btn-visualize-${key}`}
                          disabled={config.loading}
                          onClick={() => generateMediumImage(key)}
                          className="flex-1 bg-black hover:bg-slate-800 border border-black hover:border-slate-850 text-white text-xs font-bold uppercase tracking-widest py-2.5 px-3 rounded-none shadow-2xs transition flex items-center justify-center space-x-1.5 cursor-pointer disabled:bg-slate-100 disabled:text-slate-400"
                        >
                          {config.loading ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>GENERATING...</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>{config.imageUrl ? "RE-RENDER (NANO-BANANA)" : "RENDER SHOT"}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-200 mt-12 py-5 text-center text-[10px] text-slate-400 font-mono uppercase tracking-widest">
        <p>© 2026 Brand Builder Studio • gemini-3.5-flash & gemini-2.5-flash-image Server Ingress pipeline</p>
      </footer>

      {/* MODAL: Custom Advertising Medium Builder */}
      {showCustomModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 animate-fade-in" id="custom-medium-modal">
          <div className="bg-white rounded-none max-w-md w-full shadow-xl overflow-hidden border border-slate-200">
            <div className="p-5 border-b border-slate-100 bg-slate-50/70 flex justify-between items-center">
              <h3 className="font-bold text-slate-900 text-xs uppercase tracking-widest flex items-center space-x-2">
                <Plus className="w-4 h-4 text-black" />
                <span>Create Custom Advertising Shot</span>
              </h3>
              <button 
                id="btn-close-modal"
                onClick={() => setShowCustomModal(false)}
                className="text-slate-400 hover:text-black font-extrabold text-sm"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1" htmlFor="input-custom-name">Medium Name *</label>
                <input
                  type="text"
                  id="input-custom-name"
                  value={customMediumName}
                  onChange={(e) => setCustomMediumName(e.target.value)}
                  placeholder="e.g. Luxury Magazine Spread, Bus Shelter Billboard"
                  className="w-full text-xs px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-none focus:outline-none focus:ring-1 focus:ring-black focus:bg-white transition"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">Aspect Ratio Preset *</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { val: "1:1", label: "Square (1:1)", desc: "Social Layout" },
                    { val: "16:9", label: "Widescreen (16:9)", desc: "Out-of-Home" },
                    { val: "3:4", label: "Portrait (3:4)", desc: "Broadsheet" },
                  ].map((ratio) => (
                    <button
                      key={ratio.val}
                      id={`custom-ratio-btn-${ratio.val}`}
                      type="button"
                      onClick={() => setCustomMediumRatio(ratio.val)}
                      className={`p-2 rounded-none border text-xs text-center cursor-pointer transition ${
                        customMediumRatio === ratio.val
                          ? "border-black bg-slate-50 text-black font-bold"
                          : "border-slate-200 hover:bg-slate-50 text-slate-500"
                      }`}
                    >
                      <span className="block font-mono text-[10px]">{ratio.label}</span>
                      <span className="block text-[8px] text-slate-400 font-normal mt-0.5">{ratio.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1" htmlFor="input-custom-desc">Medium Details (Optional)</label>
                <textarea
                  id="input-custom-desc"
                  rows={3}
                  value={customMediumDesc}
                  onChange={(e) => setCustomMediumDesc(e.target.value)}
                  placeholder="e.g. Positioned flat on a textured concrete shelf with dynamic spotlight shadows."
                  className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-none focus:outline-none focus:ring-1 focus:ring-black focus:bg-white transition resize-none"
                />
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-150 flex space-x-2.5 justify-end">
              <button
                id="btn-cancel-custom"
                onClick={() => setShowCustomModal(false)}
                className="px-4 py-2 border border-slate-300 rounded-none text-xs font-bold uppercase tracking-wider text-slate-600 bg-white hover:bg-slate-50 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                id="btn-submit-custom"
                disabled={generatingCustom || !customMediumName.trim()}
                onClick={addCustomMedium}
                className="px-5 py-2 bg-black hover:bg-slate-800 disabled:bg-slate-100 hover:text-white text-white font-bold rounded-none text-xs uppercase tracking-widest transition flex items-center space-x-1 cursor-pointer"
              >
                {generatingCustom ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Structuring...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-white" />
                    <span>Create & Render Shot</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ZOOM MODAL FOR EXPANDED PREVIEW */}
      {zoomedImage && (
        <div className="fixed inset-0 bg-slate-950/95 flex items-center justify-center z-50 p-4" id="zoom-overlay">
          <div className="bg-white rounded-none max-w-4xl w-full flex flex-col md:flex-row overflow-hidden shadow-2xl border border-slate-200">
            <div className="flex-1 max-h-[80vh] bg-slate-50 flex items-center justify-center border-b md:border-b-0 md:border-r border-slate-200">
              <img
                src={zoomedImage.url}
                alt={zoomedImage.title}
                referrerPolicy="no-referrer"
                className="max-h-[80vh] w-auto max-w-full object-contain"
                id="zoomed-image"
              />
            </div>
            
            <div className="w-full md:w-80 p-6 flex flex-col justify-between bg-white text-slate-900">
              <div className="space-y-4">
                <div className="flex justify-between items-start pb-2 border-b border-slate-100">
                  <div>
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-[#0f172a]">{zoomedImage.title}</h4>
                    <span className="text-[9px] text-slate-400 font-mono">Nano-Banana Render</span>
                  </div>
                  <button
                    id="btn-close-zoom"
                    onClick={() => setZoomedImage(null)}
                    className="text-slate-400 hover:text-black font-extrabold text-sm p-1"
                  >
                    ✕
                  </button>
                </div>

                <div>
                  <div className="text-[8px] uppercase font-bold tracking-widest text-slate-400 mb-1.5">IMAGE INSTURCTION SET:</div>
                  <div className="p-3 bg-slate-50 rounded-none text-xs text-slate-700 leading-relaxed max-h-56 overflow-y-auto border border-slate-100 font-mono">
                    {zoomedImage.prompt}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 mt-4 flex space-x-2">
                <a
                  href={zoomedImage.url}
                  download="brand_render.png"
                  className="flex-1 bg-black hover:bg-slate-800 text-white text-[10px] text-center font-bold uppercase tracking-widest py-2.5 rounded-none transition inline-flex items-center justify-center space-x-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download file</span>
                </a>
                <button
                  id="btn-close-zoom-footer"
                  onClick={() => setZoomedImage(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10px] font-bold uppercase tracking-widest rounded-none transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
