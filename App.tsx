
import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI } from "@google/genai";
import { ARABIC_QUOTES } from './constants';
import { Quote } from './types';

interface Source {
  title: string;
  uri: string;
}

const App: React.FC = () => {
  const [quotes, setQuotes] = useState<Quote[]>(ARABIC_QUOTES);
  const [currentQuote, setCurrentQuote] = useState<Quote>(ARABIC_QUOTES[0]);
  const [sources, setSources] = useState<Source[]>([]);
  
  // حالة البحث المخصص
  const [searchQuery, setSearchQuery] = useState('');
  
  // حالات الإدخال اليدوي
  const [inputBoxText, setInputBoxText] = useState('');
  const [inputBoxAuthor, setInputBoxAuthor] = useState('');

  // حالات التحميل والأخطاء
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);

  // حالة الخلفية المتغيرة للموقع
  const [bgGradient, setBgGradient] = useState('from-slate-50 to-indigo-50');
  
  // مرجع لتأثير حركة الماوس
  const cardRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const gradients = [
    'from-indigo-100 via-blue-50 to-white',
    'from-emerald-100 via-teal-50 to-white',
    'from-rose-100 via-orange-50 to-white',
    'from-amber-100 via-orange-50 to-white',
    'from-slate-200 via-indigo-50 to-white',
    'from-cyan-100 via-blue-50 to-white',
    'from-purple-100 via-fuchsia-50 to-white'
  ];

  const changeBackground = () => {
    const randomBg = gradients[Math.floor(Math.random() * gradients.length)];
    setBgGradient(randomBg);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!cardRef.current) return;
    const { left, top, width, height } = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - left) / width - 0.5;
    const y = (e.clientY - top) / height - 0.5;
    setTilt({ x: x * 6, y: y * -6 });
  };

  const resetTilt = () => setTilt({ x: 0, y: 0 });

  const handleSearchGeneration = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isAiLoading || !searchQuery.trim()) return;

    setIsAiLoading(true);
    setAiError(null);
    setExplanation(null);
    setSources([]);
    changeBackground();

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const model = 'gemini-3-flash-preview'; 
      
      const response = await ai.models.generateContent({
        model: model,
        contents: `باستخدام Google Search، ابحث عن اقتباس عربي حقيقي بليغ وموثق يتعلق بـ: "${searchQuery}". 
        يجب أن يكون الرد بصيغة JSON حصراً كالتالي: {"text": "نص الاقتباس هنا", "author": "اسم القائل هنا"}. 
        إذا لم تجد اقتباساً دقيقاً، حاول صياغة حكمة قريبة جداً من المعنى مع ذكر المصدر الأصلي للفكرة.`,
        config: {
          responseMimeType: "application/json",
          tools: [{ googleSearch: {} }]
        },
      });

      // استخراج المصادر
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (groundingChunks) {
        const foundSources: Source[] = groundingChunks
          .filter((chunk: any) => chunk.web)
          .map((chunk: any) => ({
            title: chunk.web.title,
            uri: chunk.web.uri
          }));
        setSources(foundSources);
      }

      let text = response.text || "";
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      const data = JSON.parse(jsonMatch ? jsonMatch[0] : text);

      if (data && data.text) {
        const newQuote: Quote = {
          id: Date.now(),
          text: data.text,
          author: data.author || "مؤلف غير معروف"
        };
        setQuotes(prev => [newQuote, ...prev]);
        setCurrentQuote(newQuote);
      }
    } catch (err: any) {
      console.error(err);
      setAiError("حدث خطأ أثناء استحضار الحكمة. حاول صياغة طلبك بشكل أوضح.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const explainCurrentQuote = async () => {
    if (isAiLoading) return;
    setIsAiLoading(true);
    setAiError(null);
    setExplanation(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `اشرح هذا الاقتباس بعمق فلسفي وجمالي في جملة واحدة مكثفة ومؤثرة جداً: "${currentQuote.text}"`,
        config: { thinkingConfig: { thinkingBudget: 0 } }
      });

      setExplanation(response.text || "المعنى يتجاوز الكلمات.");
    } catch (err: any) {
      setAiError("لم نتمكن من تحليل النص حالياً.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleRandomQuote = () => {
    changeBackground();
    const nextIndex = Math.floor(Math.random() * quotes.length);
    setCurrentQuote(quotes[nextIndex]);
    setExplanation(null);
    setAiError(null);
    setSources([]);
  };

  const handleAddQuote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputBoxText.trim()) return;
    const newQuote: Quote = { id: Date.now(), text: inputBoxText, author: inputBoxAuthor.trim() || "مجهول" };
    setQuotes(prev => [newQuote, ...prev]);
    setCurrentQuote(newQuote);
    setInputBoxText('');
    setInputBoxAuthor('');
    setExplanation(null);
    setSources([]);
    changeBackground();
  };

  return (
    <div className={`min-h-screen bg-gradient-to-br ${bgGradient} transition-all duration-[2000ms] flex flex-col items-center p-4 md:p-12 perspective-1500 overflow-x-hidden`}>
      
      {/* الرأس الفني */}
      <header className="text-center mb-16 animate-fade-in relative z-30">
        <h1 className="text-6xl md:text-8xl lg:text-9xl font-black text-indigo-950 mb-6 drop-shadow-2xl tracking-tighter select-none">
          مَنبر <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600">الحِكمة</span>
        </h1>
        <div className="flex items-center justify-center gap-6">
           <span className="h-px w-12 md:w-20 bg-gradient-to-r from-transparent to-indigo-300"></span>
           <p className="text-indigo-900/60 font-bold text-[10px] md:text-xl uppercase tracking-[0.4em]">Personal Wisdom Oracle • 2025</p>
           <span className="h-px w-12 md:w-20 bg-gradient-to-l from-transparent to-indigo-300"></span>
        </div>
      </header>

      <div className="w-full max-w-8xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-start relative z-20">
        
        {/* قسم محرك البحث الجانبي */}
        <div className="lg:col-span-3 space-y-8 order-2 lg:order-1">
          <div className="bg-white/30 backdrop-blur-3xl rounded-[3.5rem] p-10 shadow-2xl border border-white/40 relative overflow-hidden group">
            <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500"></div>
            
            <h3 className="text-2xl font-black text-indigo-950 flex items-center gap-4 mb-8">
              <span className="text-3xl">🔮</span>
              ماذا في خاطرك؟
            </h3>
            
            <form onSubmit={handleSearchGeneration} className="space-y-6">
              <div className="relative">
                <input 
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="مثال: الصبر، النجاح، الشتاء..."
                  className="w-full bg-white/60 border-2 border-indigo-50 rounded-[2.5rem] p-6 text-lg focus:border-indigo-500 focus:bg-white outline-none transition-all placeholder:text-indigo-200 shadow-inner pr-14"
                />
                <span className="absolute right-6 top-1/2 -translate-y-1/2 text-2xl opacity-30">🔍</span>
              </div>
              
              <button
                type="submit"
                disabled={isAiLoading || !searchQuery.trim()}
                className="w-full bg-indigo-600 text-white py-6 rounded-[2.5rem] font-black text-xl hover:bg-indigo-700 shadow-xl transition-all active:scale-95 disabled:opacity-40 flex items-center justify-center gap-3"
              >
                {isAiLoading ? 'جاري البحث...' : 'استحضر الحكمة'}
              </button>
            </form>

            <div className="mt-10 pt-8 border-t border-indigo-100/30">
              <p className="text-[10px] text-indigo-900/40 font-black mb-4 uppercase tracking-widest">مواضيع مقترحة</p>
              <div className="flex flex-wrap gap-2">
                {['الأمل', 'الصداقة', 'الوطن', 'القوة', 'السكينة'].map(topic => (
                  <button 
                    key={topic}
                    onClick={() => { setSearchQuery(topic); }}
                    className="bg-white/40 hover:bg-white px-5 py-2 rounded-full text-xs font-bold text-indigo-900/60 border border-indigo-50 transition-all hover:scale-105"
                  >
                    #{topic}
                  </button>
                ))}
              </div>
            </div>
            
            <p className="text-[9px] text-indigo-900/30 font-black mt-10 text-center uppercase tracking-widest">
              الحكمة تأتي لمن يطلبها بصدق
            </p>
          </div>

          <div className="hidden lg:block bg-gradient-to-br from-indigo-950 to-slate-900 rounded-[3rem] p-10 text-white shadow-3xl relative overflow-hidden">
             <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-indigo-500 rounded-full blur-3xl opacity-20"></div>
             <p className="text-xs font-black text-indigo-400 mb-2 uppercase tracking-widest">خزانة الأفكار</p>
             <p className="text-5xl font-black mb-1">{quotes.length}</p>
             <p className="text-xs text-indigo-300/80 font-medium">حكمة مسجلة حتى الآن</p>
          </div>
        </div>

        {/* كرت العرض الرئيسي */}
        <div className="lg:col-span-6 order-1 lg:order-2">
          <div 
            ref={cardRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={resetTilt}
            style={{ 
              transform: `rotateY(${tilt.x}deg) rotateX(${tilt.y}deg)`,
              transition: isAiLoading ? 'all 1.2s cubic-bezier(0.4, 0, 0.2, 1)' : 'transform 0.2s ease-out'
            }}
            className="bg-white/95 rounded-[4rem] md:rounded-[6rem] shadow-[0_60px_120px_-20px_rgba(0,0,0,0.15)] p-8 md:p-24 border border-white min-h-[720px] flex flex-col justify-between relative overflow-hidden preserve-3d"
          >
            <div className="absolute top-0 right-0 w-full h-full opacity-[0.02] pointer-events-none select-none text-[25rem] font-serif leading-none -mr-20 -mt-20">
              📜
            </div>
            
            <div className="relative z-10 flex flex-col h-full justify-center translate-z-50">
              <div className={`flex-grow flex flex-col justify-center items-center text-center transition-all duration-1000 ${isAiLoading ? 'opacity-0 blur-2xl scale-95' : 'opacity-100 scale-100'}`}>
                <p className="text-3xl md:text-5xl lg:text-6xl font-black text-slate-950 leading-[1.4] mb-16 px-4 font-arabic">
                  {currentQuote.text}
                </p>
                <div className="flex flex-col items-center gap-6">
                  <p className="text-indigo-600 font-black text-xl md:text-3xl tracking-tight bg-indigo-50 px-8 py-3 rounded-full border border-indigo-100/50 shadow-sm">
                    {currentQuote.author}
                  </p>
                  
                  {sources.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-3 mt-4 animate-fade-in">
                      {sources.slice(0, 2).map((s, idx) => (
                        <a 
                          key={idx} 
                          href={s.uri} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-[9px] font-bold bg-slate-100 text-slate-500 px-4 py-2 rounded-full hover:bg-indigo-600 hover:text-white transition-all uppercase tracking-widest flex items-center gap-2"
                        >
                          🌐 المصدر
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* الشرح العميق */}
              <div className="min-h-[160px] flex items-center justify-center mt-12">
                {explanation && (
                  <div className="bg-indigo-950 text-white p-8 md:p-12 rounded-[3.5rem] text-center font-medium shadow-3xl animate-fade-in text-lg md:text-xl border-b-8 border-indigo-400 max-w-lg mx-auto relative">
                    <span className="absolute -top-5 left-1/2 -translate-x-1/2 bg-indigo-400 px-6 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">تأمل بصري</span>
                    <p className="opacity-95 leading-relaxed">"{explanation}"</p>
                  </div>
                )}
                {aiError && (
                  <div className="text-rose-600 font-black text-[12px] bg-rose-50 px-8 py-4 rounded-full border-2 border-rose-100 shadow-xl animate-pulse">
                     ⚠️ {aiError}
                  </div>
                )}
                {isAiLoading && (
                   <div className="flex flex-col items-center gap-6">
                      <div className="w-16 h-16 border-[4px] border-indigo-50 border-t-indigo-600 rounded-full animate-spin"></div>
                      <span className="text-indigo-950 font-black text-[10px] tracking-[0.5em] uppercase opacity-40">نغوص في بحر الحكمة...</span>
                   </div>
                )}
              </div>
            </div>

            {/* التحكم السفلي */}
            <div className="flex flex-col sm:flex-row gap-6 mt-16 pt-12 border-t border-slate-100 relative z-20">
              <button 
                onClick={handleRandomQuote}
                className="flex-grow bg-slate-950 text-white py-6 rounded-[2.5rem] font-black text-xl hover:bg-indigo-900 shadow-2xl transition-all active:scale-95 flex items-center justify-center gap-4"
              >
                 🔄 عشوائي من الأرشيف
              </button>
              <button 
                onClick={explainCurrentQuote}
                disabled={isAiLoading}
                className="px-12 border-2 border-indigo-100 text-indigo-950 py-6 rounded-[2.5rem] font-black text-xl hover:border-indigo-600 hover:bg-indigo-50 transition-all disabled:opacity-30"
              >
                💡 شرح المعنى
              </button>
            </div>
          </div>
        </div>

        {/* قسم التدوين */}
        <div className="lg:col-span-3 order-3">
           <div className="bg-white/40 backdrop-blur-3xl rounded-[3.5rem] p-10 shadow-2xl border border-white/60 sticky top-12">
            <h2 className="text-2xl font-black text-indigo-950 mb-8 flex items-center gap-4">
              <span className="bg-indigo-600 text-white w-12 h-12 rounded-[1.5rem] flex items-center justify-center text-xl shadow-xl">🖋️</span>
              دون حكمتك
            </h2>
            
            <form onSubmit={handleAddQuote} className="space-y-6">
              <textarea 
                required
                value={inputBoxText}
                onChange={(e) => setInputBoxText(e.target.value)}
                placeholder="اترك كلماتك الخالدة هنا..."
                className="w-full bg-white/50 border-2 border-indigo-50 rounded-[2rem] p-6 text-sm focus:border-indigo-500 focus:bg-white outline-none h-40 resize-none transition-all shadow-inner"
              />
              <input 
                type="text"
                value={inputBoxAuthor}
                onChange={(e) => setInputBoxAuthor(e.target.value)}
                placeholder="اسمك الكريم"
                className="w-full bg-white/50 border-2 border-indigo-50 rounded-full p-5 text-sm focus:border-indigo-500 focus:bg-white outline-none transition-all shadow-inner"
              />
              <button 
                type="submit"
                className="w-full bg-indigo-600 text-white py-5 rounded-full font-black text-lg transition-all active:scale-95 shadow-xl hover:bg-black"
              >
                حفظ في المنبر
              </button>
            </form>
          </div>
        </div>

      </div>

      <footer className="mt-32 py-10 text-indigo-900/30 text-[10px] md:text-[11px] font-black uppercase tracking-[1em] text-center border-t border-indigo-100/30 w-full max-w-6xl">
        ALMANBAR • YOUR PERSONAL SEARCH ENGINE FOR WISDOM • 2025
      </footer>

      <style>{`
        .perspective-1500 { perspective: 1500px; }
        .preserve-3d { transform-style: preserve-3d; }
        .translate-z-50 { transform: translateZ(100px); }
        .shadow-3xl { box-shadow: 0 45px 100px -20px rgba(0, 0, 0, 0.4); }
        @font-face {
          font-family: 'Tajawal';
          src: url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800;900&display=swap');
        }
        .font-arabic { font-family: 'Tajawal', sans-serif; }
        @media (max-width: 1024px) {
           .perspective-1500 { perspective: none; }
           .preserve-3d { transform: none !important; }
        }
      `}</style>
    </div>
  );
};

export default App;
