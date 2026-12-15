import React, { useState } from 'react';
import {
  Users, Search, Mail, Linkedin, Copy, Check, Plus,
  Calendar, Clock, ShieldCheck, ChevronDown, Edit2
} from 'lucide-react';

export default function Recruiters({
  recruiters = [],
  onUpdateOutreach,
  onAddRecruiter,
  onRevealEmail
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [copiedId, setCopiedId] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newRec, setNewRec] = useState({
    name: '',
    title: '',
    company: '',
    domain: '',
    email: '',
    linkedin: ''
  });

  const statuses = ['All', 'Not Contacted', 'Contacted', 'In Conversation', 'Follow-up Required'];

  const filtered = recruiters.filter(r => {
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const match = r.name.toLowerCase().includes(q) ||
        r.company.toLowerCase().includes(q) ||
        r.domain.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q);
      if (!match) return false;
    }
    if (statusFilter !== 'All' && r.outreachStatus.toLowerCase() !== statusFilter.toLowerCase()) return false;
    return true;
  });

  const handleCopyEmail = (email, id) => {
    navigator.clipboard.writeText(email);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCreateRecruiter = async (e) => {
    e.preventDefault();
    if (!newRec.name || !newRec.company || !newRec.email) return;
    await onAddRecruiter(newRec);
    setShowAddModal(false);
    setNewRec({ name: '', title: '', company: '', domain: '', email: '', linkedin: '' });
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1f2430]">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight font-serif flex items-center gap-2">
            <span>Recruiter & Talent Acquisition Directory</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30 font-sans font-normal">
              {filtered.length} Contacts
            </span>
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Verified tech talent acquisition partners for direct cold outreach and alumni referrals.
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center space-x-1.5 px-3.5 py-2 rounded-lg bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400 transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>Add Recruiter</span>
        </button>
      </div>

      {/* Filter bar */}
      <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by recruiter name, hiring domain, company..."
            className="w-full bg-[#161a26] border border-[#232a3d] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-400 focus:outline-none focus:border-brand-emerald"
          />
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <span className="text-xs text-gray-400">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#161a26] border border-[#232a3d] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-brand-emerald"
          >
            {statuses.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {/* Recruiters Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map(rec => (
          <div
            key={rec.id}
            className="p-5 rounded-xl bg-[#111420] border border-[#1f2430] hover:border-[#2a3347] transition-all flex flex-col justify-between space-y-4"
          >
            <div>
              {/* Recruiter Profile Header */}
              <div className="flex items-start space-x-3">
                <div className="w-11 h-11 rounded-full bg-[#161a26] border border-[#23293a] overflow-hidden shrink-0">
                  {rec.avatar ? (
                    <img src={rec.avatar} alt={rec.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-bold text-xs text-brand-emerald">
                      {rec.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-white truncate">{rec.name}</h3>
                  <div className="text-xs font-semibold text-brand-emerald">{rec.company}</div>
                  <div className="text-[11px] text-gray-400 truncate mt-0.5">{rec.title}</div>
                </div>
              </div>

              {/* Hiring Domains */}
              <div className="mt-3.5 p-2.5 rounded-lg bg-[#141824] border border-[#1b202e] text-[11px]">
                <span className="text-gray-400 block text-[10px] uppercase font-semibold">Focus Areas</span>
                <span className="text-gray-200 font-medium block mt-0.5">{rec.domain}</span>
              </div>

              {/* Email & Copy */}
              <div className="mt-3 flex items-center justify-between p-2 rounded-lg bg-[#0e1018] border border-[#1b202e] text-xs">
                <span className="font-mono text-gray-300 truncate max-w-[190px]">{rec.email}</span>
                <button
                  onClick={() => handleCopyEmail(rec.email, rec.id)}
                  className="p-1 rounded hover:bg-[#1a2030] text-gray-400 hover:text-brand-emerald transition-colors"
                  title="Copy Work Email"
                >
                  {copiedId === rec.id ? <Check className="w-3.5 h-3.5 text-brand-emerald" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Outreach Status Selector */}
              <div className="mt-3.5 flex items-center justify-between">
                <span className="text-[11px] text-gray-400 font-medium">Outreach:</span>
                <select
                  value={rec.outreachStatus}
                  onChange={(e) => onUpdateOutreach(rec.id, { outreachStatus: e.target.value })}
                  className="bg-[#141824] border border-[#232a3d] rounded px-2 py-1 text-[11px] text-white focus:outline-none focus:border-brand-emerald"
                >
                  <option value="Not Contacted">Not Contacted</option>
                  <option value="Contacted">Contacted</option>
                  <option value="In Conversation">In Conversation</option>
                  <option value="Follow-up Required">Follow-up Required</option>
                </select>
              </div>

              {/* Personal Outreach Notes */}
              {rec.notes && (
                <div className="mt-2 text-[11px] text-gray-300 bg-[#141824] p-2.5 rounded-lg border border-[#1a1f2e]">
                  <span className="text-gray-400 font-semibold block text-[10px]">NOTES</span>
                  <span className="mt-0.5 block">{rec.notes}</span>
                </div>
              )}
            </div>

            {/* Quick Actions */}
            <div className="flex items-center space-x-2 pt-3 border-t border-[#1a1f2e]">
              <a
                href={`mailto:${rec.email}?subject=Inquiry regarding Software Engineering opportunities at ${rec.company}`}
                className="flex-1 py-1.5 rounded-lg bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400 transition-colors flex items-center justify-center space-x-1.5"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Send Email</span>
              </a>

              {rec.linkedin && (
                <a
                  href={rec.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 rounded-lg bg-[#161a26] border border-[#232a3d] text-gray-400 hover:text-white transition-colors"
                  title="LinkedIn Profile"
                >
                  <Linkedin className="w-4 h-4" />
                </a>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Add Recruiter Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-center items-center p-4">
          <form onSubmit={handleCreateRecruiter} className="w-full max-w-md bg-[#0f121b] border border-[#1f2430] rounded-2xl p-6 shadow-2xl space-y-4">
            <h2 className="text-base font-bold text-white">Add Recruiter / Talent Partner</h2>
            
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-gray-400 block mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={newRec.name}
                  onChange={(e) => setNewRec({ ...newRec, name: e.target.value })}
                  placeholder="e.g. Shalini Roy"
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                />
              </div>

              <div>
                <label className="text-gray-400 block mb-1">Company</label>
                <input
                  type="text"
                  required
                  value={newRec.company}
                  onChange={(e) => setNewRec({ ...newRec, company: e.target.value })}
                  placeholder="e.g. Swiggy, Google, Razorpay"
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                />
              </div>

              <div>
                <label className="text-gray-400 block mb-1">Title / Designation</label>
                <input
                  type="text"
                  value={newRec.title}
                  onChange={(e) => setNewRec({ ...newRec, title: e.target.value })}
                  placeholder="e.g. Technical Recruiter - SDE 1"
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                />
              </div>

              <div>
                <label className="text-gray-400 block mb-1">Official Work Email</label>
                <input
                  type="email"
                  required
                  value={newRec.email}
                  onChange={(e) => setNewRec({ ...newRec, email: e.target.value })}
                  placeholder="e.g. shalini.roy@company.com"
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                />
              </div>

              <div>
                <label className="text-gray-400 block mb-1">LinkedIn Profile URL</label>
                <input
                  type="url"
                  value={newRec.linkedin}
                  onChange={(e) => setNewRec({ ...newRec, linkedin: e.target.value })}
                  placeholder="https://linkedin.com/in/..."
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                />
              </div>

              <div>
                <label className="text-gray-400 block mb-1">Hiring Focus Domains</label>
                <input
                  type="text"
                  value={newRec.domain}
                  onChange={(e) => setNewRec({ ...newRec, domain: e.target.value })}
                  placeholder="e.g. Backend, Distributed Systems, Freshers"
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t border-[#1f2430]">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-3 py-1.5 rounded-lg bg-[#141824] text-gray-300 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-brand-emerald text-black font-semibold text-xs hover:bg-emerald-400"
              >
                Save Contact
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
