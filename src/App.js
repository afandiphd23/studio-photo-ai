import React, { useState, useRef, useEffect } from 'react';
import { 
  X, Share2, MoreHorizontal, Sparkles, Menu, Upload, 
  Image as ImageIcon, Download, Home, Trash2, ArrowLeft, Wand2 
} from 'lucide-react';
// Import Google AI
import { GoogleGenerativeAI } from "@google/generative-ai";

const StudioApp = () => {
  // --- KONFIGURASI API ---
  const STABILITY_API_KEY = "sk-JbgMb2dyRaf0PjNlw7UqLuJOqbrzLGtMD2ysFZ6xgz8DhrPO"; 
  const GEMINI_API_KEY = "AIzaSyCSLW8KFiOwKjQFQGoZK0pnXlYnvxhqyhA";

  // --- State Management ---
  const [selectedStyle, setSelectedStyle] = useState('Nature & Sunlight');
  const [productImage, setProductImage] = useState(null);
  const [characterImage, setCharacterImage] = useState(null);
  
  const [aiStrength, setAiStrength] = useState(0.65); 
  const [customPrompt, setCustomPrompt] = useState(""); 
  const [isEnhancingPrompt, setIsEnhancingPrompt] = useState(false);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [currentView, setCurrentView] = useState('studio');
  const [galleryImages, setGalleryImages] = useState([]);

  const [isGenerating, setIsGenerating] = useState(false);
  const [resultImage, setResultImage] = useState(null);
  const [showResult, setShowResult] = useState(false);
  const [loadingText, setLoadingText] = useState("Initializing...");

  const productInputRef = useRef(null);
  const characterInputRef = useRef(null);

  // Load Gallery
  useEffect(() => {
    const saved = localStorage.getItem('myStudioGallery');
    if (saved) setGalleryImages(JSON.parse(saved));
  }, []);

  const styles = [
    { id: 'minimalist', label: 'Minimalist Studio' },
    { id: 'luxury', label: 'Luxury Interior' },
    { id: 'nature', label: 'Nature & Sunlight' },
    { id: 'neon', label: 'Neon Cyberpunk' }
  ];

  // --- GEMINI LOGIC: AUTO ENHANCE PROMPT ---
  const enhancePromptWithGemini = async () => {
    if (!GEMINI_API_KEY.includes("AIza")) {
      alert("Sila masukkan Google Gemini API Key!");
      return;
    }
    if (!customPrompt) {
      alert("Sila tulis sikit description dulu (contoh: 'botol atas meja')");
      return;
    }

    setIsEnhancingPrompt(true);
    try {
      const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
      // Tukar ke 'gemini-pro'
      const model = genAI.getGenerativeModel({ model: "gemini-pro" });

      const prompt = `You are a professional photographer assistant. 
      Rewrite this simple description into a high-quality AI image generation prompt.
      Keep it under 40 words. Focus on lighting, texture, and realism.
      
      Input: "${customPrompt}"
      Style context: ${selectedStyle}
      
      Output (just the prompt text):`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();
      
      setCustomPrompt(text.trim()); 

    } catch (error) {
      console.error("Gemini Error:", error);
      alert("Gemini gagal cantikkan prompt. Check API Key.");
    } finally {
      setIsEnhancingPrompt(false);
    }
  };

  // --- Handlers & Helpers ---
  const toggleMenu = () => setIsMenuOpen(!isMenuOpen);
  const goToGallery = () => { setCurrentView('gallery'); setIsMenuOpen(false); };
  const goToStudio = () => { setCurrentView('studio'); setIsMenuOpen(false); };

  const saveToGallery = (imgUrl) => {
    const newEntry = { id: Date.now(), url: imgUrl, style: selectedStyle };
    const updated = [newEntry, ...galleryImages];
    setGalleryImages(updated);
    localStorage.setItem('myStudioGallery', JSON.stringify(updated));
  };

  const deleteFromGallery = (id) => {
    const updated = galleryImages.filter(img => img.id !== id);
    setGalleryImages(updated);
    localStorage.setItem('myStudioGallery', JSON.stringify(updated));
  };

  const handleImageUpload = (e, type) => {
    const file = e.target.files[0];
    if (file) {
      const url = URL.createObjectURL(file);
      type === 'product' ? setProductImage(url) : setCharacterImage(url);
    }
  };

  const removeImage = (e, type) => {
    e.stopPropagation();
    type === 'product' ? setProductImage(null) : setCharacterImage(null);
  };

  // --- IMAGE PROCESSING (RESIZE & COMBINE) ---
  const autoResizeImage = (imageUrl) => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.src = imageUrl;
        img.crossOrigin = "anonymous";
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = 1024; canvas.height = 1024;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = "#000000"; ctx.fillRect(0,0,1024,1024);
            const scale = Math.min(1024/img.width, 1024/img.height);
            const w = img.width*scale; const h = img.height*scale;
            ctx.drawImage(img, (1024-w)/2, (1024-h)/2, w, h);
            canvas.toBlob(blob => resolve(blob), 'image/png');
        };
        img.onerror = reject;
    });
  };

  const createCompositeImage = (charUrl, prodUrl) => {
     return new Promise((resolve, reject) => {
      const charImg = new Image(); charImg.crossOrigin = "anonymous"; charImg.src = charUrl;
      charImg.onload = () => {
        const prodImg = new Image(); prodImg.crossOrigin = "anonymous"; prodImg.src = prodUrl;
        prodImg.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 1024; canvas.height = 1024;
          const ctx = canvas.getContext('2d');
          
          // Draw Character
          const sRatio = Math.max(1024/charImg.width, 1024/charImg.height);
          ctx.drawImage(charImg, 0, 0, charImg.width*sRatio, charImg.height*sRatio);
          
          // Draw Product
          const prodScale = (1024*0.40)/prodImg.width;
          const prodW = prodImg.width*prodScale; const prodH = prodImg.height*prodScale;
          ctx.drawImage(prodImg, 1024-prodW-20, 1024-prodH-20, prodW, prodH);
          
          canvas.toBlob(blob => resolve(blob), 'image/png');
        };
      };
      charImg.onerror = reject;
    });
  };

  // --- MAIN PREVIEW LOGIC (STABILITY AI) ---
  const handlePreview = async () => {
    if (!productImage) return alert("Sila upload gambar produk.");
    if (STABILITY_API_KEY.includes("GANTI")) return alert("Masukkan Stability API Key.");

    setIsGenerating(true);
    setIsMenuOpen(false);

    try {
      let finalInputBlob = null;
      if (characterImage) {
        setLoadingText("Combining Images...");
        finalInputBlob = await createCompositeImage(characterImage, productImage);
      } else {
        setLoadingText("Optimizing Assets...");
        finalInputBlob = await autoResizeImage(productImage);
      }

      const formData = new FormData();
      formData.append('init_image', finalInputBlob);
      formData.append('init_image_mode', 'IMAGE_STRENGTH');
      const strengthVal = characterImage ? 0.45 : 0.35;
      formData.append('image_strength', strengthVal);

      // Prompt Logic
      let promptContext = characterImage 
        ? "A photo of a lady holding the product," 
        : "A professional product shot,";
      
      const finalPrompt = `${promptContext} ${selectedStyle} style. ${customPrompt}. 8k resolution, photorealistic.`;
      
      formData.append('text_prompts[0][text]', finalPrompt);
      formData.append('text_prompts[0][weight]', 1);
      formData.append('steps', 30);
      formData.append('cfg_scale', 7);

      setLoadingText("AI Generating (SDXL)...");

      const response = await fetch('https://api.stability.ai/v1/generation/stable-diffusion-xl-1024-v1-0/image-to-image', {
        method: 'POST',
        headers: { Authorization: `Bearer ${STABILITY_API_KEY}`, Accept: 'application/json' },
        body: formData,
      });

      if (response.status === 200) {
        const data = await response.json();
        const resultUrl = `data:image/png;base64,${data.artifacts[0].base64}`;
        setResultImage(resultUrl);
        setShowResult(true);
        saveToGallery(resultUrl);
      } else {
        const errData = await response.json();
        throw new Error(errData.message || "Stability AI Error");
      }
    } catch (error) {
      console.error(error);
      alert("Error: " + error.message);
    } finally {
      setIsGenerating(false);
    }
  };

  // --- RENDER ---
  return (
    <div className="min-h-screen bg-black text-white font-sans flex flex-col items-center relative pb-24 overflow-hidden">
       {/* HEADER */}
       <header className="w-full max-w-md bg-[#121212] p-4 flex items-center border-b border-gray-800 sticky top-0 z-30">
        <div className="bg-gradient-to-tr from-purple-500 to-pink-500 p-2 rounded-lg mr-3">
          <Sparkles size={20} className="text-white" />
        </div>
        <div className="flex-1">
          <h1 className="text-md font-bold leading-tight">Studio Photo drfendi A</h1>
          <p className="text-xs text-gray-400 tracking-wider">AI POWERED</p>
        </div>
        <button onClick={toggleMenu} className="p-2 hover:bg-gray-800 rounded-full">
           {isMenuOpen ? <X className="text-white" /> : <Menu className="text-gray-400" />}
        </button>
      </header>

      {/* MENU DROPDOWN */}
      {isMenuOpen && (
        <div className="fixed top-16 right-0 w-full max-w-md px-4 z-40 animate-in slide-in-from-top-5 duration-200">
           <div className="bg-[#1e1e1e] border border-gray-800 rounded-2xl shadow-2xl p-2 flex flex-col">
              <button onClick={goToStudio} className="p-3 hover:bg-[#2a2a2a] text-left text-sm rounded-xl flex gap-3 text-white"><Home size={18}/> Home</button>
              <button onClick={goToGallery} className="p-3 hover:bg-[#2a2a2a] text-left text-sm rounded-xl flex gap-3 text-white"><ImageIcon size={18}/> Gallery</button>
           </div>
           <div className="fixed inset-0 -z-10" onClick={() => setIsMenuOpen(false)}></div>
        </div>
      )}

      {currentView === 'gallery' ? (
         <main className="w-full max-w-md p-4 animate-in fade-in">
            <button onClick={goToStudio} className="mb-4 flex items-center text-gray-400"><ArrowLeft size={16} className="mr-2"/> Back</button>
            <h2 className="text-xl font-bold mb-4">My Gallery</h2>
            <div className="grid grid-cols-2 gap-4">
              {galleryImages.map(img => (
                <div key={img.id} className="relative group rounded-xl overflow-hidden border border-gray-800">
                   <img src={img.url} alt="Gallery item" className="w-full h-40 object-cover"/>
                   <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 transition-opacity">
                      <button onClick={() => deleteFromGallery(img.id)} className="p-2 bg-red-500 rounded-full"><Trash2 size={16}/></button>
                   </div>
                </div>
              ))}
            </div>
         </main>
      ) : (
        <main className={`w-full max-w-md p-4 space-y-6 ${isGenerating ? 'opacity-50' : ''}`}>
           {/* Section 1: Upload */}
           <section className="bg-[#0f0f0f] border border-gray-800 rounded-2xl p-5">
              <h2 className="text-lg font-semibold mb-4 flex items-center"><span className="bg-gray-800 w-6 h-6 rounded-full flex items-center justify-center text-sm mr-2">1</span>Assets</h2>
              <div className="grid grid-cols-2 gap-4">
                 {/* Product */}
                 <div onClick={() => !productImage && productInputRef.current.click()} className={`aspect-[3/4] border-2 border-dashed rounded-xl flex items-center justify-center cursor-pointer relative overflow-hidden ${productImage ? 'border-pink-500 bg-black' : 'border-gray-700 hover:bg-[#1a1a1a]'}`}>
                    <input type="file" ref={productInputRef} onChange={(e) => handleImageUpload(e, 'product')} className="hidden" />
                    {productImage ? <><img src={productImage} alt="Product Input" className="object-contain w-full h-full p-2"/><button onClick={(e) => removeImage(e, 'product')} className="absolute top-2 right-2 bg-black/60 rounded-full p-1"><X size={14}/></button></> : <div className="text-center text-gray-500"><Upload size={20} className="mb-1 mx-auto"/><span className="text-[10px]">Product</span></div>}
                 </div>
                 {/* Character */}
                 <div onClick={() => !characterImage && characterInputRef.current.click()} className={`aspect-[3/4] border-2 border-dashed rounded-xl flex items-center justify-center cursor-pointer relative overflow-hidden ${characterImage ? 'border-pink-500 bg-black' : 'border-gray-700 hover:bg-[#1a1a1a]'}`}>
                    <input type="file" ref={characterInputRef} onChange={(e) => handleImageUpload(e, 'character')} className="hidden" />
                    {characterImage ? <><img src={characterImage} alt="Character Input" className="object-cover w-full h-full"/><button onClick={(e) => removeImage(e, 'character')} className="absolute top-2 right-2 bg-black/60 rounded-full p-1"><X size={14}/></button></> : <div className="text-center text-gray-500"><ImageIcon size={20} className="mb-1 mx-auto"/><span className="text-[10px]">Character</span></div>}
                 </div>
              </div>
           </section>

           {/* Section 2: Settings + Gemini */}
           <section className="bg-[#0f0f0f] border border-gray-800 rounded-2xl p-5 space-y-5">
              <h2 className="text-lg font-semibold mb-2 flex items-center"><span className="bg-gray-800 w-6 h-6 rounded-full flex items-center justify-center text-sm mr-2">2</span>Settings</h2>
              
              {/* Style Grid */}
              <div className="grid grid-cols-2 gap-2">
                 {styles.map(s => (
                   <button key={s.id} onClick={() => setSelectedStyle(s.label)} className={`p-3 rounded-lg text-xs font-medium border ${selectedStyle === s.label ? 'bg-white text-black' : 'bg-[#1a1a1a] border-transparent text-gray-400'}`}>{s.label}</button>
                 ))}
              </div>

              {/* Custom Prompt + Gemini Button */}
              <div>
                <div className="flex justify-between items-center mb-2">
                   <label className="text-xs text-gray-400 font-bold">PROMPT</label>
                   <button 
                      onClick={enhancePromptWithGemini}
                      disabled={isEnhancingPrompt}
                      className="text-[10px] bg-gradient-to-r from-blue-500 to-purple-500 px-2 py-1 rounded-md flex items-center gap-1 hover:opacity-80"
                   >
                      <Wand2 size={10}/> {isEnhancingPrompt ? "Magic..." : "Enhance with Gemini"}
                   </button>
                </div>
                <textarea 
                   value={customPrompt}
                   onChange={(e) => setCustomPrompt(e.target.value)}
                   placeholder="Tulis sikit (e.g., botol atas meja kayu)"
                   className="w-full bg-[#1a1a1a] border border-gray-800 rounded-xl p-3 text-sm text-white h-20 focus:border-purple-500 focus:outline-none"
                />
              </div>

              {/* Slider */}
              <div>
                 <div className="flex justify-between mb-2 text-xs text-gray-400 font-bold">
                    <span>CREATIVITY</span><span>{Math.round(aiStrength*100)}%</span>
                 </div>
                 <input type="range" min="0.1" max="0.9" step="0.05" value={aiStrength} onChange={(e) => setAiStrength(parseFloat(e.target.value))} className="w-full h-2 bg-gray-800 rounded-lg accent-pink-500"/>
              </div>
           </section>
        </main>
      )}

      {/* Bottom Bar */}
      {currentView === 'studio' && (
         <div className="fixed bottom-6 w-full max-w-md px-4 z-20">
            <div className="bg-[#1e1e1e]/90 backdrop-blur-md rounded-full p-2 flex items-center justify-between shadow-2xl border border-gray-800">
               <button className="p-3 text-gray-400"><Share2 size={20}/></button>
               <div className="flex gap-2">
                  <button className="bg-[#2a2a2a] px-6 py-3 rounded-full text-sm">Chat</button>
                  <button onClick={handlePreview} disabled={!productImage || isGenerating} className="bg-white text-black px-8 py-3 rounded-full text-sm font-bold hover:bg-gray-200 disabled:bg-gray-700 disabled:text-gray-500">
                     {isGenerating ? 'Wait...' : 'Preview'}
                  </button>
               </div>
               <button className="p-3 text-gray-400"><MoreHorizontal size={20}/></button>
            </div>
         </div>
      )}

      {/* LOADING OVERLAY */}
      {isGenerating && (
        <div className={`fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center text-center`}>
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-pink-500 mb-4"></div>
          <p className="text-white font-bold animate-pulse">{loadingText}</p>
        </div>
      )}

      {/* Result Modal */}
      {showResult && resultImage && (
         <div className="fixed inset-0 z-50 bg-black flex flex-col animate-in fade-in slide-in-from-bottom-10">
            <div className="p-4 flex justify-between items-center bg-[#121212]">
               <button onClick={() => setShowResult(false)} className="text-white p-2 bg-gray-800 rounded-full"><X size={20}/></button>
               <span className="font-bold">Result</span>
               <a href={resultImage} download="result.png" className="bg-white text-black p-2 rounded-full"><Download size={20}/></a>
            </div>
            <div className="flex-1 flex items-center justify-center p-4 bg-black">
               <img src={resultImage} alt="Result" className="max-w-full max-h-full rounded-lg border border-gray-800"/>
            </div>
            <div className="p-4 bg-[#121212]">
               <button onClick={() => { setShowResult(false); goToGallery(); }} className="w-full py-4 bg-white text-black font-bold rounded-xl">Save & View Gallery</button>
            </div>
         </div>
      )}
    </div>
  );
};

export default StudioApp;