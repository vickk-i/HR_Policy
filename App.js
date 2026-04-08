import React, { useState, useEffect } from "react";
import axios from "axios";
import "./App.css";

const API_BASE = "http://127.0.0.1:8000";

function App() {
  const [activeTab, setActiveTab] = useState("chat");
  
  // Chat State
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [pendingQuery, setPendingQuery] = useState(null);

  // Dashboard State
  const [stats, setStats] = useState({ total: 0, resolved: 0, pending: 0 });
  const [tickets, setTickets] = useState([]);
  const [isSyncing, setIsSyncing] = useState(false);

  // Background sync polling
  useEffect(() => {
    syncTickets();
    const interval = setInterval(() => {
      syncTickets();
    }, 30000); // poll every 30 seconds
    return () => clearInterval(interval);
  }, []);

  // Fetch Dashboard Data
  useEffect(() => {
    if (activeTab === "dashboard") {
      loadDashboard();
    }
  }, [activeTab]);

  const syncTickets = async () => {
    setIsSyncing(true);
    try {
      await axios.get(`${API_BASE}/sync`);
      await loadDashboard();
    } catch (error) {
      console.error("Failed to sync tickets", error);
    } finally {
      setIsSyncing(false);
    }
  };

  const loadDashboard = async () => {
    try {
      const s = await axios.get(`${API_BASE}/stats`);
      const t = await axios.get(`${API_BASE}/tickets`);
      setStats(s.data);
      setTickets(t.data);
    } catch (error) {
      console.error("Failed to load dashboard", error);
    }
  };

  const sendMessage = async () => {
    if (!input.trim()) return;

    const userMsg = { text: input, sender: "user" };
    setMessages(prev => [...prev, userMsg]);
    const currentInput = input;
    setInput("");

    try {
      const res = await axios.post(`${API_BASE}/chat`, {
        question: currentInput
      });

      const botMsg = { text: res.data.answer, sender: "bot", action: res.data.action };
      setMessages(prev => [...prev, botMsg]);

      if (res.data.action === "ask_ticket") {
        setPendingQuery(currentInput);
      }
    } catch (error) {
      console.error("Chat error", error);
    }
  };

  const raiseTicket = async () => {
    try {
      const res = await axios.post(`${API_BASE}/create-ticket`, {
        question: pendingQuery
      });

      const botMsg = { text: res.data.message, sender: "bot" };
      setMessages(prev => [...prev, botMsg]);
      setPendingQuery(null);
    } catch (error) {
      console.error("Ticket error", error);
    }
  };


  return (
    <div className="bg-background text-on-surface selection:bg-primary-fixed font-inter">
      {/* SideNavBar Component */}
      <aside className="h-screen w-64 fixed left-0 top-0 overflow-y-auto bg-[#ededf3] dark:bg-slate-900 flex flex-col py-6 z-50">
        <div className="px-6 mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-on-primary">
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>smart_toy</span>
            </div>
            <div>
              <h1 className="text-lg font-semibold text-[#191c20] dark:text-white leading-tight">HR Policy AI</h1>
              <p className="text-[10px] uppercase tracking-wider text-on-surface-variant font-bold opacity-70">Intelligent Workspace</p>
            </div>
          </div>
        </div>
        <nav className="flex-1 px-3 space-y-1">
          <button 
            onClick={() => setActiveTab("chat")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg font-medium transition-colors duration-200 ${
              activeTab === 'chat' 
                ? 'text-[#004389] dark:text-[#d6e3ff] font-semibold border-r-4 border-[#004389] bg-[#e7e8ee]/50 dark:bg-slate-800/50' 
                : 'text-[#424752] dark:text-slate-400 hover:bg-[#e7e8ee] dark:hover:bg-slate-800'
            }`}
          >
            <span className="material-symbols-outlined">chat_bubble</span>
            <span className="font-inter text-sm">Policy Chat</span>
          </button>
          
          <button 
            onClick={() => setActiveTab("dashboard")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg font-medium transition-colors duration-200 ${
              activeTab === 'dashboard' 
                ? 'text-[#004389] dark:text-[#d6e3ff] font-semibold border-r-4 border-[#004389] bg-[#e7e8ee]/50 dark:bg-slate-800/50' 
                : 'text-[#424752] dark:text-slate-400 hover:bg-[#e7e8ee] dark:hover:bg-slate-800'
            }`}
          >
            <span className="material-symbols-outlined">dashboard</span>
            <span className="font-inter text-sm">Ticket Dashboard</span>
          </button>
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className="ml-64 flex flex-col min-h-screen relative">
        {/* TopNavBar Component */}
        <header className="sticky top-0 z-40 w-full bg-[#f9f9ff]/80 dark:bg-slate-950/80 backdrop-blur-xl flex justify-between items-center px-8 h-20">
          <div className="flex items-center gap-8">
            <h2 className="text-xl font-bold tracking-tight text-[#191c20] dark:text-white">HR Policy Assistant</h2>
          </div>
        </header>

        {activeTab === "chat" && (
          <>
            <section className="flex-1 flex flex-col items-center px-6 max-w-4xl mx-auto w-full pb-32">
              {messages.length === 0 ? (
                <div className="text-center space-y-6 max-w-2xl mt-12 z-10 relative">
                  <div className="mb-8 inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-surface-container-high text-primary relative">
                    <span className="material-symbols-outlined text-4xl" style={{ fontVariationSettings: "'FILL' 1" }}>auto_awesome</span>
                    <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center border-4 border-background">
                      <span className="material-symbols-outlined text-xs">verified</span>
                    </div>
                  </div>
                  <h1 className="text-4xl font-extrabold tracking-tight text-on-surface">How can I help with HR policies today?</h1>
                  <p className="text-lg text-on-surface-variant font-medium">Ask me about leave requests, benefits enrollment, or company guidelines. I'm trained on the latest company handbook.</p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-8 text-left">
                    <button onClick={() => { setInput("What is the process for submitting 2024 leave?"); document.getElementById("chat-input")?.focus(); }} className="p-6 bg-surface-container-lowest rounded-xl hover:bg-primary-fixed transition-all group flex flex-col gap-3 shadow-[0px_12px_32px_rgba(0,69,141,0.04)]">
                      <span className="material-symbols-outlined text-primary group-hover:scale-110 transition-transform">event_available</span>
                      <div>
                        <p className="font-semibold text-on-surface">Requesting PTO</p>
                        <p className="text-sm text-on-surface-variant">What is the process for submitting 2024 leave?</p>
                      </div>
                    </button>
                    <button onClick={() => { setInput("Can I update my dependents mid-year?"); document.getElementById("chat-input")?.focus(); }} className="p-6 bg-surface-container-lowest rounded-xl hover:bg-primary-fixed transition-all group flex flex-col gap-3 shadow-[0px_12px_32px_rgba(0,69,141,0.04)]">
                      <span className="material-symbols-outlined text-primary group-hover:scale-110 transition-transform">health_and_safety</span>
                      <div>
                        <p className="font-semibold text-on-surface">Benefit Changes</p>
                        <p className="text-sm text-on-surface-variant">Can I update my dependents mid-year?</p>
                      </div>
                    </button>
                    <button onClick={() => { setInput("What are the updated remote work guidelines?"); document.getElementById("chat-input")?.focus(); }} className="p-6 bg-surface-container-lowest rounded-xl hover:bg-primary-fixed transition-all group flex flex-col gap-3 shadow-[0px_12px_32px_rgba(0,69,141,0.04)]">
                      <span className="material-symbols-outlined text-primary group-hover:scale-110 transition-transform">work</span>
                      <div>
                        <p className="font-semibold text-on-surface">Remote Work Policy</p>
                        <p className="text-sm text-on-surface-variant">What are the updated guidelines for Q3?</p>
                      </div>
                    </button>
                    <button onClick={() => { setInput("How much is the annual learning reimbursement?"); document.getElementById("chat-input")?.focus(); }} className="p-6 bg-surface-container-lowest rounded-xl hover:bg-primary-fixed transition-all group flex flex-col gap-3 shadow-[0px_12px_32px_rgba(0,69,141,0.04)]">
                      <span className="material-symbols-outlined text-primary group-hover:scale-110 transition-transform">school</span>
                      <div>
                        <p className="font-semibold text-on-surface">Learning Stipend</p>
                        <p className="text-sm text-on-surface-variant">How much is the annual reimbursement?</p>
                      </div>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="w-full max-w-4xl space-y-6 mt-10 z-10 relative">
                  {messages.map((m, i) => (
                    m.sender === "user" ? (
                      <div key={i} className="flex justify-end">
                        <div className="bg-primary text-on-primary p-4 rounded-2xl rounded-tr-none shadow-sm max-w-[80%]">
                            <p className="text-sm break-words whitespace-pre-wrap">{m.text}</p>
                        </div>
                      </div>
                    ) : (
                      <div key={i} className="flex gap-4">
                        <div className="w-8 h-8 rounded-full bg-secondary-container flex items-center justify-center shrink-0 mt-1">
                            <span className="material-symbols-outlined text-sm">smart_toy</span>
                        </div>
                        <div className="bg-surface-container-low text-on-surface p-4 rounded-2xl rounded-tl-none border border-outline-variant/10 shadow-sm flex-1 max-w-[85%]">
                            <p className="text-sm leading-relaxed whitespace-pre-wrap">{m.text}</p>
                            {m.action === "ask_ticket" && pendingQuery && (
                              <button 
                                onClick={raiseTicket} 
                                className="mt-4 bg-primary text-white text-sm px-4 py-2 rounded-lg font-medium hover:bg-primary-container hover:text-on-primary-container transition-colors shadow-sm"
                              >
                                Raise Ticket
                              </button>
                            )}
                        </div>
                      </div>
                    )
                  ))}
                </div>
              )}
            </section>

            <footer className="fixed bottom-0 left-64 right-0 z-50 p-6 flex justify-center bg-gradient-to-t from-background via-background to-transparent">
              <div className="max-w-4xl w-full">
                <div className="relative bg-surface-container-lowest rounded-full p-2 flex items-center gap-2 shadow-[0px_12px_32px_rgba(0,69,141,0.08)] ring-1 ring-outline-variant/10 focus-within:ring-primary/40 transition-all backdrop-blur-xl bg-opacity-80">
                  <input 
                    id="chat-input"
                    className="flex-1 bg-transparent border-none focus:ring-0 text-base py-3 px-4 text-on-surface placeholder:text-on-surface-variant/50 outline-none" 
                    placeholder="Type your HR question here..." 
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                  />
                  <button 
                    onClick={sendMessage}
                    className="bg-gradient-to-r from-primary to-primary-container text-on-primary w-12 h-12 rounded-full flex items-center justify-center hover:brightness-110 transition-all active:scale-90 shrink-0 mr-1"
                  >
                    <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>arrow_upward</span>
                  </button>
                </div>
                <p className="text-center text-[10px] mt-4 text-on-surface-variant opacity-60 font-medium uppercase tracking-widest">
                  AI response may vary based on specific employee classification.
                </p>
              </div>
            </footer>
          </>
        )}

        {activeTab === "dashboard" && (
          <div className="p-8 space-y-8 pb-20 z-10 relative">
            <section className="flex justify-between items-end">
              <div>
                <h2 className="text-4xl font-extrabold tracking-tight text-on-surface">Ticket Dashboard</h2>
                <p className="text-on-surface-variant mt-1 text-lg">Manage HR queries and requests</p>
              </div>
              <div className="flex items-center gap-2 px-4 py-2 rounded-lg font-medium bg-surface-variant text-on-surface-variant text-sm">
                <span className={`material-symbols-outlined text-sm ${isSyncing ? 'animate-spin text-primary' : 'text-emerald-600'}`}>
                  {isSyncing ? 'sync' : 'cloud_done'}
                </span>
                {isSyncing ? 'Syncing...' : 'Auto-Sync Active'}
              </div>
            </section>

            <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-surface-container-lowest p-6 rounded-xl whisper-shadow flex flex-col justify-between h-32 relative overflow-hidden group">
                <div className="flex justify-between items-start">
                  <span className="text-sm font-semibold text-on-surface-variant">Total Tickets</span>
                  <span className="material-symbols-outlined text-primary">confirmation_number</span>
                </div>
                <div className="flex justify-end items-end">
                  <span className="text-4xl font-bold tracking-tighter text-blue-700">{stats.total || 0}</span>
                </div>
                <div className="absolute -bottom-4 -left-4 w-16 h-16 bg-primary/5 rounded-full blur-2xl group-hover:bg-primary/10 transition-all"></div>
              </div>

              <div className="bg-surface-container-lowest p-6 rounded-xl whisper-shadow flex flex-col justify-between h-32 relative overflow-hidden group border-b-4 border-emerald-500/20">
                <div className="flex justify-between items-start">
                  <span className="text-sm font-semibold text-on-surface-variant">Resolved</span>
                  <div className="bg-emerald-100 p-1.5 rounded-lg">
                    <span className="material-symbols-outlined text-emerald-600 text-sm">check_circle</span>
                  </div>
                </div>
                <div className="flex justify-end items-end">
                  <span className="text-4xl font-bold tracking-tighter text-emerald-700">{stats.resolved || 0}</span>
                </div>
                <div className="absolute -bottom-4 -left-4 w-20 h-20 bg-emerald-500/5 rounded-full blur-2xl group-hover:bg-emerald-500/10 transition-all"></div>
              </div>

              <div className="bg-surface-container-lowest p-6 rounded-xl whisper-shadow flex flex-col justify-between h-32 relative overflow-hidden group border-b-4 border-orange-500/20">
                <div className="flex justify-between items-start">
                  <span className="text-sm font-semibold text-on-surface-variant">Pending</span>
                  <div className="bg-orange-100 p-1.5 rounded-lg">
                    <span className="material-symbols-outlined text-orange-600 text-sm">pending</span>
                  </div>
                </div>
                <div className="flex justify-end items-end">
                  <span className="text-4xl font-bold tracking-tighter text-orange-700">{stats.pending || 0}</span>
                </div>
                <div className="absolute -bottom-4 -left-4 w-20 h-20 bg-orange-500/5 rounded-full blur-2xl group-hover:bg-orange-500/10 transition-all"></div>
              </div>
            </section>

            <div className="bg-surface-container-low rounded-xl flex flex-col overflow-hidden shadow-sm border border-outline-variant/10">
              <div className="p-6 flex justify-between items-center bg-surface-container">
                <h3 className="font-bold text-on-surface">Recent Requests</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-surface-container-low">
                    <tr className="text-[10px] uppercase tracking-widest text-on-surface-variant/60 font-bold border-b border-outline-variant/10">
                      <th className="px-6 py-4">Ticket ID</th>
                      <th className="px-6 py-4">Query</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Response</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/10 bg-surface-container-lowest">
                    {tickets.length === 0 ? (
                      <tr>
                        <td colSpan="4" className="px-6 py-8 text-center text-sm text-on-surface-variant">No tickets found.</td>
                      </tr>
                    ) : (
                      tickets.map((t, i) => (
                        <tr key={i} className="hover:bg-surface-container-low transition-colors">
                          <td className="px-6 py-5 font-mono text-xs font-bold text-primary">{t.ticket_id}</td>
                          <td className="px-6 py-5">
                            <p className="font-semibold text-sm text-on-surface">{t.query}</p>
                          </td>
                          <td className="px-6 py-5">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              t.status?.toLowerCase() === "done" || t.status?.toLowerCase() === "resolved"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-orange-100 text-orange-800"
                            }`}>
                              {t.status || "Pending"}
                            </span>
                          </td>
                          <td className="px-6 py-5 text-sm text-on-surface-variant">
                            {t.response ? <span className="text-emerald-700 font-medium">{t.response}</span> : "Waiting on HR..."}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* Decorative Glows */}
      <div className="fixed -bottom-48 -right-48 w-96 h-96 bg-primary-fixed/20 blur-[100px] pointer-events-none rounded-full z-0"></div>
      <div className="fixed -top-48 -left-48 w-96 h-96 bg-secondary-fixed/20 blur-[100px] pointer-events-none rounded-full z-0"></div>
    </div>
  );
}

export default App;