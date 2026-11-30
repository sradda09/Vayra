import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export function PassengerNotificationsPage() {
  const { token } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/api/passenger/notifications', { token })
      .then((res) => setItems(res.notifications || []))
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#16849A]">
          Personal Booking Alerts
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43]">Notifications</h1>
      </div>

      {loading ? (
        <div className="vayra-card p-6 text-sm text-[#102A43]/70">Loading notifications...</div>
      ) : items.length === 0 ? (
        <div className="vayra-card p-6 text-sm text-[#102A43]/70">No notifications yet.</div>
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div key={n.notification_id} className="vayra-card p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#EAF4FA] flex items-center justify-center shrink-0">
                <Bell className="w-4.5 h-4.5 text-[#16849A]" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h2 className="text-sm font-bold text-[#102A43]">{n.title}</h2>
                  <span className="text-[11px] text-[#102A43]/60">{n.created_at}</span>
                </div>
                <p className="text-sm text-[#102A43]/80 mt-0.5">{n.message}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
