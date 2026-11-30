"use client";

import React, { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const QUICK_PROMPTS = [
  "CCTV preservation under Sec 91 CrPC",
  "Applicable BNS / IPC penal sections",
  "ANPR, FASTag & highway exit interception",
  "Timeline & witness corroboration steps",
];

export default function ForensicChatbot({ context, isOpen, onClose }) {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "**Senior Forensic Advisor Active.** I am your strategic AI investigator. You can query case-specific legal provisions (BNS / IPC / BNSS), digital evidence protocols, or next tactical steps for this investigation.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);
  const textAreaRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Handle auto-expanding height
  useEffect(() => {
    if (textAreaRef.current) {
      textAreaRef.current.style.height = "auto";
      const newHeight = Math.min(textAreaRef.current.scrollHeight, 160);
      textAreaRef.current.style.height = `${Math.max(newHeight, 36)}px`;
    }
  }, [input]);

  const sendMessage = async (textToSend) => {
    const query = (textToSend || input).trim();
    if (!query || loading) return;

    const userMsg = { role: "user", content: query };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: query,
          context: context || {},
        }),
      });

      const data = await res.json();
      if (data?.response) {
        setMessages((prev) => [...prev, { role: "assistant", content: data.response }]);
      } else if (data?.error) {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: `**Notice:** ${data.error}` },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: "Strategic advisor returned an empty response. Please retry your query.",
          },
        ]);
      }
    } catch (err) {
      console.error("Chat communication error:", err);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "**Advisory Note:** Network connection to intelligence server was interrupted. Please verify connectivity and try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed bottom-4 right-4 w-[95%] md:w-[620px] h-[86vh] glass shadow-[0_20px_60px_rgba(0,0,0,0.65)] border-indigo-500/30 flex flex-col z-[2200] animate-in slide-in-from-right-8 duration-300 overflow-hidden text-white rounded-2xl">
      {/* Header */}
      <div className="p-4 border-b border-white/10 bg-indigo-950/60 backdrop-blur-xl flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)] animate-pulse" />
          <div>
            <div className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
              Forensic AI Advisor
              <span className="text-[9px] bg-emerald-500/20 text-emerald-300 font-mono px-2 py-0.5 rounded border border-emerald-500/30">
                ACTIVE
              </span>
            </div>
            <div className="text-[10px] text-slate-400 font-mono">
              FIR: {context?.investigation_details?.fir_no || "Live Case Context"}
            </div>
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Close Chat"
          className="text-slate-400 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-white/10"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
        </button>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-slate-950/70">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[88%] p-4 rounded-2xl text-sm leading-relaxed ${
                m.role === "user"
                  ? "bg-indigo-600 text-white rounded-br-none shadow-lg font-medium"
                  : "bg-slate-900/90 border border-indigo-500/25 text-slate-100 rounded-bl-none shadow-md prose prose-invert prose-sm max-w-none"
              }`}
            >
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {m.content}
              </ReactMarkdown>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-slate-900/90 border border-indigo-500/30 p-3.5 rounded-2xl rounded-bl-none flex items-center gap-2">
              <span className="text-xs text-indigo-300 font-mono">Analyzing legal statutes & case evidence</span>
              <div className="flex gap-1 ml-1">
                <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" />
                <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:-0.15s]" />
                <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:-0.3s]" />
              </div>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Prompt Chips */}
      <div className="px-3 py-2 bg-black/50 border-t border-white/5 flex gap-2 overflow-x-auto no-scrollbar">
        {QUICK_PROMPTS.map((prompt, idx) => (
          <button
            key={idx}
            disabled={loading}
            onClick={() => sendMessage(prompt)}
            className="whitespace-nowrap text-[10px] font-medium text-slate-300 bg-white/5 hover:bg-indigo-600/30 border border-white/10 hover:border-indigo-500/50 px-2.5 py-1 rounded-full transition-all disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Input Box */}
      <div className="p-3 border-t border-white/10 bg-black/60">
        <div className="relative glass border-white/10 rounded-xl flex items-center p-1.5 transition-all duration-200 focus-within:border-indigo-500/50 bg-white/[0.03]">
          <textarea
            ref={textAreaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder="Ask about legal provisions, CCTV requisition, or escape routes..."
            disabled={loading}
            className="flex-1 bg-transparent border-none text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-0 resize-none px-3 py-1.5 custom-scrollbar leading-relaxed disabled:opacity-50"
          />

          <button
            onClick={() => sendMessage()}
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="p-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-all disabled:opacity-30 disabled:grayscale shrink-0 shadow-[0_0_15px_rgba(99,102,241,0.3)]"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg>
          </button>
        </div>
        <div className="flex justify-between items-center px-2 pt-1.5 text-[10px] text-slate-500 font-mono">
          <span>Press Enter to send, Shift+Enter for new line</span>
          <span>BNS / BNSS / BSA compliant</span>
        </div>
      </div>
    </div>
  );
}
