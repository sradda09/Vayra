import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function AccessDeniedPage() {
  const { user } = useAuth();
  const homePath = user?.role === 'airline' ? '/airline/dashboard' : user?.role === 'passenger' ? '/passenger/trips' : '/';

  return (
    <div className="max-w-xl mx-auto px-4 py-16">
      <div className="vayra-card-soft p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-white border border-[#8DB7DE] flex items-center justify-center">
          <ShieldAlert className="w-7 h-7 text-rose-600" />
        </div>
        <h1 className="text-2xl font-extrabold text-[#102A43]">Access Denied</h1>
        <p className="text-sm text-[#102A43]/80">
          Your current simulated role ({user ? user.role : 'guest'}) does not have permission to open this portal page.
          Both the UI route guard and FastAPI backend strictly enforce role isolation.
        </p>
        <div className="pt-2">
          <Link
            to={homePath}
            className="inline-flex items-center px-5 py-2.5 rounded-xl bg-[#16849A] text-white font-semibold text-sm"
          >
            Return to My Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
