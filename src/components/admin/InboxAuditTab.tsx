import React, { useState } from 'react';
import { Mail, ShieldAlert, RefreshCw } from 'lucide-react';

interface InboxAuditTabProps {
  messages: any[];
  auditLogs: any[];
  onRefresh: () => void;
}

export const InboxAuditTab: React.FC<InboxAuditTabProps> = ({
  messages,
  auditLogs,
  onRefresh,
}) => {
  const [subTab, setSubTab] = useState<'messages' | 'audit'>('messages');
  const [actionFilter, setActionFilter] = useState('');

  const filteredLogs = auditLogs.filter((log) =>
    !actionFilter.trim()
      ? true
      : String(log.action || '').toLowerCase().includes(actionFilter.trim().toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div className="bg-dark-900 border border-dark-800 rounded-2xl p-5 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSubTab('messages')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
              subTab === 'messages'
                ? 'bg-primary-600 text-white'
                : 'bg-dark-950 text-slate-300 border border-dark-800 hover:bg-dark-800'
            }`}
          >
            <Mail className="w-4 h-4" />
            رسائل التواصل ({messages.length})
          </button>

          <button
            onClick={() => setSubTab('audit')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
              subTab === 'audit'
                ? 'bg-primary-600 text-white'
                : 'bg-dark-950 text-slate-300 border border-dark-800 hover:bg-dark-800'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            سجل الأمان والتغييرات ({auditLogs.length})
          </button>
        </div>

        <button
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-dark-800 hover:bg-dark-750 text-slate-200 border border-dark-700"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          تحديث
        </button>
      </div>

      {subTab === 'messages' ? (
        <div className="bg-dark-900 border border-dark-800 rounded-2xl p-5 shadow-xl space-y-3">
          {messages.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-400">
              لا توجد رسائل تواصل مسجلة حتى الآن في <code className="text-slate-300">data/contact-messages.jsonl</code>.
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className="bg-dark-950 border border-dark-800 rounded-xl p-4 space-y-1.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-white">
                    {m.name || 'Anonymous'}{' '}
                    <span className="text-primary-400 font-normal">&lt;{m.email || 'no-email'}&gt;</span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {m.timestamp ? new Date(m.timestamp).toLocaleString() : '—'}
                  </span>
                </div>
                {m.subject && <div className="text-amber-300 font-semibold">{m.subject}</div>}
                <p className="text-slate-300 whitespace-pre-wrap leading-relaxed">{m.message}</p>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="bg-dark-900 border border-dark-800 rounded-2xl p-5 shadow-xl space-y-4">
          <input
            type="text"
            placeholder="تصفية حسب نوع الحدث (مثال: GAME_METADATA_UPDATED, LOGIN)..."
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="w-full sm:w-96 bg-dark-950 border border-dark-750 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-primary-500"
          />

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-dark-800 text-slate-400 uppercase">
                <tr>
                  <th className="py-2.5 px-3">الوقت</th>
                  <th className="py-2.5 px-3">الحدث</th>
                  <th className="py-2.5 px-3">التفاصيل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-800/60">
                {filteredLogs.map((log, i) => (
                  <tr key={i} className="hover:bg-dark-850/40">
                    <td className="py-2.5 px-3 text-slate-400 whitespace-nowrap">
                      {log.timestamp ? new Date(log.timestamp).toLocaleString() : '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-primary-300 whitespace-nowrap">
                      {log.action || 'EVENT'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300 font-mono text-[11px] break-all">
                      {JSON.stringify(
                        Object.fromEntries(
                          Object.entries(log).filter(([k]) => k !== 'timestamp' && k !== 'action')
                        )
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
