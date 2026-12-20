import React, { useState, useRef, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';
import FeaturePageHeader from '../common/FeaturePageHeader';
import featureCropImg from '../../assets/feature-crop.jpg';

export default function AIAssistant() {
  const { t, language: globalLanguage } = useLanguage();
  const { user } = useAuth();
  const idCounterRef = useRef(100);

  // Dedicated chat language selector defaulting to Hindi, with smooth bilingual switching
  const [chatLanguage, setChatLanguage] = useState(globalLanguage || 'hi');

  const [messages, setMessages] = useState(() => {
    const isHi = (globalLanguage || 'hi') === 'hi';
    return [
      {
        id: 'initial',
        sender: 'ai',
        text: isHi
          ? 'नमस्ते किसान साथी! मैं कृषि सेतु का संपूर्ण कृषि सलाहकार (AI Sahayak) हूँ। आप मुझसे फसल प्रबंधन, कीट व रोग नियंत्रण, खाद-बीज, सिंचाई, पशुपालन, मौसम या मंडी भाव के बारे में कोई भी प्रश्न पूछ सकते हैं।'
          : 'Welcome! I am Krishi Setu Complete Agricultural Advisor (AI Sahayak). Ask me anything about crop stages, pest diagnosis, fertilizer doses, irrigation schedules, livestock care, or mandi economics.',
        mode: 'EXPERT_AGRONOMIC_ENGINE',
        sources: ['ICAR Package of Practices', 'Agmarknet APMC Guidelines'],
        timestamp: 'Just now',
      },
    ];
  });

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const quickPrompts = [
    {
      hi: 'गेहूं में पहली सिंचाई (CRI) कब और कैसे करें?',
      en: 'When and how to do first CRI irrigation in wheat?',
    },
    {
      hi: 'सोयाबीन में पत्तियों के पीलेपन का कारण व उपचार?',
      en: 'How to manage leaf yellowing in soybean?',
    },
    {
      hi: 'टमाटर में मरोड़िया व झुलसा रोग की पहचान?',
      en: 'How to identify blight vs leaf curl in tomato?',
    },
    {
      hi: 'धान में AWD तकनीक से सिंचाई कैसे करें?',
      en: 'How does AWD water-saving irrigation work in paddy?',
    },
    {
      hi: 'क्षारीय या ऊसर मिट्टी में जिप्सम प्रयोग की विधि?',
      en: 'How to apply Gypsum to reclaim alkaline/sodic soils?',
    },
    {
      hi: 'देसी गाय के गोबर से 1 एकड़ हेतु जीवामृत कैसे बनाएं?',
      en: 'How to prepare Jeevamrit for 1 acre natural farming?',
    },
    {
      hi: 'दुधारू पशुओं में थनेला (Mastitis) से बचाव के नियम?',
      en: 'How to prevent mastitis and feed balanced mineral mixture?',
    },
    {
      hi: 'गेहूं व सोयाबीन में खरपतवार नियंत्रण (पेंडीमेथालिन)?',
      en: 'How to use Pendimethalin for weed control?',
    },
    {
      hi: 'अनाज भंडारण में घुन से बचाव और PICS बैग के नियम?',
      en: 'Safe grain storage moisture benchmarks and PICS bags?',
    },
    {
      hi: 'PM-KISAN eKYC, KCC और फसल बीमा के नियम?',
      en: 'PM-KISAN e-KYC, KCC 4% loan & PMFBY 72-hr claims?',
    },
    {
      hi: 'मंडी में शुद्ध लाभ (Net Realization) की गणना?',
      en: 'How to calculate Mandi Net Realization take-home profit?',
    },
  ];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  async function handleSend(textToSend) {
    const query = (textToSend || input).trim();
    if (!query || loading) return;

    idCounterRef.current += 1;
    const userMsg = {
      id: 'usr-' + idCounterRef.current,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const context = {
        cropName: user?.primaryCrops?.[0],
        soilType: user?.soilType || 'Black Cotton',
        district: user?.district || 'Indore',
        state: user?.state || 'Madhya Pradesh',
        preferredLanguage: chatLanguage,
      };

      // Prepare recent conversation history for natural follow-ups
      const history = messages
        .filter((m) => m.id !== 'initial' && m.id !== 'initial-cleared' && m.mode !== 'ERROR')
        .slice(-6)
        .map((m) => ({
          role: m.sender === 'user' ? 'user' : 'assistant',
          content: m.text,
        }));

      const res = await api.sendAiChat({
        message: query,
        history,
        language: chatLanguage === 'hi' ? 'hi' : 'en',
        farmerContext: context,
        context,
      });

      idCounterRef.current += 1;
      if (res.ok && res.data) {
        const replyText = res.data.response || res.data.reply;
        const aiMsg = {
          id: 'ai-' + idCounterRef.current,
          sender: 'ai',
          text: replyText,
          mode: res.data.mode || 'EXPERT_AGRONOMIC_ENGINE',
          modelName: res.data.modelName,
          sources: res.data.sources || ['ICAR Agronomic Guidelines'],
          disclaimer: res.data.disclaimer,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, aiMsg]);
      } else {
        const fallbackMsg = {
          id: 'err-' + idCounterRef.current,
          sender: 'ai',
          text:
            chatLanguage === 'hi'
              ? 'क्षमा करें, AI सेवा से संपर्क नहीं हो पाया। कृपया अपना प्रश्न दोबारा पूछें अथवा इंटरनेट कनेक्शन की जांच करें।'
              : 'Could not reach AI agronomic service. Please try asking your question again.',
          mode: 'ERROR',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, fallbackMsg]);
      }
    } catch {
      idCounterRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: 'err-' + idCounterRef.current,
          sender: 'ai',
          text:
            chatLanguage === 'hi'
              ? 'नेटवर्क त्रुटि: कृषि सर्वर से संपर्क नहीं हो पाया।'
              : 'Network error communicating with agronomic server.',
          mode: 'ERROR',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleClearChat() {
    setMessages([
      {
        id: 'initial-cleared',
        sender: 'ai',
        text:
          chatLanguage === 'hi'
            ? 'चैट रीसेट कर दी गई है। आप नया कृषि सम्बन्धी प्रश्न पूछ सकते हैं।'
            : 'Conversation cleared. What farming question can I assist you with today?',
        mode: 'EXPERT_AGRONOMIC_ENGINE',
        timestamp: 'Just now',
      },
    ]);
  }

  return (
    <div className="space-y-6 pb-12">
      <FeaturePageHeader
        tone="green"
        image={featureCropImg}
        imageAlt={chatLanguage === 'hi' ? 'कृषि सेतु एआई सहायक' : 'Krishi Setu AI Assistant'}
        badge={chatLanguage === 'hi' ? 'एआई कृषि सहायक व सुझाव' : 'AI Sahayak & Farming Tips'}
        statusText={chatLanguage === 'hi' ? 'ICAR दिशानिर्देश आधारित' : 'ICAR-Grounded Guidance'}
        title={
          chatLanguage === 'hi'
            ? 'कृषि सेतु संपूर्ण AI सहायक'
            : 'Expert agricultural intelligence at your fingertips.'
        }
        subtitle={
          chatLanguage === 'hi'
            ? 'भारतीय किसानों के लिए आईसीएआर प्रमाणित, व्यावहारिक एवं सरल कृषि सलाह और फसल मार्गदर्शन।'
            : t('aiAssistantSub') ||
              'ICAR-grounded, empathetic, and practical farming guidance for Indian agriculture.'
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex items-center bg-white dark:bg-[#17251D] p-1 rounded-full border border-[#cde7bd] dark:border-[#34483A] shadow-2xs">
              <button
                type="button"
                onClick={() => setChatLanguage('hi')}
                className={`px-3 py-1 text-xs font-bold rounded-full transition-all ${
                  chatLanguage === 'hi'
                    ? 'bg-[#075B35] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => setChatLanguage('en')}
                className={`px-3 py-1 text-xs font-bold rounded-full transition-all ${
                  chatLanguage === 'en'
                    ? 'bg-[#075B35] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                English
              </button>
            </div>

            <button
              type="button"
              onClick={handleClearChat}
              className="border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] hover:bg-[#edf8e4] text-[#075B35] dark:text-slate-200 px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs transition"
            >
              <i className="ri-refresh-line"></i>
              <span>{chatLanguage === 'hi' ? 'रीसेट' : 'Clear Chat'}</span>
            </button>
          </div>
        }
      />

      {/* Main Chat Shell */}
      <div className="rounded-3xl bg-white dark:bg-[#1E3025] border border-[#d9ead3] dark:border-[#34483A] shadow-sm flex flex-col h-[650px] overflow-hidden">
        {/* Chat Message Stream */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {messages.map((msg) => {
            const isAi = msg.sender === 'ai';

            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${isAi ? '' : 'flex-row-reverse'}`}
              >
                {/* Avatar */}
                <div
                  className={`w-9 h-9 rounded-2xl flex items-center justify-center text-sm font-bold shrink-0 ${
                    isAi
                      ? 'bg-gradient-to-br from-emerald-500 to-teal-700 text-white shadow-xs'
                      : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                  }`}
                >
                  {isAi ? '🌱' : user?.name ? user.name[0].toUpperCase() : '👨‍🌾'}
                </div>

                {/* Message Bubble */}
                <div
                  className={`max-w-[88%] sm:max-w-[78%] rounded-3xl p-4 sm:p-5 text-xs sm:text-sm leading-relaxed ${
                    isAi
                      ? 'bg-[#f6faf3] dark:bg-[#17251D] border border-[#d9ead3] dark:border-[#34483A]/60 text-slate-800 dark:text-slate-200 shadow-2xs'
                      : 'bg-[#075B35] text-white font-medium shadow-md shadow-[#075B35]/15'
                  }`}
                >
                  {/* AI Metadata Tags with Clear Mode Badges */}
                  {isAi && msg.mode && (
                    <div className="flex flex-wrap items-center gap-2 mb-3 pb-2.5 border-b border-slate-200/60 dark:border-[#34483A]/60">
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1.5 ${
                          msg.mode === 'GEMINI_LIVE'
                            ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300/80 dark:border-emerald-700/60'
                            : 'bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 border border-amber-300/80 dark:border-amber-700/60'
                        }`}
                      >
                        <span>{msg.mode === 'GEMINI_LIVE' ? '🌱' : '🏛️'}</span>
                        <span>
                          {msg.mode === 'GEMINI_LIVE'
                            ? (chatLanguage === 'hi' ? 'एआई सहायक (Gemini)' : 'AI Assistant (Gemini)')
                            : (chatLanguage === 'hi' ? 'कृषि विशेषज्ञ इंजन (ऑफ़लाइन)' : 'ICAR Expert Engine (Offline)')}
                        </span>
                        {msg.modelName && msg.mode === 'GEMINI_LIVE' && (
                          <span className="text-[9px] font-mono opacity-80">({msg.modelName})</span>
                        )}
                      </span>

                      {Array.isArray(msg.sources) &&
                        msg.sources.map((src, i) => (
                          <span
                            key={i}
                            className="text-[9px] text-slate-500 dark:text-[#B6C5B8] font-mono"
                          >
                            • {src}
                          </span>
                        ))}
                    </div>
                  )}

                  {/* Body text with paragraph breaks */}
                  <div className="whitespace-pre-line space-y-2">
                    {msg.text}
                  </div>

                  {/* Timestamp & Disclaimer */}
                  {isAi && (
                    <div className="mt-3 pt-2 border-t border-slate-200/50 dark:border-[#34483A]/50 flex flex-col sm:flex-row sm:items-center justify-between text-[10px] text-slate-400 dark:text-slate-500 gap-1">
                      <span>
                        {chatLanguage === 'hi'
                          ? 'निर्णय-सहायक सलाह • गंभीर रोग या रासायनिक मात्रा हेतु KVK से संपर्क करें'
                          : 'Advisory only • Confirm critical chemical dosage with local KVK'}
                      </span>
                      <span>{msg.timestamp}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Thinking spinner */}
          {loading && (
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white flex items-center justify-center text-sm font-bold shrink-0">
                🌱
              </div>
              <div className="bg-slate-50 dark:bg-[#17251D] border border-slate-200/60 dark:border-[#34483A]/60 rounded-3xl p-4 flex items-center gap-2 text-xs text-slate-500 dark:text-[#B6C5B8]">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce"></span>
                <span className="w-2 h-2 rounded-full bg-teal-500 animate-bounce [animation-delay:0.2s]"></span>
                <span className="w-2 h-2 rounded-full bg-emerald-700 animate-bounce [animation-delay:0.4s]"></span>
                <span className="font-medium ml-1">
                  {chatLanguage === 'hi' ? 'सलाह तैयार की जा रही है...' : 'Evaluating agronomic rules...'}
                </span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Suggestion Chips Bar */}
        <div className="p-3 bg-slate-50/70 dark:bg-[#17251D]/40 border-t border-slate-100 dark:border-[#34483A]/80 overflow-x-auto whitespace-nowrap scrollbar-none flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 pl-2 shrink-0">
            {chatLanguage === 'hi' ? 'त्वरित प्रश्न:' : 'Quick Inquiries:'}
          </span>
          {quickPrompts.map((q, idx) => {
            const promptText = chatLanguage === 'hi' ? q.hi : q.en;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleSend(promptText)}
                className="px-3 py-1.5 rounded-full text-xs font-medium bg-white dark:bg-[#17251D] border border-slate-200/80 dark:border-[#34483A] hover:border-emerald-500 dark:hover:border-emerald-400 text-slate-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 transition shrink-0 shadow-2xs"
              >
                {promptText}
              </button>
            );
          })}
        </div>

        {/* Input Bar */}
        <div className="p-4 bg-white dark:bg-[#1E3025] border-t border-slate-200/80 dark:border-[#34483A]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                chatLanguage === 'hi'
                  ? 'फसल, कीट, खाद-बीज, सिंचाई या मंडी के बारे में प्रश्न पूछें...'
                  : 'Ask a question about crop stages, pests, fertilizer doses or mandi realization...'
              }
              className="flex-1 bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-4 py-3 text-sm text-slate-900 dark:text-[#F3F7F1] focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-5 py-3 bg-[#075B35] hover:bg-[#054528] text-white rounded-full font-bold text-xs uppercase tracking-wider shadow-sm transition disabled:opacity-40 flex items-center gap-2 shrink-0"
            >
              <span>{chatLanguage === 'hi' ? 'पूछें' : 'Send'}</span>
              <i className="ri-send-plane-fill text-sm"></i>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
