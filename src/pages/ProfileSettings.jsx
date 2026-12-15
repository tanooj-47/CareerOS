import React, { useState, useEffect } from 'react';
import {
  User, Save, Check, Plus, X, Sparkles, Building2,
  MapPin, DollarSign, Award, GraduationCap, Github, Globe, Code
} from 'lucide-react';

export default function ProfileSettings({
  profile = {},
  onSaveProfile
}) {
  const [formData, setFormData] = useState({ ...profile });
  const [newSkill, setNewSkill] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (profile && Object.keys(profile).length > 0) {
      setFormData({ ...profile });
    }
  }, [profile]);

  const handleAddSkill = () => {
    if (!newSkill.trim()) return;
    const skills = formData.technicalSkills || [];
    if (!skills.includes(newSkill.trim())) {
      setFormData({ ...formData, technicalSkills: [...skills, newSkill.trim()] });
    }
    setNewSkill('');
  };

  const handleRemoveSkill = (skill) => {
    setFormData({
      ...formData,
      technicalSkills: (formData.technicalSkills || []).filter(s => s !== skill)
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await onSaveProfile(formData);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="space-y-6 pb-12 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1f2430]">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight font-serif flex items-center gap-2">
            <span>Career Profile & Targeting Matrix</span>
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Configure your technical skills and targeting parameters. The recommendation engine updates live based on these attributes.
          </p>
        </div>

        <button
          onClick={handleSubmit}
          className="px-4 py-2 rounded-lg bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400 transition-colors flex items-center gap-1.5 shadow-md shadow-emerald-500/20"
        >
          {saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          <span>{saved ? 'Saved Successfully!' : 'Save Career Profile'}</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Info */}
        <div className="p-6 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-4">
          <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-brand-emerald" />
            <span>Personal & Academic Foundations</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="text-gray-400 block mb-1">Full Name</label>
              <input
                type="text"
                value={formData.name || ''}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
              />
            </div>

            <div>
              <label className="text-gray-400 block mb-1">Professional Title</label>
              <input
                type="text"
                value={formData.title || ''}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
              />
            </div>

            <div>
              <label className="text-gray-400 block mb-1">Degree & Major</label>
              <input
                type="text"
                value={formData.degree || ''}
                onChange={(e) => setFormData({ ...formData, degree: e.target.value })}
                className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
              />
            </div>

            <div>
              <label className="text-gray-400 block mb-1">Institution</label>
              <input
                type="text"
                value={formData.institution || ''}
                onChange={(e) => setFormData({ ...formData, institution: e.target.value })}
                className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-gray-400 block mb-1">Expected Graduation Month</label>
                <select
                  value={formData.graduationMonth || 'June'}
                  onChange={(e) => setFormData({ ...formData, graduationMonth: e.target.value })}
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
                >
                  {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-gray-400 block mb-1">Graduation Year</label>
                <input
                  type="number"
                  value={formData.graduationYear || 2027}
                  onChange={(e) => setFormData({ ...formData, graduationYear: Number(e.target.value) })}
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white font-mono"
                />
              </div>
            </div>

            <div>
              <label className="text-gray-400 block mb-1">CGPA / Percentage</label>
              <input
                type="text"
                value={formData.cgpa || ''}
                onChange={(e) => setFormData({ ...formData, cgpa: e.target.value })}
                className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white font-mono"
              />
            </div>
          </div>
        </div>

        {/* Technical Skills Stack */}
        <div className="p-6 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-brand-emerald" />
              <span>Skills & Interests ({formData.technicalSkills?.length || 0})</span>
            </h2>
            <span className="text-[11px] text-gray-400">Used dynamically by compatibility scoring</span>
          </div>

          {/* Add skill input */}
          <div className="flex gap-2">
            <input
              type="text"
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSkill();
                }
              }}
              placeholder="Add skill or domain (e.g. C++, Python, REST APIs, AI/ML)..."
              className="flex-1 bg-[#141824] border border-[#1f2430] rounded-lg px-3 py-1.5 text-xs text-white placeholder-gray-400 focus:outline-none focus:border-brand-emerald"
            />
            <button
              type="button"
              onClick={handleAddSkill}
              className="px-3 py-1.5 rounded-lg bg-[#181d2c] border border-[#22293d] hover:border-brand-emerald text-xs text-white"
            >
              Add Skill
            </button>
          </div>

          {/* Skills Chips */}
          <div className="flex flex-wrap gap-2 pt-2">
            {(formData.technicalSkills || []).map(skill => (
              <span
                key={skill}
                className="px-2.5 py-1 rounded-md text-xs font-mono bg-[#141824] border border-[#1f2430] text-gray-200 flex items-center space-x-1.5"
              >
                <span>{skill}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveSkill(skill)}
                  className="text-gray-400 hover:text-red-400"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>

        {/* Targeting & Preferences */}
        <div className="p-6 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-4">
          <h2 className="text-xs font-bold text-white uppercase tracking-wider">
            Target Roles, Locations & Coding Profiles
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="text-gray-400 block mb-1">Target Roles (comma-separated)</label>
              <input
                type="text"
                value={(formData.preferredRoles || []).join(', ')}
                onChange={(e) => setFormData({
                  ...formData,
                  preferredRoles: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                })}
                className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
              />
            </div>

            <div>
              <label className="text-gray-400 block mb-1">Target Locations (comma-separated)</label>
              <input
                type="text"
                value={(formData.preferredLocations || []).join(', ')}
                onChange={(e) => setFormData({
                  ...formData,
                  preferredLocations: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                })}
                className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white"
              />
            </div>

            <div>
              <label className="text-gray-400 block mb-1">Expected Compensation (LPA)</label>
              <input
                type="text"
                value={formData.expectedSalaryLpa || ''}
                onChange={(e) => setFormData({ ...formData, expectedSalaryLpa: e.target.value })}
                placeholder="e.g. 12 - 24 LPA"
                className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-gray-400 block mb-1">GitHub Username</label>
                <input
                  type="text"
                  value={formData.githubUsername || ''}
                  onChange={(e) => setFormData({ ...formData, githubUsername: e.target.value })}
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="text-gray-400 block mb-1">LeetCode Username</label>
                <input
                  type="text"
                  value={formData.leetcodeUsername || ''}
                  onChange={(e) => setFormData({ ...formData, leetcodeUsername: e.target.value })}
                  className="w-full bg-[#141824] border border-[#1f2430] rounded-lg p-2 text-white font-mono"
                />
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
