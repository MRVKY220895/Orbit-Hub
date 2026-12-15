import React from 'react';
import {
  Wallet,
  CheckSquare,
  Flame,
  FileText,
  HeartPulse,
  Sparkles,
  ArrowRight,
  Cloud,
  PlusCircle,
  Compass,
  Gamepad2,
  Dumbbell,
} from 'lucide-react';
import { MICRO_APPS } from '../core/registry';
import type { MicroAppDefinition } from '../core/types';

interface HubHomeProps {
  onSelectApp: (appId: string) => void;
  onOpenSync: () => void;
}

export function renderMicroAppIcon(name: MicroAppDefinition['iconName'], className = 'w-5 h-5') {
  switch (name) {
    case 'wallet':
      return <Wallet className={className} />;
    case 'check-square':
      return <CheckSquare className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'file-text':
      return <FileText className={className} />;
    case 'heart-pulse':
      return <HeartPulse className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'gamepad':
      return <Gamepad2 className={className} />;
    case 'dumbbell':
      return <Dumbbell className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

export const HubHome: React.FC<HubHomeProps> = ({ onSelectApp, onOpenSync }) => {
  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-8 max-w-5xl w-full mx-auto pb-24 sm:pb-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-emerald-400 mb-2">
            <Sparkles className="w-3.5 h-3.5" /> Orbit Micro-App Hub
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Your Personal Workspace
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Modular desktop & mobile micro-apps backed by your own Google Drive database.
          </p>
        </div>

        <button
          onClick={onOpenSync}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#12151E] border border-white/10 hover:border-emerald-500/40 text-xs font-semibold text-slate-200 transition"
        >
          <Cloud className="w-4 h-4 text-emerald-400" /> Configure Drive Sync
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {MICRO_APPS.map((app) => {
          const isActive = app.status === 'active';
          return (
            <button
              key={app.id}
              disabled={!isActive}
              onClick={() => isActive && onSelectApp(app.id)}
              className={`group text-left rounded-2xl p-5 border transition relative overflow-hidden ${
                isActive
                  ? 'bg-[#12151E] border-white/10 hover:border-emerald-500/50 hover:bg-[#151924] cursor-pointer'
                  : 'bg-[#10131B]/60 border-white/5 opacity-65 cursor-default'
              }`}
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center"
                  style={{ backgroundColor: `${app.accent}20`, color: app.accent }}
                >
                  {renderMicroAppIcon(app.iconName, 'w-5 h-5')}
                </div>
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-white/5 text-slate-400'
                  }`}
                >
                  {isActive ? `v${app.version} · Active` : 'Modular Slot'}
                </span>
              </div>

              <h3 className="text-base font-bold text-white mb-1">{app.name}</h3>
              <p className="text-xs text-slate-400 leading-relaxed mb-4">{app.description}</p>

              {isActive ? (
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 group-hover:translate-x-0.5 transition">
                  Open {app.name} <ArrowRight className="w-3.5 h-3.5" />
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <PlusCircle className="w-3.5 h-3.5" /> Ready to add in src/micro-apps/{app.id}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
