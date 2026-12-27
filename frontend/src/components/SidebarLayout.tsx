import React from 'react';
import { FiMenu, FiX } from 'react-icons/fi';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiLogOut } from 'react-icons/fi';
import { logoutUser } from '../services/authAPI';
import { useUser } from '../context/UserContext';
import { useFacility } from '../context/FacilityContext';
import { useSidebarLinks } from '../hooks/useSidebarLinks';
import { useFinancialAccess } from '../hooks/useFinancialAccess';
import { FolderSearch } from 'lucide-react';

function FinancialLink({ className }: { className: string }) {
  const { canRead } = useFinancialAccess();
  return canRead ? <Link to="/financial" className={className}><FolderSearch size={16}/>Investigations</Link> : null;
}
import { canAccessContactUI } from '../pages/Contacts/ContactRoute';
import { canAccessFollowUpUI } from "../pages/FollowUps/FollowUpRoute";
import { canAccessInteractionUI } from "../pages/Interactions/InteractionRoute";

const SidebarLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, setUser } = useUser() || {};
  const normalizedRole = (() => {
    if (user?.role === "tech") return "technician";
    if (user?.role === "admin" || user?.role === "technician" || user?.role === "customer" || user?.role === "viewer") {
      return user.role;
    }
    return "viewer";
  })();
  const canAccessContacts = canAccessContactUI(user?.role);
  const canAccessFollowUps = canAccessFollowUpUI(user?.role);
  const canAccessInteractions = canAccessInteractionUI(user?.role);

  const links = useSidebarLinks(
    normalizedRole,
    canAccessContacts,
    canAccessFollowUps,
    canAccessInteractions,
  );
  const { selectedFacilityId, setSelectedFacilityId, availableFacilities } = useFacility();
  //console.log("availableFacilities:", availableFacilities);



  const handleFacilityChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newId = e.target.value;
    setSelectedFacilityId(newId); // ✅ this will now also save to localStorage
  };

  //const name = user?.name;
  const username = user?.username;

  const linkClasses = (path: string) =>
    `flex items-center gap-2 p-2 rounded text-slate-100 hover:text-white hover:bg-gray-700 ${
      location.pathname.startsWith(path) ? 'bg-gray-700 font-semibold' : ''
    }`;

  const handleLogout = () => {
    logoutUser();
    setUser(null);
    navigate('/signin');
  };

  const [open, setOpen] = React.useState(false);
  const section = links.filter(link => location.pathname === link.to || location.pathname.startsWith(link.to + '/'))
    .sort((a,b) => b.to.length - a.to.length)[0];
  const facility = availableFacilities.find(f => f._id === selectedFacilityId);
  React.useEffect(() => setOpen(false), [location.pathname]);
  return (
    <div className="flex h-screen flex-col bg-slate-50" onKeyDown={e => { if (e.key === 'Escape') setOpen(false); }}>
      <header className="flex shrink-0 items-center gap-3 bg-[#101e34] text-white px-4 py-3 shadow-sm">
        <button className="lg:hidden p-1 bg-transparent text-white hover:bg-slate-700" aria-controls="main-navigation" aria-expanded={open}
          aria-label="Toggle navigation" onClick={() => setOpen(!open)}>{open ? <FiX /> : <FiMenu />}</button>
        <div className="flex items-center gap-2 font-bold tracking-[.12em] lg:w-52">
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" strokeWidth="3.5">
            <path stroke="#6fe2c9" d="M20 5a10 10 0 1 0 0 14"/><path stroke="#91bfff" d="M16 9a5 5 0 1 0 0 6"/>
          </svg>CRONUS
        </div>
        {section && <Link className="hidden sm:block text-sm text-slate-200 hover:underline" to={section.to}>{section.label}</Link>}
        <div className="ml-auto flex min-w-0 items-center gap-3 text-sm">
          {availableFacilities.length > 1 ? <select aria-label="Current Facility" id="facility"
            className="min-w-0 max-w-[44vw] rounded border border-slate-600 bg-slate-800 px-2 py-1.5 text-white"
            value={selectedFacilityId || ''} onChange={handleFacilityChange}>
            <option value="" disabled>Select facility</option>
            {availableFacilities.map(f => <option key={f._id} value={f._id}>{f.name}</option>)}
          </select> : <span className="truncate">{facility?.name}</span>}
          <span className="hidden md:block whitespace-nowrap border-l border-slate-600 pl-3">{username}</span>
        </div>
      </header>
      <div className="relative flex min-h-0 flex-1">
        {open && <button aria-label="Close navigation" onClick={() => setOpen(false)} className="absolute inset-0 z-30 bg-slate-950/30 lg:hidden"/>}
        <aside id="main-navigation" className={(open ? 'flex' : 'hidden') + ' absolute inset-y-0 left-0 z-40 lg:static lg:flex w-56 max-w-[80vw] shrink-0 bg-gray-800 text-white flex-col justify-between p-3 overflow-y-auto'}>
        <div className="shrink-0">
          <p className="px-2 py-3 text-xs text-slate-300">{username} · {user?.role}</p>
          <nav className="flex flex-col space-y-2">
            {links.map(({ to, label, icon }) => (
              <Link key={to} to={to} className={linkClasses(to)}>
                {icon} {label}
              </Link>
            ))}
            {import.meta.env.VITE_FINANCIAL_WORKSPACE === 'true' && <FinancialLink className={linkClasses('/financial')} />}
          </nav>
        </div>

        {/* Bottom section (logout) */}
        <div className="shrink-0 pt-6">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 justify-center py-2 px-3 bg-red-500 hover:bg-red-600 text-white font-semibold rounded"
          >
            <FiLogOut /> Logout
          </button>
        </div>
      </aside>


      {/* Main Content */}
      <main className="min-w-0 flex-1 overflow-y-auto p-3 sm:p-5 lg:p-6 bg-slate-50">{children}</main>
      </div>
    </div>
  );
};

export default SidebarLayout;
