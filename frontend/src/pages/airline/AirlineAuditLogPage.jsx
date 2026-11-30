import { useEffect, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export function AirlineAuditLogPage() {
  const { token } = useAuth();
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    apiRequest('/api/airline/audit-log', { token }).then((res) => setLogs(res.logs || []));
  }, [token]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex items-center gap-2.5">
        <ClipboardList className="w-6 h-6 text-[#16849A]" />
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#16849A]">
            Governance & Traceability
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43]">Audit Log</h1>
        </div>
      </div>

      <div className="vayra-card p-5 overflow-x-auto">
        <table className="w-full text-xs sm:text-sm text-left">
          <thead>
            <tr className="border-b border-[#D7E8F4] text-xs uppercase text-[#102A43]/60">
              <th className="py-2 pr-4">Timestamp</th>
              <th className="py-2 pr-4">Role</th>
              <th className="py-2 pr-4">User</th>
              <th className="py-2 pr-4">Action</th>
              <th className="py-2">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAF4FA]">
            {logs.map((l) => (
              <tr key={l.log_id}>
                <td className="py-2.5 pr-4 font-mono text-xs text-[#102A43]/75 whitespace-nowrap">{l.timestamp}</td>
                <td className="py-2.5 pr-4">
                  <span className="px-2 py-0.5 rounded-full bg-[#EAF4FA] text-[#16849A] text-xs font-semibold capitalize">
                    {l.role}
                  </span>
                </td>
                <td className="py-2.5 pr-4 font-semibold text-[#102A43]">{l.user}</td>
                <td className="py-2.5 pr-4 font-mono text-xs font-bold text-[#102A43]">{l.action}</td>
                <td className="py-2.5 text-[#102A43]/80">{l.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
